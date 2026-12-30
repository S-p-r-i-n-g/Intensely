/**
 * Returns a random v4 UUID.
 *
 * Our tables have no database default for `id`, so the app supplies it.
 * `crypto.randomUUID` is missing in React Native's Hermes engine and on
 * non-HTTPS web pages, so fall back to Math.random there. These ids only need
 * to be unique, not unguessable: row level security controls access.
 */
export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });
}
