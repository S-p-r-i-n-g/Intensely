import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ClockIcon,
  HomeIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from 'react-native-heroicons/outline';
import {
  ClockIcon as ClockIconSolid,
  HomeIcon as HomeIconSolid,
  ListBulletIcon as ListBulletIconSolid,
  MagnifyingGlassIcon as MagnifyingGlassIconSolid,
} from 'react-native-heroicons/solid';
import { AppStackParamList, TabParamList } from './types';
import { ProfileIcon } from '../components/navigation/ProfileIcon';
import { IconButton } from '../components/ui';
import { useOpenWorkoutBuilder } from '../hooks';
import { useAuthStore } from '../stores';
import { useTheme } from '../theme';
import { spacing } from '../tokens';

// Screens
import HomeScreen from '../screens/home/HomeScreen';
import WorkoutsScreen from '../screens/workouts/WorkoutsScreen';
import WorkoutHistoryScreen from '../screens/workouts/WorkoutHistoryScreen';
import ExercisesListScreen from '../screens/exercises/ExercisesListScreen';

// The default of 49 cuts off the labels
const TAB_BAR_HEIGHT = 58;

const Tab = createBottomTabNavigator<TabParamList>();

type Icon = React.ComponentType<{ size?: number; color?: string }>;

// The filled icon marks the open tab, so that it doesn't depend on color
const tabIcon = (Outline: Icon, Solid: Icon) => {
  const TabIcon = ({ focused, color, size }: { focused: boolean; color: string; size: number }) =>
    focused ? <Solid color={color} size={size} /> : <Outline color={color} size={size} />;
  return TabIcon;
};

const HomeTabIcon = tabIcon(HomeIcon, HomeIconSolid);
const WorkoutsTabIcon = tabIcon(ListBulletIcon, ListBulletIconSolid);
const HistoryTabIcon = tabIcon(ClockIcon, ClockIconSolid);
const ExercisesTabIcon = tabIcon(MagnifyingGlassIcon, MagnifyingGlassIconSolid);

const NewWorkoutButton = () => {
  const openWorkoutBuilder = useOpenWorkoutBuilder();
  return <IconButton icon={PlusIcon} onPress={openWorkoutBuilder} accessibilityLabel="New workout" />;
};

const NewExerciseButton = () => {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  return (
    <IconButton
      icon={PlusIcon}
      onPress={() => navigation.navigate('CreateExercise')}
      accessibilityLabel="Create exercise"
    />
  );
};

const HeaderActions = ({ children }: { children?: React.ReactNode }) => (
  <View style={styles.headerActions}>
    {children}
    <ProfileIcon />
  </View>
);

const ProfileHeader = () => <HeaderActions />;
const WorkoutHeader = () => (
  <HeaderActions>
    <NewWorkoutButton />
  </HeaderActions>
);
const ExerciseHeader = () => (
  <HeaderActions>
    <NewExerciseButton />
  </HeaderActions>
);

export const TabNavigator = () => {
  const { theme } = useTheme();
  const { profile } = useAuthStore();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.background.primary },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { fontSize: 28, fontWeight: '700', color: theme.text.primary },
        headerRight: ProfileHeader,
        tabBarActiveTintColor: theme.text.primary,
        tabBarInactiveTintColor: theme.text.secondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: theme.background.elevated,
          borderTopColor: theme.border.medium,
          height: TAB_BAR_HEIGHT + insets.bottom,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          headerTitle: profile?.firstName ? `Hi, ${profile.firstName}!` : 'Hi there!',
          tabBarIcon: HomeTabIcon,
        }}
      />
      <Tab.Screen
        name="Workouts"
        component={WorkoutsScreen}
        options={{ headerRight: WorkoutHeader, tabBarIcon: WorkoutsTabIcon }}
      />
      <Tab.Screen name="History" component={WorkoutHistoryScreen} options={{ tabBarIcon: HistoryTabIcon }} />
      <Tab.Screen
        name="Exercises"
        component={ExercisesListScreen}
        options={{ headerRight: ExerciseHeader, tabBarIcon: ExercisesTabIcon }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    marginRight: spacing[3],
  },
});
