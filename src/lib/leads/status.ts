import { type LeadStatus } from '@/config/domain';

/**
 * Lead status workflow (PLAN §5): new → contacted → booked → done, any open lead → lost, and a
 * lost lead can be reopened (→ contacted). Validated on the server for every change.
 */
export const LEAD_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ['contacted', 'lost'],
  contacted: ['booked', 'lost'],
  booked: ['done', 'lost'],
  done: [],
  lost: ['contacted'],
};

export const canTransition = (from: LeadStatus, to: LeadStatus) =>
  LEAD_TRANSITIONS[from].includes(to);
