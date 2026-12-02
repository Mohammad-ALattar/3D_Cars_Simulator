import { ContactShadows, PerformanceMonitor, useGLTF } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import {
  memo,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { NeutralToneMapping, type Object3D } from 'three';

import { type TenantCatalog } from '@/features/catalog/types';
import { VEHICLES } from '@/features/vehicles';

import { configuratorMessages } from '@/i18n/messages/configurator';
import { useMessages } from '@/i18n/client';
import { useConfigurator } from '../state/context';
import { CameraRig } from './CameraRig';
import { type PaintShaderExtension } from './materials';
import { DebugStats } from './DebugStats';
import { LoadingOverlay } from './LoadingOverlay';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { CAMERA_FOV, type Bounds, type CameraPreset } from './params';
import { createPerfRecorder, PerfHud, PerfProbe } from './PerfOverlay';
import { createSnapshotCamera, encodeWebp, renderSnapshotPixels } from './snapshot';
import { STUDIO_EXPOSURE } from './studio';
import { useStudioEnvironment } from './use-studio-environment';
import { VehicleModel } from './VehicleModel';

const BACKGROUND = '#0b0c0e';
/** Performance mark for real-user monitoring and the scripted UX metrics. */
export const INTERACTIVE_3D_MARK = 'configurator:3d-interactive';

/**
 * Contact shadow, baked once per `bake` value (frames={1}). Mounted from the start, so its first
 * (empty) bake compiles the blur and plane programs while the model downloads; remounted (key) in
 * the commit that adds the car, so it re-bakes in the car's first frame with only the depth
 * program left to compile. Memoized: drei's ContactShadows restarts its frame count on every
 * re-render, so a Scene re-render (any option change) would otherwise re-bake it.
 *
 * Stays at y = 0 (the default): drei renders its blur passes with a plane at the world origin
 * through the shadow camera (near = 0) at the group's position. Raised even 2 mm, the plane is
 * behind that camera, both blur passes draw nothing and the last one clears the target, so the
 * shadow was empty (Phase 2 had it at y = 0.002). The scene has no floor mesh to z-fight with.
 */
const StudioShadow = memo(function StudioShadow({ bake }: { bake: string }) {
  return (
    <ContactShadows
      key={bake}
      frames={1}
      scale={14}
      blur={2.4}
      far={2.5}
      opacity={0.7}
      resolution={512}
    />
  );
});

function Scene({
  catalog,
  preset,
  extension,
}: {
  catalog: TenantCatalog;
  preset?: CameraPreset;
  extension: ViewerExtension;
}) {
  // Deferred: the vehicle switch (dispose, suspend, load) renders after the click has painted.
  const vehicleId = useDeferredValue(useConfigurator((s) => s.config.vehicle));
  const vehicle = VEHICLES[vehicleId];
  const glassEnv = useStudioEnvironment();
  const [bounds, setBounds] = useState<Bounds | null>(null);
  // Which vehicle is in the scene (the contact shadow re-bakes when it changes).
  const [shown, setShown] = useState<string | null>(null);
  const onShown = useCallback(() => setShown(vehicle.id), [vehicle.id]);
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
          paintExtension={extension.paintExtension}
          onModel={extension.onModel}
          onShown={onShown}
        />
      )}
      <StudioShadow bake={shown === vehicle.id ? vehicle.id : `pending-${vehicle.id}`} />
      {!extension.externalCamera && (
        <CameraRig bounds={bounds} forward={vehicle.forward} preset={preset} />
      )}
      {!extension.externalCamera && shown === vehicle.id && (
        <SnapshotBridge bounds={bounds} forward={vehicle.forward} />
      )}
    </>
  );
}

/**
 * Registers the offscreen snapshot (PLAN D15) while the car is on screen. One camera per viewer,
 * separate from the visible one, which is never moved.
 */
function SnapshotBridge({
  bounds,
  forward,
}: {
  bounds: Bounds | null;
  forward: readonly [number, number, number];
}) {
  const { gl, scene } = useThree();
  const setSnapshotter = useConfigurator((s) => s.setSnapshotter);
  const [camera] = useState(createSnapshotCamera);
  useEffect(() => {
    if (!bounds) return;
    setSnapshotter(() => encodeWebp(renderSnapshotPixels(gl, scene, camera, bounds, forward)));
    return () => setSnapshotter(null);
  }, [gl, scene, camera, bounds, forward, setSnapshotter]);
  return null;
}

/**
 * Marketing-hero hooks (Phase 3). The configurator passes none of these; with none set the Viewer
 * renders exactly the Phase 2 scene (tests/e2e/engine-isolation.spec.ts).
 */
export interface ViewerExtension {
  paintExtension?: PaintShaderExtension;
  onModel?: (root: Object3D) => void;
  /** The caller drives the camera (no CameraRig, no user orbit). */
  externalCamera?: boolean;
  /** Extra scene objects, mounted with the vehicle (same Suspense boundary). */
  children?: ReactNode;
  /** Upper bound of the device pixel ratio (default 2). */
  maxDpr?: number;
}

export interface ViewerProps extends ViewerExtension {
  catalog: TenantCatalog;
  /** Dev screenshots only: fixed camera preset instead of the step preset. */
  preset?: CameraPreset;
  /** Performance overlay (`?perf=1`, dev and previews only); renders continuously while on. */
  perf?: boolean;
}

export default function Viewer({ catalog, preset, perf = false, ...extension }: ViewerProps) {
  const configuratorCopy = useMessages(configuratorMessages);
  const [recorder] = useState(createPerfRecorder);
  // Deferred: the vehicle switch (dispose, suspend, load) renders after the click has painted.
  const vehicleId = useDeferredValue(useConfigurator((s) => s.config.vehicle));
  const maxDpr = extension.maxDpr ?? 2;
  const [dpr, setDpr] = useState(Math.min(1.5, maxDpr));
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    useGLTF.clear(VEHICLES[vehicleId].modelUrl);
    setAttempt((a) => a + 1);
  }, [vehicleId]);

  return (
    <>
      <ModelErrorBoundary key={attempt} onRetry={retry} copy={configuratorCopy}>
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
          aria-label={configuratorCopy.canvasLabel(
            configuratorCopy.vehicleNames[vehicleId] ?? VEHICLES[vehicleId].label,
          )}
          role="img"
        >
          {/* Drop resolution on weak devices, raise it back when there is headroom. */}
          <PerformanceMonitor
            onDecline={() => setDpr(1)}
            onIncline={() => setDpr(Math.min(maxDpr, window.devicePixelRatio))}
          />
          <Suspense fallback={null}>
            <Scene catalog={catalog} preset={preset} extension={extension} />
            {extension.children}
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
