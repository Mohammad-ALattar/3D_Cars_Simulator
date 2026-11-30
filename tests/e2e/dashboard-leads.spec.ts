import { expect, test } from '@playwright/test';

import { E2E_OWNER, login } from './fixtures';

/** Dashboard leads (Phase 3): overview counts, list with filters, detail, status, notes. */
test('owner works a lead: list, filter, open, move status, add a note', async ({ page }) => {
  await login(page, E2E_OWNER.email, E2E_OWNER.password);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId('count-new')).toHaveText('1');

  await page
    .getByRole('navigation', { name: 'Dashboard' })
    .getByRole('link', { name: 'Leads' })
    .click();
  const table = page.getByTestId('leads-table');
  await expect(table.getByRole('link', { name: 'Riley Buyer' })).toBeVisible();

  // Filters live in the URL (no JS needed); a non-matching filter shows the empty state.
  await page.getByLabel('Vehicle').selectOption('coupe');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page).toHaveURL(/vehicle=coupe/);
  await expect(page.getByTestId('leads-empty')).toContainText('No leads match these filters');
  await page.getByRole('link', { name: 'Clear filters' }).click();

  await page.getByRole('link', { name: 'Riley Buyer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lead from Riley Buyer');
  await expect(page.getByTestId('lead-build')).toContainText('Ceramic 20%');
  await expect(page.getByTestId('lead-build')).toContainText('Check local tint laws');

  // Only the allowed next statuses are offered (new → contacted | lost).
  const status = page.getByTestId('status-control');
  await expect(status.getByLabel('Move to').locator('option')).toHaveText(['Contacted', 'Lost']);
  const isAction = (r: { method(): string; headers(): Record<string, string> }) =>
    r.method() === 'POST' && 'next-action' in r.headers();

  // A failed save (network) rolls the badge back to the server's status and says so.
  await page.route('**/dashboard/leads/**', (route) =>
    isAction(route.request()) ? route.abort() : route.continue(),
  );
  await status.getByLabel('Move to').selectOption('contacted');
  await status.getByRole('button', { name: 'Save' }).click();
  await expect(status).toHaveAttribute('data-save-state', 'error');
  await expect(status.getByRole('alert')).toHaveText(/status was not changed/);
  await expect(status.getByText('New', { exact: true })).toBeVisible();
  await page.unrouteAll();

  // A slow save: optimistic badge with "Saving…", then "Saved" only once the server confirmed.
  await page.route('**/dashboard/leads/**', async (route) => {
    if (isAction(route.request())) await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  await status.getByLabel('Move to').selectOption('contacted');
  await status.getByRole('button', { name: 'Save' }).click();
  await expect(status).toHaveAttribute('data-save-state', 'saving');
  await expect(status.getByText('Contacted', { exact: true })).toBeVisible();
  await expect(status.getByRole('status')).toHaveText('Saving…');
  await expect(status).toHaveAttribute('data-save-state', 'saved');
  await expect(status.getByRole('status')).toHaveText('Saved');
  await page.unrouteAll();
  await expect(status.getByLabel('Move to').locator('option')).toHaveText(['Booked', 'Lost']);

  await page.getByLabel('Add a note').fill('Called, prefers Friday morning');
  await page.getByRole('button', { name: 'Add note' }).click();
  const activity = page.getByTestId('lead-activity');
  await expect(activity).toContainText('Called, prefers Friday morning');
  await expect(activity).toContainText('Status: New → Contacted');

  // Persisted (server-rendered after reload).
  await page.reload();
  await expect(
    page.getByTestId('status-control').getByText('Contacted', { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('lead-activity')).toContainText('by E2E Owner');

  // Leaving during a save: the action is already in flight, it completes, and the list the user
  // lands on shows the new status (the router applies the action before the navigation).
  await page.route('**/dashboard/leads/**', async (route) => {
    if (isAction(route.request())) await new Promise((r) => setTimeout(r, 800));
    await route.continue();
  });
  const control = page.getByTestId('status-control');
  await control.getByLabel('Move to').selectOption('booked');
  await control.getByRole('button', { name: 'Save' }).click();
  await expect(control).toHaveAttribute('data-save-state', 'saving');
  await page.getByRole('link', { name: 'All leads' }).click();
  await expect(page).toHaveURL(/\/dashboard\/leads$/);
  await expect(
    page.getByTestId('leads-table').getByRole('row', { name: /Riley Buyer/ }),
  ).toContainText('Booked');
  await page.unrouteAll();
  await page.reload();
  await expect(
    page.getByTestId('leads-table').getByRole('row', { name: /Riley Buyer/ }),
  ).toContainText('Booked');
});

test('a lead of another shop is a 404', async ({ page }) => {
  await login(page, E2E_OWNER.email, E2E_OWNER.password);
  await expect(page).toHaveURL(/\/dashboard$/);
  const res = await page.goto('/dashboard/leads/00000000-0000-4000-8000-000000000000');
  expect(res?.status()).toBe(404);
});
