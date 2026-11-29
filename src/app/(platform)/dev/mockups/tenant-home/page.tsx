import { type CSSProperties } from 'react';

import { MiniConfigurator } from '@/features/mockups/MiniConfigurator';
import {
  ContactBlock,
  Footer,
  GalleryTeaser,
  Section,
  ServicesTeaser,
  SiteNav,
  TenantHero,
} from '@/features/mockups/sections';
import { SAMPLE_TENANTS } from '@/features/mockups/tokens';
import { brandToCssVars } from '@/lib/tenancy/brand';
import { tenantSiteUrl } from '@/lib/urls';

import { devOnly, param, type SearchParams } from '../dev-only';

export default async function TenantHomeMockup({ searchParams }: { searchParams: SearchParams }) {
  devOnly();
  const accentParam = await param(searchParams, 'accent');
  const tenant = SAMPLE_TENANTS.find((t) => t.id === accentParam) ?? SAMPLE_TENANTS[0];
  const vars = brandToCssVars({
    logoUrl: null,
    primary: '#e5e7eb',
    accent: tenant.accent,
    radius: 0.75,
  });
  const configureUrl = `${tenantSiteUrl('demo')}/configure`;
  return (
    <main className="tenant-theme relative bg-[#0b0c0e]" style={vars as unknown as CSSProperties}>
      <SiteNav
        brand={tenant.name}
        links={['Services', 'Gallery', 'Contact']}
        cta="Design yours"
        overlay
      />
      <TenantHero shop={tenant.name} href={configureUrl} />
      <Section
        eyebrow="Try it"
        title="Your car, your colour, your shade"
        intro="Pick your paint and tint here, then finish your build in the configurator."
        tone="dark"
      >
        <MiniConfigurator configureUrl={configureUrl} />
      </Section>
      <Section eyebrow="Services" title="Film we install" tone="darker">
        <ServicesTeaser />
      </Section>
      <Section eyebrow="Gallery" title="Recent work" tone="dark">
        <GalleryTeaser />
      </Section>
      <Section eyebrow="Contact" title="Visit the shop" tone="darker">
        <ContactBlock />
      </Section>
      <Footer brand={tenant.name} lines={['Services', 'Gallery', 'Contact', 'Privacy']} />
    </main>
  );
}
