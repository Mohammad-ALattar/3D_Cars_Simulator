import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo } from 'react';
import { Box3, type Mesh, type Object3D, type Texture } from 'three';

import { type Configuration } from '@/config/domain';
import { GLASS_ZONES, type GlassZone, type VehicleConfig } from '@/features/vehicles';

import { useConfiguratorStore } from '../state/context';
import {
  createPaintMaterial,
  createTintMaterial,
  type PaintMaterial,
  type TintMaterial,
} from './materials';
import { ppfPlane, tintParams, type Bounds } from './params';

interface BoundModel {
  root: Object3D;
  paint: PaintMaterial;
  tints: Record<GlassZone, TintMaterial>;
}

/**
 * Clones the cached glTF scene (never mutates the cache, PLAN §10.7), binds registry zones by exact
 * name once, and creates this vehicle's materials once. Store changes only update uniforms.
 */
function bindModel(scene: Object3D, vehicle: VehicleConfig, glassEnv: Texture): BoundModel {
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

  const paint = createPaintMaterial(vehicle.forward);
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
  return { root, paint, tints };
}

function apply(model: BoundModel, vehicle: VehicleConfig, config: Configuration, paintHex: string) {
  model.paint.setColor(paintHex);
  model.paint.setPpf(ppfPlane(vehicle, config.ppf.kit), config.ppf.finish);
  for (const zone of GLASS_ZONES)
    model.tints[zone].set(tintParams(config.tint.film, config.tint[zone]));
}

export function VehicleModel({
  vehicle,
  glassEnv,
  paints,
  onReady,
}: {
  vehicle: VehicleConfig;
  glassEnv: Texture;
  /** paint id → hex (the swatch hex IS the 3D colour, PLAN §8). */
  paints: Readonly<Record<string, string>>;
  onReady: (bounds: Bounds) => void;
}) {
  const store = useConfiguratorStore();
  const invalidate = useThree((s) => s.invalidate);
  const { scene } = useGLTF(vehicle.modelUrl);
  const model = useMemo(() => bindModel(scene, vehicle, glassEnv), [scene, vehicle, glassEnv]);

  // Store → uniforms, outside React render (no re-render on slider drag).
  useLayoutEffect(() => {
    const fallbackHex = Object.values(paints)[0] ?? '#ffffff';
    const unsubscribe = store.subscribe(
      (s) => s.config,
      (config) => {
        apply(model, vehicle, config, paints[config.paint] ?? fallbackHex);
        invalidate();
      },
      { fireImmediately: true },
    );
    return unsubscribe;
  }, [store, model, vehicle, paints, invalidate]);

  // Model-space matrix for the PPF clip plane + bounds for camera presets.
  useLayoutEffect(() => {
    model.root.updateWorldMatrix(true, true);
    model.paint.setModelMatrix(model.root.matrixWorld);
    const box = new Box3().setFromObject(model.root);
    onReady({
      center: box.getCenter(box.min.clone()).toArray(),
      size: box.getSize(box.min.clone()).toArray(),
    });
    invalidate();
  }, [model, onReady, invalidate]);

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

  return <primitive object={model.root} />;
}
