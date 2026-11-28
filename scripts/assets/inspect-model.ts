/**
 * Lists a source model's mesh names *after* the pipeline's split step (the names the registry
 * uses), grouped by material, with triangle counts. Registry members are marked.
 *
 *   pnpm assets:inspect suv
 */
import path from 'node:path';

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

import { VEHICLES } from '@/features/vehicles';
import { type VehicleId } from '@/config/domain';

import { registryNames } from './budget';
import { splitMultiPrimitiveMeshes } from './lib';

async function main() {
  const id = process.argv[2] as VehicleId | undefined;
  const vehicle = id ? VEHICLES[id] : undefined;
  if (!vehicle) {
    console.error(`Usage: pnpm assets:inspect <${Object.keys(VEHICLES).join('|')}>`);
    process.exitCode = 1;
    return;
  }
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .read(path.join(process.cwd(), vehicle.source));
  splitMultiPrimitiveMeshes(doc);
  const registry = new Set(registryNames(vehicle));
  const hidden = new Set(vehicle.hidden);
  const byMaterial = new Map<string, string[]>();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      const tris =
        (indices ? indices.getCount() : (prim.getAttribute('POSITION')?.getCount() ?? 0)) / 3;
      const mark = registry.has(node.getName())
        ? ' [registry]'
        : hidden.has(node.getName())
          ? ' [hidden]'
          : '';
      const material = prim.getMaterial()?.getName() ?? '(none)';
      byMaterial.set(material, [
        ...(byMaterial.get(material) ?? []),
        `${node.getName()} (${Math.round(tris)})${mark}`,
      ]);
    }
  }
  for (const [material, entries] of [...byMaterial].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`\n${material}\n  ${entries.join('\n  ')}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
