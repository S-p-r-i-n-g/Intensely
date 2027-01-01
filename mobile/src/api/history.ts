import { supabase } from '../config/supabase';
import { WorkoutHistoryItem } from '../types/api';

/**
 * Workout History API Service
 * Reads completed workouts from Supabase directly.
 * Throws on failure so that callers can tell an error from an empty history.
 */

export const HISTORY_PAGE_SIZE = 20;

interface DbWorkoutHistoryRow {
  id: string;
  workout_id: string | null;
  completed_at: string;
  duration_seconds: number | null;
  estimated_calories_burned: number | string | null;
  // The workout as it was when it was done, so later edits or deletes don't change history
  snapshot_name: string | null;
  workouts: { name: string } | null;
}

// The timestamp columns have no time zone and hold UTC, but JS reads a
// timestamp without an offset as local time.
const toUtcIso = (timestamp: string): string =>
  /(Z|[+-]\d{2}:?\d{2})$/.test(timestamp) ? timestamp : `${timestamp}Z`;

const mapDbHistory = (row: DbWorkoutHistoryRow): WorkoutHistoryItem => ({
  id: row.id,
  workoutId: row.workout_id ?? undefined,
  name: row.snapshot_name || row.workouts?.name || 'Workout',
  completedAt: toUtcIso(row.completed_at),
  durationSeconds: row.duration_seconds ?? undefined,
  caloriesBurned:
    row.estimated_calories_burned === null ? undefined : Number(row.estimated_calories_burned),
});

export const historyApi = {
  /**
   * Get one page of the signed-in user's completed workouts, newest first
   */
  getCompleted: async (offset = 0): Promise<{ workouts: WorkoutHistoryItem[]; hasMore: boolean }> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('You must be signed in to see your workout history.');

    // Ask for one extra row to learn whether another page exists
    const { data, error } = await supabase
      .from('workout_history')
      .select('id, workout_id, completed_at, duration_seconds, estimated_calories_burned, snapshot_name:workout_snapshot->>name, workouts(name)')
      .eq('user_id', session.user.id)
      .not('completed_at', 'is', null)
      .order('completed_at', { ascending: false })
      .order('id')
      .range(offset, offset + HISTORY_PAGE_SIZE);

    if (error) throw error;

    const rows = (data || []) as unknown as DbWorkoutHistoryRow[];
    return {
      workouts: rows.slice(0, HISTORY_PAGE_SIZE).map(mapDbHistory),
      hasMore: rows.length > HISTORY_PAGE_SIZE,
    };
  },
};
