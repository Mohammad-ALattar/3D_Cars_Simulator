import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Section } from '@/components/site/Section';
import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';
import { getSite } from '@/features/site/data';
import { Extras, extraGroups, PpfPackages, TintFilms } from '@/features/site/sections';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { tenantPageMetadata } from '@/lib/seo/tenant';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site) return {};
  return tenantPageMetadata(site.tenant, {
    title: siteCopy.servicesPage.title,
    description: siteCopy.servicesPage.description(site.tenant.name),
    path: '/services',
  });
}

/** PPF kits (coverage diagrams + the tenant's own specs, D12), window films, extras. */
export default async function ServicesPage({ params }: Props) {
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site) notFound();
  const catalog = await getTenantCatalog(site.tenant.id);
  const extras = await extraGroups(catalog);
  return (
    <main id="main">
      <Section
        id="ppf"
        as="h1"
        eyebrow={siteCopy.servicesEyebrow}
        title={siteCopy.ppfTitle}
        tone="darker"
      >
        <PpfPackages catalog={catalog} />
      </Section>
      <Section id="tint" title={siteCopy.tintTitle} tone="dark">
        <TintFilms catalog={catalog} />
      </Section>
      {extras.length > 0 && (
        <Section id="extras" title={siteCopy.extrasTitle} tone="darker">
          <Extras groups={extras} />
        </Section>
      )}
    </main>
  );
}
