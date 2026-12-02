/**
 * Object keys (pure, unit-tested). Every key carries its tenant:
 *   tmp/{tenantId}/{uuid}                          browser upload, before server validation
 *   tenants/{tenantId}/gallery/{uuid}-{1600|400}.webp
 *   tenants/{tenantId}/logo/{uuid}.webp
 *   tenants/{tenantId}/designs/{shareId}.webp      shared-design snapshot (1200x630)
 * Uploads start under the top-level `tmp/` prefix because R2 lifecycle rules match by prefix:
 * one rule ("delete after 1 day", prefix `tmp/`) cleans uploads whose finalize never ran.
 */

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** A share id: 16 random bytes, base64url (src/lib/shares/id.ts). */
const SHARE_ID = '[A-Za-z0-9_-]{22}';
const TMP_PATTERN = new RegExp(`^tmp/(${UUID})/${UUID}$`);
const OBJECT_PATTERN = new RegExp(
  `^tenants/(${UUID})/(gallery/${UUID}-(1600|400)[.]webp|logo/${UUID}[.]webp|designs/${SHARE_ID}[.]webp)$`,
);

export const tmpKey = (tenantId: string, id: string) => `tmp/${tenantId}/${id}`;
export const galleryKeys = (tenantId: string, id: string) => ({
  large: `tenants/${tenantId}/gallery/${id}-1600.webp`,
  thumb: `tenants/${tenantId}/gallery/${id}-400.webp`,
});
export const logoKey = (tenantId: string, id: string) => `tenants/${tenantId}/logo/${id}.webp`;
export const designKey = (tenantId: string, shareId: string) =>
  `tenants/${tenantId}/designs/${shareId}.webp`;

export const isTmpKey = (key: string) => TMP_PATTERN.test(key);
export const isValidKey = (key: string) => TMP_PATTERN.test(key) || OBJECT_PATTERN.test(key);

/** The tenant that owns `key`, or null for anything that is not one of our keys. */
export function tenantOfKey(key: string): string | null {
  return TMP_PATTERN.exec(key)?.[1] ?? OBJECT_PATTERN.exec(key)?.[1] ?? null;
}

/** True only for a tmp/ key of this tenant (finalize never touches another tenant's upload). */
export function isTenantTmpKey(key: string, tenantId: string): boolean {
  return TMP_PATTERN.test(key) && tenantOfKey(key) === tenantId;
}
