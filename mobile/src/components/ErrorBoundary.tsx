import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeProvider, useTheme } from '../theme';
import { spacing } from '../tokens';
import { Button, Text } from './ui';

const ErrorScreen = ({ onRetry }: { onRetry: () => void }) => {
  const { theme } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.background.primary }]}>
      <View accessibilityRole="alert" style={styles.message}>
        <Text variant="h2" style={[styles.text, { color: theme.text.primary }]}>
          Something went wrong
        </Text>
        <Text variant="body" style={[styles.text, { color: theme.text.secondary }]}>
          The app ran into a problem. Your saved workouts are safe, but anything you had not finished may be lost.
        </Text>
      </View>
      <Button variant="primary" size="large" onPress={onRetry}>
        Restart App
      </Button>
    </View>
  );
};

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

/** Shows an error screen when a screen crashes. Without it React removes everything and leaves a blank page. */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('The app crashed:', error, info.componentStack);
  }

  // Builds the whole app again, which opens it on its first screen
  restart = () => this.setState({ hasError: false });

  render() {
    if (!this.state.hasError) return this.props.children;
    // The crash took the app's own ThemeProvider with it
    return (
      <ThemeProvider>
        <ErrorScreen onRetry={this.restart} />
      </ThemeProvider>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[6],
    gap: spacing[8],
  },
  message: {
    gap: spacing[3],
  },
  text: {
    textAlign: 'center',
  },
});
