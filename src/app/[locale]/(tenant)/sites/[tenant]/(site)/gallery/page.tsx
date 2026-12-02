import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Section } from '@/components/site/Section';
import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';
import { getSite } from '@/features/site/data';
import { GalleryGrid } from '@/features/site/GalleryGrid';
import { tenantPageMetadata } from '@/lib/seo/tenant';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site?.hasGallery) return {};
  return tenantPageMetadata(site.tenant, {
    title: siteCopy.galleryPage.title,
    description: siteCopy.galleryPage.description(site.tenant.name),
    path: '/gallery',
  });
}

/** The shop's work photos. A 404 while there are none (PLAN §5: the page is hidden). */
export default async function GalleryPage({ params }: Props) {
  const siteCopy = await getMessages(siteMessages);
  const site = await getSite((await params).tenant);
  if (!site?.hasGallery) notFound();
  return (
    <main id="main">
      <Section
        id="gallery"
        as="h1"
        eyebrow={siteCopy.galleryEyebrow}
        title={siteCopy.galleryTitle}
        tone="darker"
      >
        <GalleryGrid items={site.images} />
      </Section>
    </main>
  );
}
