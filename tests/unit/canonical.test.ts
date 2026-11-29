import { describe, expect, it } from 'vitest';

import { tenantCanonicalOrigin, urlOn } from '@/lib/seo/canonical';

const SUB = 'https://shop.example.com';
const verified = new Date('2026-11-01T00:00:00Z');

describe('tenantCanonicalOrigin', () => {
  it('falls back to the subdomain without custom domains', () => {
    expect(tenantCanonicalOrigin([], SUB, 'https:')).toBe(SUB);
  });

  it('uses the primary verified domain', () => {
    expect(
      tenantCanonicalOrigin(
        [
          { host: 'alias.shop.com', verifiedAt: verified, isPrimary: false },
          { host: 'WWW.Shop.com', verifiedAt: verified, isPrimary: true },
        ],
        SUB,
        'https:',
      ),
    ).toBe('https://www.shop.com');
  });

  it('never uses an alias, even a verified one', () => {
    expect(
      tenantCanonicalOrigin(
        [{ host: 'alias.shop.com', verifiedAt: verified, isPrimary: false }],
        SUB,
        'https:',
      ),
    ).toBe(SUB);
  });

  it('ignores an unverified primary domain', () => {
    expect(
      tenantCanonicalOrigin(
        [{ host: 'www.shop.com', verifiedAt: null, isPrimary: true }],
        SUB,
        'https:',
      ),
    ).toBe(SUB);
  });
});

describe('urlOn', () => {
  it('joins without double slashes', () => {
    expect(urlOn('https://a.com/', '/')).toBe('https://a.com/');
    expect(urlOn('https://a.com', '/services')).toBe('https://a.com/services');
  });
});
