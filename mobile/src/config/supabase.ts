import 'react-native-url-polyfill/auto';
import { createClient, SupportedStorage } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { SUPABASE_URL, SUPABASE_ANON_KEY, WEBSITE_URL } from './env';

/**
 * Supabase Client Configuration
 * Handles authentication and database access
 *
 * Web-compatible storage adapter
 */

// Create a web-compatible storage adapter
const getStorage = (): SupportedStorage => {
  if (Platform.OS === 'web') {
    // Use localStorage for web
    return {
      getItem: (key: string) => {
        if (typeof window !== 'undefined') {
          return Promise.resolve(window.localStorage.getItem(key));
        }
        return Promise.resolve(null);
      },
      setItem: (key: string, value: string) => {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(key, value);
        }
        return Promise.resolve();
      },
      removeItem: (key: string) => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(key);
        }
        return Promise.resolve();
      },
    };
  }
  // Use AsyncStorage for iOS/Android — its API satisfies SupportedStorage
  return AsyncStorage;
};

/**
 * Only enable detectSessionInUrl when the URL actually contains auth callback
 * parameters (e.g., ?code=... from PKCE email confirmation/password reset).
 * On normal page refreshes, this MUST be false -- otherwise Supabase's
 * _initialize() attempts URL processing that delays or blocks session
 * restoration from localStorage, causing session loss and 5-10s load times.
 */
const shouldDetectSessionInUrl = (): boolean => {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  // PKCE flow uses ?code=...&, implicit flow uses #access_token=...
  return params.has('code') || window.location.hash.includes('access_token');
};

/** True when Supabase sent the user here from an expired or used email link. */
export const authLinkError: boolean =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  /[?&#]error_code=/.test(window.location.href);

/**
 * True when the page was opened from an email link, whether or not the link
 * turns out to be valid. Read before Supabase removes the parameters.
 */
export const openedFromAuthLink: boolean = authLinkError || shouldDetectSessionInUrl();

/**
 * Where password reset emails lead. Supabase only accepts addresses on its
 * redirect list (Authentication > URL Configuration).
 *
 * On a phone they lead to mobile/public/open.html, whose button opens the app.
 * A link straight to intensely:// shows a blank page in mail apps such as Gmail,
 * because their browsers only open another app after a tap.
 */
export const PASSWORD_RESET_URL: string =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin
    : `${WEBSITE_URL}/open/reset-password`;

/**
 * Where email confirmation links lead on a phone: the page that opens the app.
 * On web, and when it is not on Supabase's redirect list, they open the site.
 */
export const EMAIL_CONFIRMATION_URL: string | undefined =
  Platform.OS === 'web' ? undefined : `${WEBSITE_URL}/open/confirmed`;

/**
 * On iOS, the first POST after the app was idle or in the background can go out on
 * a connection that no longer exists, and fail without reaching the server:
 * https://github.com/expo/expo/issues/54911. iOS resends other requests itself.
 * Resend once what is safe to send twice: sign-in requests and upserts.
 */
const fetchWithRetry: typeof fetch = async (input, init) => {
  try {
    return await fetch(input, init);
  } catch (error) {
    const isSafe =
      String(input).startsWith(`${SUPABASE_URL}/auth/v1/`) ||
      !!new Headers(init?.headers).get('prefer')?.includes('merge-duplicates');
    if (!isSafe || init?.signal?.aborted) throw error;
    return fetch(input, init);
  }
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  ...(Platform.OS !== 'web' && { global: { fetch: fetchWithRetry } }),
  auth: {
    storage: getStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: shouldDetectSessionInUrl(),
    flowType: 'pkce',
    // Ties each email link to the request that sent it. Otherwise a later sign-up
    // or reset request, even a refused one, breaks the link already in the inbox.
    experimental: { appendPkceFlowIdToRedirects: true },
    storageKey: `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`,
    // On web, pass a no-op lock function to bypass the Navigator LockManager.
    // Setting lock: false is falsy and Supabase JS ignores it, falling through
    // to navigator.locks (LockManager). Concurrent auth calls then compete for
    // the same lock and the second times out after 10000ms, causing session loss.
    // A no-op function executes the callback immediately with no locking.
    lock: Platform.OS === 'web'
      ? <R>(_name: string, _timeout: number, fn: () => Promise<R>) => fn()
      : undefined,
  },
});
