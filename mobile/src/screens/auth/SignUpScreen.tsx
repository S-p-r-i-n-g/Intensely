import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../stores';
import { Button, Text, Input } from '../../components/ui';
import { useTheme } from '../../theme';
import { spacing, colors } from '../../tokens';
import { getErrorCode, getErrorMessage } from '../../utils/errors';
import { MIN_PASSWORD_LENGTH, PRIVACY_POLICY_URL } from '../../config/env';

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'SignUp'>;

const SignUpScreen = () => {
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const { signUp, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [authError, setAuthError] = useState('');
  const [userExists, setUserExists] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const validateForm = () => {
    const newErrors = {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
    };

    if (!firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }
    if (!email.trim()) {
      newErrors.email = 'Email is required';
    }
    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      newErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return !Object.values(newErrors).some(error => error !== '');
  };

  const handleSignUp = async () => {
    if (!validateForm()) {
      return;
    }

    // Reset error states
    setAuthError('');
    setUserExists(false);
    setSignupSuccess(false);

    try {
      await signUp(email, password, { firstName, lastName });
      // Show success message - user needs to verify email
      setSignupSuccess(true);
    } catch (error: unknown) {
      console.error('Sign up error:', error);

      // Check for rate limit
      const code = getErrorCode(error);
      if (code === 'over_email_send_rate_limit') {
        setAuthError('Please wait a few seconds before trying again. This is a security measure.');
        return;
      }

      // Check if user already exists
      const errorMessage = getErrorMessage(error);
      if (errorMessage.includes('already') || errorMessage.includes('exists') || code === '23505') {
        setUserExists(true);
        setAuthError('This email already has an account. Log in, or reset your password if you forgot it.');
      } else {
        setAuthError(errorMessage);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background.primary }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Login')}
          style={styles.backLink}
        >
          <Text style={{ color: theme.text.secondary }}>← Back to Login</Text>
        </TouchableOpacity>

        <Text variant="h1" style={styles.title}>
          Create Account
        </Text>
        <Text variant="body" color="secondary" style={styles.subtitle}>
          Start your fitness journey today
        </Text>

        {/* Success Message */}
        {signupSuccess ? (
          <View style={[styles.successBanner, { backgroundColor: colors.success[50], borderColor: colors.success[500] }]}>
            <Text style={[styles.successTitle, { color: colors.success[700] }]}>Check your email!</Text>
            <Text style={{ color: colors.success[700], marginTop: spacing[2] }}>
              We sent a confirmation link to {email}. Click the link to verify your account and get started.
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Login')}
              style={styles.backToLoginLink}
            >
              <Text style={[styles.linkText, { color: theme.interactive.text }]}>
                Back to Sign In →
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Auth Error Message */}
        {authError ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.error[50], borderColor: colors.error[100] }]}>
            <Text style={{ color: colors.error[700] }}>{authError}</Text>
            {userExists && (
              <>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Login')}
                  style={styles.backToLoginLink}
                >
                  <Text style={[styles.linkText, { color: theme.interactive.text }]}>
                    Back to Sign In →
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ForgotPassword')}
                  style={styles.backToLoginLink}
                >
                  <Text style={[styles.linkText, { color: theme.interactive.text }]}>
                    Reset Password →
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        ) : null}

        <View style={styles.form}>
          <Input
            label="First Name"
            placeholder="John"
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              setErrors(prev => ({ ...prev, firstName: '' }));
            }}
            error={errors.firstName}
            containerStyle={styles.inputContainer}
          />

          <Input
            label="Last Name"
            placeholder="Doe"
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              setErrors(prev => ({ ...prev, lastName: '' }));
            }}
            error={errors.lastName}
            containerStyle={styles.inputContainer}
          />

          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setErrors(prev => ({ ...prev, email: '' }));
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
            containerStyle={styles.inputContainer}
          />

          <Input
            label="Password"
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setErrors(prev => ({ ...prev, password: '' }));
            }}
            secureTextEntry
            error={errors.password}
            helperText={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
            containerStyle={styles.inputContainer}
          />

          <Input
            label="Confirm Password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              setErrors(prev => ({ ...prev, confirmPassword: '' }));
            }}
            secureTextEntry
            error={errors.confirmPassword}
            containerStyle={styles.inputContainer}
          />

          <Button
            variant="primary"
            fullWidth
            onPress={handleSignUp}
            loading={isLoading}
            disabled={isLoading}
            style={styles.button}
          >
            Sign Up
          </Button>

          <Button variant="ghost" fullWidth onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}>
            Privacy Policy
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing[5],
  },
  backLink: {
    marginBottom: spacing[6],
  },
  title: {
    marginBottom: spacing[2],
  },
  subtitle: {
    marginBottom: spacing[8],
  },
  successBanner: {
    padding: spacing[4],
    borderRadius: 8,
    borderWidth: 2,
    marginBottom: spacing[4],
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  errorBanner: {
    padding: spacing[3],
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: spacing[4],
  },
  backToLoginLink: {
    marginTop: spacing[2],
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: spacing[4],
  },
  button: {
    marginTop: spacing[3],
  },
});

export default SignUpScreen;
