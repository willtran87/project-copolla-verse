// @ts-check
// Pure Gen 1-style battle formulas shared by BattleScene and the trainer AI.
// No three.js, no DOM, no `this`. Every random decision takes an `rng` (defaults to Math.random,
// read at call time so tests can stub it) and the order of rng() calls matches the original
// inline code in battleScene.js so seeded runs stay reproducible.
import { getTypeEffectiveness } from '../data/types.js';

/**
 * The stat fields the formulas read. A full Creature (src/types.js) satisfies it; tests may pass
 * partial objects, so every field is optional and has a fallback.
 * @typedef {object} StatSource
 * @property {number} [atk]
 * @property {number} [def]
 * @property {number} [spAtk]
 * @property {number} [spDef]
 * @property {number} [spd]
 * @property {number} [atkStage]
 * @property {number} [defStage]
 * @property {number} [spAtkStage]
 * @property {number} [spDefStage]
 * @property {number} [spdStage]
 * @property {string|null} [status]
 */
/** @typedef {() => number} Rng  returns a float in [0, 1) */
/** @typedef {{id?:string, name?:string, psywave?:boolean}} MoveLike */

export const STAGE_MIN = -6;
export const STAGE_MAX = 6;

/**
 * Gen 1 stage ratios (index 0 = stage -6). The original uses ONE table for stat stages and for
 * accuracy/evasion: 25/100, 28/100, 33/100, 40/100, 50/100, 66/100, 1, 15/10, 2, 25/10, 3, 35/10, 4.
 * (The negative half is not 2/(2-s): -1 is 0.66, not 0.667; -5 is 0.28, not 0.286.)
 */
export const GEN1_STAGE_RATIOS = Object.freeze([
  0.25, 0.28, 0.33, 0.4, 0.5, 0.66, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0,
]);
/** pokered accuracy/evasion stage ratios (index 0 = stage -6): the same table as stat stages. */
export const GEN1_ACC_STAGE_TABLE = GEN1_STAGE_RATIOS;
/** Gen 1 clamps every in-battle stat to 1..999. */
export const MAX_STAT_VALUE = 999;

/**
 * Gen 1 stat-stage multiplier from the shared ratio table, clamped to +/-6.
 * @param {number|null|undefined} stage
 * @returns {number}
 */
export function stageMult(stage) {
  const s = Math.max(STAGE_MIN, Math.min(STAGE_MAX, Math.trunc(stage || 0)));
  return GEN1_STAGE_RATIOS[s + 6];
}

/**
 * @param {number|null|undefined} stage
 * @returns {number}
 */
export function accStageMult(stage) {
  const idx = Math.max(STAGE_MIN, Math.min(STAGE_MAX, Math.round(stage || 0))) + 6;
  return GEN1_ACC_STAGE_TABLE[idx] ?? 1.0;
}

/**
 * Battle value of one stat. `stageOverride` (number) replaces the creature's own stage
 * (crits pass 0); null/undefined uses the creature's stage. `badgeMult` is the player-side
 * badge boost (1 for the foe). Burn halves Attack, paralysis quarters Speed, and missing
 * special stats fall back to atk/def.
 * @param {StatSource} c
 * @param {import('../types.js').BattleStatKey|string} statKey  unknown keys throw
 * @param {number|null} [stageOverride]
 * @param {number} [badgeMult]
 * @returns {number}
 */
export function effectiveStat(c, statKey, stageOverride = null, badgeMult = 1) {
  const useOverride = stageOverride !== null && stageOverride !== undefined;
  // Gen 1 integer pipeline: floor(stat * stage ratio) clamped to 1..999, then the badge boost
  // (floor(x * 9/8), max 999), then the burn / paralysis penalty (floor, min 1).
  /**
   * @param {number} base
   * @param {number|null|undefined} stage
   */
  const staged = (base, stage) =>
    Math.max(1, Math.min(MAX_STAT_VALUE, Math.floor(base * stageMult(stage))));
  /** @param {number} v */
  const badged = (v) => (badgeMult === 1 ? v : Math.max(1, Math.min(MAX_STAT_VALUE, Math.floor(v * badgeMult))));
  switch (statKey) {
    case 'atk': {
      const stage = useOverride ? stageOverride : c.atkStage;
      const v = badged(staged(c.atk ?? 50, stage));
      return c.status === 'burn' ? Math.max(1, Math.floor(v / 2)) : v;
    }
    case 'def': {
      const stage = useOverride ? stageOverride : c.defStage;
      return badged(staged(c.def ?? 50, stage));
    }
    case 'spAtk': {
      const stage = useOverride ? stageOverride : (c.spAtkStage ?? 0);
      const base = typeof c.spAtk === 'number' ? c.spAtk : (c.atk ?? 50);
      return badged(staged(base, stage));
    }
    case 'spDef': {
      const stage = useOverride ? stageOverride : (c.spDefStage ?? 0);
      const base = typeof c.spDef === 'number' ? c.spDef : (c.def ?? 50);
      return badged(staged(base, stage));
    }
    case 'spd': {
      const stage = useOverride ? stageOverride : c.spdStage;
      const v = badged(staged(c.spd ?? 50, stage));
      return c.status === 'paralyze' ? Math.max(1, Math.floor(v / 4)) : v;
    }
    default:
      throw new Error(`effectiveStat: unknown stat "${statKey}"`);
  }
}

/**
 * @param {string} moveType
 * @param {string|string[]|null|undefined} defenderTypes
 * @returns {number}
 */
export function typeEffectiveness(moveType, defenderTypes) {
  return getTypeEffectiveness(moveType, defenderTypes);
}

/** Gen 1 has no per-move physical/special split: the move's TYPE decides which stats it uses. */
export const GEN1_SPECIAL_TYPES = Object.freeze(
  new Set(['Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Psychic', 'Dragon'])
);

/**
 * True when a damaging move uses Special (spAtk vs spDef). Decided by type like Gen 1, so a
 * mislabelled `category` in the move data (e.g. a Normal-type TM marked special) can't change
 * which stats are used. Moves with no known type fall back to their `category`.
 * @param {{type?:string, category?:string}|null|undefined} move
 * @returns {boolean}
 */
export function isSpecialMove(move) {
  if (!move) return false;
  if (typeof move.type === 'string' && move.type) return GEN1_SPECIAL_TYPES.has(move.type);
  return move.category === 'special';
}

/**
 * @param {string[]|null|undefined} attackerTypes
 * @param {string} moveType
 * @returns {number}
 */
export function stabMultiplier(attackerTypes, moveType) {
  return Array.isArray(attackerTypes) && attackerTypes.includes(moveType) ? 1.5 : 1.0;
}

/**
 * Crit chance from the species' base Speed (Gen 1: base/512), x8 for high-crit moves (Gen 1:
 * Slash, Razor Leaf, Karate Chop, Crabhammer) and x4 for Focus Energy / Dire Hit (the intended
 * effect; Gen 1's bug divided by 4 instead, see docs/BATTLE_DEVIATIONS.md). Capped at 255/256.
 */
export const HIGH_CRIT_MULT = 8;
export const FOCUS_ENERGY_CRIT_MULT = 4;
export function critChance({ baseSpeed = 50, highCrit = false, focusEnergy = false } = {}) {
  const base = Math.min(0.996, (baseSpeed || 50) / 512);
  return Math.min(
    0.996,
    base * (highCrit ? HIGH_CRIT_MULT : 1) * (focusEnergy ? FOCUS_ENERGY_CRIT_MULT : 1)
  );
}

/**
 * @param {number} chance  0..1
 * @param {Rng} [rng]
 * @returns {boolean}
 */
export function rollCrit(chance, rng = Math.random) {
  return rng() < chance;
}

/**
 * Gen 1 damage spread: a uniform integer 217..255, divided by 255.
 * @param {Rng} [rng]
 * @returns {number}
 */
export function damageRoll(rng = Math.random) {
  return (217 + Math.floor(rng() * 39)) / 255;
}

export const MIN_DAMAGE_ROLL = 217 / 255;
export const MAX_DAMAGE_ROLL = 1;

/**
 * floor(2 * level * (crit ? 2 : 1) / 5) + 2
 * @param {number} level
 * @param {boolean} [isCrit]
 * @returns {number}
 */
export function levelTerm(level, isCrit = false) {
  return Math.floor((2 * level * (isCrit ? 2 : 1)) / 5) + 2;
}

/**
 * Damage of one hit of a standard power-based move.
 * Crits double the level term and ignore all stat stages and Reflect/Light Screen (burn and
 * badge boosts still apply). Reflect/Light Screen double the defending stat.
 * Order (Gen 1): stats -> screen (Def x2) -> scale both /4 if either > 255 -> Explosion (Def /2)
 * -> base (capped at 997) + 2 -> STAB (floored) -> type (floored) -> roll (floored, min 1).
 * @param {object} args
 * @param {StatSource & {level:number}} args.attacker
 * @param {StatSource} args.defender
 * @param {number} args.power
 * @param {boolean} [args.isSpecial]
 * @param {boolean} [args.isCrit]
 * @param {boolean} [args.isExplode]
 * @param {boolean} [args.screenUp]   Reflect / Light Screen on the defender's side
 * @param {number} [args.stab]
 * @param {number} [args.eff]         type effectiveness multiplier
 * @param {number} [args.roll]        fixed damage roll (skips rng)
 * @param {Rng} [args.rng]
 * @param {number} [args.atkBadgeMult]
 * @param {number} [args.defBadgeMult]
 * @returns {number}
 */
export function calcHitDamage({
  attacker,
  defender,
  power,
  isSpecial = false,
  isCrit = false,
  isExplode = false,
  screenUp = false,
  stab = 1,
  eff = 1,
  roll,
  rng = Math.random,
  atkBadgeMult = 1,
  defBadgeMult = 1,
}) {
  const atkStageRaw = attacker[isSpecial ? 'spAtkStage' : 'atkStage'] || 0;
  const defStageRaw = defender[isSpecial ? 'spDefStage' : 'defStage'] || 0;
  const atkStageCalc = isCrit ? 0 : atkStageRaw;
  const defStageCalc = isCrit ? 0 : defStageRaw;
  let A = effectiveStat(attacker, isSpecial ? 'spAtk' : 'atk', atkStageCalc, atkBadgeMult);
  let D = Math.max(1, effectiveStat(defender, isSpecial ? 'spDef' : 'def', defStageCalc, defBadgeMult));
  // Gen 1 Reflect / Light Screen double the defending stat (crits ignore them).
  if (!isCrit && screenUp) D *= 2;
  // Gen 1 stores both stats in one byte: if either exceeds 255, both are divided by 4. (The
  // original then wraps values over 1023 - only reachable through Reflect - which is not kept.)
  if (A > 255 || D > 255) {
    A = Math.floor(A / 4);
    D = Math.floor(D / 4);
  }
  // Explosion / Self-Destruct halve the (scaled) physical Defense, minimum 1.
  if (isExplode && !isSpecial) D = Math.floor(D / 2);
  D = Math.max(1, D);

  const lt = levelTerm(attacker.level, isCrit);
  // Gen 1 caps the base damage at 997 before adding 2.
  let dmg = Math.min(997, Math.floor(Math.floor((lt * power * A) / D) / 50)) + 2;
  if (stab > 1) {
    dmg = Math.floor(dmg * stab);
  }
  dmg = Math.floor(dmg * eff);
  const r = roll ?? damageRoll(rng);
  // Integer maths like Gen 1 (damage * R / 255, R = 217..255): multiplying by the float R/255
  // can land a hair under an integer (595 * (219/255) = 510.999...) and floor one point low.
  const rInt = Math.round(r * 255);
  return Math.max(1, Math.floor((dmg * rInt) / 255));
}

/**
 * Hit chance in percent after accuracy/evasion stages.
 * @param {number|null|undefined} accuracy  percent (null/undefined = 100)
 * @param {number} [accStage]
 * @param {number} [evaStage]
 * @returns {number}
 */
export function netAccuracy(accuracy, accStage = 0, evaStage = 0) {
  return ((accuracy ?? 100) * accStageMult(accStage)) / accStageMult(evaStage);
}

/**
 * One accuracy roll; true = hit.
 * @param {number|null|undefined} accuracy
 * @param {number} [accStage]
 * @param {number} [evaStage]
 * @param {Rng} [rng]
 * @returns {boolean}
 */
export function rollAccuracy(accuracy, accStage = 0, evaStage = 0, rng = Math.random) {
  return !(rng() * 100 >= netAccuracy(accuracy, accStage, evaStage));
}

/**
 * Confusion self-hit: a typeless 40-power physical hit on itself, no roll, min 1.
 * @param {number} level
 * @param {number} effAtk
 * @param {number} effDef
 * @returns {number}
 */
export function confusionSelfDamage(level, effAtk, effDef) {
  const def = Math.max(1, effDef);
  return Math.max(1, Math.floor(Math.floor((levelTerm(level) * 40 * effAtk) / def) / 50) + 2);
}

/**
 * Which fixed-damage formula a move uses (by id or display name), or null.
 * @param {MoveLike|null|undefined} move
 * @returns {'dragon_rage'|'sonic_boom'|'level'|'super_fang'|'psywave'|null}
 */
export function fixedDamageKind(move) {
  if (!move) return null;
  const mid = String(move.id || '').toLowerCase();
  const mname = String(move.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (mid === 'dragon_rage' || mname === 'dragonrage') return 'dragon_rage';
  if (mid === 'sonicboom' || mid === 'sonic_boom' || mname === 'sonicboom') return 'sonic_boom';
  if (mid === 'night_shade' || mid === 'seismic_toss' || mname === 'nightshade' || mname === 'seismictoss') {
    return 'level';
  }
  if (mid === 'super_fang' || mname === 'superfang') return 'super_fang';
  if (move.psywave || mid === 'psywave' || mid === 'tm_psywave' || mname === 'psywave') return 'psywave';
  return null;
}

/**
 * Damage of a fixed-damage move (Dragon Rage 40, Sonic Boom 20, Night Shade/Seismic Toss = level,
 * Super Fang = half current HP, Psywave = 1..floor(1.5*level)), or null for other moves.
 * Only Psywave consumes rng.
 * @param {MoveLike|null|undefined} move
 * @param {{attackerLevel?:number, defenderHp?:number}} [ctx]  defenderHp is required for Super Fang
 * @param {Rng} [rng]
 * @returns {number|null}
 */
export function fixedMoveDamage(move, { attackerLevel, defenderHp } = {}, rng = Math.random) {
  switch (fixedDamageKind(move)) {
    case 'dragon_rage':
      return 40;
    case 'sonic_boom':
      return 20;
    case 'level':
      return Math.max(1, Number(attackerLevel) || 1);
    case 'super_fang':
      // A missing/invalid defenderHp used to return NaN; treat it as 0 (minimum 1 damage).
      return Math.max(1, Math.floor((Number(defenderHp) || 0) / 2));
    case 'psywave':
      return Math.max(1, Math.floor(rng() * Math.floor((attackerLevel || 1) * 1.5)) + 1);
    default:
      return null;
  }
}

/**
 * Hits for a multi-hit move: 2-5 uses the Gen 1 3/8, 3/8, 1/8, 1/8 table; other ranges are uniform.
 * @param {number[]|boolean|null|undefined} multiHit  [min, max]; any other truthy value = 2-5
 * @param {Rng} [rng]
 * @returns {number}
 */
export function rollMultiHitCount(multiHit, rng = Math.random) {
  if (!multiHit) return 1;
  const min = Array.isArray(multiHit) ? Number(multiHit[0] || 2) : 2;
  const max = Array.isArray(multiHit) ? Number(multiHit[1] || 5) : 5;
  if (min === 2 && max === 5) {
    const r = rng();
    if (r < 0.375) return 2;
    if (r < 0.75) return 3;
    if (r < 0.875) return 4;
    return 5;
  }
  return min + Math.floor(rng() * Math.max(1, max - min + 1));
}

/**
 * 'master' | 'ultra' | 'great' | 'safari' | 'poke' (unknown balls use the Poke Ball formula).
 * @param {string|null|undefined} ballId
 * @param {number|null} [catchMult]
 * @returns {'master'|'ultra'|'great'|'safari'|'poke'}
 */
export function ballKind(ballId, catchMult = 1) {
  if (ballId === 'master_joeball' || ballId === 'masterball' || (catchMult ?? 1) >= 50) return 'master';
  if (ballId === 'great_joeball' || ballId === 'greatball') return 'great';
  if (ballId === 'ultra_joeball' || ballId === 'ultraball') return 'ultra';
  if (ballId === 'safari_joeball' || ballId === 'safariball') return 'safari';
  return 'poke';
}

/**
 * Gen 1 capture (pokered ItemUseBall). Returns { caught, wobbles } where wobbles is 0-3.
 * Quirk kept from Gen 1: at high HP the Great Ball (HP divisor 8) out-catches the Ultra Ball.
 * `catchRate` is the species value (0-255, or a 0-1 fraction; default 45).
 * rng order: rand1 (0..ballMax-1), then rand2 (0..255) only when rand1 passes the catch-rate test.
 * @param {object} [args]
 * @param {string} [args.ballId]
 * @param {number} [args.catchMult]
 * @param {number|null} [args.catchRate]
 * @param {string|null} [args.status]
 * @param {number} [args.hp]
 * @param {number} [args.maxHp]
 * @param {boolean} [args.guaranteed]
 * @param {Rng} [rng]
 * @returns {{caught:boolean, wobbles:number}}
 */
export function calcCatch(
  { ballId = 'joeball', catchMult = 1, catchRate, status = null, hp, maxHp, guaranteed = false } = {},
  rng = Math.random
) {
  const kind = ballKind(ballId, catchMult);
  if (guaranteed || kind === 'master') return { caught: true, wobbles: 3 };
  const isGreat = kind === 'great';
  // pokered ItemUseBall: the Safari Ball shares the Ultra Ball's 0-150 roll and 150 shake divisor.
  const isUltra = kind === 'ultra' || kind === 'safari';

  const rawCatchRate = catchRate ?? 45;
  const rate = rawCatchRate <= 1 ? Math.round(rawCatchRate * 255) : Math.round(rawCatchRate);
  const st = status;
  const statusBonus =
    st === 'sleep' || st === 'freeze'
      ? 25
      : st === 'burn' || st === 'paralyze' || st === 'poison' || st === 'toxic'
      ? 12
      : 0;
  const maxRand1 = isUltra ? 151 : isGreat ? 201 : 256;
  const rand1 = Math.floor(rng() * maxRand1);
  const mhp = Math.max(1, Number(maxHp) || 1);
  const chp = Math.max(1, Number(hp) || 1);
  const ballDiv = isGreat ? 8 : 12;
  const f = Math.min(255, Math.floor((mhp * 255) / ballDiv / Math.max(1, Math.floor(chp / 4))));

  if (rand1 < statusBonus) return { caught: true, wobbles: 3 };
  if (rand1 - statusBonus <= rate) {
    const rand2 = Math.floor(rng() * 256);
    if (rand2 <= f) return { caught: true, wobbles: 3 };
  }

  const d = Math.floor((rate * 100) / (isGreat ? 200 : isUltra ? 150 : 255));
  const w = Math.floor((d * f) / 255) + (st === 'sleep' || st === 'freeze' ? 10 : st ? 5 : 0);
  let wobbles;
  if (w < 10) wobbles = 0;
  else if (w < 30) wobbles = 1;
  else if (w < 70) wobbles = 2;
  else wobbles = 3;
  return { caught: false, wobbles };
}

/**
 * Wild escape attempt (attempts already includes this one). Always succeeds when the player is
 * at least as fast or on the third try; otherwise one 0..255 roll (rng only consumed then).
 * @param {{playerSpd:number, wildSpd:number, attempts:number}} args
 * @param {Rng} [rng]
 * @returns {boolean}
 */
export function rollEscape({ playerSpd, wildSpd, attempts }, rng = Math.random) {
  const odds = (playerSpd * 32) / Math.max(1, Math.floor(wildSpd / 4)) + 30 * attempts;
  return playerSpd >= wildSpd || attempts >= 3 || odds > Math.floor(rng() * 256);
}
