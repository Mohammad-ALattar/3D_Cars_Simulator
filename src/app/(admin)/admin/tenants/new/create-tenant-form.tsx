'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormError, FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { adminCopy, commonCopy } from '@/content/copy';
import { createTenantSchema, type CreateTenantInput } from '@/lib/tenants/schemas';

import { createTenantAction } from '../actions';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

export function CreateTenantForm({ rootDomain }: { rootDomain: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateTenantInput>({ resolver: zodResolver(createTenantSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    // On success the action redirects to the tenant page.
    const state = await createTenantAction(values);
    if (state.status !== 'error') return;
    const fieldErrors = state.fieldErrors ?? {};
    for (const [field, message] of Object.entries(fieldErrors)) {
      setError(field as keyof CreateTenantInput, { message });
    }
    if (Object.keys(fieldErrors).length === 0)
      setFormError(state.message ?? commonCopy.unexpectedError);
  });

  const nameField = register('name', {
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!slugEdited) setValue('slug', slugify(event.target.value), { shouldValidate: false });
    },
  });
  const slugField = register('slug', { onChange: () => setSlugEdited(true) });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={formError} />
      <FormField label={adminCopy.name} error={errors.name?.message} {...nameField} />
      <FormField
        label={adminCopy.slug}
        hint={adminCopy.slugHint(rootDomain)}
        autoCapitalize="none"
        spellCheck={false}
        error={errors.slug?.message}
        {...slugField}
      />
      <FormField
        label={adminCopy.notificationEmail}
        hint={adminCopy.notificationEmailHint}
        type="email"
        error={errors.notificationEmail?.message}
        {...register('notificationEmail')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? adminCopy.creating : adminCopy.createTenant}
      </Button>
    </form>
  );
}
