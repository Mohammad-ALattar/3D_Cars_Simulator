'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { tenants, user } from '@/db/schema';
import { LOCALES, type Locale } from '@/i18n/locales';
import { requireUser } from '@/lib/guards';
import { listMembershipsForUser } from '@/lib/tenancy/queries';

import { setAppLocaleCookie } from './cookie';

/**
 * Dashboard language per user (PLAN D6): stored on the user, mirrored in a cookie the proxy reads
 * (it can't query the session on every request).
 */
export async function setAppLocaleAction(raw: unknown): Promise<{ ok: boolean }> {
  const session = await requireUser();
  const locale = z.enum(LOCALES).safeParse(raw);
  if (!locale.success) return { ok: false };
  await db.update(user).set({ locale: locale.data }).where(eq(user.id, session.user.id));
  await setAppLocaleCookie(locale.data);
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}

/**
 * After sign-in: restore this user's language on this browser (their choice, else the default
 * language of their first shop, else nothing: the proxy then negotiates).
 */
export async function syncAppLocaleAction(): Promise<{ ok: boolean }> {
  const session = await requireUser();
  const [row] = await db
    .select({ locale: user.locale })
    .from(user)
    .where(eq(user.id, session.user.id));
  let locale: Locale | null = row?.locale ?? null;
  if (!locale) {
    const [first] = await listMembershipsForUser(session.user.id);
    if (first) {
      const [t] = await db
        .select({ defaultLocale: tenants.defaultLocale })
        .from(tenants)
        .where(eq(tenants.id, first.tenantId));
      locale = t?.defaultLocale ?? null;
    }
  }
  if (locale) await setAppLocaleCookie(locale);
  return { ok: true };
}
