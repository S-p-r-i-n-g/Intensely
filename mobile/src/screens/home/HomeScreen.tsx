import React, { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { PlayIcon, PlusIcon } from 'react-native-heroicons/outline';
import { historyApi, workoutsApi } from '../../api';
import { ActionButton } from '../../components/home';
import { Button, Card, DifficultyLabel, SkeletonLoader, Text } from '../../components/ui';
import { useOpenWorkoutBuilder } from '../../hooks';
import { AppStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores';
import { useWorkoutStore } from '../../stores/workoutStore';
import { useTheme } from '../../theme';
import { borderRadius, spacing } from '../../tokens';
import type { Workout, WorkoutHistoryItem } from '../../types/api';
import { formatCompletedAt, formatDuration } from '../../utils/historyFormat';

const RECENT_COUNT = 3;

interface HomeData {
  recent: WorkoutHistoryItem[];
  /** The saved workout to offer, and when it was last done */
  next: { workout: Workout; lastDone?: WorkoutHistoryItem } | null;
}

// Editing a workout saves it under a new ID, so fall back to its name, which is unique per person
const findSaved = (workouts: Workout[], { workoutId, name }: WorkoutHistoryItem): Workout | undefined =>
  workouts.find(({ id }) => id === workoutId) ?? workouts.find((workout) => workout.name === name);

/** The most recently done workout that is still saved, or else the first saved one. */
const getNext = (workouts: Workout[], history: WorkoutHistoryItem[]): HomeData['next'] => {
  for (const lastDone of history) {
    const workout = findSaved(workouts, lastDone);
    if (workout) return { workout, lastDone };
  }
  return workouts.length > 0 ? { workout: workouts[0] } : null;
};

const HomeScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { theme } = useTheme();
  const { user } = useAuthStore();
  const hasActiveDraft = useWorkoutStore((state) => state.hasActiveDraft);
  const openWorkoutBuilder = useOpenWorkoutBuilder();

  const [data, setData] = useState<HomeData | null>(null);
  const [hasError, setHasError] = useState(false);
  // Only the latest request may update the screen
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    if (!user) return;
    const request = ++latestRequest.current;
    setHasError(false);
    try {
      const [{ data: workouts }, history] = await Promise.all([workoutsApi.getAll({}), historyApi.getCompleted()]);
      if (request !== latestRequest.current) return;
      // Public workouts by other people are readable too, so keep only our own
      const own = workouts.filter(({ createdBy }) => createdBy === user.id);
      setData({ recent: history.workouts.slice(0, RECENT_COUNT), next: getNext(own, history.workouts) });
    } catch (error: unknown) {
      if (request !== latestRequest.current) return;
      console.error('Failed to load the home screen:', error);
      setHasError(true);
    }
  }, [user]);

  // Load on every focus, e.g. after finishing a workout
  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        latestRequest.current++;
      };
    }, [load])
  );

  const renderNext = () => {
    if (!data) {
      return hasError ? (
        <Card style={styles.card}>
          <Text variant="bodyLarge" style={styles.name}>Couldn't load your workouts</Text>
          <Text variant="bodySmall" color="secondary">Check your connection and try again.</Text>
          <Button variant="secondary" onPress={load} style={styles.cardButton}>Try Again</Button>
        </Card>
      ) : (
        <Card style={styles.card}>
          <SkeletonLoader width="40%" height={18} />
          <SkeletonLoader width="70%" height={28} />
          <SkeletonLoader width="100%" height={56} />
        </Card>
      );
    }

    if (!data.next) {
      return (
        <Card style={styles.card}>
          <Text variant="h3">Build your first workout</Text>
          <Text variant="bodySmall" color="secondary">Pick exercises, set the timing and go.</Text>
          <Button size="large" fullWidth onPress={openWorkoutBuilder} style={styles.cardButton}>
            {hasActiveDraft ? 'Continue New Workout' : 'New Workout'}
          </Button>
        </Card>
      );
    }

    const { workout, lastDone } = data.next;
    return (
      <Card style={styles.card}>
        <TouchableOpacity
          onPress={() => navigation.navigate('WorkoutPreview', { workoutId: workout.id })}
          accessibilityRole="button"
          accessibilityLabel={`View ${workout.name}`}
          style={styles.cardText}
        >
          <Text variant="bodySmall" color="secondary">{lastDone ? 'Last workout' : 'Ready to start'}</Text>
          <Text variant="h3">{workout.name}</Text>
          <View style={styles.metrics}>
            <Text variant="bodySmall" color="secondary">{workout.estimatedDurationMinutes} min</Text>
            <DifficultyLabel level={workout.difficultyLevel} />
          </View>
        </TouchableOpacity>
        <Button
          size="large"
          fullWidth
          onPress={() => navigation.navigate('WorkoutExecution', { workoutId: workout.id })}
          accessibilityLabel={`Start ${workout.name}`}
          style={styles.cardButton}
        >
          <View style={styles.startContent}>
            <PlayIcon size={20} color={theme.interactive.onPrimary} />
            <Text style={[styles.startText, { color: theme.interactive.onPrimary }]}>Start</Text>
          </View>
        </Button>
      </Card>
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background.primary }]}
      contentContainerStyle={styles.content}
    >
      {renderNext()}

      {(data?.next || hasError) && (
        <ActionButton
          title={hasActiveDraft ? 'Continue New Workout' : 'New Workout'}
          icon={PlusIcon}
          onPress={openWorkoutBuilder}
        />
      )}

      {!!data?.recent.length && (
        <View style={styles.recent}>
          <View style={styles.recentHeader}>
            <Text variant="bodyLarge" style={styles.name} accessibilityRole="header">Recent activity</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Tabs', { screen: 'History' })}
              accessibilityRole="button"
              accessibilityLabel="See all workout history"
              style={styles.seeAll}
            >
              <Text variant="bodySmall" style={[styles.name, { color: theme.interactive.text }]}>See all</Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.list, { backgroundColor: theme.background.elevated, borderColor: theme.border.medium }]}>
            {data.recent.map((item, index) => (
              <View
                key={item.id}
                style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: theme.border.medium }]}
              >
                <View style={styles.rowText}>
                  <Text variant="body" style={styles.name} numberOfLines={1}>{item.name}</Text>
                  <Text variant="bodySmall" color="secondary">{formatCompletedAt(item.completedAt)}</Text>
                </View>
                {item.durationSeconds !== undefined && (
                  <Text variant="bodySmall" color="secondary">{formatDuration(item.durationSeconds)}</Text>
                )}
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing[4],
  },
  card: {
    marginBottom: spacing[4],
    gap: spacing[2],
  },
  cardText: {
    gap: spacing[1],
  },
  cardButton: {
    marginTop: spacing[2],
  },
  metrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  startContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  startText: {
    fontSize: 18,
    fontWeight: '700',
  },
  name: {
    fontWeight: '600',
  },
  recent: {
    marginTop: spacing[4],
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAll: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: spacing[4],
  },
  list: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[4],
  },
  rowText: {
    flex: 1,
  },
});

export default HomeScreen;
