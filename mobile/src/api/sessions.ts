import { apiClient } from './client';
import { usersApi } from './users';
import { supabase } from '../config/supabase';
import {
  ApiResponse,
  WorkoutSession,
  ActiveSession,
  WorkoutHistory,
  CompletedWorkout,
} from '../types/api';

/**
 * Workout Session API Service
 *
 * `saveCompleted` writes to Supabase directly and is what the app uses.
 * The other methods call the Express backend, which is not deployed.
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

    // workout_history.user_id references public.users, so that row must exist
    await usersApi.sync();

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

  /**
   * Start a new workout session
   */
  start: async (workoutId: string): Promise<ApiResponse<WorkoutSession>> => {
    return apiClient.post('/sessions/start', { workoutId });
  },

  /**
   * Get session details
   */
  getSession: async (sessionId: string): Promise<ApiResponse<WorkoutSession>> => {
    return apiClient.get(`/sessions/${sessionId}`);
  },

  /**
   * Update session progress
   */
  updateProgress: async (
    sessionId: string,
    data: {
      circuitsCompleted: number;
      totalExercisesCompleted: number;
      completionPercentage: number;
    }
  ): Promise<ApiResponse<WorkoutSession>> => {
    return apiClient.patch(`/sessions/${sessionId}/progress`, data);
  },

  /**
   * Complete a workout session
   */
  complete: async (
    sessionId: string,
    data: {
      circuitsCompleted: number;
      totalExercisesCompleted: number;
      completionPercentage: number;
      estimatedCaloriesBurned?: number;
      perceivedDifficulty?: number;
      notes?: string;
    }
  ): Promise<ApiResponse<{ sessionId: string; durationSeconds: number; completionPercentage: number; estimatedCaloriesBurned?: number }>> => {
    return apiClient.post(`/sessions/${sessionId}/complete`, data);
  },

  /**
   * Cancel a workout session
   */
  cancel: async (sessionId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete(`/sessions/${sessionId}`);
  },

  /**
   * Get active sessions
   */
  getActive: async (): Promise<ApiResponse<ActiveSession[]>> => {
    return apiClient.get('/sessions/active');
  },

  /**
   * Get workout history
   */
  getHistory: async (params?: { limit?: number; offset?: number }): Promise<ApiResponse<{ sessions: WorkoutHistory[]; total: number }>> => {
    return apiClient.get('/history', { params });
  },
};
