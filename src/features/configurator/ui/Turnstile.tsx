import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

/**
 * Cloudflare Turnstile widget (explicit render). Appearance "interaction-only": invisible unless the
 * visitor actually has to interact. Reports a status the form can show:
 * - `verifying`: running in the background (or the script is loading)
 * - `interactive`: Cloudflare needs the visitor to click the widget (no timeout while they do)
 * - `ready`: a token is available
 * - `failed`: script blocked, challenge error, or no answer within VERIFY_TIMEOUT_MS
 * `retry()` starts over (re-loads the script if it never loaded); `reset()` after a token was used.
 */
interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export type VerificationStatus = 'verifying' | 'interactive' | 'ready' | 'failed';
export interface Verification {
  status: VerificationStatus;
  token: string;
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Background verification normally takes 1–3 s; Safari with strict privacy can be slower. */
const VERIFY_TIMEOUT_MS = 20_000;
let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing'));
    script.onerror = () => {
      script.remove();
      loading = null; // allow a retry to load it again
      reject(new Error('turnstile failed to load'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export interface TurnstileHandle {
  /** After a token was spent (server answered): get a fresh one. */
  reset(): void;
  /** After a failure: start verification over. */
  retry(): void;
}

export const Turnstile = forwardRef<
  TurnstileHandle,
  { siteKey: string; onChange: (verification: Verification) => void }
>(function Turnstile({ siteKey, onChange }, ref) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const report = useRef(onChange);
  // Bumped by retry() when the script never loaded, to re-run the render effect.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    report.current = onChange;
  }, [onChange]);

  const stopTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const startTimer = () => {
    stopTimer();
    timer.current = setTimeout(
      () => report.current({ status: 'failed', token: '' }),
      VERIFY_TIMEOUT_MS,
    );
  };
  const restart = () => {
    report.current({ status: 'verifying', token: '' });
    if (widget.current && window.turnstile) {
      startTimer();
      window.turnstile.reset(widget.current);
    } else {
      setAttempt((n) => n + 1);
    }
  };

  useImperativeHandle(ref, () => ({ reset: restart, retry: restart }));

  useEffect(() => {
    let cancelled = false;
    report.current({ status: 'verifying', token: '' });
    startTimer();
    loadTurnstile()
      .then((api) => {
        if (cancelled || !container.current) return;
        widget.current = api.render(container.current, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          size: 'flexible',
          // Our UI owns retries, so failures surface instead of looping silently.
          retry: 'never',
          callback: (token: string) => {
            stopTimer();
            report.current({ status: 'ready', token });
          },
          'before-interactive-callback': () => {
            stopTimer();
            report.current({ status: 'interactive', token: '' });
          },
          // Tokens expire after 300 s; Turnstile refreshes automatically.
          'expired-callback': () => {
            startTimer();
            report.current({ status: 'verifying', token: '' });
          },
          'error-callback': () => {
            stopTimer();
            report.current({ status: 'failed', token: '' });
            return true; // handled: no console noise from the widget
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        stopTimer();
        report.current({ status: 'failed', token: '' });
      });
    return () => {
      cancelled = true;
      stopTimer();
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
    // startTimer/stopTimer only touch refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey, attempt]);

  return <div ref={container} className="min-h-0" />;
});
