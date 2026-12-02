import Link from 'next/link';
import { notFound } from 'next/navigation';
import { localizeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';

import { getTenantBySlug } from '@/lib/tenancy/queries';

/**
 * /configure keeps its Phase 2 full-screen layout: a slim header (the page's height is
 * calc(100dvh - 57px)) and light glass panels (no studio tokens here).
 */
export default async function ConfigureLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const locale = await getLocale();
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) notFound();
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link href={localizeHref(locale, '/')} className="flex h-8 items-center">
            {tenant.brand.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- tenant logo (R2); sized by CSS
              <img src={tenant.brand.logoUrl} alt={tenant.name} className="h-8 w-auto" />
            ) : (
              <span className="font-semibold">{tenant.name}</span>
            )}
          </Link>
        </div>
      </header>
      {children}
    </>
  );
}
