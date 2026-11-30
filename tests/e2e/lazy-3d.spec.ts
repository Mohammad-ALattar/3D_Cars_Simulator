import { expect, test } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * The tenant home has no 3D above the fold: the mini configurator's viewer (three.js, ~1.1 MB
 * decoded) mounts only once its section is on screen. Phone viewport, where the section starts just
 * below the hero (the case that used to load the 3D with the page).
 */
test.use({ viewport: { width: 412, height: 823 } });

test('tenant home: no WebGL until the mini configurator is scrolled into view', async ({
  page,
}) => {
  await page.goto(tenantUrl('demo'));
  await page.waitForLoadState('networkidle');
  const mini = page.getByTestId('mini-canvas');
  // Below the fold at load…
  const top = await mini.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThan(823);
  // …so nothing 3D has started, even after the page has settled.
  await page.waitForTimeout(2000);
  await expect(page.locator('canvas')).toHaveCount(0);

  await mini.scrollIntoViewIfNeeded();
  await expect(mini.locator('canvas')).toHaveCount(1, { timeout: 60_000 });
});
