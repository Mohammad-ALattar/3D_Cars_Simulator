/**
 * Super-admin UI strings. The admin is English only (PLAN D6); everything else is in
 * src/i18n/messages. The admin also shows a few shared labels, in English.
 */
import { commonMessages } from '@/i18n/messages/common';
import { dashboardMessages } from '@/i18n/messages/dashboard';

export const commonCopy = commonMessages.en;
export const dashboardCopy = dashboardMessages.en;

export const adminCopy = {
  title: 'Platform admin',
  overview: 'Overview',
  tenants: 'Tenants',
  tenantCount: 'Tenants',
  pendingInvites: 'Pending invitations',
  newTenant: 'New tenant',
  createTenant: 'Create tenant',
  creating: 'Creating…',
  name: 'Shop name',
  slug: 'Subdomain',
  slugHint: (root: string) => `The site will live at <subdomain>.${root}`,
  notificationEmail: 'Notification email',
  notificationEmailHint: 'New leads are emailed here.',
  defaultLanguage: 'Default site language',
  defaultLanguageHint: 'Both languages are offered; the owner can change this in Branding.',
  slugTaken: 'This subdomain is already taken.',
  emptyTenants: 'No tenants yet.',
  colName: 'Name',
  colSlug: 'Subdomain',
  colStatus: 'Status',
  colCreated: 'Created',
  colEmail: 'Email',
  colRole: 'Role',
  colState: 'State',
  colExpires: 'Expires',
  site: 'Site',
  members: 'Members',
  noMembers: 'No members yet.',
  invitations: 'Invitations',
  noInvitations: 'No invitations yet.',
  inviteOwner: 'Invite owner',
  ownerEmail: 'Owner email',
  sendInvite: 'Send invitation',
  sending: 'Sending…',
  resend: 'Re-send',
  revoke: 'Revoke',
  inviteSent: (email: string) => `Invitation sent to ${email}.`,
  inviteCreatedEmailFailed:
    'The invitation was created but the email could not be sent. Use Re-send to try again.',
  alreadyMember: 'This email is already a member of this tenant.',
  backToTenants: 'All tenants',
  platformLeads: 'Access requests',
  platformLeadsIntro: "Requests from the platform site's Request access form, newest first.",
  noPlatformLeads: 'No access requests yet.',
  colShop: 'Shop',
  colMessage: 'Message',
  colReceived: 'Received',
  createFromLead: 'Create tenant from this',
  markHandled: 'Mark as handled',
  requestStatus: { new: 'New', handled: 'Handled', converted: 'Converted', all: 'All' } as Record<
    'new' | 'handled' | 'converted' | 'all',
    string
  >,
  noRequestsInTab: 'Nothing here.',
  fromLeadNote: (company: string) => `Prefilled from the access request of ${company}.`,
  status: 'Status',
  statusActive: 'Active',
  statusSuspended: 'Suspended',
  suspend: 'Suspend',
  reactivate: 'Reactivate',
  confirmSuspend: (name: string) =>
    `Suspend ${name}? Its site shows "unavailable" and new quote requests are refused. Leads and settings are kept.`,
  confirmReactivate: (name: string) => `Reactivate ${name}? Its site goes live again.`,
  suspendedNote: 'The site shows "temporarily unavailable" and refuses new quote requests.',
  branding: 'Branding',
  accent: 'Accent',
  radius: 'Corner rounding',
  logo: 'Logo',
  noLogo: 'No logo (the shop name is shown)',
  leads: 'Leads',
  leadCountsNote: 'Read-only: leads belong to the shop.',
};
