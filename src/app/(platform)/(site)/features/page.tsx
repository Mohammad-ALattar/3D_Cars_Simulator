import { type Metadata } from 'next';

import { marketingCopy } from '@/content/copy';
import { PlatformHeader } from '@/features/marketing/chrome';
import { CtaBand, FeatureGrid, Section, ValueProps } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';

const { features, home } = marketingCopy;

export const metadata: Metadata = platformPageMetadata({
  title: features.title,
  description: features.description,
  path: '/features',
});

export default async function FeaturesPage() {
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
