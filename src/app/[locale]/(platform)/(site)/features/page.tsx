import { type Metadata } from 'next';

import { marketingMessages } from '@/i18n/messages/marketing';
import { getMessages } from '@/i18n/server';
import { PlatformHeader } from '@/features/marketing/chrome';
import { CtaBand, FeatureGrid, Section, ValueProps } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata(): Promise<Metadata> {
  const { features } = await getMessages(marketingMessages);
  return platformPageMetadata({
    title: features.title,
    description: features.description,
    path: '/features',
  });
}

export default async function FeaturesPage() {
  const { features, home } = await getMessages(marketingMessages);
  return (
    <>
      <PlatformHeader />
      <main id="main">
        <Section
          id="features"
          as="h1"
          eyebrow={features.eyebrow}
          title={features.heading}
          intro={features.description}
          tone="darker"
        >
          <FeatureGrid />
        </Section>
        <Section id="why" eyebrow={home.whyEyebrow} title={home.whyTitle} tone="dark">
          <ValueProps />
        </Section>
        <CtaBand />
      </main>
    </>
  );
}
