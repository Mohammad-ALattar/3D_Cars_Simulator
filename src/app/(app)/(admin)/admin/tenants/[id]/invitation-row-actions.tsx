'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { adminCopy } from '@/content/admin-copy';

import { resendInvitationAction, revokeInvitationAction } from '../actions';

export function InvitationRowActions({
  invitationId,
  canRevoke,
}: {
  invitationId: string;
  canRevoke: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {message && (
        <span role="status" className="text-xs text-muted-foreground">
          {message}
        </span>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const state = await resendInvitationAction(invitationId);
            setMessage(state.status === 'idle' ? null : state.message);
          })
        }
      >
        {adminCopy.resend}
      </Button>
      {canRevoke && (
        <Button
          size="sm"
          variant="destructive"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await revokeInvitationAction(invitationId);
            })
          }
        >
          {adminCopy.revoke}
        </Button>
      )}
    </div>
  );
}
