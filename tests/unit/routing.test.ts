import { describe, expect, it } from 'vitest';

import { localeHref, stripLocale } from '@/i18n/locales';
import { negotiateLocale, parseAcceptLanguage } from '@/i18n/negotiate';
import {
  decideRoute,
  notFoundPath,
  routingConfigFromEnv,
  type RoutingConfig,
} from '@/lib/tenancy/routing';

const req = (
  host: string,
  pathname = '/',
  search = '',
  protocol = 'https:',
  lang: { acceptLanguage?: string; cookieLocale?: string } = {},
) => ({ host, pathname, search, protocol, ...lang });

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

describe('decideRoute: locale in the URL (PLAN D6)', () => {
  it('307-redirects a URL without a locale, keeping path and query, with Vary', () => {
    expect(
      decideRoute(req('demo.example.com', '/configure', '?v=suv&step=paint'), production),
    ).toEqual({
      type: 'redirect',
      status: 307,
      vary: 'Accept-Language, Cookie',
      url: 'https://demo.example.com/en/configure?v=suv&step=paint',
    });
    expect(decideRoute(req('example.com', '/'), production)).toEqual({
      type: 'redirect',
      status: 307,
      vary: 'Accept-Language, Cookie',
      url: 'https://example.com/en',
    });
  });

  it('negotiates: the cookie beats Accept-Language, which beats the default', () => {
    const target = (lang: { acceptLanguage?: string; cookieLocale?: string }) => {
      const d = decideRoute(req('example.com', '/features', '', 'https:', lang), production);
      return d.type === 'redirect' ? d.url : null;
    };
    expect(target({ acceptLanguage: 'ar-SA,ar;q=0.9,en;q=0.5' })).toBe(
      'https://example.com/ar/features',
    );
    expect(target({ acceptLanguage: 'ar', cookieLocale: 'en' })).toBe(
      'https://example.com/en/features',
    );
    expect(target({ acceptLanguage: 'fr-FR,fr' })).toBe('https://example.com/en/features');
    expect(target({ cookieLocale: 'xx' })).toBe('https://example.com/en/features');
  });

  it('a locale the site does not offer goes to its default (307, Vary)', () => {
    expect(
      decideRoute(req('demo.example.com', '/ar/services'), production, {
        enabled: ['en'],
        default: 'en',
      }),
    ).toEqual({
      type: 'redirect',
      status: 307,
      vary: 'Accept-Language, Cookie',
      url: 'https://demo.example.com/en/services',
    });
  });

  it('rewrites tenant URLs to /{locale}/sites/{slug}/… and remembers a new locale', () => {
    expect(decideRoute(req('demo.example.com', '/ar/contact'), production)).toEqual({
      type: 'rewrite',
      pathname: '/ar/sites/demo/contact',
      tenantSlug: 'demo',
      locale: 'ar',
      rememberLocale: true,
    });
    expect(
      decideRoute(req('demo.example.com', '/en', '', 'https:', { cookieLocale: 'en' }), production),
    ).toEqual({
      type: 'rewrite',
      pathname: '/en/sites/demo',
      tenantSlug: 'demo',
      locale: 'en',
      rememberLocale: false,
    });
  });

  it('serves prefixed platform pages as they are', () => {
    expect(decideRoute(req('example.com', '/ar/features'), production)).toEqual({
      type: 'next',
      locale: 'ar',
      rememberLocale: true,
    });
  });

  it('keeps app pages unprefixed (their own root layout), prefixed URLs redirected', () => {
    for (const path of ['/dashboard', '/dashboard/leads/1', '/admin', '/login', '/invite/abc']) {
      expect(decideRoute(req('example.com', path), production)).toEqual({
        type: 'next',
        locale: 'en',
      });
    }
    expect(decideRoute(req('example.com', '/ar/dashboard', '?x=1'), production)).toEqual({
      type: 'redirect',
      status: 307,
      url: 'https://example.com/dashboard?x=1',
    });
  });

  it("app pages speak the user's language; the admin is always English", () => {
    const app = (
      path: string,
      lang: { acceptLanguage?: string; cookieLocale?: string; appLocale?: string },
    ) => decideRoute({ ...req('example.com', path), ...lang }, production);
    expect(app('/dashboard', { appLocale: 'ar' })).toEqual({ type: 'next', locale: 'ar' });
    // The app cookie wins over the public-site choice and the browser.
    expect(
      app('/dashboard/leads', { appLocale: 'en', cookieLocale: 'ar', acceptLanguage: 'ar' }),
    ).toEqual({
      type: 'next',
      locale: 'en',
    });
    expect(app('/login', { cookieLocale: 'ar' })).toEqual({ type: 'next', locale: 'ar' });
    expect(app('/invite/abc', { acceptLanguage: 'ar-SA' })).toEqual({ type: 'next', locale: 'ar' });
    expect(app('/admin/tenants', { appLocale: 'ar', acceptLanguage: 'ar' })).toEqual({
      type: 'next',
      locale: 'en',
    });
  });

  it('leaves /api alone on the platform; tenants only reach the CSP report endpoint', () => {
    expect(decideRoute(req('example.com', '/api/auth/session'), production)).toEqual({
      type: 'next',
    });
    expect(decideRoute(req('demo.example.com', '/api/csp-report'), production)).toEqual({
      type: 'next',
    });
    expect(decideRoute(req('demo.example.com', '/api/auth/session'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('en'),
    });
    expect(decideRoute(req('demo.example.com', '/dashboard'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('en'),
    });
  });
});

describe('decideRoute: direct /sites/:slug on the platform host', () => {
  it('404s in production, with or without a locale', () => {
    expect(decideRoute(req('example.com', '/sites/demo'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('en'),
    });
    expect(decideRoute(req('example.com', '/ar/sites/demo'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('ar'),
    });
  });

  it('is served in previews, including on *.vercel.app hosts', () => {
    expect(decideRoute(req('example.com', '/en/sites/demo'), preview)).toEqual({
      type: 'next',
      tenantSlug: 'demo',
      locale: 'en',
      rememberLocale: true,
    });
    expect(
      decideRoute(req('app-git-feature.vercel.app', '/ar/sites/demo/configure'), preview),
    ).toMatchObject({ type: 'next', tenantSlug: 'demo', locale: 'ar' });
    expect(decideRoute(req('app-abc123.vercel.app', '/dashboard'), preview)).toEqual({
      type: 'next',
      locale: 'en',
    });
  });

  it('is served in development (unprefixed → redirected to a locale first)', () => {
    expect(
      decideRoute(req('localhost:3000', '/sites/demo', '', 'http:'), development),
    ).toMatchObject({
      type: 'redirect',
      status: 307,
      url: 'http://localhost:3000/en/sites/demo',
    });
    expect(decideRoute(req('localhost:3000', '/en/sites/demo'), development)).toMatchObject({
      type: 'next',
      tenantSlug: 'demo',
    });
  });

  it('does not treat *.vercel.app as the platform in production', () => {
    expect(decideRoute(req('app-abc123.vercel.app', '/'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('en'),
    });
  });
});

describe('decideRoute: hosts', () => {
  it('308-redirects www.<root> to the apex (permanent), keeping path and query', () => {
    expect(decideRoute(req('www.example.com', '/a/b', '?x=1&y=2'), production)).toEqual({
      type: 'redirect',
      status: 308,
      url: 'https://example.com/a/b?x=1&y=2',
    });
    expect(
      decideRoute(req('www.localhost:3000', '/login', '?next=%2Fadmin', 'http:'), development),
    ).toEqual({ type: 'redirect', status: 308, url: 'http://localhost:3000/login?next=%2Fadmin' });
  });

  it('404s unknown hosts in the visitor language', () => {
    expect(decideRoute(req('evil.test'), production)).toEqual({
      type: 'rewrite',
      pathname: notFoundPath('en'),
    });
    expect(
      decideRoute(req('evil.test', '/', '', 'https:', { acceptLanguage: 'ar' }), production),
    ).toEqual({ type: 'rewrite', pathname: notFoundPath('ar') });
  });
});

describe('locale helpers', () => {
  it('parses Accept-Language by weight, ignoring * and q=0', () => {
    expect(parseAcceptLanguage('en;q=0.5, ar-SA, fr;q=0, *;q=0.1')).toEqual(['ar-sa', 'en']);
    expect(parseAcceptLanguage(null)).toEqual([]);
  });

  it('negotiates only among enabled locales', () => {
    expect(
      negotiateLocale({ cookie: 'ar', acceptLanguage: 'ar', enabled: ['en'], fallback: 'en' }),
    ).toBe('en');
    expect(
      negotiateLocale({ cookie: null, acceptLanguage: null, enabled: ['ar'], fallback: 'en' }),
    ).toBe('ar');
  });

  it('builds and strips locale prefixes', () => {
    expect(localeHref('ar', '/')).toBe('/ar');
    expect(localeHref('en', '/configure')).toBe('/en/configure');
    expect(stripLocale('/ar/services')).toEqual({ locale: 'ar', path: '/services' });
    expect(stripLocale('/ar')).toEqual({ locale: 'ar', path: '/' });
    expect(stripLocale('/archive')).toEqual({ locale: null, path: '/archive' });
    expect(stripLocale('/dashboard')).toEqual({ locale: null, path: '/dashboard' });
  });
});
