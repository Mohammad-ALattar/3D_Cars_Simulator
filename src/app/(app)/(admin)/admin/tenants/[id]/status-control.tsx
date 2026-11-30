'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { type TenantStatus } from '@/config/domain';
import { adminCopy, commonCopy } from '@/content/admin-copy';

import { setTenantStatusAction } from '../actions';

/** Suspend / reactivate with a confirmation. */
export function TenantStatusControl({
  tenantId,
  name,
  status,
}: {
  tenantId: string;
  name: string;
  status: TenantStatus;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const next: TenantStatus = status === 'active' ? 'suspended' : 'active';

  return (
    <div className="grid gap-2">
      <p className="text-sm">
        {adminCopy.status}:{' '}
        <strong data-testid="tenant-status">
          {status === 'active' ? adminCopy.statusActive : adminCopy.statusSuspended}
        </strong>
      </p>
      {status === 'suspended' && (
        <p className="text-sm text-muted-foreground">{adminCopy.suspendedNote}</p>
      )}
      <Button
        type="button"
        variant={next === 'suspended' ? 'destructive' : 'default'}
        className="w-fit"
        disabled={pending}
        onClick={() => {
          const message =
            next === 'suspended'
              ? adminCopy.confirmSuspend(name)
              : adminCopy.confirmReactivate(name);
          if (!window.confirm(message)) return;
          setError(null);
          startTransition(async () => {
            const result = await setTenantStatusAction({ tenantId, status: next });
            if (!result.ok) setError(commonCopy.unexpectedError);
          });
        }}
      >
        {next === 'suspended' ? adminCopy.suspend : adminCopy.reactivate}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
