import { describe, expect, it } from 'vitest';

import {
  PLATFORM_DISALLOW,
  robotsFor,
  robotsHeaderFor,
  sitemapEntries,
  surfaceForHost,
  tenantSitemapPaths,
} from '@/lib/seo/rules';

const config = {
  rootDomain: 'example.com',
  extraPlatformHosts: ['app-git-x.vercel.app'],
  allowDirectSites: false,
};

describe('surfaceForHost', () => {
  it('maps hosts like the proxy does', () => {
    expect(surfaceForHost('example.com', config)).toEqual({ kind: 'platform' });
    expect(surfaceForHost('app-git-x.vercel.app', config)).toEqual({ kind: 'platform' });
    expect(surfaceForHost('shop.example.com', config)).toEqual({ kind: 'tenant', slug: 'shop' });
    expect(surfaceForHost('www.example.com', config)).toEqual({ kind: 'none' });
    expect(surfaceForHost('evil.test', config)).toEqual({ kind: 'none' });
    expect(surfaceForHost(null, config)).toEqual({ kind: 'none' });
  });
});

describe('robotsFor', () => {
  it('platform: indexable, private areas disallowed, sitemap listed', () => {
    const r = robotsFor(
      { kind: 'platform' },
      { preview: false, sitemapUrl: 'https://example.com/sitemap.xml' },
    );
    expect(r.rules).toMatchObject({ allow: '/', disallow: PLATFORM_DISALLOW });
    expect(r.sitemap).toBe('https://example.com/sitemap.xml');
  });

  it('previews and unknown hosts are never indexed', () => {
    for (const r of [
      robotsFor({ kind: 'platform' }, { preview: true, sitemapUrl: 'x' }),
      robotsFor({ kind: 'tenant', slug: 'a' }, { preview: true, sitemapUrl: 'x' }),
      robotsFor({ kind: 'none' }, { preview: false, sitemapUrl: null }),
    ]) {
      expect(r.rules).toEqual({ userAgent: '*', disallow: '/' });
      expect(r.sitemap).toBeUndefined();
    }
  });
});

describe('sitemapEntries', () => {
  it('builds one absolute URL per page and locale, without double slashes', () => {
    expect(sitemapEntries('https://example.com/', ['/', '/features'])).toEqual([
      { url: 'https://example.com/en' },
      { url: 'https://example.com/en/features' },
      { url: 'https://example.com/ar' },
      { url: 'https://example.com/ar/features' },
    ]);
    expect(sitemapEntries('https://shop.test', ['/'], ['ar'])).toEqual([
      { url: 'https://shop.test/ar' },
    ]);
  });
});

describe('robotsHeaderFor', () => {
  it('marks previews noindex, nothing else', () => {
    expect(robotsHeaderFor('preview')).toBe('noindex, nofollow');
    expect(robotsHeaderFor('production')).toBeNull();
    expect(robotsHeaderFor(undefined)).toBeNull();
  });
});

describe('tenantSitemapPaths', () => {
  it('lists gallery and contact only when they have content', () => {
    expect(tenantSitemapPaths({ hasGallery: false, hasContact: false })).toEqual([
      '/',
      '/configure',
      '/services',
    ]);
    expect(tenantSitemapPaths({ hasGallery: true, hasContact: true })).toEqual([
      '/',
      '/configure',
      '/services',
      '/gallery',
      '/contact',
    ]);
  });
});
