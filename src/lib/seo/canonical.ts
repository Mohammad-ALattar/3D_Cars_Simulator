/** Pure canonical-URL rule for tenant sites (unit-tested). */

export interface DomainRow {
  host: string;
  verifiedAt: Date | null;
  isPrimary: boolean;
}

/**
 * The tenant's canonical origin: its primary *verified* custom domain, otherwise its subdomain.
 * Aliases (other domains) are never canonical; an unverified primary is ignored.
 */
export function tenantCanonicalOrigin(
  domains: DomainRow[],
  subdomainOrigin: string,
  protocol: string,
): string {
  const primary = domains.find((d) => d.isPrimary && d.verifiedAt !== null);
  return primary
    ? `${protocol}//${primary.host.toLowerCase()}`
    : subdomainOrigin.replace(/\/$/, '');
}

/** Absolute URL of `path` on `origin` (path "/" → origin + "/"). */
export const urlOn = (origin: string, path: string) =>
  `${origin.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
