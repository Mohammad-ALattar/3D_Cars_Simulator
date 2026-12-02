/**
 * The client IP for rate limiting (docs/ENGINEERING.md §3). Never the first `X-Forwarded-For`
 * value: a client can send that header itself.
 *
 * - On Vercel (`VERCEL_ENV` set): Vercel overwrites `X-Forwarded-For` and sets
 *   `x-vercel-forwarded-for` / `x-real-ip` to the connecting client's address; external values are
 *   not forwarded (https://vercel.com/docs/headers/request-headers). Those headers are trusted.
 * - Development and tests: `127.0.0.1` (one local client).
 * - Production elsewhere: no trusted source, so every client shares the `unknown` bucket (tight by
 *   design) and the caller logs a warning. Deploying behind another proxy means adding its trusted
 *   header here first.
 */
export const UNKNOWN_CLIENT = 'unknown';

export interface ClientIpEnv {
  nodeEnv: 'development' | 'test' | 'production';
  onVercel: boolean;
}

export function clientIp(headers: Pick<Headers, 'get'>, env: ClientIpEnv): string {
  if (env.onVercel) {
    const trusted = headers.get('x-vercel-forwarded-for') ?? headers.get('x-real-ip');
    // Vercel sets a single address; take the first entry defensively and validate its shape.
    const ip = trusted?.split(',')[0]?.trim();
    if (ip && /^[0-9a-fA-F.:]{3,45}$/.test(ip)) return ip;
    return UNKNOWN_CLIENT;
  }
  if (env.nodeEnv !== 'production') return '127.0.0.1';
  return UNKNOWN_CLIENT;
}
