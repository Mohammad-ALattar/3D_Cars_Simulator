/**
 * Platform hero stills (Phase 3): the hero rendered at each story frame by the real engine.
 * Frame 1 is the hero's poster (its first 3D frame, same framing); all five are the
 * reduced-motion hero (no WebGL there).
 *
 * Needs a running dev server on the platform host (/dev/hero-still is development-only), e.g.
 *   pnpm exec next dev --port 3200
 *   pnpm assets:hero-stills http://localhost:3200
 * After changing the story, models, lighting or framing: re-render and bump HERO_STILLS_VERSION.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from '@playwright/test';
import sharp from 'sharp';

import {
  HERO_STILL_VIEWPORTS,
  heroStillUrl,
  type HeroForm,
} from '@/features/marketing/hero/stills';
import { STORY } from '@/features/marketing/hero/story';

const ROOT = process.cwd();
const origin = process.argv[2];
if (!origin) {
  console.error(
    'Usage: pnpm assets:hero-stills <dev server platform origin, e.g. http://localhost:3200>',
  );
  process.exit(1);
}

const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const frame of STORY) {
    for (const [form, vp] of Object.entries(HERO_STILL_VIEWPORTS) as [
      HeroForm,
      (typeof HERO_STILL_VIEWPORTS)[HeroForm],
    ][]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dpr,
      });
      const page = await context.newPage();
      await page.goto(`${origin}/dev/hero-still?p=${frame.still}`);
      await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
      await page.waitForFunction(
        () => (window.__configuratorDebug?.store.getState().viewerReady ?? false) === true,
        null,
        { timeout: 180_000, polling: 250 },
      );
      await page.waitForTimeout(1500); // contact shadow baked, fades done
      const png = await page.locator('canvas').screenshot();
      const out = path.join(ROOT, 'public', heroStillUrl(frame.id, form));
      await mkdir(path.dirname(out), { recursive: true });
      const webp = await sharp(png).webp({ quality: 82, smartSubsample: true }).toBuffer();
      await writeFile(out, webp);
      const { width, height } = await sharp(png).metadata();
      console.log(
        `${path.relative(ROOT, out)}: ${width}x${height}, ${(webp.byteLength / 1024).toFixed(0)} KiB`,
      );
      await context.close();
    }
  }
} finally {
  await browser.close();
}
