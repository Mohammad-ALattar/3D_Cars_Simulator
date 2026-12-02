import { timingSafeEqual } from 'node:crypto';

import { env } from '@/env';
import { deleteExpiredShares } from '@/lib/shares/service';

/**
 * Daily cleanup of expired shared designs (PLAN D15; schedule in vercel.json). Vercel Cron calls it
 * with `Authorization: Bearer <CRON_SECRET>`; anything else is refused. Without CRON_SECRET the
 * route is off (503), so it can never run unauthenticated.
 */
export const dynamic = 'force-dynamic';

function authorized(header: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!env.CRON_SECRET) return new Response('Cron is not configured', { status: 503 });
  if (!authorized(request.headers.get('authorization'), env.CRON_SECRET)) {
    return new Response('Unauthorized', { status: 401 });
  }
  const deleted = await deleteExpiredShares();
  console.info('[cron] share cleanup', { deleted });
  return Response.json({ deleted });
}
