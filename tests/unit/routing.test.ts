import { describe, expect, it } from 'vitest';

import {
  decideRoute,
  NOT_FOUND_PATH,
  routingConfigFromEnv,
  type RoutingConfig,
} from '@/lib/tenancy/routing';

const req = (host: string, pathname = '/', search = '', protocol = 'https:') => ({
  host,
  pathname,
  search,
  protocol,
});

const production = routingConfigFromEnv({
  NODE_ENV: 'production',
  VERCEL_ENV: 'production',
  VERCEL_URL: 'app-abc123.vercel.app',
  PLATFORM_ROOT_DOMAIN: 'example.com',
});
const preview = routingConfigFromEnv({
  NODE_ENV: 'production',
  VERCEL_ENV: 'preview',
  VERCEL_URL: 'app-abc123.vercel.app',
  VERCEL_BRANCH_URL: 'app-git-feature.vercel.app',
  PLATFORM_ROOT_DOMAIN: 'example.com',
});
const development: RoutingConfig = routingConfigFromEnv({
  NODE_ENV: 'development',
  PLATFORM_ROOT_DOMAIN: 'localhost:3000',
});

describe('routingConfigFromEnv', () => {
  it('only previews get extra platform hosts; dev and previews allow direct /sites', () => {
    expect(production).toEqual({
      rootDomain: 'example.com',
      extraPlatformHosts: [],
      allowDirectSites: false,
    });
    expect(preview.extraPlatformHosts).toEqual([
      'app-abc123.vercel.app',
      'app-git-feature.vercel.app',
    ]);
    expect(preview.allowDirectSites).toBe(true);
    expect(development.allowDirectSites).toBe(true);
  });
});

describe('decideRoute: direct /sites/:slug on the platform host', () => {
  it('404s in production', () => {
    expect(decideRoute(req('example.com', '/sites/demo'), production)).toEqual({
      type: 'rewrite',
      pathname: NOT_FOUND_PATH,
    });
    expect(decideRoute(req('example.com', '/sites'), production).type).toBe('rewrite');
  });

  it('is served in previews, including on *.vercel.app hosts', () => {
    expect(decideRoute(req('example.com', '/sites/demo'), preview)).toEqual({
      type: 'next',
      tenantSlug: 'demo',
    });
    expect(decideRoute(req('app-git-feature.vercel.app', '/sites/demo'), preview)).toEqual({
      type: 'next',
      tenantSlug: 'demo',
    });
    expect(decideRoute(req('app-abc123.vercel.app', '/dashboard'), preview)).toEqual({
      type: 'next',
    });
  });

  it('is served in development', () => {
    expect(decideRoute(req('localhost:3000', '/sites/demo'), development)).toEqual({
      type: 'next',
      tenantSlug: 'demo',
    });
  });

  it('does not treat *.vercel.app as the platform in production', () => {
    expect(decideRoute(req('app-abc123.vercel.app', '/'), production)).toEqual({
      type: 'rewrite',
      pathname: NOT_FOUND_PATH,
    });
  });
});

describe('decideRoute: hosts', () => {
  it('308-redirects www.<root> to the apex, keeping path and query', () => {
    expect(decideRoute(req('www.example.com', '/a/b', '?x=1&y=2'), production)).toEqual({
      type: 'redirect',
      status: 308,
      url: 'https://example.com/a/b?x=1&y=2',
    });
    expect(
      decideRoute(req('www.localhost:3000', '/login', '?next=%2Fadmin', 'http:'), development),
    ).toEqual({ type: 'redirect', status: 308, url: 'http://localhost:3000/login?next=%2Fadmin' });
  });

  it('rewrites tenant hosts and 404s unknown hosts', () => {
    expect(decideRoute(req('demo.example.com', '/contact'), production)).toEqual({
      type: 'rewrite',
      pathname: '/sites/demo/contact',
      tenantSlug: 'demo',
    });
    expect(decideRoute(req('evil.test'), production)).toEqual({
      type: 'rewrite',
      pathname: NOT_FOUND_PATH,
    });
  });
});
