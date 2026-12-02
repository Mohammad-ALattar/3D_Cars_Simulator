import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { submitLead } from '@/lib/leads/actions';
import { leadFormSchema, type LeadFormValues, type SubmitLeadResult } from '@/lib/leads/schema';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator, useConfiguratorStore } from '../../state/context';
import { useTurnstileSiteKey } from '../catalog-context';
import { SectionTitle } from '../OptionCard';
import { uploadSnapshot } from '../snapshot-upload';
import { afterNextPaint } from '../../engine/asset-urls';
import { Turnstile, type TurnstileHandle, type Verification } from '@/components/turnstile';

const EMPTY: LeadFormValues = {
  customer: { fullName: '', email: '', phone: '', city: '', zip: '' },
  vehicleInfo: { year: '', make: '', model: '' },
  website: '',
};

export function ContactStep() {
  const copy = useMessages(configuratorMessages).contact;
  const configuratorCopy = useMessages(configuratorMessages);
  /** Schema messages are keys (src/lib/leads/schema.ts); anything else gets the generic text. */
  const fieldError = (m?: string) => (m ? (copy.validation[m] ?? copy.errors.invalid) : undefined);
  const store = useConfiguratorStore();
  const setStep = useConfigurator((s) => s.setStep);
  const siteKey = useTurnstileSiteKey();
  const turnstile = useRef<TurnstileHandle>(null);
  const [verification, setVerification] = useState<Verification>({
    status: 'verifying',
    token: '',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: store.getState().contactDraft ?? EMPTY,
  });

  // Keep what was typed when the visitor goes back to the summary and returns.
  useEffect(() => () => store.getState().setContactDraft(getValues()), [store, getValues]);

  const ready = verification.status === 'ready';
  const submit = async (values: LeadFormValues) => {
    if (!ready) return; // the button is disabled; this guards Enter-to-submit
    setFormError(null);
    let result: SubmitLeadResult;
    try {
      // The lead's shared design gets a snapshot (PLAN D15); "Sending…" paints first.
      await new Promise<void>((resolve) => afterNextPaint(resolve));
      const snapshotKey = await uploadSnapshot(store.getState().captureSnapshot);
      result = await submitLead({
        ...values,
        configuration: store.getState().config,
        turnstileToken: verification.token,
        snapshotKey,
      });
    } catch {
      result = { ok: false, code: 'server' };
    }
    if (result.ok) {
      store.getState().setContactDraft(null);
      store.getState().setWhatsAppUrl(result.whatsAppUrl ?? null);
      setStep('success');
      return;
    }
    setFormError(copy.errors[result.code]);
    turnstile.current?.reset(); // tokens are single-use
  };

  const submitLabel = isSubmitting
    ? copy.submitting
    : ready || verification.status === 'failed'
      ? copy.submit
      : copy.verifying;

  return (
    <form
      onSubmit={(e) => void handleSubmit(submit)(e)}
      noValidate
      className="grid gap-3"
      aria-describedby="contact-intro"
    >
      <p id="contact-intro" className="text-sm text-neutral-700">
        {copy.intro}
      </p>
      <FormError message={formError} />
      <FormField
        label={copy.fullName}
        autoComplete="name"
        error={fieldError(errors.customer?.fullName?.message)}
        {...register('customer.fullName')}
      />
      <FormField
        label={copy.email}
        type="email"
        dir="ltr"
        autoComplete="email"
        error={fieldError(errors.customer?.email?.message)}
        {...register('customer.email')}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label={copy.phone}
          type="tel"
          dir="ltr"
          autoComplete="tel"
          error={fieldError(errors.customer?.phone?.message)}
          {...register('customer.phone')}
        />
        <FormField
          label={copy.city}
          autoComplete="address-level2"
          error={fieldError(errors.customer?.city?.message)}
          {...register('customer.city')}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label={copy.zip}
          autoComplete="postal-code"
          error={fieldError(errors.customer?.zip?.message)}
          {...register('customer.zip')}
        />
      </div>

      <SectionTitle>{copy.vehicleInfo}</SectionTitle>
      <div className="grid grid-cols-3 gap-3">
        <FormField
          label={copy.year}
          inputMode="numeric"
          maxLength={4}
          error={fieldError(errors.vehicleInfo?.year?.message)}
          {...register('vehicleInfo.year')}
        />
        <FormField
          label={copy.make}
          error={fieldError(errors.vehicleInfo?.make?.message)}
          {...register('vehicleInfo.make')}
        />
        <FormField
          label={copy.model}
          error={fieldError(errors.vehicleInfo?.model?.message)}
          {...register('vehicleInfo.model')}
        />
      </div>

      {/* Honeypot: off-screen and skipped by keyboard/AT; bots fill it. */}
      <div aria-hidden className="absolute -start-[9999px] h-0 overflow-hidden">
        <label>
          {copy.honeypot}
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <Turnstile ref={turnstile} siteKey={siteKey} onChange={setVerification} />
      {verification.status === 'interactive' && (
        <p className="text-xs text-neutral-600">{copy.verifyInteractive}</p>
      )}
      {verification.status === 'failed' && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[var(--radius)] border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <p className="flex-1">{copy.verifyFailed}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => turnstile.current?.retry()}
          >
            {copy.verifyRetry}
          </Button>
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => setStep('summary')}
        >
          {configuratorCopy.back}
        </Button>
        <Button
          type="submit"
          className="flex-[2]"
          disabled={isSubmitting || !ready}
          aria-busy={verification.status === 'verifying' || isSubmitting}
          data-testid="submit-lead"
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
