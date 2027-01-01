import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../theme';

interface FilterChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}

/**
 * Reusable pill-shaped filter chip for exercise filter bars.
 */
export const FilterChip = ({ label, active, onPress, icon }: FilterChipProps) => {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.interactive.selected : theme.background.secondary,
          borderColor: active ? theme.interactive.selected : theme.border.medium,
        },
      ]}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
    >
      {icon}
      <Text style={[styles.label, { color: active ? theme.interactive.onSelected : theme.text.secondary }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 36,
    borderRadius: 100,
    borderWidth: 1,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
