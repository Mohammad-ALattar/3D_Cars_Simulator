import { pgEnum } from 'drizzle-orm/pg-core';

import {
  LEAD_EVENT_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PLATFORM_LEAD_STATUSES,
  MEMBERSHIP_ROLES,
  TENANT_STATUSES,
} from '@/config/domain';

export const tenantStatusEnum = pgEnum('tenant_status', TENANT_STATUSES);
export const membershipRoleEnum = pgEnum('membership_role', MEMBERSHIP_ROLES);
export const leadStatusEnum = pgEnum('lead_status', LEAD_STATUSES);
export const leadSourceEnum = pgEnum('lead_source', LEAD_SOURCES);
export const leadEventTypeEnum = pgEnum('lead_event_type', LEAD_EVENT_TYPES);
export const platformLeadStatusEnum = pgEnum('platform_lead_status', PLATFORM_LEAD_STATUSES);
