import { type Configuration } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { enabledPaints, enabledProducts, enabledVehicles } from '@/features/catalog/selectors';
import { type TenantCatalog } from '@/features/catalog/types';

/**
 * Starting configuration for a tenant: first offered vehicle, the tenant's default paint, no PPF,
 * no tint (with the first offered film pre-selected), sunroof following the rear windows.
 * `null` when the catalog offers nothing to configure.
 */
export function defaultConfiguration(catalog: TenantCatalog): Configuration | null {
  const vehicle = enabledVehicles(catalog)[0];
  const paintOk = enabledPaints(catalog).some((p) => p.id === catalog.defaultPaintId);
  if (!vehicle || !paintOk) return null;
  return {
    vehicle,
    paint: { id: catalog.defaultPaintId },
    ppf: { package: 'none', finish: catalog.ppf.finishes[0] ?? 'gloss', addons: [] },
    tint: {
      productId: enabledProducts(catalog)[0]?.id ?? null,
      windshield: null,
      visorStrip: false,
      frontSide: null,
      rearSide: null,
      rearWindshield: null,
      sunroof: 'follow-rear',
    },
    services: [],
  };
}

/**
 * The default configuration of the platform's default catalog. That catalog always enables a vehicle,
 * a paint and a tint product, so this is never null (checked at module load).
 */
export const DEFAULT_CONFIGURATION: Configuration = (() => {
  const configuration = defaultConfiguration(DEFAULT_CATALOG);
  if (!configuration) throw new Error('DEFAULT_CATALOG yields no default configuration');
  return configuration;
})();
