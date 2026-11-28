import { describe, expect, it } from 'vitest';

import { decideActiveTenant } from '@/lib/tenancy/active-tenant';

const a = { tenantId: 'a' };
const b = { tenantId: 'b' };

describe('decideActiveTenant', () => {
  it('denies users without memberships', () => {
    expect(decideActiveTenant([], 'a')).toEqual({ kind: 'no_memberships' });
  });

  it('auto-selects a single membership and ignores a foreign cookie', () => {
    expect(decideActiveTenant([a], undefined)).toEqual({ kind: 'selected', membership: a });
    expect(decideActiveTenant([a], 'someone-elses-tenant')).toEqual({
      kind: 'selected',
      membership: a,
    });
  });

  it('uses the cookie only when it matches one of several memberships', () => {
    expect(decideActiveTenant([a, b], 'b')).toEqual({ kind: 'selected', membership: b });
    expect(decideActiveTenant([a, b], 'forged')).toEqual({ kind: 'needs_selection' });
    expect(decideActiveTenant([a, b], undefined)).toEqual({ kind: 'needs_selection' });
  });
});
