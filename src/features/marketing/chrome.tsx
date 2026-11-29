import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader, type NavLink } from '@/components/site/SiteHeader';
import { marketingCopy } from '@/content/copy';
import { env } from '@/env';

/** Platform site navigation (the demo link only when a demo tenant is available). */
export function platformNav(): NavLink[] {
  const { nav } = marketingCopy;
  return [
    { href: '/features', label: nav.features },
    { href: '/how-it-works', label: nav.howItWorks },
    { href: '/login', label: nav.signIn },
  ];
}

export function PlatformHeader({ overlay = false }: { overlay?: boolean }) {
  return (
    <SiteHeader
      brand={env.PLATFORM_NAME}
      links={platformNav()}
      cta={{ href: '/request-access', label: marketingCopy.nav.requestAccess }}
      overlay={overlay}
    />
  );
}

export function PlatformFooter() {
  return (
    <SiteFooter
      brand={env.PLATFORM_NAME}
      links={[
        ...platformNav(),
        { href: '/request-access', label: marketingCopy.nav.requestAccess },
      ]}
    />
  );
}
