import { z } from 'zod';

import { configurationSchema } from '@/config/domain';

/** Lead form + submission payload (shared by the client form and the server action). */
export const leadCustomerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.email('Enter a valid email').trim().max(200),
  phone: z
    .string()
    .trim()
    .min(6, 'Enter a valid phone number')
    .max(30)
    .regex(/^[+0-9 ().-]+$/, 'Enter a valid phone number'),
  zip: z.string().trim().min(3, 'Enter your ZIP / postal code').max(12),
});

export const leadVehicleInfoSchema = z.object({
  year: z
    .string()
    .trim()
    .regex(/^((19|20)\d{2})?$/, 'Enter a 4-digit year'),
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
});
export type SubmitLeadInput = z.infer<typeof submitLeadInputSchema>;

export type SubmitLeadResult =
  | { ok: true; leadId: string | null }
  | { ok: false; code: 'invalid' | 'bot' | 'unavailable' | 'rate_limited' | 'server' };
