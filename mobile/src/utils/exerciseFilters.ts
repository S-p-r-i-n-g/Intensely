import type { Exercise } from '../types/api';

type FilterableExercise = Pick<
  Exercise,
  'id' | 'name' | 'description' | 'primaryCategory' | 'difficulty' | 'primaryMuscles' | 'equipment' | 'quiet'
>;

/** Jumping exercises are stored as their own category, but people look for them under cardio */
export const BODY_AREAS = [
  { key: 'upper', label: 'Upper Body', categories: ['upper_body'] },
  { key: 'lower', label: 'Lower Body', categories: ['lower_body'] },
  { key: 'core', label: 'Core', categories: ['core'] },
  { key: 'full', label: 'Full Body', categories: ['full_body'] },
  { key: 'cardio', label: 'Cardio', categories: ['cardio', 'plyometric'] },
  { key: 'mobility', label: 'Mobility', categories: ['mobility'] },
] as const;

export type BodyArea = (typeof BODY_AREAS)[number]['key'];

export const PRACTICAL_FILTERS = [
  { key: 'noEquipment', label: 'No Equipment' },
  { key: 'noJumping', label: 'No Jumping' },
  { key: 'beginner', label: 'Beginner' },
] as const;

export type PracticalFilter = (typeof PRACTICAL_FILTERS)[number]['key'];

const PRACTICAL_CHECKS: Record<PracticalFilter, (exercise: FilterableExercise) => boolean> = {
  noEquipment: (exercise) => (exercise.equipment ?? []).every((item) => item === 'bodyweight'),
  // "quiet" is false exactly for exercises with jumping, running or hard landings
  noJumping: (exercise) => exercise.quiet,
  beginner: (exercise) => exercise.difficulty === 'beginner',
};

export interface ExercisePickerFilters {
  search: string;
  /** An exercise matches if it is in any of these. Empty means every body area. */
  bodyAreas: BodyArea[];
  /** An exercise must match all of these */
  practical: PracticalFilter[];
  /** Only these exercises, or null for no limit */
  favoriteIds: Set<string> | null;
}

export const filterExercises = <T extends FilterableExercise>(
  exercises: T[],
  { search, bodyAreas, practical, favoriteIds }: ExercisePickerFilters
): T[] => {
  const query = search.trim().toLowerCase();
  const categories: string[] = BODY_AREAS.filter((area) => bodyAreas.includes(area.key)).flatMap(
    (area) => [...area.categories]
  );

  return exercises.filter(
    (exercise) =>
      (categories.length === 0 || categories.includes(exercise.primaryCategory)) &&
      practical.every((key) => PRACTICAL_CHECKS[key](exercise)) &&
      (!favoriteIds || favoriteIds.has(exercise.id)) &&
      (!query ||
        exercise.name.toLowerCase().includes(query) ||
        exercise.description?.toLowerCase().includes(query) ||
        exercise.primaryMuscles?.some((muscle) => muscle.toLowerCase().includes(query)))
  );
};
