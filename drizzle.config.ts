import { defineConfig } from 'drizzle-kit';

// drizzle-kit loads .env automatically only for `.env`; load .env.local explicitly for dev.
try {
  process.loadEnvFile('.env.local');
} catch {
  // No .env.local (CI): DATABASE_URL comes from the environment.
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
