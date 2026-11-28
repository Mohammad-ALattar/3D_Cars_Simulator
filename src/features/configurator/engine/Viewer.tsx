import { ContactShadows, PerformanceMonitor, useGLTF } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense, useCallback, useRef, useState } from 'react';
import { NeutralToneMapping } from 'three';

import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';

import { configuratorCopy } from '../copy';
import { useConfigurator } from '../state/context';
import { CameraRig } from './CameraRig';
import { DebugStats } from './DebugStats';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { CAMERA_FOV, type Bounds, type CameraPreset } from './params';
import { createPerfRecorder, PerfHud, PerfProbe } from './PerfOverlay';
import { STUDIO_EXPOSURE } from './studio';
import { useStudioEnvironment } from './use-studio-environment';
import { VehicleModel } from './VehicleModel';

const BACKGROUND = '#0b0c0e';

/** Preload the other vehicles once the first one is on screen (PLAN §6.4). */
function preloadOthers(current: string) {
  const run = () => {
    for (const v of Object.values(VEHICLES))
      if (v.modelUrl !== current) useGLTF.preload(v.modelUrl);
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

function Scene({ catalog, preset }: { catalog: TenantCatalog; preset?: CameraPreset }) {
  const vehicleId = useConfigurator((s) => s.config.vehicle);
  const vehicle = VEHICLES[vehicleId];
  const glassEnv = useStudioEnvironment();
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const preloaded = useRef(false);

  const onReady = useCallback(
    (b: Bounds) => {
      setBounds(b);
      if (!preloaded.current) {
        preloaded.current = true;
        preloadOthers(vehicle.modelUrl);
      }
    },
    [vehicle.modelUrl],
  );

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
    </>
  );
}

export interface ViewerProps {
  catalog: TenantCatalog;
  /** Dev screenshots only: fixed camera preset instead of the step preset. */
  preset?: CameraPreset;
  /** Performance overlay (`?perf=1`, dev and previews only); renders continuously while on. */
  perf?: boolean;
}

export default function Viewer({ catalog, preset, perf = false }: ViewerProps) {
  const [recorder] = useState(createPerfRecorder);
  const vehicleId = useConfigurator((s) => s.config.vehicle);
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
            <Scene catalog={catalog} preset={preset} />
          </Suspense>
          {process.env.NODE_ENV !== 'production' && <DebugStats />}
          {perf && <PerfProbe recorder={recorder} />}
        </Canvas>
      </ModelErrorBoundary>
      {perf && <PerfHud recorder={recorder} />}
    </>
  );
}
