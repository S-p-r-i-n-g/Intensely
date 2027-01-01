import { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../navigation/types';
import { useWorkoutStore } from '../stores/workoutStore';

/** Opens the workout builder, with the unfinished new workout if there is one. */
export function useOpenWorkoutBuilder(): () => void {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  return useCallback(
    () => navigation.navigate('NewWorkout', useWorkoutStore.getState().draft ?? undefined),
    [navigation]
  );
}
