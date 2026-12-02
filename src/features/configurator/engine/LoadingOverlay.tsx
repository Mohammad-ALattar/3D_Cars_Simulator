import { useProgress } from '@react-three/drei';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';

/**
 * Real model loading progress (PLAN §6.4). Lives in the engine chunk: importing drei from the page
 * bundle would put three.js on the critical path.
 */
export function LoadingOverlay() {
  const configuratorCopy = useMessages(configuratorMessages);
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center"
    >
      <span className="rounded-full bg-black/60 px-4 py-2 text-sm text-neutral-200 backdrop-blur">
        {configuratorCopy.loading(progress)}
      </span>
    </div>
  );
}
