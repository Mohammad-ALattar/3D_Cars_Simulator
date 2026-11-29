import { type MembershipRole } from '@/config/domain';

/**
 * Who may change what in the dashboard (Phase 3 review). Branding and catalog shape the shop's
 * public site and offer: owners only. Gallery and leads are day-to-day work: every member.
 * Checked on the server in every action and page; the UI only hides what a role cannot use.
 */
export type DashboardArea = 'branding' | 'catalog' | 'gallery' | 'leads';

const ALLOWED: Record<DashboardArea, readonly MembershipRole[]> = {
  branding: ['owner'],
  catalog: ['owner'],
  gallery: ['owner', 'staff'],
  leads: ['owner', 'staff'],
};

export const can = (role: MembershipRole, area: DashboardArea) => ALLOWED[area].includes(role);
