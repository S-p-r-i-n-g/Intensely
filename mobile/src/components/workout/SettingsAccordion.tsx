/**
 * SettingsAccordion Component
 * Animated collapsible container for workout settings
 * Uses react-native-reanimated for smooth height transitions
 */

import React, { useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withTiming,
  useSharedValue,
  interpolate,
} from 'react-native-reanimated';
import { ChevronDownIcon } from 'react-native-heroicons/outline';
import { Text } from '../ui/Text';
import { spacing, borderRadius } from '../../tokens';
import { useTheme } from '../../theme';

interface SettingsAccordionProps {
  isOpen: boolean;
  onToggle: () => void;
  summary?: React.ReactNode | string;
  /** @deprecated Use `summary` instead */
  summaryText?: string;
  children: React.ReactNode;
  maxHeight?: number;
  title?: string;
}

export const SettingsAccordion: React.FC<SettingsAccordionProps> = ({
  isOpen,
  onToggle,
  summary,
  summaryText,
  children,
  maxHeight = 500,
  title = 'Settings',
}) => {
  const { theme } = useTheme();
  const animation = useSharedValue(isOpen ? 1 : 0);
  // Real height of the content, so nothing is cut off. maxHeight until measured.
  const contentHeight = useSharedValue(maxHeight);

  useEffect(() => {
    animation.value = withTiming(isOpen ? 1 : 0, { duration: 300 });
  }, [isOpen, animation]);

  const bodyStyle = useAnimatedStyle(() => ({
    height: interpolate(animation.value, [0, 1], [0, contentHeight.value]),
    opacity: animation.value,
    overflow: 'hidden',
  }));

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(animation.value, [0, 1], [0, 180])}deg` }],
  }));

  return (
    <View style={[styles.card, { backgroundColor: theme.background.elevated, borderColor: theme.border.medium }]}>
      <TouchableOpacity
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        style={styles.header}
        activeOpacity={0.7}
      >
        <View style={styles.headerContent}>
          <Text variant="bodyLarge" style={[styles.title, { color: theme.text.primary }]}>
            {title}
          </Text>
          {typeof (summary ?? summaryText) === 'string' ? (
            <Text variant="bodySmall" style={[styles.summary, { color: theme.text.secondary }]}>
              {summary ?? summaryText}
            </Text>
          ) : (
            <View style={styles.summaryContainer}>{summary}</View>
          )}
        </View>
        <Animated.View style={arrowStyle}>
          <ChevronDownIcon size={20} color={theme.interactive.text} />
        </Animated.View>
      </TouchableOpacity>

      <Animated.View style={[styles.body, bodyStyle]}>
        <View
          style={styles.bodyContent}
          onLayout={(event) => {
            contentHeight.value = event.nativeEvent.layout.height;
          }}
        >
          {children}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing[4],
  },
  headerContent: {
    flex: 1,
    marginRight: spacing[3],
  },
  title: {
    fontWeight: '600',
    marginBottom: spacing[1],
  },
  summary: {
    fontSize: 13,
  },
  summaryContainer: {
    marginTop: spacing[1],
  },
  body: {
    overflow: 'hidden',
  },
  bodyContent: {
    padding: spacing[4],
    paddingTop: spacing[2],
  },
});

export default SettingsAccordion;
