import { type CSSProperties } from 'react';

import { env } from '@/env';
import { posterUrl } from '@/features/configurator/ui/Poster';
import { accentVars } from '@/features/mockups/sections';
import {
  ACCENT_OPTIONS,
  contrast,
  PLATFORM_NEUTRALS,
  readableForeground,
  CHOSEN_ACCENT,
  SAMPLE_TENANTS,
  TYPE_SCALE,
} from '@/features/mockups/tokens';
import { brandToCssVars } from '@/lib/tenancy/brand';
import { cn } from '@/lib/utils';

import { devOnly } from '../dev-only';

const ratio = (a: string, b: string) => contrast(a, b).toFixed(1);

function Swatch({ name, value, use }: { name: string; value: string; use: string }) {
  return (
    <li className="flex items-center gap-4">
      <span
        className="size-12 shrink-0 rounded-lg border border-white/15"
        style={{ backgroundColor: value }}
      />
      <span className="text-sm">
        <code className="text-white">{name}</code> <span className="text-white/50">{value}</span>
        <br />
        <span className="text-white/60">{use}</span>
      </span>
    </li>
  );
}

/** Components that take the accent: CTA, selected card, slider thumb, focus ring. */
function AccentComponents() {
  return (
    <div className="grid gap-3">
      <span className="w-fit rounded-[var(--radius,0.75rem)] bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
        Get a quote
      </span>
      <span className="flex items-center justify-between rounded-[var(--radius,0.75rem)] border-2 border-primary bg-white p-3 text-sm text-neutral-900">
        Ceramic <span className="size-4 rounded-full border-4 border-primary" />
      </span>
      <span className="relative h-1.5 rounded-full bg-gradient-to-r from-neutral-200 to-neutral-800">
        <span className="absolute top-1/2 left-2/3 size-5 -translate-y-1/2 rounded-full border-2 border-primary bg-white" />
      </span>
      <span className="w-fit rounded-md px-3 py-1.5 text-sm text-white ring-2 ring-[var(--ring)]">
        Focus ring
      </span>
    </div>
  );
}

export default function TokensPage() {
  devOnly();
  return (
    <main className="min-h-dvh bg-[#0b0c0e] px-6 py-12 text-white sm:px-12">
      <h1 className="font-display text-4xl">Tokens &amp; type</h1>
      <p className="mt-2 max-w-2xl text-white/70">
        Night-studio neutrals carry the page; one accent marks actions and selection (PLAN §7). On
        tenant sites the tenant&apos;s colour replaces the platform accent; nothing else changes.
      </p>

      <h2 className="mt-14 font-display text-2xl">
        Platform accent: Volt Cyan (chosen), with the alternatives on the real hero
      </h2>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {ACCENT_OPTIONS.map((a) => (
          <figure
            key={a.id}
            style={accentVars(a.value)}
            className="overflow-hidden rounded-2xl border border-white/10"
          >
            {/* Car and copy in separate bands: the copy never sits on the car. */}
            <div className="relative aspect-[16/9] overflow-hidden bg-[#0b0c0e]">
              {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
              <img
                src={posterUrl('coupe', 'desktop')}
                alt=""
                className="absolute inset-0 size-full scale-125 object-cover object-[60%_55%]"
              />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-4 text-sm">
                <span className="font-display">{env.PLATFORM_NAME}</span>
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                  Request access
                </span>
              </div>
            </div>
            <div className="bg-[#0b0c0e]">
              <div className="p-5">
                <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                  For tint &amp; PPF shops
                </p>
                <p className="mt-2 font-display text-2xl leading-tight">
                  Sell film on a car they can turn
                </p>
                <span className="mt-4 inline-flex rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground">
                  See the demo
                </span>
              </div>
            </div>
            <figcaption className="grid gap-1 p-4 text-sm">
              <span className="font-semibold">
                {a.name} <code className="ml-1 text-white/50">{a.value}</code>
                {a.id === CHOSEN_ACCENT && (
                  <span className="ml-2 rounded bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                    chosen
                  </span>
                )}
              </span>
              <span className="text-white/60">{a.note}</span>
              <span className="text-white/60">
                On studio bg {ratio(a.value, '#0b0c0e')}:1 · label {readableForeground(a.value)} on
                accent {ratio(readableForeground(a.value), a.value)}:1
              </span>
            </figcaption>
          </figure>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl">Neutrals</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PLATFORM_NEUTRALS.map((n) => (
          <Swatch key={n.name} {...n} />
        ))}
      </ul>
      <p className="mt-4 text-sm text-white/60">
        Contrast: text on studio bg {ratio('#f4f5f7', '#0b0c0e')}:1 · muted text on studio bg{' '}
        {ratio('#9aa1ab', '#0b0c0e')}:1 · muted on surface {ratio('#9aa1ab', '#14161a')}:1 · ink on
        glass {ratio('#111317', '#ffffff')}:1 (AA body text needs 4.5:1).
      </p>

      <h2 className="mt-14 font-display text-2xl">Tenant override</h2>
      <p className="mt-2 max-w-2xl text-white/70">
        The same components, themed by <code>brandToCssVars()</code> + <code>.tenant-theme</code>;
        the label colour is picked by <code>readableForeground()</code>.
      </p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div
          style={accentVars(ACCENT_OPTIONS[0].value)}
          className="rounded-2xl border border-white/10 p-5"
        >
          <p className="mb-4 text-sm text-white/70">Platform ({ACCENT_OPTIONS[0].name})</p>
          <AccentComponents />
        </div>
        {SAMPLE_TENANTS.map((t) => (
          <div
            key={t.id}
            className="tenant-theme rounded-2xl border border-white/10 p-5"
            style={
              brandToCssVars({
                logoUrl: null,
                primary: '#e5e7eb',
                accent: t.accent,
                radius: 0.75,
              }) as unknown as CSSProperties
            }
          >
            <p className="mb-4 text-sm text-white/70">
              {t.name} <code className="text-white/50">{t.accent}</code>
            </p>
            <AccentComponents />
          </div>
        ))}
      </div>

      <h2 className="mt-14 font-display text-2xl">Typography</h2>
      <p className="mt-2 text-white/70">
        Orbitron only for headings and big numbers; Geist for everything else. Sizes are mobile /
        desktop.
      </p>
      <dl className="mt-6 grid gap-6">
        {TYPE_SCALE.map((t) => (
          <div
            key={t.name}
            className="grid gap-2 border-t border-white/10 pt-4 md:grid-cols-[220px_1fr]"
          >
            <dt className="text-sm text-white/60">
              {t.name}
              <br />
              <span className="text-white/40">
                {t.font === 'display' ? 'Orbitron' : 'Geist'} · {t.size}
              </span>
            </dt>
            <dd className={cn(t.cls, t.font === 'display' && 'font-display')}>{t.sample}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
