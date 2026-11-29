import { notFound } from 'next/navigation';

/**
 * Design-direction mockups (Phase 3 step a) exist only in development. DEV_MOCKUPS=1 enables them in
 * a local production build, for performance measurements only (never set it on a deployment).
 */
export function devOnly(): void {
  if (process.env.NODE_ENV === 'production' && process.env.DEV_MOCKUPS !== '1') notFound();
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function param(searchParams: SearchParams, key: string): Promise<string | undefined> {
  const v = (await searchParams)[key];
  return typeof v === 'string' ? v : undefined;
}
