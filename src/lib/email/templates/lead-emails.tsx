import { render, toPlainText } from '@react-email/render';

import { type LeadCustomer, type LeadSummaryLine, type LeadVehicleInfo } from '@/db/schema';

/** Plain, email-client-safe markup (tables + inline styles). */
const td = {
  padding: '6px 8px',
  borderBottom: '1px solid #e4e4e7',
  fontSize: '14px',
  verticalAlign: 'top' as const,
};

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>{title}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: '24px',
          backgroundColor: '#f4f4f5',
          fontFamily: 'Arial, sans-serif',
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
              {r.value}
              {r.note && <div style={{ fontSize: '12px', color: '#71717a' }}>{r.note}</div>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const summaryRows = (summary: LeadSummaryLine[]) =>
  summary.map((l) => ({
    label: l.label,
    value: l.value,
    note: l.legalWarning
      ? 'Darker than the configured legal limit'
      : l.notRendered
        ? 'Not shown in the 3D preview'
        : undefined,
  }));

export async function renderTenantLeadEmail(p: {
  tenantName: string;
  customer: LeadCustomer;
  vehicleInfo: LeadVehicleInfo | null;
  summary: LeadSummaryLine[];
}) {
  const vehicle = p.summary.find((l) => l.key === 'vehicle')?.value ?? '';
  const subject = `New quote request: ${vehicle} (${p.customer.fullName})`;
  const own = p.vehicleInfo
    ? [p.vehicleInfo.year, p.vehicleInfo.make, p.vehicleInfo.model].filter(Boolean).join(' ')
    : '';
  const html = await render(
    <Frame title={subject}>
      <h1 style={{ fontSize: '20px', margin: '0 0 16px' }}>New quote request</h1>
      <Rows
        rows={[
          { label: 'Name', value: p.customer.fullName },
          { label: 'Email', value: p.customer.email },
          { label: 'Phone', value: p.customer.phone },
          { label: 'ZIP / postal code', value: p.customer.zip },
          ...(own ? [{ label: 'Their vehicle', value: own }] : []),
        ]}
      />
      <h2 style={{ fontSize: '16px', margin: '24px 0 8px' }}>Configuration</h2>
      <Rows rows={summaryRows(p.summary)} />
    </Frame>,
  );
  return { subject, html, text: toPlainText(html) };
}

export async function renderCustomerLeadEmail(p: {
  tenantName: string;
  customerName: string;
  summary: LeadSummaryLine[];
  contact: { email: string | null; phone: string | null };
}) {
  const subject = `We received your request: ${p.tenantName}`;
  const reach = [p.contact.phone, p.contact.email].filter(Boolean).join(' · ');
  const html = await render(
    <Frame title={subject}>
      <h1 style={{ fontSize: '20px', margin: '0 0 12px' }}>{`Thanks, ${p.customerName}!`}</h1>
      <p style={{ margin: '0 0 16px', fontSize: '15px' }}>
        {`${p.tenantName} received your request and will contact you with a quote.`}
        {reach ? ` You can also reach them at ${reach}.` : ''}
      </p>
      <h2 style={{ fontSize: '16px', margin: '16px 0 8px' }}>Your build</h2>
      <Rows rows={summaryRows(p.summary)} />
    </Frame>,
  );
  return { subject, html, text: toPlainText(html) };
}
