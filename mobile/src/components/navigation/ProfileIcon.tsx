import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores';
import { useTheme } from '../../theme';

type NavigationProp = NativeStackNavigationProp<AppStackParamList>;

export const ProfileIcon = () => {
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const { profile } = useAuthStore();

  const initial = profile?.firstName?.charAt(0)?.toUpperCase() || 'U';

  const handlePress = () => {
    navigation.navigate('Profile');
  };

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: theme.interactive.selected }]}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Profile"
    >
      <Text style={[styles.initial, { color: theme.interactive.onSelected }]}>{initial}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 36,
    height: 36,
    borderRadius: 18, // Circular
    justifyContent: 'center',
    alignItems: 'center',
  },
  initial: {
    fontSize: 16,
    fontWeight: '700',
  },
});
