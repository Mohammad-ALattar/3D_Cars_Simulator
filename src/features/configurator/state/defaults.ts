import { type Configuration } from '@/config/domain';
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
