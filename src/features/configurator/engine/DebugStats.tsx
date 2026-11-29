import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { type Material, type Mesh } from 'three';

import { useConfiguratorStore } from '../state/context';
import { type ConfiguratorStore } from '../state/store';
import { devToolsEnabled } from './dev-tools';

export interface ConfiguratorDebug {
  store: ConfiguratorStore;
  /** Renders one frame now and returns renderer.info for it. */
  frame(): {
    calls: number;
    triangles: number;
    programs: number;
    /** three.js program cache keys (shader isolation checks: no hero code in the configurator). */
    programKeys: string[];
    geometries: number;
    textures: number;
    sceneMaterials: number;
  };
}

declare global {
  interface Window {
    __configuratorDebug?: ConfiguratorDebug;
  }
}

/**
 * Development-only hook for scripted checks (screenshots, "changing an option creates zero new
 * materials", draw calls). Never mounted in production builds.
 */
export function DebugStats() {
  const store = useConfiguratorStore();
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    // Defence in depth: never installed in production, even if mounted by mistake.
    if (!devToolsEnabled(process.env.NODE_ENV)) return;
    window.__configuratorDebug = {
      store,
      frame: () => {
        gl.info.reset();
        gl.render(scene, camera);
        const materials = new Set<Material>();
        scene.traverse((o) => {
          const m = (o as Mesh).material;
          if (m) (Array.isArray(m) ? m : [m]).forEach((x) => materials.add(x));
        });
        return {
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          programs: gl.info.programs?.length ?? 0,
          programKeys: (gl.info.programs ?? []).map((p) => p.cacheKey),
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          sceneMaterials: materials.size,
        };
      },
    };
    return () => {
      delete window.__configuratorDebug;
    };
  }, [store, gl, scene, camera]);

  return null;
}
