'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId } from 'react';

import { type Configuration, type Vlt } from '@/config/domain';
import { enabledPaints, enabledProducts, shadesFor } from '@/features/catalog/selectors';
import { type TenantCatalog } from '@/features/catalog/types';
import {
  ConfiguratorProvider,
  useConfigurator,
  useConfiguratorStore,
} from '@/features/configurator/context';
import { configurationToParams, posterUrl } from '@/features/configurator';
import { marketingMessages } from '@/i18n/messages/marketing';
import { useMessages } from '@/i18n/client';
import { useNearViewport, useWebglSlot } from '@/lib/webgl-slot';
import { cn } from '@/lib/utils';

const Viewer = dynamic(() => import('@/features/configurator/viewer'), { ssr: false });

/** Shades offered as chips (the catalog's own shades, these values first). */
const PREFERRED: Vlt[] = [50, 35, 20, 5];
const MAX_PAINTS = 10;

export interface MiniConfiguratorProps {
  catalog: TenantCatalog;
  initial: Configuration;
  /** Absolute /configure URL to continue on; null hides the link. */
  configureUrl: string | null;
}

/**
 * Inline teaser (platform and tenant homes): paint swatches and tint chips next to the car.
 * "Continue in the configurator" carries the state in the URL (the real /configure format).
 * The 3D view mounts only while the section is on screen (not before: three.js is not part of the
 * page's initial load) and holds the page's WebGL slot; otherwise the poster stands in.
 */
export function MiniConfigurator(props: MiniConfiguratorProps) {
  return (
    <ConfiguratorProvider initial={props.initial}>
      <Mini {...props} />
    </ConfiguratorProvider>
  );
}

function Mini({ catalog, configureUrl }: MiniConfiguratorProps) {
  const marketingCopy = useMessages(marketingMessages);
  const copy = marketingCopy.miniConfigurator;
  const groupId = useId();
  const store = useConfiguratorStore();
  const config = useConfigurator((s) => s.config);
  const ready = useConfigurator((s) => s.viewerReady);
  const setPaint = useConfigurator((s) => s.setPaint);
  const setTintProduct = useConfigurator((s) => s.setTintProduct);
  const setVlt = useConfigurator((s) => s.setVlt);

  // Mount (and so download three.js, ~1.1 MB decoded) only once a quarter of the 3D area is on
  // screen, not when an edge peeks in: the poster stands in while it loads. On a phone the section
  // starts around the fold (its exact place depends on the language of the hero text).
  const { ref, near } = useNearViewport<HTMLDivElement>('0px', 0.25);
  const { mounted, container } = useWebglSlot('mini-configurator', near);
  useEffect(() => {
    if (!mounted) store.setState({ viewerReady: false });
  }, [mounted, store]);

  const paints = enabledPaints(catalog).slice(0, MAX_PAINTS);
  const products = enabledProducts(catalog);
  const product = products.find((p) => p.id === 'ceramic') ?? products[0];
  const available = shadesFor(catalog, 'other');
  const shades = [
    ...PREFERRED.filter((v) => available.includes(v)),
    ...available.filter((v) => !PREFERRED.includes(v)),
  ].slice(0, 4);

  const paintId = 'id' in config.paint ? config.paint.id : null;
  const shade = config.tint.productId ? config.tint.frontSide : null;
  const pickShade = (vlt: Vlt | null) => {
    setTintProduct(vlt === null || !product ? null : product.id);
    for (const zone of ['frontSide', 'rearSide', 'rearWindshield'] as const) setVlt(zone, vlt);
  };
  const href = configureUrl
    ? `${configureUrl}?${configurationToParams(config).toString()}&step=paint`
    : null;

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div
        ref={ref}
        className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-studio"
        data-testid="mini-canvas"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static build-time poster */}
        <img
          src={posterUrl(config.vehicle, 'desktop')}
          alt=""
          loading="lazy"
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-500',
            ready && mounted ? 'opacity-0' : 'opacity-100',
          )}
        />
        <div
          ref={container}
          className={cn(
            'absolute inset-0 transition-opacity duration-500',
            ready && mounted ? 'opacity-100' : 'opacity-0',
          )}
        >
          {mounted && <Viewer catalog={catalog} preset="side" maxDpr={1.5} />}
        </div>
      </div>
      <div className="grid gap-6">
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            {copy.paint}
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {paints.map((p) => (
              <label key={p.id} title={p.name} className="relative cursor-pointer">
                <input
                  type="radio"
                  name={`${groupId}-paint`}
                  value={p.id}
                  checked={paintId === p.id}
                  onChange={() => setPaint(p.id)}
                  className="peer sr-only"
                />
                <span className="sr-only">{p.name}</span>
                <span
                  aria-hidden
                  className="block size-9 rounded-full border-2 border-white/20 transition-transform peer-checked:scale-110 peer-checked:border-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                  style={{ backgroundColor: p.hex }}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            {copy.tint}
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {([null, ...shades] as (Vlt | null)[]).map((vlt) => (
              <label key={vlt ?? 'none'} className="cursor-pointer">
                <input
                  type="radio"
                  name={`${groupId}-tint`}
                  checked={shade === vlt}
                  onChange={() => pickShade(vlt)}
                  className="peer sr-only"
                />
                <span className="block rounded-full border border-white/20 px-4 py-1.5 text-sm tabular-nums transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:border-white/50">
                  {vlt === null ? copy.noTint : `${vlt}%`}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {href && (
          <a
            href={href}
            data-testid="mini-continue"
            className="inline-flex w-fit rounded-[var(--radius)] bg-primary px-6 py-3 text-sm font-medium text-primary-foreground"
          >
            {copy.continue}
          </a>
        )}
      </div>
    </div>
  );
}
