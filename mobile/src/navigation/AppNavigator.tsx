import React from 'react';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppStackParamList } from './types';
import { TabNavigator } from './TabNavigator';
import { useTheme } from '../theme';

// Screens
import NewWorkoutScreen from '../screens/workouts/NewWorkoutScreen';
import ExerciseSelectionScreen from '../screens/workouts/ExerciseSelectionScreen';
import WorkoutPreviewScreen from '../screens/workouts/WorkoutPreviewScreen';
import WorkoutExecutionScreen from '../screens/workouts/WorkoutExecutionScreen';
import WorkoutCompleteScreen from '../screens/workouts/WorkoutCompleteScreen';
import ExerciseDetailScreen from '../screens/exercises/ExerciseDetailScreen';
import CreateExerciseScreen from '../screens/exercises/CreateExerciseScreen';
import ProfileMainScreen from '../screens/profile/ProfileMainScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import PreferencesScreen from '../screens/profile/PreferencesScreen';

const Stack = createNativeStackNavigator<AppStackParamList>();

/** The signed-in app: four tabs, and the screens that open on top of them. */
export const AppNavigator = () => {
  const { theme } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.background.primary },
        headerTintColor: theme.text.primary,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600', color: theme.text.primary },
        contentStyle: { backgroundColor: theme.background.primary },
      }}
    >
      <Stack.Screen
        name="Tabs"
        component={TabNavigator}
        options={({ route }) => ({
          headerShown: false,
          title: getFocusedRouteNameFromRoute(route) ?? 'Home', // Names the back button on iOS
        })}
      />
      <Stack.Screen
        name="NewWorkout"
        component={NewWorkoutScreen}
        options={({ route }) => ({ title: route.params?.workoutId ? 'Edit Workout' : 'New Workout' })}
      />
      <Stack.Screen
        name="ExerciseSelection"
        component={ExerciseSelectionScreen}
        options={{ title: 'Select Exercises' }}
      />
      <Stack.Screen name="WorkoutPreview" component={WorkoutPreviewScreen} options={{ title: '' }} />
      <Stack.Screen
        name="WorkoutExecution"
        component={WorkoutExecutionScreen}
        options={{
          headerShown: false,
          gestureEnabled: false, // A swipe must not end the workout
        }}
      />
      <Stack.Screen
        name="WorkoutComplete"
        component={WorkoutCompleteScreen}
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={{ title: '' }} />
      <Stack.Screen name="CreateExercise" component={CreateExerciseScreen} options={{ title: 'Create Exercise' }} />
      <Stack.Screen name="Profile" component={ProfileMainScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Edit Profile' }} />
      <Stack.Screen name="Preferences" component={PreferencesScreen} options={{ title: 'Workout Preferences' }} />
    </Stack.Navigator>
  );
};
