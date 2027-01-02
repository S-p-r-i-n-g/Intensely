/**
 * Environment Configuration
 * Reads from Expo Constants (configured in app.config.js)
 */
import Constants from 'expo-constants';

// Get values from Expo Constants (set via app.config.js from Vercel env vars)
const expoExtra = Constants.expoConfig?.extra || {};

// Supabase Configuration - from Expo Constants
export const SUPABASE_URL = expoExtra.EXPO_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://cfmgxtnnluoyxazxmixw.supabase.co';
export const SUPABASE_ANON_KEY = expoExtra.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// App Configuration
export const APP_NAME = 'Intensely';
export const APP_VERSION = '1.0.0';

// Public pages in mobile/public, also linked from the App Store listing
export const WEBSITE_URL = 'https://intenselyapp.vercel.app';
export const PRIVACY_POLICY_URL = `${WEBSITE_URL}/privacy`;
export const SUPPORT_URL = `${WEBSITE_URL}/support`;

// Supabase enforces its own minimum too (Authentication settings)
export const MIN_PASSWORD_LENGTH = 8;

// Feature Flags
export const FEATURES = {
  enableDebugMode: __DEV__,
  enableAnalytics: !__DEV__,
};

// Admin Configuration. This only decides which buttons to show: the database
// checks its own list (private.admins), so keep the two in step.
export const ADMIN_USER_IDS = [
  '78a1424f-d85d-4898-81c3-3704d53c1cfb', // Your admin user ID
];

// Helper function to check if a user is an admin
export const isAdmin = (userId?: string | null): boolean => {
  if (!userId) return false;
  return ADMIN_USER_IDS.includes(userId);
};
