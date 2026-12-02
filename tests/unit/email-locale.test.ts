import { describe, expect, it } from 'vitest';

import { renderInviteEmail } from '@/lib/email/templates/invite-email';
import { renderCustomerLeadEmail, renderTenantLeadEmail } from '@/lib/email/templates/lead-emails';

/** Emails per language (PLAN D6): shop → its default language, customer → the lead's. */
const summary = [{ key: 'vehicle', label: 'السيارة', value: 'كوبيه' }];
const customer = {
  fullName: 'Sara',
  email: 'sara@example.test',
  phone: '+966 5',
  city: 'Riyadh',
  zip: '12345',
};

describe('localized emails', () => {
  it('the shop email in Arabic: lang/dir, Arabic subject and labels', async () => {
    const mail = await renderTenantLeadEmail({
      tenantName: 'مركز',
      customer,
      vehicleInfo: null,
      summary,
      locale: 'ar',
    });
    expect(mail.subject).toBe('طلب عرض سعر جديد: كوبيه (Sara)');
    expect(mail.html).toContain('lang="ar"');
    expect(mail.html).toContain('dir="rtl"');
    expect(mail.html).toContain('الرمز البريدي');
  });

  it('the customer email in English stays LTR and English', async () => {
    const mail = await renderCustomerLeadEmail({
      tenantName: 'Shop',
      customerName: 'Sara',
      summary: [{ key: 'vehicle', label: 'Vehicle', value: 'Coupe' }],
      contact: { email: null, phone: '+1 555' },
      locale: 'en',
    });
    expect(mail.subject).toBe('We received your request: Shop');
    expect(mail.html).toContain('lang="en"');
    expect(mail.html).toContain('dir="ltr"');
    expect(mail.text).toContain('You can also reach them at +1 555.');
  });

  it("the invitation in the shop's language, the link kept LTR", async () => {
    const mail = await renderInviteEmail({
      platformName: 'Platform',
      tenantName: 'مركز التظليل',
      role: 'owner',
      acceptUrl: 'https://example.test/invite/abc',
      expiresAt: new Date('2026-12-08T10:00:00Z'),
      locale: 'ar',
    });
    expect(mail.subject).toBe('دعوة للانضمام إلى مركز التظليل');
    expect(mail.html).toContain('dir="rtl"');
    expect(mail.html).toContain('بصفة مالك');
    expect(mail.html).toContain('<span dir="ltr">https://example.test/invite/abc</span>');
  });
});
