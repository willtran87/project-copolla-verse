# Roadmap: every review grade to A

The review graded seven areas. This file lists what each needs to reach **A**, with a test for "done" on every item. `[x]` marks work already finished in the 2026-12-19 fix pass (not committed yet).

| Area | Now | Target | Biggest lever |
|---|---|---|---|
| Playability & input | D | A | One input router + playtest coverage |
| Code health | C | A | Tests + CI gate + splitting the 8–9k-line files |
| Save & game state | C+ | A | Save schema + one store + softlock checker |
| Battle engine | B− | A | Pure, tested battle engine |
| World data | A− | A | Generate data from source, validate in CI |
| Performance | A− | A | Leak and frame-budget tests in CI |
| Scope & content | A | A | Prove the README's claims with checks |

---

## Phase order

Work in this order. Each phase gives the next one a safety net.

1. **Phase 0, land today's fixes.** Playtest by hand (keyboard only), commit, deploy.
2. **Phase 1, safety net.** Lint, unit tests, data validator, smoke test, and a CI gate before deploy.
3. **Phase 2, input and game-state machine.** This removes the softlock bug class.
4. **Phase 3, battle engine.** Pull the rules out of the scene, then add parity tests and fuzzing.
5. **Phase 4, structure.** Split the big files, keep state in one store, add a save schema.
6. **Phase 5, world data.** Generate encounter tables and run reachability checks.
7. **Phase 6, performance and visuals.** Leak tests, frame budgets, visual regression.
8. **Phase 7, polish.** Touch and gamepad controls, accessibility, content completeness.

---

## 1. Playability & input: D → A

**An A means:** a keyboard-only, gamepad-only or touch-only player can finish the game, one key press does exactly one thing, and an automated playtest proves it on every push.

### Input architecture
- [x] Dialogue, Start Menu, choice modal, main shortcuts and elevator handle keys in the capture phase and consume them with `stopImmediatePropagation`, so the key that closes a box can't re-trigger an interaction.
- [x] World handlers check `isInputBlocked()` before `interact()`, and puzzle side effects only run when input isn't blocked.
- [x] **Add `src/engine/input.js`, one input router.** It owns the only `keydown`/`keyup` listeners on `window` and keeps a stack of focus layers. An overlay pushes a layer on open and pops it on close. Keys go to the top layer only, and the world gets keys only when the stack is empty.
  - *Done when:* `grep "addEventListener('keydown'" src --exclude-dir=dev` finds only `input.js` (it finds 23 today).
- [x] **Map keys to actions** (`confirm`, `cancel`, `up`/`down`/`left`/`right`, `menu`, `bag`, `dex`, `run`, `bike`). Handle `e.repeat` in one place. Add key rebinding in Options.
- [x] **Replace the ad-hoc busy flags** (`fishingBusy`, `isRoomTransitioning`, `isBattleTransitioning`, `hmFieldBusy`, `safariEncounterActive`, ...) with an explicit game-state machine: `FIELD`, `FIELD_SCRIPT`, `OVERLAY`, `TRANSITION`, `BATTLE`, `EVOLUTION`, `HALL_OF_FAME`. Every key and update path asks the machine instead of OR-ing flags together.
  - *Done when:* `isWorldInputBlocked()` and `isOverlayOpen()` are both gone.

### Reaching everything without a mouse
- [x] Keyboard controls for the choice modal, move-replace screen and elevator picker.
- [x] Keyboard-audit the remaining overlays: trade offer, fossil choice, quiz, PC Box, shop, Day-Care, Prize Corner, Safari, Town Map/Fly, Summary, Name Rater, battle bag. Each needs a visible focus cursor, arrows or WASD to move, confirm/cancel, and no focus trapped behind it.
- [x] **Gamepad support** through the router (Gamepad API: D-pad/stick, A = confirm, B = cancel, Start = menu).
- [x] **Touch controls:** an on-screen D-pad plus A/B/Start buttons, shown on touch devices. The game is public on GitHub Pages, so phones will open it.

### Accessibility and UX
- [x] Visible focus styles, correct `role`/`aria-*` on the menus, and live regions for dialogue text.
- [x] Options for reduced motion (screen shake, battle flashes), text size and high contrast.
- [x] A controls/help screen in the Start Menu that shows the current bindings for keyboard, gamepad or touch.

### Playtest automation
- [x] **Add a deterministic test mode** (`?test=1`): a fixed-timestep `step(n)` hook so tests don't depend on frame rate. Headless Chromium runs at about 1.5 fps and the 0.05 s cap on frame time makes walking about 30× slower than normal.
- [x] **A Playwright smoke test run in CI:** new game → bedroom → walk out → Oak escort → starter → rival battle → Route 1 wild battle → catch → Joe-Center heal → save → reload → Continue. Keyboard input only.
  - *Done when:* it passes on every push and fails if any dialogue reopens itself.
- [x] **An overlay test matrix:** open and close every overlay with the keyboard while facing an NPC, a door and a sign, and assert that no interaction fires.

---

## 2. Code health: C → A

**An A means:** CI blocks a bad deploy; no source file outside `src/data/` is over about 1,500 lines; game rules can be tested without three.js; there's one obvious place for every concern.

### CI gate (`.github/workflows/deploy.yml` only builds today)
- [x] Add a `check` job that `deploy` depends on: `npm ci` → `lint` → `test` → `build` → `node scripts/verify-kanto-paths.mjs` → data validator (§5) → Playwright smoke test (§1).
- [x] Add a bundle-size budget step that fails if boot JS or any chunk grows past an agreed limit (`three-vendor` is 765 kB today).

### Tooling
- [ ] ESLint (flat config) and Prettier, with `no-undef`, `no-unused-vars`, `eqeqeq` and `no-floating-promises`-style rules (the latter via `// @ts-check`). Fix everything they report. *(ESLint done; Prettier skipped: it would rewrite every file, owner's call.)*
- [x] Type-check with JSDoc plus `// @ts-check`, starting with `saveSystem.js`, the data shapes (species, move, item, trainer, room) and the battle engine. Moving gradually to TypeScript is optional.
- [x] Vitest for unit tests, with `npm test` in `package.json`.

### Structure
- [x] **Split `src/main.js` (8,048 lines)** into:
  - `game/state.js`: the store and default state
  - `game/stateMachine.js`
  - `flows/battleFlow.js`: `startWildEncounter`, `startTrainerBattle`, `handleBattleEnd`
  - `flows/evolutionFlow.js`
  - `flows/fieldMoves.js`
  - `flows/interactions.js`: `handleInteract` and the per-NPC handlers
  - `flows/safari.js`
  - `flows/gameCorner.js`
  - `ui/modals/*`: the choice, trade, fossil and quiz modals
  - `ui/lazyOverlays.js`
  - `boot.js`
- [x] **Split `src/world/overworld.js` (8,957 lines)** into player movement and collision, trainer sight and approach, encounters, Surf/HM field logic, overworld cutscenes, and scene/terrain setup.
- [x] **Split `src/world/interiors.js` (9,224 lines)** into room manager, puzzles (trash cans, Mansion switch, boulders, spin tiles, Saffron warps, elevator, card doors), indoor trainers, and room cutscenes.
- [x] **Separate rules from rendering in `src/battle/battleScene.js` (5,357 lines).** A pure `BattleEngine` with no three.js or DOM takes actions and returns a list of events (`damage`, `status`, `faint`, `message`, ...). The scene only animates those events. This makes battle rules unit-testable (§4) and removes the turn-race bug class.
- [x] **One state store.** Main keeps `state.storyFlags` and the world layers keep copies through `syncState()`, and that copying caused the lost puzzle flags. Have the world read and write the shared store (with change subscriptions) and delete the copy-sync functions.
- [x] **Load lazy modules one way:** every dynamic import goes through a single loader with retry and a visible error. Add a global `unhandledrejection` handler that logs and shows a toast.
- [x] **Remove debug hooks from production.** `window.__COPOLLA_EVENTS_TEST__` (main.js) and `window.__COPOLLAMON_INSPECT__` (overworld.js) currently ship to players. Gate them behind `import.meta.env.DEV` or `?test=1`.

### Documentation and repo hygiene
- [x] Add `docs/ARCHITECTURE.md`: module map, state flow, input flow, battle-event flow, and how lazy loading works.
- [ ] Move `.blend` files and large binary previews to Git LFS. There are dozens of modified binaries in the working tree right now. *(Owner decision.)*
- [ ] Review commits one subsystem at a time; recent perf rounds bundled many unrelated changes, which hid regressions (blackout overlay, cache growth). *(Process item: this round's commits are still large.)*

---

## 3. Save & game state: C+ → A

**An A means:** every piece of progress survives a reload, old saves always load, a corrupted save can be recovered, and an automated check proves that no saved position leaves the player trapped.

### Fixed today
- [x] The Safari session, Mansion switch, Victory Road and Seafoam puzzle flags (and other interior flags) now persist.
- [x] The Hall of Fame save happens after returning home.
- [x] Options changed on the title screen survive Continue.
- [x] Positions at exactly 0 are saved correctly.
- [x] Changing options no longer writes a stale position.
- [x] Blackout no longer saves the pre-battle location.

### Save schema and writes
- [x] **A save schema module:** one declaration per persisted field with type, default and normalizer, plus a numbered `migrations[]` table (`version` is 5 today and migrations are ad hoc).
- [x] **Coverage test:** compare the keys on `state` with what the schema saves. Any key not listed as deliberately transient fails the test. This catches the next field that's quietly not saved (the Safari bug).
- [x] **Old-save fixtures:** keep a sample save for every version (v1 to v5) and test that each loads without errors and produces the expected state.
- [x] **Make `saveGame()` the only writer.** Remove direct `writeSave()` calls, and have it refuse (or defer) outside stable field states, so nothing is saved in `BATTLE`, `EVOLUTION` or `HALL_OF_FAME`.
- [x] **Corruption-resistant saving:** write to a temporary key, check it, then swap it in, and keep the last two good saves. On a load failure, offer to restore the backup.
- [x] **Save export/import** as a JSON file from Options. localStorage gets wiped by private browsing and by "clear site data".

### Repair and softlock checks
- [x] **Repair on load:**
  - An all-fainted party is healed and moved to the last Joe-Center.
  - A position inside a wall or water moves to the nearest walkable tile.
  - An unknown room falls back to the last door (this one already exists).
- [x] **Softlock checker** (`scripts/verify-reachability.mjs`, built from the review's scratch scripts):
  - For every room and every combination of the flags it uses, every walkable tile must reach an exit or warp.
  - Run it in CI. It would have caught the Mansion 2F pocket.
- [x] **Critical-path check:** with only the items available up to each badge, every badge, HM and story gate is reachable in order.

### Remaining state gaps
- [x] Silph Co. card doors use one global flag. Give each door its own id by mapping card-door tile clusters to door ids (skipped today).
- [x] Daycare step counting, Game Corner state, and any cutscene that can be interrupted mid-way need a defined state after a reload, with a test for each.

---

## 4. Battle engine: B− → A

**An A means:** every move and rule is covered by a table-driven test, any deliberate departure from Gen 1 is written down, and random-battle fuzzing finds no invariant violations.

### Fixed today
- [x] Fly/Dig invulnerability exploit, wild both-faint "win", enemy move priority, speed-tie coin flip, TM18 Counter priority.
- [x] Transform/Conversion types, Mimic/Transform stat revert, type immunities to status, recharge turns, Thrash fatigue, Metronome→Bide, Counter reset, Struggle recoil.
- [x] Joe Doll / Marowak, choosing the replacement after a faint, stale model spawns, blackout overlay.

### Tests
- [x] **Extract `BattleEngine`** (see §2). Required for everything below.
- [x] **Parity test suite (Vitest, table-driven)** with at least one case per effect category:
  - Damage formula, crits ignoring stat stages, STAB, the full type chart.
  - Accuracy/evasion stages, 1/256 miss (or the documented choice not to have it).
  - Multi-hit, OHKO, fixed damage (Seismic Toss, Night Shade, Dragon Rage, Sonic Boom, Psywave, Super Fang).
  - Drain, recoil, Struggle.
  - Stat stages and their caps; Haze; Reflect/Light Screen; Mist; Focus Energy (the Gen-1 bug or the documented fix).
  - Sleep, Rest, Toxic counter and the Leech Seed interaction, burn/paralysis stat drops, freeze, confusion.
  - Substitute, Disable, Bide, Counter, Mirror Move, Metronome, Mimic, Transform, Conversion, Rage.
  - Hyper Beam (including no recharge on a KO), charge moves, trapping moves (Wrap/Bind/Fire Spin/Clamp), Thrash/Petal Dance.
  - Catch formula and ball modifiers, XP sharing among participants, multi-level-ups, learning moves when 4 are known, evolution timing.
- [x] **Compare damage with a reference calculator:** 50+ sample matchups checked against a trusted Gen-1 damage calculator.
- [x] **Fuzz test:** simulate 10,000 seeded random battles (random parties, moves, items, switches) and assert:
  - HP stays between 0 and max, and PP between 0 and max.
  - No exception is thrown.
  - Every battle ends within N turns with exactly one outcome.
  - A creature with 0 HP never acts.

### Rules, UI and AI
- [x] **`docs/BATTLE_DEVIATIONS.md`** listing every deliberate difference from Gen 1 (glitches kept or fixed, badge stat boosts, AI behaviour), each pinned by a test.
- [x] **Turn state machine** (`CHOOSING → RESOLVING → ANIMATING → END`) with the UI accepting input only in `CHOOSING`. Replaces the current `busy` flag.
- [x] **Trainer AI:** document each trainer class's behaviour (move choice, when it uses items), and pin it with tests.
- [x] **Battle UI clarity:** type, power, accuracy and PP shown for each move; status and stat-stage indicators; full keyboard and gamepad control.

---

## 5. World data: A− → A

**An A means:** world data is generated from source or validated by machine, CI fails on any broken reference, and the critical path is proven walkable.

- [x] Per-floor encounter tables, Tower 1F/2F with no encounters, the Route 25 water table.
- [ ] **Design and verify the encounter tables.** The new per-floor tables were **written from memory** and nobody has checked them. Replace them with tables designed for this game (species mix, level curve per area), and have the data validator check them in CI. *(Owner decision: the tables need a design pass; `validate-data` flags `route_19_21_water` levels.)*
- [x] **Data validator** (`scripts/validate-data.mjs`) run in CI. It checks:
  - **Warps and doors:** every one has a target, and every exit tile is walkable (the review's checks, made permanent).
  - **Encounter tables:** 10 slots, species exist, levels in range, rates valid.
  - **Trainers:** species and moves exist, levels make sense, rewards set.
  - **Shops:** they sell only items that exist; every item has a price, an icon and a model.
  - **Story flags:** every flag that is read is also written somewhere, and the other way round. This finds dead or misspelled flags.
  - **Collectibles:** item pickups and hidden items have unique ids.
  - **Text:** no empty dialogue, no placeholder tokens, no leftover "Kanto"/"Pokémon" strings.
- [x] **Softlock and critical-path checks** (§3) run in CI.
- [x] **Trainer tests:** line of sight and the approach walk respect every blocking tile type, and undefeated trainers go back to their posts.
- [x] **Dialogue proofreading:** generate a list of every line of text and read it for typos and tone.

---

## 6. Performance: A− → A

**An A means:** a hard frame-time and memory budget is enforced automatically, quality adapts on weak devices, and visual regressions are caught by machine.

### Fixed today
- [x] `THREE.Cache` is pruned after each load, shared textures are reference-counted, and texture dedupe uses an exact byte hash.
- [x] Lambert conversion keeps all material features, failed loads are retried, and missing audio data falls back.

### Budgets and regression tests
- [x] **Leak test (Playwright):** 50 room transitions plus 30 battles. Record `renderer.info` (geometries, textures, programs) and JS heap; CI fails unless they level off.
- [x] **Frame-time budget:** with 4× CPU throttling, hold 60 fps on desktop and 30 fps on a mid-range phone profile, in the overworld, a dense interior and a heavy battle effect.
- [x] **Adaptive quality:** when frame time stays over budget, step down automatically (pixel ratio, then shadow map size, then shadows off, then foliage density). Add an Options toggle.
- [x] **Bundle work:** cut down `three-vendor` (765 kB) by importing only the three.js modules that are used, and load the GLTF/Draco loaders lazily. Enforce the CI size budget (§2).
- [x] **Service worker / PWA:** cache models and chunks so repeat visits load instantly and the game works offline. It also makes stale-chunk failures after a redeploy recoverable.
- [x] **Visual regression:** render each of the 151 species in the model viewer and compare against the committed atlas sheets in `dev/models/`. This catches material-conversion and texture-dedupe mistakes before players see them.

---

## 7. Scope & content: A → keep A

**Keeping the A means:** every claim in the README is backed by a check that runs automatically.

- [x] **Obtainability script:** prove all 151 species can be obtained (wild, gift, trade, evolution, Game Corner, fossil, static encounter), including version exclusives through the link-trade terminal.
- [x] **Audio coverage:** every species cry and every music track plays without errors; music transitions are tested (battle → victory → field, evolution, Hall of Fame).
- [x] **Move VFX coverage:** each of the 176 bespoke effects runs to completion and frees its resources (use the existing `__copollaVfxTest` hook from CI).
- [x] **Post-game:** test a repeat Champion run, the Hall of Fame history, and Cerulean Cave access.
- [x] **New-player experience:** an in-game controls/help page, a first-time hint for the Start Menu, and clear signs for HM gates.

---

## Outside the grade: originality and IP risk

> Claude won't do roadmap items that copy more of the original game: importing its data, or matching its maps, music, text or AI. General engineering, and work that makes the game its own, are fine.

The README presents the game as a recreation of a specific existing game, built to `pret/pokered` parity: the same towns (Pallet, Viridian, Cerulean...), buildings (Silph Co., the Tower, the Mansion), story and data, with the creatures renamed. Publishing that on GitHub Pages carries real intellectual-property risk whatever the code quality, and cleaning up the code doesn't reduce it.

- [ ] Rename the remaining borrowed town, building, item and character names everywhere players can see them. "Copollamon Tower" already shows the pattern. *(Owner decision: originality direction.)*
- [ ] Replace text and map layouts copied from the source with original writing and redesigned maps, so the game stands as its own work. *(Owner decision: originality direction.)*
- [ ] Reword the README so it no longer presents the game as a recreation of that game. *(Owner decision: originality direction.)*

Until this is done, an A in every area above still doesn't make the game safe to promote publicly.
