import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { fakeSupabase, RESET_CODE, TEST_USER, TOKEN_HASH } from '../../jest/fakeSupabase';

/** Loads a fresh copy of the app's code, as opening or refreshing the page does. */
const openApp = async () => {
  jest.resetModules();
  // Keep one copy of React, or the screens and the test renderer disagree
  jest.doMock('react', () => React);
  const { useAuthStore } = require('../stores') as typeof import('../stores');
  const { supabase, PASSWORD_RESET_URL } =
    require('../config/supabase') as typeof import('../config/supabase');
  const { default: ResetPasswordScreen } =
    require('../screens/auth/ResetPasswordScreen') as typeof import('../screens/auth/ResetPasswordScreen');
  const { ThemeProvider } = require('../theme') as typeof import('../theme');
  await act(() => useAuthStore.getState().initialize());
  return { useAuthStore, supabase, PASSWORD_RESET_URL, ResetPasswordScreen, ThemeProvider };
};

// The first load compiles the whole app, which can take longer than one test is
// allowed on a machine without a cache, such as GitHub's. Do it up front.
beforeAll(async () => {
  await openApp();
}, 60_000);

/** Asks for a reset email in one visit, then opens its link in the next. */
const openResetLink = async () => {
  const { supabase, PASSWORD_RESET_URL } = await openApp();
  await supabase.auth.resetPasswordForEmail(TEST_USER.email, { redirectTo: PASSWORD_RESET_URL });
  window.history.replaceState(null, '', `/?code=${RESET_CODE}`);
  const app = await openApp();
  await waitFor(() => expect(app.useAuthStore.getState().isRecoveringPassword).toBe(true));
  return app;
};

describe('sign-out', () => {
  it('signs out, and stays signed out after a refresh', async () => {
    const { useAuthStore } = await openApp();
    await act(() => useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password));
    expect(useAuthStore.getState().user?.id).toBe(TEST_USER.id);

    await act(() => useAuthStore.getState().signOut());

    expect(useAuthStore.getState()).toMatchObject({ user: null, session: null, profile: null });
    expect((await openApp()).useAuthStore.getState().user).toBeNull();
  });

  it('still signs out of this device when the server cannot be reached', async () => {
    const { useAuthStore } = await openApp();
    await act(() => useAuthStore.getState().signIn(TEST_USER.email, TEST_USER.password));
    fakeSupabase.failNext('POST', '/auth/v1/logout', 'offline');

    await act(() => useAuthStore.getState().signOut());

    expect(useAuthStore.getState().user).toBeNull();
    expect((await openApp()).useAuthStore.getState().user).toBeNull();
  });
});

describe('password reset', () => {
  it('asks for a new password after a refresh too, until one is saved', async () => {
    await openResetLink();
    window.history.replaceState(null, '', '/');
    const { useAuthStore, ResetPasswordScreen, ThemeProvider } = await openApp();
    expect(useAuthStore.getState().isRecoveringPassword).toBe(true);

    render(<ResetPasswordScreen />, { wrapper: ThemeProvider });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), {
      target: { value: 'new-password' },
    });
    fireEvent.change(screen.getByPlaceholderText('Re-enter your new password'), {
      target: { value: 'new-password' },
    });
    fireEvent.click(screen.getByText('Save Password'));

    await waitFor(() => expect(useAuthStore.getState().isRecoveringPassword).toBe(false));
    expect(fakeSupabase.password).toBe('new-password');
    expect((await openApp()).useAuthStore.getState().isRecoveringPassword).toBe(false);
  });

  it('does not save passwords that differ', async () => {
    const { ResetPasswordScreen, ThemeProvider } = await openResetLink();

    render(<ResetPasswordScreen />, { wrapper: ThemeProvider });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), {
      target: { value: 'new-password' },
    });
    fireEvent.change(screen.getByPlaceholderText('Re-enter your new password'), {
      target: { value: 'other-password' },
    });
    fireEvent.click(screen.getByText('Save Password'));

    expect(screen.getByText('Passwords do not match')).toBeTruthy();
    expect(fakeSupabase.password).toBe(TEST_USER.password);
  });

  it('reports a link that has expired', async () => {
    window.history.replaceState(null, '', '/?error_code=otp_expired');
    const { useAuthStore } = await openApp();
    expect(useAuthStore.getState()).toMatchObject({ user: null, authLinkFailed: true });
  });
});

describe('email links opened on the website', () => {
  it('confirms the email and signs in, without the token staying in the address', async () => {
    window.history.replaceState(null, '', `/?token_hash=${TOKEN_HASH}&type=email`);
    const { useAuthStore } = await openApp();
    expect(useAuthStore.getState()).toMatchObject({ user: { id: TEST_USER.id }, isRecoveringPassword: false });
    expect(window.location.search).toBe('');
  });

  it('asks for a new password', async () => {
    window.history.replaceState(null, '', `/?token_hash=${TOKEN_HASH}&type=recovery`);
    const { useAuthStore } = await openApp();
    expect(useAuthStore.getState().isRecoveringPassword).toBe(true);
  });
});
