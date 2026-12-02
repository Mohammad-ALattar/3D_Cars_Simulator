import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { type Configuration } from '@/config/domain';
import { type Locale } from '@/i18n/locales';

import { leads, type LeadSummaryLine } from './leads';
import { tenants } from './tenants';

/**
 * A shared design (PLAN D15): the configuration, its summary frozen at creation in each language the
 * shop offers, and an optional snapshot. The id is 16 random bytes, base64url (22 characters):
 * unguessable and never reused. Expiry is a rule, not a column (src/lib/shares/expiry.ts): a
 * design linked to a lead never expires; an anonymous one expires 90 days after creation. When
 * the lead is deleted the link is cleared and the 90 days count from creation.
 */
export const sharedDesigns = pgTable(
  'shared_designs',
  {
    id: text('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    configuration: jsonb('configuration').$type<Configuration>().notNull(),
    summaryByLocale: jsonb('summary_by_locale')
      .$type<Partial<Record<Locale, LeadSummaryLine[]>>>()
      .notNull(),
    /** The language it was created in (the share page falls back to it). */
    locale: text('locale').$type<Locale>().notNull(),
    /** tenants/{tenantId}/designs/{id}.webp, or null when the browser could not capture one. */
    snapshotKey: text('snapshot_key'),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('shared_designs_tenant_created_idx').on(t.tenantId, t.createdAt.desc()),
    index('shared_designs_lead_idx').on(t.leadId),
  ],
);
