import { usersApi } from './users';
import { supabase } from '../config/supabase';
import { CompletedWorkout } from '../types/api';

/**
 * Workout Session API Service
 * Queries Supabase directly
 */

export const sessionsApi = {
  /**
   * Save a finished workout to the signed-in user's history.
   * Throws if it could not be saved. Safe to retry with the same `id`:
   * a repeat overwrites the row instead of adding a second one.
   */
  saveCompleted: async (completed: CompletedWorkout): Promise<void> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('User not authenticated');
    }

    // workout_history.user_id references public.users, so that row must exist.
    // If this fails, the row may still be there, so let the save itself decide.
    await usersApi.sync().catch((error: unknown) => {
      console.warn('Could not sync the profile before saving:', error);
    });

    const { error } = await supabase.from('workout_history').upsert({
      id: completed.id,
      user_id: session.user.id,
      workout_id: completed.workout.id,
      workout_snapshot: completed.workout,
      started_at: completed.startedAt,
      completed_at: completed.completedAt,
      duration_seconds: completed.durationSeconds,
      circuits_completed: completed.circuitsCompleted,
      total_exercises_completed: completed.totalExercisesCompleted,
      completion_percentage: 100,
      estimated_calories_burned: completed.workout.estimatedCalories ?? null,
    });

    if (error) throw new Error(error.message);
  },
};
