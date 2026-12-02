import { type Metadata } from 'next';

import { marketingMessages } from '@/i18n/messages/marketing';
import { getMessages } from '@/i18n/server';
import { PlatformHeader } from '@/features/marketing/chrome';
import { CtaBand, HowItWorks, Section } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const { howItWorksPage } = await getMessages(marketingMessages);
  return platformPageMetadata({
    title: howItWorksPage.title,
    description: howItWorksPage.description,
    path: '/how-it-works',
  });
}

export default async function HowItWorksPage() {
  const { howItWorksPage } = await getMessages(marketingMessages);
  return (
    <>
      <PlatformHeader />
      <main id="main">
        <Section
          id="how"
          as="h1"
          eyebrow={howItWorksPage.eyebrow}
          title={howItWorksPage.heading}
          intro={howItWorksPage.description}
          tone="darker"
        >
          <HowItWorks detailed />
        </Section>
        <CtaBand />
      </main>
    </>
  );
}
