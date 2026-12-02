import { type Metadata } from 'next';

import { marketingMessages } from '@/i18n/messages/marketing';
import { getMessages } from '@/i18n/server';
import { PlatformHeader } from '@/features/marketing/chrome';
import { RequestAccessSection } from '@/features/marketing/sections';
import { platformPageMetadata } from '@/lib/seo/metadata';
import { turnstileSiteKey } from '@/lib/turnstile';

export async function generateMetadata(): Promise<Metadata> {
  const { requestAccessPage } = await getMessages(marketingMessages);
  return platformPageMetadata({
    title: requestAccessPage.title,
    description: requestAccessPage.description,
    path: '/request-access',
  });
}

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
