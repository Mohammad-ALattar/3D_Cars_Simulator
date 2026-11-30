/**
 * White-label (D1): brand names that must never appear in a shipped model's glTF JSON (node,
 * mesh, material, texture and image names, extras). Checked by the build (scripts/assets) and by
 * tests/unit/vehicle-registry.test.ts on the files in /public. Lower case, matched as substrings.
 */
export const BRAND_TERMS = [
  'aston',
  'martin',
  'db11',
  'ford',
  'bronco',
  'raptor',
  'gmc',
  'sierra',
  'denali',
  'chevrolet',
  'brembo',
  'pirelli',
  'michelin',
  'olufsen',
] as const;

/** Brand terms found in a glTF JSON text (case-insensitive), each once. */
export function findBrandTerms(gltfJson: string): string[] {
  const text = gltfJson.toLowerCase();
  return BRAND_TERMS.filter((term) => text.includes(term));
}

/** The JSON chunk of a GLB (binary glTF) file. */
export function glbJson(glb: Uint8Array): string {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB file');
  const length = view.getUint32(12, true);
  return new TextDecoder().decode(glb.subarray(20, 20 + length));
}
