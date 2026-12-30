import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { DrawerParamList, HomeStackParamList } from '../../navigation/types';
import { historyApi } from '../../api';
import type { WorkoutHistoryItem } from '../../types/api';
import { EmptyState } from '../../components/EmptyState';
import { Button, Card, SkeletonLoader, Text } from '../../components/ui';
import { useTheme } from '../../theme';
import { colors, spacing } from '../../tokens';

type NavigationProp = NativeStackNavigationProp<HomeStackParamList, 'WorkoutHistory'>;

const formatCompletedAt = (iso: string): string => {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  let day: string;
  if (date.toDateString() === today.toDateString()) {
    day = 'Today';
  } else if (date.toDateString() === yesterday.toDateString()) {
    day = 'Yesterday';
  } else {
    day = date.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
    });
  }
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
};

const formatDuration = (seconds: number): string =>
  seconds < 60 ? `${seconds} sec` : `${Math.round(seconds / 60)} min`;

const HistoryCard = ({ workout }: { workout: WorkoutHistoryItem }) => {
  const metrics = [
    workout.durationSeconds !== undefined && formatDuration(workout.durationSeconds),
    workout.caloriesBurned ? `${Math.round(workout.caloriesBurned)} cal` : false,
  ].filter(Boolean);

  return (
    <Card style={styles.card}>
      <Text variant="bodyLarge" style={styles.name}>{workout.name}</Text>
      <Text variant="bodySmall" color="secondary">{formatCompletedAt(workout.completedAt)}</Text>
      {metrics.length > 0 && (
        <Text variant="bodySmall" color="secondary">{metrics.join(' • ')}</Text>
      )}
    </Card>
  );
};

const WorkoutHistoryScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const [workouts, setWorkouts] = useState<WorkoutHistoryItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasError, setHasError] = useState(false);
  // Only the latest request may update the list
  const latestRequest = useRef(0);

  const loadFirstPage = useCallback(async () => {
    const request = ++latestRequest.current;
    setIsLoadingMore(false);
    try {
      const page = await historyApi.getCompleted();
      if (request !== latestRequest.current) return;
      setWorkouts(page.workouts);
      setHasMore(page.hasMore);
      setHasError(false);
    } catch (error: unknown) {
      if (request !== latestRequest.current) return;
      console.error('Failed to load workout history:', error);
      setHasError(true);
    }
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  const loadNextPage = async () => {
    if (!hasMore || isLoadingMore || isRefreshing || hasError) return;
    const request = ++latestRequest.current;
    setIsLoadingMore(true);
    try {
      const page = await historyApi.getCompleted(workouts.length);
      if (request !== latestRequest.current) return;
      setWorkouts((current) => {
        const seen = new Set(current.map((w) => w.id));
        return [...current, ...page.workouts.filter((w) => !seen.has(w.id))];
      });
      setHasMore(page.hasMore);
    } catch (error: unknown) {
      if (request !== latestRequest.current) return;
      console.error('Failed to load more workout history:', error);
      setHasError(true);
    }
    setIsLoadingMore(false);
  };

  useFocusEffect(
    useCallback(() => {
      loadFirstPage();
      return () => {
        latestRequest.current++;
      };
    }, [loadFirstPage])
  );

  const handleRetry = () => {
    if (workouts.length === 0) setIsLoading(true);
    else setIsRefreshing(true);
    setHasError(false);
    loadFirstPage();
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadFirstPage();
  };

  const handleCreateWorkout = () => {
    // This screen is in both the Home and Workouts stacks; NewWorkout is only in Home
    navigation.getParent<DrawerNavigationProp<DrawerParamList>>()?.navigate('Home', {
      screen: 'NewWorkout',
      params: {},
    });
  };

  if (isLoading) {
    return (
      <View
        style={[styles.container, styles.listContent, { backgroundColor: theme.background.primary }]}
        accessibilityLabel="Loading workout history"
      >
        {[0, 1, 2, 3].map((key) => (
          <Card key={key} style={styles.card}>
            <SkeletonLoader width="60%" height={27} />
            <SkeletonLoader width="45%" height={21} />
            <SkeletonLoader width="30%" height={21} />
          </Card>
        ))}
      </View>
    );
  }

  if (workouts.length === 0) {
    return hasError ? (
      <EmptyState
        title="Couldn't Load Your History"
        description="Check your connection and try again."
        buttonText="Try Again"
        onPress={handleRetry}
      />
    ) : (
      <EmptyState
        title="No Completed Workouts Yet"
        description="Workouts you finish will show up here."
        buttonText="Create Workout"
        onPress={handleCreateWorkout}
      />
    );
  }

  return (
    <FlatList
      style={[styles.container, { backgroundColor: theme.background.primary }]}
      contentContainerStyle={styles.listContent}
      data={workouts}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <HistoryCard workout={item} />}
      onEndReached={loadNextPage}
      onEndReachedThreshold={0.5}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary[500]}
        />
      }
      ListFooterComponent={
        hasError ? (
          <View style={styles.footer}>
            <Text variant="bodySmall" color="secondary">Some workouts couldn't be loaded.</Text>
            <Button variant="ghost" onPress={handleRetry}>Try Again</Button>
          </View>
        ) : isLoadingMore ? (
          <ActivityIndicator style={styles.footer} color={colors.primary[500]} />
        ) : null
      }
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: spacing[4],
  },
  card: {
    marginBottom: spacing[3],
    gap: spacing[1],
  },
  name: {
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing[4],
  },
});

export default WorkoutHistoryScreen;
