import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { touchTarget } from '../../tokens';

interface IconButtonProps {
  /** An icon component, such as one from Heroicons */
  icon: React.ComponentType<{ size?: number; color?: string }>;
  onPress: () => void;
  accessibilityLabel: string;
}

/** A button that is only an icon, for headers. */
export const IconButton: React.FC<IconButtonProps> = ({ icon: Icon, onPress, accessibilityLabel }) => {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Icon size={26} color={theme.text.primary} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: touchTarget.min,
    height: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default IconButton;
