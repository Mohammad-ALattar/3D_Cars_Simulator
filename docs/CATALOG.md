# Default Catalog — Industry-Standard Options

> Status: draft for review (2026-11-28). This replaces anything inherited from the legacy app.
> Principle: the **platform ships one industry-standard default catalog**. Every tenant can enable/disable, rename, reorder, edit spec text, and add their own items. The renderer only depends on a small set of **generic render classes**, never on a tenant's brand names.

Sources the defaults are based on: global paint popularity reports (Axalta Global Automotive Color Popularity Report, BASF Color Report), common PPF coverage packages used by major installers and film makers (XPEL, 3M, SunTek, STEK), and standard window-film shade sets and performance metrics (VLT, TSER, IRR, UV). Percentages below are approximate. Verify the latest report figures before using them in marketing copy.

---

## 1. Paint (the customer's car color)

Paint is **not a service**. It answers "what color is your car?" so the customer can see their own car. So the palette must cover the colors people actually drive, plus a custom picker.

Global market share (approx.): white ~35%, black ~20%, gray ~20%, silver ~8%, blue ~6%, red ~5%, others (green, brown/beige, orange, yellow) ~6% combined.

### Default palette (12 enabled)

| id | Name | Finish | Hex (base) | Why |
|---|---|---|---|---|
| `white-solid` | Glacier White | solid | `#F2F2EF` | #1 color worldwide |
| `white-pearl` | Pearl White | pearl | `#ECE9E1` | most common premium white |
| `black-solid` | Jet Black | solid | `#0B0B0C` | |
| `black-metallic` | Obsidian Black | metallic | `#15161A` | most common premium black |
| `gray-solid` | Cement Gray | solid | `#8C8F90` | flat-gray trend (no trademark names) |
| `gray-metallic` | Gunmetal Gray | metallic | `#4B4E53` | |
| `silver-metallic` | Silver | metallic | `#B9BCBF` | |
| `blue-metallic` | Deep Blue | metallic | `#15294D` | top non-neutral color |
| `blue-bright` | Bright Blue | metallic | `#2160B0` | |
| `red-solid` | Racing Red | solid | `#B3121B` | |
| `red-metallic` | Crimson Red | metallic | `#6F0F1B` | |
| `green-metallic` | Forest Green | metallic | `#1F3D30` | growing trend |

### Optional (shipped, disabled by default)
`bronze-metallic` Bronze `#7E6447`, `beige-metallic` Champagne `#B8A688`, `orange-solid` Sunset Orange `#E0561E`, `yellow-solid` Yellow `#E8B820`, `matte-black` Satin Black (finish: matte) `#1A1A1C`, `matte-gray` Satin Gray (finish: matte) `#6E7174`.

### Custom color
A "Match my car" color picker (any hex + finish). Stored on the lead as `{ custom: true, hex, finish }`.

### Render classes
`finish: 'solid' | 'metallic' | 'pearl' | 'matte'`. Each maps to one set of material parameters in one place (metalness/flake, clearcoat, roughness, pearl sheen color). The swatch hex is the color the gloss render must match (acceptance check: the paint strip render).

**Tenant can:** enable/disable, rename, reorder, add colors (hex + finish), set the default color.

---

## 2. PPF (Paint Protection Film)

### Coverage packages (industry naming)

| id | Name | Standard coverage |
|---|---|---|
| `none` | No PPF | |
| `partial-front` | Partial Front | Front bumper, first 18–24" (≈0.5 m) of hood and fenders, mirror caps |
| `full-front` | Full Front ("clear bra") | Full bumper, full hood, full front fenders, mirror caps, headlights |
| `track` | Track Pack | Full Front + A-pillars, leading edge of roof, rocker panels |
| `full-body` | Full Body | Every painted panel |

Visual coverage: `partial-front`, `full-front`, `full-body` use the existing region rules. `track` = full-front + rocker and A-pillar regions (needs those regions defined per vehicle, see §6).

### Add-ons (checkboxes, combinable with any package)
`rocker-panels`, `door-edges`, `door-cups` (behind handles), `rear-bumper-ledge` (loading area), `headlights`, `taillights`, `luggage-area`. In v1 these are **listed in the summary and the lead only** (not rendered). Rendering add-ons is a later enhancement.

### Finish
`gloss` (default), `matte` (satin / "stealth"). Matte lowers specular/sheen only; it must not wash the color out.

### Later (not v1)
Colored PPF (gloss/matte color films) renders like a wrap (§4).

### Spec text (tenant-editable, defaults are generic)
Thickness (typ. 7.5–8.5 mil), self-healing (yes), hydrophobic top coat, UV/yellowing resistance, warranty (typ. 10 years). **No film brand names in defaults.** Tenants type their own (e.g. their actual product line).

---

## 3. Window tint

### Film classes (what the renderer understands)

| class | Typical name | Heat rejection (TSER) | IR rejection | Notes |
|---|---|---|---|---|
| `dyed` | Standard / Dyed | ~30–40% | low | budget, can fade |
| `carbon` | Carbon | ~40–50% | ~40–60% | no signal interference, matte black look |
| `ceramic` | Ceramic | ~50–60% | ~80–90% | best seller |
| `ir-ceramic` | IR / Nano-Ceramic (premium) | ~60–70% | ~90–99% | top tier |

Metallized films are intentionally omitted (signal interference, declining market).
All classes: UV rejection ≥ 99%.

Tenants create **products** on top of a class: `{ id, name, class, specs[], enabled }` (e.g. a shop's "Prime XR" product maps to `ir-ceramic`). The renderer only reads `class` (tint color, reflectance, slight clarity differences).

### Shades (VLT %)
Standard shade set: **5, 15, 20, 35, 50, 70**, plus `none`.
Windshield shade set: **70, 80** (clear IR/ceramic films) plus `none`. Optional **windshield visor strip** (top band, usually 5–6" / above the AS-1 line).

### Zones
`windshield`, `frontSide` (front door windows), `rearSide` (rear doors + quarter windows), `rearWindshield`, `sunroof` (when the vehicle has one; default follows `rearSide`, tenant/UI can unlink later).

### Legal limits (important for a multi-market product)
Tint laws differ by country/state. Each tenant sets `legal.minVlt` per zone and `legal.visorStrip`. The UI does **not block** a darker choice. It shows a clear "may not be street-legal in your area" note next to the zone, and the lead records it. Platform default: no limits configured (note hidden).

---

## 4. Additional services (v1 = listed, not rendered)

Common services sold alongside PPF/tint. In v1 they are optional checkboxes on the summary step and stored on the lead. They cost almost nothing to build and raise lead value.

| id | Name | Render later? |
|---|---|---|
| `ceramic-coating` | Ceramic Coating (tiers: 1 / 3 / 5 years) | subtle gloss boost |
| `windshield-protection` | Windshield Protection Film | no |
| `chrome-delete` | Chrome Delete (blackout trim) | **yes**: trim → black, high-value visual |
| `vinyl-wrap` | Vinyl Wrap (color change) | **yes**: full color + finishes (gloss, satin, matte, metallic, color-shift) |

`chrome-delete` and `vinyl-wrap` rendering are strong Phase 4 candidates (they reuse the paint and trim zones).

---

## 5. Data shape (replaces PLAN §6.2 / §8 catalog parts)

```ts
type PaintFinish = 'solid' | 'metallic' | 'pearl' | 'matte';
type PpfPackage = 'none' | 'partial-front' | 'full-front' | 'track' | 'full-body';
type PpfAddon = 'rocker-panels' | 'door-edges' | 'door-cups' | 'rear-bumper-ledge' | 'headlights' | 'taillights' | 'luggage-area';
type PpfFinish = 'gloss' | 'matte';
type TintClass = 'dyed' | 'carbon' | 'ceramic' | 'ir-ceramic';
type Vlt = 5 | 15 | 20 | 35 | 50 | 70 | 80;            // 80 windshield only
type ServiceId = 'ceramic-coating' | 'windshield-protection' | 'chrome-delete' | 'vinyl-wrap';

interface Configuration {
  vehicle: VehicleId;
  paint: { id: string } | { custom: true; hex: string; finish: PaintFinish };
  ppf: { package: PpfPackage; finish: PpfFinish; addons: PpfAddon[] };
  tint: {
    productId: string | null;                          // tenant product → class
    windshield: Vlt | null; visorStrip: boolean;
    frontSide: Vlt | null; rearSide: Vlt | null; rearWindshield: Vlt | null;
    sunroof: Vlt | null | 'follow-rear';
  };
  services: { id: ServiceId; tier?: string }[];
}

interface TenantCatalog {                              // defaults + tenant overrides, merged server-side
  paints: { id: string; name: string; hex: string; finish: PaintFinish; enabled: boolean; order: number }[];
  allowCustomPaint: boolean;
  defaultPaintId: string;
  ppf: { packages: { id: PpfPackage; name: string; enabled: boolean; specs: Spec[] }[];
         addons: { id: PpfAddon; name: string; enabled: boolean }[]; finishes: PpfFinish[] };
  tint: { products: { id: string; name: string; class: TintClass; enabled: boolean; specs: Spec[] }[];
          shades: Vlt[]; windshieldShades: Vlt[]; visorStrip: boolean; visorStripVlt: Vlt; // default 15
          legal: { minVlt: Partial<Record<'windshield' | 'frontSide' | 'rearSide' | 'rearWindshield', Vlt>>; note?: string } };
  services: { id: ServiceId; name: string; enabled: boolean; tiers?: string[] }[];
}
type Spec = { label: string; value: string };
```

- `null` VLT = no tint on that zone.
- Defaults live in code (`src/features/catalog/defaults.ts`, versioned). The tenant row stores **only overrides**, merged with the defaults on read, so platform improvements reach every tenant.
- Lead stores the resolved configuration **and** display names at submit time (a later rename must not change old leads).

## 6. Vehicle registry additions
For `track`, each vehicle needs `regions.aPillars` and `regions.rockers` (paint-mesh + clip rules, same mechanism as partial/full front). If a vehicle can't express a region cleanly, `track` renders as `full-front` and the summary still lists the full coverage.
