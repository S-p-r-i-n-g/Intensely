import { supabase } from '../config/supabase';
import { getErrorCode } from '../utils/errors';
import { createUuid } from '../utils/uuid';

/**
 * Profile photos, in a private storage bucket where people can only reach their
 * own folder. `users.avatar_url` holds the path of the file, not a web address:
 * showing a photo takes a signed link, which expires.
 */

const BUCKET = 'avatars';
const LINK_SECONDS = 7 * 24 * 60 * 60;
const RENEW_BEFORE_MS = 24 * 60 * 60 * 1000;

// The profile syncs each time the user returns to the app. Reusing the link
// keeps the photo from loading again every time.
const links = new Map<string, { url: string; expiresAt: number }>();

const savePath = async (userId: string, path: string | null): Promise<void> => {
  const { error } = await supabase
    .from('users')
    .update({ avatar_url: path, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('id')
    .single();
  if (error) throw error;
};

/** A leftover file is harmless, so failing to delete one is not an error for the user. */
const deleteFile = async (path: string): Promise<void> => {
  links.delete(path);
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.warn('[PhotosAPI] Could not delete photo:', error.message);
};

export const photosApi = {
  /** A link that shows the photo. Throws on failure. */
  getUrl: async (path: string): Promise<string> => {
    const link = links.get(path);
    if (link && link.expiresAt - Date.now() > RENEW_BEFORE_MS) return link.url;

    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
    if (error) throw error;
    links.set(path, { url: data.signedUrl, expiresAt: Date.now() + LINK_SECONDS * 1000 });
    return data.signedUrl;
  },

  /** Uploads a JPEG, makes it the profile photo and returns its path. Throws on failure. */
  replace: async (userId: string, base64: string, oldPath?: string | null): Promise<string> => {
    // React Native can't upload a Blob to Supabase reliably, so send the bytes
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const path = `${userId}/${createUuid()}.jpg`;
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes.buffer, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw error;

    try {
      await savePath(userId, path);
    } catch (saveError) {
      // Without an answer from the database, the path may have been saved after all
      if (getErrorCode(saveError)) await deleteFile(path);
      throw saveError;
    }
    if (oldPath) await deleteFile(oldPath);
    return path;
  },

  /** Removes the profile photo. Throws on failure. */
  remove: async (userId: string, path: string): Promise<void> => {
    await savePath(userId, null);
    await deleteFile(path);
  },

  /** Deletes every photo the user has stored. Throws on failure. */
  removeAll: async (userId: string): Promise<void> => {
    const bucket = supabase.storage.from(BUCKET);
    const { data: files, error } = await bucket.list(userId, { limit: 1000 });
    if (error) throw error;
    if (files.length === 0) return;

    const { error: removeError } = await bucket.remove(files.map(({ name }) => `${userId}/${name}`));
    if (removeError) throw removeError;
    links.clear();
  },
};
