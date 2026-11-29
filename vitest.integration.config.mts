import { fileURLToPath } from 'node:url';

import { configDefaults, defineConfig } from 'vitest/config';

/** DB-backed tests. Need a running Postgres (`pnpm db:up && pnpm db:migrate`). */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // Server modules import 'server-only'; tests run them on the server side, as Next does.
    alias: {
      'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'legacy/**'],
    setupFiles: ['tests/integration/setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
