import { type ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-[0.18em] text-primary-text uppercase">
      {children}
    </p>
  );
}

/** Night Studio section: alternates between the two dark surfaces. */
export function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
  tone = 'dark',
  as: Heading = 'h2',
}: {
  id: string;
  eyebrow?: string;
  title: string;
  intro?: string;
  children?: ReactNode;
  tone?: 'dark' | 'darker';
  as?: 'h1' | 'h2';
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        'px-6 py-20 sm:px-12 sm:py-28',
        tone === 'dark' ? 'bg-studio-surface' : 'bg-studio',
      )}
    >
      <div className="mx-auto max-w-6xl">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <Heading
          id={`${id}-title`}
          className="mt-3 max-w-3xl font-display text-3xl leading-tight text-balance sm:text-5xl"
        >
          {title}
        </Heading>
        {intro && (
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-studio-muted">{intro}</p>
        )}
        {children && <div className="mt-12">{children}</div>}
      </div>
    </section>
  );
}
