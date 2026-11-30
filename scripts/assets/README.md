# Vehicle asset pipeline

`pnpm assets:build [coupe|suv|pickup]` builds `public/models/{vehicle}.v{n}.glb` from the source models.
Budgets, rationale and measurements: [PLAN §9](../../docs/PLAN.md). Licences: [ASSETS.md](../../ASSETS.md).

`pnpm assets:bake-env` bakes the studio lighting (`src/features/configurator/engine/studio.ts`) into
`public/env/studio.v{n}.ktx2` (see `bake-studio.ts`). Re-run it after changing `studio.ts`, bump the
version in the file name, and check the paint strip.

## Requirements

- No external tools for models: textures are encoded with `sharp` (a project dependency). CI never
  rebuilds models (the built files are committed).
- A GPU-capable Chromium (Playwright's) for `assets:bake-env`.

## Sources are read from `legacy/public` (read-only)

Each vehicle config (`src/features/vehicles/*.ts`) names its `source`, a path under `legacy/public`. The
build only **reads** it; nothing in `legacy/` is modified or copied (copying would add ~56 MB to the repo).
If a source file is missing, the build stops with a message naming the file and the config to fix.

## What the build does

1. **Split** multi-primitive meshes into one node per material, named `{node}__{material}`. These are the
   stable names the registry uses (three.js keeps `__`; it strips `.` `:` `/` `[` `]`).
2. **Validate** that every registry name (`zones.paint`, `zones.glass`, `zones.plate`) and every `hidden`
   name exists exactly once in the source. Fails otherwise.
3. **Strip transmission** (`KHR_materials_transmission`/`volume` → alpha blend): three.js never runs its
   transmission pass, which re-renders the whole opaque scene.
4. **Remove `hidden`** brand marks (logos, badges, model text).
5. **Blank licence plates**: same geometry, one plain `Plate_Blank` material; plates stay named.
   **Texture edits** (`textureEdits`): brand marks baked into textures are painted out on the build's copy
   (fill: colour, median of the surrounding border, or per-radius median for ring textures like tyre
   sidewalls). Before adding one, check the region is actually sampled by visible geometry (a UV-usage
   overlay) and verify with before/after close-ups. Regions no triangle samples are painted out too
   when they hold brand marks: the GLB is downloadable. Brand names in material names:
   `renameMaterials`. The build fails if the glTF JSON contains a term from `BRAND_TERMS`
   (`src/features/vehicles/white-label.ts`) or if a `rect` edit is not blank in the final texture.
6. **Join** every mesh that is _not_ in the registry by material (`flatten` + `join` with a filter).
7. **Pack**: lossless `weld`, `prune`, WebP textures (`webp-textures.ts`: quality 80, original
   resolutions; decoded by the browser, no transcoder, PLAN §9 decision of 2026-11-30), meshopt compression.
   **Texture caps** (`textureCaps`): oversized textures are downscaled first (fails if the texture is
   shared with a material the cap does not list). Check close-ups before adding one.
8. **Check** that no registry mesh was lost and no brand mark survived, and enforce the size and
   draw-call (primitive) budgets.

Deliberately **not** done:

- **Simplification**: meshoptimizer's simplifier smears shading on paint and glass even at its default
  error. Only interior/underbody may be simplified, and only with a passing before/after render diff.
- **Instancing** (`EXT_mesh_gpu_instancing`): it rendered the coupe's wheels wrong.
- The stock `gltf-transform optimize`: it joins named meshes, so the registry has nothing to bind to.

## Changing a vehicle

1. Edit `src/features/vehicles/{vehicle}.ts`. To find names, run `pnpm assets:inspect {vehicle}`: it lists
   the post-split mesh names with their materials and triangle counts.
2. If the geometry or materials change, bump the version in `modelUrl` (`.v1` → `.v2`). Files are served
   with `immutable` caching, so an unchanged URL would keep serving the old model.
3. `pnpm assets:build {vehicle}` then `pnpm test` (the mesh-name test checks the built file).
