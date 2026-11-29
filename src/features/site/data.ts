import 'server-only';

import { cache } from 'react';

import { type Contact } from '@/config/tenant';
import { listGalleryImages } from '@/lib/gallery/queries';
import { getTenantBySlug } from '@/lib/tenancy/queries';

/** Contact fields that are filled in (each is optional for a fresh tenant). */
export function contactEntries(contact: Contact) {
  return (['address', 'phone', 'email', 'hours'] as const)
    .map((key) => ({ key, value: contact[key]?.trim() ?? '' }))
    .filter((e) => e.value !== '');
}

/** Google Maps search for the address (no embed, no API key). */
export const mapsUrl = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** Tenant + what its site has to show (nav and sections are built from this). */
export const getSite = cache(async (slug: string) => {
  const tenant = await getTenantBySlug(slug);
  if (!tenant) return null;
  // Only what the (client) gallery needs.
  const images = (await listGalleryImages(tenant.id)).map(
    ({ id, url, thumbUrl, width, height, caption }) => ({
      id,
      url,
      thumbUrl,
      width,
      height,
      caption,
    }),
  );
  const contact = contactEntries(tenant.contact);
  return { tenant, images, contact, hasGallery: images.length > 0, hasContact: contact.length > 0 };
});

export type Site = NonNullable<Awaited<ReturnType<typeof getSite>>>;
