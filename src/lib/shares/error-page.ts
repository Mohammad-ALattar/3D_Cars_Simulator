import { dirOf, type Locale } from '@/i18n/locales';
import { siteMessages } from '@/i18n/messages/site';

/**
 * The 404/410 body of a share link (PLAN D15), answered by the proxy itself: an expired share and
 * an unknown one take the same path (one lookup, this page). Static text only (no user input), the
 * style carries the request's CSP nonce.
 */
export function shareErrorPage(status: 'gone' | 'missing', locale: Locale, nonce: string): string {
  const copy = siteMessages[locale].sharePage;
  const [title, body] =
    status === 'gone' ? [copy.goneTitle, copy.goneBody] : [copy.missingTitle, copy.missingBody];
  return `<!doctype html>
<html lang="${locale}" dir="${dirOf(locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style nonce="${nonce}">
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c0e;color:#f4f4f5;font:16px/1.5 system-ui,sans-serif}
main{max-width:28rem;padding:2rem;text-align:center}
h1{font-size:1.5rem;margin:0 0 .75rem}
p{color:#a1a1aa;margin:0 0 1.5rem}
a{color:#f4f4f5}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${body}</p>
<a href="/${locale}/configure">${copy.toConfigurator}</a>
</main>
</body>
</html>`;
}
