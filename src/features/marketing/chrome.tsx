import 'server-only';

import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader, type NavLink } from '@/components/site/SiteHeader';
import { marketingMessages } from '@/i18n/messages/marketing';
import { getMessages } from '@/i18n/server';
import { env } from '@/env';
import { getDemoTenant } from '@/lib/marketing/demo';

/** Platform navigation; the demo link only when a demo tenant is available. */
export async function platformNav(): Promise<NavLink[]> {
  const marketingCopy = await getMessages(marketingMessages);
  const { nav } = marketingCopy;
  const demo = await getDemoTenant();
  return [
    { href: '/features', label: nav.features },
    { href: '/how-it-works', label: nav.howItWorks },
    ...(demo ? [{ href: '/demo', label: nav.demo }] : []),
    { href: '/login', label: nav.signIn },
  ];
}

export async function PlatformHeader({ overlay = false }: { overlay?: boolean }) {
  const marketingCopy = await getMessages(marketingMessages);
  return (
    <SiteHeader
      brand={env.PLATFORM_NAME}
      links={await platformNav()}
      cta={{ href: '/request-access', label: marketingCopy.nav.requestAccess }}
      overlay={overlay}
    />
  );
}

export async function PlatformFooter() {
  const marketingCopy = await getMessages(marketingMessages);
  return (
    <SiteFooter
      brand={env.PLATFORM_NAME}
      links={[
        ...(await platformNav()),
        { href: '/request-access', label: marketingCopy.nav.requestAccess },
      ]}
    />
  );
}
