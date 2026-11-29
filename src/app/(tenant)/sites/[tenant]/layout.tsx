import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { siteCopy } from '@/content/copy';
import { brandToCssVars } from '@/lib/tenancy/brand';
import { getTenantBySlug } from '@/lib/tenancy/queries';

/**
 * Reached only through the proxy rewrite from {slug}.PLATFORM_ROOT_DOMAIN
 * (direct /sites/* on the platform host 404s in src/proxy.ts).
 */
type Params = { params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) return {};
  return { title: { default: tenant.name, template: `%s · ${tenant.name}` } };
}

export default async function TenantLayout({
  children,
  params,
}: Params & { children: React.ReactNode }) {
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
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold">{siteCopy.unavailableTitle}</h1>
          <p className="text-muted-foreground">{siteCopy.unavailableBody}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="studio tenant-theme min-h-dvh" style={style} data-tenant={tenant.slug}>
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          {tenant.brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- tenant-hosted logo (R2), no remotePatterns yet
            <img src={tenant.brand.logoUrl} alt={tenant.name} className="h-8 w-auto" />
          ) : (
            <span className="font-semibold">{tenant.name}</span>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}
