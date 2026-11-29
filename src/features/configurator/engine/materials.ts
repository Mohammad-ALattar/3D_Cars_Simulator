import {
  Color,
  DoubleSide,
  Matrix4,
  MeshPhysicalMaterial,
  ShaderMaterial,
  Vector3,
  type CubeTexture,
  type Texture,
} from 'three';

import { type PpfFinish } from '@/config/domain';

import { INERT, PPF_MATTE, PPF_NONE, type PaintParams, type TintParams } from './params';

/**
 * Materials are created ONCE per mounted vehicle (PLAN §6.4). Option changes only write uniforms /
 * colours and call invalidate(); nothing here allocates per change.
 */

// ─── Paint + region-based PPF ────────────────────────────────────────────────────

export interface PaintMaterial {
  material: MeshPhysicalMaterial;
  /** Colour + finish (docs/CATALOG.md §1). Property writes only: never recompiles. */
  setPaint(hex: string, finish: PaintParams): void;
  /** Object-space plane along `forward`; see params.ppfPlane. */
  setPpf(plane: number, finish: PpfFinish): void;
  /** Root (model) world matrix, so the clip plane is evaluated in model space. */
  setModelMatrix(rootMatrixWorld: Matrix4): void;
  dispose(): void;
}

const WHITE = new Color(1, 1, 1);

/**
 * Extra shader code layered on top of the paint program, for the marketing hero only (Phase 3).
 * The configurator never passes one, so its program stays exactly the Phase 2 one
 * (tests/unit/paint-shader.test.ts). An extension compiles to its own program: its `defines` and
 * cache key keep it apart from the configurator's.
 */
export interface PaintShaderExtension {
  /** Suffix of the program cache key. */
  key: string;
  /** Compile-time defines (e.g. HERO_FX) the extension's code is wrapped in. */
  defines: Record<string, string>;
  /** Uniforms owned (and updated) by the extension. */
  uniforms: Record<string, { value: unknown }>;
  /** Runs after the base injection; may use `vModelPos`, `uPpfForward` and `uPpfFrom`. */
  patch(shader: { vertexShader: string; fragmentShader: string }): void;
}

export function createPaintMaterial(
  forward: readonly [number, number, number],
  extension?: PaintShaderExtension,
): PaintMaterial {
  const material = new MeshPhysicalMaterial({ color: new Color('#ffffff') });
  const uniforms = {
    uPpfForward: { value: new Vector3(...forward) },
    uPpfFrom: { value: PPF_NONE },
    uPpfMatte: { value: 0 },
    uWorldToModel: { value: new Matrix4() },
  };
  const glsl = (...lines: string[]) => lines.join('\n');
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        glsl('#include <common>', 'uniform mat4 uWorldToModel;', 'varying vec3 vModelPos;'),
      )
      .replace(
        '#include <worldpos_vertex>',
        glsl(
          '#include <worldpos_vertex>',
          'vModelPos = (uWorldToModel * modelMatrix * vec4(transformed, 1.0)).xyz;',
        ),
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        glsl(
          '#include <common>',
          'uniform vec3 uPpfForward;',
          'uniform float uPpfFrom;',
          'uniform float uPpfMatte;',
          'varying vec3 vModelPos;',
          'float ppfMatte;',
        ),
      )
      // Coverage decided once, before roughness is read. Gloss film looks like the paint's own coat.
      .replace(
        '#include <roughnessmap_fragment>',
        glsl(
          '#include <roughnessmap_fragment>',
          'ppfMatte = step(uPpfFrom, dot(vModelPos, uPpfForward)) * uPpfMatte;',
          `roughnessFactor = mix(roughnessFactor, max(roughnessFactor, ${PPF_MATTE.roughness.toFixed(3)}), ppfMatte);`,
        ),
      )
      // Matte film lowers specular and sheen; it never brightens the colour.
      .replace(
        '#include <lights_physical_fragment>',
        glsl(
          '#include <lights_physical_fragment>',
          `float ppfSpec = mix(1.0, ${PPF_MATTE.specularIntensity.toFixed(3)}, ppfMatte);`,
          'material.specularColor *= ppfSpec;',
          // Re-blend so the metallic (flake) part of the specular survives under the film.
          'material.specularColorBlended = mix(material.specularColor, diffuseColor.rgb, metalnessFactor);',
          'material.specularF90 *= ppfSpec;',
          '#ifdef USE_CLEARCOAT',
          `  material.clearcoatRoughness = mix(material.clearcoatRoughness, max(material.clearcoatRoughness, ${PPF_MATTE.clearcoatRoughness.toFixed(3)}), ppfMatte);`,
          `  material.clearcoat *= mix(1.0, ${PPF_MATTE.clearcoat.toFixed(3)}, ppfMatte);`,
          '#endif',
          '#ifdef USE_SHEEN',
          `  material.sheenColor *= mix(1.0, ${PPF_MATTE.sheen.toFixed(3)}, ppfMatte);`,
          '#endif',
        ),
      );
    if (extension) {
      Object.assign(shader.uniforms, extension.uniforms);
      extension.patch(shader);
    }
  };
  // One program for every paint material instance (the injected code is constant).
  material.customProgramCacheKey = () => 'paint-ppf-v5';
  if (extension) {
    material.customProgramCacheKey = () => `paint-ppf-v5+${extension.key}`;
    Object.assign((material.defines ??= {}), extension.defines);
  }

  return {
    material,
    setPaint: (hex, f) => {
      material.color.set(hex);
      material.metalness = f.metalness;
      material.roughness = f.roughness;
      material.clearcoat = Math.max(f.clearcoat, INERT);
      material.clearcoatRoughness = f.clearcoatRoughness;
      material.specularIntensity = f.specularIntensity;
      material.specularColor.copy(WHITE).lerp(material.color, f.specularTint);
      material.sheen = Math.max(f.sheen, INERT);
      material.sheenRoughness = f.sheenRoughness;
      material.sheenColor.copy(material.color).lerp(WHITE, f.sheenLift);
    },
    setPpf: (plane, finish) => {
      uniforms.uPpfFrom.value = plane;
      uniforms.uPpfMatte.value = finish === 'matte' ? 1 : 0;
    },
    setModelMatrix: (m) => uniforms.uWorldToModel.value.copy(m).invert(),
    dispose: () => material.dispose(),
  };
}

// ─── Glass tint (one ShaderMaterial per glass zone) ──────────────────────────────

const TINT_VERTEX = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const TINT_FRAGMENT = /* glsl */ `
uniform samplerCube envMap;
uniform float uEnvIntensity;
uniform vec3 uTint;
uniform float uF0;
uniform float uOpacity;
uniform float uVisorFrom;
uniform float uVisorOpacity;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);
  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = uF0 + (1.0 - uF0) * pow(1.0 - NoV, 5.0);
  // The baked studio cube is stored mirrored in X (three flips X for non-render-target cubes in
  // its own materials; this shader samples directly, so it flips too). See bake-studio.ts.
  vec3 R = reflect(-V, N);
  vec3 reflection = textureLod(envMap, vec3(-R.x, R.yz), 0.0).rgb * uEnvIntensity;
  // Visor strip: darker top band of the windshield (off on other panes: uVisorFrom = 1e6).
  float opacity = max(uOpacity, step(uVisorFrom, vWorldPos.y) * uVisorOpacity);
  vec3 color = mix(uTint, reflection, fresnel);
  gl_FragColor = vec4(color, clamp(max(opacity, fresnel), 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface TintMaterial {
  material: ShaderMaterial;
  set(params: TintParams): void;
  /** World-space height above which the visor band starts; `null` = no visor. */
  setVisor(fromY: number | null, opacity: number): void;
  dispose(): void;
}

/**
 * `envMap` must be the baked studio PMREM cube (use-studio-environment.ts: stored mirrored in X). The material
 * samples its sharpest level for a crisp glass reflection.
 */
export function createTintMaterial(envMap: Texture | CubeTexture, envIntensity = 1): TintMaterial {
  const uniforms = {
    envMap: { value: envMap },
    uEnvIntensity: { value: envIntensity },
    uTint: { value: new Color(0, 0, 0) },
    uF0: { value: 0.04 },
    uOpacity: { value: 0.1 },
    uVisorFrom: { value: 1e6 },
    uVisorOpacity: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: TINT_VERTEX,
    fragmentShader: TINT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    // Glass is thin; one pass is enough and halves its draw calls.
    forceSinglePass: true,
  });
  return {
    material,
    set: ({ color, f0, opacity }) => {
      uniforms.uTint.value.setRGB(...color);
      uniforms.uF0.value = f0;
      uniforms.uOpacity.value = opacity;
    },
    setVisor: (fromY, opacity) => {
      uniforms.uVisorFrom.value = fromY ?? 1e6;
      uniforms.uVisorOpacity.value = opacity;
    },
    dispose: () => material.dispose(),
  };
}
