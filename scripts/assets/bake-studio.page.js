// In-page half of scripts/assets/bake-studio.ts (plain JS: tsx's helpers must not leak into the page).
// Runs the real buildStudioEnvironment on the GPU and returns the PMREM cube as RGBA16F per level.
export async function bake() {
  const THREE = await import('three');
  const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js');
  const { buildStudioEnvironment } = await import('/studio.js');

  const renderer = new THREE.WebGLRenderer();
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('EXT_color_buffer_float missing');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const rendererName = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));

  const hdr = await new HDRLoader().loadAsync('/studio.hdr');
  const target = buildStudioEnvironment(renderer, hdr);
  const size = target.width;
  const levelCount = target.texture.mipmaps.length;
  const fbs = renderer.properties.get(target).__webglFramebuffer;

  // Mirror in X: new +X = old -X, new -X = old +X; every face flipped horizontally.
  const SOURCE_FACE = [1, 0, 2, 3, 4, 5];
  const levels = [];
  for (let level = 0; level < levelCount; level++) {
    const s = size >> level;
    const out = new Uint16Array(6 * s * s * 4);
    const px = new Float32Array(s * s * 4);
    for (let face = 0; face < 6; face++) {
      const fb = fbs[SOURCE_FACE[face]][level];
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.readPixels(0, 0, s, s, gl.RGBA, gl.FLOAT, px);
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const i = (y * s + (s - 1 - x)) * 4;
          const o = (face * s * s + y * s + x) * 4;
          out[o] = THREE.DataUtils.toHalfFloat(px[i]);
          out[o + 1] = THREE.DataUtils.toHalfFloat(px[i + 1]);
          out[o + 2] = THREE.DataUtils.toHalfFloat(px[i + 2]);
          out[o + 3] = 0x3c00; // 1.0
        }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let bin = '';
    const bytes = new Uint8Array(out.buffer);
    for (let i = 0; i < bytes.length; i += 0x8000)
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    levels.push(btoa(bin));
  }
  return { size, levels, renderer: rendererName };
}
