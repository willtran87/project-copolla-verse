// Pure Gen 1-style battle formulas shared by BattleScene and the trainer AI.
// No three.js, no DOM, no `this`. Every random decision takes an `rng` (defaults to Math.random,
// read at call time so tests can stub it) and the order of rng() calls matches the original
// inline code in battleScene.js so seeded runs stay reproducible.
import { getTypeEffectiveness } from '../data/types.js';

export const STAGE_MIN = -6;
export const STAGE_MAX = 6;

/** Gen 1 stat-stage multiplier: (2+s)/2 for s >= 0, 2/(2-s) for s < 0, clamped to +/-6. */
export function stageMult(stage) {
  const s = Math.max(STAGE_MIN, Math.min(STAGE_MAX, stage || 0));
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

/** pokered accuracy/evasion stage ratios (index 0 = stage -6). */
export const GEN1_ACC_STAGE_TABLE = Object.freeze([
  0.25, 0.28, 0.33, 0.4, 0.5, 0.66, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0,
]);

export function accStageMult(stage) {
  const idx = Math.max(STAGE_MIN, Math.min(STAGE_MAX, Math.round(stage || 0))) + 6;
  return GEN1_ACC_STAGE_TABLE[idx] ?? 1.0;
}

/**
 * Battle value of one stat. `stageOverride` (number) replaces the creature's own stage
 * (crits pass 0); null/undefined uses the creature's stage. `badgeMult` is the player-side
 * badge boost (1 for the foe). Burn halves Attack, paralysis quarters Speed, and missing
 * special stats fall back to atk/def.
 */
export function effectiveStat(c, statKey, stageOverride = null, badgeMult = 1) {
  const useOverride = stageOverride !== null && stageOverride !== undefined;
  switch (statKey) {
    case 'atk': {
      const stage = useOverride ? stageOverride : c.atkStage;
      return (c.atk ?? 50) * stageMult(stage) * (c.status === 'burn' ? 0.5 : 1.0) * badgeMult;
    }
    case 'def': {
      const stage = useOverride ? stageOverride : c.defStage;
      return (c.def ?? 50) * stageMult(stage) * badgeMult;
    }
    case 'spAtk': {
      const stage = useOverride ? stageOverride : (c.spAtkStage ?? 0);
      const base = typeof c.spAtk === 'number' ? c.spAtk : (c.atk ?? 50);
      return base * stageMult(stage) * badgeMult;
    }
    case 'spDef': {
      const stage = useOverride ? stageOverride : (c.spDefStage ?? 0);
      const base = typeof c.spDef === 'number' ? c.spDef : (c.def ?? 50);
      return base * stageMult(stage) * badgeMult;
    }
    case 'spd': {
      const stage = useOverride ? stageOverride : c.spdStage;
      return (c.spd ?? 50) * stageMult(stage) * (c.status === 'paralyze' ? 0.25 : 1.0) * badgeMult;
    }
    default:
      throw new Error(`effectiveStat: unknown stat "${statKey}"`);
  }
}

export function typeEffectiveness(moveType, defenderTypes) {
  return getTypeEffectiveness(moveType, defenderTypes);
}

export function stabMultiplier(attackerTypes, moveType) {
  return Array.isArray(attackerTypes) && attackerTypes.includes(moveType) ? 1.5 : 1.0;
}

/** Crit chance from the species' base Speed (Gen 1: base/512), x4 each for high-crit moves and Focus Energy. */
export function critChance({ baseSpeed = 50, highCrit = false, focusEnergy = false } = {}) {
  const base = Math.min(0.996, (baseSpeed || 50) / 512);
  return Math.min(0.996, base * (highCrit ? 4 : 1) * (focusEnergy ? 4 : 1));
}

export function rollCrit(chance, rng = Math.random) {
  return rng() < chance;
}

/** Gen 1 damage spread: a uniform integer 217..255, divided by 255. */
export function damageRoll(rng = Math.random) {
  return (217 + Math.floor(rng() * 39)) / 255;
}

export const MIN_DAMAGE_ROLL = 217 / 255;
export const MAX_DAMAGE_ROLL = 1;

/** floor(2 * level * (crit ? 2 : 1) / 5) + 2 */
export function levelTerm(level, isCrit = false) {
  return Math.floor((2 * level * (isCrit ? 2 : 1)) / 5) + 2;
}

/**
 * Damage of one hit of a standard power-based move.
 * Crits double the level term and ignore all stat stages and Reflect/Light Screen (burn and
 * badge boosts still apply). Explosion/Self-Destruct halve the target's physical Defense.
 * Order: base -> screen (x0.5, min 1) -> STAB (floored) -> type (floored) -> roll (floored, min 1).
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
  const effAtk = effectiveStat(attacker, isSpecial ? 'spAtk' : 'atk', atkStageCalc, atkBadgeMult);
  let effDef = Math.max(1, effectiveStat(defender, isSpecial ? 'spDef' : 'def', defStageCalc, defBadgeMult));
  if (isExplode && !isSpecial) {
    effDef = Math.max(1, Math.floor(effDef / 2));
  }

  const lt = levelTerm(attacker.level, isCrit);
  let dmg = Math.floor(Math.floor((lt * power * effAtk) / Math.max(1, effDef)) / 50) + 2;
  if (!isCrit && screenUp) {
    dmg = Math.max(1, Math.floor(dmg * 0.5));
  }
  if (stab > 1) {
    dmg = Math.floor(dmg * stab);
  }
  dmg = Math.floor(dmg * eff);
  const r = roll ?? damageRoll(rng);
  return Math.max(1, Math.floor(dmg * r));
}

/** Hit chance in percent after accuracy/evasion stages. */
export function netAccuracy(accuracy, accStage = 0, evaStage = 0) {
  return ((accuracy ?? 100) * accStageMult(accStage)) / accStageMult(evaStage);
}

/** One accuracy roll; true = hit. */
export function rollAccuracy(accuracy, accStage = 0, evaStage = 0, rng = Math.random) {
  return !(rng() * 100 >= netAccuracy(accuracy, accStage, evaStage));
}

/** Confusion self-hit: a typeless 40-power physical hit on itself, no roll, min 1. */
export function confusionSelfDamage(level, effAtk, effDef) {
  const def = Math.max(1, effDef);
  return Math.max(1, Math.floor(Math.floor((levelTerm(level) * 40 * effAtk) / def) / 50) + 2);
}

/** Which fixed-damage formula a move uses (by id or display name), or null. */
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
      return Math.max(1, Math.floor(defenderHp / 2));
    case 'psywave':
      return Math.max(1, Math.floor(rng() * Math.floor((attackerLevel || 1) * 1.5)) + 1);
    default:
      return null;
  }
}

/** Hits for a multi-hit move: 2-5 uses the Gen 1 3/8, 3/8, 1/8, 1/8 table; other ranges are uniform. */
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

/** 'master' | 'ultra' | 'great' | 'safari' | 'poke' (unknown balls use the Poke Ball formula). */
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
 */
export function rollEscape({ playerSpd, wildSpd, attempts }, rng = Math.random) {
  const odds = (playerSpd * 32) / Math.max(1, Math.floor(wildSpd / 4)) + 30 * attempts;
  return playerSpd >= wildSpd || attempts >= 3 || odds > Math.floor(rng() * 256);
}
