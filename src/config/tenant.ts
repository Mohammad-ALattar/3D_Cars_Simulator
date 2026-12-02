import { z } from 'zod';

import { storedTextSchema } from '@/i18n/localized';

import { hexColorSchema } from './domain';

/** Subdomains a tenant can never claim. */
export const RESERVED_SLUGS = new Set([
  'www',
  'app',
  'api',
  'admin',
  'dashboard',
  'auth',
  'login',
  'invite',
  'mail',
  'email',
  'static',
  'assets',
  'cdn',
  'docs',
  'help',
  'support',
  'status',
  'sites',
]);

export const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'At least 3 characters')
  .max(40, 'At most 40 characters')
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, digits and single hyphens only')
  .refine((slug) => !RESERVED_SLUGS.has(slug), 'This subdomain is reserved');

export const brandSchema = z.object({
  logoUrl: z.url().nullable(),
  primary: hexColorSchema,
  accent: hexColorSchema,
  /** Corner radius in rem. Bounded so tenants cannot break the layout. */
  radius: z.number().min(0).max(2),
});
export type Brand = z.infer<typeof brandSchema>;

/** E.164: "+", country code, subscriber number; 8 to 15 digits in all. */
export const E164 = /^\+[1-9]\d{7,14}$/;

/** Address and hours are per locale (PLAN D6); a legacy string reads as the default locale. */
export const contactSchema = z.object({
  email: z.email().nullable(),
  phone: z.string().max(40).nullable(),
  /** WhatsApp number, E.164 (PLAN D14). Absent on contacts saved before Phase 4. */
  whatsapp: z.string().regex(E164).nullable().optional(),
  address: storedTextSchema(z.string().max(300)).nullable(),
  hours: storedTextSchema(z.string().max(300)).nullable(),
});
export type Contact = z.infer<typeof contactSchema>;

/** Neutral defaults for a newly created tenant; the owner customises them in Settings → Branding. */
export const DEFAULT_BRAND: Brand = {
  logoUrl: null,
  primary: '#e5e7eb',
  accent: '#3b82f6',
  radius: 0.75,
};

export const EMPTY_CONTACT: Contact = {
  email: null,
  phone: null,
  whatsapp: null,
  address: null,
  hours: null,
};
