/**
 * WhatsApp handoff (PLAN D14): a wa.me deep link with a prefilled message. No API, no tracking.
 * Pure and isomorphic: the number is validated in Settings → Branding and the link is built on the
 * server when a lead is accepted.
 */
import { E164 } from '@/config/tenant';
import { type Locale } from '@/i18n/locales';
import { configuratorMessages } from '@/i18n/messages/configurator';

/**
 * What an owner types ("+962 79 000 0000", "00962-79-000-0000", "(+971) 50 123 4567") → E.164,
 * or null when it is not a full international number.
 */
export function normalizeWhatsAppNumber(raw: string): string | null {
  const compact = raw.replace(/[\s().-]/g, '').replace(/^00/, '+');
  return E164.test(compact) ? compact : null;
}

/** wa.me links stay well under the lengths apps and browsers accept. */
export const MAX_LINK_LENGTH = 2000;
const MAX_VALUE = 80;

export interface WhatsAppLeadMessage {
  /** E.164. */
  number: string;
  locale: Locale;
  shopName: string;
  customerName: string;
  /** Vehicle name in `locale`. */
  vehicle: string;
  /** Summary lines in `locale` (the vehicle line is left out). */
  lines: { label: string; value: string }[];
  /** The saved design (configurator link with the whole configuration). */
  designUrl: string;
}

const clip = (s: string) => (s.length > MAX_VALUE ? `${s.slice(0, MAX_VALUE - 1)}…` : s);

/** The prefilled message in the lead's language. Lines are dropped from the end to fit the link. */
export function whatsAppLeadText(m: WhatsAppLeadMessage, maxLines = m.lines.length): string {
  const copy = configuratorMessages[m.locale].whatsapp;
  const firstName = m.customerName.trim().split(/\s+/)[0] ?? m.customerName;
  return [
    copy.greeting(m.shopName, firstName),
    copy.request(m.vehicle),
    ...m.lines.slice(0, maxLines).map((l) => `• ${l.label}: ${clip(l.value)}`),
    '',
    `${copy.design} ${m.designUrl}`,
  ].join('\n');
}

export function whatsAppLeadLink(m: WhatsAppLeadMessage): string {
  const base = `https://wa.me/${m.number.slice(1)}?text=`;
  for (let n = m.lines.length; n >= 0; n--) {
    const url = base + encodeURIComponent(whatsAppLeadText(m, n));
    if (url.length <= MAX_LINK_LENGTH || n === 0) return url;
  }
  return base;
}
