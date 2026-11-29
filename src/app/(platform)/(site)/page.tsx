import { type Metadata } from 'next';

import { marketingCopy } from '@/content/copy';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { defaultConfiguration } from '@/features/configurator/state/defaults';
import { BrandPlayground } from '@/features/marketing/BrandPlayground';
import { PlatformHeader } from '@/features/marketing/chrome';
import { ScrollHero } from '@/features/marketing/hero/ScrollHero';
import {
  HowItWorks,
  RequestAccessSection,
  Section,
  ValueProps,
} from '@/features/marketing/sections';
import { MiniConfigurator } from '@/features/mini-configurator/MiniConfigurator';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { demoConfigureUrl, getDemoTenant } from '@/lib/marketing/demo';
import { platformPageMetadata } from '@/lib/seo/metadata';
import { turnstileSiteKey } from '@/lib/turnstile';

const { home, hero, nav } = marketingCopy;

export const metadata: Metadata = platformPageMetadata({
  title: home.title,
  description: home.description,
  path: '/',
  absoluteTitle: true,
});

/** Approved order: hero → value props → brand → mini configurator → how it works → request access. */
export default async function PlatformHome() {
  const demo = await getDemoTenant();
  const configureUrl = await demoConfigureUrl();
  const catalog = demo ? await getTenantCatalog(demo.id) : DEFAULT_CATALOG;
  const initial = { ...defaultConfiguration(catalog)!, vehicle: 'coupe' as const };
  return (
    <>
      <PlatformHeader overlay />
      <main id="main">
        <ScrollHero
          headline={hero.headline}
          cta={
            configureUrl
              ? { href: '/demo', label: hero.demoCta }
              : { href: '/request-access', label: nav.requestAccess }
          }
          skipLabel={hero.skip}
        />
        <Section id="why" eyebrow={home.whyEyebrow} title={home.whyTitle} tone="dark">
          <ValueProps />
        </Section>
        <Section
          id="brand"
          eyebrow={home.brandEyebrow}
          title={home.brandTitle}
          intro={home.brandIntro}
          tone="darker"
        >
          <BrandPlayground />
        </Section>
        <Section
          id="try"
          eyebrow={home.tryEyebrow}
          title={home.tryTitle}
          intro={home.tryIntro}
          tone="dark"
        >
          <MiniConfigurator catalog={catalog} initial={initial} configureUrl={configureUrl} />
        </Section>
        <Section id="how" eyebrow={home.howEyebrow} title={home.howTitle} tone="darker">
          <HowItWorks />
        </Section>
        <RequestAccessSection turnstileSiteKey={turnstileSiteKey()} />
      </main>
    </>
  );
}
