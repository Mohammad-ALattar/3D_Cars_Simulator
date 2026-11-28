/** Runs once when the server boots. Importing env here makes bad configuration fail fast. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./env');
  }
}
