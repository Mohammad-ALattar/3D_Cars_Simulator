import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { type Brand, type Contact } from '@/config/tenant';
import { type Locale } from '@/i18n/locales';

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
    /** Site languages (PLAN D6): the default is always one of the enabled locales. */
    defaultLocale: text('default_locale').$type<Locale>().notNull().default('en'),
    enabledLocales: text('enabled_locales')
      .array()
      .$type<Locale[]>()
      .notNull()
      .default(sql`'{en,ar}'::text[]`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('tenants_slug_format', sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check(
      'tenants_locales_valid',
      sql`${t.enabledLocales} <@ '{en,ar}'::text[] and cardinality(${t.enabledLocales}) > 0 and ${t.defaultLocale} = any(${t.enabledLocales})`,
    ),
  ],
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
    /** The tenant's canonical domain (SEO); aliases are never canonical. One per tenant. */
    isPrimary: boolean('is_primary').notNull().default(false),
  },
  (t) => [
    index('domains_tenant_id_idx').on(t.tenantId),
    uniqueIndex('domains_one_primary_per_tenant')
      .on(t.tenantId)
      .where(sql`${t.isPrimary}`),
  ],
);

export type TenantRow = typeof tenants.$inferSelect;
