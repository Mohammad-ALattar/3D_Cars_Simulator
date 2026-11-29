import { expect, test } from '@playwright/test';

import { expectNotFound, ROOT, tenantUrl } from './fixtures';

test.describe('host-based tenancy', () => {
  test('demo.<root> renders the demo tenant home with its brand variables', async ({ page }) => {
    const response = await page.goto(tenantUrl('demo'));
    expect(response?.status()).toBe(200);
    await expect(page.getByTestId('tenant-name')).toHaveText('Demo Tint Studio');
    await expect(page).toHaveTitle(/Demo Tint Studio/);

    const theme = page.locator('[data-tenant="demo"]');
    await expect(theme).toHaveCSS('--brand-accent', '#e11d48');
    // The brand accent drives the primary token (CTA / selected state).
    await expect(page.getByTestId('brand-swatch')).toHaveCSS(
      'background-color',
      'rgb(225, 29, 72)',
    );
  });

  test('unknown tenant subdomain 404s', async ({ page }) => {
    await expectNotFound(page, tenantUrl('no-such-shop'));
  });

  test('nested subdomain and reserved subdomain 404', async ({ page }) => {
    await expectNotFound(page, `http://a.demo.${ROOT}/`);
    await expectNotFound(page, tenantUrl('admin'));
  });

  // E2E runs `next dev`: direct /sites/:slug is allowed in dev (and Vercel previews).
  // The production 404 for this path is covered in tests/unit/routing.test.ts.
  test('dev mode serves direct /sites/:slug on the platform host', async ({ page }) => {
    const response = await page.goto('/sites/demo');
    expect(response?.status()).toBe(200);
    await expect(page.getByTestId('tenant-name')).toHaveText('Demo Tint Studio');
    await expectNotFound(page, '/sites/no-such-shop');
  });

  test('www.<root> 308-redirects to the apex with path and query preserved', async ({ page }) => {
    const response = await page.goto(`http://www.${ROOT}/login?next=%2Fadmin`);
    expect(page.url()).toBe(`http://${ROOT}/login?next=%2Fadmin`);
    const redirect = await response?.request().redirectedFrom()?.response();
    expect(redirect?.status()).toBe(308);
    expect(redirect?.headers()['location']).toBe(`http://${ROOT}/login?next=%2Fadmin`);
  });

  test('platform-only routes 404 on tenant hosts', async ({ page }) => {
    await expectNotFound(page, tenantUrl('demo', '/dashboard'));
    await expectNotFound(page, tenantUrl('demo', '/admin'));
    await expectNotFound(page, tenantUrl('demo', '/login'));
    const auth = await page.goto(tenantUrl('demo', '/api/auth/get-session'));
    expect(auth?.status()).toBe(404);
  });

  test('the platform host serves the platform home', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
  });
});
