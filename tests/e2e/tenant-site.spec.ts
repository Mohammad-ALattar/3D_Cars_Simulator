import { expect, test } from '@playwright/test';

import { expectNotFound, tenantUrl } from './fixtures';

/** Tenant site (Phase 3): content from the tenant's data, empty states for a fresh shop. */
test.describe('tenant site', () => {
  test('demo: branded header, sections in order, no gallery without photos', async ({ page }) => {
    await page.goto(tenantUrl('demo'));
    const banner = page.getByRole('banner');
    await expect(banner.getByTestId('tenant-wordmark')).toHaveText('Demo Tint Studio');
    await expect(banner.getByRole('link', { name: 'Design yours' })).toHaveAttribute(
      'href',
      '/en/configure',
    );
    await expect(banner.getByRole('link', { name: 'Services' })).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Contact' })).toBeVisible();
    await expect(banner.getByRole('link', { name: 'Gallery' })).toHaveCount(0);
    const headings = await page.locator('main h2').allTextContents();
    expect(headings).toEqual([
      'Your car, your colour, your shade',
      'Film we install',
      'Visit the shop',
    ]);
    await expect(page.getByTestId('contact-details')).toContainText('+1 555 0100');
    await expect(page.getByRole('contentinfo')).toContainText('Powered by');
  });

  test('services show only the enabled kits, each with its coverage', async ({ page }) => {
    await page.goto(tenantUrl('e2e-gallery', '/services'));
    const kits = page.getByTestId('ppf-packages').getByRole('listitem');
    await expect(kits).toHaveCount(3);
    await expect(page.getByTestId('ppf-packages')).not.toContainText('Track Pack');
    await expect(kits.first()).toContainText('Bumper, leading edge of hood and fenders, mirrors');
    await expect(kits.first().locator('svg')).toHaveCount(1);
  });

  test('gallery: grid, dialog lightbox with keyboard, focus returns', async ({ page }) => {
    await page.goto(tenantUrl('e2e-gallery', '/gallery'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Recent work');
    const first = page.getByRole('button', { name: 'Sample coupe build' });
    await first.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByTestId('gallery-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-label', 'Sample coupe build');
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toHaveAttribute('aria-label', 'Sample suv build');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(first).toBeFocused();
  });

  test('fresh shop: no gallery or contact anywhere, contact page offers the configurator', async ({
    page,
  }) => {
    await page.goto(tenantUrl('e2e-fresh'));
    const banner = page.getByRole('banner');
    await expect(banner.getByRole('link', { name: 'Gallery' })).toHaveCount(0);
    await expect(banner.getByRole('link', { name: 'Contact' })).toHaveCount(0);
    await expect(page.locator('main h2')).toHaveText([
      'Your car, your colour, your shade',
      'Film we install',
    ]);
    await expectNotFound(page, tenantUrl('e2e-fresh', '/gallery'));
    await page.goto(tenantUrl('e2e-fresh', '/contact'));
    await expect(page.getByTestId('contact-details')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('link', { name: 'Design yours' })).toBeVisible();
  });

  test('the configurator keeps its own full-screen layout', async ({ page }) => {
    await page.goto(tenantUrl('demo', '/configure'));
    await expect(page.getByRole('heading', { name: 'Choose your vehicle' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
    await expect(page.locator('.studio')).toHaveCount(0);
  });
});
