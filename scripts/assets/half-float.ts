// Half-float helpers for the studio environment bake (scripts/assets/bake-studio.ts).

/**
 * Round each half-float mantissa (10 bits) to `bits` bits: zstd then compresses the cube much
 * better. Round-to-nearest; a carry into the exponent is the correct rounded value.
 */
export function quantizeHalfMantissa(data: Uint16Array, bits: number): void {
  if (bits >= 10) return;
  const drop = 10 - bits;
  const half = 1 << (drop - 1);
  const mask = 0xffff & ~((1 << drop) - 1);
  for (let i = 0; i < data.length; i++) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- i is bounded by data.length
    const h = data[i]!;
    if ((h & 0x7c00) === 0x7c00) continue; // inf / NaN: leave as is
    data[i] = ((h & 0x8000) | (((h & 0x7fff) + half) & mask)) & 0xffff;
  }
}
