/** Postgres unique_violation (23505), optionally for a specific constraint. Drizzle wraps pg errors in `cause`. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const pgError = error instanceof Error && 'cause' in error ? error.cause : error;
  if (typeof pgError !== 'object' || pgError === null) return false;
  if (!('code' in pgError) || pgError.code !== '23505') return false;
  if (!constraint) return true;
  return 'constraint' in pgError && pgError.constraint === constraint;
}
