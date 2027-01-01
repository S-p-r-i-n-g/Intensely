import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fakeSupabase, TEST_USER } from '../../jest/fakeSupabase';
import { favoritesApi, workoutsApi } from '../api';
import { WorkoutInput } from '../api/workouts';
import { useAuthStore } from '../stores';
import WorkoutExecutionScreen from '../screens/workouts/WorkoutExecutionScreen';
import { ThemeProvider } from '../theme';
import { Workout } from '../types/api';

const mockNavigation = { replace: jest.fn(), goBack: jest.fn(), popToTop: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: { workoutId: 'workout-1' } }),
}));

const Providers = ({ children }: { children: React.ReactNode }) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    }}
  >
    <ThemeProvider>{children}</ThemeProvider>
  </SafeAreaProvider>
);

beforeEach(async () => {
  jest.clearAllMocks();
  await useAuthStore.getState().initialize();
  await useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password);
});

describe('finishing a workout', () => {
  const exercise = (id: string, name: string) => ({
    id: `circuit-exercise-${id}`,
    circuitId: 'circuit-1',
    exerciseId: id,
    exerciseOrder: 0,
    exercise: { id, name, instructions: [], primaryMuscles: [] },
  });
  const workout = {
    id: 'workout-1',
    name: 'Morning Burn',
    totalCircuits: 1,
    setsPerCircuit: 2,
    intervalSeconds: 30,
    restSeconds: 15,
    warmUpSeconds: 0,
    coolDownSeconds: 0,
    circuits: [
      { id: 'circuit-1', workoutId: 'workout-1', circuitOrder: 0, exercises: [exercise('a', 'Squat'), exercise('b', 'Plank')] },
    ],
  } as unknown as Workout;

  /** Skips through every interval: 2 sets of 2 exercises and a rest. */
  const finishWorkout = async () => {
    jest.spyOn(workoutsApi, 'getByIdWithCircuits').mockResolvedValue({ data: workout });
    render(<WorkoutExecutionScreen />, { wrapper: Providers });
    await screen.findByText('Squat');
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByText('Skip'));
  };

  it('saves it to the history once', async () => {
    await finishWorkout();

    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalledWith(
      'WorkoutComplete',
      expect.objectContaining({ workoutName: 'Morning Burn', circuits: 1, exercises: 4 })
    ));
    expect(fakeSupabase.rows('workout_history')).toEqual([
      expect.objectContaining({
        user_id: TEST_USER.id,
        workout_id: 'workout-1',
        workout_snapshot: expect.objectContaining({ name: 'Morning Burn' }),
        circuits_completed: 1,
        total_exercises_completed: 4,
      }),
    ]);
  });

  it('says when saving failed, and saves on Try Again', async () => {
    fakeSupabase.failNext('POST', '/rest/v1/workout_history', { status: 500, code: 'XX000', message: 'Down' });
    await finishWorkout();

    await screen.findByText('Workout Not Saved');
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    expect(fakeSupabase.rows('workout_history')).toHaveLength(0);

    fireEvent.click(screen.getByText('Try Again'));
    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalled());
    expect(fakeSupabase.rows('workout_history')).toHaveLength(1);
  });

  it('still saves after switching to another browser tab and back', async () => {
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    });
    await finishWorkout();
    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalled());
  });
});

describe('editing a saved workout', () => {
  const input = (name: string, exercises: string[]): WorkoutInput => ({
    name,
    circuits: [{ exercises }],
    intervalSeconds: 30,
    restSeconds: 15,
    sets: 3,
    warmUpSeconds: 60,
    coolDownSeconds: 0,
  });

  const savedWorkouts = () =>
    fakeSupabase
      .rows('workouts')
      .filter((workout) => !workout.deleted_at)
      .map((workout) => {
        const circuits = fakeSupabase.rows('circuits').filter((row) => row.workout_id === workout.id);
        return {
          name: workout.name,
          exercises: fakeSupabase
            .rows('circuit_exercises')
            .filter((row) => circuits.some((circuit) => circuit.id === row.circuit_id))
            .map((row) => row.exercise_id),
        };
      });

  it('replaces the exercises and keeps the name', async () => {
    const { data: original } = await workoutsApi.create(input('Legs', ['squat']));

    const { status, data } = await workoutsApi.replace(original.id, input('Legs', ['lunge', 'plank']));

    expect(status).toBe(200);
    expect(data.id).not.toBe(original.id);
    expect(savedWorkouts()).toEqual([{ name: 'Legs', exercises: ['lunge', 'plank'] }]);
  });

  it.each(['circuits', 'circuit_exercises'])('keeps the original when saving %s fails', async (table) => {
    const { data: original } = await workoutsApi.create(input('Legs', ['squat']));
    fakeSupabase.failNext('POST', `/rest/v1/${table}`, { status: 500, code: 'XX000', message: 'Down' });

    const { status } = await workoutsApi.replace(original.id, input('Legs', ['lunge']));

    expect(status).toBe(500);
    expect(savedWorkouts()).toEqual([{ name: 'Legs', exercises: ['squat'] }]);
  });

  it('refuses a name another workout already has, and changes nothing', async () => {
    await workoutsApi.create(input('Arms', ['push-up']));
    const { data: original } = await workoutsApi.create(input('Legs', ['squat']));

    const { message } = await workoutsApi.replace(original.id, input('Arms', ['lunge']));

    expect(message).toContain('already have a workout named "Arms"');
    expect(savedWorkouts()).toEqual([
      { name: 'Arms', exercises: ['push-up'] },
      { name: 'Legs', exercises: ['squat'] },
    ]);
  });
});

describe('favorites', () => {
  it('adds and removes a favorite exercise', async () => {
    await favoritesApi.addExercise('squat');
    await favoritesApi.addExercise('plank');
    await favoritesApi.addExercise('squat'); // already a favorite, not an error
    expect(await favoritesApi.getExerciseIds()).toEqual(['squat', 'plank']);

    await favoritesApi.removeExercise('squat');
    expect(await favoritesApi.getExerciseIds()).toEqual(['plank']);
  });

  it('reports a failure instead of hiding it', async () => {
    fakeSupabase.failNext('POST', '/rest/v1/favorite_exercises', { status: 403, code: '42501', message: 'Denied' });
    await expect(favoritesApi.addExercise('squat')).rejects.toMatchObject({ code: '42501' });
  });
});
