import { Alert, Linking } from 'react-native';
import { fakeSupabase, RESET_CODE, TEST_USER, TOKEN_HASH } from '../../jest/fakeSupabase';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

let openLink: (event: { url: string }) => void;

/** Loads a fresh copy of the app's code, as opening the app does. */
const openApp = async () => {
  jest.resetModules();
  const { useAuthStore } = require('../stores/authStore') as typeof import('../stores/authStore');
  const { supabase } = require('../config/supabase') as typeof import('../config/supabase');
  const native = require('react-native') as typeof import('react-native');
  jest.spyOn(native.Linking, 'addEventListener').mockImplementation(((_: string, listener: typeof openLink) => {
    openLink = listener;
    return { remove: () => {} };
  }) as unknown as typeof Linking.addEventListener);
  jest.spyOn(native.Linking, 'getInitialURL').mockResolvedValue(null);
  const alert = jest.spyOn(native.Alert, 'alert').mockImplementation(() => {}) as jest.SpyInstance<
    void,
    Parameters<typeof Alert.alert>
  >;
  await useAuthStore.getState().initialize();
  return { useAuthStore, supabase, alert };
};

/** Waits until the link has been handled. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

beforeEach(() => {
  fakeSupabase.reset();
  global.fetch = fakeSupabase.fetch as unknown as typeof fetch;
  for (const method of ['log', 'warn', 'error'] as const) jest.spyOn(console, method).mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

// Build 3 showed "Link Not Valid", and Supabase never saw a request from the app
it('signs in although iOS drops the first request after the app was in the background', async () => {
  const { useAuthStore, supabase, alert } = await openApp();
  await supabase.auth.resetPasswordForEmail(TEST_USER.email, { redirectTo: 'https://example.com/open' });
  const redirect = fakeSupabase.requests[0].params.get('redirect_to') ?? '';
  const flowId = new URL(redirect).searchParams.get('sb_flow_id');

  fakeSupabase.failNext('POST', '/auth/v1/token', 'offline');
  openLink({ url: `intensely://reset-password?code=${RESET_CODE}&sb_flow_id=${flowId}` });
  await settle();

  expect(alert).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({ user: { id: TEST_USER.id }, isRecoveringPassword: true });
});

it.each([
  ['confirmed', 'email', false],
  ['reset-password', 'recovery', true],
])('signs in from a %s link with a token, also after a dropped request', async (page, type, isRecoveringPassword) => {
  const { useAuthStore, alert } = await openApp();
  fakeSupabase.failNext('POST', '/auth/v1/verify', 'offline');
  openLink({ url: `intensely://${page}?token_hash=${TOKEN_HASH}&type=${type}` });
  await settle();

  expect(alert).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({
    user: { id: TEST_USER.id },
    isRecoveringPassword,
    isOpeningLink: false,
  });
});

it('tells a used link apart from a missing connection', async () => {
  const { alert } = await openApp();
  openLink({ url: 'intensely://confirmed?token_hash=used&type=email' });
  await settle();
  expect(alert).toHaveBeenLastCalledWith('Link Not Valid', expect.any(String), undefined);

  fakeSupabase.failNext('POST', '/auth/v1/verify', 'offline');
  fakeSupabase.failNext('POST', '/auth/v1/verify', 'offline');
  openLink({ url: `intensely://confirmed?token_hash=${TOKEN_HASH}&type=email` });
  await settle();
  expect(alert).toHaveBeenLastCalledWith('Could Not Connect', expect.any(String), undefined);
});
