# Third-party assets

Every third-party asset shipped by the app, with its source and licence. Add a row before adding an asset.

> **Blocks production launch:** the licences of the three vehicle models are unknown. They must be confirmed (or the models replaced) before going live.
>
> **The coupe must be replaced before launch or any client demo.** Its textures credit a GTA San Andreas conversion by a third party, so it is very likely not licensable for commercial use. See [Vehicle model provenance](#vehicle-model-provenance-audit-2026-11-30).

| Asset (served path)                                                                              | Source                                                                                                                                                                                              | Licence                                                                   | Author                                                      | Notes                                                                                                                               |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/assets/sources/studio_small_03_1k.hdr` (source; baked into `public/env/studio.v3.ktx2`) | [Poly Haven, Studio Small 03](https://polyhaven.com/a/studio_small_03), file `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr` (md5 `74e6ef69ea9024c2cc25b3a7de8ec2f7`) | [CC0 1.0](https://polyhaven.com/license)                                  | Greg Zaal                                                   | Downloaded 2026-11-28. Unmodified source; the shipped file is the build-time studio bake that includes it (`pnpm assets:bake-env`). |
| `public/models/coupe.v*.glb`                                                                     | Built from `legacy/public/Car.glb`                                                                                                                                                                  | **Very likely not licensable (GTA SA conversion of a third-party model)** | Unknown; texture credit "Converted To SA by NGA ARDIANSYAH" | **Must be replaced before launch or any client demo.** Brand marks painted out; the conversion credit is kept. Evidence below.      |
| `public/models/suv.v*.glb`                                                                       | Built from `legacy/public/Ford_Bronco_(Mk6)_(U725)_4door_Raptor_2022-LP2.glb`                                                                                                                       | **Unknown, confirm before production**                                    | Unknown                                                     | Origin not identified; evidence below.                                                                                              |
| `public/models/pickup.v*.glb`                                                                    | Built from `legacy/public/GMC_Sierra_(Mk5f)_1500_CrewCab_ShortBox_2022-LP2.glb`                                                                                                                     | **Unknown, confirm before production**                                    | Unknown                                                     | Origin not identified; evidence below.                                                                                              |
| Fonts: Geist, Orbitron (self-hosted by `next/font` at build)                                     | Google Fonts ([Geist](https://fonts.google.com/specimen/Geist), [Orbitron](https://fonts.google.com/specimen/Orbitron))                                                                             | [SIL OFL 1.1](https://openfontlicense.org)                                | Vercel (Geist); Matt McInerney (Orbitron)                   | Orbitron for headings and big numbers only.                                                                                         |
| Fonts: IBM Plex Sans Arabic, Reem Kufi (self-hosted by `next/font` at build)                     | Google Fonts ([IBM Plex Sans Arabic](https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic), [Reem Kufi](https://fonts.google.com/specimen/Reem+Kufi))                                             | [SIL OFL 1.1](https://openfontlicense.org)                                | IBM (Plex); Khaled Hosny, Santiago Orozco (Reem Kufi)       | Arabic text only (they follow the Latin faces in the font stacks). Phase 4.                                                         |
| `assets/fonts/IBMPlexSansArabic-SemiBold.ttf` (server only; share images)                        | [google/fonts, ofl/ibmplexsansarabic](https://github.com/google/fonts/tree/main/ofl/ibmplexsansarabic), file `IBMPlexSansArabic-SemiBold.ttf` (md5 `ab61f0dde312b4f0b8b11ada99026373`)              | [SIL OFL 1.1](https://openfontlicense.org)                                | IBM                                                         | Downloaded 2026-12-01. Unmodified. Renders the text of the share images (`src/lib/og/card.ts`), Arabic and Latin.                   |

## Vehicle model provenance (audit 2026-11-30)

What the files and the repository history say about where the three vehicle models come from. Facts
first; inferences are marked as such. None of the files carries licence information: no glTF
`asset.copyright`, no `extras` on any node, mesh, material, texture or image, and no licence, readme
or archive was ever committed next to them (`git log --all` over `*.glb`, `*.gltf`, `*.fbx`, `*.blend`,
`*.zip`; `legacy/` has no mention of Sketchfab, CGTrader, TurboSquid, Hum3D, Free3D or a licence).

### Coupe (`legacy/public/Car.glb`): must be replaced

- **Status: must be replaced before launch or any client demo.** Inference from the evidence below: a
  GTA San Andreas ("SA") mod conversion of a model by an unknown original author. Game-mod conversions
  are usually ripped or redistributed without a commercial licence; even if the converter allowed reuse,
  they could not license someone else's model or the manufacturer's design and marks.
- **Texture credit:** the grille/badge atlas (image 0, 512×256) contains the text "Converted To SA" /
  "by NGA ARDIANSYAH" (mirrored) next to a handwritten-style signature. Kept unedited in the built
  model (attribution).
- **Other texture text:** the button atlas held "2016 Geneva Motorshow" / "Hand built in England for"
  (the real car's launch plaque), model-name and manufacturer lettering, and an audio-brand icon; the
  engine-bay atlas held brake, parts-supplier and manufacturer marks. All painted out in the build
  (`textureEdits`), but the source file still has them.
- **Naming:** 58 materials with modder-style names (`Dashboard_Put_any_color_you_want_even_leather`,
  `Speedo_actually_RPM_Needle`, `Aston_Martin_DB11_Signature`), nodes `Engine`, `Interior`, `Wheel-1…4`,
  `Badge`, `Stickers`. The `PPF-1`/`PPF-2` nodes are our own additions (PPF coverage planes).
- **File:** glTF 2.0, `asset.generator` "Khronos glTF Blender I/O v4.4.56", `KHR_materials_clearcoat`,
  20 embedded images, 13,261,960 bytes.
- **History:** added to the legacy app on 2025-08-12 (dbda571, "Edits from Business, ppf, tint, new
  car", 12,580,796 bytes), replacing `public/2020_Porsche_Taycan_LP.glb`, itself of unknown origin
  (added 2025-06-06 in the initial commit as `2020_Porsche_Taycan.glb`, 73 MB, and no longer used);
  replaced by a 13.3 MB version on 2025-08-13 (8f026fa, the current file); moved to `legacy/` on 2026-11-28 (866bc9d).

### SUV (`legacy/public/Ford_Bronco_(Mk6)_(U725)_4door_Raptor_2022-LP2.glb`): origin unknown

- **File:** glTF 2.0, `asset.generator` "Khronos glTF Blender I/O v4.4.56", `KHR_materials_transmission`,
  `KHR_materials_specular`, `KHR_materials_ior`; no textures (materials only); 151 nodes, 21 materials
  (`carpaint`, `carpaint_second`, `mattemetal`, `interior_second`, `rim`, `rim_second`, `LicPlate_white`
  / `_black` / `_blue` / `_yellow`, …); node names like `bumper_front_part_006`,
  `grill_front_part_Object028002`, `logo_raptor`, `logo_rear_02`. 20,554,064 bytes.
- **History:** the initial commit (8e0ebd1, 2025-06-06) added `public/Ford_Bronco_(Mk6)_(U725)_4door_Raptor_2022.glb`
  (55.8 MB, Blender I/O v4.3.47, same 21 materials). Reduced copies followed: `…-LP.glb` (161c026,
  2025-07-14, 20.6 MB, Blender I/O v4.4.56), then `…-LP2.glb` (32c4194, 2025-08-14, "tints, ppf", the
  current source). "LP" presumably means low-poly; the `PPF-1`/`PPF-2` nodes are our additions.
- **Inference (unconfirmed):** the original file name follows a commercial catalogue style
  (make, model, generation and chassis code in parentheses, body, trim, year), and the multi-colour
  licence-plate materials are typical of paid car-model packs. A web search on 2026-11-30 found no
  listing with this exact name (closest: a CGTrader "SUV Bronco Raptor Mk6 2022" in MAX format,
  royalty-free). Before launch: find the purchase receipt or source page, or replace the model.

### Pickup (`legacy/public/GMC_Sierra_(Mk5f)_1500_CrewCab_ShortBox_2022-LP2.glb`): origin unknown

- **File:** glTF 2.0, `asset.generator` "Khronos glTF Blender I/O v4.4.56", same three material
  extensions as the SUV; no textures; 171 nodes, 20 materials with the same naming scheme as the SUV
  (`carpaint`, `mattemetal`, `rim_second`, `LicPlate_*`, `default_material`, …); node names like
  `body_front_door`, `logo_side_gmc_text`, `logo_rear_DENAIL_text`. 22,148,256 bytes.
- **History:** initial commit (8e0ebd1, 2025-06-06): `public/GMC_Sierra_(Mk5f)_1500_CrewCab_ShortBox_2022.glb`
  (89.2 MB, Blender I/O v4.3.47). Reduced copies: `…-LP.glb` (5e16b62, 2025-07-16, "optimization
  Project", 22.2 MB), then `…-LP2.glb` (32c4194, 2025-08-14, the current source).
- **Inference (unconfirmed):** same naming style and material scheme as the SUV, so very likely the same
  source or vendor; the SUV's outcome probably applies to both. The 2026-11-30 web search found no
  listing with this exact name.

### Next steps

1. Coupe: replace with a model under a known commercial licence (and update the table above).
2. SUV and pickup: they were committed by the repository owner in the initial commit (June 2025); find the
   download page or purchase receipt from then. If there is none, replace them.
3. Whatever replaces them: record source URL, licence, author and download date here before it is
   built (`pnpm assets:build`), and check the licence covers commercial use in a SaaS product and
   showing manufacturers' vehicle designs (some licences exclude trademarked designs).
