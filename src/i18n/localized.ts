import { z } from 'zod';

import { LOCALES, type Locale } from './locales';

/**
 * Tenant-editable text per locale (PLAN D6): catalog names and specs, contact address and hours,
 * gallery captions. A plain string is the legacy form (written before Phase 4) and reads as text
 * in the tenant's default locale.
 */
export type LocalizedText = Partial<Record<Locale, string>>;
export type StoredText = LocalizedText | string;

/**
 * The text for `locale`: that locale, else the tenant's default, else any non-empty value. Empty
 * strings count as missing. `undefined` only when there is no text at all.
 */
export function localized(
  text: StoredText | null | undefined,
  locale: Locale,
  tenantDefault: Locale,
): string | undefined {
  if (text == null) return undefined;
  if (typeof text === 'string') return text.trim() ? text : undefined;
  const pick = (l: Locale) => (text[l]?.trim() ? text[l] : undefined);
  return pick(locale) ?? pick(tenantDefault) ?? LOCALES.map(pick).find(Boolean);
}

/** A legacy string becomes `{ [tenantDefault]: s }`; objects lose empty entries. */
export function toLocalizedText(text: StoredText, tenantDefault: Locale): LocalizedText {
  if (typeof text === 'string') return text.trim() ? { [tenantDefault]: text } : {};
  return Object.fromEntries(
    Object.entries(text).filter(([, v]) => typeof v === 'string' && v.trim() !== ''),
  ) as LocalizedText;
}

/** Sets one locale's text, keeping the others (an empty string removes that locale). */
export function withLocale(
  text: StoredText | null | undefined,
  locale: Locale,
  value: string,
  tenantDefault: Locale,
): LocalizedText {
  const next = toLocalizedText(text ?? {}, tenantDefault);
  if (value.trim()) next[locale] = value.trim();
  else delete next[locale];
  return next;
}

/** Stored text: a per-locale object, or a legacy plain string. `inner` bounds each value. */
export const storedTextSchema = (inner: z.ZodString) =>
  z.union([inner, z.partialRecord(z.enum(LOCALES), inner)]);

/** Per-locale text as written from now on (no legacy strings). */
export const localizedTextSchema = (inner: z.ZodString) => z.partialRecord(z.enum(LOCALES), inner);
