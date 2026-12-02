import { describe, expect, it } from 'vitest';

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import {
  buildCsp,
  createNonce,
  CSP_REPORT_PATH,
  securityHeaders,
  VAUL_STYLE_HASHES,
} from '@/lib/security/csp';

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
      "'self' 'nonce-abc123' 'strict-dynamic' 'wasm-unsafe-eval' https://challenges.cloudflare.com",
    );
    expect(d['style-src']).toBe(
      `'self' 'nonce-abc123' ${VAUL_STYLE_HASHES.map((h) => `'${h}'`).join(' ')}`,
    );
    expect(d['style-src-attr']).toBe("'unsafe-inline'");
    expect(d['object-src']).toBe("'none'");
    expect(d['base-uri']).toBe("'self'");
    expect(d['frame-ancestors']).toBe("'none'");
    expect(d['form-action']).toBe("'self'");
    expect(d['worker-src']).toBe("'self' blob:");
    expect(d['report-uri']).toBe(CSP_REPORT_PATH);
    expect('upgrade-insecure-requests' in d).toBe(true);
    expect(buildCsp(base)).not.toContain("'unsafe-eval'");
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
    // With R2, uploads go to its S3 endpoint only (not the public image origin).
    expect(d['connect-src']).not.toContain('https://uploads.example.com');
    // Without R2 (development): the local driver on the platform origin, reached cross-origin
    // from tenant sites (shared-design snapshots).
    expect(
      directives(buildCsp({ ...base, uploadsPublicUrl: 'http://platform.test:4317' }))[
        'connect-src'
      ],
    ).toContain('http://platform.test:4317');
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

describe('vaul stylesheet hash', () => {
  it('matches the stylesheet the installed vaul injects (update VAUL_STYLE_HASHES on upgrades)', () => {
    const file = createRequire(import.meta.url).resolve('vaul');
    const line = readFileSync(file, 'utf8')
      .split(String.fromCharCode(10))
      .find((l) => l.startsWith('__insertCSS("'));
    expect(line, 'vaul no longer injects its CSS this way: re-check the CSP').toBeDefined();
    const css = JSON.parse(
      line?.slice('__insertCSS('.length, line.lastIndexOf(')')) ?? '""',
    ) as string;
    const hash = `sha256-${createHash('sha256').update(css, 'utf8').digest('base64')}`;
    expect(VAUL_STYLE_HASHES).toContain(hash);
  });
});
