/* eslint-disable @typescript-eslint/no-non-null-assertion -- timing tuples are fixed-length [duration, input, processing, presentation]; runs have equal lengths */
/**
 * Per-interaction latency on /configure (Event Timing API), to find and fix INP outliers.
 * Mobile profile, 4x CPU, after the 3D view is interactive; median of RUNS per interaction.
 * Each row: total duration and its parts (input delay / processing / presentation delay).
 *
 * Usage (production build): pnpm perf:inp http://demo.localhost:3002/configure
 */
import { chromium, type Page } from '@playwright/test';

const url = process.argv[2] ?? '';
if (!url) {
  console.error('Usage: pnpm perf:inp <configure page url>');
  process.exit(1);
}
const RUNS = 3;
/** PLAN §11 budget; the working target is ~150 ms for margin. */
const INP_BUDGET_MS = 200;

type Step = [label: string, act: (page: Page) => Promise<unknown>];
const radio = (page: Page, name: RegExp | string) =>
  page.getByRole('radio', { name }).first().locator('xpath=ancestor::label[1]').click();
const next = (page: Page) => page.getByTestId('step-next').click();

export const INTERACTIONS: Step[] = [
  ['vehicle: SUV', (p) => radio(p, /SUV/)],
  ['next → paint', next],
  ['paint: red', (p) => radio(p, 'Racing Red, Solid')],
  ['next → ppf', next],
  ['ppf: Full Front', (p) => radio(p, /Full Front/)],
  ['ppf: matte', (p) => radio(p, 'Matte (satin)')],
  ['ppf: None', (p) => radio(p, /No PPF/)],
  ['ppf: Full Front again', (p) => radio(p, /Full Front/)],
  ['next → tint', next],
  ['tint: ceramic', (p) => radio(p, /^Ceramic/)],
  ['next → summary', next],
  ['back → tint', (p) => p.getByRole('button', { name: 'Back' }).click()],
];

interface Timing {
  duration: number;
  input: number;
  processing: number;
  presentation: number;
}

async function measure(): Promise<Timing[]> {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 1.75,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      const w = window as unknown as { __events: Map<number, number[]> };
      w.__events = new Map();
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEventTiming & {
          interactionId: number;
        })[]) {
          if (!e.interactionId) continue;
          const t = [
            e.duration,
            e.processingStart - e.startTime,
            e.processingEnd - e.processingStart,
            e.startTime + e.duration - e.processingEnd,
          ];
          const prev = w.__events.get(e.interactionId);
          if (!prev || t[0]! > prev[0]!) w.__events.set(e.interactionId, t);
        }
      }).observe({
        type: 'event',
        buffered: true,
        durationThreshold: 16,
      } as PerformanceObserverInit);
    });
    await page.goto(`${url}${url.includes('?') ? '&' : '?'}v=coupe`);
    await page.waitForFunction(
      () => performance.getEntriesByName('configurator:3d-interactive').length > 0,
      null,
      { timeout: 120_000 },
    );
    await page.waitForTimeout(1500);
    const out: Timing[] = [];
    for (const [, act] of INTERACTIONS) {
      const before = await page.evaluate(() => [
        ...(window as unknown as { __events: Map<number, number[]> }).__events.keys(),
      ]);
      await act(page);
      await page.waitForTimeout(1200);
      const t = await page.evaluate((seen) => {
        const ev = (window as unknown as { __events: Map<number, number[]> }).__events;
        let worst = [0, 0, 0, 0];
        for (const [id, v] of ev) if (!seen.includes(id) && v[0]! > worst[0]!) worst = v;
        return worst;
      }, before);
      out.push({ duration: t[0]!, input: t[1]!, processing: t[2]!, presentation: t[3]! });
    }
    return out;
  } finally {
    await browser.close();
  }
}

const runs: Timing[][] = [];
for (let i = 0; i < RUNS; i++) runs.push(await measure());
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const rows = INTERACTIONS.map(([label], i) => {
  const pick = (k: keyof Timing) => Math.round(median(runs.map((r) => r[i]![k])));
  return {
    interaction: label,
    'total ms': pick('duration'),
    'input ms': pick('input'),
    'processing ms': pick('processing'),
    'presentation ms': pick('presentation'),
  };
});
console.table(rows);
const inp = Math.max(...rows.map((r) => r['total ms']));
console.log(`INP (worst interaction, median of ${RUNS}): ${inp} ms (budget < ${INP_BUDGET_MS} ms)`);
process.exitCode = inp < INP_BUDGET_MS ? 0 : 1;
