'use server';

import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { configurationSchema } from '@/config/domain';
import { db } from '@/db';
import { tenants } from '@/db/schema';
import { getLocale } from '@/i18n/server';
import { resolveBuild } from '@/lib/leads/create';
import { limitRequest, requestClientIp } from '@/lib/rate-limit';
import { UPLOAD_LIMITS } from '@/lib/storage/limits';
import { TENANT_HEADER } from '@/lib/tenancy/routing';
import { createUploadTicket } from '@/lib/uploads/service';

import { shareUrl } from './url';
import { insertShare, newShareId, takeSnapshot } from './service';

/**
 * Public actions for shared designs (PLAN D15). The tenant comes from the proxy-set host header,
 * never from the payload. Each has its own rate limit: snapshot uploads (10/h) and shares (20/h).
 */

const ticketInput = z.object({
  /** Exact byte size of the WebP; the presigned PUT is signed for exactly this length. */
  size: z.number().int().min(1).max(UPLOAD_LIMITS.design.maxBytes),
});

export type DesignUploadResult =
  | { ok: true; key: string; url: string; headers: Record<string, string> }
  | { ok: false; code: 'invalid' | 'unavailable' | 'rate_limited' | 'server' };

async function activeTenant() {
  const slug = (await headers()).get(TENANT_HEADER);
  if (!slug) return null;
  const [tenant] = await db
    .select({ id: tenants.id, slug: tenants.slug, status: tenants.status })
    .from(tenants)
    .where(eq(tenants.slug, slug));
  return tenant?.status === 'active' ? tenant : null;
}

export async function requestDesignUploadAction(raw: unknown): Promise<DesignUploadResult> {
  const input = ticketInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  const tenant = await activeTenant();
  if (!tenant) return { ok: false, code: 'unavailable' };
  const ip = await requestClientIp();
  if (!(await limitRequest('designUpload', tenant.slug, ip)).ok) {
    return { ok: false, code: 'rate_limited' };
  }
  try {
    const ticket = await createUploadTicket(tenant.id, 'design', {
      contentType: 'image/webp',
      size: input.data.size,
    });
    if (!ticket.ok) return { ok: false, code: 'invalid' };
    return { ok: true, key: ticket.key, url: ticket.url, headers: ticket.headers };
  } catch (error) {
    console.error('[shares] upload ticket failed', error);
    return { ok: false, code: 'server' };
  }
}

const shareInput = z.object({
  configuration: configurationSchema,
  /** tmp/ key of the uploaded snapshot; null when the browser could not capture one. */
  snapshotKey: z.string().max(200).nullable(),
});

export type CreateShareResult =
  | { ok: true; url: string }
  | { ok: false; code: 'invalid' | 'unavailable' | 'rate_limited' | 'server' };

export async function createShareAction(raw: unknown): Promise<CreateShareResult> {
  const input = shareInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  const slug = (await headers()).get(TENANT_HEADER);
  if (!slug) return { ok: false, code: 'unavailable' };
  const ip = await requestClientIp();
  if (!(await limitRequest('share', slug, ip)).ok) return { ok: false, code: 'rate_limited' };

  try {
    const build = await resolveBuild(slug, input.data.configuration);
    if (!build.ok) return build;
    const id = newShareId();
    let snapshotKey: string | null = null;
    if (input.data.snapshotKey) {
      const snapshot = await takeSnapshot(build.tenant.id, input.data.snapshotKey, id);
      // A snapshot that is not exactly what the configurator captures is refused, not resized.
      if (!snapshot.ok) return { ok: false, code: 'invalid' };
      snapshotKey = snapshot.key;
    }
    const locale = await getLocale();
    await insertShare({
      id,
      tenantId: build.tenant.id,
      configuration: input.data.configuration,
      summaryByLocale: build.summaryByLocale,
      locale: build.tenant.enabledLocales.includes(locale) ? locale : build.tenant.defaultLocale,
      snapshotKey,
      leadId: null,
    });
    return { ok: true, url: await shareUrl(build.tenant, locale, id) };
  } catch (error) {
    console.error('[shares] create failed', error);
    return { ok: false, code: 'server' };
  }
}
