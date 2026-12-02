/* eslint-disable @typescript-eslint/no-non-null-assertion -- frame arrays are non-empty after the measured scroll; the hero element is on the page */
/**
 * Platform hero scroll performance (Phase 3 budgets). Production build only, e.g.
 *   pnpm build && pnpm start -p 3201
 *   pnpm perf:hero-scroll http://localhost:3201/
 * Scrolls the hero for ~6 s (60 wheel steps), tapping "Skip intro" halfway, median of PERF_RUNS runs per setup (default 3).
 * Budgets: fps ≥ 50 (median), no long task > 100 ms, INP < 200 ms. GPU on; CPU throttled by CDP.
 */
import { chromium, devices, type BrowserContextOptions, type Response } from '@playwright/test';

import { HERO_INTERACTIVE_MARK } from '@/features/marketing/hero/marks';

const url = process.argv[2] ?? '';
if (!url) {
  console.error('Usage: pnpm perf:hero-scroll <platform home url>');
  process.exit(1);
}
/** Median of PERF_RUNS runs (default 3; release measurements use 5). */
const RUNS = Math.max(1, Number(process.env.PERF_RUNS ?? 3) || 3);
const BUDGET = { fps: 50, longTaskMs: 100, inp: 200 };

const iphone = (({ viewport, userAgent, isMobile, hasTouch, deviceScaleFactor }) => ({
  viewport,
  userAgent,
  isMobile,
  hasTouch,
  deviceScaleFactor,
}))(devices['iPhone 15 Plus']);
const SETUPS: [string, BrowserContextOptions, number][] = [
  ['desktop 1440x900, no throttle', { viewport: { width: 1440, height: 900 } }, 1],
  ['desktop 1440x900, 4x CPU', { viewport: { width: 1440, height: 900 } }, 4],
  ['iPhone 15 Plus, 4x CPU', iphone, 4],
];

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

interface Result {
  fps: number;
  p95: number;
  jank: number;
  longest: number;
  inp: number;
}

async function run(options: BrowserContextOptions, cpu: number): Promise<Result> {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  try {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    // A plain string: tsx would wrap named functions in a __name() helper the page lacks.
    await page.addInitScript({
      content: `
        window.__perf = { frames: [], long: [], events: new Map(), on: false };
        const loop = (t) => { if (window.__perf.on) window.__perf.frames.push(t); requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) if (window.__perf.on) window.__perf.long.push(e.duration);
        }).observe({ type: 'longtask' });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries())
            if (e.interactionId)
              window.__perf.events.set(e.interactionId, Math.max(window.__perf.events.get(e.interactionId) ?? 0, e.duration));
        }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
      `,
    });
    assertOk(await page.goto(url, { waitUntil: 'load' }), url);
    await page.waitForFunction(
      (mark) => performance.getEntriesByName(mark).length > 0,
      HERO_INTERACTIVE_MARK,
      { timeout: 120_000 },
    );
    await page.waitForTimeout(1500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    const vp = page.viewportSize()!;
    await page.mouse.move(vp.width / 2, vp.height / 2);
    await page.evaluate(
      () => ((window as unknown as { __perf: { on: boolean } }).__perf.on = true),
    );
    const travel = await page.evaluate(
      () =>
        document.querySelector('[data-testid="hero-live"]')!.getBoundingClientRect().height -
        innerHeight,
    );
    const steps = 60;
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, travel / steps);
      await page.waitForTimeout(100);
      if (i === steps / 2) {
        await page
          .getByTestId('hero-skip')
          .click()
          .catch(() => {});
        await page.evaluate(() => window.scrollTo(0, innerHeight * 2));
      }
    }
    return await page.evaluate(() => {
      const p = (
        window as unknown as {
          __perf: { frames: number[]; long: number[]; events: Map<number, number>; on: boolean };
        }
      ).__perf;
      p.on = false;
      const d = p.frames.slice(1).map((t, i) => t - p.frames[i]!);
      d.sort((a, b) => a - b);
      const span = (p.frames.at(-1)! - p.frames[0]!) / 1000;
      return {
        fps: (p.frames.length - 1) / span,
        p95: d[Math.floor(d.length * 0.95)] ?? 0,
        jank: d.filter((x) => x > 33.4).length / Math.max(1, d.length),
        longest: Math.max(0, ...p.long),
        inp: Math.max(0, ...p.events.values()),
      };
    });
  } finally {
    await browser.close();
  }
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
let pass = true;
const rows: Record<string, string | number>[] = [];
for (const [label, options, cpu] of SETUPS) {
  const results: Result[] = [];
  for (let i = 0; i < RUNS; i++) results.push(await run(options, cpu));
  const m = {
    fps: median(results.map((r) => r.fps)),
    p95: median(results.map((r) => r.p95)),
    jank: median(results.map((r) => r.jank)),
    longest: Math.max(...results.map((r) => r.longest)),
    inp: median(results.map((r) => r.inp)),
  };
  const ok = m.fps >= BUDGET.fps && m.longest <= BUDGET.longTaskMs && m.inp < BUDGET.inp;
  pass &&= ok;
  rows.push({
    setup: label,
    fps: +m.fps.toFixed(1),
    'p95 ms': +m.p95.toFixed(1),
    'janky %': +(m.jank * 100).toFixed(1),
    'longest task ms': Math.round(m.longest),
    'INP ms': Math.round(m.inp),
    pass: ok ? 'yes' : 'NO',
  });
}
console.table(rows);
console.log(
  `Budgets: fps >= ${BUDGET.fps}, longest task <= ${BUDGET.longTaskMs} ms (worst of ${RUNS} runs), ` +
    `INP < ${BUDGET.inp} ms. ${pass ? 'All pass.' : 'FAILED.'}`,
);
process.exit(pass ? 0 : 1);
