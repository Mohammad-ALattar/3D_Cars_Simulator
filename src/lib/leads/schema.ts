import { z } from 'zod';

import { configurationSchema } from '@/config/domain';

/** Lead form + submission payload (shared by the client form and the server action). */
export const leadCustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'name_required').max(100),
  email: z.email('email_invalid').trim().max(200),
  phone: z
    .string()
    .trim()
    .min(6, 'phone_invalid')
    .max(30)
    .regex(/^[+0-9 ().-]+$/, 'phone_invalid'),
  city: z.string().trim().min(2, 'city_required').max(80),
  /** Optional: empty when not given. */
  zip: z.string().trim().max(12),
});

export const leadVehicleInfoSchema = z.object({
  year: z
    .string()
    .trim()
    .regex(/^((19|20)\d{2})?$/, 'year_invalid'),
  make: z.string().trim().max(40),
  model: z.string().trim().max(40),
});

export const leadFormSchema = z.object({
  customer: leadCustomerSchema,
  vehicleInfo: leadVehicleInfoSchema,
  /** Honeypot: hidden from people, filled by naive bots. */
  website: z.string().max(200),
});
export type LeadFormValues = z.infer<typeof leadFormSchema>;

export const submitLeadInputSchema = leadFormSchema.extend({
  configuration: configurationSchema,
  turnstileToken: z.string().max(4096),
  /** tmp/ key of the uploaded snapshot (PLAN D15); absent when the browser could not capture one. */
  snapshotKey: z.string().max(200).nullable().optional(),
});
export type SubmitLeadInput = z.infer<typeof submitLeadInputSchema>;

export type SubmitLeadResult =
  | {
      ok: true;
      leadId: string | null;
      /** The shop's wa.me link with the build prefilled (PLAN D14); absent without a number. */
      whatsAppUrl?: string;
    }
  | { ok: false; code: 'invalid' | 'bot' | 'unavailable' | 'rate_limited' | 'server' };
