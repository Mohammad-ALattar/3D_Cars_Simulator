import { describe, expect, it } from 'vitest';

import { canPrefetch } from '@/features/configurator/prefetch';

describe('canPrefetch', () => {
  it('prefetches on fast or unknown connections', () => {
    expect(canPrefetch(undefined)).toBe(true);
    expect(canPrefetch({ effectiveType: '4g' })).toBe(true);
    expect(canPrefetch({})).toBe(true);
  });

  it('never prefetches on data saver or 2g/3g', () => {
    expect(canPrefetch({ saveData: true, effectiveType: '4g' })).toBe(false);
    for (const effectiveType of ['slow-2g', '2g', '3g'])
      expect(canPrefetch({ effectiveType })).toBe(false);
  });
});
