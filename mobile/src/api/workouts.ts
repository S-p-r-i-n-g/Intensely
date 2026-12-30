import { getErrorCode, getErrorMessage } from '../utils/errors';
import { supabase } from '../config/supabase';
import { ApiResponse, Workout } from '../types/api';
import { createUuid } from '../utils/uuid';
import { getWorkoutSeconds } from '../utils/workoutTiming';
import { DbExerciseRow, mapDbExercise } from './mappers';

/**
 * Workout API Service
 * Handles all workout-related API calls including workout flows
 * Queries Supabase directly
 */

interface DbWorkoutRow {
  id: string;
  name: string;
  created_by?: string;
  is_public: boolean;
  is_template: boolean;
  total_circuits: number;
  exercises_per_circuit: number;
  interval_seconds: number;
  rest_seconds: number;
  sets_per_circuit: number;
  warm_up_seconds?: number;
  cool_down_seconds?: number;
  estimated_duration_minutes?: number;
  estimated_calories?: number;
  difficulty_level?: string;
  equipment_required: string[];
  average_rating?: number;
  times_completed: number;
  updated_at: string;
}

interface DbCircuitExerciseRow {
  id: string;
  circuit_id: string;
  exercise_id: string;
  exercise_order: number;
  reps?: number;
  duration_seconds?: number;
  // Null when the access rules hide the exercise from this user
  exercises: DbExerciseRow | null;
}

interface DbCircuitRow {
  id: string;
  workout_id: string;
  circuit_order: number;
  interval_seconds?: number;
  rest_seconds?: number;
  sets?: number;
  circuit_exercises: DbCircuitExerciseRow[];
}

interface DbWorkoutWithCircuitsRow extends DbWorkoutRow {
  circuits: DbCircuitRow[];
}

// Map snake_case DB fields to camelCase Workout interface
const mapDbWorkout = (row: DbWorkoutRow): Workout => ({
  id: row.id,
  name: row.name,
  createdBy: row.created_by,
  isPublic: row.is_public,
  isTemplate: row.is_template,
  totalCircuits: row.total_circuits,
  exercisesPerCircuit: row.exercises_per_circuit,
  intervalSeconds: row.interval_seconds,
  restSeconds: row.rest_seconds,
  setsPerCircuit: row.sets_per_circuit,
  warmUpSeconds: row.warm_up_seconds ?? 0,
  coolDownSeconds: row.cool_down_seconds ?? 0,
  estimatedDurationMinutes: row.estimated_duration_minutes,
  estimatedCalories: row.estimated_calories,
  difficultyLevel: row.difficulty_level,
  equipmentRequired: row.equipment_required,
  averageRating: row.average_rating,
  timesCompleted: row.times_completed || 0,
});

export interface WorkoutInput {
  name: string;
  circuits: {
    exercises: string[]; // exercise IDs
    sets?: number;
    intervalSeconds?: number;
    restSeconds?: number;
  }[];
  intervalSeconds: number;
  restSeconds: number;
  sets: number;
  warmUpSeconds: number;
  coolDownSeconds: number;
  difficulty?: string;
}

// Columns on the workouts row that are derived from the builder input
const buildWorkoutColumns = (data: WorkoutInput) => {
  const totalCircuits = data.circuits.length;
  const exercisesPerCircuit = data.circuits[0]?.exercises.length || 0;
  return {
    name: data.name,
    total_circuits: totalCircuits,
    exercises_per_circuit: exercisesPerCircuit,
    interval_seconds: data.intervalSeconds,
    rest_seconds: data.restSeconds,
    sets_per_circuit: data.sets,
    estimated_duration_minutes: Math.ceil(
      getWorkoutSeconds({
        exercisesPerCircuit: data.circuits.map((circuit) => circuit.exercises.length),
        sets: data.sets,
        workSeconds: data.intervalSeconds,
        restSeconds: data.restSeconds,
        warmUpSeconds: data.warmUpSeconds,
        coolDownSeconds: data.coolDownSeconds,
      }) / 60
    ),
    // Left out when unused, so saving still works on a database that does not
    // have these columns yet
    ...(data.warmUpSeconds > 0 && { warm_up_seconds: data.warmUpSeconds }),
    ...(data.coolDownSeconds > 0 && { cool_down_seconds: data.coolDownSeconds }),
    ...(data.difficulty && { difficulty_level: data.difficulty }),
    updated_at: new Date().toISOString(),
  };
};

const insertCircuits = async (workoutId: string, data: WorkoutInput): Promise<void> => {
  const circuits = data.circuits.map((circuit, index) => ({
    id: createUuid(),
    workout_id: workoutId,
    circuit_order: index,
    interval_seconds: circuit.intervalSeconds || data.intervalSeconds,
    rest_seconds: circuit.restSeconds || data.restSeconds,
    sets: circuit.sets || data.sets,
  }));
  const { error: circuitError } = await supabase.from('circuits').insert(circuits);
  if (circuitError) throw circuitError;

  const circuitExercises = data.circuits.flatMap((circuit, index) =>
    circuit.exercises.map((exerciseId, order) => ({
      id: createUuid(),
      circuit_id: circuits[index].id,
      exercise_id: exerciseId,
      exercise_order: order,
      duration_seconds: circuit.intervalSeconds || data.intervalSeconds,
    }))
  );
  const { error: exerciseError } = await supabase.from('circuit_exercises').insert(circuitExercises);
  if (exerciseError) throw exerciseError;
};

const getSaveErrorMessage = (error: unknown, name: string): string =>
  getErrorCode(error) === '23505'
    ? `You already have a workout named "${name}". Please choose a different name.`
    : getErrorMessage(error);

export const workoutsApi = {
  /**
   * Get all workouts. Throws on failure.
   */
  getAll: async (params?: {
    difficulty?: string;
    isPublic?: boolean;
  }): Promise<ApiResponse<Workout[]>> => {
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;

    let query = supabase.from('workouts').select('*').is('deleted_at', null);

    // Filter by difficulty if provided
    if (params?.difficulty) {
      query = query.eq('difficulty_level', params.difficulty);
    }

    // Filter by public/private
    if (params?.isPublic !== undefined) {
      query = query.eq('is_public', params.isPublic);
    } else if (user) {
      // If no isPublic filter, show public workouts OR user's own workouts
      query = query.or(`is_public.eq.true,created_by.eq.${user.id}`);
    } else {
      // Not authenticated, only show public workouts
      query = query.eq('is_public', true);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      data: (data || []).map(row => mapDbWorkout(row as unknown as DbWorkoutRow)),
      status: 200,
      message: 'Success'
    };
  },

  /**
   * Get a single workout by ID. Throws on failure.
   */
  getById: async (id: string): Promise<ApiResponse<Workout>> => {
    const { data, error } = await supabase
      .from('workouts')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error) throw error;

    return {
      data: mapDbWorkout(data as unknown as DbWorkoutRow),
      status: 200,
      message: 'Success'
    };
  },

  /**
   * Get a single workout by ID including nested circuits and exercises
   * Throws on failure.
   */
  getByIdWithCircuits: async (id: string): Promise<ApiResponse<Workout>> => {
    const { data, error } = await supabase
      .from('workouts')
      .select(`
        *,
        circuits (
          *,
          circuit_exercises (
            *,
            exercises (*)
          )
        )
      `)
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error) throw error;

    const row = data as unknown as DbWorkoutWithCircuitsRow;
    const workout = mapDbWorkout(row);

    workout.circuits = (row.circuits || [])
      .sort((a, b) => a.circuit_order - b.circuit_order)
      .map((circuit) => ({
        id: circuit.id,
        workoutId: circuit.workout_id,
        circuitOrder: circuit.circuit_order,
        intervalSeconds: circuit.interval_seconds,
        restSeconds: circuit.rest_seconds,
        sets: circuit.sets,
        exercises: (circuit.circuit_exercises || [])
          .sort((a, b) => a.exercise_order - b.exercise_order)
          .flatMap((ce) => ce.exercises ? [{
            id: ce.id,
            circuitId: ce.circuit_id,
            exerciseId: ce.exercise_id,
            exerciseOrder: ce.exercise_order,
            reps: ce.reps,
            durationSeconds: ce.duration_seconds,
            exercise: mapDbExercise(ce.exercises),
          }] : []),
      }));

    return { data: workout, status: 200, message: 'Success' };
  },

  /**
   * Create a custom workout
   */
  create: async (data: WorkoutInput): Promise<ApiResponse<Workout>> => {
    try {
      // Get current user
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Ensure user exists in public.users table
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('id', user.id)
        .maybeSingle(); // Use maybeSingle to avoid error when no rows found

      if (!existingUser) {
        console.log('[Workouts] Creating user in public.users table:', user.id);
        // Create user in public.users table with all required fields
        const now = new Date().toISOString();
        const { error: userCreateError } = await supabase
          .from('users')
          .insert({
            id: user.id,
            email: user.email || '',
            auth_provider: 'email',
            email_verified: !!user.email_confirmed_at,
            fitness_level: 'beginner', // Required field with default
            metric_system: true, // Required field with default
            notification_preferences: {}, // Required field with default
            updated_at: now,
          });

        if (userCreateError) {
          console.error('[Workouts] Failed to create user:', userCreateError);
          throw new Error(`Failed to create user profile: ${userCreateError.message}`);
        }
        console.log('[Workouts] User created successfully');
      }

      const workoutId = createUuid();
      const { data: workout, error: workoutError } = await supabase
        .from('workouts')
        .insert({
          id: workoutId,
          created_by: user.id,
          is_public: false,
          is_template: false,
          equipment_required: ['bodyweight'], // Default, could be calculated from exercises
          ...buildWorkoutColumns(data),
        })
        .select()
        .single();

      if (workoutError) throw workoutError;

      try {
        await insertCircuits(workoutId, data);
      } catch (error: unknown) {
        // Don't leave a half-built workout behind: it would hold on to the name
        // and make a retry fail as a duplicate.
        await supabase.from('workouts').delete().eq('id', workoutId);
        throw error;
      }

      console.log('[Workouts] Workout created successfully!', {
        id: workout.id,
        name: workout.name,
        circuits: data.circuits.length,
      });

      return {
        data: mapDbWorkout(workout as unknown as DbWorkoutRow),
        status: 201,
        message: 'Workout created successfully'
      };
    } catch (error: unknown) {
      console.error('[Workouts] Create workout error:', getErrorMessage(error));
      return {
        data: {} as Workout,
        status: 500,
        message: getSaveErrorMessage(error, data.name)
      };
    }
  },

  /**
   * Save an edited workout, including its circuits and exercises.
   *
   * The new version is built as a hidden (soft-deleted) row first. A single
   * upsert then publishes it and retires the original, and because that is one
   * SQL statement, either both happen or neither does. A failure at any point
   * leaves the original as it was.
   *
   * The saved workout has a new ID, returned in `data.id`.
   */
  replace: async (id: string, data: WorkoutInput): Promise<ApiResponse<Workout>> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('User not authenticated');
      }

      const { data: original, error: loadError } = await supabase
        .from('workouts')
        .select('*')
        .eq('id', id)
        .eq('created_by', user.id) // Only allow editing own workouts
        .is('deleted_at', null)
        .maybeSingle();
      if (loadError) throw loadError;
      if (!original) {
        throw new Error('This workout no longer exists. Go back to your workouts and open it again.');
      }

      const newId = createUuid();
      const now = new Date().toISOString();
      const edited = {
        ...original,
        ...('warm_up_seconds' in original && { warm_up_seconds: 0, cool_down_seconds: 0 }),
        ...buildWorkoutColumns(data),
        id: newId,
        deleted_at: null,
      };

      // The name is unique per user even among deleted rows, so the hidden draft
      // and the retired original each carry a suffixed name.
      const { error: draftError } = await supabase
        .from('workouts')
        .insert({ ...edited, name: `${data.name} (draft ${newId})`, deleted_at: now });
      if (draftError) throw draftError;

      try {
        await insertCircuits(newId, data);
      } catch (error: unknown) {
        await supabase.from('workouts').delete().eq('id', newId);
        throw error;
      }

      // Order matters: the original gives up its name before the edit takes it
      const { error: publishError } = await supabase.from('workouts').upsert([
        { ...original, name: `${original.name} (replaced by ${newId})`, deleted_at: now },
        edited,
      ]);

      if (publishError) {
        if (getErrorCode(publishError)) {
          // The database rejected the statement, so the draft is still hidden
          await supabase.from('workouts').delete().eq('id', newId).not('deleted_at', 'is', null);
          throw publishError;
        }
        // No answer from the database: the save may have gone through. Check, and
        // never delete the new version here, since it could be the live one.
        const { data: published } = await supabase
          .from('workouts')
          .select('id')
          .eq('id', newId)
          .is('deleted_at', null)
          .maybeSingle();
        if (!published) throw publishError;
      }

      return {
        data: mapDbWorkout(edited as unknown as DbWorkoutRow),
        status: 200,
        message: 'Workout updated successfully'
      };
    } catch (error: unknown) {
      console.error('[Workouts] Replace workout error:', getErrorMessage(error));
      return {
        data: {} as Workout,
        status: 500,
        message: getSaveErrorMessage(error, data.name)
      };
    }
  },

  /**
   * Update a workout
   */
  update: async (id: string, data: {
    name?: string;
    difficulty?: string;
    durationMinutes?: number;
    isPublic?: boolean;
  }): Promise<ApiResponse<Workout>> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('User not authenticated');
      }

      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (data.name) updateData.name = data.name;
      if (data.difficulty) updateData.difficulty_level = data.difficulty;
      if (data.durationMinutes) updateData.estimated_duration_minutes = data.durationMinutes;
      if (data.isPublic !== undefined) updateData.is_public = data.isPublic;

      const { data: workout, error } = await supabase
        .from('workouts')
        .update(updateData)
        .eq('id', id)
        .eq('created_by', user.id) // Only allow updating own workouts
        .select()
        .single();

      if (error) throw error;

      return {
        data: workout as Workout,
        status: 200,
        message: 'Workout updated successfully'
      };
    } catch (error: unknown) {
      return {
        data: {} as Workout,
        status: 500,
        message: getErrorMessage(error)
      };
    }
  },

  /**
   * Delete a workout (soft delete). Throws on failure.
   */
  delete: async (id: string): Promise<void> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('User not authenticated');

    const { error } = await supabase
      .from('workouts')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .eq('created_by', session.user.id) // Only allow deleting own workouts
      .select('id')
      .single();
    if (error) throw error;
  },
};
