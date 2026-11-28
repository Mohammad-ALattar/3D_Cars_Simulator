'use client';

import { useProgress } from '@react-three/drei';
import dynamic from 'next/dynamic';

import { type Configuration } from '@/config/domain';

import { configuratorCopy } from './copy';
import { type CameraPreset } from './engine/params';
import { ConfiguratorProvider } from './state/context';
import { type Step } from './state/store';
import { type CatalogOptions } from './state/url';
import { useUrlSync } from './state/use-url-sync';

// WebGL is client-only (PLAN §3): no SSR for the 3D viewer.
const Viewer = dynamic(() => import('./engine/Viewer'), { ssr: false });

export interface ConfiguratorProps {
  initial: Configuration;
  initialStep: Step;
  defaults: Configuration;
  catalog: CatalogOptions;
  paints: Readonly<Record<string, string>>;
  /** Dev screenshots only. */
  cameraPreset?: CameraPreset;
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

function ConfiguratorInner({ defaults, catalog, paints, cameraPreset }: ConfiguratorProps) {
  useUrlSync(defaults, catalog);
  return (
    <div className="absolute inset-0">
      <Viewer paints={paints} preset={cameraPreset} />
      <LoadingOverlay />
    </div>
  );
}

export function Configurator(props: ConfiguratorProps) {
  return (
    <ConfiguratorProvider initial={props.initial} step={props.initialStep}>
      <ConfiguratorInner {...props} />
    </ConfiguratorProvider>
  );
}
