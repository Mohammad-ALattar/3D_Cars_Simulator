import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

import { E2E_OWNER, login, tenantUrl } from './fixtures';

/**
 * Dashboard settings (Phase 3 step 8) on the "e2e-leads" fixture tenant (reset by the seed).
 * Changes show on the tenant site without a redeploy: its pages render per request.
 */
test.describe.configure({ mode: 'serial' });

const SITE = 'e2e-leads';

async function signIn(page: Page) {
  await login(page, E2E_OWNER.email, E2E_OWNER.password);
  await expect(page).toHaveURL(/\/dashboard$/);
}

const png = (w: number, h: number, color: string) =>
  sharp({ create: { width: w, height: h, channels: 3, background: color } })
    .png()
    .toBuffer();

test('branding: colour, contact and logo show on the site', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.goto('/dashboard/settings/branding');

  // A very dark accent warns about contrast and shows the lighter text shade.
  await page.getByTestId('accent-hex').fill('#111111');
  await expect(page.getByTestId('contrast-warning')).toBeVisible();
  await page.getByTestId('accent-hex').fill('#14b8a6');
  await expect(page.getByTestId('contrast-warning')).toBeHidden();
  await expect(page.getByTestId('branding-preview')).toHaveCSS('--brand-accent', '#14b8a6');

  await page.getByLabel('Phone').fill('+1 555 0177');
  await page.getByTestId('branding-save').click();
  await expect(page.getByText('Saved. Your site shows the change now.')).toBeVisible();

  await page.getByTestId('logo-file').setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: await png(600, 200, '#ffffff'),
  });
  await expect(page.getByTestId('logo-preview')).toBeVisible({ timeout: 30_000 });

  await page.goto(tenantUrl(SITE));
  await expect(page.locator(`[data-tenant="${SITE}"]`)).toHaveCSS('--brand-accent', '#14b8a6');
  await expect(
    page.getByRole('banner').getByRole('img', { name: 'Lead Desk Films' }),
  ).toBeVisible();
  await page.goto(tenantUrl(SITE, '/contact'));
  await expect(page.getByTestId('contact-details')).toContainText('+1 555 0177');
});

test('catalog: a disabled kit disappears from the site and the configurator', async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.goto('/dashboard/settings/catalog');
  const track = page.getByTestId('catalog-item-ppfPackages-track');
  await track.getByRole('checkbox').uncheck();
  await track.getByRole('button', { name: 'Save' }).click();
  await expect(track.getByText('Customised')).toBeVisible();

  await page.goto(tenantUrl(SITE, '/services'));
  await expect(page.getByTestId('ppf-packages')).not.toContainText('Track Pack');
  await page.goto(tenantUrl(SITE, '/configure?step=ppf'));
  await expect(page.getByRole('radio', { name: /Full Front/ })).toBeAttached();
  await expect(page.getByRole('radio', { name: /Track Pack/ })).toHaveCount(0);

  // Reset brings the platform default back.
  await page.goto('/dashboard/settings/catalog');
  await page
    .getByTestId('catalog-item-ppfPackages-track')
    .getByRole('button', { name: 'Reset to default' })
    .click();
  await expect(
    page.getByTestId('catalog-item-ppfPackages-track').getByText('Customised'),
  ).toHaveCount(0);
  await page.goto(tenantUrl(SITE, '/services'));
  await expect(page.getByTestId('ppf-packages')).toContainText('Track Pack');
});

test('gallery: upload, caption, reorder and delete', async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.goto('/dashboard/settings/gallery');
  await expect(page.getByTestId('gallery-count')).toHaveText('0 of 30 photos');

  await page.getByTestId('gallery-file').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: await png(1200, 800, '#cc2222') },
    { name: 'b.png', mimeType: 'image/png', buffer: await png(1200, 800, '#2222cc') },
  ]);
  await expect(page.getByTestId('gallery-count')).toHaveText('2 of 30 photos', { timeout: 60_000 });

  const items = page.getByTestId('gallery-list').getByRole('listitem');
  for (const [i, name] of ['First photo', 'Second photo'].entries()) {
    await items.nth(i).getByLabel('Caption (English)').fill(name);
    await items.nth(i).getByRole('button', { name: 'Save' }).click();
    await expect(items.nth(i).getByLabel('Caption (English)')).toHaveValue(name);
  }

  await page.goto(tenantUrl(SITE, '/gallery'));
  const photos = page.getByTestId('gallery-grid').getByRole('button');
  await expect(photos).toHaveCount(2);
  await expect(photos.first()).toHaveAccessibleName('First photo');

  await page.goto('/dashboard/settings/gallery');
  await items.first().getByRole('button', { name: 'Move down' }).click();
  await expect(items.first().getByLabel('Caption (English)')).toHaveValue('Second photo');
  await page.goto(tenantUrl(SITE, '/gallery'));
  await expect(photos.first()).toHaveAccessibleName('Second photo');

  await page.goto('/dashboard/settings/gallery');
  page.once('dialog', (d) => void d.accept());
  await items.first().getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByTestId('gallery-count')).toHaveText('1 of 30 photos');
  await page.goto(tenantUrl(SITE, '/gallery'));
  await expect(photos).toHaveCount(1);
});
