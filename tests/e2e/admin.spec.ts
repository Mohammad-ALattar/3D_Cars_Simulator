import { expect, test } from '@playwright/test';

import { E2E_ADMIN, login, tenantUrl, uniqueSuffix } from './fixtures';

/** Admin (Phase 3 step 9): suspend / reactivate, access-request inbox → create a tenant. */
test('suspending a shop takes its site down; reactivating brings it back', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, E2E_ADMIN.email, E2E_ADMIN.password);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/admin/tenants');
  await page.getByRole('link', { name: 'Pause Test Tint' }).click();
  await expect(page.getByTestId('tenant-status')).toHaveText('Active');
  await expect(page.getByTestId('tenant-lead-counts')).toContainText('All leads: 0');

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Suspend' }).click();
  await expect(page.getByTestId('tenant-status')).toHaveText('Suspended');

  const site = await page.context().newPage();
  for (const path of ['/', '/configure', '/services']) {
    await site.goto(tenantUrl('e2e-suspend', path));
    await expect(site.getByRole('heading', { name: 'Temporarily unavailable' })).toBeVisible();
  }
  await expect(site.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);

  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByTestId('tenant-status')).toHaveText('Active');
  await site.goto(tenantUrl('e2e-suspend'));
  await expect(site.getByTestId('tenant-name')).toHaveText('Pause Test Tint');
});

test('an access request becomes a tenant in two clicks', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const suffix = uniqueSuffix();
  const shop = `Inbox Film ${suffix}`;

  // The request, as a visitor sends it.
  const visitor = await browser.newPage();
  await visitor.goto('/request-access');
  await visitor.getByLabel('Shop name').fill(shop);
  await visitor.getByLabel('Your name').fill('Sam Owner');
  await visitor.getByLabel('Email').fill(`sam-${suffix}@example.com`);
  await expect(visitor.getByTestId('request-access-submit')).toHaveText('Request access', {
    timeout: 30_000,
  });
  await visitor.getByTestId('request-access-submit').click();
  await expect(visitor.getByTestId('request-access-success')).toBeVisible();

  await login(page, E2E_ADMIN.email, E2E_ADMIN.password);
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('link', { name: 'Access requests' }).click();
  const request = page
    .getByTestId('platform-leads')
    .getByRole('listitem')
    .filter({ hasText: shop });
  await expect(request).toContainText(`sam-${suffix}@example.com`);
  await request.getByRole('link', { name: 'Create tenant from this' }).click();

  await expect(page.getByText(`Prefilled from the access request of ${shop}.`)).toBeVisible();
  await expect(page.getByLabel('Shop name')).toHaveValue(shop);
  await expect(page.getByLabel('Subdomain')).toHaveValue(`inbox-film-${suffix}`);
  await expect(page.getByLabel('Notification email')).toHaveValue(`sam-${suffix}@example.com`);
  await page.getByRole('button', { name: 'Create tenant' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(shop);
});
