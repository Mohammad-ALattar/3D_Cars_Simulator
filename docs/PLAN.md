# 3D Car Simulator — Revamp Plan

> Status: **draft for discussion** (2026-11-28). Nothing here is implemented yet.
> Audience: the developer and Claude Code. Treat "Decisions" as fixed and "Open questions" as not decided — ask before assuming.

## 1. Context

The current app (`3D_Cars_Simulator/`, Vite + React 18 + R3F) is a token-gated configurator for window tint and PPF. Users open `/view/:token`, pick a vehicle (Coupe / Pickup / SUV), paint color, PPF kit, and tint level per window, then submit a lead to an external PHP API.

That backend **is not available** and will not be used. The legacy code is a reference for behavior, mesh names, and assets only. It is not a base to build on (see §10 for its known bugs, so they are not ported).

## 2. Decisions

| # | Decision |
|---|---|
| D1 | **White-label, multi-tenant SaaS.** A platform sells the configurator to tint/PPF shops ("tenants"). Each tenant gets a branded mini-site with the configurator. |
| D2 | **Two public surfaces:** a platform marketing site (B2B) and per-tenant sites (B2C). Plus a tenant dashboard. |
| D3 | **Next.js App Router, full-stack, one repo.** No separate backend project. Extract an API later only if a mobile app or heavy integrations appear. |
| D4 | **No pricing** in the configurator for now. |
| D5 | **Vehicles:** only the 3 existing models (Coupe `Car.glb`, SUV Ford Bronco, Pickup GMC Sierra). |
| D6 | **English only.** Don't build i18n infrastructure yet. Keep strings in one place per feature so it can be added later. |
| D7 | **Creative direction:** the 3D car is the hero of every surface (see §7). |
| D8 | **Platform name/domain: not decided.** Use env `PLATFORM_ROOT_DOMAIN` and `PLATFORM_NAME` everywhere. Never hardcode a domain or brand. |
| D9 | **Onboarding is invite-only.** A platform super admin creates the tenant and invites its owner by email. No public signup. |
| D10 | **Super admin UI is in scope** (`/admin`, see §5). |
| D11 | **SaaS billing: later.** No Stripe now, but keep `tenants.status` so billing can suspend later. |
| D12 | **Catalog content is per tenant.** Legacy Autobahn film specs are NOT a global default. Each tenant edits its own films/kits/paints and spec text. The seed demo tenant may use the legacy specs as sample data. |
| D13 | **Tenant gallery: yes, small scope** (see §5 and Phase 3). |

## 3. Stack

| Concern | Choice | Why / trade-off |
|---|---|---|
| Framework | Next.js (latest stable, App Router), React 19, TypeScript `strict` | SSR/SSG for marketing + tenant pages (SEO), `proxy.ts` (Next 16's renamed middleware) for host-based tenancy, server actions for the backend. |
| 3D | `three`, `@react-three/fiber` v9, `@react-three/drei` v10 | Same ecosystem as legacy. The configurator is client-only (`dynamic(..., { ssr: false })`). |
| Configurator state | Zustand | R3F can subscribe outside React render (no re-render on slider drag). Context + `useReducer` would re-render all consumers. |
| Server state (client) | Server Components for reads. React Query only in the interactive dashboard (lead list filters, status updates, optimistic UI). | Avoids double-fetching. React Query stays where client caching actually helps. |
| Forms / validation | react-hook-form + zod (shared schemas between client and server) | |
| DB | Postgres (Neon) + Drizzle ORM | Typed schema, SQL-first, light. |
| Auth | Better Auth (email + password, magic link later) | Self-hosted and owns its tables in our DB, so no per-user SaaS cost. |
| Email | Resend (+ React Email templates) | Lead notification to the tenant, confirmation to the customer. |
| File storage | Cloudflare R2 (S3 API), `aws4fetch` (SigV4), `sharp` (validation + WebP) | Tenant logos and gallery photos: presigned browser PUT to `tmp/`, then a server finalize (docs/STORAGE.md). GLB models stay as static, versioned assets. |
| Bot protection | Cloudflare Turnstile + honeypot field on the lead form | Public lead form = spam target. |
| UI | Tailwind + shadcn/ui (only the components actually used), `vaul` for mobile sheets, `lucide-react` | |
| Tests | Vitest (pure logic), Playwright (flows) | |
| Hosting | Vercel (wildcard subdomain + custom domains API later) | |
| Package manager | pnpm | |

**Do not add:** Redux, axios, framer-motion, postprocessing (unless a specific effect is approved), date libraries, unused shadcn components.

## 4. Tenancy & routing

- Platform: `example.com` (placeholder; real domain TBD).
- Tenant sites: `{slug}.example.com`. Custom domains (`shop.com`) come in a later phase through a `domains` table.
- Dashboard: `example.com/dashboard` (one login, user belongs to one or more tenants).
- `src/proxy.ts` (Next 16 renamed `middleware.ts` to `proxy.ts`; Node runtime) resolves the host to a tenant and **rewrites** to `app/(tenant)/sites/[tenant]/...`. Unknown host → 404 page.
- The internal `/sites/*` tree is not reachable directly in production: the proxy returns 404 for `/sites/*` on the platform host. In development and on Vercel previews (`VERCEL_ENV=preview`, no wildcard subdomains on `*.vercel.app`) direct `/sites/:slug` is served, and the preview's `VERCEL_URL`/`VERCEL_BRANCH_URL` hosts count as the platform. (Not `_sites`: `_`-prefixed folders are private in the App Router and cannot be rewritten to.)
- `www.{root}` → 308 to the apex, path and query preserved.
- Platform-only routes (`/dashboard`, `/admin`, `/login`, `/invite`, `/api/auth`) 404 on tenant hosts, because they don't exist under `/sites/[tenant]`.
- Tenant branding (logo, primary/accent colors, radius, contact info) is loaded in the tenant layout and injected as CSS variables. Components use only tokens, never hardcoded hex.
- No tokens in URLs. The tenant comes from the host, and lead ownership comes from `tenantId`.

```
app/
  (platform)/(site)/     marketing site (per request: the demo link reads the DB)
    page.tsx             /  (scroll hero, value props, brand playground, mini configurator, …)
    features/  how-it-works/  request-access/  demo/ (→ DEMO_TENANT_SLUG's /configure)
  (platform)/login/      no public signup (D9)
  (platform)/dev/        development only (404 in production builds)
  (dashboard)/dashboard/ auth-protected
    page.tsx             overview
    leads/  leads/[id]/
    settings/branding/  settings/catalog/  settings/gallery/   (settings/team/: Phase 4)
  (admin)/admin/         super admin only (users.platformRole = 'super_admin')
    page.tsx             overview
    tenants/  tenants/[id]/  platform-leads/
  invite/[token]/        accept invitation, set password
  (tenant)/sites/[tenant]/   reached only via the proxy rewrite
    (site)/              home, services/, gallery/ (404 without photos), contact/, branded 404
    configure/           3D configurator (client-only), its own full-screen layout
    og-image/            share image (route handler: stable URL, cached)
  robots.ts  sitemap.ts  one per host (these paths skip the proxy)
  api/dev-uploads/       local stand-in for R2, development only
```

## 5. Page map

### Platform (B2B — sell to shops)
- **Home:** scroll-driven 3D hero (§7), value props, live demo CTA, "how it works" (3 steps), CTA to request access.
- **Features:** configurator, branded site, lead inbox, email notifications.
- **How it works:** onboarding steps.
- **Demo:** opens the configurator on a demo tenant.
- **Contact / Request access:** form → stored as platform lead + email to platform owner.
- **Login** only. No public signup (D9). Invited users land on `/invite/[token]`.

### Tenant site (B2C — the shop's customers)
- **Home:** tenant-branded 3D hero, services teaser, CTA "Design yours".
- **Configure:** the configurator (§6). Ends with summary → lead form.
- **Services:** PPF kits and tint films explained (specs from the tenant's own catalog, D12).
- **Gallery:** the shop's real work photos, grid + lightbox. The page is hidden when the tenant has no images.
- **Contact:** shop address, phone, hours, map link.

### Dashboard (tenant staff)
- **Overview:** lead counts (new / this week), latest leads.
- **Leads:** table (filter by status/date/vehicle), detail view with the full configuration and a **3D snapshot image**, status workflow `new → contacted → booked → done | lost`, notes.
- **Settings → Branding:** logo, colors, contact info, live preview.
- **Settings → Catalog:** enable/disable vehicles, PPF kits, films, paint colors. Edit film spec text (UV/heat rejection, warranty, etc.).
- **Settings → Gallery:** upload / reorder / delete photos. Max 30 images, max 8MB each, server-side resize to WebP (1600px + 400px thumb), optional caption and vehicle tag.
- **Settings → Team:** owner invites staff (phase 4).

### Super admin (`/admin`)
- **Tenants:** list, create (name, slug, notification email), edit, suspend/reactivate. Creating a tenant also creates its default empty catalog.
- **Invite owner:** sends an invitation email (Resend) with a single-use token that expires in 7 days. Re-send / revoke.
- **Tenant detail:** branding preview, member list, lead counts (read-only, no editing of a tenant's leads).
- **Platform leads:** inbox for the "Request access" form, with a "Create tenant from this" action.
- The first super admin is created by a seed/CLI script (`pnpm admin:create --email ...`). Impersonation is out of scope.

## 6. Configurator

### 6.1 Flow
Stepper: **Vehicle → Paint → PPF → Tint → Summary → Contact form → Success.**
- Each step has a **camera preset** and animates to it (drei `CameraControls`).
- State is serializable to URL search params (shareable link, back/forward works).
- Desktop: full-bleed canvas + right panel (~380px). Mobile: `vaul` bottom sheet with snap points. The car stays visible above it.

### 6.2 State shape

The catalog and configuration shapes are defined in **[docs/CATALOG.md](CATALOG.md) §5** (paints with finishes + custom colour, PPF packages + add-ons + finish, tint products → render classes, shades per zone, visor strip, sunroof, services). Code: `src/config/domain.ts` (types + zod), `src/features/catalog/` (defaults, overrides merge, selectors).

```ts
interface Configuration {
  vehicle: VehicleId;
  paint: { id: string } | { custom: true; hex: string; finish: PaintFinish };
  ppf: { package: PpfPackage; finish: PpfFinish; addons: PpfAddon[] };
  tint: { productId: string | null; windshield: Vlt | null; visorStrip: boolean;
          frontSide: Vlt | null; rearSide: Vlt | null; rearWindshield: Vlt | null;
          sunroof: Vlt | null | 'follow-rear' };
  services: { id: ServiceId; tier?: string }[];
}
```

IDs are string-literal unions shared by UI, 3D, DB, and email. **There is no separate numeric mapping layer** (legacy bug source, §10). The URL holds the whole configuration (`src/features/configurator/state/url.ts`), validated field by field against the tenant's catalog.

**Rendered in v1:** paints (all four finishes + custom picker), PPF `partial-front` / `full-front` / `full-body` + gloss/matte finish, tint classes, shades and zones (incl. visor strip, sunroof). **Listed only (summary + lead):** `track` (renders as `full-front` until a vehicle defines A-pillar/rocker regions), PPF add-ons, services.

### 6.3 Vehicle config registry
One file per vehicle in `src/features/vehicles/` (plain data, shared by the asset pipeline, tests and engine). The engine is generic and contains no `if (vehicle === ...)`.

```ts
export const suv = {
  id: 'suv',
  label: 'SUV',
  source: 'legacy/public/Ford_Bronco_(Mk6)_(U725)_4door_Raptor_2022-LP2.glb', // read-only, §9
  modelUrl: '/models/suv.v1.glb',
  forward: [0, 0, -1],                     // object-space forward axis
  zones: {
    paint: ['body', 'door', 'PPF-1', /* … paint-material meshes only */],
    glass: {
      windshield: ['window_front'],
      frontSide: ['window_side'],
      rearSide: ['windowglass_black-1', 'windowglass_black-2', 'windowglass_black-3', 'windowglass_black-4'],
      rearWindshield: ['window_rear'],
    },
    plate: ['LicPlate01__LicPlate_white', /* … */], // blanked by the pipeline, kept named
  },
  ppf: {                                    // object-space clip planes along `forward`
    'partial-front': { from: 1.567 },       // hood front edge − 0.5 m
    'full-front': { from: 0.947 },          // fender/door seam
  },
  hidden: ['logo_raptor', 'logo_rear_02'],  // brand marks, removed by the pipeline (white-label)
} satisfies VehicleConfig;
```

- **Exact, stable node names only**: the source node name, or `{node}__{material}` from the pipeline's split step. Never three.js index names (`…_0_12`), never substring/keyword matching. `pnpm assets:inspect {vehicle}` lists the names.
- **PPF is region-based, paint only.** A kit = every `zones.paint` mesh, clipped in object space: a fragment is covered when `dot(position, forward) >= ppf[kit].from`. `full-car` = all paint, no clip. PPF never applies to glass, chrome, matte metal or trim. Planes are measured per model (partial-front: 0.5 m behind the hood's front edge; full-front: the fender/door seam) and checked with highlight renders.
- Glass zones cover every tinted pane; extra panes join an existing zone (the pickup's sunroof `window_top` follows `rearSide`).
- No `trim` zone (YAGNI): the models' own trim materials are kept.
- Camera presets are derived from the model's bounds and `forward`; per-vehicle overrides only if a preset looks wrong (the interior camera, §6.5, is Phase 4).
- `tests/unit/vehicle-registry.test.ts` fails if a registry name is missing or ambiguous in the built GLB, a brand mark survived, a paint mesh isn't paint material, or a §9 budget is exceeded.

### 6.4 Rendering rules
- `useGLTF(url)` → **clone the scene** per mount. Never mutate the cached scene.
- On load, bind zones once to `Map<zone, Mesh[]>` and create materials **once**: one paint material, one PPF material, one glass `ShaderMaterial` per glass zone.
- Changes only update existing materials (`color.set`, `uniforms.alpha.value`, `roughness` for matte PPF) and call `invalidate()`. No material creation in effects or render.
- `<Canvas frameloop="demand" dpr={[1, 2]}>`, `PerformanceMonitor` to drop dpr on weak devices.
- Lighting: one baked "night studio" PMREM (`engine/studio.ts`): the CC0 1k HDR at low intensity + a neutral fill dome + softbox strips (overhead and side lines give dark gloss paint its form), shared by paint and the glass shader. Baked at **build time** (`pnpm assets:bake-env`) into `public/env/studio.v{n}.ktx2` (RGBA16F cube with its prefiltered mips, half-float mantissa rounded to 6 bits, zstd: 195 KiB; renders within 2/255 of the lossless cube, accepted 2026-11-29); the browser only uploads it (no HDR download, no PMREM passes). Khronos PBR Neutral tone mapping keeps catalogue colours true. `ContactShadows` (frames={1}). No `Stage`, no real-time shadow maps, no external HDR CDN.
- Dispose geometries/materials/textures when switching vehicles.
- Prefetch other vehicles (network only, into the HTTP cache) only while the vehicle step is open (after the first model is on screen, when idle) or on hover/focus of a vehicle option. Never when `navigator.connection.saveData` is true or `effectiveType` is `slow-2g`/`2g`/`3g` (`configurator/prefetch.ts`).
- **Poster first:** a build-time pre-rendered image per vehicle and layout (`pnpm assets:posters`: default configuration, overview camera, `public/posters/`) is in the server HTML and paints immediately (the page's LCP). The 3D viewer and its three.js chunk start automatically when the browser is idle (not on user interaction) and crossfade in when the first frame with the vehicle is drawn (instant with `prefers-reduced-motion`). three.js/drei are imported only inside the lazily loaded viewer.
- **UI responsiveness (INP):** the step panel renders the step through `useDeferredValue` (store updates via `useSyncExternalStore` are always synchronous, so `startTransition` around `setStep` would not help); step components are memoized and use narrow store selectors; the layout selects only what it needs (`step === 'contact'`); the viewer defers vehicle switches; option changes and camera moves request the WebGL frame after the next paint.
- Real loading progress (`useProgress`) with a branded loader; error boundary for model load failure with retry.
- Tint film type affects rendering: ceramic = slightly lower reflectance/clearer tint color than standard.

### 6.5 Creative features (in priority order)
1. **Camera per step** (mentioned above).
2. **PPF zone highlight:** hovering a kit pulses/outlines the covered zones.
3. **Driver's-seat view:** interior camera that shows how dark the tint looks from inside.
4. **Day / night** environment toggle.
5. **Snapshot:** a PNG of the current build (`gl.domElement.toDataURL` with `preserveDrawingBuffer` only during capture), attached to the lead and downloadable.
6. **Share link** (URL state).

## 7. Design direction — "Night Studio Showroom"

- Dark studio scene, real reflections, the car is the only bright object. UI is light glass panels that never cover the car.
- Tenant brand color is the **accent only** (CTA, selected state). Neutrals carry the rest.
- Typography: a display face (e.g. Orbitron or similar) **only** for headings and big numbers (`35%`). Inter or Geist for body text.
- Motion: CSS transitions + camera animation. No animation library.
- **Platform hero:** one sticky canvas, and scrolling drives a timeline: car rotates → paint changes → PPF zones shimmer → windows darken → CTA. Use a scroll-progress value fed into the store. Respect `prefers-reduced-motion` (static sequence of frames instead).
- **Tenant hero:** same component, tenant colors, CTA "Design yours" → `/configure`.
- Accessibility: Radix Slider with snap steps and labels, full keyboard support, visible focus, AA contrast on glass panels.

## 8. Data model (Drizzle, MVP)

```ts
tenants     { id, slug (unique), name, status: 'active'|'suspended', brand jsonb { logoUrl, primary, accent, radius },
              contact jsonb { email, phone, address, hours }, notificationEmail, createdAt }
domains     { id, tenantId, host (unique), verifiedAt }                      // phase 4
users       // owned by Better Auth, plus platformRole: 'super_admin' | null
memberships { userId, tenantId, role: 'owner'|'staff' }                       // PK (userId, tenantId)
invitations { id, tenantId, email, role, tokenHash, expiresAt, acceptedAt, revokedAt, invitedBy, createdAt }
catalog     { tenantId (PK), overrides jsonb (CatalogOverrides), updatedAt }
              // ONLY the tenant's differences from the platform default catalog
              // (src/features/catalog/defaults.ts, versioned); merged on read (CATALOG.md §5)
galleryImages { id, tenantId, url, thumbUrl, width, height, caption, vehicle, sortOrder, createdAt }
leads       { id, tenantId, status, customer jsonb { fullName, email, phone, zip },
              vehicleInfo jsonb { year, make, model }, configuration jsonb (Configuration),
              snapshotUrl, notes, source: 'configurator'|'contact', createdAt, updatedAt }
              index (tenantId, createdAt desc), index (tenantId, status)
leadEvents  { id, leadId, type: 'status_change'|'note', payload jsonb, userId, createdAt }
platformLeads { id, name, email, company, message, createdAt }               // "request access" form
```

- `configuration` is validated with the same zod schema as the client before insert.
- Every dashboard query is scoped by the session's `tenantId` (one helper `requireTenant()`; no raw queries without it). Admin routes use `requireSuperAdmin()`. Suspended tenants: the site shows an "unavailable" page and the lead action rejects.
- Invitation tokens are stored hashed (only the email link holds the raw token).
- One `paints` source of truth: the swatch hex **is** the 3D colour (legacy had mismatched values). Enforced by the dev paint strip (`/dev/paint-strip`): gloss renders within ΔE ≈ 2 of the swatch on average.
- Invalid stored overrides are logged and ignored (the tenant gets the defaults, never a broken configurator).
- Leads store the resolved configuration **and** display names at submit time (a later rename must not change old leads).

### Lead submission (server action)
`submitLead(input)` → Turnstile verify → zod parse → resolve tenant from host (never from the client payload) → insert lead → upload snapshot to R2 → send tenant email + customer confirmation (Resend) → return `{ ok, leadId }`. Errors return typed results, not thrown strings.

## 9. Assets

**Quality over triangle count.** No simplification of paint, glass, or any visible exterior mesh (meshoptimizer simplification visibly smears shading on these models, even at its default error). A normal-aware simplifier may be tried on interior/underbody meshes only, accepted only if a before/after render diff passes.

**Budgets (per model):**
- Size ≤ 4.5 MB (meshopt), served with `Cache-Control: public, max-age=31536000, immutable`. Brotli is a deployment task (§13): `next start` does not compress `.glb`, and Vercel does not document `model/gltf-binary` as compressible.
- Draw calls ≤ 120 (`renderer.info.render.calls`).
- Frame: 60 fps desktop, ≥ 30 fps on a mid-range phone (measured and reported, not assumed).

**Pipeline** (`pnpm assets:build`, `scripts/assets/` (see its README), sources read-only from `legacy/public`; the stock `optimize` command merges meshes and destroys the names the registry binds to):
1. **Split** every multi-primitive mesh into one node per material, named `{node}__{material}`. These are the stable names the registry uses (three.js keeps `__`; it strips `.` `:` `/` `[` `]`). Index-suffixed names three.js generates for primitives (`…_0_12`) are never used.
2. **Strip transmission**: `KHR_materials_transmission`/`volume` → plain alpha-blended material, so three.js never runs the transmission pass (it re-renders the opaque scene; the SUV went from 1.63M to 0.83M triangles per frame). Glass zones get the tint `ShaderMaterial` at runtime anyway.
3. **Remove `hidden`** nodes (brand marks: logos, badges, model text) listed in the vehicle config (white-label, D1).
   Licence plates keep their geometry and name but get one blank material (the tenant's name may be printed later).
   **Texture edits** (`textureEdits[]` in the vehicle config): brand marks baked into textures that customers can see (tyre sidewall lettering, caliper lettering, dashboard screen) are painted out on the pipeline's copy (colour, border-median or radial-median fill over a UV rect/annulus). Each edit is checked with UV-usage overlays and before/after close-ups. Atlas regions that no triangle samples are painted out too (2026-11-30, coupe v5: model name, brand wings and name, caliper and audio-brand lettering): they are not rendered, but anyone can open the downloaded GLB. Brand names in material names are replaced (`renameMaterials`). **Build checks** (also in `vehicle-registry.test.ts` against the files in `/public`): the glTF JSON contains none of `BRAND_TERMS` (`src/features/vehicles/white-label.ts`), and every `rect` edit is still uniform in the final, resized WebP texture. Open (separate decision, licence/model): the coupe's boot-lid recess and steering-wheel emblem are geometry, not textures.
4. **Join** everything that is not a registry mesh by material (`flatten` + `join` with a filter); registry meshes stay named and unjoined. No `instance()`: `EXT_mesh_gpu_instancing` rendered the coupe wheels wrong.
5. **Pack**: lossless `weld`, `prune`, meshopt compression, **WebP textures** (sharp via gltf-transform `textureCompress`, quality 80; original resolutions except the per-vehicle `textureCaps`, below). The browser decodes them; there is no texture transcoder and nothing under `/basis/`. Output: versioned `public/models/{vehicle}.v{n}.glb`.

   **Decision 2026-11-30: WebP replaces KTX2 (reverses the 2026-11-28 choice below).** Reason: on 4G the Basis transcoder (JS + wasm, ≈ 242 KB transferred) was only fetched after the GLB arrived, putting ≈ 0.4–0.6 s of download + wasm start-up on the critical path to the first 3D frame. Preloading it (variant A) made the 3D frame ≈ 0.2–0.3 s earlier but delayed the GLB by ≈ 0.22 s (shared bandwidth). WebP (variant B) removes the step entirely. Measured in one session, production build, 4G 9 Mbps / 170 ms, 4× CPU, median of 5:

   | | KTX2 (ETC1S) | A: KTX2 + transcoder preload/warm-up | **B: WebP** |
   |---|---|---|---|
   | Hero interactive 3D | 4309 ms | 4076 ms | **3839 ms** (−470) |
   | Coupe `/configure` interactive 3D | 4300 ms | 3982 ms | **3758 ms** (−542) |
   | Model finished (hero / configure) | 3163 / 3276 ms | 3399 / 3492 ms | **2982 / 3102 ms** |
   | GLB (file / transferred) | 2.65 MB / 1932 KB | same | **2.42 MB / 1709 KB** |
   | GPU memory, the coupe's 17 textures | ≈ 8.6 MiB (BC7 on desktop; ≈ 4.3 MiB ETC1/ETC2 on phones) | same | **≈ 35.6 MiB** (RGBA8 + mips) |

   Accepted cost: ≈ +27 MiB of GPU memory before the caps below, on one model, with one WebGL canvas per page (the SUV and pickup have no textures). Unchanged: the longest task between the GLB arriving and the first 3D frame (≈ 175 ms at 4× CPU: the synchronous part of `compileAsync`, or the reveal frame) is the same with KTX2 (177–180 ms) and WebP (172–177 ms), so uploading uncompressed textures adds nothing measurable; hero scroll keeps 0 ms long tasks. Screenshots of the four `/configure` presets and the five hero frames: mean |Δ| 0.03–0.05 / 255, no visible difference. The studio environment stays KTX2 (raw RGBA16F + zstd), which three's `KTX2Loader` reads without the transcoder. `tests/unit/vehicle-registry.test.ts` fails if a served model uses `KHR_texture_basisu`.

   **Texture caps (2026-11-30, `textureCaps` in the vehicle config; the build fails if a capped texture is shared with another material).** WebP textures are RGBA8 on the GPU, so textures larger than their on-screen use are downscaled (Lanczos) before encoding. Coupe: `Misc` 1024² → 256² (engine bay, hidden under the closed bonnet), `Leather` 1024² → 512² (seat grain; 256² looked flat from the driver's seat), `Chassis` 1024² → 512² (only the brake calipers sample it). `Gauges` (1024×512) and `Tire_Sidewall` (1024²) stay full size: the driver's-seat view (Phase 4) puts the gauges in front of the camera. Result: model 2.42 → **2.20 MB** (1709 → 1501 KB transferred), texture GPU memory 35.6 → **22.6 MiB** (`renderer.info.memory.textures` 21 either way). Screenshots vs the uncapped build (four `/configure` presets, five hero frames, two driver's-seat views of the dashboard and the seats): mean |Δ| ≤ 0.01 / 255 everywhere except the seat view, 0.78 / 255 with `Leather` at 512² (0.91 at 256²): at arm's length the grain is kept but its finest pores are softer than at 1024² (+4 MiB GPU for full size). `perf:ux` (4G, 4× CPU, median of 5), measured with `Leather` at 256²: platform home LCP 832 ms, INP 72 ms, CLS 0, 3D 3.44 s; `/configure` coupe 3.42 s, SUV 3.91 s, pickup 3.74 s (LCP 752–760 ms, INP 56–72 ms, CLS 0) ✅. `Leather` at 512² adds 9.6 KB (≈ 9 ms at 9 Mbps). Interleaved A/B, 256² vs 512² (same session, 5 rounds each, median): `/configure` coupe 3D 3508 vs 3487 ms, hero 3455 vs 3480 ms, so no measurable difference. `perf:ux` with 512² (later the same day, the whole machine slower, unchanged SUV and pickup included): home LCP 1084 ms, INP 136 ms, 3D 4.56 s; `/configure` coupe 4.23 s, SUV 4.14 s, pickup 3.93 s (LCP 772–896 ms, INP 72–128 ms, CLS 0) ✅.

   Superseded, KTX2 vs WebP (2026-11-28, coupe): 17 textures, 470 KiB WebP → 694 KiB ETC1S (q128; q255 was 1003 KiB with no visible gain); model 2.42 → 2.65 MB. GPU memory for those textures ≈ 38 MB (WebP decoded to RGBA8 + mips) → ≈ 5–9 MB. Close-up renders (wheel, headlight, dashboard) vs WebP: mean |Δ| 0.3–0.9 / 255, ≤ 0.54 % of pixels > 24 / 255, no visible difference. No model has normal or ORM maps today.

The build fails if any registry or `hidden` name is missing from its source model; the mesh-name test (§6.3) checks the built files.

- Prefer Meshopt over Draco (faster decode, good on mobile). drei's `useGLTF` supports it.
- Replace `bgImage.svg` / `bgMobileScreen.svg` (1.6MB raster-in-SVG each) with AVIF/WebP, or drop them in favor of the studio scene.

Measurements (2026-11-28, headless Chromium, glass zones on a stand-in shader):

| Model | Source | Built (meshopt) | Brotli | Draw calls | Triangles / frame |
|---|---|---|---|---|---|
| Coupe (`Car.glb`) | 13.3MB, 294k tris, 110 meshes | 2.44MB, 292k, 55 meshes | 1.67MB | 131 → 62 | 309k → 304k |
| SUV (Bronco LP2) | 20.6MB, 764k tris, 157 meshes | 3.57MB, 754k, 37 meshes | 2.06MB | 342 → 43 | 1.63M → 0.83M |
| Pickup (Sierra LP2) | 22.1MB, 607k tris, 178 meshes | 3.42MB, 573k, 37 meshes | 1.92MB | 383 → 40 | 1.28M → 0.63M |

## 10. Legacy bugs — do NOT port these

1. `new THREE.Color()` created in render and used as an effect dependency → material/shader recreation every render, GPU leak (`GLBModel.tsx:38`).
2. Keyword matching (`"side"`, `"door"`) classifies glass as body → PPF/paint overwrites windows (`utils/bodyKit.ts:95`).
3. PPF id mismatch: UI `"partial"` vs submit mapping `"partial-front"` → partial kit was submitted as "none" (`ModalSubmitSelection.tsx:117`). `ppfOtherColor` never submitted. Summary compared to `'no'` instead of `'none'`.
4. Module-level `CubeTextureLoader` requesting six non-existent `/px.jpg…` files (`utils/tint/basic-operations.ts:85`).
5. Component defined inside a component (`TintSlider` in `WindowTint.tsx:108`) → remount on every change, breaks slider drag.
6. Paint swatch hex ≠ rendered hex (`ColorPicker.tsx` vs `getCarColor`).
7. Disposing shared cached materials then reusing them. Mutating the `useGLTF` cached scene. Cloning all geometry "just in case".
8. Hardcoded API URLs, mixed axios/fetch, no response validation, `strict: false`, `console.log` in hot paths.

## 11. Phases & acceptance criteria

Estimates are rough guesses for one developer, not measured.

**Phase 1 — Foundation (≈1 week)**
- New Next.js repo, TS strict, ESLint, Prettier, Vitest, Playwright, pnpm, CI (typecheck + lint + test).
- Drizzle + Neon, schema §8, migrations, seed with one demo tenant.
- `proxy.ts` host → tenant resolution. Tenant layout injects brand CSS variables.
- Better Auth + dashboard shell with `requireTenant()`, admin shell with `requireSuperAdmin()`.
- `pnpm admin:create` script. Admin: create tenant + invite owner + accept invitation flow.
- ✅ `demo.localhost:3000` renders the demo tenant home. Unknown host 404s. Dashboard/admin unreachable without the right role. A new tenant can be created and its owner can log in from the invite email, end to end.

**Phase 2 — 3D engine + configurator (≈1.5–2 weeks)**
- Asset pipeline (§9), vehicle registry (§6.3) with mesh-name test.
- Viewer per §6.4, Zustand store, URL sync, stepper UI desktop + mobile.
- Summary + lead form + `submitLead` + Resend emails.
- ✅ Each model within the §9 budgets (size, draw calls, fps measured on desktop and a mid-range phone; the phone measurement is deferred to the pre-launch checklist, §13). Changing any option creates zero new materials (verify with `renderer.info.programs`). Lead appears in DB with the exact configuration. Real-UX metrics on `/configure` (mobile, **simulated 4G = 9 Mbps down, 170 ms RTT, 4× CPU**, median of 3, `pnpm perf:ux`): **LCP < 2.5 s, INP < 200 ms (aim ~150 ms), CLS < 0.1, interactive 3D ≤ 5 s** (first frame with the vehicle: the `configurator:3d-interactive` mark; the poster covers the wait). Slow 4G (1.47 Mbps) is not a target: there the poster and UI must stay usable (LCP, INP, CLS budgets; `pnpm perf:ux <url> slow4g`).
  - This replaces "Lighthouse mobile performance ≥ 80": after the build-time lighting bake, KTX2 textures and poster-first, Lighthouse mobile stayed at 65–66 (TBT 4–7 s → 1.7 s; its simulated LCP charges JS evaluation at 4× CPU to the poster, whose real paint is at ~0.6 s).
  - Measured 2026-11-29 (production build, Chromium, GPU on; studio environment 195 KiB). 4G: LCP 0.74–0.92 s ✅, INP 56–72 ms ✅, CLS 0 ✅, interactive 3D 3.72–4.17 s ✅. Slow 4G: LCP 1.83–1.92 s ✅, INP 80–88 ms ✅, CLS 0 ✅ (interactive 3D ~18–19 s, not budgeted). With the 598 KiB environment, interactive 3D was 4.14–4.92 s.
  - INP is guarded in CI by `tests/e2e/responsiveness.spec.ts` (a step change must not render the new step inside the click); `pnpm perf:inp <url>` gives the per-interaction timings (exit code 1 at ≥ 200 ms).

**Phase 3 — Sites + dashboard (≈1.5 weeks)**
- Platform pages §5 with the scroll-driven hero. Tenant pages §5.
- Dashboard: leads list/detail/status/notes, branding settings with preview, catalog settings (incl. film spec text), gallery upload.
- Admin: tenant detail, suspend/reactivate, platform leads inbox.
- ✅ Branding change is visible on the tenant site without redeploy. The full flow passes in Playwright: visit tenant → configure → submit → lead visible in dashboard.
  - Done 2026-11-29: `tests/e2e/full-flow.spec.ts` (visit → configure → submit → lead in the dashboard → status change → branding change on the site), plus platform, tenant site, dashboard, settings, admin, SEO, keyboard and one-WebGL-context specs.
  - Design decisions recorded with the work: Volt Cyan platform accent; hero effects only in a hero-only shader variant (`HERO_FX`; the configurator's program is pinned to its Phase 2 source); one WebGL canvas per page; reduced motion = baked frames, no WebGL; lead status transitions `new → contacted → booked → done`, any open → `lost`, `lost → contacted`; uploads never through server actions (docs/STORAGE.md); canonical URL = primary verified domain, else the subdomain.
  - Budgets (production build, Chromium, GPU on, 4G 9 Mbps / 170 ms, 4× CPU, median of 3), measured 2026-11-29 at the end of step 5 and re-measured at the end of step 10 (with unrelated builds running on the same machine, hence the spread):
    - Platform home: LCP 0.77–0.94 s, INP 64–80 ms, CLS 0, hero interactive 3D 4.26–4.91 s ✅ (≤ 5 s).
    - Tenant home: LCP 0.66–0.68 s, INP 48 ms, CLS 0 ✅ (no 3D above the fold).
    - `/configure`: LCP 0.74–0.86 s, INP 64–128 ms, CLS 0, interactive 3D 3.84–4.80 s ✅.
    - Hero scroll (`pnpm perf:hero-scroll`, ≥ 50 fps, no task > 100 ms, INP < 200 ms): desktop 59.7 fps, 4× CPU 57.6–59.6 fps, iPhone 15 Plus size at 4× CPU 58.8–59.7 fps ✅.

**Phase 4 — Creative + scale (≈1–1.5 weeks)**
- PPF highlight, driver's-seat view, day/night, snapshot, share link.
- Custom domains (`domains` table + Vercel Domains API), team invites.
- ✅ `prefers-reduced-motion` respected. Snapshot attached to the lead email.

## 12. Open questions

All earlier questions are resolved (D8–D13). Still to decide before the related phase:
- Platform name and domain (D8), needed before deploying to production.
- Billing provider and plans (D11), not before Phase 4.

## 13. Pre-launch checklist

Must be done (and reported) before the first production launch:
- **Phone performance:** measure the §9 frame budget (≥ 30 fps) on a real iPhone (15 Plus, Safari) and a mid-range Android (Chrome), on a preview deployment with `?perf=1`: each vehicle, a heavy build (matte full-front PPF + ceramic tint), 10 s idle and 10 s orbiting; report fps 10 s, p95 frame time, draw calls, triangles and dpr.
- **Models on the CDN (deployment):** move `public/models/*` to Cloudflare R2 behind a CDN, versioned names and `Cache-Control: public, max-age=31536000, immutable` kept, served with brotli. Verify with `curl -sI -H "Accept-Encoding: br" <model url>` → `Content-Encoding: br`.
- **Model licences:** resolve the "unknown" licences in ASSETS.md (blocks launch).
- **Uploads (R2):** bucket, public domain, scoped API token, CORS for `PUT` from the platform origin, lifecycle rule `tmp/` → delete after 1 day (docs/STORAGE.md). Then one real upload end to end on a preview (logo + gallery photo).
- **Platform site settings:** `DEMO_TENANT_SLUG` (an active demo shop) and `PLATFORM_LEADS_EMAIL` (who gets access requests).
- **Hero budget margin:** the platform hero's interactive 3D sits at 4.3–4.9 s of the 5 s budget on 4G + 4× CPU; re-measure on the preview deployment (real CDN, brotli) before launch.
