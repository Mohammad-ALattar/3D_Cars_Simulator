import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * The offscreen snapshot (src/features/configurator/engine/snapshot.ts) flags its render target as
 * an XR target so three.js renders it exactly like the screen: renderer tone mapping and the
 * target's colour space, i.e. the same shader programs (no recompiles) and a display-ready image.
 * If a three.js upgrade changes that rule, this fails before the snapshot silently changes.
 */
const require = createRequire(import.meta.url);
// The package root: its main entry is build/three.cjs (package.json is not exported).
const threeRoot = dirname(dirname(require.resolve('three')));
const programs = readFileSync(
  join(threeRoot, 'src/renderers/webgl/WebGLPrograms.js'),
  'utf8',
).replace(/\s+/g, ' ');

describe('three.js renders an XR-flagged target like the screen', () => {
  it('tone mapping', () => {
    expect(programs).toContain(
      'if ( currentRenderTarget === null || currentRenderTarget.isXRRenderTarget === true ) { toneMapping = renderer.toneMapping;',
    );
  });

  it('output colour space: the target texture’s', () => {
    expect(programs).toContain(
      'outputColorSpace: ( currentRenderTarget === null ) ? renderer.outputColorSpace : ( currentRenderTarget.isXRRenderTarget === true ? currentRenderTarget.texture.colorSpace',
    );
  });
});
