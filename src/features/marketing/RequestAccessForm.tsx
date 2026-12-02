'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/form-field';
import { Label } from '@/components/ui/label';
import { marketingMessages } from '@/i18n/messages/marketing';
import { useMessages } from '@/i18n/client';
import { Turnstile, type TurnstileHandle, type Verification } from '@/components/turnstile';
import { requestAccess } from '@/lib/platform-leads/actions';
import { useNearViewport } from '@/lib/webgl-slot';
import {
  requestAccessFormSchema,
  type RequestAccessFormValues,
  type RequestAccessResult,
} from '@/lib/platform-leads/schema';

/** "Request access" (platform): validated client-side and again in the server action. */
export function RequestAccessForm({ turnstileSiteKey }: { turnstileSiteKey: string }) {
  const marketingCopy = useMessages(marketingMessages);
  const copy = marketingCopy.requestAccess;
  const fieldError = (m?: string) => (m ? (copy.validation[m] ?? copy.errors.invalid) : undefined);
  const messageId = useId();
  const turnstile = useRef<TurnstileHandle>(null);
  const [verification, setVerification] = useState<Verification>({
    status: 'verifying',
    token: '',
  });
  const [serverError, setServerError] = useState<string | null>(null);
  // Turnstile (a third-party script and challenge) starts only when the form is near the screen,
  // so it never competes with the home page's 3D hero for the main thread.
  const { ref: formRef, near } = useNearViewport<HTMLFormElement>('600px');
  const [startCheck, setStartCheck] = useState(false);
  if (near && !startCheck) setStartCheck(true);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RequestAccessFormValues>({
    resolver: zodResolver(requestAccessFormSchema),
    defaultValues: { company: '', name: '', email: '', message: '', website: '' },
  });

  const submit = async (values: RequestAccessFormValues) => {
    if (verification.status !== 'ready') return; // the button is disabled; guards Enter
    setServerError(null);
    let result: RequestAccessResult;
    try {
      result = await requestAccess({ ...values, turnstileToken: verification.token });
    } catch {
      result = { ok: false, code: 'server' };
    }
    if (result.ok) {
      setDone(true);
      return;
    }
    setServerError(copy.errors[result.code]);
    turnstile.current?.reset(); // tokens are single-use
  };

  if (done) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-white/10 bg-studio-surface-2 p-8"
        data-testid="request-access-success"
      >
        <h3 className="font-display text-2xl">{copy.successTitle}</h3>
        <p className="mt-2 text-studio-muted">{copy.successBody}</p>
      </div>
    );
  }

  const ready = verification.status === 'ready';
  return (
    <form
      ref={formRef}
      onSubmit={(e) => void handleSubmit(submit)(e)}
      noValidate
      aria-label={copy.eyebrow}
      className="grid gap-4 rounded-2xl border border-white/10 bg-studio-surface-2 p-6 sm:grid-cols-2 sm:p-8"
    >
      <FormField
        label={copy.company}
        autoComplete="organization"
        error={fieldError(errors.company?.message)}
        {...register('company')}
      />
      <FormField
        label={copy.name}
        autoComplete="name"
        error={fieldError(errors.name?.message)}
        {...register('name')}
      />
      <div className="sm:col-span-2">
        <FormField
          label={copy.email}
          type="email"
          dir="ltr"
          autoComplete="email"
          error={fieldError(errors.email?.message)}
          {...register('email')}
        />
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={messageId}>{copy.message}</Label>
        <textarea
          id={messageId}
          rows={3}
          className="rounded-md border border-input bg-transparent px-3 py-2 text-base md:text-sm"
          {...register('message')}
        />
      </div>
      {/* Honeypot: hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -start-[9999px]">
        <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>
      <div className="sm:col-span-2">
        {startCheck && (
          <Turnstile ref={turnstile} siteKey={turnstileSiteKey} onChange={setVerification} />
        )}
        {verification.status === 'interactive' && (
          <p className="text-sm text-studio-muted">{copy.interactive}</p>
        )}
        {verification.status === 'failed' && (
          <p role="alert" className="text-sm">
            {copy.verifyFailed}{' '}
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => turnstile.current?.retry()}
            >
              {copy.retryCheck}
            </button>
          </p>
        )}
        {serverError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {serverError}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={!ready || isSubmitting}
        aria-busy={verification.status === 'verifying' || isSubmitting}
        data-testid="request-access-submit"
        className="rounded-full bg-primary px-6 py-3 text-center text-sm font-medium text-primary-foreground disabled:opacity-60 sm:col-span-2"
      >
        {isSubmitting ? copy.submitting : ready ? copy.submit : copy.verifying}
      </button>
    </form>
  );
}
