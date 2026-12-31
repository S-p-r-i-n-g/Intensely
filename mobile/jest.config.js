// The app reads these when it loads. Tests must never reach the live database,
// so point it at an address that does not exist; jest/fakeSupabase.ts answers.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://supabase.test';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

/** @type {import('jest').Config} */
module.exports = {
  // The website is the live version of the app, so test the web build of it
  preset: 'jest-expo/web',
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/jest/setup.ts'],
};
