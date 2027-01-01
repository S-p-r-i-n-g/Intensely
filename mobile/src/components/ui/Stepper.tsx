/**
 * Stepper Component
 * Integer-based increment/decrement control
 * Used for Circuits and Sets configuration
 */

import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { MinusIcon, PlusIcon } from 'react-native-heroicons/outline';
import { Text } from './Text';
import { spacing } from '../../tokens';
import { useTheme } from '../../theme';

interface StepperProps {
  value: number;
  onIncrease: () => void;
  onDecrease: () => void;
  min?: number;
  max?: number;
  label?: string;
  size?: 'small' | 'medium' | 'large';
  /** Puts the label and the controls on one row */
  inline?: boolean;
}

export const Stepper: React.FC<StepperProps> = ({
  value,
  onIncrease,
  onDecrease,
  min = 1,
  max = 10,
  label,
  size = 'medium',
  inline = false,
}) => {
  const { theme } = useTheme();
  const canDecrease = value > min;
  const canIncrease = value < max;

  const iconSize = size === 'small' ? 18 : size === 'large' ? 28 : 24;
  const buttonSize = size === 'small' ? 44 : size === 'large' ? 56 : 48;
  const valueFontSize = size === 'small' ? 20 : size === 'large' ? 36 : 28;

  return (
    <View style={[styles.container, inline && styles.containerInline]}>
      {label && (
        <Text variant="bodyLarge" style={[styles.label, inline && styles.labelInline, { color: theme.text.primary }]}>
          {label}
        </Text>
      )}
      <View style={styles.stepperContainer}>
        <TouchableOpacity
          onPress={onDecrease}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel={label ? `Decrease ${label}` : 'Decrease'}
          style={[
            styles.button,
            {
              backgroundColor: theme.background.tertiary,
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize / 2,
            },
            !canDecrease && styles.buttonDisabled,
          ]}
          activeOpacity={0.7}
        >
          <MinusIcon
            size={iconSize}
            color={canDecrease ? theme.interactive.text : theme.text.tertiary}
          />
        </TouchableOpacity>

        <View style={styles.valueContainer}>
          <Text
            variant="h1"
            style={[
              styles.value,
              { color: theme.text.primary, fontSize: valueFontSize },
            ]}
          >
            {value}
          </Text>
        </View>

        <TouchableOpacity
          onPress={onIncrease}
          disabled={!canIncrease}
          accessibilityRole="button"
          accessibilityLabel={label ? `Increase ${label}` : 'Increase'}
          style={[
            styles.button,
            {
              backgroundColor: theme.background.tertiary,
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize / 2,
            },
            !canIncrease && styles.buttonDisabled,
          ]}
          activeOpacity={0.7}
        >
          <PlusIcon
            size={iconSize}
            color={canIncrease ? theme.interactive.text : theme.text.tertiary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing[4],
  },
  containerInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontWeight: '600',
    marginBottom: spacing[3],
  },
  labelInline: {
    marginBottom: 0,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  valueContainer: {
    minWidth: 48,
    alignItems: 'center',
  },
  value: {
    fontWeight: '700',
    textAlign: 'center',
  },
});

export default Stepper;
