import { type Metadata } from 'next';

import { marketingMessages } from '@/i18n/messages/marketing';
import { localeHref, localizeHref } from '@/i18n/locales';
import { getLocale, getMessages } from '@/i18n/server';
import { defaultCatalog } from '@/features/catalog/defaults-text';
import { DEFAULT_CONFIGURATION, defaultConfiguration } from '@/features/configurator';
import { BrandPlayground } from '@/features/marketing/BrandPlayground';
import { PlatformHeader } from '@/features/marketing/chrome';
import { ScrollHero } from '@/features/marketing/scroll-hero';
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
import { platformUrl } from '@/lib/urls';
import { JsonLd } from '@/components/json-ld';
import { env } from '@/env';

export async function generateMetadata(): Promise<Metadata> {
  const { home } = await getMessages(marketingMessages);
  return platformPageMetadata({
    title: home.title,
    description: home.description,
    path: '/',
    absoluteTitle: true,
  });
}

/** Approved order: hero → value props → brand → mini configurator → how it works → request access. */
export default async function PlatformHome() {
  const { home, hero, nav } = await getMessages(marketingMessages);
  const demo = await getDemoTenant();
  const locale = await getLocale();
  const configureUrl = await demoConfigureUrl(locale);
  const catalog = demo ? await getTenantCatalog(demo.id) : defaultCatalog(locale);
  const initial = {
    ...(defaultConfiguration(catalog) ?? DEFAULT_CONFIGURATION),
    vehicle: 'coupe' as const,
  };
  return (
    <>
      <PlatformHeader overlay />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: env.PLATFORM_NAME,
          url: platformUrl(localeHref(locale, '/')),
        }}
      />
      <main id="main">
        <ScrollHero
          headline={hero.headline}
          cta={
            configureUrl
              ? { href: localizeHref(locale, '/demo'), label: hero.demoCta }
              : { href: localizeHref(locale, '/request-access'), label: nav.requestAccess }
          }
          skipLabel={hero.skip}
          frames={hero.frames}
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
