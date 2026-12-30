import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { DrawerNavigationProp } from '@react-navigation/drawer';
import { HeaderBackButton } from '@react-navigation/elements';
import { DrawerParamList, HistoryStackParamList } from './types';
import { useTheme } from '../theme';

// Screens
import WorkoutHistoryScreen from '../screens/workouts/WorkoutHistoryScreen';

const Stack = createNativeStackNavigator<HistoryStackParamList>();

export const HistoryStackNavigator = () => {
  const { theme } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: theme.background.elevated,
        },
        headerTintColor: theme.text.primary,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: '600',
          color: theme.text.primary,
        },
      }}
    >
      <Stack.Screen
        name="WorkoutHistory"
        component={WorkoutHistoryScreen}
        options={({ navigation }) => ({
          title: 'Workout History',
          // The only screen in this stack, so there is no default back button
          headerLeft: (props) => (
            <HeaderBackButton
              {...props}
              displayMode="minimal"
              accessibilityLabel="Back to Home"
              onPress={() =>
                navigation
                  .getParent<DrawerNavigationProp<DrawerParamList>>()
                  ?.navigate('Home', { screen: 'HomeMain' })
              }
            />
          ),
        })}
      />
    </Stack.Navigator>
  );
};
