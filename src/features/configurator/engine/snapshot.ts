import {
  PerspectiveCamera,
  SRGBColorSpace,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from 'three';

import { SNAPSHOT_HEIGHT, SNAPSHOT_WIDTH } from '@/lib/shares/rules';

import { CAMERA_FOV, cameraPreset, type Bounds } from './params';

/**
 * Offscreen snapshot of the current build (PLAN D15): 1200x630 WebP from the "overview" (front
 * three-quarter) camera. The visible canvas, its camera and its size are never touched: the scene is
 * rendered by a separate camera into an offscreen render target and read back, so nothing flickers.
 *
 * `isXRRenderTarget`: three.js renders a plain render target without tone mapping and in linear
 * colour, which needs a second set of shader programs (each material recompiles) and gives a
 * different image. WebXR's targets are rendered exactly like the screen (renderer tone mapping,
 * the target's colour space). Flagging our target the same way reuses the screen's programs and
 * gives display-ready sRGB bytes. tests/unit/snapshot-three.test.ts pins this in three's source.
 */
export const SNAPSHOT_QUALITY = 0.85;

export function createSnapshotCamera() {
  return new PerspectiveCamera(CAMERA_FOV, SNAPSHOT_WIDTH / SNAPSHOT_HEIGHT, 0.1, 100);
}

/** Renders the snapshot into RGBA bytes (top row first). */
export function renderSnapshotPixels(
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  bounds: Bounds,
  forward: readonly [number, number, number],
): Uint8ClampedArray<ArrayBuffer> {
  const { position, target } = cameraPreset(
    'overview',
    bounds,
    forward,
    SNAPSHOT_WIDTH / SNAPSHOT_HEIGHT,
  );
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();

  const rt = new WebGLRenderTarget(SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT, { samples: 4 });
  (rt as WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  const bottomUp = new Uint8Array(SNAPSHOT_WIDTH * SNAPSHOT_HEIGHT * 4);
  const previous = gl.getRenderTarget();
  try {
    // Allocated with a linear (RGBA8) texture, then marked sRGB: the shaders encode sRGB like on
    // screen and the bytes are stored as written. Allocated as sRGB, the GPU would encode them a
    // second time (a washed-out image), and the MSAA resolve (RGBA8 → sRGB) fails (an empty one).
    gl.setRenderTarget(rt);
    rt.texture.colorSpace = SRGBColorSpace;
    gl.render(scene, camera);
    gl.readRenderTargetPixels(rt, 0, 0, SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT, bottomUp);
  } finally {
    gl.setRenderTarget(previous);
    rt.dispose();
  }
  // WebGL rows start at the bottom.
  const row = SNAPSHOT_WIDTH * 4;
  const pixels = new Uint8ClampedArray(bottomUp.length);
  for (let y = 0; y < SNAPSHOT_HEIGHT; y++) {
    pixels.set(bottomUp.subarray(y * row, (y + 1) * row), (SNAPSHOT_HEIGHT - 1 - y) * row);
  }
  return pixels;
}

/**
 * RGBA → WebP. Null when the browser can't encode WebP (it would silently hand back a PNG): the
 * design is then shared without a snapshot, and its page shows the vehicle poster.
 */
export async function encodeWebp(pixels: Uint8ClampedArray<ArrayBuffer>): Promise<Blob | null> {
  const image = new ImageData(pixels, SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT);
  let blob: Blob | null;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(SNAPSHOT_WIDTH, SNAPSHOT_HEIGHT);
    canvas.getContext('2d')?.putImageData(image, 0, 0);
    blob = await canvas
      .convertToBlob({ type: 'image/webp', quality: SNAPSHOT_QUALITY })
      .catch(() => null);
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = SNAPSHOT_WIDTH;
    canvas.height = SNAPSHOT_HEIGHT;
    canvas.getContext('2d')?.putImageData(image, 0, 0);
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', SNAPSHOT_QUALITY),
    );
  }
  return blob?.type === 'image/webp' ? blob : null;
}
