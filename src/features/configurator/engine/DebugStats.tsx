import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { type Material, type Mesh, type MeshBasicMaterial, type WebGLRenderTarget } from 'three';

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
  /**
   * Renders the visible frame and returns a hash of its pixels plus the canvas sizes (the snapshot
   * spec compares the frame before and after a capture).
   */
  visibleFrame(): { hash: number; css: [number, number]; buffer: [number, number] };
  /** Runs the offscreen snapshot; its blob's type and size, or null if none was produced. */
  capture(): Promise<{ type: string; size: number } | null>;
  /**
   * The baked contact shadow (drei ContactShadows' render target): which bake it is and how much
   * of it is covered, to check it was baked with the car on screen. Null if not mounted.
   */
  shadow(): {
    /** Render-target texture uuid: a new one per ContactShadows instance (i.e. per bake). */
    id: string;
    /** Texels with any shadow (alpha > 8 / 255). */
    covered: number;
    /** Sum of alpha over all texels, to detect a re-bake of the same instance. */
    checksum: number;
  } | null;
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
    const shadow: ConfiguratorDebug['shadow'] = () => {
      let target: WebGLRenderTarget | null = null;
      scene.traverse((o) => {
        const map = ((o as Mesh).material as MeshBasicMaterial | undefined)?.map;
        if (map?.isRenderTargetTexture && map.renderTarget) {
          target = map.renderTarget as WebGLRenderTarget;
        }
      });
      if (!target) return null;
      const rt: WebGLRenderTarget = target;
      const pixels = new Uint8Array(rt.width * rt.height * 4);
      gl.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, pixels);
      let covered = 0;
      let checksum = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        const alpha = pixels[i] ?? 0;
        if (alpha > 8) covered++;
        checksum += alpha;
      }
      return { id: rt.texture.uuid, covered, checksum };
    };
    const visibleFrame: ConfiguratorDebug['visibleFrame'] = () => {
      gl.render(scene, camera);
      const ctx = gl.getContext();
      const [w, h] = [ctx.drawingBufferWidth, ctx.drawingBufferHeight];
      const pixels = new Uint8Array(w * h * 4);
      // Same task as the render: the drawing buffer is still intact (no preserveDrawingBuffer).
      ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
      let hash = 2166136261;
      for (const byte of pixels) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
      const rect = gl.domElement.getBoundingClientRect();
      return { hash, css: [rect.width, rect.height], buffer: [w, h] };
    };
    window.__configuratorDebug = {
      store,
      shadow,
      visibleFrame,
      capture: async () => {
        const blob = await store.getState().captureSnapshot?.();
        return blob ? { type: blob.type, size: blob.size } : null;
      },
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
