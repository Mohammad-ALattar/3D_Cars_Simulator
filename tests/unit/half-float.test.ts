import { describe, expect, it } from 'vitest';

import { quantizeHalfMantissa } from '../../scripts/assets/half-float';

describe('quantizeHalfMantissa', () => {
  it('rounds the mantissa to the nearest kept value', () => {
    const d = new Uint16Array([0x3c00, 0x3c01, 0x3c02, 0x3c03, 0xbc03]);
    quantizeHalfMantissa(d, 9); // drop 1 bit: round half up
    expect([...d]).toEqual([0x3c00, 0x3c02, 0x3c02, 0x3c04, 0xbc04]);
  });

  it('carries into the exponent when the mantissa overflows', () => {
    const d = new Uint16Array([0x3fff]); // 1.999… → 2.0
    quantizeHalfMantissa(d, 7);
    expect(d[0]).toBe(0x4000);
  });

  it('leaves infinities, NaN and full precision untouched', () => {
    const d = new Uint16Array([0x7c00, 0x7e01, 0x1234]);
    quantizeHalfMantissa(d, 6);
    expect([...d.slice(0, 2)]).toEqual([0x7c00, 0x7e01]);
    const full = new Uint16Array([0x1234]);
    quantizeHalfMantissa(full, 10);
    expect(full[0]).toBe(0x1234);
  });
});
