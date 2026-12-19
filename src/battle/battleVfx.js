import * as THREE from 'three';
import { VFX_COLORS } from '../engine/vfx.js';
import { BespokeSkillVfx, BESPOKE_SIGNATURE_KEYS, ensureBespokeVfxLoaded } from './bespokeVfx.js';

const FALLBACK_PALETTES = {
  Normal: [0xf8fafc, 0xcbd5e1, 0xffffff],
  Fire: [0xff551a, 0xffb703, 0xfff3b0],
  Water: [0x0ea5e9, 0x38bdf8, 0xe0f2fe],
  Grass: [0x22c55e, 0xa3e635, 0xecfccb],
  Electric: [0xfacc15, 0xfef08a, 0xffffff],
  Rock: [0x78716c, 0xf59e0b, 0xfef3c7],
  Ground: [0xb45309, 0xfbbf24, 0xfef3c7],
  Flying: [0x60a5fa, 0xe0e7ff, 0xffffff],
  Ice: [0x22d3ee, 0x67e8f9, 0xecfeff],
  Ghost: [0x9333ea, 0xe9d5ff, 0xfaf5ff],
  Psychic: [0xec4899, 0xf472b6, 0xfce7f3],
  Poison: [0xa855f7, 0x84cc16, 0xf3e8ff],
  Dragon: [0x4f46e5, 0xf59e0b, 0xe0e7ff],
  Bug: [0x84cc16, 0xd9f99d, 0xf7fee7],
  Fighting: [0xdc2626, 0xfca5a5, 0xfef2f2],
  Catch: [0xfbbf24, 0xfef08a, 0xffffff],
  Heal: [0x4ade80, 0xf472b6, 0xecfdf5],
  Status: [0xc084fc, 0xfde047, 0xfaf5ff],
  Evolve: [0xffffff, 0xfef08a, 0x38bdf8],
};

const BALL_PALETTES = {
  joeball: [0xef4444, 0xffffff, 0xfef2f2],
  great_joeball: [0x3b82f6, 0xef4444, 0xe0f2fe],
  greatball: [0x3b82f6, 0xef4444, 0xe0f2fe],
  ultra_joeball: [0xfacc15, 0xf59e0b, 0xfef9c3],
  ultraball: [0xfacc15, 0xf59e0b, 0xfef9c3],
  master_joeball: [0x9333ea, 0xf472b6, 0xfef08a],
  masterball: [0x9333ea, 0xf472b6, 0xfef08a],
};

const SIGNATURE_SPECS = {
  // Explosions
  explosion: { archetype: 'explosion', signature: 'explosion', isContact: false },
  selfdestruct: { archetype: 'explosion', signature: 'selfdestruct', isContact: false },

  // Sky strikes & lightning
  thunder: { archetype: 'sky_strike', signature: 'thunder', isContact: false },
  thunderbolt: { archetype: 'sky_strike', signature: 'thunderbolt', isContact: false },
  thundershock: { archetype: 'sky_strike', signature: 'thundershock', isContact: false },
  voltsurge: { archetype: 'sky_strike', signature: 'voltsurge', isContact: false },
  skyattack: { archetype: 'sky_strike', signature: 'skyattack', isContact: true },

  // Beams & torrents
  solarbeam: { archetype: 'beam', signature: 'solarbeam', isContact: false },
  hyperbeam: { archetype: 'beam', signature: 'hyperbeam', isContact: false },
  icebeam: { archetype: 'beam', signature: 'icebeam', isContact: false },
  aurorabeam: { archetype: 'beam', signature: 'aurorabeam', isContact: false },
  psybeam: { archetype: 'beam', signature: 'psybeam', isContact: false },
  bubblebeam: { archetype: 'beam', signature: 'bubblebeam', isContact: false },
  flamethrower: { archetype: 'beam', signature: 'flamethrower', isContact: false },
  hydropump: { archetype: 'beam', signature: 'hydropump', isContact: false },
  watergun: { archetype: 'beam', signature: 'watergun', isContact: false },
  dragonrage: { archetype: 'beam', signature: 'dragonrage', isContact: false },
  dragonbreath: { archetype: 'beam', signature: 'dragonbreath', isContact: false },
  dracopulse: { archetype: 'beam', signature: 'dracopulse', isContact: false },
  sonicboom: { archetype: 'beam', signature: 'sonicboom', isContact: false },

  // Slashes & blades & whips & fangs
  slash: { archetype: 'slash', signature: 'slash', isContact: true },
  scratch: { archetype: 'slash', signature: 'scratch', isContact: true },
  furyswipes: { archetype: 'slash', signature: 'furyswipes', isContact: true },
  cut: { archetype: 'slash', signature: 'cut', isContact: true },
  razorleaf: { archetype: 'slash', signature: 'razorleaf', isContact: false },
  wingattack: { archetype: 'slash', signature: 'wingattack', isContact: true },
  karatechop: { archetype: 'slash', signature: 'karatechop', isContact: true },
  vinewhip: { archetype: 'slash', signature: 'vinewhip', isContact: true },
  lotuswhip: { archetype: 'slash', signature: 'lotuswhip', isContact: true },
  guillotine: { archetype: 'slash', signature: 'guillotine', isContact: true },
  horndrill: { archetype: 'slash', signature: 'horndrill', isContact: true },
  drillpeck: { archetype: 'slash', signature: 'drillpeck', isContact: true },
  peck: { archetype: 'slash', signature: 'peck', isContact: true },
  hornattack: { archetype: 'slash', signature: 'hornattack', isContact: true },
  bite: { archetype: 'slash', signature: 'bite', isContact: true },
  crunch: { archetype: 'slash', signature: 'crunch', isContact: true },
  hyperfang: { archetype: 'slash', signature: 'hyperfang', isContact: true },
  vicegrip: { archetype: 'slash', signature: 'vicegrip', isContact: true },

  // Storms, vortexes & psychic fields
  fireblast: { archetype: 'storm', signature: 'fireblast', isContact: false },
  firespin: { archetype: 'storm', signature: 'firespin', isContact: false },
  blizzard: { archetype: 'storm', signature: 'blizzard', isContact: false },
  petaldance: { archetype: 'storm', signature: 'petaldance', isContact: true },
  surf: { archetype: 'storm', signature: 'surf', isContact: false },
  psychic: { archetype: 'storm', signature: 'psychic', isContact: false },
  confusion: { archetype: 'storm', signature: 'confusion', isContact: false },
  psywave: { archetype: 'storm', signature: 'psywave', isContact: false },
  gust: { archetype: 'storm', signature: 'gust', isContact: false },
  razorwind: { archetype: 'storm', signature: 'razorwind', isContact: false },
  whirlwind: { archetype: 'storm', signature: 'whirlwind', isContact: false },
  thrash: { archetype: 'storm', signature: 'thrash', isContact: true },
  smog: { archetype: 'storm', signature: 'smog', isContact: false },
  waterfall: { archetype: 'storm', signature: 'waterfall', isContact: true },
  outrage: { archetype: 'storm', signature: 'outrage', isContact: true },
  twister: { archetype: 'storm', signature: 'twister', isContact: false },

  // Earth & rocks
  earthquake: { archetype: 'earth', signature: 'earthquake', isContact: false },
  fissure: { archetype: 'earth', signature: 'fissure', isContact: false },
  rockslide: { archetype: 'earth', signature: 'rockslide', isContact: false },
  rockthrow: { archetype: 'earth', signature: 'rockthrow', isContact: false },
  dig: { archetype: 'earth', signature: 'dig', isContact: true },
  boneclub: { archetype: 'earth', signature: 'boneclub', isContact: true },
  bonemerang: { archetype: 'earth', signature: 'bonemerang', isContact: false },

  // Projectiles & volleys
  ember: { archetype: 'projectile', signature: 'ember', isContact: false },
  swift: { archetype: 'projectile', signature: 'swift', isContact: false },
  pinmissile: { archetype: 'projectile', signature: 'pinmissile', isContact: false },
  twineedle: { archetype: 'projectile', signature: 'twineedle', isContact: false },
  barrage: { archetype: 'projectile', signature: 'barrage', isContact: false },
  eggbomb: { archetype: 'projectile', signature: 'eggbomb', isContact: false },
  spikecannon: { archetype: 'projectile', signature: 'spikecannon', isContact: false },
  sludge: { archetype: 'projectile', signature: 'sludge', isContact: false },
  sludgebomb: { archetype: 'projectile', signature: 'sludgebomb', isContact: false },
  acid: { archetype: 'projectile', signature: 'acid', isContact: false },
  poisonsting: { archetype: 'projectile', signature: 'poisonsting', isContact: false },
  bubble: { archetype: 'projectile', signature: 'bubble', isContact: false },
  nightshade: { archetype: 'projectile', signature: 'nightshade', isContact: false },
  shadowball: { archetype: 'projectile', signature: 'shadowball', isContact: false },
  payday: { archetype: 'projectile', signature: 'payday', isContact: false },
  triattack: { archetype: 'projectile', signature: 'triattack', isContact: false },
  furyattack: { archetype: 'projectile', signature: 'furyattack', isContact: true },

  // Drains
  absorb: { archetype: 'drain', signature: 'absorb', isContact: false },
  megadrain: { archetype: 'drain', signature: 'megadrain', isContact: false },
  gigadrain: { archetype: 'drain', signature: 'gigadrain', isContact: false },
  leechlife: { archetype: 'drain', signature: 'leechlife', isContact: true },
  dreameater: { archetype: 'drain', signature: 'dreameater', isContact: false },

  // Heavy & signature physical strikes
  bodyslam: { archetype: 'heavy_strike', signature: 'bodyslam', isContact: true },
  megapunch: { archetype: 'heavy_strike', signature: 'megapunch', isContact: true },
  megakick: { archetype: 'heavy_strike', signature: 'megakick', isContact: true },
  firepunch: { archetype: 'heavy_strike', signature: 'firepunch', isContact: true },
  icepunch: { archetype: 'heavy_strike', signature: 'icepunch', isContact: true },
  thunderpunch: { archetype: 'heavy_strike', signature: 'thunderpunch', isContact: true },
  seismictoss: { archetype: 'heavy_strike', signature: 'seismictoss', isContact: true },
  tackle: { archetype: 'heavy_strike', signature: 'tackle', isContact: true },
  quickattack: { archetype: 'heavy_strike', signature: 'quickattack', isContact: true },
  takedown: { archetype: 'heavy_strike', signature: 'takedown', isContact: true },
  doubleedge: { archetype: 'heavy_strike', signature: 'doubleedge', isContact: true },
  skullbash: { archetype: 'heavy_strike', signature: 'skullbash', isContact: true },
  highjumpkick: { archetype: 'heavy_strike', signature: 'highjumpkick', isContact: true },
  hijumpkick: { archetype: 'heavy_strike', signature: 'highjumpkick', isContact: true },
  jumpkick: { archetype: 'heavy_strike', signature: 'jumpkick', isContact: true },
  submission: { archetype: 'heavy_strike', signature: 'submission', isContact: true },
  strength: { archetype: 'heavy_strike', signature: 'strength', isContact: true },
  machpunch: { archetype: 'heavy_strike', signature: 'machpunch', isContact: true },
  slam: { archetype: 'heavy_strike', signature: 'slam', isContact: true },
  stomp: { archetype: 'heavy_strike', signature: 'stomp', isContact: true },
  headbutt: { archetype: 'heavy_strike', signature: 'headbutt', isContact: true },
  crabhammer: { archetype: 'heavy_strike', signature: 'crabhammer', isContact: true },
  dizzypunch: { archetype: 'heavy_strike', signature: 'dizzypunch', isContact: true },
  cometpunch: { archetype: 'heavy_strike', signature: 'cometpunch', isContact: true },
  doubleslap: { archetype: 'heavy_strike', signature: 'doubleslap', isContact: true },
  doublekick: { archetype: 'heavy_strike', signature: 'doublekick', isContact: true },
  rollingkick: { archetype: 'heavy_strike', signature: 'rollingkick', isContact: true },
  lowkick: { archetype: 'heavy_strike', signature: 'lowkick', isContact: true },
  fly: { archetype: 'heavy_strike', signature: 'fly', isContact: true },
  lick: { archetype: 'heavy_strike', signature: 'lick', isContact: true },
  counter: { archetype: 'heavy_strike', signature: 'counter', isContact: true },
  superfang: { archetype: 'heavy_strike', signature: 'superfang', isContact: true },
  clamp: { archetype: 'heavy_strike', signature: 'clamp', isContact: true },
  wrap: { archetype: 'heavy_strike', signature: 'wrap', isContact: true },
  bind: { archetype: 'heavy_strike', signature: 'bind', isContact: true },
  constrict: { archetype: 'heavy_strike', signature: 'constrict', isContact: true },
  pound: { archetype: 'heavy_strike', signature: 'pound', isContact: true },
  rage: { archetype: 'heavy_strike', signature: 'rage', isContact: true },
  bide: { archetype: 'heavy_strike', signature: 'bide', isContact: true },
  struggle: { archetype: 'heavy_strike', signature: 'struggle', isContact: true },

  // Status, utility & flair
  swordsdance: { archetype: 'status', signature: 'swordsdance', isContact: false },
  harden: { archetype: 'status', signature: 'harden', isContact: false },
  withdraw: { archetype: 'status', signature: 'withdraw', isContact: false },
  defensecurl: { archetype: 'status', signature: 'defensecurl', isContact: false },
  acidarmor: { archetype: 'status', signature: 'acidarmor', isContact: false },
  barrier: { archetype: 'status', signature: 'barrier', isContact: false },
  reflect: { archetype: 'status', signature: 'reflect', isContact: false },
  lightscreen: { archetype: 'status', signature: 'lightscreen', isContact: false },
  amnesia: { archetype: 'status', signature: 'amnesia', isContact: false },
  meditate: { archetype: 'status', signature: 'meditate', isContact: false },
  agility: { archetype: 'status', signature: 'agility', isContact: false },
  growth: { archetype: 'status', signature: 'growth', isContact: false },
  sharpen: { archetype: 'status', signature: 'sharpen', isContact: false },
  minimize: { archetype: 'status', signature: 'minimize', isContact: false },
  focusenergy: { archetype: 'status', signature: 'focusenergy', isContact: false },
  rest: { archetype: 'status', signature: 'rest', isContact: false },
  recover: { archetype: 'status', signature: 'recover', isContact: false },
  softboiled: { archetype: 'status', signature: 'softboiled', isContact: false },
  sing: { archetype: 'status', signature: 'sing', isContact: false },
  lovelykiss: { archetype: 'status', signature: 'lovelykiss', isContact: false },
  growl: { archetype: 'status', signature: 'growl', isContact: false },
  tailwhip: { archetype: 'status', signature: 'tailwhip', isContact: false },
  screech: { archetype: 'status', signature: 'screech', isContact: false },
  supersonic: { archetype: 'status', signature: 'supersonic', isContact: false },
  leer: { archetype: 'status', signature: 'leer', isContact: false },
  glare: { archetype: 'status', signature: 'glare', isContact: false },
  hypnosis: { archetype: 'status', signature: 'hypnosis', isContact: false },
  confuseray: { archetype: 'status', signature: 'confuseray', isContact: false },
  disable: { archetype: 'status', signature: 'disable', isContact: false },
  stringshot: { archetype: 'status', signature: 'stringshot', isContact: false },
  sandattack: { archetype: 'status', signature: 'sandattack', isContact: false },
  smokescreen: { archetype: 'status', signature: 'smokescreen', isContact: false },
  doubleteam: { archetype: 'status', signature: 'doubleteam', isContact: false },
  splash: { archetype: 'status', signature: 'splash', isContact: false },
  toxic: { archetype: 'status', signature: 'toxic', isContact: false },
  poisongas: { archetype: 'status', signature: 'poisongas', isContact: false },
  sleeppowder: { archetype: 'status', signature: 'sleeppowder', isContact: false },
  poisonpowder: { archetype: 'status', signature: 'poisonpowder', isContact: false },
  stunspore: { archetype: 'status', signature: 'stunspore', isContact: false },
  spore: { archetype: 'status', signature: 'spore', isContact: false },
  thunderwave: { archetype: 'status', signature: 'thunderwave', isContact: false },
  leechseed: { archetype: 'status', signature: 'leechseed', isContact: false },
  haze: { archetype: 'status', signature: 'haze', isContact: false },
  mist: { archetype: 'status', signature: 'mist', isContact: false },
  transform: { archetype: 'status', signature: 'transform', isContact: false },
  conversion: { archetype: 'status', signature: 'conversion', isContact: false },
  substitute: { archetype: 'status', signature: 'substitute', isContact: false },
  teleport: { archetype: 'status', signature: 'teleport', isContact: false },
  metronome: { archetype: 'status', signature: 'metronome', isContact: false },
  mimic: { archetype: 'status', signature: 'mimic', isContact: false },
  mirrormove: { archetype: 'status', signature: 'mirrormove', isContact: false },
  flash: { archetype: 'status', signature: 'flash', isContact: false },
  roar: { archetype: 'status', signature: 'roar', isContact: false },
};

function cleanMoveKey(move) {
  const rawName = String(move?.name || move?.id || '')
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');
  if (SIGNATURE_SPECS[rawName] || BESPOKE_SIGNATURE_KEYS.has(rawName)) return rawName;
  const rawId = String(move?.id || '')
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');
  if (SIGNATURE_SPECS[rawId] || BESPOKE_SIGNATURE_KEYS.has(rawId)) return rawId;
  return rawName || rawId;
}

function toVec3(pos) {
  if (!pos) return new THREE.Vector3();
  if (pos instanceof THREE.Vector3) return pos.clone();
  return new THREE.Vector3(Number(pos.x) || 0, Number(pos.y) || 0, Number(pos.z) || 0);
}

function getPalette(style) {
  const fromVfx = VFX_COLORS?.[style];
  const fallback = FALLBACK_PALETTES[style] || FALLBACK_PALETTES.Normal;
  if (Array.isArray(fromVfx) && fromVfx.length >= 3) {
    return [fromVfx[0], fromVfx[1], fromVfx[2]];
  }
  if (Array.isArray(fromVfx) && fromVfx.length === 2) {
    return [fromVfx[0], fromVfx[1], fallback[2]];
  }
  if (Array.isArray(fromVfx) && fromVfx.length === 1) {
    return [fromVfx[0], fallback[1], fallback[2]];
  }
  return fallback;
}

function makeHexBarrierMaterial(colorHex, accentHex) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'battle_vfx_shader',
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uAccent: { value: new THREE.Color(accentHex) },
      uOpacity: { value: 0.74 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec2 vPos;
      void main() {
        vUv = uv;
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec2 vPos;

      float hexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.0, 1.7320508)));
        return max(c, p.x);
      }

      float flatHexDist(vec2 p) {
        p = abs(p);
        float c = dot(p, normalize(vec2(1.7320508, 1.0)));
        return max(c, p.y);
      }

      float hexGrid(vec2 uv, float scale) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 p = uv * scale;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float d = 0.5 - hexDist(gv);
        return 1.0 - step(0.036, d);
      }

      void main() {
        float hDist = flatHexDist(vPos / 0.831384);

        float grid = hexGrid(vPos + vec2(0.0, -uTime * 0.14), 3.6);
        float rim = step(0.84, hDist);
        float scan = step(0.55, sin(hDist * 14.0 - uTime * 4.5));
        float pulse = 0.84 + 0.16 * sin(uTime * 3.2);

        vec3 col = mix(uColor, uAccent, rim * 0.5 + grid * 0.35 + scan * 0.18);
        col *= (1.02 + rim * 0.25 + grid * 0.22) * pulse;
        float alpha = clamp((0.18 + grid * 0.56 + rim * 0.62 + scan * 0.1) * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createBlazingStarShape(outerR = 0.95, innerR = 0.38, points = 5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class BattleVfxController {
  constructor(scene, battleGroup, vfx, callbacks = {}) {
    this.scene = scene || null;
    this.battleGroup = battleGroup || null;
    this.vfx = vfx || null;
    this.callbacks = callbacks || {};

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'BattleVfxRoot';
    this.persistentGroup = new THREE.Group();
    this.persistentGroup.name = 'BattleVfxPersistent';
    this.transientGroup = new THREE.Group();
    this.transientGroup.name = 'BattleVfxTransient';
    this.rootGroup.add(this.persistentGroup, this.transientGroup);

    if (this.battleGroup) {
      this.battleGroup.add(this.rootGroup);
    } else if (this.scene) {
      this.scene.add(this.rootGroup);
    }

    this._timers = [];
    this._transients = [];
    this._persistent = {
      player: this._createSideState('player'),
      enemy: this._createSideState('enemy'),
    };
    this._persistentSides = [this._persistent.player, this._persistent.enemy];
    this._lastMoveFromPos = null;
    this._lastMoveToPos = null;
    this._arenaGroundYCache = undefined;

    this._shared = null;
    this._shaderAnchorGroup = null;
    this._anchorMaterials = [];
    this._statusMatCache = new Map();
    this._joeBurstTex = null;
    this._joeBurstPool = [];
    this.bespoke = new BespokeSkillVfx(this);
  }

  _createSideState(side) {
    const group = new THREE.Group();
    group.name = `BattleVfxSide_${side}`;
    this.persistentGroup.add(group);
    return {
      side,
      group,
      basePos: new THREE.Vector3(),
      otherPos: new THREE.Vector3(),
      hasCreature: false,
      status: null,
      volKey: '',
      statusObj: null,
      reflectObj: null,
      lightScreenObj: null,
      leechSeedObj: null,
      confusedObj: null,
      focusObj: null,
      mistObj: null,
      nextBurnAt: 0,
      nextParaAt: 0,
      nextPoisonAt: 0,
      nextSleepAt: 0,
    };
  }

  _ensureShared() {
    if (this._shared) return this._shared;
    const starGeo = new THREE.ExtrudeGeometry(createBlazingStarShape(0.95, 0.38, 5), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 1,
    });
    starGeo.center();

    const barrierGeo = new THREE.CircleGeometry(0.96, 6);
    const barrierEdgeGeo = new THREE.EdgesGeometry(barrierGeo);
    const barrierRimGeo = new THREE.RingGeometry(0.85, 0.99, 6);
    const barrierRimEdgeGeo = new THREE.EdgesGeometry(barrierRimGeo);
    const icePrismGeo = new THREE.CylinderGeometry(0.56, 0.72, 1.24, 6, 1, false);
    const icePrismEdgeGeo = new THREE.EdgesGeometry(icePrismGeo);
    const iceShardGeo = new THREE.ConeGeometry(0.24, 0.85, 5);
    const iceShardEdgeGeo = new THREE.EdgesGeometry(iceShardGeo);
    const ringGeo = new THREE.RingGeometry(0.62, 0.74, 8);
    const ringEdgeGeo = new THREE.EdgesGeometry(ringGeo);

    this._shared = {
      starGeo,
      barrierGeo,
      barrierEdgeGeo,
      barrierRimGeo,
      barrierRimEdgeGeo,
      icePrismGeo,
      icePrismEdgeGeo,
      iceShardGeo,
      iceShardEdgeGeo,
      seedGeo: new THREE.OctahedronGeometry(0.085, 0),
      bubbleGeo: new THREE.IcosahedronGeometry(0.08, 0),
      emberGeo: new THREE.OctahedronGeometry(0.055, 0),
      moteGeo: new THREE.OctahedronGeometry(0.075, 0),
      confusedStarGeo: new THREE.OctahedronGeometry(0.075, 0),
      ringGeo,
      ringEdgeGeo,
      daimonjiOuterMat: new THREE.MeshLambertMaterial({
        color: 0xff551a,
        emissive: 0xff3d00,
        emissiveIntensity: 0.65,
        flatShading: true,
      }),
      daimonjiCoreMat: new THREE.MeshLambertMaterial({
        color: 0xfef08a,
        emissive: 0xffb703,
        emissiveIntensity: 0.85,
        flatShading: true,
      }),
    };
    for (const res of Object.values(this._shared)) {
      if (res) {
        res.userData = res.userData || {};
        res.userData.shared = true;
      }
    }
    return this._shared;
  }

  ensureReady() {
    return ensureBespokeVfxLoaded();
  }

  prewarm() {
    const shared = this._ensureShared();
    this.bespoke?.prewarm?.();
    if (this._shaderAnchorGroup) return;
    const anchor = new THREE.Group();
    anchor.name = 'BattleVfxShaderAnchors';
    anchor.position.set(0, -9999, 0);
    anchor.scale.setScalar(0.0001);
    anchor.visible = false;

    const hexMat = makeHexBarrierMaterial(0x38bdf8, 0xe0f2fe);
    const opaqueFront = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x111111,
      emissiveIntensity: 0.1,
      flatShading: true,
      side: THREE.FrontSide,
    });
    const opaqueDouble = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x111111,
      emissiveIntensity: 0.1,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const transFront = new THREE.MeshLambertMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      flatShading: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const transDouble = new THREE.MeshLambertMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      flatShading: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });

    const hexMesh = new THREE.Mesh(shared.barrierGeo, hexMat);
    const m1 = new THREE.Mesh(shared.icePrismGeo, opaqueFront);
    const m2 = new THREE.Mesh(shared.icePrismGeo, opaqueDouble);
    const m3 = new THREE.Mesh(shared.icePrismGeo, transFront);
    const m4 = new THREE.Mesh(shared.icePrismGeo, transDouble);
    const edgeLines = new THREE.LineSegments(shared.barrierEdgeGeo, lineMat);
    hexMesh.frustumCulled = false;
    m1.frustumCulled = false;
    m2.frustumCulled = false;
    m3.frustumCulled = false;
    m4.frustumCulled = false;
    edgeLines.frustumCulled = false;

    anchor.add(hexMesh, m1, m2, m3, m4, edgeLines);
    this._shaderAnchorGroup = anchor;
    this._anchorMaterials = [hexMat, opaqueFront, opaqueDouble, transFront, transDouble, lineMat];
    for (const mat of this._anchorMaterials) {
      mat.userData = mat.userData || {};
      mat.userData.shared = true;
    }
    this.rootGroup.add(anchor);
  }

  setPrewarmVisible(visible) {
    if (this._shaderAnchorGroup) {
      this._shaderAnchorGroup.visible = Boolean(visible);
    }
  }

  _resolveGroundY() {
    if (this._arenaGroundYCache !== undefined) return this._arenaGroundYCache;
    if (!this.battleGroup?.children) {
      this._arenaGroundYCache = null;
      return null;
    }
    for (const child of this.battleGroup.children) {
      if (
        child.isMesh &&
        child.geometry?.type === 'CylinderGeometry' &&
        child.geometry?.parameters?.radiusTop >= 20
      ) {
        const h = child.geometry.parameters.height || 0.4;
        this._arenaGroundYCache = child.position.y + h * 0.5;
        return this._arenaGroundYCache;
      }
    }
    this._arenaGroundYCache = null;
    return null;
  }

  /** Split any passed pos into `{ ground, center }` reliably whether caller passed ground pad or +0.75m center. */
  _splitPos(pos, defaultIsCenter = false) {
    const p = toVec3(pos);
    const groundY = this._resolveGroundY();
    let isCenter = defaultIsCenter;
    if (groundY !== null) {
      isCenter = p.y - groundY > 0.36;
    }
    if (isCenter) {
      return {
        center: p.clone(),
        ground: new THREE.Vector3(p.x, groundY !== null ? groundY + 0.02 : p.y - 0.72, p.z),
      };
    }
    return {
      ground: p.clone(),
      center: new THREE.Vector3(p.x, p.y + 0.7, p.z),
    };
  }

  _schedule(delaySec, fn) {
    if (delaySec <= 0) {
      fn();
      return;
    }
    this._timers.push({ remaining: delaySec, fn });
  }

  _addTransient(entry) {
    this.transientGroup.add(entry.mesh);
    this._transients.push(entry);
  }

  _shake(intensity, duration = 0.25) {
    this.callbacks.addCameraShake?.(intensity, duration);
  }

  _pulseLight(colorHex, dipAmount = 0.22, duration = 0.32) {
    this.callbacks.pulseArenaLight?.(colorHex, dipAmount, duration);
  }

  _ensureJoeBurstAssets() {
    if (!this._joeBurstTex) {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Crisp golden starburst behind the "J!" accent
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
      grad.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
      grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.78)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const rays = 8;
      for (let i = 0; i < rays * 2; i++) {
        const r = i % 2 === 0 ? 58 : 26;
        const a = (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Bold golden "J!" lettering with dark crisp stroke for arena readability
      ctx.font = '900 72px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#3b1d02';
      ctx.strokeText('J!', cx + 2, cy + 3);
      const txtGrad = ctx.createLinearGradient(0, 24, 0, 102);
      txtGrad.addColorStop(0, '#fffbeb');
      txtGrad.addColorStop(0.5, '#facc15');
      txtGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = txtGrad;
      ctx.fillText('J!', cx + 2, cy + 3);
      ctx.restore();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.userData = tex.userData || {};
      tex.userData.shared = true;
      this._joeBurstTex = tex;
    }

    if (this._joeBurstPool.length === 0) {
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this._joeBurstTex,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          toneMapped: false,
        });
        mat.userData = mat.userData || {};
        mat.userData.shared = true;
        const sprite = new THREE.Sprite(mat);
        sprite.visible = false;
        sprite.renderOrder = 20;
        this._joeBurstPool.push({ sprite, mat, inUse: false });
      }
    }
    return this._joeBurstPool;
  }

  _spawnJoeCritBurst(pos, { isOhko = false, animOff = false } = {}) {
    if (animOff || typeof document === 'undefined') return;
    const pool = this._ensureJoeBurstAssets();
    const slot = pool.find((s) => !s.inUse);
    if (!slot) return;
    slot.inUse = true;

    const startX = pos.x + (Math.random() - 0.5) * 0.28;
    const startY = pos.y + (isOhko ? 0.62 : 0.48);
    const startZ = pos.z + 0.12;
    const rise = isOhko ? 1.05 : 0.85;
    const baseScale = isOhko ? 1.38 : 1.06;

    slot.sprite.position.set(startX, startY, startZ);
    slot.sprite.scale.setScalar(baseScale * 0.4);
    slot.sprite.material.opacity = 1;
    slot.sprite.material.rotation = (Math.random() - 0.5) * 0.2;
    slot.sprite.visible = true;

    this._addTransient({
      mesh: slot.sprite,
      age: 0,
      duration: 0.45,
      update: (t) => {
        const easeOut = 1 - (1 - t) * (1 - t);
        slot.sprite.position.set(startX, startY + easeOut * rise, startZ);
        let pop;
        if (t < 0.18) {
          pop = 0.4 + (t / 0.18) * 0.82;
        } else if (t < 0.34) {
          pop = 1.22 - ((t - 0.18) / 0.16) * 0.22;
        } else {
          pop = 1.0 + (t - 0.34) * 0.14;
        }
        slot.sprite.scale.setScalar(baseScale * pop);
        const fade = t < 0.42 ? 1.0 : Math.max(0, 1 - (t - 0.42) / 0.58);
        slot.mat.opacity = fade;
      },
      dispose: () => {
        slot.sprite.visible = false;
        slot.inUse = false;
      },
    });
  }

  _cameraPulse(zoomDelta, duration = 0.24) {
    this.callbacks.triggerCameraPulse?.(zoomDelta, duration);
  }

  _createDaimonjiStarGroup() {
    const shared = this._ensureShared();
    const outerMat = shared.daimonjiOuterMat;
    const coreMat = shared.daimonjiCoreMat;

    const outerMesh = new THREE.Mesh(shared.starGeo, outerMat);
    const coreMesh = new THREE.Mesh(shared.starGeo, coreMat);
    coreMesh.scale.set(0.56, 0.56, 1.24);
    coreMesh.position.z = 0.02;

    const spinGroup = new THREE.Group();
    spinGroup.add(outerMesh, coreMesh);

    const root = new THREE.Group();
    root.add(spinGroup);

    return { root, spinGroup };
  }

  _spawnDaimonjiStar(pos, duration = 0.55, scale = 1.15) {
    const { root, spinGroup } = this._createDaimonjiStarGroup();
    root.position.copy(pos);
    root.scale.setScalar(scale * 0.25);
    if (this.scene?.userData?.camera) {
      root.lookAt(this.scene.userData.camera.position);
    } else {
      root.lookAt(pos.x - 2.2, pos.y + 1.4, pos.z + 5.0);
    }
    this._addTransient({
      mesh: root,
      age: 0,
      duration,
      baseScale: scale,
      update: (t) => {
        let pop;
        if (t < 0.18) {
          const k = t / 0.18;
          pop = 0.2 + 1.02 * Math.sin(k * Math.PI * 0.55);
        } else if (t < 0.72) {
          pop = 1.0 + 0.08 * Math.sin((t - 0.18) * 26.0);
        } else {
          const k = (1 - t) / 0.28;
          pop = Math.max(0.01, k * k);
        }
        root.scale.setScalar(scale * pop);
        spinGroup.rotation.z = t * Math.PI * 1.4;
        spinGroup.rotation.x = Math.sin(t * Math.PI) * 0.22;
        spinGroup.rotation.y = Math.cos(t * Math.PI * 2) * 0.18;
      },
    });
  }

  _spawnFlyingDaimonji(fromPos, toPos, duration = 0.38) {
    const { root, spinGroup } = this._createDaimonjiStarGroup();
    root.position.copy(fromPos);
    root.scale.setScalar(0.45);
    this._addTransient({
      mesh: root,
      age: 0,
      duration,
      update: (t) => {
        root.position.lerpVectors(fromPos, toPos, t);
        root.position.y += Math.sin(t * Math.PI) * 0.38;
        if (this.scene?.userData?.camera) {
          root.lookAt(this.scene.userData.camera.position);
        } else {
          root.lookAt(root.position.x - 2.0, root.position.y + 1.5, root.position.z + 5.2);
        }
        const popIn = t < 0.14 ? 0.35 + (t / 0.14) * 0.65 : 1.0;
        const popOut = t > 0.9 ? Math.max(0.05, (1 - t) / 0.1) : 1.0;
        root.scale.setScalar((0.52 + t * 0.72) * popIn * popOut);
        spinGroup.rotation.z = t * Math.PI * 3.0;
        spinGroup.rotation.x = 0.26;
      },
    });
  }

  /** Classify a Gen-1 or custom move into a rich VFX archetype. */
  classifyMove(move) {
    const style = move?.vfx || move?.type || 'Normal';
    const power = Number(move?.power) || 0;
    const isStatus = move?.category === 'status' || power <= 0;
    const key = cleanMoveKey(move);
    const sig = SIGNATURE_SPECS[key];

    let intensity = 0.75;
    if (move?.explode || sig?.archetype === 'explosion') intensity = 1.55;
    else if (move?.ohko || power >= 120) intensity = 1.4;
    else if (power >= 90) intensity = 1.22;
    else if (power >= 65) intensity = 1.02;
    else if (power > 0) intensity = 0.8;
    else intensity = 0.68;

    if (sig) {
      return {
        archetype: sig.archetype,
        signature: sig.signature,
        style,
        intensity,
        isContact: Boolean(sig.isContact),
      };
    }

    if (isStatus && !move?.specialDamage && !move?.psywave) {
      return {
        archetype: 'status',
        signature: 'status',
        style,
        intensity: 0.7,
        isContact: false,
      };
    }

    if (move?.drain) {
      return { archetype: 'drain', signature: 'drain', style, intensity, isContact: move?.category === 'physical' };
    }
    if (move?.multiHit) {
      return { archetype: 'projectile', signature: 'multihit', style, intensity, isContact: false };
    }

    // Clean type + category fallbacks
    if (style === 'Electric' && move?.category === 'special') {
      return { archetype: 'sky_strike', signature: 'electric_bolt', style, intensity, isContact: false };
    }
    if (style === 'Rock' || style === 'Ground') {
      return {
        archetype: 'earth',
        signature: move?.category === 'physical' ? 'earth_slam' : 'rock_burst',
        style,
        intensity,
        isContact: false,
      };
    }
    if (style === 'Psychic' || style === 'Ghost') {
      return {
        archetype: 'storm',
        signature: style === 'Ghost' ? 'spectral_surge' : 'psychic_wave',
        style,
        intensity,
        isContact: move?.category === 'physical',
      };
    }
    if (move?.category === 'special') {
      const arch = power >= 75 ? 'beam' : 'projectile';
      return { archetype: arch, signature: `${style.toLowerCase()}_${arch}`, style, intensity, isContact: false };
    }
    return {
      archetype: 'heavy_strike',
      signature: 'heavy_strike',
      style,
      intensity,
      isContact: move?.category === 'physical',
    };
  }

  /** Beat 0 (2-turn charge turn: Fly, Dig, Solar Beam, Skull Bash, Razor Wind, Sky Attack, Bide). */
  playChargeEffect(move, fromPos, toPos, { animOff = false } = {}) {
    const bespokeRes = this.bespoke?.playBespoke('charge', move, fromPos, toPos || fromPos, { animOff });
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(fromPos, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.34 : 1.0;

    if (bespokeRes?.handled) {
      if (sig === 'dig') {
        this._shake(animOff ? 0.04 : 0.1, 0.22 * durScale);
      } else {
        this.vfx.spawnLightFlash(ground, pal[0], {
          intensity: 1.7,
          distance: 5.5,
          duration: 0.22 * durScale,
        });
      }
      return;
    }

    if (sig === 'solarbeam') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Grass',
        color: 0x4ade80,
        secondaryColor: 0xfef08a,
        radius: 1.05,
        height: 2.5,
        duration: animOff ? 0.25 : 0.72,
        direction: 'up',
        rings: animOff ? 2 : 4,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Grass',
        colors: [0xfef08a, 0x4ade80, 0xffffff],
        count: animOff ? 10 : 28,
        speed: 2.6,
        spread: 1.2,
        life: animOff ? 0.26 : 0.68,
        size: 0.34,
        sizeEnd: 0.04,
        gravity: -1.4,
        swirl: 5.5,
        radius: 0.9,
        layer: 'glow',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 5.5, distance: 8, duration: animOff ? 0.16 : 0.45 });
      return;
    }

    if (sig === 'fly' || sig === 'skyattack') {
      this.vfx.spawnShockwave(ground, {
        style: 'Flying',
        startRadius: 0.22,
        endRadius: 2.1,
        duration: animOff ? 0.16 : 0.44,
        hdrBoost: 1.24,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Flying',
        count: animOff ? 8 : 22,
        speed: 4.5,
        upward: 2.6,
        gravity: -0.6,
        swirl: 4.2,
        life: animOff ? 0.2 : 0.55,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      return;
    }

    if (sig === 'dig') {
      this.vfx.spawnGroundCrack(ground, {
        style: 'Ground',
        radius: 1.35,
        duration: animOff ? 0.22 : 0.58,
        spikes: 7,
        hdrBoost: 1.18,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 8 : 20,
        speed: 3.4,
        upward: 1.8,
        gravity: 6.5,
        life: animOff ? 0.2 : 0.55,
        layer: 'shard',
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 6 : 14,
        speed: 2.2,
        upward: 0.9,
        gravity: -0.4,
        life: animOff ? 0.22 : 0.6,
        size: 0.38,
        sizeEnd: 0.72,
        layer: 'smoke',
      });
      return;
    }

    // Bide / Skull Bash / Razor Wind / generic charge
    this.vfx.spawnAuraPillar(ground, {
      style: info.style,
      color: pal[0],
      secondaryColor: pal[1],
      radius: 0.95,
      height: 2.1,
      duration: animOff ? 0.22 : 0.64,
      direction: 'up',
      rings: 3,
      hdrBoost: 1.22,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: info.style,
      count: animOff ? 8 : 22,
      speed: 2.8,
      swirl: 4.5,
      radius: 0.75,
      gravity: -0.8,
      life: animOff ? 0.22 : 0.56,
      layer: 'glow',
      hdrBoost: 1.25,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 4.5, distance: 7, duration: animOff ? 0.15 : 0.36 });
  }

  /** Beat 1: Move windup at attacker right before launch/travel. */
  playMoveWindup(move, fromPos, toPos, { animOff = false } = {}) {
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    this._lastMoveFromPos = from.clone();
    this._lastMoveToPos = to.clone();

    const bespokeRes = this.bespoke?.playBespoke('windup', move, from, to, { animOff });
    if (!this.vfx) return;

    const { ground, center } = this._splitPos(from, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.34 : 1.0;

    if (bespokeRes?.handled) {
      const windupLayer =
        info.style === 'Rock' ||
        info.style === 'Ground' ||
        info.style === 'Ice' ||
        info.archetype === 'heavy_strike'
          ? 'shard'
          : 'spark';
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 3 : 6,
        speed: 1.8,
        spread: 0.65,
        swirl: 3.4,
        gravity: windupLayer === 'shard' ? 1.5 : -0.4,
        life: 0.22 * durScale,
        size: windupLayer === 'shard' ? 0.36 : 0.22,
        sizeEnd: 0.04,
        radius: 0.55,
        layer: windupLayer,
        hdrBoost: 1.0,
      });
      if (info.archetype === 'explosion') {
        this._pulseLight(0xff551a, 0.24, 0.36 * durScale);
        this._shake(animOff ? 0.06 : 0.14, 0.24 * durScale);
      } else if (sig === 'thunder') {
        this._pulseLight(0xfacc15, 0.26, 0.38 * durScale);
      } else if (sig === 'earthquake' || sig === 'fissure') {
        this._shake(animOff ? 0.05 : 0.1, 0.2 * durScale);
      }
      this.vfx.spawnLightFlash(ground, pal[0], {
        intensity: 1.4 * Math.min(1.2, info.intensity),
        distance: 5.0,
        duration: 0.18 * durScale,
      });
      return;
    }

    if (info.archetype === 'explosion') {
      this._pulseLight(0xff551a, 0.38, animOff ? 0.18 : 0.45);
      this._shake(animOff ? 0.08 : 0.18, animOff ? 0.12 : 0.3);
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 8 : 20,
        speed: 3.4,
        swirl: 6.0,
        life: animOff ? 0.14 : 0.34,
        layer: 'spark',
        hdrBoost: 1.24,
      });
      return;
    }

    if (sig === 'thunder') {
      this._pulseLight(0xfacc15, 0.42, animOff ? 0.18 : 0.55);
      this.vfx.spawnLightning(center, center.clone().add(new THREE.Vector3(0, 1.3, 0)), {
        style: 'Electric',
        branches: 2,
        segments: 7,
        jitter: 0.25,
        width: 0.06,
        duration: animOff ? 0.1 : 0.24,
        hdrBoost: 1.32,
      });
      this.vfx.spawnLightFlash(center, 0xfacc15, { intensity: 5.5, distance: 8, duration: animOff ? 0.1 : 0.26 });
      return;
    }

    if (sig === 'earthquake' || sig === 'fissure') {
      this._shake(animOff ? 0.06 : 0.12, animOff ? 0.1 : 0.24);
      this.vfx.spawnShockwave(ground, {
        style: 'Ground',
        startRadius: 0.25,
        endRadius: 1.55,
        duration: animOff ? 0.12 : 0.28,
        hdrBoost: 1.2,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 6 : 14,
        speed: 2.4,
        upward: 1.0,
        gravity: 3.5,
        life: animOff ? 0.14 : 0.34,
        size: 0.34,
        sizeEnd: 0.68,
        layer: 'smoke',
      });
      return;
    }

    if (sig === 'solarbeam' || sig === 'hyperbeam') {
      this._pulseLight(pal[0], 0.28, animOff ? 0.14 : 0.38);
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[1],
        startRadius: 1.05,
        endRadius: 0.18,
        duration: animOff ? 0.12 : 0.28,
        normal: to.clone().sub(from).normalize(),
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : 20,
        speed: 2.8,
        swirl: 5.0,
        life: animOff ? 0.12 : 0.3,
        layer: 'glow',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, pal[2], { intensity: 6.5, distance: 8.5, duration: animOff ? 0.1 : 0.26 });
      return;
    }

    // Standard elemental/physical windup
    const dir = to.clone().sub(from).normalize();
    this.vfx.spawnShockwave(center, {
      style: info.style,
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.16,
      endRadius: 0.95 * info.intensity,
      duration: animOff ? 0.1 : 0.24,
      normal: info.isContact ? dir : null,
      hdrBoost: 1.22,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: info.style,
      colors: pal,
      count: animOff ? 6 : 14,
      speed: 2.8 * info.intensity,
      swirl: info.archetype === 'storm' ? 4.5 : 1.5,
      life: animOff ? 0.12 : 0.28,
      size: 0.26,
      layer: info.archetype === 'heavy_strike' ? 'spark' : 'glow',
      hdrBoost: 1.24,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 4.0 * info.intensity, distance: 6.5, duration: animOff ? 0.09 : 0.22 });
  }

  /** Beat 2: Travel / Execution from attacker to defender; returns recommended travelMs. */
  playMoveTravel(move, fromPos, toPos, { animOff = false } = {}) {
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    this._lastMoveFromPos = from.clone();
    this._lastMoveToPos = to.clone();

    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const { ground: toGround, center: toCenter } = this._splitPos(to, true);
    const durScale = animOff ? 0.3 : 1.0;

    const bespokeRes = this.bespoke?.playBespoke('travel', move, from, to, { animOff });
    if (bespokeRes?.handled) {
      if (this.vfx) {
        if (sig === 'thunder') {
          this._pulseLight(0xfacc15, 0.26, 0.34 * durScale);
        } else if (sig === 'earthquake' || sig === 'fissure') {
          this._shake(animOff ? 0.06 : 0.16, 0.28 * durScale);
        } else if (
          sig === 'flamethrower' ||
          sig === 'solarbeam' ||
          sig === 'hyperbeam' ||
          sig === 'aurorabeam' ||
          sig === 'psybeam'
        ) {
          const { ground: fromGround } = this._splitPos(from, true);
          this.vfx.spawnLightFlash(fromGround, pal[0], {
            intensity: 1.8,
            distance: 5.5,
            duration: 0.18 * durScale,
          });
        }
      }
      return bespokeRes.travelMs || (animOff ? 90 : 260);
    }

    if (!this.vfx) return bespokeRes?.travelMs || (animOff ? 90 : 300);

    // 1. EXPLOSION / SELF-DESTRUCT
    if (info.archetype === 'explosion') {
      const ms = animOff ? 90 : 280;
      this.vfx.spawnLightFlash(from, 0xffffff, { intensity: 9.0, distance: 12, duration: 0.28 * durScale });
      this.vfx.spawnParticles({
        origin: from,
        style: 'Fire',
        count: animOff ? 8 : 22,
        speed: 5.5,
        life: 0.26 * durScale,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      return ms;
    }

    // 2. SKY STRIKES & LIGHTNING
    if (info.archetype === 'sky_strike') {
      if (sig === 'thunder') {
        const ms = animOff ? 110 : 380;
        const skyOrigin = toCenter.clone().add(new THREE.Vector3(0, 6.2, 0));
        this.vfx.spawnLightning(skyOrigin, toCenter, {
          style: 'Electric',
          color: 0xfacc15,
          coreColor: 0xfef9c3,
          branches: animOff ? 2 : 5,
          segments: 14,
          jitter: 0.52,
          width: 0.14,
          duration: 0.44 * durScale,
          hdrBoost: 1.32,
        });
        this.vfx.spawnLightning(from, toCenter, {
          style: 'Electric',
          color: 0xf59e0b,
          coreColor: 0xfef08a,
          branches: 2,
          segments: 10,
          jitter: 0.3,
          width: 0.07,
          duration: 0.32 * durScale,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'skyattack') {
        const ms = animOff ? 105 : 350;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Flying',
          color: 0x818cf8,
          coreColor: 0xffffff,
          radius: 0.28,
          duration: 0.36 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.3,
        });
        return ms;
      }
      // Thunderbolt / Thunder Shock / fallback Electric
      const ms = animOff ? 95 : 310;
      const isBolt = sig === 'thunderbolt';
      this.vfx.spawnLightning(from, toCenter, {
        style: 'Electric',
        color: 0xfef08a,
        coreColor: 0xffffff,
        branches: animOff ? 2 : isBolt ? 4 : 2,
        segments: isBolt ? 13 : 10,
        jitter: isBolt ? 0.38 : 0.28,
        width: isBolt ? 0.115 : 0.075,
        duration: (isBolt ? 0.38 : 0.3) * durScale,
        hdrBoost: isBolt ? 1.34 : 1.28,
      });
      return ms;
    }

    // 3. BEAMS & TORRENTS
    if (info.archetype === 'beam') {
      if (sig === 'solarbeam') {
        const ms = animOff ? 110 : 400;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Grass',
          color: 0x4ade80,
          coreColor: 0xfef08a,
          radius: 0.34,
          duration: 0.46 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.32,
        });
        return ms;
      }
      if (sig === 'hyperbeam') {
        const ms = animOff ? 115 : 420;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Normal',
          color: 0xf59e0b,
          coreColor: 0xffffff,
          radius: 0.4,
          duration: 0.5 * durScale,
          helixCount: 3,
          pulseSpeed: 22,
          hdrBoost: 1.35,
        });
        return ms;
      }
      if (sig === 'hydropump') {
        const ms = animOff ? 105 : 370;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Water',
          color: 0x0ea5e9,
          coreColor: 0xe0f2fe,
          radius: 0.31,
          duration: 0.44 * durScale,
          helixCount: 2,
          pulseSpeed: 18,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'bubblebeam') {
        const ms = animOff ? 100 : 340;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Water',
          color: 0x38bdf8,
          size: 0.16,
          arcHeight: 0.32,
          duration: 0.3 * durScale,
          trailRate: 30,
          shape: 'bubble',
          count: animOff ? 3 : 6,
          stagger: animOff ? 0.015 : 0.04,
          spread: 0.28,
          hdrBoost: 1.25,
        });
        return ms;
      }
      if (sig === 'icebeam' || sig === 'aurorabeam') {
        const ms = animOff ? 105 : 360;
        const isAurora = sig === 'aurorabeam';
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Ice',
          color: isAurora ? 0xf0abfc : 0x22d3ee,
          coreColor: 0xecfeff,
          radius: isAurora ? 0.21 : 0.26,
          duration: 0.42 * durScale,
          helixCount: 2,
          pulseSpeed: 16,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'psybeam') {
        const ms = animOff ? 100 : 340;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Psychic',
          color: 0xec4899,
          coreColor: 0x67e8f9,
          radius: 0.21,
          duration: 0.4 * durScale,
          helixCount: 2,
          pulseSpeed: 20,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'flamethrower') {
        const ms = animOff ? 105 : 360;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Fire',
          color: 0xff551a,
          coreColor: 0xfff3b0,
          radius: 0.29,
          duration: 0.44 * durScale,
          helixCount: 2,
          pulseSpeed: 17,
          hdrBoost: 1.32,
        });
        const mid = from.clone().lerp(toCenter, 0.5);
        this.vfx.spawnParticles({
          origin: mid,
          style: 'Fire',
          count: animOff ? 6 : 16,
          speed: 2.6,
          spread: 1.0,
          gravity: -1.5,
          life: 0.42 * durScale,
          size: 0.36,
          sizeEnd: 0.72,
          layer: 'smoke',
        });
        return ms;
      }
      if (sig === 'dragonrage') {
        const ms = animOff ? 105 : 360;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Dragon',
          color: 0x6366f1,
          coreColor: 0xfbbf24,
          radius: 0.27,
          duration: 0.42 * durScale,
          helixCount: 2,
          pulseSpeed: 19,
          hdrBoost: 1.32,
        });
        return ms;
      }
      // Water Gun / Sonic Boom / generic special beam
      const ms = animOff ? 95 : 310;
      this.vfx.spawnBeam(from, toCenter, {
        style: info.style,
        color: pal[0],
        coreColor: pal[2],
        radius: Math.min(0.32, 0.16 * info.intensity),
        duration: 0.36 * durScale,
        helixCount: info.intensity >= 1.1 ? 2 : 1,
        pulseSpeed: 15,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 4. STORMS, VORTEXES & PSYCHIC WAVES
    if (info.archetype === 'storm') {
      if (sig === 'fireblast') {
        const ms = animOff ? 115 : 410;
        if (!animOff) {
          this._spawnFlyingDaimonji(from, toCenter, 0.4);
        }
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Fire',
          color: 0xff551a,
          size: 0.24,
          arcHeight: 0.25,
          duration: 0.38 * durScale,
          trailRate: 55,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.03,
          spread: 0.32,
          hdrBoost: 1.3,
        });
        return ms;
      }
      if (sig === 'firespin') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Fire',
          color: 0xff6b2b,
          size: 0.19,
          arcHeight: 0.55,
          duration: 0.34 * durScale,
          trailRate: 45,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.045,
          spread: 0.42,
          hdrBoost: 1.28,
        });
        this.vfx.spawnAuraPillar(toGround, {
          style: 'Fire',
          radius: 1.05,
          height: 2.1,
          duration: 0.6 * durScale,
          direction: 'up',
          rings: 3,
          hdrBoost: 1.25,
        });
        return ms;
      }
      if (sig === 'blizzard') {
        const ms = animOff ? 115 : 420;
        this._pulseLight(0x67e8f9, 0.25, 0.45 * durScale);
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Ice',
          color: 0x67e8f9,
          size: 0.2,
          arcHeight: 0.8,
          duration: 0.36 * durScale,
          trailRate: 45,
          shape: 'shard',
          spin: 12,
          count: animOff ? 3 : 7,
          stagger: animOff ? 0.015 : 0.035,
          spread: 0.62,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'petaldance') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Grass',
          color: 0xf472b6,
          size: 0.2,
          arcHeight: 0.72,
          duration: 0.36 * durScale,
          trailRate: 40,
          shape: 'leaf',
          spin: 13,
          count: animOff ? 3 : 6,
          stagger: 0.038,
          spread: 0.55,
          hdrBoost: 1.26,
        });
        return ms;
      }
      if (sig === 'surf' || sig === 'waterfall') {
        const ms = animOff ? 110 : 380;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Water',
          color: 0x0ea5e9,
          size: 0.26,
          arcHeight: 0.65,
          duration: 0.36 * durScale,
          trailRate: 50,
          shape: 'orb',
          count: animOff ? 2 : 5,
          stagger: 0.03,
          spread: 0.58,
          hdrBoost: 1.28,
        });
        return ms;
      }
      if (sig === 'psychic' || sig === 'confusion' || sig === 'psywave' || sig === 'psychic_wave') {
        const ms = animOff ? 105 : 370;
        this._pulseLight(0xec4899, 0.25, 0.42 * durScale);
        this.vfx.spawnDome(toCenter, {
          style: 'Psychic',
          color: 0xec4899,
          startRadius: 0.22,
          endRadius: sig === 'psychic' ? 1.65 : 1.25,
          duration: 0.46 * durScale,
          hexPattern: false,
          opacity: 0.82,
          hdrBoost: 1.28,
        });
        const dir = toCenter.clone().sub(from).normalize();
        const ringCount = animOff ? 1 : 3;
        for (let i = 0; i < ringCount; i++) {
          this._schedule(i * 0.075, () => {
            const p = from.clone().lerp(toCenter, 0.35 + i * 0.28);
            this.vfx?.spawnShockwave(p, {
              style: 'Psychic',
              color: i % 2 === 0 ? 0xec4899 : 0x67e8f9,
              startRadius: 0.18,
              endRadius: 0.95,
              duration: 0.28 * durScale,
              normal: dir,
              hdrBoost: 1.26,
            });
          });
        }
        return ms;
      }
      // Gust / Razor Wind / Smog / Thrash / Spectral Surge
      const ms = animOff ? 100 : 340;
      this.vfx.spawnProjectile(from, toCenter, {
        style: info.style,
        color: pal[0],
        size: 0.22,
        arcHeight: 0.48,
        duration: 0.32 * durScale,
        trailRate: 40,
        shape: info.style === 'Grass' ? 'leaf' : 'orb',
        spin: 10,
        count: animOff ? 2 : 4,
        stagger: 0.04,
        spread: 0.45,
        hdrBoost: 1.24,
      });
      return ms;
    }

    // 5. EARTH & ROCKS
    if (info.archetype === 'earth') {
      if (sig === 'earthquake' || sig === 'fissure') {
        const ms = animOff ? 110 : 380;
        const { ground: fromGround } = this._splitPos(from, true);
        const midGround = fromGround.clone().lerp(toGround, 0.5);
        this.vfx.spawnGroundCrack(midGround, {
          style: 'Ground',
          radius: 1.25,
          duration: 0.55 * durScale,
          spikes: 5,
          hdrBoost: 1.18,
        });
        this._schedule(0.12 * durScale, () => {
          this.vfx?.spawnGroundCrack(toGround, {
            style: 'Ground',
            color: sig === 'fissure' ? 0xf59e0b : pal[0],
            radius: sig === 'fissure' ? 2.15 : 1.75,
            duration: 0.78 * durScale,
            spikes: sig === 'fissure' ? 12 : 9,
            hdrBoost: 1.24,
          });
        });
        this._shake(animOff ? 0.09 : 0.2, 0.32 * durScale);
        return ms;
      }
      if (sig === 'dig') {
        const ms = animOff ? 100 : 320;
        this.vfx.spawnGroundCrack(toGround, {
          style: 'Ground',
          radius: 1.55,
          duration: 0.65 * durScale,
          spikes: 8,
          hdrBoost: 1.2,
        });
        return ms;
      }
      // Rock Slide / Rock Throw / Bonemerang / Bone Club
      const isSlide = sig === 'rockslide';
      const ms = animOff ? 105 : isSlide ? 400 : 340;
      const launchPos = isSlide ? toCenter.clone().add(new THREE.Vector3(0, 3.6, 0)) : from;
      this.vfx.spawnProjectile(launchPos, toCenter, {
        style: 'Rock',
        color: pal[0],
        size: isSlide ? 0.28 : 0.26,
        arcHeight: isSlide ? 0.25 : 1.05,
        duration: (isSlide ? 0.34 : 0.32) * durScale,
        trailRate: 28,
        shape: 'boulder',
        spin: 8.5,
        count: animOff ? 2 : isSlide ? 5 : sig === 'bonemerang' ? 2 : 1,
        stagger: 0.055,
        spread: isSlide ? 0.65 : 0.18,
        hdrBoost: 1.18,
      });
      return ms;
    }

    // 6. SLASHES & BLADES
    if (info.archetype === 'slash') {
      if (sig === 'razorleaf') {
        const ms = animOff ? 100 : 330;
        this.vfx.spawnProjectile(from, toCenter, {
          style: 'Grass',
          color: 0x4ade80,
          size: 0.2,
          arcHeight: 0.3,
          duration: 0.3 * durScale,
          trailRate: 36,
          shape: 'leaf',
          spin: 15,
          count: animOff ? 2 : 5,
          stagger: 0.04,
          spread: 0.36,
          hdrBoost: 1.24,
        });
        return ms;
      }
      if (sig === 'vinewhip') {
        const ms = animOff ? 90 : 260;
        this.vfx.spawnBeam(from, toCenter, {
          style: 'Grass',
          color: 0x22c55e,
          coreColor: 0xd9f99d,
          radius: 0.11,
          duration: 0.26 * durScale,
          helixCount: 1,
          pulseSpeed: 22,
          hdrBoost: 1.24,
        });
        return ms;
      }
      // Slash / Scratch / Cut / Wing Attack / Karate Chop / Drill Peck / Guillotine
      const ms = animOff ? 85 : 240;
      this.vfx.spawnParticles({
        origin: from.clone().lerp(toCenter, 0.5),
        style: info.style,
        colors: pal,
        count: animOff ? 5 : 12,
        speed: 4.0,
        velocity: toCenter.clone().sub(from).normalize().multiplyScalar(5.0),
        life: 0.22 * durScale,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 7. DRAINS (Absorb, Mega Drain, Leech Life, Dream Eater)
    if (info.archetype === 'drain') {
      const ms = animOff ? 100 : 330;
      this.vfx.spawnBeam(from, toCenter, {
        style: info.style,
        color: pal[0],
        coreColor: pal[2],
        radius: sig === 'megadrain' || sig === 'gigadrain' ? 0.22 : 0.15,
        duration: 0.34 * durScale,
        helixCount: 2,
        pulseSpeed: 16,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 8. PROJECTILES & MULTI-HIT VOLLEYS
    if (info.archetype === 'projectile') {
      const shape =
        sig === 'swift'
          ? 'star'
          : sig === 'bubble'
          ? 'bubble'
          : sig === 'pinmissile' || sig === 'twineedle' || sig === 'spikecannon' || sig === 'poisonsting'
          ? 'shard'
          : 'orb';
      const count =
        sig === 'swift' || sig === 'pinmissile' || sig === 'barrage' || sig === 'spikecannon'
          ? animOff ? 2 : 5
          : sig === 'ember' || sig === 'triattack' || sig === 'bubble'
          ? animOff ? 2 : 3
          : sig === 'twineedle'
          ? 2
          : 1;
      const ms = animOff ? 95 : count > 1 ? 350 : 300;
      this.vfx.spawnProjectile(from, toCenter, {
        style: info.style,
        color: pal[0],
        size: shape === 'orb' ? 0.22 : 0.19,
        arcHeight: sig === 'swift' ? 0.38 : 0.48,
        duration: 0.29 * durScale,
        trailRate: 44,
        shape,
        spin: 11,
        count,
        stagger: animOff ? 0.015 : 0.045,
        spread: count > 1 ? 0.34 : 0.1,
        hdrBoost: 1.26,
      });
      return ms;
    }

    // 9. HEAVY PHYSICAL STRIKES (Quick Attack, Body Slam, Mega Punch, Seismic Toss, etc.)
    const isQuick = sig === 'quickattack';
    const ms = animOff ? 80 : isQuick ? 185 : 250;
    const dir = toCenter.clone().sub(from).normalize();
    this.vfx.spawnParticles({
      origin: from.clone().lerp(toCenter, 0.45),
      style: info.style,
      colors: pal,
      count: animOff ? 6 : 14,
      speed: 3.5,
      velocity: dir.clone().multiplyScalar(isQuick ? 9.0 : 6.0),
      life: 0.22 * durScale,
      layer: 'spark',
      hdrBoost: 1.26,
    });
    return ms;
  }

  /** Beat 3: Impact choreography scaled by move power, Crit, Super Effective, OHKO, Explosion. */
  playMoveImpact(
    move,
    toPos,
    { eff = 1, crit = false, hitIndex = 0, totalHits = 1, isOhko = false, isExplode = false, animOff = false } = {}
  ) {
    const { ground, center } = this._splitPos(toPos, true);
    const info = this.classifyMove(move);
    const pal = getPalette(info.style);
    const sig = info.signature;
    const durScale = animOff ? 0.32 : 1.0;

    const isSuper = eff > 1.05;
    const isResist = eff > 0 && eff < 0.95;
    const multiScale = totalHits > 1 ? 0.72 : 1.0;
    const effScale = isSuper ? 1.28 : isResist ? 0.76 : 1.0;
    const critScale = crit ? 1.25 : 1.0;
    const impactScale = info.intensity * multiScale * effScale * critScale;

    // Direction normal for tilted shockwaves
    const atkDir = this._lastMoveFromPos
      ? center.clone().sub(this._lastMoveFromPos).normalize()
      : new THREE.Vector3(1, 0.2, -1).normalize();

    const fallbackFrom = center.clone().add(new THREE.Vector3(-1, -0.2, 1));
    const bespokeRes = this.bespoke?.playBespoke('impact', move, this._lastMoveFromPos || fallbackFrom, toPos, {
      eff,
      crit,
      hitIndex,
      totalHits,
      isOhko,
      isExplode,
      animOff,
    });

    if (!this.vfx) return;

    if (bespokeRes?.handled) {
      const impactCount = animOff
        ? 5
        : Math.min(14, Math.max(8, Math.round(10 * Math.min(1.4, effScale * critScale))));
      const isShardStyle =
        info.style === 'Rock' ||
        info.style === 'Ground' ||
        info.style === 'Ice' ||
        info.archetype === 'heavy_strike' ||
        info.archetype === 'earth' ||
        (info.isContact && info.archetype !== 'slash' && info.style !== 'Electric');
      const isSmokeStyle =
        info.style === 'Fire' ||
        info.archetype === 'explosion' ||
        info.style === 'Poison' ||
        sig === 'smog';
      const impactLayer = crit
        ? 'spark'
        : isSmokeStyle
          ? 'smoke'
          : isShardStyle
            ? 'shard'
            : 'spark';
      const tiltNorm =
        crit
          ? new THREE.Vector3(atkDir.z, 0.75, -atkDir.x).normalize()
          : info.isContact
            ? atkDir
            : null;

      this.vfx.spawnShockwave(isShardStyle && info.archetype === 'earth' ? ground : center, {
        style: info.style,
        color: crit ? 0xfacc15 : pal[0],
        secondaryColor: pal[1],
        startRadius: 0.2,
        endRadius: Math.min(2.6, 1.85 * Math.min(1.4, impactScale)),
        duration: 0.36 * durScale,
        normal: tiltNorm,
        opacity: 0.72,
        thickness: 0.26,
        hdrBoost: 1.0,
      });

      this.vfx.spawnParticles({
        origin: impactLayer === 'shard' && info.archetype === 'earth' ? ground : center,
        style: info.style,
        colors: crit ? [0xfef08a, 0xef4444, pal[0]] : pal,
        count: impactCount,
        speed: impactLayer === 'smoke' ? 2.4 : 4.4 * Math.min(1.3, impactScale),
        spread: 1.15,
        upward: impactLayer === 'shard' ? 2.0 : 1.0,
        gravity: impactLayer === 'shard' ? 6.5 : impactLayer === 'smoke' ? -0.7 : 1.4,
        life: (impactLayer === 'smoke' ? 0.52 : 0.42) * durScale,
        size: impactLayer === 'shard' ? 0.48 : impactLayer === 'smoke' ? 0.34 : 0.24,
        sizeEnd: impactLayer === 'smoke' ? 0.66 : 0.04,
        layer: impactLayer,
        hdrBoost: 1.0,
      });

      this.vfx.spawnLightFlash(ground, pal[0], {
        intensity: 1.8 * Math.min(1.2, impactScale),
        distance: 6.0,
        duration: 0.2 * durScale,
      });
      if (isOhko) {
        this._shake(animOff ? 0.12 : 0.34, 0.42 * durScale);
        this._cameraPulse(-4.8, 0.32 * durScale);
        this._spawnJoeCritBurst(center, { isOhko: true, animOff });
      } else if (crit) {
        this._shake(animOff ? 0.08 : 0.2, 0.26 * durScale);
        this._cameraPulse(-3.4, 0.22 * durScale);
        this._spawnJoeCritBurst(center, { isOhko: false, animOff });
      } else if (isSuper && hitIndex === 0) {
        this._pulseLight(pal[0], 0.18, 0.28 * durScale);
        this._shake(animOff ? 0.05 : 0.14, 0.22 * durScale);
      } else if (
        info.archetype === 'explosion' ||
        sig === 'fireblast' ||
        sig === 'solarbeam' ||
        sig === 'hyperbeam' ||
        sig === 'earthquake' ||
        sig === 'fissure' ||
        sig === 'thunder'
      ) {
        this._shake(animOff ? 0.08 : 0.24 * Math.min(1.2, impactScale), 0.3 * durScale);
      } else {
        this._shake(animOff ? 0.04 : 0.12 * Math.min(1.2, impactScale), 0.2 * durScale);
      }
      return;
    }

    if (isExplode || info.archetype === 'explosion') {
      this.vfx.spawnDome(center, {
        style: 'Fire',
        color: 0xffb703,
        startRadius: 0.32,
        endRadius: 2.85,
        duration: 0.56 * durScale,
        hexPattern: false,
        opacity: 0.88,
        hdrBoost: 1.34,
      });
      const colors = [0xffffff, 0xffb703, 0xff551a];
      for (let i = 0; i < (animOff ? 2 : 3); i++) {
        this._schedule(i * 0.065 * durScale, () => {
          this.vfx?.spawnShockwave(center, {
            style: 'Fire',
            color: colors[i],
            startRadius: 0.2,
            endRadius: (2.4 + i * 0.65),
            duration: 0.45 * durScale,
            opacity: 0.95,
            thickness: 0.36,
            hdrBoost: 1.32,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 14 : 46,
        speed: 7.2,
        spread: 1.5,
        life: 0.65 * durScale,
        size: 0.38,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 8 : 26,
        speed: 3.4,
        spread: 1.4,
        gravity: -1.4,
        life: 0.8 * durScale,
        size: 0.54,
        sizeEnd: 0.95,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xffb703, { intensity: 11.0, distance: 14, duration: 0.48 * durScale });
      this._shake(animOff ? 0.14 : 0.42, 0.55 * durScale);
      this._cameraPulse(-5.5, 0.38 * durScale);
      this._pulseLight(0xff551a, 0.42, 0.5 * durScale);
    }
    // 2. SIGNATURE IMPACTS
    else if (sig === 'fireblast') {
      if (!animOff) this._spawnDaimonjiStar(center, 0.56, 1.35 * effScale);
      this.vfx.spawnAuraPillar(ground, {
        style: 'Fire',
        color: 0xff551a,
        secondaryColor: 0xfef08a,
        radius: 1.2 * effScale,
        height: 2.6,
        duration: 0.6 * durScale,
        direction: 'up',
        rings: 3,
        hdrBoost: 1.3,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Fire',
        startRadius: 0.24,
        endRadius: 2.7 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 12 : 34,
        speed: 5.8,
        life: 0.58 * durScale,
        layer: 'spark',
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        count: animOff ? 6 : 18,
        speed: 2.4,
        gravity: -1.5,
        life: 0.68 * durScale,
        size: 0.46,
        sizeEnd: 0.88,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xff551a, { intensity: 8.5, distance: 11, duration: 0.4 * durScale });
      this._shake(animOff ? 0.1 : 0.26, 0.34 * durScale);
      this._pulseLight(0xff551a, 0.28, 0.38 * durScale);
    } else if (sig === 'solarbeam') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Grass',
        color: 0x4ade80,
        secondaryColor: 0xfef08a,
        radius: 1.25 * effScale,
        height: 2.8,
        duration: 0.64 * durScale,
        direction: 'up',
        rings: 4,
        hdrBoost: 1.32,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Grass',
        color: 0xfef08a,
        startRadius: 0.22,
        endRadius: 2.8 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.32,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Grass',
        colors: [0xfef08a, 0x4ade80, 0xffffff],
        count: animOff ? 12 : 36,
        speed: 6.0,
        life: 0.6 * durScale,
        layer: 'spark',
        hdrBoost: 1.32,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.0, distance: 11, duration: 0.42 * durScale });
      this._shake(animOff ? 0.1 : 0.26, 0.34 * durScale);
    } else if (sig === 'earthquake' || sig === 'fissure') {
      this.vfx.spawnShockwave(ground, {
        style: 'Ground',
        startRadius: 0.3,
        endRadius: (sig === 'fissure' ? 3.2 : 2.75) * effScale,
        duration: 0.52 * durScale,
        hdrBoost: 1.24,
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 10 : 28,
        speed: 5.5,
        upward: 2.8,
        gravity: 8.5,
        life: 0.62 * durScale,
        size: 0.24,
        layer: 'shard',
      });
      this.vfx.spawnParticles({
        origin: ground,
        style: 'Ground',
        count: animOff ? 8 : 22,
        speed: 3.2,
        upward: 1.0,
        gravity: -0.5,
        life: 0.7 * durScale,
        size: 0.48,
        sizeEnd: 0.9,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xfbbf24, { intensity: 7.0, distance: 10, duration: 0.36 * durScale });
      this._shake(animOff ? 0.12 : 0.34, 0.45 * durScale);
      this._cameraPulse(-4.2, 0.3 * durScale);
    } else if (sig === 'thunder' || sig === 'thunderbolt' || sig === 'thundershock' || sig === 'thunderpunch') {
      this.vfx.spawnShockwave(center, {
        style: 'Electric',
        color: 0xfef08a,
        startRadius: 0.2,
        endRadius: 2.2 * impactScale,
        duration: 0.38 * durScale,
        hdrBoost: 1.34,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Electric',
        count: animOff ? 10 : Math.round(28 * multiScale),
        speed: 6.4,
        life: 0.45 * durScale,
        layer: 'spark',
        hdrBoost: 1.34,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.5, distance: 11, duration: 0.36 * durScale });
      this._shake(animOff ? 0.08 : 0.24 * impactScale, 0.3 * durScale);
    } else if (sig === 'psychic' || sig === 'psybeam' || sig === 'confusion' || sig === 'psywave' || sig === 'psychic_wave') {
      this.vfx.spawnShockwave(center, {
        style: 'Psychic',
        color: 0xec4899,
        secondaryColor: 0x67e8f9,
        startRadius: 0.2,
        endRadius: 2.2 * impactScale,
        duration: 0.42 * durScale,
        hdrBoost: 1.24,
      });
      if (!animOff) {
        this._schedule(0.075, () => {
          this.vfx?.spawnShockwave(center, {
            style: 'Psychic',
            color: 0x67e8f9,
            startRadius: 0.2,
            endRadius: 1.85 * impactScale,
            duration: 0.36,
            normal: atkDir,
            hdrBoost: 1.22,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Psychic',
        colors: [0xec4899, 0x67e8f9, 0xfce7f3],
        count: animOff ? 8 : 20,
        speed: 4.6,
        swirl: 5.5,
        life: 0.5 * durScale,
        layer: 'glow',
        hdrBoost: 1.24,
      });
      this.vfx.spawnLightFlash(center, 0xec4899, { intensity: 5.2, distance: 9, duration: 0.32 * durScale });
      this._shake(animOff ? 0.06 : 0.18 * impactScale, 0.28 * durScale);
      this._cameraPulse(-3.4, 0.26 * durScale);
    } else if (sig === 'hyperbeam') {
      this.vfx.spawnShockwave(center, {
        style: 'Normal',
        color: 0xffffff,
        secondaryColor: 0xf59e0b,
        startRadius: 0.25,
        endRadius: 2.75 * effScale,
        duration: 0.46 * durScale,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Normal',
        colors: [0xffffff, 0xfef08a, 0xf97316],
        count: animOff ? 10 : 28,
        speed: 6.2,
        life: 0.52 * durScale,
        layer: 'spark',
        hdrBoost: 1.26,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Normal',
        count: animOff ? 5 : 14,
        speed: 2.6,
        gravity: -0.9,
        life: 0.62 * durScale,
        size: 0.42,
        sizeEnd: 0.8,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 6.5, distance: 10.5, duration: 0.38 * durScale });
      this._shake(animOff ? 0.1 : 0.3, 0.38 * durScale);
      this._cameraPulse(-4.6, 0.32 * durScale);
    } else if (sig === 'dragonrage') {
      this.vfx.spawnAuraPillar(ground, {
        style: 'Dragon',
        color: 0x6366f1,
        secondaryColor: 0xfbbf24,
        radius: 1.1 * effScale,
        height: 2.4,
        duration: 0.56 * durScale,
        direction: 'up',
        rings: 3,
        hdrBoost: 1.3,
      });
      this.vfx.spawnShockwave(center, {
        style: 'Dragon',
        color: 0x6366f1,
        secondaryColor: 0xfbbf24,
        startRadius: 0.22,
        endRadius: 2.4 * impactScale,
        duration: 0.44 * durScale,
        hdrBoost: 1.3,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Dragon',
        colors: [0x6366f1, 0xfbbf24, 0xffffff],
        count: animOff ? 10 : 28,
        speed: 5.4,
        life: 0.52 * durScale,
        layer: 'spark',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, 0x818cf8, { intensity: 7.5, distance: 10, duration: 0.36 * durScale });
      this._shake(animOff ? 0.08 : 0.22, 0.3 * durScale);
    } else if (sig === 'icebeam' || sig === 'blizzard' || sig === 'aurorabeam' || sig === 'icepunch') {
      this.vfx.spawnShockwave(center, {
        style: 'Ice',
        startRadius: 0.2,
        endRadius: 2.3 * impactScale,
        duration: 0.42 * durScale,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Ice',
        count: animOff ? 8 : 26,
        speed: 5.2,
        gravity: 3.5,
        life: 0.56 * durScale,
        size: 0.22,
        layer: 'shard',
        hdrBoost: 1.25,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Ice',
        count: animOff ? 6 : 18,
        speed: 2.2,
        gravity: -0.6,
        life: 0.68 * durScale,
        size: 0.42,
        sizeEnd: 0.82,
        layer: 'smoke',
      });
      this.vfx.spawnLightFlash(center, 0x67e8f9, { intensity: 7.0, distance: 9.5, duration: 0.36 * durScale });
      this._shake(animOff ? 0.07 : 0.2 * impactScale, 0.28 * durScale);
    } else if (sig === 'hydropump' || sig === 'surf' || sig === 'waterfall' || sig === 'bubblebeam') {
      this.vfx.spawnShockwave(ground, {
        style: 'Water',
        startRadius: 0.25,
        endRadius: 2.5 * impactScale,
        duration: 0.44 * durScale,
        hdrBoost: 1.28,
      });
      if (!animOff) {
        this._schedule(0.08, () => {
          this.vfx?.spawnShockwave(ground, {
            style: 'Water',
            color: 0xbae6fd,
            startRadius: 0.2,
            endRadius: 1.95 * impactScale,
            duration: 0.38,
            hdrBoost: 1.24,
          });
        });
      }
      this.vfx.spawnParticles({
        origin: center,
        style: 'Water',
        count: animOff ? 10 : 30,
        speed: 5.4,
        upward: 1.8,
        gravity: 4.5,
        life: 0.56 * durScale,
        layer: 'glow',
        hdrBoost: 1.28,
      });
      this.vfx.spawnLightFlash(center, 0x38bdf8, { intensity: 6.8, distance: 9.5, duration: 0.34 * durScale });
      this._shake(animOff ? 0.07 : 0.22 * impactScale, 0.3 * durScale);
    } else if (info.archetype === 'slash') {
      const slashCount = sig === 'furyswipes' || sig === 'slash' || sig === 'razorleaf' ? 3 : 2;
      this.vfx.spawnSlash(center, {
        style: info.style,
        color: pal[0],
        coreColor: 0xffffff,
        count: animOff ? 1 : slashCount,
        radius: 1.05 * Math.min(1.25, impactScale),
        duration: 0.34 * durScale,
        spreadAngle: 0.72,
        hdrBoost: 1.3,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : Math.round(22 * multiScale),
        speed: 5.6,
        life: 0.42 * durScale,
        layer: 'spark',
        hdrBoost: 1.3,
      });
      this.vfx.spawnLightFlash(center, pal[0], { intensity: 5.5 * impactScale, distance: 8, duration: 0.26 * durScale });
      this._shake(animOff ? 0.06 : 0.16 * impactScale, 0.22 * durScale);
    } else if (info.archetype === 'drain') {
      this.vfx.spawnShockwave(center, {
        style: info.style,
        startRadius: 0.2,
        endRadius: 1.85 * impactScale,
        duration: 0.38 * durScale,
        hdrBoost: 1.26,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        count: animOff ? 8 : 20,
        speed: 4.2,
        life: 0.45 * durScale,
        layer: 'glow',
        hdrBoost: 1.26,
      });
      if (this._lastMoveFromPos) {
        this.vfx.spawnProjectile(center, this._lastMoveFromPos, {
          style: 'Heal',
          color: 0x4ade80,
          size: 0.16,
          arcHeight: 0.55,
          duration: 0.32 * durScale,
          trailRate: 38,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.04,
          spread: 0.28,
          hdrBoost: 1.28,
          onImpact: (p) => {
            this.vfx?.spawnAuraPillar(this._splitPos(p, true).ground, {
              style: 'Heal',
              radius: 0.85,
              height: 1.7,
              duration: 0.48 * durScale,
              direction: 'up',
              rings: 2,
              hdrBoost: 1.22,
            });
          },
        });
      }
      this._shake(animOff ? 0.05 : 0.14 * impactScale, 0.22 * durScale);
    } else {
      // Standard & heavy impacts (Rock Slide, Mega Punch, Body Slam, Sludge, Smog, etc.)
      const isToxicCloud = sig === 'sludge' || sig === 'smog';
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[0],
        secondaryColor: pal[1],
        startRadius: 0.2,
        endRadius: 2.1 * impactScale,
        duration: 0.4 * durScale,
        normal: info.isContact ? atkDir : null,
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? 8 : Math.round(24 * multiScale * Math.min(1.4, info.intensity)),
        speed: 4.8 * Math.min(1.4, impactScale),
        life: 0.48 * durScale,
        layer: info.archetype === 'heavy_strike' ? 'spark' : 'glow',
        hdrBoost: 1.28,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: info.style,
        colors: pal,
        count: animOff ? (isToxicCloud ? 6 : 4) : (isToxicCloud ? 16 : 10),
        speed: isToxicCloud ? 2.6 : 2.1,
        gravity: -0.7,
        life: (isToxicCloud ? 0.68 : 0.55) * durScale,
        size: isToxicCloud ? 0.42 : 0.34,
        sizeEnd: isToxicCloud ? 0.84 : 0.66,
        layer: 'smoke',
      });
      if (sig === 'rockslide' || sig === 'rockthrow') {
        this.vfx.spawnParticles({
          origin: center,
          style: 'Rock',
          count: animOff ? 6 : 16,
          speed: 4.6,
          gravity: 7.5,
          life: 0.52 * durScale,
          layer: 'shard',
        });
      }
      this.vfx.spawnLightFlash(center, pal[0], { intensity: 6.2 * impactScale, distance: 9, duration: 0.32 * durScale });
      this._shake(animOff ? 0.06 : 0.18 * impactScale, 0.26 * durScale);
    }

    // 3. CRITICAL HIT & SUPER EFFECTIVE & OHKO DRAMATIC AMPLIFIERS
    if (isOhko) {
      this.vfx.spawnGroundCrack(ground, { style: info.style, radius: 2.1, duration: 0.72 * durScale, spikes: 10, hdrBoost: 1.28 });
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: 0xffffff,
        startRadius: 0.25,
        endRadius: 3.1,
        duration: 0.5 * durScale,
        hdrBoost: 1.35,
      });
      this._shake(animOff ? 0.12 : 0.36, 0.45 * durScale);
      this._cameraPulse(-5.0, 0.35 * durScale);
    }

    if (crit) {
      const tiltNormal = new THREE.Vector3(atkDir.z, 0.75, -atkDir.x).normalize();
      this.vfx.spawnShockwave(center, {
        style: 'Fire',
        color: 0xfacc15,
        secondaryColor: 0xef4444,
        startRadius: 0.22,
        endRadius: 2.75,
        duration: 0.42 * durScale,
        normal: tiltNormal,
        thickness: 0.36,
        hdrBoost: 1.35,
      });
      this.vfx.spawnParticles({
        origin: center,
        style: 'Fire',
        colors: [0xfef08a, 0xef4444, 0xffffff],
        count: animOff ? 10 : 26,
        speed: 7.4,
        spread: 1.35,
        life: 0.46 * durScale,
        size: 0.32,
        layer: 'spark',
        hdrBoost: 1.35,
      });
      this.vfx.spawnLightFlash(center, 0xfef08a, { intensity: 9.5, distance: 12, duration: 0.38 * durScale });
      this._shake(animOff ? 0.08 : 0.2, 0.28 * durScale);
      this._cameraPulse(-3.6, 0.24 * durScale);
    }

    if (crit || isOhko) {
      this._spawnJoeCritBurst(center, { isOhko, animOff });
    }

    if (isSuper && hitIndex === 0) {
      this.vfx.spawnShockwave(center, {
        style: info.style,
        color: pal[1],
        secondaryColor: 0xffffff,
        startRadius: 0.3,
        endRadius: 2.65,
        duration: 0.46 * durScale,
        opacity: 0.92,
        hdrBoost: 1.3,
      });
      this._pulseLight(pal[0], 0.24, 0.34 * durScale);
      this._shake(animOff ? 0.06 : 0.14, 0.24 * durScale);
    }
  }

  /** Status, heal, barrier, stat boost/drop, confusion, leech seed, haze, mist, transform, substitute, drain. */
  playStatusMove(kind, fromPos, toPos, { style = 'Status', move = null, animOff = false } = {}) {
    const fromVec = _resolveSafeVec(fromPos);
    let resolvedToPos = toPos ? _resolveSafeVec(toPos) : fromVec.clone();
    if (fromVec.distanceToSquared(resolvedToPos) < 1e-4) {
      const p = this._persistent?.player;
      const e = this._persistent?.enemy;
      if (p?.hasCreature && e?.hasCreature) {
        const dP = fromVec.distanceToSquared(p.basePos);
        const dE = fromVec.distanceToSquared(e.basePos);
        resolvedToPos = (dP <= dE ? e.basePos : p.basePos).clone().add(new THREE.Vector3(0, 0.72, 0));
      } else {
        resolvedToPos = fromVec.clone().add(new THREE.Vector3(fromVec.x <= 0 ? 3.8 : -3.8, 0, fromVec.z >= 0 ? -3.8 : 3.8));
      }
    }

    const fromSplit = this._splitPos(fromVec, true);
    const toSplit = this._splitPos(resolvedToPos, true);
    const effStyle = move?.vfx || move?.type || style || 'Status';
    const pal = getPalette(effStyle);
    const durScale = animOff ? 0.32 : 1.0;

    const KIND_TO_MOVE = {
      splash: { id: 'splash', name: 'Splash', type: 'Water' },
      rest: { id: 'rest', name: 'Rest', type: 'Psychic' },
      metronome: { id: 'metronome', name: 'Metronome', type: 'Normal' },
      substitute: { id: 'substitute', name: 'Substitute', type: 'Normal' },
      transform: { id: 'transform', name: 'Transform', type: 'Normal' },
      reflect: { id: 'reflect', name: 'Reflect', type: 'Psychic' },
      lightScreen: { id: 'lightscreen', name: 'Light Screen', type: 'Psychic' },
      lightscreen: { id: 'lightscreen', name: 'Light Screen', type: 'Psychic' },
      leechSeed: { id: 'leechseed', name: 'Leech Seed', type: 'Grass' },
      haze: { id: 'haze', name: 'Haze', type: 'Ice' },
      mist: { id: 'mist', name: 'Mist', type: 'Ice' },
      disable: { id: 'disable', name: 'Disable', type: 'Normal' },
      roar: { id: 'roar', name: 'Roar', type: 'Normal' },
      whirlwind: { id: 'whirlwind', name: 'Whirlwind', type: 'Normal' },
      teleport: { id: 'teleport', name: 'Teleport', type: 'Psychic' },
      conversion: { id: 'conversion', name: 'Conversion', type: 'Normal' },
      flash: { id: 'flash', name: 'Flash', type: 'Normal' },
    };
    const statusMove =
      move || KIND_TO_MOVE[kind] || (BESPOKE_SIGNATURE_KEYS.has(cleanMoveKey(kind)) ? kind : null);
    const bespokeRes = statusMove
      ? this.bespoke?.playBespoke('status', statusMove, fromVec, resolvedToPos, {
          style: effStyle,
          move: statusMove,
          kind,
          animOff,
        })
      : null;

    if (!this.vfx) return;

    if (bespokeRes?.handled) {
      const key = cleanMoveKey(statusMove);
      const isSelfTarget =
        statusMove?.target === 'self' ||
        kind === 'statUp' ||
        kind === 'heal' ||
        kind === 'reflect' ||
        kind === 'lightScreen' ||
        kind === 'lightscreen' ||
        kind === 'focusEnergy' ||
        kind === 'substitute' ||
        kind === 'transform' ||
        kind === 'mist' ||
        kind === 'metronome' ||
        kind === 'rest';
      const targetSplit = isSelfTarget ? fromSplit : toSplit;

      this.vfx.spawnParticles({
        origin: targetSplit.center,
        style: effStyle,
        colors: pal,
        count: animOff ? 3 : 6,
        speed: 2.0,
        spread: 0.75,
        swirl: 4.2,
        upward: 1.2,
        gravity: -0.4,
        life: 0.42 * durScale,
        size: 0.22,
        sizeEnd: 0.04,
        radius: 0.52,
        layer: 'spark',
        hdrBoost: 1.0,
      });

      if (kind === 'splash') {
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: 'Water',
          color: 0x38bdf8,
          secondaryColor: 0xe0f2fe,
          startRadius: 0.16,
          endRadius: 1.35,
          duration: 0.32 * durScale,
          opacity: 0.72,
          hdrBoost: 1.0,
        });
      } else {
        this.vfx.spawnLightFlash(targetSplit.ground, pal[0], {
          intensity: key === 'flash' ? 2.6 : 1.4,
          distance: key === 'flash' ? 7.0 : 5.0,
          duration: 0.2 * durScale,
        });
      }
      return;
    }

    switch (kind) {
      case 'heal': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Heal',
          color: 0x4ade80,
          secondaryColor: 0xf472b6,
          radius: 1.0,
          height: 2.2,
          duration: 0.68 * durScale,
          direction: 'up',
          rings: animOff ? 2 : 4,
          hdrBoost: 1.25,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Heal',
          colors: [0x4ade80, 0xf472b6, 0xffffff],
          count: animOff ? 10 : 24,
          speed: 2.4,
          upward: 2.2,
          gravity: -1.4,
          life: 0.65 * durScale,
          layer: 'glow',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0x4ade80, { intensity: 5.5, distance: 8, duration: 0.4 * durScale });
        break;
      }

      case 'statUp': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: effStyle,
          color: pal[0],
          secondaryColor: pal[1],
          radius: 0.95,
          height: 2.1,
          duration: 0.6 * durScale,
          direction: 'up',
          rings: 3,
          hdrBoost: 1.25,
        });
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: effStyle,
          startRadius: 0.2,
          endRadius: 1.65,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: effStyle,
          count: animOff ? 8 : 20,
          speed: 2.8,
          upward: 2.6,
          gravity: -1.2,
          life: 0.55 * durScale,
          layer: 'spark',
          hdrBoost: 1.26,
        });
        break;
      }

      case 'statDown': {
        this.vfx.spawnAuraPillar(toSplit.ground, {
          style: effStyle === 'Normal' ? 'Status' : effStyle,
          color: 0xa855f7,
          secondaryColor: 0xf43f5e,
          radius: 0.95,
          height: 2.0,
          duration: 0.58 * durScale,
          direction: 'down',
          rings: 3,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: toSplit.center,
          style: 'Status',
          colors: [0xa855f7, 0xf43f5e, 0xfde047],
          count: animOff ? 8 : 18,
          speed: 2.5,
          upward: -1.2,
          gravity: 3.0,
          life: 0.5 * durScale,
          layer: 'glow',
          hdrBoost: 1.24,
        });
        break;
      }

      case 'reflect': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Psychic',
          color: 0xfbbf24,
          startRadius: 0.35,
          endRadius: 1.48,
          duration: 0.58 * durScale,
          hexPattern: true,
          opacity: 0.88,
          hdrBoost: 1.28,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Catch',
          count: animOff ? 8 : 20,
          speed: 3.4,
          swirl: 3.5,
          life: 0.5 * durScale,
          layer: 'spark',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0xfbbf24, { intensity: 6.0, distance: 8, duration: 0.35 * durScale });
        break;
      }

      case 'lightScreen': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Ice',
          color: 0x38bdf8,
          startRadius: 0.35,
          endRadius: 1.48,
          duration: 0.58 * durScale,
          hexPattern: true,
          opacity: 0.88,
          hdrBoost: 1.28,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Ice',
          count: animOff ? 8 : 20,
          speed: 3.4,
          swirl: 3.5,
          life: 0.5 * durScale,
          layer: 'spark',
          hdrBoost: 1.28,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0x38bdf8, { intensity: 6.0, distance: 8, duration: 0.35 * durScale });
        break;
      }

      case 'focusEnergy': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Fire',
          color: 0xef4444,
          secondaryColor: 0xfacc15,
          radius: 0.9,
          height: 2.2,
          duration: 0.62 * durScale,
          direction: 'up',
          rings: 4,
          hdrBoost: 1.3,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Fire',
          colors: [0xef4444, 0xfacc15, 0xffffff],
          count: animOff ? 8 : 22,
          speed: 3.5,
          swirl: 6.0,
          life: 0.52 * durScale,
          layer: 'spark',
          hdrBoost: 1.3,
        });
        this._cameraPulse(-2.4, 0.24 * durScale);
        break;
      }

      case 'leechSeed': {
        this.vfx.spawnProjectile(fromSplit.center, toSplit.center, {
          style: 'Grass',
          color: 0x4ade80,
          size: 0.18,
          arcHeight: 0.88,
          duration: 0.34 * durScale,
          trailRate: 34,
          shape: 'leaf',
          spin: 10,
          count: 2,
          stagger: 0.06,
          spread: 0.22,
          hdrBoost: 1.24,
          onImpact: (p) => {
            this.vfx?.spawnShockwave(p, {
              style: 'Grass',
              startRadius: 0.18,
              endRadius: 1.5,
              duration: 0.38 * durScale,
              hdrBoost: 1.24,
            });
          },
        });
        break;
      }

      case 'confuse': {
        this.vfx.spawnDome(toSplit.center, {
          style: 'Psychic',
          color: 0xe879f9,
          startRadius: 0.2,
          endRadius: 1.28,
          duration: 0.45 * durScale,
          hexPattern: false,
          opacity: 0.78,
          hdrBoost: 1.26,
        });
        this.vfx.spawnParticles({
          origin: toSplit.center.clone().add(new THREE.Vector3(0, 0.35, 0)),
          style: 'Psychic',
          colors: [0xf472b6, 0xfef08a, 0x38bdf8],
          count: animOff ? 8 : 20,
          speed: 3.0,
          swirl: 6.5,
          life: 0.56 * durScale,
          layer: 'glow',
          hdrBoost: 1.28,
        });
        break;
      }

      case 'statusInflict': {
        if (effStyle === 'Electric') {
          this.vfx.spawnLightning(fromSplit.center, toSplit.center, {
            style: 'Electric',
            branches: 2,
            segments: 10,
            jitter: 0.28,
            width: 0.08,
            duration: 0.32 * durScale,
            hdrBoost: 1.32,
          });
        } else {
          this.vfx.spawnProjectile(fromSplit.center, toSplit.center, {
            style: effStyle,
            color: pal[0],
            size: 0.18,
            arcHeight: 0.48,
            duration: 0.3 * durScale,
            trailRate: 36,
            shape: effStyle === 'Poison' ? 'bubble' : 'orb',
            count: animOff ? 1 : 3,
            stagger: 0.04,
            spread: 0.25,
            hdrBoost: 1.26,
          });
        }
        this._schedule(0.22 * durScale, () => {
          this.vfx?.spawnShockwave(toSplit.center, {
            style: effStyle,
            color: pal[0],
            startRadius: 0.18,
            endRadius: 1.55,
            duration: 0.38 * durScale,
            hdrBoost: 1.26,
          });
          this.vfx?.spawnParticles({
            origin: toSplit.center,
            style: effStyle,
            colors: pal,
            count: animOff ? 8 : 20,
            speed: 3.4,
            gravity: effStyle === 'Poison' ? -1.2 : 1.5,
            life: 0.54 * durScale,
            size: effStyle === 'Grass' ? 0.34 : 0.24,
            sizeEnd: effStyle === 'Grass' ? 0.68 : 0.04,
            layer: effStyle === 'Grass' ? 'smoke' : 'glow',
            hdrBoost: 1.26,
          });
        });
        break;
      }

      case 'haze': {
        for (const pt of [fromSplit.center, toSplit.center]) {
          this.vfx.spawnShockwave(pt, {
            style: 'Ice',
            color: 0xe0f2fe,
            startRadius: 0.25,
            endRadius: 2.6,
            duration: 0.55 * durScale,
            hdrBoost: 1.2,
          });
          this.vfx.spawnParticles({
            origin: pt,
            style: 'Ice',
            colors: [0xe0f2fe, 0x94a3b8, 0xffffff],
            count: animOff ? 8 : 18,
            speed: 2.8,
            gravity: -0.6,
            life: 0.72 * durScale,
            size: 0.46,
            sizeEnd: 0.88,
            layer: 'smoke',
          });
        }
        break;
      }

      case 'mist': {
        this.vfx.spawnDome(fromSplit.center, {
          style: 'Ice',
          color: 0xbae6fd,
          startRadius: 0.3,
          endRadius: 1.55,
          duration: 0.55 * durScale,
          opacity: 0.65,
          hdrBoost: 1.18,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: 'Ice',
          count: animOff ? 8 : 18,
          speed: 2.4,
          gravity: -0.5,
          life: 0.7 * durScale,
          size: 0.42,
          sizeEnd: 0.82,
          layer: 'smoke',
        });
        break;
      }

      case 'transform': {
        this.vfx.spawnAuraPillar(fromSplit.ground, {
          style: 'Evolve',
          color: 0xf472b6,
          secondaryColor: 0x38bdf8,
          radius: 1.0,
          height: 2.3,
          duration: 0.62 * durScale,
          direction: 'up',
          rings: 4,
          hdrBoost: 1.3,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Evolve',
          count: animOff ? 10 : 28,
          speed: 4.5,
          swirl: 6.5,
          life: 0.56 * durScale,
          layer: 'glow',
          hdrBoost: 1.3,
        });
        this.vfx.spawnLightFlash(fromSplit.center, 0xffffff, { intensity: 7.5, distance: 9, duration: 0.36 * durScale });
        break;
      }

      case 'substitute': {
        this.vfx.spawnShockwave(fromSplit.center, {
          style: 'Normal',
          color: 0xfef08a,
          startRadius: 0.2,
          endRadius: 1.65,
          duration: 0.4 * durScale,
          hdrBoost: 1.24,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Normal',
          count: animOff ? 6 : 16,
          speed: 3.0,
          gravity: -0.5,
          life: 0.55 * durScale,
          size: 0.4,
          sizeEnd: 0.76,
          layer: 'smoke',
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: 'Catch',
          count: animOff ? 6 : 16,
          speed: 4.0,
          life: 0.45 * durScale,
          layer: 'spark',
          hdrBoost: 1.26,
        });
        break;
      }

      case 'drain': {
        this.vfx.spawnProjectile(toSplit.center, fromSplit.center, {
          style: 'Heal',
          color: 0x4ade80,
          size: 0.16,
          arcHeight: 0.5,
          duration: 0.32 * durScale,
          trailRate: 40,
          shape: 'orb',
          count: animOff ? 2 : 4,
          stagger: 0.04,
          spread: 0.25,
          hdrBoost: 1.28,
          onImpact: () => {
            this.vfx?.spawnAuraPillar(fromSplit.ground, {
              style: 'Heal',
              radius: 0.9,
              height: 1.8,
              duration: 0.48 * durScale,
              direction: 'up',
              rings: 3,
              hdrBoost: 1.24,
            });
          },
        });
        break;
      }

      case 'splash': {
        this.vfx.spawnShockwave(fromSplit.ground, {
          style: 'Water',
          color: 0x38bdf8,
          secondaryColor: 0xe0f2fe,
          startRadius: 0.16,
          endRadius: 1.5,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.ground,
          style: 'Water',
          count: animOff ? 6 : 16,
          speed: 3.2,
          upward: 2.8,
          gravity: 7.0,
          life: 0.45 * durScale,
          layer: 'glow',
          hdrBoost: 1.22,
        });
        break;
      }

      default: {
        this.vfx.spawnShockwave(fromSplit.center, {
          style: effStyle,
          startRadius: 0.2,
          endRadius: 1.5,
          duration: 0.38 * durScale,
          hdrBoost: 1.22,
        });
        this.vfx.spawnParticles({
          origin: fromSplit.center,
          style: effStyle,
          count: animOff ? 8 : 18,
          speed: 3.6,
          life: 0.48 * durScale,
          layer: 'glow',
          hdrBoost: 1.24,
        });
      }
    }
  }

  /** Dramatic send-out emergence pillar + elemental flash (upgraded for Legendaries). */
  playSendOut(pos, type = 'Normal', { isLegendary = false, animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(pos, false);
    const pal = getPalette(type);
    const durScale = animOff ? 0.32 : 1.0;

    this.vfx.spawnAuraPillar(ground, {
      style: type,
      color: pal[0],
      secondaryColor: isLegendary ? 0xfef08a : pal[1],
      radius: isLegendary ? 1.25 : 0.95,
      height: isLegendary ? 3.2 : 2.25,
      duration: (isLegendary ? 0.85 : 0.6) * durScale,
      direction: 'up',
      rings: isLegendary ? 5 : 3,
      hdrBoost: isLegendary ? 1.32 : 1.24,
    });

    this.vfx.spawnShockwave(ground, {
      style: type,
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.2,
      endRadius: isLegendary ? 2.9 : 2.1,
      duration: 0.46 * durScale,
      hdrBoost: isLegendary ? 1.32 : 1.24,
    });

    this.vfx.spawnParticles({
      origin: center,
      style: type,
      colors: pal,
      count: animOff ? 10 : isLegendary ? 42 : 24,
      speed: isLegendary ? 5.6 : 4.2,
      upward: 1.6,
      life: 0.58 * durScale,
      layer: 'spark',
      hdrBoost: isLegendary ? 1.32 : 1.26,
    });

    this.vfx.spawnLightFlash(center, pal[0], {
      intensity: isLegendary ? 9.5 : 6.0,
      distance: isLegendary ? 12 : 8.5,
      duration: 0.4 * durScale,
    });

    if (isLegendary) {
      if (!animOff) {
        this._schedule(0.1, () => {
          this.vfx?.spawnShockwave(ground, {
            style: 'Evolve',
            color: 0xfef08a,
            startRadius: 0.25,
            endRadius: 3.4,
            duration: 0.55,
            hdrBoost: 1.34,
          });
        });
      }
      this._shake(animOff ? 0.08 : 0.24, 0.36 * durScale);
      this._pulseLight(pal[0], 0.3, 0.45 * durScale);
      this._cameraPulse(-3.5, 0.35 * durScale);
    }
  }

  /** Creature fainting dissolve burst. */
  playFaint(pos, type = 'Normal', { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground, center } = this._splitPos(pos, false);
    const pal = getPalette(type);
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnShockwave(ground, {
      style: type,
      color: pal[1],
      startRadius: 0.3,
      endRadius: 1.75,
      duration: 0.42 * durScale,
      opacity: 0.72,
      hdrBoost: 1.16,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: type,
      colors: pal,
      count: animOff ? 8 : 22,
      speed: 2.8,
      upward: -0.4,
      gravity: 1.2,
      life: 0.62 * durScale,
      layer: 'glow',
      hdrBoost: 1.18,
    });
    this.vfx.spawnParticles({
      origin: ground,
      style: 'Normal',
      count: animOff ? 5 : 12,
      speed: 2.2,
      gravity: -0.5,
      life: 0.65 * durScale,
      size: 0.38,
      sizeEnd: 0.74,
      layer: 'smoke',
    });
    this.vfx.spawnLightFlash(center, pal[1], { intensity: 3.8, distance: 6.5, duration: 0.3 * durScale });
  }

  /** Pokeball throw arc trail. */
  playCaptureThrow(fromPos, toPos, { ballId = 'joeball', animOff = false } = {}) {
    if (!this.vfx) return;
    const from = _resolveSafeVec(fromPos);
    const to = _resolveSafeVec(toPos);
    const pal = BALL_PALETTES[ballId] || BALL_PALETTES.joeball;
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnLightFlash(from, pal[0], { intensity: 4.5, distance: 6, duration: 0.22 * durScale });
    const trailSteps = animOff ? 3 : 6;
    for (let i = 0; i < trailSteps; i++) {
      const t = i / trailSteps;
      this._schedule(t * 0.28 * durScale, () => {
        const p = new THREE.Vector3().lerpVectors(from, to, t);
        p.y += Math.sin(t * Math.PI) * 1.05;
        this.vfx?.spawnParticles({
          origin: p,
          style: 'Catch',
          colors: pal,
          count: animOff ? 2 : 5,
          speed: 1.4,
          gravity: -0.4,
          life: 0.32 * durScale,
          size: 0.22,
          layer: 'glow',
          hdrBoost: 1.26,
        });
      });
    }
  }

  /** Pokeball opening & digitizing wild creature into ball. */
  playCaptureAbsorb(pos, { ballId = 'joeball', animOff = false } = {}) {
    if (!this.vfx) return;
    const { center } = this._splitPos(pos, false);
    const pal = BALL_PALETTES[ballId] || BALL_PALETTES.joeball;
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnDome(center, {
      style: 'Catch',
      color: pal[0],
      startRadius: 1.38,
      endRadius: 0.14,
      duration: 0.46 * durScale,
      opacity: 0.9,
      hdrBoost: 1.3,
    });
    this.vfx.spawnShockwave(center, {
      style: 'Catch',
      color: pal[0],
      secondaryColor: pal[1],
      startRadius: 0.18,
      endRadius: 1.9,
      duration: 0.38 * durScale,
      hdrBoost: 1.28,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: 'Catch',
      colors: pal,
      count: animOff ? 10 : 28,
      speed: 4.4,
      swirl: 5.5,
      life: 0.45 * durScale,
      layer: 'spark',
      hdrBoost: 1.28,
    });
    this.vfx.spawnLightFlash(center, pal[0], { intensity: 7.5, distance: 9, duration: 0.32 * durScale });
  }

  /** Rhythmic wobble tension ring & sparks. */
  playCaptureWobble(pos, wobbleIndex = 0, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground } = this._splitPos(pos, false);
    const ringCenter = ground.clone().add(new THREE.Vector3(0, 0.22, 0));
    const durScale = animOff ? 0.38 : 1.0;
    const heat = 1 + Math.min(2, wobbleIndex) * 0.25;
    const boost = 1.18 + Math.min(2, wobbleIndex) * 0.06;

    this.vfx.spawnShockwave(ringCenter, {
      style: 'Catch',
      color: wobbleIndex >= 2 ? 0xfacc15 : 0xfef08a,
      startRadius: 0.16,
      endRadius: 0.95 * heat,
      duration: 0.28 * durScale,
      hdrBoost: boost,
    });
    this.vfx.spawnParticles({
      origin: ringCenter,
      style: 'Catch',
      count: animOff ? 4 : 8 + wobbleIndex * 3,
      speed: 2.6 * heat,
      upward: 1.4,
      life: 0.34 * durScale,
      layer: 'spark',
      hdrBoost: boost,
    });
  }

  /** Celebratory golden starburst & aura on capture success. */
  playCaptureSuccess(pos, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { ground } = this._splitPos(pos, false);
    const burstPos = ground.clone().add(new THREE.Vector3(0, 0.32, 0));
    const durScale = animOff ? 0.38 : 1.0;

    this.vfx.spawnAuraPillar(ground, {
      style: 'Catch',
      color: 0xfacc15,
      secondaryColor: 0xffffff,
      radius: 0.95,
      height: 2.4,
      duration: 0.72 * durScale,
      direction: 'up',
      rings: 3,
      hdrBoost: 1.32,
    });
    this.vfx.spawnShockwave(burstPos, {
      style: 'Catch',
      color: 0xfef08a,
      startRadius: 0.2,
      endRadius: 2.5,
      duration: 0.5 * durScale,
      hdrBoost: 1.34,
    });
    // 3 iconic celebratory stars bursting upward
    const starOffsets = [
      new THREE.Vector3(-0.65, 1.35, 0.2),
      new THREE.Vector3(0.0, 1.65, -0.15),
      new THREE.Vector3(0.65, 1.35, 0.2),
    ];
    for (let i = 0; i < starOffsets.length; i++) {
      this.vfx.spawnProjectile(burstPos, burstPos.clone().add(starOffsets[i]), {
        style: 'Catch',
        color: 0xfef08a,
        size: 0.22,
        arcHeight: 0.45,
        duration: 0.42 * durScale,
        trailRate: 35,
        shape: 'star',
        spin: 12,
        count: 1,
        hdrBoost: 1.34,
      });
    }
    this.vfx.spawnParticles({
      origin: burstPos,
      style: 'Catch',
      count: animOff ? 12 : 34,
      speed: 5.2,
      upward: 2.0,
      life: 0.75 * durScale,
      layer: 'spark',
      hdrBoost: 1.34,
    });
    this.vfx.spawnLightFlash(burstPos, 0xfef08a, { intensity: 8.5, distance: 10, duration: 0.45 * durScale });
    this._pulseLight(0xfacc15, 0.18, 0.45 * durScale);
  }

  /** Shatter burst when wild creature breaks free from Pokeball. */
  playCaptureBreakout(pos, { animOff = false } = {}) {
    if (!this.vfx) return;
    const { center } = this._splitPos(pos, false);
    const durScale = animOff ? 0.35 : 1.0;

    this.vfx.spawnDome(center, {
      style: 'Fire',
      color: 0xef4444,
      startRadius: 0.2,
      endRadius: 1.65,
      duration: 0.36 * durScale,
      opacity: 0.85,
      hdrBoost: 1.3,
    });
    this.vfx.spawnShockwave(center, {
      style: 'Normal',
      color: 0xffffff,
      startRadius: 0.2,
      endRadius: 2.2,
      duration: 0.38 * durScale,
      hdrBoost: 1.3,
    });
    this.vfx.spawnParticles({
      origin: center,
      style: 'Fire',
      colors: [0xef4444, 0xffffff, 0xfbbf24],
      count: animOff ? 10 : 28,
      speed: 5.8,
      life: 0.46 * durScale,
      layer: 'spark',
      hdrBoost: 1.3,
    });
    this.vfx.spawnLightFlash(center, 0xffffff, { intensity: 7.0, distance: 9, duration: 0.3 * durScale });
    this._shake(animOff ? 0.06 : 0.16, 0.22 * durScale);
  }

  /** Sync persistent status & volatile 3D visuals cleanly with battle state. */
  syncPersistentEffects({
    playerPos,
    enemyPos,
    playerCreature,
    enemyCreature,
    playerVolatiles,
    enemyVolatiles,
  } = {}) {
    const pBase = playerPos ? toVec3(playerPos) : new THREE.Vector3(-1.9, 80.02, 2.0);
    const eBase = enemyPos ? toVec3(enemyPos) : new THREE.Vector3(2.0, 80.02, -2.0);

    this._syncSide(this._persistent.player, pBase, eBase, playerCreature, playerVolatiles);
    this._syncSide(this._persistent.enemy, eBase, pBase, enemyCreature, enemyVolatiles);
  }

  _syncSide(sideState, basePos, otherPos, creature, volatiles) {
    sideState.basePos.copy(basePos);
    sideState.otherPos.copy(otherPos);
    sideState.group.position.copy(basePos);

    const alive = Boolean(creature && (creature.hp === undefined || creature.hp > 0));
    sideState.hasCreature = alive;
    sideState.group.visible = alive;

    if (!alive) {
      this._clearSideVisuals(sideState);
      return;
    }

    const status = creature.status || null;
    if (sideState.status !== status) {
      this._disposeSideEntry(sideState, 'statusObj');
      sideState.status = status;
      if (status) {
        sideState.statusObj = this._buildStatusVisual(status);
        if (sideState.statusObj) sideState.group.add(sideState.statusObj.group);
      }
    }

    const vol = volatiles || {};
    const hasReflect = Number(vol.reflect) > 0;
    const hasLightScreen = Number(vol.lightScreen) > 0;
    const hasLeech = Boolean(vol.leechSeed);
    const hasConfused = Number(vol.confused) > 0;
    const hasFocus = Boolean(vol.focusEnergy);
    const hasMist = Number(vol.mist) > 0;

    this._syncToggleVisual(sideState, 'reflectObj', hasReflect, () =>
      this._buildBarrierVisual(0xf59e0b, 0xfde047, basePos, otherPos, 0.85, 0.78)
    );
    this._syncToggleVisual(sideState, 'lightScreenObj', hasLightScreen, () =>
      this._buildBarrierVisual(0x0284c7, 0x67e8f9, basePos, otherPos, hasReflect ? 1.08 : 0.88, hasReflect ? 0.92 : 0.78)
    );
    this._syncToggleVisual(sideState, 'leechSeedObj', hasLeech, () => this._buildLeechSeedVisual());
    this._syncToggleVisual(sideState, 'confusedObj', hasConfused, () => this._buildConfusedVisual());
    this._syncToggleVisual(sideState, 'focusObj', hasFocus, () => this._buildFocusVisual());
    this._syncToggleVisual(sideState, 'mistObj', hasMist, () => this._buildMistVisual());
  }

  _syncToggleVisual(sideState, prop, active, factory) {
    if (active && !sideState[prop]) {
      sideState[prop] = factory();
      if (sideState[prop]) sideState.group.add(sideState[prop].group);
    } else if (!active && sideState[prop]) {
      this._disposeSideEntry(sideState, prop);
    }
  }

  /** Get or create a shared static status/field material; cached materials skip per-toggle disposal. */
  _getStatusMat(key, factory) {
    let mat = this._statusMatCache.get(key);
    if (!mat) {
      mat = factory();
      mat._sharedStatusMat = true;
      mat.userData = mat.userData || {};
      mat.userData.shared = true;
      this._statusMatCache.set(key, mat);
    }
    return mat;
  }

  _buildStatusVisual(status) {
    const shared = this._ensureShared();
    const group = new THREE.Group();

    if (status === 'freeze') {
      // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
      const mat = new THREE.MeshLambertMaterial({
        color: 0x22d3ee,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        flatShading: true,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const edgeMat = this._getStatusMat(
        'freeze-edge',
        () =>
          new THREE.LineBasicMaterial({
            color: 0xecfeff,
            transparent: true,
            opacity: 0.9,
          })
      );
      const prism = new THREE.Mesh(shared.icePrismGeo, mat);
      prism.position.y = 0.62;
      prism.add(new THREE.LineSegments(shared.icePrismEdgeGeo, edgeMat));
      group.add(prism);

      const shards = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.35;
        const s = new THREE.Mesh(shared.iceShardGeo, mat);
        s.position.set(Math.cos(ang) * 0.52, 0.36, Math.sin(ang) * 0.52);
        s.rotation.set((Math.random() - 0.5) * 0.4, ang, 0.28);
        s.add(new THREE.LineSegments(shared.iceShardEdgeGeo, edgeMat));
        group.add(s);
        shards.push(s);
      }
      return {
        kind: 'freeze',
        group,
        mat,
        edgeMat,
        prism,
        shards,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
          if (!edgeMat._sharedStatusMat) edgeMat.dispose();
        },
      };
    }

    if (status === 'burn') {
      const mat = this._getStatusMat(
        'burn',
        () =>
          new THREE.MeshBasicMaterial({
            color: 0xff551a,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          })
      );
      const embers = [];
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(shared.emberGeo, mat);
        group.add(m);
        embers.push({ mesh: m, phase: (i / 6) * Math.PI * 2, radius: 0.38 + (i % 2) * 0.18 });
      }
      return {
        kind: 'burn',
        group,
        mat,
        embers,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'poison' || status === 'toxic') {
      const color = status === 'toxic' ? 0xa3e635 : 0xc084fc;
      const mat = this._getStatusMat(
        status,
        () =>
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.84,
            depthWrite: false,
          })
      );
      const bubbles = [];
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(shared.bubbleGeo, mat);
        group.add(b);
        bubbles.push({ mesh: b, phase: (i / 6) * Math.PI * 2, radius: 0.35 + (i % 3) * 0.12 });
      }
      return {
        kind: status,
        group,
        mat,
        bubbles,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'sleep') {
      const mat = this._getStatusMat(
        'sleep',
        () =>
          new THREE.MeshBasicMaterial({
            color: 0xa5f3fc,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          })
      );
      const motes = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(shared.moteGeo, mat);
        group.add(m);
        motes.push({ mesh: m, phase: (i / 4) * Math.PI * 2 });
      }
      return {
        kind: 'sleep',
        group,
        mat,
        motes,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'paralyze') {
      // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const edgeMat = this._getStatusMat(
        'paralyze-edge',
        () =>
          new THREE.LineBasicMaterial({
            color: 0xfef9c3,
            transparent: true,
            opacity: 0.92,
          })
      );
      const ring = new THREE.Mesh(shared.ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
      group.add(ring);
      return {
        kind: 'paralyze',
        group,
        mat,
        edgeMat,
        ring,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
          if (!edgeMat._sharedStatusMat) edgeMat.dispose();
        },
      };
    }

    return null;
  }

  _buildBarrierVisual(colorHex, accentHex, basePos, otherPos, forwardDist, heightY) {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // uTime uniform is offset per barrier instance, so keep mat uncached.
    const mat = makeHexBarrierMaterial(colorHex, accentHex);
    const rimMat = this._getStatusMat(
      `barrier-rim:${accentHex}`,
      () =>
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
    );
    const edgeMat = this._getStatusMat(
      `barrier-edge:${accentHex}`,
      () =>
        new THREE.LineBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.95,
        })
    );

    const shieldPivot = new THREE.Group();
    const face = new THREE.Mesh(shared.barrierGeo, mat);
    const rim = new THREE.Mesh(shared.barrierRimGeo, rimMat);
    rim.position.z = 0.004;
    const outerEdgeFront = new THREE.LineSegments(shared.barrierRimEdgeGeo, edgeMat);
    outerEdgeFront.position.z = 0.008;
    const innerEdgeFront = new THREE.LineSegments(shared.barrierEdgeGeo, edgeMat);
    innerEdgeFront.position.z = -0.006;
    shieldPivot.add(face, rim, outerEdgeFront, innerEdgeFront);

    const dir = otherPos.clone().sub(basePos);
    dir.y = 0;
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, -1);
    dir.normalize();

    shieldPivot.position.set(dir.x * forwardDist, heightY, dir.z * forwardDist);
    shieldPivot.lookAt(dir.x * (forwardDist + 2), heightY, dir.z * (forwardDist + 2));
    group.add(shieldPivot);

    return {
      group,
      mat,
      rimMat,
      edgeMat,
      disc: shieldPivot,
      baseY: heightY,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!rimMat._sharedStatusMat) rimMat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  }

  _buildLeechSeedVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    const mat = this._getStatusMat(
      'leechseed',
      () =>
        new THREE.MeshLambertMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 0.55,
          flatShading: true,
          transparent: true,
          opacity: 0.94,
        })
    );
    const seeds = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(shared.seedGeo, mat);
      group.add(m);
      seeds.push({ mesh: m, phase: (i / 3) * Math.PI * 2 });
    }
    return {
      group,
      mat,
      seeds,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
      },
    };
  }

  _buildConfusedVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    const mat = this._getStatusMat(
      'confused',
      () =>
        new THREE.MeshLambertMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 0.75,
          flatShading: true,
          transparent: true,
          opacity: 0.95,
        })
    );
    const stars = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(shared.confusedStarGeo, mat);
      group.add(m);
      stars.push({ mesh: m, phase: (i / 3) * Math.PI * 2 });
    }
    return {
      group,
      mat,
      stars,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
      },
    };
  }

  _buildFocusVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = this._getStatusMat(
      'focus-edge',
      () =>
        new THREE.LineBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.9,
        })
    );
    const ring = new THREE.Mesh(shared.ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
    group.add(ring);
    return {
      group,
      mat,
      edgeMat,
      ring,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  }

  _buildMistVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = this._getStatusMat(
      'mist-edge',
      () =>
        new THREE.LineBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.75,
        })
    );
    const ring = new THREE.Mesh(shared.ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.scale.setScalar(1.28);
    ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
    group.add(ring);
    return {
      group,
      mat,
      edgeMat,
      ring,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  }

  _disposeSideEntry(sideState, prop) {
    const entry = sideState[prop];
    if (!entry) return;
    if (entry.group && entry.group.parent === sideState.group) {
      sideState.group.remove(entry.group);
    }
    entry.dispose?.();
    sideState[prop] = null;
  }

  _clearSideVisuals(sideState) {
    sideState.status = null;
    for (const prop of ['statusObj', 'reflectObj', 'lightScreenObj', 'leechSeedObj', 'confusedObj', 'focusObj', 'mistObj']) {
      this._disposeSideEntry(sideState, prop);
    }
  }

  /** Advance scheduled VFX beats, transient meshes, and persistent status/barrier visuals. */
  update(dt, elapsed = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    const t = elapsed || 0;

    // 1. Timers
    for (let i = this._timers.length - 1; i >= 0; i--) {
      const timer = this._timers[i];
      timer.remaining -= safeDt;
      if (timer.remaining <= 0) {
        this._timers.splice(i, 1);
        timer.fn();
      }
    }

    // 2. Transients
    for (let i = this._transients.length - 1; i >= 0; i--) {
      const tr = this._transients[i];
      tr.age += safeDt;
      const progress = Math.min(1, tr.age / Math.max(0.001, tr.duration));
      tr.update?.(progress, safeDt);
      if (tr.age >= tr.duration) {
        this.transientGroup.remove(tr.mesh);
        tr.dispose?.();
        this._transients.splice(i, 1);
      }
    }

    // 3. Persistent status & volatile effects
    for (const sideState of this._persistentSides) {
      if (!sideState.hasCreature) continue;
      this._updateSidePersistent(sideState, safeDt, t);
    }
  }

  _updateSidePersistent(sideState, dt, t) {
    const st = sideState.statusObj;
    if (st) {
      if (st.kind === 'freeze') {
        st.prism.rotation.y = t * 0.25;
        st.mat.opacity = 0.42 + 0.08 * Math.sin(t * 2.8);
      } else if (st.kind === 'burn') {
        for (const e of st.embers) {
          const cycle = ((t * 0.85 + e.phase / (Math.PI * 2)) % 1);
          const ang = e.phase + t * 1.9;
          e.mesh.position.set(Math.cos(ang) * e.radius, 0.12 + cycle * 1.15, Math.sin(ang) * e.radius);
          e.mesh.scale.setScalar(1.0 - cycle * 0.65);
          e.mesh.rotation.y = t * 4.0;
        }
        if (this.vfx && t >= sideState.nextBurnAt) {
          sideState.nextBurnAt = t + 0.34;
          this.vfx.spawnParticles({
            origin: sideState.basePos.clone().add(new THREE.Vector3(0, 0.22, 0)),
            style: 'Fire',
            count: 2,
            speed: 0.9,
            upward: 1.5,
            gravity: -1.1,
            life: 0.48,
            size: 0.22,
            layer: 'glow',
            hdrBoost: 1.25,
          });
        }
      } else if (st.kind === 'poison' || st.kind === 'toxic') {
        const spd = st.kind === 'toxic' ? 1.1 : 0.75;
        for (const b of st.bubbles) {
          const cycle = ((t * spd + b.phase / (Math.PI * 2)) % 1);
          const ang = b.phase + t * 1.4;
          b.mesh.position.set(Math.cos(ang) * b.radius, 0.14 + cycle * 1.25, Math.sin(ang) * b.radius);
          b.mesh.scale.setScalar(0.6 + 0.55 * Math.sin(cycle * Math.PI));
          b.mesh.rotation.y = t * 2.2;
          b.mesh.rotation.x = t * 1.4;
        }
        if (this.vfx && t >= sideState.nextPoisonAt) {
          sideState.nextPoisonAt = t + 0.48;
          this.vfx.spawnParticles({
            origin: sideState.basePos.clone().add(new THREE.Vector3(0, 0.35, 0)),
            style: 'Poison',
            count: 2,
            speed: 0.8,
            upward: 1.3,
            gravity: -0.9,
            life: 0.55,
            size: 0.24,
            layer: 'glow',
            hdrBoost: 1.22,
          });
        }
      } else if (st.kind === 'sleep') {
        for (const m of st.motes) {
          const cycle = ((t * 0.55 + m.phase / (Math.PI * 2)) % 1);
          const ang = m.phase + t * 1.1;
          m.mesh.position.set(Math.cos(ang) * 0.24, 1.15 + cycle * 0.65, Math.sin(ang) * 0.24);
          m.mesh.scale.setScalar(0.55 + 0.55 * Math.sin(cycle * Math.PI));
          m.mesh.rotation.y = t * 1.8;
          m.mesh.rotation.z = t * 0.9;
        }
      } else if (st.kind === 'paralyze') {
        const pulse = 0.92 + 0.12 * Math.sin(t * 14.0);
        st.ring.scale.setScalar(pulse);
        st.mat.opacity = 0.35 + 0.3 * Math.abs(Math.sin(t * 9.0));
        if (this.vfx && t >= sideState.nextParaAt) {
          sideState.nextParaAt = t + 0.95 + Math.random() * 0.55;
          const a = sideState.basePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.25, (Math.random() - 0.5) * 0.7));
          const b = sideState.basePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.05, (Math.random() - 0.5) * 0.7));
          this.vfx.spawnLightning(a, b, {
            style: 'Electric',
            color: 0xfef08a,
            coreColor: 0xffffff,
            branches: 1,
            segments: 5,
            jitter: 0.22,
            width: 0.045,
            duration: 0.18,
            hdrBoost: 1.3,
          });
        }
      }
    }

    if (sideState.reflectObj) {
      sideState.reflectObj.mat.uniforms.uTime.value = t;
      sideState.reflectObj.disc.position.y = sideState.reflectObj.baseY + Math.sin(t * 2.4) * 0.05;
    }
    if (sideState.lightScreenObj) {
      sideState.lightScreenObj.mat.uniforms.uTime.value = t + 1.7;
      sideState.lightScreenObj.disc.position.y = sideState.lightScreenObj.baseY + Math.cos(t * 2.4) * 0.05;
    }
    if (sideState.leechSeedObj) {
      for (const s of sideState.leechSeedObj.seeds) {
        const ang = s.phase + t * 2.6;
        s.mesh.position.set(Math.cos(ang) * 0.62, 0.55 + Math.sin(ang * 2.0) * 0.18, Math.sin(ang) * 0.62);
        s.mesh.rotation.y = ang * 1.5;
      }
    }
    if (sideState.confusedObj) {
      for (const s of sideState.confusedObj.stars) {
        const ang = s.phase + t * 4.2;
        s.mesh.position.set(Math.cos(ang) * 0.42, 1.38 + Math.sin(ang * 2.0) * 0.06, Math.sin(ang) * 0.42);
        s.mesh.rotation.y = t * 5.0;
      }
    }
    if (sideState.focusObj) {
      sideState.focusObj.ring.scale.setScalar(0.92 + 0.14 * Math.sin(t * 6.5));
      sideState.focusObj.mat.opacity = 0.5 + 0.25 * Math.sin(t * 6.5);
    }
    if (sideState.mistObj) {
      sideState.mistObj.ring.rotation.z = t * 0.35;
      sideState.mistObj.mat.opacity = 0.32 + 0.12 * Math.sin(t * 2.0);
    }
  }

  /** Clear active transient VFX, timers, and persistent status/barrier visuals between battles. */
  clear() {
    this._timers.length = 0;

    for (const tr of this._transients) {
      this.transientGroup.remove(tr.mesh);
      tr.dispose?.();
    }
    this._transients.length = 0;

    this._clearSideVisuals(this._persistent.player);
    this._clearSideVisuals(this._persistent.enemy);
    this._lastMoveFromPos = null;
    this._lastMoveToPos = null;
  }

  /** Full cleanup & resource disposal. */
  dispose() {
    this.clear();
    this.bespoke?.dispose?.();
    this.bespoke = null;
    if (this._shaderAnchorGroup) {
      this.rootGroup.remove(this._shaderAnchorGroup);
      this._shaderAnchorGroup = null;
    }
    for (const mat of this._anchorMaterials) {
      mat?.dispose?.();
    }
    this._anchorMaterials = [];
    for (const mat of this._statusMatCache.values()) {
      mat?.dispose?.();
    }
    this._statusMatCache.clear();
    for (const slot of this._joeBurstPool) {
      slot.mat?.dispose?.();
    }
    this._joeBurstPool.length = 0;
    if (this._joeBurstTex) {
      this._joeBurstTex.dispose?.();
      this._joeBurstTex = null;
    }
    if (this._shared) {
      for (const geo of Object.values(this._shared)) {
        geo?.dispose?.();
      }
      this._shared = null;
    }
    if (this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
  }
}

function _resolveSafeVec(pos) {
  return toVec3(pos);
}
