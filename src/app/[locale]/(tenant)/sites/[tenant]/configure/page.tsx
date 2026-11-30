import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import { env } from '@/env';
import { Configurator } from '@/features/configurator/Configurator';
import { configuratorMessages } from '@/i18n/messages/configurator';
import { getMessages } from '@/i18n/server';
import {
  configurationFromParams,
  defaultConfiguration,
  stepFromParams,
  type CameraPreset,
} from '@/features/configurator';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { isMobileUserAgent } from '@/lib/user-agent';
import { turnstileSiteKey } from '@/lib/turnstile';

export const metadata: Metadata = { title: 'Design yours' };

const DEV_PRESETS: readonly CameraPreset[] = ['overview', 'side', 'front', 'rear'];
/** Measurement tools (`?perf=1`): development and Vercel previews, never production. */
const DEV_TOOLS = process.env.NODE_ENV !== 'production' || env.VERCEL_ENV === 'preview';

export default async function ConfigurePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const configuratorCopy = await getMessages(configuratorMessages);
  const tenant = await getTenantBySlug((await params).tenant);
  if (!tenant) notFound();

  const catalog = await getTenantCatalog(tenant.id);
  const defaults = defaultConfiguration(catalog);
  if (!defaults) {
    return (
      <main className="flex min-h-[60dvh] items-center justify-center p-6 text-center">
        <p className="text-muted-foreground">{configuratorCopy.notConfigured}</p>
      </main>
    );
  }

  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    if (typeof v === 'string') query.set(k, v);
  const cam = query.get('cam');
  const cameraPreset =
    process.env.NODE_ENV !== 'production' && DEV_PRESETS.includes(cam as CameraPreset)
      ? (cam as CameraPreset)
      : undefined;

  return (
    <main className="relative h-[calc(100dvh-57px)] min-h-[420px] bg-[#0b0c0e]">
      <Configurator
        initial={configurationFromParams(query, defaults, catalog)}
        initialStep={stepFromParams(query, 'vehicle')}
        defaults={defaults}
        catalog={catalog}
        turnstileSiteKey={turnstileSiteKey()}
        cameraPreset={cameraPreset}
        perf={DEV_TOOLS && query.get('perf') === '1'}
        desktopGuess={!isMobileUserAgent((await headers()).get('user-agent'))}
      />
    </main>
  );
}
