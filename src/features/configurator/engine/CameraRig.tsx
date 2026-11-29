import { CameraControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef, type ComponentRef } from 'react';

import { useConfigurator, useConfiguratorStore } from '../state/context';
import { type HeroFx, type Step } from '../state/store';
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
  const store = useConfiguratorStore();
  const invalidate = useThree((s) => s.invalidate);
  /** Camera of the current preset; the hero orbit (store.heroFx) is applied on top of it. */
  const base = useRef<{ azimuth: number; polar: number; distance: number } | null>(null);

  // Hero orbit: instant, outside React render. A no-op while heroFx is null (the configurator).
  const applyOrbit = useCallback(
    (fx: HeroFx | null) => {
      const cameraControls = controls.current;
      if (!fx || !cameraControls || !placed.current) return;
      base.current ??= {
        azimuth: cameraControls.azimuthAngle,
        polar: cameraControls.polarAngle,
        distance: cameraControls.distance,
      };
      const { azimuth, polar, zoom } = fx.orbit;
      void cameraControls.rotateTo(
        base.current.azimuth + azimuth,
        base.current.polar + polar,
        false,
      );
      void cameraControls.dollyTo(base.current.distance * zoom, false);
      invalidate();
    },
    [invalidate],
  );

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
      base.current = null;
      applyOrbit(store.getState().heroFx);
      return;
    }
    let cancelled = false;
    afterNextPaint(() => {
      if (cancelled) return;
      void cameraControls.setLookAt(...position, ...target, true);
      base.current = null; // re-read once the transition has settled (see the orbit effect)
    });
    return () => {
      cancelled = true;
    };
  }, [bounds, forward, step, forcedPreset, aspect, store, applyOrbit]);

  useEffect(() => store.subscribe((s) => s.heroFx, applyOrbit), [store, applyOrbit]);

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
