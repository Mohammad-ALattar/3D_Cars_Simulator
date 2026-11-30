'use client';

import { useId, useState, type CSSProperties } from 'react';

import { type Vlt } from '@/config/domain';
import { marketingMessages } from '@/i18n/messages/marketing';
import { useMessages } from '@/i18n/client';
import { OptionCard } from '@/features/configurator/option-card';
import { posterUrl } from '@/features/configurator';
import { ShadeSlider } from '@/features/configurator/shade-slider';
import { brandToCssVars } from '@/lib/tenancy/brand';

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * "See it with your brand": a shop name and accent colour re-theme a shop preview live, through
 * the same brandToCssVars() + .tenant-theme the real tenant sites use.
 */
export function BrandPlayground() {
  const marketingCopy = useMessages(marketingMessages);
  const copy = marketingCopy.brand;
  const nameId = useId();
  const colorId = useId();
  /* eslint-disable @typescript-eslint/no-non-null-assertion -- copy.presets is a non-empty literal */
  const [first] = copy.presets;
  const [name, setName] = useState<string>(first!.name);
  const [accent, setAccent] = useState<string>(first!.accent);
  const [film, setFilm] = useState('ceramic');
  const [vlt, setVlt] = useState<Vlt | null>(35);
  const vars = brandToCssVars({
    logoUrl: null,
    primary: '#e5e7eb',
    accent: HEX.test(accent) ? accent : first!.accent,
    radius: 0.75,
  }) as unknown as CSSProperties;
  /* eslint-enable @typescript-eslint/no-non-null-assertion */
  const shopName = name.trim() || copy.fallbackName;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr]">
      <div className="grid content-start gap-5">
        <div className="grid gap-2">
          <label htmlFor={nameId} className="text-sm font-medium">
            {copy.shopName}
          </label>
          <input
            id={nameId}
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            data-testid="brand-name"
            className="h-11 rounded-lg border border-studio-line bg-studio-surface-2 px-3"
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor={colorId} className="text-sm font-medium">
            {copy.colour}
          </label>
          <div className="flex items-center gap-3">
            <input
              id={colorId}
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              data-testid="brand-color"
              className="h-11 w-16 cursor-pointer rounded-lg border border-studio-line bg-studio-surface-2 p-1"
            />
            <div className="flex gap-2">
              {copy.presets.map((t) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => {
                    setAccent(t.accent);
                    setName(t.name);
                  }}
                  aria-label={copy.tryPreset(t.name)}
                  className="size-8 rounded-full border-2 border-white/20"
                  style={{ backgroundColor: t.accent }}
                />
              ))}
            </div>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{copy.note}</p>
      </div>

      {/* The preview is themed exactly like a tenant site. */}
      <div
        className="tenant-theme overflow-hidden rounded-2xl border border-white/10 bg-studio"
        style={vars}
        data-testid="brand-preview"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <span className="font-semibold">{shopName}</span>
          <span className="rounded-[var(--radius)] bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
            {copy.previewCta}
          </span>
        </div>
        <div className="grid sm:grid-cols-[1.3fr_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
          <img
            src={posterUrl('coupe', 'desktop')}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
          <div className="light-surface grid content-start gap-3 bg-white/95 p-4 text-neutral-900">
            <p className="font-display text-lg">{copy.previewTitle}</p>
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
              label={copy.previewShade}
              shades={[70, 50, 35, 20, 5]}
              value={vlt}
              onChange={setVlt}
            />
            <span className="rounded-[var(--radius)] bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground">
              {copy.previewQuote}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
