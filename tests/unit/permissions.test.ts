import { describe, expect, it } from 'vitest';

import { can } from '@/lib/permissions';

describe('dashboard permissions', () => {
  it('branding and catalog are owner-only; gallery and leads are for every member', () => {
    expect(can('owner', 'branding')).toBe(true);
    expect(can('owner', 'catalog')).toBe(true);
    expect(can('staff', 'branding')).toBe(false);
    expect(can('staff', 'catalog')).toBe(false);
    for (const role of ['owner', 'staff'] as const) {
      expect(can(role, 'gallery')).toBe(true);
      expect(can(role, 'leads')).toBe(true);
    }
  });
});
