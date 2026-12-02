import { defineConfig, devices } from '@playwright/test';

import { CSP_REPORT_FILE, E2E_HOST, E2E_PORT } from './tests/e2e/fixtures';

/**
 * E2E against `next dev` (NODE_ENV=development): the .mail/ dev transport is impossible in
 * production by design (env.ts), and the invite test reads its link from there.
 * Requires Postgres migrated (`pnpm db:up && pnpm db:migrate`); global setup seeds the rest.
 */
const PORT = E2E_PORT;
const isCI = Boolean(process.env.CI);

/** The e2e root domain and its tenant subdomains resolve to loopback on every OS/CI runner. */
const LAUNCH = {
  args: [`--host-resolver-rules=MAP ${E2E_HOST} 127.0.0.1, MAP *.${E2E_HOST} 127.0.0.1`],
};

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  globalTeardown: './tests/e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://${E2E_HOST}:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // English browser: every spec. i18n.spec.ts sets its own (Arabic) browser locale.
      use: { ...devices['Desktop Chrome'], locale: 'en-US', launchOptions: LAUNCH },
    },
    {
      // Arabic browser: unprefixed URLs land on /ar. Locale-aware specs only (tests/e2e/i18n-fixture.ts).
      name: 'chromium-ar',
      testMatch: ['a11y.spec.ts'],
      use: { ...devices['Desktop Chrome'], locale: 'ar-SA', launchOptions: LAUNCH },
    },
  ],
  webServer: {
    // Dedicated port so an unrelated local server on :3000 is never reused by mistake.
    command: `pnpm exec next dev --port ${PORT}`,
    // Port check: http://localhost is an unknown host here and correctly 404s.
    port: PORT,
    // A non-localhost root (like production). `next dev` builds request.url from its bind origin
    // (http://localhost:PORT) and relativizes proxy redirects to that origin, so a localhost root
    // would turn the www → apex 308 into a loop. Production (real Host) is unaffected.
    env: {
      BETTER_AUTH_URL: `http://${E2E_HOST}:${PORT}`,
      PLATFORM_ROOT_DOMAIN: `${E2E_HOST}:${PORT}`,
      DEMO_TENANT_SLUG: 'demo',
      PLATFORM_LEADS_EMAIL: 'platform-owner@example.com',
      CSP_REPORT_FILE,
    },
    // Opt-in only: reusing an unknown server on this port would test the wrong app.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === '1',
    timeout: 180_000,
    stdout: 'pipe',
  },
});
