import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CheckIcon } from 'react-native-heroicons/outline';
import { Button, Text } from '../../components/ui';
import { AppStackParamList, TabParamList } from '../../navigation/types';
import { useTheme } from '../../theme';
import { borderRadius, spacing } from '../../tokens';

type NavigationProp = NativeStackNavigationProp<AppStackParamList, 'WorkoutComplete'>;
type RoutePropType = RouteProp<AppStackParamList, 'WorkoutComplete'>;

const formatTime = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;

const WorkoutCompleteScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { workoutName, durationSeconds, circuits, exercises, caloriesBurned } = useRoute<RoutePropType>().params;
  const { theme } = useTheme();

  const goToTab = (screen: keyof TabParamList) => navigation.popTo('Tabs', { screen });

  const stats = [
    { label: 'Time', value: formatTime(durationSeconds) },
    { label: circuits === 1 ? 'Circuit' : 'Circuits', value: String(circuits) },
    { label: exercises === 1 ? 'Exercise' : 'Exercises', value: String(exercises) },
    ...(caloriesBurned ? [{ label: 'Calories', value: String(Math.round(caloriesBurned)) }] : []),
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background.primary }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.icon, { backgroundColor: theme.interactive.selected }]}>
          <CheckIcon size={28} color={theme.interactive.onSelected} strokeWidth={2.5} />
        </View>
        <Text variant="h1" accessibilityRole="header">Workout complete</Text>
        <Text variant="bodyLarge" color="secondary">{workoutName}</Text>

        <View style={styles.stats}>
          {stats.map(({ label, value }) => (
            <View
              key={label}
              style={[styles.stat, { backgroundColor: theme.background.elevated }]}
              accessible
              accessibilityLabel={`${label}: ${value}`}
            >
              <Text style={styles.statValue}>{value}</Text>
              <Text variant="bodySmall" color="secondary">{label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.border.medium }]}>
        <Button size="large" fullWidth onPress={() => goToTab('Home')}>Done</Button>
        <Button variant="ghost" fullWidth onPress={() => goToTab('History')}>View History</Button>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing[5],
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[5],
  },
  stats: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[6],
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing[4],
    borderRadius: borderRadius.md,
  },
  statValue: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    paddingBottom: spacing[2],
    gap: spacing[1],
    borderTopWidth: 1,
  },
});

export default WorkoutCompleteScreen;
