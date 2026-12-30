import { supabase } from '../config/supabase';
import { getErrorCode } from '../utils/errors';
import { createUuid } from '../utils/uuid';

/**
 * Favorites API Service
 * Queries Supabase directly. Every function throws on failure.
 */

const getUserId = async (): Promise<string> => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error('You must be signed in.');
  return session.user.id;
};

export const favoritesApi = {
  /**
   * Get the IDs of the user's favorite exercises
   */
  getExerciseIds: async (): Promise<string[]> => {
    const userId = await getUserId();
    const { data, error } = await supabase
      .from('favorite_exercises')
      .select('exercise_id')
      .eq('user_id', userId);
    if (error) throw error;
    return (data ?? []).map((row) => row.exercise_id as string);
  },

  addExercise: async (exerciseId: string): Promise<void> => {
    const userId = await getUserId();
    const { error } = await supabase
      .from('favorite_exercises')
      .insert({ id: createUuid(), user_id: userId, exercise_id: exerciseId });
    // 23505: it is already a favorite
    if (error && getErrorCode(error) !== '23505') throw error;
  },

  removeExercise: async (exerciseId: string): Promise<void> => {
    const userId = await getUserId();
    const { error } = await supabase
      .from('favorite_exercises')
      .delete()
      .eq('user_id', userId)
      .eq('exercise_id', exerciseId);
    if (error) throw error;
  },
};
