import { expect, test } from '@playwright/test';

import { configuratorMessages } from '@/i18n/messages/configurator';

import { E2E_WHATSAPP, tenantUrl, uniqueSuffix } from './fixtures';

/**
 * WhatsApp handoff (PLAN D14): after a lead, a shop with a WhatsApp number offers "Continue on
 * WhatsApp" with the build prefilled in the customer's language. The demo shop has no number:
 * configurator.spec.ts asserts the button is absent there.
 */
test('an Arabic lead gets a WhatsApp link to the shop with the build prefilled', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const copy = configuratorMessages.ar;
  await page.goto(tenantUrl('e2e-wa', '/ar/configure?v=coupe&paint=red-solid&step=contact'));

  await page.getByLabel(copy.contact.fullName).fill('سارة حداد');
  await page.getByLabel(copy.contact.email).fill(`wa-${uniqueSuffix()}@example.com`);
  await page.getByLabel(copy.contact.phone).fill('+962 79 000 0001');
  await page.getByLabel(copy.contact.city).fill('عمّان');
  const submit = page.getByTestId('submit-lead');
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  // The car is on screen, so the lead's shared design gets its snapshot.
  await page.waitForFunction(
    () => Boolean(window.__configuratorDebug?.store.getState().captureSnapshot),
    null,
    { timeout: 90_000 },
  );
  await submit.click();
  await expect(page.getByRole('heading', { name: copy.steps.success.heading })).toBeVisible({
    timeout: 30_000,
  });

  const link = page.getByTestId('whatsapp-handoff');
  await expect(link).toHaveText(copy.whatsapp.cta);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  const href = (await link.getAttribute('href')) ?? '';
  const url = new URL(href);
  expect(`${url.origin}${url.pathname}`).toBe(`https://wa.me/${E2E_WHATSAPP.slice(1)}`);
  const text = url.searchParams.get('text') ?? '';
  expect(text).toContain('مرحبًا مركز واتساب للتظليل، معك سارة.');
  expect(text).toContain(copy.whatsapp.request(copy.vehicleNames.coupe ?? ''));
  // The saved design: the lead's shared design page, in Arabic (PLAN D15).
  const design = text.split(`${copy.whatsapp.design} `)[1] ?? '';
  expect(design).toMatch(new RegExp(`^${tenantUrl('e2e-wa', '/ar/d/')}[A-Za-z0-9_-]{22}$`));
  const page2 = await page.context().newPage();
  await page2.goto(design);
  await expect(page2.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page2.getByTestId('share-summary')).toContainText(copy.vehicleNames.coupe ?? '');
  await expect(page2.getByTestId('share-snapshot')).toBeVisible();
});
