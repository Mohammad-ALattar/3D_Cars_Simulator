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
| File storage | Cloudflare R2 (S3 API) | Tenant logos and hero images. GLB models stay as static, versioned assets. |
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
  (platform)/            marketing site (SSG)
    page.tsx             /
    features/  how-it-works/  demo/  contact/
    login/               no public signup (D9)
  (dashboard)/dashboard/ auth-protected
    page.tsx             overview
    leads/  leads/[id]/
    settings/branding/  settings/catalog/  settings/team/
  (admin)/admin/         super admin only (users.platformRole = 'super_admin')
    page.tsx             overview
    tenants/  tenants/[id]/  platform-leads/
  invite/[token]/        accept invitation, set password
  (tenant)/sites/[tenant]/   reached only via the proxy rewrite
    page.tsx             tenant home
    configure/           3D configurator (client-only)
    services/            PPF + tint explained
    contact/
  api/                   only for webhooks / things server actions can't do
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

```ts
type VehicleId = 'coupe' | 'suv' | 'pickup';
type PpfKit = 'none' | 'partial-front' | 'full-front' | 'full-car';
type PpfFinish = 'gloss' | 'matte';                 // replaces legacy "Other PPF color"
type TintFilm = 'standard' | 'ceramic' | 'ceramic-i3' | 'air-ceramic-i3';
type Vlt = 5 | 20 | 35 | 50 | 70 | 100;             // 100 = no tint

interface Configuration {
  vehicle: VehicleId;
  paint: string;                                    // paint color id from catalog
  ppf: { kit: PpfKit; finish: PpfFinish };
  tint: { film: TintFilm; windshield: Vlt; frontSide: Vlt; rearSide: Vlt; rearWindshield: Vlt };
}
```

IDs are string-literal unions shared by UI, 3D, DB, and email. **There is no separate numeric mapping layer** (legacy bug source, §10).

### 6.3 Vehicle config registry
One file per vehicle. The engine is generic and contains no `if (vehicle === ...)`.

```ts
export const bronco = {
  id: 'suv',
  label: 'SUV',
  model: { url: '/models/bronco.v1.glb', scale: 1, rotationY: Math.PI, offsetY: -0.5 },
  zones: {
    paint: [/* exact mesh names */],
    trim: { black: [/* ... */], carbon: [/* ... */] },
    glass: {
      windshield: ['window_front'],
      frontSide: ['window_side'],
      rearSide: ['windowglass_black-1', 'windowglass_black-2', 'windowglass_black-3', 'windowglass_black-4'],
      rearWindshield: ['window_rear'],
    },
    ppf: { 'partial-front': ['ppf-1'], 'full-front': ['ppf-1', 'ppf-2', 'rear_view_mirror_body'] },
  },
  cameras: { overview: {...}, front: {...}, side: {...}, interior: {...} },
} satisfies VehicleConfig;
```

- **Exact mesh-name lists, no substring/keyword matching.** Extract the names from the legacy `useWindowElements.tsx` and `utils/bodyKit.ts`, then verify each one against the GLB. A dev-only script lists the mesh names of a GLB.
- `full-car` PPF = `zones.paint` (never glass).
- Add a test that fails if any configured mesh name is missing from its GLB.

### 6.4 Rendering rules
- `useGLTF(url)` → **clone the scene** per mount. Never mutate the cached scene.
- On load, bind zones once to `Map<zone, Mesh[]>` and create materials **once**: one paint material, one PPF material, one glass `ShaderMaterial` per glass zone.
- Changes only update existing materials (`color.set`, `uniforms.alpha.value`, `roughness` for matte PPF) and call `invalidate()`. No material creation in effects or render.
- `<Canvas frameloop="demand" dpr={[1, 2]}>`, `PerformanceMonitor` to drop dpr on weak devices.
- Lighting: self-hosted 1k HDR via `<Environment files=...>` + `ContactShadows` (frames={1}). No `Stage`, no real-time shadow maps, no external HDR CDN.
- Dispose geometries/materials/textures when switching vehicles.
- After first model load, preload the other two on `requestIdleCallback`.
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
catalog     { tenantId (PK), vehicles text[], ppfKits text[], paints jsonb[] { id, name, hex },
              films jsonb[] { id: TintFilm, enabled, name, subtitle, specs: { label, value }[] } }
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
- One `paints` source of truth: the swatch hex **is** the 3D color (legacy had mismatched values).

### Lead submission (server action)
`submitLead(input)` → Turnstile verify → zod parse → resolve tenant from host (never from the client payload) → insert lead → upload snapshot to R2 → send tenant email + customer confirmation (Resend) → return `{ ok, leadId }`. Errors return typed results, not thrown strings.

## 9. Assets

- Delete `*-LP.glb` duplicates (~43MB, unused).
- Optimize with `@gltf-transform/cli` as a script: `optimize --compress meshopt --texture-compress webp`, plus `simplify` on parts never seen (underbody, hidden interior). **Budget: < 4MB and < 250k triangles per vehicle.** Measure before/after and record them in the PR.
- Prefer Meshopt over Draco (faster decode, good on mobile). drei's `useGLTF` supports it.
- Versioned filenames (`bronco.v1.glb`) + `Cache-Control: public, max-age=31536000, immutable`.
- Replace `bgImage.svg` / `bgMobileScreen.svg` (1.6MB raster-in-SVG each) with AVIF/WebP, or drop them in favor of the studio scene.

Current measurements (uncompressed, no Draco/Meshopt):

| Model | Size | Triangles | Meshes |
|---|---|---|---|
| Car.glb (Coupe) | 13.3MB | 294k | 28 (58 materials) |
| Bronco LP2 (SUV) | 20.6MB | 764k | 151 |
| Sierra LP2 (Pickup) | 22.1MB | 607k | 171 |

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
- ✅ Each model < 4MB. Changing any option creates zero new materials (verify with `renderer.info.programs`). Lead appears in DB with the exact configuration. Lighthouse mobile performance ≥ 80 on `/configure`.

**Phase 3 — Sites + dashboard (≈1.5 weeks)**
- Platform pages §5 with the scroll-driven hero. Tenant pages §5.
- Dashboard: leads list/detail/status/notes, branding settings with preview, catalog settings (incl. film spec text), gallery upload.
- Admin: tenant detail, suspend/reactivate, platform leads inbox.
- ✅ Branding change is visible on the tenant site without redeploy. The full flow passes in Playwright: visit tenant → configure → submit → lead visible in dashboard.

**Phase 4 — Creative + scale (≈1–1.5 weeks)**
- PPF highlight, driver's-seat view, day/night, snapshot, share link.
- Custom domains (`domains` table + Vercel Domains API), team invites.
- ✅ `prefers-reduced-motion` respected. Snapshot attached to the lead email.

## 12. Open questions

All earlier questions are resolved (D8–D13). Still to decide before the related phase:
- Platform name and domain (D8), needed before deploying to production.
- Billing provider and plans (D11), not before Phase 4.
