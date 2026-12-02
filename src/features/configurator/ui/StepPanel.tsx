import { memo, useDeferredValue, useEffect, useRef, type ComponentType } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator } from '../state/context';
import { STEPS, type Step } from '../state/store';
import { ContactStep } from './steps/ContactStep';
import { PaintStep } from './steps/PaintStep';
import { PpfStep } from './steps/PpfStep';
import { SuccessStep } from './steps/SuccessStep';
import { SummaryStep } from './steps/SummaryStep';
import { TintStep } from './steps/TintStep';
import { VehicleStep } from './steps/VehicleStep';

/** Steps shown in the progress bar (success is the end state, not a step). */
const PROGRESS_STEPS = STEPS.filter((s) => s !== 'success');

/** Memoized: a step re-renders only when its own store selection changes (INP). */
const CONTENT: Record<Step, ComponentType> = {
  vehicle: memo(VehicleStep),
  paint: memo(PaintStep),
  ppf: memo(PpfStep),
  tint: memo(TintStep),
  summary: memo(SummaryStep),
  contact: memo(ContactStep),
  success: memo(SuccessStep),
};

export function Progress() {
  const configuratorCopy = useMessages(configuratorMessages);
  const step = useConfigurator((s) => s.step);
  const setStep = useConfigurator((s) => s.setStep);
  const current = PROGRESS_STEPS.indexOf(step as (typeof PROGRESS_STEPS)[number]);
  return (
    <nav aria-label={configuratorCopy.stepsNav}>
      <ol className="flex gap-1">
        {PROGRESS_STEPS.map((s, i) => {
          const done = current === -1 || i < current;
          const active = i === current;
          return (
            <li key={s} className="flex-1">
              <button
                type="button"
                disabled={!done || step === 'success'}
                onClick={() => setStep(s)}
                aria-current={active ? 'step' : undefined}
                className="group block w-full text-start focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'block h-1 rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[var(--ring)]',
                    active || done ? 'bg-primary' : 'bg-neutral-300',
                  )}
                />
                <span
                  className={cn(
                    'mt-1 hidden text-[11px] sm:block',
                    active ? 'font-semibold text-neutral-900' : 'text-neutral-500',
                  )}
                >
                  {configuratorCopy.steps[s].title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Footer() {
  const configuratorCopy = useMessages(configuratorMessages);
  const step = useConfigurator((s) => s.step);
  const setStep = useConfigurator((s) => s.setStep);
  const i = STEPS.indexOf(step);
  if (step === 'contact' || step === 'success') return null; // contact has its own submit
  const next = STEPS[i + 1];
  const prev = STEPS[i - 1];
  const nextLabel =
    step === 'tint'
      ? configuratorCopy.toSummary
      : step === 'summary'
        ? configuratorCopy.toContact
        : configuratorCopy.next;
  return (
    <div className="flex gap-2 border-t border-neutral-200 bg-white/80 p-3">
      {prev && (
        <Button variant="outline" className="flex-1" onClick={() => setStep(prev)}>
          {configuratorCopy.back}
        </Button>
      )}
      {next && (
        <Button className="flex-[2]" onClick={() => setStep(next)} data-testid="step-next">
          {nextLabel}
        </Button>
      )}
    </div>
  );
}

/** Step header + scrollable content + footer. Used inside the desktop panel and the mobile sheet. */
export function StepPanel({ scrollable = true }: { scrollable?: boolean }) {
  const configuratorCopy = useMessages(configuratorMessages);
  // The step comes from an external store, whose updates React always renders synchronously (a
  // startTransition around setStep would not help). Deferring it gives transition semantics: the
  // click paints at once (progress bar, footer), and the new step's heading and content render in
  // an interruptible background pass that INP does not count.
  const step = useDeferredValue(useConfigurator((s) => s.step));
  const Content = CONTENT[step];
  const heading = useRef<HTMLHeadingElement>(null);
  const n = PROGRESS_STEPS.indexOf(step as (typeof PROGRESS_STEPS)[number]) + 1;

  // Move focus to the new step's heading so keyboard and screen-reader users follow along.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-neutral-200 p-4">
        <Progress />
        <div>
          {n > 0 && (
            <p className="text-xs text-neutral-500">
              {configuratorCopy.stepOf(n, PROGRESS_STEPS.length)}
            </p>
          )}
          <h2
            ref={heading}
            tabIndex={-1}
            className="font-display text-xl font-semibold text-neutral-900 focus:outline-none"
          >
            {configuratorCopy.steps[step].heading}
          </h2>
        </div>
      </div>
      <div
        className={cn('min-h-0 flex-1 p-4', scrollable && 'overflow-y-auto overscroll-contain')}
        data-testid={`step-${step}`}
      >
        <Content />
      </div>
      <Footer />
    </div>
  );
}
