'use client';

import { useId, useState, type CSSProperties } from 'react';

import { type Vlt } from '@/config/domain';
import { posterUrl } from '@/features/configurator/ui/Poster';
import { OptionCard } from '@/features/configurator/ui/OptionCard';
import { ShadeSlider } from '@/features/configurator/ui/ShadeSlider';
import { brandToCssVars } from '@/lib/tenancy/brand';

import { SAMPLE_TENANTS } from './tokens';

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * "See it with your brand" (platform home): a shop name + accent colour re-theme a shop preview
 * live through the same brandToCssVars() + .tenant-theme the real tenant sites use.
 */
export function BrandPlayground() {
  const nameId = useId();
  const colorId = useId();
  const [name, setName] = useState<string>(SAMPLE_TENANTS[0].name);
  const [accent, setAccent] = useState<string>(SAMPLE_TENANTS[0].accent);
  const [film, setFilm] = useState('ceramic');
  const [vlt, setVlt] = useState<Vlt | null>(35);
  const vars = brandToCssVars({
    logoUrl: null,
    primary: '#e5e7eb',
    accent: HEX.test(accent) ? accent : SAMPLE_TENANTS[0].accent,
    radius: 0.75,
  }) as unknown as CSSProperties;
  const shopName = name.trim() || 'Your shop';

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr]">
      <div className="grid content-start gap-5 text-white">
        <div className="grid gap-2">
          <label htmlFor={nameId} className="text-sm font-medium">
            Shop name
          </label>
          <input
            id={nameId}
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            data-testid="brand-name"
            className="h-11 rounded-lg border border-white/15 bg-[#1d2026] px-3 text-white focus-visible:ring-2 focus-visible:ring-[#22d3ee] focus-visible:outline-none"
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor={colorId} className="text-sm font-medium">
            Brand colour
          </label>
          <div className="flex items-center gap-3">
            <input
              id={colorId}
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              data-testid="brand-color"
              className="h-11 w-16 cursor-pointer rounded-lg border border-white/15 bg-[#1d2026] p-1"
            />
            <div className="flex gap-2">
              {SAMPLE_TENANTS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAccent(t.accent);
                    setName(t.name);
                  }}
                  aria-label={`Try ${t.name}`}
                  className="size-8 rounded-full border-2 border-white/20 focus-visible:ring-2 focus-visible:ring-[#22d3ee] focus-visible:outline-none"
                  style={{ backgroundColor: t.accent }}
                />
              ))}
            </div>
          </div>
        </div>
        <p className="text-sm text-white/70">
          Your colour becomes the accent: buttons, selections, focus rings. The studio stays
          neutral, so every brand looks premium and the car stays the hero.
        </p>
      </div>

      {/* The preview is themed exactly like a tenant site. */}
      <div
        className="tenant-theme overflow-hidden rounded-2xl border border-white/10 bg-[#0b0c0e]"
        style={vars}
        data-testid="brand-preview"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-white">
          <span className="font-semibold">{shopName}</span>
          <span className="rounded-[var(--radius)] bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
            Design yours
          </span>
        </div>
        <div className="grid sm:grid-cols-[1.3fr_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
          <img src={posterUrl('coupe', 'desktop')} alt="" className="h-full w-full object-cover" />
          <div className="grid content-start gap-3 bg-white/95 p-4">
            <p className="font-display text-lg text-neutral-900">Window tint</p>
            {[
              { id: 'ceramic', title: 'Ceramic', description: 'Heat rejection ~50–60%' },
              { id: 'ir-ceramic', title: 'IR Ceramic', description: 'Heat rejection ~60–70%' },
            ].map((o) => (
              <OptionCard
                key={o.id}
                type="radio"
                name="brand-film"
                value={o.id}
                checked={film === o.id}
                onChange={() => setFilm(o.id)}
                title={o.title}
                description={o.description}
              />
            ))}
            <ShadeSlider
              label="Front side windows"
              shades={[70, 50, 35, 20, 5]}
              value={vlt}
              onChange={setVlt}
            />
            <span className="rounded-[var(--radius)] bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground">
              Get a quote
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
