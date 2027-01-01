import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing } from '../../tokens';
import { Text } from './Text';

const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const LABELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const;

interface DifficultyLabelProps {
  level?: string;
  size?: 'small' | 'large';
}

/**
 * Difficulty as one to three filled bars and a word. It uses no color, because
 * red and green look alike to people with red-green color blindness.
 */
export const DifficultyLabel: React.FC<DifficultyLabelProps> = ({ level, size = 'small' }) => {
  const { theme } = useTheme();
  const known = LEVELS.find((name) => name === level?.toLowerCase()) ?? 'intermediate';
  const filledBars = LEVELS.indexOf(known) + 1;
  const isLarge = size === 'large';

  return (
    <View style={styles.row}>
      <View style={styles.bars}>
        {LEVELS.map((name, index) => (
          <View
            key={name}
            style={[
              styles.bar,
              { height: (index + 2) * (isLarge ? 4 : 3), borderColor: theme.text.secondary },
              index < filledBars && { backgroundColor: theme.text.secondary },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: theme.text.secondary }, isLarge && styles.labelLarge]}>
        {LABELS[known]}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  bar: {
    width: 4,
    borderWidth: 1,
    borderRadius: 1,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  labelLarge: {
    fontSize: 16,
    lineHeight: 22,
  },
});

export default DifficultyLabel;
