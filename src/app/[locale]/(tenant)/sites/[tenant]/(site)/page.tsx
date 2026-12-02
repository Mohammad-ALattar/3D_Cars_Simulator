import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { JsonLd } from '@/components/json-ld';
import { Section } from '@/components/site/Section';
import { defaultConfiguration } from '@/features/configurator';
import { MiniConfigurator } from '@/features/mini-configurator/MiniConfigurator';
import { getSite } from '@/features/site/data';
import { GalleryGrid } from '@/features/site/GalleryGrid';
import { ContactDetails, PpfPackages, TenantHero } from '@/features/site/sections';
import { localeHref, localizeHref } from '@/i18n/locales';
import { siteMessages } from '@/i18n/messages/site';
import { getLocale, getMessages } from '@/i18n/server';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { urlOn } from '@/lib/seo/canonical';
import { getTenantCanonicalOrigin, tenantPageMetadata } from '@/lib/seo/tenant';

type Props = { params: Promise<{ tenant: string }> };

/** Gallery photos on the home page. */
const TEASER_PHOTOS = 8;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site) return {};
  return tenantPageMetadata(site.tenant, {
    description: siteCopy.homeDescription(site.tenant.name),
    path: '/',
  });
}

/** Approved order: hero → mini configurator → services → gallery → contact. */
export default async function TenantHomePage({ params }: Props) {
  const locale = await getLocale();
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site) notFound();
  const catalog = await getTenantCatalog(site.tenant.id);
  const initial = defaultConfiguration(catalog);
  const origin = await getTenantCanonicalOrigin(site.tenant);
  const field = (key: string) => site.contact.find((c) => c.key === key)?.value;
  const address = field('address');

  return (
    <main id="main">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AutomotiveBusiness',
          name: site.tenant.name,
          url: urlOn(origin, localeHref(locale, '/')),
          ...(site.tenant.brand.logoUrl ? { logo: site.tenant.brand.logoUrl } : {}),
          ...(field('phone') ? { telephone: field('phone') } : {}),
          ...(field('email') ? { email: field('email') } : {}),
          ...(address ? { address: { '@type': 'PostalAddress', streetAddress: address } } : {}),
          inLanguage: locale,
        }}
      />
      <TenantHero site={site} />
      {initial && (
        <Section
          id="try"
          eyebrow={siteCopy.tryEyebrow}
          title={siteCopy.tryTitle}
          intro={siteCopy.tryIntro}
          tone="dark"
        >
          <MiniConfigurator
            catalog={catalog}
            initial={initial}
            configureUrl={localizeHref(locale, '/configure')}
          />
        </Section>
      )}
      <Section
        id="services"
        eyebrow={siteCopy.servicesEyebrow}
        title={siteCopy.servicesTitle}
        tone="darker"
      >
        <PpfPackages catalog={catalog} specLimit={2} />
        <Link
          href={localizeHref(locale, '/services')}
          className="mt-8 inline-flex text-sm font-medium text-primary-text underline-offset-4 hover:underline"
        >
          {siteCopy.allServices}
        </Link>
      </Section>
      {site.hasGallery && (
        <Section
          id="gallery"
          eyebrow={siteCopy.galleryEyebrow}
          title={siteCopy.galleryTitle}
          tone="dark"
        >
          <GalleryGrid items={site.images.slice(0, TEASER_PHOTOS)} />
          {site.images.length > TEASER_PHOTOS && (
            <Link
              href={localizeHref(locale, '/gallery')}
              className="mt-8 inline-flex text-sm font-medium text-primary-text underline-offset-4 hover:underline"
            >
              {siteCopy.seeGallery}
            </Link>
          )}
        </Section>
      )}
      {site.hasContact && (
        <Section
          id="contact"
          eyebrow={siteCopy.contactEyebrow}
          title={siteCopy.contactTitle}
          tone={site.hasGallery ? 'darker' : 'dark'}
        >
          <ContactDetails site={site} />
        </Section>
      )}
    </main>
  );
}
