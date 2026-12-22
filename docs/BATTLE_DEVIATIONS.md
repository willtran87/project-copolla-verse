# Battle rules: where we differ from Gen 1

The battle engine (`src/battle/engine/**`, formulas in `src/battle/battleMath.js`) implements
Gen-1-style **mechanics**: the damage formula, stat-stage table, crit, accuracy, status, escape,
and capture routines. Text, names, and data are specific to Copolla-verse.

This page lists every **deliberate** difference from Gen 1 along with the test that pins it, so a
change to the behaviour fails a test and stays documented here. Tests live in
`tests/unit/battleParity.test.js` unless another file is named. Parity tests prefixed with
`DEVIATION:` pin intentional departures from Gen 1; tests prefixed with `Gen 1:` pin behaviour
that matches Gen 1.

The parity suite runs the real engine headless (with the presenter stubbed the same way as
`battleFuzz.test.js`) using a scripted `Math.random`, organized by effect category. An independent
reference implementation of the Gen 1 damage formula (`gen1Damage`) inside the test is compared
against `calcHitDamage` across 120 seeded matchups and on the live engine path.

## 1. Gen 1 glitches not reproduced

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| Focus Energy **divides** the crit chance by 4 | Multiplies it by 4 (capped at 255/256) | `FIXED: Focus Energy quadruples the crit chance (Gen 1 bug divided it by 4)` |
| 100% moves miss 1/256 of the time | Never miss | `DEVIATION: a 100% move never misses (no 1/256 miss)` |
| Badge boosts re-stack on every stat change | Applied once, after stages, to the player only | `DEVIATION: the boost is applied exactly once, after stages (no Gen 1 re-stacking glitch)` |
| Reflect/Light Screen on a Defense > 511 wraps modulo 256 | No wrap-around | `DEVIATION: Reflect never wraps a Defense past 255 (Gen 1 overflow glitch not reproduced)` |
| Rest/Recover fail when max HP − HP is 255 or 511 | Only fail at full HP | `Rest fails at full HP (FIXED: no 255/511-HP-gap failure)` |
| Counter can return damage from an earlier turn | Only damage taken this turn | `FIXED: only damage from the current turn counts (no stale Counter)` |
| Substitute at exactly 1/4 HP leaves the user on 0 HP | Fails ("Not enough HP") | `DEVIATION: Substitute at exactly 1/4 HP fails instead of making the user faint` |
| Damage that comes out as 0 after type multipliers turns into a miss | Minimum 1 damage | `DEVIATION: damage is at least 1 (Gen 1 turns a 0-damage hit into a miss)` |
| Re-transforming is allowed (endless PP when two Transform users meet) | A second Transform fails | `DEVIATION: a second Transform fails (Gen 1 allows re-transforming)` |
| Leech Seed damage grows with the Toxic counter | Always 1/16 max HP | `DEVIATION: the Toxic counter does not raise Leech Seed damage` |
| Rest keeps the Toxic counter | Rest clears it | `DEVIATION: Rest clears the Toxic counter` |

## 2. Simplifications and design choices

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| A critical hit uses raw stats (burn and badge boosts ignored) | A crit ignores stat **stages** and screens (as in Gen 1) but keeps burn halving and badge boosts | `DEVIATION: a critical hit keeps burn and badge boosts (Gen 1 crits use the raw stats)` |
| Dual-type multipliers are applied one at a time, flooring after each | One product multiplier, floored once (can differ by 1 HP when one type is 2× and the other 0.5×) | `… matchups agree (exact; ±1 only where a dual type mixes 2x and 0.5x)` |
| Wrap, Bind, Fire Spin, and Clamp stop the target from acting for 2–5 turns | The target still acts and takes 1/16 max HP each turn; switching out frees it (no lockdown loops) | `DEVIATION: the trapped foe still acts and takes 1/16 max HP per turn instead` |
| Freeze lasts until a Fire hit or Haze | Also thaws on its own: 10% per turn from the 4th frozen turn | `DEVIATION: freeze thaws by itself (10% per turn from the 4th frozen turn)` |
| Reflect, Light Screen, and Mist last until switching out | 5 turns | `DEVIATION: screens and Mist wear off after 5 turns (Gen 1: until switched out)` |
| Disable lasts 1–8 turns | 2–5 turns | `DEVIATION: Disable lasts 2-5 turns (Gen 1: 1-8); the disabled move cannot be chosen` |
| Bide stores for 2–3 turns | Always 2 turns | `DEVIATION: always exactly 2 storing turns (Gen 1: 2-3)` |
| Mimic lets the player pick any of the foe's moves | Copies the foe's last-used move (full PP); fails if it has not moved | `Mimic copies the foe's last move into the Mimic slot until the battle ends`, `Mimic fails before the foe has used a move` |
| Haze cures the **foe's** major status | Status is untouched | `DEVIATION: Haze does not cure the foe's major status` |
| Haze leaves Substitute and Transform alone | Haze clears every volatile on both sides, including Substitute and Transform | `DEVIATION: Haze also removes substitutes and undoes Transform` |
| Seismic Toss, Night Shade, and Sonic Boom skip the type chart | Fixed-damage moves fail against a 0× type; otherwise type is ignored | `DEVIATION: Seismic Toss cannot hit a Ghost …`, `DEVIATION: Night Shade cannot hit a Normal type …`, `DEVIATION: Sonic Boom and Dragon Rage respect type immunity …` |
| Struggle is Normal-type (cannot touch a Ghost) | Typeless | `DEVIATION: Struggle is typeless, so it hits a Ghost` |
| Escape odds keep rising by 30 per attempt | Same formula, and the 3rd attempt always succeeds | `DEVIATION: the third escape attempt always succeeds` |
| Choosing ITEM/PKMN/RUN during Thrash, Bide, or a charge is disallowed | Allowed; abandons the lock | `DEVIATION: a non-FIGHT action (switch, item, run) abandons a Bide/Thrash/charge lock` |

## 3. Trainer and wild AI

Full per-class behaviour is documented in [TRAINER_AI.md](TRAINER_AI.md) (tests: `tests/unit/trainerAI.test.js`).

| Gen 1 behaviour | Ours | Pinned by |
| --- | --- | --- |
| Wild creatures pick a move uniformly at random | Basic AI: weighted by score, never picks a 0× or useless move while a useful one exists | `trainerAI.test.js`: `a wild creature (no trainer) -> basic`, `never picks a 0x move (Normal vs Ghost) while a useful move exists (basic and tactical)` |
| Each trainer class has custom AI layers and items | Two tiers: tactical (gym leaders, Elite Four, champion, rival) and basic (everyone else). Items for gym leaders (1) and the champion (2) only | `trainerAI.test.js`: `tactical: gym leaders, the Elite Four, the champion and the rival; basic: everyone else`, `every gym leader and the champion in the game data can use items; no one else can` |
| The Elite Four use items | They do not | `trainerAI.test.js`: `Elite Four never -> null` |

## 4. Core Gen 1 mechanics matched

| Rule | Implementation | Pinned by |
| --- | --- | --- |
| Stat & accuracy stages | Gen 1 ratio table (−1 = 0.66, −5 = 0.28; shared by stats and accuracy) | `stat stages use the Gen 1 ratio table …` |
| In-battle stat rounding & cap | Floored at every step (stage, badge, burn/paralysis), clamped to `1..999` | `in-battle stats are integers clamped to 999`, `battleMath.test.js`: `floors every step and clamps to 1..999` |
| Reflect / Light Screen | Doubles defending stat before damage calculation; crits ignore screens | `Reflect doubles Defense against physical hits; a crit ignores it` |
| High-stat `/4` scaling & base cap | Both Attack and Defense divided by 4 when either exceeds 255; base damage capped at `min(997, base) + 2` | `the live engine path gives the same numbers as the reference …` |
| Random damage roll | Integer `floor(d * R / 255)` for `R` in `217..255` | `the random factor spans exactly 217..255 / 255 (all 39 rolls)` |
| Critical hit rate | `baseSpeed / 512`, `×8` for high-crit moves, capped at `255/256` | `crit chance = base Speed / 512, x8 for high-crit moves (capped at 255/256)` |
| Physical / special split | Determined by move **type** (Fire, Water, Grass, Electric, Ice, Psychic, Dragon are special) | `Gen 1 uses the move TYPE for physical/special …`, `battleUIHud.test.js`: `follows the Gen 1 type rule, not a mislabelled category` |
| Multi-hit moves | Crit and per-hit damage rolled once; sequence stops on breaking a substitute | `Gen 1: crit and damage are rolled once; a first-hit crit makes every hit a crit`, `Gen 1: stops as soon as it breaks a substitute (no damage carries through)` |
| Hyper Beam recharge | Skipped on KO, miss, or breaking a substitute | `Gen 1: breaks a substitute -> no recharge` |
| Two-turn moves & Fly/Dig | Recognized by id and name (including TM Razor Wind / Sky Attack); Fly/Dig users are unreachable even by Swift | `fly: the user is out of reach; …`, `dig: …` |
| Recoil, drain & Recover | Floored (minimum 1); Double-Edge recoil is `floor(damage / 4)`, Struggle recoil is `floor(damage / 2)` | `Double-Edge recoil is floor(damage / 4)`, `Absorb heals floor(damage / 2)`, `Recover heals floor(max HP / 2)`, `Struggle: 50 power, recoil floor(damage / 2), …` |
| Turn order, priority & ties | Both sides' move priority applies (including Counter at `−1`, level-up and TM18); Speed ties coin-flip | `the foe's planned move priority counts (a slower foe's Quick Attack goes first)`, `a Speed tie is a coin flip (rng … -> … first)`, `has -1 priority (both the level-up and the TM18 version)` |
| Type & status immunities | Thunder Wave vs Ground, Toxic vs Poison, Body Slam paralysis vs Normal | `Thunder Wave cannot affect a Ground type`, `Toxic cannot poison a Poison type`, `Body Slam cannot paralyze a Normal type` |
| Temporary state & locks | Transform, Mimic, and Conversion revert when battle ends; Thrash ends in confusion; Metronome calling Bide locks in | `Transform copies types, stats, stages and moves …`, `Thrash locks in for 2-3 turns, then the user becomes confused from fatigue`, `Metronome calling Bide locks Bide in like a normal use` |
| Wild double KO & Tower ghost | Wild double KO with no party left is a blackout; Joe Doll calms the Tower ghost and escapes elsewhere | `wild double KO with no one left standing is a blackout, not a win`, `the Poké Doll calms the Tower ghost (calmed_doll), and is an escape item elsewhere` |

## 5. Presenter seam

Rules in `src/battle/engine/**` invoke presentation through seam methods on `BattleScene` (`_say`,
`_wait`, `_waitMessage`, `_emitUI`, `_animate*`, `battleVfx.*`, `sfx.*`), installed by
`src/battle/presentation/**`. The parity suite and fuzzer stub these by subclassing `BattleScene`:

- Rules await presentation promises directly (headless tests resolve them immediately).
- Battle text assertions inspect `_emitUI` messages.
- Randomness uses `Math.random` directly (tests override `Math.random` with a scripted generator).
- Attack routines accept `playerModel`/`wildModel` handles from the scene (stubbed in headless tests).
