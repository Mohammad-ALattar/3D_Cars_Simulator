import { describe, expect, it } from 'vitest';

import {
  cameraPreset,
  PAINT_FINISHES,
  PPF_ALL,
  PPF_MATTE,
  PPF_NONE,
  ppfPlane,
  tintParams,
} from '@/features/configurator/engine/params';
import { VEHICLES } from '@/features/vehicles';

describe('tintParams', () => {
  const shades = [5, 15, 20, 35, 50, 70, 80] as const;

  it('gets darker as VLT drops, for every class', () => {
    for (const c of ['dyed', 'carbon', 'ceramic', 'ir-ceramic'] as const) {
      const opacities = [...shades].reverse().map((v) => tintParams(c, v).opacity);
      for (let i = 1; i < opacities.length; i++)
        expect(opacities[i]!).toBeGreaterThan(opacities[i - 1]!);
    }
  });

  it('treats null (no film) as plain glass regardless of class', () => {
    expect(tintParams('dyed', null)).toMatchObject({ opacity: 0.1, f0: 0.04 });
    expect(tintParams('ir-ceramic', null)).toEqual(tintParams('carbon', null));
  });

  it('makes ceramic clearer and less reflective than dyed at the same VLT', () => {
    const dyed = tintParams('dyed', 20);
    const ceramic = tintParams('ceramic', 20);
    expect(ceramic.opacity).toBeLessThan(dyed.opacity);
    expect(ceramic.f0).toBeLessThan(dyed.f0);
  });

  it('never becomes fully opaque', () => {
    expect(tintParams('carbon', 5).opacity).toBeLessThan(1);
  });
});

describe('paint finishes', () => {
  it('never set clearcoat or sheen to 0 (each toggles a shader define → new program)', () => {
    for (const f of Object.values(PAINT_FINISHES)) {
      expect(f.clearcoat).toBeGreaterThan(0);
      expect(f.sheen).toBeGreaterThan(0);
    }
  });

  it('keeps matte PPF from raising roughness to a chalky level', () => {
    expect(PPF_MATTE.roughness).toBeLessThanOrEqual(0.5);
    expect(PPF_MATTE.specularIntensity).toBeLessThan(1);
    expect(PPF_MATTE.clearcoatRoughness).toBeGreaterThan(PAINT_FINISHES.solid.clearcoatRoughness);
  });
});

describe('ppfPlane', () => {
  it('maps packages to object-space planes', () => {
    const suv = VEHICLES.suv;
    expect(ppfPlane(suv, 'none')).toBe(PPF_NONE);
    expect(ppfPlane(suv, 'full-body')).toBe(PPF_ALL);
    expect(ppfPlane(suv, 'partial-front')).toBe(suv.ppf['partial-front'].from);
    expect(ppfPlane(suv, 'full-front')).toBe(suv.ppf['full-front'].from);
  });

  it('renders track as full-front until A-pillar/rocker regions exist', () => {
    expect(ppfPlane(VEHICLES.pickup, 'track')).toBe(VEHICLES.pickup.ppf['full-front'].from);
  });
});

describe('cameraPreset', () => {
  const bounds = { center: [0, 0.7, 0], size: [2, 1.4, 4.6] } as const;

  it('puts the front preset ahead of the car along forward (-z)', () => {
    const { position, target } = cameraPreset('front', bounds, [0, 0, -1]);
    expect(position[2]).toBeLessThan(-2);
    expect(target).toEqual([0, 0.7 - 0.14, 0]);
  });

  it('puts the rear preset behind it and the side preset beside it', () => {
    expect(cameraPreset('rear', bounds, [0, 0, -1]).position[2]).toBeGreaterThan(2);
    const side = cameraPreset('side', bounds, [0, 0, -1]).position;
    expect(Math.abs(side[0])).toBeGreaterThan(Math.abs(side[2]) * 5);
  });

  it('rotates with the forward axis', () => {
    const z = cameraPreset('front', bounds, [0, 0, -1]).position;
    const x = cameraPreset('front', bounds, [1, 0, 0]).position;
    expect(x[0]).toBeCloseTo(-z[2]);
  });
});

describe('cameraPreset aspect', () => {
  it('moves the camera back on portrait viewports and not on wide ones', () => {
    const bounds = { center: [0, 0.7, 0], size: [2, 1.4, 4.6] } as const;
    const dist = (aspect: number) => {
      const { position, target } = cameraPreset('overview', bounds, [0, 0, -1], aspect);
      return Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2]);
    };
    expect(dist(16 / 9)).toBeCloseTo(dist(16 / 10));
    expect(dist(9 / 16)).toBeGreaterThan(dist(16 / 10) * 2);
  });
});
