import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_CATALOG } from '@/features/catalog/defaults';
import { defaultConfiguration } from '@/features/configurator/state/defaults';
import { createConfiguratorStore } from '@/features/configurator/state/store';

const initial = defaultConfiguration(DEFAULT_CATALOG)!;

describe('configurator store', () => {
  it('updates nested fields immutably', () => {
    const store = createConfiguratorStore(initial);
    const s = store.getState();
    s.setVlt('rearSide', 20);
    s.setPpfPackage('full-front');
    s.setPpfFinish('matte');
    s.setSunroof(5);
    s.setVisorStrip(true);
    const { config } = store.getState();
    expect(config.tint).toMatchObject({ rearSide: 20, sunroof: 5, visorStrip: true });
    expect(config.ppf).toEqual({ package: 'full-front', finish: 'matte', addons: [] });
    expect(initial.tint.rearSide).toBeNull();
  });

  it('switches between catalog and custom paint', () => {
    const store = createConfiguratorStore(initial);
    store.getState().setCustomPaint('#123456', 'metallic');
    expect(store.getState().config.paint).toEqual({
      custom: true,
      hex: '#123456',
      finish: 'metallic',
    });
    store.getState().setPaint('black-solid');
    expect(store.getState().config.paint).toEqual({ id: 'black-solid' });
  });

  it('toggles add-ons and sets/removes services', () => {
    const store = createConfiguratorStore(initial);
    const s = store.getState();
    s.toggleAddon('headlights');
    s.toggleAddon('door-edges');
    s.toggleAddon('headlights');
    s.setService('ceramic-coating', '1 year');
    s.setService('ceramic-coating', '5 years');
    s.setService('chrome-delete', undefined);
    s.setService('chrome-delete', null);
    const { config } = store.getState();
    expect(config.ppf.addons).toEqual(['door-edges']);
    expect(config.services).toEqual([{ id: 'ceramic-coating', tier: '5 years' }]);
  });

  it('notifies selector subscribers only when their slice changes', () => {
    const store = createConfiguratorStore(initial);
    const onTint = vi.fn();
    store.subscribe((st) => st.config.tint.windshield, onTint);
    store.getState().setPaint('black-solid');
    expect(onTint).not.toHaveBeenCalled();
    store.getState().setVlt('windshield', 70);
    expect(onTint).toHaveBeenCalledWith(70, null);
  });

  it('keeps stores independent', () => {
    const a = createConfiguratorStore(initial);
    const b = createConfiguratorStore(initial);
    a.getState().setVehicle('suv');
    expect(b.getState().config.vehicle).toBe('coupe');
  });
});
