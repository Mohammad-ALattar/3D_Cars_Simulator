import { describe, expect, it, vi } from 'vitest';

// src/env.ts parses process.env at import; give it a valid baseline so importing succeeds.
vi.hoisted(() => {
  Object.assign(process.env, {
    DATABASE_URL: 'postgres://u:p@localhost:5432/db',
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
    PLATFORM_ROOT_DOMAIN: 'localhost:3000',
    PLATFORM_NAME: 'Test',
  });
});

const { parseEnv, R2_KEYS } = await import('@/env');
const { devToolsEnabled } = await import('@/features/configurator/engine/dev-tools');
const { selectStorageDriver } = await import('@/lib/storage');
const { assertNotProduction, createLocalDriver } = await import('@/lib/storage/local');

/** Dev-only code must be impossible in production (Phase 3 review, like the dev mail transport). */
const base = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'https://example.com',
  PLATFORM_ROOT_DOMAIN: 'example.com',
  PLATFORM_NAME: 'Platform',
  RESEND_API_KEY: 're_x',
  EMAIL_FROM: 'P <p@example.com>',
  TURNSTILE_SITE_KEY: 'site',
  TURNSTILE_SECRET_KEY: 'secret',
};
const r2 = {
  R2_ACCOUNT_ID: 'acc',
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'bucket',
  R2_PUBLIC_URL: 'https://uploads.example.com',
};

describe('local upload driver', () => {
  it('a production build without R2 fails at startup (env)', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(
      /R2_ACCOUNT_ID is required in production/,
    );
  });

  it('half an R2 configuration is rejected everywhere', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'development', R2_BUCKET: 'bucket' })).toThrow(
      /R2_ACCOUNT_ID is required with the other R2_\* settings/,
    );
  });

  it('cannot be created in production, even when selected directly', () => {
    expect(() => assertNotProduction('production')).toThrow(/development-only/);
    expect(() =>
      createLocalDriver({ nodeEnv: 'production', secret: 'x'.repeat(32), origin: 'https://e.com' }),
    ).toThrow(/development-only/);
    // An env object that somehow skipped validation still cannot select it.
    const env = { ...parseEnv({ ...base, ...r2, NODE_ENV: 'production' }) };
    for (const k of R2_KEYS) delete (env as Record<string, unknown>)[k];
    expect(() => selectStorageDriver(env)).toThrow(/development-only/);
  });

  it('production with R2 uses R2; development without it uses the local driver', () => {
    expect(selectStorageDriver(parseEnv({ ...base, ...r2, NODE_ENV: 'production' })).name).toBe(
      'r2',
    );
    expect(selectStorageDriver(parseEnv({ ...base, NODE_ENV: 'development' })).name).toBe('local');
  });
});

describe('configurator debug hook', () => {
  it('is enabled only outside production', () => {
    expect(devToolsEnabled('production')).toBe(false);
    expect(devToolsEnabled('development')).toBe(true);
    expect(devToolsEnabled('test')).toBe(true);
  });
});
