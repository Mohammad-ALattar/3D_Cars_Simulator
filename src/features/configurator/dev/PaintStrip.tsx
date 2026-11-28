'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Matrix4, NeutralToneMapping, type Group } from 'three';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';

import { createPaintMaterial } from '../engine/materials';
import { PAINT_FINISHES, PPF_ALL, PPF_NONE } from '../engine/params';
import { STUDIO_EXPOSURE } from '../engine/studio';
import { useStudioEnvironment } from '../engine/use-studio-environment';

/**
 * Dev-only paint calibration strip (docs/CATALOG.md §1 acceptance check). One row per catalog paint:
 * exact swatch (unlit) | gloss render | matte-PPF render, in the configurator's studio, exposure and
 * tone mapping. `window.__paintStrip` tells the measuring script where each cell is.
 */
const ROW_PX = 96;
const COLS = ['swatch', 'gloss', 'matte-ppf'] as const;
const PAINTS = DEFAULT_CATALOG.paints;

declare global {
  interface Window {
    __paintStrip?: {
      ready: boolean;
      rowPx: number;
      cols: readonly string[];
      rows: { id: string; hex: string; finish: string }[];
    };
  }
}

function Row({
  index,
  hex,
  finish,
}: {
  index: number;
  hex: string;
  finish: keyof typeof PAINT_FINISHES;
}) {
  const [gloss, matte] = useMemo(() => {
    const g = createPaintMaterial([0, 0, -1]);
    const m = createPaintMaterial([0, 0, -1]);
    for (const p of [g, m]) {
      p.setPaint(hex, PAINT_FINISHES[finish]);
      p.setModelMatrix(new Matrix4());
    }
    g.setPpf(PPF_NONE, 'gloss');
    m.setPpf(PPF_ALL, 'matte');
    return [g, m];
  }, [hex, finish]);
  useEffect(() => () => [gloss, matte].forEach((p) => p.dispose()), [gloss, matte]);

  const y = (PAINTS.length - 1) / 2 - index;
  return (
    <group position={[0, y, 0]}>
      <mesh position={[-1, 0, 0]}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshBasicMaterial color={hex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0]} material={gloss.material}>
        <sphereGeometry args={[0.42, 96, 64]} />
      </mesh>
      <mesh position={[1, 0, 0]} material={matte.material}>
        <sphereGeometry args={[0.42, 96, 64]} />
      </mesh>
    </group>
  );
}

function Strip() {
  useStudioEnvironment();
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<Group>(null);

  // Grid faces the camera, which looks at the spheres from a 3/4 front-high angle (like the configurator).
  useLayoutEffect(() => {
    camera.position.set(6, 3, 6);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    group.current?.quaternion.copy(camera.quaternion);
    invalidate();
    const t = setTimeout(() => {
      window.__paintStrip = {
        ready: true,
        rowPx: ROW_PX,
        cols: COLS,
        rows: PAINTS.map((p) => ({ id: p.id, hex: p.hex, finish: p.finish })),
      };
    }, 300);
    return () => clearTimeout(t);
  }, [camera, invalidate]);

  return (
    <group ref={group}>
      {PAINTS.map((p, i) => (
        <Row key={p.id} index={i} hex={p.hex} finish={p.finish} />
      ))}
    </group>
  );
}

export default function PaintStrip() {
  return (
    <div className="flex gap-4 bg-[#0b0c0e] p-4 text-xs text-neutral-300">
      <ol className="flex flex-col" aria-label="Paints">
        {PAINTS.map((p) => (
          <li key={p.id} style={{ height: ROW_PX }} className="flex flex-col justify-center">
            <span className="font-medium text-neutral-100">{p.name}</span>
            <span>
              {p.id} · {p.finish} · {p.hex} {p.enabled ? '' : '(optional)'}
            </span>
          </li>
        ))}
      </ol>
      <div style={{ width: ROW_PX * COLS.length, height: ROW_PX * PAINTS.length }}>
        <Canvas
          data-testid="paint-strip"
          orthographic
          frameloop="demand"
          dpr={1}
          camera={{ zoom: ROW_PX, near: 0.1, far: 50 }}
          gl={{
            antialias: true,
            toneMapping: NeutralToneMapping,
            toneMappingExposure: STUDIO_EXPOSURE,
            preserveDrawingBuffer: true,
          }}
        >
          <color attach="background" args={['#0b0c0e']} />
          <Suspense fallback={null}>
            <Strip />
          </Suspense>
        </Canvas>
      </div>
    </div>
  );
}
