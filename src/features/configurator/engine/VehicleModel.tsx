import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box3, type Mesh, type Object3D, type Texture } from 'three';

import { type Configuration } from '@/config/domain';
import { resolvePaint, tintClassOf } from '@/features/catalog/selectors';
import { type TenantCatalog } from '@/features/catalog/types';
import { GLASS_ZONES, type GlassZone, type VehicleConfig } from '@/features/vehicles';

import { useConfiguratorStore } from '../state/context';
import {
  createPaintMaterial,
  createTintMaterial,
  type PaintMaterial,
  type PaintShaderExtension,
  type TintMaterial,
} from './materials';
import { afterNextPaint } from './asset-urls';
import { getKTX2Loader } from './ktx2';
import { PAINT_FINISHES, ppfPlane, tintParams, VISOR, type Bounds } from './params';

interface BoundModel {
  root: Object3D;
  paint: PaintMaterial;
  tints: Record<GlassZone, TintMaterial>;
  /** World Y where the windshield visor band starts (null: no windshield meshes). */
  visorFromY: number | null;
}

/**
 * Clones the cached glTF scene (never mutates the cache, PLAN §10.7), binds registry zones by exact
 * name once, and creates this vehicle's materials once. Store changes only update uniforms.
 */
function bindModel(
  scene: Object3D,
  vehicle: VehicleConfig,
  glassEnv: Texture,
  paintExtension?: PaintShaderExtension,
): BoundModel {
  const root = scene.clone(true);
  const meshes = new Map<string, Mesh>();
  root.traverse((o) => {
    if ((o as Mesh).isMesh) meshes.set(o.name, o as Mesh);
  });
  const get = (name: string) => {
    const mesh = meshes.get(name);
    // The registry test guarantees this never happens with committed models.
    if (!mesh) console.error(`[configurator] ${vehicle.id}: mesh "${name}" not found`);
    return mesh;
  };

  const paint = createPaintMaterial(vehicle.forward, paintExtension);
  for (const name of vehicle.zones.paint) {
    const mesh = get(name);
    if (mesh) mesh.material = paint.material;
  }
  const tints = {} as Record<GlassZone, TintMaterial>;
  for (const zone of GLASS_ZONES) {
    tints[zone] = createTintMaterial(glassEnv);
    for (const name of vehicle.zones.glass[zone]) {
      const mesh = get(name);
      if (mesh) {
        mesh.material = tints[zone].material;
        mesh.renderOrder = 1; // glass after opaque interior
      }
    }
  }
  // The root is mounted untransformed, so its world space here equals the scene's.
  root.updateWorldMatrix(true, true);
  const windshield = vehicle.zones.glass.windshield.map((n) => meshes.get(n));
  return { root, paint, tints, visorFromY: visorStart(windshield, vehicle.forward) };
}

/** Visor band = top VISOR.depthMeters measured along the slanted windshield. */
function visorStart(
  meshes: (Mesh | undefined)[],
  forward: readonly [number, number, number],
): number | null {
  const box = new Box3();
  for (const m of meshes) if (m) box.expandByObject(m, true);
  if (box.isEmpty()) return null;
  const size = box.getSize(box.min.clone());
  const depth = Math.abs(size.x * forward[0] + size.z * forward[2]);
  const slope = Math.hypot(size.y, depth) || 1;
  return box.max.y - VISOR.depthMeters * (size.y / slope);
}

function apply(
  model: BoundModel,
  vehicle: VehicleConfig,
  catalog: TenantCatalog,
  config: Configuration,
) {
  const paint = resolvePaint(catalog, config.paint);
  model.paint.setPaint(paint.hex, PAINT_FINISHES[paint.finish]);
  model.paint.setPpf(ppfPlane(vehicle, config.ppf.package), config.ppf.finish);

  const tintClass = tintClassOf(catalog, config.tint.productId);
  const { tint } = config;
  const vlt = {
    windshield: tint.windshield,
    frontSide: tint.frontSide,
    rearSide: tint.rearSide,
    rearWindshield: tint.rearWindshield,
    sunroof: tint.sunroof === 'follow-rear' ? tint.rearSide : tint.sunroof,
  } satisfies Record<GlassZone, unknown>;
  for (const zone of GLASS_ZONES) model.tints[zone].set(tintParams(tintClass, vlt[zone]));
  model.tints.windshield.setVisor(
    tint.visorStrip ? model.visorFromY : null,
    tintParams(tintClass, catalog.tint.visorStripVlt).opacity,
  );
}

export function VehicleModel({
  vehicle,
  glassEnv,
  catalog,
  onReady,
  onFirstFrame,
  paintExtension,
  onModel,
  children,
}: {
  vehicle: VehicleConfig;
  glassEnv: Texture;
  /** Resolved tenant catalog: paint id → hex + finish, tint product → class. */
  catalog: TenantCatalog;
  onReady: (bounds: Bounds) => void;
  /** The first frame that shows this vehicle has been drawn (poster crossfade). */
  onFirstFrame: () => void;
  /** Marketing hero only (see PaintShaderExtension). Must keep a stable identity. */
  paintExtension?: PaintShaderExtension;
  /** Marketing hero only: the bound model root (model space = world space), once per vehicle. */
  onModel?: (root: Object3D) => void;
  /**
   * Scene parts that must see the car from its first frame (the baked contact shadow). Mounted in
   * the same commit as the car, so their first useFrame runs in the frame that shows it.
   */
  children?: ReactNode;
}) {
  const store = useConfiguratorStore();
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const rootScene = useThree((s) => s.scene);
  // Meshopt geometry + KTX2 (Basis) textures; no Draco (unused, and drei's default decoder is a CDN).
  // drei's GLTFLoader (three-stdlib) types setKTX2Loader against three-stdlib's KTX2Loader; the
  // official one (shared with the studio environment, one transcoder pool) has the same load API.
  const { scene } = useGLTF(vehicle.modelUrl, false, true, (loader) =>
    loader.setKTX2Loader(
      getKTX2Loader(gl) as unknown as Parameters<typeof loader.setKTX2Loader>[0],
    ),
  );
  const model = useMemo(
    () => bindModel(scene, vehicle, glassEnv, paintExtension),
    [scene, vehicle, glassEnv, paintExtension],
  );

  // Store → uniforms, outside React render (no re-render on slider drag). The WebGL frame is
  // requested after the next paint, so the click's own UI feedback paints first (INP).
  useLayoutEffect(() => {
    const unsubscribe = store.subscribe(
      (s) => s.config,
      (config) => {
        apply(model, vehicle, catalog, config);
        afterNextPaint(invalidate);
      },
      { fireImmediately: true },
    );
    return unsubscribe;
  }, [store, model, vehicle, catalog, invalidate]);

  // Model-space matrix for the PPF clip plane + bounds for camera presets.
  useLayoutEffect(() => {
    model.root.updateWorldMatrix(true, true);
    model.paint.setModelMatrix(model.root.matrixWorld);
    const box = new Box3().setFromObject(model.root);
    onReady({
      center: box.getCenter(box.min.clone()).toArray(),
      size: box.getSize(box.min.clone()).toArray(),
    });
    onModel?.(model.root);
    invalidate();
  }, [model, onReady, onModel, invalidate]);

  // Dispose this vehicle's materials and GPU buffers when it is switched out (PLAN §6.4).
  // Geometry stays in the glTF cache; three re-uploads it if this vehicle is shown again.
  useLayoutEffect(
    () => () => {
      model.paint.dispose();
      for (const zone of GLASS_ZONES) model.tints[zone].dispose();
      model.root.traverse((o) => (o as Mesh).geometry?.dispose());
    },
    [model],
  );

  // Compile every shader before the car joins the scene. compileAsync uses
  // KHR_parallel_shader_compile where available, so the main thread is not blocked for seconds
  // while the driver compiles (it was the largest long task on mobile). Without the extension it
  // compiles synchronously, as a first render would.
  const [compiledFor, setCompiledFor] = useState<typeof model | null>(null);
  useEffect(() => {
    let cancelled = false;
    void gl.compileAsync(model.root, camera, rootScene).then(() => {
      if (cancelled) return;
      setCompiledFor(model);
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [gl, camera, rootScene, model, invalidate]);

  // useFrame runs right before the render, so this fires in the first frame that shows the car.
  const signaled = useRef(false);
  useFrame(() => {
    if (compiledFor !== model || signaled.current) return;
    signaled.current = true;
    onFirstFrame();
  });

  return compiledFor === model ? (
    <>
      <primitive object={model.root} />
      {children}
    </>
  ) : null;
}
