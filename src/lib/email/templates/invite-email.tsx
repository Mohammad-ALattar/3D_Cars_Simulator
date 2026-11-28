import { render, toPlainText } from '@react-email/render';

interface InviteEmailProps {
  platformName: string;
  tenantName: string;
  role: 'owner' | 'staff';
  acceptUrl: string;
  expiresAt: Date;
}

/** Plain, email-client-safe markup (tables + inline styles). */
function InviteEmail({ platformName, tenantName, role, acceptUrl, expiresAt }: InviteEmailProps) {
  const expires = expiresAt.toUTCString();
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>{`You're invited to ${tenantName}`}</title>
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
                  width="480"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '32px' }}
                >
                  <tbody>
                    <tr>
                      <td style={{ color: '#18181b', fontSize: '16px', lineHeight: '24px' }}>
                        <h1 style={{ fontSize: '20px', margin: '0 0 16px' }}>
                          {`You're invited to manage ${tenantName}`}
                        </h1>
                        <p style={{ margin: '0 0 16px' }}>
                          {`${platformName} invited you to join ${tenantName} as ${role}. Set your password to get started.`}
                        </p>
                        <p style={{ margin: '0 0 24px' }}>
                          <a
                            href={acceptUrl}
                            style={{
                              display: 'inline-block',
                              backgroundColor: '#18181b',
                              color: '#ffffff',
                              padding: '12px 20px',
                              borderRadius: '6px',
                              textDecoration: 'none',
                            }}
                          >
                            Accept invitation
                          </a>
                        </p>
                        <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#52525b' }}>
                          Or paste this link into your browser:
                          <br />
                          {acceptUrl}
                        </p>
                        <p style={{ margin: 0, fontSize: '13px', color: '#52525b' }}>
                          {`This link works once and expires on ${expires}. If you didn't expect it, ignore this email.`}
                        </p>
                      </td>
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

export async function renderInviteEmail(props: InviteEmailProps) {
  const html = await render(<InviteEmail {...props} />);
  return {
    subject: `You're invited to ${props.tenantName}`,
    html,
    text: toPlainText(html),
  };
}
