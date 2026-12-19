import * as THREE from 'three';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import * as creaturesMod from '../data/creatures.js';
import { getTypeEffectiveness } from '../data/types.js';
import { ITEMS, getItemModelUrl } from '../data/items.js';
import * as trainersMod from '../data/trainers.js';
import { audio } from '../engine/audio.js';
import { VFX_COLORS } from '../engine/vfx.js';
import { BattleVfxController } from './battleVfx.js';
import { BattleArenaEnvironment } from './battleArenaEnv.js';
import { chooseEnemyMove, chooseTrainerItem } from './trainerAI.js';
import { animateSkillTrajectory, getSkillChoreography } from './skillChoreography.js';
import { getTextSpeedConfig, calcTypewriterMs, calcHpDrainMs } from './battlePacing.js';

if (VFX_COLORS) {
  if (!VFX_COLORS.Bug) VFX_COLORS.Bug = [0x84cc16, 0xd9f99d];
  if (!VFX_COLORS.Fighting) VFX_COLORS.Fighting = [0xdc2626, 0xfca5a5];
}

const { SPECIES, TM_MOVES, awardCreatureXp, createCreatureInstance } = creaturesMod;

let _metronomePoolCache = null;
function getMetronomePool() {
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

const GEN1_BADGE_ORDER = [
  'boulder_badge',
  'cascade_badge',
  'thunder_badge',
  'rainbow_badge',
  'soul_badge',
  'marsh_badge',
  'volcano_badge',
  'earth_badge',
];

const GEN1_ACC_STAGE_TABLE = [
  0.25, 0.28, 0.33, 0.4, 0.5, 0.66, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0,
];

function accStageMult(stage) {
  const idx = Math.max(-6, Math.min(6, Math.round(stage || 0))) + 6;
  return GEN1_ACC_STAGE_TABLE[idx] ?? 1.0;
}

function getDisplayName(creature) {
  if (!creature) return '';
  if (typeof creaturesMod.getDisplayName === 'function') {
    return creaturesMod.getDisplayName(creature);
  }
  return creature.nickname || creature.name || '';
}

const ARENA_ORIGIN = new THREE.Vector3(0, 80, 0);
const PLAYER_POS = new THREE.Vector3(-1.9, 80.02, 2.0);
const WILD_POS = new THREE.Vector3(2.0, 80.02, -2.0);
const TRAINER_NPC_POS = new THREE.Vector3(3.25, 80.02, -3.45);
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

/** Orient `obj` around Y so its glTF front (+Z, from Blender -Y) faces `toPos`. */
function faceTargetYaw(obj, fromPos, toPos) {
  if (!obj || !fromPos || !toPos) return;
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  if (dx * dx + dz * dz < 1e-8) return;
  obj.rotation.set(0, Math.atan2(dx, dz), 0);
}

const BIOME_ARENA_COLORS = {
  meadow: {
    ground: 0xa7d996, playerPad: 0x76c473, wildPad: 0x76c473, padTrim: 0xfef9c3, sky: 0xdbeafe,
    zenith: 0x2d6cdf, mid: 0x67b3ef, horizon: 0xaad6f5, mote: 0xfef08a, rim: 0xa3e635,
    fogColor: 0xaad6f5, fogDensity: 0.011, fillSky: 0xdbeafe, fillGround: 0x3b6e38, fillInt: 0.82,
    keyColor: 0xfff1d6, keyInt: 1.18,
  },
  forest: {
    ground: 0x6ba368, playerPad: 0x4f8a4b, wildPad: 0x4f8a4b, padTrim: 0xd9f99d, sky: 0xbfe3c0,
    zenith: 0x1e4d3b, mid: 0x3b8a64, horizon: 0x8cc7a1, mote: 0xbef264, rim: 0x4ade80,
    fogColor: 0x6ca882, fogDensity: 0.015, fillSky: 0xbfe3c0, fillGround: 0x274e2b, fillInt: 0.74,
    keyColor: 0xecfccb, keyInt: 1.05,
  },
  lab: {
    ground: 0xe2e8f0, playerPad: 0xcbd5e1, wildPad: 0xcbd5e1, padTrim: 0x94a3b8, sky: 0xf1f5f9,
    zenith: 0x475569, mid: 0x7b8ea3, horizon: 0xb8c4d1, mote: 0x7dd3fc, rim: 0x38bdf8,
    fogColor: 0xc8d2de, fogDensity: 0.008, fillSky: 0xe2e8f0, fillGround: 0x475569, fillInt: 0.86,
    keyColor: 0xf8fafc, keyInt: 1.08,
  },
  ember: {
    ground: 0xf3c6a5, playerPad: 0xe09f7d, wildPad: 0xe09f7d, padTrim: 0xfef3c7, sky: 0xffedd5,
    zenith: 0x3b1208, mid: 0x8c2f14, horizon: 0xcc6b24, mote: 0xfb923c, rim: 0xf97316,
    fogColor: 0x6b2814, fogDensity: 0.016, fillSky: 0xfed7aa, fillGround: 0x3b1810, fillInt: 0.70,
    keyColor: 0xffedd5, keyInt: 1.12,
  },
  rock: {
    ground: 0xb8a389, playerPad: 0x9c866c, wildPad: 0x9c866c, padTrim: 0xfef3c7, sky: 0xe7e5e4,
    zenith: 0x4a433d, mid: 0x85715c, horizon: 0xbfad93, mote: 0xfcd34d, rim: 0xf59e0b,
    fogColor: 0xb5a38e, fogDensity: 0.013, fillSky: 0xfef3c7, fillGround: 0x57483a, fillInt: 0.78,
    keyColor: 0xfff0d4, keyInt: 1.14,
  },
  cave: {
    ground: 0x78716c, playerPad: 0x57534e, wildPad: 0x57534e, padTrim: 0xd6d3d1, sky: 0x44403c,
    zenith: 0x0f1420, mid: 0x1e2436, horizon: 0x33394d, mote: 0x818cf8, rim: 0x6366f1,
    fogColor: 0x1e2436, fogDensity: 0.022, fillSky: 0x818cf8, fillGround: 0x1c1917, fillInt: 0.68,
    keyColor: 0xe0e7ff, keyInt: 0.96,
  },
  water: {
    ground: 0x7dd3fc, playerPad: 0x38bdf8, wildPad: 0x38bdf8, padTrim: 0xe0f2fe, sky: 0xbae6fd,
    zenith: 0x075985, mid: 0x2299d4, horizon: 0x82c7eb, mote: 0x67e8f9, rim: 0x0ea5e9,
    fogColor: 0x7fc4e8, fogDensity: 0.012, fillSky: 0xe0f2fe, fillGround: 0x0c4a6e, fillInt: 0.84,
    keyColor: 0xf8fafc, keyInt: 1.16,
  },
  frost: {
    ground: 0xdce8f5, playerPad: 0xb6d6f2, wildPad: 0xb6d6f2, padTrim: 0xffffff, sky: 0xe0f2fe,
    zenith: 0x355c85, mid: 0x6da1cc, horizon: 0xaecae0, mote: 0xa5f3fc, rim: 0x67e8f9,
    fogColor: 0xaecae0, fogDensity: 0.013, fillSky: 0xe0f2fe, fillGround: 0x3b5978, fillInt: 0.84,
    keyColor: 0xf0f9ff, keyInt: 1.10,
  },
  summit: {
    ground: 0xe5def7, playerPad: 0xcbc0eb, wildPad: 0xcbc0eb, padTrim: 0xfef08a, sky: 0xede9fe,
    zenith: 0x1c1642, mid: 0x43207d, horizon: 0x6e3aa8, mote: 0xe9d5ff, rim: 0xc084fc,
    fogColor: 0x45277a, fogDensity: 0.013, fillSky: 0xe9d5ff, fillGround: 0x2e1065, fillInt: 0.80,
    keyColor: 0xfef3c7, keyInt: 1.15,
  },
  gym: {
    ground: 0xcbd5e1, playerPad: 0x94a3b8, wildPad: 0x94a3b8, padTrim: 0xf8fafc, sky: 0xe2e8f0,
    zenith: 0x1c2738, mid: 0x425269, horizon: 0x8396ab, mote: 0x60a5fa, rim: 0x38bdf8,
    fogColor: 0x607085, fogDensity: 0.011, fillSky: 0xdbeafe, fillGround: 0x334155, fillInt: 0.82,
    keyColor: 0xf8fafc, keyInt: 1.12,
  },
};

const STATUS_VERB = {
  burn: 'burned',
  paralyze: 'paralyzed',
  poison: 'poisoned',
  toxic: 'badly poisoned',
  freeze: 'frozen solid',
  sleep: 'put to sleep',
};

const DEFAULT_BATTLE_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
};

const ULTIMATE_WINDUP_CAM_MOVES = new Set([
  'hyperbeam',
  'solarbeam',
  'fireblast',
  'hydropump',
  'thunder',
  'blizzard',
  'explosion',
  'selfdestruct',
  'skyattack',
  'fissure',
  'guillotine',
  'horndrill',
  'seismictoss',
]);

const HEAVY_IMPACT_CAM_MOVES = new Set([
  'earthquake',
  'fissure',
  'bodyslam',
  'stomp',
  'surf',
  'hyperbeam',
  'explosion',
  'megapunch',
  'megakick',
  'crabhammer',
]);

const DIRECT_PHYSICAL_HIT_JUICES = new Set([
  'hit',
  'hit_heavy',
  'hit_flinch',
  'hit_crush',
  'hit_slash_reel',
  'hit_bite_recoil',
  'hit_pierce_jolt',
]);

const STRUGGLE_MOVE = {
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

function createEmptyVolatiles() {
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

function clearCreatureVolatiles(vol, creature = null) {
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

function stageMult(stage) {
  const s = Math.max(-6, Math.min(6, stage || 0));
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

function formatStatLabel(statKey) {
  if (statKey === 'spAtk') return 'Sp.ATK';
  if (statKey === 'spDef') return 'Sp.DEF';
  if (statKey === 'acc') return 'ACCURACY';
  if (statKey === 'eva') return 'EVASION';
  return String(statKey || '').toUpperCase();
}

function resetStages(creature) {
  if (!creature) return;
  creature.atkStage = 0;
  creature.defStage = 0;
  creature.spAtkStage = 0;
  creature.spDefStage = 0;
  creature.spdStage = 0;
  creature.accStage = 0;
  creature.evaStage = 0;
}

export class BattleScene {
  constructor(scene, camera, vfx, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks || {};

    this.group = new THREE.Group();
    this.group.name = 'BattleArenaGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this.active = false;
    this.busy = false;
    this._activeMsgWait = null;
    this.mode = 'wild'; // 'wild' | 'trainer' | 'legendary'
    this.trainer = null;
    this.enemyTeam = [];
    this.enemyIndex = 0;
    this.evolutionsPending = [];
    this.pendingMoveLearns = [];
    this.escapeAttempts = 0;
    this.joedexCaught = null;
    this.badgeCount = 0;
    this.badges = new Set();
    this.payDayCoins = 0;
    this.participants = new Set();
    this.enemyUsedItemCount = 0;
    this.turnCount = 0;
    this.playerVolatiles = createEmptyVolatiles();
    this.enemyVolatiles = createEmptyVolatiles();

    this.playerCreature = null;
    this.wildCreature = null;
    this.playerModel = null;
    this.wildModel = null;
    this.trainerNpcModel = null;
    this.joeballModel = null;
    this.activeItemProp = null;
    this._itemPropAnim = null;
    this._itemPropToken = 0;

    this.skyMesh = null;
    this.groundMesh = null;
    this.playerPadMesh = null;
    this.wildPadMesh = null;
    this.playerTrimMesh = null;
    this.wildTrimMesh = null;
    this.playerRimRing = null;
    this.wildRimRing = null;
    this.arenaMotes = null;
    this._moteSeeds = null;
    this._moteDummy = new THREE.Object3D();

    this.options = { ...DEFAULT_BATTLE_OPTIONS };
    this.playerName = 'Joe';
    this.rivalName = 'EVIL JOE';
    this.rivalStarterId = null;
    this.trainerDisplayName = null;
    this._shiftResolve = null;

    this.camTargetPos = new THREE.Vector3(-2.45, 82.35, 6.65);
    this.camCurrentPos = new THREE.Vector3(-2.45, 82.35, 6.65);
    this.camTargetLook = new THREE.Vector3(0.15, 80.58, -0.45);
    this.camCurrentLook = new THREE.Vector3(0.15, 80.58, -0.45);
    this._baseFov = 38;
    this._elapsed = 0;
    this._camShake = null;
    this._camPulse = null;
    this._skillCamAccent = 0;
    this._lightPulse = null;
    this._shakeOffset = new THREE.Vector3();
    this._sceneHemi = null;
    this._sceneSun = null;
    this._savedLights = null;
    this._baseFillColor = new THREE.Color(0xdbeafe);
    this._baseFillIntensity = 0.82;
    this._baseKeyIntensity = 1.18;
    this._savedFog = null;
    this.arenaEnv = null;

    this._moveFromPos = new THREE.Vector3();
    this._moveToPos = new THREE.Vector3();
    this._lungeStartPos = new THREE.Vector3();
    this._lungeEndPos = new THREE.Vector3();
    this._ballStartPos = new THREE.Vector3();
    this._ballApexPos = new THREE.Vector3();
    this._ballGroundPos = new THREE.Vector3();
    this._pulseColor = new THREE.Color(0xffffff);
    this._lightPulseState = {
      color: this._pulseColor,
      dipAmount: 0.45,
      duration: 0.35,
      elapsed: 0,
    };

    this._buildArena();

    this.battleVfx = new BattleVfxController(this.scene, this.group, this.vfx, {
      addCameraShake: (intensity, duration) => this.addCameraShake(intensity, duration),
      pulseArenaLight: (colorHex, dipAmount, duration) => this.pulseArenaLight(colorHex, dipAmount, duration),
      triggerCameraPulse: (zoomDelta, duration) => this.triggerCameraPulse(zoomDelta, duration),
    });
  }

  _buildArena() {
    const skyGeo = new THREE.SphereGeometry(48, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      customProgramCacheKey: () => 'battle_sky_dome',
      uniforms: {
        uZenith: { value: new THREE.Color(0x2d6cdf) },
        uMid: { value: new THREE.Color(0x67b3ef) },
        uHorizon: { value: new THREE.Color(0xaad6f5) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vLocalPos;
        void main() {
          vec3 dir = normalize(vLocalPos);
          float h = clamp(dir.y, -0.15, 1.0);
          float lowMix = smoothstep(-0.08, 0.24, h);
          float highMix = smoothstep(0.18, 0.85, h);
          vec3 col = mix(uHorizon, uMid, lowMix);
          col = mix(col, uZenith, highMix);

          float horizonBand = exp(-abs(dir.y) * 9.0) * 0.16;
          col = mix(col, uHorizon * 1.06, horizonBand);

          col = min(col, vec3(0.82));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.copy(ARENA_ORIGIN);
    this.group.add(this.skyMesh);

    const groundGeo = new THREE.CylinderGeometry(28, 28, 0.4, 40);
    const groundMat = new THREE.MeshLambertMaterial({
      color: 0xa7d996,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.position.set(ARENA_ORIGIN.x, ARENA_ORIGIN.y - 0.2, ARENA_ORIGIN.z);
    this.groundMesh.receiveShadow = true;
    this.group.add(this.groundMesh);

    for (const [pos, col, padKey, trimKey, rimKey] of [
      [PLAYER_POS, 0x76c473, 'playerPadMesh', 'playerTrimMesh', 'playerRimRing'],
      [WILD_POS, 0x76c473, 'wildPadMesh', 'wildTrimMesh', 'wildRimRing'],
    ]) {
      const trimGeo = new THREE.CylinderGeometry(1.52, 1.56, 0.03, 32);
      const trimMat = new THREE.MeshLambertMaterial({
        color: 0xfef9c3,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(pos.x, ARENA_ORIGIN.y + 0.005, pos.z);
      trim.scale.set(1.22, 1, 0.86);
      trim.rotation.y = -Math.PI / 4;
      trim.receiveShadow = true;
      this[trimKey] = trim;
      this.group.add(trim);

      const padGeo = new THREE.CylinderGeometry(1.34, 1.38, 0.04, 32);
      const padMat = new THREE.MeshLambertMaterial({
        color: col,
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(pos.x, ARENA_ORIGIN.y + 0.015, pos.z);
      pad.scale.set(1.22, 1, 0.86);
      pad.rotation.y = -Math.PI / 4;
      pad.receiveShadow = true;
      this[padKey] = pad;
      this.group.add(pad);

      const rimGeo = new THREE.TorusGeometry(1.56, 0.028, 4, 16);
      rimGeo.rotateX(Math.PI / 2);
      const rimMat = new THREE.MeshLambertMaterial({
        color: 0xa3e635,
        emissive: 0xa3e635,
        emissiveIntensity: 0.35,
        flatShading: true,
        transparent: true,
        opacity: 0.65,
      });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(pos.x, ARENA_ORIGIN.y + 0.026, pos.z);
      rim.scale.set(1.22, 1, 0.86);
      rim.rotation.y = -Math.PI / 4;
      this[rimKey] = rim;
      this.group.add(rim);
    }

    // Crisp low-poly faceted diamond atmospheric motes (24 instanced octahedra)
    const moteCount = 24;
    this._moteSeeds = new Array(moteCount);
    const moteGeo = new THREE.OctahedronGeometry(0.048, 0);
    const moteMat = new THREE.MeshLambertMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.4,
      flatShading: true,
      transparent: true,
      opacity: 0.78,
    });
    this.arenaMotes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.arenaMotes.frustumCulled = false;
    this.arenaMotes.castShadow = false;
    this.arenaMotes.receiveShadow = false;
    for (let i = 0; i < moteCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.6 + Math.random() * 8.2;
      const x = ARENA_ORIGIN.x + Math.cos(angle) * radius;
      const y = ARENA_ORIGIN.y + 0.35 + Math.random() * 4.6;
      const z = ARENA_ORIGIN.z + Math.sin(angle) * radius;
      const scale = 0.75 + Math.random() * 0.55;
      const rotSpeedX = (Math.random() - 0.5) * 1.4;
      const rotSpeedY = (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 1.1);
      this._moteSeeds[i] = {
        baseX: x,
        baseZ: z,
        yOffset: y - ARENA_ORIGIN.y,
        speed: 0.14 + Math.random() * 0.24,
        drift: 0.12 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
        scale,
        rotSpeedX,
        rotSpeedY,
      };
      this._moteDummy.position.set(x, y, z);
      this._moteDummy.rotation.set(i * 0.4, i * 0.7, 0);
      this._moteDummy.scale.setScalar(scale);
      this._moteDummy.updateMatrix();
      this.arenaMotes.setMatrixAt(i, this._moteDummy.matrix);
    }
    this.arenaMotes.instanceMatrix.needsUpdate = true;
    this.group.add(this.arenaMotes);

    this._resolveSceneLights();
    this.arenaEnv = new BattleArenaEnvironment(this.group, ARENA_ORIGIN, PLAYER_POS, WILD_POS);
  }

  _resolveSceneLights() {
    if ((!this._sceneHemi || !this._sceneSun) && this.scene) {
      this.scene.traverse((obj) => {
        if (!this._sceneHemi && obj.isHemisphereLight) this._sceneHemi = obj;
        if (!this._sceneSun && obj.isDirectionalLight) this._sceneSun = obj;
      });
    }
  }

  prewarm(renderer, camera) {
    if (!renderer || !camera || !this.scene) return;
    for (const biome of ['lab', 'meadow', 'forest', 'cave', 'gym', 'water', 'ember', 'frost', 'summit']) {
      this.arenaEnv?.getGroundTexture?.(biome);
    }
    this.battleVfx?.prewarm?.();
    const prevVis = this.group.visible;
    const prevTheme = this.arenaEnv?.activeBiome || 'meadow';
    this._applyBiomeTheme('meadow');
    this.group.visible = true;
    this.battleVfx?.setPrewarmVisible?.(true);
    renderer.compile(this.scene, camera);
    this.battleVfx?.setPrewarmVisible?.(false);
    this.group.visible = prevVis;
    this._applyBiomeTheme(prevTheme);
    if (!this.active) {
      if (this._savedLights) {
        if (this._sceneHemi) {
          this._sceneHemi.color.setHex(this._savedLights.hemiSky);
          this._sceneHemi.groundColor.setHex(this._savedLights.hemiGround);
          this._sceneHemi.intensity = this._savedLights.hemiInt;
        }
        if (this._sceneSun) {
          this._sceneSun.color.setHex(this._savedLights.sunColor);
          this._sceneSun.intensity = this._savedLights.sunInt;
        }
        this._savedLights = null;
      }
      if (this.scene?.fog && this._savedFog) {
        this.scene.fog.color.setHex(this._savedFog.color);
        if ('density' in this.scene.fog) this.scene.fog.density = this._savedFog.density;
        this._savedFog = null;
      }
    }
  }

  _applyBiomeTheme(biome) {
    const pal = BIOME_ARENA_COLORS[biome] || BIOME_ARENA_COLORS.meadow;
    const groundTex = this.arenaEnv?.setBiome(biome) || null;
    if (this.skyMesh?.material?.uniforms) {
      const u = this.skyMesh.material.uniforms;
      u.uZenith.value.setHex(pal.zenith ?? 0x2d6cdf);
      u.uMid.value.setHex(pal.mid ?? 0x67b3ef);
      u.uHorizon.value.setHex(pal.horizon ?? 0xaad6f5);
    }
    if (this.groundMesh?.material) {
      const hadMap = Boolean(this.groundMesh.material.map);
      this.groundMesh.material.map = groundTex;
      this.groundMesh.material.color.setHex(groundTex ? 0xffffff : pal.ground);
      if (hadMap !== Boolean(groundTex)) {
        this.groundMesh.material.needsUpdate = true;
      }
    }
    if (this.playerPadMesh?.material) {
      this.playerPadMesh.material.color.setHex(pal.playerPad);
    }
    if (this.wildPadMesh?.material) {
      this.wildPadMesh.material.color.setHex(pal.wildPad);
    }
    if (this.playerTrimMesh?.material) {
      this.playerTrimMesh.material.color.setHex(pal.padTrim ?? 0xfef9c3);
    }
    if (this.wildTrimMesh?.material) {
      this.wildTrimMesh.material.color.setHex(pal.padTrim ?? 0xfef9c3);
    }
    if (this.playerRimRing?.material) {
      const rimHex = pal.rim ?? pal.padTrim ?? 0xa3e635;
      this.playerRimRing.material.color.setHex(rimHex);
      this.playerRimRing.material.emissive.setHex(rimHex);
    }
    if (this.wildRimRing?.material) {
      const rimHex = pal.rim ?? pal.padTrim ?? 0xa3e635;
      this.wildRimRing.material.color.setHex(rimHex);
      this.wildRimRing.material.emissive.setHex(rimHex);
    }
    if (this.arenaMotes?.material) {
      const moteHex = pal.mote ?? 0xfef08a;
      this.arenaMotes.material.color.setHex(moteHex);
      this.arenaMotes.material.emissive.setHex(moteHex);
    }

    this._resolveSceneLights();
    if (!this._savedLights) {
      this._savedLights = {
        hemiSky: this._sceneHemi?.color?.getHex?.() ?? 0xf0f9ff,
        hemiGround: this._sceneHemi?.groundColor?.getHex?.() ?? 0x3b6e38,
        hemiInt: this._sceneHemi?.intensity ?? 1.08,
        sunColor: this._sceneSun?.color?.getHex?.() ?? 0xfff5db,
        sunInt: this._sceneSun?.intensity ?? 1.55,
      };
    }

    this._baseFillColor.setHex(pal.fillSky ?? 0xdbeafe);
    this._baseFillIntensity = pal.fillInt ?? 0.82;
    this._baseKeyIntensity = pal.keyInt ?? 1.18;
    if (this._sceneHemi) {
      this._sceneHemi.color.copy(this._baseFillColor);
      this._sceneHemi.groundColor.setHex(pal.fillGround ?? 0x3b4d70);
      this._sceneHemi.intensity = this._baseFillIntensity;
    }
    if (this._sceneSun) {
      this._sceneSun.color.setHex(pal.keyColor ?? 0xfff1d6);
      this._sceneSun.intensity = this._baseKeyIntensity;
    }

    if (this.scene?.fog) {
      if (!this._savedFog) {
        this._savedFog = {
          color: this.scene.fog.color.getHex(),
          density: this.scene.fog.density ?? 0.0085,
        };
      }
      if (pal.fogColor !== undefined) this.scene.fog.color.setHex(pal.fogColor);
      if (pal.fogDensity !== undefined && 'density' in this.scene.fog) {
        this.scene.fog.density = pal.fogDensity;
      }
    }
  }

  _applyArenaBiome(biome) {
    this._applyBiomeTheme(biome);
  }

  setOptions(options = {}) {
    if (!options || typeof options !== 'object') return;
    this.options = {
      ...this.options,
      ...options,
    };
  }

  _textSpeedMult() {
    return getTextSpeedConfig(this.options?.textSpeed || 'mid').holdMult;
  }

  _wait(ms, isAnim = false) {
    const animOff = this.options?.battleAnims === false;
    const cfg = getTextSpeedConfig(this.options?.textSpeed || 'mid');
    const scaled = isAnim
      ? animOff
        ? Math.min(ms, Math.max(20, Math.round(ms * 0.22)))
        : Math.round(ms * cfg.animMult)
      : Math.round(ms * this._textSpeedMult());
    return new Promise((r) => setTimeout(r, scaled));
  }

  _clearActiveMsgWait() {
    const w = this._activeMsgWait;
    if (!w) return;
    this._activeMsgWait = null;
    if (w.timer) {
      clearTimeout(w.timer);
      w.timer = null;
    }
    w.resolve?.();
  }

  advanceDialogue(mode = 'advance') {
    const w = this._activeMsgWait;
    if (!w) return false;
    const elapsed = Date.now() - w.startAt;
    if (mode === 'finishText') {
      w.textFinished = true;
      if (w.timer) {
        clearTimeout(w.timer);
        w.timer = null;
      }
      if (w.waitForInput) {
        return true;
      }
      const remaining = Math.max(180, Math.min(w.totalMs - elapsed, Math.round(w.holdMs * 0.65)));
      w.timer = setTimeout(() => {
        if (this._activeMsgWait === w) {
          this._activeMsgWait = null;
        }
        w.timer = null;
        w.resolve();
      }, remaining);
      return true;
    }
    const minWait = w.waitForInput ? Math.max(180, Number(w.minWaitMs) || 0) : 120;
    if (elapsed < minWait) return false;
    this._activeMsgWait = null;
    if (w.timer) {
      clearTimeout(w.timer);
      w.timer = null;
    }
    w.resolve();
    return true;
  }

  _waitMessage(typeMs, holdMs, { waitForInput = false, minWaitMs = 0 } = {}) {
    this._clearActiveMsgWait();
    const totalMs = Math.max(120, Math.round((Number(typeMs) || 0) + (Number(holdMs) || 0)));
    return new Promise((resolve) => {
      const waitObj = {
        startAt: Date.now(),
        holdMs: Math.max(0, Number(holdMs) || 0),
        totalMs,
        waitForInput: Boolean(waitForInput),
        minWaitMs: Math.max(0, Number(minWaitMs) || 0),
        textFinished: false,
        timer: null,
        resolve,
      };
      this._activeMsgWait = waitObj;
      if (!waitObj.waitForInput) {
        waitObj.timer = setTimeout(() => {
          if (this._activeMsgWait === waitObj) {
            this._activeMsgWait = null;
          }
          waitObj.timer = null;
          resolve();
        }, totalMs);
      }
    });
  }

  async _say(text, holdMs = 850, extra = {}) {
    if (!this.active) return;
    const { waitForInput = false, minWaitMs = 0, ...uiExtra } = extra || {};
    this._emitUI(text, { ...uiExtra, awaitingInput: Boolean(waitForInput) });
    const speed = this.options?.textSpeed || 'mid';
    const typeMs = calcTypewriterMs(text, speed);
    const scaledHold = Math.round(holdMs * this._textSpeedMult());
    await this._waitMessage(typeMs, scaledHold, { waitForInput, minWaitMs });
  }

  async _waitHpDrain(hpDelta, maxHp, settleMs = 200) {
    if (!this.active) return;
    const speed = this.options?.textSpeed || 'mid';
    const drainMs = calcHpDrainMs(hpDelta, maxHp, speed);
    if (drainMs <= 0) return;
    await this._waitRealMs(drainMs);
    if (!this.active) return;
    if (settleMs > 0) {
      await this._wait(settleMs);
    }
  }

  async _waitTurnBeat(ms = 380) {
    if (!this.active || ms <= 0) return;
    await this._wait(ms);
  }

  _formatDialogueText(text) {
    const safePlayer = this.playerName || 'Joe';
    const safeRival = this.rivalName || 'EVIL JOE';
    return String(text ?? '')
      .replace(/\{PLAYER\}/gi, safePlayer)
      .replace(/\{RIVAL\}/gi, safeRival)
      .replace(/\bVance\b/g, safeRival);
  }

  _formatTrainerDisplay(trainer) {
    if (!trainer) return null;
    if (typeof trainersMod.formatTrainerName === 'function') {
      return trainersMod.formatTrainerName(trainer, this.rivalName);
    }
    let name = trainer.name || 'Trainer';
    if (
      (trainer.id === 'rival_1' ||
        trainer.id === 'rival_2' ||
        String(trainer.id || '').startsWith('rival') ||
        trainer.id === 'champion_rival' ||
        trainer.partyByRivalStarter ||
        trainer.usesRivalStarter ||
        trainer.usesRivalEvolvedStarter) &&
      this.rivalName
    ) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    return name;
  }

  respondShiftPrompt(partyIdx = null) {
    if (!this._shiftResolve) return;
    const resolve = this._shiftResolve;
    this._shiftResolve = null;
    resolve(typeof partyIdx === 'number' ? partyIdx : null);
  }

  _promptShiftSwitch(shiftPrompt) {
    return new Promise((resolve) => {
      this._shiftResolve = resolve;
      this._emitUI(
        shiftPrompt.forced
          ? 'Choose the next Copollamon!'
          : `${shiftPrompt.trainerName} is about to send out ${shiftPrompt.nextSpeciesName}! Will you switch Copollamons?`,
        { shiftPrompt }
      );
    });
  }

  async startBattle({
    mode = 'wild',
    party,
    wildSpeciesId,
    wildLevel,
    trainer = null,
    biome = 'meadow',
    options = null,
    playerName = null,
    rivalName = null,
    rivalStarterId = null,
    starterId = null,
    joedexCaught = null,
    badgeCount = 0,
    badges = [],
    skipIntro = false,
    unidentifiedGhost = false,
    staticId = null,
    onStateUpdate,
  }) {
    if (options) this.setOptions(options);
    if (typeof playerName === 'string' && playerName.trim()) this.playerName = playerName.trim();
    if (typeof rivalName === 'string' && rivalName.trim()) this.rivalName = rivalName.trim();
    this.rivalStarterId = rivalStarterId || null;
    this.unidentifiedGhost = Boolean(unidentifiedGhost);
    if (this._shiftResolve) this.respondShiftPrompt(null);

    this.onStateUpdate = onStateUpdate;
    this.party = party || [];
    this.mode = trainer ? 'trainer' : mode;
    this.trainer = trainer;
    this.trainerDisplayName = trainer ? this._formatTrainerDisplay(trainer) : null;
    this.enemyTeam = [];
    this.enemyIndex = 0;
    this.evolutionsPending = [];
    this.pendingMoveLearns = [];
    this.escapeAttempts = 0;
    this.joedexCaught = joedexCaught;

    const badgeArr = Array.isArray(badges)
      ? badges
      : badges instanceof Set
      ? [...badges]
      : [];
    this.badgeCount = Math.max(0, Number(badgeCount) || badgeArr.length || 0);
    // Obedience caps only apply when the caller actually supplied a badge collection.
    this.playerBadges =
      Array.isArray(badges) || badges instanceof Set ? new Set(badgeArr) : null;
    if (badgeArr.length > 0) {
      this.badges = new Set(badgeArr);
    } else {
      this.badges = new Set(GEN1_BADGE_ORDER.slice(0, Math.min(8, this.badgeCount)));
    }

    this.payDayCoins = 0;
    this.participants = new Set();
    this.enemyUsedItemCount = 0;
    this.turnCount = 0;
    this.battleMeta = { staticId: staticId || null };
    this._plannedEnemyMove = null;
    this.playerVolatiles = createEmptyVolatiles();
    this.enemyVolatiles = createEmptyVolatiles();
    this.active = true;
    this.busy = false;
    this.group.visible = true;

    this._clearModels();
    const arenaBiome =
      biome === 'lab' || trainer?.isLabBattle
        ? 'lab'
        : biome === 'gym' || (trainer?.isGymLeader && !trainer?.isChampion)
        ? 'gym'
        : trainer?.isChampion
        ? 'summit'
        : biome || (this.mode === 'legendary' ? 'summit' : 'meadow');
    this._applyBiomeTheme(arenaBiome);

    for (const c of this.party) resetStages(c);

    let activeIdx = this.party.findIndex((c) => c.hp > 0);
    if (activeIdx < 0) activeIdx = 0;
    this.playerCreature = this.party[activeIdx];
    if (this.playerCreature) {
      this.participants.add(this.playerCreature.uid || this.playerCreature.speciesId);
    }

    if (this.mode === 'trainer' && trainer) {
      let defs = [...(trainer.party || trainer.team || [])];
      if (trainer.partyByRivalStarter || trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) {
        const counterFallback = { pyrojoe: 'aquajoe', bulbajoe: 'pyrojoe', aquajoe: 'bulbajoe' };
        const evolvedFallback = { pyrojoe: 'blazojoe', bulbajoe: 'florajoe', aquajoe: 'hydrojoe' };
        const baseFromEvolved = {
          blazojoe: 'pyrojoe',
          charmeleonjoe: 'pyrojoe',
          florajoe: 'bulbajoe',
          ivysaurjoe: 'bulbajoe',
          hydrojoe: 'aquajoe',
          wartortlejoe: 'aquajoe',
        };
        const resolveCounter = (id) =>
          typeof trainersMod.getCounterStarter === 'function'
            ? trainersMod.getCounterStarter(id)
            : counterFallback[id] || 'aquajoe';
        const resolveEvolved = (id) =>
          typeof trainersMod.getEvolvedStarter === 'function'
            ? trainersMod.getEvolvedStarter(id)
            : evolvedFallback[id] || SPECIES[id]?.evolvesTo?.speciesId || id;

        let resolvedRivalBase = rivalStarterId;
        if (!resolvedRivalBase || !SPECIES[resolvedRivalBase]) {
          let pStarter = starterId;
          if (!pStarter) {
            const foundStarter = this.party.find((c) =>
              [
                'pyrojoe',
                'bulbajoe',
                'aquajoe',
                'charmeleonjoe',
                'ivysaurjoe',
                'wartortlejoe',
                'blazojoe',
                'florajoe',
                'hydrojoe',
              ].includes(c.speciesId)
            );
            if (foundStarter) {
              pStarter = baseFromEvolved[foundStarter.speciesId] || foundStarter.speciesId;
            }
          }
          resolvedRivalBase = resolveCounter(pStarter || 'pyrojoe');
        } else if (baseFromEvolved[resolvedRivalBase]) {
          resolvedRivalBase = baseFromEvolved[resolvedRivalBase];
        }

        if (trainer.partyByRivalStarter && Array.isArray(trainer.partyByRivalStarter[resolvedRivalBase])) {
          defs = trainer.partyByRivalStarter[resolvedRivalBase].map((d) => ({ ...d }));
        } else if (trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) {
          const rivalAceId = trainer.usesRivalEvolvedStarter
            ? resolveEvolved(resolvedRivalBase)
            : resolvedRivalBase;

          if (rivalAceId && SPECIES[rivalAceId]) {
            const starterAll = new Set([
              'pyrojoe',
              'bulbajoe',
              'aquajoe',
              'blazojoe',
              'florajoe',
              'hydrojoe',
            ]);
            const placeholderIdx = defs.findIndex((d) => starterAll.has(d.speciesId));
            const aceLevel =
              trainer.rivalStarterLevel ??
              (defs.length > 0
                ? Math.max(...defs.map((d) => d.level || 6))
                : trainer.usesRivalEvolvedStarter
                ? 13
                : 6);
            if (placeholderIdx >= 0) {
              defs[placeholderIdx] = { ...defs[placeholderIdx], speciesId: rivalAceId };
            } else {
              defs.push({ speciesId: rivalAceId, level: aceLevel });
            }
          }
        }
      }

      this.enemyTeam = defs.map((d) => createCreatureInstance(d.speciesId, d.level));
      this.wildCreature = this.enemyTeam[0];

      this.trainerNpcModel = await instantiateModel(
        trainer.modelUrl || '/models/npcs/trainer_scout.glb',
        { targetHeight: 1.65, fallbackColor: 0xf43f5e }
      );
      this.trainerNpcModel.root.position.copy(TRAINER_NPC_POS);
      faceTargetYaw(this.trainerNpcModel.root, TRAINER_NPC_POS, PLAYER_POS);
      this.trainerNpcModel.root.scale.setScalar(1);
      this.trainerNpcModel.root.visible = true;
      this.trainerNpcModel.play('Challenge', { loop: THREE.LoopOnce });
      this.group.add(this.trainerNpcModel.root);
    } else {
      this.wildCreature = createCreatureInstance(wildSpeciesId, wildLevel);
      if (this.unidentifiedGhost) {
        this.wildCreature.nickname = 'GHOST';
      }
    }

    await Promise.all([
      this._spawnPlayerModel(this.playerCreature.speciesId),
      this._spawnWildModel(this.wildCreature.speciesId),
      this.battleVfx?.ensureReady
        ? Promise.race([
            this.battleVfx.ensureReady(),
            new Promise((resolve) => setTimeout(resolve, 600)),
          ])
        : Promise.resolve(),
    ]);

    if (this.unidentifiedGhost && this.wildModel?.root) {
      this.wildModel.root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = mats.map((m) => {
          const cm = m.clone();
          if (cm.color?.setHex) cm.color.setHex(0x1e1b4b);
          if (cm.emissive?.setHex) {
            cm.emissive.setHex(0x4c1d95);
            cm.emissiveIntensity = 0.7;
          }
          cm.transparent = true;
          cm.opacity = 0.72;
          return cm;
        });
        obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
      });
    }

    // Warm remaining party/enemy bench GLBs and Joeball in background so switches/throws never hitch
    for (const c of this.party.slice(1)) {
      const u = c?.speciesId && SPECIES[c.speciesId]?.modelUrl;
      if (u) preloadModel(u);
    }
    if (this.mode === 'trainer') {
      for (const c of this.enemyTeam.slice(1)) {
        const u = c?.speciesId && SPECIES[c.speciesId]?.modelUrl;
        if (u) preloadModel(u);
      }
    } else {
      preloadModel('/models/joeball.glb');
      for (const ballId of ['joeball', 'great_joeball', 'ultra_joeball', 'master_joeball', 'safari_joeball']) {
        const ballUrl = getItemModelUrl(ballId);
        if (ballUrl) preloadModel(ballUrl);
      }
    }

    this._setHeroCamera();
    this.camCurrentPos.copy(this.camTargetPos);
    this.camera.position.copy(this.camCurrentPos);
    this.camCurrentLook.copy(this.camTargetLook);
    this.camera.lookAt(this.camCurrentLook);
    this._camShake = null;
    this._camPulse = null;
    this._skillCamAccent = 0;
    this._lightPulse = null;
    if (this.camera.fov !== this._baseFov) {
      this.camera.fov = this._baseFov;
      this.camera.updateProjectionMatrix();
    }
    const animOff = this.options?.battleAnims === false;
    this.battleVfx?.clear?.();
    this._syncPersistentEffects();

    const wildLabel = getDisplayName(this.wildCreature);
    if (this.mode === 'trainer') {
      if (this.playerModel?.root) this.playerModel.root.visible = false;
      if (this.wildModel?.root) this.wildModel.root.visible = false;
      this.busy = true;
      this._playTrainerIntroSequence(wildLabel);
    } else if (this.mode === 'demo') {
      if (this.playerModel?.root) this.playerModel.root.visible = false;
      this.busy = true;
      this._playOldManDemoSequence();
    } else if (!skipIntro) {
      if (this.playerModel?.root) this.playerModel.root.visible = false;
      this.busy = true;
      this._playWildIntroSequence(wildLabel);
    } else {
      audio.playCry?.(this.wildCreature.speciesId);
      const isLegendary =
        this.mode === 'legendary' || Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary);
      this.battleVfx?.playSendOut(
        _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
        this.wildCreature.type,
        { isLegendary, animOff }
      );
      const openMsg =
        this.mode === 'legendary'
          ? `A wild ${wildLabel} appeared!`
          : this.mode === 'static'
          ? `${wildLabel} attacked!`
          : `A wild ${wildLabel} appeared!`;
      this._emitUI(openMsg);
    }
  }

  async _playWildIntroSequence(wildLabel) {
    const animOff = this.options?.battleAnims === false;
    audio.playCry?.(this.wildCreature.speciesId);
    const isLegendary =
      this.mode === 'legendary' || Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary);
    this.wildModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary, animOff }
    );
    const openMsg =
      this.mode === 'legendary'
        ? `A wild ${wildLabel} appeared!`
        : this.mode === 'static'
        ? `${wildLabel} attacked!`
        : `A wild ${wildLabel} appeared!`;
    await this._say(openMsg, 0, { waitForInput: true, minWaitMs: 420 });
    if (!this.active || this.mode === 'trainer') return;

    if (this.playerModel?.root) this.playerModel.root.visible = true;
    this.playerModel?.triggerJuice?.('sendout');
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.7, PLAYER_POS.z),
      this.playerCreature.type,
      { isLegendary: Boolean(SPECIES[this.playerCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.playerCreature.speciesId);
    await this._say(`Go! ${getDisplayName(this.playerCreature)}!`, 850);
    if (!this.active) return;

    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  }

  async _playTrainerIntroSequence(wildLabel) {
    await this._say(`${this.trainerDisplayName} wants to fight!`, 0, { waitForInput: true, minWaitMs: 420 });
    if (!this.active || this.mode !== 'trainer') return;
    const animOff = this.options?.battleAnims === false;

    if (this.wildModel?.root) this.wildModel.root.visible = true;
    this.wildModel?.triggerJuice?.('sendout');
    this.trainerNpcModel?.play?.('Challenge', { loop: THREE.LoopOnce });
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary: Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.wildCreature.speciesId);
    await this._say(`${this.trainerDisplayName} sent out ${wildLabel}!`, 1050);
    if (!this.active) return;

    if (this.playerModel?.root) this.playerModel.root.visible = true;
    this.playerModel?.triggerJuice?.('sendout');
    audio.playBallPoof?.();
    this.battleVfx?.playSendOut(
      _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.7, PLAYER_POS.z),
      this.playerCreature.type,
      { isLegendary: Boolean(SPECIES[this.playerCreature.speciesId]?.isLegendary), animOff }
    );
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return;
    audio.playCry?.(this.playerCreature.speciesId);
    await this._say(`Go! ${getDisplayName(this.playerCreature)}!`, 900);
    if (!this.active) return;

    this.trainerNpcModel?.play?.('Idle');
    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  }

  async _playOldManDemoSequence() {
    const animOff = this.options?.battleAnims === false;
    audio.playCry?.(this.wildCreature.speciesId);
    this.wildModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary: false, animOff }
    );
    await this._say(`A wild ${getDisplayName(this.wildCreature)} appeared!`, 0, {
      waitForInput: true,
      minWaitMs: 420,
    });
    if (!this.active) return;
    await this._say('Old Man: Watch closely! Toss a Joeball!', 900);
    if (!this.active) return;
    this.busy = false;
    await this.throwJoeball('joeball', { demoGuaranteed: true });
  }

  setActive(val) {
    this.active = val;
    this.group.visible = val;
    if (!val) {
      this.unidentifiedGhost = false;
      this._clearActiveMsgWait();
      audio.setLowHpAlarm?.(false);
      if (this._shiftResolve) this.respondShiftPrompt(null);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
      this.battleVfx?.clear?.();
      this._camShake = null;
      this._camPulse = null;
      this._skillCamAccent = 0;
      this._lightPulse = null;
      if (this._savedLights) {
        if (this._sceneHemi) {
          this._sceneHemi.color.setHex(this._savedLights.hemiSky);
          this._sceneHemi.groundColor.setHex(this._savedLights.hemiGround);
          this._sceneHemi.intensity = this._savedLights.hemiInt;
        }
        if (this._sceneSun) {
          this._sceneSun.color.setHex(this._savedLights.sunColor);
          this._sceneSun.intensity = this._savedLights.sunInt;
        }
        this._savedLights = null;
      }
      if (this.scene?.fog && this._savedFog) {
        this.scene.fog.color.setHex(this._savedFog.color);
        if ('density' in this.scene.fog) this.scene.fog.density = this._savedFog.density;
        this._savedFog = null;
      }
      if (this.camera && this.camera.fov !== this._baseFov) {
        this.camera.fov = this._baseFov;
        this.camera.updateProjectionMatrix();
      }
      this._clearModels();
    } else {
      this._syncLowHpAlarm();
    }
  }

  _clearActiveItemProp() {
    this._itemPropToken = (this._itemPropToken || 0) + 1;
    if (this.activeItemProp) {
      this.group.remove(this.activeItemProp.root);
      this.activeItemProp.dispose?.();
      this.activeItemProp = null;
    }
    this._itemPropAnim = null;
  }

  _playBattleItemPop(itemId, targetPos) {
    const modelUrl = getItemModelUrl(itemId);
    if (!modelUrl || !this.active) return;
    this._clearActiveItemProp();
    const token = this._itemPropToken;
    const baseX = targetPos?.x ?? PLAYER_POS.x;
    const baseY = (targetPos?.y ?? PLAYER_POS.y) + 0.95;
    const baseZ = (targetPos?.z ?? PLAYER_POS.z) + 0.45;
    instantiateModel(modelUrl, { targetHeight: 0.45 })
      .then((inst) => {
        if (!inst) return;
        if (!this.active || token !== this._itemPropToken) {
          inst.dispose?.();
          return;
        }
        inst.root.position.set(baseX, baseY, baseZ);
        inst.root.scale.setScalar(0.85);
        this.group.add(inst.root);
        this.activeItemProp = inst;
        this._itemPropAnim = {
          elapsed: 0,
          duration: 0.65,
          baseY,
        };
      })
      .catch(() => {});
  }

  _clearModels() {
    // Invalidate in-flight creature spawns so their results get disposed instead of attached.
    this._playerSpawnToken = (this._playerSpawnToken || 0) + 1;
    this._wildSpawnToken = (this._wildSpawnToken || 0) + 1;
    for (const m of [this.playerModel, this.wildModel, this.trainerNpcModel, this.joeballModel]) {
      if (m) {
        this.group.remove(m.root);
        m.dispose?.();
      }
    }
    this.playerModel = null;
    this.wildModel = null;
    this.trainerNpcModel = null;
    this.joeballModel = null;
    this._clearActiveItemProp();
  }

  async _spawnPlayerModel(speciesId) {
    const token = (this._playerSpawnToken = (this._playerSpawnToken || 0) + 1);
    if (this.playerModel) {
      this.group.remove(this.playerModel.root);
      this.playerModel.dispose?.();
    }
    const sp = SPECIES[speciesId];
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: (sp.targetHeight || 1.0) * 1.12,
      combatMode: true,
    });
    if (token !== this._playerSpawnToken) {
      // Superseded by a newer spawn or battle teardown: release the instance (and its ref-count).
      inst?.dispose?.();
      return;
    }
    this.playerModel = inst;
    this.playerModel.root.position.copy(PLAYER_POS);
    faceTargetYaw(this.playerModel.root, PLAYER_POS, WILD_POS);
    this.playerModel.root.scale.setScalar(1);
    this.playerModel.root.visible = true;
    this.playerModel.play('Idle', { timeScale: 1.25 });
    this.playerModel.triggerJuice?.('sendout');
    this.group.add(this.playerModel.root);
  }

  async _spawnWildModel(speciesId) {
    const token = (this._wildSpawnToken = (this._wildSpawnToken || 0) + 1);
    if (this.wildModel) {
      this.group.remove(this.wildModel.root);
      this.wildModel.dispose?.();
    }
    const sp = SPECIES[speciesId];
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: (sp.targetHeight || 1.0) * 1.18,
      combatMode: true,
    });
    if (token !== this._wildSpawnToken) {
      inst?.dispose?.();
      return;
    }
    this.wildModel = inst;
    this.wildModel.root.position.copy(WILD_POS);
    faceTargetYaw(this.wildModel.root, WILD_POS, PLAYER_POS);
    this.wildModel.root.scale.setScalar(1);
    this.wildModel.root.visible = true;
    this.wildModel.play('Idle', { timeScale: 1.25 });
    this.wildModel.triggerJuice?.('sendout');
    this.group.add(this.wildModel.root);
  }

  _setHeroCamera() {
    const pSp = this.playerCreature ? SPECIES[this.playerCreature.speciesId] : null;
    const wSp = this.wildCreature ? SPECIES[this.wildCreature.speciesId] : null;
    const playerTargetH = (pSp?.targetHeight || 1.0) * 1.12;
    const wildTargetH = (wSp?.targetHeight || 1.0) * 1.18;
    const maxH = Math.max(playerTargetH, wildTargetH);
    const giantExtra = maxH > 1.65 ? maxH - 1.65 : 0;
    this.camTargetPos.set(-2.45, ARENA_ORIGIN.y + 2.35 + giantExtra * 0.25, 6.65 + giantExtra * 1.15);
    this.camTargetLook.set(0.15, ARENA_ORIGIN.y + 0.58 + giantExtra * 0.32, -0.45);
  }

  addCameraShake(intensity = 0.15, duration = 0.25) {
    if (!this.active) return;
    const prevRem = this._camShake ? this._camShake.intensity * Math.max(0, 1 - this._camShake.elapsed / this._camShake.duration) : 0;
    this._camShake = {
      intensity: Math.max(prevRem, Number(intensity) || 0.15),
      duration: Math.max(0.05, Number(duration) || 0.25),
      elapsed: 0,
    };
  }

  triggerCameraPulse(zoomDelta = -3.0, duration = 0.26) {
    if (!this.active) return;
    this._camPulse = {
      zoomDelta: Number(zoomDelta) || -3.0,
      duration: Math.max(0.08, Number(duration) || 0.26),
      elapsed: 0,
    };
  }

  /** Trigger a brief temporary additive FOV zoom punch for ultimate windups or heavy impacts. */
  _triggerSkillCameraAccent(move, phase = 'windup', animOff = false) {
    if (!this.active || animOff || !move) return;
    const strip = (s) =>
      String(s || '')
        .toLowerCase()
        .replace(/^tm\d*_?/i, '')
        .replace(/[^a-z0-9]/g, '');
    const key = strip(move.name || move.id);
    const idKey = strip(move.id);

    if (phase === 'windup' && (ULTIMATE_WINDUP_CAM_MOVES.has(key) || ULTIMATE_WINDUP_CAM_MOVES.has(idKey))) {
      this._skillCamAccent = Math.min(this._skillCamAccent, -3.5);
    } else if (phase === 'impact' && (HEAVY_IMPACT_CAM_MOVES.has(key) || HEAVY_IMPACT_CAM_MOVES.has(idKey))) {
      this._skillCamAccent = Math.min(this._skillCamAccent, -2.5);
    }
  }

  /** Play defender hit reaction without letting the generic Hit clip fight specialized hit juices. */
  _playDefHitReaction(defModel, hitJuice, allowHitClip = true) {
    if (!defModel) return;
    const resolved = hitJuice || 'hit';
    const useHitClip = allowHitClip && DIRECT_PHYSICAL_HIT_JUICES.has(resolved);
    if (useHitClip) {
      defModel.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
    } else {
      defModel.play?.('Idle', { keepJuice: true });
    }
    defModel.triggerJuice?.(resolved);
  }

  /** Resolve live world-space spawn origin from attacker's anatomical anchor bone, keeping contact spawns ahead of root. */
  _resolveMoveFromPos(atkModel, anchorKind = 'mouth', atkBasePos = null, toPos = null, minForward = 0) {
    const resolvedAnchor = anchorKind || 'mouth';
    const rawPos = atkModel?.getAnchorWorldPos?.(resolvedAnchor, toPos);
    const pos = this._moveFromPos;
    if (!rawPos || !Number.isFinite(rawPos.x) || !Number.isFinite(rawPos.y) || !Number.isFinite(rawPos.z)) {
      const base = atkModel?.root?.position || atkBasePos || PLAYER_POS;
      pos.copy(base);
      pos.y += resolvedAnchor === 'ground' ? 0.02 : 0.75;
    } else {
      pos.copy(rawPos);
    }

    if (minForward > 0 && toPos) {
      const rootPos = atkModel?.root?.position || atkBasePos;
      if (rootPos) {
        const horiz = _tmpVecA.set(toPos.x - rootPos.x, 0, toPos.z - rootPos.z);
        const horizLen = horiz.length();
        if (horizLen > 1e-4) {
          horiz.divideScalar(horizLen);
          const proj = (pos.x - rootPos.x) * horiz.x + (pos.z - rootPos.z) * horiz.z;
          if (proj < minForward) {
            const push = minForward - proj;
            pos.x += horiz.x * push;
            pos.z += horiz.z * push;
          }
        }
      }
    }
    return pos;
  }

  pulseArenaLight(colorHex = 0xffffff, dipAmount = 0.45, duration = 0.35) {
    if (!this.active) return;
    this._pulseColor.set(colorHex ?? 0xffffff);
    this._lightPulseState.dipAmount = Math.max(0, Math.min(0.85, Number(dipAmount) ?? 0.45));
    this._lightPulseState.duration = Math.max(0.08, Number(duration) || 0.35);
    this._lightPulseState.elapsed = 0;
    this._lightPulse = this._lightPulseState;
  }

  _isContactMove(move) {
    if (!move || move.category !== 'physical') return false;
    const key = `${move.id || ''} ${move.name || ''} ${move.vfx || ''}`;
    return !/rock|throw|beam|stone|slide|quake|fissure|explode|selfdestruct|explosion|barrage|seed|pin|spike|egg|sand|mud|sludge|bone/i.test(
      key
    );
  }

  _waitRealMs(ms) {
    const safeMs = Math.max(0, Number(ms) || 0);
    if (safeMs <= 0) return Promise.resolve();
    return new Promise((r) => setTimeout(r, safeMs));
  }

  async _animateContactLunge(atkModel, fromBasePos, toBasePos, animOff, phase = 'forward') {
    if (!atkModel?.root || !fromBasePos || !toBasePos) return;
    const totalMs = animOff ? 40 : phase === 'forward' ? 115 : 135;
    const steps = animOff ? 3 : 8;
    const stepMs = Math.max(10, Math.round(totalMs / steps));
    const startPos = this._lungeStartPos.copy(atkModel.root.position);
    const endPos =
      phase === 'forward'
        ? this._lungeEndPos.lerpVectors(fromBasePos, toBasePos, 0.46)
        : this._lungeEndPos.copy(fromBasePos);
    const keepY = startPos.y;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = phase === 'forward' ? 1 - Math.pow(1 - t, 2) : t * (2 - t);
      atkModel.root.position.lerpVectors(startPos, endPos, eased);
      atkModel.root.position.y = keepY + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.16 : 0.08);
      await new Promise((r) => setTimeout(r, stepMs));
    }
    atkModel.root.position.x = endPos.x;
    atkModel.root.position.z = endPos.z;
    atkModel.root.position.y = keepY;
  }

  _syncPersistentEffects() {
    if (!this.battleVfx || !this.active) return;
    this.battleVfx.syncPersistentEffects({
      playerPos: PLAYER_POS,
      enemyPos: WILD_POS,
      playerCreature: this.playerCreature,
      enemyCreature: this.wildCreature,
      playerVolatiles: this.playerVolatiles,
      enemyVolatiles: this.enemyVolatiles,
    });
  }

  _getEntityTypes(creature) {
    // In-battle type overrides from Transform / Conversion (cleared by clearCreatureVolatiles).
    if (Array.isArray(creature?.battleTypes) && creature.battleTypes.length > 0) {
      return creature.battleTypes;
    }
    return this._getBaseTypes(creature);
  }

  _getBaseTypes(creature) {
    const sp = SPECIES[creature?.speciesId];
    if (sp) {
      const spTypes = [sp.type, sp.type2].filter(Boolean);
      if (spTypes.length > 0) return spTypes;
      if (Array.isArray(sp.types) && sp.types.length > 0) return sp.types;
    }
    const cTypes = [creature?.type, creature?.type2].filter(Boolean);
    if (cTypes.length > 0) return cTypes;
    if (Array.isArray(creature?.types) && creature.types.length > 0) return creature.types;
    return ['Normal'];
  }

  _syncLowHpAlarm() {
    const low = Boolean(
      this.active &&
        this.playerCreature &&
        this.playerCreature.hp > 0 &&
        this.playerCreature.maxHp > 0 &&
        this.playerCreature.hp / this.playerCreature.maxHp < 0.2
    );
    audio.setLowHpAlarm?.(low);
  }

  _emitUI(logText, extra = {}) {
    this._syncLowHpAlarm();
    this._syncPersistentEffects();
    this.onStateUpdate?.({
      mode: this.mode,
      player: this.playerCreature,
      wild: this.wildCreature,
      opponent: this.wildCreature,
      trainer: this.trainer,
      trainerName: this.trainerDisplayName || (this.trainer ? `${this.trainer.name}` : null),
      trainerTeam: this.enemyTeam,
      opponentTeam: this.enemyTeam,
      enemyIndex: this.enemyIndex,
      playerVolatiles: { ...this.playerVolatiles },
      enemyVolatiles: { ...this.enemyVolatiles },
      hasPokeFlute: Boolean(this.callbacks?.hasKeyItem?.('poke_flute')),
      payDayCoins: this.payDayCoins,
      busy: this.busy,
      log: logText,
      textSpeed: this.options?.textSpeed || 'mid',
      ...extra,
    });
  }

  _badgeStatMult(c, statKey) {
    if (!c) return 1.0;
    const isPlayerSide =
      c === this.playerCreature || (Array.isArray(this.party) && this.party.includes(c));
    if (!isPlayerSide) return 1.0;
    if (statKey === 'atk' && this.badges.has('boulder_badge')) return 1.125;
    if (statKey === 'def' && this.badges.has('thunder_badge')) return 1.125;
    if (statKey === 'spd' && this.badges.has('soul_badge')) return 1.125;
    if ((statKey === 'spAtk' || statKey === 'spDef') && this.badges.has('volcano_badge')) return 1.125;
    return 1.0;
  }

  _effectiveAtk(c, stageOverride = null) {
    const stage = stageOverride !== null ? stageOverride : c.atkStage;
    return (c.atk ?? 50) * stageMult(stage) * (c.status === 'burn' ? 0.5 : 1.0) * this._badgeStatMult(c, 'atk');
  }

  _effectiveDef(c, stageOverride = null) {
    const stage = stageOverride !== null ? stageOverride : c.defStage;
    return (c.def ?? 50) * stageMult(stage) * this._badgeStatMult(c, 'def');
  }

  _effectiveSpAtk(c, stageOverride = null) {
    const stage = stageOverride !== null ? stageOverride : (c.spAtkStage ?? 0);
    const base = typeof c.spAtk === 'number' ? c.spAtk : (c.atk ?? 50);
    return base * stageMult(stage) * this._badgeStatMult(c, 'spAtk');
  }

  _effectiveSpDef(c, stageOverride = null) {
    const stage = stageOverride !== null ? stageOverride : (c.spDefStage ?? 0);
    const base = typeof c.spDef === 'number' ? c.spDef : (c.def ?? 50);
    return base * stageMult(stage) * this._badgeStatMult(c, 'spDef');
  }

  _effectiveSpd(c) {
    return (c.spd ?? 50) * stageMult(c.spdStage) * (c.status === 'paralyze' ? 0.25 : 1.0) * this._badgeStatMult(c, 'spd');
  }

  _enemyLabelPrefix() {
    if (this.mode === 'trainer') return `${this.trainerDisplayName || this.trainer?.name || 'Trainer'}'s `;
    if (this.mode === 'legendary') return 'Legendary ';
    return 'Wild ';
  }

  _getMovePriority(move) {
    if (!move) return 0;
    if (typeof move.priority === 'number' && move.priority !== 0) return move.priority;
    // Normalize TM ids (e.g. tm18_counter) and display names.
    const mid = String(move.id || '').toLowerCase().replace(/^tm_?\d*_/, '');
    const mname = String(move.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (mid === 'counter' || mname === 'counter') return -1;
    if (mid === 'quick_attack' || mname === 'quickattack') return 1;
    return 0;
  }

  _getEnemyLockedMove() {
    const v = this.enemyVolatiles;
    return (
      v.chargingMove ||
      v.bideMove ||
      (v.rampageTurns > 0 ? v.rampageMove : null) ||
      (v.rageActive ? v.rageMove : null) ||
      null
    );
  }

  /** Pick the enemy's move for this turn up front so its priority can affect turn order. */
  _planEnemyMove() {
    this._plannedEnemyMove = null;
    const enemy = this.wildCreature;
    if (!enemy || enemy.hp <= 0 || this._getEnemyLockedMove()) return null;
    const battleState = {
      mode: this.mode,
      turnCount: this.turnCount,
      playerVolatiles: { ...this.playerVolatiles },
      enemyVolatiles: { ...this.enemyVolatiles },
    };
    let move = chooseEnemyMove(enemy, this.playerCreature, this.trainer, battleState);
    if (typeof move === 'number') move = enemy.moves?.[move] || null;
    if (move) this._plannedEnemyMove = { owner: enemy, move };
    return move;
  }

  /** Reset per-turn bookkeeping for turns where the player doesn't attack (item, ball, run, switch). */
  _beginNonMoveTurn() {
    this.turnCount += 1;
    this.playerVolatiles.flinched = false;
    this.enemyVolatiles.flinched = false;
    this.playerVolatiles.lastDamageTaken = 0;
    this.playerVolatiles.lastDamageType = null;
    this.enemyVolatiles.lastDamageTaken = 0;
    this.enemyVolatiles.lastDamageType = null;
    this._plannedEnemyMove = null;
    const pv = this.playerVolatiles;
    // Choosing a non-FIGHT action abandons any locked-in move (Fly/Dig, Bide, Thrash, Rage).
    if (pv.chargingMove || pv.semiInvuln || pv.bideMove || pv.rampageMove || pv.rageActive) {
      this._clearLockedTurnVolatiles(pv, this.playerModel);
    }
    // The non-attack turn is the recharge turn.
    pv.recharge = false;
  }

  _clearLockedTurnVolatiles(vol, model) {
    if (!vol) return;
    vol.chargingMove = null;
    vol.semiInvuln = null;
    vol.bideTurns = 0;
    vol.bideDamage = 0;
    vol.bideMove = null;
    vol.rampageTurns = 0;
    vol.rampageMove = null;
    vol.rageActive = false;
    vol.rageMove = null;
    if (model?.root) {
      model.root.visible = true;
      model.root.position.y = ARENA_ORIGIN.y + 0.02;
    }
  }

  async executeMove(moveIndex) {
    if (this.busy || !this.active) return;
    const moves = Array.isArray(this.playerCreature?.moves) ? this.playerCreature.moves : [];
    const lockedMove =
      this.playerVolatiles.chargingMove ||
      this.playerVolatiles.bideMove ||
      (this.playerVolatiles.rampageTurns > 0 ? this.playerVolatiles.rampageMove : null) ||
      (this.playerVolatiles.rageActive ? this.playerVolatiles.rageMove : null);

    let move = lockedMove;
    let isContinuation = Boolean(lockedMove);
    if (!move) {
      const allOutOfPp = moves.length > 0 && moves.every((m, idx) => {
        const disabled = this.playerVolatiles.disabledTurns > 0 && this.playerVolatiles.disabledMoveIndex === idx;
        return disabled || (m.pp ?? m.maxPp ?? 15) <= 0;
      });
      const isStruggle = moveIndex === -1 || moveIndex === 'struggle' || allOutOfPp;
      move = isStruggle ? STRUGGLE_MOVE : moves[moveIndex];
      if (!move) return;

      if (!isStruggle) {
        if (this.playerVolatiles.disabledTurns > 0 && this.playerVolatiles.disabledMoveIndex === moveIndex) {
          this._emitUI(`${move.name} is disabled!`);
          return;
        }
        const curPp = move.pp ?? move.maxPp ?? 15;
        if (curPp <= 0) {
          this._emitUI(`No PP left for ${move.name}!`);
          return;
        }
      }
    }

    this.busy = true;
    if (this.unidentifiedGhost) {
      await this._say(`${getDisplayName(this.playerCreature)} is too scared to move!`, 950);
      if (!this.active) return;
      await this._say('Get out... Get out...', 950);
      if (!this.active) return;
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      return;
    }
    this.turnCount += 1;
    this.playerVolatiles.flinched = false;
    this.enemyVolatiles.flinched = false;
    this.playerVolatiles.lastDamageTaken = 0;
    this.playerVolatiles.lastDamageType = null;
    this.enemyVolatiles.lastDamageTaken = 0;
    this.enemyVolatiles.lastDamageType = null;

    const movePriority = this._getMovePriority(move);
    const enemyMove = this._getEnemyLockedMove() || this._planEnemyMove();
    const enemyPriority = this._getMovePriority(enemyMove);
    let playerFirst;
    if (movePriority !== enemyPriority) {
      playerFirst = movePriority > enemyPriority;
    } else {
      const pSpd = this._effectiveSpd(this.playerCreature);
      const eSpd = this._effectiveSpd(this.wildCreature);
      playerFirst = pSpd === eSpd ? Math.random() < 0.5 : pSpd > eSpd;
    }

    if (playerFirst) {
      const pRes = await this._runPlayerAction(move, isContinuation);
      if (pRes === 'ended' || !this.active) return;
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return;
      }
      if (this.playerCreature.hp <= 0) {
        await this._handlePlayerFainted();
        return;
      }

      await this._waitTurnBeat(400);
      if (!this.active) return;
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended' || !this.active) return;
    } else {
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended' || !this.active) return;

      await this._waitTurnBeat(400);
      if (!this.active) return;
      const pRes = await this._runPlayerAction(move, isContinuation);
      if (pRes === 'ended' || !this.active) return;
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return;
      }
      if (this.playerCreature.hp <= 0) {
        await this._handlePlayerFainted();
        return;
      }
    }

    await this._waitTurnBeat(260);
    if (!this.active) return;
    const endOutcome = await this._applyEndOfTurnStatus();
    if (endOutcome === 'ended' || !this.active) return;

    await this._waitTurnBeat(200);
    if (!this.active) return;
    this._setHeroCamera();
    this.busy = false;
    this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
  }

  /** Gen 1 Red/Blue obedience level cap for traded Pokémon by highest badge owned. */
  _getObedienceCap(badges = this.playerBadges) {
    const has = (id) =>
      badges instanceof Set ? badges.has(id) : Array.isArray(badges) ? badges.includes(id) : false;
    if (has('earth_badge')) return 100;
    if (has('marsh_badge')) return 70;
    if (has('rainbow_badge')) return 50;
    if (has('cascade_badge')) return 30;
    return 10;
  }

  /**
   * Gen 1-style disobedience for traded creatures above the badge cap.
   * Returns true when the chosen move was skipped.
   */
  async _rollDisobedience() {
    const c = this.playerCreature;
    if (!c || c.isTraded !== true || !this.playerBadges) return false;
    const cap = this._getObedienceCap(this.playerBadges);
    const level = Number(c.level) || 1;
    if (level <= cap) return false;
    const chance = Math.min(0.55, 0.2 + (level - cap) * 0.015);
    if (Math.random() >= chance) return false;

    const name = getDisplayName(c);
    const roll = Math.floor(Math.random() * 4);
    if (roll === 0) {
      await this._say(`${name} is loafing around!`, 900);
    } else if (roll === 1) {
      await this._say(`${name} turned away!`, 900);
    } else if (roll === 2) {
      if (c.status) {
        await this._say(`${name} is loafing around!`, 900);
      } else {
        c.status = 'sleep';
        c.statusTurns = 1 + Math.floor(Math.random() * 2);
        audio.playStatus?.('sleep');
        await this._say(`${name} began to nap!`, 900);
      }
    } else {
      const dmg = Math.max(1, Math.floor((c.maxHp || 20) / 16));
      const hpBefore = c.hp;
      c.hp = Math.max(0, c.hp - dmg);
      const hpLost = Math.max(0, hpBefore - c.hp);
      this.playerModel?.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
      this.playerModel?.triggerJuice?.('hit');
      this.playerModel?.flash?.(0xfacc15, 180);
      audio.playHit?.();
      await Promise.all([
        this._say(`${name} hit itself in confusion!`, 900),
        this._waitHpDrain(hpLost, c.maxHp, 160),
      ]);
      this.playerModel?.play?.('Idle');
    }
    this._clearLockedTurnVolatiles(this.playerVolatiles, this.playerModel);
    return true;
  }

  async _runPlayerAction(move, isContinuation = false) {
    const canAct = await this._checkPreActionStatus(this.playerCreature, '', true);
    if (!canAct) {
      this._clearLockedTurnVolatiles(this.playerVolatiles, this.playerModel);
      return this.active ? 'ok' : 'ended';
    }

    if (!isContinuation && (await this._rollDisobedience())) {
      return this.active ? 'ok' : 'ended';
    }

    if (!isContinuation && !move.isStruggle && typeof move.pp === 'number') {
      move.pp = Math.max(0, move.pp - 1);
    }
    const res = await this._performAttack(
      this.playerCreature,
      this.wildCreature,
      this.playerModel,
      this.wildModel,
      move,
      true,
      isContinuation
    );
    return res === 'ended' || !this.active ? 'ended' : 'ok';
  }

  async _useTrainerItem(itemChoice) {
    const itemId = typeof itemChoice === 'string' ? itemChoice : itemChoice?.itemId || itemChoice?.id;
    const item = ITEMS[itemId] || (typeof itemChoice === 'object' ? itemChoice : null);
    if (!item) return false;

    const enemy = this.wildCreature;
    const prefix = this._enemyLabelPrefix();
    const enemyName = getDisplayName(enemy);
    const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';
    const notes = [];

    let healedAmt = 0;
    if (item.heal) {
      const before = enemy.hp;
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + item.heal);
      healedAmt = Math.max(0, enemy.hp - before);
      notes.push(`restored ${healedAmt} HP`);
    }
    if (item.curesStatus) {
      if (enemy.status) {
        enemy.status = null;
        enemy.statusTurns = 0;
        this.enemyVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (this.enemyVolatiles.confused > 0) {
        this.enemyVolatiles.confused = 0;
        notes.push('snapped out of confusion');
      }
    }

    this.enemyUsedItemCount += 1;
    audio.playHeal?.();
    _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.75, WILD_POS.z);
    this.battleVfx?.playStatusMove(
      'heal',
      _tmpVecA,
      _tmpVecA,
      { style: 'Heal', animOff: this.options?.battleAnims === false }
    );
    await Promise.all([
      this._say(`${trainerDisplay} used ${item.name || 'an item'} on ${prefix}${enemyName}!`, 850),
      healedAmt > 0 ? this._waitHpDrain(healedAmt, enemy.maxHp, 150) : Promise.resolve(),
    ]);
    return true;
  }

  async _enemyTurn() {
    if (this.wildCreature.hp <= 0 || this.playerCreature.hp <= 0) return 'ended';

    const lockedMove = this._getEnemyLockedMove();
    const planned =
      this._plannedEnemyMove?.owner === this.wildCreature ? this._plannedEnemyMove.move : null;
    this._plannedEnemyMove = null;

    // A recharging foe spends this turn recharging (handled by _checkPreActionStatus), not on items.
    if (!lockedMove && !this.enemyVolatiles.recharge && this.mode === 'trainer' && this.trainer) {
      const itemChoice = chooseTrainerItem(this.wildCreature, this.trainer, this.enemyUsedItemCount);
      if (itemChoice) {
        const used = await this._useTrainerItem(itemChoice);
        if (used) return 'ok';
      }
    }

    const prefix = this._enemyLabelPrefix();
    const canAct = await this._checkPreActionStatus(this.wildCreature, prefix, false);
    if (!canAct) {
      this._clearLockedTurnVolatiles(this.enemyVolatiles, this.wildModel);
      if (this.wildCreature.hp <= 0) {
        await this._handleEnemyFainted();
        return 'ended';
      }
      return 'ok';
    }

    let move = lockedMove;
    const isContinuation = Boolean(lockedMove);
    if (!move) {
      const battleState = {
        mode: this.mode,
        turnCount: this.turnCount,
        playerVolatiles: { ...this.playerVolatiles },
        enemyVolatiles: { ...this.enemyVolatiles },
      };
      move = planned || chooseEnemyMove(this.wildCreature, this.playerCreature, this.trainer, battleState);
      if (typeof move === 'number') {
        move = this.wildCreature.moves?.[move] || null;
      }
      const disabledIdx =
        this.enemyVolatiles.disabledTurns > 0 ? this.enemyVolatiles.disabledMoveIndex : null;
      const moveIdx = (this.wildCreature.moves || []).indexOf(move);
      if (
        !move ||
        (disabledIdx !== null && moveIdx === disabledIdx) ||
        (typeof move.pp === 'number' && move.pp <= 0)
      ) {
        const usable = (this.wildCreature.moves || []).filter(
          (m, idx) => idx !== disabledIdx && (m.pp ?? m.maxPp ?? 1) > 0
        );
        move = usable.length > 0 ? usable[0] : STRUGGLE_MOVE;
      }
      if (!move.isStruggle && typeof move.pp === 'number') {
        move.pp = Math.max(0, move.pp - 1);
      }
    }

    const res = await this._performAttack(
      this.wildCreature,
      this.playerCreature,
      this.wildModel,
      this.playerModel,
      move,
      false,
      isContinuation
    );
    if (res === 'ended' || !this.active) return 'ended';
    if (this.wildCreature.hp <= 0) {
      await this._handleEnemyFainted();
      return 'ended';
    }
    if (this.playerCreature.hp <= 0) {
      await this._handlePlayerFainted();
      return 'ended';
    }
    return 'ok';
  }

  async _checkPreActionStatus(creature, prefix, isPlayer) {
    const vol = isPlayer ? this.playerVolatiles : this.enemyVolatiles;
    const model = isPlayer ? this.playerModel : this.wildModel;
    const cName = getDisplayName(creature);

    if (vol.recharge) {
      vol.recharge = false;
      await this._say(`${prefix}${cName} must recharge!`, 850);
      return false;
    }

    if (vol.flinched) {
      vol.flinched = false;
      audio.playStatus?.('generic');
      await this._say(`${prefix}${cName} flinched and couldn't move!`, 850);
      return false;
    }

    if (creature.status === 'sleep') {
      creature.statusTurns = (creature.statusTurns ?? 1) - 1;
      if (creature.statusTurns <= 0) {
        creature.status = null;
        creature.statusTurns = 0;
        await this._say(`${prefix}${cName} woke up!`, 850);
        // Authentic Gen 1 rule: waking up consumes that turn
        return false;
      }
      audio.playStatus?.('sleep');
      await this._say(`${prefix}${cName} is fast asleep!`, 850);
      return false;
    } else if (creature.status === 'freeze') {
      creature.statusTurns = (creature.statusTurns || 0) + 1;
      if (creature.statusTurns >= 4 && Math.random() < 0.1) {
        creature.status = null;
        creature.statusTurns = 0;
        await this._say(`${prefix}${cName} thawed out!`, 850);
      } else {
        audio.playStatus?.('freeze');
        await this._say(`${prefix}${cName} is frozen solid!`, 850);
        return false;
      }
    } else if (creature.status === 'paralyze' && Math.random() < 0.25) {
      audio.playStatus?.('paralyze');
      await this._say(`${prefix}${cName} is paralyzed! It can't move!`, 850);
      return false;
    }

    if (vol.confused > 0) {
      vol.confused -= 1;
      if (vol.confused <= 0) {
        await this._say(`${prefix}${cName} snapped out of its confusion!`, 850);
        return true;
      }
      audio.playStatus?.('confuse');
      await this._say(`${prefix}${cName} is confused!`, 700);
      if (Math.random() < 0.5) {
        const effAtk = this._effectiveAtk(creature);
        const effDef = Math.max(1, this._effectiveDef(creature));
        const levelTerm = Math.floor((2 * creature.level) / 5) + 2;
        const selfDmg = Math.max(
          1,
          Math.floor(Math.floor((levelTerm * 40 * effAtk) / effDef) / 50) + 2
        );
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - selfDmg);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        model?.play('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
        model?.triggerJuice?.('hit');
        model?.flash(0xfacc15, 180);
        audio.playHit?.();
        await Promise.all([
          this._say(`${prefix}${cName} hurt itself in its confusion!`, 850, {
            hitEvent: {
              target: isPlayer ? 'player' : 'enemy',
              dmg: selfDmg,
              crit: false,
              eff: 1,
              moveType: 'Psychic',
              ts: Date.now(),
            },
          }),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);
        model?.play('Idle');
        return false;
      }
    }

    return true;
  }

  async _applyEndOfTurnStatus() {
    const sides = [
      {
        creature: this.playerCreature,
        opp: this.wildCreature,
        model: this.playerModel,
        oppModel: this.wildModel,
        vol: this.playerVolatiles,
        prefix: '',
        sideLabel: 'Your team',
        isEnemy: false,
      },
      {
        creature: this.wildCreature,
        opp: this.playerCreature,
        model: this.wildModel,
        oppModel: this.playerModel,
        vol: this.enemyVolatiles,
        prefix: this._enemyLabelPrefix(),
        sideLabel: this.mode === 'trainer' ? `${this.trainerDisplayName || 'The foe'}'s team` : 'The wild foe',
        isEnemy: true,
      },
    ];

    for (const s of sides) {
      const { creature, opp, model, oppModel, vol, prefix, isEnemy } = s;
      if (!creature || creature.hp <= 0) continue;

      if (creature.status === 'burn' || creature.status === 'poison' || creature.status === 'toxic') {
        const isToxic =
          creature.status === 'toxic' || (creature.status === 'poison' && vol.toxicCounter > 0);
        let dot;
        if (isToxic) {
          const counter = Math.max(1, vol.toxicCounter || 1);
          dot = Math.max(1, Math.floor((creature.maxHp * counter) / 16));
          vol.toxicCounter = counter + 1;
        } else {
          dot = Math.max(1, Math.floor(creature.maxHp / 16));
        }
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - dot);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        const flashCol = creature.status === 'burn' ? 0xf97316 : 0xa855f7;
        model?.flash(flashCol, 180);
        if (model) {
          _tmpVecA.copy(model.root.position);
          _tmpVecA.y += 0.7;
          this.battleVfx?.playStatusMove('statusInflict', _tmpVecA, _tmpVecA, {
            style: creature.status === 'burn' ? 'Fire' : 'Poison',
            animOff: this.options?.battleAnims === false,
          });
        }
        audio.playStatus?.(creature.status === 'burn' ? 'burn' : isToxic ? 'toxic' : 'poison');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)} was hurt by its ${
              creature.status === 'burn' ? 'burn' : isToxic ? 'bad poison' : 'poison'
            }!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }

      if (vol.leechSeed && opp && opp.hp > 0) {
        const drain = Math.max(1, Math.floor(creature.maxHp / 16));
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - drain);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        opp.hp = Math.min(opp.maxHp, opp.hp + drain);
        model?.flash(0x22c55e, 180);
        oppModel?.flash(0x4ade80, 150);
        if (model && oppModel) {
          _tmpVecA.copy(model.root.position);
          _tmpVecA.y += 0.65;
          _tmpVecB.copy(oppModel.root.position);
          _tmpVecB.y += 0.65;
          this.battleVfx?.playStatusMove(
            'drain',
            _tmpVecA,
            _tmpVecB,
            { style: 'Grass', animOff: this.options?.battleAnims === false }
          );
        }
        audio.playStatus?.('leechSeed');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)}'s health is sapped by Leech Seed!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }

      if (vol.trappedTurns > 0) {
        vol.trappedTurns -= 1;
        const trapDot = Math.max(1, Math.floor(creature.maxHp / 16));
        const hpBefore = creature.hp;
        creature.hp = Math.max(0, creature.hp - trapDot);
        const hpLost = Math.max(0, hpBefore - creature.hp);
        model?.flash(0xf59e0b, 160);
        audio.playStatus?.('generic');
        await Promise.all([
          this._say(
            `${prefix}${getDisplayName(creature)} is hurt by ${vol.trappedMoveName || 'the trap'}!`,
            750
          ),
          this._waitHpDrain(hpLost, creature.maxHp, 160),
        ]);

        if (creature.hp <= 0) {
          if (isEnemy) await this._handleEnemyFainted();
          else await this._handlePlayerFainted();
          return 'ended';
        }
      }
    }

    for (const s of sides) {
      if (s.vol.reflect > 0) {
        s.vol.reflect -= 1;
        if (s.vol.reflect === 0) {
          await this._say(`${s.sideLabel}'s Reflect wore off!`, 750);
        }
      }
      if (s.vol.lightScreen > 0) {
        s.vol.lightScreen -= 1;
        if (s.vol.lightScreen === 0) {
          await this._say(`${s.sideLabel}'s Light Screen wore off!`, 750);
        }
      }
      if (s.vol.mist > 0) {
        s.vol.mist -= 1;
        if (s.vol.mist === 0) {
          await this._say(`${s.sideLabel}'s Mist faded!`, 750);
        }
      }
      if (s.vol.disabledTurns > 0) {
        s.vol.disabledTurns -= 1;
        if (s.vol.disabledTurns === 0) {
          const dIdx = s.vol.disabledMoveIndex;
          const dName = s.creature?.moves?.[dIdx]?.name || 'Its move';
          s.vol.disabledMoveIndex = null;
          await this._say(`${s.prefix}${getDisplayName(s.creature)}'s ${dName} is no longer disabled!`, 750);
        }
      }
    }

    return 'ok';
  }

  _applyTargetStatDrops(defender, dropMap, defPrefix, defName, defVol = null) {
    if (defVol?.mist > 0) {
      return `${defPrefix}${defName} is protected by Mist!`;
    }
    if (defVol?.substituteHp > 0) {
      return `But it failed!`;
    }
    const notes = [];
    let anyChanged = false;
    for (const [statKey, rawDelta] of Object.entries(dropMap)) {
      const delta = rawDelta > 0 ? -rawDelta : rawDelta;
      if (!delta) continue;
      const field = `${statKey}Stage`;
      if (typeof defender[field] !== 'number') defender[field] = 0;
      const prev = defender[field];
      defender[field] = Math.max(-6, Math.min(6, prev + delta));
      const label = formatStatLabel(statKey);
      if (defender[field] !== prev) {
        anyChanged = true;
        notes.push(`${label} ${delta <= -2 ? 'harshly fell' : 'fell'}!`);
      } else {
        notes.push(`${label} won't go any lower!`);
      }
    }
    if (anyChanged) {
      audio.playStatDown?.();
    }
    return notes.length > 0 ? `${defPrefix}${defName}'s ${notes.join(' ')}` : '';
  }

  _rollMultiHitCount(multiHit) {
    if (!multiHit) return 1;
    const min = Array.isArray(multiHit) ? Number(multiHit[0] || 2) : 2;
    const max = Array.isArray(multiHit) ? Number(multiHit[1] || 5) : 5;
    if (min === 2 && max === 5) {
      const r = Math.random();
      if (r < 0.375) return 2;
      if (r < 0.75) return 3;
      if (r < 0.875) return 4;
      return 5;
    }
    return min + Math.floor(Math.random() * Math.max(1, max - min + 1));
  }

  async _endBattleEarly(outcome = 'ran') {
    audio.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
    this.busy = false;
    this.callbacks.onBattleEnd?.({
      outcome,
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney: 0,
      payDayCoins: this.payDayCoins,
      badge: null,
      tmReward: null,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: null,
    });
  }

  _applyDamageToTarget(defender, defVol, dmg, moveType) {
    if (defVol && defVol.substituteHp > 0) {
      defVol.substituteHp = Math.max(0, defVol.substituteHp - dmg);
      return { hitSubstitute: true, subBroke: defVol.substituteHp === 0 };
    }
    let rageRaised = false;
    defender.hp = Math.max(0, defender.hp - dmg);
    if (defVol) {
      defVol.lastDamageTaken = dmg;
      defVol.lastDamageType = moveType;
      if (defVol.bideTurns > 0) {
        defVol.bideDamage = (defVol.bideDamage || 0) + dmg;
      }
      if (defVol.rageActive && defender.hp > 0 && dmg > 0 && (defender.atkStage ?? 0) < 6) {
        defender.atkStage = Math.min(6, (defender.atkStage ?? 0) + 1);
        rageRaised = true;
      }
    }
    return { hitSubstitute: false, subBroke: false, rageRaised };
  }

  async _performAttack(
    attacker,
    defender,
    atkModel,
    defModel,
    move,
    isPlayerAttack,
    isContinuation = false,
    metaDepth = 0
  ) {
    const atkPrefix = isPlayerAttack ? '' : this._enemyLabelPrefix();
    const defPrefix = isPlayerAttack ? this._enemyLabelPrefix() : '';
    const atkName = getDisplayName(attacker);
    const defName = getDisplayName(defender);
    const atkVol = isPlayerAttack ? this.playerVolatiles : this.enemyVolatiles;
    const defVol = isPlayerAttack ? this.enemyVolatiles : this.playerVolatiles;

    const mid = String(move.id || '').toLowerCase();
    const mname = String(move.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const animOff = this.options?.battleAnims === false;
    const atkBasePos = isPlayerAttack ? PLAYER_POS : WILD_POS;
    const defBasePos = isPlayerAttack ? WILD_POS : PLAYER_POS;
    const choreo = getSkillChoreography(move);
    const vfxInfo = this.battleVfx?.classifyMove?.(move) || {
      archetype: 'heavy_strike',
      style: move.type || 'Normal',
    };
    const toPos = this._moveToPos.copy(defModel.root.position);
    toPos.y += 0.75;
    let fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);

    // Record the move actually executed, including one called by Metronome / Mirror Move,
    // so a later Mirror Move or Mimic copies it (Gen 1 behaviour).
    if (mid !== 'metronome' && mid !== 'mirror_move' && mname !== 'metronome' && mname !== 'mirrormove') {
      atkVol.lastMoveUsed = move;
    }

    if (isPlayerAttack) {
      this.camTargetPos.set(-1.7, ARENA_ORIGIN.y + 2.05, 5.2);
      this.camTargetLook.set(0.3, ARENA_ORIGIN.y + 0.9, -0.5);
    } else {
      this.camTargetPos.set(-1.5, ARENA_ORIGIN.y + 2.35, 5.4);
      this.camTargetLook.set(1.0, ARENA_ORIGIN.y + 0.9, -1.1);
    }

    const speed = this.options?.textSpeed || 'mid';
    const moveAnnounce = `${atkPrefix}${atkName} used ${move.name}!`;

    // Metronome
    if (mid === 'metronome' || mname === 'metronome') {
      this._emitUI(moveAnnounce);
      atkModel?.play(choreo.clip, { loop: THREE.LoopOnce, clampWhenFinished: false, timeScale: choreo.timeScale });
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('metronome', fromPos, fromPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._waitMessage(calcTypewriterMs(moveAnnounce, speed), 240);
      if (!this.active) return 'ended';
      if (metaDepth >= 2) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      const pool = getMetronomePool();
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (!picked) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      await this._say(`${atkPrefix}${atkName} waggled a finger!`, 800);
      if (!this.active) return 'ended';
      return await this._performAttack(
        attacker,
        defender,
        atkModel,
        defModel,
        picked,
        isPlayerAttack,
        false,
        metaDepth + 1
      );
    }

    // Mirror Move
    if (mid === 'mirror_move' || mname === 'mirrormove') {
      this._emitUI(moveAnnounce);
      atkModel?.play(choreo.clip, { loop: THREE.LoopOnce, clampWhenFinished: false, timeScale: choreo.timeScale });
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('mirrormove', fromPos, toPos, {
        style: move.vfx || move.type || 'Flying',
        move,
        animOff,
      });
      await this._waitMessage(calcTypewriterMs(moveAnnounce, speed), 300);
      if (!this.active) return 'ended';
      const foeLast = defVol.lastMoveUsed;
      if (
        metaDepth >= 2 ||
        !foeLast ||
        String(foeLast.id || '').toLowerCase() === 'mirror_move' ||
        String(foeLast.id || '').toLowerCase() === 'metronome'
      ) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      return await this._performAttack(
        attacker,
        defender,
        atkModel,
        defModel,
        foeLast,
        isPlayerAttack,
        false,
        metaDepth + 1
      );
    }

    // Bide (2-turn store, then 2x stored damage)
    const isBide = Boolean(move.bide || mid === 'bide' || mid === 'tm_bide' || mname === 'bide');
    if (isBide) {
      atkModel?.play(choreo.clip, { loop: THREE.LoopOnce, clampWhenFinished: false, timeScale: choreo.timeScale });
      // Also reached via Metronome (metaDepth 1): Bide then locks in like a normal use.
      if (!isContinuation) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        atkVol.bideTurns = 2;
        atkVol.bideDamage = 0;
        atkVol.bideMove = move;
        this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
        await this._say(`${atkPrefix}${atkName} is storing energy!`, 900);
        atkModel?.play('Idle');
        return 'ok';
      }
      if (isContinuation && atkVol.bideTurns > 1) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        atkVol.bideTurns -= 1;
        this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
        await this._say(`${atkPrefix}${atkName} is storing energy!`, 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      atkModel?.triggerJuice?.(choreo.castJuice || 'heavy_slam', { intensity: 1.25, ...choreo.castOpts });
      const stored = Math.max(0, atkVol.bideDamage || 0);
      atkVol.bideTurns = 0;
      atkVol.bideDamage = 0;
      atkVol.bideMove = null;
      const unleashMsg = `${atkPrefix}${atkName} unleashed energy!`;
      await this._say(unleashMsg, 450);
      if (!this.active) return 'ended';
      if (stored <= 0) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      const bideDmg = stored * 2;
      const hpBefore = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, bideDmg, 'Normal');
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff: 1,
        crit: false,
        hitIndex: 0,
        totalHits: 1,
        isOhko: false,
        isExplode: false,
        animOff,
      });
      audio.playHit();
      this._emitUI(unleashMsg, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: bideDmg,
          crit: false,
          eff: 1,
          moveType: move.type || 'Normal',
          ts: Date.now(),
        },
      });
      await this._waitHpDrain(hpLost, defender.maxHp, 200);
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke
            ? 'The substitute faded!'
            : `The substitute took damage for ${defName}!`,
          800
        );
      }
      atkModel?.play('Idle');
      defModel?.play('Idle');
      return 'ok';
    }

    // 2-Turn Charge / Semi-Invulnerable moves
    const isChargeMove = Boolean(
      move.charge ||
        mid === 'fly' ||
        mid === 'dig' ||
        mid === 'solarbeam' ||
        mid === 'solar_beam' ||
        mid === 'skull_bash' ||
        mid === 'razor_wind' ||
        mid === 'sky_attack' ||
        mname === 'fly' ||
        mname === 'dig' ||
        mname === 'solarbeam' ||
        mname === 'skullbash' ||
        mname === 'razorwind' ||
        mname === 'skyattack'
    );
    if (isChargeMove && !isContinuation && metaDepth === 0) {
      atkVol.chargingMove = move;
      atkModel?.play(choreo.clip, { loop: THREE.LoopOnce, clampWhenFinished: false, timeScale: choreo.timeScale });
      let chargeMsg = `${atkPrefix}${atkName} is glowing!`;
      if (mid === 'fly' || mname === 'fly') {
        atkVol.semiInvuln = 'fly';
        if (atkModel?.root) atkModel.root.position.y = ARENA_ORIGIN.y + 1.15;
        atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} flew up high!`;
      } else if (mid === 'dig' || mname === 'dig') {
        atkVol.semiInvuln = 'dig';
        if (atkModel?.root) atkModel.root.position.y = ARENA_ORIGIN.y - 0.55;
        atkModel?.triggerJuice?.('dig_drill', { drill: true, charge: true });
        chargeMsg = `${atkPrefix}${atkName} dug a hole!`;
      } else if (mid === 'solarbeam' || mid === 'solar_beam' || mname === 'solarbeam') {
        atkModel?.triggerJuice?.('psychic_levitate', choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} took in sunlight!`;
      } else if (mid === 'skull_bash' || mname === 'skullbash') {
        atkModel?.triggerJuice?.('fortify_tuck', { tuck: true });
        chargeMsg = `${atkPrefix}${atkName} lowered its head!`;
      } else if (mid === 'razor_wind' || mname === 'razorwind') {
        atkModel?.triggerJuice?.('spin_vortex', choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} made a whirlwind!`;
      } else {
        atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
      }
      fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);
      audio.playMoveCharge?.(vfxInfo.archetype, vfxInfo.style);
      this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
      await this._say(chargeMsg, 950);
      atkModel?.play('Idle');
      return 'ok';
    }
    if (isChargeMove && isContinuation) {
      atkVol.chargingMove = null;
      atkVol.semiInvuln = null;
      if (atkModel?.root) {
        atkModel.root.position.y = ARENA_ORIGIN.y + 0.02;
        fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);
      }
    }

    // Thrash / Petal Dance rampage tracking
    const isRampage =
      mid === 'thrash' || mid === 'petal_dance' || mname === 'thrash' || mname === 'petaldance';
    if (isRampage) {
      if (!isContinuation && metaDepth === 0) {
        atkVol.rampageTurns = 1 + Math.floor(Math.random() * 2);
        atkVol.rampageMove = move;
      } else if (isContinuation) {
        atkVol.rampageTurns = Math.max(0, (atkVol.rampageTurns || 1) - 1);
      }
    }
    // Gen-1 Rage lock-in (attacking move only; exclude Dragon Rage & status Rage)
    const isRageMove =
      (mid === 'rage' || mid === 'tm20_rage' || mname === 'rage') &&
      String(move.category || '').toLowerCase() !== 'status';
    if (isRageMove && metaDepth === 0) {
      atkVol.rageActive = true;
      atkVol.rageMove = move;
    }

    this._emitUI(moveAnnounce);
    await this._waitMessage(calcTypewriterMs(moveAnnounce, speed), 140);
    if (!this.active) return 'ended';
    atkModel?.play(choreo.clip, {
      loop: THREE.LoopOnce,
      clampWhenFinished: false,
      timeScale: choreo.timeScale,
    });
    atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
    this._triggerSkillCameraAccent(move, 'windup', animOff);
    audio.playMoveWindup?.(vfxInfo.archetype, vfxInfo.style);
    this.battleVfx?.playMoveWindup(move, fromPos, toPos, { animOff });
    await this._wait(300, true);
    if (!this.active) return 'ended';
    fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);

    const isExplode = Boolean(
      move.explode ||
        mid === 'selfdestruct' ||
        mid === 'explosion' ||
        mname === 'selfdestruct' ||
        mname === 'explosion'
    );
    const isJumpCrash =
      mid === 'hi_jump_kick' ||
      mid === 'jump_kick' ||
      mname === 'highjumpkick' ||
      mname === 'jumpkick';
    const isOhko = Boolean(
      move.ohko ||
        mid === 'fissure' ||
        mid === 'tm_fissure' ||
        mid === 'guillotine' ||
        mid === 'horn_drill' ||
        mname === 'fissure' ||
        mname === 'guillotine' ||
        mname === 'horndrill'
    );
    const isSelfMove = Boolean(
      move.selfHeal ||
        move.screen ||
        move.focusEnergy ||
        move.statBoost ||
        mid === 'rest' ||
        mname === 'rest' ||
        mid === 'recover' ||
        mname === 'recover' ||
        mid === 'softboiled' ||
        mid === 'soft_boiled' ||
        mname === 'softboiled' ||
        mid === 'haze' ||
        mname === 'haze' ||
        mid === 'splash' ||
        mname === 'splash' ||
        mid === 'substitute' ||
        mname === 'substitute' ||
        mid === 'teleport' ||
        mname === 'teleport' ||
        mid === 'mist' ||
        mname === 'mist' ||
        mid === 'conversion' ||
        mname === 'conversion' ||
        mid === 'counter' ||
        mname === 'counter'
    );
    const alwaysHits = Boolean(
      move.alwaysHits ||
        mid === 'swift' ||
        mname === 'swift' ||
        isSelfMove ||
        mid === 'transform'
    );

    // Semi-invulnerable miss check (Fly / Dig)
    if (defVol.semiInvuln && !isSelfMove) {
      const hpBefore = attacker.hp;
      if (isExplode) attacker.hp = 0;
      if (isJumpCrash) attacker.hp = Math.max(0, attacker.hp - 1);
      atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
      audio.playMiss?.();
      await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
      if (isJumpCrash && attacker.hp < hpBefore) {
        audio.playHit?.();
        atkModel?.flash?.(0xffffff, 120);
        atkModel?.triggerJuice?.('hit');
        await Promise.all([
          this._say(`${atkPrefix}${atkName} kept going and crashed!`, 750),
          this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150),
        ]);
      } else if (isExplode && hpBefore > 0) {
        await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
      }
      if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
      atkModel?.play('Idle');
      return 'ok';
    }

    // Accuracy check (non-OHKO, non-alwaysHits)
    if (!alwaysHits && !isOhko) {
      const rawAcc = move.accuracy ?? 100;
      const netAcc =
        (rawAcc * accStageMult(attacker.accStage)) / accStageMult(defender.evaStage);
      if (Math.random() * 100 >= netAcc) {
        const hpBefore = attacker.hp;
        if (isExplode) attacker.hp = 0;
        if (isJumpCrash) {
          attacker.hp = Math.max(0, attacker.hp - 1);
        }
        atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
        audio.playMiss?.();
        await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
        if (isJumpCrash && attacker.hp < hpBefore) {
          audio.playHit?.();
          atkModel?.flash?.(0xffffff, 120);
          atkModel?.triggerJuice?.('hit');
          await Promise.all([
            this._say(`${atkPrefix}${atkName} kept going and crashed!`, 750, {
              hitEvent: {
                target: isPlayerAttack ? 'player' : 'enemy',
                dmg: hpBefore - attacker.hp,
                crit: false,
                eff: 1,
                moveType: move.type || 'Fighting',
                ts: Date.now(),
              },
            }),
            this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150),
          ]);
        } else if (isExplode && hpBefore > 0) {
          await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
        }
        if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
        atkModel?.play('Idle');
        return 'ok';
      }
    }

    // Specific Gen 1 special / support moves
    if (mid === 'splash' || mname === 'splash') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      audio.playStatus?.('splash');
      this.battleVfx?.playStatusMove('splash', fromPos, fromPos, { style: 'Water', move, animOff });
      await this._wait(320, true);
      await this._say('But nothing happened!', 850);
      atkModel?.play('Idle', { keepJuice: true });
      return 'ok';
    }

    if (mid === 'rest' || mname === 'rest') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('rest', fromPos, fromPos, {
        style: move.vfx || move.type || 'Psychic',
        move,
        animOff,
      });
      if (attacker.hp >= attacker.maxHp) {
        await this._say(`${atkPrefix}${atkName}'s HP is already full!`, 850);
      } else {
        const hpBefore = attacker.hp;
        attacker.hp = attacker.maxHp;
        const healedAmt = Math.max(0, attacker.hp - hpBefore);
        attacker.status = 'sleep';
        attacker.statusTurns = 2;
        atkVol.toxicCounter = 0;
        audio.playHeal?.();
        await Promise.all([
          this._say(`${atkPrefix}${atkName} went to sleep and became healthy!`, 900),
          this._waitHpDrain(healedAmt, attacker.maxHp, 160),
        ]);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'haze' || mname === 'haze') {
      resetStages(attacker);
      resetStages(defender);
      clearCreatureVolatiles(atkVol, attacker);
      clearCreatureVolatiles(defVol, defender);
      atkVol.reflect = 0;
      atkVol.lightScreen = 0;
      defVol.reflect = 0;
      defVol.lightScreen = 0;
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('haze', fromPos, toPos, { style: 'Ice', move, animOff });
      audio.playStatus?.('haze');
      await this._wait(320, true);
      await this._say('All stat changes and effects were eliminated!', 900);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'transform' || mname === 'transform') {
      if (!atkVol.transformBackup) {
        atkVol.transformBackup = {
          type: attacker.type,
          type2: attacker.type2 || null,
          types: [...this._getBaseTypes(attacker)],
          atk: attacker.atk,
          def: attacker.def,
          spAtk: attacker.spAtk,
          spDef: attacker.spDef,
          spd: attacker.spd,
          moves: attacker.moves,
          level: attacker.level,
          kind: 'transform',
        };
      }
      const dTypes = this._getEntityTypes(defender);
      attacker.type = dTypes[0];
      attacker.type2 = dTypes[1] || null;
      attacker.types = [...dTypes];
      attacker.battleTypes = [...dTypes];
      attacker.atk = defender.atk;
      attacker.def = defender.def;
      attacker.spAtk = defender.spAtk;
      attacker.spDef = defender.spDef;
      attacker.spd = defender.spd;
      attacker.atkStage = defender.atkStage || 0;
      attacker.defStage = defender.defStage || 0;
      attacker.spAtkStage = defender.spAtkStage || 0;
      attacker.spDefStage = defender.spDefStage || 0;
      attacker.spdStage = defender.spdStage || 0;
      attacker.accStage = defender.accStage || 0;
      attacker.evaStage = defender.evaStage || 0;
      attacker.moves = (defender.moves || []).map((m) => ({
        ...m,
        maxPp: 5,
        pp: 5,
      }));
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('transform', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      audio.playStatus?.('transform');
      await this._wait(340, true);
      await this._say(`${atkPrefix}${atkName} transformed into ${defName}!`, 900);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (
      mid === 'teleport' ||
      mid === 'roar' ||
      mid === 'whirlwind' ||
      mname === 'teleport' ||
      mname === 'roar' ||
      mname === 'whirlwind'
    ) {
      const statusKind =
        mid === 'teleport' || mname === 'teleport'
          ? 'teleport'
          : mid === 'whirlwind' || mname === 'whirlwind'
          ? 'whirlwind'
          : 'roar';
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove(statusKind, fromPos, toPos, {
        style: move.vfx || move.type || (statusKind === 'teleport' ? 'Psychic' : 'Normal'),
        move,
        animOff,
      });
      await this._wait(340, true);
      if (this.mode === 'trainer') {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      audio.playRun ? audio.playRun() : audio.playSelect();
      if (statusKind !== 'teleport') {
        this._playDefHitReaction(defModel, choreo.hitJuice, false);
      }
      const fleeMsg =
        statusKind === 'teleport'
          ? `${atkPrefix}${atkName} teleported away!`
          : `${defPrefix}${defName} was blown away!`;
      await this._say(fleeMsg, 850);
      atkModel?.play('Idle');
      await this._endBattleEarly('ran');
      return 'ended';
    }

    if (mid === 'disable' || mname === 'disable') {
      const defMoves = Array.isArray(defender.moves) ? defender.moves : [];
      const candidates = defMoves
        .map((m, idx) => ({ m, idx }))
        .filter((x) => (x.m?.pp ?? x.m?.maxPp ?? 1) > 0);
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('disable', fromPos, toPos, {
        style: move.vfx || move.type || 'Psychic',
        move,
        animOff,
      });
      await this._wait(340, true);
      if (defVol.disabledTurns > 0 || candidates.length === 0) {
        await this._say('But it failed!', 850);
      } else {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        defVol.disabledMoveIndex = pick.idx;
        defVol.disabledTurns = 2 + Math.floor(Math.random() * 4);
        audio.playStatus?.('disable');
        this._playDefHitReaction(defModel, choreo.hitJuice, false);
        await this._say(`${defPrefix}${defName}'s ${pick.m.name} was disabled!`, 850);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'substitute' || mname === 'substitute') {
      const cost = Math.floor(attacker.maxHp / 4);
      if (atkVol.substituteHp > 0) {
        await this._say(`${atkPrefix}${atkName} already has a substitute!`, 850);
      } else if (cost <= 0 || attacker.hp <= cost) {
        await this._say('Not enough HP to make a substitute!', 850);
      } else {
        attacker.hp -= cost;
        atkVol.substituteHp = cost + 1;
        audio.playStatus?.('substitute');
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('substitute', fromPos, fromPos, {
          style: move.vfx || move.type || 'Normal',
          move,
          animOff,
        });
        await Promise.all([
          this._say(`${atkPrefix}${atkName} made a substitute!`, 850),
          this._waitHpDrain(cost, attacker.maxHp, 160),
        ]);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'mist' || mname === 'mist') {
      if (atkVol.mist > 0) {
        await this._say('But it failed!', 850);
      } else {
        atkVol.mist = 5;
        audio.playStatus?.('mist');
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('mist', fromPos, fromPos, { style: 'Ice', move, animOff });
        await this._wait(320, true);
        await this._say(`${atkPrefix}${atkName} is shrouded in Mist!`, 850);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'conversion' || mname === 'conversion') {
      const dTypes = this._getEntityTypes(defender);
      // Battle-only override; species types are untouched so nothing leaks past the battle.
      attacker.battleTypes = [...dTypes];
      audio.playStatus?.('generic');
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('conversion', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._wait(320, true);
      await this._say(`${atkPrefix}${atkName} converted its type to ${dTypes.join('/')}!`, 850);
      atkModel?.play('Idle');
      return 'ok';
    }

    if (mid === 'mimic' || mname === 'mimic') {
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('mimic', fromPos, toPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._wait(340, true);
      const foeLast = defVol.lastMoveUsed;
      const foeKey = String(foeLast?.id || foeLast?.name || '').toLowerCase();
      if (!foeLast || foeKey === 'mimic' || foeKey === 'struggle') {
        await this._say('But it failed!', 850);
      } else {
        if (!atkVol.transformBackup) {
          atkVol.transformBackup = {
            type: attacker.type,
            type2: attacker.type2 || null,
            types: [...this._getBaseTypes(attacker)],
            atk: attacker.atk,
            def: attacker.def,
            spAtk: attacker.spAtk,
            spDef: attacker.spDef,
            spd: attacker.spd,
            moves: attacker.moves,
            level: attacker.level,
            kind: 'mimic',
          };
        }
        const copyMove = { ...foeLast, maxPp: foeLast.maxPp || 10, pp: foeLast.maxPp || 10 };
        let replaced = false;
        attacker.moves = (attacker.moves || []).map((m) => {
          const isMimicSlot =
            !replaced &&
            (String(m?.id || '').toLowerCase() === 'mimic' ||
              String(m?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'mimic');
          if (isMimicSlot) {
            replaced = true;
            return copyMove;
          }
          return m;
        });
        audio.playStatus?.('generic');
        await this._say(`${atkPrefix}${atkName} learned ${foeLast.name}!`, 900);
      }
      atkModel?.play('Idle');
      return 'ok';
    }

    // Status / Support / Stat moves (skip fixed/special damage & OHKO & Counter)
    const isSpecialFixed = Boolean(
      move.specialDamage ||
        move.psywave ||
        mid === 'dragon_rage' ||
        mid === 'sonicboom' ||
        mid === 'sonic_boom' ||
        mid === 'night_shade' ||
        mid === 'seismic_toss' ||
        mid === 'super_fang' ||
        mid === 'psywave' ||
        mid === 'tm_psywave' ||
        mid === 'counter' ||
        isOhko
    );

    if (!isSpecialFixed && (move.category === 'status' || !move.power)) {
      const isHealMove = Boolean(
        move.selfHeal ||
          mid === 'recover' ||
          mname === 'recover' ||
          mid === 'softboiled' ||
          mid === 'soft_boiled' ||
          mname === 'softboiled'
      );
      if (isHealMove) {
        const healKind =
          mid === 'softboiled' || mid === 'soft_boiled' || mname === 'softboiled'
            ? 'softboiled'
            : mid === 'recover' || mname === 'recover'
            ? 'recover'
            : 'heal';
        if (attacker.hp >= attacker.maxHp) {
          await this._say(`${atkPrefix}${atkName}'s HP is already full!`, 850);
        } else {
          const hpBefore = attacker.hp;
          const healAmt = Math.max(1, Math.round(attacker.maxHp * (move.selfHeal || 0.5)));
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
          const healedActual = Math.max(0, attacker.hp - hpBefore);
          audio.playHeal?.();
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove(healKind, fromPos, fromPos, { style: move.vfx || move.type || 'Heal', move, animOff });
          await Promise.all([
            this._say(`${atkPrefix}${atkName} regained health!`, 850),
            this._waitHpDrain(healedActual, attacker.maxHp, 160),
          ]);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.screen === 'reflect' || move.screen === 'lightScreen') {
        const label = move.screen === 'reflect' ? 'Reflect' : 'Light Screen';
        if (atkVol[move.screen] > 0) {
          await this._say(`But it failed! ${label} is already active!`, 850);
        } else {
          atkVol[move.screen] = 5;
          audio.playStatus?.('screen');
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove(move.screen, fromPos, fromPos, {
            style: move.vfx || move.type || 'Psychic',
            move,
            animOff,
          });
          await this._wait(320, true);
          await this._say(`${atkPrefix}${atkName} put up a ${label}!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.focusEnergy) {
        if (atkVol.focusEnergy) {
          await this._say(`But it failed! ${atkName} is already pumped!`, 850);
        } else {
          atkVol.focusEnergy = true;
          audio.playStatus?.('focusEnergy');
          atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
          this.battleVfx?.playStatusMove('focusEnergy', fromPos, fromPos, {
            style: move.vfx || 'Fire',
            move,
            animOff,
          });
          await this._wait(320, true);
          await this._say(`${atkPrefix}${atkName} is getting pumped!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.leechSeed) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('leechSeed', fromPos, toPos, {
          style: 'Grass',
          move,
          animOff,
        });
        await this._wait(340, true);
        const defTypes = this._getEntityTypes(defender);
        if (defTypes.includes('Grass')) {
          await this._say(`It doesn't affect ${defPrefix}${defName}!`, 850);
        } else if (defVol.leechSeed || defVol.substituteHp > 0) {
          await this._say(`${defPrefix}${defName} ${defVol.leechSeed ? 'is already seeded' : 'was unaffected'}!`, 850);
        } else {
          defVol.leechSeed = true;
          audio.playStatus?.('leechSeed');
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          await this._say(`${defPrefix}${defName} was seeded!`, 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.confuseChance) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('confuse', fromPos, toPos, {
          style: move.vfx || move.type || 'Psychic',
          move,
          animOff,
        });
        await this._wait(340, true);
        if (defVol.confused > 0 || defVol.substituteHp > 0) {
          await this._say(`${defPrefix}${defName} ${defVol.confused > 0 ? 'is already confused!' : 'was unaffected!'}`, 850);
        } else if (Math.random() <= move.confuseChance) {
          defVol.confused = 2 + Math.floor(Math.random() * 4);
          audio.playStatus?.('confuse');
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          await this._say(`${defPrefix}${defName} became confused!`, 850);
        } else {
          await this._say('But it failed!', 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.statBoost) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('statUp', fromPos, fromPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        const notes = [];
        let anyRose = false;
        for (const [statKey, delta] of Object.entries(move.statBoost)) {
          const field = `${statKey}Stage`;
          if (typeof attacker[field] !== 'number') attacker[field] = 0;
          const prev = attacker[field];
          attacker[field] = Math.max(-6, Math.min(6, prev + delta));
          const label = formatStatLabel(statKey);
          if (attacker[field] !== prev) {
            anyRose = true;
            notes.push(`${label} ${delta >= 2 ? 'sharply rose' : 'rose'}!`);
          } else {
            notes.push(`${label} won't go any higher!`);
          }
        }
        await this._wait(320, true);
        if (anyRose) audio.playStatUp?.();
        await this._say(`${atkPrefix}${atkName}'s ${notes.join(' ')}`, 850);
        atkModel.play('Idle');
        return 'ok';
      }

      const isFlash =
        mid === 'flash' || mname === 'flash' || mid === 'tm_flash' || mid === 'hm05_flash';
      if (move.targetStatDrop || isFlash) {
        const statDrops = move.targetStatDrop || { acc: -1 };
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove(isFlash ? 'flash' : 'statDown', fromPos, toPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        await this._wait(340, true);
        const dropMsg = this._applyTargetStatDrops(defender, statDrops, defPrefix, defName, defVol);
        if (dropMsg && defVol.substituteHp <= 0) {
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
        }
        await this._say(dropMsg || 'But nothing happened!', 850);
        atkModel.play('Idle');
        return 'ok';
      }

      if (move.statusEffect) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        this.battleVfx?.playStatusMove('statusInflict', fromPos, toPos, {
          style: move.vfx || move.type || 'Status',
          move,
          animOff,
        });
        await this._wait(340, true);
        const isToxicMove = Boolean(move.badlyPoison || mid === 'toxic' || mid === 'tm_toxic');
        const defTypes = this._getEntityTypes(defender);
        // Gen 1: Thunder Wave (Electric) can't affect Ground types; Poison can't poison Poison types.
        const typeImmune =
          move.type === 'Electric' && getTypeEffectiveness(move.type, defTypes) === 0;
        if ((move.statusEffect === 'poison' && defTypes.includes('Poison')) || typeImmune) {
          await this._say(`It doesn't affect ${defPrefix}${defName}!`, 850);
        } else if (defender.status || defVol.substituteHp > 0) {
          await this._say(
            defender.status
              ? `${defPrefix}${defName} already has a status condition!`
              : 'But it failed!',
            850
          );
        } else if (Math.random() <= (move.statusChance ?? 1.0)) {
          this._inflictStatus(defender, defModel, move.statusEffect);
          this._playDefHitReaction(defModel, choreo.hitJuice, false);
          if (isToxicMove) {
            defVol.toxicCounter = 1;
          }
          const verb = isToxicMove ? STATUS_VERB.toxic : STATUS_VERB[move.statusEffect] || move.statusEffect;
          await this._say(`${defPrefix}${defName} was ${verb}!`, 850);
        } else {
          await this._say('But it failed!', 850);
        }
        atkModel.play('Idle');
        return 'ok';
      }

      // Fallback for any other status move so it triggers bespoke VFX & exits cleanly
      audio.playStatus?.('generic');
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove(mid || mname || 'status', fromPos, toPos, {
        style: move.vfx || move.type || 'Status',
        move,
        animOff,
      });
      await this._wait(320, true);
      await this._say(`${atkPrefix}${atkName}'s ${move.name} took effect!`, 850);
      atkModel?.play('Idle');
      return 'ok';
    }

    // Attacking moves: bespoke travel trajectory & guaranteed base restoration
    const travelStyle =
      choreo.travelStyle && choreo.travelStyle !== 'none'
        ? choreo.travelStyle
        : this._isContactMove(move)
        ? 'lunge'
        : 'none';
    const shouldTravel = travelStyle !== 'none';
    const restorePositions = async () => {
      if (shouldTravel) {
        await animateSkillTrajectory(atkModel, defModel, atkBasePos, defBasePos, travelStyle, 'return', animOff);
      }
      if (atkModel?.root && atkBasePos) {
        atkModel.root.position.copy(atkBasePos);
        faceTargetYaw(atkModel.root, atkBasePos, defBasePos);
      }
      if (defModel?.root && defBasePos) {
        defModel.root.position.copy(defBasePos);
        faceTargetYaw(defModel.root, defBasePos, atkBasePos);
      }
    };

    const contactTravel = shouldTravel && travelStyle !== 'recoil_blast' && travelStyle !== 'hover_cast';
    const minForward = contactTravel || this._isContactMove(move) ? 0.42 : 0;
    fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos, minForward);
    const travelMs = Number(this.battleVfx?.playMoveTravel(move, fromPos, toPos, { animOff })) || 0;
    const travelWaitMs = travelMs > 0 ? Math.min(1800, travelMs) : animOff ? 80 : 280;
    if (choreo.castJuice) {
      const castDur = animOff ? 0.18 : Math.max(0.38, Math.min(0.75, (travelMs + 140) / 1000));
      atkModel?.triggerJuice?.(choreo.castJuice, {
        ...choreo.castOpts,
        duration: castDur,
      });
    }
    audio.playMoveTravel?.(vfxInfo.archetype, vfxInfo.style, travelWaitMs / 1000);
    const travelPromise = this._waitRealMs(travelWaitMs);
    if (shouldTravel) {
      await Promise.all([
        travelPromise,
        animateSkillTrajectory(atkModel, defModel, atkBasePos, defBasePos, travelStyle, 'forward', animOff),
      ]);
    } else {
      await travelPromise;
    }

    const defTypes = this._getEntityTypes(defender);
    const eff = getTypeEffectiveness(move.type, defTypes);

    // 0× Type Immunity check
    if (eff === 0 && mid !== 'counter') {
      const targetKey = isPlayerAttack ? 'enemy' : 'player';
      const defLabel = isPlayerAttack ? `${defPrefix}${defName}` : defName;
      const hpBefore = attacker.hp;
      if (isExplode) attacker.hp = 0;
      if (isJumpCrash) attacker.hp = Math.max(0, attacker.hp - 1);
      audio.playStatus?.('generic');
      this._emitUI(moveAnnounce, {
        hitEvent: { target: targetKey, dmg: 0, crit: false, eff: 0, moveType: move.type, ts: Date.now() },
      });
      await restorePositions();
      await this._say(`It doesn't affect ${defLabel}...`, 850);
      if (isExplode && hpBefore > 0) {
        await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
      } else if (isJumpCrash && attacker.hp < hpBefore) {
        await this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150);
      }
      if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
      atkModel.play('Idle');
      return 'ok';
    }

    // OHKO Moves (Fissure, Guillotine, Horn Drill)
    if (isOhko) {
      if (this._effectiveSpd(attacker) < this._effectiveSpd(defender)) {
        await restorePositions();
        await this._say('But it failed!', 850);
        atkModel.play('Idle');
        return 'ok';
      }
      const ohkoAcc = (30 * accStageMult(attacker.accStage)) / accStageMult(defender.evaStage);
      if (Math.random() * 100 >= ohkoAcc) {
        atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
        audio.playMiss?.();
        await restorePositions();
        await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
        atkModel.play('Idle');
        return 'ok';
      }
      const hpBefore = defender.hp;
      const ohkoDmg = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, ohkoDmg, move.type);
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 180);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff: 2,
        crit: true,
        hitIndex: 0,
        totalHits: 1,
        isOhko: true,
        isExplode: false,
        animOff,
      });
      this._triggerSkillCameraAccent(move, 'impact', animOff);
      audio.playCrit?.() ?? audio.playSuperEffective();
      audio.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode: false,
        isOhko: true,
      });
      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: ohkoDmg,
          crit: true,
          eff: 2,
          moveType: move.type,
          ts: Date.now() + 99,
        },
      });
      await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
      atkModel.play('Idle');
      defModel.play('Idle');
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
          800
        );
      } else {
        await this._say("It's a one-hit KO!", 900);
      }
      return 'ok';
    }

    // Counter
    if (mid === 'counter' || mname === 'counter') {
      if (
        atkVol.lastDamageTaken > 0 &&
        (atkVol.lastDamageType === 'Normal' || atkVol.lastDamageType === 'Fighting')
      ) {
        const counterDmg = atkVol.lastDamageTaken * 2;
        const hpBefore = defender.hp;
        const hitRes = this._applyDamageToTarget(defender, defVol, counterDmg, 'Fighting');
        const hpLost = Math.max(0, hpBefore - defender.hp);
        this._playDefHitReaction(defModel, choreo.hitJuice);
        defModel?.flash(0xffffff, animOff ? 70 : 150);
        this.battleVfx?.playMoveImpact(move, toPos, {
          eff: 1,
          crit: false,
          hitIndex: 0,
          totalHits: 1,
          isOhko: false,
          isExplode: false,
          animOff,
        });
        audio.playHit();
        audio.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
          isExplode: false,
          isOhko: false,
        });
        this._emitUI(moveAnnounce, {
          hitEvent: {
            target: isPlayerAttack ? 'enemy' : 'player',
            dmg: counterDmg,
            crit: false,
            eff: 1,
            moveType: move.type || 'Fighting',
            ts: Date.now() + 99,
          },
        });
        await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
        atkModel.play('Idle');
        defModel.play('Idle');
        if (hitRes.hitSubstitute) {
          await this._say(
            hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
            800
          );
        }
        return 'ok';
      }
      await restorePositions();
      await this._say('But it failed!', 850);
      atkModel.play('Idle');
      return 'ok';
    }

    // Dream Eater requires sleeping target
    if ((mid === 'dream_eater' || mname === 'dreameater') && defender.status !== 'sleep') {
      await restorePositions();
      await this._say('But it failed!', 850);
      atkModel.play('Idle');
      return 'ok';
    }

    // Fixed / Level / Psywave Damage
    let fixedDmg = null;
    if (mid === 'dragon_rage' || mname === 'dragonrage') {
      fixedDmg = 40;
    } else if (mid === 'sonicboom' || mid === 'sonic_boom' || mname === 'sonicboom') {
      fixedDmg = 20;
    } else if (
      mid === 'night_shade' ||
      mid === 'seismic_toss' ||
      mname === 'nightshade' ||
      mname === 'seismictoss'
    ) {
      fixedDmg = Math.max(1, Number(attacker.level) || 1);
    } else if (mid === 'super_fang' || mname === 'superfang') {
      fixedDmg = Math.max(1, Math.floor(defender.hp / 2));
    } else if (move.psywave || mid === 'psywave' || mid === 'tm_psywave' || mname === 'psywave') {
      fixedDmg = Math.max(1, Math.floor(Math.random() * Math.floor((attacker.level || 1) * 1.5)) + 1);
    }

    if (fixedDmg !== null) {
      const hpBefore = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, fixedDmg, move.type);
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff,
        crit: false,
        hitIndex: 0,
        totalHits: 1,
        isOhko: false,
        isExplode: false,
        animOff,
      });
      this._triggerSkillCameraAccent(move, 'impact', animOff);
      audio.playHit();
      audio.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode: false,
        isOhko: false,
      });
      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: fixedDmg,
          crit: false,
          eff: 1,
          moveType: move.type,
          ts: Date.now() + 99,
        },
      });
      await Promise.all([restorePositions(), this._waitHpDrain(hpLost, defender.maxHp, 200)]);
      atkModel.play('Idle');
      defModel.play('Idle');
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke ? 'The substitute faded!' : `The substitute took damage for ${defName}!`,
          800
        );
      }
      return 'ok';
    }

    const attackerSpecies = SPECIES[attacker?.speciesId];
    const atkTypes = this._getEntityTypes(attacker);
    const stab = atkTypes.includes(move.type) ? 1.5 : 1.0;
    const isSpecial = move.category === 'special';
    const baseCrit = Math.min(0.996, (attackerSpecies?.baseStats?.spd || attacker?.spd || 50) / 512);
    const critChance = Math.min(
      0.996,
      baseCrit * (move.highCrit ? 4 : 1) * (atkVol.focusEnergy ? 4 : 1)
    );
    const plannedHits = this._rollMultiHitCount(move.multiHit);

    let totalDmg = 0;
    let actualHits = 0;
    let anyCrit = false;
    let lastHitRes = null;
    let lastHitLoss = 0;
    let explodeDrained = false;
    let explodeHpLoss = 0;

    for (let h = 0; h < plannedHits; h++) {
      if (defender.hp <= 0) break;

      const isCrit = Math.random() < critChance;
      if (isCrit) anyCrit = true;

      const atkStageRaw = attacker[isSpecial ? 'spAtkStage' : 'atkStage'] || 0;
      const defStageRaw = defender[isSpecial ? 'spDefStage' : 'defStage'] || 0;
      // Verbatim Gen 1: Critical hits ignore ALL stat stages (positive AND negative) AND screens
      const atkStageCalc = isCrit ? 0 : atkStageRaw;
      const defStageCalc = isCrit ? 0 : defStageRaw;
      const effAtk = isSpecial
        ? this._effectiveSpAtk(attacker, atkStageCalc)
        : this._effectiveAtk(attacker, atkStageCalc);
      let effDef = Math.max(
        1,
        isSpecial
          ? this._effectiveSpDef(defender, defStageCalc)
          : this._effectiveDef(defender, defStageCalc)
      );
      if (isExplode && !isSpecial) {
        effDef = Math.max(1, Math.floor(effDef / 2));
      }

      const critFactor = isCrit ? 2 : 1;
      const levelTerm = Math.floor((2 * attacker.level * critFactor) / 5) + 2;
      const baseDmg =
        Math.floor(Math.floor((levelTerm * move.power * effAtk) / Math.max(1, effDef)) / 50) + 2;
      const hasScreen = isSpecial ? defVol.lightScreen > 0 : defVol.reflect > 0;

      let dmg = baseDmg;
      if (!isCrit && hasScreen) {
        dmg = Math.max(1, Math.floor(dmg * 0.5));
      }
      if (stab > 1) {
        dmg = Math.floor(dmg * stab);
      }
      dmg = Math.floor(dmg * eff);
      const randRoll = (217 + Math.floor(Math.random() * 39)) / 255;
      dmg = Math.max(1, Math.floor(dmg * randRoll));

      const hitHpBefore = defender.hp;
      lastHitRes = this._applyDamageToTarget(defender, defVol, dmg, move.type);
      lastHitLoss = Math.max(0, hitHpBefore - defender.hp);
      totalDmg += dmg;
      actualHits += 1;

      if (h > 0) {
        const hitJuiceKey = choreo.castJuice || choreo.windupJuice;
        const hitJuiceOpts = choreo.castJuice ? choreo.castOpts : choreo.windupOpts;
        atkModel?.triggerJuice?.(hitJuiceKey, {
          ...hitJuiceOpts,
          duration: animOff ? 0.08 : 0.19,
        });
      }
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff,
        crit: isCrit,
        hitIndex: h,
        totalHits: plannedHits,
        isOhko: false,
        isExplode,
        animOff,
      });
      if (h === 0) {
        this._triggerSkillCameraAccent(move, 'impact', animOff);
      }

      if (isExplode && h === 0 && attacker.hp > 0) {
        explodeHpLoss = attacker.hp;
        attacker.hp = 0;
        explodeDrained = true;
      }

      if (isCrit) {
        audio.playCrit?.() ??
          (eff > 1.05
            ? audio.playSuperEffective()
            : eff < 0.95
            ? audio.playNotVeryEffective?.() ?? audio.playHit()
            : audio.playHit());
      } else if (eff > 1.05) {
        audio.playSuperEffective();
      } else if (eff < 0.95) {
        audio.playNotVeryEffective?.() ?? audio.playHit();
      } else {
        audio.playHit();
      }
      audio.playMoveImpactAccent?.(vfxInfo.archetype, vfxInfo.style, {
        isExplode,
        isOhko: false,
      });

      this._emitUI(moveAnnounce, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg,
          crit: isCrit,
          eff,
          moveType: move.type,
          ts: Date.now() + 99 + h,
        },
      });

      if (plannedHits > 1 && h < plannedHits - 1 && defender.hp > 0) {
        const perHitWait = Math.max(360, calcHpDrainMs(lastHitLoss, defender.maxHp, speed));
        await this._waitRealMs(perHitWait);
        if (!this.active) return 'ended';
      }
    }

    await Promise.all([
      restorePositions(),
      this._waitHpDrain(lastHitLoss, defender.maxHp, 220),
      explodeDrained && explodeHpLoss > 0
        ? this._waitHpDrain(explodeHpLoss, attacker.maxHp, 220)
        : Promise.resolve(),
    ]);
    if (!this.active) return 'ended';
    atkModel?.play('Idle', { keepJuice: true });
    defModel?.play('Idle', { keepJuice: true });

    // Selfdestruct / Explosion fallback (only if not already drained at impact)
    if (isExplode && !explodeDrained) {
      const atkHpBefore = attacker.hp;
      attacker.hp = 0;
      if (atkHpBefore > 0) {
        this._emitUI(moveAnnounce);
        await this._waitHpDrain(atkHpBefore, attacker.maxHp, 150);
        if (!this.active) return 'ended';
      }
    }

    let anyFollowUp = false;

    if (lastHitRes?.hitSubstitute) {
      anyFollowUp = true;
      await this._say(
        lastHitRes.subBroke
          ? 'The substitute faded!'
          : `The substitute took damage for ${defName}!`,
        800
      );
      if (!this.active) return 'ended';
    } else if (lastHitRes?.rageRaised) {
      anyFollowUp = true;
      audio.playStatUp?.();
      await this._say(`${defPrefix}${defName}'s RAGE is building! Attack rose!`, 680);
      if (!this.active) return 'ended';
    }
    if (plannedHits > 1) {
      anyFollowUp = true;
      await this._say(`Hit ${actualHits} time${actualHits === 1 ? '' : 's'}!`, 750);
      if (!this.active) return 'ended';
    }
    if (anyCrit) {
      anyFollowUp = true;
      await this._say('A critical hit!', 850);
      if (!this.active) return 'ended';
    }
    if (eff > 1.05) {
      anyFollowUp = true;
      await this._say("It's super effective!", 850);
      if (!this.active) return 'ended';
    } else if (eff < 0.95) {
      anyFollowUp = true;
      await this._say("It's not very effective...", 850);
      if (!this.active) return 'ended';
    }

    // Fire-type damaging moves thaw a frozen defender immediately
    if (move.type === 'Fire' && defender.hp > 0 && defender.status === 'freeze') {
      defender.status = null;
      defender.statusTurns = 0;
      anyFollowUp = true;
      await this._say(`${defPrefix}${defName} was thawed out!`, 800);
      if (!this.active) return 'ended';
    }

    // Drain effect
    if (move.drain && totalDmg > 0 && attacker.hp > 0) {
      const healAmt = Math.max(1, Math.round(totalDmg * move.drain));
      const before = attacker.hp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
      const healed = attacker.hp - before;
      if (healed > 0) {
        anyFollowUp = true;
        audio.playHeal?.();
        this.battleVfx?.playStatusMove('drain', toPos, fromPos, {
          style: move.vfx || move.type || 'Grass',
          move,
          animOff,
        });
        await Promise.all([
          this._say(`Sucked health from ${defPrefix}${defName}!`, 750),
          this._waitHpDrain(healed, attacker.maxHp, 160),
        ]);
        if (!this.active) return 'ended';
      }
    }

    // Pay Day coins
    if (move.payDay) {
      const bonus = Math.max(5, (attacker.level || 5) * 5);
      this.payDayCoins += bonus;
      anyFollowUp = true;
      await this._say(`Coins scattered everywhere! (+₽${bonus})`, 750);
      if (!this.active) return 'ended';
    }

    // Recoil damage
    if (move.recoil && totalDmg > 0 && attacker.hp > 0) {
      const recoilDmg = Math.max(1, Math.round(totalDmg * move.recoil));
      const before = attacker.hp;
      attacker.hp = Math.max(0, attacker.hp - recoilDmg);
      const recoilLost = before - attacker.hp;
      atkModel?.triggerJuice?.('hit');
      atkModel?.flash(0xf97316, 150);
      anyFollowUp = true;
      await Promise.all([
        this._say(`${atkPrefix}${atkName} is hit with recoil!`, 750, {
          hitEvent: {
            target: isPlayerAttack ? 'player' : 'enemy',
            dmg: recoilDmg,
            crit: false,
            eff: 1,
            moveType: move.type,
            ts: Date.now() + 199,
          },
        }),
        this._waitHpDrain(recoilLost, attacker.maxHp, 160),
      ]);
      if (!this.active) return 'ended';
    }

    // Binding / Trapping moves (Wrap, Bind, Fire Spin, Clamp)
    const isTrapMove = Boolean(
      move.trap ||
        mid === 'wrap' ||
        mid === 'bind' ||
        mid === 'fire_spin' ||
        mid === 'clamp'
    );
    if (isTrapMove && defender.hp > 0 && defVol.substituteHp <= 0 && defVol.trappedTurns <= 0) {
      defVol.trappedTurns = 2 + Math.floor(Math.random() * 4);
      defVol.trappedMoveName = move.name;
      anyFollowUp = true;
      await this._say(`${defPrefix}${defName} was trapped by ${move.name}!`, 750);
      if (!this.active) return 'ended';
    }

    // Secondary status, confusion, flinch, stat drops on living defender (blocked by Substitute)
    if (defender.hp > 0 && defVol.substituteHp <= 0) {
      // Gen 1: a secondary status can't land on a target sharing the move's type
      // (Ember vs Fire, Ice Beam vs Ice, Poison Sting vs Poison, Body Slam vs Normal).
      const secondaryImmune =
        Boolean(move.type) && this._getEntityTypes(defender).includes(move.type);
      if (
        move.statusEffect &&
        !defender.status &&
        !secondaryImmune &&
        Math.random() < (move.statusChance ?? 0.15)
      ) {
        this._inflictStatus(defender, defModel, move.statusEffect);
        anyFollowUp = true;
        await this._say(`${defPrefix}${defName} was ${STATUS_VERB[move.statusEffect]}!`, 850);
        if (!this.active) return 'ended';
      }
      if (move.confuseChance && defVol.confused <= 0 && Math.random() < move.confuseChance) {
        defVol.confused = 2 + Math.floor(Math.random() * 4);
        anyFollowUp = true;
        await this._say(`${defPrefix}${defName} became confused!`, 800);
        if (!this.active) return 'ended';
      }
      if (move.flinchChance && Math.random() < move.flinchChance) {
        defVol.flinched = true;
      }
      if (move.targetStatDrop && Math.random() <= (move.statDropChance ?? 1.0)) {
        const dropMsg = this._applyTargetStatDrops(defender, move.targetStatDrop, defPrefix, defName, defVol);
        if (dropMsg) {
          anyFollowUp = true;
          await this._say(dropMsg, 800);
          if (!this.active) return 'ended';
        }
      }
    }

    // Rampage end-of-sequence confusion (Thrash, Petal Dance)
    if (isRampage && (await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName))) {
      anyFollowUp = true;
      if (!this.active) return 'ended';
    }

    // Recharge (e.g., Hyper Beam) when target survives
    if (move.recharge && defender.hp > 0 && attacker.hp > 0) {
      atkVol.recharge = true;
    }

    if (!anyFollowUp) {
      await this._wait(220);
    }
    return 'ok';
  }

  /** Ends a finished Thrash/Petal Dance lock with fatigue confusion. Returns true if it ended. */
  async _applyRampageFatigue(attacker, atkVol, atkPrefix, atkName) {
    if (!atkVol || attacker.hp <= 0 || atkVol.rampageTurns > 0 || !atkVol.rampageMove) return false;
    atkVol.rampageMove = null;
    if (atkVol.confused <= 0) {
      atkVol.confused = 2 + Math.floor(Math.random() * 4);
      await this._say(`${atkPrefix}${atkName} became confused due to fatigue!`, 850);
    }
    return true;
  }

  _inflictStatus(target, targetModel, effect) {
    target.status = effect;
    target.statusTurns = effect === 'sleep' ? 1 + Math.floor(Math.random() * 7) : 0;
    const pos = _tmpVecA.copy(targetModel.root.position);
    pos.y += 0.75;
    const style =
      effect === 'burn'
        ? 'Fire'
        : effect === 'paralyze'
        ? 'Electric'
        : effect === 'freeze'
        ? 'Ice'
        : effect === 'poison' || effect === 'toxic'
        ? 'Poison'
        : 'Status';
    this.battleVfx?.playStatusMove('statusInflict', pos, pos, {
      style,
      animOff: this.options?.battleAnims === false,
    });
    this._syncPersistentEffects();
    audio.playStatus?.(effect);
  }

  async throwJoeball(ballId = 'joeball', { demoGuaranteed = false } = {}) {
    if (this.busy || !this.active) return;

    if (!demoGuaranteed) {
      if (this.mode === 'trainer') {
        audio.playCatchFail();
        this._emitUI("You can't catch another trainer's Copollamon!");
        return;
      }
      if (this.unidentifiedGhost) {
        audio.playCatchFail?.();
        this._emitUI("It can't be caught! It's an unidentified GHOST!");
        return;
      }
    }

    const ball = ITEMS[ballId] || ITEMS.joeball;
    if (!demoGuaranteed) {
      const consumed = this.callbacks.consumeItem
        ? this.callbacks.consumeItem(ballId, 1)
        : ballId === 'joeball'
        ? this.callbacks.consumeJoeball?.()
        : false;

      if (!consumed) {
        this._emitUI(`No ${ball.name}s left! Visit Joe-Mart to stock up.`);
        return;
      }
    }

    this.busy = true;
    this._beginNonMoveTurn();
    this._emitUI(demoGuaranteed ? 'Old Man threw a Joeball!' : `You threw a ${ball.name}!`);

    if (this.joeballModel) {
      this.group.remove(this.joeballModel.root);
      this.joeballModel.dispose?.();
    }
    const ballModelUrl = getItemModelUrl(ballId) || '/models/joeball.glb';
    this.joeballModel = await instantiateModel(ballModelUrl, { targetHeight: 0.42 });
    const startPos = this._ballStartPos.copy(PLAYER_POS);
    startPos.x -= 0.4;
    startPos.y += 1.3;
    startPos.z += 0.9;
    this.joeballModel.root.position.copy(startPos);
    this.joeballModel.root.lookAt(this.camera.position.x, startPos.y, this.camera.position.z);
    this.group.add(this.joeballModel.root);

    this.camTargetPos.set(0.3, ARENA_ORIGIN.y + 1.45, 0.9);
    this.camTargetLook.set(WILD_POS.x, ARENA_ORIGIN.y + 0.55, WILD_POS.z);

    const apexPos = this._ballApexPos.copy(WILD_POS);
    apexPos.y += 1.35;
    const animOff = this.options?.battleAnims === false;
    audio.playThrow();
    this.battleVfx?.playCaptureThrow(startPos, apexPos, { ballId, animOff });
    const steps = animOff ? 8 : 22;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.joeballModel.root.position.lerpVectors(startPos, apexPos, t);
      this.joeballModel.root.position.y += Math.sin(t * Math.PI) * 1.15;
      this.joeballModel.root.rotation.x += 0.28;
      await this._wait(16, true);
    }

    this.joeballModel.play('Open', { loop: THREE.LoopOnce });
    audio.playBallPoof?.();
    this.battleVfx?.playCaptureAbsorb(_tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.65, WILD_POS.z), {
      ballId,
      animOff,
    });
    for (let i = 0; i < 10; i++) {
      const s = Math.max(0.01, 1 - i / 9);
      this.wildModel.root.scale.setScalar(s);
      await this._wait(24, true);
    }
    this.wildModel.root.visible = false;

    const groundOrbPos = this._ballGroundPos.copy(WILD_POS);
    const dropSteps = animOff ? 6 : 14;
    for (let i = 1; i <= dropSteps; i++) {
      const t = i / dropSteps;
      this.joeballModel.root.position.lerpVectors(apexPos, groundOrbPos, t * t);
      await this._wait(animOff ? 12 : 18, true);
    }
    audio.playBump?.();
    const bounceHeights = animOff ? [0.22] : [0.58, 0.30, 0.12];
    const bounceDurations = animOff ? [6] : [14, 10, 7];
    for (let b = 0; b < bounceHeights.length; b++) {
      const h = bounceHeights[b];
      const bSteps = bounceDurations[b];
      for (let i = 1; i <= bSteps; i++) {
        const u = i / bSteps;
        this.joeballModel.root.position.copy(groundOrbPos);
        this.joeballModel.root.position.y += Math.sin(u * Math.PI) * h;
        this.joeballModel.root.rotation.x += 0.08 * (1 - b * 0.25);
        await this._wait(animOff ? 10 : 18, true);
      }
      audio.playBump?.();
    }
    this.joeballModel.root.position.copy(groundOrbPos);
    this.joeballModel.root.rotation.set(0, -0.6, 0);

    const sp = SPECIES[this.wildCreature.speciesId];
    const mult = ball.catchMult ?? 1.0;
    const isMasterBall = ballId === 'master_joeball' || ballId === 'masterball' || mult >= 50;
    const isGreatBall = ballId === 'great_joeball' || ballId === 'greatball';
    const isUltraBall = ballId === 'ultra_joeball' || ballId === 'ultraball';

    let caught = false;
    let wobbles = 0;

    if (demoGuaranteed || isMasterBall) {
      caught = true;
      wobbles = 3;
    } else {
      const rawCatchRate = sp?.catchRate ?? 45;
      const catchRate = rawCatchRate <= 1 ? Math.round(rawCatchRate * 255) : Math.round(rawCatchRate);
      const st = this.wildCreature.status;
      const statusBonus =
        st === 'sleep' || st === 'freeze'
          ? 25
          : st === 'burn' || st === 'paralyze' || st === 'poison' || st === 'toxic'
          ? 12
          : 0;
      const maxRand1 = isUltraBall ? 151 : isGreatBall ? 201 : 256;
      const rand1 = Math.floor(Math.random() * maxRand1);
      const maxHp = Math.max(1, Number(this.wildCreature.maxHp) || 1);
      const curHp = Math.max(1, Number(this.wildCreature.hp) || 1);
      const ballDiv = isGreatBall ? 8 : 12;
      const f = Math.min(
        255,
        Math.floor(((maxHp * 255) / ballDiv) / Math.max(1, Math.floor(curHp / 4)))
      );

      if (rand1 < statusBonus) {
        caught = true;
        wobbles = 3;
      } else if (rand1 - statusBonus <= catchRate) {
        const rand2 = Math.floor(Math.random() * 256);
        if (rand2 <= f) {
          caught = true;
          wobbles = 3;
        }
      }

      if (!caught) {
        const d = Math.floor((catchRate * 100) / (isGreatBall ? 200 : isUltraBall ? 150 : 255));
        const w =
          Math.floor((d * f) / 255) +
          (st === 'sleep' || st === 'freeze' ? 10 : st ? 5 : 0);
        if (w < 10) wobbles = 0;
        else if (w < 30) wobbles = 1;
        else if (w < 70) wobbles = 2;
        else wobbles = 3;
      }
    }

    for (let w = 0; w < wobbles; w++) {
      this._emitUI(`Wobble${'.'.repeat(w + 1)}`);
      audio.playWobble();
      this.joeballModel.play('Wobble', { loop: THREE.LoopOnce });
      this.battleVfx?.playCaptureWobble(_tmpVecA.set(groundOrbPos.x, groundOrbPos.y + 0.25, groundOrbPos.z), w, {
        animOff,
      });
      await this._wait(1100, true);
    }

    const wildName = getDisplayName(this.wildCreature);

    if (caught) {
      audio.setLowHpAlarm?.(false);
      await this._wait(620, true);
      audio.playBallClick?.();
      await this._wait(360, true);
      audio.playCatchSuccess();
      this.battleVfx?.playCaptureSuccess(_tmpVecA.set(groundOrbPos.x, groundOrbPos.y + 0.35, groundOrbPos.z), {
        animOff,
      });
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

      if (demoGuaranteed) {
        await this._say(`Gotcha! ${wildName} was caught!`, 0, {
          waitForInput: true,
          minWaitMs: 2800,
        });
        this.busy = false;
        this.callbacks.onBattleEnd?.({
          outcome: 'demo_done',
          caughtCreature: null,
          isNewSpecies: false,
          rewardMoney: 0,
          payDayCoins: 0,
          badge: null,
          tmReward: null,
          evolutionsPending: [],
          pendingMoveLearns: [],
          trainerId: null,
        });
        return;
      }

      const { xpSummary, leveledUpAny } = this._distributeBattleXp(this.wildCreature, false);

      let isNewSpecies = false;
      if (typeof this.callbacks.isNewSpecies === 'function') {
        isNewSpecies = Boolean(this.callbacks.isNewSpecies(this.wildCreature.speciesId));
      } else if (this.joedexCaught instanceof Set) {
        isNewSpecies = !this.joedexCaught.has(this.wildCreature.speciesId);
      } else if (Array.isArray(this.joedexCaught)) {
        isNewSpecies = !this.joedexCaught.includes(this.wildCreature.speciesId);
      }

      this.playerModel?.triggerJuice?.('victory');
      await this._say(
        `Gotcha! ${wildName} (with Joe's face) was caught! ${xpSummary}`,
        0,
        { waitForInput: true, minWaitMs: 2800 }
      );
      if (leveledUpAny && this.active) {
        audio.playLevelUp?.();
        await this._wait(650, true);
      }
      this.busy = false;
      this.callbacks.onBattleEnd?.({
        outcome: 'caught',
        caughtCreature: this.wildCreature,
        isNewSpecies,
        rewardMoney: 0,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
    } else {
      audio.playCatchFail();
      audio.playBallPoof?.();
      const escapeTexts = [
        'The Copollamon broke free!',
        'Aww! It appeared to be caught!',
        'Shoot! It was so close too!',
        'Gah! It was so close!',
      ];
      this.joeballModel.play('Open', { loop: THREE.LoopOnce });
      this.wildModel.root.visible = true;
      this.wildModel.root.scale.setScalar(1);
      this.battleVfx?.playCaptureBreakout(_tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.65, WILD_POS.z), {
        animOff,
      });
      await this._say(escapeTexts[Math.min(3, Math.max(0, wobbles))], 900);
      this.group.remove(this.joeballModel.root);
      this.joeballModel.dispose?.();
      this.joeballModel = null;

      this._setHeroCamera();
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
    }
  }

  _battleStatKeys(battleStat) {
    switch (battleStat) {
      case 'atk':
        return ['atkStage'];
      case 'def':
        return ['defStage'];
      case 'spd':
        return ['spdStage'];
      case 'sp':
        return ['spAtkStage', 'spDefStage'];
      case 'acc':
        return ['accStage'];
      default:
        return [];
    }
  }

  _applyBattleStatItem(item, target, notes) {
    const labels = { atk: 'ATTACK', def: 'DEFENSE', spd: 'SPEED', sp: 'SPECIAL', acc: 'ACCURACY' };
    if (item.battleStat === 'crit') {
      this.playerVolatiles.focusEnergy = true;
      notes.push('getting pumped (4× Crit Rate)');
      return;
    }
    if (item.battleStat === 'guard') {
      this.playerVolatiles.mist = 5;
      notes.push('shrouded in Mist for 5 turns');
      return;
    }
    let rose = false;
    for (const key of this._battleStatKeys(item.battleStat)) {
      const prev = typeof target[key] === 'number' ? target[key] : 0;
      target[key] = Math.max(-6, Math.min(6, prev + 1));
      if (target[key] !== prev) rose = true;
    }
    const label = labels[item.battleStat] || String(item.battleStat).toUpperCase();
    notes.push(rose ? `${label} rose` : `${label} won't go any higher`);
  }

  async _finishWildEscape(message) {
    audio.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
    audio.playRun ? audio.playRun() : audio.playSelect();
    await this._say(message, 850);
    this.busy = false;
    this.callbacks.onBattleEnd?.({
      outcome: 'ran',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney: 0,
      payDayCoins: this.payDayCoins,
      badge: null,
      tmReward: null,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: null,
    });
  }

  async useItemInBattle(itemId, targetPartyIdx) {
    if (this.busy || !this.active) return;
    const item = ITEMS[itemId];
    const isFlute = itemId === 'poke_flute';
    const activeOnly = Boolean(item?.battleStat || item?.escapeWild || isFlute);
    const target = this.party[targetPartyIdx] ?? (activeOnly ? this.playerCreature : null);
    if (!item || !target) return;
    const targetName = getDisplayName(target);
    const stageKeys = this._battleStatKeys(item.battleStat);

    // Validate before consuming
    if (isFlute) {
      if (!this.callbacks?.hasKeyItem?.('poke_flute')) {
        this._emitUI("You don't have the JOE FLUTE!");
        return;
      }
      this.busy = true;
      this._beginNonMoveTurn();
      audio.playFlute?.();
      await this._say('Played the JOE FLUTE!', 1200);
      let wokeAny = false;
      if (this.playerCreature && this.playerCreature.hp > 0 && this.playerCreature.status === 'sleep') {
        this.playerCreature.status = null;
        this.playerCreature.statusTurns = 0;
        wokeAny = true;
      }
      if (this.wildCreature && this.wildCreature.hp > 0 && this.wildCreature.status === 'sleep') {
        this.wildCreature.status = null;
        this.wildCreature.statusTurns = 0;
        wokeAny = true;
      }
      if (wokeAny) {
        await this._say('All sleeping Copollamons woke up!', 950);
      } else {
        await this._say("Now, that's a catchy tune!", 900);
      }
      const fluteEnemyRes = await this._enemyTurn();
      if (fluteEnemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const fluteEndRes = await this._applyEndOfTurnStatus();
        if (fluteEndRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
      return;
    }
    if (item.escapeWild) {
      if (this.mode === 'trainer') {
        this._emitUI("There's no running from a Trainer battle!");
        return;
      }
    } else if (item.battleStat) {
      if (target !== this.playerCreature || target.hp <= 0) {
        this._emitUI(`${item.name} can only be used on the active Copollamon!`);
        return;
      }
      const vol = this.playerVolatiles;
      const capped =
        item.battleStat === 'guard'
          ? vol.mist > 0
          : item.battleStat === 'crit'
            ? vol.focusEnergy
            : stageKeys.every((k) => (target[k] ?? 0) >= 6);
      if (capped) {
        this._emitUI(`It won't have any effect on ${targetName}!`);
        return;
      }
    } else if (item.revive) {
      if (target.hp > 0) {
        this._emitUI(`${targetName} hasn't fainted!`);
        return;
      }
    } else {
      if (target.hp <= 0) {
        this._emitUI(`${targetName} has fainted! Use a Revive instead.`);
        return;
      }
      const hasConf = target === this.playerCreature && this.playerVolatiles.confused > 0;
      const isFullRestore = Boolean(item.fullRestore || (item.heal && item.curesStatus));
      if (isFullRestore) {
        if (target.hp >= target.maxHp && !target.status && !hasConf) {
          this._emitUI(`${targetName} is already at full health!`);
          return;
        }
      } else {
        if (item.heal && !item.curesStatusType && !item.restorePp && target.hp >= target.maxHp) {
          this._emitUI(`${targetName} already has full HP!`);
          return;
        }
        if (item.curesStatus && !item.heal && !target.status && !hasConf) {
          this._emitUI(`${targetName} doesn't have any status condition!`);
          return;
        }
      }
      if (
        item.curesStatusType &&
        !(
          target.status === item.curesStatusType ||
          (item.curesStatusType === 'poison' && target.status === 'toxic')
        )
      ) {
        this._emitUI(`It won't have any effect on ${targetName}!`);
        return;
      }
      if (item.restorePp) {
        const needsPp =
          Array.isArray(target.moves) &&
          target.moves.some((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15));
        if (!needsPp) {
          this._emitUI(`${targetName}'s moves already have full PP!`);
          return;
        }
      }
    }

    const ok = this.callbacks.consumeItem?.(itemId, 1);
    if (!ok) {
      this._emitUI(`No ${item.name} left!`);
      return;
    }

    this.busy = true;
    this._beginNonMoveTurn();
    const notes = [];
    if (item.escapeWild) {
      this._playBattleItemPop(itemId, PLAYER_POS);
      audio.playSelect?.();
      if (this.battleMeta?.staticId === 'tower_marowak') {
        audio.setLowHpAlarm?.(false);
        clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
        clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
        await this._say(
          `Used ${item.name}! The restless spirit was soothed and ascended peacefully!`,
          1100
        );
        this.busy = false;
        this.callbacks.onBattleEnd?.({
          outcome: 'calmed_doll',
          calmedWithDoll: true,
          caughtCreature: null,
          isNewSpecies: false,
          rewardMoney: 0,
      payDayCoins: this.payDayCoins,
          badge: null,
          tmReward: null,
          evolutionsPending: this.evolutionsPending,
          pendingMoveLearns: this.pendingMoveLearns,
          trainerId: null,
        });
        return;
      }
      await this._say(`Used ${item.name}! The wild foe was distracted by the decoy!`, 850);
      await this._finishWildEscape('Got away safely!');
      return;
    }
    if (item.battleStat) {
      this._applyBattleStatItem(item, target, notes);
      audio.playStatUp?.() ?? audio.playHeal();
      const pPos = _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.75, PLAYER_POS.z);
      this.battleVfx?.playStatusMove('statUp', pPos, pPos, {
        style: 'Status',
        animOff: this.options?.battleAnims === false,
      });
      this._playBattleItemPop(itemId, PLAYER_POS);
      await this._say(`Used ${item.name} on ${targetName}: ${notes.join(', ')}!`, 850);
      const statEnemyRes = await this._enemyTurn();
      if (statEnemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const statEndRes = await this._applyEndOfTurnStatus();
        if (statEndRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
      return;
    }
    let healedHpAmt = 0;
    if (item.revive) {
      target.hp = Math.max(1, Math.round(target.maxHp * item.revive));
      target.status = null;
      target.statusTurns = 0;
      healedHpAmt = target.hp;
      notes.push(`revived with ${target.hp} HP`);
    } else if (item.fullRestore) {
      const before = target.hp;
      target.hp = target.maxHp;
      if (target.hp > before) {
        healedHpAmt = target.hp - before;
        notes.push(`restored ${healedHpAmt} HP`);
      }
      if (target.status) {
        target.status = null;
        target.statusTurns = 0;
        if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (target === this.playerCreature && this.playerVolatiles.confused > 0) {
        this.playerVolatiles.confused = 0;
        notes.push('cured confusion');
      }
    }
    if (!item.fullRestore && item.heal) {
      const before = target.hp;
      target.hp = Math.min(target.maxHp, target.hp + item.heal);
      healedHpAmt = Math.max(healedHpAmt, target.hp - before);
      notes.push(`restored ${target.hp - before} HP`);
    }
    if (!item.fullRestore && item.curesStatus) {
      if (target.status) {
        target.status = null;
        target.statusTurns = 0;
        if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
        notes.push('cured status');
      }
      if (target === this.playerCreature && this.playerVolatiles.confused > 0) {
        this.playerVolatiles.confused = 0;
        notes.push('cured confusion');
      }
    }
    if (
      item.curesStatusType &&
      (target.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && target.status === 'toxic'))
    ) {
      const cured = target.status === 'toxic' ? 'poison' : item.curesStatusType;
      target.status = null;
      target.statusTurns = 0;
      if (target === this.playerCreature) this.playerVolatiles.toxicCounter = 0;
      notes.push(`cured ${cured}`);
    }
    if (item.restorePp && item.restoreAllMoves && Array.isArray(target.moves)) {
      let totalRestored = 0;
      for (const m of target.moves) {
        const maxPp = m.maxPp ?? 15;
        const beforePp = m.pp ?? maxPp;
        m.pp = Math.min(maxPp, beforePp + item.restorePp);
        totalRestored += m.pp - beforePp;
      }
      notes.push(`restored ${totalRestored} PP across all moves`);
    } else if (item.restorePp && Array.isArray(target.moves)) {
      let bestMove = null;
      let maxMissing = 0;
      for (const m of target.moves) {
        const maxPp = m.maxPp ?? 15;
        const curPp = m.pp ?? maxPp;
        const missing = maxPp - curPp;
        if (missing > maxMissing) {
          maxMissing = missing;
          bestMove = m;
        }
      }
      if (bestMove && maxMissing > 0) {
        const maxPp = bestMove.maxPp ?? 15;
        const beforePp = bestMove.pp ?? maxPp;
        bestMove.pp = Math.min(maxPp, beforePp + item.restorePp);
        notes.push(`restored ${bestMove.pp - beforePp} PP to ${bestMove.name}`);
      }
    }

    audio.playHeal();
    if (target === this.playerCreature) {
      const pPos = _tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.75, PLAYER_POS.z);
      this.battleVfx?.playStatusMove('heal', pPos, pPos, {
        style: 'Heal',
        animOff: this.options?.battleAnims === false,
      });
      this._playBattleItemPop(itemId, PLAYER_POS);
    }
    await Promise.all([
      this._say(`Used ${item.name} on ${targetName}: ${notes.join(', ')}!`, 850),
      target === this.playerCreature && healedHpAmt > 0
        ? this._waitHpDrain(healedHpAmt, target.maxHp, 150)
        : Promise.resolve(),
    ]);

    const enemyRes = await this._enemyTurn();
    if (enemyRes === 'ended') return;
    if (this.playerCreature.hp > 0) {
      const endRes = await this._applyEndOfTurnStatus();
      if (endRes === 'ended') return;
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
    }
  }

  async _swapPlayerCreature(partyIndex) {
    const next = this.party[partyIndex];
    if (!next || next.hp <= 0 || next === this.playerCreature) return false;

    audio.setLowHpAlarm?.(false);
    resetStages(this.playerCreature);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    this.playerCreature = next;
    resetStages(this.playerCreature);
    this.participants.add(next.uid || next.speciesId);

    const animOff = this.options?.battleAnims === false;
    await this._spawnPlayerModel(next.speciesId);
    this._setHeroCamera();
    audio.playBallPoof?.();
    this.playerModel?.triggerJuice?.('sendout');
    this.battleVfx?.playSendOut(_tmpVecA.set(PLAYER_POS.x, PLAYER_POS.y + 0.7, PLAYER_POS.z), next.type, {
      isLegendary: Boolean(SPECIES[next.speciesId]?.isLegendary),
      animOff,
    });
    await this._waitRealMs(animOff ? 40 : 120);
    if (!this.active) return false;
    audio.playCry?.(next.speciesId);
    await this._say(`Go! ${getDisplayName(next)}!`, 850);
    return true;
  }

  async switchCreature(partyIndex, freeSwitch = false) {
    if ((this.busy && !freeSwitch) || !this.active) return;
    const next = this.party[partyIndex];
    if (!next || next.hp <= 0 || next === this.playerCreature) return;

    this.busy = true;
    await this._swapPlayerCreature(partyIndex);

    if (!freeSwitch) {
      this._beginNonMoveTurn();
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
      }
    }
    if (this.playerCreature.hp > 0) {
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
    }
  }

  async tryRun() {
    if (this.busy || !this.active) return;
    if (this.mode === 'trainer') {
      audio.playCatchFail();
      this._emitUI("No! There's no running from a Trainer battle!");
      return;
    }

    this.busy = true;
    this._beginNonMoveTurn();
    this.escapeAttempts += 1;

    const playerSpd = this._effectiveSpd(this.playerCreature);
    const wildSpd = this._effectiveSpd(this.wildCreature);
    const escapeOdds =
      (playerSpd * 32) / Math.max(1, Math.floor(wildSpd / 4)) + 30 * this.escapeAttempts;
    const escaped =
      playerSpd >= wildSpd ||
      this.escapeAttempts >= 3 ||
      escapeOdds > Math.floor(Math.random() * 256);

    if (escaped) {
      audio.setLowHpAlarm?.(false);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);
      audio.playRun ? audio.playRun() : audio.playSelect();
      await this._say('Got away safely!', 0, { waitForInput: true, minWaitMs: 320 });
      this.busy = false;
      this.callbacks.onBattleEnd?.({
        outcome: 'ran',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney: 0,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
    } else {
      audio.playCatchFail?.();
      await this._say("Can't escape!", 850);
      const enemyRes = await this._enemyTurn();
      if (enemyRes === 'ended') return;
      if (this.playerCreature.hp > 0) {
        const endRes = await this._applyEndOfTurnStatus();
        if (endRes === 'ended') return;
        this._setHeroCamera();
        this.busy = false;
        this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      }
    }
  }

  _distributeBattleXp(enemy, isTrainer = false) {
    let recipients = this.party.filter(
      (c) => c && c.hp > 0 && this.participants.has(c.uid || c.speciesId)
    );
    if (recipients.length === 0 && this.playerCreature && this.playerCreature.hp > 0) {
      recipients = [this.playerCreature];
    }
    if (recipients.length === 0) {
      return { xpSummary: '', leveledUpAny: false, results: [] };
    }

    const enemySp = SPECIES[enemy?.speciesId];
    const baseExp = Number(enemySp?.baseExp ?? enemy?.baseExp ?? 64);
    const enemyLevel = Math.max(1, Number(enemy?.level) || 5);
    const trainerMult = isTrainer ? 1.5 : 1.0;
    const participantCount = Math.max(1, recipients.length);
    const hasExpAll = Boolean(this.callbacks?.hasKeyItem?.('exp_all'));
    const livingParty = this.party.filter((c) => c && c.hp > 0);
    const useExpAllSplit = hasExpAll && livingParty.length > recipients.length;

    let leveledUpAny = false;
    const notes = [];
    const results = [];

    const awardEntry = (c, baseShare, fromExpAll) => {
      const tradedMult = c.isTraded ? 1.5 : 1.0;
      const gain = Math.max(1, Math.floor(baseShare * tradedMult));
      const { leveledUp, statDeltas } = this._awardXpAndTrack(c, gain);
      if (leveledUp) leveledUpAny = true;
      const name = getDisplayName(c);
      const tradedTag = c.isTraded ? ' (Traded 1.5×)' : '';
      notes.push(
        `${name} +${gain} XP${tradedTag}${fromExpAll ? ' (EXP. ALL)' : ''}${leveledUp ? ` (Lv.${c.level}!)` : ''}`
      );
      results.push({
        creature: c,
        name,
        gain,
        tradedTag,
        fromExpAll,
        leveledUp,
        level: c.level,
        statDeltas: statDeltas || { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 },
      });
    };

    if (useExpAllSplit) {
      const rawPool = Math.max(1, Math.floor(((baseExp * enemyLevel) / 7) * trainerMult));
      const participantPool = rawPool * 0.5;
      const expAllShare = Math.max(1, Math.floor((rawPool * 0.5) / livingParty.length));
      const activeBaseShare = Math.max(1, Math.floor(participantPool / recipients.length)) + expAllShare;
      const recipientSet = new Set(recipients);

      for (const c of recipients) {
        awardEntry(c, activeBaseShare, false);
      }
      for (const c of livingParty) {
        if (!recipientSet.has(c)) {
          awardEntry(c, expAllShare, true);
        }
      }
    } else {
      for (const c of recipients) {
        const tradedMult = c.isTraded ? 1.5 : 1.0;
        const gain = Math.max(
          1,
          Math.floor(((baseExp * enemyLevel) / 7) * trainerMult * tradedMult / participantCount)
        );
        const { leveledUp, statDeltas } = this._awardXpAndTrack(c, gain);
        if (leveledUp) leveledUpAny = true;
        const name = getDisplayName(c);
        const tradedTag = c.isTraded ? ' (Traded 1.5×)' : '';
        notes.push(
          `${name} +${gain} XP${tradedTag}${leveledUp ? ` (Lv.${c.level}!)` : ''}`
        );
        results.push({
          creature: c,
          name,
          gain,
          tradedTag,
          fromExpAll: false,
          leveledUp,
          level: c.level,
          statDeltas: statDeltas || { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 },
        });
      }
    }

    return {
      xpSummary: notes.join(' • '),
      leveledUpAny,
      results,
    };
  }

  async _presentBattleXp(enemy, isTrainer = false) {
    const { results } = this._distributeBattleXp(enemy, isTrainer);
    for (const entry of results) {
      const expDurationMs = Math.round(700 * this._textSpeedMult());
      const stopExpSfx =
        typeof audio.playExpFill === 'function'
          ? audio.playExpFill(expDurationMs)
          : (audio.playExpTick?.(), null);
      try {
        await this._say(
          entry.fromExpAll
            ? `With EXP. ALL, ${entry.name} gained ${entry.gain} EXP. Points!${entry.tradedTag}`
            : `${entry.name} gained ${entry.gain} EXP. Points!${entry.tradedTag}`,
          1050
        );
      } finally {
        stopExpSfx?.();
      }

      if (entry.leveledUp) {
        audio.playLevelUp?.();
        const d = entry.statDeltas || {};
        await this._say(`${entry.name} grew to level ${entry.level}!`, 0, {
          waitForInput: true,
          minWaitMs: 650,
          levelUpBox: {
            name: entry.name,
            level: entry.level,
            stats: {
              maxHp: entry.creature.maxHp,
              atk: entry.creature.atk,
              def: entry.creature.def,
              spAtk: entry.creature.spAtk,
              spDef: entry.creature.spDef,
              spd: entry.creature.spd,
            },
            deltas: { ...d },
          },
        });
        this._emitUI(`${entry.name} grew to level ${entry.level}!`, { levelUpBox: null });
      }
    }
  }

  _awardXpAndTrack(creature, xpGain) {
    const res = awardCreatureXp(creature, xpGain);
    const leveledUp = typeof res === 'object' ? Boolean(res.leveledUp) : Boolean(res);
    const levelsGained =
      typeof res === 'object' ? Math.max(0, Number(res.levelsGained) || 0) : leveledUp ? 1 : 0;
    const statDeltas =
      typeof res === 'object' && res.statDeltas
        ? res.statDeltas
        : { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 };
    const canEvolveTo = typeof res === 'object' ? res.canEvolveTo : null;
    const pendingMoves =
      typeof res === 'object' && Array.isArray(res.pendingMoves) ? res.pendingMoves : [];

    if (leveledUp && canEvolveTo) {
      const existing = this.evolutionsPending.find((e) => e.creature.uid === creature.uid);
      if (existing) {
        existing.targetSpeciesId = canEvolveTo;
        existing.levelsGained = (existing.levelsGained || 0) + (levelsGained || 1);
      } else {
        this.evolutionsPending.push({
          creature,
          targetSpeciesId: canEvolveTo,
          levelsGained: levelsGained || 1,
        });
      }
    }
    if (pendingMoves.length > 0) {
      const existing = this.pendingMoveLearns.find((m) => m.creature.uid === creature.uid);
      if (existing) {
        for (const mv of pendingMoves) {
          if (!existing.moves.some((x) => x.id === mv.id)) {
            existing.moves.push(mv);
          }
        }
      } else {
        this.pendingMoveLearns.push({ creature, moves: [...pendingMoves] });
      }
    }
    return { leveledUp, statDeltas, canEvolveTo, pendingMoves };
  }

  async _animateFaintDrop(model, speciesId, durationMs = 680) {
    const animOff = this.options?.battleAnims === false;
    if (speciesId) {
      audio.playCry?.(speciesId, { fainted: true });
      await this._waitRealMs(animOff ? 90 : 480);
    }
    audio.playFaint?.();
    const faintPos = _tmpVecA.copy(model?.root?.position || WILD_POS);
    faintPos.y += 0.65;
    this.battleVfx?.playFaint(faintPos, SPECIES[speciesId]?.type || 'Normal', { animOff });
    if (!model?.root) {
      await this._wait(durationMs, true);
      return;
    }

    const totalMs = animOff ? Math.min(140, durationMs) : durationMs;
    const steps = animOff ? 5 : 18;
    const stepMs = Math.max(10, Math.round(totalMs / steps));
    const startY = model.root.position.y;
    const startRotX = model.root.rotation.x;

    model.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: true });
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const eased = t * t;
      model.root.position.y = startY - 1.45 * eased;
      model.root.rotation.x = startRotX + 0.55 * eased;
      await new Promise((r) => setTimeout(r, stepMs));
    }

    model.root.visible = false;
    model.root.position.y = startY;
    model.root.rotation.x = startRotX;
    await this._waitRealMs(animOff ? 40 : 240);
  }

  async _slideTrainerNpcForward() {
    this.camTargetPos.set(-0.25, ARENA_ORIGIN.y + 1.8, 2.75);
    this.camTargetLook.set(2.1, ARENA_ORIGIN.y + 1.0, -2.1);

    if (!this.trainerNpcModel?.root) return;
    const clips = Array.isArray(this.trainerNpcModel.clips) ? this.trainerNpcModel.clips : [];
    const clipName = clips.includes('Talk') ? 'Talk' : 'Challenge';
    this.trainerNpcModel.play?.(clipName, { loop: THREE.LoopRepeat });

    const startPos = this._lungeStartPos.copy(this.trainerNpcModel.root.position);
    const endPos = this._lungeEndPos.set(2.1, ARENA_ORIGIN.y + 0.02, -2.1);
    const animOff = this.options?.battleAnims === false;
    const steps = animOff ? 5 : 18;
    const stepMs = animOff ? 20 : 24;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const smooth = 1 - Math.pow(1 - t, 2);
      this.trainerNpcModel.root.position.lerpVectors(startPos, endPos, smooth);
      faceTargetYaw(this.trainerNpcModel.root, this.trainerNpcModel.root.position, PLAYER_POS);
      await new Promise((r) => setTimeout(r, stepMs));
    }
  }

  async _handleEnemyFainted() {
    await this._animateFaintDrop(this.wildModel, this.wildCreature?.speciesId);
    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

    if (this.playerCreature && this.playerCreature.hp <= 0) {
      audio.setLowHpAlarm?.(false);
      await this._animateFaintDrop(this.playerModel, this.playerCreature?.speciesId);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      await this._say(`${getDisplayName(this.playerCreature)} fainted!`, 1050);
    }

    const isTrainer = this.mode === 'trainer';
    const hasMoreFoes = isTrainer && this.enemyIndex + 1 < this.enemyTeam.length;
    const wildName = getDisplayName(this.wildCreature);

    // Wild / Legendary battle victory (pokered .wild_win: start victory fanfare immediately after drop)
    if (!isTrainer) {
      audio.setLowHpAlarm?.(false);
      const wildLabel = this.mode === 'legendary' ? `Legendary ${wildName}` : `Wild ${wildName}`;
      // Double KO (Explosion, recoil, Struggle) with nobody left standing is a blackout, not a win.
      const partyWiped =
        this.playerCreature && this.playerCreature.hp <= 0 && !this.party.some((c) => c && c.hp > 0);
      if (partyWiped) {
        await this._say(`${wildLabel} fainted!`, 1050);
        await this._handlePlayerFainted({ alreadyAnnounced: true });
        return;
      }
      audio.playMusic?.('victory');
      this.playerModel?.triggerJuice?.('victory');
      await this._say(`${wildLabel} fainted!`, 1050);
      await this._presentBattleXp(this.wildCreature, false);
      await this._wait(1350);

      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
      const rewardMoney = Math.round(25 + this.wildCreature.level * 5);
      this.busy = false;
      this.callbacks.onBattleEnd?.({
        outcome: 'win',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney,
      payDayCoins: this.payDayCoins,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: null,
      });
      return;
    }

    // Trainer battle fainted foe message + EXP distribution
    await this._say(`Enemy ${wildName} fainted!`, 1050);
    await this._presentBattleXp(this.wildCreature, true);

    if (this.playerCreature && this.playerCreature.hp <= 0) {
      const nextHealthyIdx = await this._chooseFaintReplacement();
      if (!this.active) return;
      if (nextHealthyIdx >= 0) {
        await this._swapPlayerCreature(nextHealthyIdx);
      } else {
        await this._handlePlayerFainted({ alreadyAnnounced: true });
        return;
      }
    }

    // Trainer battle multi-creature progression
    if (hasMoreFoes) {
      const nextEnemy = this.enemyTeam[this.enemyIndex + 1];
      const nextName = getDisplayName(nextEnemy);
      const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';

      // Battle Style: 'shift' prompts player to switch before trainer sends next creature
      const hasOtherHealthy = this.party.some(
        (c) => c.hp > 0 && c !== this.playerCreature && c.uid !== this.playerCreature?.uid
      );
      if (this.options?.battleStyle === 'shift' && hasOtherHealthy) {
        const chosenIdx = await this._promptShiftSwitch({
          nextSpeciesName: nextName,
          trainerName: trainerDisplay,
          nextLevel: nextEnemy.level,
        });
        if (
          typeof chosenIdx === 'number' &&
          chosenIdx >= 0 &&
          chosenIdx < this.party.length &&
          this.party[chosenIdx]?.hp > 0 &&
          this.party[chosenIdx] !== this.playerCreature
        ) {
          await this._swapPlayerCreature(chosenIdx);
        }
      } else {
        await this._say(`${trainerDisplay} is about to use ${nextName}!`, 900);
      }

      this.enemyIndex += 1;
      this.wildCreature = nextEnemy;
      resetStages(nextEnemy);
      clearCreatureVolatiles(this.enemyVolatiles, nextEnemy);
      this.participants = new Set(
        this.playerCreature && this.playerCreature.hp > 0
          ? [this.playerCreature.uid || this.playerCreature.speciesId]
          : []
      );
      const animOff = this.options?.battleAnims === false;
      this.trainerNpcModel?.play('Challenge', { loop: THREE.LoopOnce });
      await this._spawnWildModel(this.wildCreature.speciesId);
      this._setHeroCamera();
      audio.playBallPoof?.();
      this.wildModel?.triggerJuice?.('sendout');
      this.battleVfx?.playSendOut(
        _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
        this.wildCreature.type,
        {
          isLegendary: Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary),
          animOff,
        }
      );
      this._syncPersistentEffects();
      await this._waitRealMs(animOff ? 40 : 120);
      if (!this.active) return;
      audio.playCry?.(this.wildCreature.speciesId);
      await this._say(
        `${trainerDisplay} sent out ${nextName} (Lv.${this.wildCreature.level})!`,
        1000
      );
      this.trainerNpcModel?.play('Idle');
      this._setHeroCamera();
      this.busy = false;
      this._emitUI(`What will ${getDisplayName(this.playerCreature)} do?`);
      return;
    }

    // Final trainer foe defeated (TrainerBattleVictory in core.asm L915-958)
    audio.setLowHpAlarm?.(false);
    clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);
    const rewardMoney = this.trainer?.rewardMoney ?? 250;
    const badge = this.trainer?.badgeId || this.trainer?.badge || null;
    const tmReward = this.trainer?.tmReward || null;
    const trainerDisplay = this.trainerDisplayName || this.trainer?.name || 'Trainer';

    const winTrack =
      this.trainer?.isChampion ||
      this.trainer?.isGymLeader ||
      String(this.trainer?.id || '').startsWith('e4_')
        ? 'gymVictory'
        : 'trainerVictory';
    audio.playMusic?.(winTrack);
    this.playerModel?.triggerJuice?.('victory');

    await this._slideTrainerNpcForward();
    await this._say(`${this.playerName} defeated ${trainerDisplay}!`, 950);

    const rawQuote = Array.isArray(this.trainer?.dialogueAfter) ? this.trainer.dialogueAfter[0] : null;
    const quote = rawQuote ? this._formatDialogueText(rawQuote) : '';
    if (quote) {
      await this._say(quote, 0, { waitForInput: true, minWaitMs: 350 });
    }

    await this._say(`${this.playerName} got ₽${rewardMoney} for winning!`, 1100);

    if (badge) {
      const badgeName = trainersMod.BADGES?.[badge]?.name || badge;
      audio.playBadge?.();
      await this._say(`${this.playerName} received the ${badgeName}!`, 0, {
        waitForInput: true,
        minWaitMs: 1400,
      });
    }

    this.busy = false;
    this.callbacks.onBattleEnd?.({
      outcome: 'win',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney,
      payDayCoins: this.payDayCoins,
      badge,
      tmReward,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: this.trainer?.id || null,
      dialogueShownInBattle: Boolean(quote),
      badgeAnnouncedInBattle: Boolean(badge),
    });
  }

  /**
   * Let the player pick who replaces a fainted creature (no cancel). Auto-picks when only one
   * candidate remains. Returns -1 when nobody is left.
   */
  async _chooseFaintReplacement() {
    const healthy = [];
    this.party.forEach((c, i) => {
      if (c && c.hp > 0 && c !== this.playerCreature) healthy.push(i);
    });
    if (healthy.length === 0) return -1;
    if (healthy.length === 1) return healthy[0];
    const idx = await this._promptShiftSwitch({
      forced: true,
      trainerName: '',
      nextSpeciesName: getDisplayName(this.wildCreature),
      nextLevel: this.wildCreature?.level,
    });
    const pick = typeof idx === 'number' ? this.party[idx] : null;
    if (pick && pick.hp > 0 && pick !== this.playerCreature) return idx;
    return healthy[0];
  }

  async _handlePlayerFainted({ alreadyAnnounced = false } = {}) {
    audio.setLowHpAlarm?.(false);
    if (!alreadyAnnounced) {
      await this._animateFaintDrop(this.playerModel, this.playerCreature?.speciesId);
      clearCreatureVolatiles(this.playerVolatiles, this.playerCreature);

      await this._say(`${getDisplayName(this.playerCreature)} fainted!`, 1050);
    }

    const nextIdx = await this._chooseFaintReplacement();
    if (!this.active) return;
    if (nextIdx >= 0) {
      await this.switchCreature(nextIdx, true);
      return;
    }

    clearCreatureVolatiles(this.enemyVolatiles, this.wildCreature);

    // No healthy party members remain
    if (this.trainer?.id === 'rival_lab') {
      // Special Oak's Lab Rival 1 case (core.asm L1136-1149): do NOT black out!
      await this._slideTrainerNpcForward();
      await this._say('Yeah! Am I great or what?', 1250);
      this.busy = false;
      this.callbacks.onBattleEnd?.({
        outcome: 'blackout',
        caughtCreature: null,
        isNewSpecies: false,
        rewardMoney: 0,
        payDayCoins: 0,
        badge: null,
        tmReward: null,
        evolutionsPending: this.evolutionsPending,
        pendingMoveLearns: this.pendingMoveLearns,
        trainerId: this.trainer?.id || null,
      });
      return;
    }

    audio.stopMusic?.();
    await this._say(`${this.playerName} is out of usable Copollamons!`, 1250, {
      blackoutFade: true,
    });

    audio.playBlackout?.();
    await this._say(`${this.playerName} blacked out!`, 0, {
      blackoutFade: true,
      waitForInput: true,
      minWaitMs: 650,
    });
    if (!this.active) return;
    this._emitUI(`${this.playerName} blacked out!`, {
      blackoutFade: true,
      blackoutFull: true,
    });
    await this._waitRealMs(1100);
    if (!this.active) return;

    this.busy = false;
    this.callbacks.onBattleEnd?.({
      outcome: 'blackout',
      caughtCreature: null,
      isNewSpecies: false,
      rewardMoney: 0,
      payDayCoins: 0,
      badge: null,
      tmReward: null,
      evolutionsPending: this.evolutionsPending,
      pendingMoveLearns: this.pendingMoveLearns,
      trainerId: this.trainer?.id || null,
    });
  }

  update(dt) {
    if (!this.active) return;
    this._elapsed += dt;
    this.playerModel?.update(dt);
    this.wildModel?.update(dt);
    this.trainerNpcModel?.update(dt);
    this.joeballModel?.update(dt);
    if (this.activeItemProp && this._itemPropAnim) {
      this._itemPropAnim.elapsed += dt;
      const p = Math.min(1, this._itemPropAnim.elapsed / this._itemPropAnim.duration);
      this.activeItemProp.update?.(dt);
      this.activeItemProp.root.rotation.y += dt * 4.2;
      this.activeItemProp.root.position.y = this._itemPropAnim.baseY + Math.sin(p * Math.PI * 0.65) * 0.38;
      const scalePop =
        p < 0.2
          ? 0.85 + (p / 0.2) * 0.25
          : p > 0.8
          ? Math.max(0.05, 1.1 * (1 - (p - 0.8) / 0.2))
          : 1.1 - (p - 0.2) * 0.1;
      this.activeItemProp.root.scale.setScalar(scalePop);
      if (p >= 1) {
        this._clearActiveItemProp();
      }
    }

    // Subtle faceted pad rim pulse
    const rimPulse = 0.52 + 0.16 * Math.sin(this._elapsed * 2.4);
    if (this.playerRimRing?.material) this.playerRimRing.material.opacity = rimPulse;
    if (this.wildRimRing?.material) {
      this.wildRimRing.material.opacity = 0.52 + 0.16 * Math.sin(this._elapsed * 2.4 + Math.PI * 0.6);
    }

    // Ambient low-poly faceted arena diamond motes
    if (this.arenaMotes && this._moteSeeds) {
      const dummy = this._moteDummy;
      for (let i = 0; i < this._moteSeeds.length; i++) {
        const s = this._moteSeeds[i];
        s.yOffset += s.speed * dt;
        if (s.yOffset > 5.0) s.yOffset = 0.3;
        const t = this._elapsed + s.phase;
        dummy.position.set(
          s.baseX + Math.sin(t * 0.9) * s.drift,
          ARENA_ORIGIN.y + s.yOffset,
          s.baseZ + Math.cos(t * 0.8) * s.drift
        );
        dummy.rotation.set(t * s.rotSpeedX, t * s.rotSpeedY, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        this.arenaMotes.setMatrixAt(i, dummy.matrix);
      }
      this.arenaMotes.instanceMatrix.needsUpdate = true;
    }

    // Arena light pulse (cinema dip + accent tint on shared scene lights)
    if (this._lightPulse) {
      this._lightPulse.elapsed += dt;
      const p = this._lightPulse.elapsed / this._lightPulse.duration;
      if (p >= 1) {
        this._lightPulse = null;
        if (this._sceneHemi) {
          this._sceneHemi.color.copy(this._baseFillColor);
          this._sceneHemi.intensity = this._baseFillIntensity;
        }
        if (this._sceneSun) {
          this._sceneSun.intensity = this._baseKeyIntensity;
        }
      } else {
        const env = p < 0.18 ? p / 0.18 : Math.pow(1 - (p - 0.18) / 0.82, 1.5);
        const dip = this._lightPulse.dipAmount * env;
        if (this._sceneHemi) {
          this._sceneHemi.intensity = Math.max(0.18, this._baseFillIntensity * (1 - dip));
          this._sceneHemi.color.copy(this._baseFillColor).lerp(this._lightPulse.color, 0.35 * env);
        }
        if (this._sceneSun) {
          this._sceneSun.intensity = Math.max(0.32, this._baseKeyIntensity * (1 - dip * 0.72));
        }
      }
    }

    // Camera FOV pulse + spring-damped skill camera accent
    let pulseDelta = 0;
    if (this._camPulse) {
      this._camPulse.elapsed += dt;
      const p = this._camPulse.elapsed / this._camPulse.duration;
      if (p >= 1) {
        this._camPulse = null;
      } else {
        pulseDelta = this._camPulse.zoomDelta * Math.sin(p * Math.PI);
      }
    }
    if (Math.abs(this._skillCamAccent) > 0.005) {
      this._skillCamAccent *= Math.exp(-9.5 * Math.min(0.1, Math.max(0, dt)));
      if (Math.abs(this._skillCamAccent) <= 0.005) this._skillCamAccent = 0;
    } else {
      this._skillCamAccent = 0;
    }
    const totalFovDelta = pulseDelta + this._skillCamAccent;
    if (Math.abs(totalFovDelta) > 0.005) {
      const targetFov = Math.max(24, Math.min(54, this._baseFov + totalFovDelta));
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.camera.fov !== this._baseFov) {
      this.camera.fov = this._baseFov;
      this.camera.updateProjectionMatrix();
    }

    // Smooth camera position, gentle idle drift & damped shake
    this.camCurrentPos.lerp(this.camTargetPos, Math.min(1, dt * 6));
    this.camCurrentLook.lerp(this.camTargetLook, Math.min(1, dt * 7));

    this._shakeOffset.set(0, 0, 0);
    if (this._camShake) {
      this._camShake.elapsed += dt;
      const p = this._camShake.elapsed / this._camShake.duration;
      if (p >= 1) {
        this._camShake = null;
      } else {
        const decay = (1 - p) * (1 - p);
        const amp = this._camShake.intensity * decay;
        this._shakeOffset.set(
          Math.sin(this._elapsed * 58.0) * amp,
          Math.cos(this._elapsed * 71.0) * amp * 0.75,
          Math.sin(this._elapsed * 43.0) * amp * 0.5
        );
      }
    }

    const driftX = Math.sin(this._elapsed * 0.42) * 0.14;
    const driftY = Math.cos(this._elapsed * 0.68) * 0.035;
    this.camera.position.set(
      this.camCurrentPos.x + driftX + this._shakeOffset.x,
      this.camCurrentPos.y + driftY + this._shakeOffset.y,
      this.camCurrentPos.z + this._shakeOffset.z
    );
    this.camera.lookAt(this.camCurrentLook);

    this.arenaEnv?.update(dt, this._elapsed);
    this.battleVfx?.update(dt, this._elapsed);
  }

  dispose() {
    this.setActive(false);
    this.arenaEnv?.dispose?.();
    this.battleVfx?.dispose?.();
    this.skyMesh?.geometry?.dispose?.();
    this.skyMesh?.material?.dispose?.();
    this.groundMesh?.geometry?.dispose?.();
    this.groundMesh?.material?.dispose?.();
    this.playerPadMesh?.geometry?.dispose?.();
    this.playerPadMesh?.material?.dispose?.();
    this.wildPadMesh?.geometry?.dispose?.();
    this.wildPadMesh?.material?.dispose?.();
    this.playerTrimMesh?.geometry?.dispose?.();
    this.playerTrimMesh?.material?.dispose?.();
    this.wildTrimMesh?.geometry?.dispose?.();
    this.wildTrimMesh?.material?.dispose?.();
    this.playerRimRing?.geometry?.dispose?.();
    this.playerRimRing?.material?.dispose?.();
    this.wildRimRing?.geometry?.dispose?.();
    this.wildRimRing?.material?.dispose?.();
    this.arenaMotes?.geometry?.dispose?.();
    this.arenaMotes?.material?.dispose?.();
    this.arenaMotes?.dispose?.();
  }
}
