'use server';

import { headers } from 'next/headers';

import { sendEmail } from '@/lib/email';
import { renderCustomerLeadEmail, renderTenantLeadEmail } from '@/lib/email/templates/lead-emails';
import { limitRequest, requestClientIp, trustedIp } from '@/lib/rate-limit';
import { TENANT_HEADER } from '@/lib/tenancy/routing';
import { verifyTurnstile } from '@/lib/turnstile';

import { createLead } from './create';
import { submitLeadInputSchema, type SubmitLeadResult } from './schema';

/**
 * Lead submission (PLAN §8): zod → honeypot → tenant from the proxy-set host header (never from
 * the payload) → rate limit (trusted client IP + tenant) → Turnstile → catalog validation → insert →
 * tenant + customer emails.
 * Errors are typed results, not thrown strings.
 */
export async function submitLead(raw: unknown): Promise<SubmitLeadResult> {
  const parsed = submitLeadInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'invalid' };
  const input = parsed.data;

  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (input.website !== '') return { ok: true, leadId: null };

  const h = await headers();
  const tenantSlug = h.get(TENANT_HEADER);
  if (!tenantSlug) return { ok: false, code: 'unavailable' };

  const ip = await requestClientIp();
  if (!(await limitRequest('lead', tenantSlug, ip)).ok) return { ok: false, code: 'rate_limited' };
  if (!(await verifyTurnstile(input.turnstileToken, trustedIp(ip))))
    return { ok: false, code: 'bot' };

  try {
    const result = await createLead(
      tenantSlug,
      { customer: input.customer, vehicleInfo: input.vehicleInfo },
      input.configuration,
    );
    if (!result.ok) return result;

    // The lead is stored; an email failure is logged, not surfaced to the customer.
    const [tenantMail, customerMail] = await Promise.all([
      renderTenantLeadEmail({
        tenantName: result.tenant.name,
        customer: input.customer,
        vehicleInfo: input.vehicleInfo,
        summary: result.summary,
      }),
      renderCustomerLeadEmail({
        tenantName: result.tenant.name,
        customerName: input.customer.fullName,
        summary: result.summary,
        contact: { email: result.tenant.contact.email, phone: result.tenant.contact.phone },
      }),
    ]);
    const sent = await Promise.all([
      sendEmail({ to: result.tenant.notificationEmail, ...tenantMail }),
      sendEmail({ to: input.customer.email, ...customerMail }),
    ]);
    for (const s of sent) if (!s.ok) console.error('[lead] email failed', result.leadId, s.error);

    return { ok: true, leadId: result.leadId };
  } catch (error) {
    console.error('[lead] submission failed', error);
    return { ok: false, code: 'server' };
  }
}
