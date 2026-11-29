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

const { parseEnv } = await import('@/env');

const base = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  BETTER_AUTH_URL: 'http://localhost:3000',
  PLATFORM_ROOT_DOMAIN: 'localhost:3000',
  PLATFORM_NAME: 'Test',
};

const R2 = {
  R2_ACCOUNT_ID: 'acc',
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'bucket',
  R2_PUBLIC_URL: 'https://uploads.example.com',
};

describe('parseEnv', () => {
  it('accepts development without email settings (dev transport)', () => {
    const env = parseEnv({ ...base, NODE_ENV: 'development', RESEND_API_KEY: '', EMAIL_FROM: '' });
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.DATABASE_POOL_MAX).toBe(5);
  });

  it('fails in production when RESEND_API_KEY or EMAIL_FROM is missing', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(/RESEND_API_KEY/);
    expect(() => parseEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: 're_x' })).toThrow(
      /EMAIL_FROM/,
    );
    expect(() =>
      parseEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: '', EMAIL_FROM: 'a@b.c' }),
    ).toThrow(/RESEND_API_KEY/);
  });

  it('fails in production without Turnstile keys (test keys are dev-only)', () => {
    expect(() =>
      parseEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: 're_x', EMAIL_FROM: 'a@b.c' }),
    ).toThrow(/TURNSTILE_SITE_KEY/);
  });

  it('accepts production with email, Turnstile and R2 settings', () => {
    const env = parseEnv({
      ...base,
      NODE_ENV: 'production',
      RESEND_API_KEY: 're_x',
      EMAIL_FROM: 'Platform <noreply@example.com>',
      TURNSTILE_SITE_KEY: 'site',
      TURNSTILE_SECRET_KEY: 'secret',
      ...R2,
    });
    expect(env.NODE_ENV).toBe('production');
  });

  it('rejects a short auth secret and a root domain with a scheme', () => {
    expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: 'short' })).toThrow(/BETTER_AUTH_SECRET/);
    expect(() => parseEnv({ ...base, PLATFORM_ROOT_DOMAIN: 'https://example.com' })).toThrow(
      /PLATFORM_ROOT_DOMAIN/,
    );
  });
});

describe('Vercel previews', () => {
  const preview = {
    ...base,
    BETTER_AUTH_URL: undefined,
    NODE_ENV: 'production',
    RESEND_API_KEY: 're_x',
    EMAIL_FROM: 'a@b.c',
    TURNSTILE_SITE_KEY: 'site',
    TURNSTILE_SECRET_KEY: 'secret',
    ...R2,
    VERCEL_ENV: 'preview',
    VERCEL_URL: 'app-abc.vercel.app',
    VERCEL_BRANCH_URL: 'app-git-x.vercel.app',
  };

  it('defaults BETTER_AUTH_URL to the branch URL and trusts both preview origins', async () => {
    const { previewOrigins } = await import('@/env');
    const env = parseEnv(preview);
    expect(env.BETTER_AUTH_URL).toBe('https://app-git-x.vercel.app');
    expect(previewOrigins(env)).toEqual([
      'https://app-abc.vercel.app',
      'https://app-git-x.vercel.app',
    ]);
  });

  it('keeps an explicit BETTER_AUTH_URL and adds no origins outside previews', async () => {
    const { previewOrigins } = await import('@/env');
    expect(parseEnv({ ...preview, BETTER_AUTH_URL: 'https://x.test' }).BETTER_AUTH_URL).toBe(
      'https://x.test',
    );
    const prod = parseEnv({
      ...preview,
      VERCEL_ENV: 'production',
      BETTER_AUTH_URL: 'https://x.test',
    });
    expect(previewOrigins(prod)).toEqual([]);
  });
});
