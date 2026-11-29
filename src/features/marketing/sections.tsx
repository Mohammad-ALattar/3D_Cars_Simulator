import {
  Bell,
  Inbox,
  LayoutTemplate,
  Rotate3d,
  Send,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode } from 'react';

import { marketingCopy } from '@/content/copy';
import { posterUrl } from '@/features/configurator/ui/Poster';
import { cn } from '@/lib/utils';

import { RequestAccessForm } from './RequestAccessForm';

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

// ─── Visuals ─────────────────────────────────────────────────────────────────────

function PosterVisual() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static build-time poster
    <img
      src={posterUrl('coupe', 'desktop')}
      alt=""
      loading="lazy"
      className="size-full scale-[1.3] object-cover object-[56%_54%]"
    />
  );
}

function LeadVisual() {
  const copy = marketingCopy.leadPreview;
  return (
    <div className="grid size-full place-items-center p-5">
      <div className="w-full max-w-64 rounded-xl border border-white/10 bg-studio p-4 text-xs shadow-xl">
        <div className="flex items-center justify-between">
          <span className="font-semibold">{copy.title}</span>
          <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
            {copy.badge}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {copy.rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-studio-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function SiteVisual() {
  const copy = marketingCopy.leadPreview;
  return (
    <div className="grid size-full place-items-center p-5">
      <div className="w-full max-w-64 overflow-hidden rounded-xl border border-white/10 bg-studio shadow-xl">
        <div className="flex items-center gap-1 border-b border-white/10 px-3 py-2">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-1.5 rounded-full bg-white/25" />
          ))}
          <span className="ml-2 text-[10px] font-semibold">{copy.siteName}</span>
        </div>
        <div className="relative h-24 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
          <img
            src={posterUrl('suv', 'desktop')}
            alt=""
            loading="lazy"
            className="size-full scale-150 object-cover object-[55%_55%]"
          />
          <span className="absolute bottom-2 left-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
            {marketingCopy.brand.previewCta}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-3">
          {copy.siteLinks.map((l) => (
            <span
              key={l}
              className="rounded bg-white/5 py-1 text-center text-[9px] text-studio-muted"
            >
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const VISUALS = [<PosterVisual key="p" />, <LeadVisual key="l" />, <SiteVisual key="s" />];

export function ValueProps() {
  return (
    <ol className="grid gap-6 md:grid-cols-3">
      {marketingCopy.valueProps.map((item, i) => (
        <li
          key={item.title}
          className="overflow-hidden rounded-2xl border border-white/10 bg-studio-surface-2"
        >
          <div aria-hidden className="aspect-[16/10] overflow-hidden bg-[#111317]">
            {VISUALS[i]}
          </div>
          <div className="p-6">
            <p className="font-display text-2xl text-primary-text">
              {String(i + 1).padStart(2, '0')}
            </p>
            <h3 className="mt-3 text-xl font-semibold">{item.title}</h3>
            <p className="mt-2 text-studio-muted">{item.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const STEP_ICONS = [Send, SlidersHorizontal, Share2];

/** Onboarding steps; `detailed` adds the longer explanation (How it works page). */
export function HowItWorks({ detailed = false }: { detailed?: boolean }) {
  return (
    <ol className="grid gap-8 md:grid-cols-3">
      {marketingCopy.steps.map((step, i) => {
        const Icon = STEP_ICONS[i]!;
        return (
          <li key={step.title} className="border-t border-white/15 pt-6">
            <div className="flex items-center gap-4">
              <span className="grid size-12 place-items-center rounded-xl border border-primary/40 bg-primary/10 text-primary-text">
                <Icon aria-hidden className="size-6" />
              </span>
              <span aria-hidden className="font-display text-3xl text-white/25">
                {i + 1}
              </span>
            </div>
            <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
            <p className="mt-2 text-studio-muted">{detailed ? step.detail : step.body}</p>
          </li>
        );
      })}
    </ol>
  );
}

const FEATURE_ICONS = [Rotate3d, LayoutTemplate, Inbox, Bell];

export function FeatureGrid() {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {marketingCopy.features.items.map((f, i) => {
        const Icon = FEATURE_ICONS[i]!;
        return (
          <li key={f.title} className="rounded-2xl border border-white/10 bg-studio-surface-2 p-6">
            <span className="grid size-12 place-items-center rounded-xl border border-primary/40 bg-primary/10 text-primary-text">
              <Icon aria-hidden className="size-6" />
            </span>
            <h3 className="mt-5 text-xl font-semibold">{f.title}</h3>
            <p className="mt-2 text-studio-muted">{f.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** Closing call to action on the secondary pages. */
export function CtaBand() {
  return (
    <section aria-labelledby="cta-title" className="bg-studio-surface px-6 py-20 sm:px-12">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div>
          <h2 id="cta-title" className="font-display text-3xl">
            {marketingCopy.cta.title}
          </h2>
          <p className="mt-2 text-studio-muted">{marketingCopy.cta.body}</p>
        </div>
        <Link
          href="/request-access"
          className="rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground"
        >
          {marketingCopy.nav.requestAccess}
        </Link>
      </div>
    </section>
  );
}

/** Pitch left, form right (stacked on phones). */
export function RequestAccessSection({
  turnstileSiteKey,
  as: Heading = 'h2',
}: {
  turnstileSiteKey: string;
  as?: 'h1' | 'h2';
}) {
  const copy = marketingCopy.requestAccess;
  return (
    <section
      id="request-access"
      aria-labelledby="request-access-title"
      className="bg-studio-surface px-6 py-20 sm:px-12 sm:py-28"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <Heading
            id="request-access-title"
            className="mt-3 font-display text-3xl leading-tight text-balance sm:text-5xl"
          >
            {copy.title}
          </Heading>
          <p className="mt-4 text-lg leading-relaxed text-studio-muted">{copy.intro}</p>
          <ul className="mt-8 grid gap-3 text-studio-text/90">
            {copy.bullets.map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <RequestAccessForm turnstileSiteKey={turnstileSiteKey} />
      </div>
    </section>
  );
}
