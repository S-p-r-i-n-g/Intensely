import React from 'react';
import { Platform, Switch } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
}

// react-native-web colors the thumb of a switch that is on separately
const webProps = Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {};

/** On/off switch whose track stands out in both states and both color schemes. */
export const Toggle: React.FC<ToggleProps> = ({ value, onValueChange, accessibilityLabel }) => {
  const { theme } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ false: theme.interactive.toggleOff, true: theme.interactive.toggleOn }}
      ios_backgroundColor={theme.interactive.toggleOff}
      thumbColor="#FFFFFF"
      {...webProps}
    />
  );
};

export default Toggle;
