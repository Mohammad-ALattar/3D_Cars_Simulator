/**
 * JS budget per route (docs/ENGINEERING.md §4): the JavaScript each key route loads in a real browser
 * against a production server, compared with perf/bundle-baseline.json. Fails when a route grows by
 * more than 10 %. Counted: decoded bytes of every /_next/ script the page loads until it is settled
 * (3D routes: until the first 3D frame, so the lazily loaded viewer counts too). Decoded, not
 * transferred, so the number doesn't depend on the server's compression; transfer is reported.
 *
 * Usage (production build running):
 *   pnpm perf:bundle <platform origin> <tenant origin>            check against the baseline
 *   pnpm perf:bundle <platform origin> <tenant origin> --update   write a new baseline (commit it)
 * e.g. pnpm perf:bundle http://localhost:4318 http://demo.localhost:4318
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { chromium } from '@playwright/test';

import { HERO_INTERACTIVE_MARK } from '@/features/marketing/hero/marks';

const [platform, tenant] = process.argv.slice(2, 4);
const UPDATE = process.argv.includes('--update');
if (!platform || !tenant) {
  console.error('Usage: pnpm perf:bundle <platform origin> <tenant origin> [--update]');
  process.exit(1);
}

const TOLERANCE = 0.1;
const BASELINE = new URL('../../perf/bundle-baseline.json', import.meta.url);

/** Key routes. `mark`: wait for this performance mark (the first 3D frame) before counting. */
const ROUTES: { name: string; url: string; mark?: string }[] = [
  { name: 'platform /', url: `${platform}/en`, mark: HERO_INTERACTIVE_MARK },
  { name: 'platform /features', url: `${platform}/en/features` },
  { name: 'platform /request-access', url: `${platform}/en/request-access` },
  { name: 'platform /login', url: `${platform}/login` },
  { name: 'tenant /', url: `${tenant}/en` },
  { name: 'tenant /services', url: `${tenant}/en/services` },
  { name: 'tenant /configure', url: `${tenant}/en/configure`, mark: 'configurator:3d-interactive' },
  // Arabic (PLAN D6): the same budget per locale.
  { name: 'platform /ar', url: `${platform}/ar`, mark: HERO_INTERACTIVE_MARK },
  { name: 'tenant /ar', url: `${tenant}/ar` },
  {
    name: 'tenant /ar/configure',
    url: `${tenant}/ar/configure`,
    mark: 'configurator:3d-interactive',
  },
];

interface Measured {
  decoded: number;
  transferred: number;
  files: number;
}

async function measure(url: string, mark?: string): Promise<Measured> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 823 } });
    const response = await page.goto(url, { waitUntil: 'load' });
    if (response?.status() !== 200) {
      throw new Error(`${url} returned HTTP ${response?.status() ?? 0}: nothing was measured.`);
    }
    if (mark) {
      await page.waitForFunction((m) => performance.getEntriesByName(m).length > 0, mark, {
        timeout: 120_000,
        polling: 200,
      });
    }
    // Settled: no new script for 1.5 s (some pages keep fetching images and models, so no networkidle).
    const jsCount = () =>
      page.evaluate(
        () =>
          performance
            .getEntriesByType('resource')
            .filter((e) => /\/_next\/.+\.js(\?|$)/.test(e.name)).length,
      );
    let last = await jsCount();
    for (let stable = 0, waited = 0; stable < 1500 && waited < 20_000; waited += 250) {
      await page.waitForTimeout(250);
      const now = await jsCount();
      stable = now === last ? stable + 250 : 0;
      last = now;
    }
    return await page.evaluate(() => {
      const scripts = performance
        .getEntriesByType('resource')
        .filter((e): e is PerformanceResourceTiming => e instanceof PerformanceResourceTiming)
        .filter((e) => /\/_next\/.+\.js(\?|$)/.test(e.name));
      return {
        decoded: scripts.reduce((sum, e) => sum + e.decodedBodySize, 0),
        transferred: scripts.reduce((sum, e) => sum + e.encodedBodySize, 0),
        files: new Set(scripts.map((e) => e.name)).size,
      };
    });
  } finally {
    await browser.close();
  }
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const results: Record<string, Measured> = {};
for (const route of ROUTES) results[route.name] = await measure(route.url, route.mark);

if (UPDATE) {
  const baseline = Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.decoded]));
  writeFileSync(
    BASELINE,
    `${JSON.stringify({ note: 'Decoded JS bytes per route (pnpm perf:bundle --update).', routes: baseline }, null, 2)}\n`,
  );
  console.table(
    Object.entries(results).map(([route, m]) => ({
      route,
      decoded: kb(m.decoded),
      transferred: kb(m.transferred),
      files: m.files,
    })),
  );
  console.log(
    'Baseline written to perf/bundle-baseline.json. Commit it with the change that moved it.',
  );
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as { routes: Record<string, number> };
let pass = true;
const rows = Object.entries(results).map(([route, m]) => {
  const base = baseline.routes[route];
  const change = base ? (m.decoded - base) / base : Number.NaN;
  const ok = base !== undefined && change <= TOLERANCE;
  pass &&= ok;
  return {
    route,
    baseline: base === undefined ? 'missing' : kb(base),
    now: kb(m.decoded),
    change: Number.isNaN(change) ? '–' : `${change >= 0 ? '+' : ''}${(change * 100).toFixed(1)} %`,
    transferred: kb(m.transferred),
    pass: ok ? 'yes' : 'NO',
  };
});
console.table(rows);
console.log(
  `JS budget: at most +${TOLERANCE * 100} % decoded JS per route vs perf/bundle-baseline.json. ` +
    (pass ? 'All pass.' : 'FAILED (a route grew too much, or a route has no baseline).'),
);
process.exitCode = pass ? 0 : 1;
