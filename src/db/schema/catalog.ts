import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { type LocalizedText } from '@/i18n/localized';

import { type VehicleId } from '@/config/domain';
import { type CatalogOverrides } from '@/features/catalog/overrides';

import { tenants } from './tenants';

/**
 * One catalog row per tenant holding ONLY its overrides of the platform default catalog
 * (src/features/catalog/defaults.ts), merged on read (docs/CATALOG.md §5). Platform improvements
 * reach every tenant; a tenant change never forks the whole catalog.
 */
export const catalog = pgTable('catalog', {
  tenantId: uuid('tenant_id')
    .primaryKey()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  overrides: jsonb('overrides').$type<CatalogOverrides>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const galleryImages = pgTable(
  'gallery_images',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    thumbUrl: text('thumb_url').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    /** Per locale (src/i18n/localized.ts). */
    caption: jsonb('caption').$type<LocalizedText>(),
    vehicle: text('vehicle').$type<VehicleId>(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('gallery_images_tenant_sort_idx').on(t.tenantId, t.sortOrder)],
);
