'use client';

import { useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { adminCopy } from '@/content/admin-copy';

import { markPlatformLeadHandledAction } from '../tenants/actions';

export function MarkHandledButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await markPlatformLeadHandledAction(id);
        })
      }
    >
      {adminCopy.markHandled}
    </Button>
  );
}
