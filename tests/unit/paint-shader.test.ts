import { createHash } from 'node:crypto';

import { ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';

import { createPaintMaterial } from '@/features/configurator/engine/materials';
import { createHeroPaintExtension } from '@/features/marketing/hero/paint-fx';

/**
 * The configurator's paint program must stay byte-identical to Phase 2 (7e1d7e5): marketing-hero
 * effects are only added through an explicit shader extension (HERO_FX), never on this path.
 *
 * sha256 of the patched vertex + fragment source, recorded on the Phase 2 engine with three
 * 0.187.0. A three.js upgrade changes ShaderLib and therefore this hash: re-record it then (and
 * only then), after checking the diff of materials.ts is empty for the configurator path.
 */
const PHASE_2_SOURCE_SHA256 = '11f4883e1f94ab3a3d3fc154dc6976608282060293e1d1385778b2003aefd0db';
const FORWARD = [1, 0, 0] as const;

function compiledSource(material: ReturnType<typeof createPaintMaterial>['material']) {
  const shader = {
    uniforms: {},
    vertexShader: ShaderLib.physical.vertexShader,
    fragmentShader: ShaderLib.physical.fragmentShader,
  } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  return {
    source: `${shader.vertexShader}\n//--\n${shader.fragmentShader}`,
    uniforms: Object.keys(shader.uniforms).sort(),
  };
}

describe('configurator paint shader (Phase 2 isolation)', () => {
  it('has the Phase 2 source, uniforms, cache key and no defines', () => {
    const { material } = createPaintMaterial(FORWARD);
    const { source, uniforms } = compiledSource(material);
    const hash = createHash('sha256').update(source).digest('hex');
    expect(hash).toBe(PHASE_2_SOURCE_SHA256);
    expect(source).not.toContain('HERO_FX');
    expect(uniforms).toEqual(['uPpfForward', 'uPpfFrom', 'uPpfMatte', 'uWorldToModel']);
    expect(material.customProgramCacheKey()).toBe('paint-ppf-v5');
    expect(Object.keys(material.defines ?? {})).not.toContain('HERO_FX');
  });

  it('the hero variant is a separate program with its code behind HERO_FX', () => {
    const { extension } = createHeroPaintExtension();
    const { material } = createPaintMaterial(FORWARD, extension);
    const { source, uniforms } = compiledSource(material);
    expect(material.customProgramCacheKey()).toBe('paint-ppf-v5+hero-fx-v1');
    expect(material.defines).toMatchObject({ HERO_FX: '' });
    expect(uniforms).toEqual(expect.arrayContaining(['uWipeAt', 'uBandAt', 'uRegionGlow']));
    // Every hero line sits inside an #ifdef HERO_FX block.
    const blocks = source.split('#ifdef HERO_FX').slice(1);
    expect(blocks).toHaveLength(3);
    for (const b of blocks) expect(b.indexOf('#endif')).toBeGreaterThan(0);
    // The base injection is untouched: removing the hero blocks gives the configurator source back.
    const stripped = source.replace(/\n#ifdef HERO_FX[\s\S]*?\n#endif/g, '');
    const base = compiledSource(createPaintMaterial(FORWARD).material).source;
    expect(stripped).toBe(base);
  });
});
