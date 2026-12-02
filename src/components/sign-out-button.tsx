'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { commonMessages } from '@/i18n/messages/common';
import { useMessages } from '@/i18n/client';
import { authClient } from '@/lib/auth-client';

export function SignOutButton() {
  const commonCopy = useMessages(commonMessages);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await authClient.signOut();
          router.replace('/login');
          router.refresh();
        })
      }
    >
      {commonCopy.signOut}
    </Button>
  );
}
