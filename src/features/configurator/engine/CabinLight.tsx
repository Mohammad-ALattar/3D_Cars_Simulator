import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { type PointLight } from 'three';

import { useConfiguratorStore } from '../state/context';
import { type Bounds } from './params';

/** Candela at heroFx.cabin = 1. */
const MAX_INTENSITY = 1.6;

/**
 * Marketing hero only: a short-range light at the cabin centre so the interior reads through the
 * glass while the tint darkens. Body panels face away from it (outward normals), so only the
 * interior is lit. Mounted from the start (fixed light count: no shader recompile when it turns on).
 */
export function CabinLight({ bounds }: { bounds: Bounds | null }) {
  const light = useRef<PointLight>(null);
  const store = useConfiguratorStore();
  const invalidate = useThree((s) => s.invalidate);

  useEffect(
    () =>
      store.subscribe(
        (s) => s.heroFx?.cabin ?? 0,
        (cabin) => {
          if (!light.current) return;
          light.current.intensity = cabin * MAX_INTENSITY;
          invalidate();
        },
        { fireImmediately: true },
      ),
    [store, invalidate],
  );

  const [cx, cy, cz] = bounds?.center ?? [0, 0, 0];
  const height = bounds?.size[1] ?? 1;
  return (
    <pointLight
      ref={light}
      position={[cx, cy + height * 0.12, cz]}
      intensity={0}
      distance={Math.max(1, height * 1.4)}
      decay={2}
      color="#fff4e6"
    />
  );
}
