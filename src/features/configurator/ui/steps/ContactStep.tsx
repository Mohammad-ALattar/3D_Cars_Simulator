import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { submitLead } from '@/lib/leads/actions';
import { leadFormSchema, type LeadFormValues, type SubmitLeadResult } from '@/lib/leads/schema';

import { configuratorCopy } from '../../copy';
import { useConfigurator, useConfiguratorStore } from '../../state/context';
import { useTurnstileSiteKey } from '../catalog-context';
import { SectionTitle } from '../OptionCard';
import { Turnstile, type TurnstileHandle } from '../Turnstile';

const copy = configuratorCopy.contact;
const TOKEN_WAIT_MS = 10_000;

export function ContactStep() {
  const store = useConfiguratorStore();
  const setStep = useConfigurator((s) => s.setStep);
  const siteKey = useTurnstileSiteKey();
  const turnstile = useRef<TurnstileHandle>(null);
  // Turnstile resolves asynchronously; a quick submit waits for the token instead of failing.
  const token = useRef('');
  const tokenWaiters = useRef<((token: string) => void)[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: {
      customer: { fullName: '', email: '', phone: '', zip: '' },
      vehicleInfo: { year: '', make: '', model: '' },
      website: '',
    },
  });

  const onToken = (value: string) => {
    token.current = value;
    if (value) for (const resolve of tokenWaiters.current.splice(0)) resolve(value);
  };
  const waitForToken = () =>
    token.current
      ? Promise.resolve(token.current)
      : new Promise<string>((resolve) => {
          tokenWaiters.current.push(resolve);
          setTimeout(() => resolve(token.current), TOKEN_WAIT_MS);
        });

  const submit = async (values: LeadFormValues) => {
    setFormError(null);
    const turnstileToken = await waitForToken();
    if (!turnstileToken) {
      setFormError(copy.errors.bot);
      return;
    }
    let result: SubmitLeadResult;
    try {
      result = await submitLead({
        ...values,
        configuration: store.getState().config,
        turnstileToken,
      });
    } catch {
      result = { ok: false, code: 'server' };
    }
    if (result.ok) {
      setStep('success');
      return;
    }
    setFormError(copy.errors[result.code]);
    turnstile.current?.reset(); // tokens are single-use
  };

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
        error={errors.customer?.fullName?.message}
        {...register('customer.fullName')}
      />
      <FormField
        label={copy.email}
        type="email"
        autoComplete="email"
        error={errors.customer?.email?.message}
        {...register('customer.email')}
      />
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label={copy.phone}
          type="tel"
          autoComplete="tel"
          error={errors.customer?.phone?.message}
          {...register('customer.phone')}
        />
        <FormField
          label={copy.zip}
          autoComplete="postal-code"
          error={errors.customer?.zip?.message}
          {...register('customer.zip')}
        />
      </div>

      <SectionTitle>{copy.vehicleInfo}</SectionTitle>
      <div className="grid grid-cols-3 gap-3">
        <FormField
          label={copy.year}
          inputMode="numeric"
          maxLength={4}
          error={errors.vehicleInfo?.year?.message}
          {...register('vehicleInfo.year')}
        />
        <FormField
          label={copy.make}
          error={errors.vehicleInfo?.make?.message}
          {...register('vehicleInfo.make')}
        />
        <FormField
          label={copy.model}
          error={errors.vehicleInfo?.model?.message}
          {...register('vehicleInfo.model')}
        />
      </div>

      {/* Honeypot: off-screen and skipped by keyboard/AT; bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          {copy.honeypot}
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <Turnstile ref={turnstile} siteKey={siteKey} onToken={onToken} />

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
          disabled={isSubmitting}
          data-testid="submit-lead"
        >
          {isSubmitting ? copy.submitting : copy.submit}
        </Button>
      </div>
    </form>
  );
}
