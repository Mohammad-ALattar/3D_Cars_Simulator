import { configDefaults, defineConfig } from 'vitest/config';

/** DB-backed tests. Need a running Postgres (`pnpm db:up && pnpm db:migrate`). */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'legacy/**'],
    setupFiles: ['tests/integration/setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
