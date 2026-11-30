import { type Metadata } from 'next';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { settingsMessages } from '@/i18n/messages/settings';
import { LOCALES } from '@/i18n/locales';
import { getMessages } from '@/i18n/server';
import { getTenantBySlug } from '@/lib/tenancy/queries';
import { GalleryManager } from '@/features/dashboard/settings/GalleryManager';
import { listGalleryImages } from '@/lib/gallery/queries';
import { requireTenant } from '@/lib/guards';
import { MAX_GALLERY_IMAGES } from '@/lib/uploads/service';

export async function generateMetadata(): Promise<Metadata> {
  const settingsCopy = await getMessages(settingsMessages);
  return { title: settingsCopy.gallery.title };
}

export default async function GallerySettingsPage() {
  const settingsCopy = await getMessages(settingsMessages);
  const { tenant } = await requireTenant();
  const images = await listGalleryImages(tenant.tenantId);
  const site = await getTenantBySlug(tenant.slug);
  const copy = settingsCopy.gallery;
  const { vehicleNames } = await getMessages(configuratorMessages);
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro(MAX_GALLERY_IMAGES)}</p>
      </div>
      <GalleryManager
        key={images.map((i) => `${i.id}:${JSON.stringify(i.caption)}:${i.vehicle}`).join('|')}
        max={MAX_GALLERY_IMAGES}
        locales={site?.enabledLocales ?? LOCALES}
        vehicleNames={vehicleNames}
        images={images.map(({ id, thumbUrl, caption, vehicle }) => ({
          id,
          thumbUrl,
          caption,
          vehicle,
        }))}
      />
    </div>
  );
}
