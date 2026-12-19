import * as THREE from 'three';
import { VFX_COLORS } from '../../engine/vfx.js';
import { BESPOKE_SIGNATURE_KEYS } from '../bespokeVfx.js';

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

function _resolveSafeVec(pos) {
  return toVec3(pos);
}

export { FALLBACK_PALETTES, BALL_PALETTES, SIGNATURE_SPECS, cleanMoveKey, toVec3, getPalette, makeHexBarrierMaterial, createBlazingStarShape, _resolveSafeVec };
