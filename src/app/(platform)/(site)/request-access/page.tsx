import { type Metadata } from 'next';

import { marketingCopy } from '@/content/copy';
import { PlatformHeader } from '@/features/marketing/chrome';
import { RequestAccessSection } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';
import { turnstileSiteKey } from '@/lib/turnstile';

const { requestAccessPage } = marketingCopy;

export const metadata: Metadata = platformPageMetadata({
  title: requestAccessPage.title,
  description: requestAccessPage.description,
  path: '/request-access',
});

export default async function RequestAccessPage() {
  return (
    <>
      <PlatformHeader />
      <main id="main">
        <RequestAccessSection turnstileSiteKey={turnstileSiteKey()} as="h1" />
      </main>
    </>
  );
}
