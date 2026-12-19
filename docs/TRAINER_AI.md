# Trainer AI

How opponents choose moves and items. Code: `src/battle/trainerAI.js` (`chooseEnemyMove`,
`chooseTrainerItem`); the engine calls them from `src/battle/engine/turnFlow.js` and
`actions.js`. Every rule below is pinned by `tests/unit/trainerAI.test.js` (engine-level checks
are in `tests/unit/battleParity.test.js`, `trainer AI in battle`). Differences from Gen 1 are
also listed in [BATTLE_DEVIATIONS.md](BATTLE_DEVIATIONS.md).

## Tiers by trainer class

| Tier | Who | How it is decided |
| --- | --- | --- |
| **Tactical** | All eight Gym Leaders (Pewter, Cerulean, Vermilion, Celadon, Fuchsia, Saffron, Cinnabar, Viridian), the Elite Four, the Indigo Champion, the Rival | `isGymLeader` / `isChampion` / rival-starter flags, id prefix `gym_`, `e4_`, `ace_`, `rival_`, or a title containing gym, elite, champion, rival or ace |
| **Basic** | Every other class in the game data: Beauty, Biker, Bird Keeper, Blackbelt, Bug Catcher, Burglar, Channeler, Cooltrainer, Cue Ball, Engineer, Fisher, Gambler, Gentleman, Hiker, Joemaniac, Jr. Trainer, Karate Master, Lass, Picnicker, Rocker, Sailor, Scientist, Scout, Super Nerd, Swimmer, Team Rocket, Team Rocket Boss, Youngster; and wild creatures | anything else |

Pinned by `tactical: gym leaders, the Elite Four, the champion and the rival; basic: everyone else`
(walks `TRAINER_LIST`, so a new class lands in the right tier or the test fails) and the
per-rule `… -> tactical` / `… -> basic` cases.

## Move choice (both tiers)

1. **Usable moves only**: PP left and not the disabled slot. None usable → `null` and the engine
   uses Struggle. One usable → that move, with no rng draw.
   (`only moves with PP left that are not disabled are considered; none -> null (Struggle)`,
   `a single usable move is returned without drawing from the rng`)
2. **Score** each move from 100. Large penalties (−88 to −95) make a move non-viable:
   - a damaging move the target is immune to (0x), except Counter;
   - Dream Eater on an awake target; Splash; an OHKO move when slower than the target;
   - a status move when the target already has a status, is behind a substitute, or is a Poison
     type (for poison);
   - a confusion move on a confused target; Leech Seed on a seeded or Grass target;
   - Reflect / Light Screen / Focus Energy / Substitute that is already up (Substitute also below
     28% HP);
   - Recover-type moves at 85% HP or more; a stat boost when every boosted stat is at +4 or more;
   - a stat drop when the target is at −6, behind Mist or behind a substitute.

   (`never picks … while a useful move exists (basic and tactical)`, one case per rule)
3. **Target in the air or underground** (Fly/Dig): self moves +36, attacks −88.
   (`while the player is in the air / underground, prefers a self move over attacking`)

## Basic tier

- Status move on a healthy target +6; Recover +34 below 45% HP, +8 below 65%.
- Damaging move: +20 if the estimate is a KO, +8 if super effective; small accuracy penalty
  (0.15 per missing point).
- Pick: weighted random over moves scoring above 30 (weight = score). If nothing scores above
  30, weighted over all usable moves.

Pinned by `weighted random over the viable moves (score > 30), not always the best` and
`falls back to the whole list when nothing is viable`.

## Tactical tier

- Damaging move: +72 for a KO, +44 for 2x or more, +28 for 1.5x, −22 if resisted, plus up to +28
  for the share of the target's HP it removes; drain +14 below 70% HP; recoil −20 below 30% HP
  (unless it KOs); Hyper Beam −10 unless it KOs; accuracy penalty 0.35 per missing point.
- Status: sleep/freeze +26, paralysis +20, other +14 while the target is above 35% HP (+4 after).
  Confusion +16 above 40%. Leech Seed +20 when its own HP is below 90% and the target's above 40%.
- Reflect / Light Screen +26 above 45% HP if the player has a matching (physical / special) move,
  +14 otherwise, −10 at 45% or less. Focus Energy +14 above 55% HP, −12 otherwise.
- Recover +58 below 45% HP, +18 below 65%, −20 below 85%, −88 at 85% or more.
- Stat boosts +20 (+6 if one stat is already at +2), −22 below 35% HP. Stat drops +12 while the
  target is above 60% and itself above 40%, −8 otherwise.
- Pick: uniformly at random among the moves within 5 points of the best score.

Pinned by `takes a KO when one is on the table`, `prefers a super-effective move and avoids
resisted ones`, `chooses evenly among moves within 5 points of the best score`, `Recover: heals
below 45% HP`, `Recover: never heals at 85% HP or more`, `opens with sleep/paralysis while the
target is healthy`.

Damage estimates use the battle's own damage formula pieces (type rule for physical/special,
stages, burn, STAB, type multiplier, fixed-damage moves, Psywave at its average, multi-hit at its
average hit count) without the random factor or crits.

## Items

`chooseTrainerItem(enemy, trainer, usedItemCount)` is checked at the start of the foe's turn
(not while it must recharge). Using an item takes the foe's turn.

| Class | Uses per battle | When | Item |
| --- | --- | --- | --- |
| Gym Leader | 1 | HP below 30% | Super Potion (68 HP); Hyper Potion (120 HP) if max HP ≥ 140 |
| Gym Leader | (same use) | otherwise, if asleep, frozen, paralyzed or burned | Full Heal (also ends confusion) |
| Champion | 2 | HP below 30% | Hyper Potion |
| Champion | (same uses) | otherwise, crippling status as above | Full Heal |
| Elite Four, Rival, all other classes, wild | 0 | never | none |

Low HP beats status: a gym leader below 30% HP that is also asleep drinks the potion. Plain
poison is not treated as crippling.

Pinned by the `items (chooseTrainerItem)` table in `trainerAI.test.js`,
`every gym leader and the champion in the game data can use items; no one else can`, and in
`battleParity.test.js`: `a gym leader below 30% HP spends its turn on a Super Potion, once per
battle`, `a recharging foe recharges instead of using an item`, `a gym leader cures sleep with a
Full Heal (and snaps out of confusion)`.

## Differences from Gen 1

- Gen 1 gives each trainer class its own layers of AI modifiers and its own items (X Attack,
  Guard Spec., Potions on some route trainers, switching for a few classes). Here there are two
  tiers and only gym leaders and the champion use items.
- Wild creatures in Gen 1 choose uniformly at random; here they use the basic tier, so they avoid
  useless moves.
- The Elite Four do not use items.
