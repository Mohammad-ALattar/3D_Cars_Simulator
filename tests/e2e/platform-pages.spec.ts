import { expect, test } from '@playwright/test';

import { ROOT, uniqueSuffix, waitForEmail } from './fixtures';

test.describe('platform pages', () => {
  test('features and how it works render with one h1 each', async ({ page }) => {
    for (const [url, heading] of [
      ['/features', 'Everything a film shop needs to sell online'],
      ['/how-it-works', 'From invite to your first quote'],
    ] as const) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.locator('h1')).toHaveCount(1);
    }
  });

  test('the demo link opens the demo tenant configurator', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('banner').getByRole('link', { name: 'Demo' })).toBeVisible();
    await page.goto('/demo');
    await expect(page).toHaveURL(`http://demo.${ROOT}/en/configure`);
  });

  test('request access stores the request and emails the platform owner', async ({ page }) => {
    test.setTimeout(90_000);
    const suffix = uniqueSuffix();
    const startedAt = new Date(Date.now() - 1000);
    await page.goto('/request-access');
    await page.getByLabel('Shop name').fill(`E2E Film ${suffix}`);
    await page.getByLabel('Your name').fill('Test Owner');
    await page.getByLabel('Email').fill(`owner-${suffix}@example.com`);
    await expect(page.getByTestId('request-access-submit')).toHaveText('Request access', {
      timeout: 30_000,
    });
    await page.getByTestId('request-access-submit').click();
    await expect(page.getByTestId('request-access-success')).toBeVisible();
    const mail = await waitForEmail('platform-owner@example.com', startedAt);
    expect(mail.subject).toBe(`Access request: E2E Film ${suffix}`);
    expect(mail.text).toContain(`owner-${suffix}@example.com`);
  });

  test('request access validates before sending', async ({ page }) => {
    await page.goto('/request-access');
    await expect(page.getByTestId('request-access-submit')).toBeEnabled({ timeout: 30_000 });
    await page.getByTestId('request-access-submit').click();
    await expect(page.getByText('Enter your shop name.')).toBeVisible();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  });
});
