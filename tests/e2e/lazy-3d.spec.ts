import { expect, test } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * The tenant home has no 3D above the fold: the mini configurator's viewer (three.js, ~1.1 MB
 * decoded) mounts only once a quarter of its area is on screen. Phone viewport, where the section
 * starts around the fold, in both languages (the Arabic hero text is shorter).
 */
test.use({ viewport: { width: 412, height: 823 } });

for (const locale of ['en', 'ar'] as const) {
  test(`tenant home (/${locale}): no WebGL until the mini configurator is scrolled into view`, async ({
    page,
  }) => {
    await page.goto(tenantUrl('demo', `/${locale}`));
    await page.waitForLoadState('networkidle');
    const mini = page.getByTestId('mini-canvas');
    // At most an edge of it is visible at load…
    const visible = await mini.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
    });
    expect(visible).toBeLessThan(0.25);
    // …so nothing 3D has started, even after the page has settled.
    await page.waitForTimeout(2000);
    await expect(page.locator('canvas')).toHaveCount(0);

    await mini.scrollIntoViewIfNeeded();
    await expect(mini.locator('canvas')).toHaveCount(1, { timeout: 60_000 });
  });
}
