import { devices, expect, test } from '@playwright/test';

// iPhone 15 Plus is the target (Chromium engine; the descriptor's WebKit default is dropped).
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 15 Plus'];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

/**
 * The platform home has two 3D scenes (hero, mini configurator). At most one WebGL context may
 * exist at any scroll position: the next canvas mounts only after the previous one lost its
 * context (src/lib/webgl-slot.ts).
 */
test('at most one live WebGL context while scrolling the platform home', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __gl: { live: number; max: number; created: number } };
    w.__gl = { live: 0, max: 0, created: 0 };
    const seen = new WeakSet<HTMLCanvasElement>();
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      const ctx = (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      if (ctx && type.startsWith('webgl') && !seen.has(this)) {
        seen.add(this);
        w.__gl.created++;
        w.__gl.live++;
        w.__gl.max = Math.max(w.__gl.max, w.__gl.live);
        this.addEventListener('webglcontextlost', () => w.__gl.live--, { once: true });
      }
      return ctx;
    } as typeof original;
  });
  const gl = () =>
    page.evaluate(
      () => (window as unknown as { __gl: { live: number; max: number; created: number } }).__gl,
    );

  await page.goto('/');
  await page.waitForFunction(
    () => performance.getEntriesByName('hero:3d-interactive').length > 0,
    null,
    {
      timeout: 90_000,
    },
  );

  // Down to the mini configurator: the hero hands the slot over.
  const mini = page.getByTestId('mini-canvas');
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 450);
    await page.waitForTimeout(150);
    expect((await gl()).live).toBeLessThanOrEqual(1);
  }
  await mini.scrollIntoViewIfNeeded();
  await expect(mini.locator('canvas')).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('[data-testid="hero-live"] canvas')).toHaveCount(0);
  // The canvas element appears before R3F creates its context: wait for the mini's own context
  // (hero → mini) before scrolling back, or the mini may unmount without ever creating one.
  await page.waitForFunction(
    () => (window as unknown as { __gl: { created: number } }).__gl.created >= 2,
    null,
    { timeout: 60_000 },
  );

  // Back to the top: the hero takes it back.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('[data-testid="hero-live"] canvas')).toHaveCount(1, {
    timeout: 60_000,
  });
  await expect(mini.locator('canvas')).toHaveCount(0);

  // The canvas element appears before R3F creates its context: wait for the third one.
  await page.waitForFunction(
    () => (window as unknown as { __gl: { created: number } }).__gl.created >= 3, // hero → mini → hero
    null,
    { timeout: 60_000 },
  );
  const final = await gl();
  expect(final.max).toBe(1);
  expect(final.live).toBe(1);
});
