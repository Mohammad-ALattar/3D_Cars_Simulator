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
  await page.getByLabel('City / area').fill('Amman');
  await page.getByLabel('ZIP / postal code').fill('90210');
  await page.getByTestId('submit-lead').click();

  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible({
    timeout: 30_000,
  });
  // The demo shop has no WhatsApp number: no handoff button (whatsapp.spec.ts covers one with).
  await expect(page.getByTestId('whatsapp-handoff')).toHaveCount(0);

  const customerMail = await waitForEmail(email, startedAt);
  expect(customerMail.subject).toContain('We received your request');
  expect(customerMail.text).toContain('Racing Red (Solid)');
  const shopMail = await waitForEmail('demo@example.com', startedAt);
  expect(shopMail.subject).toBe('New quote request: Pickup (Test Buyer)');
  expect(shopMail.text).toContain('Ceramic Coating (1 year)');
});

/**
 * Turnstile blocked (content blocker / strict privacy): the visitor sees why, can retry once it is
 * reachable again, and never loses what they typed (retry, or going back to the summary).
 */
test('blocked verification shows a retry and keeps the form data', async ({ page }) => {
  test.setTimeout(120_000);
  const email = `blocked-${uniqueSuffix()}@example.com`;
  await page.route('**/challenges.cloudflare.com/**', (route) => route.abort('blockedbyclient'));

  await page.goto(tenantUrl('demo', '/configure?v=coupe&step=contact'));
  const submit = page.getByTestId('submit-lead');
  await expect(submit).toBeDisabled();
  await page.getByLabel('Full name').fill('Blocked Buyer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Phone').fill('+1 555 0123');
  await page.getByLabel('City / area').fill('Amman');
  await page.getByLabel('ZIP / postal code').fill('73301');

  await expect(page.getByRole('alert').filter({ hasText: 'not a robot' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(submit).toBeDisabled();

  // Back to the summary and return: the draft is kept in memory.
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('step-next').click();
  await expect(page.getByLabel('Full name')).toHaveValue('Blocked Buyer');

  // The remounted form verifies again and fails again while still blocked.
  await expect(page.getByRole('alert').filter({ hasText: 'not a robot' })).toBeVisible({
    timeout: 30_000,
  });

  await page.unroute('**/challenges.cloudflare.com/**');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await expect(page.getByLabel('Email')).toHaveValue(email);

  await submit.click();
  await expect(page.getByRole('heading', { name: 'Request sent' })).toBeVisible({
    timeout: 30_000,
  });
});
