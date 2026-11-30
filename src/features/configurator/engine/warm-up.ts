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

interface ProgramLike {
  getUniforms(): unknown;
  getAttributes(): unknown;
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
 *    which otherwise runs lazily inside the first render.
 * 3. Per texture, the GPU upload (`renderer.initTexture`).
 * Returns false if cancelled.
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
      ...[...materials].map((m) => () => {
        const program = (gl.properties.get(m) as { currentProgram?: ProgramLike }).currentProgram;
        program?.getUniforms();
        program?.getAttributes();
      }),
      ...[...textures].map((t) => () => gl.initTexture(t)),
    ],
    isCancelled,
  );
}
