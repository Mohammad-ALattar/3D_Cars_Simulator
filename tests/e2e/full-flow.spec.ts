import { expect, test } from '@playwright/test';

import { E2E_FLOW_OWNER, login, tenantUrl, uniqueSuffix, waitForEmail } from './fixtures';

/**
 * Phase 3 acceptance (PLAN §11): visit tenant → configure → submit → the lead is in the
 * dashboard → change its status → a branding change is visible on the tenant site (no redeploy).
 */
test('visit → configure → submit → lead in the dashboard → status → branding on the site', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  const suffix = uniqueSuffix();
  const customer = `Flow Buyer ${suffix}`;
  const startedAt = new Date(Date.now() - 1000);

  // A customer on the shop's site.
  const visitor = await browser.newPage();
  await visitor.goto(tenantUrl('e2e-flow'));
  await visitor.getByRole('banner').getByRole('link', { name: 'Design yours' }).click();
  await expect(visitor.getByRole('heading', { name: 'Choose your vehicle' })).toBeVisible();
  await visitor.getByRole('radio', { name: /SUV/ }).check({ force: true });
  await visitor.getByTestId('step-next').click();
  await visitor.getByRole('radio', { name: 'Racing Red, Solid' }).check({ force: true });
  await visitor.getByTestId('step-next').click();
  await visitor.getByRole('radio', { name: /Full Front/ }).check({ force: true });
  await visitor.getByTestId('step-next').click();
  await visitor.getByRole('radio', { name: /^Ceramic/ }).check({ force: true });
  await visitor.getByTestId('step-next').click();
  await expect(visitor.getByRole('heading', { name: 'Your build' })).toBeVisible();
  await visitor.getByTestId('step-next').click();
  await visitor.getByLabel('Full name').fill(customer);
  await visitor.getByLabel('Email').fill(`flow-${suffix}@example.com`);
  await visitor.getByLabel('Phone').fill('+1 555 0188');
  await visitor.getByLabel('City / area').fill('Amman');
  await visitor.getByLabel('ZIP / postal code').fill('10001');
  await visitor.getByTestId('submit-lead').click();
  await expect(visitor.getByRole('heading', { name: 'Request sent' })).toBeVisible({
    timeout: 30_000,
  });
  const shopMail = await waitForEmail('flow@example.com', startedAt);
  expect(shopMail.subject).toBe(`New quote request: SUV (${customer})`);

  // The shop owner works it in the dashboard.
  await login(page, E2E_FLOW_OWNER.email, E2E_FLOW_OWNER.password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/dashboard/leads?status=new');
  await page.getByRole('link', { name: customer }).click();
  await expect(page.getByTestId('lead-build')).toContainText('Racing Red');
  const status = page.getByTestId('status-control');
  await status.getByLabel('Move to').selectOption('contacted');
  await status.getByRole('button', { name: 'Save' }).click();
  // Wait for the server's confirmation, not the optimistic badge (it shows before the save lands).
  await expect(status).toHaveAttribute('data-save-state', 'saved');
  await expect(status.getByText('Contacted', { exact: true })).toBeVisible();
  await page.goto('/dashboard/leads?status=contacted');
  await expect(page.getByRole('link', { name: customer })).toBeVisible();

  // A branding change shows on the site right away.
  await page.goto('/dashboard/settings/branding');
  await page.getByTestId('accent-hex').fill('#f59e0b');
  await page.getByTestId('branding-save').click();
  await expect(page.getByText('Saved. Your site shows the change now.')).toBeVisible();
  await visitor.goto(tenantUrl('e2e-flow'));
  await expect(visitor.locator('[data-tenant="e2e-flow"]')).toHaveCSS('--brand-accent', '#f59e0b');
  await expect(visitor.getByTestId('brand-swatch')).toHaveCSS(
    'background-color',
    'rgb(245, 158, 11)',
  );
});
