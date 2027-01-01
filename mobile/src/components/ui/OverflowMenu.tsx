import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity } from 'react-native';
import { EllipsisHorizontalIcon } from 'react-native-heroicons/outline';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, spacing, touchTarget } from '../../tokens';

interface OverflowMenuProps {
  items: { label: string; onPress: () => void; destructive?: boolean }[];
  accessibilityLabel: string;
}

/** A "…" header button that opens a small menu under it. */
export const OverflowMenu: React.FC<OverflowMenuProps> = ({ items, accessibilityLabel }) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <>
      <IconButton icon={EllipsisHorizontalIcon} onPress={() => setIsOpen(true)} accessibilityLabel={accessibilityLabel} />
      <Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.overlay} onPress={close} accessibilityRole="button" accessibilityLabel="Close menu" />
        <Pressable
          style={[
            styles.menu,
            {
              top: insets.top + 48,
              backgroundColor: theme.background.elevated,
              borderColor: theme.border.medium,
            },
          ]}
        >
          {items.map(({ label, onPress, destructive }) => (
            <TouchableOpacity
              key={label}
              style={styles.item}
              accessibilityRole="button"
              onPress={() => {
                close();
                onPress();
              }}
            >
              <Text style={{ color: destructive ? theme.status.danger : theme.text.primary }}>{label}</Text>
            </TouchableOpacity>
          ))}
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  menu: {
    position: 'absolute',
    right: spacing[3],
    minWidth: 180,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    paddingVertical: spacing[1],
  },
  item: {
    minHeight: touchTarget.min,
    paddingHorizontal: spacing[4],
    justifyContent: 'center',
  },
});

export default OverflowMenu;
