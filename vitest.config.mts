import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
    // legacy/ is read-only reference and must never be tested.
    exclude: [...configDefaults.exclude, 'legacy/**', 'tests/e2e/**'],
  },
});
