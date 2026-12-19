import { getTypeEffectiveness } from '../data/types.js';
import { fixedDamageKind, fixedMoveDamage, isSpecialMove, stageMult } from './battleMath.js';

function getTypes(creature) {
  if (!creature) return ['Normal'];
  if (Array.isArray(creature.types) && creature.types.length > 0) return creature.types;
  if (creature.type) return [creature.type];
  return ['Normal'];
}

function isTacticalTrainer(trainer) {
  if (!trainer) return false;
  if (trainer.isChampion || trainer.isGymLeader) return true;
  if (trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) return true;
  const id = String(trainer.id || '').toLowerCase();
  const title = String(trainer.title || '').toLowerCase();
  return (
    id.startsWith('rival_') ||
    id.startsWith('ace_') ||
    id.startsWith('gym_') ||
    id.startsWith('e4_') ||
    id === 'champion_draco' ||
    id === 'champion_rival' ||
    title.includes('rival') ||
    title.includes('ace') ||
    title.includes('gym') ||
    title.includes('elite') ||
    title.includes('champion')
  );
}

function estimateDamage(attacker, defender, move) {
  if (!move) return 0;
  const mid = String(move.id || '').toLowerCase();
  const defTypes = getTypes(defender);
  const eff = getTypeEffectiveness(move.type, defTypes);
  if (eff === 0 && mid !== 'counter') return 0;

  const level = Math.max(1, Number(attacker?.level) || 5);
  // Same detection as the battle engine (id or display name, so TM variants like
  // tm19_seismic_toss count); Psywave is estimated at its average instead of rolled.
  const fixedKind = fixedDamageKind(move);
  if (fixedKind === 'psywave') return Math.max(1, Math.floor(level * 0.75));
  if (fixedKind) return fixedMoveDamage(move, { attackerLevel: level, defenderHp: defender?.hp || 1 });
  if (move.ohko || mid === 'fissure' || mid === 'tm_fissure' || mid === 'guillotine' || mid === 'horn_drill') {
    return (attacker?.spd || 0) >= (defender?.spd || 0) ? Math.max(1, Number(defender?.hp) || 1) : 0;
  }

  if (!move.power || move.power <= 0) return 0;

  const atkTypes = getTypes(attacker);
  const stab = atkTypes.includes(move.type) ? 1.5 : 1.0;
  const isSpecial = isSpecialMove(move);

  const atkStage = attacker?.[isSpecial ? 'spAtkStage' : 'atkStage'] || 0;
  const defStage = defender?.[isSpecial ? 'spDefStage' : 'defStage'] || 0;

  const rawAtk = isSpecial ? (attacker?.spAtk ?? attacker?.atk ?? 50) : (attacker?.atk ?? 50);
  const rawDef = isSpecial ? (defender?.spDef ?? defender?.def ?? 50) : (defender?.def ?? 50);

  const burnMult = !isSpecial && attacker?.status === 'burn' ? 0.5 : 1.0;
  const effAtk = rawAtk * stageMult(atkStage) * burnMult;
  const effDef = Math.max(1, rawDef * stageMult(defStage));

  const avgHits = Array.isArray(move.multiHit)
    ? (Number(move.multiHit[0] || 2) + Number(move.multiHit[1] || 5)) / 2
    : 1;

  const levelTerm = Math.floor((2 * level) / 5) + 2;
  const base = (Math.floor((levelTerm * move.power * effAtk) / effDef) / 50 + 2) * stab * eff;
  return Math.max(1, Math.round(base * avgHits));
}

function extractVolatiles(battleState, sideKey, creature) {
  const flat = battleState || {};
  const sideObj =
    sideKey === 'enemy'
      ? flat.enemyVolatiles || flat.enemy || {}
      : flat.playerVolatiles || flat.player || {};

  const confused = Boolean(
    creature?.confused ||
      sideObj.confused ||
      (typeof sideObj.confusionTurns === 'number' && sideObj.confusionTurns > 0) ||
      (sideKey === 'player' && flat.playerConfused) ||
      (sideKey === 'enemy' && flat.enemyConfused)
  );
  const leechSeed = Boolean(
    creature?.leechSeed ||
      sideObj.leechSeed ||
      (sideKey === 'player' && flat.playerLeechSeed) ||
      (sideKey === 'enemy' && flat.enemyLeechSeed)
  );
  const reflect = Boolean(
    creature?.reflectTurns > 0 ||
      sideObj.reflect === true ||
      (typeof sideObj.reflect === 'number' && sideObj.reflect > 0) ||
      (typeof sideObj.reflectTurns === 'number' && sideObj.reflectTurns > 0) ||
      (sideKey === 'enemy' && flat.enemyReflectTurns > 0) ||
      (sideKey === 'player' && flat.playerReflectTurns > 0)
  );
  const lightScreen = Boolean(
    creature?.lightScreenTurns > 0 ||
      sideObj.lightScreen === true ||
      (typeof sideObj.lightScreen === 'number' && sideObj.lightScreen > 0) ||
      (typeof sideObj.lightScreenTurns === 'number' && sideObj.lightScreenTurns > 0) ||
      (sideKey === 'enemy' && flat.enemyLightScreenTurns > 0) ||
      (sideKey === 'player' && flat.playerLightScreenTurns > 0)
  );
  const focusEnergy = Boolean(
    creature?.focusEnergy ||
      sideObj.focusEnergy ||
      (sideKey === 'enemy' && flat.enemyFocusEnergy) ||
      (sideKey === 'player' && flat.playerFocusEnergy)
  );
  const semiInvuln = sideObj.semiInvuln || null;
  const chargingMove = sideObj.chargingMove || null;
  const disabledMoveIndex =
    typeof sideObj.disabledTurns === 'number' && sideObj.disabledTurns > 0
      ? sideObj.disabledMoveIndex
      : null;
  const mist = Boolean(typeof sideObj.mist === 'number' && sideObj.mist > 0);
  const substituteHp = Number(sideObj.substituteHp || 0);

  return {
    confused,
    leechSeed,
    reflect,
    lightScreen,
    focusEnergy,
    semiInvuln,
    chargingMove,
    disabledMoveIndex,
    mist,
    substituteHp,
  };
}

/**
 * Gen 1 Trainer AI (mirrors pret/pokered/engine/battle/trainer_ai.asm).
 * Scores usable moves (PP > 0 and not disabled), discourages 0x immunities and redundant
 * status/volatile/screen moves, respects semi-invulnerable/charging targets, and applies
 * tactical prioritization for Rival, Ace Trainers, Gym Leaders, Elite Four, and Champion.
 * Returns null if all moves are out of PP / disabled (caller should use Struggle).
 */
export function chooseEnemyMove(enemy, player, trainer = null, battleState = {}) {
  const moves = Array.isArray(enemy?.moves) ? enemy.moves : [];
  const enemyVol = extractVolatiles(battleState, 'enemy', enemy);
  const playerVol = extractVolatiles(battleState, 'player', player);

  const usable = moves.filter((m, idx) => {
    if (!m) return false;
    if ((m.pp ?? m.maxPp ?? 1) <= 0) return false;
    if (enemyVol.disabledMoveIndex !== null && idx === enemyVol.disabledMoveIndex) return false;
    return true;
  });
  if (usable.length === 0) return null;
  if (usable.length === 1) return usable[0];

  const tactical = isTacticalTrainer(trainer);
  const playerTypes = getTypes(player);
  const playerSemiInvuln = Boolean(playerVol.semiInvuln);

  const enemyHpRatio = (enemy?.hp ?? 1) / Math.max(1, enemy?.maxHp ?? 1);
  const playerHpRatio = (player?.hp ?? 1) / Math.max(1, player?.maxHp ?? 1);
  const playerHp = Math.max(1, Number(player?.hp) || 1);

  const scored = usable.map((move) => {
    let score = 100;
    const mid = String(move.id || '').toLowerCase();
    const isSelfMove = Boolean(
      move.selfHeal ||
        move.screen ||
        move.focusEnergy ||
        move.statBoost ||
        mid === 'rest' ||
        mid === 'haze' ||
        mid === 'splash' ||
        mid === 'substitute' ||
        mid === 'mist' ||
        mid === 'conversion' ||
        move.charge ||
        mid === 'fly' ||
        mid === 'dig'
    );
    const isDamaging =
      ((move.power || 0) > 0 || move.specialDamage || move.psywave || move.ohko) &&
      move.category !== 'status';
    const eff = getTypeEffectiveness(move.type, playerTypes);

    // Semi-invulnerable / charging target: foe attacks will miss, favor self-setup or charge
    if (playerSemiInvuln) {
      if (isSelfMove) {
        score += 36;
      } else {
        score -= 88;
      }
    }

    // Modification 1: Avoid 0x type immunities
    if (isDamaging && eff === 0 && mid !== 'counter') {
      score -= 95;
    }

    // Avoid Dream Eater if target isn't asleep
    if (mid === 'dream_eater' && player?.status !== 'sleep') {
      score -= 95;
    }

    // Avoid OHKO if slower
    if ((move.ohko || mid === 'fissure' || mid === 'tm_fissure' || mid === 'guillotine' || mid === 'horn_drill') && (enemy?.spd || 0) < (player?.spd || 0)) {
      score -= 95;
    }

    // Avoid Splash / Counter unless tactical reason
    if (mid === 'splash') {
      score -= 95;
    }
    if (mid === 'substitute' && (enemyVol.substituteHp > 0 || enemyHpRatio <= 0.28)) {
      score -= 92;
    }

    // Avoid redundant pure status moves when target already has a major status (or Poison vs Poison)
    if (!isDamaging && move.statusEffect) {
      const poisonImmune = move.statusEffect === 'poison' && playerTypes.includes('Poison');
      if (player?.status || poisonImmune || playerVol.substituteHp > 0) {
        score -= 92;
      } else if (tactical) {
        const statusBonus =
          move.statusEffect === 'sleep' || move.statusEffect === 'freeze'
            ? 26
            : move.statusEffect === 'paralyze'
            ? 20
            : 14;
        score += playerHpRatio > 0.35 ? statusBonus : 4;
      } else {
        score += 6;
      }
    }

    // Avoid redundant confusion moves
    if (!isDamaging && move.confuseChance) {
      if (playerVol.confused) {
        score -= 90;
      } else if (tactical) {
        score += playerHpRatio > 0.4 ? 16 : 4;
      }
    }

    // Avoid redundant Leech Seed (or against Grass types)
    if (move.leechSeed) {
      if (playerVol.leechSeed || playerTypes.includes('Grass')) {
        score -= 92;
      } else if (tactical) {
        score += enemyHpRatio < 0.9 && playerHpRatio > 0.4 ? 20 : 6;
      }
    }

    // Avoid redundant Reflect / Light Screen; favor tactical screens
    if (move.screen === 'reflect') {
      if (enemyVol.reflect) {
        score -= 92;
      } else if (tactical) {
        const playerHasPhys = Array.isArray(player?.moves)
          ? player.moves.some((pm) => !isSpecialMove(pm) && pm.category !== 'status' && (pm.power || 0) > 0)
          : true;
        score += enemyHpRatio > 0.45 ? (playerHasPhys ? 26 : 14) : -10;
      }
    }

    if (move.screen === 'lightScreen') {
      if (enemyVol.lightScreen) {
        score -= 92;
      } else if (tactical) {
        const playerHasSpec = Array.isArray(player?.moves)
          ? player.moves.some((pm) => isSpecialMove(pm) && pm.category !== 'status' && (pm.power || 0) > 0)
          : true;
        score += enemyHpRatio > 0.45 ? (playerHasSpec ? 26 : 14) : -10;
      }
    }

    // Avoid redundant Focus Energy
    if (move.focusEnergy) {
      if (enemyVol.focusEnergy) {
        score -= 90;
      } else if (tactical) {
        score += enemyHpRatio > 0.55 ? 14 : -12;
      }
    }

    // Self-heal moves (Recover, etc.)
    if (move.selfHeal) {
      if (enemyHpRatio >= 0.85) {
        score -= 88;
      } else if (enemyHpRatio < 0.45) {
        score += tactical ? 58 : 34;
      } else if (enemyHpRatio < 0.65) {
        score += tactical ? 18 : 8;
      } else {
        score -= 20;
      }
    }

    // Stat boosts
    if (!isDamaging && move.statBoost) {
      const entries = Object.entries(move.statBoost);
      const allMaxed = entries.every(([k]) => (enemy?.[`${k}Stage`] || 0) >= 4);
      if (allMaxed) {
        score -= 88;
      } else if (tactical) {
        const alreadyBoosted = entries.some(([k]) => (enemy?.[`${k}Stage`] || 0) >= 2);
        if (enemyHpRatio < 0.35) {
          score -= 22;
        } else {
          score += alreadyBoosted ? 6 : 20;
        }
      }
    }

    // Pure stat drop moves
    if (!isDamaging && move.targetStatDrop) {
      const entries = Object.entries(move.targetStatDrop);
      const allMin = entries.every(([k]) => (player?.[`${k}Stage`] || 0) <= -6);
      if (allMin || playerVol.mist || playerVol.substituteHp > 0) {
        score -= 88;
      } else if (tactical) {
        score += playerHpRatio > 0.6 && enemyHpRatio > 0.4 ? 12 : -8;
      }
    }

    // Damaging move evaluation
    if (isDamaging && eff > 0) {
      const estDmg = estimateDamage(enemy, player, move);
      const isLethal = estDmg >= playerHp;

      if (tactical) {
        // Favor lethal finishes strongly
        if (isLethal) {
          score += 72;
        }

        // Favor super-effective moves (1.5x / 2.25x) and discourage resisted moves
        if (eff >= 2.0) {
          score += 44;
        } else if (eff >= 1.4) {
          score += 28;
        } else if (eff < 0.9) {
          score -= 22;
        }

        // Reward expected damage proportion
        score += Math.min(28, Math.round((estDmg / playerHp) * 32));

        // Tactical drain/recoil/recharge adjustments
        if (move.drain && enemyHpRatio < 0.7) {
          score += 14;
        }
        if (move.recoil && !isLethal && enemyHpRatio < 0.3) {
          score -= 20;
        }
        if (move.recharge && !isLethal) {
          score -= 10;
        }
      } else {
        if (isLethal) {
          score += 20;
        }
        if (eff >= 1.4) {
          score += 8;
        }
      }

      // Slight penalty for shaky accuracy
      const acc = move.accuracy ?? 100;
      if (acc < 100) {
        score -= Math.round((100 - acc) * (tactical ? 0.35 : 0.15));
      }
    }

    return { move, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0].score;

  if (tactical) {
    // Pick among moves tied near the top score so tactical AI is decisive yet not robotic
    const band = scored.filter((s) => s.score >= topScore - 5);
    return band[Math.floor(Math.random() * band.length)].move;
  }

  // Basic AI: avoid heavily penalized moves (0x immunity / redundant status) if any viable alternative exists
  const viable = scored.filter((s) => s.score > 30);
  const pool = viable.length > 0 ? viable : scored;
  const totalWeight = pool.reduce((sum, s) => sum + Math.max(1, s.score), 0);
  let r = Math.random() * totalWeight;
  for (const entry of pool) {
    r -= Math.max(1, entry.score);
    if (r <= 0) return entry.move;
  }
  return pool[0].move;
}

const CRIPPLING_STATUSES = new Set(['sleep', 'freeze', 'paralyze', 'burn']);

/**
 * Gen 1 Trainer Item AI (mirrors pokered AIUseSuperPotion / AIUseHyperPotion / AIUseFullHeal).
 * Gym Leaders (1 use) and Champion (2 uses) can heal at <30% HP or cure crippling status.
 */
export function chooseTrainerItem(enemy, trainer = null, usedItemCount = 0) {
  if (!enemy || !trainer || enemy.hp <= 0) return null;

  const isChamp = Boolean(
    trainer.isChampion || trainer.id === 'champion_draco' || trainer.id === 'champion_rival'
  );
  const isGym = Boolean(trainer.isGymLeader || String(trainer.id || '').startsWith('gym_'));
  const maxUses = isChamp ? 2 : isGym ? 1 : 0;
  if (maxUses <= 0 || (usedItemCount || 0) >= maxUses) return null;

  const maxHp = Math.max(1, Number(enemy.maxHp) || 1);
  const hpRatio = (Number(enemy.hp) || 0) / maxHp;

  if (hpRatio < 0.3) {
    if (isChamp || maxHp >= 140) {
      return { itemId: 'hyper_potion', name: 'Hyper Potion', heal: 120 };
    }
    return { itemId: 'super_potion', name: 'Super Potion', heal: 68 };
  }

  if (CRIPPLING_STATUSES.has(enemy.status)) {
    return { itemId: 'full_heal', name: 'Full Heal', curesStatus: true };
  }

  return null;
}
