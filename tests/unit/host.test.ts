import { describe, expect, it } from 'vitest';

import { resolveHost, tenantRewritePath } from '@/lib/tenancy/host';

describe('resolveHost', () => {
  const dev = 'localhost:3000';
  const prod = 'example.com';

  it('treats the root domain as the platform', () => {
    expect(resolveHost('localhost:3000', dev)).toEqual({ kind: 'platform' });
    expect(resolveHost('example.com', prod)).toEqual({ kind: 'platform' });
  });

  it('ignores the port and case when comparing', () => {
    expect(resolveHost('LOCALHOST:3000', dev)).toEqual({ kind: 'platform' });
    expect(resolveHost('example.com:443', prod)).toEqual({ kind: 'platform' });
    expect(resolveHost('Demo.Localhost:3000', dev)).toEqual({ kind: 'tenant', slug: 'demo' });
  });

  it('resolves a single-label subdomain to a tenant slug', () => {
    expect(resolveHost('demo.localhost:3000', dev)).toEqual({ kind: 'tenant', slug: 'demo' });
    expect(resolveHost('acme-tint.example.com', prod)).toEqual({
      kind: 'tenant',
      slug: 'acme-tint',
    });
  });

  it('rejects nested subdomains, foreign hosts and malformed slugs', () => {
    expect(resolveHost('a.b.example.com', prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('evil.com', prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('notexample.com', prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('-bad.example.com', prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('under_score.example.com', prod)).toEqual({ kind: 'unknown' });
  });

  it('rejects reserved subdomains', () => {
    expect(resolveHost('admin.example.com', prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('api.example.com', prod)).toEqual({ kind: 'unknown' });
  });

  it('flags www.<root> for the apex redirect', () => {
    expect(resolveHost('www.example.com', prod)).toEqual({ kind: 'www' });
    expect(resolveHost('WWW.localhost:3000', dev)).toEqual({ kind: 'www' });
    expect(resolveHost('www.demo.example.com', prod)).toEqual({ kind: 'unknown' });
  });

  it('returns unknown for a missing or empty host', () => {
    expect(resolveHost(null, prod)).toEqual({ kind: 'unknown' });
    expect(resolveHost('', prod)).toEqual({ kind: 'unknown' });
  });
});

describe('tenantRewritePath', () => {
  it('prefixes the internal sites route', () => {
    expect(tenantRewritePath('demo', '/')).toBe('/sites/demo');
    expect(tenantRewritePath('demo', '/configure')).toBe('/sites/demo/configure');
  });
});
