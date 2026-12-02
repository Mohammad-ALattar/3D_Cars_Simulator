'use server';

import { db } from '@/db';
import { platformLeads } from '@/db/schema';
import { env } from '@/env';
import { sendEmail } from '@/lib/email';
import { renderPlatformLeadEmail } from '@/lib/email/templates/platform-lead-email';
import { limitRequest, requestClientIp, trustedIp } from '@/lib/rate-limit';
import { verifyTurnstile } from '@/lib/turnstile';

import { requestAccessInputSchema, type RequestAccessResult } from './schema';

/**
 * "Request access" (PLAN §5): zod → honeypot → rate limit (trusted client IP) → Turnstile →
 * platform_leads row → email to PLATFORM_LEADS_EMAIL (skipped and logged when unset). Typed results, never thrown strings.
 */
export async function requestAccess(raw: unknown): Promise<RequestAccessResult> {
  const parsed = requestAccessInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'invalid' };
  const input = parsed.data;

  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (input.website !== '') return { ok: true };

  const ip = await requestClientIp();
  if (!(await limitRequest('requestAccess', 'platform', ip)).ok) {
    return { ok: false, code: 'rate_limited' };
  }
  if (!(await verifyTurnstile(input.turnstileToken, trustedIp(ip))))
    return { ok: false, code: 'bot' };

  try {
    const [row] = await db
      .insert(platformLeads)
      .values({
        company: input.company,
        name: input.name,
        email: input.email,
        message: input.message || null,
      })
      .returning({ id: platformLeads.id });

    if (env.PLATFORM_LEADS_EMAIL) {
      const mail = await renderPlatformLeadEmail({
        platformName: env.PLATFORM_NAME,
        company: input.company,
        name: input.name,
        email: input.email,
        message: input.message,
      });
      const sent = await sendEmail({ to: env.PLATFORM_LEADS_EMAIL, ...mail });
      if (!sent.ok) console.error('[platform-lead] email failed', row?.id, sent.error);
    } else {
      console.warn('[platform-lead] PLATFORM_LEADS_EMAIL is not set; stored only', row?.id);
    }
    return { ok: true };
  } catch (error) {
    console.error('[platform-lead] submission failed', error);
    return { ok: false, code: 'server' };
  }
}
