import { expect, test } from '@playwright/test';

/** Platform home (Phase 3): poster-first scroll hero; reduced motion is static, without WebGL. */
test.describe('platform home hero', () => {
  test('server HTML has the headline and the poster; the 3D hero starts', async ({ page }) => {
    test.setTimeout(120_000);
    const res = await page.goto('/');
    const html = (await res?.text()) ?? ''; // the server HTML, before hydration
    expect(html).toContain('Sell film on a car they can turn');
    expect(html).toContain('/posters/hero-rotate-');

    await expect(page.getByTestId('hero-poster')).toBeVisible();
    await page.waitForFunction(
      () => performance.getEntriesByName('hero:3d-interactive').length > 0,
      null,
      { timeout: 90_000 },
    );
    await expect(page.locator('[data-testid="hero-live"] canvas')).toHaveCount(1);
  });

  test('reduced motion: static frames, no canvas', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByTestId('hero-static')).toBeVisible();
    await expect(page.getByTestId('hero-static').locator('img')).toHaveCount(5);
    await page.waitForTimeout(3000); // the idle start would have mounted a canvas by now
    await expect(page.locator('canvas')).toHaveCount(0);
    await context.close();
  });
});
