import { expect, test, type Page } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * Vehicle switches while a model is still being prepared (VehicleModel → prepareModel, sliced over
 * many tasks): the unmounted model's preparation is cancelled and must never add it to the scene.
 * The deterministic cancellation cases are in tests/unit/warm-up.test.ts; this checks the
 * integration end state: only the last vehicle, the same as a clean load, and no errors.
 */
const sceneMaterials = (page: Page) =>
  page.evaluate(() => window.__configuratorDebug!.frame().sceneMaterials);

test('rapid vehicle switches during preparation end with only the last vehicle', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Reference: a clean pickup load.
  await page.goto(tenantUrl('demo', '/configure?v=pickup'));
  await page.waitForFunction(
    () => window.__configuratorDebug?.store.getState().viewerReady === true,
    null,
    { timeout: 90_000 },
  );
  const pickupOnly = await sceneMaterials(page);

  // Load the other two once, so all three models are cached: later switches then commit at once
  // (no download to wait for) and unmount the previous model in the middle of its preparation.
  for (const vehicle of ['coupe', 'suv'] as const) {
    const before = await sceneMaterials(page);
    await page.evaluate((v) => window.__configuratorDebug!.store.getState().setVehicle(v), vehicle);
    await expect.poll(() => sceneMaterials(page), { timeout: 90_000 }).not.toBe(before);
  }

  // Switch faster than a model can be prepared.
  for (const vehicle of ['pickup', 'coupe', 'suv', 'coupe', 'pickup'] as const) {
    await page.evaluate((v) => window.__configuratorDebug!.store.getState().setVehicle(v), vehicle);
    await page.waitForTimeout(40);
  }

  await expect.poll(() => sceneMaterials(page), { timeout: 120_000 }).toBe(pickupOnly);
  // No late reveal of a cancelled model.
  await page.waitForTimeout(3_000);
  expect(await sceneMaterials(page)).toBe(pickupOnly);
  expect(errors).toEqual([]);
});
