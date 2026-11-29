import 'server-only';

import { asc, eq } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db';
import { galleryImages } from '@/db/schema';

/** The tenant's gallery in display order (deduplicated per request). */
export const listGalleryImages = cache(async (tenantId: string) =>
  db
    .select()
    .from(galleryImages)
    .where(eq(galleryImages.tenantId, tenantId))
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.createdAt)),
);

export type GalleryImage = Awaited<ReturnType<typeof listGalleryImages>>[number];
