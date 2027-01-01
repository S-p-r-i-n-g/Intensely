import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../theme';

interface ActionButtonProps {
  title: string;
  /** An icon component, such as one from Heroicons */
  icon?: React.ComponentType<{ size?: number; color?: string }>;
  variant?: 'primary' | 'secondary';
  onPress: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  title,
  icon: Icon,
  variant = 'secondary',
  onPress,
  style,
  testID,
}) => {
  const { theme } = useTheme();
  const isPrimary = variant === 'primary';
  const contentColor = isPrimary ? theme.interactive.onPrimary : theme.text.primary;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        isPrimary
          ? { backgroundColor: theme.interactive.primary, borderColor: theme.interactive.primary }
          : { backgroundColor: theme.background.elevated, borderColor: theme.border.strong },
        style,
      ]}
      onPress={onPress}
      testID={testID}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonText, { color: contentColor }]}>
        {title}
      </Text>
      {Icon && <Icon size={24} color={contentColor} />}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 100, // Pill shape
    borderWidth: 1,
    marginBottom: 12,
    gap: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ActionButton;
