import { render, toPlainText } from '@react-email/render';

import { type LeadCustomer, type LeadSummaryLine, type LeadVehicleInfo } from '@/db/schema';
import { dirOf, type Locale } from '@/i18n/locales';
import { emailMessages, type EmailMessages } from '@/i18n/messages/email';
import { isolateRanges } from '@/components/bidi';

/** Plain, email-client-safe markup (tables + inline styles). */
const td = {
  padding: '6px 8px',
  borderBottom: '1px solid #e4e4e7',
  fontSize: '14px',
  verticalAlign: 'top' as const,
};

function Frame({
  title,
  locale,
  children,
}: {
  title: string;
  locale: Locale;
  children: React.ReactNode;
}) {
  const dir = dirOf(locale);
  return (
    <html lang={locale} dir={dir}>
      <head>
        <meta charSet="utf-8" />
        <title>{title}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: '24px',
          backgroundColor: '#f4f4f5',
          fontFamily: 'Arial, Tahoma, sans-serif',
          direction: dir,
          textAlign: dir === 'rtl' ? 'right' : 'left',
        }}
      >
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
          <tbody>
            <tr>
              <td align="center">
                <table
                  role="presentation"
                  width="560"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    padding: '28px',
                    color: '#18181b',
                  }}
                >
                  <tbody>
                    <tr>
                      <td>{children}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

function Rows({ rows }: { rows: { label: string; value: string; note?: string }[] }) {
  return (
    <table
      role="presentation"
      width="100%"
      cellPadding={0}
      cellSpacing={0}
      style={{ borderCollapse: 'collapse' }}
    >
      <tbody>
        {rows.map((r) => (
          <tr key={r.label + r.value}>
            <td style={{ ...td, color: '#52525b', width: '40%' }}>{r.label}</td>
            <td style={td}>
              {isolateRanges(r.value)}
              {r.note && <div style={{ fontSize: '12px', color: '#71717a' }}>{r.note}</div>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const summaryRows = (summary: LeadSummaryLine[], copy: EmailMessages['lead']) =>
  summary.map((l) => ({
    label: l.label,
    value: l.value,
    note: l.legalWarning ? copy.legalNote : l.notRendered ? copy.notRenderedNote : undefined,
  }));

/** To the shop, in the shop's default language (PLAN D6). */
export async function renderTenantLeadEmail(p: {
  tenantName: string;
  customer: LeadCustomer;
  vehicleInfo: LeadVehicleInfo | null;
  /** The summary in `locale`. */
  summary: LeadSummaryLine[];
  locale: Locale;
}) {
  const copy = emailMessages[p.locale].lead;
  const vehicle = p.summary.find((l) => l.key === 'vehicle')?.value ?? '';
  const subject = copy.tenantSubject(vehicle, p.customer.fullName);
  const own = p.vehicleInfo
    ? [p.vehicleInfo.year, p.vehicleInfo.make, p.vehicleInfo.model].filter(Boolean).join(' ')
    : '';
  const html = await render(
    <Frame title={subject} locale={p.locale}>
      <h1 style={{ fontSize: '20px', margin: '0 0 16px' }}>{copy.tenantTitle}</h1>
      <Rows
        rows={[
          { label: copy.fields.name, value: p.customer.fullName },
          { label: copy.fields.email, value: p.customer.email },
          { label: copy.fields.phone, value: p.customer.phone },
          ...(p.customer.city ? [{ label: copy.fields.city, value: p.customer.city }] : []),
          ...(p.customer.zip ? [{ label: copy.fields.zip, value: p.customer.zip }] : []),
          ...(own ? [{ label: copy.fields.vehicle, value: own }] : []),
        ]}
      />
      <h2 style={{ fontSize: '16px', margin: '24px 0 8px' }}>{copy.configuration}</h2>
      <Rows rows={summaryRows(p.summary, copy)} />
    </Frame>,
  );
  return { subject, html, text: toPlainText(html) };
}

/** To the customer, in the language they used on the site (PLAN D6). */
export async function renderCustomerLeadEmail(p: {
  tenantName: string;
  customerName: string;
  /** The summary in `locale`. */
  summary: LeadSummaryLine[];
  contact: { email: string | null; phone: string | null };
  locale: Locale;
  /** The shared design page (PLAN D15), when one was created. */
  designUrl?: string | null;
}) {
  const copy = emailMessages[p.locale].lead;
  const subject = copy.customerSubject(p.tenantName);
  const reach = [p.contact.phone, p.contact.email].filter(Boolean).join(' · ');
  const html = await render(
    <Frame title={subject} locale={p.locale}>
      <h1 style={{ fontSize: '20px', margin: '0 0 12px' }}>{copy.customerTitle(p.customerName)}</h1>
      <p style={{ margin: '0 0 16px', fontSize: '15px' }}>
        {copy.customerBody(p.tenantName)}
        {reach ? copy.customerReach(reach) : ''}
      </p>
      <h2 style={{ fontSize: '16px', margin: '16px 0 8px' }}>{copy.yourBuild}</h2>
      <Rows rows={summaryRows(p.summary, copy)} />
      {p.designUrl && (
        <p style={{ margin: '24px 0 0' }}>
          <a
            href={p.designUrl}
            style={{
              display: 'inline-block',
              backgroundColor: '#18181b',
              color: '#ffffff',
              padding: '12px 20px',
              borderRadius: '6px',
              textDecoration: 'none',
            }}
          >
            {copy.viewDesign}
          </a>
        </p>
      )}
    </Frame>,
  );
  return { subject, html, text: toPlainText(html) };
}
