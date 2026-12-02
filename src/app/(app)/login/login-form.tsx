'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { authMessages } from '@/i18n/messages/auth';
import { useMessages } from '@/i18n/client';
import { syncAppLocaleAction } from '@/lib/app-locale/actions';
import { authClient } from '@/lib/auth-client';

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type LoginValues = z.infer<typeof loginSchema>;

/**
 * Signs in through the Better Auth HTTP endpoint (not a server action) so the built-in
 * rate limiter applies.
 */
export function LoginForm({ nextPath }: { nextPath: string | null }) {
  const authCopy = useMessages(authMessages);
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { data, error } = await authClient.signIn.email(values);
    if (error) {
      setFormError(error.status === 429 ? authCopy.rateLimited : authCopy.invalidCredentials);
      return;
    }
    const isAdmin = data.user.platformRole === 'super_admin';
    // The dashboard in this user's language on this browser (cookie read by the proxy).
    if (!isAdmin) await syncAppLocaleAction();
    router.replace((nextPath ?? (isAdmin ? '/admin' : '/dashboard')) as Route);
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={formError} />
      <FormField
        label={authCopy.email}
        type="email"
        dir="ltr"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormField
        label={authCopy.password}
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? authCopy.submitting : authCopy.submit}
      </Button>
    </form>
  );
}
