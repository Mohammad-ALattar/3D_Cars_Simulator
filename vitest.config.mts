import { fileURLToPath } from 'node:url';

import { configDefaults, defineConfig } from 'vitest/config';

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
    include: ['tests/unit/**/*.test.{ts,tsx}', 'src/**/*.test.ts'],
    // legacy/ is read-only reference and must never be tested.
    exclude: [...configDefaults.exclude, 'legacy/**', 'tests/e2e/**'],
  },
});
