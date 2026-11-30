import { render, toPlainText } from '@react-email/render';

import { formatDateTime } from '@/i18n/format';
import { dirOf, type Locale } from '@/i18n/locales';
import { emailMessages } from '@/i18n/messages/email';

interface InviteEmailProps {
  platformName: string;
  tenantName: string;
  role: 'owner' | 'staff';
  acceptUrl: string;
  expiresAt: Date;
  /** The shop's default language (PLAN D6). */
  locale: Locale;
}

/** Plain, email-client-safe markup (tables + inline styles). */
function InviteEmail({
  platformName,
  tenantName,
  role,
  acceptUrl,
  expiresAt,
  locale,
}: InviteEmailProps) {
  const copy = emailMessages[locale].invite;
  const dir = dirOf(locale);
  const expires = `${formatDateTime(locale, expiresAt)} UTC`;
  return (
    <html lang={locale} dir={dir}>
      <head>
        <meta charSet="utf-8" />
        <title>{copy.subject(tenantName)}</title>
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
                  width="480"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{ backgroundColor: '#ffffff', borderRadius: '8px', padding: '32px' }}
                >
                  <tbody>
                    <tr>
                      <td style={{ color: '#18181b', fontSize: '16px', lineHeight: '24px' }}>
                        <h1 style={{ fontSize: '20px', margin: '0 0 16px' }}>
                          {copy.title(tenantName)}
                        </h1>
                        <p style={{ margin: '0 0 16px' }}>
                          {copy.body(platformName, tenantName, copy.roles[role])}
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
                            {copy.accept}
                          </a>
                        </p>
                        <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#52525b' }}>
                          {copy.pasteLink}
                          <br />
                          <span dir="ltr">{acceptUrl}</span>
                        </p>
                        <p style={{ margin: 0, fontSize: '13px', color: '#52525b' }}>
                          {copy.expires(expires)}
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
    subject: emailMessages[props.locale].invite.subject(props.tenantName),
    html,
    text: toPlainText(html),
  };
}
