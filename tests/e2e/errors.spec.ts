import { expect, test } from '@playwright/test';

import { tenantUrl } from './fixtures';

/** 404 and error pages on both public surfaces (dev-only /dev/throw routes trigger error.tsx). */
test.describe('404 and error pages', () => {
  test('platform 404 is the dark studio page', async ({ page }) => {
    const res = await page.goto('/no-such-page');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expect(page.locator('main.studio')).toBeVisible();
  });

  test('tenant 404 keeps the shop layout and links to the configurator', async ({ page }) => {
    const res = await page.goto(tenantUrl('demo', '/no-such-page'));
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId('tenant-not-found')).toBeVisible();
    await expect(page.locator('[data-tenant="demo"] main.studio')).toBeVisible();
    await expect(
      page.getByTestId('tenant-not-found').getByRole('link', { name: 'Design yours' }),
    ).toHaveAttribute('href', '/en/configure');
  });

  test('platform error boundary offers a retry', async ({ page }) => {
    await page.goto('/dev/throw');
    await expect(page.getByTestId('error-state')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('tenant error boundary renders inside the shop layout', async ({ page }) => {
    await page.goto(tenantUrl('demo', '/dev/throw'));
    await expect(page.locator('[data-tenant="demo"] [data-testid="error-state"]')).toBeVisible();
  });
});
