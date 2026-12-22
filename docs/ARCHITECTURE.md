# Architecture

Vanilla JavaScript ES modules, three.js for rendering, Vite for dev/build. No framework. This page
describes where each concern lives and the rules that keep modules decoupled.

## Boot and frame loop

```text
index.html → src/main.js            (23 lines: lazy-install test API in test mode, boot(), animate())
             src/game/boot.js        preload, construct core UI, prepareWorld(), wire input
             src/game/prepareWorld.js builds Overworld, InteriorManager, minimap, BattleScene + callbacks
             src/game/loop.js        animate() → tick(dt, elapsed) → renderFrame()
```

`tick()` advances the active scene; `renderFrame()` draws it. In test mode with fixed step
(`?test=1`), the loop does not self-advance; tests call `window.__COPOLLA_TEST__.step(frames, dt)`.

## Folders

| Folder | Responsibility |
|---|---|
| `src/game/` | Core game shell: `state.js` (the one `state` object + defaults), `context.js` (`G`, shared mutable references), `scene.js` (renderer/camera/lights), `shadowPolicy.js`, `modes.js` (mode transitions), `gameState.js` (state machine), `store.js`, `lazyLoad.js`, `lazyFlows.js`, `lazyUI.js` (lazy singletons), `overlays.js`, `music.js`, `worldSync.js`, `transitions.js`, `testApi.js`, `testHooks.js` |
| `src/flows/` | Gameplay flows that span systems: `battleFlow.js` (start/end battles), `evolutionFlow.js`, `fieldMoves.js`, `overworldItems.js`, `safari.js`, `gameCorner.js`, `npcEvents.js`, `saveFlow.js`, and `interactions/` (the `handleInteract` dispatcher, split by NPC/object family) |
| `src/engine/` | Reusable services: `input.js` (the only key listener), `saveSystem.js` + `saveSchema.js`, `audio.js`, `assetLoader.js`, `playerProps.js`, `mergeStaticMeshes.js`, `gpuWarmup.js`, `vfx.js`, `accessibility.js`, `adaptiveQuality.js`, `swRegister.js`, `testMode.js` |
| `src/battle/` | `battleScene.js` (facade class) + `engine/` (rules, no three.js) + `presentation/` (three.js scene, camera, models, pacing); `battleMath.js` (pure formulas); `trainerAI.js`; VFX (`battleVfx.js`, `bespokeVfx.js`, `vfxPhysical.js`, `vfxElemental.js`, choreography) |
| `src/world/` | `overworld.js` (+ `overworld/`), `interiors.js` (+ `interiors/`), room/dungeon builders and styles, terrain, cutscenes, minimap |
| `src/ui/` | DOM overlays (one class per screen), `kbCursor.js` (shared keyboard cursor), `touchControls.js`, `helpUI.js`, `modals/` |
| `src/data/` | Game data tables. Several files are marked AUTO-GENERATED (see "Generated data" below) |
| `src/dev/` | Dev-only viewers served under `/dev/` |
| `scripts/` | Node/Python validators, build checks, asset pipeline, and dev-only utilities |
| `tests/unit/`, `tests/e2e/` | Vitest and Playwright suites |

## Rules

**Shared state.** There is one `state` object (`src/game/state.js`). The world layers do not keep
copies: `src/game/store.js` binds the overworld's and interiors' story flags, defeated trainers,
badges, and key items to live views of `state` (`bindStore` / `bindState`), so a flag set inside a
room is the saved flag. Use `setStoryFlag` / `subscribe` for change notification. Mutable
references shared between modules (the overworld, interiors, battle, UI singletons) live on `G` in
`src/game/context.js`; modules read and write `G.x` rather than keeping their own copies.

**Game state machine.** `src/game/gameState.js` decides what the player may do: states `TITLE`,
`INTRO`, `FIELD`, `FIELD_SCRIPT`, `OVERLAY`, `TRANSITION`, `BATTLE`, `EVOLUTION`, `HALL_OF_FAME`,
`LOADING`. Ask it (`canWalk`, `canInteract`, `canOpenMenu`, `canEncounter`, `canStartBattle`,
`canSave`, ...) instead of adding a busy flag. Short-lived states use named holds:
`const release = gameState.hold('FIELD_SCRIPT', 'fishing')` with `release()` called in `finally`.
An idle `FIELD_SCRIPT` hold is released by a 12 s watchdog. `state.mode` is an accessor that keeps
the machine informed.

**Saves.** Call `saveGame()`; it is the only runtime writer. Outside a stable state (battle,
evolution, Hall of Fame, mid-transition) the save is queued and written when the field returns.

**Lazy modules.** Load with `loadLazy(label, () => import(...))` (`src/game/lazyLoad.js`): one
retry, then the Reload banner for stale chunks or a toast. A global `unhandledrejection` handler
logs and toasts anything else.

**Input.** `src/engine/input.js` owns the only `keydown`/`keyup` listeners in playable game code.
Screens push a layer (`input.pushLayer(name, handler, opts)` returns `pop`); the top layer gets
every routed key, and the world handler only runs when no layer is open. Never add a `window` key
listener elsewhere — `grep "addEventListener('key"` under `src/` (excluding `src/dev/`) should only
find `input.js`. Bindings are rebindable (Options → Controls) and stored in `options.keyBindings`.
Gamepad polling and the touch D-pad feed the same router.

**Battle rules vs presentation.** `src/battle/engine/**` must not import three.js, the DOM, timers,
`src/engine/`, `src/ui/`, or VFX modules; it reaches presentation only through seam methods on
`BattleScene` (`_say`, `_wait*`, `this.sfx`, `presentation/fxSeam.js` helpers).
`tests/unit/battleEngine.test.js` enforces this. The turn state machine (`turnPhase`:
`CHOOSING → RESOLVING ⇄ ANIMATING → END`) gates input; commands are accepted only in `CHOOSING`.

**Big classes split into method modules.** `Overworld`, `InteriorManager`, `BattleScene`,
`BattleVfxController`, `VfxManager`, `SoundEngine`, and others keep their class (constructor and
public API) in the parent file and install method groups from a same-named folder
(`overworld.js` + `overworld/*.js`) as non-enumerable prototype methods; the installer throws on
duplicate names. Submodules never import their parent.

**Build chunks.** `vite.config.js` `manualChunks` routes any module in a same-named folder
(`src/{engine,world,battle,ui}/<name>/`) exactly like its parent `<name>.js`. If you add a split
folder elsewhere, extend `SPLIT_FOLDER_RE`: a parent and its methods landing in different chunks
causes a load-time TDZ crash (`Cannot access 'x' before initialization`).

**File size.** Keep hand-written files outside `src/data/` under about 1,500 lines.

## Saves

`src/engine/saveSchema.js` declares every persisted field once (type, default, load/save
normalizers) plus numbered `MIGRATIONS` (current schema version: `CURRENT_SAVE_VERSION = 6`). To
add a persisted field, add a `SAVE_FIELDS` entry; if existing saves need converting, add a
migration and bump `CURRENT_SAVE_VERSION`. `tests/unit/saveSchema.test.js` fails if a default key
has no schema entry.

`src/engine/saveSystem.js` manages two independent `localStorage` slots:
- **Auto slot** (`copolla_verse_save_v2`): automatic field saves.
- **Manual slot** (`copolla_verse_save_v2__manual`): intentional saves from the Start Menu.

Each slot writes to a temp key (`__tmp`), reads back and verifies it, then promotes it while
rotating the previous two good saves into `__bak1`/`__bak2`. `loadSave()` falls back to the newest
valid backup for the requested slot and reports load/repair details via `getLastLoadInfo()`.
Options → Save Data supports JSON export and import. Offline save move edits live exclusively in
the dev-only CLI `scripts/dev-correct-save-moves.mjs` and are never bundled into runtime code.

## Tests and checks

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint (errors fail CI) |
| `npm run typecheck` | TypeScript JSDoc check (`tsc -p jsconfig.json --noEmit`, 0 errors) |
| `npm test` | Vitest: saves, dual slots, battle math, parity, seeded battle fuzzer (`FUZZ_N=2000` for more), input router, schema, accessibility, audio coverage |
| `npm run validate:data` | Cross-references in game data (doors, warps, encounters, trainers, items, flags, text) |
| `npm run validate:reachability` | Every room is reachable and escapable in every arrival state (softlock check) |
| `npm run validate:obtainability` | Every species has at least one in-game source |
| `npm run validate:critical-path` | Badges, HMs, gates, and key items are reachable in progression order |
| `npm run export:dialogue` | Regenerates `docs/dialogue-export.txt` (`--check` verifies it is up to date) |
| `npm run check:bundle` | Boot JS, vendor, loader, app chunk, and CSS size budgets |
| `npm run test:e2e` | Playwright against a production build: keyboard-only smoke, overlay key-leak matrix, touch, layout, PWA |
| `npm run test:e2e:full` | Full Playwright suite including perf, leak budget, and bespoke VFX coverage |
| `npm run check` | `lint`, `typecheck`, `test`, all four `validate:*` scripts, `build`, and `check:bundle` |

Validators read some rules from source text (a parent file plus its same-named folder). If one
fails with `extractor: … not found`, a pattern it inspects changed shape. Known exceptions live in
`scripts/validation-allowlist.json`, each with a reason.

CI (`.github/workflows/ci.yml`) runs on pull requests, non-main pushes, and a daily schedule; the
GitHub Pages deploy (`.github/workflows/deploy.yml`) calls it and deploys only if it passes.
Playwright honours `PW_PORT` and `COPOLLA_OUT_DIR` so parallel runs do not collide.

## Test mode

`?test=1` (or the dev server) sets `IS_TEST_MODE` (`src/engine/testMode.js`) and lazily installs
`window.__COPOLLA_TEST__` (state, step, dialogue, overlays, input log, encounters) plus event and
VFX hooks from `src/game/testApi.js` and `src/game/testHooks.js`. Production builds without `?test`
expose none of them; an E2E test verifies this.

## Generated data

Files in `src/data/` headed `AUTO-GENERATED` are produced by compile scripts under `scripts/`.
`pokeredParityData.js` and `pokeredDungeonData.js` also carry manual room/warp corrections, so
re-run `npm run validate:data`, `npm run validate:reachability`, and `npm run validate:critical-path`
after any regeneration.

## Type checking

The codebase stays plain JavaScript. TypeScript (`tsc`) checks opted-in files through JSDoc
comments. `npm run typecheck` runs `tsc -p jsconfig.json --noEmit` and must report 0 errors.

- `jsconfig.json` sets `checkJs: false`, so only files whose first line is `// @ts-check` are
  checked. It uses `strict` with `noImplicitAny`, so every parameter in a checked file needs a
  type. Non-opted-in files are still parsed for exported types without reporting their own errors.
- Shared data shapes are JSDoc typedefs in `src/types.js` (`Species`, `Move`, `MoveInstance`,
  `Creature`, `Volatiles`, `Item`, `Bag`, `Trainer`, `Badge`, `StaticEncounter`, `Room` /
  `Interior`, `Options`, `A11ySettings`, `SaveState`, `RawSave`, `GameState`, `InputAction`,
  `KeyBindings`, `BattleUIState`, etc.). The file contains no runtime code.

Checked files (`grep -rl "@ts-check" src`):
`src/types.js`, `src/game/shadowPolicy.js`, `src/engine/saveSchema.js`, `src/engine/saveSystem.js`,
`src/engine/input.js`, `src/engine/adaptiveQuality.js`, `src/engine/accessibility.js`,
`src/engine/swRegister.js`, `src/engine/testMode.js`, `src/battle/battleMath.js`.

To opt in another file:

1. Add `// @ts-check` as its first line and run `npm run typecheck`.
2. Annotate parameters, return types, `let x = null`, `{}` / `[]` accumulators, and local `@typedef`
   shapes with JSDoc; import shared shapes with `/** @typedef {import('../types.js').Creature} Creature */`.
3. Mark genuinely untyped boundaries (parsed JSON, unchecked modules) with `any` or `unknown`, or
   re-type the import once at the top of the file (see `SPECIES` / `computeStats` in
   `saveSchema.js`).
4. Narrow with inline casts (`/** @type {string[]} */ (map.get(k))`).
5. When a data module gains a field, update its typedef in `src/types.js`.

`three` has no bundled types, and `@types/three` is not installed; files importing `three` report
an implicit-any error on the import unless those types are added.
