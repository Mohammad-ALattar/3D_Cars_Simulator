import { describe, expect, it } from 'vitest';

import { type Configuration } from '@/config/domain';
import {
  configurationFromParams,
  configurationToParams,
  constrainToCatalog,
  type CatalogOptions,
} from '@/features/configurator/state/url';

const catalog: CatalogOptions = {
  vehicles: ['coupe', 'suv', 'pickup'],
  ppfKits: ['none', 'partial-front', 'full-front', 'full-car'],
  paints: ['white', 'black', 'red'],
  films: ['standard', 'ceramic'],
};

const defaults: Configuration = {
  vehicle: 'coupe',
  paint: 'white',
  ppf: { kit: 'none', finish: 'gloss' },
  tint: { film: 'standard', windshield: 100, frontSide: 100, rearSide: 100, rearWindshield: 100 },
};

const full: Configuration = {
  vehicle: 'suv',
  paint: 'red',
  ppf: { kit: 'full-front', finish: 'matte' },
  tint: { film: 'ceramic', windshield: 70, frontSide: 35, rearSide: 20, rearWindshield: 5 },
};

describe('configurator URL state', () => {
  it('round-trips a full configuration', () => {
    const params = configurationToParams(full);
    expect(params.toString()).toBe(
      'v=suv&paint=red&ppf=full-front&finish=matte&film=ceramic&ws=70&fs=35&rs=20&rw=5',
    );
    expect(configurationFromParams(params, defaults, catalog)).toEqual(full);
  });

  it('uses defaults for missing params', () => {
    expect(configurationFromParams(new URLSearchParams(''), defaults, catalog)).toEqual(defaults);
    expect(configurationFromParams(new URLSearchParams('v=pickup'), defaults, catalog)).toEqual({
      ...defaults,
      vehicle: 'pickup',
    });
  });

  it('ignores invalid values field by field instead of rejecting the whole URL', () => {
    const params = new URLSearchParams('v=tank&paint=red&ppf=everything&ws=42&fs=20&film=<script>');
    expect(configurationFromParams(params, defaults, catalog)).toEqual({
      ...defaults,
      paint: 'red',
      tint: { ...defaults.tint, frontSide: 20 },
    });
  });

  it('drops values the tenant catalog does not offer', () => {
    const params = new URLSearchParams('paint=green&film=air-ceramic-i3&ppf=full-car');
    const limited = { ...catalog, ppfKits: ['none', 'partial-front'] as CatalogOptions['ppfKits'] };
    expect(configurationFromParams(params, defaults, limited)).toEqual(defaults);
  });
});

describe('constrainToCatalog', () => {
  it('replaces unavailable choices with the first offered one', () => {
    const narrow: CatalogOptions = {
      vehicles: ['pickup'],
      ppfKits: ['none'],
      paints: ['black'],
      films: ['ceramic'],
    };
    expect(constrainToCatalog(full, narrow)).toEqual({
      ...full,
      vehicle: 'pickup',
      paint: 'black',
      ppf: { kit: 'none', finish: 'matte' },
      tint: { ...full.tint, film: 'ceramic' },
    });
  });
});
