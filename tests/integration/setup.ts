// Load local env when present (CI provides variables directly).
try {
  process.loadEnvFile('.env.local');
} catch {
  // no .env.local
}
