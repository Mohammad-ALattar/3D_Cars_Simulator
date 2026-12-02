import { z } from 'zod';

/** "Request access" form (platform site); shared by the client form and the server action. */
export const requestAccessFormSchema = z.object({
  company: z.string().trim().min(1, 'Enter your shop name.').max(120),
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  email: z.email('Enter a valid email address.').max(200),
  message: z.string().trim().max(1000).optional().default(''),
  /** Honeypot: hidden from people, filled by bots. */
  website: z.string().max(200).default(''),
});
export type RequestAccessFormValues = z.input<typeof requestAccessFormSchema>;

export const requestAccessInputSchema = requestAccessFormSchema.extend({
  turnstileToken: z.string().max(4096),
});

export type RequestAccessResult =
  { ok: true } | { ok: false; code: 'invalid' | 'bot' | 'rate_limited' | 'server' };
