'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { localizedTextSchema } from '@/i18n/localized';
import { LOCALES } from '@/i18n/locales';

import { vehicleIdSchema } from '@/config/domain';
import { CATALOG_SECTIONS } from '@/features/catalog/edit';
import { updateCatalogItem } from '@/lib/catalog/edit';
import { requireTenant } from '@/lib/guards';
import { can, type DashboardArea } from '@/lib/permissions';
import { ACCEPTED_MIME_TYPES } from '@/lib/storage/limits';
import { brandingInputSchema, updateBranding } from '@/lib/tenants/branding';
import {
  createUploadTicket,
  deleteGalleryImage,
  finalizeGalleryUpload,
  finalizeLogoUpload,
  removeLogo,
  reorderGallery,
  updateGalleryImage,
  type UploadError,
} from '@/lib/uploads/service';

/**
 * Settings actions (branding, catalog, gallery). The tenant always comes from requireTenant(),
 * and the member's role is checked per area (src/lib/permissions: branding/catalog = owners);
 * files never pass through these actions (presigned upload, then finalize: src/lib/uploads).
 * Tenant site pages render per request, so changes show there immediately (no redeploy).
 */

type Fail<C extends string> = { ok: false; code: C };
const SETTINGS = '/dashboard/settings';

const FORBIDDEN = { ok: false, code: 'forbidden' } as const;

/** The signed-in member's tenant, or null when their role may not use `area` (src/lib/permissions). */
async function tenantFor(area: DashboardArea) {
  const { session, tenant } = await requireTenant();
  return can(tenant.role, area) ? { session, tenant } : null;
}

const revalidate = (page: 'branding' | 'catalog' | 'gallery') => {
  revalidatePath(`${SETTINGS}/${page}`);
  revalidatePath('/sites/[tenant]', 'layout');
};

// ─── Branding ────────────────────────────────────────────────────────────────────

export async function updateBrandingAction(
  raw: unknown,
): Promise<{ ok: true } | Fail<'invalid' | 'server' | 'forbidden'>> {
  const ctx = await tenantFor('branding');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  const input = brandingInputSchema.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  const result = await updateBranding(tenant.tenantId, input.data);
  if (!result.ok) return { ok: false, code: 'server' };
  revalidate('branding');
  return { ok: true };
}

// ─── Uploads (logo + gallery) ────────────────────────────────────────────────────

const ticketInput = z.object({
  kind: z.enum(['gallery', 'logo']),
  contentType: z.enum(ACCEPTED_MIME_TYPES),
  size: z.number().int().positive(),
});

export async function requestUploadAction(
  raw: unknown,
): Promise<
  | { ok: true; key: string; url: string; headers: Record<string, string> }
  | Fail<UploadError | 'invalid' | 'forbidden'>
> {
  const input = ticketInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid_type' };
  // A logo is branding (owners); gallery photos are for every member.
  const ctx = await tenantFor(input.data.kind === 'logo' ? 'branding' : 'gallery');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  const ticket = await createUploadTicket(tenant.tenantId, input.data.kind, input.data);
  if (!ticket.ok) return ticket;
  return { ok: true, key: ticket.key, url: ticket.url, headers: ticket.headers };
}

/** A tmp upload key (the service checks it belongs to this tenant, src/lib/storage/keys.ts). */
const uploadKey = z.string().min(1).max(200);

export async function finalizeLogoAction(
  key: unknown,
): Promise<{ ok: true; url: string } | Fail<UploadError | 'forbidden'>> {
  const ctx = await tenantFor('branding');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  const parsed = uploadKey.safeParse(key);
  if (!parsed.success) return { ok: false, code: 'invalid_key' };
  const result = await finalizeLogoUpload(tenant.tenantId, parsed.data);
  if (result.ok) revalidate('branding');
  return result;
}

export async function removeLogoAction(): Promise<{ ok: true } | Fail<'forbidden'>> {
  const ctx = await tenantFor('branding');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  await removeLogo(tenant.tenantId);
  revalidate('branding');
  return { ok: true };
}

const caption = localizedTextSchema(z.string().trim().max(140)).nullable();
const galleryFinalizeInput = z.object({
  key: uploadKey,
  caption: caption.optional(),
  vehicle: vehicleIdSchema.nullable().optional(),
});

export async function finalizeGalleryAction(
  raw: unknown,
): Promise<{ ok: true } | Fail<UploadError | 'forbidden'>> {
  const ctx = await tenantFor('gallery');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  const input = galleryFinalizeInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid_key' };
  const result = await finalizeGalleryUpload(tenant.tenantId, input.data.key, input.data);
  if (!result.ok) return result;
  revalidate('gallery');
  return { ok: true };
}

export async function deleteGalleryImageAction(id: unknown): Promise<{ ok: boolean }> {
  const ctx = await tenantFor('gallery');
  if (!ctx) return { ok: false };
  const { tenant } = ctx;
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { ok: false };
  const result = await deleteGalleryImage(tenant.tenantId, parsed.data);
  revalidate('gallery');
  return result;
}

export async function reorderGalleryAction(ids: unknown): Promise<{ ok: boolean }> {
  const ctx = await tenantFor('gallery');
  if (!ctx) return { ok: false };
  const { tenant } = ctx;
  const parsed = z.array(z.uuid()).max(100).safeParse(ids);
  if (!parsed.success) return { ok: false };
  const result = await reorderGallery(tenant.tenantId, parsed.data);
  revalidate('gallery');
  return result;
}

export async function updateGalleryImageAction(raw: unknown): Promise<{ ok: boolean }> {
  const ctx = await tenantFor('gallery');
  if (!ctx) return { ok: false };
  const { tenant } = ctx;
  const parsed = z
    .object({ id: z.uuid(), caption, vehicle: vehicleIdSchema.nullable() })
    .safeParse(raw);
  if (!parsed.success) return { ok: false };
  const result = await updateGalleryImage(tenant.tenantId, parsed.data.id, parsed.data);
  revalidate('gallery');
  return result;
}

// ─── Catalog ─────────────────────────────────────────────────────────────────────

const specInput = z
  .array(
    z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) }),
  )
  .max(20);
const catalogInput = z.object({
  section: z.enum(CATALOG_SECTIONS),
  id: z.string().min(1).max(48),
  patch: z.object({ enabled: z.boolean().optional(), specs: specInput.optional() }).nullable(),
  /** The language the specs were edited in (default: the shop's default language). */
  locale: z.enum(LOCALES).optional(),
});

export async function updateCatalogItemAction(
  raw: unknown,
): Promise<{ ok: true } | Fail<'invalid' | 'unknown_item' | 'last_item' | 'server' | 'forbidden'>> {
  const ctx = await tenantFor('catalog');
  if (!ctx) return FORBIDDEN;
  const { tenant } = ctx;
  const input = catalogInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  try {
    const result = await updateCatalogItem(
      tenant.tenantId,
      input.data.section,
      input.data.id,
      input.data.patch,
      input.data.locale,
    );
    if (!result.ok) return result;
    revalidate('catalog');
    return { ok: true };
  } catch (error) {
    console.error('[catalog] update failed', error);
    return { ok: false, code: 'server' };
  }
}
