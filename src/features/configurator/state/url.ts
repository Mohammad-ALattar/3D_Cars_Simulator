import {
  ppfFinishSchema,
  ppfKitSchema,
  tintFilmSchema,
  vehicleIdSchema,
  vltSchema,
  type Configuration,
  type PpfKit,
  type TintFilm,
  type VehicleId,
} from '@/config/domain';

import { STEPS, type Step } from './store';

/**
 * Configuration <-> URL search params (PLAN §6.1: shareable link, back/forward).
 * Parsing is lenient per field: a bad or unavailable value falls back to the default for that field
 * only, so an old or hand-edited link still opens.
 */

/** What the tenant's catalog offers (ids only). */
export interface CatalogOptions {
  vehicles: readonly VehicleId[];
  ppfKits: readonly PpfKit[];
  paints: readonly string[];
  films: readonly TintFilm[];
}

const KEYS = {
  vehicle: 'v',
  paint: 'paint',
  kit: 'ppf',
  finish: 'finish',
  film: 'film',
  windshield: 'ws',
  frontSide: 'fs',
  rearSide: 'rs',
  rearWindshield: 'rw',
} as const;

const VLT_KEYS = ['windshield', 'frontSide', 'rearSide', 'rearWindshield'] as const;

export function configurationToParams(config: Configuration): URLSearchParams {
  const params = new URLSearchParams();
  params.set(KEYS.vehicle, config.vehicle);
  params.set(KEYS.paint, config.paint);
  params.set(KEYS.kit, config.ppf.kit);
  params.set(KEYS.finish, config.ppf.finish);
  params.set(KEYS.film, config.tint.film);
  for (const zone of VLT_KEYS) params.set(KEYS[zone], String(config.tint[zone]));
  return params;
}

function pick<T>(
  value: string | null,
  parse: (v: string) => T | undefined,
  allowed?: readonly T[],
) {
  if (value === null) return undefined;
  const parsed = parse(value);
  if (parsed === undefined) return undefined;
  return allowed && !allowed.includes(parsed) ? undefined : parsed;
}

const safe =
  <T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }) =>
  (v: unknown): T | undefined => {
    const r = schema.safeParse(v);
    return r.success ? r.data : undefined;
  };

export function configurationFromParams(
  params: URLSearchParams,
  defaults: Configuration,
  catalog: CatalogOptions,
): Configuration {
  const vlt = (key: (typeof VLT_KEYS)[number]) =>
    pick(params.get(KEYS[key]), (v) => safe(vltSchema)(Number(v))) ?? defaults.tint[key];

  return {
    vehicle:
      pick(params.get(KEYS.vehicle), safe(vehicleIdSchema), catalog.vehicles) ?? defaults.vehicle,
    paint: pick(params.get(KEYS.paint), (v) => v, catalog.paints) ?? defaults.paint,
    ppf: {
      kit: pick(params.get(KEYS.kit), safe(ppfKitSchema), catalog.ppfKits) ?? defaults.ppf.kit,
      finish: pick(params.get(KEYS.finish), safe(ppfFinishSchema)) ?? defaults.ppf.finish,
    },
    tint: {
      film: pick(params.get(KEYS.film), safe(tintFilmSchema), catalog.films) ?? defaults.tint.film,
      windshield: vlt('windshield'),
      frontSide: vlt('frontSide'),
      rearSide: vlt('rearSide'),
      rearWindshield: vlt('rearWindshield'),
    },
  };
}

/** Forces every choice into what the catalog offers (first offered option as fallback). */
export function constrainToCatalog(config: Configuration, catalog: CatalogOptions): Configuration {
  const within = <T>(value: T, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value) ? value : (allowed[0] ?? fallback);
  return {
    ...config,
    vehicle: within(config.vehicle, catalog.vehicles, config.vehicle),
    paint: within(config.paint, catalog.paints, config.paint),
    ppf: { ...config.ppf, kit: within(config.ppf.kit, catalog.ppfKits, 'none') },
    tint: { ...config.tint, film: within(config.tint.film, catalog.films, config.tint.film) },
  };
}

export const STEP_KEY = 'step';

export function stepFromParams(params: URLSearchParams, fallback: Step): Step {
  const value = params.get(STEP_KEY);
  return (STEPS as readonly string[]).includes(value ?? '') ? (value as Step) : fallback;
}
