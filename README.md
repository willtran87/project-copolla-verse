# COPOLLAMON: All-Joe Version (`project-copolla-verse`)

A full 3D Three.js + Blender recreation of **Copollamon: All-Joe Version** (built to `pret/pokered` parity across Copolla maps, dungeons, moves, battle formulas, evolution chains, sound cues, and story progression) where **every Copollamon, trainer, NPC, and player features Joe's face**.

- **Play Live**: [https://willtran87.github.io/project-copolla-verse/](https://willtran87.github.io/project-copolla-verse/)
- **Dev Studio Hub**: [https://willtran87.github.io/project-copolla-verse/dev/](https://willtran87.github.io/project-copolla-verse/dev/)

---

## Core Features

- **3D Copolla Overworld**: Full `340×360` tile grid ([pokeredWorldGrid.js](src/data/pokeredWorldGrid.js)) covering `36` towns, cities, and routes (`Pallet Town` to `Indigo Plateau`), featuring low-poly terrain with blended `pokered`-authentic grass/path boundaries, Joe-themed world landmarks & environmental details, coastal water with shoreline foam, jumpable one-way ledges, HM-gated trees/boulders/Surf, animated S.S. Anne departure, live `COPOLLA MAP` radar minimap, and Town Map Fly fast-travel.
- **169 Interiors & Dungeons**: Seamless 3D interiors across `52` main interiors ([pokeredInteriorData.js](src/data/pokeredInteriorData.js)) + `58` parity rooms ([pokeredParityData.js](src/data/pokeredParityData.js)) + `59` compiled dungeon floors ([pokeredDungeonData.js](src/data/pokeredDungeonData.js)) — Player's House, Prof. Joe's Lab, Joe-Centers (with Nurse Joe Yes/No choice menu), Joe-Marts, all 8 Copolla Gyms (including Vermilion's trash-can lock puzzle & Saffron warp tiles), Viridian Forest, Mt. Moon, Rock Tunnel, Rocket Hideout, Copollamon Tower, Silph Co., Power Plant, Seafoam Islands, Victory Road, Cerulean Cave, and Indigo League Hall of Fame.
- **Complete 151-Species Roster & 3D Asset Library**: `405` Draco-compressed glTF 2.0 `.glb` models (`18.56 MiB` total `dist/models/`, `0` PNGs):
  - `151` Copollamons (`#001 Bulbajoe` – `#151 Mewjoe`, `11.18 MiB`) with calibrated battle scales (`[0.52, 2.38]`) and `Idle`/`Walk`/`Attack`/`Hit` clips.
  - `56` NPC/Gym Leader/Elite Four/Rival rigs + player `trainer.glb` (`4.14 MiB` NPCs).
  - `135` 3D item props (`1.72 MiB`) + `135` `192×192` WebP icons (`0.60 MiB`).
  - `53` world/interior architectural & foliage props (`0.47 MiB`), `8` sculpted metallic Gym Badges (`0.05 MiB`) + `8` WebP icons (`0.03 MiB`), plus `joeball.glb`.
- **1:1 Gen-1 Battle Engine, Pacing & 176 Bespoke Move VFX**: Turn-based combat with Gen-1 accuracy/crit/STAB/status formulas, trainer AI ([trainerAI.js](src/battle/trainerAI.js)), catching, XP/evolution, move learning, synchronized animation/VFX/audio pacing ([battlePacing.js](src/battle/battlePacing.js)), Gen-1 timing parity (evolution sequence, Safari Zone catches/turns, fishing, HM field ceremonies, Joe Flute, Escape Rope/Fly, spin tiles, poison ticks, and blackout recovery), `10` biome battle arenas ([battleArenaEnv.js](src/battle/battleArenaEnv.js)), and `176` signature 3D move VFX & choreography profiles ([bespokeVfx.js](src/battle/bespokeVfx.js), [skillChoreography.js](src/battle/skillChoreography.js)).
- **Chiptune Audio Synthesizer**: Web Audio API dual-pulse/wave/noise synthesizer ([audio.js](src/engine/audio.js)) playing `44` `pokered` music tracks with smooth crossfading between scenes, all `151` species cries, and full original `pokered` battle/overworld/menu SFX wiring with idle scheduler pausing when muted and automatic node cleanup.
- **Pokered Opening, Prof. Intro & Local Save System (`v5`)**: Original `GAME JOE / THE COPOLLA VERSE` splash, `Spectrajoe` vs `Nidojoe` opening duel, cycling Title Screen showcase, Prof. Joe intro, starter table selection, and local save persistence with automatic migrations ([saveSystem.js](src/engine/saveSystem.js)).

---

## Gameplay Parity, Events & Save System

- **Story Triggers & Character Departures** ([cutsceneRunner.js](src/world/cutsceneRunner.js), [overworldCutscenes.js](src/world/overworldCutscenes.js), [interiorCutscenes.js](src/world/interiorCutscenes.js)): Faithful event choreography and off-screen NPC departures after battles/cutscenes for rivals, Gym Leaders, Team Rocket bosses, Snorlax wake-up, Pokémon Tower 2F rival & unidentified `"GHOST"` encounters before Silph Scope, S.S. Anne hallway rival ambush, scripted 3D Old Man Weedlejoe catching demo, Game Corner Rocket Poster grunt guard, Silph Co. Giovanni/President sequence, and Cinnabar Fossil exit-and-reenter revival.
- **Items, Battle & Party Mechanics**:
  - Post-evolution move learning (e.g., Abrajoe → Kadabrajoe learning `Confusion` at Lv.16, Magikarpjoe → Gyaradosjoe learning `Bite` at Lv.20) and HM move replacement protection in [moveLearnUI.js](src/ui/moveLearnUI.js).
  - Reusable Joe Flute (`poke_flute`) playable in battle to wake sleeping Copollamons on both sides ([battleScene.js](src/battle/battleScene.js), [battleUI.js](src/ui/battleUI.js)).
  - Persistent Vitamin stat boosts preserved across level-ups, evolutions, and evolution previews ([creatures.js](src/data/creatures.js), [evolutionUI.js](src/ui/evolutionUI.js)), plus overworld Vitamin & Elixir/Max Elixir (`restoreAllMoves`) support and active Repel guarding ([main.js](src/main.js), [bagUI.js](src/ui/bagUI.js)).
  - Status & healing parity: Antidote cures `'toxic'` as well as `'poison'` (overworld, bag, battle UI, and battle scene), Full Heal / Full Restore cure active confusion and reset `toxicCounter` (including enemy trainer items), burn damage never escalates with stale `toxicCounter`, and overworld poison ticks handle both `'poison'` and `'toxic'`.
  - Interactive Nurse Joe Yes/No dialogue choices ([dialogueUI.js](src/ui/dialogueUI.js)), PC Box deposit healing (`healCreature`), and conscious-party guards across [pcBoxUI.js](src/ui/pcBoxUI.js) and [daycareUI.js](src/ui/daycareUI.js).
- **Save System (`v5`) & Automatic Migrations** ([saveSystem.js](src/engine/saveSystem.js)): Saves to browser `localStorage` under `copolla_verse_save_v2` (schema `version: 5`). On load, automatically runs one-time evolution-level move backfill for `version < 5` (including trade/stone chains like `abrajoe -> kadabrajoe -> psyjoe` without re-adding moves forgotten later), reconciles previously wiped `vitaminUses` stat boosts across `party`/`pcBox`/`daycare`, and repairs desynced story flags/key items (`silph_saved`, `tower_marowak_calmed`, `poke_flute`).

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
| HUD `[RADAR]`, `[BGM]`, `[SFX]` | Toggle Copolla minimap radar, background music, and SFX |

---

## Performance & Asset Optimization Architecture

COPOLLAMON includes a multi-layered asset, bundle, CPU, and GPU optimization pipeline:

- **Draco Mesh Compression, Animation Pruning, glTF JSON Compaction & Shared WebP Textures**:
  - `405` GLBs (`1,416` Draco primitives, `0` non-Draco primitives) compressed with `KHR_draco_mesh_compression` (`14-bit` position, `10-bit` normal & vertex color, `12-bit` UV, and lossless `uint8` `JOINTS_0`/`WEIGHTS_0`) decoded off-main-thread via self-hosted WebAssembly Web Workers (`public/draco/`).
  - Draco-safe animation pruning & lossless JSON compaction ([optimize-glbs.mjs](scripts/optimize-glbs.mjs)): dropped `16,030+` always-rest channels, pruned `95,228+` redundant keyframes, packed animation accessors into `1` shared `bufferView` per animated GLB, and omitted glTF 2.0 defaults (Round 13 v40 re-pass: `37.32 → 17.68 MiB` GLBs, `-52.63%`, `11,288 → 1,844` `bufferViews`, idempotent `0.00 MiB` on pass 2).
  - All `142` re-embedded Joe-face PNGs stripped into 2 shared WebP textures ([joe_face_512.webp](public/models/shared/joe_face_512.webp) & [joe_face_1024.webp](public/models/shared/joe_face_1024.webp), `47.1 KiB` total, `0` embedded PNGs remaining); `135` item & `8` badge icons + `joe_face_portrait.webp` (`5.4 KiB`) stored as RGBA WebP (`0` `.png` files anywhere under `public/models/`); `151` refreshed v40 `/dev/atlas/` previews stored as `≤960w` WebP (`2.14 MiB`), keeping total `dist/` at **`35.38 MiB`** (down from `151.65 MiB`).
  - Deduplicated at runtime via normalized-URL & `ImageBitmap` cache fast-path with 16×16 FNV-1a fallback, parse-time matte GLB `MeshStandardMaterial → MeshLambertMaterial` conversion (`metalness < 0.25 && roughness >= 0.45`, skipping `/badges/` and PBR/physical maps in [textures.js](src/engine/assetLoader/textures.js)), `anisotropy = 4`, trilinear mipmapping, `THREE.Cache`, and a `32`-species LRU cache with active instance ref-counting ([assetLoader.js](src/engine/assetLoader.js)).
- **Two-Phase Progressive Boot, Lazy Music/Cries/UI/Flows/Test Harness, Non-Blocking Fonts & On-Demand Chunk Splitting**:
  - **Phase 1**: Preconnects + loads Google Fonts non-render-blocking (`index.html`), preloads `pokeredMusicData.js` + `pokeredCryData.js` lazily in parallel (`audio.js` compiles tracks on demand), dynamically imports `testApi.js` ([main.js](src/main.js)) and `testHooks.js` ([boot.js](src/game/boot.js)) strictly under `IS_TEST_MODE` into a lazy `test-harness` chunk (`29.52 kB`), splits `src/flows/` (except `saveFlow.js`) into a lazy `gameplay-flows` chunk (`103.89 kB`) via [lazyFlows.js](src/game/lazyFlows.js), and routes `accessibility.js` & `kbCursor.js` into `core-engine` so `joedex-overlay` (`24.37 kB`) never preloads; `dist/index.html` preloads `main` (`0.95 kB`), `game-core` (`195.09 kB`, down from `294.61 kB`), `core-engine` (`217.89 kB`), `three-vendor` (`589.36 kB`), `pokered-gen1` (`192.48 kB`), `pokered-kanto-map` (`171.05 kB`), and `pokered-world-data` (`387.56 kB`) (`1,755.08 kB` raw boot JS, `-97.39 kB`).
  - **Phase 2 (`prepareWorld()`)**: Dynamically imports `gameplay-flows` (`103.89 kB`), `world-engine` (`310 kB`), `interiors-engine` (`123 kB` + `interiors-builders` `373 kB` + `pokered-interior-data` `359 kB`), and `battle-engine` (`375 kB`, incl. `BattleUI`, kept completely off boot preload!) in parallel with `8` early-game NPCs + core creatures/props while the intro plays; distant Copolla entities (`> 85` units) stream lazily on proximity inside `Overworld._updateVisibilityCulling()`.
  - Every app chunk stays `≤ 388 kB` with zero circular warnings (`battle-vfx-data` `240 kB`, `ui-overlays` `284 kB` incl. `ProfIntro`/`StarterSelect`, `pokered-music` `216 kB` incl. `pokeredCryData.js`, `gameplay-flows` `103.89 kB`, `test-harness` `29.52 kB`, and `joedex-overlay` `24.37 kB` load strictly on demand); `copyDevViewerAssetsPlugin()` allowlists only the `18` Atlas sheets + `manifest.json` into `dist/dev/` (`11.48 MiB`, blocking local scratch sheets).
- **GPU Draw-Call Collapse, 100% Playable-Game Lambert Shaders, Water Culling, VFX Pooling & Frame-Rate Controls**:
  - `0` `MeshStandardMaterial` and `0` `MeshPhongMaterial` left in the entire playable game (`src/world/`, `src/battle/`, `src/ui/`, `src/engine/`; only dev-only `src/dev/badgesViewer.js` and `src/dev/animationsViewer.js` remain PBR) and `0` unsupported Lambert/Basic props across all `src/`.
  - `6×6` frustum-culled `MeshLambertMaterial` terrain & dry-inland-culled `MeshLambertMaterial` coastal water chunks ([terrainRenderer.js](src/world/terrainRenderer.js), `pokered-coastal-water-v3`, **`11,102 → 6,418` water tris, `-42.2%`** with `2`-tile coastal skirt), cached `toFastLambertIfMatte()` conversion for instanced matte foliage/prop GLBs (`tall_grass.glb`, trees, fences, rocks in [overworld.js](src/world/overworld.js)), and merged/memoized Lambert Joe landmarks in [envStructures.js](src/world/envStructures.js).
  - `40ms` (`25 Hz`) Web Audio scheduler with `0.20s` lookahead (`-37.5%` timer wakeups, [audio.js](src/engine/audio.js)), cached `_domRefs` + dirty-check guards in [battleUI.js](src/ui/battleUI.js) & [hud.js](src/ui/hud.js), and memoized `CanvasTexture`s (`anisotropy = 4`) across [townArchitecture.js](src/world/townArchitecture.js) & [interiorStyles.js](src/world/interiorStyles.js).
  - Unified capped shader material pool (`_shaderMatPools`, max `12`/type) covering all `9/9` procedural VFX `ShaderMaterial`s (`shockwave`, `beamCore`, `beamOuter`, `beamOrb`, `lightning`, `slash`, `projectileOrb`, `dome`, `groundCrack`) in [vfx.js](src/engine/vfx.js) & [spawnEffects.js](src/engine/vfx/spawnEffects.js), plus shared VFX geometries/materials flagged `userData.shared = true` with leak-free disposal ([bespokeVfx.js](src/battle/bespokeVfx.js), [battleVfx.js](src/battle/battleVfx.js)).
  - Hidden-tab zero-GPU pause (`document.hidden`), `shadowMap.autoUpdate = false` with `10 Hz` overlay-paused backdrop throttling, light-space texel-snapped directional sun shadows (eliminates edge shimmer while walking), dirty-checked minimap with baked static landmarks ([minimap.js](src/world/minimap.js)), and shared scratch vectors in [main.js](src/main.js) & [vfx.js](src/engine/vfx.js).
  - Pre-filtered `78u` nearby entity/door/trainer lists + `30 Hz` distant background animation LOD (`> 26u`) in [overworld.js](src/world/overworld.js), dirty-flagged `_refreshDynamicVisuals()`, per-room cached glow lists, hoisted `SPIN_TILE_DIRS`, `28u` animation culling & throttled interaction prompts in [interiors.js](src/world/interiors.js), and `!root.visible` / empty-clip mixer early-exit in [assetLoader.js](src/engine/assetLoader.js).
  - Cached `MeshLambertMaterial` factories across overworld architecture, interiors, dungeons, architectural wall details, Joedex & Evolution pedestals ([interiorStyles.js](src/world/interiorStyles.js), [dungeonStyles.js](src/world/dungeonStyles.js), [wallDetailBuilder.js](src/world/wallDetailBuilder.js), [wallTextures.js](src/world/wallTextures.js), [joedexUI.js](src/ui/joedexUI.js), [evolutionUI.js](src/ui/evolutionUI.js)), trimmed interior/dungeon static shadow casters (`decorProps.js` `27 → 14`, `setPieces.js` `28 → 15`, combined `-47.3%`), GPU vertex-shader tall-grass sway, static geometry bucket merging ([mergeStaticMeshes.js](src/engine/mergeStaticMeshes.js)), frozen static transform matrices (`matrixAutoUpdate = false`), and `8`-unit spatial hash grids.

---

## Dev Studio & Inspection Routes

All 12 standalone Three.js & reference tools are configured in [vite.config.js](vite.config.js) and published under `/dev/`:

| Route | Tool | What It Inspects |
| :--- | :--- | :--- |
| `/dev/` | Dev Studio Hub | Index of all dev viewers & direct live `?inspect=` world shortcuts |
| `/dev/world/` | 3D World Section Viewer | All `36` Copolla overworld towns/routes, minimap, & warps |
| `/dev/interior/` | 3D Interior Inspector | All `169` interiors/dungeons with colliders, warps & lighting presets |
| `/dev/copollamon/` | 3D Copollamon Viewer | `151` species GLBs, animations, bones, materials & target heights |
| `/dev/models/` | Legacy Model Inspector | Direct alias to the 3D Copollamon & reference inspector |
| `/dev/npcs/` | 3D NPC & Character Viewer | Player + `56` NPC/Leader/Rival rigs & Idle/Walk playback |
| `/dev/items/` | 3D Item Model Viewer | `134` item models + `8` Gym Badges & `192×192` icons |
| `/dev/props/` | 3D Props & Vehicles Viewer | `54` catalog props (buildings, S.S. Anne, Bike, foliage, kiosks) |
| `/dev/badges/` | Copolla Gym Badges & Case | All `8` sculpted metallic badges + Trophy Case & TM rewards |
| `/dev/vfx/` | Battle Arenas & VFX Sandbox | `176+` bespoke move VFX across `10` battle arena biomes |
| `/dev/audio/` | Chiptune Sound Test & Cries | `44` `pokered` tracks, `151` species cries & SFX soundboard |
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
│   ├── battle/                 # BattleScene, battlePacing, 10 biome arenas, AI, choreo & VFX modules
│   ├── data/                   # Species, moves, trainers, items, Copolla grid & Pokered music
│   ├── dev/                    # 11 standalone viewer apps for /dev/*
│   ├── engine/                 # assetLoader (Draco/LRU/dedup), audio, mergeStaticMeshes, saveSystem (v5 migrations), vfx
│   ├── ui/                     # Opening/Prof/Starter intros, HUD, BattleUI, DialogueUI & lazy modals
│   └── world/                  # Overworld, Interiors, DungeonBuilder, cutsceneRunner/overworldCutscenes/interiorCutscenes, shaders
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
