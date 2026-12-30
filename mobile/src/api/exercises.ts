import { supabase } from '../config/supabase';
import { Exercise } from '../types/api';
import { getErrorCode } from '../utils/errors';
import { createUuid } from '../utils/uuid';
import { DbExerciseRow, mapDbExercise } from './mappers';

/**
 * Exercise API Service
 * Queries Supabase directly. Every function throws on failure, so callers can
 * tell an error from an empty list.
 */

export interface ExerciseQuery {
  familyName?: string;
  category?: string;
  difficulty?: string;
  equipment?: string[];
  primaryMuscles?: string[];
  smallSpace?: boolean;
  quiet?: boolean;
  isVerified?: boolean;
  hictSuitable?: boolean;
  cardioIntensive?: boolean;
  strengthFocus?: boolean;
  mobilityFocus?: boolean;
  minimalTransition?: boolean;
  movementPattern?: string;
  mechanic?: string;
}

export interface ExerciseInput {
  name: string;
  primaryCategory: string;
  difficulty: string;
  primaryMuscles: string[];
  equipment: string[];
  description?: string;
  instructions: string[];
}

const toDbInput = (data: ExerciseInput) => ({
  name: data.name,
  primary_category: data.primaryCategory,
  difficulty: data.difficulty,
  primary_muscles: data.primaryMuscles,
  equipment: data.equipment,
  description: data.description ?? null,
  instructions: data.instructions,
  updated_at: new Date().toISOString(),
});

// Slugs are unique across all users, so add part of the ID
const createSlug = (name: string, id: string): string => {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${base || 'exercise'}-${id.slice(0, 8)}`;
};

const getUserId = async (): Promise<string> => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error('You must be signed in.');
  return session.user.id;
};

// The access rules hide rows the user may not change, so the database reports
// "no rows" (PGRST116) instead of "not allowed"
const throwChangeError = (error: unknown): never => {
  if (getErrorCode(error) === 'PGRST116') {
    throw new Error('You do not have permission to change this exercise.');
  }
  throw error;
};

export const exercisesApi = {
  /**
   * Get all exercises the user can see, with optional filters
   */
  getAll: async (params: ExerciseQuery = {}): Promise<Exercise[]> => {
    // Custom exercises have no family, so only require one when filtering by it
    let query = supabase
      .from('exercises')
      .select(params.familyName ? '*, family:exercise_families!inner(name)' : '*')
      .is('deleted_at', null)
      .order('name');

    if (params.familyName) query = query.eq('family.name', params.familyName);

    const columns: Record<string, string | boolean | undefined> = {
      primary_category: params.category,
      difficulty: params.difficulty,
      small_space: params.smallSpace,
      quiet: params.quiet,
      is_verified: params.isVerified,
      hict_suitable: params.hictSuitable,
      cardio_intensive: params.cardioIntensive,
      strength_focus: params.strengthFocus,
      mobility_focus: params.mobilityFocus,
      minimal_transition: params.minimalTransition,
      movement_pattern: params.movementPattern,
      mechanic: params.mechanic,
    };
    for (const [column, value] of Object.entries(columns)) {
      if (value !== undefined) query = query.eq(column, value);
    }

    // These are JSONB columns, so the value must be a JSON string
    if (params.equipment?.length) {
      query = query.contains('equipment', JSON.stringify(params.equipment));
    }
    if (params.primaryMuscles?.length) {
      query = query.contains('primary_muscles', JSON.stringify(params.primaryMuscles));
    }

    const { data, error } = await query;
    if (error) throw error;
    return ((data ?? []) as unknown as DbExerciseRow[]).map(mapDbExercise);
  },

  /**
   * Get a single exercise by ID
   */
  getById: async (id: string): Promise<Exercise> => {
    const { data, error } = await supabase.from('exercises').select('*').eq('id', id).single();
    if (error) throw error;
    return mapDbExercise(data as DbExerciseRow);
  },

  /**
   * Create a custom exercise, visible only to its creator until it is verified
   */
  create: async (data: ExerciseInput): Promise<Exercise> => {
    const userId = await getUserId();
    const id = createUuid();
    const { data: created, error } = await supabase
      .from('exercises')
      .insert({
        ...toDbInput(data),
        id,
        slug: createSlug(data.name, id),
        created_by: userId,
        is_verified: false,
      })
      .select()
      .single();
    if (error) throw error;
    return mapDbExercise(created as DbExerciseRow);
  },

  /**
   * Update an exercise
   */
  update: async (id: string, data: ExerciseInput): Promise<Exercise> => {
    const { data: updated, error } = await supabase
      .from('exercises')
      .update(toDbInput(data))
      .eq('id', id)
      .select()
      .single();
    if (error) throwChangeError(error);
    return mapDbExercise(updated as DbExerciseRow);
  },

  /**
   * Delete an exercise. This only hides it, so workouts that use it still work.
   */
  delete: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('exercises')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .single();
    if (error) throwChangeError(error);
  },

  /**
   * Publish a custom exercise to everyone. The database only allows admins.
   */
  verify: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('exercises')
      .update({ is_verified: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .single();
    if (error) throwChangeError(error);
  },
};
