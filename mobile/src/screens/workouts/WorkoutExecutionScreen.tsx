import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Button, SkeletonLoader, SkeletonText, SkeletonButton } from '../../components/ui';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { HomeStackParamList } from '../../navigation/types';
import { workoutsApi, sessionsApi } from '../../api';
import type { Workout, CompletedWorkout } from '../../types/api';
import { createUuid } from '../../utils/uuid';
import { withTimeout } from '../../utils/timeout';
import { showAlert } from '../../utils/alert';
import { CIRCUIT_REST_SECONDS } from '../../utils/workoutTiming';
import { useTheme } from '../../theme';
import { colors, spacing, borderRadius } from '../../tokens';

type NavigationProp = NativeStackNavigationProp<HomeStackParamList, 'WorkoutExecution'>;
type RoutePropType = RouteProp<HomeStackParamList, 'WorkoutExecution'>;

const { width } = Dimensions.get('window');

// The controls are disabled while saving, so a save must never wait forever
const SAVE_TIMEOUT_MS = 15000;

type IntervalType = 'warmUp' | 'work' | 'rest' | 'circuitRest' | 'coolDown';

const INTERVAL_LABELS: Record<IntervalType, string> = {
  warmUp: 'WARM UP',
  work: 'WORK',
  rest: 'REST',
  circuitRest: 'CIRCUIT REST',
  coolDown: 'COOL DOWN',
};

const WorkoutExecutionScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RoutePropType>();
  const { theme } = useTheme();

  // Workout data
  const [workout, setWorkout] = useState<Workout | null>(null);

  // Progress tracking
  const [currentCircuitIndex, setCurrentCircuitIndex] = useState(0);
  const [currentSetIndex, setCurrentSetIndex] = useState(0);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);

  // Timer state
  const [intervalType, setIntervalType] = useState<IntervalType>('work');
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [totalElapsedTime, setTotalElapsedTime] = useState(0);
  const [showQuitModal, setShowQuitModal] = useState(false);

  // Saving the finished workout
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedAtRef = useRef(new Date().toISOString());
  const completedWorkoutRef = useRef<CompletedWorkout | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shouldAutoProgressRef = useRef(true);

  useEffect(() => {
    loadWorkoutAndStartSession();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    };
  }, []);

  // Auto-restart timer when exercise/set/circuit changes or time is reset
  useEffect(() => {
    if (workout && !isPaused && timeRemaining > 0 && shouldAutoProgressRef.current) {
      console.log('Timer restart triggered:', {
        exercise: currentExerciseIndex,
        set: currentSetIndex,
        circuit: currentCircuitIndex,
        intervalType,
        timeRemaining
      });
      // Clear any existing timer
      if (timerRef.current) clearInterval(timerRef.current);

      // Start new timer
      timerRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            // Timer reached 0, move to next interval on next tick
            if (timerRef.current) clearInterval(timerRef.current);
            setTimeout(() => moveToNextInterval(), 0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [workout, currentExerciseIndex, currentSetIndex, currentCircuitIndex, intervalType, timeRemaining, isPaused]);

  const loadWorkoutAndStartSession = async () => {
    try {
      shouldAutoProgressRef.current = false; // Prevent auto-start during load
      const response = await workoutsApi.getByIdWithCircuits(route.params.workoutId);
      const workoutData = response.data;
      if (!workoutData.circuits?.length || workoutData.circuits.some((c) => c.exercises.length === 0)) {
        throw new Error('This workout has no exercises.');
      }
      setWorkout(workoutData);

      startedAtRef.current = new Date().toISOString();
      setIntervalType(workoutData.warmUpSeconds > 0 ? 'warmUp' : 'work');
      setTimeRemaining(workoutData.warmUpSeconds || workoutData.intervalSeconds);
      shouldAutoProgressRef.current = true;
      startElapsedTimer();
    } catch (error: unknown) {
      console.error('Failed to load workout:', error);
      showAlert('Error', 'Could not load this workout. Please try again.');
      navigation.goBack();
    }
  };


  const startElapsedTimer = () => {
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    elapsedTimerRef.current = setInterval(() => {
      setTotalElapsedTime((prev) => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
  };

  const moveToNextInterval = () => {
    if (!workout) return;

    const currentCircuit = workout.circuits![currentCircuitIndex];
    const isLastExerciseInCircuit = currentExerciseIndex === currentCircuit.exercises.length - 1;

    if (intervalType === 'work') {
      // After work interval, check if we need rest or move to next exercise
      if (isLastExerciseInCircuit) {
        // Last exercise in set - move to rest
        setIntervalType('rest');
        setTimeRemaining(workout.restSeconds);
      } else {
        // Not last exercise - move directly to next exercise (no rest)
        setCurrentExerciseIndex((prev) => prev + 1);
        setTimeRemaining(workout.intervalSeconds);
        // intervalType stays as 'work'
      }
    } else if (intervalType === 'rest') {
      // After rest, move to next set or circuit
      moveToNextSet();
    } else if (intervalType === 'coolDown') {
      completeWorkout();
    } else {
      // After the warm-up or a circuit rest, start the circuit
      setIntervalType('work');
      setTimeRemaining(workout.intervalSeconds);
    }
  };

  const moveToNextSet = () => {
    if (!workout) return;

    const isLastSet = currentSetIndex === workout.setsPerCircuit - 1;

    if (isLastSet) {
      // Move to next circuit or finish workout
      const isLastCircuit = currentCircuitIndex === workout.circuits!.length - 1;

      if (isLastCircuit) {
        if (workout.coolDownSeconds > 0) {
          setIntervalType('coolDown');
          setTimeRemaining(workout.coolDownSeconds);
        } else {
          completeWorkout();
        }
      } else {
        // Move to next circuit
        setCurrentCircuitIndex((prev) => prev + 1);
        setCurrentSetIndex(0);
        setCurrentExerciseIndex(0);
        setIntervalType('circuitRest');
        setTimeRemaining(CIRCUIT_REST_SECONDS);
      }
    } else {
      // Move to next set, back to first exercise
      setCurrentSetIndex((prev) => prev + 1);
      setCurrentExerciseIndex(0);
      setIntervalType('work');
      setTimeRemaining(workout.intervalSeconds);
    }
  };

  const moveToPreviousExercise = () => {
    if (!workout) return;

    if (currentExerciseIndex > 0) {
      setCurrentExerciseIndex(currentExerciseIndex - 1);
      setIntervalType('work');
      setTimeRemaining(workout.intervalSeconds);
    } else if (currentSetIndex > 0) {
      setCurrentSetIndex(currentSetIndex - 1);
      setCurrentExerciseIndex(workout.circuits![currentCircuitIndex].exercises.length - 1);
      setIntervalType('work');
      setTimeRemaining(workout.intervalSeconds);
    } else if (currentCircuitIndex > 0) {
      const prevCircuit = workout.circuits![currentCircuitIndex - 1];
      setCurrentCircuitIndex(currentCircuitIndex - 1);
      setCurrentSetIndex(workout.setsPerCircuit - 1);
      setCurrentExerciseIndex(prevCircuit.exercises.length - 1);
      setIntervalType('work');
      setTimeRemaining(workout.intervalSeconds);
    }
  };

  const togglePause = () => {
    if (isPaused) {
      // Resume - useEffect will restart countdown timer
      startElapsedTimer();
      setIsPaused(false);
    } else {
      stopTimer();
      setIsPaused(true);
    }
  };

  const completeWorkout = () => {
    // Finishing twice (e.g. a double tap on Skip) must not save twice
    if (!workout || completedWorkoutRef.current) return;

    stopTimer();
    shouldAutoProgressRef.current = false;
    setShowQuitModal(false);

    const circuits = workout.circuits ?? [];
    const exercisesPerSet = circuits.reduce((sum, circuit) => sum + circuit.exercises.length, 0);

    completedWorkoutRef.current = {
      id: createUuid(),
      workout,
      startedAt: startedAtRef.current,
      completedAt: new Date().toISOString(),
      durationSeconds: totalElapsedTime,
      circuitsCompleted: circuits.length,
      totalExercisesCompleted: exercisesPerSet * workout.setsPerCircuit,
    };

    saveCompletedWorkout();
  };

  const saveCompletedWorkout = async () => {
    const completed = completedWorkoutRef.current;
    if (!completed) return;

    setIsSaving(true);
    try {
      await withTimeout(sessionsApi.saveCompleted(completed), SAVE_TIMEOUT_MS, 'Saving timed out');

      setSaveFailed(false);
      navigation.replace('WorkoutComplete', {
        sessionId: completed.id,
        durationSeconds: completed.durationSeconds,
        caloriesBurned: completed.workout.estimatedCalories,
      });
    } catch (error: unknown) {
      console.error('Failed to save completed workout:', error);
      // A modal, not Alert.alert, which does nothing on web
      setSaveFailed(true);
      setIsSaving(false);
    }
  };

  const leaveWithoutSaving = () => {
    setSaveFailed(false);
    navigation.popToTop();
  };

  const handleQuit = () => {
    console.log('Quit button pressed, showing modal');
    setShowQuitModal(true);
  };

  const confirmQuit = async () => {
    console.log('Confirm quit pressed');
    setShowQuitModal(false);
    stopTimer();

    console.log('Navigating back to home');
    // Use popToTop to go back to the root of the stack (HomeMain)
    setTimeout(() => {
      navigation.popToTop();
    }, 100);
  };

  const cancelQuit = () => {
    console.log('Cancel quit pressed');
    setShowQuitModal(false);
  };

  if (!workout || !workout.circuits) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background.primary }]}>
        <View style={styles.skeletonContainer}>
          <SkeletonText lines={1} style={styles.skeletonTitle} />
          <SkeletonLoader width="100%" height={120} style={styles.skeletonTimer} />
          <View style={styles.skeletonControls}>
            <SkeletonButton style={{ flex: 1 }} />
            <SkeletonButton style={{ flex: 1.5 }} />
            <SkeletonButton style={{ flex: 1 }} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const currentCircuit = workout.circuits[currentCircuitIndex];
  const currentExercise = currentCircuit.exercises[currentExerciseIndex];
  const totalExercisesInCircuit = currentCircuit.exercises.length;
  const totalExercises = workout.circuits.reduce((sum, c) => sum + c.exercises.length, 0) * workout.setsPerCircuit;
  const completedExercises =
    workout.circuits
      .slice(0, currentCircuitIndex)
      .reduce((sum, c) => sum + c.exercises.length, 0) * workout.setsPerCircuit +
    currentSetIndex * totalExercisesInCircuit +
    currentExerciseIndex +
    // The last exercise of the set is done once its rest or the cool-down starts
    (intervalType === 'rest' || intervalType === 'coolDown' ? 1 : 0);
  const progressPercentage = (completedExercises / totalExercises) * 100;

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background.primary }]}>
      {/* Header */}
      <View style={styles.header}>
        <Button
          variant="ghost"
          onPress={handleQuit}
          disabled={isSaving}
          style={styles.quitButton}
          textStyle={styles.quitButtonText}
        >
          ✕ Quit
        </Button>
        <Text style={[styles.elapsedTime, { color: theme.text.primary }]}>{formatTime(totalElapsedTime)}</Text>
      </View>

      {/* Progress Bar */}
      <View style={[styles.progressBarContainer, { backgroundColor: theme.border.medium }]}>
        <View style={[styles.progressBar, { width: `${progressPercentage}%` }]} />
      </View>

      {/* Circuit/Set/Exercise Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.circuitInfo} color="secondary">
          Circuit {currentCircuitIndex + 1} of {workout.totalCircuits} • Set {currentSetIndex + 1} of {workout.setsPerCircuit}
        </Text>
        <Text style={styles.exerciseCounter} color="tertiary">
          Exercise {currentExerciseIndex + 1} of {totalExercisesInCircuit}
        </Text>
      </View>

      {/* Main Timer Display */}
      <View style={styles.timerContainer}>
        <Text style={styles.intervalLabel} color="tertiary">
          {INTERVAL_LABELS[intervalType]}
        </Text>
        <Text
          style={[styles.timerText, intervalType === 'work' ? styles.timerWork : styles.timerRest]}
          maxFontSizeMultiplier={1.2}
        >
          {formatTime(timeRemaining)}
        </Text>
      </View>

      {/* Exercise Display */}
      <View style={styles.exerciseContainer}>
        <Text style={styles.exerciseTitle} color="primary">{currentExercise.exercise.name}</Text>
        {currentExercise.exercise.instructions.length > 0 && (
          <Text style={styles.exerciseInstructions} color="secondary">
            {currentExercise.exercise.instructions.join('\n')}
          </Text>
        )}
        {currentExercise.exercise.primaryMuscles.length > 0 && (
          <View style={styles.muscleGroupsContainer}>
            {currentExercise.exercise.primaryMuscles.map((muscle) => (
              <View key={muscle} style={styles.muscleTag}>
                <Text style={styles.muscleTagText}>{muscle}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Controls */}
      <View style={styles.controlsContainer}>
        <Button
          variant="secondary"
          onPress={moveToPreviousExercise}
          disabled={isSaving || (currentCircuitIndex === 0 && currentSetIndex === 0 && currentExerciseIndex === 0)}
          style={{ flex: 1 }}
        >
          ← Previous
        </Button>

        <Button
          variant="primary"
          onPress={togglePause}
          disabled={isSaving}
          style={{ flex: 1.5 }}
        >
          {isPaused ? '▶ Resume' : '⏸ Pause'}
        </Button>

        <Button
          variant="secondary"
          onPress={moveToNextInterval}
          disabled={isSaving}
          style={{ flex: 1 }}
        >
          Skip →
        </Button>
      </View>

      {/* Quit Confirmation Modal */}
      <Modal
        visible={showQuitModal}
        transparent={true}
        animationType="fade"
        onRequestClose={cancelQuit}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.background.elevated }]}>
            <Text style={styles.modalTitle} color="primary">Quit Workout?</Text>
            <Text style={styles.modalMessage} color="secondary">
              Are you sure you want to quit? Your progress will not be saved.
            </Text>
            <View style={styles.modalButtons}>
              <Button
                variant="secondary"
                onPress={cancelQuit}
                style={styles.modalButton}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onPress={confirmQuit}
                style={[styles.modalButton, styles.modalQuitButton]}
              >
                Quit
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* Save Failed Modal */}
      <Modal
        visible={saveFailed}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.background.elevated }]}>
            <Text style={styles.modalTitle} color="primary">Workout Not Saved</Text>
            <Text style={styles.modalMessage} color="secondary">
              You finished, but we could not save your workout. Check your connection and try again.
            </Text>
            <View style={styles.modalButtons}>
              <Button
                variant="secondary"
                onPress={leaveWithoutSaving}
                disabled={isSaving}
                style={styles.modalButton}
              >
                Leave
              </Button>
              <Button
                variant="primary"
                onPress={saveCompletedWorkout}
                loading={isSaving}
                style={styles.modalButton}
              >
                Try Again
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  skeletonContainer: {
    flex: 1,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[8],
    gap: spacing[6],
  },
  skeletonTitle: {
    marginBottom: spacing[2],
  },
  skeletonTimer: {
    borderRadius: borderRadius.md,
  },
  skeletonControls: {
    flexDirection: 'row',
    gap: spacing[5],
    marginTop: 'auto',
    paddingBottom: spacing[5],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[4],
  },
  quitButton: {
    padding: spacing[2],
  },
  quitButtonText: {
    fontSize: 16,
    color: colors.error[500],
    fontWeight: '600',
  },
  elapsedTime: {
    fontSize: 18,
    fontWeight: '600',
  },
  progressBarContainer: {
    height: 6,
    marginHorizontal: spacing[5],
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.primary[500],
    borderRadius: 3,
  },
  infoContainer: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[6],
    paddingBottom: spacing[3],
  },
  circuitInfo: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 4,
  },
  exerciseCounter: {
    fontSize: 14,
    textAlign: 'center',
  },
  timerContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  intervalLabel: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: spacing[4],
  },
  timerText: {
    fontSize: 96,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  timerWork: {
    color: colors.primary[500],
  },
  timerRest: {
    color: colors.success[500],
  },
  exerciseContainer: {
    paddingHorizontal: spacing[5],
    paddingVertical: spacing[6],
    flex: 1,
  },
  exerciseTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: spacing[4],
  },
  exerciseInstructions: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: spacing[4],
  },
  muscleGroupsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: spacing[2],
  },
  muscleTag: {
    backgroundColor: colors.primary[50],
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
    borderRadius: borderRadius.md,
    marginHorizontal: 4,
    marginVertical: 4,
  },
  muscleTagText: {
    fontSize: 12,
    color: colors.primary[500],
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  controlsContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[5],
    gap: spacing[5],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: borderRadius.lg,
    padding: spacing[6],
    width: width * 0.85,
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: spacing[3],
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    marginBottom: spacing[6],
    textAlign: 'center',
    lineHeight: 22,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  modalButton: {
    flex: 1,
  },
  modalQuitButton: {
    backgroundColor: colors.error[500],
  },
});

export default WorkoutExecutionScreen;
