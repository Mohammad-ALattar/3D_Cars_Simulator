import { type Spec, type TenantCatalog } from './types';

/**
 * Platform default catalog (docs/CATALOG.md). Versioned: tenants store only overrides, merged on
 * read, so improvements here reach every tenant. No film or paint brand names (white-label).
 * Bump CATALOG_VERSION when ids change; ids are referenced by leads and tenant overrides.
 */
export const CATALOG_VERSION = 1;

const PPF_SPECS: Spec[] = [
  { label: 'Thickness', value: '7.5–8.5 mil' },
  { label: 'Self-healing', value: 'Yes' },
  { label: 'Top coat', value: 'Hydrophobic' },
  { label: 'UV / yellowing resistance', value: 'Yes' },
  { label: 'Warranty', value: 'Typically 10 years' },
];

const UV: Spec = { label: 'UV rejection', value: '≥ 99%' };

export const DEFAULT_CATALOG: TenantCatalog = {
  vehicles: [
    { id: 'coupe', enabled: true },
    { id: 'suv', enabled: true },
    { id: 'pickup', enabled: true },
  ],
  paints: [
    { id: 'white-solid', name: 'Glacier White', hex: '#f2f2ef', finish: 'solid' },
    { id: 'white-pearl', name: 'Pearl White', hex: '#ece9e1', finish: 'pearl' },
    { id: 'black-solid', name: 'Jet Black', hex: '#0b0b0c', finish: 'solid' },
    { id: 'black-metallic', name: 'Obsidian Black', hex: '#15161a', finish: 'metallic' },
    { id: 'gray-solid', name: 'Cement Gray', hex: '#8c8f90', finish: 'solid' },
    { id: 'gray-metallic', name: 'Gunmetal Gray', hex: '#4b4e53', finish: 'metallic' },
    { id: 'silver-metallic', name: 'Silver', hex: '#b9bcbf', finish: 'metallic' },
    { id: 'blue-metallic', name: 'Deep Blue', hex: '#15294d', finish: 'metallic' },
    { id: 'blue-bright', name: 'Bright Blue', hex: '#2160b0', finish: 'metallic' },
    { id: 'red-solid', name: 'Racing Red', hex: '#b3121b', finish: 'solid' },
    { id: 'red-metallic', name: 'Crimson Red', hex: '#6f0f1b', finish: 'metallic' },
    { id: 'green-metallic', name: 'Forest Green', hex: '#1f3d30', finish: 'metallic' },
    // Shipped, disabled by default.
    { id: 'bronze-metallic', name: 'Bronze', hex: '#7e6447', finish: 'metallic', enabled: false },
    { id: 'beige-metallic', name: 'Champagne', hex: '#b8a688', finish: 'metallic', enabled: false },
    { id: 'orange-solid', name: 'Sunset Orange', hex: '#e0561e', finish: 'solid', enabled: false },
    { id: 'yellow-solid', name: 'Yellow', hex: '#e8b820', finish: 'solid', enabled: false },
    { id: 'matte-black', name: 'Satin Black', hex: '#1a1a1c', finish: 'matte', enabled: false },
    { id: 'matte-gray', name: 'Satin Gray', hex: '#6e7174', finish: 'matte', enabled: false },
  ].map((p, order) => ({ enabled: true, ...p, order }) as TenantCatalog['paints'][number]),
  allowCustomPaint: true,
  defaultPaintId: 'white-solid',
  ppf: {
    packages: [
      { id: 'none', name: 'No PPF', enabled: true, specs: [] },
      { id: 'partial-front', name: 'Partial Front', enabled: true, specs: PPF_SPECS },
      { id: 'full-front', name: 'Full Front', enabled: true, specs: PPF_SPECS },
      { id: 'track', name: 'Track Pack', enabled: true, specs: PPF_SPECS },
      { id: 'full-body', name: 'Full Body', enabled: true, specs: PPF_SPECS },
    ],
    addons: [
      { id: 'rocker-panels', name: 'Rocker panels', enabled: true },
      { id: 'door-edges', name: 'Door edges', enabled: true },
      { id: 'door-cups', name: 'Door cups', enabled: true },
      { id: 'rear-bumper-ledge', name: 'Rear bumper ledge', enabled: true },
      { id: 'headlights', name: 'Headlights', enabled: true },
      { id: 'taillights', name: 'Taillights', enabled: true },
      { id: 'luggage-area', name: 'Luggage area', enabled: true },
    ],
    finishes: ['gloss', 'matte'],
  },
  tint: {
    products: [
      {
        id: 'dyed',
        name: 'Standard (Dyed)',
        class: 'dyed',
        enabled: true,
        specs: [
          { label: 'Heat rejection (TSER)', value: '~30–40%' },
          { label: 'IR rejection', value: 'Low' },
          UV,
        ],
      },
      {
        id: 'carbon',
        name: 'Carbon',
        class: 'carbon',
        enabled: true,
        specs: [
          { label: 'Heat rejection (TSER)', value: '~40–50%' },
          { label: 'IR rejection', value: '~40–60%' },
          UV,
        ],
      },
      {
        id: 'ceramic',
        name: 'Ceramic',
        class: 'ceramic',
        enabled: true,
        specs: [
          { label: 'Heat rejection (TSER)', value: '~50–60%' },
          { label: 'IR rejection', value: '~80–90%' },
          UV,
        ],
      },
      {
        id: 'ir-ceramic',
        name: 'IR Ceramic',
        class: 'ir-ceramic',
        enabled: true,
        specs: [
          { label: 'Heat rejection (TSER)', value: '~60–70%' },
          { label: 'IR rejection', value: '~90–99%' },
          UV,
        ],
      },
    ],
    shades: [5, 15, 20, 35, 50, 70],
    windshieldShades: [70, 80],
    visorStrip: true,
    visorStripVlt: 15,
    legal: { minVlt: {} },
  },
  services: [
    {
      id: 'ceramic-coating',
      name: 'Ceramic Coating',
      enabled: true,
      tiers: ['1 year', '3 years', '5 years'],
    },
    { id: 'windshield-protection', name: 'Windshield Protection Film', enabled: true },
    { id: 'chrome-delete', name: 'Chrome Delete', enabled: true },
    { id: 'vinyl-wrap', name: 'Vinyl Wrap', enabled: true },
  ],
};
