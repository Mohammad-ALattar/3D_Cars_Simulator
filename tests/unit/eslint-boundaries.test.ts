import { join } from 'node:path';

import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * The feature-boundary rule in eslint.config.mjs (docs/ENGINEERING.md §1): outside a feature, only
 * its root files may be imported. Linted as virtual files at real paths, with the real config.
 */
const ROOT = join(__dirname, '..', '..');
let eslint: ESLint;

beforeAll(async () => {
  eslint = new ESLint({ cwd: ROOT });
  // The first lint loads the TypeScript parser and the full config (~20 s on a cold machine).
  await eslint.lintText('export {};\n', { filePath: join(ROOT, 'src/lib/virtual-warmup.ts') });
}, 120_000);

async function restrictedImports(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath: join(ROOT, filePath) });
  return (result?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports');
}

describe('feature boundaries', () => {
  it('blocks a deep import from another feature', async () => {
    const errors = await restrictedImports(
      'src/features/marketing/virtual.ts',
      "import { cameraPreset } from '@/features/configurator/engine/params';\nexport const x = cameraPreset;\n",
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/root files/);
  });

  it('blocks a deep import from app code and lib', async () => {
    for (const file of ['src/app/virtual-page.tsx', 'src/lib/virtual.ts']) {
      const errors = await restrictedImports(
        file,
        "import { Poster } from '@/features/configurator/ui/Poster';\nexport const x = Poster;\n",
      );
      expect(errors, file).toHaveLength(1);
    }
  });

  it('allows root entries from outside and anything inside the feature', async () => {
    expect(
      await restrictedImports(
        'src/app/virtual-page.tsx',
        "import { cameraPreset } from '@/features/configurator';\nimport Viewer from '@/features/configurator/viewer';\nexport const x = [cameraPreset, Viewer];\n",
      ),
    ).toEqual([]);
    expect(
      await restrictedImports(
        'src/features/configurator/virtual.ts',
        "import { cameraPreset } from '@/features/configurator/engine/params';\nexport const x = cameraPreset;\n",
      ),
    ).toEqual([]);
  });

  it('treats a folder without its own files as a namespace of features', async () => {
    // dashboard/leads and dashboard/settings are features: their root files are public.
    expect(
      await restrictedImports(
        'src/app/virtual-page.tsx',
        "import { formatDateTime } from '@/features/dashboard/leads/format';\nexport const x = formatDateTime;\n",
      ),
    ).toEqual([]);
  });

  it('keeps the @better-auth/core restriction everywhere else', async () => {
    const errors = await restrictedImports(
      'src/features/site/virtual.ts',
      "import * as core from '@better-auth/core';\nexport const x = core;\n",
    );
    expect(errors).toHaveLength(1);
  });
});
