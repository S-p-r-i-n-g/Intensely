import { create } from 'zustand';
import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authLinkError, EMAIL_CONFIRMATION_URL, openedFromAuthLink, supabase } from '../config/supabase';
import { showAlert } from '../utils/alert';
import { photosApi, usersApi } from '../api';
import { User as ApiUser } from '../types/api';
import { AuthError, isAuthRetryableFetchError, User, Session, Subscription } from '@supabase/supabase-js';

/**
 * Authentication Store
 * Manages authentication state and operations
 */

interface AuthState {
  user: User | null;
  profile: ApiUser | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  authListener: { subscription: Subscription } | null;
  // Signed in through a password reset link, new password not chosen yet
  isRecoveringPassword: boolean;
  // An email link was opened but did not sign the user in
  authLinkFailed: boolean;
  // Signing in from an email link, which can take a few seconds
  isOpeningLink: boolean;

  // Actions
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, userData?: { firstName?: string; lastName?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account, then signs out. Throws on failure. */
  deleteAccount: () => Promise<void>;
  syncProfile: () => Promise<void>;
  /** Uploads a JPEG as the profile photo. Throws on failure. */
  savePhoto: (base64: string) => Promise<void>;
  /** Throws on failure. */
  removePhoto: () => Promise<void>;
  finishPasswordRecovery: () => void;
}

/**
 * Remembers whose password reset is unfinished. The reset link already signs the
 * user in, so without this a refresh would skip choosing a new password.
 */
const PASSWORD_RECOVERY_KEY = 'intensely-password-recovery-user';

const setPendingRecovery = (userId: string | null): void => {
  const saved = userId
    ? AsyncStorage.setItem(PASSWORD_RECOVERY_KEY, userId)
    : AsyncStorage.removeItem(PASSWORD_RECOVERY_KEY);
  saved.catch((error) => console.warn('[AuthStore] Could not store recovery state:', error));
};

/**
 * Signs in from an email link: intensely://reset-password?token_hash=...&type=recovery
 * in the app, or the same parameters on the website. Both come from the button on
 * mobile/public/open.html. The token is only used here, after that tap, because
 * mail scanners open the link in the email and would use it up.
 *
 * Links with ?code= come from emails sent with Supabase's own confirmation address.
 * On web, Supabase reads those itself.
 */
const openAuthLink = async (url: string): Promise<void> => {
  const param = (name: string): string | undefined => {
    const value = new RegExp(`[?&]${name}=([^&#]+)`).exec(url)?.[1];
    return value && decodeURIComponent(value);
  };
  const tokenHash = param('token_hash');
  const code = Platform.OS === 'web' ? undefined : param('code');
  const isReset = param('type') === 'recovery' || /reset-password/.test(url);
  if (!tokenHash && !code && !(Platform.OS !== 'web' && /[?&#]error_code=/.test(url))) return;

  // Success signs in and fires PASSWORD_RECOVERY or SIGNED_IN
  let error: AuthError | null = null;
  useAuthStore.setState({ isOpeningLink: true });
  try {
    if (tokenHash) {
      ({ error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: isReset ? 'recovery' : 'email',
      }));
    } else if (code) {
      const flowId = param('sb_flow_id');
      ({ error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined));
    }
  } finally {
    useAuthStore.setState({ isOpeningLink: false });
  }
  if (!error && (tokenHash || code)) return;

  if (error && isAuthRetryableFetchError(error)) {
    showAlert('Could Not Connect', 'Check your connection, then open the link in the email again.');
    return;
  }
  useAuthStore.setState({ authLinkFailed: true });
  // The message on the Login screen can't be seen from any other screen
  showAlert(
    'Link Not Valid',
    isReset
      ? 'This link has expired or was already used. Choose "Forgot Password?" to get a new one.'
      : 'This link has expired or was already used. If you confirmed your email before, log in with your email and password.'
  );
};

let isListeningForAuthLinks = false;
const listenForAuthLinks = async (): Promise<void> => {
  if (isListeningForAuthLinks) return;
  isListeningForAuthLinks = true;

  Linking.addEventListener('url', ({ url }) => {
    openAuthLink(url).catch((error) => console.error('[AuthStore] Auth link failed:', error));
  });
  const url = await Linking.getInitialURL();
  if (url) await openAuthLink(url);
};

/** Without a link the app shows the user's initial. */
const getPhotoUrl = async (path: string): Promise<string | null> => {
  try {
    return await photosApi.getUrl(path);
  } catch (error) {
    console.warn('[AuthStore] Could not load the profile photo:', error);
    return null;
  }
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  session: null,
  isLoading: false,
  isInitialized: false,
  authListener: null,
  isRecoveringPassword: false,
  authLinkFailed: false,
  isOpeningLink: false,

  /**
   * Initialize auth state
   * Called on app start
   */
  initialize: async () => {
    try {
      set({ isLoading: true });

      // Clean up existing listener if any
      const existingListener = get().authListener;
      if (existingListener) {
        existingListener.subscription?.unsubscribe();
      }

      // Listen for auth changes (only set up once).
      // Skip INITIAL_SESSION -- getSession() below handles it. Set up first,
      // because PASSWORD_RECOVERY fires as soon as a reset link is processed.
      //
      // Never await a Supabase call in this callback. Supabase holds its auth
      // lock until the callback finishes, and every Supabase call needs that
      // lock, so awaiting one hangs all later requests. This fires each time
      // the user returns to the browser tab, not only on sign in.
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION') return;
        if (event === 'PASSWORD_RECOVERY' && session) setPendingRecovery(session.user.id);
        if (event === 'SIGNED_OUT') setPendingRecovery(null);

        set({
          user: session?.user ?? null,
          session,
          ...(event === 'PASSWORD_RECOVERY' && { isRecoveringPassword: true }),
          ...(event === 'SIGNED_OUT' && { isRecoveringPassword: false }),
          ...(session && { authLinkFailed: false }),
        });

        if (session) {
          setTimeout(() => {
            get().syncProfile().catch((err) => {
              console.error('[AuthStore] Background profile sync failed:', err);
            });
          }, 0);
        } else {
          set({ profile: null });
        }
      });

      // Store the listener for cleanup
      set({ authListener: listener });

      // Get current session -- this reads from localStorage (fast) on normal
      // refreshes. Only slow when detectSessionInUrl triggers a code exchange.
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        const recoveringUserId = await AsyncStorage.getItem(PASSWORD_RECOVERY_KEY).catch(() => null);
        set({
          user: session.user,
          session,
          ...(recoveringUserId === session.user.id && { isRecoveringPassword: true }),
        });

        // Sync profile in the background -- do NOT block initialization on it.
        // The UI can render immediately with the user/session; profile data
        // arrives shortly after. This eliminates the profile-sync delay from
        // the critical loading path.
        get().syncProfile().catch((err) => {
          console.error('[AuthStore] Background profile sync failed:', err);
        });

        if (authLinkError) {
          // Otherwise the app just opens, as if the link had worked
          setTimeout(() => {
            showAlert(
              'Link Not Valid',
              `This email link has expired or was already used. You are still signed in as ${session.user.email}. To reset your password, sign out and choose "Forgot Password?".`
            );
          }, 0);
        }
      } else if (openedFromAuthLink) {
        set({ authLinkFailed: true });
      }

      // Drop the error from the address, so a refresh does not repeat it
      if (authLinkError) window.history.replaceState(null, '', window.location.pathname);

      if (Platform.OS !== 'web') {
        await listenForAuthLinks();
      } else if (/[?&]token_hash=/.test(window.location.search)) {
        const url = window.location.href;
        // The token works once, so a refresh must not send it again
        window.history.replaceState(null, '', window.location.pathname);
        await openAuthLink(url);
      }
    } catch (error) {
      console.error('Failed to initialize auth:', error);
    } finally {
      // Always set initialized to true, even if there's an error
      // This prevents the app from being stuck on the loading screen
      set({ isInitialized: true, isLoading: false });
    }
  },

  /**
   * Sign in with email and password
   */
  signIn: async (email: string, password: string) => {
    try {
      set({ isLoading: true });

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      set({
        user: data.user,
        session: data.session,
      });

      // Sync profile with backend
      await get().syncProfile();
    } catch (error) {
      console.error('Sign in failed:', error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  /**
   * Sign up with email and password
   */
  signUp: async (email: string, password: string, userData?) => {
    try {
      set({ isLoading: true });

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: userData,
          emailRedirectTo: EMAIL_CONFIRMATION_URL,
        },
      });

      if (error) throw error;

      // For an address that already has a confirmed account, Supabase reports
      // success, sends no email and returns a user without identities
      if (data.user?.identities?.length === 0) throw new Error('User already registered');

      if (data.user && data.session) {
        set({
          user: data.user,
          session: data.session,
        });

        // Sync profile with backend
        await get().syncProfile();
      }
    } catch (error) {
      console.error('Sign up failed:', error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  /**
   * Sign out
   */
  signOut: async () => {
    try {
      set({ isLoading: true });

      const { error } = await supabase.auth.signOut();

      if (error) {
        // Offline or a server error. Always sign out of this device, so nobody
        // is left signed in after choosing to sign out.
        console.warn('[AuthStore] Could not sign out everywhere:', error);
        await supabase.auth.signOut({ scope: 'local' });
      }

      set({
        user: null,
        profile: null,
        session: null,
        isRecoveringPassword: false,
      });
    } catch (error) {
      console.error('[AuthStore] Sign out failed:', error);
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  deleteAccount: async () => {
    const { user } = get();
    if (!user) throw new Error('Not authenticated');

    // Photos first: once the account is gone, nobody could delete them
    await photosApi.removeAll(user.id);
    await usersApi.deleteAccount();

    // The account no longer exists, so a failure here must not look like one above
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) console.warn('[AuthStore] Could not clear the session:', error);
    set({ user: null, profile: null, session: null, isRecoveringPassword: false });
  },

  finishPasswordRecovery: () => {
    setPendingRecovery(null);
    set({ isRecoveringPassword: false });
  },

  savePhoto: async (base64: string) => {
    const { profile } = get();
    if (!profile) throw new Error('Not authenticated');
    const avatarPath = await photosApi.replace(profile.id, base64, profile.avatarPath);
    const avatarUrl = await getPhotoUrl(avatarPath);
    set((state) => ({ profile: state.profile && { ...state.profile, avatarPath, avatarUrl } }));
  },

  removePhoto: async () => {
    const { profile } = get();
    if (!profile?.avatarPath) return;
    await photosApi.remove(profile.id, profile.avatarPath);
    set((state) => ({ profile: state.profile && { ...state.profile, avatarPath: null, avatarUrl: null } }));
  },

  /**
   * Sync profile with backend
   */
  syncProfile: async () => {
    try {
      const response = await usersApi.sync();
      const profile = response.data;

      // Also fetch preferences and merge into profile (best-effort)
      try {
        profile.preferences = await usersApi.getPreferences();
      } catch (error) {
        console.warn('[AuthStore] Could not load preferences:', error);
      }

      if (profile.avatarPath) {
        profile.avatarUrl = await getPhotoUrl(profile.avatarPath);
      }

      set({ profile });
    } catch (error) {
      console.error('Failed to sync profile with backend:', error);
      // Backend sync is optional - create a minimal profile from Supabase user
      const { user } = get();
      if (user) {
        set({
          profile: {
            id: user.id,
            email: user.email || '',
            firstName: user.user_metadata?.firstName || null,
            lastName: user.user_metadata?.lastName || null,
            fitnessLevel: 'beginner',
            createdAt: user.created_at,
            preferences: null,
          },
        });
      }
    }
  },
}));
