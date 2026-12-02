'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { adminCopy } from '@/content/admin-copy';
import { inviteOwnerSchema, type InviteOwnerInput } from '@/lib/tenants/schemas';

import { inviteOwnerAction } from '../actions';

export function InviteOwnerForm({ tenantId }: { tenantId: string }) {
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InviteOwnerInput>({ resolver: zodResolver(inviteOwnerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    const state = await inviteOwnerAction(tenantId, values);
    if (state.status === 'success') {
      reset();
      setMessage({ kind: 'success', text: state.message });
    } else if (state.status === 'error') {
      if (state.fieldErrors?.email) setError('email', { message: state.fieldErrors.email });
      else setMessage({ kind: 'error', text: state.message });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:max-w-md">
      {message?.kind === 'error' && <FormError message={message.text} />}
      {message?.kind === 'success' && (
        <p
          role="status"
          className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {message.text}
        </p>
      )}
      <FormField
        label={adminCopy.ownerEmail}
        type="email"
        autoComplete="off"
        error={errors.email?.message}
        {...register('email')}
      />
      <Button type="submit" disabled={isSubmitting} className="justify-self-start">
        {isSubmitting ? adminCopy.sending : adminCopy.sendInvite}
      </Button>
    </form>
  );
}
