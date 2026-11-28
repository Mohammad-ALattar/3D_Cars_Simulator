'use client';

import { useEffect, useState } from 'react';
import { preload } from 'react-dom';
import dynamic from 'next/dynamic';

import { type Configuration } from '@/config/domain';
import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';
import { cn } from '@/lib/utils';

import { STUDIO_ENV_URL } from './engine/asset-urls';
import { type CameraPreset } from './engine/params';
import { whenIdle } from './prefetch';
import { ConfiguratorProvider, useConfigurator } from './state/context';
import { type Step } from './state/store';
import { useUrlSync } from './state/use-url-sync';
import { CatalogProvider } from './ui/catalog-context';
import { ConfiguratorLayout } from './ui/Layout';
import { Poster } from './ui/Poster';

// WebGL is client-only (PLAN §3): no SSR for the 3D viewer.
/** Upper bound for waiting on an idle moment before starting the 3D viewer. */
const START_3D_TIMEOUT_MS = 2000;
const Viewer = dynamic(() => import('./engine/Viewer'), { ssr: false });

export interface ConfiguratorProps {
  initial: Configuration;
  initialStep: Step;
  defaults: Configuration;
  catalog: TenantCatalog;
  turnstileSiteKey: string;
  /** Dev screenshots only. */
  cameraPreset?: CameraPreset;
  /** Performance overlay; the page enables it only in dev and on previews. */
  perf?: boolean;
  /** Server-side layout guess from the user agent (see ConfiguratorLayout). */
  desktopGuess: boolean;
}

function ConfiguratorInner({
  defaults,
  catalog,
  cameraPreset,
  perf,
  desktopGuess,
}: ConfiguratorProps) {
  useUrlSync(defaults, catalog);
  const vehicle = useConfigurator((s) => s.config.vehicle);
  const ready = useConfigurator((s) => s.viewerReady);

  // Start downloading what the viewer needs first while the page hydrates; the viewer's own
  // (main-thread) work still waits for idle. Low priority: the poster and CSS go first. `as: fetch`
  // + anonymous matches the loaders' fetch() requests, so the preloaded responses are reused.
  preload(VEHICLES[vehicle].modelUrl, {
    as: 'fetch',
    crossOrigin: 'anonymous',
    fetchPriority: 'low',
  });
  preload(STUDIO_ENV_URL, { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' });

  // Poster first (PLAN §6.4): the pre-rendered image is the first paint; the 3D viewer (and its
  // three.js chunk) starts when the browser is idle and crossfades in on its first frame.
  const [start3d, setStart3d] = useState(false);
  useEffect(() => whenIdle(() => setStart3d(true), START_3D_TIMEOUT_MS), []);

  return (
    <ConfiguratorLayout
      desktopGuess={desktopGuess}
      canvas={
        <div className="absolute inset-0">
          <Poster vehicle={vehicle} hidden={ready} />
          {start3d && (
            <div
              className={cn(
                'absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none',
                ready ? 'opacity-100' : 'opacity-0',
              )}
            >
              <Viewer catalog={catalog} preset={cameraPreset} perf={perf} />
            </div>
          )}
        </div>
      }
    />
  );
}

export function Configurator(props: ConfiguratorProps) {
  return (
    <ConfiguratorProvider initial={props.initial} step={props.initialStep}>
      <CatalogProvider catalog={props.catalog} turnstileSiteKey={props.turnstileSiteKey}>
        <ConfiguratorInner {...props} />
      </CatalogProvider>
    </ConfiguratorProvider>
  );
}
