import {
  ContactShadows,
  Environment,
  PerformanceMonitor,
  useEnvironment,
  useGLTF,
} from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NeutralToneMapping, PMREMGenerator, type Texture } from 'three';

import { VEHICLES } from '@/features/vehicles';

import { configuratorCopy } from '../copy';
import { useConfigurator } from '../state/context';
import { CameraRig } from './CameraRig';
import { DebugStats } from './DebugStats';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { type Bounds, type CameraPreset } from './params';
import { VehicleModel } from './VehicleModel';

const ENV_FILE = '/env/studio-1k.v1.hdr';
const BACKGROUND = '#0b0c0e';
/** Night studio (PLAN §7): dim environment, the car stays the brightest thing in frame. */
const ENV_INTENSITY = 0.45;
/** Turns the studio's brightest softbox away from the camera-facing flanks. */
const ENV_ROTATION: [number, number, number] = [0, Math.PI / 2, 0];

/** The tint ShaderMaterial needs its own PMREM cube (three only builds one for built-in materials). */
function useGlassEnvironment(equirect: Texture) {
  const gl = useThree((s) => s.gl);
  const pmrem = useMemo(() => {
    const generator = new PMREMGenerator(gl);
    const target = generator.fromEquirectangular(equirect);
    generator.dispose();
    return target;
  }, [gl, equirect]);
  useEffect(() => () => pmrem.dispose(), [pmrem]);
  return pmrem.texture;
}

/** Preload the other vehicles once the first one is on screen (PLAN §6.4). */
function preloadOthers(current: string) {
  const run = () => {
    for (const v of Object.values(VEHICLES))
      if (v.modelUrl !== current) useGLTF.preload(v.modelUrl);
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

function Scene({
  paints,
  preset,
}: {
  paints: Readonly<Record<string, string>>;
  preset?: CameraPreset;
}) {
  const vehicleId = useConfigurator((s) => s.config.vehicle);
  const vehicle = VEHICLES[vehicleId];
  const equirect = useEnvironment({ files: ENV_FILE });
  const glassEnv = useGlassEnvironment(equirect);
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
      <Environment
        map={equirect}
        environmentIntensity={ENV_INTENSITY}
        environmentRotation={ENV_ROTATION}
      />
      <VehicleModel
        key={vehicle.id}
        vehicle={vehicle}
        glassEnv={glassEnv}
        paints={paints}
        onReady={onReady}
      />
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
  paints: Readonly<Record<string, string>>;
  /** Dev screenshots only: fixed camera preset instead of the step preset. */
  preset?: CameraPreset;
}

export default function Viewer({ paints, preset }: ViewerProps) {
  const vehicleId = useConfigurator((s) => s.config.vehicle);
  const [dpr, setDpr] = useState(1.5);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    useGLTF.clear(VEHICLES[vehicleId].modelUrl);
    setAttempt((a) => a + 1);
  }, [vehicleId]);

  return (
    <ModelErrorBoundary key={attempt} onRetry={retry}>
      <Canvas
        frameloop="demand"
        dpr={dpr}
        camera={{ fov: 35, near: 0.1, far: 100, position: [6, 2.5, 6] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          // Khronos PBR Neutral: keeps catalogue paint colours true (ACES shifts reds to pink).
          toneMapping: NeutralToneMapping,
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
          <Scene paints={paints} preset={preset} />
        </Suspense>
        {process.env.NODE_ENV !== 'production' && <DebugStats />}
      </Canvas>
    </ModelErrorBoundary>
  );
}
