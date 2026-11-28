import { Check } from 'lucide-react';
import { type ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * A selectable card backed by a real <input type="radio|checkbox"> (keyboard, screen readers and
 * form semantics for free). The selected state uses the tenant accent (PLAN §7).
 */
export function OptionCard({
  type,
  name,
  value,
  checked,
  onChange,
  title,
  description,
  leading,
  trailing,
  className,
  onIntent,
}: {
  type: 'radio' | 'checkbox';
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  title: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  className?: string;
  /** Pointer hover or keyboard focus: the visitor is considering this option. */
  onIntent?: () => void;
}) {
  return (
    <label
      onPointerEnter={onIntent}
      className={cn(
        'group relative flex cursor-pointer items-center gap-3 rounded-[var(--radius)] border bg-white/70 p-3 transition-colors',
        'hover:border-neutral-400 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ring)]',
        checked ? 'border-primary bg-white shadow-sm' : 'border-neutral-200 bg-white',
        className,
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        onFocus={onIntent}
        className="sr-only"
      />
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-neutral-900">{title}</span>
        {description && (
          <span className="mt-0.5 block text-xs text-neutral-600">{description}</span>
        )}
      </span>
      {trailing}
      <span
        aria-hidden
        className={cn(
          'flex size-5 shrink-0 items-center justify-center border-2',
          type === 'radio' ? 'rounded-full' : 'rounded-[5px]',
          checked ? 'border-primary bg-primary' : 'border-neutral-300 bg-white',
        )}
      >
        {checked &&
          (type === 'radio' ? (
            <span className="size-2 rounded-full bg-primary-foreground" />
          ) : (
            <Check className="size-3.5 text-primary-foreground" strokeWidth={3} />
          ))}
      </span>
    </label>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mt-5 mb-2 first:mt-0">
      <h3 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{children}</h3>
      {hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}
