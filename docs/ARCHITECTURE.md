# Architecture

Vanilla JavaScript ES modules, three.js for rendering, Vite for dev/build. No framework. This page
says where each concern lives and the few rules that keep the pieces from tangling.

## Boot and frame loop

```
index.html → src/main.js            (20 lines: install test API if test mode, boot(), animate())
             src/game/boot.js        preload, construct core UI, prepareWorld(), wire input
             src/game/prepareWorld.js builds Overworld, InteriorManager, minimap, BattleScene + callbacks
             src/game/loop.js        animate() → tick(dt, elapsed) → renderFrame()
```

`tick()` advances the active scene; `renderFrame()` draws it. In test mode with fixed step
(`?test=1`), the loop does not self-advance; tests call `window.__COPOLLA_TEST__.step(frames, dt)`.

## Folders

| Folder | Responsibility |
|---|---|
| `src/game/` | Core game shell: `state.js` (the one `state` object + defaults), `context.js` (`G`, shared mutable references), `scene.js` (renderer/camera/lights), `modes.js` (mode transitions), `overlays.js`, `lazyUI.js` (lazy UI singletons), `music.js`, `worldSync.js`, `transitions.js`, test API/hooks |
| `src/flows/` | Gameplay flows that span systems: `battleFlow.js` (start/end battles), `evolutionFlow.js`, `fieldMoves.js`, `overworldItems.js`, `safari.js`, `gameCorner.js`, `npcEvents.js`, `saveFlow.js`, and `interactions/` (the `handleInteract` dispatcher, split by NPC/object family) |
| `src/engine/` | Reusable services: `input.js` (the only key listener), `saveSystem.js` + `saveSchema.js`, `audio.js`, `assetLoader.js`, `vfx.js`, `accessibility.js`, `adaptiveQuality.js`, `swRegister.js`, `testMode.js` |
| `src/battle/` | `battleScene.js` (facade class) + `engine/` (rules, no three.js) + `presentation/` (three.js scene, camera, models, pacing); `battleMath.js` (pure formulas); `trainerAI.js`; VFX (`battleVfx.js`, `bespokeVfx.js`, `vfxPhysical.js`, `vfxElemental.js`, choreography) |
| `src/world/` | `overworld.js` (+ `overworld/`), `interiors.js` (+ `interiors/`), room/dungeon builders and styles, terrain, cutscenes, minimap |
| `src/ui/` | DOM overlays (one class per screen), `kbCursor.js` (shared keyboard cursor), `touchControls.js`, `helpUI.js`, `modals/` |
| `src/data/` | Game data tables. Several files are marked AUTO-GENERATED (see "Generated data" below) |
| `src/dev/` | Dev-only viewers served under `/dev/` |
| `scripts/` | Node validators and build checks (run in CI) |
| `tests/unit/`, `tests/e2e/` | Vitest and Playwright |

## Rules

**Shared state.** There is one `state` object (`src/game/state.js`). Mutable references shared
between modules (the overworld, interiors, battle, UI singletons, transition flags) live on `G`
in `src/game/context.js`; modules read and write `G.x` rather than keeping their own copies.

**Input.** `src/engine/input.js` owns the only `keydown`/`keyup` listeners. Screens push a layer
(`input.pushLayer(name, handler, opts)` returns `pop`); the top layer gets every routed key, and
the world handler only runs when no layer is open. Never add a `window` key listener elsewhere —
`grep "addEventListener('key"` should only find `input.js`. Bindings are rebindable
(Options → Controls) and stored in `options.keyBindings`. Gamepad polling and the touch D-pad
feed the same router.

**Battle rules vs presentation.** `src/battle/engine/**` must not import three.js, the DOM, timers,
`src/engine/`, `src/ui/` or VFX modules; it reaches presentation only through the seam methods
on `BattleScene` (`_say`, `_wait*`, `this.sfx`, `presentation/fxSeam.js` helpers).
`tests/unit/battleEngine.test.js` enforces this. The turn state machine (`turnPhase`:
CHOOSING → RESOLVING ⇄ ANIMATING → END) gates input; commands are accepted only in CHOOSING.

**Big classes split into method modules.** `Overworld`, `InteriorManager`, `BattleScene`,
`BattleVfxController`, `VfxManager`, `SoundEngine` and others keep their class (constructor and
public API) in the parent file and install method groups from a same-named folder
(`overworld.js` + `overworld/*.js`) as non-enumerable prototype methods; the installer throws on
duplicate names. Submodules never import their parent.

**Build chunks.** `vite.config.js` `manualChunks` routes any module in a same-named folder
(`src/{engine,world,battle,ui}/<name>/`) exactly like its parent `<name>.js`. If you add a split
folder elsewhere, extend `SPLIT_FOLDER_RE`: a parent and its methods landing in different chunks
causes a load-time TDZ crash ("Cannot access 'x' before initialization").

**File size.** No hand-written file outside `src/data/` over about 1,500 lines.

## Saves

`src/engine/saveSchema.js` declares every persisted field once (type, default, load/save
normalizers) plus numbered `MIGRATIONS` (current version in `CURRENT_SAVE_VERSION`). To add a
persisted field: add a `SAVE_FIELDS` entry; if old saves need converting, add a migration and bump
the version. `tests/unit/saveSchema.test.js` fails if a default key has no schema entry.

Writes go to a temp key, are read back and verified, then promoted; the previous two good saves
are kept as `__bak1`/`__bak2`. `loadSave()` falls back to the newest valid backup and reports what
happened via `getLastLoadInfo()`. Options → Save Data exports/imports JSON.

## Tests and checks

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint (errors fail CI) |
| `npm test` | Vitest: saves, battle math, seeded battle fuzzer (`FUZZ_N=2000` for more), input router, schema, accessibility, audio coverage |
| `npm run validate:data` | Cross-references in game data (doors, warps, trainers, items, flags) |
| `npm run validate:reachability` | Every room is reachable and escapable in every arrival state (softlock check) |
| `npm run validate:obtainability` | Every species has at least one source |
| `npm run test:e2e` | Playwright against a production build: keyboard-only smoke, overlay key-leak matrix, touch, layout, VFX, perf, PWA, visual |
| `npm run check` | All of the above except e2e |

Validators read some rules from source text (a parent file plus its same-named folder). If one
fails with `extractor: … not found`, a pattern it looks for changed shape. Known exceptions live in
`scripts/validation-allowlist.json`, each with a reason.

CI (`.github/workflows/ci.yml`) runs on pull requests and non-main pushes; the GitHub Pages deploy
(`deploy.yml`) calls it and only deploys if it passes. Playwright honours `PW_PORT` so parallel
runs don't collide.

## Test mode

`?test=1` (or the dev server) sets `IS_TEST_MODE` (`src/engine/testMode.js`) and installs
`window.__COPOLLA_TEST__` (state, step, dialogue, overlays, input log, encounters) plus event and
VFX hooks. Production builds without `?test` expose none of them; an e2e test checks this.

## Generated data

Files in `src/data/` headed AUTO-GENERATED came from compile scripts. Some were hand-corrected
after validators found broken exits and pushes (`pokeredParityData.js`, `pokeredDungeonData.js`);
re-running the generators would undo those fixes, so re-run the validators after any regeneration.
