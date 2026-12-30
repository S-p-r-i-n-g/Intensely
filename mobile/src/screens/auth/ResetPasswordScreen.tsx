import React, { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { supabase } from '../../config/supabase';
import { useAuthStore } from '../../stores';
import { Button, Text, Input } from '../../components/ui';
import { useTheme } from '../../theme';
import { spacing, colors } from '../../tokens';
import { getErrorMessage } from '../../utils/errors';
import { MIN_PASSWORD_LENGTH } from '../../config/env';

/**
 * Shown after the user opens a password reset link. The link signs them in, so
 * all that is left is to choose a new password.
 */
const ResetPasswordScreen = () => {
  const { theme } = useTheme();
  const { finishPasswordRecovery, signOut } = useAuthStore();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      finishPasswordRecovery();
    } catch (saveError: unknown) {
      setError(getErrorMessage(saveError));
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    try {
      await signOut();
    } catch (cancelError: unknown) {
      setError(getErrorMessage(cancelError));
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background.primary }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        <Text variant="h2" style={styles.title}>
          Choose a New Password
        </Text>

        {error ? (
          <View
            accessibilityRole="alert"
            style={[styles.errorBanner, { backgroundColor: colors.error[50], borderColor: colors.error[100] }]}
          >
            <Text style={{ color: colors.error[700] }}>{error}</Text>
          </View>
        ) : null}

        <Input
          label="New Password"
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoFocus
          containerStyle={styles.inputContainer}
        />
        <Input
          label="Confirm New Password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          containerStyle={styles.inputContainer}
        />

        <Button variant="primary" fullWidth onPress={handleSave} loading={isSaving} disabled={isSaving}>
          Save Password
        </Button>
        <Button variant="ghost" fullWidth onPress={handleCancel} disabled={isSaving} style={styles.cancelButton}>
          Cancel and Sign Out
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing[5],
  },
  title: {
    marginBottom: spacing[6],
  },
  errorBanner: {
    padding: spacing[3],
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: spacing[4],
  },
  cancelButton: {
    marginTop: spacing[3],
  },
  inputContainer: {
    marginBottom: spacing[4],
  },
});

export default ResetPasswordScreen;
