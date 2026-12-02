'use client';

import { Check, Copy, Link2, Share2 } from 'lucide-react';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { createShareAction } from '@/lib/shares/actions';

import { afterNextPaint } from '../engine/asset-urls';
import { useConfiguratorStore } from '../state/context';
import { uploadSnapshot } from './snapshot-upload';

type State =
  | { kind: 'idle' }
  | { kind: 'ready'; url: string; copied: boolean }
  | { kind: 'error'; message: string };

/**
 * "Share my design" (PLAN D15): snapshot (offscreen) → upload → share link. The link can be copied
 * or handed to the system share sheet. The page it opens is noindex and expires after 90 days.
 */
export function ShareDesign() {
  const copy = useMessages(configuratorMessages).share;
  const store = useConfiguratorStore();
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [pending, startTransition] = useTransition();

  const create = () =>
    startTransition(async () => {
      setState({ kind: 'idle' });
      // Let "Creating your link…" paint before the GPU work of the capture.
      await new Promise<void>((resolve) => afterNextPaint(resolve));
      const { config, captureSnapshot } = store.getState();
      const snapshotKey = await uploadSnapshot(captureSnapshot);
      const result = await createShareAction({ configuration: config, snapshotKey }).catch(() => ({
        ok: false as const,
        code: 'server' as const,
      }));
      setState(
        result.ok
          ? { kind: 'ready', url: result.url, copied: false }
          : {
              kind: 'error',
              message: result.code === 'rate_limited' ? copy.rateLimited : copy.failed,
            },
      );
    });

  const copyLink = async (url: string) => {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setState({ kind: 'ready', url, copied: true });
  };

  return (
    <div className="grid gap-2" data-testid="share-design">
      {state.kind !== 'ready' && (
        <Button type="button" variant="outline" onClick={create} disabled={pending}>
          <Share2 aria-hidden className="size-4" />
          {pending ? copy.creating : copy.cta}
        </Button>
      )}
      {state.kind === 'error' && (
        <p role="alert" className="text-xs text-red-700">
          {state.message}
        </p>
      )}
      {state.kind === 'ready' && (
        <div className="grid gap-2 rounded-[var(--radius)] border border-neutral-200 bg-white/70 p-3">
          <p className="text-sm font-medium text-neutral-900" role="status">
            {copy.ready}
          </p>
          <div className="flex items-center gap-2">
            <Link2 aria-hidden className="size-4 shrink-0 text-neutral-500" />
            <a
              href={state.url}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="min-w-0 truncate text-sm text-neutral-900 underline underline-offset-4"
              data-testid="share-link"
            >
              {state.url}
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void copyLink(state.url)}
            >
              {state.copied ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              {state.copied ? copy.copied : copy.copy}
            </Button>
          </div>
          <p className="text-xs text-neutral-600">{copy.expiry}</p>
        </div>
      )}
    </div>
  );
}
