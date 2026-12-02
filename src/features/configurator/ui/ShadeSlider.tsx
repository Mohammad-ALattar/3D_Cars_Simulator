import { Slider } from 'radix-ui';
import { useId } from 'react';

import { type Vlt } from '@/config/domain';
import { cn } from '@/lib/utils';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';

/**
 * Tint shade picker (PLAN §7): Radix Slider with snap steps and a label per step, full keyboard
 * support. Positions run light → dark: [No tint, 70, 50, …, 5].
 */
export function ShadeSlider({
  label,
  shades,
  value,
  onChange,
  warning,
}: {
  label: string;
  shades: readonly Vlt[];
  value: Vlt | null;
  onChange: (vlt: Vlt | null) => void;
  warning?: string;
}) {
  const configuratorCopy = useMessages(configuratorMessages);
  const id = useId();
  const stops: (Vlt | null)[] = [null, ...[...shades].sort((a, b) => b - a)];
  const index = Math.max(0, stops.indexOf(value));
  const valueText = configuratorCopy.tint.shade(value);

  return (
    <div className="py-2">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span id={`${id}-label`} className="text-sm font-medium text-neutral-900">
          {label}
        </span>
        <span className="font-display text-lg text-neutral-900 tabular-nums">{valueText}</span>
      </div>
      <Slider.Root
        className="relative flex h-6 w-full touch-none items-center select-none"
        min={0}
        max={stops.length - 1}
        step={1}
        value={[index]}
        onValueChange={([i]) => onChange(stops[i ?? 0] ?? null)}
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-gradient-to-r from-neutral-200 to-neutral-800">
          <Slider.Range className="absolute h-full rounded-full bg-transparent" />
        </Slider.Track>
        {/* role="slider" lives on the thumb, so the accessible name goes here. */}
        <Slider.Thumb
          aria-labelledby={`${id}-label`}
          aria-valuetext={valueText}
          className="block size-5 rounded-full border-2 border-primary bg-white shadow focus-visible:ring-4 focus-visible:ring-[var(--ring)]/40 focus-visible:outline-none"
        />
      </Slider.Root>
      <div aria-hidden className="mt-1 flex justify-between text-[10px] text-neutral-500">
        {stops.map((s) => (
          <span key={String(s)} className={cn(s === value && 'font-semibold text-neutral-900')}>
            {s === null ? configuratorCopy.tint.noTint : `${s}`}
          </span>
        ))}
      </div>
      {warning && (
        <p role="status" className="mt-1 text-xs font-medium text-amber-700">
          {warning}
        </p>
      )}
    </div>
  );
}
