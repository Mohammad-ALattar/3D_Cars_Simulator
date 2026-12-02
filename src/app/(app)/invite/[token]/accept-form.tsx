'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { commonMessages } from '@/i18n/messages/common';
import { inviteMessages } from '@/i18n/messages/invite';
import { useMessages } from '@/i18n/client';

import { acceptInviteAction } from './actions';
import {
  existingAccountSchema,
  newAccountSchema,
  type ExistingAccountValues,
  type NewAccountValues,
} from './schema';

export function NewAccountForm({ token }: { token: string }) {
  const commonCopy = useMessages(commonMessages);
  const inviteCopy = useMessages(inviteMessages);
  const fieldError = (m?: string) =>
    m ? (inviteCopy.validation[m] ?? commonCopy.unexpectedError) : undefined;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewAccountValues>({ resolver: zodResolver(newAccountSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const state = await acceptInviteAction(token, 'new', values);
      if (state) setFormError(state.error);
    } catch (error) {
      // redirect() is thrown as a special error and must propagate.
      if (isRedirectError(error)) throw error;
      setFormError(commonCopy.unexpectedError);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={formError} />
      <FormField
        label={inviteCopy.name}
        autoComplete="name"
        error={fieldError(errors.name?.message)}
        {...register('name')}
      />
      <FormField
        label={inviteCopy.password}
        type="password"
        autoComplete="new-password"
        error={fieldError(errors.password?.message)}
        {...register('password')}
      />
      <FormField
        label={inviteCopy.confirmPassword}
        type="password"
        autoComplete="new-password"
        error={fieldError(errors.confirmPassword?.message)}
        {...register('confirmPassword')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? inviteCopy.submitting : inviteCopy.submit}
      </Button>
    </form>
  );
}

export function ExistingAccountForm({ token }: { token: string }) {
  const commonCopy = useMessages(commonMessages);
  const inviteCopy = useMessages(inviteMessages);
  const fieldError = (m?: string) =>
    m ? (inviteCopy.validation[m] ?? commonCopy.unexpectedError) : undefined;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ExistingAccountValues>({ resolver: zodResolver(existingAccountSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const state = await acceptInviteAction(token, 'existing', values);
      if (state) setFormError(state.error);
    } catch (error) {
      if (isRedirectError(error)) throw error;
      setFormError(commonCopy.unexpectedError);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <p className="text-sm text-muted-foreground">{inviteCopy.existingAccountHint}</p>
      <FormError message={formError} />
      <FormField
        label={inviteCopy.existingPassword}
        type="password"
        autoComplete="current-password"
        error={fieldError(errors.password?.message)}
        {...register('password')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? inviteCopy.submitting : inviteCopy.submit}
      </Button>
    </form>
  );
}

function isRedirectError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof error.digest === 'string' &&
    error.digest.startsWith('NEXT_REDIRECT')
  );
}
