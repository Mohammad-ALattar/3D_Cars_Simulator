'use client';

import { requestDesignUploadAction } from '@/lib/shares/actions';

/** A snapshot that takes longer than this is skipped (the share or lead goes on without one). */
const SNAPSHOT_TIMEOUT_MS = 8000;

/**
 * Captures the offscreen snapshot and uploads it straight to storage (presigned PUT, exact size;
 * never through a server action body). Returns the tmp key to hand to the server, or null when
 * there is no viewer, the browser can't encode WebP, or anything fails: sharing never depends on it.
 */
export async function uploadSnapshot(
  capture: (() => Promise<Blob | null>) | null,
): Promise<string | null> {
  if (!capture) return null;
  const work = async () => {
    const blob = await capture();
    if (!blob) return null;
    const ticket = await requestDesignUploadAction({ size: blob.size });
    if (!ticket.ok) return null;
    const res = await fetch(ticket.url, { method: 'PUT', headers: ticket.headers, body: blob });
    return res.ok ? ticket.key : null;
  };
  try {
    return await Promise.race([
      work(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SNAPSHOT_TIMEOUT_MS)),
    ]);
  } catch {
    return null;
  }
}
