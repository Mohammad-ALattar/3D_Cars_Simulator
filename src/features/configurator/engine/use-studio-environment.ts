import { useLoader, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo } from 'react';
import {
  CompressedCubeTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  RGBAFormat,
  type CompressedPixelFormat,
  type DataTexture,
  type Texture,
} from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

import { STUDIO_ENV_URL } from './asset-urls';

interface Level {
  data: Uint16Array;
  width: number;
  height: number;
}

/**
 * KTX2Loader returns an uncompressed cube as a flat DataTexture (each level = 6 faces back to back).
 * Rebuild it as a mipmapped cube three treats exactly like PMREMGenerator output (isPMREMTexture;
 * base size and max LOD come from image[0].mipmaps). The bake stores the cube mirrored in X, which
 * three undoes for non-render-target cubes, so materials see the original studio.
 */
export function pmremCubeFromKtx2(flat: DataTexture): CompressedCubeTexture {
  const levels = flat.mipmaps as unknown as Level[];
  const [base] = levels;
  if (!base) throw new Error('studio environment has no mip levels');
  const faces = [0, 1, 2, 3, 4, 5].map((face) => {
    const mipmaps = levels.map(({ data, width, height }) => {
      const n = width * height * 4;
      return { data: data.subarray(face * n, (face + 1) * n), width, height };
    });
    return { mipmaps, width: base.width, height: base.height };
  });
  // @types/three allows only compressed formats here; three's cube upload has a raw branch for
  // RGBAFormat (texImage2D per face and level), which is what this relies on.
  const cube = new CompressedCubeTexture(
    faces as unknown as ConstructorParameters<typeof CompressedCubeTexture>[0],
    RGBAFormat as unknown as CompressedPixelFormat,
    HalfFloatType,
  );
  cube.isPMREMTexture = true;
  cube.colorSpace = LinearSRGBColorSpace;
  cube.minFilter = LinearMipmapLinearFilter;
  cube.magFilter = LinearFilter;
  cube.generateMipmaps = false;
  cube.needsUpdate = true;
  return cube;
}

/**
 * Loads the pre-baked studio environment, installs it as scene.environment and returns it for the
 * glass tint shader (which flips X itself, see materials.ts). Suspends until loaded; the texture
 * lives for the page (shared cache), so it is not disposed on unmount.
 */
export function useStudioEnvironment(): Texture {
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  // Typed as CompressedTexture; for uncompressed vkFormats KTX2Loader returns a DataTexture. The
  // bake is raw RGBA16F + zstd, which KTX2Loader reads in JS without the Basis transcoder (no
  // transcoder path, nothing under /basis/); detectSupport() is still required before load().
  const flat = useLoader(KTX2Loader, STUDIO_ENV_URL, (loader) => {
    loader.detectSupport(gl);
  }) as unknown as DataTexture;
  const texture = useMemo(() => pmremCubeFromKtx2(flat), [flat]);

  useLayoutEffect(() => {
    const { scene, invalidate } = get();
    scene.environment = texture;
    invalidate();
    return () => {
      scene.environment = null;
    };
  }, [get, texture]);

  return texture;
}
