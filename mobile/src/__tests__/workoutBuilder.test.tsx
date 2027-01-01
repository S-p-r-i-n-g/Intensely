import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TEST_USER } from '../../jest/fakeSupabase';
import { exercisesApi, favoritesApi, workoutsApi } from '../api';
import { AppNavigator } from '../navigation/AppNavigator';
import { AppStackParamList } from '../navigation/types';
import { useAuthStore } from '../stores';
import { useWorkoutStore } from '../stores/workoutStore';
import { ThemeProvider } from '../theme';
import { Exercise } from '../types/api';

const exercise = (id: string, name: string) =>
  ({ id, name, difficulty: 'beginner', primaryMuscles: [], equipment: [] }) as unknown as Exercise;

const openBuilder = async () => {
  const ref = createNavigationContainerRef<AppStackParamList>();
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <ThemeProvider>
        <NavigationContainer ref={ref}>
          <AppNavigator />
        </NavigationContainer>
      </ThemeProvider>
    </SafeAreaProvider>
  );
  await act(async () => ref.navigate('NewWorkout', useWorkoutStore.getState().draft ?? undefined));
  return ref;
};

const routeNames = (ref: Awaited<ReturnType<typeof openBuilder>>) =>
  ref.getRootState()!.routes.map((route) => route.name);

const pickSquat = async () => {
  await act(async () => fireEvent.click(screen.getByText('Select Exercises')));
  await act(async () => fireEvent.click(await screen.findByText('Squat')));
  await act(async () => fireEvent.click(screen.getByText('Confirm Selection (1)')));
};

beforeEach(async () => {
  jest.restoreAllMocks();
  useWorkoutStore.getState().clearDraft();
  await useAuthStore.getState().initialize();
  await useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password);
  jest.spyOn(exercisesApi, 'getAll').mockResolvedValue([exercise('a', 'Squat'), exercise('b', 'Plank')]);
  jest.spyOn(favoritesApi, 'getExerciseIds').mockResolvedValue([]);
});

it('returns to the same builder after picking exercises', async () => {
  const ref = await openBuilder();
  await pickSquat();

  expect(routeNames(ref)).toEqual(['Tabs', 'NewWorkout']);
  expect(await screen.findByText('Edit Exercises')).toBeTruthy();
});

it('shows a short description on each exercise that has one', async () => {
  jest.spyOn(exercisesApi, 'getAll').mockResolvedValue([
    { ...exercise('a', 'Squat'), description: 'Sit your hips back and down, then stand.' },
    { ...exercise('b', 'Plank'), description: ' ' },
  ]);
  await openBuilder();
  await act(async () => fireEvent.click(screen.getByText('Select Exercises')));

  const textOf = (name: string) =>
    screen.getAllByRole('checkbox').find((tile) => tile.textContent?.startsWith(name))?.textContent;
  await screen.findByText('Squat');
  expect(textOf('Squat')).toBe('SquatSit your hips back and down, then stand.');
  expect(textOf('Plank')).toBe('Plank');
});

it('filters by body area and keeps the exercises already picked', async () => {
  jest.spyOn(exercisesApi, 'getAll').mockResolvedValue([
    { ...exercise('a', 'Squat'), primaryCategory: 'lower_body' },
    { ...exercise('b', 'Plank'), primaryCategory: 'core' },
  ]);
  await openBuilder();
  await act(async () => fireEvent.click(screen.getByText('Select Exercises')));
  await act(async () => fireEvent.click(await screen.findByText('Squat')));
  await act(async () => fireEvent.click(screen.getByText('Core')));

  expect(screen.queryByText('Squat')).toBeNull();
  expect(screen.getByText('Plank')).toBeTruthy();
  expect(screen.getByText('Confirm Selection (1)')).toBeTruthy();

  await act(async () => fireEvent.click(screen.getByText('Core')));
  await act(async () => fireEvent.click(screen.getByText('Mobility')));
  await act(async () => fireEvent.click(screen.getByText('Clear Filters')));
  expect(screen.getByText('Squat')).toBeTruthy();
});

it('keeps an unfinished workout when the builder is closed and opened again', async () => {
  const ref = await openBuilder();
  await pickSquat();
  await act(async () => ref.goBack());
  await act(async () => ref.navigate('NewWorkout', useWorkoutStore.getState().draft ?? undefined));

  expect(await screen.findByText('Edit Exercises')).toBeTruthy();
});

it('starts empty after the workout is saved', async () => {
  jest.spyOn(workoutsApi, 'create').mockResolvedValue({ data: { id: 'new' } } as never);
  const ref = await openBuilder();
  await pickSquat();
  await act(async () => fireEvent.click(screen.getByText('Save Workout')));
  fireEvent.change(screen.getByPlaceholderText('e.g., Morning HIIT'), { target: { value: 'Legs' } });
  await act(async () => fireEvent.click(screen.getByText('Save')));

  await waitFor(() => expect(routeNames(ref)).not.toContain('NewWorkout'));
  expect(useWorkoutStore.getState().draft).toBeNull();
});
