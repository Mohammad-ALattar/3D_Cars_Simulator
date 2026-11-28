import { type WebGLRenderer } from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

/**
 * One KTX2 loader for the page (it owns transcoder workers). The Basis transcoder is self-hosted
 * under /basis/ (copied from three by `pnpm assets:build`; no external CDN, PLAN §6.4).
 */
export const BASIS_TRANSCODER_PATH = '/basis/';

let loader: KTX2Loader | null = null;

export function getKTX2Loader(gl: WebGLRenderer): KTX2Loader {
  loader ??= new KTX2Loader().setTranscoderPath(BASIS_TRANSCODER_PATH).detectSupport(gl);
  return loader;
}
