# COPOLLAMON Red — All-Joe Edition (`project-copolla-verse`)

A full 3D Three.js + Blender recreation of **Pokémon Red** (built to `pret/pokered` parity across Kanto maps, dungeons, moves, battle formulas, evolution chains, sound cues, and story progression) where **every Copollamon, trainer, NPC, and player features Joe's face**.

- **Play Live**: [https://willtran87.github.io/project-copolla-verse/](https://willtran87.github.io/project-copolla-verse/)
- **Dev Studio Hub**: [https://willtran87.github.io/project-copolla-verse/dev/](https://willtran87.github.io/project-copolla-verse/dev/)

---

## Core Features

- **3D Kanto Overworld**: Full `340×360` tile grid ([pokeredWorldGrid.js](src/data/pokeredWorldGrid.js)) covering `36` towns, cities, and routes (`Pallet Town` to `Indigo Plateau`), including coastal water with shoreline foam, jumpable one-way ledges, HMM-gated trees/boulders/Surf, animated S.S. Anne departure, live `KANTO MAP` radar minimap, and Town Map Fly fast-travel.
- **91 Interiors & Dungeons**: Seamless 3D interiors across `32` buildings/gyms + `59` compiled dungeon rooms ([pokeredDungeonData.js](src/data/pokeredDungeonData.js)) — Player's House, Prof. Joe's Lab, Joe-Centers, Joe-Marts, all 8 Kanto Gyms (including Vermilion's trash-can lock puzzle & Saffron warp tiles), Viridian Forest, Mt. Moon, Rock Tunnel, Rocket Hideout, Copollamon Tower, Silph Co., Power Plant, Seafoam Islands, Victory Road, Cerulean Cave, and Indigo League Hall of Fame.
- **Complete 151-Species Roster & 3D Asset Library**: `405` Draco-compressed glTF 2.0 `.glb` models (`14.73 MiB` GLBs, `15.45 MiB` total `public/models/`):
  - `151` Copollamons (`#001 Bulbajoe` – `#151 Mewjoe`, `8.02 MiB`) with calibrated battle scales (`[0.52, 2.38]`) and `Idle`/`Walk`/`Attack`/`Hit` clips.
  - `56` NPC/Gym Leader/Elite Four/Rival rigs + player `trainer.glb` (`4.36 MiB` NPCs).
  - `135` 3D item props (`1.73 MiB`) + `135` `192×192` WebP icons (`0.60 MiB`).
  - `53` world/interior architectural & foliage props (`0.47 MiB`), `8` sculpted metallic Gym Badges (`0.05 MiB`) + `8` WebP icons (`0.03 MiB`), plus `joeball.glb`.
- **1:1 Gen-1 Battle Engine & 176 Bespoke Move VFX**: Turn-based combat with Gen-1 accuracy/crit/STAB/status formulas, trainer AI ([trainerAI.js](src/battle/trainerAI.js)), catching, XP/evolution, move learning, `10` biome battle arenas ([battleArenaEnv.js](src/battle/battleArenaEnv.js)), and `176` signature 3D move VFX & choreography profiles ([bespokeVfx.js](src/battle/bespokeVfx.js), [skillChoreography.js](src/battle/skillChoreography.js)).
- **Game Boy Chiptune Audio Synthesizer**: Web Audio API dual-pulse/wave/noise synthesizer ([audio.js](src/engine/audio.js)) playing `42` `pokered` music tracks, all `151` species cries, and battle/overworld SFX with idle scheduler pausing when muted and automatic node cleanup.
- **Pokered Opening, Prof. Intro & Joe Name Selection**: Original `GAME JOE / THE COPOLLA VERSE` splash, `Spectrajoe` vs `Nidojoe` opening duel, cycling Title Screen showcase, Prof. Joe intro, starter table selection, and local save persistence ([saveSystem.js](src/engine/saveSystem.js)).

---

## Controls

| Input | Action |
| :--- | :--- |
| `WASD` / Arrow Keys | Move player across Overworld and Interiors |
| `Shift` | Sprint |
| `C` | Toggle Bicycle (Overworld) |
| `F` / `Enter` | Interact, read signs, talk to NPCs, enter doors, advance dialogue |
| `Esc` / `M` | Open Start Menu / Close active overlay |
| `Tab` | Open / Close Joedex, Party & Trainer Card |
| `B` | Open / Close Bag |
| HUD `[RADAR]`, `[BGM]`, `[SFX]` | Toggle Kanto minimap radar, background music, and SFX |

---

## Performance & Asset Optimization Architecture

COPOLLAMON includes a multi-layered asset, bundle, CPU, and GPU optimization pipeline:

- **Draco Mesh Compression, Animation Pruning & Shared WebP Textures**:
  - `405` GLBs (`1,420` Draco primitives, `0` non-Draco primitives) compressed with `KHR_draco_mesh_compression` (`14-bit` position, `10-bit` normal & vertex color, `12-bit` UV, and lossless `uint8` `JOINTS_0`/`WEIGHTS_0`) decoded off-main-thread via self-hosted WebAssembly Web Workers (`public/draco/`).
  - Draco-safe animation optimization ([optimize-glbs.mjs](scripts/optimize-glbs.mjs)): dropped `16,030 / 24,636` always-rest channels (`-65.1%` mixer track evaluations), pruned `95,228` redundant collinear keyframes, and deduped `4,399` timestamp/value accessors (`18.02 → 14.73 MiB` GLBs).
  - Duplicate embedded `512×512` and `1024×1024` Joe-face PNGs stripped into 2 shared WebP textures ([joe_face_512.webp](public/models/shared/joe_face_512.webp) & [joe_face_1024.webp](public/models/shared/joe_face_1024.webp), `47.1 KiB` total, `0` embedded PNGs remaining); `135` item & `8` badge icons converted to RGBA WebP (`4.56 → 0.63 MiB`, `-86.3%`); `151` `/dev/atlas/` previews converted to `≤960w` WebP (`47.87 → 1.90 MiB`), dropping total `dist/` to **`31.54 MiB`** (down from `151.65 MiB`).
  - Deduplicated at runtime via normalized-URL & `ImageBitmap` cache fast-path with 16×16 FNV-1a fallback, `anisotropy = 4`, trilinear mipmapping, `THREE.Cache`, and a `32`-species LRU cache with active instance ref-counting ([assetLoader.js](src/engine/assetLoader.js)).
- **Two-Phase Progressive Boot, Non-Blocking Fonts & On-Demand Chunk Splitting**:
  - **Phase 1**: Preconnects + loads Google Fonts non-render-blocking (`index.html`), downloads only `10` Opening/Title GLBs before starting the `GAME JOE` Opening Intro; `dist/index.html` preloads only `core-engine`, `three-vendor`, `pokered-music`, `pokered-gen1`, `pokered-kanto-map` (`164 kB`), and `pokered-world-data` (`404 kB`).
  - **Phase 2 (`prepareWorld()`)**: Dynamically imports `world-engine` (`251 kB`), `interiors-engine` (`497 kB` + `pokered-interior-data` `359 kB`), and `battle-engine` (`270 kB`, with `battlePacing.js` in `core-engine` so `battle-engine` stays off boot preload!) in parallel with `8` early-game NPCs + core creatures/props while the intro plays; distant Kanto entities (`> 85` units) stream lazily on proximity inside `Overworld._updateVisibilityCulling()`.
  - Every app chunk stays `< 500 kB` with zero circular warnings (`battle-vfx-data` `250 kB`, `ui-overlays` `196 kB`, and `joedex-overlay` `23 kB` load strictly on demand); `copyDevViewerAssetsPlugin()` copies only `.webp` + `manifest.json` into `dist/dev/` (`11.09 MiB` including `151` previews).
- **GPU Draw-Call Collapse, Frame-Rate Controls & Spatial Indexing**:
  - `6×6` frustum-culled terrain & non-empty water chunks ([terrainRenderer.js](src/world/terrainRenderer.js)) with tile-branch-gated fragment texture fetches, early inland `discard`, and `anisotropy = 4`.
  - Hidden-tab zero-GPU pause (`document.hidden`), `shadowMap.autoUpdate = false` with `10 Hz` overlay-paused backdrop throttling, light-space texel-snapped directional sun shadows (eliminates edge shimmer while walking), and shared scratch vectors in [main.js](src/main.js) & [vfx.js](src/engine/vfx.js).
  - Pre-filtered `78u` nearby entity/door/trainer lists + `30 Hz` distant background animation LOD (`> 26u`) in [overworld.js](src/world/overworld.js), dirty-flagged `_refreshDynamicVisuals()`, per-room cached glow lists, hoisted `SPIN_TILE_DIRS`, `28u` animation culling & throttled interaction prompts in [interiors.js](src/world/interiors.js), and `!root.visible` / empty-clip mixer early-exit in [assetLoader.js](src/engine/assetLoader.js).
  - Cached `MeshLambertMaterial` factories across overworld architecture, interiors, dungeons, and architectural wall details ([interiorStyles.js](src/world/interiorStyles.js), [dungeonStyles.js](src/world/dungeonStyles.js), [wallDetailBuilder.js](src/world/wallDetailBuilder.js), [wallTextures.js](src/world/wallTextures.js)), trimmed interior/dungeon static shadow casters (`108 → 66`), GPU vertex-shader tall-grass sway, static geometry bucket merging ([mergeStaticMeshes.js](src/engine/mergeStaticMeshes.js)), frozen static transform matrices (`matrixAutoUpdate = false`), and `8`-unit spatial hash grids.

---

## Dev Studio & Inspection Routes

All 12 standalone Three.js & reference tools are configured in [vite.config.js](vite.config.js) and published under `/dev/`:

| Route | Tool | What It Inspects |
| :--- | :--- | :--- |
| `/dev/` | Dev Studio Hub | Index of all dev viewers & direct live `?inspect=` world shortcuts |
| `/dev/world/` | 3D World Section Viewer | All `36` Kanto overworld towns/routes, minimap, & warps |
| `/dev/interior/` | 3D Interior Inspector | All `91` interiors/dungeons with colliders, warps & lighting presets |
| `/dev/copollamon/` | 3D Copollamon Viewer | `151` species GLBs, animations, bones, materials & target heights |
| `/dev/models/` | Legacy Model Inspector | Direct alias to the 3D Copollamon & reference inspector |
| `/dev/npcs/` | 3D NPC & Character Viewer | Player + `40` NPC/Leader/Rival rigs & Idle/Walk playback |
| `/dev/items/` | 3D Item Model Viewer | `134` item models + `8` Gym Badges & `192×192` icons |
| `/dev/props/` | 3D Props & Vehicles Viewer | `36` catalog props (buildings, S.S. Anne, Bike, foliage, kiosks) |
| `/dev/badges/` | Kanto Gym Badges & Case | All `8` sculpted metallic badges + Trophy Case & TM rewards |
| `/dev/vfx/` | Battle Arenas & VFX Sandbox | `176+` bespoke move VFX across `10` battle arena biomes |
| `/dev/audio/` | Chiptune Sound Test & Cries | `42` `pokered` tracks, `151` species cries & SFX soundboard |
| `/dev/atlas/` | Dex Atlas & Reference Sheets | `18` WebP showcase/atlas sheets + `151` side-by-side dex refs |

Main-game URL shortcuts also support `/?inspect=<section>` (e.g., `/?inspect=pallet_town`, `/?inspect=interior:prof_lab`, `/?inspect=town_map`).

---

## Project Structure

```text
project-copolla-verse/
├── index.html                  # Main game entry
├── vite.config.js              # Multi-entry config, manualChunks, dev asset copy plugin
├── public/
│   ├── draco/                  # Self-hosted Three.js r172 Draco WASM decoder
│   └── models/
│       ├── creatures/          # 151 Draco GLBs (bulbajoe .. mewjoe)
│       ├── npcs/               # 56 Draco NPC/Leader/Rival GLBs
│       ├── items/              # 135 Draco item GLBs + 135 WebP icons
│       ├── props/              # 53 Draco prop GLBs
│       ├── badges/             # 8 Draco badge GLBs + 8 WebP icons
│       ├── shared/             # Shared WebP Joe face textures (512 & 1024)
│       ├── trainer.glb
│       └── joeball.glb
├── src/
│   ├── main.js                 # 2-phase boot, game state machine, save/modal/loop wiring
│   ├── battle/                 # BattleScene, 10 biome arenas, AI, choreo & VFX modules
│   ├── data/                   # Species, moves, trainers, items, Kanto grid & Pokered music
│   ├── dev/                    # 11 standalone viewer apps for /dev/*
│   ├── engine/                 # assetLoader (Draco/LRU/dedup), audio, mergeStaticMeshes, saveSystem, vfx
│   ├── ui/                     # Opening/Prof/Starter intros, HUD, BattleUI & 14 lazy modals
│   └── world/                  # Overworld, Interiors, DungeonBuilder, Terrain/Water/Architecture shaders
├── dev/                        # HTML shells, manifest.json & WebP atlas/ref sheets (see dev/models/README.md)
├── scripts/                    # GLB compression/optimization, Pokered compilers & QA verifiers
└── .github/workflows/deploy.yml# GitHub Actions build + Pages deploy
```

---

## Development, Optimization & Verification Scripts

```bash
# Install dependencies and start local Vite dev server (port 5173)
npm install
npm run dev

# Build production bundle (emits ./dist) & preview locally
npm run build
npm run preview
```

### Asset & Integrity Scripts

- **GLB Attribute Packing & External WebP Extraction**: `node scripts/optimize-glbs.mjs`
- **Draco GLB Compression & Decode Verification (all `405` GLBs)**:
  - `node scripts/compress-glbs-draco.mjs`
  - `node scripts/compress-glbs-draco.mjs --verify`
  - `node scripts/decode-glb-draco.mjs`
- **Blender Source Build & Audit**:
  - `npm run build:models` (rebuilds GLBs from `scripts/blender/`)
  - `python scripts/verify-glb-integrity.py`
  - `python scripts/verify-glb-normals.py`
  - `python scripts/verify-glb-faces.py`
  - `python scripts/build_dev_atlas.py` (regenerates `/dev/models` atlas, comparison & lineup sheets)
- **Overworld Path & Collision Verification**: `node scripts/verify-kanto-paths.mjs`

Detailed model calibration, scale tiers, and atlas documentation live in [dev/models/README.md](dev/models/README.md).
