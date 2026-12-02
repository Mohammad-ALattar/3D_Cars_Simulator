import { z } from 'zod';

import {
  hexColorSchema,
  paintFinishSchema,
  ppfAddonSchema,
  ppfFinishSchema,
  ppfPackageSchema,
  serviceIdSchema,
  tintClassSchema,
  vehicleIdSchema,
  vltSchema,
} from '@/config/domain';

import { DEFAULT_CATALOG } from './defaults';
import { type TenantCatalog } from './types';

/**
 * Tenant overrides (stored in `catalog.overrides`): only what differs from the platform defaults.
 * Items are matched by id. A known id patches the default item; an unknown id is a tenant-added item
 * and is kept only if it carries every required field. Fixed-enum lists (packages, add-ons,
 * services) can be renamed/disabled but not extended.
 */
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);
const name = z.string().trim().min(1).max(80);
const specs = z
  .array(
    z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(200) }),
  )
  .max(20);

export const catalogOverridesSchema = z.object({
  vehicles: z.array(z.object({ id: vehicleIdSchema, enabled: z.boolean() })).optional(),
  paints: z
    .array(
      z.object({
        id,
        name: name.optional(),
        hex: hexColorSchema.optional(),
        finish: paintFinishSchema.optional(),
        enabled: z.boolean().optional(),
        order: z.number().int().min(0).max(999).optional(),
      }),
    )
    .max(100)
    .optional(),
  allowCustomPaint: z.boolean().optional(),
  defaultPaintId: id.optional(),
  ppf: z
    .object({
      packages: z
        .array(
          z.object({
            id: ppfPackageSchema,
            name: name.optional(),
            enabled: z.boolean().optional(),
            specs: specs.optional(),
          }),
        )
        .optional(),
      addons: z
        .array(
          z.object({ id: ppfAddonSchema, name: name.optional(), enabled: z.boolean().optional() }),
        )
        .optional(),
      finishes: z.array(ppfFinishSchema).min(1).optional(),
    })
    .optional(),
  tint: z
    .object({
      products: z
        .array(
          z.object({
            id,
            name: name.optional(),
            class: tintClassSchema.optional(),
            enabled: z.boolean().optional(),
            specs: specs.optional(),
          }),
        )
        .max(30)
        .optional(),
      shades: z.array(vltSchema).min(1).optional(),
      windshieldShades: z.array(vltSchema).optional(),
      visorStrip: z.boolean().optional(),
      visorStripVlt: vltSchema.optional(),
      legal: z
        .object({
          minVlt: z.partialRecord(
            z.enum(['windshield', 'frontSide', 'rearSide', 'rearWindshield']),
            vltSchema,
          ),
          note: z.string().trim().max(300).optional(),
        })
        .optional(),
    })
    .optional(),
  services: z
    .array(
      z.object({
        id: serviceIdSchema,
        name: name.optional(),
        enabled: z.boolean().optional(),
        tiers: z.array(name).max(10).optional(),
      }),
    )
    .optional(),
});
export type CatalogOverrides = z.infer<typeof catalogOverridesSchema>;

type Patch<T> = { [K in keyof T]?: T[K] | undefined };

/** Patch defaults by id; append complete unknown items when `create` allows it. */
function mergeById<T extends { id: string }>(
  defaults: readonly T[],
  overrides: readonly Patch<T>[] | undefined,
  create?: (o: Patch<T>, index: number) => T | null,
): T[] {
  const result = defaults.map((d) => ({ ...d }));
  for (const o of overrides ?? []) {
    const i = result.findIndex((d) => d.id === o.id);
    const defined = Object.fromEntries(
      Object.entries(o).filter(([, v]) => v !== undefined),
    ) as Partial<T>;
    const existing = i >= 0 ? result[i] : undefined;
    if (existing) result[i] = { ...existing, ...defined };
    else {
      const created = create?.(o, result.length);
      if (created) result.push(created);
    }
  }
  return result;
}

const unique = <T>(values: readonly T[]) => [...new Set(values)];

export function mergeCatalog(
  overrides: CatalogOverrides,
  base: TenantCatalog = DEFAULT_CATALOG,
): TenantCatalog {
  const paints = mergeById(base.paints, overrides.paints, (o, index) =>
    o.id && o.name && o.hex && o.finish
      ? {
          id: o.id,
          name: o.name,
          hex: o.hex,
          finish: o.finish,
          enabled: o.enabled ?? true,
          order: o.order ?? index,
        }
      : null,
  );
  // Tenant-set positions win ties with default positions (moving an item to 0 puts it first).
  const explicitOrder = new Set(
    (overrides.paints ?? []).filter((p) => p.order !== undefined).map((p) => p.id),
  );
  const position = new Map(paints.map((p, i) => [p.id, i]));
  paints.sort(
    (a, b) =>
      a.order - b.order ||
      Number(explicitOrder.has(b.id)) - Number(explicitOrder.has(a.id)) ||
      (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0),
  );

  const enabledPaints = paints.filter((p) => p.enabled);
  const requestedDefault = overrides.defaultPaintId ?? base.defaultPaintId;
  const defaultPaintId = enabledPaints.some((p) => p.id === requestedDefault)
    ? requestedDefault
    : (enabledPaints[0]?.id ?? base.defaultPaintId);

  const products = mergeById(base.tint.products, overrides.tint?.products, (o) =>
    o.id && o.name && o.class
      ? {
          id: o.id,
          name: o.name,
          class: o.class,
          enabled: o.enabled ?? true,
          specs: o.specs ?? [],
        }
      : null,
  );

  return {
    vehicles: mergeById(base.vehicles, overrides.vehicles),
    paints,
    allowCustomPaint: overrides.allowCustomPaint ?? base.allowCustomPaint,
    defaultPaintId,
    ppf: {
      packages: mergeById(base.ppf.packages, overrides.ppf?.packages),
      addons: mergeById(base.ppf.addons, overrides.ppf?.addons),
      finishes: unique(overrides.ppf?.finishes ?? base.ppf.finishes),
    },
    tint: {
      products,
      shades: unique(overrides.tint?.shades ?? base.tint.shades).sort((a, b) => a - b),
      windshieldShades: unique(overrides.tint?.windshieldShades ?? base.tint.windshieldShades).sort(
        (a, b) => a - b,
      ),
      visorStrip: overrides.tint?.visorStrip ?? base.tint.visorStrip,
      visorStripVlt: overrides.tint?.visorStripVlt ?? base.tint.visorStripVlt,
      legal: overrides.tint?.legal ?? base.tint.legal,
    },
    services: mergeById(base.services, overrides.services),
  };
}

/**
 * Stored overrides → resolved catalog. Invalid overrides are logged and ignored (the tenant falls back
 * to platform defaults rather than a broken configurator).
 */
export function resolveCatalog(raw: unknown): TenantCatalog {
  const parsed = catalogOverridesSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    console.error(
      '[catalog] invalid tenant overrides, using defaults',
      parsed.error.issues.slice(0, 3),
    );
    return mergeCatalog({});
  }
  return mergeCatalog(parsed.data);
}
