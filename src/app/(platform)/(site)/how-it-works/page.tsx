import { type Metadata } from 'next';

import { marketingCopy } from '@/content/copy';
import { PlatformHeader } from '@/features/marketing/chrome';
import { CtaBand, HowItWorks, Section } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';

const { howItWorksPage } = marketingCopy;

export const metadata: Metadata = platformPageMetadata({
  title: howItWorksPage.title,
  description: howItWorksPage.description,
  path: '/how-it-works',
});

export default async function HowItWorksPage() {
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
