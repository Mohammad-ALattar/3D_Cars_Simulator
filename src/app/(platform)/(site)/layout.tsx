import { type Metadata } from 'next';
import { connection } from 'next/server';

import { SkipLink } from '@/components/site/SkipLink';
import { PlatformFooter } from '@/features/marketing/chrome';
import { platformUrl } from '@/lib/urls';

export const metadata: Metadata = { metadataBase: new URL(platformUrl('/')) };

/** Public platform pages: Night Studio, Volt Cyan accent. Each page renders its own header. */
export default async function PlatformSiteLayout({ children }: { children: React.ReactNode }) {
  // Rendered per request: the demo link depends on the database (DEMO_TENANT_SLUG may point to a
  // missing or suspended tenant), and CI builds have no database.
  await connection();
  return (
    <div className="studio platform-theme relative min-h-dvh">
      <SkipLink />
      {children}
      <PlatformFooter />
    </div>
  );
}
