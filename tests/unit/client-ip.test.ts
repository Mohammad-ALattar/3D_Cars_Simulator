import { describe, expect, it } from 'vitest';

import { clientIp, UNKNOWN_CLIENT } from '@/lib/rate-limit/client-ip';

const h = (values: Record<string, string>) => new Headers(values);
const VERCEL = { nodeEnv: 'production', onVercel: true } as const;
const SELF_HOSTED = { nodeEnv: 'production', onVercel: false } as const;

describe('clientIp', () => {
  it("on Vercel: the platform's own headers, never a client-sent X-Forwarded-For", () => {
    expect(clientIp(h({ 'x-vercel-forwarded-for': '203.0.113.7' }), VERCEL)).toBe('203.0.113.7');
    expect(clientIp(h({ 'x-real-ip': '2001:db8::1' }), VERCEL)).toBe('2001:db8::1');
    // A spoofed X-Forwarded-For alone is ignored.
    expect(clientIp(h({ 'x-forwarded-for': '198.51.100.1' }), VERCEL)).toBe(UNKNOWN_CLIENT);
    // And it never wins over the trusted header.
    expect(
      clientIp(
        h({
          'x-forwarded-for': '198.51.100.1, 203.0.113.7',
          'x-vercel-forwarded-for': '203.0.113.7',
        }),
        VERCEL,
      ),
    ).toBe('203.0.113.7');
  });

  it('rejects a malformed trusted value instead of using it as a key', () => {
    expect(clientIp(h({ 'x-vercel-forwarded-for': '<script>' }), VERCEL)).toBe(UNKNOWN_CLIENT);
  });

  it('development and tests: one local client', () => {
    expect(
      clientIp(h({ 'x-forwarded-for': '198.51.100.1' }), {
        nodeEnv: 'development',
        onVercel: false,
      }),
    ).toBe('127.0.0.1');
    expect(clientIp(h({}), { nodeEnv: 'test', onVercel: false })).toBe('127.0.0.1');
  });

  it('production without a trusted source: the shared unknown bucket, whatever the client sends', () => {
    expect(
      clientIp(h({ 'x-forwarded-for': '198.51.100.1', 'x-real-ip': '198.51.100.2' }), SELF_HOSTED),
    ).toBe(UNKNOWN_CLIENT);
  });
});
