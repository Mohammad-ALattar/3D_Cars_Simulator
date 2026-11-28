/**
 * Builds the served vehicle models from the read-only sources in legacy/public (PLAN §9).
 *
 *   pnpm assets:build            all vehicles
 *   pnpm assets:build suv        one vehicle
 *
 * Steps: split multi-primitive meshes into `{node}__{material}` nodes → strip transmission →
 * remove `hidden` brand marks → blank licence plates → join everything outside the registry by
 * material → weld (lossless), prune, KTX2 textures (ktx2-textures.ts), meshopt. No simplification, no instancing (see README).
 * Fails on: missing source file, registry/hidden name not found, registry mesh lost, budget exceeded.
 */
import { existsSync, statSync } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

import {
  type Document,
  NodeIO,
  type Material,
  type Node,
  type Texture,
} from '@gltf-transform/core';
import { ALL_EXTENSIONS, type Transmission } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

import { type VehicleId } from '@/config/domain';
import { VEHICLES, type VehicleConfig } from '@/features/vehicles';

import { BUDGET, registryNames } from './budget';
import { checkKtxTool, encodeTexturesKtx2, KtxToolError } from './ktx2-textures';
import { splitMultiPrimitiveMeshes } from './lib';
import { applyTextureEdit, decode, encodePng } from './texture-edits';

const ROOT = process.cwd();

class BuildError extends Error {}

/** KHR_materials_transmission → plain alpha blend, so three.js never runs the transmission pass. */
function stripTransmission(doc: Document): number {
  let count = 0;
  for (const material of doc.getRoot().listMaterials()) {
    const transmission = material.getExtension<Transmission>('KHR_materials_transmission');
    if (!transmission) continue;
    const t = transmission.getTransmissionFactor();
    material.setExtension('KHR_materials_transmission', null);
    material.setExtension('KHR_materials_volume', null);
    const [r, g, b, a] = material.getBaseColorFactor();
    material.setBaseColorFactor([r, g, b, Math.min(a, Math.max(0.15, 1 - t * 0.85))]);
    material.setAlphaMode('BLEND');
    count++;
  }
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    const name = ext.extensionName;
    if (
      (name === 'KHR_materials_transmission' || name === 'KHR_materials_volume') &&
      !doc
        .getRoot()
        .listMaterials()
        .some((m) => m.getExtension(name))
    ) {
      ext.dispose();
    }
  }
  return count;
}

/** Paints out brand marks baked into textures (vehicle.textureEdits). Fails if a target is missing. */
async function applyTextureEdits(doc: Document, vehicle: VehicleConfig): Promise<number> {
  let count = 0;
  for (const edit of vehicle.textureEdits ?? []) {
    const textures = new Set<Texture>();
    for (const name of edit.materials) {
      const material = doc
        .getRoot()
        .listMaterials()
        .find((m) => m.getName() === name);
      if (!material)
        throw new BuildError(`[${vehicle.id}] textureEdits: material "${name}" not found`);
      const texture =
        edit.slot === 'baseColor' ? material.getBaseColorTexture() : material.getEmissiveTexture();
      if (!texture)
        throw new BuildError(`[${vehicle.id}] textureEdits: "${name}" has no ${edit.slot} texture`);
      textures.add(texture);
    }
    for (const texture of textures) {
      const image = texture.getImage();
      if (!image)
        throw new BuildError(
          `[${vehicle.id}] textureEdits: texture of "${edit.materials[0]}" has no image`,
        );
      const rgba = await decode(image);
      const pixels = applyTextureEdit(rgba, edit);
      texture.setImage(await encodePng(rgba)).setMimeType('image/png');
      console.log(`  ${vehicle.id}: texture edit "${edit.reason}" (${pixels} px)`);
      count++;
    }
  }
  return count;
}

function meshNodesByName(doc: Document): Map<string, Node[]> {
  const map = new Map<string, Node[]>();
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh()) map.set(node.getName(), [...(map.get(node.getName()) ?? []), node]);
  }
  return map;
}

function blankPlates(doc: Document, plates: Node[]): Material {
  const blank = doc
    .createMaterial('Plate_Blank')
    .setBaseColorFactor([0.92, 0.92, 0.9, 1])
    .setRoughnessFactor(0.6)
    .setMetallicFactor(0);
  for (const node of plates) {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) prim.setMaterial(blank);
  }
  return blank;
}

async function buildVehicle(io: NodeIO, vehicle: VehicleConfig) {
  const sourcePath = path.join(ROOT, vehicle.source);
  if (!existsSync(sourcePath)) {
    throw new BuildError(
      `[${vehicle.id}] Source model not found: ${vehicle.source}\n` +
        `  Sources are read from legacy/public (read-only). Restore the file or fix "source" in ` +
        `src/features/vehicles/${vehicle.id}.ts.`,
    );
  }
  const outPath = path.join(ROOT, 'public', vehicle.modelUrl);
  const doc = await io.read(sourcePath);

  const split = splitMultiPrimitiveMeshes(doc);
  const names = meshNodesByName(doc);

  const duplicates = [...names].filter(([, nodes]) => nodes.length > 1).map(([n]) => n);
  const registry = registryNames(vehicle);
  const ambiguous = registry.filter((n) => duplicates.includes(n));
  const missing = [...registry, ...vehicle.hidden].filter((n) => !names.has(n));
  if (missing.length || ambiguous.length) {
    throw new BuildError(
      `[${vehicle.id}] Registry does not match ${vehicle.source}:` +
        (missing.length ? `\n  not found: ${missing.join(', ')}` : '') +
        (ambiguous.length ? `\n  ambiguous (duplicate node names): ${ambiguous.join(', ')}` : ''),
    );
  }

  const edited = await applyTextureEdits(doc, vehicle);
  const stripped = stripTransmission(doc);

  for (const name of vehicle.hidden) {
    for (const node of names.get(name) ?? []) {
      node.traverse((n) => {
        if (n !== node) n.dispose();
      });
      node.dispose();
    }
  }

  blankPlates(
    doc,
    vehicle.zones.plate.flatMap((n) => names.get(n) ?? []),
  );

  const keep = new Set(registry);
  await doc.transform(
    dedup(),
    flatten(),
    join({ keepNamed: false, filter: (node) => !keep.has(node.getName()) }),
    weld(),
    prune(),
  );
  const ktx2 = await encodeTexturesKtx2(doc);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));

  const after = meshNodesByName(doc);
  const lost = registry.filter((n) => !after.has(n));
  if (lost.length)
    throw new BuildError(`[${vehicle.id}] Registry meshes lost in join: ${lost.join(', ')}`);
  const leftoverHidden = vehicle.hidden.filter((n) => after.has(n));
  if (leftoverHidden.length)
    throw new BuildError(
      `[${vehicle.id}] Hidden meshes still present: ${leftoverHidden.join(', ')}`,
    );

  const primitives = doc
    .getRoot()
    .listMeshes()
    .reduce((s, m) => s + m.listPrimitives().length, 0);
  await io.write(outPath, doc);
  const bytes = statSync(outPath).size;

  if (bytes > BUDGET.maxBytes) {
    throw new BuildError(
      `[${vehicle.id}] ${(bytes / 1e6).toFixed(2)} MB exceeds ${BUDGET.maxBytes / 1e6} MB`,
    );
  }
  if (primitives > BUDGET.maxPrimitives) {
    throw new BuildError(
      `[${vehicle.id}] ${primitives} primitives exceeds ${BUDGET.maxPrimitives}`,
    );
  }
  console.log(
    `${vehicle.id.padEnd(7)} ${(bytes / 1e6).toFixed(2)} MB, ${primitives} primitives ` +
      `(split ${split}, transmission stripped ${stripped}, hidden ${vehicle.hidden.length}, texture edits ${edited}, ` +
      `KTX2 ${ktx2.count} [ETC1S ${ktx2.etc1s}, UASTC ${ktx2.uastc}] ${(ktx2.bytesBefore / 1024).toFixed(0)} → ${(ktx2.bytesAfter / 1024).toFixed(0)} KiB) → public${vehicle.modelUrl}`,
  );
}

async function main() {
  const requested = process.argv.slice(2) as VehicleId[];
  const unknown = requested.filter((id) => !(id in VEHICLES));
  if (unknown.length) throw new BuildError(`Unknown vehicle(s): ${unknown.join(', ')}`);

  console.log(`KTX-Software: ${await checkKtxTool()}`);
  await copyBasisTranscoder();
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  for (const vehicle of Object.values(VEHICLES).filter(
    (v) => !requested.length || requested.includes(v.id),
  )) {
    await buildVehicle(io, vehicle);
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof BuildError || error instanceof KtxToolError ? `\n✖ ${error.message}\n` : error,
  );
  process.exitCode = 1;
});

/** Self-host three's Basis transcoder (KTX2Loader) at /basis/: no external CDN (PLAN §6.4). */
async function copyBasisTranscoder() {
  const from = path.join(ROOT, 'node_modules/three/examples/jsm/libs/basis');
  const to = path.join(ROOT, 'public/basis');
  await mkdir(to, { recursive: true });
  for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm'])
    await copyFile(path.join(from, file), path.join(to, file));
}
