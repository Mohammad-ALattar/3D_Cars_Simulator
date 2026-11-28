import {
  type PaintChoice,
  type PaintFinish,
  type TintClass,
  type VehicleId,
  type Vlt,
} from '@/config/domain';

import { type TenantCatalog } from './types';

/** Read helpers over a resolved catalog: what the customer may pick. Pure. */

export const enabledVehicles = (c: TenantCatalog): VehicleId[] =>
  c.vehicles.filter((v) => v.enabled).map((v) => v.id);

export const enabledPaints = (c: TenantCatalog) => c.paints.filter((p) => p.enabled);

export const enabledPackages = (c: TenantCatalog) => c.ppf.packages.filter((p) => p.enabled);

export const enabledAddons = (c: TenantCatalog) => c.ppf.addons.filter((a) => a.enabled);

export const enabledProducts = (c: TenantCatalog) => c.tint.products.filter((p) => p.enabled);

export const enabledServices = (c: TenantCatalog) => c.services.filter((s) => s.enabled);

/** Shades offered for a zone (the windshield has its own clear-film set). */
export const shadesFor = (c: TenantCatalog, zone: 'windshield' | 'other'): Vlt[] =>
  zone === 'windshield' ? c.tint.windshieldShades : c.tint.shades;

/** What the renderer needs for a paint choice: colour + finish (custom colours carry their own). */
export function resolvePaint(
  c: TenantCatalog,
  choice: PaintChoice,
): { hex: string; finish: PaintFinish } {
  if ('custom' in choice) return { hex: choice.hex, finish: choice.finish };
  const paint =
    c.paints.find((p) => p.id === choice.id) ?? c.paints.find((p) => p.id === c.defaultPaintId);
  return paint ? { hex: paint.hex, finish: paint.finish } : { hex: '#f2f2ef', finish: 'solid' };
}

/** Render class of a tint product (`null` product = no film chosen yet → dyed look for any shade). */
export function tintClassOf(c: TenantCatalog, productId: string | null): TintClass {
  return c.tint.products.find((p) => p.id === productId)?.class ?? 'dyed';
}
