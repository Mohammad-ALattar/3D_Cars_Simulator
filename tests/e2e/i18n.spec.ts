import { type Page } from '@playwright/test';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { marketingMessages } from '@/i18n/messages/marketing';
import { siteMessages } from '@/i18n/messages/site';

import { dashboardMessages } from '@/i18n/messages/dashboard';

import { E2E_OWNER, login, ROOT, tenantUrl } from './fixtures';
import { expect, test } from './i18n-fixture';

/**
 * Arabic + English (PLAN D6): locale in the URL, negotiated redirects (307 + Vary), the cookie,
 * the switcher, lang/dir, RTL layout and keyboard order. Each test sets its own browser locale.
 */
test.use({ locale: 'ar-SA' });

const html = (page: Page) =>
  page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));

test('a URL without a locale: 307 with Vary to the browser language, rendered RTL', async ({
  page,
}) => {
  const response = await page.goto(tenantUrl('demo', '/services'));
  expect(page.url()).toBe(tenantUrl('demo', '/ar/services'));
  const redirect = await response?.request().redirectedFrom()?.response();
  expect(redirect?.status()).toBe(307);
  expect(redirect?.headers()['vary']).toBe('Accept-Language, Cookie');
  expect(await html(page)).toEqual({ lang: 'ar', dir: 'rtl' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(siteMessages.ar.ppfTitle);
});

test('the language switcher keeps the page, and the choice is remembered', async ({ page }) => {
  await page.goto(tenantUrl('demo', '/ar/services'));
  await page.getByRole('banner').getByTestId('locale-switch').click();
  await expect(page).toHaveURL(tenantUrl('demo', '/en/services'));
  expect(await html(page)).toEqual({ lang: 'en', dir: 'ltr' });
  // An unprefixed link now lands in English despite the Arabic browser (the cookie wins).
  await page.goto(tenantUrl('demo', '/contact'));
  await expect(page).toHaveURL(tenantUrl('demo', '/en/contact'));
});

test('platform and configurator pages in Arabic', async ({ page }) => {
  await page.goto(`http://${ROOT}/ar/features`);
  expect(await html(page)).toEqual({ lang: 'ar', dir: 'rtl' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    marketingMessages.ar.features.heading,
  );

  await page.goto(tenantUrl('demo', '/ar/configure'));
  expect(await html(page)).toEqual({ lang: 'ar', dir: 'rtl' });
  await expect(page.getByText(configuratorMessages.ar.steps.vehicle.heading)).toBeVisible();
  await page.waitForFunction(
    () => performance.getEntriesByName('configurator:3d-interactive').length > 0,
    null,
    { timeout: 90_000 },
  );
});

test('RTL: nothing overflows sideways, and the header reads right to left', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const url of [tenantUrl('demo', '/ar'), `http://${ROOT}/ar/features`]) {
    await page.goto(url);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, url).toBeLessThanOrEqual(0);
  }

  // Keyboard order follows the visual order: each header stop is left of the previous one.
  await page.goto(tenantUrl('demo', '/ar'));
  const banner = page.getByRole('banner');
  await banner.getByRole('link').first().focus();
  const xs: number[] = [];
  for (let i = 0; i < 6; i++) {
    const box = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest('header')) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, visible: r.width > 0 && r.height > 0 };
    });
    if (!box || !box.visible) break;
    xs.push(box.x);
    await page.keyboard.press('Tab');
  }
  expect(xs.length).toBeGreaterThanOrEqual(3);
  for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeLessThan(xs[i - 1] ?? Infinity);
});

test('tenant text per locale: captions fall back to the shop default, specs in Arabic', async ({
  page,
}) => {
  await page.goto(tenantUrl('e2e-gallery', '/ar/gallery'));
  await expect(page.getByRole('button', { name: 'تصميم كوبيه نموذجي' })).toBeVisible();
  await page.goto(tenantUrl('e2e-gallery', '/en/gallery'));
  await expect(page.getByRole('button', { name: 'Sample coupe build' })).toBeVisible();
  // Only an Arabic caption: shown on the English page too (better than nothing).
  await expect(page.getByRole('button', { name: 'بيك أب بتظليل سيراميك' })).toBeVisible();

  // Platform default specs in Arabic.
  await page.goto(tenantUrl('demo', '/ar/services'));
  await expect(page.getByText('السماكة').first()).toBeVisible();
});

test('a shop offered in English only: /ar goes to /en (307, Vary), no switcher', async ({
  page,
}) => {
  const response = await page.goto(tenantUrl('e2e-fresh', '/ar/services'));
  expect(page.url()).toBe(tenantUrl('e2e-fresh', '/en/services'));
  const redirect = await response?.request().redirectedFrom()?.response();
  expect(redirect?.status()).toBe(307);
  expect(redirect?.headers()['vary']).toBe('Accept-Language, Cookie');
  await expect(page.getByTestId('locale-switch')).toHaveCount(0);
  // An Arabic browser still lands on English: Arabic isn't offered.
  await page.goto(tenantUrl('e2e-fresh', '/'));
  await expect(page).toHaveURL(tenantUrl('e2e-fresh', '/en'));
});

test('SEO per locale: hreflang, x-default, og:locale, JSON-LD, Arabic share image', async ({
  page,
}) => {
  await page.goto(`http://${ROOT}/ar/features`);
  const alt = (lang: string) => page.locator(`link[rel="alternate"][hreflang="${lang}"]`);
  await expect(alt('en')).toHaveAttribute('href', `http://${ROOT}/en/features`);
  await expect(alt('ar')).toHaveAttribute('href', `http://${ROOT}/ar/features`);
  await expect(alt('x-default')).toHaveAttribute('href', `http://${ROOT}/features`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `http://${ROOT}/ar/features`,
  );
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'ar_AR');

  // An English-only shop lists English only.
  await page.goto(tenantUrl('e2e-fresh', '/en/services'));
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveCount(0);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);

  // Structured data on the tenant home, with the request's nonce.
  await page.goto(tenantUrl('demo', '/ar'));
  const ld = page.locator('script[type="application/ld+json"]');
  const data = JSON.parse((await ld.textContent()) ?? '{}') as Record<string, unknown>;
  expect(data).toMatchObject({ '@type': 'AutomotiveBusiness', name: 'Demo Tint Studio' });
  // Browsers hide the nonce attribute after load; the property keeps it.
  expect(await ld.evaluate((el) => (el as HTMLScriptElement).nonce)).toBeTruthy();

  // The Arabic share image renders (sharp + embedded font).
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toBe(tenantUrl('demo', '/ar/og-image'));
  const res = await page.goto(og ?? '');
  expect(res?.status()).toBe(200);
  expect(res?.headers()['content-type']).toBe('image/png');
});

test('the dashboard in Arabic, per user (and back)', async ({ page }) => {
  await login(page, E2E_OWNER.email, E2E_OWNER.password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByTestId('dashboard-language').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(
    page.getByRole('navigation', { name: dashboardMessages.ar.title }).getByRole('link', {
      name: dashboardMessages.ar.nav.leads,
    }),
  ).toBeVisible();
  // Remembered: a new page load stays Arabic.
  await page.goto('/dashboard/leads');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  // Back to English (the other specs expect it; the seed also resets it every run).
  await page.getByTestId('dashboard-language').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('on a small phone the brand fits; the language link is in the menu', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/ar', '/en']) {
    await page.goto(`http://${ROOT}${path}`);
    const brand = page.getByRole('banner').getByRole('link').first();
    expect(
      await brand.evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
      ),
      `${path}: brand truncated`,
    ).toBe(true);
    await expect(page.getByRole('banner').getByTestId('locale-switch')).toBeHidden();
    await page.getByRole('banner').locator('summary').click();
    await expect(page.getByTestId('locale-switch-menu')).toBeVisible();
  }
});
