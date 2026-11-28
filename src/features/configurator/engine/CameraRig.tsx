import { CameraControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useRef, type ComponentRef } from 'react';

import { useConfigurator } from '../state/context';
import { type Step } from '../state/store';
import { afterNextPaint } from './asset-urls';
import { cameraPreset, type Bounds, type CameraPreset } from './params';

/** PLAN §6.1: each step has a camera preset and animates to it. */
const STEP_PRESET: Record<Step, CameraPreset> = {
  vehicle: 'overview',
  paint: 'side',
  ppf: 'front',
  tint: 'side',
  summary: 'overview',
  contact: 'overview',
  success: 'overview',
};

export function CameraRig({
  bounds,
  forward,
  preset: forcedPreset,
}: {
  bounds: Bounds | null;
  forward: readonly [number, number, number];
  /** Overrides the step preset (dev screenshots). */
  preset?: CameraPreset;
}) {
  const controls = useRef<ComponentRef<typeof CameraControls>>(null);
  const step = useConfigurator((s) => s.step);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const placed = useRef(false);

  useEffect(() => {
    if (!bounds || !controls.current) return;
    const { position, target } = cameraPreset(
      forcedPreset ?? STEP_PRESET[step],
      bounds,
      forward,
      aspect,
    );
    const cameraControls = controls.current;
    // First placement is instant. Later step changes animate, starting after the next paint so the
    // new step's panel paints first (INP).
    if (!placed.current) {
      void cameraControls.setLookAt(...position, ...target, false);
      placed.current = true;
      return;
    }
    let cancelled = false;
    afterNextPaint(() => {
      if (!cancelled) void cameraControls.setLookAt(...position, ...target, true);
    });
    return () => {
      cancelled = true;
    };
  }, [bounds, forward, step, forcedPreset, aspect]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={2.5}
      maxDistance={30}
      maxPolarAngle={Math.PI * 0.49}
      smoothTime={0.45}
    />
  );
}
