import {
  type PaintFinish,
  type PpfAddon,
  type PpfFinish,
  type PpfPackage,
  type ServiceId,
  type TintClass,
  type VehicleId,
  type Vlt,
} from '@/config/domain';

/** Resolved tenant catalog (docs/CATALOG.md §5): platform defaults merged with tenant overrides. */
export interface Spec {
  label: string;
  value: string;
}

export interface CatalogPaint {
  id: string;
  name: string;
  hex: string;
  finish: PaintFinish;
  enabled: boolean;
  order: number;
}

export interface TintProduct {
  id: string;
  name: string;
  class: TintClass;
  enabled: boolean;
  specs: Spec[];
}

export type LegalZone = 'windshield' | 'frontSide' | 'rearSide' | 'rearWindshield';

export interface TenantCatalog {
  /** Not in CATALOG.md §5: kept from PLAN §5 (Settings → Catalog: enable/disable vehicles). */
  vehicles: { id: VehicleId; enabled: boolean }[];
  paints: CatalogPaint[];
  allowCustomPaint: boolean;
  defaultPaintId: string;
  ppf: {
    packages: { id: PpfPackage; name: string; enabled: boolean; specs: Spec[] }[];
    addons: { id: PpfAddon; name: string; enabled: boolean }[];
    finishes: PpfFinish[];
  };
  tint: {
    products: TintProduct[];
    shades: Vlt[];
    windshieldShades: Vlt[];
    visorStrip: boolean;
    /** Shade of the windshield visor strip when chosen. */
    visorStripVlt: Vlt;
    legal: { minVlt: Partial<Record<LegalZone, Vlt>>; note?: string };
  };
  services: { id: ServiceId; name: string; enabled: boolean; tiers?: string[] }[];
}
