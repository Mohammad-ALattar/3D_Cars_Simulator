import {
  type Camera,
  type Material,
  type Mesh,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';

/** Longest slice of preparation work per task (ms): with one job on top, well under 50 ms. */
const SLICE_MS = 16;

/**
 * three internals used for step 2 (not public API, three 0.187): `renderer.properties` (typed, but
 * documented as internal), the `currentProgram` entry it keeps per material (untyped), and
 * WebGLProgram's lazy `getUniforms()` / `getAttributes()`. All optional here: if a three upgrade
 * renames or removes any of them, step 2 is skipped and that work moves back into the first
 * render (a longer reveal frame), instead of failing the preparation and never showing the car.
 */
interface ProgramLike {
  getUniforms?: () => unknown;
  getAttributes?: () => unknown;
}

function reflectProgram(gl: WebGLRenderer, material: Material) {
  const properties = (gl as { properties?: { get?: (o: unknown) => unknown } }).properties;
  if (typeof properties?.get !== 'function') return;
  const program = (properties.get(material) as { currentProgram?: ProgramLike } | undefined)
    ?.currentProgram;
  if (typeof program?.getUniforms === 'function') program.getUniforms();
  if (typeof program?.getAttributes === 'function') program.getAttributes();
}

/**
 * Yields to the event loop (input, paint, other tasks) via a MessageChannel post. Not
 * setTimeout(0): nested timers are clamped to >= 4 ms, which delayed the reveal by ~0.1 s over a
 * few dozen yields. Not scheduler.yield(): its prioritized continuation measured worse here.
 */
const yieldToMain = (): Promise<void> =>
  new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });

/** Runs jobs in time slices of SLICE_MS, yielding between them. False if cancelled. */
async function runSliced(jobs: (() => void)[], isCancelled: () => boolean): Promise<boolean> {
  let sliceStart = performance.now();
  for (const job of jobs) {
    if (performance.now() - sliceStart > SLICE_MS) {
      await yieldToMain();
      if (isCancelled()) return false;
      sliceStart = performance.now();
    }
    job();
  }
  return !isCancelled();
}

/**
 * Prepares a model for its first frame without long tasks (PLAN §11: no task > 100 ms):
 * 1. Shaders: `compileAsync` per mesh, time-sliced. Its synchronous part (building each program's
 *    source and parameters) cost ~200 ms at 4x CPU as one call over the whole model; per mesh it
 *    is at most a program or two per slice (programs are cached, so later meshes are cheap). The
 *    GPU compile itself runs in parallel (KHR_parallel_shader_compile) while this awaits.
 * 2. Per program, three's uniform and attribute reflection (getActiveUniform for every uniform),
 *    which otherwise runs lazily inside the first render. Uses three internals (reflectProgram),
 *    skipped if they change.
 * 3. Per texture, the GPU upload (`renderer.initTexture`).
 * Returns false if cancelled (VehicleModel unmounted: vehicle switch): the flag is checked after
 * every yield and after the GPU compile, so at most one slice of work runs after cancellation.
 * compileAsync calls already issued still finish; their programs stay in three's cache.
 */
export async function prepareModel(
  gl: WebGLRenderer,
  root: Object3D,
  camera: Camera,
  scene: Scene,
  isCancelled: () => boolean,
): Promise<boolean> {
  const meshes: Mesh[] = [];
  const materials = new Set<Material>();
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    meshes.push(mesh);
    (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) =>
      materials.add(m),
    );
  });

  const compiled: Promise<unknown>[] = [];
  const compiling = await runSliced(
    meshes.map((mesh) => () => compiled.push(gl.compileAsync(mesh, camera, scene))),
    isCancelled,
  );
  if (!compiling) return false;
  await Promise.all(compiled);
  if (isCancelled()) return false;

  const textures = new Set<Texture>();
  for (const m of materials)
    for (const value of Object.values(m))
      if ((value as Texture | null)?.isTexture) textures.add(value as Texture);

  return runSliced(
    [
      ...[...materials].map((m) => () => reflectProgram(gl, m)),
      ...[...textures].map((t) => () => gl.initTexture(t)),
    ],
    isCancelled,
  );
}
