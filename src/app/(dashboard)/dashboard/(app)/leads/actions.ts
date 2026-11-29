'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { LEAD_STATUSES } from '@/config/domain';
import { requireTenant } from '@/lib/guards';
import { addLeadNote, changeLeadStatus, NOTE_MAX_LENGTH } from '@/lib/leads/dashboard';

export type LeadActionResult =
  { ok: true } | { ok: false; code: 'not_found' | 'invalid_transition' | 'invalid' | 'server' };

const statusInput = z.object({ leadId: z.uuid(), to: z.enum(LEAD_STATUSES) });
const noteInput = z.object({ leadId: z.uuid(), text: z.string().max(NOTE_MAX_LENGTH) });

/** Status change, validated against LEAD_TRANSITIONS on the server (src/lib/leads/status.ts). */
export async function changeLeadStatusAction(raw: unknown): Promise<LeadActionResult> {
  const { session, tenant } = await requireTenant();
  const input = statusInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  try {
    const result = await changeLeadStatus(
      tenant.tenantId,
      input.data.leadId,
      input.data.to,
      session.user.id,
    );
    if (result.ok) revalidatePath('/dashboard', 'layout');
    return result;
  } catch (error) {
    console.error('[leads] status change failed', error);
    return { ok: false, code: 'server' };
  }
}

export async function addLeadNoteAction(raw: unknown): Promise<LeadActionResult> {
  const { session, tenant } = await requireTenant();
  const input = noteInput.safeParse(raw);
  if (!input.success) return { ok: false, code: 'invalid' };
  try {
    const result = await addLeadNote(
      tenant.tenantId,
      input.data.leadId,
      input.data.text,
      session.user.id,
    );
    if (result.ok) revalidatePath(`/dashboard/leads/${input.data.leadId}`);
    return result;
  } catch (error) {
    console.error('[leads] note failed', error);
    return { ok: false, code: 'server' };
  }
}
