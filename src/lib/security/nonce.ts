import 'server-only';

import { headers } from 'next/headers';

/** This request's CSP nonce (set by src/proxy.ts in the request's CSP header). */
export async function getNonce(): Promise<string | undefined> {
  const h = await headers();
  const csp = h.get('content-security-policy') ?? h.get('content-security-policy-report-only');
  return /'nonce-([^']+)'/.exec(csp ?? '')?.[1];
}
