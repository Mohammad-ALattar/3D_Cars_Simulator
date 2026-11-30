import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { siteMessages } from '@/i18n/messages/site';
import { getMessages } from '@/i18n/server';
import { getTenantCanonicalOrigin, TENANT_OG_IMAGE_PATH } from '@/lib/seo/tenant';
import { brandToCssVars } from '@/lib/tenancy/brand';
import { getTenantBySlug } from '@/lib/tenancy/queries';

/**
 * Reached only through the proxy rewrite from {slug}.PLATFORM_ROOT_DOMAIN
 * (direct /sites/* on the platform host 404s in src/proxy.ts). Applies the tenant's brand;
 * the site pages (group `(site)`) and /configure bring their own chrome.
 */
type Params = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) return {};
  return {
    title: { default: tenant.name, template: `%s · ${tenant.name}` },
    metadataBase: new URL(await getTenantCanonicalOrigin(tenant)),
    // Default share image for pages without their own metadata (e.g. /configure).
    openGraph: {
      siteName: tenant.name,
      images: [{ url: TENANT_OG_IMAGE_PATH, width: 1200, height: 630 }],
    },
    ...(tenant.status === 'suspended' ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function TenantLayout({
  children,
  params,
}: Params & { children: React.ReactNode }) {
  const siteCopy = await getMessages(siteMessages);
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) notFound();

  // Validated values only (see brandToCssVars), so this cannot inject arbitrary CSS.
  const style = brandToCssVars(tenant.brand) as React.CSSProperties;

  if (tenant.status === 'suspended') {
    return (
      <div
        className="studio tenant-theme flex min-h-dvh items-center justify-center p-6 text-center"
        style={style}
      >
        <main className="grid gap-2">
          <h1 className="font-display text-2xl">{siteCopy.unavailableTitle}</h1>
          <p className="text-muted-foreground">{siteCopy.unavailableBody}</p>
        </main>
      </div>
    );
  }

  return (
    <div className="tenant-theme min-h-dvh" style={style} data-tenant={tenant.slug}>
      {children}
    </div>
  );
}
