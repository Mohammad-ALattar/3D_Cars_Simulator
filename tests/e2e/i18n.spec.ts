import { type Page } from '@playwright/test';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { marketingMessages } from '@/i18n/messages/marketing';
import { siteMessages } from '@/i18n/messages/site';

import { ROOT, tenantUrl } from './fixtures';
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
