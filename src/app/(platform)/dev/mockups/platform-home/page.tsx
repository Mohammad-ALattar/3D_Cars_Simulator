import { env } from '@/env';
import { BrandPlayground } from '@/features/mockups/BrandPlayground';
import { HeroLive } from '@/features/mockups/HeroLive';
import { MiniConfigurator } from '@/features/mockups/MiniConfigurator';
import {
  accentVars,
  Footer,
  HowItWorks,
  RequestAccessSection,
  Section,
  SiteNav,
  ValueProps,
} from '@/features/mockups/sections';
import { PLATFORM_ACCENT } from '@/features/mockups/tokens';
import { tenantSiteUrl } from '@/lib/urls';

import { devOnly, param, type SearchParams } from '../dev-only';

export default async function PlatformHomeMockup({ searchParams }: { searchParams: SearchParams }) {
  devOnly();
  const configureUrl = `${tenantSiteUrl('demo')}/configure`;
  return (
    <main style={accentVars(PLATFORM_ACCENT)} className="relative bg-[#0b0c0e]">
      <SiteNav
        brand={env.PLATFORM_NAME}
        links={['Features', 'How it works', 'Demo', 'Sign in']}
        cta="Request access"
        overlay
      />
      <HeroLive
        headline="Sell film on a car they can turn"
        cta={{ label: 'See the live demo', href: configureUrl }}
        forceReduced={(await param(searchParams, 'motion')) === 'reduce'}
        heightVh={400}
      />
      <Section eyebrow="Why shops use it" title="From scrolling to a signed quote" tone="dark">
        <ValueProps />
      </Section>
      <Section
        eyebrow="See it with your brand"
        title="Your colours, your name, in seconds"
        intro="Type your shop name and pick your colour. This is how your customers will see it."
        tone="darker"
      >
        <BrandPlayground />
      </Section>
      <Section
        eyebrow="Try it"
        title="Pick a colour. Darken the glass."
        intro="The same engine your customers use. Continue where you left off in the full configurator."
        tone="dark"
      >
        <MiniConfigurator configureUrl={configureUrl} />
      </Section>
      <Section eyebrow="How it works" title="Live in three steps" tone="darker">
        <HowItWorks />
      </Section>
      <RequestAccessSection />
      <Footer
        brand={env.PLATFORM_NAME}
        lines={['Features', 'How it works', 'Demo', 'Contact', 'Sign in']}
      />
    </main>
  );
}
