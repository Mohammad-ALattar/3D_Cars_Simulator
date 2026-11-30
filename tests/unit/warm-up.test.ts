import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Texture,
  type WebGLRenderer,
} from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareModel } from '@/features/configurator/engine/warm-up';

/**
 * prepareModel runs before the car joins the scene and is cancelled when VehicleModel unmounts
 * (vehicle switch). The clock advances 20 ms per read, so every job fills a 16 ms slice and the
 * function yields (and checks for cancellation) between any two jobs.
 */
const MESHES = 6;

function model() {
  const root = new Group();
  const textures: Texture[] = [];
  for (let i = 0; i < MESHES; i++) {
    const map = new Texture();
    textures.push(map);
    root.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map })));
  }
  return { root, textures };
}

function fakeRenderer({ withInternals = true } = {}) {
  const calls = { compile: 0, reflect: 0, upload: 0 };
  const gpuDone: (() => void)[] = [];
  const program = {
    getUniforms() {
      calls.reflect++;
    },
    getAttributes() {},
  };
  const gl = {
    compileAsync: () => {
      calls.compile++;
      return new Promise<void>((resolve) => gpuDone.push(resolve));
    },
    initTexture: () => {
      calls.upload++;
    },
    ...(withInternals ? { properties: { get: () => ({ currentProgram: program }) } } : {}),
  } as unknown as WebGLRenderer;
  /** Lets the "GPU" finish every compile issued so far. */
  const finishGpu = () => gpuDone.splice(0).forEach((resolve) => resolve());
  return { gl, calls, finishGpu };
}

const camera = new PerspectiveCamera();
const scene = new Scene();

/** Runs prepareModel, finishing GPU compiles as they are issued (the GPU is never the blocker). */
async function run(gl: WebGLRenderer, finishGpu: () => void, isCancelled: () => boolean) {
  const result = prepareModel(gl, model().root, camera, scene, isCancelled);
  const pump = setInterval(finishGpu, 1);
  try {
    return await result;
  } finally {
    clearInterval(pump);
  }
}

describe('prepareModel', () => {
  let now = 0;
  beforeEach(() => {
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 20));
  });
  afterEach(() => vi.restoreAllMocks());

  it('compiles every mesh, reflects every program and uploads every texture once', async () => {
    const { gl, calls, finishGpu } = fakeRenderer();
    expect(await run(gl, finishGpu, () => false)).toBe(true);
    expect(calls).toEqual({ compile: MESHES, reflect: MESHES, upload: MESHES });
  });

  it('cancelled while slicing the compile step: no further compiles, no reveal work', async () => {
    const { gl, calls, finishGpu } = fakeRenderer();
    // The vehicle is switched after the 2nd mesh's compile was issued.
    expect(await run(gl, finishGpu, () => calls.compile >= 2)).toBe(false);
    expect(calls).toEqual({ compile: 2, reflect: 0, upload: 0 });
  });

  it('cancelled while the GPU compiles: resolves false once the compiles land, no reveal work', async () => {
    const { gl, calls, finishGpu } = fakeRenderer();
    let cancelled = false;
    const result = prepareModel(gl, model().root, camera, scene, () => cancelled);
    await vi.waitFor(() => expect(calls.compile).toBe(MESHES));
    cancelled = true;
    finishGpu();
    expect(await result).toBe(false);
    expect(calls).toEqual({ compile: MESHES, reflect: 0, upload: 0 });
  });

  it('cancelled during reflection and uploads: stops within one slice', async () => {
    const { gl, calls, finishGpu } = fakeRenderer();
    expect(await run(gl, finishGpu, () => calls.reflect >= 3)).toBe(false);
    expect(calls).toEqual({ compile: MESHES, reflect: 3, upload: 0 });
  });

  it('without the three internals it uses (renamed in an upgrade), it still prepares the model', async () => {
    const { gl, calls, finishGpu } = fakeRenderer({ withInternals: false });
    expect(await run(gl, finishGpu, () => false)).toBe(true);
    expect(calls).toEqual({ compile: MESHES, reflect: 0, upload: MESHES });
  });
});
