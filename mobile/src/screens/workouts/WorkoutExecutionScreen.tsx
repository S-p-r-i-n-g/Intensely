import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Button, SkeletonLoader, SkeletonText, SkeletonButton } from '../../components/ui';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SpeakerWaveIcon, SpeakerXMarkIcon } from 'react-native-heroicons/outline';
import { RouteProp } from '@react-navigation/native';
import { HomeStackParamList } from '../../navigation/types';
import { workoutsApi, sessionsApi } from '../../api';
import type { Workout, CompletedWorkout } from '../../types/api';
import { createUuid } from '../../utils/uuid';
import { withTimeout } from '../../utils/timeout';
import { showAlert } from '../../utils/alert';
import { getPreviousPosition, IntervalType } from '../../utils/workoutTiming';
import { playSound, prepareSounds } from '../../utils/sounds';
import { useScreenAwake, useSoundSetting, useWorkoutTimer } from '../../hooks';
import { useTheme } from '../../theme';
import { colors, spacing, borderRadius } from '../../tokens';

type NavigationProp = NativeStackNavigationProp<HomeStackParamList, 'WorkoutExecution'>;
type RoutePropType = RouteProp<HomeStackParamList, 'WorkoutExecution'>;

const { width } = Dimensions.get('window');

// The controls are disabled while saving, so a save must never wait forever
const SAVE_TIMEOUT_MS = 15000;

// A sound for a change that happened while the app was in the background would confuse
const SOUND_MAX_LATE_MS = 2000;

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

  const [showQuitModal, setShowQuitModal] = useState(false);

  // Saving the finished workout
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedAtRef = useRef(new Date().toISOString());
  const completedWorkoutRef = useRef<CompletedWorkout | null>(null);

  const { soundOn, toggleSound } = useSoundSetting();
  useScreenAwake('workout');

  const completeWorkout = (completedAt: Date, durationSeconds: number) => {
    // Finishing twice (e.g. a double tap on Skip) must not save twice
    if (!workout || completedWorkoutRef.current) return;

    setShowQuitModal(false);

    const circuits = workout.circuits ?? [];
    const exercisesPerSet = circuits.reduce((sum, circuit) => sum + circuit.exercises.length, 0);

    completedWorkoutRef.current = {
      id: createUuid(),
      workout,
      startedAt: startedAtRef.current,
      completedAt: completedAt.toISOString(),
      durationSeconds,
      circuitsCompleted: circuits.length,
      totalExercisesCompleted: exercisesPerSet * workout.setsPerCircuit,
    };

    saveCompletedWorkout();
  };

  const timer = useWorkoutTimer({
    onIntervalChange: ({ interval }, lateMs) => {
      if (soundOn && lateMs < SOUND_MAX_LATE_MS) playSound(interval === 'work' ? 'work' : 'rest');
    },
    onFinish: ({ completedAt, durationSeconds, lateMs }) => {
      if (soundOn && lateMs < SOUND_MAX_LATE_MS) playSound('finish');
      completeWorkout(completedAt, durationSeconds);
    },
  });

  useEffect(() => {
    prepareSounds();
    let isOpen = true;
    const loadAndStart = async () => {
      try {
        const { data } = await workoutsApi.getByIdWithCircuits(route.params.workoutId);
        if (!isOpen) return;
        if (!data.circuits?.length || data.circuits.some((c) => c.exercises.length === 0)) {
          throw new Error('This workout has no exercises.');
        }
        setWorkout(data);
        startedAtRef.current = new Date().toISOString();
        timer.start(data);
      } catch (error: unknown) {
        console.error('Failed to load workout:', error);
        if (!isOpen) return;
        showAlert('Error', 'Could not load this workout. Please try again.');
        navigation.goBack();
      }
    };
    loadAndStart();
    return () => {
      isOpen = false;
    };
  }, []);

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
    timer.stop();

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

  if (!workout?.circuits || !timer.view) {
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

  const { position, secondsRemaining, elapsedSeconds, isPaused } = timer.view;
  const {
    circuit: currentCircuitIndex,
    set: currentSetIndex,
    exercise: currentExerciseIndex,
    interval: intervalType,
  } = position;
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
          accessibilityLabel="Quit workout"
        >
          ✕ Quit
        </Button>
        <View style={styles.headerRight}>
          <Text style={[styles.elapsedTime, { color: theme.text.primary }]}>{formatTime(elapsedSeconds)}</Text>
          <Button
            variant="ghost"
            onPress={toggleSound}
            style={styles.soundButton}
            accessibilityLabel={soundOn ? 'Turn sounds off' : 'Turn sounds on'}
          >
            {soundOn ? (
              <SpeakerWaveIcon size={24} color={theme.text.primary} />
            ) : (
              <SpeakerXMarkIcon size={24} color={theme.text.secondary} />
            )}
          </Button>
        </View>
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
          {formatTime(secondsRemaining)}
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
          onPress={timer.previous}
          disabled={isSaving || !getPreviousPosition(workout, position)}
          accessibilityLabel="Previous exercise"
          style={{ flex: 1 }}
        >
          ← Previous
        </Button>

        <Button
          variant="primary"
          onPress={timer.togglePause}
          disabled={isSaving}
          accessibilityLabel={isPaused ? 'Resume workout' : 'Pause workout'}
          style={{ flex: 1.5 }}
        >
          {isPaused ? '▶ Resume' : '⏸ Pause'}
        </Button>

        <Button
          variant="secondary"
          onPress={timer.skip}
          disabled={isSaving}
          accessibilityLabel="Skip to next interval"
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  soundButton: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 0,
    paddingVertical: 0,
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
    paddingVertical: spacing[5],
  },
  intervalLabel: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: spacing[4],
  },
  timerText: {
    fontSize: 96,
    // Without its own line height it gets the body text's, which cuts the digits off on iOS
    lineHeight: 112,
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
    lineHeight: 36,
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
