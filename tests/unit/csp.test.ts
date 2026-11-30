import { describe, expect, it } from 'vitest';

import { buildCsp, createNonce, CSP_REPORT_PATH, securityHeaders } from '@/lib/security/csp';

const directives = (csp: string) =>
  Object.fromEntries(
    csp.split('; ').map((d) => {
      const [name = '', ...values] = d.split(' ');
      return [name, values.join(' ')];
    }),
  );

describe('buildCsp', () => {
  const base = { nonce: 'abc123', dev: false, https: true };

  it('production: nonce + strict-dynamic scripts, nonce styles, no eval, locked-down defaults', () => {
    const d = directives(buildCsp(base));
    expect(d['script-src']).toBe(
      "'self' 'nonce-abc123' 'strict-dynamic' https://challenges.cloudflare.com",
    );
    expect(d['style-src']).toBe("'self' 'nonce-abc123'");
    expect(d['style-src-attr']).toBe("'unsafe-inline'");
    expect(d['object-src']).toBe("'none'");
    expect(d['base-uri']).toBe("'self'");
    expect(d['frame-ancestors']).toBe("'none'");
    expect(d['form-action']).toBe("'self'");
    expect(d['worker-src']).toBe("'self' blob:");
    expect(d['report-uri']).toBe(CSP_REPORT_PATH);
    expect('upgrade-insecure-requests' in d).toBe(true);
    expect(buildCsp(base)).not.toContain('unsafe-eval');
  });

  it("development: 'unsafe-eval' for React tooling, inline styles without a nonce, websockets", () => {
    const d = directives(buildCsp({ ...base, dev: true, https: false }));
    expect(d['script-src']).toContain("'unsafe-eval'");
    expect(d['style-src']).toBe("'self' 'unsafe-inline'");
    expect(d['connect-src']).toContain('ws:');
    expect('upgrade-insecure-requests' in d).toBe(false);
  });

  it('allows the R2 image origin and the R2 upload endpoint, and ignores a malformed URL', () => {
    const d = directives(
      buildCsp({
        ...base,
        uploadsPublicUrl: 'https://uploads.example.com/some/path',
        r2AccountId: 'acc123',
      }),
    );
    expect(d['img-src']).toContain('https://uploads.example.com');
    expect(d['img-src']).not.toContain('/some/path');
    expect(d['connect-src']).toContain('https://acc123.r2.cloudflarestorage.com');
    expect(directives(buildCsp({ ...base, uploadsPublicUrl: 'not a url' }))['img-src']).toBe(
      "'self' data: blob:",
    );
  });
});

describe('createNonce', () => {
  it('is 128 random bits, base64, different every time', () => {
    const nonces = new Set(Array.from({ length: 100 }, createNonce));
    expect(nonces.size).toBe(100);
    for (const n of nonces) expect(atob(n)).toHaveLength(16);
  });
});

describe('securityHeaders', () => {
  const byKey = (production: boolean) =>
    Object.fromEntries(securityHeaders(production).map((h) => [h.key, h.value]));

  it('HSTS only in production, without preload (domain not decided, PLAN D8)', () => {
    expect(byKey(true)['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains');
    expect(byKey(false)['Strict-Transport-Security']).toBeUndefined();
  });

  it('always sends nosniff, a referrer policy, a permissions policy and frame denial', () => {
    const h = byKey(false);
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(h['Permissions-Policy']).toContain('camera=()');
    expect(h['X-Frame-Options']).toBe('DENY');
  });
});
