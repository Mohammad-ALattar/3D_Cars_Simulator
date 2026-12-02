/** Transactional emails: lead notification (shop), lead confirmation (customer), invitation. */
export const en = {
  lead: {
    tenantSubject: (vehicle: string, customer: string) =>
      `New quote request: ${vehicle} (${customer})`,
    tenantTitle: 'New quote request',
    fields: {
      name: 'Name',
      email: 'Email',
      phone: 'Phone',
      city: 'City / area',
      zip: 'ZIP / postal code',
      vehicle: 'Their vehicle',
    },
    configuration: 'Configuration',
    legalNote: 'Darker than the configured legal limit',
    notRenderedNote: 'Not shown in the 3D preview',
    customerSubject: (tenantName: string) => `We received your request: ${tenantName}`,
    customerTitle: (name: string) => `Thanks, ${name}!`,
    customerBody: (tenantName: string) =>
      `${tenantName} received your request and will contact you with a quote.`,
    customerReach: (reach: string) => ` You can also reach them at ${reach}.`,
    yourBuild: 'Your build',
    viewDesign: 'View your design',
  },
  invite: {
    subject: (tenantName: string) => `You're invited to ${tenantName}`,
    title: (tenantName: string) => `You're invited to manage ${tenantName}`,
    body: (platformName: string, tenantName: string, role: string) =>
      `${platformName} invited you to join ${tenantName} as ${role}. Set your password to get started.`,
    roles: { owner: 'owner', staff: 'staff' } as Record<'owner' | 'staff', string>,
    accept: 'Accept invitation',
    pasteLink: 'Or paste this link into your browser:',
    expires: (date: string) =>
      `This link works once and expires on ${date}. If you didn't expect it, ignore this email.`,
  },
};
export type EmailMessages = typeof en;
