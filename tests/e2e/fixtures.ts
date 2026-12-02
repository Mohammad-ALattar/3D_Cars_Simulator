import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { expect, type Page } from '@playwright/test';

import { isLocale } from '@/i18n/locales';
import { authMessages } from '@/i18n/messages/auth';

export const E2E_ADMIN = { email: 'e2e-admin@example.com', password: 'e2e-admin-password-1' };
/** Owner of the "e2e-leads" fixture tenant (tests/e2e/seed-fixtures.ts). */
export const E2E_OWNER = { email: 'e2e-owner@example.com', password: 'e2e-owner-password-1' };
/** Owner of the "e2e-flow" fixture tenant (Phase 3 acceptance, tests/e2e/full-flow.spec.ts). */
export const E2E_FLOW_OWNER = { email: 'e2e-flow@example.com', password: 'e2e-flow-password-1' };
/** Shared designs of the "e2e-gallery" fixture tenant (22-character ids): fresh, and 100 days old. */
export const E2E_SHARE = { fresh: 'e2eGalleryShare0000001', expired: 'e2eExpiredShare0000001' };
/** WhatsApp number of the "e2e-wa" fixture tenant (E.164). */
export const E2E_WHATSAPP = '+962790000123';
export const E2E_PORT = Number(process.env.E2E_PORT ?? 4317);
/** Reserved .test TLD, mapped to 127.0.0.1 by Chromium (playwright.config.ts). */
export const E2E_HOST = 'platform.test';

/** CSP violation reports from the dev server (CSP_REPORT_FILE); global-teardown.ts fails on any. */
export const CSP_REPORT_FILE = path.resolve('.csp-reports', 'e2e.ndjson');
/** The deliberate violation of security-headers.spec.ts; global-teardown.ts ignores it. */
export const CSP_CANARY_HOST = 'csp-canary.invalid';
export const ROOT = `${E2E_HOST}:${E2E_PORT}`;
export const tenantUrl = (slug: string, pathname = '/') => `http://${slug}.${ROOT}${pathname}`;

const MAIL_DIR = path.join(process.cwd(), '.mail');

interface StoredMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  sentAt: string;
}

/** Polls .mail/ (dev transport) for the newest email to `to` sent after `since`. */
export async function waitForEmail(
  to: string,
  since: Date,
  timeoutMs = 15_000,
): Promise<StoredMail> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const files = await readdir(MAIL_DIR).catch(() => [] as string[]);
    const mails = await Promise.all(
      files
        .filter((f) => f.endsWith('.json'))
        .map(async (f) => JSON.parse(await readFile(path.join(MAIL_DIR, f), 'utf8')) as StoredMail),
    );
    const match = mails
      .filter((m) => m.to === to && new Date(m.sentAt) >= since)
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt))[0];
    if (match) return match;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email to ${to} within ${timeoutMs}ms`);
}

export function extractInviteLink(mail: StoredMail): string {
  const match = mail.text.match(/https?:\/\/\S+\/invite\/[A-Za-z0-9_-]{43}/);
  if (!match) throw new Error('No invite link in email');
  return match[0];
}

/** Signs in through the form, in whatever language the sign-in page is shown. */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  const lang = await page.evaluate(() => document.documentElement.lang);
  const copy = authMessages[isLocale(lang) ? lang : 'en'];
  await page.getByLabel(copy.email).fill(email);
  await page.getByLabel(copy.password).fill(password);
  await page.getByRole('button', { name: copy.submit }).click();
}

export async function expectNotFound(page: Page, url: string) {
  const response = await page.goto(url);
  expect(response?.status(), url).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
}

export const uniqueSuffix = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Super admin: create a tenant through the UI; leaves the page on the tenant detail page. */
export async function createTenantAsAdmin(admin: Page, name: string, slug: string) {
  await admin.goto('/admin/tenants/new');
  await admin.getByLabel('Shop name').fill(name);
  await admin.getByLabel('Subdomain').fill(slug);
  await admin.getByLabel('Notification email').fill(`leads-${slug}@example.com`);
  await admin.getByRole('button', { name: 'Create tenant' }).click();
  await expect(admin.getByRole('heading', { level: 1, name })).toBeVisible();
  return admin.url();
}

/** Super admin, on a tenant detail page: invite an owner and return the emailed invite link. */
export async function inviteOwnerAsAdmin(admin: Page, email: string): Promise<string> {
  const sentAfter = new Date(Date.now() - 1000);
  await admin.getByLabel('Owner email').fill(email);
  await admin.getByRole('button', { name: 'Send invitation' }).click();
  await expect(admin.getByRole('status')).toHaveText(`Invitation sent to ${email}.`);
  return extractInviteLink(await waitForEmail(email, sentAfter));
}
