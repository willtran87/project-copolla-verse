# Battle rules: where we differ from Gen 1

The battle engine (`src/battle/engine/**`, formulas in `src/battle/battleMath.js`) implements
Gen-1-style **mechanics**: the same damage formula, stat-stage table, crit, accuracy, status,
escape and capture routines. Text, names and data are our own.

This page lists every **deliberate** difference from Gen 1. Each row names the test that pins it,
so a change to the behaviour fails a test and has to be explained here. Tests are in
`tests/unit/battleParity.test.js` unless another file is named. Parity tests that start with
`DEVIATION:` are the ones listed here. Tests that start with `Gen 1:` pin behaviour that matches
Gen 1, often after a bug fix.

How the parity suite works: it runs the real engine headless (the presenter is stubbed the same
way as `battleFuzz.test.js`) with a scripted `Math.random`, one `describe` per effect category.
A separate implementation of the Gen 1 damage formula inside the test (`gen1Damage`) is compared
with `calcHitDamage` on 120 seeded matchups and on the live engine path.

## 1. Glitches and bugs from Gen 1 that we fixed

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| Focus Energy **divides** the crit chance by 4 (a bug) | Multiplies it by 4 (still capped at 255/256) | `FIXED: Focus Energy quadruples the crit chance (Gen 1 bug divided it by 4)` |
| 100% moves miss 1/256 of the time | Never miss | `DEVIATION: a 100% move never misses (no 1/256 miss)` |
| Badge boosts are re-applied to every stat whenever a stat changes (stacking glitch) | Applied once, after stages, to the player only | `DEVIATION: the boost is applied exactly once, after stages (no Gen 1 re-stacking glitch)` |
| Reflect/Light Screen on a Defense > 511 overflows one byte, so the hit gets much stronger | No wrap-around | `DEVIATION: Reflect never wraps a Defense past 255 (Gen 1 overflow glitch not reproduced)` |
| Rest/Recover fail when max HP − HP is 255 or 511 | Only fail at full HP | `Rest fails at full HP (FIXED: no 255/511-HP-gap failure)` |
| Counter can return damage from an earlier turn | Only damage taken this turn | `FIXED: only damage from the current turn counts (no stale Counter)` |
| Substitute at exactly 1/4 HP leaves the user on 0 HP | Fails ("Not enough HP") | `DEVIATION: Substitute at exactly 1/4 HP fails instead of making the user faint` |
| Damage that comes out as 0 after type multipliers turns into a miss | Minimum 1 damage | `DEVIATION: damage is at least 1 (Gen 1 turns a 0-damage hit into a miss)` |
| Re-transforming is allowed (an endless PP source when two Transform users meet) | A second Transform fails | `DEVIATION: a second Transform fails (Gen 1 allows re-transforming)` |
| Leech Seed damage grows with the Toxic counter | Always 1/16 | `DEVIATION: the Toxic counter does not raise Leech Seed damage` |
| Rest keeps the Toxic counter | Rest clears it | `DEVIATION: Rest clears the Toxic counter` |

## 2. Simplifications and design choices

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| A critical hit uses the raw stats: burn and badge boosts are ignored | A crit ignores stat **stages** and screens (as in Gen 1) but keeps the burn halving and badge boosts | `DEVIATION: a critical hit keeps burn and badge boosts (Gen 1 crits use the raw stats)` |
| Dual-type multipliers are applied one at a time, flooring after each | One product multiplier, floored once. Can differ by 1 HP when one type is 2x and the other 0.5x | `… matchups agree (exact; ±1 only where a dual type mixes 2x and 0.5x)` (independent damage check) |
| Wrap, Bind, Fire Spin and Clamp stop the target from acting for 2–5 turns | The target still acts and takes 1/16 max HP each turn; switching out frees it (no lockdown loops) | `DEVIATION: the trapped foe still acts and takes 1/16 max HP per turn instead` |
| Freeze lasts until a Fire hit or Haze | Also thaws by itself: 10% a turn from the 4th frozen turn | `DEVIATION: freeze thaws by itself (10% per turn from the 4th frozen turn)` |
| Reflect, Light Screen and Mist last until the user switches out | 5 turns | `DEVIATION: screens and Mist wear off after 5 turns (Gen 1: until switched out)` |
| Disable lasts 1–8 turns | 2–5 turns | `DEVIATION: Disable lasts 2-5 turns (Gen 1: 1-8); the disabled move cannot be chosen` |
| Bide stores for 2–3 turns | Always 2 | `DEVIATION: always exactly 2 storing turns (Gen 1: 2-3)` |
| Mimic lets the player pick any of the foe's moves | Copies the foe's last-used move (full PP); fails if it has not moved | `Mimic copies the foe's last move into the Mimic slot until the battle ends`, `Mimic fails before the foe has used a move` |
| Haze cures the **foe's** major status | Status is untouched | `DEVIATION: Haze does not cure the foe's major status` |
| Haze leaves Substitute and Transform alone | Haze clears every volatile on both sides, including those | `DEVIATION: Haze also removes substitutes and undoes Transform` |
| Seismic Toss hits Ghosts, Night Shade hits Normal types, Sonic Boom hits Ghosts (fixed damage skips the type chart) | Fixed-damage moves fail against a 0x type; otherwise the type is ignored | `DEVIATION: Seismic Toss cannot hit a Ghost …`, `DEVIATION: Night Shade cannot hit a Normal type …`, `DEVIATION: Sonic Boom and Dragon Rage respect type immunity …` |
| Struggle is Normal-type (cannot touch a Ghost; a Ghost with no PP left was an endless battle) | Typeless | `DEVIATION: Struggle is typeless, so it hits a Ghost` |
| Escape odds keep rising by 30 per attempt | Same formula, and the 3rd attempt always works | `DEVIATION: the third escape attempt always succeeds` |
| Choosing ITEM/PKMN/RUN during Thrash, Bide or a charge is not possible (the move is forced) | Allowed; it abandons the lock | `DEVIATION: a non-FIGHT action (switch, item, run) abandons a Bide/Thrash/charge lock` |

## 3. Trainer and wild AI

Full per-class behaviour is in [TRAINER_AI.md](TRAINER_AI.md) (tests: `tests/unit/trainerAI.test.js`).

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| Wild creatures pick a move uniformly at random | Basic AI: weighted by score, never a 0x or useless move when a useful one exists | `trainerAI.test.js`: `a wild creature (no trainer) -> basic`, `never picks a 0x move (Normal vs Ghost) while a useful move exists (basic and tactical)` |
| Each trainer class has its own AI layers and items (X items, switching, Potions on route trainers) | Two tiers: tactical (gym leaders, Elite Four, champion, rival) and basic (everyone else). Items for gym leaders (1) and the champion (2) only | `trainerAI.test.js`: `tactical: gym leaders, the Elite Four, the champion and the rival; basic: everyone else`, `every gym leader and the champion in the game data can use items; no one else can` |
| The Elite Four use items | They do not | `trainerAI.test.js`: `Elite Four never -> null` |

## 4. Bugs fixed in this pass (now match Gen 1)

Found while writing the parity suite. Each was a small, targeted engine fix and is now pinned.

| Bug | Fix | Pinned by |
| --- | --- | --- |
| Negative stages used 2/(2−s) (−1 = 0.667) | Gen 1 ratio table (−1 = 0.66, −5 = 0.28; one table for stats and accuracy) | `stat stages use the Gen 1 ratio table …` |
| In-battle stats were unrounded floats with no cap | Floored at each step (stage, badge, burn/paralysis), clamped to 1..999 | `in-battle stats are integers clamped to 999`, `battleMath.test.js`: `floors every step and clamps to 1..999` |
| Reflect/Light Screen halved the final damage | Double the defending stat before the formula (a crit ignores it) | `Reflect doubles Defense against physical hits; a crit ignores it` |
| No /4 scaling when Attack or Defense > 255 | Both stats divided by 4 | `the live engine path gives the same numbers as the reference …` (row with Attack 300) |
| No 997 cap on the base damage | min(997, base) + 2 | independent damage check (level-100 cases) |
| Random factor floored a float (`d * (R/255)`), 1 HP low in some cases | Integer `floor(d * R / 255)` | `the random factor spans exactly 217..255 / 255 (all 39 rolls)` |
| High-crit moves were 4x | 8x (base Speed × 8 / 512, cap 255/256) | `crit chance = base Speed / 512, x8 for high-crit moves (capped at 255/256)` |
| Physical/special came from each move's `category` field; six TM moves were mislabelled (Normal/Flying marked special) | Gen 1 rule: the **type** decides (Fire, Water, Grass, Electric, Ice, Psychic, Dragon are special) | `Gen 1 uses the move TYPE for physical/special …`, `battleUIHud.test.js`: `follows the Gen 1 type rule, not a mislabelled category` |
| Multi-hit moves rolled crit and damage on every hit | Rolled once; every hit deals the same damage | `Gen 1: crit and damage are rolled once; a first-hit crit makes every hit a crit` |
| Multi-hit moves kept hitting after breaking a substitute | Stop at the break | `Gen 1: stops as soon as it breaks a substitute (no damage carries through)` |
| Hyper Beam needed a recharge after breaking a substitute | No recharge (also none on a KO or a miss) | `Gen 1: breaks a substitute -> no recharge` |
| Recoil, drain and Recover rounded to nearest | Floored (min 1) | `Double-Edge recoil is floor(damage / 4)`, `Absorb heals floor(damage / 2)`, `Recover heals floor(max HP / 2)` |

### Fixed in earlier review passes (commits `f82d74b`, `502d9b9`)

| Fix | Pinned by |
| --- | --- |
| Fly/Dig: the user cannot be hit, even by Swift | `fly: the user is out of reach; …`, `dig: …` |
| A wild double KO with no one left is a blackout, not a win | `wild double KO with no one left standing is a blackout, not a win` |
| The foe's move priority counts for turn order | `the foe's planned move priority counts (a slower foe's Quick Attack goes first)` |
| Speed ties are a coin flip | `a Speed tie is a coin flip (rng … -> … first)` |
| Type and status immunities (Thunder Wave vs Ground, Toxic vs Poison, Body Slam vs Normal) | `Thunder Wave cannot affect a Ground type`, `Toxic cannot poison a Poison type`, `Body Slam cannot paralyze a Normal type` |
| Transform / Mimic / Conversion revert when the battle ends | `Transform copies types, stats, stages and moves …`, `Mimic copies …`, `Conversion changes the user's types …` |
| Thrash ends in confusion from fatigue | `Thrash locks in for 2-3 turns, then the user becomes confused from fatigue` |
| Metronome → Bide works | `Metronome calling Bide locks Bide in like a normal use` |
| Struggle recoil is half the damage dealt | `Struggle: 50 power, recoil floor(damage / 2), …` |
| Counter has −1 priority, including the TM version | `has -1 priority (both the level-up and the TM18 version)` |
| The Poké Doll calms the tower ghost | `the Poké Doll calms the Tower ghost (calmed_doll), and is an escape item elsewhere` |
| Struggle vs Ghost endless battles, Transform PP (fuzzer finds) | `DEVIATION: Struggle is typeless, so it hits a Ghost`, `battleFuzz.test.js` invariants |

## 5. Data fixes

Found by the parity suite and fixed in `src/data/creatures.js`:

- `tm05_hyper_beam`, `tm15_hyper_beam`, `tm02_razor_wind`, `tm39_swift`, `tm43_sky_attack` and
  `tm49_tri_attack` were marked `category: 'special'` but are Normal/Flying; now `'physical'`.
  (The engine decides physical/special from the type anyway, so damage was already correct.)
- `tm10_double_edge` had `recoil: 0.33`; now `0.25`, matching the level-up Double-Edge and Gen 1.

Razor Wind and Sky Attack charge for a turn: `engine/attack.js` recognises two-turn moves by
name (`razorwind`, `skyattack`) as well as by id, so the TM versions charge too.

## 6. The presenter seam (limits)

Rules call presentation through a handful of methods on the scene (`_say`, `_wait`,
`_waitMessage`, `_emitUI`, `_animate*`, `battleVfx.*`, `sfx.*`), installed by
`src/battle/presentation/**`. The parity suite and the fuzzer stub these by subclassing, which
works but has limits:

- Rules still await presentation calls, so turn order depends on those promises resolving. The
  headless scene resolves them at once; a presenter that never resolves stalls the turn.
- The message log is only visible through `_emitUI` text, so tests match message strings. A new
  wording can break a test without a rules change.
- The engine draws from `Math.random` directly. Tests replace the global; there is no injected rng.
- Several rules read presenter state (`playerModel`/`wildModel` are passed into `_performAttack`).
  The headless scene gives them stub models.

A real event stream (rules emit `{type, payload}` events; the presenter consumes them) would
remove all four, but it touches every rules file, so it is left for a separate change.
