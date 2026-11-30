import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { localizeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';

import { Section } from '@/components/site/Section';
import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';
import { getSite } from '@/features/site/data';
import { ContactDetails } from '@/features/site/sections';
import { tenantPageMetadata } from '@/lib/seo/tenant';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const siteCopy = await getMessages(siteMessages);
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
  const locale = await getLocale();
  const siteCopy = await getMessages(siteMessages);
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
            href={localizeHref(locale, '/configure')}
            className="inline-flex rounded-[var(--radius)] bg-primary px-7 py-3 text-sm font-medium text-primary-foreground"
          >
            {siteCopy.designYours}
          </Link>
        )}
      </Section>
    </main>
  );
}
