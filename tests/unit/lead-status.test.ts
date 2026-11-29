import { describe, expect, it } from 'vitest';

import { LEAD_STATUSES } from '@/config/domain';
import { canTransition, LEAD_TRANSITIONS } from '@/lib/leads/status';

describe('lead status transitions', () => {
  it('follows the workflow, with lost reopenable', () => {
    expect(canTransition('new', 'contacted')).toBe(true);
    expect(canTransition('contacted', 'booked')).toBe(true);
    expect(canTransition('booked', 'done')).toBe(true);
    expect(canTransition('lost', 'contacted')).toBe(true);
    for (const open of ['new', 'contacted', 'booked'] as const)
      expect(canTransition(open, 'lost')).toBe(true);
  });

  it('rejects skips, moves back, reopening done, and no-ops', () => {
    expect(canTransition('new', 'booked')).toBe(false);
    expect(canTransition('new', 'done')).toBe(false);
    expect(canTransition('booked', 'contacted')).toBe(false);
    expect(canTransition('done', 'contacted')).toBe(false);
    expect(canTransition('lost', 'done')).toBe(false);
    for (const s of LEAD_STATUSES) expect(canTransition(s, s)).toBe(false);
  });

  it('covers every status', () => {
    expect(Object.keys(LEAD_TRANSITIONS).sort()).toEqual([...LEAD_STATUSES].sort());
  });
});
