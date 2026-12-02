import { expect, test, type Page } from '@playwright/test';

import { E2E_SHARE, tenantUrl } from './fixtures';

/**
 * Shared designs (PLAN D15): the snapshot is captured offscreen (the visible canvas never changes
 * size or content, no shader recompiles), a share link opens a noindex page with the snapshot as
 * its share image, an expired link answers 410 and another shop's or an unknown id 404.
 */

async function openSummary(page: Page) {
  await page.goto(tenantUrl('demo', '/en/configure?v=coupe&step=summary'));
  await page.waitForFunction(
    () =>
      performance.getEntriesByName('configurator:3d-interactive').length > 0 &&
      Boolean(window.__configuratorDebug?.store.getState().captureSnapshot),
    null,
    { timeout: 90_000 },
  );
}

test('the snapshot is offscreen: no resize, no visible change, no new programs', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await openSummary(page);
  const r = await page.evaluate(async () => {
    const d = window.__configuratorDebug;
    const canvas = document.querySelector('canvas');
    if (!d || !canvas) throw new Error('viewer not ready');
    const before = d.frame();
    const frameBefore = d.visibleFrame();
    // Canvas sizes (drawing buffer and CSS) on every animation frame while the capture runs.
    const sizes = new Set<string>();
    let sampling = true;
    const sample = () => {
      sizes.add(`${canvas.width}x${canvas.height} ${canvas.clientWidth}x${canvas.clientHeight}`);
      if (sampling) requestAnimationFrame(sample);
    };
    sample();
    const blob = await d.capture();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    sampling = false;
    const frameAfter = d.visibleFrame();
    const after = d.frame();
    return {
      blob,
      sizes: [...sizes],
      frameBefore,
      frameAfter,
      programs: [before.programs, after.programs],
      sameKeys: JSON.stringify(before.programKeys) === JSON.stringify(after.programKeys),
    };
  });
  expect(r.blob?.type).toBe('image/webp');
  expect(r.blob?.size).toBeGreaterThan(5_000);
  expect(r.blob?.size).toBeLessThanOrEqual(600 * 1024);
  expect(r.sizes).toHaveLength(1);
  // The next visible frame is pixel-identical to the one before the capture.
  expect(r.frameAfter).toEqual(r.frameBefore);
  expect(r.programs[1]).toBe(r.programs[0]);
  expect(r.sameKeys).toBe(true);
});

test('share my design → a noindex page with the snapshot and its share image', async ({ page }) => {
  test.setTimeout(150_000);
  await openSummary(page);
  await page.getByRole('button', { name: 'Share my design' }).click();
  const link = page.getByTestId('share-link');
  await expect(link).toBeVisible({ timeout: 30_000 });
  const href = (await link.getAttribute('href')) ?? '';
  expect(href).toMatch(new RegExp(`^${tenantUrl('demo', '/en/d/')}[A-Za-z0-9_-]{22}$`));

  // Navigations, not page.request: only the browser maps *.platform.test to this machine.
  const res = await page.goto(href);
  expect(res?.status()).toBe(200);
  expect(res?.headers()['x-robots-tag']).toContain('noindex');
  expect(res?.headers()['referrer-policy']).toBe('no-referrer');

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  const snapshot = page.getByTestId('share-snapshot');
  await expect(snapshot).toBeVisible();
  expect(await snapshot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200);
  await expect(page.getByTestId('share-summary')).toContainText('Coupe');

  await page.getByRole('link', { name: 'Open in the configurator' }).click();
  await expect(page).toHaveURL(/\/en\/configure\?.*v=coupe/);

  await page.goto(href);
  const og = (await page.locator('meta[property="og:image"]').getAttribute('content')) ?? '';
  const image = await page.goto(og);
  expect(image?.status()).toBe(200);
  expect(image?.headers()['content-type']).toBe('image/webp');
});

test('expired → 410, another shop or an unknown id → 404, all noindex', async ({ page }) => {
  const get = async (slug: string, id: string) => {
    const res = await page.goto(tenantUrl(slug, `/en/d/${id}`));
    if (!res) throw new Error('no response');
    return { status: res.status(), headers: res.headers(), text: await res.text() };
  };

  const fresh = await get('e2e-gallery', E2E_SHARE.fresh);
  expect(fresh.status).toBe(200);

  const expired = await get('e2e-gallery', E2E_SHARE.expired);
  expect(expired.status).toBe(410);
  expect(expired.text).toContain('This design link has expired');

  for (const res of [
    await get('demo', E2E_SHARE.fresh), // another shop's design
    await get('e2e-gallery', 'AAAAAAAAAAAAAAAAAAAAAA'),
    await get('e2e-gallery', 'not-an-id'),
  ]) {
    expect(res.status).toBe(404);
    expect(res.text).toContain('Design not found');
  }
  for (const res of [fresh, expired]) {
    expect(res.headers['x-robots-tag']).toContain('noindex');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  }
});
