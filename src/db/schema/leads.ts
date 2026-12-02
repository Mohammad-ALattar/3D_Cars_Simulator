import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

import { type Locale } from '@/i18n/locales';

import { type Configuration } from '@/config/domain';

import { user } from './auth';
import { leadEventTypeEnum, leadSourceEnum, leadStatusEnum, platformLeadStatusEnum } from './enums';
import { tenants } from './tenants';

export interface LeadCustomer {
  fullName: string;
  email: string;
  phone: string;
  /** City / area (required since Phase 4; older leads have none). */
  city?: string;
  /** Optional since Phase 4 (most Jordan/GCC customers don't know theirs); older leads have one. */
  zip?: string;
}

export interface LeadSummaryLine {
  key: string;
  label: string;
  value: string;
  notRendered?: boolean;
  legalWarning?: boolean;
}

export interface LeadVehicleInfo {
  year: string;
  make: string;
  model: string;
}

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    status: leadStatusEnum('status').notNull().default('new'),
    customer: jsonb('customer').$type<LeadCustomer>().notNull(),
    vehicleInfo: jsonb('vehicle_info').$type<LeadVehicleInfo>(),
    // Null for `source = 'contact'` leads. Validated with configurationSchema before insert.
    configuration: jsonb('configuration').$type<Configuration>(),
    /**
     * Display names resolved at submit time (a later catalog rename never changes old leads), in
     * the shop's default language. `summaryByLocale`: the same in each language the shop offers.
     */
    summary: jsonb('summary').$type<LeadSummaryLine[]>(),
    summaryByLocale: jsonb('summary_by_locale').$type<Partial<Record<Locale, LeadSummaryLine[]>>>(),
    /** The language the customer used (their confirmation email is in it). */
    locale: text('locale').$type<Locale>().notNull().default('en'),
    snapshotUrl: text('snapshot_url'),
    notes: text('notes'),
    source: leadSourceEnum('source').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('leads_tenant_created_idx').on(t.tenantId, t.createdAt.desc()),
    index('leads_tenant_status_idx').on(t.tenantId, t.status),
  ],
);

export const leadEvents = pgTable(
  'lead_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id, { onDelete: 'cascade' }),
    type: leadEventTypeEnum('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    userId: uuid('user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('lead_events_lead_id_idx').on(t.leadId)],
);

/** "Request access" form on the platform site. */
export const platformLeads = pgTable(
  'platform_leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    company: text('company'),
    message: text('message'),
    status: platformLeadStatusEnum('status').notNull().default('new'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('platform_leads_status_created_idx').on(t.status, t.createdAt.desc())],
);
