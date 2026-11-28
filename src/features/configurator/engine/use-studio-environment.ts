import { useEnvironment } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useState } from 'react';
import { type Texture } from 'three';

import { buildStudioEnvironment } from './studio';

const ENV_FILE = '/env/studio-1k.v1.hdr';

/**
 * Bakes the night-studio environment (studio.ts), installs it as scene.environment and returns it for
 * the glass tint shader. Creation and disposal live in the SAME effect: with useMemo + effect cleanup,
 * React StrictMode's mount → cleanup → mount would reinstall an already-disposed texture (black).
 * Returns `null` until the first bake.
 */
export function useStudioEnvironment(): Texture | null {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const hdr = useEnvironment({ files: ENV_FILE });
  const [texture, setTexture] = useState<Texture | null>(null);

  useLayoutEffect(() => {
    const target = buildStudioEnvironment(gl, hdr);
    const { scene, invalidate } = get();
    scene.environment = target.texture;
    // The bake depends on the renderer, which only exists after mount; state carries it to children.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTexture(target.texture);
    invalidate();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, hdr, get]);

  return texture;
}
