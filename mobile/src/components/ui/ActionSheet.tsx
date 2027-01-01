import React, { useEffect, useRef } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, spacing, touchTarget } from '../../tokens';

interface ActionSheetProps {
  visible: boolean;
  onClose: () => void;
  items: { label: string; onPress: () => void; destructive?: boolean }[];
}

/**
 * A short list of choices at the bottom of the screen. On iOS it is the system
 * one, which has finished closing before it reports the choice: iOS can't open
 * the camera or photo library while a Modal is still closing.
 */
export const ActionSheet: React.FC<ActionSheetProps> = (props) => {
  const { visible, onClose, items } = props;
  const { theme, colorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    if (!visible || Platform.OS !== 'ios') return;
    const choices = latest.current.items;
    const destructive = choices.findIndex((item) => item.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...choices.map(({ label }) => label), 'Cancel'],
        cancelButtonIndex: choices.length,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
        userInterfaceStyle: colorScheme,
      },
      (index) => {
        latest.current.onClose();
        choices[index]?.onPress();
      }
    );
    // Open once each time it becomes visible, not again when the theme changes
  }, [visible]);

  if (Platform.OS === 'ios') return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" />
      <View
        style={[
          styles.sheet,
          { backgroundColor: theme.background.elevated, paddingBottom: insets.bottom + spacing[2] },
        ]}
      >
        {[...items, { label: 'Cancel', onPress: () => {}, destructive: false }].map(({ label, onPress, destructive }) => (
          <TouchableOpacity
            key={label}
            style={styles.item}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onPress();
            }}
          >
            <Text style={{ color: destructive ? theme.status.danger : theme.text.primary }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    paddingTop: spacing[2],
  },
  item: {
    minHeight: touchTarget.recommended,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ActionSheet;
