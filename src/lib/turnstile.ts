import 'server-only';

import { env } from '@/env';

/**
 * Cloudflare Turnstile (PLAN §3: bot protection on the public lead form).
 * Outside production the official always-pass test keys are used; env.ts makes real keys mandatory
 * in production. https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */
const TEST_SITE_KEY = '1x00000000000000000000AA';
const TEST_SECRET_KEY = '1x0000000000000000000000000000000AA';
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export const turnstileSiteKey = () => env.TURNSTILE_SITE_KEY ?? TEST_SITE_KEY;

export async function verifyTurnstile(token: string, remoteIp: string | null): Promise<boolean> {
  if (!token) return false;
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY ?? TEST_SECRET_KEY,
    response: token,
  });
  if (remoteIp) body.set('remoteip', remoteIp);
  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error('[turnstile] verification failed', error);
    return false;
  }
}
