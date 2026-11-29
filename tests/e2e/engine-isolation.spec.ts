import { expect, test, type Page } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * The marketing hero's effects must never reach the configurator (Phase 3 decision): on
 * /configure every program is the Phase 2 one. Program counts were recorded on the Phase 2 engine
 * (7e1d7e5); the paint program must carry the Phase 2 cache key and no hero define.
 * The shader source itself is pinned by tests/unit/paint-shader.test.ts.
 */
const PHASE_2_BASELINE = {
  /** Default build, first frame (measured on 7e1d7e5, 2026-11-29). */
  initial: 17,
  /** After paint, matte full-front PPF and ceramic tint changes (no new programs, PLAN §11). */
  heavy: 17,
};

async function frame(page: Page) {
  return page.evaluate(() => window.__configuratorDebug!.frame());
}

test('configurator programs are the Phase 2 ones (no hero shader code)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(tenantUrl('demo', '/configure'));
  await page.waitForFunction(
    () => window.__configuratorDebug?.store.getState().viewerReady === true,
    null,
    { timeout: 90_000 },
  );
  const initial = await frame(page);

  await page.evaluate(() => {
    const s = window.__configuratorDebug!.store.getState();
    s.setPaint('red-solid');
    s.setPpfPackage('full-front');
    s.setPpfFinish('matte');
    s.setTintProduct('ceramic');
    s.setVlt('frontSide', 20);
    s.setVlt('rearSide', 5);
  });
  const heavy = await frame(page);

  for (const key of heavy.programKeys) {
    expect(key).not.toContain('HERO_FX');
    expect(key).not.toContain('paint-ppf-v5+');
  }
  expect(heavy.programKeys.some((k) => k.includes('paint-ppf-v5'))).toBe(true);
  expect(initial.programs).toBe(PHASE_2_BASELINE.initial);
  expect(heavy.programs).toBe(PHASE_2_BASELINE.heavy);
});
