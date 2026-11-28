import { type Document } from '@gltf-transform/core';

/** Mirrors THREE.PropertyBinding.sanitizeNodeName so built names equal three.js runtime names. */
export const sanitize = (name: string) => name.replace(/\s/g, '_').replace(/[[\].:/]/g, '');

export function splitMultiPrimitiveMeshes(doc: Document): number {
  let count = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || mesh.listPrimitives().length < 2) continue;
    const base = sanitize(node.getName() || mesh.getName() || 'node');
    const byMaterial = new Map<string, ReturnType<typeof mesh.listPrimitives>>();
    for (const prim of mesh.listPrimitives()) {
      const key = sanitize(prim.getMaterial()?.getName() || 'default');
      byMaterial.set(key, [...(byMaterial.get(key) ?? []), prim]);
    }
    for (const [material, prims] of byMaterial) {
      const name = `${base}__${material}`;
      const child = doc.createMesh(name);
      for (const prim of prims) {
        mesh.removePrimitive(prim);
        child.addPrimitive(prim);
      }
      node.addChild(doc.createNode(name).setMesh(child));
    }
    node.setMesh(null);
    mesh.dispose();
    count++;
  }
  return count;
}
