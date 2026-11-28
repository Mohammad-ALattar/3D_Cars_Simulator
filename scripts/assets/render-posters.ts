/**
 * Poster images (PLAN §6.4, "poster first"): one pre-rendered picture per vehicle and layout, from the
 * real viewer with the default configuration and the overview camera. Shown immediately on
 * /configure while the 3D viewer loads; the canvas crossfades in over it.
 *
 * Needs a running dev server (the `cam` parameter is development-only), e.g.
 *   PLATFORM_ROOT_DOMAIN=localhost:3001 pnpm exec next dev --port 3001
 *   pnpm assets:posters http://demo.localhost:3001
 * After changing models, lighting, camera framing or default paint: re-render and bump
 * POSTER_VERSION in src/features/configurator/ui/Poster.tsx.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { chromium, devices, type BrowserContextOptions } from '@playwright/test';
import sharp from 'sharp';

import { posterUrl } from '@/features/configurator/ui/Poster';
import { VEHICLES } from '@/features/vehicles';

const ROOT = process.cwd();
const origin = process.argv[2];
if (!origin) {
  console.error(
    'Usage: pnpm assets:posters <dev server tenant origin, e.g. http://demo.localhost:3001>',
  );
  process.exit(1);
}

/** Same viewports as the layouts the posters stand in for (desktop panel / mobile sheet). */
const FORMS: Record<'desktop' | 'mobile', BrowserContextOptions> = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 },
  mobile: (({ viewport, userAgent, isMobile, hasTouch }) => ({
    viewport,
    userAgent,
    isMobile,
    hasTouch,
    deviceScaleFactor: 2,
  }))(devices['iPhone 15 Plus']),
};

const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const vehicle of Object.values(VEHICLES)) {
    for (const [form, options] of Object.entries(FORMS) as [
      keyof typeof FORMS,
      BrowserContextOptions,
    ][]) {
      const page = await (await browser.newContext(options)).newPage();
      await page.goto(`${origin}/configure?v=${vehicle.id}&cam=overview`);
      // Dev badge and the mobile sheet are not part of the picture.
      await page.addStyleTag({
        content:
          'nextjs-portal, [data-vaul-drawer], section[aria-label] { display: none !important; }',
      });
      await page.waitForFunction(
        () => (window.__configuratorDebug?.store.getState().viewerReady ?? false) === true,
        null,
        { timeout: 180_000, polling: 250 },
      );
      await page.waitForTimeout(1500); // crossfade done, contact shadow baked
      const png = await page.locator('canvas').screenshot();
      const out = path.join(ROOT, 'public', posterUrl(vehicle.id, form));
      await mkdir(path.dirname(out), { recursive: true });
      const webp = await sharp(png).webp({ quality: 82, smartSubsample: true }).toBuffer();
      await writeFile(out, webp);
      const { width, height } = await sharp(png).metadata();
      console.log(
        `${path.relative(ROOT, out)}: ${width}x${height}, ${(webp.byteLength / 1024).toFixed(0)} KiB`,
      );
      await page.context().close();
    }
  }
} finally {
  await browser.close();
}
