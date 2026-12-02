import { existsSync, readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { CSP_CANARY_HOST, CSP_REPORT_FILE, tenantUrl } from './fixtures';

/**
 * Security headers on every surface (docs/ENGINEERING.md §3). The CSP is report-only until Phase 4
 * step 8; global-teardown.ts fails the run on any violation report (the canary below excepted).
 * HSTS is production-only (tests/unit/csp.test.ts), so it is absent under `next dev`.
 */
const CSP = 'content-security-policy-report-only';
const nonceIn = (csp: string | undefined) => /'nonce-([^']+)'/.exec(csp ?? '')?.[1];
const PAGES = [
  ['platform home', '/'],
  ['platform login', '/login'],
  ['tenant home', tenantUrl('demo')],
  ['configurator', tenantUrl('demo', '/configure')],
] as const;

for (const [name, url] of PAGES) {
  test(`${name}: CSP with a per-request nonce on the server-rendered scripts, and the static headers`, async ({
    page,
  }) => {
    const response = await page.goto(url);
    expect(response?.status()).toBe(200);
    const headers = response?.headers() ?? {};

    const csp = headers[CSP] ?? '';
    const nonce = nonceIn(csp);
    expect(nonce, 'nonce in script-src').toBeTruthy();
    expect(csp).toContain("'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain('report-uri /api/csp-report');

    // Every <script> in the server HTML carries this request's nonce. (Scripts Next adds after
    // hydration have none: 'strict-dynamic' trusts what a nonce'd script loads.)
    const html = (await response?.text()) ?? '';
    const scriptTags = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scriptTags.length).toBeGreaterThan(0);
    for (const tag of scriptTags) expect(tag, tag).toContain(`nonce="${nonce}"`);

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['strict-transport-security']).toBeUndefined();
  });
}

test('every response gets a fresh nonce', async ({ page }) => {
  const first = nonceIn((await page.goto('/'))?.headers()[CSP]);
  const second = nonceIn((await page.goto('/'))?.headers()[CSP]);
  expect(first).toBeTruthy();
  expect(first).not.toBe(second);
});

test('the report endpoint ignores a malformed report and answers 204', async ({ page }) => {
  await page.goto('/');
  const status = await page.evaluate(async () => {
    const res = await fetch('/api/csp-report', {
      method: 'POST',
      headers: { 'content-type': 'application/csp-report' },
      body: JSON.stringify({ unexpected: true }),
    });
    return res.status;
  });
  expect(status).toBe(204);
});

test('violations reach the report file (positive control for the zero-violation check)', async ({
  page,
}) => {
  await page.goto('/');
  // An image from an origin img-src doesn't allow: a deliberate, harmless violation.
  await page.evaluate((host) => {
    const img = document.createElement('img');
    img.src = `https://${host}/canary.png`;
    document.body.append(img);
  }, CSP_CANARY_HOST);
  await expect
    .poll(() => (existsSync(CSP_REPORT_FILE) ? readFileSync(CSP_REPORT_FILE, 'utf8') : ''), {
      timeout: 15_000,
    })
    .toContain(CSP_CANARY_HOST);
});
