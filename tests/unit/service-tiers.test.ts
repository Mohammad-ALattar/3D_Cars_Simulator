import { describe, expect, it } from 'vitest';

import { configurationSchema, normalizeServiceTier } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { DEFAULT_CONFIGURATION } from '@/features/configurator';
import { configuratorMessages } from '@/i18n/messages/configurator';

describe('service tiers', () => {
  it('normalizes ids and pre-Phase-4 labels; rejects anything else', () => {
    expect(['3y', '1 year', ' 5 Years ', '10years'].map(normalizeServiceTier)).toEqual([
      '3y',
      '1y',
      '5y',
      '10y',
    ]);
    expect(['Lifetime', '0y', '3', '100 years'].map(normalizeServiceTier)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('the configuration stores the id, also from a legacy label', () => {
    const parsed = configurationSchema.parse({
      ...DEFAULT_CONFIGURATION,
      services: [{ id: 'ceramic-coating', tier: '3 years' }],
    });
    expect(parsed.services).toEqual([{ id: 'ceramic-coating', tier: '3y' }]);
    expect(
      configurationSchema.safeParse({
        ...DEFAULT_CONFIGURATION,
        services: [{ id: 'ceramic-coating', tier: 'forever' }],
      }).success,
    ).toBe(false);
  });

  it('labels follow each language (Arabic plural forms)', () => {
    const tiers = DEFAULT_CATALOG.services.find((s) => s.id === 'ceramic-coating')?.tiers ?? [];
    expect(tiers.map(configuratorMessages.en.serviceTier)).toEqual([
      '1 year',
      '3 years',
      '5 years',
    ]);
    expect(tiers.map(configuratorMessages.ar.serviceTier)).toEqual(['سنة', '3 سنوات', '5 سنوات']);
    expect(['2y', '11y'].map(configuratorMessages.ar.serviceTier)).toEqual(['سنتان', '11 سنة']);
  });
});
