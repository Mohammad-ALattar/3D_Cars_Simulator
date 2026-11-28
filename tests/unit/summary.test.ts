import { describe, expect, it } from 'vitest';

import { type Configuration } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { mergeCatalog } from '@/features/catalog/overrides';
import { describeConfiguration } from '@/features/configurator/summary';

const config: Configuration = {
  vehicle: 'pickup',
  paint: { id: 'red-solid' },
  ppf: { package: 'track', finish: 'matte', addons: ['door-edges', 'headlights'] },
  tint: {
    productId: 'ceramic',
    windshield: 70,
    visorStrip: true,
    frontSide: 15,
    rearSide: 5,
    rearWindshield: null,
    sunroof: 'follow-rear',
  },
  services: [{ id: 'ceramic-coating', tier: '3 years' }],
};

describe('describeConfiguration', () => {
  it('resolves display names from the catalog', () => {
    const lines = Object.fromEntries(
      describeConfiguration(config, DEFAULT_CATALOG).map((l) => [l.key, l]),
    );
    expect(lines.vehicle?.value).toBe('Pickup');
    expect(lines.paint?.value).toBe('Racing Red (Solid)');
    expect(lines.ppf).toMatchObject({ value: 'Track Pack, Matte (satin)', notRendered: true });
    expect(lines['ppf-addons']?.value).toBe('Door edges, Headlights');
    expect(lines['tint-film']?.value).toBe('Ceramic');
    expect(lines['tint-visor']?.value).toBe('15% VLT');
    expect(lines['tint-rearWindshield']?.value).toBe('No tint');
    expect(lines['tint-sunroof']?.value).toBe('5% VLT (same as rear)');
    expect(lines['service-ceramic-coating']?.value).toBe('Ceramic Coating (3 years)');
  });

  it('uses tenant renames and flags zones darker than the legal minimum', () => {
    const catalog = mergeCatalog({
      paints: [{ id: 'red-solid', name: 'Rosso' }],
      tint: { legal: { minVlt: { frontSide: 35 } } },
    });
    const lines = Object.fromEntries(describeConfiguration(config, catalog).map((l) => [l.key, l]));
    expect(lines.paint?.value).toBe('Rosso (Solid)');
    expect(lines['tint-frontSide']?.legalWarning).toBe(true);
    expect(lines['tint-rearSide']?.legalWarning).toBe(false);
  });

  it('describes custom paint and omits the sunroof on vehicles without one', () => {
    const lines = describeConfiguration(
      { ...config, vehicle: 'coupe', paint: { custom: true, hex: '#1f6feb', finish: 'pearl' } },
      DEFAULT_CATALOG,
    );
    expect(lines.find((l) => l.key === 'paint')?.value).toBe('Custom #1F6FEB (Pearl)');
    expect(lines.some((l) => l.key === 'tint-sunroof')).toBe(false);
  });
});
