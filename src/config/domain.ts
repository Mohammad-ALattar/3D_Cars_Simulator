import { z } from 'zod';

/**
 * Shared domain IDs and the configuration shape (docs/CATALOG.md §5, PLAN §6.2).
 * String-literal unions are used directly by the UI, 3D engine, DB and email.
 * There is no numeric mapping layer (PLAN §10.3).
 */
export const VEHICLE_IDS = ['coupe', 'suv', 'pickup'] as const;
export const PAINT_FINISHES = ['solid', 'metallic', 'pearl', 'matte'] as const;
export const PPF_PACKAGES = ['none', 'partial-front', 'full-front', 'track', 'full-body'] as const;
export const PPF_ADDONS = [
  'rocker-panels',
  'door-edges',
  'door-cups',
  'rear-bumper-ledge',
  'headlights',
  'taillights',
  'luggage-area',
] as const;
export const PPF_FINISHES = ['gloss', 'matte'] as const;
export const TINT_CLASSES = ['dyed', 'carbon', 'ceramic', 'ir-ceramic'] as const;
/** 80 is a windshield-only shade. `null` (not a member) = no tint on that zone. */
export const VLT_VALUES = [5, 15, 20, 35, 50, 70, 80] as const;
export const TINT_ZONES = [
  'windshield',
  'frontSide',
  'rearSide',
  'rearWindshield',
  'sunroof',
] as const;
export const SERVICE_IDS = [
  'ceramic-coating',
  'windshield-protection',
  'chrome-delete',
  'vinyl-wrap',
] as const;

export const vehicleIdSchema = z.enum(VEHICLE_IDS);
export const paintFinishSchema = z.enum(PAINT_FINISHES);
export const ppfPackageSchema = z.enum(PPF_PACKAGES);
export const ppfAddonSchema = z.enum(PPF_ADDONS);
export const ppfFinishSchema = z.enum(PPF_FINISHES);
export const tintClassSchema = z.enum(TINT_CLASSES);
export const vltSchema = z.union(VLT_VALUES.map((v) => z.literal(v)));
export const serviceIdSchema = z.enum(SERVICE_IDS);

/**
 * Service tier: a duration in whole years, stored as a stable id ("3y"). Labels come from the
 * messages of each language. Labels stored before Phase 4 ("3 years") normalize to the id.
 */
const SERVICE_TIER_ID = /^[1-9]\d?y$/;
export function normalizeServiceTier(raw: string): string | null {
  const t = raw.trim().toLowerCase();
  if (SERVICE_TIER_ID.test(t)) return t;
  const legacy = /^([1-9]\d?)\s*years?$/.exec(t);
  return legacy ? `${legacy[1]}y` : null;
}
/** Years of a tier id ("3y" → 3). */
export const tierYears = (id: string) => Number.parseInt(id, 10);
export const serviceTierSchema = z.string().transform((raw, ctx) => {
  const id = normalizeServiceTier(raw);
  if (id) return id;
  ctx.addIssue({ code: 'custom', message: 'tier_invalid' });
  return z.NEVER;
});

export type VehicleId = z.infer<typeof vehicleIdSchema>;
export type PaintFinish = z.infer<typeof paintFinishSchema>;
export type PpfPackage = z.infer<typeof ppfPackageSchema>;
export type PpfAddon = z.infer<typeof ppfAddonSchema>;
export type PpfFinish = z.infer<typeof ppfFinishSchema>;
export type TintClass = z.infer<typeof tintClassSchema>;
export type Vlt = (typeof VLT_VALUES)[number];
export type TintZone = (typeof TINT_ZONES)[number];
export type ServiceId = z.infer<typeof serviceIdSchema>;

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color, e.g. #1a2b3c')
  .transform((v) => v.toLowerCase());

/** Catalog paint by id, or "Match my car" custom colour. */
export const paintChoiceSchema = z.union([
  z.object({ id: z.string().min(1) }),
  z.object({ custom: z.literal(true), hex: hexColorSchema, finish: paintFinishSchema }),
]);
export type PaintChoice = z.infer<typeof paintChoiceSchema>;

export const configurationSchema = z.object({
  vehicle: vehicleIdSchema,
  paint: paintChoiceSchema,
  ppf: z.object({
    package: ppfPackageSchema,
    finish: ppfFinishSchema,
    addons: z.array(ppfAddonSchema),
  }),
  tint: z.object({
    /** Tenant tint product (→ render class). */
    productId: z.string().min(1).nullable(),
    windshield: vltSchema.nullable(),
    visorStrip: z.boolean(),
    frontSide: vltSchema.nullable(),
    rearSide: vltSchema.nullable(),
    rearWindshield: vltSchema.nullable(),
    sunroof: z.union([vltSchema, z.null(), z.literal('follow-rear')]),
  }),
  services: z.array(z.object({ id: serviceIdSchema, tier: serviceTierSchema.optional() })),
});
export type Configuration = z.infer<typeof configurationSchema>;

export const MEMBERSHIP_ROLES = ['owner', 'staff'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const TENANT_STATUSES = ['active', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const LEAD_STATUSES = ['new', 'contacted', 'booked', 'done', 'lost'] as const;
export const LEAD_SOURCES = ['configurator', 'contact'] as const;
export const LEAD_EVENT_TYPES = ['status_change', 'note'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
/** Access requests (platform site): new → handled (answered) or converted (a tenant was created). */
export const PLATFORM_LEAD_STATUSES = ['new', 'handled', 'converted'] as const;
export type PlatformLeadStatus = (typeof PLATFORM_LEAD_STATUSES)[number];

export const PLATFORM_ROLES = ['super_admin'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];
