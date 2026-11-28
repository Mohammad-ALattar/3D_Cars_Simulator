import { tenantSlugSchema } from '@/config/tenant';

export type HostResolution =
  | { kind: 'platform' }
  | { kind: 'www' } // www.<root>: redirected to the apex by the proxy
  | { kind: 'tenant'; slug: string }
  | { kind: 'unknown' };

/** Internal route segment that tenant hosts are rewritten to (direct access: see routing.ts). */
export const TENANT_SITES_PREFIX = '/sites';

const stripPort = (host: string) => host.replace(/:\d+$/, '');

/**
 * Pure host → tenancy resolution (no I/O). Whether the slug exists is checked later by the
 * tenant layout. Custom domains (Phase 4) will extend this with a `domains` lookup.
 */
export function resolveHost(host: string | null | undefined, rootDomain: string): HostResolution {
  if (!host) return { kind: 'unknown' };

  const hostname = stripPort(host.trim().toLowerCase());
  const root = stripPort(rootDomain.trim().toLowerCase());

  if (hostname === root) return { kind: 'platform' };

  const suffix = `.${root}`;
  if (!hostname.endsWith(suffix)) return { kind: 'unknown' };

  const label = hostname.slice(0, -suffix.length);
  if (label === 'www') return { kind: 'www' };
  if (label.includes('.')) return { kind: 'unknown' };

  const parsed = tenantSlugSchema.safeParse(label);
  return parsed.success && parsed.data === label
    ? { kind: 'tenant', slug: parsed.data }
    : { kind: 'unknown' };
}

export function tenantRewritePath(slug: string, pathname: string): string {
  return pathname === '/'
    ? `${TENANT_SITES_PREFIX}/${slug}`
    : `${TENANT_SITES_PREFIX}/${slug}${pathname}`;
}
