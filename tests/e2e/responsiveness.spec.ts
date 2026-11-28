import { expect, test } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * INP regression guard (PLAN §11). Timing thresholds are flaky on CI runners, so this checks the
 * mechanism instead: a step change must not render the new step synchronously inside the click.
 * A bubbling `click` listener on window runs after React has flushed everything it does
 * synchronously for that click; at that moment the step content must still be the old step (the
 * new one renders in a deferred, interruptible pass after the click has painted).
 */
test('step changes render the new step after the click, not inside it', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(tenantUrl('demo', '/configure'));
  await expect(page.getByRole('heading', { name: 'Choose your vehicle' })).toBeVisible();
  // Hydrated (the dev-only debug hook mounts with the viewer, after hydration).
  await page.waitForFunction(() => window.__configuratorDebug !== undefined, null, {
    timeout: 90_000,
  });

  await page.evaluate(() => {
    const seen: (string | null)[] = [];
    (window as unknown as { __stepAtClick: typeof seen }).__stepAtClick = seen;
    window.addEventListener('click', () => {
      const content = document.querySelector(
        '[data-testid^="step-"]:not([data-testid="step-next"])',
      );
      seen.push(content?.getAttribute('data-testid') ?? null);
    });
  });

  await page.getByTestId('step-next').click();
  await expect(page.getByTestId('step-paint')).toBeVisible();
  await page.getByTestId('step-next').click();
  await expect(page.getByTestId('step-ppf')).toBeVisible();

  const seen = await page.evaluate(
    () => (window as unknown as { __stepAtClick: (string | null)[] }).__stepAtClick,
  );
  expect(seen).toEqual(['step-vehicle', 'step-paint']);
});
