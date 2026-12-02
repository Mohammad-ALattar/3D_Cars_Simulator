# Engineering bar

> These rules are binding for all code in this repo (PLAN D17). Every agent and developer reads this file before
> changing code. [PLAN.md](PLAN.md) says _what_ to build; this file says _how_.
>
> Each rule names its **enforcement**: the lint rule, test or CI job that checks it. A rule marked
> _(from Phase 4 step N)_ is documented now and becomes enforced in that step. Until then, follow it by hand.
>
> To change a rule, change this file in the same PR as the code, with the reason.

## 1. Structure

| Rule | Enforcement |
|---|---|
| **Feature-first.** Product code lives in `src/features/<feature>/` (configurator, catalog, vehicles, site, marketing, dashboard, …). Code shared by several features goes in `src/components` (UI only) or `src/lib` (cross-cutting, mostly server). | Review |
| **Public surface = a feature's root files; its sub-folders are private.** Outside a feature, import only `@/features/x` (`index.ts`) or `@/features/x/<root file>`. Inside, import anything. A folder with no files of its own is a namespace whose sub-folders are features (`dashboard/leads`, `dashboard/settings`). Tests and `scripts/` may import internals. | ESLint `no-restricted-imports`, generated per feature in `eslint.config.mjs`; `tests/unit/eslint-boundaries.test.ts` |
| **`index.ts` is light and isomorphic:** types, pure functions, constants and server-safe components. No three.js/R3F, no `'use client'` modules. A heavy or client-only piece gets **its own 1:1 root entry** (e.g. `configurator/viewer.ts`, `configurator/context.ts`). Never group client components into one barrel: every client module a page imports ends up in that page's client bundle. | `tests/unit/server-boundaries.test.ts` |
| **Server-only code.** No client component may reach (through runtime imports) the DB, `src/env.ts`, email, storage drivers, auth or any module marked `import 'server-only'`. Server actions (`'use server'`) are references, not bundled code. A module that touches the DB, email or storage imports `'server-only'`, unless a CLI script needs it (`server-only` throws outside Next's server build). | `tests/unit/server-boundaries.test.ts` (on the real import graph; type-only imports ignored) |
| `app/` holds routing only: pages, layouts, route handlers and server actions. Logic goes in features or `src/lib`, so it can be tested without Next. | Review |
| `legacy/` is read-only reference (CLAUDE.md). | Excluded from every tool |

## 2. TypeScript

| Rule | Enforcement |
|---|---|
| `strict` on. No `any`: use `unknown` and narrow, or a zod schema. | `@typescript-eslint/no-explicit-any: error` |
| **No non-null assertions (`x!`)** in `src` and `scripts`. Where one is truly safe, disable the rule for that line with a reason: `// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- <why it can't be null>`. Tests are exempt. | ESLint; `tests/unit/lint-directives.test.ts` fails on any disable directive without `-- reason` |
| Type-only imports use `import { type X }`. | `consistent-type-imports` |
| IDs are string-literal unions shared by UI, 3D, DB and email. There is no numeric mapping layer (PLAN §6.2). | Review |

## 3. Data, validation, security

| Rule | Enforcement |
|---|---|
| **Validate with zod at every server boundary:** server actions, route handlers, stored jsonb read back, env, URL params, webhook bodies. Never trust a `typeof` check or a client-provided type. | Review; each action's input reaches the matrix test below with attacker-shaped values |
| **Authorize in every server action.** Tenant actions call `requireTenant()` (and `can()` for owner-only areas). Admin actions call `requireSuperAdmin()`. Public actions resolve the tenant from the proxy header, never from the payload. Every query is scoped by `tenantId`. | `tests/integration/action-authz.test.ts`: every exported action is listed with three expectations (anonymous, another tenant's resource, staff vs owner). A meta-test fails when a `'use server'` export is missing from the list. Guards are replaced with their real semantics, so a missing guard or tenant filter fails the test |
| **Rate-limit public actions:** lead submit, request access, share creation, the designs presign, CSP reports, unknown-host domain lookups. The client IP comes only from the platform's trusted header (`src/lib/rate-limit/client-ip.ts`), **never from the first `X-Forwarded-For` value**. Limits live in `RATE_LIMITS` (`src/lib/rate-limit/index.ts`), stored hashed in Postgres, off under `next dev`. | `tests/unit/client-ip.test.ts`, `tests/integration/public-rate-limit.test.ts` (incl. concurrency) |
| **Uploads never go through server actions:** presign → browser PUT → finalize, which checks the real format with sharp (docs/STORAGE.md). | Integration tests |
| **Headers:** nonce-based CSP from `proxy.ts`, HSTS (production), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`. Inline `<script>` (JSON-LD included) uses the request nonce. | `tests/unit/csp.test.ts`; `tests/e2e/security-headers.spec.ts`; the e2e run fails on any CSP violation report (`tests/e2e/global-teardown.ts`, with a canary proving reports arrive). **Enforcing.** The dev policy is looser (inline styles, `eval`), so a CSP change is also checked against a production build (every surface, both locales). Allowed on purpose: `'wasm-unsafe-eval'` (3D decoders), vaul's stylesheet by hash (`tests/unit/csp.test.ts` recomputes it from the installed vaul), zod in jitless mode (`src/lib/zod-jitless.ts`) |
| **Secrets only via env**, read through `src/env.ts` (zod-validated). `process.env` is allowed elsewhere only for `NODE_ENV` and `NEXT_PUBLIC_*`, and in `scripts/` and config files. Never commit `.env*` files with real values. | ESLint `no-restricted-syntax` (allowed: `NODE_ENV`, `NEXT_RUNTIME`, `VERCEL_ENV`, `NEXT_PUBLIC_*`) |
| **Dependencies:** no new dependency without approval and a written reason (PLAN §3 "Do not add"). `better-auth`, `@better-auth/core` and `auth` stay on the same exact version. | `tests/unit/deps.test.ts`; `pnpm audit:check` in CI: `pnpm audit --audit-level=high` minus `audit-allowlist.json` entries (`ghsa`, `reason`, `expires`); an expired entry fails |
| Errors from actions are typed results (`{ ok: false, code }`), not thrown strings. | Review |

## 4. Performance

| Rule | Enforcement |
|---|---|
| **UX budgets** (4G 9 Mbps / 170 ms, 4× CPU, mobile): LCP < 2.5 s, INP < 200 ms, CLS < 0.1, interactive 3D ≤ 5 s, in **both locales**. | CI `perf` job (LCP, CLS, INP gate; 3D reported only, CI has no GPU) _(from step 3)_; `pnpm perf:ux` locally and on previews, recorded in PLAN §11 |
| **JS budget per route:** compressed JS transferred on load must not regress by more than 10 % against `perf/bundle-baseline.json`. Updating the baseline is an explicit, reviewed commit (`pnpm perf:bundle --update`). | CI `perf` job _(from step 3)_ |
| **Server components by default.** `'use client'` only on the interactive leaf, and only the strings and data it needs are passed in as props, never a whole dictionary or catalog. | Review + bundle budget |
| Images via `next/image` (the poster `<picture>` is the documented exception: it is the LCP element with art-directed sources). Fonts via `next/font` only. | ESLint `@next/next/no-img-element` (raised from warn to error, step 2) |
| 3D: no material creation in render or effects; shader programs are pinned (engine-isolation spec); one WebGL canvas per page; three.js only inside lazily loaded viewers (PLAN §6.4). | e2e `engine-isolation`, `one-canvas`, `responsiveness` |

## 5. Internationalization and RTL

| Rule | Enforcement |
|---|---|
| **No user-visible string in components.** Strings live in `src/i18n/messages/<area>/{en,ar}.ts` (admin: `src/content/admin-copy.ts`, English only). `ar` is typed as `en`'s type: a missing key or a different function signature is a type error. Interpolation is a typed function, so each locale owns its word order. | `tsc` |
| **Reading messages:** server code `await getMessages(areaMessages)` (`src/i18n/server.ts`, locale from the proxy's header); client components `useMessages(areaMessages)` (`src/i18n/client.tsx`). Messages are imported, never passed from server to client as props (they contain functions). A client area ships both locales, so keep client-side areas small. Schemas shared with forms emit message **keys** (e.g. `name_required`), translated where they are shown. | Review |
| **Links:** public pages always carry the locale (`/ar/services`). Build links with `localizeHref(locale, '/services')`; shared chrome (`SiteHeader`, `SiteFooter`) does it for the links it gets. App pages (`/dashboard`, `/admin`, `/login`, `/invite`) have no locale and live in their own route tree (`app/(app)`, own root layout); server code redirects to them with `appRedirect(path)`. `typedRoutes` is off: public URLs differ from the route tree (host and locale rewrites). | e2e (`i18n.spec.ts`, `seo.spec.ts`) |
| **Logical CSS only:** `ms/me/ps/pe`, `start-/end-`, `text-start/end`, `border-s/e`, `rounded-s/e`. A physical class needs `// rtl-ok: <reason>` on the line (e.g. an off-screen honeypot). | `tests/unit/logical-css.test.ts` |
| Icons that imply direction use `<DirectionalIcon>` (flips in RTL). The 3D scene, orbit and camera paths never mirror. | Review + RTL e2e |
| **Numbers, dates, percentages, units and plurals** go through `src/i18n/format.ts` (`Intl`, Arabic with Western digits `ar-u-nu-latn`). No `toFixed` or string-concatenated units in UI. | Review |
| Phone numbers, emails, VLT values and product codes inside text are isolated with `<bdi>` or `dir="ltr"` (links and the email/tel inputs). Numeric ranges in specs and summaries ("7.5–8.5", "~30–40%") render through `isolateRanges` (`src/components/bidi.tsx`), so RTL never shows them reversed. | Review; unit `bidi` |
| Tenant content is `LocalizedText` and is read only through `localized(text, locale, tenantDefault)`. | Types |

## 6. SEO

| Rule | Enforcement |
|---|---|
| Every page exports `metadata`/`generateMetadata` through the helpers in `src/lib/seo/` (title, description per locale, canonical on the canonical origin, hreflang for the enabled locales + `x-default`, `openGraph.locale`). Never build a canonical from the request host. Share images render their text with sharp from an embedded font (`src/lib/og/card.ts`; next/og can't lay out Arabic). | `seo.spec.ts`, `i18n.spec.ts` |
| `robots.ts` and `sitemap.ts` are per host (and list locale alternates). Previews and shared designs are `noindex`. | `seo.spec.ts` |
| Structured data: `Organization` on the platform, `LocalBusiness` (AutomotiveBusiness) on tenant homes. | `seo.spec.ts`, `i18n.spec.ts` (JSON-LD carries the request's nonce: `src/components/json-ld.tsx`) |

## 7. Accessibility

| Rule | Enforcement |
|---|---|
| Keyboard access everywhere, visible focus, AA contrast (accent text uses `--primary-text`), one `h1` per page, labelled sections, `prefers-reduced-motion` respected (no WebGL in the reduced hero). | `a11y.spec.ts` runs in both Playwright projects (`chromium` = English browser, `chromium-ar` = Arabic browser, via `tests/e2e/i18n-fixture.ts`); the functional specs run in English |
| In RTL, tab order follows the visual order. | `tests/e2e/i18n.spec.ts` (tab order is right to left in the `/ar` header; no sideways overflow) |

## 8. Testing

| Rule | Enforcement |
|---|---|
| Pure logic → Vitest unit (`tests/unit`). DB-backed services → integration (`tests/integration`, real Postgres). Flows → Playwright (`tests/e2e`). | CI |
| **Every server action has tests:** the authz matrix entry plus behaviour tests for its success and error results. | `tests/integration/action-authz.test.ts` meta-test |
| A bug fix comes with a test that fails without the fix. | Review |
| e2e specs don't depend on each other or on timing; wait on state (`data-*` attributes, debug hooks), never on fixed sleeps, except to prove that something does _not_ happen. | Review |

## 9. Adding a vehicle

Adding a vehicle needs **only** a registry config and its source model. Everything else is derived or generated:

1. Put the licensed source model in the asset sources (record its licence in [ASSETS.md](../ASSETS.md) first).
2. Add `src/features/vehicles/<id>.ts` (`satisfies VehicleConfig`): label and description (`LocalizedText`), zones, PPF planes, `hidden`, `textureEdits`, `textureCaps`, `driverSeat`. Register it in `src/features/vehicles/index.ts`.
3. Run `pnpm assets:build` (→ `public/models/<id>.v1.glb`), then `pnpm assets:posters` and `pnpm assets:hero-stills` if it's the hero car.
4. Run `pnpm test`. `tests/unit/vehicle-registry.test.ts` checks the names, brand marks and budgets.

`VEHICLE_IDS`, the zod enums, the catalog defaults' vehicle list, the vehicle step's description and the poster paths are all derived from the registry. `tests/unit/add-vehicle.test.ts` registers a fixture vehicle and proves that nothing else needs editing _(from step 12, together with `driverSeat` and the localized description; until then, also add the id to `VEHICLE_IDS` in `src/config/domain.ts`, a `vehicles` entry in `src/features/catalog/defaults.ts` and a description in `src/features/configurator/ui/steps/VehicleStep.tsx`)_.

## 10. Git and review

- One branch per step or fix, from `origin/main`. Commit and push per step. Never merge, never force-push `main`. A force-push to a feature branch uses `--force-with-lease`, and it's explained first.
- Commit messages: Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`), describing the why.
- Before pushing: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm test:integration && pnpm test:e2e`. Perf-relevant changes also run `pnpm perf:ux` on a production build and record the numbers in the PR.
