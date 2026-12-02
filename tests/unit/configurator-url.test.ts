import { describe, expect, it } from 'vitest';

import { type Configuration } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { mergeCatalog } from '@/features/catalog/overrides';
import { defaultConfiguration } from '@/features/configurator/state/defaults';
import {
  configurationFromParams,
  configurationToParams,
  stepFromParams,
} from '@/features/configurator/state/url';

const catalog = DEFAULT_CATALOG;
const defaults = defaultConfiguration(catalog)!;

const full: Configuration = {
  vehicle: 'suv',
  paint: { id: 'red-solid' },
  ppf: { package: 'full-front', finish: 'matte', addons: ['door-edges', 'headlights'] },
  tint: {
    productId: 'ceramic',
    windshield: 70,
    visorStrip: true,
    frontSide: 35,
    rearSide: 20,
    rearWindshield: 20,
    sunroof: 'follow-rear',
  },
  services: [{ id: 'ceramic-coating', tier: '3y' }, { id: 'chrome-delete' }],
};

describe('defaultConfiguration', () => {
  it('starts from the tenant default paint, no PPF, no tint, sunroof following rear', () => {
    expect(defaults).toEqual({
      vehicle: 'coupe',
      paint: { id: 'white-solid' },
      ppf: { package: 'none', finish: 'gloss', addons: [] },
      tint: {
        productId: 'dyed',
        windshield: null,
        visorStrip: false,
        frontSide: null,
        rearSide: null,
        rearWindshield: null,
        sunroof: 'follow-rear',
      },
      services: [],
    });
  });

  it('returns null when nothing can be configured', () => {
    expect(defaultConfiguration(mergeCatalog({ vehicles: VEHICLES_OFF }))).toBeNull();
  });
});

const VEHICLES_OFF = [
  { id: 'coupe', enabled: false },
  { id: 'suv', enabled: false },
  { id: 'pickup', enabled: false },
] as const satisfies { id: 'coupe' | 'suv' | 'pickup'; enabled: boolean }[];

describe('configurator URL state', () => {
  it('round-trips a full configuration', () => {
    const params = configurationToParams(full);
    expect(Object.fromEntries(params)).toEqual({
      v: 'suv',
      paint: 'red-solid',
      ppf: 'full-front',
      pf: 'matte',
      pa: 'door-edges,headlights',
      tp: 'ceramic',
      ws: '70',
      vs: '1',
      fs: '35',
      rs: '20',
      rw: '20',
      sr: 'follow',
      svc: 'ceramic-coating:3y,chrome-delete',
    });
    expect(configurationFromParams(params, defaults, catalog)).toEqual(full);
  });

  it('reads tier labels from links made before tier ids', () => {
    const params = new URLSearchParams('svc=ceramic-coating:3 years,vinyl-wrap');
    expect(configurationFromParams(params, defaults, catalog).services).toEqual([
      { id: 'ceramic-coating', tier: '3y' },
      { id: 'vinyl-wrap' },
    ]);
  });

  it('round-trips a custom paint and untinted zones', () => {
    const custom: Configuration = {
      ...defaults,
      paint: { custom: true, hex: '#1f6feb', finish: 'pearl' },
      tint: { ...defaults.tint, productId: null, sunroof: null },
    };
    const params = configurationToParams(custom);
    expect(params.get('hex')).toBe('1f6feb');
    expect(params.get('ws')).toBe('none');
    expect(configurationFromParams(params, defaults, catalog)).toEqual(custom);
  });

  it('uses defaults for missing params', () => {
    expect(configurationFromParams(new URLSearchParams(''), defaults, catalog)).toEqual(defaults);
  });

  it('ignores invalid values field by field', () => {
    const params = new URLSearchParams(
      'v=tank&paint=red-solid&ppf=everything&ws=20&fs=15&rs=80&tp=<script>&pa=headlights,bogus,headlights&svc=ceramic-coating:9 years',
    );
    expect(configurationFromParams(params, defaults, catalog)).toEqual({
      ...defaults,
      paint: { id: 'red-solid' },
      ppf: { ...defaults.ppf, addons: ['headlights'] },
      // 20 is not a windshield shade; 80 is windshield-only.
      tint: { ...defaults.tint, frontSide: 15 },
      services: [{ id: 'ceramic-coating' }],
    });
  });

  it('drops what the tenant catalog does not offer', () => {
    const limited = mergeCatalog({
      paints: [{ id: 'red-solid', enabled: false }],
      allowCustomPaint: false,
      ppf: { packages: [{ id: 'track', enabled: false }] },
      tint: { products: [{ id: 'carbon', enabled: false }], visorStrip: false },
      services: [{ id: 'vinyl-wrap', enabled: false }],
    });
    const limitedDefaults = defaultConfiguration(limited)!;
    const params = new URLSearchParams(
      'paint=red-solid&ppf=track&tp=carbon&vs=1&svc=vinyl-wrap&hex=ffffff&pfin=solid',
    );
    expect(configurationFromParams(params, limitedDefaults, limited)).toEqual(limitedDefaults);
    expect(
      configurationFromParams(
        new URLSearchParams('paint=custom&hex=ffffff&pfin=solid'),
        limitedDefaults,
        limited,
      ).paint,
    ).toEqual(limitedDefaults.paint);
  });
});

describe('stepFromParams', () => {
  const step = (q: string) => stepFromParams(new URLSearchParams(q), 'vehicle');

  it('restores a real step and falls back on unknown values', () => {
    expect(step('step=tint')).toBe('tint');
    expect(step('step=nope')).toBe('vehicle');
    expect(step('')).toBe('vehicle');
  });

  it('never restores the success screen from a link', () => {
    expect(step('step=success')).toBe('summary');
  });
});
