import { z } from 'zod';

/**
 * Shared domain IDs (PLAN §6.2). String-literal unions are used directly by the UI, 3D engine,
 * DB and email. There is no numeric mapping layer (PLAN §10.3).
 */
export const VEHICLE_IDS = ['coupe', 'suv', 'pickup'] as const;
export const PPF_KITS = ['none', 'partial-front', 'full-front', 'full-car'] as const;
export const PPF_FINISHES = ['gloss', 'matte'] as const;
export const TINT_FILMS = ['standard', 'ceramic', 'ceramic-i3', 'air-ceramic-i3'] as const;
export const VLT_VALUES = [5, 20, 35, 50, 70, 100] as const;

export const vehicleIdSchema = z.enum(VEHICLE_IDS);
export const ppfKitSchema = z.enum(PPF_KITS);
export const ppfFinishSchema = z.enum(PPF_FINISHES);
export const tintFilmSchema = z.enum(TINT_FILMS);
export const vltSchema = z.union(VLT_VALUES.map((v) => z.literal(v)));

export type VehicleId = z.infer<typeof vehicleIdSchema>;
export type PpfKit = z.infer<typeof ppfKitSchema>;
export type PpfFinish = z.infer<typeof ppfFinishSchema>;
export type TintFilm = z.infer<typeof tintFilmSchema>;
export type Vlt = (typeof VLT_VALUES)[number];

export const configurationSchema = z.object({
  vehicle: vehicleIdSchema,
  paint: z.string().min(1),
  ppf: z.object({ kit: ppfKitSchema, finish: ppfFinishSchema }),
  tint: z.object({
    film: tintFilmSchema,
    windshield: vltSchema,
    frontSide: vltSchema,
    rearSide: vltSchema,
    rearWindshield: vltSchema,
  }),
});
export type Configuration = z.infer<typeof configurationSchema>;

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex color, e.g. #1a2b3c');

export const paintSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  hex: hexColorSchema,
});
export type Paint = z.infer<typeof paintSchema>;

export const filmSchema = z.object({
  id: tintFilmSchema,
  enabled: z.boolean(),
  name: z.string().min(1),
  subtitle: z.string(),
  specs: z.array(z.object({ label: z.string().min(1), value: z.string().min(1) })),
});
export type Film = z.infer<typeof filmSchema>;

export const MEMBERSHIP_ROLES = ['owner', 'staff'] as const;
export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const TENANT_STATUSES = ['active', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const LEAD_STATUSES = ['new', 'contacted', 'booked', 'done', 'lost'] as const;
export const LEAD_SOURCES = ['configurator', 'contact'] as const;
export const LEAD_EVENT_TYPES = ['status_change', 'note'] as const;

export const PLATFORM_ROLES = ['super_admin'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];
