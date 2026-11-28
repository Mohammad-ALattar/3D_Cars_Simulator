import { type Configuration } from '@/config/domain';

import { type CatalogOptions } from './url';

/** Starting configuration for a tenant: first offered option of each kind, no PPF, no tint. */
export function defaultConfiguration(catalog: CatalogOptions): Configuration | null {
  const vehicle = catalog.vehicles[0];
  const paint = catalog.paints[0];
  const film = catalog.films[0];
  if (!vehicle || !paint || !film) return null; // catalog not set up: nothing to configure
  return {
    vehicle,
    paint,
    ppf: { kit: 'none', finish: 'gloss' },
    tint: { film, windshield: 100, frontSide: 100, rearSide: 100, rearWindshield: 100 },
  };
}
