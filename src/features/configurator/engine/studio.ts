import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  WebGLCubeRenderTarget,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';

/**
 * "Night studio" environment (PLAN §7): the HDR as a dim ambient base plus a rig of softbox strips,
 * baked ONCE into a single PMREM. It lights every built-in material (scene.environment) and is the
 * reflection source of the glass tint shader, so paint and glass reflect the same studio.
 *
 * The bake runs at BUILD time (`pnpm assets:bake-env` → public/env/studio.v{n}.ktx2); the browser only
 * loads the result (use-studio-environment.ts). After changing anything here, re-bake, bump the
 * version in the file name, and re-check the paint strip.
 *
 * The strips are what give dark gloss paint its form: long highlight lines along hood, roof, doors
 * and rockers. Car space: Y up, car centred at the origin, ~5 m long along Z.
 */
/**
 * Renderer exposure for the studio. Calibrated with the dev paint strip (/dev/paint-strip) so a gloss
 * card facing the camera renders as its catalogue swatch hex.
 */
export const STUDIO_EXPOSURE = 1.2;

export interface Softbox {
  /** Centre position (m). */
  position: [number, number, number];
  /** Width, height (m) of the emitting rectangle. */
  size: [number, number];
  /** Euler rotation (rad). Planes face +Z before rotation. */
  rotation: [number, number, number];
  /** Linear radiance multiplier. */
  intensity: number;
}

export const STUDIO = {
  /** HDR contribution: a little real-room variation; it is cool-tinted, so kept low. */
  hdrIntensity: 0.15,
  /** Neutral grey dome: colour-neutral ambient fill so swatch colours aren't shifted blue. */
  domeIntensity: 0.3,
  hdrRotationY: Math.PI / 2,
  probeHeight: 0.8,
  softboxes: [
    // Overhead: three long strips along the car → highlight lines down the hood and roof.
    { position: [-1.1, 4.5, 0], size: [0.5, 9], rotation: [Math.PI / 2, 0, 0], intensity: 5 },
    { position: [0, 4.6, 0], size: [0.7, 9], rotation: [Math.PI / 2, 0, 0], intensity: 6 },
    { position: [1.1, 4.5, 0], size: [0.5, 9], rotation: [Math.PI / 2, 0, 0], intensity: 5 },
    // Sides: long horizontal strips at shoulder height → a crisp line along doors and fenders.
    { position: [-5, 1.9, 0], size: [10, 0.45], rotation: [0, Math.PI / 2, 0], intensity: 4 },
    { position: [5, 1.9, 0], size: [10, 0.45], rotation: [0, -Math.PI / 2, 0], intensity: 4 },
    // Low side strips → separate the rockers from the floor.
    { position: [-5, 0.35, 0], size: [10, 0.25], rotation: [0, Math.PI / 2, 0], intensity: 1.5 },
    { position: [5, 0.35, 0], size: [10, 0.25], rotation: [0, -Math.PI / 2, 0], intensity: 1.5 },
    // Front / rear panels → definition on bumpers and lamp housings.
    { position: [0, 1.6, -6.5], size: [3.5, 1.4], rotation: [0, 0, 0], intensity: 1.5 },
    { position: [0, 1.6, 6.5], size: [3.5, 1.4], rotation: [0, Math.PI, 0], intensity: 1.5 },
  ] satisfies Softbox[],
};

export function buildStudioEnvironment(gl: WebGLRenderer, hdr: Texture): WebGLRenderTarget {
  // Convert the equirect HDR to a cube first: an equirect background would otherwise be converted
  // lazily *during* the cube capture below (a nested render-target switch that yields a black bake).
  const hdrCube = new WebGLCubeRenderTarget(512, {
    type: HalfFloatType,
  }).fromEquirectangularTexture(gl, hdr);

  const studio = new Scene();
  studio.background = hdrCube.texture;
  studio.backgroundIntensity = STUDIO.hdrIntensity;
  studio.backgroundRotation.set(0, STUDIO.hdrRotationY, 0);

  const dome = new Mesh(
    new SphereGeometry(20, 32, 16),
    new MeshBasicMaterial({
      color: new Color(1, 1, 1).multiplyScalar(STUDIO.domeIntensity),
      side: BackSide,
      transparent: true,
      opacity: 1,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  studio.add(dome);

  const geometry = new PlaneGeometry(1, 1);
  const materials: MeshBasicMaterial[] = [];
  for (const box of STUDIO.softboxes) {
    const material = new MeshBasicMaterial({
      color: new Color(1, 1, 1).multiplyScalar(box.intensity),
      side: DoubleSide,
      toneMapped: false,
    });
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(box.position[0], box.position[1] - STUDIO.probeHeight, box.position[2]);
    mesh.rotation.set(...box.rotation);
    mesh.scale.set(box.size[0], box.size[1], 1);
    studio.add(mesh);
  }

  // fromScene renders the studio from the probe into its own cube source and filters it into a PMREM.
  const generator = new PMREMGenerator(gl);
  const pmrem = generator.fromScene(studio, 0, 0.05, 50, { size: 256 });
  generator.dispose();
  hdrCube.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  geometry.dispose();
  for (const m of materials) m.dispose();
  return pmrem;
}
