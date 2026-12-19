// Battle state shapes and pure helpers shared by the rules (engine/*) and the presenter.
// No three.js / DOM imports: safe to use from headless tests.
import * as creaturesMod from '../../data/creatures.js';

const { SPECIES, TM_MOVES } = creaturesMod;

/**
 * Turn state machine. CHOOSING: waiting for the player's command (the only phase that accepts
 * input). RESOLVING: the rules are running an accepted action / scripted sequence. ANIMATING: the
 * rules are suspended on a presentation wait (text, HP drain, choreography). END: onBattleEnd has
 * fired (or the battle was torn down); nothing is accepted until the next startBattle().
 */
export const TURN_PHASE = Object.freeze({
  CHOOSING: 'CHOOSING',
  RESOLVING: 'RESOLVING',
  ANIMATING: 'ANIMATING',
  END: 'END',
});

let _metronomePoolCache = null;

export function getMetronomePool() {
  if (_metronomePoolCache) return _metronomePoolCache;
  const map = new Map();
  for (const sp of Object.values(SPECIES || {})) {
    for (const m of sp.startMoves || []) {
      if (m?.id && m.id !== 'metronome' && m.id !== 'struggle') map.set(m.id, m);
    }
    for (const m of sp.moves || []) {
      if (m?.id && m.id !== 'metronome' && m.id !== 'struggle') map.set(m.id, m);
    }
    for (const e of sp.learnset || []) {
      const m = e?.move;
      if (m?.id && m.id !== 'metronome' && m.id !== 'struggle') map.set(m.id, m);
    }
  }
  for (const tm of Object.values(TM_MOVES || {})) {
    const m = tm?.move;
    if (m?.id && m.id !== 'metronome' && m.id !== 'struggle') map.set(m.id, m);
  }
  _metronomePoolCache = [...map.values()];
  return _metronomePoolCache;
}

export const GEN1_BADGE_ORDER = [
  'boulder_badge',
  'cascade_badge',
  'thunder_badge',
  'rainbow_badge',
  'soul_badge',
  'marsh_badge',
  'volcano_badge',
  'earth_badge',
];

export function getDisplayName(creature) {
  if (!creature) return '';
  if (typeof creaturesMod.getDisplayName === 'function') {
    return creaturesMod.getDisplayName(creature);
  }
  return creature.nickname || creature.name || '';
}

export const STATUS_VERB = {
  burn: 'burned',
  paralyze: 'paralyzed',
  poison: 'poisoned',
  toxic: 'badly poisoned',
  freeze: 'frozen solid',
  sleep: 'put to sleep',
};

export const DEFAULT_BATTLE_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
};

export const STRUGGLE_MOVE = {
  id: 'struggle',
  name: 'Struggle',
  type: 'Normal',
  power: 50,
  accuracy: 100,
  category: 'physical',
  recoil: 0.5, // Gen 1: Struggle recoil is 1/2 of the damage dealt
  vfx: 'Normal',
  isStruggle: true,
};

export function createEmptyVolatiles() {
  return {
    confused: 0,
    leechSeed: false,
    reflect: 0,
    lightScreen: 0,
    focusEnergy: false,
    recharge: false,
    flinched: false,
    toxicCounter: 0,
    chargingMove: null,
    semiInvuln: null,
    bideTurns: 0,
    bideDamage: 0,
    bideMove: null,
    rampageTurns: 0,
    rampageMove: null,
    rageActive: false,
    rageMove: null,
    trappedTurns: 0,
    trappedMoveName: null,
    disabledMoveIndex: null,
    disabledTurns: 0,
    substituteHp: 0,
    mist: 0,
    lastMoveUsed: null,
    lastDamageTaken: 0,
    lastDamageType: null,
    transformBackup: null,
  };
}

export function clearCreatureVolatiles(vol, creature = null) {
  if (creature && vol?.transformBackup) {
    const b = vol.transformBackup;
    creature.type = b.type;
    creature.type2 = b.type2;
    creature.types = [...b.types];
    // A level-up during battle already recomputed the real stats (applySingleLevelUp);
    // restoring the pre-battle snapshot would undo that growth.
    if (b.level === undefined || Number(creature.level) === Number(b.level)) {
      creature.atk = b.atk;
      creature.def = b.def;
      creature.spAtk = b.spAtk;
      creature.spDef = b.spDef;
      creature.spd = b.spd;
    }
    if (b.kind === 'mimic' && Array.isArray(b.moves) && Array.isArray(creature.moves)) {
      // Keep PP spent on the non-Mimic slots (the move objects may have been rebuilt mid-battle).
      b.moves.forEach((orig, i) => {
        const cur = creature.moves[i];
        if (orig && cur && cur !== orig && cur.id === orig.id && typeof cur.pp === 'number') {
          orig.pp = Math.min(orig.maxPp ?? cur.pp, cur.pp);
        }
      });
    }
    creature.moves = b.moves;
  }
  if (creature) delete creature.battleTypes;
  if (creature && creature.status === 'toxic') {
    creature.status = 'poison';
  }
  if (!vol) return createEmptyVolatiles();
  vol.confused = 0;
  vol.leechSeed = false;
  vol.focusEnergy = false;
  vol.recharge = false;
  vol.flinched = false;
  vol.toxicCounter = 0;
  vol.chargingMove = null;
  vol.semiInvuln = null;
  vol.bideTurns = 0;
  vol.bideDamage = 0;
  vol.bideMove = null;
  vol.rampageTurns = 0;
  vol.rampageMove = null;
  vol.rageActive = false;
  vol.rageMove = null;
  vol.trappedTurns = 0;
  vol.trappedMoveName = null;
  vol.disabledMoveIndex = null;
  vol.disabledTurns = 0;
  vol.substituteHp = 0;
  vol.mist = 0;
  vol.lastMoveUsed = null;
  vol.lastDamageTaken = 0;
  vol.lastDamageType = null;
  vol.transformBackup = null;
  return vol;
}

export function formatStatLabel(statKey) {
  if (statKey === 'spAtk') return 'Sp.ATK';
  if (statKey === 'spDef') return 'Sp.DEF';
  if (statKey === 'acc') return 'ACCURACY';
  if (statKey === 'eva') return 'EVASION';
  return String(statKey || '').toUpperCase();
}

/** Stage keys exposed to the UI, in display order. */
export const STAGE_FIELDS = Object.freeze({
  atk: 'atkStage',
  def: 'defStage',
  spAtk: 'spAtkStage',
  spDef: 'spDefStage',
  spd: 'spdStage',
  acc: 'accStage',
  eva: 'evaStage',
});

/** Plain snapshot of a creature's stat stages ({atk, def, spAtk, spDef, spd, acc, eva}, -6..+6). */
export function stageSnapshot(creature) {
  const out = {};
  for (const [key, field] of Object.entries(STAGE_FIELDS)) {
    const v = Number(creature?.[field]) || 0;
    out[key] = Math.max(-6, Math.min(6, Math.trunc(v)));
  }
  return out;
}

export function resetStages(creature) {
  if (!creature) return;
  creature.atkStage = 0;
  creature.defStage = 0;
  creature.spAtkStage = 0;
  creature.spDefStage = 0;
  creature.spdStage = 0;
  creature.accStage = 0;
  creature.evaStage = 0;
}
