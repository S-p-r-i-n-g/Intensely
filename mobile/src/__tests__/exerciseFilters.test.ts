import { Exercise } from '../types/api';
import { ExercisePickerFilters, filterExercises } from '../utils/exerciseFilters';

const exercise = (name: string, values: Partial<Exercise>) =>
  ({
    id: name,
    name,
    primaryCategory: 'core',
    difficulty: 'beginner',
    primaryMuscles: [],
    equipment: ['bodyweight'],
    quiet: true,
    ...values,
  }) as unknown as Exercise;

const exercises = [
  exercise('Plank', {}),
  exercise('Pullups', { primaryCategory: 'upper_body', equipment: ['bodyweight', 'pull-up-bar'] }),
  exercise('Pushups', { primaryCategory: 'upper_body', primaryMuscles: ['chest'], equipment: [] }),
  exercise('Tuck Jumps', { primaryCategory: 'plyometric', difficulty: 'intermediate', quiet: false }),
  exercise('High Knees', { primaryCategory: 'cardio', quiet: false }),
];

const names = (filters: Partial<ExercisePickerFilters>) =>
  filterExercises(exercises, { search: '', bodyAreas: [], practical: [], favoriteIds: null, ...filters }).map(
    ({ name }) => name
  );

it('shows everything without filters', () => {
  expect(names({})).toHaveLength(5);
});

it('shows exercises in any chosen body area, with jumps under cardio', () => {
  expect(names({ bodyAreas: ['cardio'] })).toEqual(['Tuck Jumps', 'High Knees']);
  expect(names({ bodyAreas: ['core', 'upper'] })).toEqual(['Plank', 'Pullups', 'Pushups']);
});

it('shows only exercises that match every practical filter', () => {
  expect(names({ practical: ['noEquipment'] })).not.toContain('Pullups');
  expect(names({ practical: ['noEquipment', 'noJumping'] })).toEqual(['Plank', 'Pushups']);
  expect(names({ practical: ['beginner'] })).not.toContain('Tuck Jumps');
});

it('combines body area, favorites and search', () => {
  const favoriteIds = new Set(['Plank', 'Pushups']);
  expect(names({ bodyAreas: ['upper'], favoriteIds })).toEqual(['Pushups']);
  expect(names({ search: ' CHEST ' })).toEqual(['Pushups']);
  expect(names({ favoriteIds: new Set() })).toEqual([]);
});
