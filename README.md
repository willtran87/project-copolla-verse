# COPOLLAMON: All-Joe Version (`project-copolla-verse`)

A 3D Three.js + Blender game (**Copollamon: All-Joe Version**) featuring the Copolla region, dungeons, 151 Copollamon species, Gen-1-style turn-based combat, chiptune music and cries, and story progression — where every Copollamon, trainer, NPC, and player features Joe's face.

- **Play Live**: [https://willtran87.github.io/project-copolla-verse/](https://willtran87.github.io/project-copolla-verse/)
- **Dev Studio Hub**: [https://willtran87.github.io/project-copolla-verse/dev/](https://willtran87.github.io/project-copolla-verse/dev/)

![COPOLLAMON: All-Joe Version 3D title screen featuring Pidgeojoe and Trainer Joe](docs/screenshots/title.jpg)

| 3D Copolla Overworld (Pallet Town) | Gen-1-Style 3D Turn-Based Combat |
| :---: | :---: |
| ![3D Pallet Town overworld with Trainer Joe, Prof. Joe's Lab, and live Copolla Map radar](docs/screenshots/overworld.jpg) | ![Squirtjoe battling Rival Evil Joe's Bulbajoe inside Prof. Joe's Lab 3D battle arena](docs/screenshots/battle.jpg) |
| *Explore 36 towns and routes with low-poly 3D terrain, interiors, and the live Copolla Map radar.* | *Command 151 Joe-faced Copollamon species in 3D biome arenas with Gen-1 rules and bespoke VFX.* |

### Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Module layout, boot/frame loop, state machine, input router, save schema, type checking, and CI checks
- [docs/BATTLE_DEVIATIONS.md](docs/BATTLE_DEVIATIONS.md) — Battle rules specification and deliberate differences from Gen 1
- [docs/TRAINER_AI.md](docs/TRAINER_AI.md) — Opponent move-scoring tiers and item AI rules
- [docs/dialogue-export.txt](docs/dialogue-export.txt) — Exported player-visible NPC, sign, trainer, and story dialogue (`1,408` lines across `170` locations)
- [dev/models/README.md](dev/models/README.md) — 3D model corpus, scale calibration, QA invariants, and Blender/Draco pipeline

---

## Features

- **3D Copolla Overworld**: Full `340×360` tile grid ([pokeredWorldGrid.js](src/data/pokeredWorldGrid.js)) covering `36` towns, cities, and routes (`Pallet Town` to `Indigo Plateau`), with low-poly terrain, coastal water and shoreline foam, jumpable one-way ledges, HM-gated trees/boulders/Surf, mounted 3D Bicycle and Fishing Rod props ([playerProps.js](src/engine/playerProps.js)), animated S.S. Anne departure, live `COPOLLA MAP` radar minimap, and Town Map Fly fast-travel.
- **169 Interiors & Dungeons**: Seamless 3D rooms across `52` main interiors ([pokeredInteriorData.js](src/data/pokeredInteriorData.js)), `58` parity rooms ([pokeredParityData.js](src/data/pokeredParityData.js)), and `59` compiled dungeon floors ([pokeredDungeonData.js](src/data/pokeredDungeonData.js)) — Player's House, Prof. Joe's Lab, Joe-Centers (with Nurse Joe Yes/No prompt), Joe-Marts, all 8 Copolla Gyms (including Vermilion's trash-can lock puzzle and Saffron warp tiles), Viridian Forest, Mt. Moon, Rock Tunnel, Rocket Hideout, Copollamon Tower, Silph Co., Power Plant, Seafoam Islands, Victory Road, Cerulean Cave, and the Indigo League Hall of Fame.
- **151-Species Roster & 3D Asset Library**: `405` Draco-compressed glTF 2.0 `.glb` models (`17.63 MiB`) and `172` WebP icons, portraits, and shared textures (`0.88 MiB`, `0` PNGs; `18.51 MiB` total under `public/models/`):
  - `151` Copollamons (`#001 Bulbajoe` – `#151 Mewjoe`, `11.15 MiB`) with calibrated battle scales (`[0.52, 2.38]`) and `Idle`/`Walk`/`Attack`/`Hit` clips.
  - `56` NPC, Gym Leader, Elite Four, and Rival rigs (`4.12 MiB`) plus `trainer.glb` and `joeball.glb` (`0.12 MiB`).
  - `135` 3D item models (`1.72 MiB`) + `135` `192×192` WebP icons (`0.60 MiB`).
  - `53` world/interior architectural and foliage props (`0.47 MiB`), `8` sculpted metallic Gym Badges (`0.05 MiB`) + `8` WebP icons (`0.03 MiB`), `26` setting-specific NPC/building Joe portraits (`0.21 MiB`), and `2` shared Joe-face WebP textures (`47.1 KiB`).
- **Gen-1 Battle Engine & 176 Bespoke Move VFX**: Pure rules engine (`src/battle/engine/`) separated from Three.js presentation (`src/battle/presentation/`), with Gen-1 damage, crit, STAB, accuracy, status, catch, XP, evolution, and post-evolution move learning (with HM replacement protection), two-tier Trainer AI ([trainerAI.js](src/battle/trainerAI.js)), synchronized animation/VFX/audio pacing ([battlePacing.js](src/battle/battlePacing.js)), reusable Joe Flute in battle, persistent Vitamin stat boosts, `10` biome battle arenas ([battleArenaEnv.js](src/battle/battleArenaEnv.js)), and `176` bespoke 3D move VFX & choreography profiles ([bespokeVfx.js](src/battle/bespokeVfx.js), [skillChoreography.js](src/battle/skillChoreography.js)).
- **Story Events, Side Activities & Character Departures**: Choreographed cutscenes and post-battle NPC departures ([cutsceneRunner.js](src/world/cutsceneRunner.js), [overworldCutscenes.js](src/world/overworldCutscenes.js), [interiorCutscenes.js](src/world/interiorCutscenes.js)) covering rivals, Gym Leaders, Team Rocket bosses, Snorlax wake-up, Copollamon Tower ghost encounters, S.S. Anne rival ambush, Old Man catching demo, Game Corner poster guard, Silph Co. sequence, and Cinnabar Fossil revival; plus Safari Zone sessions, Celadon Game Corner slots & Prize Corner, Copollamon Day-Care, offline Cable Club Link Trade & Lv.50 Colosseum, Name Rater, and the Joedex completion Diploma.
- **Chiptune Audio Synthesizer**: Web Audio API dual-pulse/wave/noise synthesizer ([audio.js](src/engine/audio.js)) playing `44` music tracks with smooth crossfading, all `151` species cries, and battle/overworld/menu SFX, pausing the scheduler while muted.
- **Dual-Slot Local Save System (`v6`)**: Schema-driven `localStorage` persistence ([saveSystem.js](src/engine/saveSystem.js), [saveSchema.js](src/engine/saveSchema.js)) with independent **Auto** (`copolla_verse_save_v2`) and **Manual** (`copolla_verse_save_v2__manual`) save slots, atomic temp-key writes, two rotating backups (`__bak1`/`__bak2`) per slot, load-time position/party repair, and JSON export/import in **Options → Save Data**.
- **Accessibility, Multi-Input & Offline PWA**: Single input router ([input.js](src/engine/input.js)) with rebindable keyboard controls, standard gamepad support, and on-screen touch controls; reduced motion, text size, high contrast, and ARIA live announcements ([accessibility.js](src/engine/accessibility.js)); adaptive quality scaling ([adaptiveQuality.js](src/engine/adaptiveQuality.js)); and a service worker (`public/sw.js`) for offline caching and clean updates.

---

## Controls

Keyboard bindings are rebindable under **Start Menu → OPTION → Controls**, and live bindings for keyboard, gamepad, and touch are shown in **Start Menu → HELP**.

| Action | Default Keyboard | Gamepad (Standard) | Touch |
| :--- | :--- | :--- | :--- |
| Move | `WASD` / Arrow Keys | D-pad / Left Stick | On-screen D-pad |
| Confirm / Talk | `Enter` / `Space` / `F` / `Z` | `A` | `A` / Tap dialogue |
| Cancel / Back | `Esc` / `X` | `B` | `B` |
| Start Menu | `Esc` / `M` | `Start` | `START` |
| Run (hold) | `Shift` | `X` | — |
| Bicycle (Overworld) | `C` | — | — |
| Joedex / Party / Card | `Tab` | `Y` | Start Menu |
| Bag | `B` | `Select` / `Back` | Start Menu |
| HUD Toggles | `[RADAR]`, `[BGM]`, `[SFX]` | — | Tap HUD buttons |

---

## Runtime & Asset Architecture

- **Compressed 3D Assets & Texture Sharing**:
  - All `405` GLBs use `KHR_draco_mesh_compression` (`14-bit` positions, `10-bit` normals/vertex colors, `12-bit` UVs, lossless `uint8` `JOINTS_0`/`WEIGHTS_0`) decoded off-main-thread by self-hosted WebAssembly workers (`public/draco/`).
  - External shared Joe-face WebP textures (`public/models/shared/`) and WebP icons/portraits are deduplicated at runtime via URL/`ImageBitmap` caching, matte GLB materials convert to `MeshLambertMaterial` at parse time ([textures.js](src/engine/assetLoader/textures.js)), and creature instances use a `32`-species LRU cache with active reference counting ([assetLoader.js](src/engine/assetLoader.js)).
- **Two-Phase Progressive Boot & On-Demand Chunks**:
  - **Phase 1**: Loads `10` opening/title GLBs (`0.54 MiB`), warms lazily imported music/cry data in parallel, and preloads only the core boot chunks (`main`, `game-core`, `core-engine`, `three-vendor`, `pokered-gen1`, `pokered-kanto-map`, `pokered-world-data`).
  - **Phase 2 (`prepareWorld()`)**: Dynamically imports `gameplay-flows`, `world-engine`, `interiors-engine`, `interiors-builders`, `pokered-interior-data`, and `battle-engine` in parallel with early-game NPCs/creatures while the intro plays; distant overworld entities stream in by proximity.
  - Non-boot overlays (`ui-overlays`, `joedex-overlay`), `battle-vfx-data`, `pokered-music`, `three-loaders`, and `test-harness` (strictly under `IS_TEST_MODE`) load on demand, enforced by CI bundle budgets ([check-bundle-size.mjs](scripts/check-bundle-size.mjs)).
- **Rendering & Frame-Rate Controls**:
  - Playable-game geometry uses cached `MeshLambertMaterial` shaders, static mesh merging ([mergeStaticMeshes.js](src/engine/mergeStaticMeshes.js)), frozen static transforms, and `8`-unit spatial hash grids.
  - `6×6` frustum-culled terrain and coastal water chunks ([terrainRenderer.js](src/world/terrainRenderer.js)), GPU vertex-shader tall-grass sway, `30 Hz` distant animation LOD, GPU shader pre-warming ([gpuWarmup.js](src/engine/gpuWarmup.js)), pooled procedural VFX shaders ([vfx.js](src/engine/vfx.js)), texel-snapped directional shadows with policy-gated updates ([shadowPolicy.js](src/game/shadowPolicy.js)), dirty-checked minimap rendering ([minimap.js](src/world/minimap.js)), hidden-tab GPU pause, and automatic adaptive quality step-down.

---

## Dev Studio & Inspection Routes

All `13` standalone Three.js viewers and reference tools are configured in [vite.config.js](vite.config.js) and published under `/dev/`:

| Route | Tool | What It Inspects |
| :--- | :--- | :--- |
| `/dev/` | Dev Studio Hub | Index of all dev viewers and direct live `/?inspect=` world shortcuts |
| `/dev/world/` | 3D World Section Viewer | All `36` Copolla overworld towns/routes, minimap, doors, ledges, and warps |
| `/dev/interior/` | 3D Interior Inspector | All `169` interiors/dungeons with colliders, warps, and lighting presets |
| `/dev/copollamon/` | 3D Copollamon Viewer | `151` species GLBs, animations, bones, materials, and target heights |
| `/dev/models/` | Copollamon Viewer Redirect | Redirects to `/dev/copollamon/` |
| `/dev/npcs/` | 3D NPC & Character Viewer | Player + `56` NPC/Leader/Rival rigs and Idle/Walk playback |
| `/dev/animations/` | 3D Animation Studio | `214` animated rigs, frame timeline, skeleton overlay, `96` battle juice motions, and Bike/Fishing/Surfboard rigs |
| `/dev/items/` | 3D Item Model Viewer | `134` item models, `8` Gym Badges, and `192×192` WebP icons |
| `/dev/props/` | 3D Props & Vehicles Viewer | `54` catalog props (buildings, S.S. Anne, Bicycle, foliage, kiosks) |
| `/dev/badges/` | Copolla Gym Badges & Case | All `8` sculpted metallic badges, Trophy Case, and TM rewards |
| `/dev/vfx/` | Battle Arenas & VFX Sandbox | `176` bespoke move VFX across `10` battle arena biomes |
| `/dev/audio/` | Chiptune Sound Test & Cries | `44` music tracks, `151` species cries, and SFX soundboard |
| `/dev/atlas/` | Dex Atlas & Reference Sheets | `18` published WebP showcase/atlas sheets + `151` side-by-side dex refs |

Main-game URL shortcuts also support `/?inspect=<section>` (e.g., `/?inspect=pallet_town`, `/?inspect=interior:prof_lab`, `/?inspect=town_map`).

---

## Project Structure

```text
project-copolla-verse/
├── index.html                   # Main game entry
├── vite.config.js               # Multi-entry build, manualChunks, dev asset copy & service worker plugin
├── public/
│   ├── sw.js                    # Offline service worker template (populated at build time)
│   ├── draco/                   # Self-hosted Three.js r172 Draco WASM decoder
│   └── models/
│       ├── creatures/           # 151 Draco GLBs (bulbajoe .. mewjoe)
│       ├── npcs/                # 56 Draco NPC/Leader/Rival GLBs
│       ├── items/               # 135 Draco item GLBs + icons/ (135 WebP icons)
│       ├── props/               # 53 Draco prop GLBs
│       ├── badges/              # 8 Draco badge GLBs + icons/ (8 WebP icons)
│       ├── portraits/           # 26 setting-specific Joe portrait WebPs
│       ├── shared/              # 2 shared WebP Joe-face textures (512 & 1024)
│       ├── trainer.glb
│       ├── joeball.glb
│       └── joe_face_portrait.webp
├── src/
│   ├── main.js                  # Entry point: test API (test mode only), boot(), animate()
│   ├── game/                    # Core shell: state, store, gameState, context G, boot, loop, scene, lazy loaders
│   ├── flows/                   # Cross-system gameplay flows (battle, evolution, fieldMoves, interactions, save, safari)
│   ├── engine/                  # Shared services: input, saveSystem/saveSchema, audio, assetLoader, playerProps, vfx, a11y
│   ├── battle/                  # BattleScene facade, pure engine/ rules, presentation/ 3D scene, battleMath, trainerAI, VFX
│   ├── world/                   # Overworld, Interiors, DungeonBuilder, cutscenes, terrain, minimap
│   ├── ui/                      # DOM overlays, kbCursor, touchControls, helpUI, modals/
│   ├── data/                    # Species, moves, trainers, items, Copolla grid, interiors/dungeons, music
│   └── dev/                     # Standalone viewer apps for /dev/*
├── dev/                         # HTML shells, manifest.json & WebP atlas/ref sheets (see dev/models/README.md)
├── docs/                        # Architecture, battle rules & trainer AI docs
├── scripts/                     # Validators, bundle check, GLB/Blender tools & dev-only utilities
├── tests/                       # Vitest unit tests (tests/unit/) & Playwright E2E suites (tests/e2e/)
└── .github/workflows/           # CI gate (ci.yml) and GitHub Pages deploy (deploy.yml)
```

---

## Development, Verification & Asset Scripts

```bash
# Install dependencies and start local Vite dev server (port 5173)
npm install
npm run dev

# Build production bundle (emits ./dist) and preview locally
npm run build
npm run preview

# Run the full local CI gate (lint, typecheck, unit tests, all data/map validators, build, bundle budgets)
npm run check
```

### Testing & Validation

- **Lint & Typecheck**: `npm run lint`, `npm run typecheck`
- **Unit Tests**: `npm test` (Vitest; `npm run test:watch` for watch mode)
- **Data & World Integrity**:
  - `npm run validate:data` — Cross-references across rooms, doors, warps, encounters, trainers, items, flags, and text
  - `npm run validate:reachability` — Room reachability and softlock verification
  - `npm run validate:obtainability` — Verifies every species has an in-game source
  - `npm run validate:critical-path` — Verifies badges, HMs, gates, and key items in progression order
  - `npm run validate:paths` — Overworld path and collision check
  - `npm run export:dialogue` — Regenerates [docs/dialogue-export.txt](docs/dialogue-export.txt) (`node scripts/export-dialogue.mjs --check` to verify)
- **End-to-End & Bundle Budgets**: `npm run test:e2e`, `npm run test:e2e:full`, `npm run test:visual`, `npm run check:bundle`

### Asset Pipeline & Dev Utilities

- **GLB Packing & Shared Texture Extraction**: `node scripts/optimize-glbs.mjs`
- **Draco Compression & Verification (all `405` GLBs)**:
  - `node scripts/compress-glbs-draco.mjs`
  - `node scripts/compress-glbs-draco.mjs --verify`
  - `node scripts/decode-glb-draco.mjs`
- **Blender Source Build & Audits**:
  - `npm run build:models` (rebuilds GLBs from `scripts/blender/`)
  - `python scripts/verify-glb-integrity.py`
  - `python scripts/verify-glb-normals.py`
  - `python scripts/verify-glb-faces.py`
  - `python scripts/build_dev_atlas.py` (regenerates `/dev/models` atlas, comparison, and lineup sheets)
- **Offline Save Move Utility (dev-only, never bundled)**: `node scripts/dev-correct-save-moves.mjs --in <save.json> [--out <fixed.json>] [--species <id> --replace <move> --with <move> | --backfill-evo-moves]`

Detailed model calibration, scale tiers, and atlas documentation live in [dev/models/README.md](dev/models/README.md).
