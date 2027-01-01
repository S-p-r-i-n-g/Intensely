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

// Browser features that jsdom lacks and the navigation and animation packages use
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
