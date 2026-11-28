import { expect, test } from '@playwright/test';

import { tenantUrl, uniqueSuffix, waitForEmail } from './fixtures';

/**
 * Configurator end to end on the demo tenant (default catalog): walk every step, submit the lead
 * (Turnstile test keys), see success, and check both emails went out with the chosen build.
 */
test('configure → summary → contact → submit sends the lead', async ({ page }) => {
  test.setTimeout(180_000);
  const suffix = uniqueSuffix();
  const email = `buyer-${suffix}@example.com`;
  const startedAt = new Date(Date.now() - 1000);

  await page.goto(tenantUrl('demo', '/configure'));
  await expect(page.getByRole('heading', { name: 'Choose your vehicle' })).toBeVisible();

  // Vehicle
  await page.getByRole('radio', { name: /Pickup/ }).check({ force: true });
  await page.getByTestId('step-next').click();

  // Paint
  await expect(page.getByRole('heading', { name: 'What colour is your car?' })).toBeVisible();
  await page.getByRole('radio', { name: 'Racing Red, Solid' }).check({ force: true });
  await page.getByTestId('step-next').click();

  // PPF
  await page.getByRole('radio', { name: /Full Front/ }).check({ force: true });
  await page.getByRole('radio', { name: 'Matte (satin)' }).check({ force: true });
  await page.getByRole('checkbox', { name: 'Headlights' }).check({ force: true });
  await page.getByTestId('step-next').click();

  // Tint: ceramic film, front sides 35% via keyboard on the slider.
  await page.getByRole('radio', { name: /^Ceramic/ }).check({ force: true });
  const front = page.getByRole('slider', { name: 'Front side windows' });
  await front.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight'); // None → 70 → 50 → 35
  await expect(front).toHaveAttribute('aria-valuetext', '35%');
  await page.getByTestId('step-next').click();

  // Summary
  await expect(page.getByRole('heading', { name: 'Your build' })).toBeVisible();
  const summary = page.getByTestId('step-summary');
  await expect(summary).toContainText('Racing Red (Solid)');
  await expect(summary).toContainText('Full Front, Matte (satin)');
  await expect(summary).toContainText('Headlights');
  await page.getByRole('checkbox', { name: 'Ceramic Coating' }).check({ force: true });
  await page.getByTestId('step-next').click();

  // URL holds the whole configuration (shareable).
  expect(page.url()).toContain('paint=red-solid');
  expect(page.url()).toContain('fs=35');

  // Contact
  await page.getByLabel('Full name').fill('Test Buyer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Phone').fill('+1 555 0199');
  await page.getByLabel('ZIP / postal code').fill('90210');
  await page.getByTestId('submit-lead').click();

  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible({
    timeout: 30_000,
  });

  const customerMail = await waitForEmail(email, startedAt);
  expect(customerMail.subject).toContain('We received your request');
  expect(customerMail.text).toContain('Racing Red (Solid)');
  const shopMail = await waitForEmail('demo@example.com', startedAt);
  expect(shopMail.subject).toBe('New quote request: Pickup (Test Buyer)');
  expect(shopMail.text).toContain('Ceramic Coating (1 year)');
});
