/**
 * UI strings, grouped per feature (D6: English only, but kept in one place so i18n can be
 * added later without hunting through components).
 */

export const commonCopy = {
  signOut: 'Sign out',
  notFoundTitle: 'Page not found',
  notFoundBody: "The page you're looking for doesn't exist.",
  unexpectedError: 'Something went wrong. Please try again.',
  skipToContent: 'Skip to content',
  mainNav: 'Main',
  footerNav: 'Footer',
  menu: 'Menu',
  backHome: 'Back to home',
  errorTitle: 'Something went wrong',
  errorBody: 'An unexpected error occurred. Try again, or come back in a moment.',
  retry: 'Try again',
};

export const authCopy = {
  loginTitle: 'Sign in',
  loginSubtitle: 'Access your dashboard.',
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  submitting: 'Signing in…',
  invalidCredentials: 'Invalid email or password.',
  rateLimited: 'Too many attempts. Wait a moment and try again.',
  inviteOnly: 'Access is by invitation only.',
};

export const inviteCopy = {
  title: (tenantName: string) => `Join ${tenantName}`,
  subtitle: (email: string, role: string) => `You're invited as ${role} with ${email}.`,
  name: 'Your name',
  password: 'Choose a password',
  confirmPassword: 'Confirm password',
  existingPassword: 'Your current password',
  existingAccountHint: 'You already have an account. Enter your password to join.',
  passwordsMismatch: 'Passwords do not match',
  submit: 'Accept invitation',
  submitting: 'Accepting…',
  signedInAs: (email: string) =>
    `You're signed in as ${email}. Accepting will sign you in with the invited account.`,
  states: {
    invalid: { title: 'Invalid invitation', body: 'This invitation link is not valid.' },
    expired: {
      title: 'Invitation expired',
      body: 'This invitation has expired. Ask the platform admin to send a new one.',
    },
    revoked: {
      title: 'Invitation revoked',
      body: 'This invitation is no longer valid. Ask the platform admin for a new one.',
    },
    accepted: {
      title: 'Invitation already used',
      body: 'This invitation has already been accepted. Sign in to continue.',
    },
  },
  errors: {
    name_required: 'Enter your name.',
    wrong_password: 'Incorrect password.',
    conflict: 'An account with this email was just created. Sign in instead.',
  },
};

export const dashboardCopy = {
  title: 'Dashboard',
  overview: 'Overview',
  welcome: (name: string) => `Welcome, ${name}`,
  overviewBody: 'Leads, branding and catalog settings arrive in the next phases.',
  roleLabel: 'Role',
  siteLabel: 'Your site',
  suspendedBanner: 'This shop is suspended. The public site is unavailable.',
  selectTitle: 'Choose a shop',
  selectBody: 'You are a member of several shops. Pick one to continue.',
  open: 'Open',
  noMembershipsTitle: 'No shop access',
  noMembershipsBody: 'Your account is not a member of any shop. Contact the platform admin.',
  switchTenant: 'Switch shop',
};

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
};

/** Platform marketing site (B2B). */
export const marketingCopy = {
  nav: {
    features: 'Features',
    howItWorks: 'How it works',
    demo: 'Demo',
    signIn: 'Sign in',
    requestAccess: 'Request access',
  },
  hero: {
    headline: 'Sell film on a car they can turn',
    skip: 'Skip intro',
    demoCta: 'See the live demo',
  },
};

export const siteCopy = {
  unavailableTitle: 'Temporarily unavailable',
  unavailableBody: 'This site is currently unavailable. Please check back later.',
  heroTitle: (name: string) => `${name}`,
  heroBody: 'Window tint and paint protection film, designed around your car.',
  contact: 'Contact',
  designYours: 'Design yours',
};
