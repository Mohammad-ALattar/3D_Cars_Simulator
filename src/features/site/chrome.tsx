import 'server-only';

import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader, type NavLink } from '@/components/site/SiteHeader';
import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';
import { env } from '@/env';

import { type Site } from './data';

/** Tenant navigation: only pages that have something to show. */
export async function tenantNav(site: Site): Promise<NavLink[]> {
  const siteCopy = await getMessages(siteMessages);
  const { nav } = siteCopy;
  return [
    { href: '/services', label: nav.services },
    ...(site.hasGallery ? [{ href: '/gallery', label: nav.gallery }] : []),
    ...(site.hasContact ? [{ href: '/contact', label: nav.contact }] : []),
  ];
}

function Wordmark({ site }: { site: Site }) {
  const { tenant } = site;
  return tenant.brand.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- tenant logo (R2); sized by CSS
    <img src={tenant.brand.logoUrl} alt={tenant.name} className="h-8 w-auto" />
  ) : (
    <span data-testid="tenant-wordmark">{tenant.name}</span>
  );
}

export async function TenantHeader({ site, overlay = false }: { site: Site; overlay?: boolean }) {
  const siteCopy = await getMessages(siteMessages);
  return (
    <SiteHeader
      brand={<Wordmark site={site} />}
      links={await tenantNav(site)}
      locales={site.tenant.enabledLocales}
      cta={{ href: '/configure', label: siteCopy.designYours }}
      overlay={overlay}
    />
  );
}

export async function TenantFooter({ site }: { site: Site }) {
  const siteCopy = await getMessages(siteMessages);
  return (
    <SiteFooter
      brand={site.tenant.name}
      links={[{ href: '/configure', label: siteCopy.designYours }, ...(await tenantNav(site))]}
      note={siteCopy.poweredBy(env.PLATFORM_NAME)}
    />
  );
}
