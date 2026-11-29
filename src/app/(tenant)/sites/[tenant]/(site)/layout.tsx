import { notFound } from 'next/navigation';

import { SkipLink } from '@/components/site/SkipLink';
import { TenantFooter, TenantHeader } from '@/features/site/chrome';
import { getSite } from '@/features/site/data';

/** Tenant site pages: Night Studio end to end, the tenant accent only (PLAN §7). */
export default async function TenantSiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const site = await getSite((await params).tenant);
  if (!site) notFound();
  return (
    <div className="studio min-h-dvh">
      <SkipLink />
      <TenantHeader site={site} />
      {children}
      <TenantFooter site={site} />
    </div>
  );
}
