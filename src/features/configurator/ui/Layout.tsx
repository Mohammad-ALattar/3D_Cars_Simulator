import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Drawer } from 'vaul';

import { configuratorCopy } from '../copy';
import { useConfigurator } from '../state/context';
import { type Step } from '../state/store';
import { StepPanel } from './StepPanel';

const DESKTOP_QUERY = '(min-width: 1024px)';
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const useIsDesktop = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );

/** Mobile sheet snap points: peek (car fully visible) and expanded. */
const SNAPS = [0.45, 0.88] as const;

/**
 * Desktop (PLAN §6.1): canvas on the left, glass panel (~380px) on the right; the panel never covers
 * the car. Mobile: canvas on top, vaul bottom sheet with snap points; the car stays visible above it.
 */
export function ConfiguratorLayout({ canvas }: { canvas: ReactNode }) {
  const isDesktop = useIsDesktop();
  const step = useConfigurator((s) => s.step);

  if (isDesktop) {
    return (
      <div className="absolute inset-0 flex">
        <div className="relative min-w-0 flex-1">{canvas}</div>
        <aside
          aria-label={configuratorCopy.sheet.label}
          className="relative z-10 flex w-[380px] shrink-0 flex-col border-l border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl"
        >
          <StepPanel />
        </aside>
      </div>
    );
  }

  return <MobileLayout canvas={canvas} step={step} />;
}

function MobileLayout({ canvas, step }: { canvas: ReactNode; step: Step }) {
  const [snap, setSnap] = useState<number | string | null>(SNAPS[0]);
  // Portal into this subtree (not <body>) so the sheet inherits the tenant theme variables.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  // The contact form needs room (and the on-screen keyboard): expand when the visitor reaches it.
  // State adjusted during render on step change, not in an effect.
  const [prevStep, setPrevStep] = useState(step);
  if (step !== prevStep) {
    setPrevStep(step);
    if (step === 'contact') setSnap(SNAPS[1]);
  }
  const fraction = typeof snap === 'number' ? snap : SNAPS[0];
  const expanded = fraction === SNAPS[1];

  return (
    <div ref={setContainer} className="absolute inset-0">
      {/* Car in the top part of the screen, above the peeking sheet. */}
      <div className="absolute inset-x-0 top-0 h-[58%]">{canvas}</div>
      <Drawer.Root
        open
        modal={false}
        dismissible={false}
        snapPoints={[...SNAPS]}
        activeSnapPoint={snap}
        setActiveSnapPoint={setSnap}
        fadeFromIndex={1}
        container={container}
      >
        <Drawer.Portal>
          {/* vaul offsets snap points against a full-height sheet; the panel inside is sized to the
              visible part so the step footer (Next/Back) is always on screen. */}
          <Drawer.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-20 h-dvh rounded-t-2xl border-t border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl outline-none"
          >
            <div className="flex flex-col" style={{ height: `${fraction * 100}dvh` }}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={
                  expanded ? configuratorCopy.sheet.collapse : configuratorCopy.sheet.expand
                }
                onClick={() => setSnap(expanded ? SNAPS[0] : SNAPS[1])}
                className="flex h-6 w-full shrink-0 items-center justify-center focus-visible:outline-none focus-visible:[&>span]:bg-[var(--ring)]"
              >
                <span aria-hidden className="h-1.5 w-10 rounded-full bg-neutral-300" />
              </button>
              <Drawer.Title className="sr-only">{configuratorCopy.sheet.label}</Drawer.Title>
              <div className="min-h-0 flex-1">
                <StepPanel />
              </div>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
}
