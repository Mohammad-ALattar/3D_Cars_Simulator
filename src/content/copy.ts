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
  home: {
    title: 'A 3D film configurator for tint and PPF shops',
    description:
      'Give your customers a live 3D car to choose paint protection film and window tint on, and receive quote requests with the exact build.',
    whyEyebrow: 'Why shops use it',
    whyTitle: 'From scrolling to a signed quote',
    brandEyebrow: 'See it with your brand',
    brandTitle: 'Your colours, your name, in seconds',
    brandIntro: 'Type your shop name and pick your colour. This is how your customers will see it.',
    tryEyebrow: 'Try it',
    tryTitle: 'Pick a colour. Darken the glass.',
    tryIntro:
      'The same engine your customers use. Continue where you left off in the full configurator.',
    howEyebrow: 'How it works',
    howTitle: 'Live in three steps',
  },
  valueProps: [
    {
      title: 'A 3D configurator in your colours',
      body: 'Customers pick their car, paint, PPF kit and tint shades on a live model.',
    },
    {
      title: 'Leads with the exact build',
      body: 'Every request lists vehicle, colour, film, shades and services. No back-and-forth.',
    },
    {
      title: 'Your site, ready in a day',
      body: 'Branded pages for services, gallery and contact. Your catalog, your prices.',
    },
  ],
  leadPreview: {
    title: 'New quote request',
    badge: 'New',
    rows: [
      ['Vehicle', 'Coupe'],
      ['Paint', 'Racing red'],
      ['PPF', 'Full front · gloss'],
      ['Tint', 'Ceramic · 20%'],
    ] as [string, string][],
    siteName: 'Your shop',
    siteLinks: ['Services', 'Gallery', 'Contact'],
  },
  steps: [
    {
      title: 'Request access',
      body: 'Tell us about your shop. We set up your site and send an invite.',
      detail:
        'Access is by invitation. Send the form and we create your shop: subdomain, branded site and an empty catalog based on our defaults.',
    },
    {
      title: 'Set your catalog',
      body: 'Choose vehicles, films, shades and services; add your logo and colour.',
      detail:
        'Turn vehicles, PPF kits, tint films and paint colours on or off, edit the film specs your customers see, and upload your logo and work photos.',
    },
    {
      title: 'Share your link',
      body: 'Put it on your site and socials. Quote requests land in your inbox.',
      detail:
        'Every request arrives by email and in your dashboard with the full build, so you can reply with a quote straight away.',
    },
  ],
  brand: {
    shopName: 'Shop name',
    colour: 'Brand colour',
    tryPreset: (name: string) => `Try ${name}`,
    note: 'Your colour becomes the accent: buttons, selections, focus rings. The studio stays neutral, so every brand looks premium and the car stays the hero.',
    fallbackName: 'Your shop',
    previewCta: 'Design yours',
    previewTitle: 'Window tint',
    previewQuote: 'Get a quote',
    previewShade: 'Front side windows',
    presets: [
      { name: 'Sample Tint Shop', accent: '#e11d48' },
      { name: 'Example Auto Film', accent: '#f59e0b' },
      { name: 'Placeholder Detailing', accent: '#14b8a6' },
    ],
  },
  requestAccess: {
    eyebrow: 'Request access',
    title: 'Bring the showroom to your shop',
    intro: 'Invite only. Tell us about your shop and we will set you up.',
    bullets: [
      'Your branded site and configurator',
      'Your catalog, shades and services',
      'Quote requests with the exact build',
    ],
    company: 'Shop name',
    name: 'Your name',
    email: 'Email',
    message: 'Anything we should know? (optional)',
    submit: 'Request access',
    submitting: 'Sending…',
    verifying: 'Checking your browser…',
    interactive: 'Please complete the check above.',
    verifyFailed: 'The browser check did not complete.',
    retryCheck: 'Try the check again',
    successTitle: 'Thanks, we got your request',
    successBody: 'We will email you within two working days to set up your shop.',
    errors: {
      invalid: 'Check the highlighted fields and try again.',
      bot: 'The browser check failed. Try again.',
      server: 'Something went wrong on our side. Please try again in a moment.',
    },
  },
  features: {
    title: 'Features',
    description:
      'A real-time 3D configurator, a branded site, a lead inbox and email notifications for tint and PPF shops.',
    eyebrow: 'Features',
    heading: 'Everything a film shop needs to sell online',
    items: [
      {
        title: '3D configurator',
        body: 'Three vehicle types, the paint colours you offer, PPF kits shown on the exact panels and window tint per zone with legal limits flagged.',
      },
      {
        title: 'Your branded site',
        body: 'Home, services, gallery and contact pages on your own subdomain, in your colour, with your logo and film specs.',
      },
      {
        title: 'Lead inbox',
        body: 'Every quote request with the full build. Track it from new to booked, add notes, filter by status, date and vehicle.',
      },
      {
        title: 'Email notifications',
        body: 'You get the request the moment it is sent; your customer gets a confirmation with their build.',
      },
    ],
  },
  howItWorksPage: {
    title: 'How it works',
    description: 'From request to your first quote: how shops get set up on the platform.',
    eyebrow: 'How it works',
    heading: 'From invite to your first quote',
  },
  requestAccessPage: {
    title: 'Request access',
    description: 'Tell us about your shop and we will set up your branded 3D configurator.',
  },
  cta: {
    title: 'Ready when you are',
    body: 'Request access and we will set up your shop.',
  },
  miniConfigurator: {
    paint: 'Paint',
    tint: 'Window tint',
    noTint: 'None',
    continue: 'Continue in the configurator',
    loading: 'Loading the 3D view',
  },
};

export const siteCopy = {
  unavailableTitle: 'Temporarily unavailable',
  unavailableBody: 'This site is currently unavailable. Please check back later.',
  heroTitle: (name: string) => `${name}`,
  heroBody: 'Window tint and paint protection film, designed around your car.',
  contact: 'Contact',
  designYours: 'Design yours',
  nav: { services: 'Services', gallery: 'Gallery', contact: 'Contact' },
  heroHeadline: 'Paint protection and window tint, designed by you',
  homeDescription: (name: string) =>
    `${name}: design your paint protection film and window tint on a live 3D car, then request a quote.`,
  tryEyebrow: 'Try it',
  tryTitle: 'Your car, your colour, your shade',
  tryIntro: 'Pick your paint and tint here, then finish your build in the configurator.',
  servicesEyebrow: 'Services',
  servicesTitle: 'Film we install',
  allServices: 'All services',
  galleryEyebrow: 'Gallery',
  galleryTitle: 'Recent work',
  seeGallery: 'See the gallery',
  contactEyebrow: 'Contact',
  contactTitle: 'Visit the shop',
  contactFields: { address: 'Address', phone: 'Phone', email: 'Email', hours: 'Hours' },
  openInMaps: 'Open in maps',
  noContactBody: 'Design your build online and the shop will get back to you.',
  poweredBy: (platform: string) => `Powered by ${platform}`,
  ppfTitle: 'Paint protection film',
  ppfAddonsTitle: 'Add-ons',
  tintTitle: 'Window film',
  otherServicesTitle: 'Other services',
  extrasTitle: 'More we offer',
  servicesPage: {
    title: 'Services',
    description: (name: string) =>
      `Paint protection film kits and window tint films installed by ${name}, with specs.`,
  },
  galleryPage: {
    title: 'Gallery',
    description: (name: string) => `Recent paint protection and window tint work by ${name}.`,
    open: (n: number) => `Open photo ${n}`,
    close: 'Close',
    previous: 'Previous photo',
    next: 'Next photo',
    photo: (n: number, total: number) => `Photo ${n} of ${total}`,
  },
  contactPage: {
    title: 'Contact',
    description: (name: string) => `Address, phone, email and opening hours of ${name}.`,
  },
  coverage: {
    'partial-front': 'Bumper, leading edge of hood and fenders, mirrors',
    'full-front': 'Whole hood, fenders, bumper and mirrors',
    track: 'Full front plus A-pillars, roof edge and rockers',
    'full-body': 'Every painted panel',
  },
};
