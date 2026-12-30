import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Drop-in replacement for Alert.alert that also works on web, where
 * react-native-web's Alert.alert does nothing.
 *
 * On web, two or more buttons become a confirm dialog: OK runs the first button
 * that is not a cancel button, and Cancel runs the cancel button.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;
  if (!buttons || buttons.length < 2) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }

  const confirmed = window.confirm(text);
  const chosen = confirmed
    ? buttons.find((button) => button.style !== 'cancel')
    : buttons.find((button) => button.style === 'cancel');
  chosen?.onPress?.();
}
