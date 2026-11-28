'use client';

import { useProgress } from '@react-three/drei';
import dynamic from 'next/dynamic';

import { type Configuration } from '@/config/domain';
import { type TenantCatalog } from '@/features/catalog/types';

import { configuratorCopy } from './copy';
import { type CameraPreset } from './engine/params';
import { ConfiguratorProvider } from './state/context';
import { type Step } from './state/store';
import { useUrlSync } from './state/use-url-sync';
import { CatalogProvider } from './ui/catalog-context';
import { ConfiguratorLayout } from './ui/Layout';

// WebGL is client-only (PLAN §3): no SSR for the 3D viewer.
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

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center"
    >
      <span className="rounded-full bg-black/60 px-4 py-2 text-sm text-neutral-200 backdrop-blur">
        {configuratorCopy.loading(progress)}
      </span>
    </div>
  );
}

function ConfiguratorInner({
  defaults,
  catalog,
  cameraPreset,
  perf,
  desktopGuess,
}: ConfiguratorProps) {
  useUrlSync(defaults, catalog);
  return (
    <ConfiguratorLayout
      desktopGuess={desktopGuess}
      canvas={
        <div className="absolute inset-0">
          <Viewer catalog={catalog} preset={cameraPreset} perf={perf} />
          <LoadingOverlay />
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
