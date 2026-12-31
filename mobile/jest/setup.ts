import { cleanup } from '@testing-library/react';
import { fakeSupabase } from './fakeSupabase';

beforeEach(() => {
  fakeSupabase.reset();
  global.fetch = fakeSupabase.fetch as unknown as typeof fetch;
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');

  // The app logs a lot, including the failures these tests cause on purpose
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});
