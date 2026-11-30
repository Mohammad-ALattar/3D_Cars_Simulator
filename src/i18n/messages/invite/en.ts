export const en = {
  title: (tenantName: string) => `Join ${tenantName}`,
  subtitle: (email: string, role: string) => `You're invited as ${role} with ${email}.`,
  roles: { owner: 'owner', staff: 'staff' } as Record<'owner' | 'staff', string>,
  name: 'Your name',
  password: 'Choose a password',
  confirmPassword: 'Confirm password',
  existingPassword: 'Your current password',
  existingAccountHint: 'You already have an account. Enter your password to join.',
  validation: {
    name_required: 'Enter your name.',
    passwords_mismatch: 'Passwords do not match',
    password_too_short: 'Use at least 8 characters',
    password_too_long: 'Use at most 128 characters',
  } as Record<string, string>,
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
export type InviteMessages = typeof en;
