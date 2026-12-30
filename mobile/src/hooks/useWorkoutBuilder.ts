/**
 * useWorkoutBuilder Hook
 * Manages complex workout builder state with reducer pattern
 * Handles Sync/Customize logic for exercises across circuits
 */

import { useReducer, useCallback } from 'react';
import { getWorkoutSeconds } from '../utils/workoutTiming';

export type ChipMetric = {
  value: string;
  label: string;
};

export type SettingsGroups = {
  structure: ChipMetric[];
  timing: ChipMetric[];
};

export type ExerciseGroup = {
  label: string;
  exerciseIds: string[];
};

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export type DifficultyResult = {
  label: 'Beginner' | 'Intermediate' | 'Advanced';
  level: DifficultyLevel;
  color: string;
  score: number;
};

// Difficulty color constants (from design.md v1.3)
export const DIFFICULTY_COLORS = {
  beginner: '#15803D',    // success.500
  intermediate: '#1D4ED8', // accent.500
  advanced: '#D92D20',     // primary.500
} as const;

export type WorkoutSettings = {
  work: number;      // Work interval in seconds
  rest: number;      // Rest interval in seconds
  warmUp: number;    // Warm up duration in seconds
  coolDown: number;  // Cool down duration in seconds
  circuits: number;  // Number of circuits
  sets: number;      // Sets per circuit
};

export type WorkoutState = {
  name: string;
  settings: WorkoutSettings;
  isSynced: boolean;  // Whether all circuits share the same exercises
  exercises: Record<number, string[]>;  // Key is circuit index: 0, 1, 2...
  activeCircuitTab: number;
  isSettingsExpanded: boolean;
  isExercisesExpanded: boolean;
};

type Action =
  | { type: 'SET_NAME'; payload: string }
  | { type: 'SET_SETTING'; payload: { key: keyof WorkoutSettings; value: number } }
  | { type: 'SET_SYNCED'; payload: boolean }
  | { type: 'SET_EXERCISES'; payload: { circuitIndex: number; exerciseIds: string[] } }
  | { type: 'SET_TAB'; payload: number }
  | { type: 'TOGGLE_SETTINGS' }
  | { type: 'TOGGLE_EXERCISES' }
  | { type: 'RESET' }
  | { type: 'LOAD_WORKOUT'; payload: Partial<WorkoutState> };

const DEFAULT_SETTINGS: WorkoutSettings = {
  work: 30,
  rest: 60,
  warmUp: 0,
  coolDown: 0,
  circuits: 3,
  sets: 3,
};

const initialState: WorkoutState = {
  name: '',
  settings: DEFAULT_SETTINGS,
  isSynced: true,
  exercises: { 0: [] },
  activeCircuitTab: 0,
  isSettingsExpanded: false,
  isExercisesExpanded: true,
};

function workoutReducer(state: WorkoutState, action: Action): WorkoutState {
  switch (action.type) {
    case 'SET_NAME':
      return { ...state, name: action.payload };

    case 'SET_SETTING': {
      const newSettings = { ...state.settings, [action.payload.key]: action.payload.value };

      // If circuits changed and we're in customize mode, adjust exercises
      if (action.payload.key === 'circuits' && !state.isSynced) {
        const newCircuits = action.payload.value;
        const newExercises = { ...state.exercises };

        // Add new circuit entries if needed
        for (let i = 0; i < newCircuits; i++) {
          if (!newExercises[i]) {
            // Clone from circuit 0 if available
            newExercises[i] = [...(state.exercises[0] || [])];
          }
        }

        // Remove excess circuit entries
        Object.keys(newExercises).forEach(key => {
          const index = parseInt(key, 10);
          if (index >= newCircuits) {
            delete newExercises[index];
          }
        });

        // Adjust active tab if needed
        const newActiveTab = state.activeCircuitTab >= newCircuits
          ? newCircuits - 1
          : state.activeCircuitTab;

        return {
          ...state,
          settings: newSettings,
          exercises: newExercises,
          activeCircuitTab: newActiveTab,
        };
      }

      return { ...state, settings: newSettings };
    }

    case 'SET_SYNCED': {
      const newIsSynced = action.payload;
      let newExercises = { ...state.exercises };

      if (!newIsSynced) {
        // Sync → Customize: Clone circuit 0 exercises to all circuits
        const baseExercises = state.exercises[0] || [];
        for (let i = 1; i < state.settings.circuits; i++) {
          newExercises[i] = [...baseExercises];
        }
      } else {
        // Customize → Sync: Collapse to circuit 0 only
        newExercises = { 0: [...(state.exercises[0] || [])] };
      }

      return {
        ...state,
        isSynced: newIsSynced,
        exercises: newExercises,
        activeCircuitTab: 0
      };
    }

    case 'SET_EXERCISES':
      return {
        ...state,
        exercises: {
          ...state.exercises,
          [action.payload.circuitIndex]: action.payload.exerciseIds,
        },
      };

    case 'SET_TAB':
      return { ...state, activeCircuitTab: action.payload };

    case 'TOGGLE_SETTINGS':
      return { ...state, isSettingsExpanded: !state.isSettingsExpanded };

    case 'TOGGLE_EXERCISES':
      return { ...state, isExercisesExpanded: !state.isExercisesExpanded };

    case 'RESET':
      return initialState;

    case 'LOAD_WORKOUT':
      return { ...state, ...action.payload };

    default:
      return state;
  }
}

export function useWorkoutBuilder(initial?: Partial<WorkoutState>) {
  const [state, dispatch] = useReducer(
    workoutReducer,
    initial ? { ...initialState, ...initial } : initialState
  );

  const setName = useCallback((name: string) => {
    dispatch({ type: 'SET_NAME', payload: name });
  }, []);

  const setSetting = useCallback((key: keyof WorkoutSettings, value: number) => {
    dispatch({ type: 'SET_SETTING', payload: { key, value } });
  }, []);

  const setSynced = useCallback((value: boolean) => {
    dispatch({ type: 'SET_SYNCED', payload: value });
  }, []);

  const setExercises = useCallback((circuitIndex: number, exerciseIds: string[]) => {
    dispatch({ type: 'SET_EXERCISES', payload: { circuitIndex, exerciseIds } });
  }, []);

  const setActiveTab = useCallback((tab: number) => {
    dispatch({ type: 'SET_TAB', payload: tab });
  }, []);

  const toggleSettings = useCallback(() => {
    dispatch({ type: 'TOGGLE_SETTINGS' });
  }, []);

  const toggleExercises = useCallback(() => {
    dispatch({ type: 'TOGGLE_EXERCISES' });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  const loadWorkout = useCallback((workout: Partial<WorkoutState>) => {
    dispatch({ type: 'LOAD_WORKOUT', payload: workout });
  }, []);

  // Get exercises for the current active circuit (or circuit 0 if synced)
  const getCurrentExercises = useCallback(() => {
    if (!state.isSynced) {
      return state.exercises[state.activeCircuitTab] || [];
    }
    return state.exercises[0] || [];
  }, [state.isSynced, state.exercises, state.activeCircuitTab]);

  // Get the circuit index to use for exercise operations
  const getActiveCircuitIndex = useCallback(() => {
    return !state.isSynced ? state.activeCircuitTab : 0;
  }, [state.isSynced, state.activeCircuitTab]);

  // Calculate estimated duration in minutes
  const getEstimatedDuration = useCallback(() => {
    const { work, rest, warmUp, coolDown, circuits, sets } = state.settings;
    const exercisesPerCircuit = Array.from({ length: circuits }, (_, i) =>
      ((state.isSynced ? undefined : state.exercises[i]) ?? state.exercises[0] ?? []).length
    );
    if (exercisesPerCircuit.every((count) => count === 0)) return 0;

    return Math.ceil(
      getWorkoutSeconds({
        exercisesPerCircuit,
        sets,
        workSeconds: work,
        restSeconds: rest,
        warmUpSeconds: warmUp,
        coolDownSeconds: coolDown,
      }) / 60
    );
  }, [state.settings, state.exercises, state.isSynced]);

  // Generate grouped settings metrics for chip-based display
  const getSettingsGroups = useCallback((): SettingsGroups => {
    const { work, rest, circuits, sets, warmUp, coolDown } = state.settings;
    const structure: ChipMetric[] = [
      { value: `${circuits}`, label: 'Circuits' },
      { value: `${sets}`, label: 'Sets' },
    ];
    const timing: ChipMetric[] = [
      { value: `${work}s`, label: 'Work' },
      { value: `${rest}s`, label: 'Rest' },
    ];
    if (warmUp > 0) timing.push({ value: `${warmUp / 60}m`, label: 'Warm Up' });
    if (coolDown > 0) timing.push({ value: `${coolDown / 60}m`, label: 'Cool Down' });
    return { structure, timing };
  }, [state.settings]);

  // Generate exercise metrics for chip-based display
  const getExercisesMetrics = useCallback((): ChipMetric[] => {
    const count = state.exercises[0]?.length || 0;
    if (!state.isSynced) {
      return Array.from(
        { length: state.settings.circuits },
        (_, i) => ({ value: `${(state.exercises[i] || []).length}`, label: `C${i + 1}` })
      );
    }
    if (count === 0) return [{ value: '0', label: 'Exercises' }];
    return [
      { value: `${count}`, label: `Exercise${count !== 1 ? 's' : ''}` },
      { value: 'All', label: 'Circuits' },
    ];
  }, [state.exercises, state.isSynced, state.settings.circuits]);

  // Get exercise IDs organized by circuit groups
  const getExerciseGroups = useCallback((): ExerciseGroup[] => {
    if (state.isSynced) {
      return [{ label: 'All', exerciseIds: state.exercises[0] || [] }];
    }
    return Array.from(
      { length: state.settings.circuits },
      (_, i) => ({ label: `C${i + 1}`, exerciseIds: state.exercises[i] || [] })
    );
  }, [state.exercises, state.isSynced, state.settings.circuits]);

  // Get total unique exercises across all circuits
  const getTotalExercises = useCallback(() => {
    const uniqueIds = new Set<string>();
    Object.values(state.exercises).forEach((ids) => {
      ids.forEach((id) => uniqueIds.add(id));
    });
    return uniqueIds.size;
  }, [state.exercises]);

  /**
   * Infer workout difficulty using design.md v1.3 formula:
   * Final Score = Volume Score × Intensity Multiplier × Exercise Multiplier
   *
   * @param avgExerciseDifficulty - Average difficulty of selected exercises (1-3 scale)
   *   - 1 = beginner, 2 = intermediate, 3 = advanced
   *   - Default: 1.5 if no exercises selected
   */
  const getDifficulty = useCallback((avgExerciseDifficulty: number = 1.5): DifficultyResult => {
    const { circuits, sets, work, rest } = state.settings;
    const totalExercises = getTotalExercises();

    // Volume Score = (Total Exercises × Circuits × Sets) / 10
    const volumeScore = (totalExercises * circuits * sets) / 10;

    // Intensity Multiplier = Work Interval / Rest Interval
    // Prevent division by zero
    const intensityMultiplier = rest > 0 ? work / rest : 1;

    // Exercise Multiplier = average difficulty (1-3 scale)
    const exerciseMultiplier = avgExerciseDifficulty;

    // Final Score = Volume × Intensity × Exercise
    const score = volumeScore * intensityMultiplier * exerciseMultiplier;

    // Categories from design.md v1.3:
    // Beginner: < 5, Intermediate: 5-12, Advanced: > 12
    if (score > 12) {
      return {
        label: 'Advanced',
        level: 'advanced',
        color: DIFFICULTY_COLORS.advanced,
        score,
      };
    }
    if (score >= 5) {
      return {
        label: 'Intermediate',
        level: 'intermediate',
        color: DIFFICULTY_COLORS.intermediate,
        score,
      };
    }
    return {
      label: 'Beginner',
      level: 'beginner',
      color: DIFFICULTY_COLORS.beginner,
      score,
    };
  }, [state.settings, getTotalExercises]);

  return {
    state,
    dispatch,
    // Actions
    setName,
    setSetting,
    setSynced,
    setExercises,
    setActiveTab,
    toggleSettings,
    toggleExercises,
    reset,
    loadWorkout,
    // Computed
    getCurrentExercises,
    getActiveCircuitIndex,
    getEstimatedDuration,
    getSettingsGroups,
    getExercisesMetrics,
    getExerciseGroups,
    getTotalExercises,
    getDifficulty,
  };
}

export type UseWorkoutBuilderReturn = ReturnType<typeof useWorkoutBuilder>;
