import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Section } from '@/components/site/Section';
import { siteCopy } from '@/content/copy';
import { getSite } from '@/features/site/data';
import { ContactDetails } from '@/features/site/sections';
import { tenantPageMetadata } from '@/lib/seo/tenant';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await getSite((await params).tenant);
  if (!site) return {};
  return tenantPageMetadata(site.tenant, {
    title: siteCopy.contactPage.title,
    description: siteCopy.contactPage.description(site.tenant.name),
    path: '/contact',
  });
}

/** Contact details that are filled in; with none, the "Design yours" call to action only. */
export default async function ContactPage({ params }: Props) {
  const site = await getSite((await params).tenant);
  if (!site) notFound();
  return (
    <main id="main">
      <Section
        id="contact"
        as="h1"
        eyebrow={siteCopy.contactEyebrow}
        title={siteCopy.contactTitle}
        intro={site.hasContact ? undefined : siteCopy.noContactBody}
        tone="darker"
      >
        {site.hasContact ? (
          <ContactDetails site={site} />
        ) : (
          <Link
            href="/configure"
            className="inline-flex rounded-[var(--radius)] bg-primary px-7 py-3 text-sm font-medium text-primary-foreground"
          >
            {siteCopy.designYours}
          </Link>
        )}
      </Section>
    </main>
  );
}
