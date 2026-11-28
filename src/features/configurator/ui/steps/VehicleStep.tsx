import { useEffect } from 'react';

import { enabledVehicles } from '@/features/catalog/selectors';
import { VEHICLES } from '@/features/vehicles';

import { prefetchModel, whenIdle } from '../../prefetch';
import { useConfigurator } from '../../state/context';
import { useCatalog } from '../catalog-context';
import { OptionCard } from '../OptionCard';

const DESCRIPTIONS = {
  coupe: 'Two-door sports coupe',
  suv: 'Four-door off-road SUV',
  pickup: 'Full-size crew-cab pickup',
} as const;

export function VehicleStep() {
  const catalog = useCatalog();
  const vehicle = useConfigurator((s) => s.config.vehicle);
  const setVehicle = useConfigurator((s) => s.setVehicle);
  const viewerReady = useConfigurator((s) => s.viewerReady);
  const ids = enabledVehicles(catalog);

  // While this step is open: fetch the other vehicles once the first one is on screen and the
  // browser is idle, so the initial load stays light. prefetchModel skips data saver / slow links.
  useEffect(() => {
    if (!viewerReady) return;
    return whenIdle(() => {
      for (const id of enabledVehicles(catalog))
        if (id !== vehicle) prefetchModel(VEHICLES[id].modelUrl);
    });
  }, [viewerReady, catalog, vehicle]);

  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">Vehicle</legend>
      {ids.map((id) => (
        <OptionCard
          key={id}
          type="radio"
          name="vehicle"
          value={id}
          checked={vehicle === id}
          onChange={() => setVehicle(id)}
          title={VEHICLES[id].label}
          description={DESCRIPTIONS[id]}
          onIntent={() => prefetchModel(VEHICLES[id].modelUrl)}
        />
      ))}
    </fieldset>
  );
}
