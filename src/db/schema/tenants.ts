import { sql } from 'drizzle-orm';
import { check, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { type Brand, type Contact } from '@/config/tenant';

import { tenantStatusEnum } from './enums';

export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    // Kept for billing to suspend later (D11).
    status: tenantStatusEnum('status').notNull().default('active'),
    brand: jsonb('brand').$type<Brand>().notNull(),
    contact: jsonb('contact').$type<Contact>().notNull(),
    notificationEmail: text('notification_email').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('tenants_slug_format', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`)],
);

/** Custom domains (Phase 4). Created now so later migrations stay additive. */
export const domains = pgTable(
  'domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    host: text('host').notNull().unique(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
  },
  (t) => [index('domains_tenant_id_idx').on(t.tenantId)],
);

export type TenantRow = typeof tenants.$inferSelect;
