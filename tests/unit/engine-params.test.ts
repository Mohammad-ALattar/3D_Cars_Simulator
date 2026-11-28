import { describe, expect, it } from 'vitest';

import { VLT_VALUES } from '@/config/domain';
import {
  cameraPreset,
  PPF_ALL,
  PPF_NONE,
  ppfPlane,
  tintParams,
} from '@/features/configurator/engine/params';
import { VEHICLES } from '@/features/vehicles';

describe('tintParams', () => {
  it('gets darker as VLT drops, for every film', () => {
    for (const film of ['standard', 'ceramic', 'ceramic-i3', 'air-ceramic-i3'] as const) {
      const opacities = [...VLT_VALUES].reverse().map((v) => tintParams(film, v).opacity);
      for (let i = 1; i < opacities.length; i++)
        expect(opacities[i]!).toBeGreaterThan(opacities[i - 1]!);
    }
  });

  it('treats VLT 100 as plain glass regardless of film', () => {
    expect(tintParams('standard', 100)).toMatchObject({ opacity: 0.1, f0: 0.04 });
    expect(tintParams('air-ceramic-i3', 100).opacity).toBeCloseTo(0.1);
  });

  it('makes ceramic clearer and less reflective than standard at the same VLT', () => {
    const standard = tintParams('standard', 20);
    const ceramic = tintParams('ceramic', 20);
    expect(ceramic.opacity).toBeLessThan(standard.opacity);
    expect(ceramic.f0).toBeLessThan(standard.f0);
  });

  it('never becomes fully opaque', () => {
    expect(tintParams('standard', 5).opacity).toBeLessThan(1);
  });
});

describe('ppfPlane', () => {
  it('maps kits to object-space planes', () => {
    const suv = VEHICLES.suv;
    expect(ppfPlane(suv, 'none')).toBe(PPF_NONE);
    expect(ppfPlane(suv, 'full-car')).toBe(PPF_ALL);
    expect(ppfPlane(suv, 'partial-front')).toBe(suv.ppf['partial-front'].from);
    expect(ppfPlane(suv, 'full-front')).toBe(suv.ppf['full-front'].from);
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
