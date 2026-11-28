import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { type Film, type Paint, type PpfKit, type VehicleId } from '@/config/domain';

import { tenants } from './tenants';

/**
 * One catalog row per tenant (D12: content is per tenant, no global default).
 * PLAN §8 says `jsonb[]`; a single jsonb array is used instead: same shape, simpler to query
 * and update atomically.
 */
export const catalog = pgTable('catalog', {
  tenantId: uuid('tenant_id')
    .primaryKey()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  vehicles: text('vehicles').array().$type<VehicleId[]>().notNull().default([]),
  ppfKits: text('ppf_kits').array().$type<PpfKit[]>().notNull().default([]),
  paints: jsonb('paints').$type<Paint[]>().notNull().default([]),
  films: jsonb('films').$type<Film[]>().notNull().default([]),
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
    caption: text('caption'),
    vehicle: text('vehicle').$type<VehicleId>(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('gallery_images_tenant_sort_idx').on(t.tenantId, t.sortOrder)],
);
