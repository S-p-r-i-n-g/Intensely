import { Exercise } from '../types/api';

/** Supabase returns snake_case columns; the app uses camelCase. */
export interface DbExerciseRow {
  id: string;
  name: string;
  slug: string;
  family_id?: string | null;
  created_by?: string | null;
  primary_category: string;
  difficulty: string;
  primary_muscles: string[] | null;
  secondary_muscles: string[] | null;
  equipment: string[] | null;
  hict_suitable: boolean;
  small_space: boolean;
  quiet: boolean;
  cardio_intensive: boolean;
  strength_focus: boolean;
  mobility_focus: boolean;
  minimal_transition: boolean;
  beginner_friendly: boolean;
  is_verified: boolean;
  movement_pattern?: string | null;
  mechanic?: string | null;
  description?: string | null;
  instructions: string[] | null;
  tips: string[] | null;
  common_mistakes?: string[] | null;
  thumbnail_url?: string | null;
  gif_url?: string | null;
  video_url?: string | null;
  default_reps?: number | null;
  default_duration_seconds?: number | null;
  calories_per_minute?: number | string | null;
}

export const mapDbExercise = (row: DbExerciseRow): Exercise => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  familyId: row.family_id ?? undefined,
  createdBy: row.created_by ?? undefined,
  primaryCategory: row.primary_category,
  difficulty: row.difficulty,
  primaryMuscles: row.primary_muscles ?? [],
  secondaryMuscles: row.secondary_muscles ?? [],
  equipment: row.equipment ?? [],
  hictSuitable: row.hict_suitable,
  smallSpace: row.small_space,
  quiet: row.quiet,
  cardioIntensive: row.cardio_intensive,
  strengthFocus: row.strength_focus,
  mobilityFocus: row.mobility_focus,
  minimalTransition: row.minimal_transition,
  beginnerFriendly: row.beginner_friendly,
  isVerified: row.is_verified,
  movementPattern: row.movement_pattern ?? undefined,
  mechanic: row.mechanic ?? undefined,
  description: row.description ?? undefined,
  instructions: row.instructions ?? [],
  tips: row.tips ?? [],
  commonMistakes: row.common_mistakes ?? [],
  thumbnailUrl: row.thumbnail_url ?? undefined,
  gifUrl: row.gif_url ?? undefined,
  videoUrl: row.video_url ?? undefined,
  defaultReps: row.default_reps ?? undefined,
  defaultDurationSeconds: row.default_duration_seconds ?? undefined,
  caloriesPerMinute:
    row.calories_per_minute == null ? undefined : Number(row.calories_per_minute),
});
