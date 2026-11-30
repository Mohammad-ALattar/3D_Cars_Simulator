/**
 * Builds the served vehicle models from the read-only sources in legacy/public (PLAN §9).
 *
 *   pnpm assets:build            all vehicles
 *   pnpm assets:build suv        one vehicle
 *
 * Steps: split multi-primitive meshes into `{node}__{material}` nodes → strip transmission →
 * remove `hidden` brand marks → blank licence plates → join everything outside the registry by
 * material → weld (lossless), prune, WebP textures (webp-textures.ts), meshopt. No simplification, no instancing (see README).
 * Fails on: missing source file, registry/hidden name not found, registry mesh lost, budget exceeded.
 */
import { existsSync, statSync, writeFileSync } from 'node:fs';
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
import sharp from 'sharp';

import { type VehicleId } from '@/config/domain';
import { VEHICLES, type VehicleConfig } from '@/features/vehicles';
import { findBrandTerms, glbJson } from '@/features/vehicles/white-label';

import { BUDGET, registryNames } from './budget';
import { splitMultiPrimitiveMeshes } from './lib';
import { applyTextureEdit, decode, encodePng, rectIsBlank } from './texture-edits';
import { encodeTexturesWebp } from './webp-textures';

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

const TEXTURE_SLOTS = {
  baseColor: (m: Material) => m.getBaseColorTexture(),
  emissive: (m: Material) => m.getEmissiveTexture(),
} as const;

/** Renames source materials (`renameMaterials`: brand names in the shipped JSON). */
function renameMaterials(doc: Document, vehicle: VehicleConfig): number {
  let count = 0;
  for (const [from, to] of Object.entries(vehicle.renameMaterials ?? {})) {
    const matches = doc
      .getRoot()
      .listMaterials()
      .filter((m) => m.getName() === from);
    if (!matches.length)
      throw new BuildError(`[${vehicle.id}] renameMaterials: material "${from}" not found`);
    for (const m of matches) m.setName(to);
    count += matches.length;
  }
  return count;
}

/** Every `rect` texture edit must still be blank in the final (resized, WebP) texture. */
async function verifyTextureEdits(doc: Document, vehicle: VehicleConfig) {
  const materials = doc.getRoot().listMaterials();
  for (const edit of vehicle.textureEdits ?? []) {
    if (edit.region.kind !== 'rect') continue;
    for (const name of edit.materials) {
      const material = materials.find((m) => m.getName() === name);
      if (!material) continue; // pruned: no mesh uses it any more, nothing ships
      const texture = TEXTURE_SLOTS[edit.slot](material);
      const image = texture?.getImage();
      if (!image) continue;
      const result = rectIsBlank(await decode(image), edit.region);
      if (!result.blank)
        throw new BuildError(
          `[${vehicle.id}] textureEdits "${edit.reason}": region not blank in the built ` +
            `texture of "${name}" (${result.deviating}/${result.pixels} px differ)`,
        );
    }
  }
}

/** Downscales oversized textures (`textureCaps`); fails if a capped texture is shared elsewhere. */
async function applyTextureCaps(doc: Document, vehicle: VehicleConfig): Promise<number> {
  let count = 0;
  const materials = doc.getRoot().listMaterials();
  for (const cap of vehicle.textureCaps ?? []) {
    const textures = new Set<Texture>();
    for (const name of cap.materials) {
      const material = materials.find((m) => m.getName() === name);
      if (!material)
        throw new BuildError(`[${vehicle.id}] textureCaps: material "${name}" not found`);
      const texture = TEXTURE_SLOTS[cap.slot](material);
      if (!texture)
        throw new BuildError(`[${vehicle.id}] textureCaps: "${name}" has no ${cap.slot} texture`);
      textures.add(texture);
    }
    for (const texture of textures) {
      // Every material (or material extension) referencing the texture, in any slot.
      const others = texture
        .listParents()
        .filter((p) => p.propertyType !== 'Root' && !cap.materials.includes(p.getName()));
      if (others.length)
        throw new BuildError(
          `[${vehicle.id}] textureCaps "${cap.reason}": texture is also used by ${others.map((p) => p.getName() || p.propertyType).join(', ')}`,
        );
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- every texture read from a GLB has its image data
      const image = texture.getImage()!;
      const { width = 0, height = 0 } = await sharp(image).metadata();
      if (Math.max(width, height) <= cap.maxSize) continue;
      const resized = await sharp(image)
        .resize(cap.maxSize, cap.maxSize, { fit: 'inside', kernel: 'lanczos3' })
        .png()
        .toBuffer();
      texture.setImage(new Uint8Array(resized)).setMimeType('image/png');
      console.log(
        `  ${vehicle.id}: texture cap "${cap.reason}" ${width}x${height} → max ${cap.maxSize}`,
      );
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
  const capped = await applyTextureCaps(doc, vehicle);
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
  const renamed = renameMaterials(doc, vehicle);
  const webp = await encodeTexturesWebp(doc);
  await verifyTextureEdits(doc, vehicle);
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
  const glb = await io.writeBinary(doc);
  const brands = findBrandTerms(glbJson(glb));
  if (brands.length)
    throw new BuildError(
      `[${vehicle.id}] Brand names in the glTF JSON: ${brands.join(', ')} ` +
        `(hide the node, or rename the material with renameMaterials)`,
    );
  writeFileSync(outPath, glb);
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
      `(split ${split}, transmission stripped ${stripped}, hidden ${vehicle.hidden.length}, texture edits ${edited}, caps ${capped}, renamed ${renamed}, ` +
      `WebP ${webp.count} ${(webp.bytesBefore / 1024).toFixed(0)} → ${(webp.bytesAfter / 1024).toFixed(0)} KiB) → public${vehicle.modelUrl}`,
  );
}

async function main() {
  const requested = process.argv.slice(2) as VehicleId[];
  const unknown = requested.filter((id) => !(id in VEHICLES));
  if (unknown.length) throw new BuildError(`Unknown vehicle(s): ${unknown.join(', ')}`);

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
  console.error(error instanceof BuildError ? `\n✖ ${error.message}\n` : error);
  process.exitCode = 1;
});
