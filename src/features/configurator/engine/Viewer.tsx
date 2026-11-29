import { ContactShadows, PerformanceMonitor, useGLTF } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useCallback, useDeferredValue, useState } from 'react';
import { NeutralToneMapping } from 'three';

import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';

import { configuratorCopy } from '../copy';
import { useConfigurator } from '../state/context';
import { CabinLight } from './CabinLight';
import { CameraRig } from './CameraRig';
import { DebugStats } from './DebugStats';
import { LoadingOverlay } from './LoadingOverlay';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { CAMERA_FOV, type Bounds, type CameraPreset } from './params';
import { createPerfRecorder, PerfHud, PerfProbe } from './PerfOverlay';
import { STUDIO_EXPOSURE } from './studio';
import { useStudioEnvironment } from './use-studio-environment';
import { VehicleModel } from './VehicleModel';

const BACKGROUND = '#0b0c0e';
/** Performance mark for real-user monitoring and the scripted UX metrics. */
export const INTERACTIVE_3D_MARK = 'configurator:3d-interactive';

function Scene({
  catalog,
  preset,
  hero,
}: {
  catalog: TenantCatalog;
  preset?: CameraPreset;
  hero: boolean;
}) {
  // Deferred: the vehicle switch (dispose, suspend, load) renders after the click has painted.
  const vehicleId = useDeferredValue(useConfigurator((s) => s.config.vehicle));
  const vehicle = VEHICLES[vehicleId];
  const glassEnv = useStudioEnvironment();
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const setViewerReady = useConfigurator((s) => s.setViewerReady);
  const onReady = useCallback((b: Bounds) => setBounds(b), []);
  // "Interactive 3D" (PLAN §11): the first frame that shows the car; orbiting works from here.
  const onFirstFrame = useCallback(() => {
    performance.mark(INTERACTIVE_3D_MARK);
    setViewerReady();
  }, [setViewerReady]);

  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      {glassEnv && (
        <VehicleModel
          key={vehicle.id}
          vehicle={vehicle}
          glassEnv={glassEnv}
          catalog={catalog}
          onReady={onReady}
          onFirstFrame={onFirstFrame}
        />
      )}
      {/* frames={1}: baked once per vehicle, no per-frame shadow cost. */}
      <ContactShadows
        key={`shadow-${vehicle.id}`}
        frames={1}
        position={[0, 0.002, 0]}
        scale={14}
        blur={2.4}
        far={2.5}
        opacity={0.7}
        resolution={512}
      />
      <CameraRig bounds={bounds} forward={vehicle.forward} preset={preset} />
      {hero && <CabinLight bounds={bounds} />}
    </>
  );
}

export interface ViewerProps {
  catalog: TenantCatalog;
  /** Dev screenshots only: fixed camera preset instead of the step preset. */
  preset?: CameraPreset;
  /** Performance overlay (`?perf=1`, dev and previews only); renders continuously while on. */
  perf?: boolean;
  /** Marketing hero: adds the cabin light driven by store.heroFx. */
  hero?: boolean;
}

export default function Viewer({ catalog, preset, perf = false, hero = false }: ViewerProps) {
  const [recorder] = useState(createPerfRecorder);
  // Deferred: the vehicle switch (dispose, suspend, load) renders after the click has painted.
  const vehicleId = useDeferredValue(useConfigurator((s) => s.config.vehicle));
  const [dpr, setDpr] = useState(1.5);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    useGLTF.clear(VEHICLES[vehicleId].modelUrl);
    setAttempt((a) => a + 1);
  }, [vehicleId]);

  return (
    <>
      <ModelErrorBoundary key={attempt} onRetry={retry}>
        <Canvas
          frameloop={perf ? 'always' : 'demand'}
          dpr={dpr}
          camera={{ fov: CAMERA_FOV, near: 0.1, far: 100, position: [6, 2.5, 6] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            // Khronos PBR Neutral: keeps catalogue paint colours true (ACES shifts reds to pink).
            toneMapping: NeutralToneMapping,
            toneMappingExposure: STUDIO_EXPOSURE,
          }}
          aria-label={configuratorCopy.canvasLabel(VEHICLES[vehicleId].label)}
          role="img"
        >
          {/* Drop resolution on weak devices, raise it back when there is headroom. */}
          <PerformanceMonitor
            onDecline={() => setDpr(1)}
            onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))}
          />
          <Suspense fallback={null}>
            <Scene catalog={catalog} preset={preset} hero={hero} />
          </Suspense>
          {process.env.NODE_ENV !== 'production' && <DebugStats />}
          {perf && <PerfProbe recorder={recorder} />}
        </Canvas>
      </ModelErrorBoundary>
      {perf && <PerfHud recorder={recorder} />}
      <LoadingOverlay />
    </>
  );
}
