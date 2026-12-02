'use client';

import { useId, useRef, useState, useTransition, type CSSProperties } from 'react';

import {
  finalizeLogoAction,
  removeLogoAction,
  updateBrandingAction,
} from '@/app/(app)/(dashboard)/dashboard/(app)/settings/actions';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { type Contact } from '@/config/tenant';
import { settingsMessages } from '@/i18n/messages/settings';
import { useMessages } from '@/i18n/client';
import { toLocalizedText } from '@/i18n/localized';
import { dirOf, LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/locales';
import { ACCEPTED_MIME_TYPES } from '@/lib/storage/limits';
import { normalizeWhatsAppNumber } from '@/lib/whatsapp';
import {
  accentTextOnDark,
  brandToCssVars,
  contrastRatio,
  DARK_TEXT_SURFACE,
} from '@/lib/tenancy/brand';

import { uploadToStorage } from './upload';

const HEX = /^#[0-9a-f]{6}$/i;
/** Non-text UI (buttons, rings) needs 3:1 against the background (WCAG 1.4.11). */
const UI_CONTRAST = 3;

export interface BrandingValues {
  name: string;
  logoUrl: string | null;
  primary: string;
  accent: string;
  radius: number;
  contact: Contact;
  defaultLocale: Locale;
  enabledLocales: Locale[];
}

/** Settings → Branding with a live preview themed exactly like the tenant site. */
export function BrandingForm({ initial }: { initial: BrandingValues }) {
  const settingsCopy = useMessages(settingsMessages);
  const copy = settingsCopy.branding;
  const ids = {
    accent: useId(),
    accentHex: useId(),
    radius: useId(),
    contact: useId(),
    defaultLocale: useId(),
  };
  const [accent, setAccent] = useState(initial.accent);
  const [radius, setRadius] = useState(initial.radius);
  const [contact, setContact] = useState<Contact>({
    ...initial.contact,
    address: toLocalizedText(initial.contact.address ?? {}, initial.defaultLocale),
    hours: toLocalizedText(initial.contact.hours ?? {}, initial.defaultLocale),
  });
  // As typed; stored normalized (E.164). Empty = no WhatsApp button.
  const [whatsApp, setWhatsApp] = useState(initial.contact.whatsapp ?? '');
  const whatsAppNumber = whatsApp.trim() === '' ? null : normalizeWhatsAppNumber(whatsApp);
  const whatsAppInvalid = whatsApp.trim() !== '' && whatsAppNumber === null;
  const [defaultLocale, setDefaultLocale] = useState(initial.defaultLocale);
  const [enabledLocales, setEnabledLocales] = useState(initial.enabledLocales);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [uploading, startUpload] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const validAccent = HEX.test(accent) ? accent.toLowerCase() : initial.accent;
  const vars = brandToCssVars({
    logoUrl,
    primary: initial.primary,
    accent: validAccent,
    radius,
  }) as unknown as CSSProperties;
  const uiRatio = contrastRatio(validAccent, DARK_TEXT_SURFACE);
  const textShade = accentTextOnDark(validAccent);

  const setField = (key: 'email' | 'phone', value: string) =>
    setContact((c) => ({ ...c, [key]: value.trim() === '' ? null : value }));
  const setText = (key: 'address' | 'hours', locale: Locale, value: string) =>
    setContact((c) => ({
      ...c,
      [key]: { ...toLocalizedText(c[key] ?? {}, defaultLocale), [locale]: value },
    }));
  const toggleLocale = (locale: Locale, on: boolean) => {
    const next = LOCALES.filter((l) => (l === locale ? on : enabledLocales.includes(l)));
    if (next.length === 0) return; // at least one language
    setEnabledLocales(next);
    if (!next.includes(defaultLocale) && next[0]) setDefaultLocale(next[0]);
  };

  const save = () => {
    setStatus(null);
    if (whatsAppInvalid) return; // the field shows why
    startSave(async () => {
      const result = await updateBrandingAction({
        accent: validAccent,
        radius,
        contact: { ...contact, whatsapp: whatsAppNumber },
        defaultLocale,
        enabledLocales,
      });
      setStatus(
        result.ok
          ? { kind: 'ok', text: settingsCopy.saved }
          : { kind: 'error', text: settingsCopy.catalog.errors.server },
      );
    });
  };

  const onLogo = (file: File | undefined) => {
    if (!file) return;
    setStatus(null);
    startUpload(async () => {
      const uploaded = await uploadToStorage(file, 'logo');
      const result = uploaded.ok ? await finalizeLogoAction(uploaded.key) : uploaded;
      if (result.ok) setLogoUrl(result.url);
      else
        setStatus({
          kind: 'error',
          text:
            settingsCopy.gallery.errors[result.code] ??
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- upload_failed is defined in copy.ts
            settingsCopy.gallery.errors.upload_failed!,
        });
      if (fileInput.current) fileInput.current.value = '';
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <form
        className="grid content-start gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">{copy.logo}</legend>
          <div className="flex flex-wrap items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- R2-hosted logo
              <img
                src={logoUrl}
                alt=""
                className="h-10 w-auto rounded border bg-neutral-900 p-1"
                data-testid="logo-preview"
              />
            )}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPTED_MIME_TYPES.join(',')}
              className="sr-only"
              id="logo-file"
              data-testid="logo-file"
              onChange={(e) => onLogo(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            >
              {uploading ? copy.uploading : logoUrl ? copy.replaceLogo : copy.uploadLogo}
            </Button>
            {logoUrl && (
              <Button
                type="button"
                variant="ghost"
                disabled={uploading}
                onClick={() =>
                  startUpload(async () => {
                    await removeLogoAction();
                    setLogoUrl(null);
                  })
                }
              >
                {copy.removeLogo}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{copy.logoHint}</p>
        </fieldset>

        <div className="grid gap-2">
          <Label htmlFor={ids.accent}>{copy.accent}</Label>
          <div className="flex items-center gap-3">
            <input
              id={ids.accent}
              type="color"
              value={validAccent}
              onChange={(e) => setAccent(e.target.value)}
              className="h-10 w-14 cursor-pointer rounded border p-1"
            />
            <input
              id={ids.accentHex}
              aria-label={`${copy.accent} (hex)`}
              value={accent}
              maxLength={7}
              onChange={(e) => setAccent(e.target.value)}
              className="h-10 w-28 rounded-md border border-input px-3 font-mono text-sm"
              data-testid="accent-hex"
            />
          </div>
          <p className="text-xs text-muted-foreground">{copy.accentHint}</p>
          {uiRatio < UI_CONTRAST && (
            <p
              role="status"
              className="rounded-md bg-amber-50 p-3 text-sm text-amber-900"
              data-testid="contrast-warning"
            >
              {copy.lowContrast(uiRatio.toFixed(1))}{' '}
              <span className="inline-flex items-center gap-1 align-middle">
                {copy.textShade}
                <span
                  className="inline-block size-4 rounded border"
                  style={{ backgroundColor: textShade }}
                />
                <code>{textShade}</code>
              </span>
            </p>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor={ids.radius}>{copy.radius}</Label>
          <input
            id={ids.radius}
            type="range"
            min={0}
            max={1.5}
            step={0.25}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          />
        </div>

        <fieldset className="grid gap-3">
          <legend className="text-sm font-medium">{copy.contact}</legend>
          <FormField
            label={copy.email}
            type="email"
            value={contact.email ?? ''}
            onChange={(e) => setField('email', e.target.value)}
          />
          <FormField
            label={copy.phone}
            value={contact.phone ?? ''}
            maxLength={40}
            onChange={(e) => setField('phone', e.target.value)}
          />
          <FormField
            label={copy.whatsapp}
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="off"
            maxLength={24}
            value={whatsApp}
            hint={copy.whatsappHint}
            error={whatsAppInvalid ? copy.whatsappInvalid : undefined}
            onChange={(e) => setWhatsApp(e.target.value)}
            data-testid="branding-whatsapp"
          />
          {(['address', 'hours'] as const).flatMap((key) =>
            enabledLocales.map((locale) => {
              const id = `${ids.contact}-${key}-${locale}`;
              const value = contact[key];
              return (
                <div key={id} className="grid gap-1.5">
                  <Label htmlFor={id}>{copy.inLanguage(copy[key], LOCALE_NAMES[locale])}</Label>
                  <textarea
                    id={id}
                    rows={2}
                    maxLength={300}
                    lang={locale}
                    dir={dirOf(locale)}
                    value={typeof value === 'string' ? value : (value?.[locale] ?? '')}
                    onChange={(e) => setText(key, locale, e.target.value)}
                    className="rounded-md border border-input px-3 py-2 text-sm"
                  />
                </div>
              );
            }),
          )}
          <p className="text-xs text-muted-foreground">{copy.contactHint}</p>
        </fieldset>

        <fieldset className="grid gap-3" data-testid="site-languages">
          <legend className="text-sm font-medium">{copy.languages}</legend>
          <p className="text-xs text-muted-foreground">{copy.languagesHint}</p>
          <div className="flex flex-wrap gap-4">
            {LOCALES.map((locale) => (
              <label key={locale} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={enabledLocales.includes(locale)}
                  onChange={(e) => toggleLocale(locale, e.target.checked)}
                />
                <span lang={locale}>{LOCALE_NAMES[locale]}</span>
              </label>
            ))}
          </div>
          <div className="grid w-fit gap-1.5">
            <Label htmlFor={ids.defaultLocale}>{copy.defaultLanguage}</Label>
            <select
              id={ids.defaultLocale}
              value={defaultLocale}
              onChange={(e) => setDefaultLocale(e.target.value as Locale)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {enabledLocales.map((locale) => (
                <option key={locale} value={locale}>
                  {LOCALE_NAMES[locale]}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        {status && (
          <p
            role={status.kind === 'error' ? 'alert' : 'status'}
            className={
              status.kind === 'error' ? 'text-sm text-destructive' : 'text-sm text-emerald-700'
            }
          >
            {status.text}
          </p>
        )}
        <Button type="submit" disabled={saving} className="w-fit" data-testid="branding-save">
          {saving ? settingsCopy.saving : settingsCopy.save}
        </Button>
      </form>

      {/* Live preview: the same CSS variables and classes as the tenant site. */}
      <section aria-label={copy.preview} className="grid content-start gap-2">
        <p className="text-sm font-medium">{copy.preview}</p>
        <div
          className="studio tenant-theme overflow-hidden rounded-xl border"
          style={vars}
          data-testid="branding-preview"
        >
          <div className="flex items-center justify-between border-b border-studio-line px-4 py-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- R2-hosted logo
              <img src={logoUrl} alt={initial.name} className="h-7 w-auto" />
            ) : (
              <span className="font-display">{initial.name}</span>
            )}
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
              {copy.previewCta}
            </span>
          </div>
          <div className="grid gap-3 p-5">
            <p className="text-xs font-semibold tracking-[0.18em] text-primary-text uppercase">
              {copy.previewLink}
            </p>
            <p className="font-display text-2xl">{initial.name}</p>
            <span className="w-fit rounded-[var(--radius)] bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
              {copy.previewCta}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
