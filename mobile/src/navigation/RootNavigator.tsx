import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { View, ActivityIndicator, StyleSheet } from 'react-native';

import { RootStackParamList } from './types';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import { useAuthStore } from '../stores';
import { useTheme } from '../theme';
import { colors } from '../tokens';

const Stack = createStackNavigator<RootStackParamList>();

export const RootNavigator = () => {
  const { user, isInitialized, isRecoveringPassword, isOpeningLink, initialize } = useAuthStore();
  const { theme } = useTheme();
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      initialize();
    }
  }, []);

  // Show loading only while initializing auth (not during operations like sign out)
  if (!isInitialized) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background.primary }]}>
        <ActivityIndicator size="large" color={colors.primary[500]} />
      </View>
    );
  }

  return (
    <>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {user && isRecoveringPassword ? (
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          ) : user ? (
            <Stack.Screen name="Main" component={AppNavigator} />
          ) : (
            <Stack.Screen name="Auth" component={AuthNavigator} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
      {isOpeningLink ? (
        <View
          style={[StyleSheet.absoluteFill, styles.loadingContainer, { backgroundColor: theme.background.primary }]}
        >
          <ActivityIndicator size="large" color={colors.primary[500]} accessibilityLabel="Signing in" />
        </View>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
