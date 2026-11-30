import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { ImageUtils, NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';

import { VEHICLES } from '@/features/vehicles';
import { findBrandTerms, glbJson } from '@/features/vehicles/white-label';

import { BUDGET, registryNames } from '../../scripts/assets/budget';
import { decode, rectIsBlank } from '../../scripts/assets/texture-edits';

/**
 * PLAN §6.3 mesh-name test, against the *built* models in /public (what the browser loads).
 * Fails if a registry name is missing or ambiguous, a brand mark survived, or a budget is exceeded.
 * Rebuild with `pnpm assets:build` after changing a vehicle config.
 */
const docs = new Map<string, Document>();

beforeAll(async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const v of Object.values(VEHICLES)) {
    docs.set(v.id, await io.read(path.join('public', v.modelUrl)));
  }
});

const meshNodeNames = (doc: Document) =>
  doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getMesh())
    .map((n) => n.getName());

describe.each(Object.values(VEHICLES))('$id', (vehicle) => {
  it('contains every registry mesh exactly once', () => {
    const names = meshNodeNames(docs.get(vehicle.id)!);
    for (const name of registryNames(vehicle)) {
      expect(
        names.filter((n) => n === name),
        name,
      ).toHaveLength(1);
    }
  });

  it('has no brand marks left', () => {
    const names = meshNodeNames(docs.get(vehicle.id)!);
    expect(names.filter((n) => vehicle.hidden.includes(n))).toEqual([]);
  });

  it('has no brand names in its glTF JSON (node, mesh, material, texture names)', () => {
    const glb = new Uint8Array(readFileSync(path.join('public', vehicle.modelUrl)));
    expect(findBrandTerms(glbJson(glb))).toEqual([]);
  });

  it.each(
    (vehicle.textureEdits ?? []).flatMap((edit) =>
      edit.region.kind === 'rect'
        ? edit.materials.map((material) => ({ material, edit, region: edit.region }))
        : [],
    ),
  )('keeps "$edit.reason" blank ($material)', async ({ material, edit, region }) => {
    const m = docs
      .get(vehicle.id)!
      .getRoot()
      .listMaterials()
      .find((x) => x.getName() === material);
    if (!m) return; // pruned: no mesh uses the material, nothing ships
    const texture = edit.slot === 'baseColor' ? m.getBaseColorTexture() : m.getEmissiveTexture();
    if (!texture?.getImage()) return;
    if (region.kind !== 'rect') return;
    expect(rectIsBlank(await decode(texture.getImage()!), region).blank).toBe(true);
  });

  it('blanks the licence plates', () => {
    const doc = docs.get(vehicle.id)!;
    for (const node of doc.getRoot().listNodes()) {
      if (!vehicle.zones.plate.includes(node.getName())) continue;
      for (const prim of node.getMesh()!.listPrimitives()) {
        expect(prim.getMaterial()?.getName(), node.getName()).toBe('Plate_Blank');
      }
    }
  });

  it('only lists paint-material meshes as paint (PPF never touches glass, chrome or trim)', () => {
    const doc = docs.get(vehicle.id)!;
    for (const node of doc.getRoot().listNodes()) {
      if (!vehicle.zones.paint.includes(node.getName())) continue;
      for (const prim of node.getMesh()!.listPrimitives()) {
        expect(prim.getMaterial()?.getName(), node.getName()).toMatch(/^(carpaint|Body_Color)/);
      }
    }
  });

  it('keeps PPF planes ordered: partial-front ahead of full-front', () => {
    expect(vehicle.ppf['partial-front'].from).toBeGreaterThan(vehicle.ppf['full-front'].from);
  });

  it('meets the §9 budgets', () => {
    expect(statSync(path.join('public', vehicle.modelUrl)).size).toBeLessThanOrEqual(
      BUDGET.maxBytes,
    );
    const primitives = docs
      .get(vehicle.id)!
      .getRoot()
      .listMeshes()
      .reduce((s, m) => s + m.listPrimitives().length, 0);
    expect(primitives).toBeLessThanOrEqual(BUDGET.maxPrimitives);
  });

  it('only uses textures the browser decodes itself (the viewer has no KTX2/Basis loader)', () => {
    const root = docs.get(vehicle.id)!.getRoot();
    expect(root.listExtensionsUsed().map((e) => e.extensionName)).not.toContain(
      'KHR_texture_basisu',
    );
    for (const texture of root.listTextures())
      expect(['image/webp', 'image/png', 'image/jpeg']).toContain(texture.getMimeType());
  });

  it.each(vehicle.textureCaps ?? [])('caps $materials to $maxSize px ($reason)', (cap) => {
    const materials = docs.get(vehicle.id)!.getRoot().listMaterials();
    for (const name of cap.materials) {
      const m = materials.find((x) => x.getName() === name)!;
      const texture = cap.slot === 'baseColor' ? m.getBaseColorTexture() : m.getEmissiveTexture();
      const size = ImageUtils.getSize(texture!.getImage()!, texture!.getMimeType())!;
      expect(Math.max(...size)).toBeLessThanOrEqual(cap.maxSize);
    }
  });
});
