import { describe, expect, it, vi } from 'vitest';

import { type Configuration } from '@/config/domain';
import { createConfiguratorStore } from '@/features/configurator/state/store';

const initial: Configuration = {
  vehicle: 'coupe',
  paint: 'white',
  ppf: { kit: 'none', finish: 'gloss' },
  tint: { film: 'standard', windshield: 100, frontSide: 100, rearSide: 100, rearWindshield: 100 },
};

describe('configurator store', () => {
  it('updates nested fields immutably', () => {
    const store = createConfiguratorStore(initial);
    store.getState().setVlt('rearSide', 20);
    store.getState().setPpfKit('full-front');
    store.getState().setPpfFinish('matte');
    const { config } = store.getState();
    expect(config.tint).toEqual({ ...initial.tint, rearSide: 20 });
    expect(config.ppf).toEqual({ kit: 'full-front', finish: 'matte' });
    expect(initial.tint.rearSide).toBe(100);
  });

  it('notifies selector subscribers only when their slice changes', () => {
    const store = createConfiguratorStore(initial);
    const onTint = vi.fn();
    store.subscribe((s) => s.config.tint.windshield, onTint);
    store.getState().setPaint('black');
    expect(onTint).not.toHaveBeenCalled();
    store.getState().setVlt('windshield', 70);
    expect(onTint).toHaveBeenCalledWith(70, 100);
  });

  it('keeps stores independent', () => {
    const a = createConfiguratorStore(initial);
    const b = createConfiguratorStore(initial);
    a.getState().setVehicle('suv');
    expect(b.getState().config.vehicle).toBe('coupe');
  });
});
