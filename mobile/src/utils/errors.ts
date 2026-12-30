/**
 * Returns a human-readable message from an unknown caught value.
 * Use this in catch blocks instead of `catch (error: any)`.
 *
 * @example
 * try { ... }
 * catch (error) { return { status: 500, message: getErrorMessage(error) }; }
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  // Supabase returns database errors as plain objects, not Error instances
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error;
    if (typeof message === 'string' && message) return message;
  }
  return 'An unexpected error occurred';
}

/**
 * Returns the database error code (e.g. '23505' for a unique violation), or
 * undefined when the failure did not come from the database, such as a dropped
 * connection.
 */
export function getErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error;
    if (typeof code === 'string' && code) return code;
  }
  return undefined;
}
