/**
 * Test-mode-only window hooks installed during boot (__copollaVfxTest, __COPOLLA_EVENTS_TEST__).
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../data/creatures.js';
import { getCounterStarter, STORY_NPCS } from '../data/trainers.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { IS_TEST_MODE, FIXED_STEP_DT } from '../engine/testMode.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { G } from './context.js';
import { applyOverworldSceneAtmosphere, setCameraFov, setSunShadowBounds, renderer, scene, camera, vfx } from './scene.js';
import { clock, tick } from './loop.js';
import { addKeyItem, badgeCount, ensureStateSet, state } from './state.js';
import { clearBattleTransition } from './transitions.js';
import { closeAllModals } from './overlays.js';
import { gameState } from './gameState.js';
import { loadLazy } from './lazyLoad.js';
import { syncInteriorsState, syncOverworldState } from './worldSync.js';
import { getOverworldTrack } from './music.js';
import { enterInterior, enterOverworld } from './modes.js';
import { handleInteract } from '../flows/interactions/index.js';
import { ensureWorldReady } from './boot.js';
const {
  SPECIES,
  TM_MOVES,
  createCreatureInstance,
  getDisplayName,
} = creaturesMod;

// ---------------------------------------------------------------------------------------------
// Bespoke move VFX soak helpers (tests/e2e/vfx.spec.js): play one bespoke effect through the
// BattleVfxController beats, advance the simulation with fixed steps until every transient,
// timer, pooled particle and light it spawned is gone, and report GPU resource counts.
// ---------------------------------------------------------------------------------------------

/** Same normalisation as bespokeVfx.js cleanMoveKey(). */
const bespokeKeyOf = (raw) =>
  String(raw || '')
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');

/** 2-turn moves: the engine plays a charge beat on the first turn (src/battle/engine/attack.js). */
const CHARGE_KEYS = new Set(['fly', 'dig', 'solarbeam', 'skullbash', 'razorwind', 'skyattack', 'bide']);
/** Status kinds the support-move engine passes for specific moves (src/battle/engine/supportMoves.js). */
const STATUS_KIND_BY_KEY = {
  splash: 'splash',
  rest: 'rest',
  haze: 'haze',
  transform: 'transform',
  teleport: 'teleport',
  roar: 'roar',
  whirlwind: 'whirlwind',
  disable: 'disable',
  substitute: 'substitute',
  mist: 'mist',
  conversion: 'conversion',
  mimic: 'mimic',
  metronome: 'metronome',
  mirrormove: 'mirrormove',
  flash: 'flash',
  reflect: 'reflect',
  lightscreen: 'lightScreen',
  leechseed: 'leechSeed',
  focusenergy: 'focusEnergy',
};
const SELF_STATUS_KINDS = new Set(['splash', 'rest', 'heal', 'statUp', 'reflect', 'lightScreen', 'focusEnergy', 'substitute', 'mist', 'metronome', 'transform']);

let _moveIndex = null;
/** Every move object in the species data / TM table, keyed by its bespoke key (first wins). */
function bespokeMoveIndex() {
  if (_moveIndex) return _moveIndex;
  _moveIndex = new Map();
  const seen = new Set();
  const visit = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 6 || seen.has(v)) return;
    seen.add(v);
    if (typeof v.name === 'string' && typeof v.category === 'string') {
      const k = bespokeKeyOf(v.name);
      if (k && !_moveIndex.has(k)) _moveIndex.set(k, v);
    }
    for (const child of Array.isArray(v) ? v : Object.values(v)) visit(child, depth + 1);
  };
  visit(TM_MOVES, 0);
  visit(SPECIES, 0);
  return _moveIndex;
}

/** A move object whose name resolves to `key` (real data when available). */
function bespokeMoveFor(key) {
  const found = bespokeMoveIndex().get(key);
  if (found) return { move: { ...found }, source: 'data' };
  const isStatus = Object.prototype.hasOwnProperty.call(STATUS_KIND_BY_KEY, key);
  return {
    move: { id: key, name: key, type: 'Normal', power: isStatus ? 0 : 60, accuracy: 100, category: isStatus ? 'status' : 'special', vfx: 'Normal' },
    source: 'fallback',
  };
}

/**
 * Advance the game simulation by `seconds` with fixed steps (same path as __COPOLLA_TEST__.step).
 * Renders every 3rd step so the effect's geometries / textures / programs are actually uploaded
 * (renderer.info only counts GPU-side resources, so an unrendered leak would go unnoticed).
 */
function advanceSim(seconds) {
  const dt = FIXED_STEP_DT;
  const frames = Math.max(1, Math.ceil(seconds / dt));
  for (let i = 0; i < frames; i++) {
    G.testTimeOffset += dt;
    tick(dt, clock.elapsedTime + G.testTimeOffset);
    if (i % 3 === 0) renderer.render(scene, camera);
  }
  return frames * dt;
}

/** Live VFX work that a finished effect must have released (empty object = idle). */
function liveVfxWork() {
  const bv = G.battle?.battleVfx;
  const mgr = bv?.vfx || vfx;
  const live = {};
  if (bv?._timers?.length) live.timers = bv._timers.length;
  if (bv?._transients?.length) live.transients = bv._transients.length;
  const bursts = (bv?._joeBurstPool || []).filter((s) => s.inUse).length;
  if (bursts) live.critBursts = bursts;
  if (mgr?.activeEffects?.length) live.effects = mgr.activeEffects.length;
  const particles = Object.values(mgr?._poolActiveCount || {}).reduce((a, n) => a + n, 0);
  if (particles) live.particles = particles;
  const lights = (mgr?.lightPool || []).filter((s) => s.active).length;
  if (lights) live.lights = lights;
  return live;
}

/** Step until no VFX work is live; returns { idle, simSec, live }. */
function settleVfx(maxSec) {
  let simSec = 0;
  let live = liveVfxWork();
  while (Object.keys(live).length && simSec < maxSec) {
    simSec += advanceSim(0.1);
    live = liveVfxWork();
  }
  return { idle: Object.keys(live).length === 0, simSec, live };
}

function battleSnapshot() {
  const b = G.battle;
  const side = (c) => (c ? `${c.hp}/${c.maxHp}/${c.status || ''}` : '');
  return JSON.stringify([side(b?.playerCreature), side(b?.wildCreature), b?.turnCount ?? 0, Boolean(b?.busy), b?.playerVolatiles || null, b?.enemyVolatiles || null]);
}

/** window.__copollaVfxTest: VFX showcase battle helpers (test mode only). */
export function installVfxTestHooks() {
  if (typeof window !== 'undefined' && IS_TEST_MODE) {
    window.__copollaVfxTest = {
      async startShowcaseBattle(playerSpeciesId = 'blazojoe', wildSpeciesId = 'aquajoe', biome = 'meadow') {
        if (!G.battle || !G.battleUI) return null;
        gameState.reset();
        clearBattleTransition();
        closeAllModals();
        G.dialogueUI?.close?.();
        G.openingIntro?.hide?.();
        G.profIntro?.hide?.();
        G.starterUI?.hide?.();
        G.starterUI?.closeLabBallPreview?.();
        input.releaseAll();
        G.overworld?.setActive?.(false);
        G.interiors?.setActive?.(false);
        G.hud?.setDarkCaveMode?.(false);
        G.hud?.hide?.();

        if (!Array.isArray(state.party) || state.party.length === 0) {
          state.party = [createCreatureInstance(playerSpeciesId, 36)];
        } else if (state.party[0]?.speciesId !== playerSpeciesId || state.party[0].hp <= 0) {
          state.party[0] = createCreatureInstance(playerSpeciesId, 36);
        }
        state.bag = {
          ...(state.bag || {}),
          joeball: Math.max(10, state.bag?.joeball || 0),
          ultra_joeball: Math.max(10, state.bag?.ultra_joeball || 0),
          master_joeball: Math.max(1, state.bag?.master_joeball || 0),
        };

        const isLegendary = Boolean(SPECIES[wildSpeciesId]?.isLegendary);
        const mode = isLegendary ? 'legendary' : 'wild';
        state.mode = 'BATTLE';
        state.activeWildRef = null;
        state.activeBattleMeta = { mode, trainer: null, isLegendary, staticId: null };
        applyOverworldSceneAtmosphere();
        setCameraFov(38);
        setSunShadowBounds(22);

        await G.battle.startBattle({
          mode,
          party: state.party,
          wildSpeciesId,
          wildLevel: 36,
          biome,
          options: state.options,
          playerName: state.playerName,
          rivalName: state.rivalName,
          joedexCaught: state.joedexCaught,
          badges: state.badges,
          badgeCount: badgeCount(),
          skipIntro: true,
          onStateUpdate: (bState) => {
            G.battleUI?.show(bState, state.party, state.bag);
          },
        });
        return this.getInfo();
      },

      async triggerMove(moveObj, isPlayerAttack = true) {
        if (!G.battle || !G.battle.active) return null;
        const move =
          typeof moveObj === 'string'
            ? {
                id: moveObj.toLowerCase().replace(/\s+/g, '_'),
                name: moveObj,
                type: 'Normal',
                power: 60,
                accuracy: 100,
                category: 'special',
                vfx: 'Normal',
              }
            : {
                id: 'showcase_move',
                name: 'Showcase Attack',
                type: 'Fire',
                power: 75,
                accuracy: 100,
                category: 'special',
                vfx: moveObj?.vfx || moveObj?.type || 'Fire',
                ...(moveObj || {}),
              };

        const atk = isPlayerAttack ? G.battle.playerCreature : G.battle.wildCreature;
        const def = isPlayerAttack ? G.battle.wildCreature : G.battle.playerCreature;
        const atkModel = isPlayerAttack ? G.battle.playerModel : G.battle.wildModel;
        const defModel = isPlayerAttack ? G.battle.wildModel : G.battle.playerModel;
        if (!atk || !def || !atkModel || !defModel) return null;
        if (atk.hp <= 0) atk.hp = atk.maxHp;
        if (def.hp <= 0) def.hp = def.maxHp;

        if (G.battle.busy) {
          const fromPos = atkModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
          const toPos = defModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
          const animOff = G.battle.options?.battleAnims === false;
          if (move.category === 'status' || !move.power) {
            const kind = move.selfHeal
              ? 'heal'
              : move.screen || (move.focusEnergy ? 'focusEnergy' : null) || (move.leechSeed ? 'leechSeed' : null) || (move.confuseChance ? 'confuse' : null) || (move.statBoost ? 'statUp' : null) || (move.targetStatDrop ? 'statDown' : 'statusInflict');
            G.battle.battleVfx?.playStatusMove(kind, fromPos, toPos, {
              style: move.vfx || move.type || 'Status',
              move,
              animOff,
            });
          } else {
            G.battle.battleVfx?.playMoveWindup(move, fromPos, toPos, { animOff });
            const travelMs = Number(G.battle.battleVfx?.playMoveTravel(move, fromPos, toPos, { animOff })) || 260;
            await new Promise((r) => setTimeout(r, Math.max(80, Math.min(1800, travelMs))));
            G.battle.battleVfx?.playMoveImpact(move, toPos, {
              eff: 1,
              crit: false,
              hitIndex: 0,
              totalHits: 1,
              isOhko: Boolean(move.ohko),
              isExplode: Boolean(move.explode),
              animOff,
            });
          }
          G.battle._emitUI(`Triggered ${move.name}`);
          return this.getInfo();
        }

        G.battle.busy = true;
        try {
          const atkVol = isPlayerAttack ? G.battle.playerVolatiles : G.battle.enemyVolatiles;
          const isContinuation = Boolean(atkVol?.chargingMove && atkVol.chargingMove.id === move.id);
          await G.battle._performAttack(atk, def, atkModel, defModel, move, isPlayerAttack, isContinuation);
        } finally {
          if (G.battle.active) {
            G.battle._setHeroCamera();
            G.battle.busy = false;
            G.battle._emitUI(`What will ${getDisplayName(G.battle.playerCreature)} do?`);
          }
        }
        return this.getInfo();
      },

      /** Every bespoke signature key (src/battle/bespokeVfx.js BESPOKE_SIGNATURE_KEYS). */
      async listBespokeKeys() {
        const mod = await loadLazy('Battle effects', () => import('../battle/bespokeVfx.js'));
        return [...mod.BESPOKE_SIGNATURE_KEYS];
      },

      /**
       * Play only the VFX for bespoke `key` between the two battlers (charge for 2-turn moves,
       * windup -> travel -> impact, or the status variant). No damage or battle-state change.
       * Resolves once every timer, transient, effect, particle and light it spawned is gone.
       */
      async playBespoke(key, { isPlayerAttack = true, maxSimSec = 20 } = {}) {
        const t0 = performance.now();
        const done = (extra) => ({ ms: Math.round(performance.now() - t0), ...extra });
        const b = G.battle;
        const bv = b?.battleVfx;
        if (!b?.active || !bv?.bespoke) return done({ ok: false, error: 'no active battle (startShowcaseBattle first)' });
        const mod = await loadLazy('Battle effects', () => import('../battle/bespokeVfx.js'));
        await mod.ensureBespokeVfxLoaded();
        if (!mod.BESPOKE_SIGNATURE_KEYS.has(key)) return done({ ok: false, error: `unknown bespoke key ${key}` });
        const atkModel = isPlayerAttack ? b.playerModel : b.wildModel;
        const defModel = isPlayerAttack ? b.wildModel : b.playerModel;
        if (!atkModel?.root || !defModel?.root) return done({ ok: false, error: 'battle models missing' });

        // Start from idle so leftovers of an earlier effect are not blamed on this one.
        const pre = settleVfx(maxSimSec);
        if (!pre.idle) return done({ ok: false, error: `previous VFX still live: ${JSON.stringify(pre.live)}` });

        const before = battleSnapshot();
        const fromPos = atkModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
        const toPos = defModel.root.position.clone().add(new THREE.Vector3(0, 0.75, 0));
        const { move, source } = bespokeMoveFor(key);
        // Fixed-damage moves (Night Shade, Sonic Boom, ...) have power 0 but are attacks.
        const isStatus = move.category === 'status';
        const opts = { animOff: false };

        // Record which beats the bespoke layer actually handled.
        const phases = [];
        const bespoke = bv.bespoke;
        const origPlay = bespoke.playBespoke;
        bespoke.playBespoke = function recordBespoke(phase, ...args) {
          const res = origPlay.call(this, phase, ...args);
          phases.push(`${phase}:${res?.handled ? 'handled' : 'skipped'}`);
          return res;
        };
        let simSec = 0;
        let settled;
        try {
          if (CHARGE_KEYS.has(key)) {
            bv.playChargeEffect(move, fromPos, toPos, opts);
            simSec += advanceSim(0.5);
          }
          if (isStatus) {
            const kind =
              STATUS_KIND_BY_KEY[key] ||
              (move.selfHeal
                ? 'heal'
                : move.screen ||
                  (move.focusEnergy ? 'focusEnergy' : null) ||
                  (move.leechSeed ? 'leechSeed' : null) ||
                  (move.confuseChance ? 'confuse' : null) ||
                  (move.statBoost ? 'statUp' : null) ||
                  (move.targetStatDrop ? 'statDown' : 'statusInflict'));
            bv.playStatusMove(kind, fromPos, SELF_STATUS_KINDS.has(kind) ? fromPos : toPos, {
              style: move.vfx || move.type || 'Status',
              move,
              ...opts,
            });
          } else {
            bv.playMoveWindup(move, fromPos, toPos, opts);
            const travelMs = Number(bv.playMoveTravel(move, fromPos, toPos, opts)) || 260;
            simSec += advanceSim(Math.max(80, Math.min(1800, travelMs)) / 1000);
            bv.playMoveImpact(move, toPos, {
              eff: 1,
              crit: false,
              hitIndex: 0,
              totalHits: 1,
              isOhko: false,
              isExplode: Boolean(move.explode),
              ...opts,
            });
          }
          settled = settleVfx(maxSimSec);
          simSec += settled.simSec;
        } catch (err) {
          return done({ ok: false, error: String(err?.stack || err), phases, source });
        } finally {
          delete bespoke.playBespoke; // back to the prototype method
        }

        const handled = phases.some((p) => p.endsWith(':handled'));
        const stateChanged = battleSnapshot() !== before;
        let error;
        if (!handled) error = `no bespoke beat handled the move (${phases.join(', ') || 'none called'})`;
        else if (!settled.idle) error = `still live after ${maxSimSec}s: ${JSON.stringify(settled.live)}`;
        else if (stateChanged) error = 'battle state changed';
        return done({ ok: !error, error, simSec: Math.round(simSec * 100) / 100, phases, source, move: move.name });
      },

      /**
       * Render one frame so uploads / disposals are reflected, then report GPU resource counts
       * and the number of Object3Ds in the scene.
       */
      resources() {
        renderer.render(scene, camera);
        let sceneObjects = 0;
        scene.traverse(() => {
          sceneObjects += 1;
        });
        const info = renderer.info;
        return {
          geometries: info.memory.geometries,
          textures: info.memory.textures,
          programs: info.programs?.length ?? 0,
          sceneObjects,
        };
      },

      setStatus(side, status) {
        if (!G.battle) return null;
        const target = side === 'enemy' || side === 'wild' ? G.battle.wildCreature : G.battle.playerCreature;
        if (!target) return null;
        target.status = status || null;
        target.statusTurns = status === 'sleep' ? 3 : 0;
        this.syncPersistent();
        G.battle._emitUI(G.battleUI?.lastState?.log || `Set ${side} status: ${status || 'none'}`);
        return this.getInfo();
      },

      setVolatile(side, key, val) {
        if (!G.battle || !key) return null;
        const vol = side === 'enemy' || side === 'wild' ? G.battle.enemyVolatiles : G.battle.playerVolatiles;
        if (!vol) return null;
        vol[key] = val;
        this.syncPersistent();
        G.battle._emitUI(G.battleUI?.lastState?.log || `Set ${side}.${key} = ${val}`);
        return this.getInfo();
      },

      syncPersistent() {
        if (!G.battle) return;
        G.battle._syncPersistentEffects?.();
      },

      async throwBall(ballId = 'ultra_joeball') {
        if (!G.battle || !G.battle.active) return null;
        state.bag = state.bag || {};
        state.bag[ballId] = Math.max(1, state.bag[ballId] || 0);
        await G.battle.throwJoeball(ballId);
        return this.getInfo();
      },

      getInfo() {
        return {
          mode: state.mode,
          battleActive: Boolean(G.battle?.active),
          busy: Boolean(G.battle?.busy),
          turnCount: G.battle?.turnCount ?? 0,
          hasBloomComposer: false,
          player: G.battle?.playerCreature
            ? {
                speciesId: G.battle.playerCreature.speciesId,
                name: getDisplayName(G.battle.playerCreature),
                hp: G.battle.playerCreature.hp,
                maxHp: G.battle.playerCreature.maxHp,
                status: G.battle.playerCreature.status || null,
              }
            : null,
          enemy: G.battle?.wildCreature
            ? {
                speciesId: G.battle.wildCreature.speciesId,
                name: getDisplayName(G.battle.wildCreature),
                hp: G.battle.wildCreature.hp,
                maxHp: G.battle.wildCreature.maxHp,
                status: G.battle.wildCreature.status || null,
              }
            : null,
          playerVolatiles: G.battle?.playerVolatiles ? { ...G.battle.playerVolatiles } : null,
          enemyVolatiles: G.battle?.enemyVolatiles ? { ...G.battle.enemyVolatiles } : null,
        };
      },
    };
  }
}

/** window.__COPOLLA_EVENTS_TEST__: story/event inspection and warp helpers (test mode only). */
export function installEventsTestHooks() {
  if (typeof window !== 'undefined' && IS_TEST_MODE) {
    window.__COPOLLA_EVENTS_TEST__ = {
      getState: () => ({
        mode: state.mode,
        locationId: state.locationId,
        hasStarter: state.hasStarter,
        labRivalDone: state.labRivalDone,
        storyFlags: Array.from(state.storyFlags || []),
        defeatedTrainers: Array.from(state.defeatedTrainers || []),
        keyItems: Array.from(state.keyItems || []),
        overworldCutscene: Boolean(G.overworld?.cutscene?.isActive),
        interiorCutscene: Boolean(G.interiors?.cutscene?.isActive),
        dialogueOpen: Boolean(G.dialogueUI?.isOpen),
        trainerPos: G.overworld?.trainerPos
          ? { x: G.overworld.trainerPos.x, y: G.overworld.trainerPos.y, z: G.overworld.trainerPos.z }
          : null,
        interiorTrainerPos: G.interiors?.trainerPos
          ? { x: G.interiors.trainerPos.x, y: G.interiors.trainerPos.y, z: G.interiors.trainerPos.z }
          : null,
      }),
      closeUI: () => {
        G.openingIntro?.hide?.();
        G.profIntro?.hide?.();
        G.starterUI?.hide?.();
        G.dialogueUI?.close?.();
        closeAllModals();
      },
      advanceDialogue: () => {
        let guard = 0;
        while (G.dialogueUI?.isOpen && guard++ < 12) {
          G.dialogueUI.advance?.();
        }
      },
      enterOverworldAt: (x, z, yaw = Math.PI) => {
        const apply = () => {
          G.openingIntro?.hide?.();
          G.profIntro?.hide?.();
          G.starterUI?.hide?.();
          G.dialogueUI?.close?.();
          G.overworld.setTrainerPosition(x, z, yaw);
          enterOverworld();
          syncOverworldState();
          G.hud.render(state);
        };
        if (G.worldReady) {
          apply();
          return;
        }
        return ensureWorldReady('Loading Copolla Region...').then(apply);
      },
      enterInteriorRoom: (roomId, spawnKey = 'default', returnDoorId = null) => {
        const apply = () => {
          G.openingIntro?.hide?.();
          G.profIntro?.hide?.();
          G.starterUI?.hide?.();
          G.dialogueUI?.close?.();
          enterInterior(roomId, spawnKey, returnDoorId || roomId);
          syncInteriorsState();
          G.hud.render(state);
        };
        if (G.worldReady) {
          apply();
          return;
        }
        return ensureWorldReady('Loading Copolla Region...').then(apply);
      },
      triggerPalletOakRescue: () => {
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        syncOverworldState();
        syncInteriorsState();
        return G.overworld.playPalletOakRescueCutscene({
          showDialogue: (opts) => G.dialogueUI.show(opts),
          onEnterLab: () => enterInterior('prof_lab', 'default', 'prof_lab'),
        });
      },
      triggerLabStarterPick: (starterId = 'pyrojoe') => {
        const picked = SPECIES[starterId] ? starterId : 'pyrojoe';
        if (state.party.length === 0) {
          addCreatureToCollection(state, createCreatureInstance(picked, 5));
        }
        state.starterId = picked;
        state.rivalStarterId = getCounterStarter(picked);
        state.hasStarter = true;
        state.labRivalDone = false;
        syncInteriorsState();
        syncOverworldState();
        return G.interiors.playLabStarterRivalPick(state.rivalStarterId, {
          showDialogue: (opts) => G.dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
        });
      },
      triggerLabRivalExit: () => {
        state.labRivalDone = true;
        state.defeatedTrainers.add('rival_lab');
        G.interiors.markTrainerDeparting('rival_lab');
        return G.interiors.playLabRivalExit();
      },
      triggerLabParcelScene: () => {
        state.hasStarter = true;
        state.labRivalDone = true;
        state.storyFlags.add('got_oaks_parcel');
        state.storyFlags.add('delivered_oaks_parcel');
        syncInteriorsState();
        syncOverworldState();
        return G.interiors.playLabParcelRivalScene({
          showDialogue: (opts) => G.dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
        });
      },
      triggerOverworldTrainerDepart: (trainerId = 'rival_r22') => {
        state.defeatedTrainers.add(trainerId);
        G.overworld.markTrainerDefeated(trainerId, { deferDeparture: true });
        return G.overworld.playTrainerDeparture(trainerId);
      },
      triggerIndoorTrainerDepart: (trainerId = 'silph_giovanni') => {
        state.defeatedTrainers.add(trainerId);
        G.interiors.markTrainerDeparting(trainerId);
        return G.interiors.playIndoorTrainerDeparture(trainerId);
      },
      triggerBillTransform: () => {
        state.storyFlags.delete('bill_helped');
        syncInteriorsState();
        return G.interiors.playBillTransformation({
          showDialogue: (opts) => G.dialogueUI.show(opts),
          playerName: state.playerName,
          onAward: () => {
            state.storyFlags.add('bill_helped');
            addKeyItem('ss_ticket');
            syncOverworldState();
            syncInteriorsState();
          },
        });
      },
      triggerSSAnneDeparture: () => {
        state.storyFlags.delete('ss_anne_departed');
        state.storyFlags.add('got_hm01_cut');
        syncOverworldState();
        return G.overworld
          .playSSAnneDepartureCutscene({
            showDialogue: (opts) => G.dialogueUI.show(opts),
          })
          ?.then(() => {
            state.storyFlags.add('ss_anne_departed');
            syncOverworldState();
          });
      },
      triggerFujiRescue: () => {
        state.storyFlags.add('fuji_saved');
        state.storyFlags.add('has_poke_flute');
        addKeyItem('poke_flute');
        syncInteriorsState();
        syncOverworldState();
        enterInterior('fuji_house', 'default', 'fuji_house');
        syncInteriorsState();
      },
      triggerSaffronGuardStepAside: () => {
        state.storyFlags.add('saffron_unlocked');
        G.overworld._refreshWorldGates?.();
        return G.overworld.playStoryNpcStepAside('saffron_thirsty_guard');
      },
      triggerChampionOak: () => {
        G.openingIntro?.hide?.();
        G.profIntro?.hide?.();
        G.starterUI?.hide?.();
        G.dialogueUI?.close?.();
        enterInterior('champions_room', { tx: 4, ty: 3, yaw: Math.PI }, 'indigo_league');
        return G.interiors.playChampionOakEntrance({
          showDialogue: (opts) => G.dialogueUI.show(opts),
          playerName: state.playerName,
          rivalName: state.rivalName,
          onEnterHallOfFame: () => {},
        });
      },
      resetLabBeforeOak: () => {
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        state.storyFlags.delete('oak_lab_escort_done');
        syncOverworldState();
        syncInteriorsState();
      },
      triggerLabOakArrival: () => {
        G.openingIntro?.hide?.();
        G.profIntro?.hide?.();
        G.starterUI?.hide?.();
        G.dialogueUI?.close?.();
        state.hasStarter = false;
        state.labRivalDone = false;
        state.party = [];
        state.storyFlags.delete('oak_lab_escort_done');
        enterInterior('prof_lab', 'default', 'prof_lab');
        return G.interiors
          .playLabOakArrival({
            showDialogue: (opts) => G.dialogueUI.show(opts),
            playerName: state.playerName,
            rivalName: state.rivalName,
          })
          ?.then?.(() => {
            ensureStateSet('storyFlags').add('oak_lab_escort_done');
            syncOverworldState();
            syncInteriorsState();
          });
      },
      triggerViridianMartParcel: () => {
        G.openingIntro?.hide?.();
        G.profIntro?.hide?.();
        G.starterUI?.hide?.();
        G.dialogueUI?.close?.();
        state.hasStarter = true;
        state.storyFlags.delete('got_oaks_parcel');
        state.storyFlags.delete('delivered_oaks_parcel');
        enterInterior('joe_mart', 'default', 'joe_mart');
        return null;
      },
      triggerPewterGuideEscort: () => {
        if (state.badges instanceof Set) {
          state.badges.delete('boulder_badge');
        } else if (Array.isArray(state.badges)) {
          state.badges = state.badges.filter((b) => b !== 'boulder_badge');
        }
        G.overworld.badges?.delete?.('boulder_badge');
        const guide = G.overworld?.storyEntities?.find((s) => s.data?.id === 'pewter_guide');
        const gx = guide ? guide.origX : -132;
        const gz = guide ? guide.origZ : -151;
        G.overworld.setTrainerPosition(gx - 1.2, gz, -Math.PI * 0.5);
        enterOverworld();
        syncOverworldState();
        audio.playMusic('museumGuy');
        return Promise.resolve(
          G.overworld.playPewterGuideEscortCutscene({
            showDialogue: (opts) => G.dialogueUI.show(opts),
          })
        ).finally(() => {
          if (state.mode === 'OVERWORLD') {
            audio.playMusic(getOverworldTrack(G.hud.zoneName));
          }
        });
      },
      triggerMtMoonFossilScene: (choice = 'helix') => {
        state.storyFlags.delete('mtmoon_fossil_taken');
        state.defeatedTrainers.delete('super_nerd_moon');
        enterInterior('mt_moon_b2f', 'default', 'mt_moon');
        syncInteriorsState();
        state.storyFlags.add('mtmoon_fossil_taken');
        return G.interiors.playMtMoonFossilTakeScene(choice, {
          showDialogue: (opts) => G.dialogueUI.show(opts),
        });
      },
      triggerCornerPosterGruntDepart: () => {
        state.defeatedTrainers.add('corner_poster_grunt');
        G.interiors.markTrainerDeparting('corner_poster_grunt');
        return G.interiors.playIndoorTrainerDeparture('corner_poster_grunt');
      },
      triggerTowerRocketDepart: () => {
        state.defeatedTrainers.add('tower_rocket');
        G.interiors.markTrainerDeparting('tower_rocket');
        return G.interiors.playIndoorTrainerDeparture('tower_rocket');
      },
      triggerNuggetRocketDepart: () => {
        state.defeatedTrainers.add('nugget_bridge_rocket');
        G.overworld.markTrainerDefeated('nugget_bridge_rocket', { deferDeparture: true });
        return G.overworld.playTrainerDeparture('nugget_bridge_rocket');
      },
      setBillHelped: (val = true) => {
        if (val) state.storyFlags.add('bill_helped');
        else state.storyFlags.delete('bill_helped');
        syncOverworldState();
        syncInteriorsState();
      },
      triggerCeruleanBurglarDepart: () => {
        state.storyFlags.add('bill_helped');
        state.defeatedTrainers.add('cerulean_burglar_rocket');
        syncOverworldState();
        G.overworld.markTrainerDefeated('cerulean_burglar_rocket', { deferDeparture: true });
        return G.overworld.playTrainerDeparture('cerulean_burglar_rocket');
      },
      triggerFujiTowerInteract: () => {
        state.storyFlags.delete('fuji_saved');
        state.storyFlags.delete('has_poke_flute');
        enterInterior('pokemon_tower_7f', 'default', 'pokemon_tower');
        syncInteriorsState();
        const fuji = G.interiors?.rooms?.get?.('pokemon_tower_7f')?.entities?.find((e) => e.id === 'mr_fuji_joe');
        handleInteract({
          kind: 'story_npc',
          id: 'mr_fuji_joe',
          storyNpc: fuji?.storyNpc || fuji?.npc || STORY_NPCS.find((s) => s.id === 'mr_fuji_joe'),
        });
      },
      isTrainerOffScreen: (trainerId, margin = 0.1) => {
        const t = G.overworld?.trainerEntities?.find((e) => e.data?.id === trainerId);
        if (!t || !G.overworld?.camera) return true;
        const p = new THREE.Vector3(t.x, t.y ?? 0, t.z).project(G.overworld.camera);
        return Math.abs(p.x) > 1 + margin || Math.abs(p.y) > 1 + margin || p.z > 1 || p.z < -1;
      },
      inspectOverworldEntities: () => ({
        ssAnneVisible: Boolean(G.overworld?.ssAnneGroup?.visible),
        ssAnneActiveObstacle: Boolean(G.overworld?.ssAnneObstacle?.isActive?.()),
        tempActors: G.overworld?.cutscene?._tempActors?.length ?? 0,
        rivals: (G.overworld?.trainerEntities || [])
          .filter(
            (t) =>
              t.data?.id?.startsWith('rival_') ||
              ['nugget_bridge_rocket', 'cerulean_burglar_rocket'].includes(t.data?.id)
          )
          .map((t) => ({
            id: t.data.id,
            visible: Boolean(t.inst?.root?.visible),
            defeated: Boolean(t.defeated),
            departed: Boolean(t.departed),
            departing: Boolean(t.departing),
            obstacleActive: Boolean(t.obstacleRef?.isActive?.()),
            x: t.x,
            z: t.z,
          })),
        storyBlockers: (G.overworld?.storyEntities || [])
          .filter((s) => s.data?.unlockedOffset)
          .map((s) => ({
            id: s.data.id,
            x: s.x,
            z: s.z,
            origX: s.origX,
            origZ: s.origZ,
            steppedAside: Boolean(s.steppedAside),
          })),
        duplicateOutdoorStory: (G.overworld?.storyEntities || [])
          .filter((s) => ['bill_joe', 'mtmoon_fossils', 'celadon_eevee'].includes(s.data?.id))
          .map((s) => s.data.id),
        duplicateOutdoorTrainers: (G.overworld?.trainerEntities || [])
          .filter((t) => ['super_nerd_moon', 'corner_poster_grunt', 'tower_rocket'].includes(t.data?.id))
          .map((t) => t.data.id),
      }),
      inspectRoomEntities: (roomId = G.interiors?.activeRoomId) => {
        if (!roomId) return null;
        const room = G.interiors?.ensureRoomBuilt?.(roomId) || G.interiors?.rooms?.get?.(roomId);
        if (!room) return null;
        return {
          roomId,
          tempActors: G.interiors?.cutscene?._tempActors?.length ?? 0,
          helixVisible: room.mtMoonHelixMesh ? Boolean(room.mtMoonHelixMesh.visible) : null,
          domeVisible: room.mtMoonDomeMesh ? Boolean(room.mtMoonDomeMesh.visible) : null,
          entities: room.entities.map((e) => ({
            id: e.id,
            kind: e.kind,
            visible: Boolean(e.inst ? e.inst.root.visible : e.mesh ? e.mesh.visible : true),
            defeated: Boolean(e.defeated),
            departed: Boolean(e.departed),
            obstacleActive: e.obstacleRef?.checkVisible ? Boolean(e.obstacleRef.checkVisible()) : true,
            x: e.x,
            z: e.z,
          })),
        };
      },
    };
  }
}
