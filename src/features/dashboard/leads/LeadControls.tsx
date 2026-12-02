'use client';

import { useEffect, useId, useOptimistic, useState, useTransition } from 'react';

import {
  addLeadNoteAction,
  changeLeadStatusAction,
  type LeadActionResult,
} from '@/app/(app)/(dashboard)/dashboard/(app)/leads/actions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { type LeadStatus } from '@/config/domain';
import { dashboardMessages, type DashboardMessages } from '@/i18n/messages/dashboard';
import { useMessages } from '@/i18n/client';
import { LEAD_TRANSITIONS } from '@/lib/leads/status';

import { StatusBadge } from './StatusBadge';

const errorText = (copy: DashboardMessages, r: LeadActionResult) =>
  r.ok ? null : copy.errors[r.code];

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/**
 * Current status and the moves allowed from it (LEAD_TRANSITIONS). The badge shows the new status
 * right away (optimistic) with "Saving…"; "Saved" only once the server confirmed. On failure the
 * badge falls back to the server's status (useOptimistic ends with the transition) and an error is
 * shown. In-app navigation during a save is safe (the action completes and the router applies it
 * first); a full page unload could cancel a request not yet sent, so it asks first while saving.
 */
export function StatusControl({ leadId, status }: { leadId: string; status: LeadStatus }) {
  const dashboardCopy = useMessages(dashboardMessages);
  const copy = dashboardCopy;
  const selectId = useId();
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const next = LEAD_TRANSITIONS[optimistic];
  const [choice, setChoice] = useState<LeadStatus | ''>('');
  const target = choice && next.includes(choice) ? choice : (next[0] ?? '');
  const saveState: SaveState = pending ? 'saving' : error ? 'error' : saved ? 'saved' : 'idle';

  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  const submit = () => {
    if (!target) return;
    setError(null);
    setSaved(false);
    startTransition(async () => {
      setOptimistic(target);
      let result: LeadActionResult;
      try {
        result = await changeLeadStatusAction({ leadId, to: target });
      } catch {
        setError(copy.errors.network);
        return;
      }
      if (result.ok) setSaved(true);
      else setError(errorText(dashboardCopy, result));
      setChoice('');
    });
  };

  return (
    <div className="grid gap-3" data-testid="status-control" data-save-state={saveState}>
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">{copy.columns.status}</span>
        <StatusBadge status={optimistic} />
        <span role="status" className="text-sm text-muted-foreground">
          {saveState === 'saving' ? copy.saving : saveState === 'saved' ? copy.statusSaved : ''}
        </span>
      </div>
      {next.length === 0 ? (
        <p className="text-sm text-muted-foreground">{copy.noNextStatus}</p>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={selectId}>{copy.moveTo}</Label>
            <select
              id={selectId}
              value={target}
              onChange={(e) => setChoice(e.target.value as LeadStatus)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              {next.map((s) => (
                <option key={s} value={s}>
                  {copy.status[s]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending} aria-busy={pending}>
            {pending ? copy.saving : copy.save}
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function NoteForm({ leadId }: { leadId: string }) {
  const dashboardCopy = useMessages(dashboardMessages);
  const copy = dashboardCopy;
  const id = useId();
  const [text, setText] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await addLeadNoteAction({ leadId, text });
          if (result.ok) setText('');
          else setError(errorText(dashboardCopy, result));
        });
      }}
    >
      <Label htmlFor={id}>{copy.addNote}</Label>
      <textarea
        id={id}
        rows={3}
        value={text}
        maxLength={2000}
        onChange={(e) => setText(e.target.value)}
        placeholder={copy.notePlaceholder}
        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !text.trim()} className="w-fit">
        {pending ? copy.saving : copy.noteSave}
      </Button>
    </form>
  );
}
