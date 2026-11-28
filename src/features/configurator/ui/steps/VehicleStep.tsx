import { enabledVehicles } from '@/features/catalog/selectors';
import { VEHICLES } from '@/features/vehicles';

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

  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">Vehicle</legend>
      {enabledVehicles(catalog).map((id) => (
        <OptionCard
          key={id}
          type="radio"
          name="vehicle"
          value={id}
          checked={vehicle === id}
          onChange={() => setVehicle(id)}
          title={VEHICLES[id].label}
          description={DESCRIPTIONS[id]}
        />
      ))}
    </fieldset>
  );
}
