'use client';

import { type Vlt } from '@/config/domain';
import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { enabledPaints } from '@/features/catalog/selectors';
import { ConfiguratorProvider, useConfigurator } from '@/features/configurator/state/context';
import { configurationToParams } from '@/features/configurator/state/url';
import { cn } from '@/lib/utils';

import { BASE_CONFIG } from '@/features/marketing/hero/story';
import { MockViewer } from './StoryFrame';

const SHADES: { label: string; vlt: Vlt | null }[] = [
  { label: 'None', vlt: null },
  { label: '50%', vlt: 50 },
  { label: '35%', vlt: 35 },
  { label: '20%', vlt: 20 },
  { label: '5%', vlt: 5 },
];

/**
 * Inline teaser: paint swatches + tint shade chips on a live car. "Continue in the configurator"
 * deep-links to /configure with the same state in the URL (the real URL format).
 */
export function MiniConfigurator({
  configureUrl,
  dark = true,
}: {
  /** Absolute /configure URL of the tenant to continue on (the demo tenant on the platform site). */
  configureUrl: string;
  dark?: boolean;
}) {
  return (
    <ConfiguratorProvider initial={BASE_CONFIG}>
      <Mini configureUrl={configureUrl} dark={dark} />
    </ConfiguratorProvider>
  );
}

function Mini({ configureUrl, dark }: { configureUrl: string; dark: boolean }) {
  const config = useConfigurator((s) => s.config);
  const setPaint = useConfigurator((s) => s.setPaint);
  const setTintProduct = useConfigurator((s) => s.setTintProduct);
  const setVlt = useConfigurator((s) => s.setVlt);
  const paints = enabledPaints(DEFAULT_CATALOG).slice(0, 10);
  const shade = config.tint.productId ? config.tint.frontSide : null;

  const pickShade = (vlt: Vlt | null) => {
    setTintProduct(vlt === null ? null : 'ceramic');
    for (const zone of ['frontSide', 'rearSide', 'rearWindshield'] as const) setVlt(zone, vlt);
  };
  const href = `${configureUrl}?${configurationToParams(config).toString()}&step=paint`;
  const paintId = 'id' in config.paint ? config.paint.id : null;

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#0b0c0e]">
        <MockViewer catalog={DEFAULT_CATALOG} preset="side" />
      </div>
      <div className={cn('grid gap-6', dark ? 'text-white' : 'text-neutral-900')}>
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.18em] uppercase opacity-70">
            Paint
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {paints.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={paintId === p.id}
                aria-label={p.name}
                title={p.name}
                onClick={() => setPaint(p.id)}
                className={cn(
                  'size-9 rounded-full border-2 transition-transform focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none',
                  paintId === p.id ? 'scale-110 border-primary' : 'border-white/20',
                )}
                style={{ backgroundColor: p.hex }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.18em] uppercase opacity-70">
            Window tint
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {SHADES.map((s) => (
              <button
                key={s.label}
                type="button"
                aria-pressed={shade === s.vlt}
                onClick={() => pickShade(s.vlt)}
                className={cn(
                  'rounded-full border px-4 py-1.5 text-sm tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:outline-none',
                  shade === s.vlt
                    ? 'border-primary bg-primary text-primary-foreground'
                    : dark
                      ? 'border-white/20 hover:border-white/50'
                      : 'border-neutral-300 hover:border-neutral-500',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
        <a
          href={href}
          data-testid="mini-continue"
          className="inline-flex w-fit rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground"
        >
          Continue in the configurator
        </a>
      </div>
    </div>
  );
}
