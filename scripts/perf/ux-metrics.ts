/**
 * Real-UX metrics for /configure (PLAN §11, Phase 2), mobile viewport, 4x CPU, GPU on, cold cache per
 * run, median of RUNS per vehicle.
 * - `4g` (default, the target): LCP < 2.5 s, INP < 200 ms, CLS < 0.1, interactive 3D <= 5 s.
 * - `slow4g` (usability only: the poster and UI must work; the 3D wait is not budgeted): LCP, INP, CLS.
 *
 * Usage (against a production build): pnpm perf:ux http://demo.localhost:3002/configure [4g|slow4g]
 *
 * Home pages (Phase 3): pnpm perf:ux <url> [4g|slow4g] home. Interactive 3D is the platform hero's
 * first 3D frame (`hero:3d-interactive`); a page without the scroll hero (tenant home) has none.
 * INP there: the mobile menu opened and closed twice, and "Skip intro" when present.
 *
 * - LCP / CLS: the browser's own PerformanceObserver entries (largest-contentful-paint, layout-shift).
 * - INP: Event Timing API over a scripted set of real interactions once the 3D view is up (vehicle,
 *   paint, steps, PPF, tint slider keys); worst interaction (fewer than 50 interactions).
 * - Interactive 3D: the `configurator:3d-interactive` mark (first frame with the car; orbiting works).
 */
import { chromium, type Page, type Response } from '@playwright/test';

import { HERO_INTERACTIVE_MARK } from '@/features/marketing/hero/marks';
import { type Locale } from '@/i18n/locales';
import { configuratorMessages } from '@/i18n/messages/configurator';

const url = process.argv[2] ?? '';
if (!url) {
  console.error('Usage: pnpm perf:ux <configure page url>');
  process.exit(1);
}

/** Median of PERF_RUNS runs (default 3; release measurements use 5). */
const RUNS = Math.max(1, Number(process.env.PERF_RUNS ?? 3) || 3);
/**
 * Network profiles. `4g` ("simulated 4G" in PLAN): 9 Mbps both ways, 170 ms RTT (WebPageTest's 4G).
 * `slow4g`: Lighthouse's DevTools ("applied") mobile throttling (~1.5 Mbps, 562.5 ms).
 * `interactive3d: null`: not budgeted on that profile.
 */
const PROFILES = {
  '4g': { latency: 170, downKbps: 9000, upKbps: 9000, interactive3d: 5000 },
  slow4g: { latency: 562.5, downKbps: 1474.56, upKbps: 675, interactive3d: null },
} as const;
const profileName = (process.argv[3] ?? '4g') as keyof typeof PROFILES;
const profile = PROFILES[profileName];
if (!profile) {
  console.error(`Unknown network profile "${profileName}" (${Object.keys(PROFILES).join(', ')})`);
  process.exit(1);
}
const NETWORK = {
  offline: false,
  latency: profile.latency,
  downloadThroughput: (profile.downKbps * 1024) / 8,
  uploadThroughput: (profile.upKbps * 1024) / 8,
};
const CPU_SLOWDOWN = 4;
const HOME = process.argv[4] === 'home';
const MARK = HOME ? HERO_INTERACTIVE_MARK : 'configurator:3d-interactive';
/**
 * `PERF_3D=report` (CI: runners have no GPU, WebGL is software-rendered): interactive 3D is measured
 * and printed but not gated, and a page whose 3D doesn't start within 60 s is still measured.
 */
const REPORT_3D = process.env.PERF_3D === 'report';
const BUDGET = {
  lcp: 2500,
  inp: 200,
  cls: 0.1,
  interactive3d: REPORT_3D ? null : profile.interactive3d,
};

interface Result {
  lcp: number;
  cls: number;
  inp: number;
  interactive3d: number;
}

/** The page's locale (`/ar/…`), so labels are looked up in the right language. */
const LOCALE: Locale = /^\/ar(\/|$)/.test(new URL(url).pathname) ? 'ar' : 'en';

async function interact(page: Page) {
  // Options by value (catalog ids): the same script works in every locale.
  const pick = (name: string, value: string) =>
    page
      .locator(`input[type="radio"][name="${name}"][value="${value}"]`)
      .first()
      .locator('xpath=ancestor::label[1]')
      .click();
  await pick('vehicle', 'suv');
  await page.getByTestId('step-next').click();
  await pick('paint', 'red-solid');
  await pick('paint', 'blue-metallic');
  await page.getByTestId('step-next').click();
  await pick('ppf-package', 'full-front');
  await pick('ppf-finish', 'matte');
  await page.getByTestId('step-next').click();
  await pick('tint-product', 'ceramic');
  await page.getByRole('slider', { name: configuratorMessages[LOCALE].tint.frontSide }).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.getByTestId('step-next').click();
}

/**
 * Fail fast: a measured page must answer 200. An error page (e.g. the database is down) would
 * otherwise be measured as a fast, "passing" page.
 */
function assertOk(response: Response | null, target: string) {
  const status = response?.status() ?? 0;
  if (status !== 200) {
    throw new Error(`${target} returned HTTP ${status}, not 200: nothing was measured.`);
  }
}

async function interactHome(page: Page) {
  const menu = page.locator('summary').first();
  if (await menu.isVisible().catch(() => false)) {
    for (let i = 0; i < 4; i++) {
      await menu.click();
      await page.waitForTimeout(250);
    }
  }
  const skip = page.getByTestId('hero-skip');
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function run(vehicle: string): Promise<Result> {
  const browser = await chromium.launch({
    // The GPU on the Windows measuring machine; elsewhere (CI) Chromium's defaults.
    args:
      process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
        : [],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 1.75,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', NETWORK);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
    await page.addInitScript(() => {
      const w = window as unknown as {
        __ux: { lcp: number; cls: number; events: Map<number, number> };
      };
      w.__ux = { lcp: 0, cls: 0, events: new Map() };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__ux.lcp = e.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!e.hadRecentInput) w.__ux.cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { interactionId: number })[])
          if (e.interactionId)
            w.__ux.events.set(
              e.interactionId,
              Math.max(w.__ux.events.get(e.interactionId) ?? 0, e.duration),
            );
      }).observe({
        type: 'event',
        buffered: true,
        durationThreshold: 16,
      } as PerformanceObserverInit);
    });

    const target = HOME ? url : `${url}${url.includes('?') ? '&' : '?'}v=${vehicle}`;
    assertOk(await page.goto(target), target);
    const has3d = !HOME || (await page.locator('[data-testid="hero-live"]').count()) > 0;
    let interactive3d = Number.NaN;
    if (has3d) {
      const started = await page
        .waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, MARK, {
          timeout: REPORT_3D ? 60_000 : 120_000,
          polling: 100,
        })
        .then(() => true)
        .catch((error: unknown) => {
          if (!REPORT_3D) throw error;
          return false;
        });
      if (started) {
        interactive3d = await page.evaluate(
          (mark) => performance.getEntriesByName(mark)[0]?.startTime ?? Number.NaN,
          MARK,
        );
      }
    } else {
      await page.waitForLoadState('networkidle');
    }
    await (HOME ? interactHome(page) : interact(page));
    await page.waitForTimeout(1000);
    return await page.evaluate((i3d) => {
      const w = window as unknown as {
        __ux: { lcp: number; cls: number; events: Map<number, number> };
      };
      return {
        lcp: w.__ux.lcp,
        cls: w.__ux.cls,
        inp: Math.max(0, ...w.__ux.events.values()),
        interactive3d: i3d,
      };
    }, interactive3d);
  } finally {
    await browser.close();
  }
}

// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- called with at least one run
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const rows: Record<string, string | number>[] = [];
let pass = true;
for (const vehicle of HOME ? ['home'] : ['coupe', 'suv', 'pickup']) {
  const results: Result[] = [];
  for (let i = 0; i < RUNS; i++) results.push(await run(vehicle));
  const m = {
    lcp: median(results.map((r) => r.lcp)),
    inp: median(results.map((r) => r.inp)),
    cls: median(results.map((r) => r.cls)),
    interactive3d: median(results.map((r) => r.interactive3d)),
  };
  const ok =
    m.lcp < BUDGET.lcp &&
    m.inp < BUDGET.inp &&
    m.cls < BUDGET.cls &&
    (BUDGET.interactive3d === null ||
      Number.isNaN(m.interactive3d) ||
      m.interactive3d <= BUDGET.interactive3d);
  pass &&= ok;
  rows.push({
    vehicle,
    'LCP ms': Math.round(m.lcp),
    'INP ms': Math.round(m.inp),
    CLS: +m.cls.toFixed(3),
    'interactive 3D ms': Math.round(m.interactive3d),
    runs: results
      .map((r) => `${Math.round(r.lcp)}/${Math.round(r.inp)}/${Math.round(r.interactive3d)}`)
      .join('  '),
    pass: ok ? 'yes' : 'NO',
  });
}
console.table(rows);
console.log(
  `Budgets: LCP < ${BUDGET.lcp} ms, INP < ${BUDGET.inp} ms, CLS < ${BUDGET.cls}, ` +
    `interactive 3D ${BUDGET.interactive3d === null ? (REPORT_3D ? 'reported only (PERF_3D=report)' : 'not budgeted') : `<= ${BUDGET.interactive3d} ms`}` +
    ` (network ${profileName}, ${CPU_SLOWDOWN}x CPU, median of ${RUNS}). ${pass ? 'All pass.' : 'FAILED.'}`,
);
process.exitCode = pass ? 0 : 1;
