import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores';
import { Avatar } from '../ui';

type NavigationProp = NativeStackNavigationProp<AppStackParamList>;

export const ProfileIcon = () => {
  const navigation = useNavigation<NavigationProp>();
  const { profile } = useAuthStore();

  const handlePress = () => {
    navigation.navigate('Profile');
  };

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      activeOpacity={0.7}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Profile"
    >
      <Avatar user={profile} size={36} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 36,
    height: 36,
  },
});
