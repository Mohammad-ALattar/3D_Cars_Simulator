import { Color } from 'three';

import { type Configuration } from '@/config/domain';
import { type PaintShaderExtension } from '@/features/configurator/engine/materials';
import { PPF_NONE, ppfPlane } from '@/features/configurator/engine/params';

import { type HeroFx, type HeroModel } from './hero-store';

const glsl = (...lines: string[]) => lines.join('\n');

/**
 * Hero-only paint effects, compiled only into the hero's paint program (HERO_FX define, own
 * cache key). Positions are model-space distances along the vehicle's forward axis.
 * - Wipe: a hard nose-to-tail colour change (no colour midpoint) with a light band on its edge.
 * - Sheen: an accent band over the PPF region plus a faint region tint and a bright edge line.
 */
export function createHeroPaintExtension() {
  const uniforms = {
    uWipeAt: { value: PPF_NONE },
    uWipeColor: { value: new Color() },
    uBandAt: { value: PPF_NONE },
    uBandWidth: { value: 0.2 },
    uBandColor: { value: new Color() },
    uBandStrength: { value: 0 },
    uBandMask: { value: 0 },
    uRegionGlow: { value: 0 },
  };

  const extension: PaintShaderExtension = {
    key: 'hero-fx-v1',
    defines: { HERO_FX: '' },
    uniforms,
    patch(shader) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          glsl(
            '#include <common>',
            '#ifdef HERO_FX',
            'uniform float uWipeAt;',
            'uniform vec3 uWipeColor;',
            'uniform float uBandAt;',
            'uniform float uBandWidth;',
            'uniform vec3 uBandColor;',
            'uniform float uBandStrength;',
            'uniform float uBandMask;',
            'uniform float uRegionGlow;',
            '#endif',
          ),
        )
        .replace(
          '#include <color_fragment>',
          glsl(
            '#include <color_fragment>',
            '#ifdef HERO_FX',
            'float fxAlong = dot(vModelPos, uPpfForward);',
            'diffuseColor.rgb = mix(diffuseColor.rgb, uWipeColor, step(uWipeAt, fxAlong));',
            '#endif',
          ),
        )
        .replace(
          '#include <emissivemap_fragment>',
          glsl(
            '#include <emissivemap_fragment>',
            '#ifdef HERO_FX',
            'float fxInPpf = step(uPpfFrom, fxAlong);',
            // Squared distances (GLSL pow() is undefined for a negative base).
            'float fxB = (fxAlong - uBandAt) / uBandWidth;',
            'float fxBand = exp(-fxB * fxB) * uBandStrength * mix(1.0, fxInPpf, uBandMask);',
            'float fxE = (fxAlong - uPpfFrom) / 0.025;',
            'float fxEdge = exp(-fxE * fxE);',
            'totalEmissiveRadiance += uBandColor * (fxBand + uRegionGlow * (0.1 * fxInPpf + 1.6 * fxEdge));',
            '#endif',
          ),
        );
    },
  };

  /** Writes the effect uniforms for the current hero state (no allocation). */
  function apply(fx: HeroFx, model: HeroModel | null, config: Configuration) {
    if (!model || (!fx.wipe && !fx.sheen)) {
      uniforms.uWipeAt.value = PPF_NONE;
      uniforms.uBandStrength.value = 0;
      uniforms.uRegionGlow.value = 0;
      return;
    }
    const [rear, front] = model.along;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const wipeAt = fx.wipe ? lerp(front + 0.05, rear - 0.05, fx.wipe.t) : PPF_NONE;
    uniforms.uWipeAt.value = wipeAt;
    uniforms.uWipeColor.value.set(fx.wipe?.hex ?? '#ffffff');
    if (fx.sheen) {
      const edge = Math.max(rear, ppfPlane(model.vehicle, config.ppf.package));
      uniforms.uBandAt.value = lerp(front + 0.15, edge - 0.15, fx.sheen.t);
      uniforms.uBandWidth.value = 0.16;
      uniforms.uBandColor.value.set(fx.sheen.hex);
      uniforms.uBandStrength.value = fx.sheen.t > 0 && fx.sheen.t < 1 ? 1.6 : 0;
      uniforms.uBandMask.value = 1;
      uniforms.uRegionGlow.value = fx.sheen.glow;
      return;
    }
    const t = fx.wipe?.t ?? 0;
    uniforms.uBandAt.value = wipeAt;
    uniforms.uBandWidth.value = 0.1;
    uniforms.uBandColor.value.set('#ffffff');
    uniforms.uBandStrength.value = t > 0 && t < 1 ? 1.4 : 0;
    uniforms.uBandMask.value = 0;
    uniforms.uRegionGlow.value = 0;
  }

  return { extension, apply };
}

export type HeroPaintExtension = ReturnType<typeof createHeroPaintExtension>;
