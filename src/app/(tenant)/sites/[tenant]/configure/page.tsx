import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Configurator } from '@/features/configurator/Configurator';
import { configuratorCopy } from '@/features/configurator/copy';
import { type CameraPreset } from '@/features/configurator/engine/params';
import { defaultConfiguration } from '@/features/configurator/state/defaults';
import { configurationFromParams, stepFromParams } from '@/features/configurator/state/url';
import { getTenantCatalog } from '@/lib/catalog/queries';
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { turnstileSiteKey } from '@/lib/turnstile';

export const metadata: Metadata = { title: 'Design yours' };

const DEV_PRESETS: readonly CameraPreset[] = ['overview', 'side', 'front', 'rear'];

export default async function ConfigurePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
      />
    </main>
  );
}
