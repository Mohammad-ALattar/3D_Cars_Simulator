import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { configuratorCopy } from '../copy';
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

const CONTENT: Record<Step, () => ReactNode> = {
  vehicle: () => <VehicleStep />,
  paint: () => <PaintStep />,
  ppf: () => <PpfStep />,
  tint: () => <TintStep />,
  summary: () => <SummaryStep />,
  contact: () => <ContactStep />,
  success: () => <SuccessStep />,
};

export function Progress() {
  const step = useConfigurator((s) => s.step);
  const setStep = useConfigurator((s) => s.setStep);
  const current = PROGRESS_STEPS.indexOf(step as (typeof PROGRESS_STEPS)[number]);
  return (
    <nav aria-label="Configurator steps">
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
                className="group block w-full text-left focus-visible:outline-none"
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
  const step = useConfigurator((s) => s.step);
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
        {CONTENT[step]()}
      </div>
      <Footer />
    </div>
  );
}
