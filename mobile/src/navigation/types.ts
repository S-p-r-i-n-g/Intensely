/**
 * Navigation Type Definitions
 * Type-safe navigation for React Navigation
 */

import { NavigatorScreenParams } from '@react-navigation/native';
import { Exercise } from '../types/api';

// Auth Stack
export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

// Bottom tabs
export type TabParamList = {
  Home: undefined;
  Workouts: undefined;
  History: undefined;
  Exercises: undefined;
};

// The signed-in app: the tabs, and the screens that open on top of them
export type AppStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  NewWorkout: {
    workoutId?: string; // If provided, we're editing an existing workout
    selectedExerciseIds?: string[];
    circuitIndex?: number;
    workoutName?: string;
    circuits?: number;
    setsPerCircuit?: number;
    workInterval?: number;
    restInterval?: number;
    warmUp?: number;
    coolDown?: number;
    isSynced?: boolean;
    exercisesJson?: string; // JSON-encoded Record<number, string[]> for all circuits
  } | undefined;
  ExerciseSelection: {
    workoutId?: string; // Set when picking exercises for an existing workout
    selectedIds?: string[];
    circuitIndex?: number;
    workoutName?: string;
    circuits?: number;
    setsPerCircuit?: number;
    workInterval?: number;
    restInterval?: number;
    warmUp?: number;
    coolDown?: number;
    isSynced?: boolean;
    exercisesJson?: string; // JSON-encoded Record<number, string[]> for all circuits
  };
  WorkoutPreview: { workoutId: string };
  WorkoutExecution: { workoutId: string };
  WorkoutComplete: {
    workoutName: string;
    durationSeconds: number;
    circuits: number;
    exercises: number;
    caloriesBurned?: number;
  };
  ExerciseDetail: { exerciseId: string };
  CreateExercise: { exercise?: Partial<Exercise> } | undefined;
  Profile: undefined;
  Preferences: undefined;
  EditProfile: undefined;
};

// Root Navigator
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  Main: NavigatorScreenParams<AppStackParamList>;
  ResetPassword: undefined;
};

// Helper types for navigation
declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
