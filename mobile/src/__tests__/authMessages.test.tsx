import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { fakeSupabase, RESET_CODE, TEST_USER } from '../../jest/fakeSupabase';
import { PASSWORD_RESET_URL, supabase } from '../config/supabase';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import { ThemeProvider } from '../theme';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}));

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

const TOO_SOON = { status: 429, code: 'over_email_send_rate_limit', message: 'Too soon' };

it('says so when the address already has an account', async () => {
  render(<SignUpScreen />, { wrapper: ThemeProvider });
  type('John', 'Sam');
  type('you@example.com', TEST_USER.email);
  type('At least 8 characters', 'some-password');
  type('Re-enter your password', 'some-password');
  fireEvent.click(screen.getByText('Sign Up'));

  await waitFor(() => expect(screen.getByText(/already has an account/)).toBeTruthy());
  expect(screen.queryByText('Check your email!')).toBeNull();
  fireEvent.click(screen.getByText('Reset Password →'));
  expect(mockNavigate).toHaveBeenCalledWith('ForgotPassword');
});

it('does not claim that a refused reset email was sent', async () => {
  fakeSupabase.failNext('POST', '/auth/v1/recover', TOO_SOON);
  render(<ForgotPasswordScreen />, { wrapper: ThemeProvider });
  type('you@example.com', TEST_USER.email);
  fireEvent.click(screen.getByText('Send Reset Instructions'));

  await waitFor(() => expect(screen.getAllByText(/try again in a minute/).length).toBeGreaterThan(0));
  expect(screen.queryByText('Check Your Email')).toBeNull();
});

it('asks for the email to be confirmed when that is what blocks the login', async () => {
  fakeSupabase.failNext('POST', '/auth/v1/token', {
    status: 400,
    code: 'email_not_confirmed',
    message: 'Email not confirmed',
  });
  render(<LoginScreen />, { wrapper: ThemeProvider });
  type('you@example.com', TEST_USER.email);
  type('Enter your password', TEST_USER.password);
  fireEvent.click(screen.getByText('Log In'));

  await waitFor(() => expect(screen.getByText(/Confirm your email first/)).toBeTruthy());
});

it('keeps an emailed link working after a second request is refused', async () => {
  const requestReset = () =>
    supabase.auth.resetPasswordForEmail(TEST_USER.email, { redirectTo: PASSWORD_RESET_URL });
  await requestReset();
  const sent = fakeSupabase.requests.find(({ path }) => path === '/auth/v1/recover');
  const flowId = new URL(sent?.params.get('redirect_to') ?? '').searchParams.get('sb_flow_id');

  fakeSupabase.failNext('POST', '/auth/v1/recover', TOO_SOON);
  expect((await requestReset()).error).toBeTruthy();

  const { error } = await supabase.auth.exchangeCodeForSession(RESET_CODE, { flowId: flowId ?? '' });
  expect(error).toBeNull();
});
