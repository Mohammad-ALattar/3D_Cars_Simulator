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

import { PPF_NONE, type TintParams } from './params';

/**
 * Materials are created ONCE per mounted vehicle (PLAN §6.4). Option changes only write uniforms /
 * colours and call invalidate(); nothing here allocates per change.
 */

// ─── Paint + region-based PPF ────────────────────────────────────────────────────

export interface PaintMaterial {
  material: MeshPhysicalMaterial;
  setColor(hex: string): void;
  /** Object-space plane along `forward`; see params.ppfPlane. */
  setPpf(plane: number, finish: PpfFinish): void;
  /** Root (model) world matrix, so the clip plane is evaluated in model space. */
  setModelMatrix(rootMatrixWorld: Matrix4): void;
  dispose(): void;
}

export function createPaintMaterial(forward: readonly [number, number, number]): PaintMaterial {
  const material = new MeshPhysicalMaterial({
    color: new Color('#ffffff'),
    // Solid (non-metallic) paint under a clearcoat: the swatch hex stays recognisable.
    metalness: 0.15,
    roughness: 0.38,
    // Softer coat: at full strength the studio walls' grazing reflections swamp dark colours.
    clearcoat: 0.5,
    clearcoatRoughness: 0.1,
  });
  const uniforms = {
    uPpfForward: { value: new Vector3(...forward) },
    uPpfFrom: { value: PPF_NONE },
    uPpfMatte: { value: 0 },
    uWorldToModel: { value: new Matrix4() },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 uWorldToModel;\nvarying vec3 vModelPos;',
      )
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvModelPos = (uWorldToModel * modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uPpfForward;\nuniform float uPpfFrom;\nuniform float uPpfMatte;\nvarying vec3 vModelPos;\nfloat ppfMask;',
      )
      // Decide coverage once, before roughness/clearcoat are read.
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n' +
          'ppfMask = step(uPpfFrom, dot(vModelPos, uPpfForward));\n' +
          // Matte film: diffuse, satin surface. Gloss film: indistinguishable from good clearcoat.
          'roughnessFactor = mix(roughnessFactor, 0.62, ppfMask * uPpfMatte);',
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n' +
          '#ifdef USE_CLEARCOAT\n material.clearcoat *= 1.0 - ppfMask * uPpfMatte;\n#endif',
      );
  };
  // One program for every paint material instance (the injected code is constant).
  material.customProgramCacheKey = () => 'paint-ppf-v1';

  return {
    material,
    setColor: (hex) => material.color.set(hex),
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
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);
  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = uF0 + (1.0 - uF0) * pow(1.0 - NoV, 5.0);
  vec3 reflection = textureLod(envMap, reflect(-V, N), 0.0).rgb * uEnvIntensity;
  vec3 color = mix(uTint, reflection, fresnel);
  gl_FragColor = vec4(color, clamp(max(uOpacity, fresnel), 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface TintMaterial {
  material: ShaderMaterial;
  set(params: TintParams): void;
  dispose(): void;
}

/**
 * `envMap` must be a PMREM cube (r187+: PMREMGenerator output, a mipmapped CubeTexture). The material
 * samples its sharpest level for a crisp glass reflection.
 */
export function createTintMaterial(envMap: Texture | CubeTexture, envIntensity = 1): TintMaterial {
  const uniforms = {
    envMap: { value: envMap },
    uEnvIntensity: { value: envIntensity },
    uTint: { value: new Color(0, 0, 0) },
    uF0: { value: 0.04 },
    uOpacity: { value: 0.1 },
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
    dispose: () => material.dispose(),
  };
}
