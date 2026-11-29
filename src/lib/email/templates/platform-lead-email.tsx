import { render, toPlainText } from '@react-email/render';

interface PlatformLeadEmailProps {
  platformName: string;
  company: string;
  name: string;
  email: string;
  message: string;
}

/** "Request access" notification to the platform owner. Plain, email-client-safe markup. */
function PlatformLeadEmail({
  platformName,
  company,
  name,
  email,
  message,
}: PlatformLeadEmailProps) {
  const rows: [string, string][] = [
    ['Shop', company],
    ['Name', name],
    ['Email', email],
  ];
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>{`Access request: ${company}`}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: '24px',
          backgroundColor: '#f4f4f5',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <table
          role="presentation"
          width="480"
          cellPadding={0}
          cellSpacing={0}
          style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '32px' }}
        >
          <tbody>
            <tr>
              <td style={{ color: '#18181b', fontSize: '16px', lineHeight: '24px' }}>
                <h1 style={{ fontSize: '20px', margin: '0 0 16px' }}>
                  {`New access request on ${platformName}`}
                </h1>
                {rows.map(([k, v]) => (
                  <p key={k} style={{ margin: '0 0 8px' }}>
                    <strong>{k}:</strong> {v}
                  </p>
                ))}
                {message && <p style={{ margin: '16px 0 0', whiteSpace: 'pre-wrap' }}>{message}</p>}
                <p style={{ margin: '24px 0 0', fontSize: '13px', color: '#52525b' }}>
                  Open the admin to create a tenant from this request.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

export async function renderPlatformLeadEmail(props: PlatformLeadEmailProps) {
  const html = await render(<PlatformLeadEmail {...props} />);
  return { subject: `Access request: ${props.company}`, html, text: toPlainText(html) };
}
