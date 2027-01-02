// The app reads these when it loads. Tests must never reach the live database,
// so point it at an address that does not exist; jest/fakeSupabase.ts answers.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://supabase.test';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      // The website is the live version of the app, so most tests use the web build
      preset: 'jest-expo/web',
      testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
      testPathIgnorePatterns: ['/node_modules/', '\\.ios\\.test\\.'],
      setupFilesAfterEnv: ['<rootDir>/jest/setup.ts'],
    },
    {
      // What only happens in the iPhone app
      preset: 'jest-expo/ios',
      testMatch: ['<rootDir>/src/**/*.ios.test.{ts,tsx}'],
    },
  ],
};
