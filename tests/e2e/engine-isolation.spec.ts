import { expect, test, type Page } from '@playwright/test';

import { tenantUrl } from './fixtures';

/**
 * The marketing hero's effects must never reach the configurator (Phase 3 decision): on
 * /configure every program is the Phase 2 one. Program counts were recorded on the Phase 2 engine
 * (7e1d7e5); the paint program must carry the Phase 2 cache key and no hero define.
 * The shader source itself is pinned by tests/unit/paint-shader.test.ts.
 */
const PHASE_2_BASELINE = {
  /**
   * Default build, first frame. 17 programs measured on 7e1d7e5 (2026-11-29), plus the contact
   * shadow's depth program: the shadow used to bake before the car joined the scene (an empty
   * bake, so no depth program), and re-bake with the car on the first option change (the 18th
   * program appeared only if that frame ran before this test's snapshot). It now bakes once, in
   * the car's first frame (Viewer.tsx, StudioShadow).
   */
  initial: 18,
  /** After paint, matte full-front PPF and ceramic tint changes (no new programs, PLAN §11). */
  heavy: 18,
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
  // The contact shadow was baked with the car in its first frame (depth override program).
  expect(initial.programKeys.some((k) => k.startsWith('depth,'))).toBe(true);
  expect(heavy.programKeys).toEqual(initial.programKeys);
  expect(initial.programs).toBe(PHASE_2_BASELINE.initial);
  expect(heavy.programs).toBe(PHASE_2_BASELINE.heavy);
});

test('the contact shadow bakes with each car, and re-bakes only when the vehicle changes', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto(tenantUrl('demo', '/configure'));
  await page.waitForFunction(
    () => window.__configuratorDebug?.store.getState().viewerReady === true,
    null,
    { timeout: 90_000 },
  );
  const shadow = () => page.evaluate(() => window.__configuratorDebug!.shadow());
  /** Waits for a bake other than `previousId` that has the car in it. */
  const nextBake = async (previousId: string | null) => {
    await page.waitForFunction(
      (prev) => {
        const s = window.__configuratorDebug?.shadow();
        return !!s && s.id !== prev && s.covered > 0;
      },
      previousId,
      { timeout: 90_000, polling: 250 },
    );
    return (await shadow())!;
  };

  // Baked in the coupe's first frame, with the coupe in it (an empty bake was the Phase 2 bug).
  const coupe = await nextBake(null);
  expect(coupe.covered).toBeGreaterThan(0);

  // An option change re-renders the scene but must not re-bake (same instance, same pixels).
  await page.evaluate(() => window.__configuratorDebug!.store.getState().setPaint('red-solid'));
  await page.evaluate(() => window.__configuratorDebug!.frame());
  expect(await shadow()).toEqual(coupe);

  // A vehicle switch re-bakes with the new car: the pickup (5.9 x 2.5 m) covers more than the
  // coupe (4.8 x 2.2 m).
  await page.evaluate(() => window.__configuratorDebug!.store.getState().setVehicle('pickup'));
  const pickup = await nextBake(coupe.id);
  expect(pickup.covered).toBeGreaterThan(coupe.covered * 1.2);

  // And back: a fresh bake with the coupe's footprint, not the pickup's.
  await page.evaluate(() => window.__configuratorDebug!.store.getState().setVehicle('coupe'));
  const coupeAgain = await nextBake(pickup.id);
  expect(Math.abs(coupeAgain.covered - coupe.covered)).toBeLessThan(coupe.covered * 0.05);
});
