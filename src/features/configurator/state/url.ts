import {
  paintFinishSchema,
  ppfAddonSchema,
  ppfFinishSchema,
  ppfPackageSchema,
  normalizeServiceTier,
  serviceIdSchema,
  vehicleIdSchema,
  vltSchema,
  type Configuration,
  type PaintChoice,
  type Vlt,
} from '@/config/domain';
import {
  enabledAddons,
  enabledPackages,
  enabledPaints,
  enabledProducts,
  enabledServices,
  enabledVehicles,
} from '@/features/catalog/selectors';
import { type TenantCatalog } from '@/features/catalog/types';

import { STEPS, type Step } from './store';

/**
 * Configuration <-> URL search params (PLAN §6.1: shareable link, back/forward).
 * Every field is checked against what the tenant's catalog offers. Parsing is lenient per field: a bad
 * or unavailable value falls back to the default for that field only, so old links still open.
 *
 *   v=suv&paint=red-solid&ppf=full-front&pf=matte&pa=door-edges,headlights
 *   &tp=ceramic&ws=70&vs=1&fs=35&rs=20&rw=20&sr=follow&svc=ceramic-coating:3%20years
 *   custom paint: paint=custom&hex=1f6feb&pfin=metallic
 */
const K = {
  vehicle: 'v',
  paint: 'paint',
  hex: 'hex',
  paintFinish: 'pfin',
  ppf: 'ppf',
  ppfFinish: 'pf',
  addons: 'pa',
  product: 'tp',
  windshield: 'ws',
  visor: 'vs',
  frontSide: 'fs',
  rearSide: 'rs',
  rearWindshield: 'rw',
  sunroof: 'sr',
  services: 'svc',
} as const;

export const STEP_KEY = 'step';
const NONE = 'none';
const FOLLOW = 'follow';

const vltParam = (v: Vlt | null) => (v === null ? NONE : String(v));

export function configurationToParams(c: Configuration): URLSearchParams {
  const p = new URLSearchParams();
  p.set(K.vehicle, c.vehicle);
  if ('custom' in c.paint) {
    p.set(K.paint, 'custom');
    p.set(K.hex, c.paint.hex.slice(1));
    p.set(K.paintFinish, c.paint.finish);
  } else p.set(K.paint, c.paint.id);
  p.set(K.ppf, c.ppf.package);
  p.set(K.ppfFinish, c.ppf.finish);
  if (c.ppf.addons.length) p.set(K.addons, c.ppf.addons.join(','));
  p.set(K.product, c.tint.productId ?? NONE);
  p.set(K.windshield, vltParam(c.tint.windshield));
  if (c.tint.visorStrip) p.set(K.visor, '1');
  p.set(K.frontSide, vltParam(c.tint.frontSide));
  p.set(K.rearSide, vltParam(c.tint.rearSide));
  p.set(K.rearWindshield, vltParam(c.tint.rearWindshield));
  p.set(K.sunroof, c.tint.sunroof === 'follow-rear' ? FOLLOW : vltParam(c.tint.sunroof));
  if (c.services.length)
    p.set(K.services, c.services.map((s) => (s.tier ? `${s.id}:${s.tier}` : s.id)).join(','));
  return p;
}

const parse =
  <T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }) =>
  (v: unknown): T | undefined => {
    const r = schema.safeParse(v);
    return r.success ? r.data : undefined;
  };

/** `none` → null, an offered shade → it, anything else → undefined (use default). */
function vltFrom(value: string | null, offered: readonly Vlt[]): Vlt | null | undefined {
  if (value === null) return undefined;
  if (value === NONE) return null;
  const vlt = parse(vltSchema)(Number(value));
  return vlt !== undefined && offered.includes(vlt) ? vlt : undefined;
}

/** Only `undefined` (absent/invalid) falls back; an explicit `null` ("no tint") is kept. */
const orDefault = <T>(value: T | undefined, fallback: T): T =>
  value === undefined ? fallback : value;

function paintFrom(p: URLSearchParams, catalog: TenantCatalog): PaintChoice | undefined {
  const value = p.get(K.paint);
  if (value === 'custom') {
    if (!catalog.allowCustomPaint) return undefined;
    const rawHex = p.get(K.hex) ?? '';
    const hex = /^[0-9a-fA-F]{6}$/.test(rawHex) ? `#${rawHex.toLowerCase()}` : undefined;
    const finish = parse(paintFinishSchema)(p.get(K.paintFinish));
    return hex && finish ? { custom: true, hex, finish } : undefined;
  }
  return value !== null && enabledPaints(catalog).some((x) => x.id === value)
    ? { id: value }
    : undefined;
}

function listFrom<T>(value: string | null, item: (raw: string) => T | undefined): T[] | undefined {
  if (value === null) return undefined;
  const items = value
    .split(',')
    .map(item)
    .filter((x): x is T => x !== undefined);
  return items;
}

export function configurationFromParams(
  p: URLSearchParams,
  defaults: Configuration,
  catalog: TenantCatalog,
): Configuration {
  const vehicles = enabledVehicles(catalog);
  const packages = enabledPackages(catalog).map((x) => x.id);
  const addons = enabledAddons(catalog).map((x) => x.id);
  const products = enabledProducts(catalog).map((x) => x.id);
  const services = enabledServices(catalog);
  const { shades, windshieldShades } = catalog.tint;

  const vehicle = parse(vehicleIdSchema)(p.get(K.vehicle));
  const pkg = parse(ppfPackageSchema)(p.get(K.ppf));
  const ppfFinish = parse(ppfFinishSchema)(p.get(K.ppfFinish));
  const product = p.get(K.product);
  const sunroof = p.get(K.sunroof);

  return {
    vehicle: vehicle && vehicles.includes(vehicle) ? vehicle : defaults.vehicle,
    paint: paintFrom(p, catalog) ?? defaults.paint,
    ppf: {
      package: pkg && packages.includes(pkg) ? pkg : defaults.ppf.package,
      finish:
        ppfFinish && catalog.ppf.finishes.includes(ppfFinish) ? ppfFinish : defaults.ppf.finish,
      addons:
        listFrom(p.get(K.addons), (raw) => {
          const a = parse(ppfAddonSchema)(raw);
          return a && addons.includes(a) ? a : undefined;
        })?.filter((a, i, all) => all.indexOf(a) === i) ?? defaults.ppf.addons,
    },
    tint: {
      productId:
        product === NONE
          ? null
          : product !== null && products.includes(product)
            ? product
            : defaults.tint.productId,
      windshield: orDefault(
        vltFrom(p.get(K.windshield), windshieldShades),
        defaults.tint.windshield,
      ),
      visorStrip: catalog.tint.visorStrip ? p.get(K.visor) === '1' : false,
      frontSide: orDefault(vltFrom(p.get(K.frontSide), shades), defaults.tint.frontSide),
      rearSide: orDefault(vltFrom(p.get(K.rearSide), shades), defaults.tint.rearSide),
      rearWindshield: orDefault(
        vltFrom(p.get(K.rearWindshield), shades),
        defaults.tint.rearWindshield,
      ),
      sunroof:
        sunroof === FOLLOW
          ? 'follow-rear'
          : orDefault(vltFrom(sunroof, shades), defaults.tint.sunroof),
    },
    services:
      listFrom(p.get(K.services), (raw) => {
        const [rawId, ...tierParts] = raw.split(':');
        const id = parse(serviceIdSchema)(rawId);
        const offered = services.find((s) => s.id === id);
        if (!id || !offered) return undefined;
        // Links from before Phase 4 carry the label ("3 years"); it maps to the id.
        const tier = normalizeServiceTier(tierParts.join(':'));
        return tier && offered.tiers?.includes(tier) ? { id, tier } : { id };
      })?.filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i) ?? defaults.services,
  };
}

/**
 * 'success' is never restored from a URL: a reload or shared link must not claim a request was sent.
 * Such a link lands on the summary of the same build instead.
 */
export function stepFromParams(params: URLSearchParams, fallback: Step): Step {
  const value = params.get(STEP_KEY);
  if (value === 'success') return 'summary';
  return (STEPS as readonly string[]).includes(value ?? '') ? (value as Step) : fallback;
}
