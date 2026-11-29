import { notFound } from 'next/navigation';

/** Unknown paths on a tenant site get the shop's own 404 (inside its layout), not the root one. */
export default function TenantCatchAll() {
  notFound();
}
