import 'server-only';

import { cache } from 'react';

import { type Contact } from '@/config/tenant';
import { localized } from '@/i18n/localized';
import { type Locale } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { listGalleryImages } from '@/lib/gallery/queries';
import { getTenantBySlug } from '@/lib/tenancy/queries';

/** Contact fields that are filled in (each is optional), address and hours in `locale`. */
export function contactEntries(contact: Contact, locale: Locale, tenantDefault: Locale) {
  return (['address', 'phone', 'email', 'hours'] as const)
    .map((key) => ({ key, value: localized(contact[key], locale, tenantDefault)?.trim() ?? '' }))
    .filter((e) => e.value !== '');
}

/** Google Maps search for the address (no embed, no API key). */
export const mapsUrl = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/**
 * Tenant + what its site has to show (nav and sections are built from this), with its text in the
 * request's locale (falling back to the tenant's default locale).
 */
export const getSite = cache(async (slug: string) => {
  const tenant = await getTenantBySlug(slug);
  if (!tenant) return null;
  const locale = await getLocale();
  // Only what the (client) gallery needs.
  const images = (await listGalleryImages(tenant.id)).map(
    ({ id, url, thumbUrl, width, height, caption }) => ({
      id,
      url,
      thumbUrl,
      width,
      height,
      caption: localized(caption, locale, tenant.defaultLocale) ?? null,
    }),
  );
  const contact = contactEntries(tenant.contact, locale, tenant.defaultLocale);
  return {
    tenant,
    locale,
    images,
    contact,
    hasGallery: images.length > 0,
    hasContact: contact.length > 0,
  };
});

export type Site = NonNullable<Awaited<ReturnType<typeof getSite>>>;
