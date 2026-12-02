import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { inviteMessages } from '@/i18n/messages/invite';
import { authMessages } from '@/i18n/messages/auth';
import { getMessages } from '@/i18n/server';
import { getSession } from '@/lib/guards';
import { findInvitationByToken } from '@/lib/invitations/service';

import { ExistingAccountForm, NewAccountForm } from './accept-form';

export const metadata: Metadata = {
  title: 'Invitation',
  // The URL contains a secret token.
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const inviteCopy = await getMessages(inviteMessages);
  const authCopy = await getMessages(authMessages);
  const { token } = await params;
  const invitation = await findInvitationByToken(token);

  if (!invitation.found || invitation.state !== 'pending') {
    const state = invitation.found ? invitation.state : 'invalid';
    const copy = inviteCopy.states[state as keyof typeof inviteCopy.states];
    return (
      <Shell title={copy.title} description={copy.body}>
        {state === 'accepted' && (
          <Button asChild>
            <Link href="/login">{authCopy.submit}</Link>
          </Button>
        )}
      </Shell>
    );
  }

  const session = await getSession();
  const signedInAsOther = session && session.user.email !== invitation.email;

  return (
    <Shell
      title={inviteCopy.title(invitation.tenantName)}
      description={inviteCopy.subtitle(invitation.email, invitation.role)}
    >
      {signedInAsOther && (
        <p role="status" className="mb-4 rounded-md bg-muted px-3 py-2 text-sm">
          {inviteCopy.signedInAs(session.user.email)}
        </p>
      )}
      {invitation.hasAccount ? (
        <ExistingAccountForm token={token} />
      ) : (
        <NewAccountForm token={token} />
      )}
    </Shell>
  );
}

function Shell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>
            <h1>{title}</h1>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {children && <CardContent>{children}</CardContent>}
      </Card>
    </main>
  );
}
