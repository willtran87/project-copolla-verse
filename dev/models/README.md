# Copollamon 3D Model Reference & Asset Library

Visual references, calibrated battle-scale metadata, Draco/WebP asset stats, and verification sheets for the 3D asset corpus (see the root [README.md](../../README.md) for game and engine documentation).

## Runtime Asset Corpus (`public/models/`)

- **`405` Draco-Compressed GLBs (`17.63 MiB`) + `172` WebP Images (`0.88 MiB`, `0` PNGs; `18.51 MiB` total)**:
  - **`creatures/`** (`151` GLBs, `11.15 MiB`) — All `#001`–`#151` Copollamons with bound skeletal rigs, `Idle`/`Walk`/`Attack`/`Hit` clips (animation accessors packed into `1` shared `bufferView` per GLB, glTF defaults omitted), `14-bit` quantized positions, `10-bit` normals and vertex colors, `12-bit` UVs, and lossless `uint8` `JOINTS_0`/`WEIGHTS_0`.
  - **`npcs/`** (`56` GLBs, `4.12 MiB`) — Trainers, Town NPCs, Gym Leaders, Elite Four, and Rivals.
  - **`items/`** (`135` GLBs, `1.72 MiB`) + **`items/icons/`** (`135` `192×192` WebP icons, `0.60 MiB`) — Joeballs, Medicine, Vitamins, Battle Items, Evolution Stones, TMs/HMs, and Key Items.
  - **`props/`** (`53` GLBs, `0.47 MiB`) — Buildings, trees, tall grass, kiosks, S.S. Anne, Bicycle, Surf Mount, boulders, and shrines.
  - **`badges/`** (`8` GLBs, `0.05 MiB`) + **`badges/icons/`** (`8` WebP icons, `0.03 MiB`) — Sculpted Copolla Gym Badges.
  - **`portraits/`** (`26` WebP portraits, `0.21 MiB`) — Building- and setting-specific Joe portraits.
  - **`shared/`** (`2` WebP textures, `47.1 KiB`) — Shared external Joe-face textures (`joe_face_512.webp`, `joe_face_1024.webp`) referenced by GLBs via Draco-safe external image URIs (`0` embedded Joe PNGs).
  - **Root (`public/models/`)** — `trainer.glb`, `joeball.glb` (`0.12 MiB` combined), and `joe_face_portrait.webp` (`5.3 KiB`).
- **Phase-1 Opening/Title Preload Set (`10` GLBs = `0.54 MiB`)** — `trainer.glb`, `joeball.glb`, `spectrajoe.glb`, `nidojoe.glb`, `bulbajoe.glb`, `pyrojoe.glb`, `aquajoe.glb`, `voltajoe.glb`, `tree_oak.glb`, `tall_grass.glb`.

## `dev/models/` Reference & Viewer Library

`copyDevViewerAssetsPlugin()` in [vite.config.js](../../vite.config.js) publishes `manifest.json`, the `18` allowlisted WebP sheets below, `previews/`, and `refs/` into `dist/dev/models/` for `/dev/atlas/` ([atlasViewer.js](../../src/dev/atlasViewer.js)):

- **`manifest.json`** — Master metadata index for all `151` species (`number`, `id`, `name`, `heightM`, `targetHeight` in `[0.52, 2.38]`, and `refPath`).
- **`previews/`** — `151` WebP species previews (`2.14 MiB` total; rendered from `models/previews/*.png`).
- **`refs/`** — `151` WebP reference silhouettes (`001_bulbajoe.webp` – `151_mewjoe.webp`, `3.55 MiB` total).
- **Battle-Scale Lineup**: [`scale_lineup.webp`](scale_lineup.webp)
- **Contact Reference Sheets**:
  - [`ref_sheet_001_051.webp`](ref_sheet_001_051.webp) (`#001` – `#051`)
  - [`ref_sheet_052_102.webp`](ref_sheet_052_102.webp) (`#052` – `#102`)
  - [`ref_sheet_103_151.webp`](ref_sheet_103_151.webp) (`#103` – `#151`)
  - [`ref_overhaul_targets.webp`](ref_overhaul_targets.webp)
- **Complete 151-Species Dex Atlas** (side-by-side reference vs. `3/4` + `front` renders):
  - [`atlas_001_030.webp`](atlas_001_030.webp) (`#001` Bulbajoe – `#030` Nidorinajoe)
  - [`atlas_031_060.webp`](atlas_031_060.webp) (`#031` Nidoqueenjoe – `#060` Poliwagjoe)
  - [`atlas_061_090.webp`](atlas_061_090.webp) (`#061` Poliwhirljoe – `#090` Shellderjoe)
  - [`atlas_091_120.webp`](atlas_091_120.webp) (`#091` Cloysterjoe – `#120` Staryujoe)
  - [`atlas_121_151.webp`](atlas_121_151.webp) (`#121` Starmiejoe – `#151` Mewjoe)
- **Comparison Showcases & Category Collages**:
  - [`comparison_showcase_1.webp`](comparison_showcase_1.webp), [`comparison_showcase_2.webp`](comparison_showcase_2.webp), [`comparison_showcase_3.webp`](comparison_showcase_3.webp)
  - [`evidence_core_starters.webp`](evidence_core_starters.webp), [`evidence_flagship_evos.webp`](evidence_flagship_evos.webp), [`evidence_title_icons.webp`](evidence_title_icons.webp), [`evidence_early_dex.webp`](evidence_early_dex.webp), [`evidence_late_dex.webp`](evidence_late_dex.webp)

Local Blender batch `.png` renders under `dev/models/` are excluded from the production Pages bundle by the allowlist in [vite.config.js](../../vite.config.js).

## QA & Calibration Invariants (All 151 Species)

- **GLB Integrity & Draco Verification (`scripts/verify-glb-integrity.py`, `scripts/compress-glbs-draco.mjs --verify`)**: `151/151` creature GLBs (`405/405` corpus GLBs) valid with `0` NaN/Inf floats, `0` zero-weight vertices, `100%` bound skins (`5–13` bones) with lossless `uint8` `JOINTS_0`/`WEIGHTS_0`, `4/4` NLA clips (`Idle`, `Walk`, `Attack`, `Hit`), and `0` non-Draco primitives.
- **Normals (`scripts/verify-glb-normals.py`)**: `151/151` creature GLBs pass with `0` inverted shells.
- **Face & Bone Audit (`scripts/verify-glb-faces.py`)**: `151/151` creature GLBs pass with `0` face-clipping or bone-mismatch defects.
- **Scale & Battle Camera Framing**: `targetHeight` in [creatures.js](../../src/data/creatures.js), [gen1DexExtra.js](../../src/data/gen1DexExtra.js), and [manifest.json](manifest.json) spans `[0.52, 2.38]`, with all `72` evolution edges across `54` root chains strictly monotonic and hero camera framing handled by `_setHeroCamera()` (`_baseFov = 38`, `giantExtra = maxH - 1.65`) in [battleScene.js](../../src/battle/battleScene.js).

### Scaling Lineup Highlights (`scale_lineup.webp`)

| Dex # | ID | Name | Dex `heightM` | Game `targetHeight` | Role / Framing Tier |
| :---: | :--- | :--- | :---: | :---: | :--- |
| `#050` | `diglettjoe` | Diglettjoe | `0.2m` | `0.52u` | Minimum dex floor |
| `#010` | `caterpiejoe` | Caterpiejoe | `0.3m` | `0.58u` | Tiny early bug |
| `#025` | `voltajoe` | Pikajoe | `0.4m` | `0.74u` | Compact mascot |
| `#006` | `blazojoe` | Charijoe | `1.7m` | `1.74u` | Winged flagship (`giantExtra` threshold) |
| `#003` | `florajoe` | Venusjoe | `2.0m` | `1.76u` | Broad quadruped starter |
| `#150` | `omnijoe` | Mewtwojoe | `2.0m` | `1.88u` | Tall psychic legendary |
| `#103` | `exeggutorjoe` | Exeggutorjoe | `2.0m` | `1.92u` | Tall palm canopy |
| `#143` | `snorlaxjoe` | Snorlaxjoe | `2.1m` | `1.94u` | Heavyweight titan |
| `#149` | `dracojoe` | Dragonjoe | `2.2m` | `1.96u` | Towering dragon |
| `#130` | `gyaradosjoe` | Gyaradosjoe | `6.5m` | `2.24u` | Coiled sea serpent |
| `#095` | `onixjoe` | Onixjoe | `8.8m` | `2.38u` | Colossal ceiling (`_setHeroCamera`) |

## Pipeline Commands

```bash
# Re-pack attributes, prune redundant animation tracks, and externalize shared Joe-face WebPs
node scripts/optimize-glbs.mjs

# Compress all GLBs under public/models/ with Draco and verify decode/joints/weights
node scripts/compress-glbs-draco.mjs
node scripts/compress-glbs-draco.mjs --verify

# Decode a single Draco GLB back to raw attributes for inspection
node scripts/decode-glb-draco.mjs

# Run geometry, normal, and face/bone QA audits
python scripts/verify-glb-integrity.py
python scripts/verify-glb-normals.py
python scripts/verify-glb-faces.py

# Regenerate dev/models atlas, comparison, and scale lineup sheets (convert outputs to .webp for Pages)
python scripts/build_dev_atlas.py
```
