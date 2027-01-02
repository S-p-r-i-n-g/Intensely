import { getErrorMessage } from '../utils/errors';
import { createUuid } from '../utils/uuid';
import { supabase } from '../config/supabase';
import { ApiResponse, User, UserPreference } from '../types/api';

/**
 * Users API Service
 * Handles user profile and preferences
 * Queries Supabase directly
 */

interface DbUserRow {
  id: string;
  email: string;
  first_name?: string | null;
  firstName?: string | null;
  last_name?: string | null;
  lastName?: string | null;
  avatar_url?: string | null;
  fitness_level?: string;
  fitnessLevel?: string;
  created_at?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Supabase returns snake_case columns; map to the camelCase User interface.
const mapDbUser = (row: DbUserRow): User => ({
  id: row.id,
  email: row.email,
  firstName: row.first_name ?? row.firstName ?? null,
  lastName: row.last_name ?? row.lastName ?? null,
  avatarPath: row.avatar_url ?? null,
  fitnessLevel: row.fitness_level ?? row.fitnessLevel ?? 'beginner',
  createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  preferences: null,
});

// Convert camelCase User fields back to snake_case for DB writes.
const mapUserToDb = (data: Partial<User>): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  if (data.firstName !== undefined) result.first_name = data.firstName;
  if (data.lastName !== undefined) result.last_name = data.lastName;
  if (data.fitnessLevel !== undefined) result.fitness_level = data.fitnessLevel;
  return result;
};

interface DbPreferencesRow {
  default_circuits: number;
  default_sets: number;
  default_interval_seconds: number;
  default_rest_seconds: number;
  default_warm_up_seconds: number;
  default_cool_down_seconds: number;
}

const mapDbPreferences = (row: DbPreferencesRow): UserPreference => ({
  defaultCircuits: row.default_circuits,
  defaultSets: row.default_sets,
  defaultIntervalSeconds: row.default_interval_seconds,
  defaultRestSeconds: row.default_rest_seconds,
  defaultWarmUpSeconds: row.default_warm_up_seconds,
  defaultCoolDownSeconds: row.default_cool_down_seconds,
});

export const usersApi = {
  /**
   * Sync user with Supabase (creates if doesn't exist). Throws on failure.
   */
  sync: async (): Promise<ApiResponse<User>> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('Not authenticated');
      }

      // Check if user exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (existingUser) {
        return {
          data: mapDbUser(existingUser),
          status: 200,
          message: 'User synced'
        };
      }

      // Create user if doesn't exist
      const now = new Date().toISOString();
      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          id: user.id,
          email: user.email || '',
          first_name: user.user_metadata?.firstName || user.user_metadata?.first_name,
          last_name: user.user_metadata?.lastName || user.user_metadata?.last_name,
          auth_provider: 'email',
          email_verified: !!user.email_confirmed_at,
          fitness_level: 'beginner',
          metric_system: true,
          notification_preferences: {},
          updated_at: now,
        })
        .select()
        .single();

      // Signing in can sync twice at once; the other sync created the row
      if (error?.code === '23505') {
        const { data: created } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (created) {
          return { data: mapDbUser(created), status: 200, message: 'User synced' };
        }
      }

      if (error) throw error;

      return {
        data: mapDbUser(newUser),
        status: 201,
        message: 'User created'
      };
    } catch (error: unknown) {
      console.error('[UsersAPI] Sync failed:', getErrorMessage(error));
      throw error;
    }
  },

  /**
   * Get user profile
   */
  getProfile: async (): Promise<ApiResponse<User>> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('Not authenticated');
      }

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      return {
        data: mapDbUser(data),
        status: 200,
        message: 'Success'
      };
    } catch (error: unknown) {
      return {
        data: {} as User,
        status: 500,
        message: getErrorMessage(error)
      };
    }
  },

  /**
   * Update user profile
   */
  updateProfile: async (data: Partial<User>): Promise<ApiResponse<User>> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        throw new Error('Not authenticated');
      }

      const updateData = { ...mapUserToDb(data), updated_at: new Date().toISOString() };
      const { data: updated, error } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', user.id)
        .select()
        .single();

      if (error) throw error;

      return {
        data: mapDbUser(updated),
        status: 200,
        message: 'Profile updated'
      };
    } catch (error: unknown) {
      console.error('[UsersAPI] Update profile failed:', error);
      throw error;
    }
  },

  /**
   * Permanently deletes the signed-in account and everything in it. Throws on
   * failure.
   */
  deleteAccount: async (): Promise<void> => {
    const { error } = await supabase.rpc('delete_account');
    if (error) throw error;
  },

  /**
   * Get user preferences, or null if none have been saved. Throws on failure.
   */
  getPreferences: async (): Promise<UserPreference | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (error) throw error;
    return data ? mapDbPreferences(data as DbPreferencesRow) : null;
  },

  /**
   * Save user preferences, creating them the first time. Throws on failure.
   */
  updatePreferences: async (preferences: UserPreference): Promise<void> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) throw new Error('Not authenticated');

    const values: DbPreferencesRow & { updated_at: string } = {
      default_circuits: preferences.defaultCircuits,
      default_sets: preferences.defaultSets,
      default_interval_seconds: preferences.defaultIntervalSeconds,
      default_rest_seconds: preferences.defaultRestSeconds,
      default_warm_up_seconds: preferences.defaultWarmUpSeconds,
      default_cool_down_seconds: preferences.defaultCoolDownSeconds,
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: updateError } = await supabase
      .from('user_preferences')
      .update(values)
      .eq('user_id', session.user.id)
      .select('id');
    if (updateError) throw updateError;
    if (updated.length > 0) return;

    const { error: insertError } = await supabase
      .from('user_preferences')
      .insert({ id: createUuid(), user_id: session.user.id, ...values });
    if (insertError) throw insertError;
  },
};
