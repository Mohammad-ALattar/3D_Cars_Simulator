import 'server-only';

import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader, type NavLink } from '@/components/site/SiteHeader';
import { siteCopy } from '@/content/copy';
import { env } from '@/env';

import { type Site } from './data';

/** Tenant navigation: only pages that have something to show. */
export function tenantNav(site: Site): NavLink[] {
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

export function TenantHeader({ site, overlay = false }: { site: Site; overlay?: boolean }) {
  return (
    <SiteHeader
      brand={<Wordmark site={site} />}
      links={tenantNav(site)}
      cta={{ href: '/configure', label: siteCopy.designYours }}
      overlay={overlay}
    />
  );
}

export function TenantFooter({ site }: { site: Site }) {
  return (
    <SiteFooter
      brand={site.tenant.name}
      links={[{ href: '/configure', label: siteCopy.designYours }, ...tenantNav(site)]}
      note={siteCopy.poweredBy(env.PLATFORM_NAME)}
    />
  );
}
