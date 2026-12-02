'use server';

import { headers } from 'next/headers';

import { type Configuration } from '@/config/domain';
import { configurationToParams } from '@/features/configurator';
import { localeHref } from '@/i18n/locales';
import { getLocale } from '@/i18n/server';
import { sendEmail } from '@/lib/email';
import { renderCustomerLeadEmail, renderTenantLeadEmail } from '@/lib/email/templates/lead-emails';
import { limitRequest, requestClientIp, trustedIp } from '@/lib/rate-limit';
import { TENANT_HEADER } from '@/lib/tenancy/routing';
import { verifyTurnstile } from '@/lib/turnstile';
import { urlOn } from '@/lib/seo/canonical';
import { getTenantCanonicalOrigin } from '@/lib/seo/tenant';
import { whatsAppLeadLink } from '@/lib/whatsapp';

import { createLead, type CreateLeadResult } from './create';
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
    // The page's language (the action is called from /{locale}/configure, through the proxy).
    const locale = await getLocale();
    const result = await createLead(
      tenantSlug,
      { customer: input.customer, vehicleInfo: input.vehicleInfo },
      input.configuration,
      locale,
    );
    if (!result.ok) return result;

    // The lead is stored; an email failure is logged, not surfaced to the customer.
    const [tenantMail, customerMail] = await Promise.all([
      renderTenantLeadEmail({
        tenantName: result.tenant.name,
        customer: input.customer,
        vehicleInfo: input.vehicleInfo,
        // The shop reads it in its own default language.
        summary: result.summary,
        locale: result.tenant.defaultLocale,
      }),
      renderCustomerLeadEmail({
        tenantName: result.tenant.name,
        customerName: input.customer.fullName,
        // The customer in the language they used (or the shop's default if it isn't offered).
        summary: result.summaryByLocale[locale] ?? result.summary,
        locale: result.summaryByLocale[locale] ? locale : result.tenant.defaultLocale,
        contact: { email: result.tenant.contact.email, phone: result.tenant.contact.phone },
      }),
    ]);
    const sent = await Promise.all([
      sendEmail({ to: result.tenant.notificationEmail, ...tenantMail }),
      sendEmail({ to: input.customer.email, ...customerMail }),
    ]);
    for (const s of sent) if (!s.ok) console.error('[lead] email failed', result.leadId, s.error);

    const whatsAppUrl = await leadWhatsAppUrl(
      tenantSlug,
      result,
      input.customer.fullName,
      input.configuration,
    );
    return { ok: true, leadId: result.leadId, ...(whatsAppUrl ? { whatsAppUrl } : {}) };
  } catch (error) {
    console.error('[lead] submission failed', error);
    return { ok: false, code: 'server' };
  }
}

/**
 * The shop's WhatsApp link with the build in the customer's language and a link to the saved design
 * (the configurator URL on the shop's canonical origin). Null when the shop has no number.
 */
async function leadWhatsAppUrl(
  tenantSlug: string,
  lead: Extract<CreateLeadResult, { ok: true }>,
  customerName: string,
  configuration: Configuration,
): Promise<string | null> {
  const number = lead.tenant.contact.whatsapp;
  if (!number) return null;
  const lines = lead.summaryByLocale[lead.locale] ?? lead.summary;
  const origin = await getTenantCanonicalOrigin({ id: lead.tenant.id, slug: tenantSlug });
  return whatsAppLeadLink({
    number,
    locale: lead.locale,
    shopName: lead.tenant.name,
    customerName,
    vehicle: lines.find((l) => l.key === 'vehicle')?.value ?? '',
    lines: lines.filter((l) => l.key !== 'vehicle'),
    designUrl: urlOn(
      origin,
      `${localeHref(lead.locale, '/configure')}?${configurationToParams(configuration)}`,
    ),
  });
}
