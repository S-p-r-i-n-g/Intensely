import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TEST_USER } from '../../jest/fakeSupabase';
import { historyApi, workoutsApi } from '../api';
import { AppNavigator } from '../navigation/AppNavigator';
import { AppStackParamList } from '../navigation/types';
import { useAuthStore } from '../stores';
import { ThemeProvider } from '../theme';
import { Workout } from '../types/api';
import { getNextWork } from '../utils/workoutTiming';

const exercises = ['Squat', 'Plank'].map((name, index) => ({
  id: name,
  exerciseId: name,
  exerciseOrder: index,
  exercise: { id: name, name, instructions: [], primaryMuscles: [] },
}));

const workout = (id: string, name: string) =>
  ({
    id,
    name,
    createdBy: TEST_USER.id,
    totalCircuits: 1,
    setsPerCircuit: 1,
    intervalSeconds: 30,
    restSeconds: 10,
    warmUpSeconds: 0,
    coolDownSeconds: 0,
    estimatedDurationMinutes: 2,
    difficultyLevel: 'beginner',
    circuits: [{ id: `${id}-c`, exercises }],
  }) as unknown as Workout;

const openApp = async () => {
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
  await act(async () => {});
  return ref;
};

const mockHistory = (workouts: { workoutId?: string; name: string }[]) =>
  jest.spyOn(historyApi, 'getCompleted').mockResolvedValue({
    workouts: workouts.map((item, index) => ({ id: `h${index}`, completedAt: '2026-12-31T10:00:00Z', ...item })),
    hasMore: false,
  });

beforeEach(async () => {
  jest.restoreAllMocks();
  await useAuthStore.getState().initialize();
  await useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password);
  const saved = [workout('1', 'Morning'), workout('2', 'Evening')];
  jest.spyOn(workoutsApi, 'getAll').mockResolvedValue({ data: saved } as never);
  jest.spyOn(workoutsApi, 'getByIdWithCircuits').mockImplementation(
    async (id) => ({ data: saved.find((item) => item.id === id) }) as never
  );
});

it('starts the last workout from Home, and returns Home after quitting', async () => {
  mockHistory([{ workoutId: '2', name: 'Evening' }]);
  const ref = await openApp();
  await act(async () => fireEvent.click(screen.getByLabelText('Start Evening')));
  expect(ref.getCurrentRoute()).toMatchObject({ name: 'WorkoutExecution', params: { workoutId: '2' } });

  await act(async () => fireEvent.click(screen.getByLabelText('Quit workout')));
  await act(async () => fireEvent.click(screen.getByText('Quit')));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 150)));
  expect(ref.getCurrentRoute()?.name).toBe('Home');
});

it('finds the last workout by name after it was edited, and skips deleted ones', async () => {
  mockHistory([{ name: 'Deleted' }, { workoutId: 'old-id', name: 'Evening' }]);
  await openApp();
  expect(screen.getByLabelText('Start Evening')).toBeTruthy();
});

it('starts a workout straight from the list', async () => {
  mockHistory([]);
  const ref = await openApp();
  await act(async () => ref.navigate('Tabs', { screen: 'Workouts' }));
  await act(async () => fireEvent.click(screen.getAllByLabelText('Start Evening').pop()!));
  expect(ref.getCurrentRoute()?.name).toBe('WorkoutExecution');
});

it('knows the next exercise during a rest', () => {
  const twoSets = { ...workout('1', 'Morning'), setsPerCircuit: 2 };
  const rest = { circuit: 0, set: 0, exercise: 1, interval: 'rest' as const };
  expect(getNextWork(twoSets, rest)).toEqual({ circuit: 0, set: 1, exercise: 0, interval: 'work' });
  expect(getNextWork(twoSets, { ...rest, set: 1 })).toBeNull();
});
