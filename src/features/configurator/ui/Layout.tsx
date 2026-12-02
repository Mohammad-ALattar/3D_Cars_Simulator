import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Drawer } from 'vaul';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator } from '../state/context';
import { StepPanel } from './StepPanel';

const DESKTOP_QUERY = '(min-width: 1024px)';
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
/**
 * `serverGuess` (from the request's user agent) is used for the server render and hydration, so a
 * phone gets the mobile layout in its first HTML: no desktop-panel flash, and nothing typed early
 * is lost to a remount. The media query takes over after hydration (tablets, resized windows).
 */
const useIsDesktop = (serverGuess: boolean) =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => serverGuess,
  );

const subscribeNever = () => () => {};
const SHEET_CLASS =
  'fixed inset-x-0 bottom-0 z-20 rounded-t-2xl border-t border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl';

/** Mobile sheet snap points: peek (car fully visible) and expanded. */
const SNAPS = [0.45, 0.88] as const;

/**
 * Desktop (PLAN §6.1): canvas on the left, glass panel (~380px) on the right; the panel never covers
 * the car. Mobile: canvas on top, vaul bottom sheet with snap points; the car stays visible above it.
 */
export function ConfiguratorLayout({
  canvas,
  desktopGuess,
}: {
  canvas: ReactNode;
  desktopGuess: boolean;
}) {
  const configuratorCopy = useMessages(configuratorMessages);
  const isDesktop = useIsDesktop(desktopGuess);
  // Narrow selection: the layout (and the vaul sheet) must not re-render on every step change.
  const isContact = useConfigurator((s) => s.step === 'contact');

  if (isDesktop) {
    return (
      <div className="absolute inset-0 flex">
        <div className="relative min-w-0 flex-1">{canvas}</div>
        <aside
          aria-label={configuratorCopy.sheet.label}
          className="relative z-10 flex w-[380px] shrink-0 flex-col border-s border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl"
        >
          <StepPanel />
        </aside>
      </div>
    );
  }

  return <MobileLayout canvas={canvas} isContact={isContact} />;
}

function MobileLayout({ canvas, isContact }: { canvas: ReactNode; isContact: boolean }) {
  const configuratorCopy = useMessages(configuratorMessages);
  const [snap, setSnap] = useState<number | string | null>(isContact ? SNAPS[1] : SNAPS[0]);
  // The contact form needs room (and the on-screen keyboard): expand when the visitor reaches it.
  // State adjusted during render on step change, not in an effect.
  const [wasContact, setWasContact] = useState(isContact);
  if (isContact !== wasContact) {
    setWasContact(isContact);
    if (isContact) setSnap(SNAPS[1]);
  }
  const fraction = typeof snap === 'number' ? snap : SNAPS[0];
  const expanded = fraction === SNAPS[1];

  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  const handle = (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={expanded ? configuratorCopy.sheet.collapse : configuratorCopy.sheet.expand}
      onClick={() => setSnap(expanded ? SNAPS[0] : SNAPS[1])}
      className="flex h-6 w-full shrink-0 items-center justify-center focus-visible:outline-none focus-visible:[&>span]:bg-[var(--ring)]"
    >
      <span aria-hidden className="h-1.5 w-10 rounded-full bg-neutral-300" />
    </button>
  );
  const body = (
    <div className="min-h-0 flex-1">
      <StepPanel />
    </div>
  );

  return (
    <div className="absolute inset-0">
      {/* Car in the top part of the screen, above the peeking sheet. */}
      <div className="absolute inset-x-0 top-0 h-[58%]">{canvas}</div>
      {hydrated ? (
        <Drawer.Root
          open
          // defaultOpen: no slide-in on mount, so the handover from the static sheet is seamless.
          defaultOpen
          modal={false}
          dismissible={false}
          snapPoints={[...SNAPS]}
          activeSnapPoint={snap}
          setActiveSnapPoint={setSnap}
          fadeFromIndex={1}
        >
          {/* No portal: stays inside the tenant theme wrapper (accent colour). It is
              position: fixed, so placement is the same. vaul offsets snap points against a
              full-height sheet; the panel inside is sized to the visible part so the step footer
              (Back/Next) is always on screen. */}
          <Drawer.Content
            aria-describedby={undefined}
            className={`${SHEET_CLASS} h-dvh outline-none`}
          >
            <div className="flex flex-col" style={{ height: `${fraction * 100}dvh` }}>
              {handle}
              <Drawer.Title className="sr-only">{configuratorCopy.sheet.label}</Drawer.Title>
              {body}
            </div>
          </Drawer.Content>
        </Drawer.Root>
      ) : (
        // Server render and hydration: vaul reads `document` while rendering, so the same sheet is
        // rendered statically first. The step content is in the HTML (fast LCP on phones).
        <section
          aria-label={configuratorCopy.sheet.label}
          className={`${SHEET_CLASS} flex flex-col`}
          style={{ height: `${fraction * 100}dvh` }}
        >
          {handle}
          {body}
        </section>
      )}
    </div>
  );
}
