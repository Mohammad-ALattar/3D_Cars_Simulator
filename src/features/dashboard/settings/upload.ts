'use client';

import { requestUploadAction } from '@/app/(app)/(dashboard)/dashboard/(app)/settings/actions';

/**
 * Browser side of an upload: ask for a presigned PUT, then send the file straight to storage
 * (never through a server action). Returns the tmp key to finalize, or an error code.
 */
export async function uploadToStorage(
  file: File,
  kind: 'gallery' | 'logo',
): Promise<{ ok: true; key: string } | { ok: false; code: string }> {
  const ticket = await requestUploadAction({ kind, contentType: file.type, size: file.size });
  if (!ticket.ok) return ticket;
  try {
    const res = await fetch(ticket.url, { method: 'PUT', headers: ticket.headers, body: file });
    if (!res.ok) return { ok: false, code: 'upload_failed' };
  } catch {
    return { ok: false, code: 'upload_failed' };
  }
  return { ok: true, key: ticket.key };
}
