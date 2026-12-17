import * as THREE from 'three';

const FAMILY_BY_KEY = {
  // 1. 3D Snapping Fangs
  bite: 'fangs',
  hyperfang: 'fangs',
  superfang: 'fangs',
  crunch: 'fangs',

  // 2. Clamping Pincers & Guillotine / Crabhammer
  vicegrip: 'pincers',
  clamp: 'pincers',
  guillotine: 'pincers',
  crabhammer: 'crabhammer',

  // 3. Sculpted Low-Poly Elemental Fists
  megapunch: 'fist',
  firepunch: 'fist',
  icepunch: 'fist',
  thunderpunch: 'fist',
  dizzypunch: 'fist',
  cometpunch: 'fist',
  machpunch: 'fist',

  // 4. Crescent Kicks & Heavy Impact Rubble
  megakick: 'kick',
  highjumpkick: 'kick',
  hijumpkick: 'kick',
  jumpkick: 'kick',
  rollingkick: 'kick',
  lowkick: 'kick',
  doublekick: 'kick',
  stomp: 'rubble',
  bodyslam: 'rubble',
  headbutt: 'rubble',
  skullbash: 'rubble',

  // 5. Spinning Helical Drill
  horndrill: 'drill',
  drillpeck: 'drill',
  hornattack: 'drill',

  // 6. Whirling Sculpted Bone
  boneclub: 'bone',
  bonemerang: 'bone',

  // 7. Crashing Low-Poly Tidal Wave
  surf: 'wave',
  waterfall: 'wave',

  // 8. Erupting Ice Crystal Spire Cage & Prismatic Aurora
  icebeam: 'ice',
  blizzard: 'ice',
  aurorabeam: 'aurora',

  // 9. Low-Poly Storm Cloud & Jagged Bolts
  thunder: 'lightning',
  thunderbolt: 'lightning',
  thundershock: 'lightning',
  thunderwave: 'lightning',
  voltsurge: 'lightning',

  // 10. Faceted Flat-Tone Flame Tongues & Fire Vortex
  flamethrower: 'fire',
  firespin: 'fire',
  ember: 'fire',
  fireblast: 'fireblast',

  // 11. Articulated Vine Whip, Sculpted Leaves/Petals & Solar Sun-Disc
  vinewhip: 'vinewhip',
  lotuswhip: 'vinewhip',
  razorleaf: 'leaf',
  petaldance: 'petal',
  solarbeam: 'solarbeam',

  // 12. Tumbling Granite Boulders & Tectonic Rift
  rockslide: 'rock',
  rockthrow: 'rock',
  earthquake: 'rift',
  fissure: 'rift',
  dig: 'dig',

  // 13. Low-Poly Tornado Funnel & Wind Blades & Fly
  gust: 'tornado',
  whirlwind: 'tornado',
  razorwind: 'windblade',
  wingattack: 'windblade',
  skyattack: 'skyattack',
  fly: 'fly',

  // 14. Seismic Low-Poly Earth Globe
  seismictoss: 'globe',

  // 15. Spinning Gold Koban Coins
  payday: 'payday',

  // 16. Low-Poly Tongue Slap
  lick: 'lick',

  // 17. Telekinetic Rings, Hypnosis Spirals, Night Shade & Dream Eater
  psychic: 'psychic',
  confusion: 'psychic',
  psywave: 'psychic',
  psybeam: 'psychic',
  hypnosis: 'hypnosis',
  nightshade: 'nightshade',
  dreameater: 'dreameater',
  confuseray: 'confuseray',

  // 18. Sludge Globs, Toxic Miasma & Spore Showers
  sludge: 'sludge',
  acid: 'sludge',
  sludgebomb: 'sludgebomb',
  shadowball: 'shadowball',
  smog: 'miasma',
  toxic: 'miasma',
  poisongas: 'miasma',
  sleeppowder: 'spore',
  poisonpowder: 'spore',
  stunspore: 'spore',
  spore: 'spore',

  // 19. Bespoke Status & Flair Props
  swordsdance: 'swordsdance',
  harden: 'armor',
  withdraw: 'armor',
  defensecurl: 'armor',
  barrier: 'armor',
  acidarmor: 'armor',
  sing: 'sing',
  growl: 'soundwave',
  screech: 'soundwave',
  supersonic: 'soundwave',
  roar: 'soundwave',
  leer: 'glare',
  glare: 'glare',
  stringshot: 'stringshot',
  sandattack: 'sandattack',
  smokescreen: 'smokescreen',
  doubleteam: 'doubleteam',
  splash: 'splash',
  wrap: 'constrict',
  bind: 'constrict',
  constrict: 'constrict',
  quickattack: 'quickattack',

  // 20. Star, Needle & Tri-Element Volleys
  swift: 'swift',
  pinmissile: 'needle',
  twineedle: 'needle',
  spikecannon: 'needle',
  poisonsting: 'needle',
  barrage: 'bomb',
  eggbomb: 'bomb',
  triattack: 'triattack',

  // 21. Claw Swipes, Sword Cuts & Palm Chops/Slaps
  scratch: 'claw_slash',
  slash: 'claw_slash',
  cut: 'claw_slash',
  furyswipes: 'claw_slash',
  karatechop: 'chop_slap',
  doubleslap: 'chop_slap',
  pound: 'chop_slap',

  // 22. Kinetic Tackles, Slams, Rage, Counter, Bide, Submission & Struggle
  tackle: 'kinetic_bash',
  takedown: 'kinetic_bash',
  doubleedge: 'kinetic_bash',
  slam: 'kinetic_bash',
  strength: 'kinetic_bash',
  struggle: 'kinetic_bash',
  thrash: 'kinetic_bash',
  rage: 'kinetic_bash',
  bide: 'kinetic_bash',
  counter: 'kinetic_bash',
  submission: 'kinetic_bash',

  // 23. Beak/Horn Stabs
  peck: 'beak_stab',
  furyattack: 'beak_stab',

  // 24. Pressurized Water Jets & Faceted Bubble Streams
  watergun: 'water_jet',
  hydropump: 'water_jet',
  bubble: 'bubbles',
  bubblebeam: 'bubbles',

  // 25. Hyper Beam, Dragon Vortex, Sonic Boom & Explosions
  hyperbeam: 'hyperbeam',
  dragonrage: 'dragon_vortex',
  dragonbreath: 'dragon_vortex',
  dracopulse: 'dragon_vortex',
  outrage: 'dragon_vortex',
  twister: 'dragon_vortex',
  sonicboom: 'sonicboom',
  explosion: 'explosion',
  selfdestruct: 'explosion',

  // 26. Drains & Sprouting Leech Seed
  absorb: 'drain',
  megadrain: 'drain',
  gigadrain: 'drain',
  leechlife: 'drain',
  leechseed: 'leechseed',

  // 27. Remaining Status, Buff, Debuff, Heal & Psychic Utility Props
  tailwhip: 'tailwhip',
  agility: 'buff_aura',
  focusenergy: 'buff_aura',
  sharpen: 'buff_aura',
  growth: 'buff_aura',
  meditate: 'buff_aura',
  amnesia: 'buff_aura',
  minimize: 'minimize',
  recover: 'heal_prop',
  softboiled: 'heal_prop',
  rest: 'rest_sleep',
  lovelykiss: 'lovelykiss',
  disable: 'disable_lock',
  metronome: 'metronome',
  mimic: 'mimic_mirror',
  mirrormove: 'mimic_mirror',
  transform: 'mimic_mirror',
  conversion: 'mimic_mirror',
  substitute: 'substitute_doll',
  teleport: 'teleport_warp',
  mist: 'mist_haze',
  haze: 'mist_haze',
  reflect: 'screen_wall',
  lightscreen: 'screen_wall',
  flash: 'flash_burst',
};

export const BESPOKE_SIGNATURE_KEYS = new Set(Object.keys(FAMILY_BY_KEY));

function cleanMoveKey(move) {
  const tryName = String(move?.name || '')
    .toLowerCase()
    .replace(/^tm\d*_?/, '')
    .replace(/[^a-z0-9]/g, '');
  if (FAMILY_BY_KEY[tryName]) return tryName;
  const tryId = String(move?.id || '')
    .toLowerCase()
    .replace(/^tm\d*_?/, '')
    .replace(/[^a-z0-9]/g, '');
  if (FAMILY_BY_KEY[tryId]) return tryId;
  return tryName || tryId;
}

function toVec3(pos) {
  if (!pos) return new THREE.Vector3();
  if (pos instanceof THREE.Vector3) return pos.clone();
  return new THREE.Vector3(Number(pos.x) || 0, Number(pos.y) || 0, Number(pos.z) || 0);
}

function makeStarShape(outerR = 0.28, innerR = 0.12, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function makeCrescentShape(outerR = 0.72, innerR = 0.44, arcSpan = Math.PI * 0.85) {
  const s = new THREE.Shape();
  const steps = 6;
  const a0 = -arcSpan * 0.5;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (arcSpan * i) / steps;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + (arcSpan * i) / steps;
    s.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  s.closePath();
  return s;
}

function makeKobanShape() {
  const s = new THREE.Shape();
  const pts = [
    [0, 0.24],
    [0.14, 0.18],
    [0.16, 0.0],
    [0.14, -0.18],
    [0, -0.24],
    [-0.14, -0.18],
    [-0.16, 0.0],
    [-0.14, 0.18],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeLeafShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.26);
  s.lineTo(0.11, 0.06);
  s.lineTo(0.08, -0.16);
  s.lineTo(0, -0.26);
  s.lineTo(-0.08, -0.16);
  s.lineTo(-0.11, 0.06);
  s.closePath();
  return s;
}

function makeWaveShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.65, 0.0);
  s.lineTo(0.55, 0.0);
  s.lineTo(0.32, 0.55);
  s.lineTo(0.05, 0.92);
  s.lineTo(-0.32, 1.05);
  s.lineTo(-0.56, 0.85);
  s.lineTo(-0.30, 0.72);
  s.lineTo(-0.22, 0.42);
  s.lineTo(-0.42, 0.18);
  s.closePath();
  return s;
}

function makeBoltShape() {
  const s = new THREE.Shape();
  const pts = [
    [0.06, 0.65],
    [-0.14, 0.18],
    [0.04, 0.14],
    [-0.12, -0.32],
    [0.04, -0.35],
    [-0.08, -0.75],
    [0.14, -0.26],
    [-0.02, -0.22],
    [0.16, 0.22],
    [-0.01, 0.26],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeNoteShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.12, -0.20);
  s.lineTo(-0.02, -0.24);
  s.lineTo(0.04, -0.14);
  s.lineTo(0.04, 0.24);
  s.lineTo(0.18, 0.14);
  s.lineTo(0.16, 0.04);
  s.lineTo(0.00, 0.12);
  s.lineTo(0.00, -0.20);
  s.lineTo(-0.06, -0.28);
  s.lineTo(-0.16, -0.26);
  s.closePath();
  return s;
}

function makeChevronShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.34);
  s.lineTo(0.32, -0.14);
  s.lineTo(0.18, -0.28);
  s.lineTo(0, 0.04);
  s.lineTo(-0.18, -0.28);
  s.lineTo(-0.32, -0.14);
  s.closePath();
  return s;
}

function makeQuestionShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.18, 0.18],
    [-0.14, 0.36],
    [0.02, 0.44],
    [0.18, 0.36],
    [0.22, 0.18],
    [0.12, 0.02],
    [0.05, -0.08],
    [0.05, -0.18],
    [-0.06, -0.18],
    [-0.06, -0.02],
    [0.08, 0.14],
    [0.08, 0.28],
    [0.0, 0.32],
    [-0.08, 0.26],
    [-0.10, 0.16],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeZigzagShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.45, -0.14],
    [-0.22, 0.18],
    [-0.02, -0.16],
    [0.18, 0.22],
    [0.45, -0.10],
    [0.36, -0.22],
    [0.16, 0.04],
    [-0.04, -0.28],
    [-0.24, 0.04],
    [-0.38, -0.24],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeFlameTongueShape() {
  const s = new THREE.Shape();
  const pts = [
    [0, 0.46],
    [0.14, 0.18],
    [0.22, -0.06],
    [0.15, -0.32],
    [0, -0.40],
    [-0.15, -0.32],
    [-0.22, -0.06],
    [-0.14, 0.18],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeHeartShape() {
  const s = new THREE.Shape();
  const pts = [
    [0, -0.26],
    [0.24, -0.02],
    [0.28, 0.16],
    [0.14, 0.28],
    [0, 0.16],
    [-0.14, 0.28],
    [-0.28, 0.16],
    [-0.24, -0.02],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeLipsShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.36, 0.0],
    [-0.18, 0.16],
    [0.0, 0.09],
    [0.18, 0.16],
    [0.36, 0.0],
    [0.18, -0.17],
    [0.0, -0.20],
    [-0.18, -0.17],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeDoubleNoteShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.22, -0.24],
    [-0.10, -0.26],
    [-0.06, -0.14],
    [-0.06, 0.14],
    [0.16, 0.18],
    [0.16, -0.08],
    [0.06, -0.14],
    [0.06, -0.22],
    [0.20, -0.20],
    [0.24, -0.08],
    [0.24, 0.28],
    [-0.14, 0.22],
    [-0.14, -0.14],
    [-0.24, -0.18],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeWingShape() {
  const s = new THREE.Shape();
  const pts = [
    [0.0, 0.0],
    [0.34, 0.36],
    [0.72, 0.56],
    [0.98, 0.42],
    [0.78, 0.20],
    [0.88, 0.06],
    [0.58, -0.02],
    [0.64, -0.16],
    [0.28, -0.14],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

export class BespokeSkillVfx {
  constructor(controller) {
    this.ctrl = controller;
    this._geos = null;
    this._matCache = new Map();
  }

  prewarm() {
    this._ensureGeos();
  }

  _ensureGeos() {
    if (this._geos) return this._geos;
    const extrude = (shape, depth = 0.08, bevelSize = 0.02) => {
      const g = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevelSize > 0,
        bevelThickness: bevelSize,
        bevelSize,
        bevelSegments: 1,
      });
      g.center();
      return g;
    };

    const fangGeo = new THREE.ConeGeometry(0.085, 0.34, 5);
    fangGeo.translate(0, 0.17, 0);

    const spireGeo = new THREE.ConeGeometry(0.18, 0.96, 5);
    spireGeo.translate(0, 0.48, 0);

    const coneUnitGeo = new THREE.ConeGeometry(0.24, 0.72, 6);
    coneUnitGeo.translate(0, 0.36, 0);

    const drillConeGeo = new THREE.ConeGeometry(0.26, 0.95, 6);
    drillConeGeo.rotateX(Math.PI * 0.5);

    const needleGeo = new THREE.ConeGeometry(0.055, 0.42, 5);
    needleGeo.rotateX(Math.PI * 0.5);

    const swordBladeGeo = new THREE.ConeGeometry(0.07, 0.58, 4);
    swordBladeGeo.translate(0, 0.29, 0);

    const unitCyl = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6);
    const ringHexGeo = new THREE.RingGeometry(0.58, 0.76, 8);
    const ringEdgeGeo = new THREE.EdgesGeometry(ringHexGeo);

    this._geos = {
      box: new THREE.BoxGeometry(1, 1, 1),
      octa: new THREE.OctahedronGeometry(0.5, 0),
      icosa: new THREE.IcosahedronGeometry(0.5, 0),
      fang: fangGeo,
      jawPlate: new THREE.BoxGeometry(0.74, 0.12, 0.44),
      spire: spireGeo,
      coneUnit: coneUnitGeo,
      drillCone: drillConeGeo,
      drillRib: new THREE.TorusGeometry(0.18, 0.032, 4, 8),
      needle: needleGeo,
      swordBlade: swordBladeGeo,
      swordGuard: new THREE.BoxGeometry(0.24, 0.045, 0.06),
      cyl: unitCyl,
      tornadoRing: new THREE.CylinderGeometry(0.65, 0.42, 0.36, 7, 1, true),
      ringHex: ringHexGeo,
      ringEdge: ringEdgeGeo,
      star: extrude(makeStarShape(0.28, 0.12, 5), 0.06, 0.02),
      crescent: extrude(makeCrescentShape(0.74, 0.46, Math.PI * 0.88), 0.07, 0.02),
      koban: extrude(makeKobanShape(), 0.04, 0.015),
      leaf: extrude(makeLeafShape(), 0.03, 0.01),
      wave: extrude(makeWaveShape(), 1.35, 0.04),
      bolt: extrude(makeBoltShape(), 0.08, 0.018),
      note: extrude(makeNoteShape(), 0.05, 0.012),
      shieldPlate: new THREE.CylinderGeometry(0.45, 0.45, 0.06, 6),
      torusCoil: new THREE.TorusGeometry(0.62, 0.085, 5, 10),
      shellDome: new THREE.SphereGeometry(0.68, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.58),
      bootWedge: new THREE.BoxGeometry(0.32, 0.24, 0.56),
      fistSlab: new THREE.DodecahedronGeometry(0.38, 0),
      chevron: extrude(makeChevronShape(), 0.07, 0.018),
      questionMark: extrude(makeQuestionShape(), 0.09, 0.02),
      zigzag: extrude(makeZigzagShape(), 0.06, 0.014),
      flameTongue: extrude(makeFlameTongueShape(), 0.11, 0.025),
      heart: extrude(makeHeartShape(), 0.09, 0.02),
      lips: extrude(makeLipsShape(), 0.10, 0.025),
      doubleNote: extrude(makeDoubleNoteShape(), 0.05, 0.012),
      wingBlade: extrude(makeWingShape(), 0.05, 0.015),
      star12: extrude(makeStarShape(0.46, 0.18, 12), 0.08, 0.02),
      lockShackle: new THREE.TorusGeometry(0.24, 0.055, 5, 8, Math.PI),
      pyramid: new THREE.ConeGeometry(0.42, 0.88, 4),
      watchDisc: new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8),
      eggGeo: new THREE.SphereGeometry(0.28, 7, 5),
    };
    return this._geos;
  }

  _flatMat(color, opts = {}) {
    return this._lambert(color, opts);
  }

  _lambert(color, opts = {}) {
    const {
      emissive = 0x000000,
      emissiveIntensity = 0,
      transparent = false,
      opacity = 1,
      side = THREE.FrontSide,
      depthWrite = true,
      dynamicOpacity = false,
    } = opts;
    const clampedEI = Math.min(0.18, Math.max(0, emissiveIntensity));
    if (dynamicOpacity) {
      const m = new THREE.MeshLambertMaterial({
        color,
        emissive,
        emissiveIntensity: clampedEI,
        flatShading: true,
        transparent,
        opacity,
        side,
        depthWrite,
      });
      m._uncached = true;
      return m;
    }
    const key = `${color}:${emissive}:${clampedEI}:${transparent ? 1 : 0}:${opacity}:${side}:${depthWrite ? 1 : 0}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({
        color,
        emissive,
        emissiveIntensity: clampedEI,
        flatShading: true,
        transparent,
        opacity,
        side,
        depthWrite,
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _trackMats(mats) {
    const uncached = Array.isArray(mats) ? mats.filter((m) => m?._uncached) : [];
    if (uncached.length === 0) return () => {};
    return () => {
      for (const m of uncached) m?.dispose?.();
    };
  }

  _split(pos, defaultIsCenter = true) {
    if (this.ctrl?._splitPos) return this.ctrl._splitPos(pos, defaultIsCenter);
    const v = toVec3(pos);
    return defaultIsCenter
      ? { center: v.clone(), ground: new THREE.Vector3(v.x, v.y - 0.72, v.z) }
      : { ground: v.clone(), center: new THREE.Vector3(v.x, v.y + 0.72, v.z) };
  }

  _add(mesh, duration, update, mats) {
    this.ctrl._addTransient({
      mesh,
      age: 0,
      duration,
      update,
      dispose: this._trackMats(mats),
    });
  }

  _faceDir(obj, dir) {
    const target = obj.position.clone().add(dir);
    obj.lookAt(target);
  }

  playBespoke(phase, move, fromPos, toPos, opts = {}) {
    const key = cleanMoveKey(move);
    const family = FAMILY_BY_KEY[key];
    if (!family) return null;

    const animOff = Boolean(opts.animOff);
    const durScale = animOff ? 0.34 : 1.0;
    const fromSplit = this._split(fromPos, true);
    const toSplit = this._split(toPos || fromPos, true);
    const fromC = fromSplit.center;
    const toC = toSplit.center;
    const fromG = fromSplit.ground;
    const toG = toSplit.ground;

    switch (family) {
      case 'fangs':
        return this._playFangs(phase, key, fromC, toC, durScale, animOff, opts);
      case 'pincers':
        return this._playPincers(phase, key, toC, durScale, animOff);
      case 'crabhammer':
        return this._playCrabhammer(phase, toG, toC, durScale, animOff);
      case 'fist':
        return this._playFist(phase, key, fromC, toC, durScale, animOff, opts);
      case 'kick':
        return this._playKick(phase, key, fromC, toG, toC, durScale, animOff);
      case 'rubble':
        return this._playRubble(phase, key, fromC, toG, toC, durScale, animOff);
      case 'drill':
        return this._playDrill(phase, key, fromC, toC, durScale, animOff);
      case 'bone':
        return this._playBone(phase, key, fromC, toC, durScale, animOff);
      case 'wave':
        return this._playWave(phase, key, fromG, toG, toC, durScale, animOff);
      case 'ice':
        return this._playIce(phase, key, fromC, toG, toC, durScale, animOff);
      case 'aurora':
        return this._playAurora(phase, fromC, toC, durScale, animOff);
      case 'lightning':
        return this._playLightning(phase, key, fromC, toG, toC, durScale, animOff);
      case 'fire':
        return this._playFire(phase, key, fromC, toG, toC, durScale, animOff);
      case 'vinewhip':
        return this._playVineWhip(phase, fromC, toC, durScale, animOff);
      case 'leaf':
        return this._playRazorLeaf(phase, fromC, toC, durScale, animOff);
      case 'petal':
        return this._playPetalDance(phase, fromC, toC, durScale, animOff);
      case 'solarbeam':
        return this._playSolarBeam(phase, fromG, fromC, toC, durScale, animOff);
      case 'rock':
        return this._playRock(phase, key, fromC, toG, toC, durScale, animOff);
      case 'rift':
        return this._playRift(phase, key, fromG, toG, toC, durScale, animOff);
      case 'dig':
        return this._playDig(phase, fromG, toG, toC, durScale, animOff);
      case 'tornado':
        return this._playTornado(phase, key, fromG, toG, toC, durScale, animOff);
      case 'windblade':
        return this._playWindBlade(phase, key, fromC, toC, durScale, animOff);
      case 'skyattack':
        return this._playSkyAttack(phase, fromC, toC, durScale, animOff);
      case 'globe':
        return this._playGlobe(phase, toG, toC, durScale, animOff);
      case 'payday':
        return this._playPayDay(phase, fromC, toG, toC, durScale, animOff);
      case 'lick':
        return this._playLick(phase, fromC, toC, durScale, animOff);
      case 'psychic':
        return this._playPsychic(phase, key, fromC, toC, durScale, animOff);
      case 'hypnosis':
        return this._playHypnosis(phase, fromC, toC, durScale, animOff);
      case 'nightshade':
        return this._playNightShade(phase, toG, toC, durScale, animOff);
      case 'dreameater':
        return this._playDreamEater(phase, fromC, toC, durScale, animOff);
      case 'confuseray':
        return this._playConfuseRay(phase, fromC, toC, durScale, animOff);
      case 'sludge':
        return this._playSludge(phase, key, fromC, toG, toC, durScale, animOff);
      case 'miasma':
        return this._playMiasma(phase, key, fromC, toC, durScale, animOff);
      case 'spore':
        return this._playSpore(phase, key, toC, durScale, animOff);
      case 'swordsdance':
        return this._playSwordsDance(phase, fromG, fromC, durScale, animOff);
      case 'armor':
        return this._playArmor(phase, key, fromG, fromC, durScale, animOff);
      case 'sing':
        return this._playSing(phase, fromC, toC, durScale, animOff);
      case 'soundwave':
        return this._playSoundWave(phase, key, fromC, toC, durScale, animOff);
      case 'glare':
        return this._playGlare(phase, key, fromC, toC, durScale, animOff);
      case 'stringshot':
        return this._playStringShot(phase, fromC, toC, durScale, animOff);
      case 'sandattack':
        return this._playSandAttack(phase, fromC, toC, durScale, animOff);
      case 'smokescreen':
        return this._playSmokeScreen(phase, toC, durScale, animOff);
      case 'doubleteam':
        return this._playDoubleTeam(phase, fromG, fromC, durScale, animOff);
      case 'splash':
        return this._playSplash(phase, fromG, durScale, animOff);
      case 'constrict':
        return this._playConstrict(phase, key, toG, toC, durScale, animOff);
      case 'quickattack':
        return this._playQuickAttack(phase, fromC, toC, durScale, animOff);
      case 'swift':
        return this._playSwift(phase, fromC, toC, durScale, animOff);
      case 'needle':
        return this._playNeedle(phase, key, fromC, toC, durScale, animOff);
      case 'bomb':
        return this._playBomb(phase, key, fromC, toG, toC, durScale, animOff);
      case 'triattack':
        return this._playTriAttack(phase, fromC, toC, durScale, animOff);
      case 'claw_slash':
        return this._playClawSlash(phase, key, fromC, toC, durScale, animOff);
      case 'chop_slap':
        return this._playChopSlap(phase, key, fromC, toC, durScale, animOff);
      case 'kinetic_bash':
        return this._playKineticBash(phase, key, fromC, toG, toC, durScale, animOff);
      case 'beak_stab':
        return this._playBeakStab(phase, key, fromC, toC, durScale, animOff);
      case 'fly':
        return this._playFly(phase, fromG, fromC, toG, toC, durScale, animOff);
      case 'water_jet':
        return this._playWaterJet(phase, key, fromC, toG, toC, durScale, animOff);
      case 'bubbles':
        return this._playBubbles(phase, key, fromC, toC, durScale, animOff);
      case 'fireblast':
        return this._playFireBlast(phase, fromC, toG, toC, durScale, animOff);
      case 'hyperbeam':
        return this._playHyperBeam(phase, fromC, toC, durScale, animOff);
      case 'dragon_vortex':
        return this._playDragonVortex(phase, key, fromC, toG, toC, durScale, animOff);
      case 'sonicboom':
        return this._playSonicBoom(phase, fromC, toC, durScale, animOff);
      case 'shadowball':
        return this._playShadowBall(phase, fromC, toC, durScale, animOff);
      case 'sludgebomb':
        return this._playSludgeBomb(phase, fromC, toG, toC, durScale, animOff);
      case 'explosion':
        return this._playExplosion(phase, fromC, toC, durScale, animOff);
      case 'drain':
        return this._playDrain(phase, key, fromG, fromC, toC, durScale, animOff);
      case 'leechseed':
        return this._playLeechSeed(phase, fromC, toG, toC, durScale, animOff);
      case 'tailwhip':
        return this._playTailWhip(phase, fromC, durScale, animOff);
      case 'buff_aura':
        return this._playBuffAura(phase, key, fromG, fromC, durScale, animOff);
      case 'minimize':
        return this._playMinimize(phase, fromC, durScale, animOff);
      case 'heal_prop':
        return this._playHealProp(phase, key, fromG, fromC, durScale, animOff);
      case 'rest_sleep':
        return this._playRestSleep(phase, fromC, durScale, animOff);
      case 'lovelykiss':
        return this._playLovelyKiss(phase, fromC, toC, durScale, animOff);
      case 'disable_lock':
        return this._playDisableLock(phase, toC, durScale, animOff);
      case 'metronome':
        return this._playMetronome(phase, fromC, durScale, animOff);
      case 'mimic_mirror':
        return this._playMimicMirror(phase, key, fromC, toC, durScale);
      case 'substitute_doll':
        return this._playSubstituteDoll(phase, fromG, fromC, durScale, animOff);
      case 'teleport_warp':
        return this._playTeleportWarp(phase, fromG, fromC, durScale, animOff);
      case 'mist_haze':
        return this._playMistHaze(phase, key, fromG, fromC, toG, toC, durScale, animOff);
      case 'screen_wall':
        return this._playScreenWall(phase, key, fromG, fromC, toC, durScale, animOff);
      case 'flash_burst':
        return this._playFlashBurst(phase, fromC, toC, durScale, animOff);
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // 1. 3D Snapping Fangs
  // ---------------------------------------------------------------------------
  _playFangs(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 75 : 190 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const isHyper = key === 'hyperfang' || key === 'superfang';
    const isCrunch = key === 'crunch';
    const scale = isHyper ? 1.28 : isCrunch ? 1.18 : 1.0;

    const fangMat = this._flatMat(isHyper ? 0xfef3c7 : 0xf8fafc, { roughness: 0.32, metalness: 0.08 });
    const jawMat = this._flatMat(isCrunch ? 0x334155 : 0x991b1b, { roughness: 0.8 });

    const root = new THREE.Group();
    root.position.copy(toC);
    const dir = toC.clone().sub(fromC).normalize();
    this._faceDir(root, dir);

    const upper = new THREE.Group();
    const lower = new THREE.Group();
    const upPlate = new THREE.Mesh(geos.jawPlate, jawMat);
    upPlate.position.set(0, 0.08, 0.12);
    upper.add(upPlate);
    const lowPlate = new THREE.Mesh(geos.jawPlate, jawMat);
    lowPlate.position.set(0, -0.08, 0.12);
    lower.add(lowPlate);

    for (const x of [-0.26, -0.10, 0.10, 0.26]) {
      const uf = new THREE.Mesh(geos.fang, fangMat);
      uf.position.set(x, 0.02, 0.24);
      uf.rotation.x = Math.PI;
      uf.scale.setScalar(Math.abs(x) > 0.2 ? 1.22 : 0.78);
      upper.add(uf);

      const lf = new THREE.Mesh(geos.fang, fangMat);
      lf.position.set(x, -0.02, 0.24);
      lf.scale.setScalar(Math.abs(x) > 0.2 ? 1.16 : 0.72);
      lower.add(lf);
    }

    root.add(upper, lower);
    root.scale.setScalar(scale);

    this._add(
      root,
      0.38 * durScale,
      (t) => {
        const snap = t < 0.35 ? 1.0 - t / 0.35 : 0.0;
        const openAng = 0.72 * snap;
        upper.position.y = 0.24 * snap + 0.08;
        lower.position.y = -0.24 * snap - 0.08;
        upper.rotation.x = -openAng;
        lower.rotation.x = openAng;
        const fade = t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1.0;
        root.scale.setScalar(scale * fade);
      },
      [fangMat, jawMat]
    );
    this.ctrl._shake?.(animOff ? 0.06 : 0.20 * scale, 0.24 * durScale);
    this.ctrl._cameraPulse?.(-2.8, 0.22 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 2. Clamping Pincers & Guillotine / Crabhammer
  // ---------------------------------------------------------------------------
  _playPincers(phase, key, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 75 : 210 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const isGuillotine = key === 'guillotine';
    const isClamp = key === 'clamp';
    const bladeMat = this._flatMat(isGuillotine ? 0xe2e8f0 : isClamp ? 0x6366f1 : 0xd1d5db, {
      roughness: 0.34,
      metalness: isGuillotine ? 0.75 : 0.35,
    });
    const trimMat = this._flatMat(isClamp ? 0x38bdf8 : 0x64748b, { roughness: 0.7 });

    const root = new THREE.Group();
    root.position.copy(toC);
    const left = new THREE.Mesh(geos.crescent, bladeMat);
    const right = new THREE.Mesh(geos.crescent, bladeMat);
    left.scale.set(1.1, 1.1, 1.2);
    right.scale.set(-1.1, 1.1, 1.2);
    const ring = new THREE.Mesh(geos.ringHex, trimMat);
    ring.scale.setScalar(0.85);
    root.add(left, right, ring);

    this._add(
      root,
      0.42 * durScale,
      (t) => {
        const close = Math.min(1, t / 0.38);
        const spread = (1.0 - close) * 0.65;
        left.position.x = -0.35 - spread;
        right.position.x = 0.35 + spread;
        left.rotation.z = spread * 0.65;
        right.rotation.z = -spread * 0.65;
        ring.scale.setScalar(0.6 + t * 0.8);
        const s = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1.0;
        root.scale.setScalar(s * (isGuillotine ? 1.22 : 1.0));
      },
      [bladeMat, trimMat]
    );
    this.ctrl._shake?.(animOff ? 0.08 : isGuillotine ? 0.34 : 0.22, 0.3 * durScale);
    if (isGuillotine) this.ctrl._cameraPulse?.(-4.4, 0.32 * durScale);
    return { handled: true };
  }

  _playCrabhammer(phase, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 80 : 230 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const shellMat = this._flatMat(0xdc2626, { roughness: 0.45 });
    const pinMat = this._flatMat(0xfef3c7, { roughness: 0.4 });
    const waterMat = this._flatMat(0x0ea5e9, { roughness: 0.35 });

    const root = new THREE.Group();
    root.position.copy(toG);
    const claw = new THREE.Group();
    const body = new THREE.Mesh(geos.icosa, shellMat);
    body.scale.set(0.75, 0.55, 0.85);
    const tipA = new THREE.Mesh(geos.coneUnit, pinMat);
    tipA.position.set(-0.18, 0.15, 0.35);
    tipA.rotation.x = Math.PI * 0.4;
    tipA.scale.set(0.75, 0.7, 0.75);
    const tipB = new THREE.Mesh(geos.coneUnit, pinMat);
    tipB.position.set(0.18, 0.15, 0.35);
    tipB.rotation.x = Math.PI * 0.4;
    tipB.scale.set(0.65, 0.6, 0.65);
    claw.add(body, tipA, tipB);
    root.add(claw);

    const splashes = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(geos.octa, waterMat);
      const a = (i / 6) * Math.PI * 2;
      sp.userData = { dx: Math.cos(a) * 1.15, dz: Math.sin(a) * 1.15 };
      sp.scale.setScalar(0.24);
      root.add(sp);
      splashes.push(sp);
    }

    this._add(
      root,
      0.48 * durScale,
      (t) => {
        const drop = Math.min(1, t / 0.28);
        claw.position.y = (1 - drop) * 1.85 + 0.32;
        claw.rotation.x = (1 - drop) * -0.9 + 0.15;
        const post = Math.max(0, (t - 0.25) / 0.75);
        for (const sp of splashes) {
          sp.visible = t >= 0.24;
          sp.position.set(sp.userData.dx * post, Math.sin(post * Math.PI) * 0.68, sp.userData.dz * post);
          sp.rotation.y = post * 6;
        }
        const fade = t > 0.76 ? Math.max(0.01, (1 - t) / 0.24) : 1.0;
        root.scale.setScalar(fade);
      },
      [shellMat, pinMat, waterMat]
    );
    this.ctrl._shake?.(animOff ? 0.08 : 0.28, 0.32 * durScale);
    this.ctrl._cameraPulse?.(-3.6, 0.28 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 3. Sculpted Low-Poly Elemental Fists
  // ---------------------------------------------------------------------------
  _buildLowPolyFist(fistMat, knuckleMat) {
    const geos = this._ensureGeos();
    const g = new THREE.Group();
    const palm = new THREE.Mesh(geos.box, fistMat);
    palm.scale.set(0.46, 0.40, 0.46);
    g.add(palm);
    for (let i = 0; i < 4; i++) {
      const k = new THREE.Mesh(geos.octa, knuckleMat);
      k.position.set(-0.15 + i * 0.10, 0.04, 0.24);
      k.scale.set(0.18, 0.22, 0.18);
      g.add(k);
    }
    const thumb = new THREE.Mesh(geos.box, knuckleMat);
    thumb.position.set(-0.24, 0.04, 0.06);
    thumb.rotation.z = 0.4;
    thumb.scale.set(0.14, 0.16, 0.26);
    g.add(thumb);
    return g;
  }

  _playFist(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 80 : key === 'cometpunch' ? 250 : 210 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const palMap = {
      firepunch: [0xcc4622, 0xdd782c],
      icepunch: [0x22d3ee, 0xbae6fd],
      thunderpunch: [0xeab308, 0xfef08a],
      dizzypunch: [0xf472b6, 0xfef08a],
      cometpunch: [0xf8fafc, 0xcbd5e1],
      megapunch: [0xfbbf24, 0xfef3c7],
    };
    const [cMain, cAcc] = palMap[key] || palMap.megapunch;
    const fistMat = this._flatMat(cMain, { roughness: 0.72 });
    const knuckMat = this._flatMat(cAcc, { roughness: 0.65 });

    const count = key === 'cometpunch' ? (animOff ? 2 : 3) : 1;
    const baseDir = toC.clone().sub(fromC).normalize();

    for (let i = 0; i < count; i++) {
      this.ctrl._schedule(i * 0.07 * durScale, () => {
        const root = new THREE.Group();
        const off = count > 1 ? new THREE.Vector3((i - 1) * 0.26, (i % 2) * 0.18, 0) : new THREE.Vector3();
        const target = toC.clone().add(off);
        const start = target.clone().addScaledVector(baseDir, -1.05);
        root.position.copy(start);
        this._faceDir(root, baseDir);

        const fist = this._buildLowPolyFist(fistMat, knuckMat);
        const fScale = key === 'megapunch' ? 1.32 : count > 1 ? 0.85 : 1.1;
        fist.scale.setScalar(fScale);
        root.add(fist);

        const accents = [];
        if (key === 'dizzypunch') {
          for (let s = 0; s < 3; s++) {
            const st = new THREE.Mesh(geos.star, knuckMat);
            st.userData = { a: (s / 3) * Math.PI * 2 };
            st.scale.setScalar(0.55);
            root.add(st);
            accents.push(st);
          }
        } else if (key === 'icepunch' || key === 'firepunch' || key === 'thunderpunch') {
          for (let s = 0; s < 4; s++) {
            const sh = new THREE.Mesh(key === 'thunderpunch' ? geos.bolt : geos.spire, knuckMat);
            const a = (s / 4) * Math.PI * 2;
            sh.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.12);
            sh.rotation.z = a;
            sh.scale.setScalar(0.32);
            root.add(sh);
            accents.push(sh);
          }
        }

        const mats = i === count - 1 ? [fistMat, knuckMat] : [];
        this._add(
          root,
          0.34 * durScale,
          (t) => {
            const lunge = Math.min(1, t / 0.35);
            root.position.lerpVectors(start, target, lunge);
            fist.rotation.z = t * 2.2;
            for (const acc of accents) {
              if (acc.userData.a !== undefined) {
                const a = acc.userData.a + t * 8;
                acc.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45 + 0.35, 0.2);
                acc.rotation.z = t * 10;
              }
            }
            const fade = t > 0.7 ? Math.max(0.01, (1 - t) / 0.3) : 1.0;
            root.scale.setScalar(fade);
          },
          mats
        );
      });
    }
    this.ctrl._shake?.(animOff ? 0.06 : key === 'megapunch' ? 0.26 : 0.18, 0.26 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 4. Crescent Kicks & Heavy Impact Rubble
  // ---------------------------------------------------------------------------
  _playKick(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 75 : 210 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    const makeBoot = (bodyMat, soleMat, scale = 1.0) => {
      const g = new THREE.Group();
      const sole = new THREE.Mesh(geos.bootWedge, soleMat);
      sole.scale.set(1.06, 0.42, 1.12);
      sole.position.set(0, -0.09, 0.04);
      const upper = new THREE.Mesh(geos.bootWedge, bodyMat);
      upper.position.set(0, 0.04, 0);
      const cuff = new THREE.Mesh(geos.cyl, bodyMat);
      cuff.scale.set(1.9, 0.34, 1.9);
      cuff.position.set(0, 0.24, -0.14);
      g.add(sole, upper, cuff);
      g.scale.setScalar(scale);
      return g;
    };

    if (key === 'lowkick') {
      const bootMat = this._flatMat(0xd97706, { roughness: 0.72 });
      const soleMat = this._flatMat(0xfef3c7, { roughness: 0.8 });
      const dustMat = this._flatMat(0xd6d3d1, { roughness: 0.9, transparent: true, opacity: 0.76 });
      const root = new THREE.Group();
      root.position.copy(toG).add(new THREE.Vector3(0, 0.14, 0));
      this._faceDir(root, dir);

      const sweep = new THREE.Mesh(geos.crescent, soleMat);
      sweep.rotation.x = Math.PI * 0.5;
      sweep.scale.setScalar(1.15);
      const boot = makeBoot(bootMat, soleMat, 0.88);
      boot.position.set(0.42, 0.08, 0.12);
      boot.rotation.y = -0.5;
      const puffs = [];
      for (let i = 0; i < (animOff ? 3 : 5); i++) {
        const p = new THREE.Mesh(geos.octa, dustMat);
        const a = (i / (animOff ? 3 : 5)) * Math.PI * 2;
        p.userData = { a };
        root.add(p);
        puffs.push(p);
      }
      root.add(sweep, boot);
      this._add(
        root,
        0.38 * durScale,
        (t) => {
          sweep.rotation.z = -1.3 + t * 2.7;
          boot.position.x = 0.52 - t * 1.04;
          boot.rotation.y = -0.8 + t * 1.6;
          for (const p of puffs) {
            const r = 0.25 + t * 0.68;
            p.position.set(Math.cos(p.userData.a) * r, 0.08 + Math.sin(t * Math.PI) * 0.22, Math.sin(p.userData.a) * r);
            p.scale.setScalar(0.24 * (1 - t * 0.6));
          }
        },
        [bootMat, soleMat, dustMat]
      );
      this.ctrl._shake?.(animOff ? 0.05 : 0.14, 0.22 * durScale);
      return { handled: true };
    }

    if (key === 'rollingkick') {
      const fireMat = this._flatMat(0xf97316, { roughness: 0.62 });
      const bootMat = this._flatMat(0xef4444, { roughness: 0.72 });
      const soleMat = this._flatMat(0xfef08a, { roughness: 0.72 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);

      const vortex = new THREE.Mesh(geos.torusCoil, fireMat);
      vortex.rotation.x = Math.PI * 0.5;
      vortex.scale.setScalar(1.35);
      const arc = new THREE.Mesh(geos.crescent, soleMat);
      arc.rotation.x = Math.PI * 0.5;
      arc.scale.setScalar(1.2);
      const boot = makeBoot(bootMat, soleMat, 0.95);
      boot.position.set(0.55, 0, 0);
      root.add(vortex, arc, boot);

      this._add(
        root,
        0.4 * durScale,
        (t) => {
          root.rotation.y += 0.28;
          arc.rotation.z = t * Math.PI * 4;
          vortex.scale.setScalar(1.0 + Math.sin(t * Math.PI) * 0.5);
          const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1;
          root.scale.setScalar(fade);
        },
        [fireMat, bootMat, soleMat]
      );
      this.ctrl._shake?.(animOff ? 0.06 : 0.18, 0.24 * durScale);
      return { handled: true };
    }

    if (key === 'highjumpkick' || key === 'hijumpkick' || key === 'jumpkick') {
      const isHi = key !== 'jumpkick';
      const bootMat = this._flatMat(isHi ? 0xdc2626 : 0xf59e0b, { roughness: 0.65 });
      const soleMat = this._flatMat(0xfef3c7, { roughness: 0.7 });
      const trailMat = this._flatMat(0xfbbf24, { roughness: 0.72, transparent: true, opacity: 0.78 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);

      const boot = makeBoot(bootMat, soleMat, isHi ? 1.25 : 1.0);
      boot.rotation.x = 1.05;
      const trail = new THREE.Mesh(geos.coneUnit, trailMat);
      trail.rotation.x = Math.PI;
      trail.scale.set(0.95, isHi ? 2.1 : 1.5, 0.95);
      trail.position.y = 0.65;
      const ring = new THREE.Mesh(geos.ringHex, trailMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = -0.35;
      root.add(boot, trail, ring);

      this._add(
        root,
        0.4 * durScale,
        (t) => {
          const drop = 1.85 * Math.max(0, 1 - t * 2.1);
          boot.position.set(0, drop, 0);
          trail.position.set(0, drop + 0.55, 0);
          ring.scale.setScalar(0.35 + t * (isHi ? 1.65 : 1.25));
          const fade = t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1;
          root.scale.setScalar(fade);
        },
        [bootMat, soleMat, trailMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : isHi ? 0.26 : 0.18, 0.26 * durScale);
      return { handled: true };
    }

    if (key === 'doublekick') {
      const bootMat = this._flatMat(0xfacc15, { roughness: 0.68 });
      const soleMat = this._flatMat(0xfef9c3, { roughness: 0.72 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);

      const leftBoot = makeBoot(bootMat, soleMat, 0.9);
      leftBoot.position.set(-0.42, 0.18, 0.05);
      leftBoot.rotation.z = -0.35;
      const rightBoot = makeBoot(bootMat, soleMat, 0.9);
      rightBoot.position.set(0.42, -0.1, 0.05);
      rightBoot.rotation.z = 0.35;
      const arcL = new THREE.Mesh(geos.crescent, soleMat);
      arcL.position.set(-0.3, 0.18, 0.22);
      arcL.rotation.z = -0.4;
      const arcR = new THREE.Mesh(geos.crescent, soleMat);
      arcR.position.set(0.3, -0.1, 0.22);
      arcR.rotation.z = 0.4;
      root.add(leftBoot, rightBoot, arcL, arcR);

      this._add(
        root,
        0.42 * durScale,
        (t) => {
          const p1 = Math.sin(Math.min(1, t * 1.65) * Math.PI);
          const p2 = Math.sin(Math.min(1, Math.max(0, (t - 0.35) * 1.65)) * Math.PI);
          leftBoot.scale.setScalar(Math.max(0.01, p1 * 0.95));
          arcL.scale.setScalar(Math.max(0.01, p1 * 0.9));
          rightBoot.scale.setScalar(Math.max(0.01, p2 * 0.95));
          arcR.scale.setScalar(Math.max(0.01, p2 * 0.9));
        },
        [bootMat, soleMat]
      );
      this.ctrl._shake?.(animOff ? 0.06 : 0.16, 0.22 * durScale);
      return { handled: true };
    }

    // megakick: massive sculpted boot-sole impact slab + radial shockwave wedges
    const soleMat = this._flatMat(0xf97316, { roughness: 0.65 });
    const treadMat = this._flatMat(0xfef3c7, { roughness: 0.7 });
    const root = new THREE.Group();
    root.position.copy(toC);
    this._faceDir(root, dir);

    const megaBoot = makeBoot(soleMat, treadMat, 1.48);
    megaBoot.rotation.x = 0.45;
    const slab = new THREE.Mesh(geos.shieldPlate, treadMat);
    slab.rotation.x = Math.PI * 0.5;
    slab.position.z = 0.28;
    slab.scale.set(1.5, 1.4, 1.5);
    const wedges = [];
    const wn = animOff ? 4 : 6;
    for (let i = 0; i < wn; i++) {
      const a = (i / wn) * Math.PI * 2;
      const w = new THREE.Mesh(geos.chevron, i % 2 === 0 ? soleMat : treadMat);
      w.userData = { a };
      w.rotation.z = a - Math.PI * 0.5;
      root.add(w);
      wedges.push(w);
    }
    root.add(megaBoot, slab);
    this._add(
      root,
      0.42 * durScale,
      (t) => {
        megaBoot.position.z = (1 - t) * -0.35;
        slab.scale.setScalar(0.8 + t * 0.9);
        for (const w of wedges) {
          const r = 0.35 + t * 0.85;
          w.position.set(Math.cos(w.userData.a) * r, Math.sin(w.userData.a) * r, 0.15);
          w.scale.setScalar(Math.max(0.01, (1 - t * 0.55) * 0.95));
        }
      },
      [soleMat, treadMat]
    );
    this.ctrl._shake?.(animOff ? 0.08 : 0.28, 0.28 * durScale);
    return { handled: true };
  }

  _playRubble(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase === 'charge' && key === 'skullbash') {
      const geos = this._ensureGeos();
      const mat = this._flatMat(0x94a3b8, { roughness: 0.75, transparent: true, opacity: 0.65 });
      const shield = new THREE.Mesh(geos.shieldPlate, mat);
      shield.position.copy(fromC);
      shield.rotation.x = Math.PI * 0.5;
      this._add(
        shield,
        0.5 * durScale,
        (t) => {
          shield.rotation.z = t * 4;
          shield.scale.setScalar(0.85 + 0.35 * Math.sin(t * Math.PI));
        },
        [mat]
      );
      return { handled: true };
    }
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 75 : 220 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const rockMat = this._flatMat(0x78716c, { roughness: 0.9 });
    const dustMat = this._flatMat(0xd6d3d1, { roughness: 0.92, transparent: true, opacity: 0.72, dynamicOpacity: true });

    const root = new THREE.Group();
    root.position.copy(toG);
    const chunks = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? geos.icosa : geos.octa, rockMat);
      const a = (i / n) * Math.PI * 2;
      m.userData = { dx: Math.cos(a) * 1.1, dz: Math.sin(a) * 1.1, h: 0.55 + (i % 3) * 0.22 };
      m.scale.set(0.24, 0.18, 0.22);
      root.add(m);
      chunks.push(m);
    }
    const shock = new THREE.Mesh(geos.ringHex, dustMat);
    shock.rotation.x = -Math.PI * 0.5;
    shock.position.y = 0.05;
    root.add(shock);

    this._add(
      root,
      0.46 * durScale,
      (t) => {
        for (const c of chunks) {
          c.position.set(c.userData.dx * t, Math.sin(t * Math.PI) * c.userData.h, c.userData.dz * t);
          c.rotation.x = t * 7;
          c.rotation.z = t * 5;
          c.scale.setScalar(0.26 * (t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1));
        }
        shock.scale.setScalar(0.4 + t * 1.8);
        dustMat.opacity = 0.72 * (1 - t);
      },
      [rockMat, dustMat]
    );
    this.ctrl._shake?.(animOff ? 0.08 : key === 'bodyslam' || key === 'skullbash' ? 0.26 : 0.2, 0.28 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 5. Spinning Helical Drill
  // ---------------------------------------------------------------------------
  _playDrill(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 85 : 260 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const isHornDrill = key === 'horndrill';
    const hornMat = this._flatMat(isHornDrill ? 0xf8fafc : 0xe2e8f0, { roughness: 0.35, metalness: 0.45 });
    const ribMat = this._flatMat(isHornDrill ? 0x94a3b8 : 0xf59e0b, { roughness: 0.5, metalness: 0.3 });

    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC).normalize();
    const start = toC.clone().addScaledVector(dir, -1.15);
    root.position.copy(start);
    this._faceDir(root, dir);

    const spin = new THREE.Group();
    const cone = new THREE.Mesh(geos.drillCone, hornMat);
    cone.scale.setScalar(isHornDrill ? 1.25 : 1.0);
    spin.add(cone);

    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(geos.drillRib, ribMat);
      rib.position.z = -0.25 + i * 0.22;
      rib.scale.setScalar(1.05 - i * 0.28);
      rib.rotation.x = 0.24;
      spin.add(rib);
    }
    root.add(spin);

    this._add(
      root,
      0.42 * durScale,
      (t) => {
        const thrust = Math.min(1, t / 0.45);
        root.position.lerpVectors(start, toC, thrust);
        spin.rotation.z = t * Math.PI * 10;
        const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1.0;
        root.scale.setScalar(fade);
      },
      [hornMat, ribMat]
    );
    this.ctrl._shake?.(animOff ? 0.08 : isHornDrill ? 0.3 : 0.18, 0.28 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 6. Whirling Sculpted Bone
  // ---------------------------------------------------------------------------
  _buildBoneMesh(mat) {
    const geos = this._ensureGeos();
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(geos.cyl, mat);
    shaft.rotation.z = Math.PI * 0.5;
    shaft.scale.set(0.9, 0.65, 0.9);
    g.add(shaft);
    for (const x of [-0.34, 0.34]) {
      for (const y of [-0.07, 0.07]) {
        const knob = new THREE.Mesh(geos.icosa, mat);
        knob.position.set(x, y, 0);
        knob.scale.setScalar(0.16);
        g.add(knob);
      }
    }
    return g;
  }

  _playBone(phase, key, fromC, toC, durScale, animOff) {
    const isBoomerang = key === 'bonemerang';
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      void geos;
      const boneMat = this._flatMat(0xf5f1e6, { roughness: 0.78 });
      const root = this._buildBoneMesh(boneMat);
      root.position.copy(fromC);
      const dur = (isBoomerang ? 0.58 : 0.28) * durScale;
      this._add(
        root,
        dur,
        (t) => {
          if (isBoomerang) {
            const p = t <= 0.5 ? t * 2 : (1 - t) * 2;
            root.position.lerpVectors(fromC, toC, p);
            root.position.x += Math.sin(t * Math.PI * 2) * 0.42;
            root.position.y += Math.sin(p * Math.PI) * 0.42;
          } else {
            root.position.lerpVectors(fromC, toC, t);
            root.position.y += Math.sin(t * Math.PI) * 0.38;
          }
          root.rotation.y = t * Math.PI * (isBoomerang ? 8 : 5);
          root.rotation.x = 0.35;
        },
        [boneMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const boneMat = this._flatMat(0xf5f1e6, { roughness: 0.78 });
      const hitBone = this._buildBoneMesh(boneMat);
      hitBone.position.copy(toC);
      this._add(
        hitBone,
        0.25 * durScale,
        (t) => {
          hitBone.rotation.z = (t - 0.5) * 2.6;
          hitBone.scale.setScalar(1.0 - t * 0.85);
        },
        [boneMat]
      );
      this.ctrl._shake?.(animOff ? 0.06 : 0.2, 0.24 * durScale);
      return { handled: true };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 7. Crashing Low-Poly Tidal Wave
  // ---------------------------------------------------------------------------
  _playWave(phase, key, fromG, toG, toC, durScale, animOff) {
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const waveMat = this._flatMat(0x0284c7, { roughness: 0.42, transparent: true, opacity: 0.88 });
      const foamMat = this._flatMat(0xe0f2fe, { roughness: 0.72 });

      const root = new THREE.Group();
      const dir = toG.clone().sub(fromG).normalize();
      root.position.copy(fromG);
      this._faceDir(root, dir);

      const wave = new THREE.Mesh(geos.wave, waveMat);
      wave.rotation.y = Math.PI * 0.5;
      wave.position.y = 0.48;
      root.add(wave);

      for (let i = -2; i <= 2; i++) {
        const foam = new THREE.Mesh(geos.icosa, foamMat);
        foam.position.set(i * 0.26, 0.96, 0.24);
        foam.scale.setScalar(0.24);
        root.add(foam);
      }

      const dur = 0.38 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(fromG, toG, t);
          const s = 0.65 + 0.55 * Math.sin(t * Math.PI * 0.8);
          root.scale.set(s, s * (key === 'waterfall' ? 1.25 : 1.0), s);
        },
        [waveMat, foamMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const geos = this._ensureGeos();
      const foamMat = this._flatMat(0xbae6fd, { roughness: 0.68 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const drops = [];
      for (let i = 0; i < (animOff ? 5 : 8); i++) {
        const d = new THREE.Mesh(geos.octa, foamMat);
        const a = (i / 8) * Math.PI * 2;
        d.userData = { dx: Math.cos(a) * 1.2, dz: Math.sin(a) * 1.2 };
        d.scale.setScalar(0.24);
        root.add(d);
        drops.push(d);
      }
      this._add(
        root,
        0.4 * durScale,
        (t) => {
          for (const d of drops) {
            d.position.set(d.userData.dx * t, Math.sin(t * Math.PI) * 0.8 - 0.3, d.userData.dz * t);
            d.rotation.y = t * 6;
            d.scale.setScalar(0.24 * (1 - t * 0.7));
          }
        },
        [foamMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.24, 0.28 * durScale);
      return { handled: true };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 8. Erupting Ice Crystal Spire Cage & Prismatic Aurora
  // ---------------------------------------------------------------------------
  _playIce(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 90 : key === 'blizzard' ? 320 : 260 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const iceMat = this._flatMat(0x22d3ee, { roughness: 0.32, transparent: true, opacity: 0.86 });
    const tipMat = this._flatMat(0xe0f2fe, { roughness: 0.28 });

    const root = new THREE.Group();
    root.position.copy(toG);
    const n = key === 'blizzard' ? (animOff ? 5 : 8) : (animOff ? 4 : 6);
    const spires = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 0.58 + (i % 2) * 0.22;
      const sp = new THREE.Mesh(geos.spire, i % 2 === 0 ? iceMat : tipMat);
      sp.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      sp.rotation.z = -Math.cos(a) * 0.22;
      sp.rotation.x = Math.sin(a) * 0.22;
      sp.userData = { h: 0.85 + (i % 3) * 0.25 };
      root.add(sp);
      spires.push(sp);
    }

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        const pop = Math.min(1, t / 0.24);
        const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1.0;
        for (const sp of spires) {
          sp.scale.set(fade, sp.userData.h * pop * fade, fade);
        }
      },
      [iceMat, tipMat]
    );
    void fromC;
    void toC;
    this.ctrl._shake?.(animOff ? 0.06 : 0.2, 0.28 * durScale);
    return { handled: true };
  }

  _playAurora(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const cols = [0x67e8f9, 0xa78bfa, 0xf472b6, 0x4ade80];
    const mats = cols.map((c) => this._flatMat(c, { roughness: 0.65, transparent: true, opacity: 0.85 }));

    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC).normalize();
    root.position.copy(fromC);
    this._faceDir(root, dir);

    const dist = fromC.distanceTo(toC);
    const chevrons = [];
    const count = animOff ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const c = new THREE.Mesh(geos.crescent, mats[i % mats.length]);
      c.position.z = ((i + 0.5) / count) * dist;
      c.rotation.z = i * 0.55;
      c.scale.setScalar(0.55);
      root.add(c);
      chevrons.push(c);
    }

    const dur = 0.36 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (let i = 0; i < chevrons.length; i++) {
          const ch = chevrons[i];
          ch.rotation.z = i * 0.55 + t * 5;
          ch.position.y = Math.sin(t * Math.PI * 3 + i) * 0.16;
          const vis = Math.max(0.01, Math.sin(t * Math.PI));
          ch.scale.setScalar(0.6 * vis);
        }
      },
      mats
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  // ---------------------------------------------------------------------------
  // 9. Low-Poly Storm Cloud & Jagged Bolts
  // ---------------------------------------------------------------------------
  _playLightning(phase, key, fromC, toG, toC, durScale, animOff) {
    if (key === 'thunderwave' && phase === 'status') {
      const geos = this._ensureGeos();
      const boltMat = this._flatMat(0xe3b83b, { roughness: 0.72 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const bolts = [];
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(geos.bolt, boltMat);
        const a = (i / 4) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
        b.scale.setScalar(0.45);
        root.add(b);
        bolts.push(b);
      }
      this._add(
        root,
        0.48 * durScale,
        (t) => {
          root.rotation.y = t * 6;
          for (const b of bolts) b.scale.setScalar(0.45 * Math.sin(t * Math.PI));
        },
        [boltMat]
      );
      return { handled: true };
    }

    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const boltMat = this._flatMat(0xeab308, { roughness: 0.72 });
      const cloudMat = this._flatMat(0x475569, { roughness: 0.9 });
      const root = new THREE.Group();
      const bolts = [];

      if (key === 'thunder') {
        const cloud = new THREE.Group();
        cloud.position.copy(toC).add(new THREE.Vector3(0, 2.25, 0));
        for (const [cx, cy, cz, cs] of [
          [0, 0.1, 0, 0.85],
          [-0.45, -0.05, 0.12, 0.62],
          [0.45, -0.05, -0.1, 0.62],
        ]) {
          const puff = new THREE.Mesh(geos.icosa, cloudMat);
          puff.position.set(cx, cy, cz);
          puff.scale.set(cs * 1.2, cs * 0.7, cs);
          cloud.add(puff);
        }
        root.add(cloud);
        const b = new THREE.Mesh(geos.bolt, boltMat);
        b.position.copy(toC).add(new THREE.Vector3(0, 1.05, 0));
        b.scale.set(1.1, 1.75, 1.1);
        root.add(b);
        bolts.push(b);
      } else {
        const dir = toC.clone().sub(fromC).normalize();
        const mid = fromC.clone().lerp(toC, 0.5);
        const b = new THREE.Mesh(geos.bolt, boltMat);
        b.position.copy(mid);
        this._faceDir(b, dir);
        b.rotateX(Math.PI * 0.5);
        b.scale.set(0.75, fromC.distanceTo(toC) * 0.7, 0.75);
        root.add(b);
        bolts.push(b);
      }

      const dur = (key === 'thunder' ? 0.36 : 0.28) * durScale;
      this._add(
        root,
        dur,
        (t) => {
          const jitter = Math.sin(t * 42) * 0.12;
          for (const b of bolts) b.position.x += jitter * 0.02;
          const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1.0;
          root.scale.setScalar(fade);
        },
        [boltMat, cloudMat]
      );
      void toG;
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 10. Faceted Flat-Tone Flame Tongues & Fire Vortex
  // ---------------------------------------------------------------------------
  _playFire(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const matOut = this._flatMat(0xcc4622, { roughness: 0.88 });
      const matMid = this._flatMat(0xdd782c, { roughness: 0.88 });
      const matIn = this._flatMat(0xe2ae3d, { roughness: 0.88 });

      const root = new THREE.Group();
      const dir = toC.clone().sub(fromC).normalize();
      const flames = [];

      if (key === 'flamethrower') {
        root.position.copy(fromC);
        const tongueCount = animOff ? 6 : 12;
        const coalCount = animOff ? 3 : 6;
        const coals = [];
        for (let i = 0; i < tongueCount; i++) {
          const m = new THREE.Mesh(
            geos.flameTongue,
            i % 3 === 0 ? matOut : i % 3 === 1 ? matMid : matIn
          );
          const angle = i * 1.15;
          m.userData = {
            frac: i / Math.max(1, tongueCount - 1),
            angle,
            rad: 0.14 + (i % 3) * 0.09,
            spin: (i % 2 === 0 ? 1 : -1) * 5.2,
          };
          this._faceDir(m, dir);
          m.rotateX(Math.PI * 0.5);
          root.add(m);
          flames.push(m);
        }
        for (let i = 0; i < coalCount; i++) {
          const c = new THREE.Mesh(geos.octa, i % 2 === 0 ? matOut : matMid);
          c.userData = {
            frac: i / Math.max(1, coalCount - 1),
            angle: i * 1.7 + 0.4,
            rad: 0.24 + (i % 2) * 0.14,
          };
          root.add(c);
          coals.push(c);
        }
        const delta = toC.clone().sub(fromC);
        const dur = 0.44 * durScale;
        this._add(
          root,
          dur,
          (t) => {
            for (const f of flames) {
              const lt = Math.min(1, Math.max(0, t * 1.38 - f.userData.frac * 0.36));
              const sw = f.userData.angle + lt * 7.5;
              const r = f.userData.rad * (0.55 + Math.sin(lt * Math.PI) * 1.15);
              f.position.copy(delta).multiplyScalar(lt);
              f.position.x += Math.cos(sw) * r;
              f.position.y += Math.sin(sw) * r * 0.72 + Math.sin(lt * Math.PI) * 0.12;
              f.rotation.z = lt * f.userData.spin;
              const sc = (0.72 + lt * 0.85) * (lt > 0.78 ? Math.max(0.01, (1 - lt) / 0.22) : 1);
              f.scale.set(sc * 0.95, sc * 1.35, sc * 0.95);
            }
            for (const c of coals) {
              const lt = Math.min(1, Math.max(0, t * 1.32 - c.userData.frac * 0.32));
              const sw = c.userData.angle - lt * 9.0;
              c.position.copy(delta).multiplyScalar(lt);
              c.position.x += Math.cos(sw) * c.userData.rad;
              c.position.y += Math.sin(sw) * c.userData.rad + 0.18 * lt;
              c.rotation.set(lt * 7, lt * 5, lt * 6);
              c.scale.setScalar(0.18 * Math.sin(lt * Math.PI));
            }
          },
          [matOut, matMid, matIn]
        );
        return { handled: true, travelMs: Math.round(dur * 1000) };
      }

      const n = key === 'ember' ? (animOff ? 2 : 3) : (animOff ? 4 : 7);

      if (key === 'firespin') {
        root.position.copy(toG);
        for (let i = 0; i < n; i++) {
          const m = new THREE.Mesh(geos.coneUnit, i % 3 === 0 ? matOut : i % 3 === 1 ? matMid : matIn);
          const a = (i / n) * Math.PI * 2;
          m.userData = { a };
          m.position.set(Math.cos(a) * 0.75, 0.1, Math.sin(a) * 0.75);
          m.scale.set(0.85, 1.35, 0.85);
          root.add(m);
          flames.push(m);
        }
      } else {
        root.position.copy(fromC);
        for (let i = 0; i < n; i++) {
          const m = new THREE.Mesh(geos.coneUnit, i % 3 === 0 ? matOut : i % 3 === 1 ? matMid : matIn);
          m.userData = { frac: i / Math.max(1, n - 1), side: (i % 2 === 0 ? 1 : -1) * 0.18 };
          this._faceDir(m, dir);
          m.rotateX(Math.PI * 0.5);
          root.add(m);
          flames.push(m);
        }
      }

      const dur = 0.36 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          if (key === 'firespin') {
            root.rotation.y = t * Math.PI * 4;
            for (const f of flames) {
              const s = Math.sin(t * Math.PI) * 1.15;
              f.scale.set(0.85 * s, 1.4 * s, 0.85 * s);
            }
          } else {
            for (const f of flames) {
              const localT = Math.min(1, Math.max(0, t * 1.25 - f.userData.frac * 0.25));
              f.position.lerpVectors(new THREE.Vector3(), toC.clone().sub(fromC), localT);
              f.position.y += Math.sin(localT * Math.PI) * 0.22;
              f.position.x += f.userData.side * Math.sin(localT * Math.PI);
              const s = (0.65 + localT * 0.65) * (localT > 0.75 ? Math.max(0.01, (1 - localT) / 0.25) : 1);
              f.scale.setScalar(s);
            }
          }
        },
        [matOut, matMid, matIn]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 11. Articulated Vine Whip, Sculpted Leaves/Petals & Solar Sun-Disc
  // ---------------------------------------------------------------------------
  _playVineWhip(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const vineMat = this._flatMat(0x22c55e, { roughness: 0.82 });
    const tipMat = this._flatMat(0xa3e635, { roughness: 0.78 });

    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    const len = dir.length();
    root.position.copy(fromC);
    this._faceDir(root, dir.clone().normalize());

    const segs = [];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.cyl, i === n - 1 ? tipMat : vineMat);
      m.rotation.x = Math.PI * 0.5;
      m.scale.set(0.65 - i * 0.06, len / n * 1.15, 0.65 - i * 0.06);
      m.position.z = ((i + 0.5) / n) * len;
      root.add(m);
      segs.push(m);
    }

    const dur = (animOff ? 0.12 : 0.26) * 1.0;
    this._add(
      root,
      dur,
      (t) => {
        const snap = Math.sin(t * Math.PI);
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          const phaseA = i * 0.7 - t * 14;
          s.position.x = Math.sin(phaseA) * 0.22 * snap * (i / n);
          s.position.y = Math.cos(phaseA) * 0.14 * snap * (i / n);
        }
        const grow = Math.min(1, t / 0.35);
        root.scale.set(1, 1, grow * (t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1));
      },
      [vineMat, tipMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playRazorLeaf(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const leafMat = this._flatMat(0x4ade80, { roughness: 0.76 });
    const root = new THREE.Group();
    const leaves = [];
    const n = animOff ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.leaf, leafMat);
      m.userData = { delay: i * 0.06, spread: (i - (n - 1) * 0.5) * 0.22 };
      m.scale.setScalar(0.85);
      root.add(m);
      leaves.push(m);
    }
    const dur = 0.34 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const lf of leaves) {
          const lt = Math.min(1, Math.max(0, (t - lf.userData.delay) / 0.72));
          lf.position.lerpVectors(fromC, toC, lt);
          lf.position.x += lf.userData.spread * Math.sin(lt * Math.PI);
          lf.position.y += Math.sin(lt * Math.PI) * 0.3;
          lf.rotation.y = lt * 14;
          lf.rotation.x = 0.8;
          lf.visible = t >= lf.userData.delay;
        }
      },
      [leafMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playPetalDance(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const pinkMat = this._flatMat(0xf472b6, { roughness: 0.78 });
    const creamMat = this._flatMat(0xfce7f3, { roughness: 0.8 });
    const root = new THREE.Group();
    root.position.copy(phase === 'travel' ? fromC.clone().lerp(toC, 0.5) : toC);
    const petals = [];
    const n = animOff ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.leaf, i % 2 === 0 ? pinkMat : creamMat);
      m.userData = { a: (i / n) * Math.PI * 2, h: (i % 3) * 0.25 };
      m.scale.setScalar(0.75);
      root.add(m);
      petals.push(m);
    }
    const dur = 0.44 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const p of petals) {
          const a = p.userData.a + t * 8;
          const r = 0.45 + 0.4 * Math.sin(t * Math.PI);
          p.position.set(Math.cos(a) * r, -0.2 + p.userData.h + t * 0.65, Math.sin(a) * r);
          p.rotation.y = a * 2;
          p.rotation.z = t * 6;
          p.scale.setScalar(0.75 * Math.sin(t * Math.PI));
        }
      },
      [pinkMat, creamMat]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }

  _playSolarBeam(phase, fromG, fromC, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    if (phase === 'charge' || phase === 'windup') {
      const sunMat = this._flatMat(0xeab308, { roughness: 0.72, emissive: 0xca8a04, emissiveIntensity: 0.14 });
      const rayMat = this._flatMat(0xfef08a, { roughness: 0.75 });
      const disc = new THREE.Group();
      disc.position.copy(fromC).add(new THREE.Vector3(0, 1.55, 0));
      const core = new THREE.Mesh(geos.icosa, sunMat);
      core.scale.setScalar(0.62);
      disc.add(core);
      for (let i = 0; i < 6; i++) {
        const ray = new THREE.Mesh(geos.coneUnit, rayMat);
        const a = (i / 6) * Math.PI * 2;
        ray.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0);
        ray.rotation.z = a - Math.PI * 0.5;
        ray.scale.set(0.45, 0.55, 0.45);
        disc.add(ray);
      }
      this._add(
        disc,
        (phase === 'charge' ? 0.68 : 0.28) * durScale,
        (t) => {
          disc.rotation.z = t * 3;
          disc.scale.setScalar(0.5 + 0.6 * Math.sin(t * Math.PI));
        },
        [sunMat, rayMat]
      );
      void fromG;
      return { handled: true };
    }
    if (phase === 'travel') {
      const beamMat = this._flatMat(0x4ade80, { roughness: 0.72, emissive: 0x22c55e, emissiveIntensity: 0.14 });
      const root = new THREE.Group();
      const dir = toC.clone().sub(fromC);
      const dist = dir.length();
      root.position.copy(fromC.clone().lerp(toC, 0.5));
      this._faceDir(root, dir.clone().normalize());
      const prism = new THREE.Mesh(geos.cyl, beamMat);
      prism.rotation.x = Math.PI * 0.5;
      prism.scale.set(2.8, dist, 2.8);
      root.add(prism);
      const dur = 0.38 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          const w = Math.sin(t * Math.PI) * 1.15;
          prism.scale.set(2.8 * w, dist, 2.8 * w);
          prism.rotation.y = t * 6;
        },
        [beamMat]
      );
      void animOff;
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 12. Tumbling Granite Boulders & Tectonic Rift
  // ---------------------------------------------------------------------------
  _playRock(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const rockMat = this._flatMat(0x78716c, { roughness: 0.9 });
      const root = new THREE.Group();
      const rocks = [];
      const isSlide = key === 'rockslide';
      const n = isSlide ? (animOff ? 3 : 6) : 1;
      for (let i = 0; i < n; i++) {
        const b = new THREE.Mesh(geos.icosa, rockMat);
        b.userData = {
          delay: i * 0.05,
          sx: (i % 2 === 0 ? 1 : -1) * (isSlide ? 0.42 : 0),
          sz: ((i % 3) - 1) * (isSlide ? 0.35 : 0),
        };
        b.scale.set(0.45, 0.38, 0.42);
        root.add(b);
        rocks.push(b);
      }
      const dur = (isSlide ? 0.4 : 0.32) * durScale;
      this._add(
        root,
        dur,
        (t) => {
          for (const b of rocks) {
            const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.78));
            const start = isSlide
              ? toC.clone().add(new THREE.Vector3(b.userData.sx, 3.2, b.userData.sz))
              : fromC;
            const end = toG.clone().add(new THREE.Vector3(b.userData.sx * 0.6, 0.3, b.userData.sz * 0.6));
            b.position.lerpVectors(start, end, lt);
            if (!isSlide) b.position.y += Math.sin(lt * Math.PI) * 0.95;
            b.rotation.x = lt * 8;
            b.rotation.z = lt * 6;
            b.visible = t >= b.userData.delay;
          }
        },
        [rockMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  _playRift(phase, key, fromG, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 90 : 300 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const isFissure = key === 'fissure';
    const plateMat = this._flatMat(0x78350f, { roughness: 0.9 });
    const voidMat = this._flatMat(isFissure ? 0x451a03 : 0x1c1917, { roughness: 0.95 });

    const root = new THREE.Group();
    root.position.copy(toG);
    const dir = toG.clone().sub(fromG).normalize();
    this._faceDir(root, dir);

    const chasm = new THREE.Mesh(geos.box, voidMat);
    chasm.position.y = 0.03;
    chasm.scale.set(isFissure ? 0.55 : 0.42, 0.06, isFissure ? 2.6 : 2.0);
    root.add(chasm);

    const plates = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.box, plateMat);
      const side = i % 2 === 0 ? 1 : -1;
      p.position.set(side * 0.36, 0.14, -0.75 + Math.floor(i / 2) * 0.75);
      p.rotation.z = side * -0.45;
      p.scale.set(0.45, 0.12, 0.62);
      root.add(p);
      plates.push(p);
    }

    this._add(
      root,
      0.55 * durScale,
      (t) => {
        const pop = Math.min(1, t / 0.25);
        const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1.0;
        for (const p of plates) p.scale.y = 0.12 * pop * fade;
        chasm.scale.x = (isFissure ? 0.55 : 0.42) * pop * fade;
      },
      [plateMat, voidMat]
    );
    void toC;
    this.ctrl._shake?.(animOff ? 0.12 : isFissure ? 0.36 : 0.28, 0.36 * durScale);
    this.ctrl._cameraPulse?.(isFissure ? -4.8 : -3.5, 0.32 * durScale);
    return { handled: true };
  }

  _playDig(phase, fromG, toG, toC, durScale, animOff) {
    if (phase !== 'charge' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const dirtMat = this._flatMat(0x92400e, { roughness: 0.92 });
    const clodMat = this._flatMat(0x78350f, { roughness: 0.95 });
    const dustMat = this._flatMat(0xd6d3d1, { roughness: 0.9, transparent: true, opacity: 0.78 });
    const root = new THREE.Group();
    const basePos = phase === 'charge' ? fromG : toG;
    root.position.copy(basePos);

    // Crater rim mound
    const rim = new THREE.Mesh(geos.tornadoRing, clodMat);
    rim.position.y = 0.12;
    rim.scale.set(1.25, 0.75, 1.25);
    root.add(rim);

    // Ring of mounded dirt chunks
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(geos.icosa, i % 2 === 0 ? dirtMat : clodMat);
      const a = (i / 6) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.56, 0.14, Math.sin(a) * 0.56);
      m.rotation.set(a, i * 0.7, 0);
      m.scale.set(0.42, 0.3, 0.42);
      root.add(m);
    }

    // Erupting dirt-clod geyser chunks
    const clods = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(i % 3 === 0 ? geos.octa : geos.icosa, i % 3 === 0 ? dustMat : dirtMat);
      const a = (i / n) * Math.PI * 2;
      c.userData = { a, r: 0.35 + (i % 3) * 0.18, h: phase === 'impact' ? 1.45 : 0.95 };
      root.add(c);
      clods.push(c);
    }

    this._add(
      root,
      0.52 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        rim.scale.set(1.1 + t * 0.35, Math.max(0.1, 0.75 * pop), 1.1 + t * 0.35);
        for (let i = 0; i < clods.length; i++) {
          const c = clods[i];
          const a = c.userData.a + t * 4.5;
          const arc = Math.sin(t * Math.PI);
          c.position.set(Math.cos(a) * c.userData.r * (0.4 + t), 0.18 + arc * c.userData.h, Math.sin(a) * c.userData.r * (0.4 + t));
          c.rotation.set(t * 9 + i, t * 7, i);
          c.scale.setScalar(0.28 * (1 - t * 0.45));
        }
      },
      [dirtMat, clodMat, dustMat]
    );
    if (phase === 'impact') this.ctrl._shake?.(animOff ? 0.06 : 0.19, 0.25 * durScale);
    void toC;
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 13. Low-Poly Tornado Funnel & Wind Blades
  // ---------------------------------------------------------------------------
  _playTornado(phase, key, fromG, toG, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact' && phase !== 'status') return null;
    const geos = this._ensureGeos();
    const windMat = this._flatMat(0xe0f2fe, {
      roughness: 0.78,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const crestMat = this._flatMat(0xbae6fd, { roughness: 0.82 });
    const root = new THREE.Group();
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(geos.tornadoRing, windMat);
      r.position.y = 0.25 + i * 0.38;
      const sc = 0.48 + i * 0.28;
      r.scale.set(sc, 1.0, sc);
      root.add(r);
      rings.push(r);
    }
    const shards = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const s = new THREE.Mesh(geos.leaf, crestMat);
      s.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2, y: 0.35 + i * 0.24 };
      root.add(s);
      shards.push(s);
    }
    const sweeps = phase === 'travel' || phase === 'status';
    const dur = (phase === 'status' ? 0.56 : 0.48) * durScale;
    this._add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromG, toG, sweeps ? t : 1);
        for (let i = 0; i < rings.length; i++) {
          rings[i].rotation.y = t * (10 + i * 2);
          rings[i].position.x = Math.sin(t * 12 + i) * 0.08;
        }
        for (const s of shards) {
          const a = s.userData.a + t * 14;
          s.position.set(Math.cos(a) * 0.72, s.userData.y + Math.sin(t * 10 + a) * 0.14, Math.sin(a) * 0.72);
          s.rotation.set(t * 6, a, t * 4);
        }
        const fade = t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1.0;
        root.scale.setScalar(fade * (key === 'whirlwind' ? 1.22 : 1.0));
      },
      [windMat, crestMat]
    );
    void toC;
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }

  _playWindBlade(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'charge' && key === 'razorwind') {
      const geos = this._ensureGeos();
      const mat = this._flatMat(0xbae6fd, { roughness: 0.72, transparent: true, opacity: 0.78 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(geos.crescent, mat);
        b.position.x = s * 0.55;
        b.scale.set(s * 0.7, 0.7, 0.7);
        root.add(b);
      }
      this._add(root, 0.45 * durScale, (t) => (root.rotation.y = t * 6), [mat]);
      return { handled: true };
    }
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const bladeMat = this._flatMat(0xe0f2fe, { roughness: 0.7 });
      const root = new THREE.Group();
      const dir = toC.clone().sub(fromC).normalize();
      root.position.copy(fromC);
      this._faceDir(root, dir);
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(geos.crescent, bladeMat);
        b.position.x = s * 0.22;
        b.rotation.z = s * 0.45;
        b.rotation.x = Math.PI * 0.42;
        b.scale.set(s * 0.85, 0.85, 0.85);
        root.add(b);
      }
      const dur = 0.28 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(fromC, toC, t);
          root.rotation.z = t * 4;
        },
        [bladeMat]
      );
      void animOff;
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  _playSkyAttack(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'charge' && phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const goldMat = this._flatMat(0xfacc15, { roughness: 0.55, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const azureMat = this._flatMat(0x38bdf8, { roughness: 0.52, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    const crestMat = this._flatMat(0xfef3c7, { roughness: 0.6 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();
    root.position.copy(fromC);
    this._faceDir(root, dir);

    const beakCone = new THREE.Mesh(geos.drillCone, crestMat);
    beakCone.scale.set(1.45, 1.45, 1.75);
    beakCone.position.z = 0.28;
    const wingL = new THREE.Mesh(geos.wingBlade, goldMat);
    wingL.rotation.set(0.18, Math.PI, 0.15);
    wingL.scale.set(1.35, 1.25, 1.2);
    const wingR = new THREE.Mesh(geos.wingBlade, goldMat);
    wingR.rotation.set(0.18, 0, 0.15);
    wingR.scale.set(1.35, 1.25, 1.2);
    const innerL = new THREE.Mesh(geos.wingBlade, azureMat);
    innerL.rotation.set(0.1, Math.PI, 0.25);
    innerL.scale.set(0.95, 0.95, 1.1);
    const innerR = new THREE.Mesh(geos.wingBlade, azureMat);
    innerR.rotation.set(0.1, 0, 0.25);
    innerR.scale.set(0.95, 0.95, 1.1);
    const ring = new THREE.Mesh(geos.ringHex, azureMat);
    ring.position.z = -0.2;
    root.add(beakCone, wingL, wingR, innerL, innerR, ring);

    const dur = (phase === 'charge' ? 0.56 : 0.34) * durScale;
    this._add(
      root,
      dur,
      (t) => {
        if (phase === 'travel') root.position.lerpVectors(fromC, toC, t);
        const flap = Math.sin(t * Math.PI * (phase === 'charge' ? 4 : 6)) * 0.42;
        wingL.rotation.z = 0.15 + flap;
        wingR.rotation.z = 0.15 + flap;
        innerL.rotation.z = 0.25 + flap * 0.85;
        innerR.rotation.z = 0.25 + flap * 0.85;
        ring.rotation.z = t * 10;
        const sc = (0.72 + Math.sin(t * Math.PI) * 0.55) * (t > 0.8 ? Math.max(0.01, (1 - t) / 0.2) : 1);
        root.scale.setScalar(sc);
      },
      [goldMat, azureMat, crestMat]
    );
    void animOff;
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 14. Seismic Low-Poly Earth Globe
  // ---------------------------------------------------------------------------
  _playGlobe(phase, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 90 : 320 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const seaMat = this._flatMat(0x0284c7, { roughness: 0.65 });
    const landMat = this._flatMat(0x22c55e, { roughness: 0.82 });

    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.58, 0));
    const globe = new THREE.Mesh(geos.icosa, seaMat);
    globe.scale.setScalar(1.35);
    root.add(globe);

    for (const [cx, cy, cz, cs] of [
      [0.32, 0.25, 0.45, 0.44],
      [-0.42, 0.12, 0.36, 0.40],
      [0.12, -0.36, 0.46, 0.36],
      [-0.18, 0.38, -0.40, 0.42],
    ]) {
      const patch = new THREE.Mesh(geos.icosa, landMat);
      patch.position.set(cx, cy, cz);
      patch.scale.setScalar(cs);
      globe.add(patch);
    }

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        globe.rotation.y = t * Math.PI * 2.2;
        const pop = t < 0.2 ? t / 0.2 : t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1.0;
        root.scale.setScalar(pop);
      },
      [seaMat, landMat]
    );
    void toC;
    this.ctrl._shake?.(animOff ? 0.1 : 0.32, 0.35 * durScale);
    this.ctrl._cameraPulse?.(-4.2, 0.32 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 15. Spinning Gold Koban Coins
  // ---------------------------------------------------------------------------
  _playPayDay(phase, fromC, toG, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const goldMat = this._flatMat(0xfacc15, { roughness: 0.28, metalness: 0.82 });
    const root = new THREE.Group();
    const coins = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(geos.koban, goldMat);
      c.userData = {
        dx: ((i % 3) - 1) * 0.45,
        dz: (Math.floor(i / 3) - 0.5) * 0.45,
        delay: i * 0.04,
      };
      c.scale.setScalar(0.85);
      root.add(c);
      coins.push(c);
    }
    const dur = 0.42 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const c of coins) {
          const lt = Math.min(1, Math.max(0, (t - c.userData.delay) / 0.76));
          if (phase === 'travel') {
            c.position.lerpVectors(fromC, toC, lt);
            c.position.y += Math.sin(lt * Math.PI) * 0.52;
          } else {
            c.position.set(
              toG.x + c.userData.dx * lt * 1.4,
              toG.y + 0.15 + Math.abs(Math.sin(lt * Math.PI * 2)) * 0.55 * (1 - lt * 0.5),
              toG.z + c.userData.dz * lt * 1.4
            );
          }
          c.rotation.y = lt * 14;
          c.rotation.x = lt * 5;
          c.visible = t >= c.userData.delay;
        }
      },
      [goldMat]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 800) } : { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 16. Low-Poly Tongue Slap
  // ---------------------------------------------------------------------------
  _playLick(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const tongueMat = this._flatMat(0xf472b6, { roughness: 0.65 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    const len = dir.length();
    root.position.copy(fromC);
    this._faceDir(root, dir.clone().normalize());

    const segs = [];
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(geos.box, tongueMat);
      s.scale.set(0.28 - i * 0.02, 0.08, (len / 5) * 1.1);
      s.position.z = ((i + 0.5) / 5) * len;
      root.add(s);
      segs.push(s);
    }
    const dur = 0.28 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        const ext = Math.sin(t * Math.PI);
        root.scale.set(1, 1, Math.max(0.05, ext));
        for (let i = 0; i < segs.length; i++) {
          segs[i].position.y = Math.sin(i * 0.6 + t * 10) * 0.14 * ext;
        }
      },
      [tongueMat]
    );
    void animOff;
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  // ---------------------------------------------------------------------------
  // 17. Telekinetic Rings, Hypnosis Spirals, Night Shade & Dream Eater
  // ---------------------------------------------------------------------------
  _playPsychic(phase, key, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const dir = toC.clone().sub(fromC);
    const dist = Math.max(0.5, dir.length());
    const nDir = dir.clone().normalize();

    if (key === 'psybeam') {
      const cols = [0xf43f5e, 0xfbbf24, 0x34d399, 0x38bdf8, 0xc084fc];
      const mats = cols.map((c) => this._flatMat(c, { roughness: 0.45, side: THREE.DoubleSide }));
      const coreMat = this._flatMat(0xfdf4ff, { roughness: 0.35, transparent: true, opacity: 0.85 });
      const root = new THREE.Group();
      root.position.copy(fromC.clone().lerp(toC, 0.5));
      this._faceDir(root, nDir);

      const core = new THREE.Mesh(geos.cyl, coreMat);
      core.rotation.x = Math.PI * 0.5;
      core.scale.set(1.1, dist, 1.1);
      root.add(core);

      const helix = new THREE.Group();
      const prisms = [];
      const pCount = animOff ? 6 : 12;
      for (let i = 0; i < pCount; i++) {
        const p = new THREE.Mesh(i % 2 === 0 ? geos.octa : geos.ringHex, mats[i % mats.length]);
        const frac = (i + 0.5) / pCount - 0.5;
        p.userData = { frac, a: i * 0.85 };
        p.position.z = frac * dist;
        p.scale.setScalar(i % 2 === 0 ? 0.32 : 0.38);
        helix.add(p);
        prisms.push(p);
      }
      root.add(helix);
      const dur = 0.42 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          const pulse = Math.sin(t * Math.PI);
          core.scale.set(1.15 * pulse, dist, 1.15 * pulse);
          helix.rotation.z = t * 10;
          for (const p of prisms) {
            const a = p.userData.a + t * 8;
            p.position.x = Math.cos(a) * 0.28 * pulse;
            p.position.y = Math.sin(a) * 0.28 * pulse;
            p.rotation.z = a;
            p.scale.setScalar(0.36 * pulse);
          }
        },
        [...mats, coreMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }

    if (key === 'psywave') {
      const matA = this._flatMat(0xc084fc, { roughness: 0.6 });
      const matB = this._flatMat(0x22d3ee, { roughness: 0.6 });
      const root = new THREE.Group();
      const segs = [];
      const n = animOff ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const z = new THREE.Mesh(geos.zigzag, i % 2 === 0 ? matA : matB);
        z.userData = { delay: i * 0.06, phase: i * 1.4 };
        this._faceDir(z, nDir);
        z.scale.setScalar(0.85);
        root.add(z);
        segs.push(z);
      }
      const dur = 0.4 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          for (const z of segs) {
            const lt = Math.min(1, Math.max(0, (t - z.userData.delay) / 0.78));
            z.position.lerpVectors(fromC, toC, lt);
            z.position.y += Math.sin(lt * 16 + z.userData.phase) * 0.26;
            z.rotation.z = Math.sin(lt * 14 + z.userData.phase) * 0.55;
            z.scale.setScalar(0.85 * Math.sin(lt * Math.PI));
            z.visible = t >= z.userData.delay;
          }
        },
        [matA, matB]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }

    if (key === 'confusion') {
      const matA = this._flatMat(0xf9a8d4, { roughness: 0.65, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const matB = this._flatMat(0x7dd3fc, { roughness: 0.65, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const root = new THREE.Group();
      root.position.copy(toC);
      const discs = [];
      const n = animOff ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const d = new THREE.Mesh(geos.shieldPlate, i % 2 === 0 ? matA : matB);
        d.userData = { a: (i / n) * Math.PI * 2, yOff: 0.2 + (i % 2) * 0.25 };
        d.scale.set(0.65, 0.7, 0.65);
        root.add(d);
        discs.push(d);
      }
      const dur = 0.42 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          for (const d of discs) {
            const a = d.userData.a + t * 9;
            d.position.set(Math.cos(a) * 0.68, d.userData.yOff + Math.sin(t * 14 + a) * 0.14, Math.sin(a) * 0.68);
            d.rotation.x = Math.sin(t * 12 + a) * 0.45;
            d.rotation.z = Math.cos(t * 12 + a) * 0.45;
            d.scale.setScalar(0.62 * Math.sin(t * Math.PI));
          }
        },
        [matA, matB]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }

    // psychic: 3 giant counter-tilting telekinetic rings enveloping target
    const matA = this._flatMat(0xec4899, { roughness: 0.6, side: THREE.DoubleSide });
    const matB = this._flatMat(0x38bdf8, { roughness: 0.6, side: THREE.DoubleSide });
    const matC = this._flatMat(0xa855f7, { roughness: 0.6, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    const tilts = [
      [0.45, 0.2, 0],
      [-0.5, 0, 0.45],
      [0.15, -0.55, -0.35],
    ];
    const rings = tilts.map((rot, idx) => {
      const r = new THREE.Mesh(geos.torusCoil, idx === 0 ? matA : idx === 1 ? matB : matC);
      r.rotation.set(rot[0], rot[1], rot[2]);
      r.scale.setScalar(1.25 + idx * 0.22);
      root.add(r);
      return r;
    });
    const dur = 0.44 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI) * 1.15;
        rings.forEach((r, i) => {
          r.rotation.x += (i % 2 === 0 ? 1 : -1) * 0.14;
          r.rotation.y += (i === 1 ? -1 : 1) * 0.18;
          r.scale.setScalar((1.05 + i * 0.24) * Math.max(0.01, pulse));
        });
      },
      [matA, matB, matC]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playHypnosis(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status' && phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const brassMat = this._flatMat(0xfbbf24, { roughness: 0.38, metalness: 0.5 });
    const faceMat = this._flatMat(0xfef9c3, { roughness: 0.65 });
    const purpMat = this._flatMat(0xc084fc, { roughness: 0.65, side: THREE.DoubleSide });
    const tealMat = this._flatMat(0x2dd4bf, { roughness: 0.65, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    // Swinging pocket watch suspended near attacker->mid
    const watchPivot = new THREE.Group();
    watchPivot.position.copy(fromC).add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(dir, 0.55);
    this._faceDir(watchPivot, dir);
    const chain = new THREE.Mesh(geos.cyl, brassMat);
    chain.position.y = -0.3;
    chain.scale.set(0.28, 0.58, 0.28);
    const watch = new THREE.Mesh(geos.watchDisc, brassMat);
    watch.rotation.x = Math.PI * 0.5;
    watch.position.y = -0.62;
    const dial = new THREE.Mesh(geos.watchDisc, faceMat);
    dial.rotation.x = Math.PI * 0.5;
    dial.scale.set(0.75, 1.25, 0.75);
    dial.position.y = -0.62;
    watchPivot.add(chain, watch, dial);
    root.add(watchPivot);

    // Expanding purple-teal concentric hypnotic rings drifting to defender
    const discs = [];
    const ringCount = animOff ? 3 : 4;
    for (let i = 0; i < ringCount; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? geos.torusCoil : geos.ringHex, i % 2 === 0 ? purpMat : tealMat);
      r.userData = { delay: i * 0.08 };
      this._faceDir(r, dir);
      root.add(r);
      discs.push(r);
    }

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        watchPivot.rotation.z = Math.sin(t * Math.PI * 4) * 0.62;
        watchPivot.scale.setScalar(t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1);
        for (let i = 0; i < discs.length; i++) {
          const lt = Math.min(1, Math.max(0, (t - discs[i].userData.delay) / 0.78));
          discs[i].position.lerpVectors(fromC, toC, lt);
          discs[i].rotation.z = t * (i % 2 === 0 ? 8 : -8);
          discs[i].scale.setScalar((0.35 + lt * 0.95) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
          discs[i].visible = t >= discs[i].userData.delay;
        }
      },
      [brassMat, faceMat, purpMat, tealMat]
    );
    return { handled: true };
  }

  _playNightShade(phase, toG, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const shadowMat = this._flatMat(0x1e1b4b, { roughness: 0.9 });
    const cloakMat = this._flatMat(0x312e81, { roughness: 0.88 });
    const eyeMat = this._flatMat(0xdc2626, { roughness: 0.65 });
    const clawMat = this._flatMat(0x7e22ce, { roughness: 0.7 });
    const root = new THREE.Group();
    root.position.copy(toG);

    const spectre = new THREE.Group();
    const torso = new THREE.Mesh(geos.spire, shadowMat);
    torso.scale.set(2.8, 1.95, 2.8);
    const cowl = new THREE.Mesh(geos.icosa, cloakMat);
    cowl.position.set(0, 1.48, 0.05);
    cowl.scale.set(0.95, 0.85, 0.9);
    spectre.add(torso, cowl);
    for (const s of [-0.42, 0.42]) {
      const shoulder = new THREE.Mesh(geos.coneUnit, cloakMat);
      shoulder.position.set(s * 1.4, 1.15, 0);
      shoulder.rotation.z = s > 0 ? -0.55 : 0.55;
      shoulder.scale.set(0.9, 1.15, 0.9);
      const horn = new THREE.Mesh(geos.fang, shadowMat);
      horn.position.set(s * 0.75, 1.72, 0);
      horn.rotation.z = s > 0 ? -0.4 : 0.4;
      spectre.add(shoulder, horn);
    }
    for (const s of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(geos.chevron, eyeMat);
      eye.position.set(s, 1.48, 0.36);
      eye.rotation.z = s > 0 ? -0.35 : 0.35;
      eye.scale.set(0.28, 0.18, 0.25);
      spectre.add(eye);
    }

    const claws = [];
    for (let i = -1; i <= 1; i++) {
      const cl = new THREE.Mesh(geos.swordBlade, clawMat);
      cl.position.set(i * 0.24, 0.95, 0.45);
      cl.rotation.set(0.7, 0, -0.45);
      cl.scale.set(1.2, 1.35, 1.2);
      root.add(cl);
      claws.push(cl);
    }
    root.add(spectre);

    const dur = 0.48 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        spectre.scale.set(0.85 + pop * 0.35, Math.max(0.05, pop * 1.15), 0.85 + pop * 0.35);
        spectre.rotation.y = (t - 0.5) * 0.55;
        const slashT = Math.max(0, t - 0.25) / 0.75;
        for (const cl of claws) {
          cl.position.x += (slashT - 0.5) * 0.04;
          cl.position.y = 1.15 - slashT * 0.55;
          cl.scale.setScalar(Math.max(0.01, Math.sin(slashT * Math.PI) * 1.3));
        }
      },
      [shadowMat, cloakMat, eyeMat, clawMat]
    );
    void toC;
    void animOff;
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 750) } : { handled: true };
  }

  _playDreamEater(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const cloudMat = this._flatMat(0x7e22ce, { roughness: 0.82, transparent: true, opacity: 0.75 });
    const jawMat = this._flatMat(0x4c1d95, { roughness: 0.72 });
    const fangMat = this._flatMat(0xfef3c7, { roughness: 0.5 });
    const spiritMat = this._flatMat(0xd8b4fe, { roughness: 0.65 });
    const root = new THREE.Group();

    // Dream cloud & spectral jaws at defender
    const cloudGrp = new THREE.Group();
    cloudGrp.position.copy(toC).add(new THREE.Vector3(0, 0.42, 0));
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.icosa, cloudMat);
      c.position.set((i - 1) * 0.34, (i === 1 ? 0.14 : 0), 0);
      c.scale.setScalar(0.55);
      cloudGrp.add(c);
    }
    const upperJaw = new THREE.Mesh(geos.jawPlate, jawMat);
    const lowerJaw = new THREE.Mesh(geos.jawPlate, jawMat);
    for (const x of [-0.22, 0, 0.22]) {
      const uf = new THREE.Mesh(geos.fang, fangMat);
      uf.position.set(x, -0.14, 0.15);
      uf.rotation.x = Math.PI;
      upperJaw.add(uf);
      const lf = new THREE.Mesh(geos.fang, fangMat);
      lf.position.set(x, 0.14, 0.15);
      lowerJaw.add(lf);
    }
    cloudGrp.add(upperJaw, lowerJaw);
    root.add(cloudGrp);

    // Siphoning lavender spirit octahedrons back to attacker
    const spirits = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(geos.octa, spiritMat);
      o.userData = { delay: 0.15 + i * 0.06, off: (i - (n - 1) * 0.5) * 0.22 };
      o.scale.setScalar(0.26);
      root.add(o);
      spirits.push(o);
    }

    const dur = 0.52 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        const snap = Math.abs(Math.sin(t * Math.PI * 3));
        upperJaw.position.y = 0.18 + snap * 0.22;
        lowerJaw.position.y = -0.18 - snap * 0.22;
        cloudGrp.scale.setScalar(Math.max(0.01, Math.sin(t * Math.PI) * 1.1));
        for (const o of spirits) {
          const lt = Math.min(1, Math.max(0, (t - o.userData.delay) / 0.72));
          o.position.lerpVectors(toC, fromC, lt);
          o.position.y += Math.sin(lt * Math.PI) * 0.52 + o.userData.off * 0.35;
          o.rotation.set(lt * 7, lt * 9, 0);
          o.scale.setScalar(0.28 * Math.sin(lt * Math.PI));
          o.visible = t >= o.userData.delay;
        }
      },
      [cloudMat, jawMat, fangMat, spiritMat]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }

  _playConfuseRay(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status' && phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const cols = [0xfef08a, 0xe879f9, 0x38bdf8];
    const mats = cols.map((c) => this._flatMat(c, { roughness: 0.6 }));
    const root = new THREE.Group();
    const wisps = [];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(geos.octa, mats[i]);
      core.scale.setScalar(0.32);
      const tail = new THREE.Mesh(geos.flameTongue, mats[(i + 1) % 3]);
      tail.position.y = 0.22;
      tail.scale.setScalar(0.65);
      const ribbon = new THREE.Mesh(geos.zigzag, mats[(i + 2) % 3]);
      ribbon.scale.setScalar(0.55);
      grp.userData = { a: (i / 3) * Math.PI * 2, ribbon };
      grp.add(core, tail, ribbon);
      root.add(grp);
      wisps.push(grp);
    }
    this._add(
      root,
      0.54 * durScale,
      (t) => {
        const center = fromC.clone().lerp(toC, Math.min(1, t * 1.25));
        root.position.copy(center);
        const rad = 0.72 * (1 - t * 0.68);
        for (const w of wisps) {
          const a = w.userData.a + t * 12;
          w.position.set(Math.cos(a) * rad, Math.sin(a * 2) * 0.28, Math.sin(a) * rad);
          w.rotation.y = a;
          w.userData.ribbon.rotation.z = t * 10;
        }
        if (t > 0.8) root.scale.setScalar(Math.max(0.01, (1 - t) / 0.2));
      },
      mats
    );
    void animOff;
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 18. Sludge Globs, Toxic Miasma & Spore Showers
  // ---------------------------------------------------------------------------
  _playSludge(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const isAcid = key === 'acid';
    const mat = this._flatMat(isAcid ? 0x84cc16 : 0x9333ea, { roughness: 0.58 });
    const root = new THREE.Group();
    const globs = [];
    const n = animOff ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Mesh(geos.icosa, mat);
      g.userData = { sx: ((i % 3) - 1) * 0.28, sz: (Math.floor(i / 3) - 0.5) * 0.28 };
      g.scale.setScalar(0.28);
      root.add(g);
      globs.push(g);
    }
    const dur = 0.36 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const g of globs) {
          if (phase === 'travel') {
            g.position.lerpVectors(fromC, toC, t);
            g.position.x += g.userData.sx * Math.sin(t * Math.PI);
            g.position.y += Math.sin(t * Math.PI) * 0.42;
            g.rotation.x = t * 6;
          } else {
            g.position.set(toG.x + g.userData.sx * 1.4, toG.y + 0.08, toG.z + g.userData.sz * 1.4);
            g.scale.set(0.38 * (0.6 + t * 0.6), 0.12 * (1 - t * 0.5), 0.38 * (0.6 + t * 0.6));
          }
        }
      },
      [mat]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }

  _playMiasma(phase, key, fromC, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'status' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const matA = this._flatMat(0x573980, { roughness: 0.9 });
    const matB = this._flatMat(key === 'toxic' ? 0x724a94 : 0x3e2763, { roughness: 0.9 });
    const root = new THREE.Group();
    const puffs = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? matA : matB);
      const a = (i / n) * Math.PI * 2;
      p.userData = { a, h: (i % 3) * 0.22 };
      p.scale.setScalar(0.36);
      root.add(p);
      puffs.push(p);
    }
    const dur = 0.48 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, phase === 'travel' ? t : 1);
        for (const p of puffs) {
          const a = p.userData.a + t * 3.5;
          const r = 0.35 + t * 0.55;
          p.position.set(Math.cos(a) * r, -0.2 + p.userData.h + t * 0.5, Math.sin(a) * r);
          p.rotation.y = a;
          p.scale.setScalar(0.38 * Math.sin(t * Math.PI));
        }
      },
      [matA, matB]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 800) } : { handled: true };
  }

  _playSpore(phase, key, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const colMap = {
      sleeppowder: 0x38bdf8,
      poisonpowder: 0xa855f7,
      stunspore: 0xfacc15,
      spore: 0xfef08a,
    };
    const mat = this._flatMat(colMap[key] || 0x4ade80, { roughness: 0.85 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const motes = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.octa, mat);
      const a = (i / n) * Math.PI * 2;
      m.userData = { x: Math.cos(a) * (0.28 + (i % 3) * 0.16), z: Math.sin(a) * (0.28 + (i % 3) * 0.16), y0: 0.85 + (i % 4) * 0.18 };
      m.scale.setScalar(0.16);
      root.add(m);
      motes.push(m);
    }
    this._add(
      root,
      0.56 * durScale,
      (t) => {
        for (const m of motes) {
          m.position.set(m.userData.x, m.userData.y0 - t * 1.15, m.userData.z);
          m.rotation.y = t * 6;
          m.scale.setScalar(0.16 * Math.sin(t * Math.PI));
        }
      },
      [mat]
    );
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 19. Bespoke Status & Flair Props
  // ---------------------------------------------------------------------------
  _playSwordsDance(phase, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const bladeMat = this._flatMat(0xe2e8f0, { roughness: 0.28, metalness: 0.8 });
    const hiltMat = this._flatMat(0xf59e0b, { roughness: 0.4, metalness: 0.6 });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const swords = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const sw = new THREE.Group();
      const blade = new THREE.Mesh(geos.swordBlade, bladeMat);
      const guard = new THREE.Mesh(geos.swordGuard, hiltMat);
      sw.add(blade, guard);
      sw.userData = { a: (i / n) * Math.PI * 2 };
      root.add(sw);
      swords.push(sw);
    }
    this._add(
      root,
      0.62 * durScale,
      (t) => {
        for (const sw of swords) {
          const a = sw.userData.a + t * Math.PI * 2.5;
          sw.position.set(Math.cos(a) * 0.82, 0.35 + t * 0.65, Math.sin(a) * 0.82);
          sw.rotation.y = -a;
          sw.scale.setScalar(Math.sin(t * Math.PI) * 1.1);
        }
      },
      [bladeMat, hiltMat]
    );
    void fromC;
    return { handled: true };
  }

  _playArmor(phase, key, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();

    if (key === 'withdraw') {
      const shellMat = this._flatMat(0x9b552e, { roughness: 0.74 });
      const rimMat = this._flatMat(0xfef3c7, { roughness: 0.78 });
      const root = new THREE.Group();
      root.position.copy(fromG).add(new THREE.Vector3(0, 0.35, 0));
      const dome = new THREE.Mesh(geos.shellDome, shellMat);
      dome.scale.set(1.3, 1.15, 1.4);
      const rim = new THREE.Mesh(geos.torusCoil, rimMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.scale.set(1.42, 1.52, 0.95);
      root.add(dome, rim);
      this._add(
        root,
        0.56 * durScale,
        (t) => {
          root.position.y = fromG.y + 0.35 + (1 - Math.sin(Math.min(1, t * 1.8) * Math.PI * 0.5)) * 0.75;
          root.rotation.y = t * 1.8;
          const sc = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1.0;
          root.scale.setScalar(sc);
        },
        [shellMat, rimMat]
      );
      return { handled: true };
    }

    if (key === 'acidarmor') {
      const slimeMat = this._flatMat(0xa855f7, {
        roughness: 0.26,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
      });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const coat = new THREE.Mesh(geos.shellDome, slimeMat);
      coat.scale.set(1.25, 1.55, 1.25);
      coat.position.y = -0.15;
      const drips = [];
      const n = animOff ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const d = new THREE.Mesh(geos.octa, slimeMat);
        const a = (i / n) * Math.PI * 2;
        d.userData = { a, y0: 0.45 - (i % 2) * 0.15 };
        root.add(d);
        drips.push(d);
      }
      root.add(coat);
      this._add(
        root,
        0.58 * durScale,
        (t) => {
          coat.scale.set(1.25 + Math.sin(t * 14) * 0.12, 1.65 - t * 0.45, 1.25 + Math.cos(t * 14) * 0.12);
          for (const d of drips) {
            d.position.set(Math.cos(d.userData.a) * 0.72, d.userData.y0 - t * 0.85, Math.sin(d.userData.a) * 0.72);
            d.scale.setScalar(0.22 * (1 - t * 0.4));
          }
          const fade = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
          root.scale.setScalar(fade);
        },
        [slimeMat]
      );
      return { handled: true };
    }

    if (key === 'defensecurl') {
      const coilMat = this._flatMat(0xd97706, { roughness: 0.74 });
      const innerMat = this._flatMat(0xfef3c7, { roughness: 0.78 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const coils = [];
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? coilMat : innerMat);
        c.rotation.set(i * 0.65, i * 0.85, 0);
        c.userData = { r0: 1.45 - i * 0.18 };
        root.add(c);
        coils.push(c);
      }
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          const sq = 1.15 - Math.sin(t * Math.PI * 0.6) * 0.55;
          for (let i = 0; i < coils.length; i++) {
            coils[i].rotation.x += 0.18;
            coils[i].rotation.y -= 0.14;
            coils[i].scale.setScalar(coils[i].userData.r0 * sq * (t > 0.8 ? Math.max(0.01, (1 - t) / 0.2) : 1));
          }
        },
        [coilMat, innerMat]
      );
      return { handled: true };
    }

    if (key === 'barrier') {
      const wallMat = this._flatMat(0xec4899, {
        roughness: 0.3,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      });
      const trimMat = this._flatMat(0x38bdf8, { roughness: 0.35 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const panels = [];
      for (let i = -1; i <= 1; i++) {
        const p = new THREE.Mesh(geos.shieldPlate, wallMat);
        const rim = new THREE.Mesh(geos.ringHex, trimMat);
        p.rotation.x = Math.PI * 0.5;
        p.position.set(i * 0.66, 0, Math.abs(i) * -0.18 + 0.58);
        p.rotation.z = i * 0.34;
        rim.rotation.x = Math.PI * 0.5;
        rim.scale.setScalar(0.65);
        p.add(rim);
        root.add(p);
        panels.push(p);
      }
      this._add(
        root,
        0.56 * durScale,
        (t) => {
          const s = Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5) * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1);
          for (const p of panels) {
            p.scale.set(1.1 * s, 1.0, 1.25 * s);
          }
        },
        [wallMat, trimMat]
      );
      return { handled: true };
    }

    // harden: metallic silver polygonal plates snapping inward onto attacker
    const steelMat = this._flatMat(0xcbd5e1, { roughness: 0.38, metalness: 0.65 });
    const darkMat = this._flatMat(0x64748b, { roughness: 0.45, metalness: 0.6 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const plates = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.shieldPlate, i % 2 === 0 ? steelMat : darkMat);
      const a = (i / 6) * Math.PI * 2;
      p.userData = { a };
      p.rotation.z = Math.PI * 0.5;
      p.rotation.y = -a;
      root.add(p);
      plates.push(p);
    }
    this._add(
      root,
      0.52 * durScale,
      (t) => {
        const rad = 1.05 - Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * 0.45;
        const sc = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
        for (const p of plates) {
          p.position.set(Math.cos(p.userData.a) * rad, 0, Math.sin(p.userData.a) * rad);
          p.scale.setScalar(sc);
        }
      },
      [steelMat, darkMat]
    );
    return { handled: true };
  }

  _playSing(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const cols = [0xf472b6, 0x38bdf8, 0xfef08a];
    const mats = cols.map((c) => this._flatMat(c, { roughness: 0.68 }));
    const ribbonMat = this._flatMat(0xfde047, { roughness: 0.65 });
    const root = new THREE.Group();
    const noteGeos = [geos.note, geos.doubleNote, geos.octa];
    const notes = [];
    const n = animOff ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const nt = new THREE.Mesh(noteGeos[i % 3], mats[i % mats.length]);
      nt.userData = { delay: i * 0.06, bob: i * 1.35, isDiamond: i % 3 === 2 };
      nt.scale.setScalar(i % 3 === 2 ? 0.26 : 0.95);
      root.add(nt);
      notes.push(nt);
    }
    const beads = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const b = new THREE.Mesh(geos.chevron, ribbonMat);
      b.userData = { frac: i / (animOff ? 3 : 6) };
      b.scale.setScalar(0.32);
      root.add(b);
      beads.push(b);
    }
    this._add(
      root,
      0.64 * durScale,
      (t) => {
        for (const nt of notes) {
          const lt = Math.min(1, Math.max(0, (t - nt.userData.delay) / 0.76));
          nt.position.lerpVectors(fromC, toC, lt);
          nt.position.y += 0.28 + Math.sin(lt * 8 + nt.userData.bob) * 0.26;
          nt.rotation.z = Math.sin(lt * 10) * 0.34;
          if (nt.userData.isDiamond) nt.rotation.y = lt * 8;
          nt.visible = t >= nt.userData.delay;
        }
        for (const b of beads) {
          const lt = Math.min(1, Math.max(0, t * 1.2 - b.userData.frac * 0.25));
          b.position.lerpVectors(fromC, toC, lt);
          b.position.y += 0.2 + Math.sin(lt * 8) * 0.2;
          b.scale.setScalar(0.32 * Math.sin(lt * Math.PI));
        }
      },
      [...mats, ribbonMat]
    );
    return { handled: true };
  }

  _playSoundWave(phase, key, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    if (key === 'screech') {
      const redMat = this._flatMat(0xf43f5e, { roughness: 0.68 });
      const yelMat = this._flatMat(0xfef08a, { roughness: 0.68 });
      const root = new THREE.Group();
      const shards = [];
      const n = animOff ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const s = new THREE.Mesh(geos.zigzag, i % 2 === 0 ? redMat : yelMat);
        s.userData = { delay: (i % 3) * 0.08, yOff: (i % 2 === 0 ? 1 : -1) * 0.18, xOff: ((i % 3) - 1) * 0.22 };
        this._faceDir(s, dir);
        root.add(s);
        shards.push(s);
      }
      this._add(
        root,
        0.48 * durScale,
        (t) => {
          for (const s of shards) {
            const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.76));
            s.position.lerpVectors(fromC, toC, lt);
            s.position.x += s.userData.xOff * Math.sin(lt * 16);
            s.position.y += s.userData.yOff * Math.cos(lt * 18);
            s.rotation.z = Math.sin(lt * 20) * 0.45;
            s.scale.setScalar((0.55 + lt * 0.65) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
            s.visible = t >= s.userData.delay;
          }
        },
        [redMat, yelMat]
      );
      return { handled: true };
    }

    if (key === 'supersonic') {
      const cyanMat = this._flatMat(0x38bdf8, { roughness: 0.55, side: THREE.DoubleSide });
      const whiteMat = this._flatMat(0xe0f2fe, { roughness: 0.55, side: THREE.DoubleSide });
      const root = new THREE.Group();
      const rings = [];
      for (let i = 0; i < 4; i++) {
        const r = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? cyanMat : whiteMat);
        r.userData = { delay: i * 0.08 };
        this._faceDir(r, dir);
        root.add(r);
        rings.push(r);
      }
      this._add(
        root,
        0.5 * durScale,
        (t) => {
          for (const r of rings) {
            const lt = Math.min(1, Math.max(0, (t - r.userData.delay) / 0.76));
            r.position.lerpVectors(fromC, toC, lt);
            r.scale.setScalar((0.3 + lt * 1.1) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
            r.visible = t >= r.userData.delay;
          }
        },
        [cyanMat, whiteMat]
      );
      return { handled: true };
    }

    if (key === 'roar') {
      const redMat = this._flatMat(0xdc2626, { roughness: 0.68, transparent: true, opacity: 0.76, side: THREE.DoubleSide });
      const goldMat = this._flatMat(0xfbbf24, { roughness: 0.65, side: THREE.DoubleSide });
      const root = new THREE.Group();
      const cones = [];
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Mesh(geos.tornadoRing, i % 2 === 0 ? redMat : goldMat);
        c.userData = { delay: i * 0.09 };
        this._faceDir(c, dir);
        c.rotateX(-Math.PI * 0.5);
        root.add(c);
        cones.push(c);
      }
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          for (const c of cones) {
            const lt = Math.min(1, Math.max(0, (t - c.userData.delay) / 0.78));
            c.position.lerpVectors(fromC, toC, lt * 0.88);
            const sc = (0.55 + lt * 1.65) * (lt > 0.78 ? Math.max(0.01, (1 - lt) / 0.22) : 1);
            c.scale.set(sc, sc * 1.2, sc);
            c.visible = t >= c.userData.delay;
          }
        },
        [redMat, goldMat]
      );
      this.ctrl._shake?.(animOff ? 0.05 : 0.16, 0.24 * durScale);
      return { handled: true };
    }

    // growl: warm orange-cream rhythmic sound-arc ripples
    const orgMat = this._flatMat(0xf97316, { roughness: 0.72, side: THREE.DoubleSide });
    const crmMat = this._flatMat(0xfef3c7, { roughness: 0.75, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const arcs = [];
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Mesh(geos.crescent, i % 2 === 0 ? orgMat : crmMat);
      a.userData = { delay: i * 0.1 };
      this._faceDir(a, dir);
      root.add(a);
      arcs.push(a);
    }
    this._add(
      root,
      0.48 * durScale,
      (t) => {
        for (const a of arcs) {
          const lt = Math.min(1, Math.max(0, (t - a.userData.delay) / 0.75));
          a.position.lerpVectors(fromC, toC, lt);
          a.scale.setScalar((0.45 + lt * 0.95) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
          a.visible = t >= a.userData.delay;
        }
      },
      [orgMat, crmMat]
    );
    return { handled: true };
  }

  _playGlare(phase, key, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const isGlare = key === 'glare';
    const eyeMat = this._flatMat(isGlare ? 0xfacc15 : 0xef4444, { roughness: 0.58 });
    const browMat = this._flatMat(0x1e293b, { roughness: 0.85 });
    const beamMat = this._flatMat(isGlare ? 0xfef08a : 0xf97316, { roughness: 0.62 });
    const root = new THREE.Group();
    const delta = toC.clone().sub(fromC);
    const dist = Math.max(0.5, delta.length());
    const dir = delta.clone().normalize();
    const eyesAnchor = fromC.clone().addScaledVector(dir, 0.55).add(new THREE.Vector3(0, 0.28, 0));

    const eyePair = new THREE.Group();
    eyePair.position.copy(eyesAnchor);
    this._faceDir(eyePair, dir);
    const beams = [];
    for (const s of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(geos.octa, eyeMat);
      eye.position.x = s;
      eye.rotation.z = s > 0 ? 0.28 : -0.28;
      eye.scale.set(0.34, 0.16, 0.14);
      const pupil = new THREE.Mesh(geos.box, browMat);
      pupil.position.set(s, 0, 0.08);
      pupil.scale.set(0.05, 0.18, 0.08);
      const brow = new THREE.Mesh(geos.chevron, browMat);
      brow.position.set(s, 0.12, 0.05);
      brow.rotation.z = s > 0 ? -0.45 : 0.45;
      brow.scale.set(0.45, 0.25, 0.4);
      eyePair.add(eye, pupil, brow);

      const beam = new THREE.Mesh(geos.zigzag, beamMat);
      beam.userData = { s };
      this._faceDir(beam, dir);
      beam.rotateY(Math.PI * 0.5);
      root.add(beam);
      beams.push(beam);
    }
    root.add(eyePair);

    this._add(
      root,
      0.46 * durScale,
      (t) => {
        const sc = Math.sin(t * Math.PI) * 1.3;
        eyePair.scale.setScalar(Math.max(0.01, sc));
        const beamP = Math.max(0, Math.min(1, (t - 0.12) / 0.65));
        for (const b of beams) {
          b.position.lerpVectors(eyesAnchor, toC, beamP * 0.65);
          b.position.x += b.userData.s * 0.5;
          b.scale.set(dist * 0.32 * Math.sin(beamP * Math.PI), 0.5, 0.5);
        }
      },
      [eyeMat, browMat, beamMat]
    );
    void animOff;
    return { handled: true };
  }

  _playStringShot(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const silkMat = this._flatMat(0xf8fafc, { roughness: 0.78 });
    const webMat = this._flatMat(0xe2e8f0, { roughness: 0.8, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    // 5 flying silk threads from attacker
    const threads = [];
    const tCount = animOff ? 3 : 5;
    for (let i = 0; i < tCount; i++) {
      const th = new THREE.Mesh(geos.cyl, silkMat);
      th.userData = { sx: (i - (tCount - 1) * 0.5) * 0.24 };
      this._faceDir(th, dir);
      th.rotateX(Math.PI * 0.5);
      root.add(th);
      threads.push(th);
    }

    // 3D geometric spiderweb cocoon around defender
    const cocoon = new THREE.Group();
    cocoon.position.copy(toC);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(geos.ringHex, webMat);
      r.position.y = -0.25 + i * 0.28;
      r.rotation.x = Math.PI * 0.5 + (i - 1) * 0.22;
      r.scale.setScalar(0.88 - Math.abs(i - 1) * 0.14);
      cocoon.add(r);
      rings.push(r);
    }
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(geos.cyl, silkMat);
      const a = (i / 4) * Math.PI * 2;
      bar.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
      bar.scale.set(0.32, 1.05, 0.32);
      cocoon.add(bar);
    }
    root.add(cocoon);

    this._add(
      root,
      0.52 * durScale,
      (t) => {
        const flyT = Math.min(1, t * 1.8);
        for (const th of threads) {
          th.position.lerpVectors(fromC, toC, flyT);
          th.position.x += th.userData.sx * Math.sin(flyT * Math.PI);
          th.scale.set(0.35, 1.1 * Math.sin(flyT * Math.PI), 0.35);
        }
        const webT = Math.max(0, t - 0.22) / 0.78;
        cocoon.rotation.y = webT * 4;
        cocoon.scale.setScalar(Math.max(0.01, Math.sin(webT * Math.PI) * 1.12));
      },
      [silkMat, webMat]
    );
    return { handled: true };
  }

  _playSandAttack(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const sandMat = this._flatMat(0xd97706, { roughness: 0.92, side: THREE.DoubleSide });
    const paleMat = this._flatMat(0xfde68a, { roughness: 0.88, side: THREE.DoubleSide });
    const gravelMat = this._flatMat(0x92400e, { roughness: 0.94 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    const wedges = [];
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(geos.crescent, i % 2 === 0 ? sandMat : paleMat);
      w.userData = { delay: i * 0.06, yOff: (i - 1) * 0.16 };
      this._faceDir(w, dir);
      w.rotateX(Math.PI * 0.5);
      root.add(w);
      wedges.push(w);
    }
    const grains = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Mesh(i % 2 === 0 ? geos.octa : geos.coneUnit, i % 3 === 0 ? gravelMat : sandMat);
      g.userData = { sx: ((i % 4) - 1.5) * 0.28, sy: (Math.floor(i / 4) - 1) * 0.18 };
      g.scale.setScalar(i % 2 === 0 ? 0.18 : 0.35);
      root.add(g);
      grains.push(g);
    }
    this._add(
      root,
      0.46 * durScale,
      (t) => {
        for (const w of wedges) {
          const lt = Math.min(1, Math.max(0, (t - w.userData.delay) / 0.78));
          w.position.lerpVectors(fromC, toC, lt);
          w.position.y += w.userData.yOff;
          w.scale.setScalar((0.55 + lt * 0.85) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
          w.visible = t >= w.userData.delay;
        }
        for (const g of grains) {
          g.position.lerpVectors(fromC, toC, t);
          g.position.x += g.userData.sx * t * 1.45;
          g.position.y += g.userData.sy * t + Math.sin(t * Math.PI) * 0.28;
          g.rotation.set(t * 9, t * 8, t * 6);
        }
      },
      [sandMat, paleMat, gravelMat]
    );
    return { handled: true };
  }

  _playSmokeScreen(phase, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const darkMat = this._flatMat(0x334155, { roughness: 0.94 });
    const ashMat = this._flatMat(0x64748b, { roughness: 0.92 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const puffs = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? darkMat : ashMat);
      const a = (i / n) * Math.PI * 2;
      p.userData = { a, rad: i < 3 ? 0.22 : 0.65, yOff: (i % 3) * 0.26 - 0.15, sc: i < 3 ? 0.62 : 0.48 };
      root.add(p);
      puffs.push(p);
    }
    this._add(
      root,
      0.56 * durScale,
      (t) => {
        for (const p of puffs) {
          const a = p.userData.a + t * 2.2;
          p.position.set(Math.cos(a) * p.userData.rad * (0.3 + t), p.userData.yOff + t * 0.42, Math.sin(a) * p.userData.rad * (0.3 + t));
          p.rotation.set(t * 3, a, 0);
          p.scale.setScalar(p.userData.sc * Math.sin(t * Math.PI));
        }
      },
      [darkMat, ashMat]
    );
    return { handled: true };
  }

  _playDoubleTeam(phase, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const ghostMat = this._flatMat(0x7dd3fc, {
      roughness: 0.65,
      transparent: true,
      opacity: 0.68,
      dynamicOpacity: true,
    });
    const whiteMat = this._flatMat(0xf8fafc, {
      roughness: 0.65,
      transparent: true,
      opacity: 0.72,
      dynamicOpacity: true,
    });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const clones = [];
    const n = animOff ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(geos.spire, i % 2 === 0 ? ghostMat : whiteMat);
      body.position.y = -0.35;
      body.scale.set(1.25, 0.85, 1.25);
      const head = new THREE.Mesh(geos.octa, i % 2 === 0 ? whiteMat : ghostMat);
      head.position.y = 0.45;
      head.scale.setScalar(0.45);
      grp.add(body, head);
      grp.userData = { a: (i / n) * Math.PI * 2 };
      root.add(grp);
      clones.push(grp);
    }
    this._add(
      root,
      0.5 * durScale,
      (t) => {
        const rad = Math.sin(t * Math.PI) * 0.95;
        for (const c of clones) {
          const a = c.userData.a + t * 14;
          c.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
          c.rotation.y = -a;
        }
        ghostMat.opacity = 0.68 * (1 - t * 0.85);
        whiteMat.opacity = 0.72 * (1 - t * 0.85);
      },
      [ghostMat, whiteMat]
    );
    void fromG;
    return { handled: true };
  }

  _playSplash(phase, fromG, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const waterMat = this._flatMat(0x38bdf8, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const drops = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(geos.octa, waterMat);
      const a = (i / n) * Math.PI * 2;
      d.userData = { dx: Math.cos(a) * 0.72, dz: Math.sin(a) * 0.72 };
      root.add(d);
      drops.push(d);
    }
    this._add(
      root,
      0.46 * durScale,
      (t) => {
        for (const d of drops) {
          d.position.set(d.userData.dx * t, Math.sin(t * Math.PI) * 0.62, d.userData.dz * t);
          d.scale.setScalar(0.22 * (1 - t * 0.6));
        }
      },
      [waterMat]
    );
    return { handled: true };
  }

  _playConstrict(phase, key, toG, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 70 : 190 };
    if (phase !== 'impact') return null;
    const geos = this._ensureGeos();

    if (key === 'wrap') {
      const tanMat = this._flatMat(0xeadcc5, { roughness: 0.85 });
      const stripeMat = this._flatMat(0xc8a97e, { roughness: 0.85 });
      const root = new THREE.Group();
      root.position.copy(toG);
      const coils = [];
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? tanMat : stripeMat);
        c.position.y = 0.22 + i * 0.24;
        c.rotation.set(Math.PI * 0.5 + (i % 2 === 0 ? 0.16 : -0.16), 0, 0);
        c.scale.setScalar(1.05 - i * 0.08);
        root.add(c);
        coils.push(c);
      }
      this._add(
        root,
        0.48 * durScale,
        (t) => {
          const sq = 0.98 - 0.34 * Math.sin(t * Math.PI);
          for (let i = 0; i < coils.length; i++) {
            coils[i].scale.setScalar((1.05 - i * 0.08) * sq * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1));
            coils[i].rotation.z = t * 6 * (i % 2 === 0 ? 1 : -1);
          }
        },
        [tanMat, stripeMat]
      );
      return { handled: true };
    }

    if (key === 'bind') {
      const ironMat = this._flatMat(0x64748b, { roughness: 0.65, metalness: 0.35 });
      const rockMat = this._flatMat(0x92400e, { roughness: 0.88 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const upper = new THREE.Mesh(geos.torusCoil, ironMat);
      const lower = new THREE.Mesh(geos.torusCoil, rockMat);
      upper.rotation.x = Math.PI * 0.5;
      lower.rotation.x = Math.PI * 0.5;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const stud = new THREE.Mesh(geos.octa, rockMat);
        stud.position.set(Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0);
        stud.scale.setScalar(0.18);
        upper.add(stud);
      }
      root.add(upper, lower);
      this._add(
        root,
        0.44 * durScale,
        (t) => {
          const clamp = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
          const sc = (1.15 - clamp * 0.32) * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1);
          upper.position.y = 0.45 - clamp * 0.24;
          lower.position.y = -0.45 + clamp * 0.24;
          upper.scale.setScalar(sc);
          lower.scale.setScalar(sc);
          root.rotation.y = t * 2.5;
        },
        [ironMat, rockMat]
      );
      return { handled: true };
    }

    // constrict: writhing indigo-pink tentacle coils + curling tentacle tips
    const indigoMat = this._flatMat(0x6366f1, { roughness: 0.72 });
    const pinkMat = this._flatMat(0xf472b6, { roughness: 0.72 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const coils = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? indigoMat : pinkMat);
      c.position.y = 0.26 + i * 0.32;
      c.rotation.x = Math.PI * 0.5;
      const tip = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? pinkMat : indigoMat);
      tip.position.set(0.62, 0, 0);
      tip.rotation.z = -0.45;
      tip.scale.set(0.45, 0.55, 0.45);
      c.add(tip);
      root.add(c);
      coils.push(c);
    }
    this._add(
      root,
      0.46 * durScale,
      (t) => {
        const sq = 0.94 - 0.3 * Math.sin(t * Math.PI);
        for (let i = 0; i < coils.length; i++) {
          coils[i].scale.setScalar(sq * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1));
          coils[i].rotation.z = t * (i % 2 === 0 ? 7 : -7);
          coils[i].rotation.y = Math.sin(t * 10 + i) * 0.24;
        }
      },
      [indigoMat, pinkMat]
    );
    return { handled: true };
  }

  _playQuickAttack(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const mat = this._flatMat(0xf8fafc, { roughness: 0.65 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC).normalize();
    const chevrons = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.crescent, mat);
      c.position.copy(fromC.clone().lerp(toC, 0.25 + i * 0.25));
      this._faceDir(c, dir);
      c.rotateX(Math.PI * 0.5);
      c.scale.setScalar(0.58);
      root.add(c);
      chevrons.push(c);
    }
    const dur = 0.18 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const c of chevrons) c.scale.setScalar(0.58 * Math.sin(t * Math.PI));
      },
      [mat]
    );
    void animOff;
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  // ---------------------------------------------------------------------------
  // 20. Star, Needle & Tri-Element Volleys
  // ---------------------------------------------------------------------------
  _playSwift(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const starMat = this._flatMat(0xfacc15, { roughness: 0.45 });
    const paleMat = this._flatMat(0xfef9c3, { roughness: 0.5 });
    const root = new THREE.Group();
    const stars = [];
    const dust = [];
    const n = animOff ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const st = new THREE.Mesh(geos.star, i % 3 === 0 ? paleMat : starMat);
      st.userData = {
        delay: i * 0.032,
        spread: Math.sin((i / Math.max(1, n - 1)) * Math.PI * 2) * 0.42,
        arcH: 0.25 + (i % 3) * 0.14,
      };
      st.scale.setScalar(0.68);
      root.add(st);
      stars.push(st);

      const mote = new THREE.Mesh(geos.chevron, i % 2 === 0 ? starMat : paleMat);
      mote.userData = { delay: i * 0.032 + 0.04, spread: st.userData.spread * 0.8 };
      mote.scale.setScalar(0.32);
      root.add(mote);
      dust.push(mote);
    }
    const dur = 0.38 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const st of stars) {
          const lt = Math.min(1, Math.max(0, (t - st.userData.delay) / 0.72));
          st.position.lerpVectors(fromC, toC, lt);
          st.position.x += st.userData.spread * Math.sin(lt * Math.PI);
          st.position.y += Math.sin(lt * Math.PI) * st.userData.arcH;
          st.rotation.set(lt * 6, lt * 4, lt * 12);
          st.visible = t >= st.userData.delay;
        }
        for (const m of dust) {
          const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.7));
          m.position.lerpVectors(fromC, toC, lt);
          m.position.x += m.userData.spread * Math.sin(lt * Math.PI);
          m.position.y += Math.sin(lt * Math.PI) * 0.22;
          m.scale.setScalar(0.34 * Math.sin(lt * Math.PI));
          m.visible = t >= m.userData.delay;
        }
      },
      [starMat, paleMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playNeedle(phase, key, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const colMap = {
      pinmissile: 0xf8fafc,
      twineedle: 0xa3e635,
      spikecannon: 0xcbd5e1,
      poisonsting: 0xa855f7,
    };
    const mat = this._flatMat(colMap[key] || 0xf8fafc, { roughness: 0.52 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC).normalize();
    const needles = [];
    const n = key === 'twineedle' ? 2 : key === 'poisonsting' ? 1 : (animOff ? 3 : 6);
    for (let i = 0; i < n; i++) {
      const nd = new THREE.Mesh(geos.needle, mat);
      nd.userData = { delay: i * 0.04, sx: ((i % 3) - 1) * 0.16, sy: (Math.floor(i / 3) - 0.5) * 0.16 };
      this._faceDir(nd, dir);
      root.add(nd);
      needles.push(nd);
    }
    const dur = 0.28 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const nd of needles) {
          const lt = Math.min(1, Math.max(0, (t - nd.userData.delay) / 0.78));
          nd.position.lerpVectors(fromC, toC, lt);
          nd.position.x += nd.userData.sx;
          nd.position.y += nd.userData.sy;
          nd.visible = t >= nd.userData.delay;
        }
      },
      [mat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playBomb(phase, key, fromC, toG, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    const isEgg = key === 'eggbomb';

    if (phase === 'travel') {
      const bodyMat = this._flatMat(isEgg ? 0xfef3c7 : 0x65a30d, { roughness: 0.72 });
      const accMat = this._flatMat(isEgg ? 0x92400e : 0x15803d, { roughness: 0.8 });
      const root = new THREE.Group();
      const bombs = [];
      const n = isEgg ? 1 : (animOff ? 3 : 5);
      for (let i = 0; i < n; i++) {
        const grp = new THREE.Group();
        if (isEgg) {
          const shell = new THREE.Mesh(geos.eggGeo, bodyMat);
          shell.scale.set(1.05, 1.38, 1.05);
          grp.add(shell);
          for (const [sx, sy, sz] of [[0.18, 0.12, 0.18], [-0.16, -0.05, 0.18], [0.05, 0.22, -0.18]]) {
            const spot = new THREE.Mesh(geos.octa, accMat);
            spot.position.set(sx, sy, sz);
            spot.scale.setScalar(0.11);
            grp.add(spot);
          }
        } else {
          const seed = new THREE.Mesh(geos.icosa, bodyMat);
          seed.scale.set(0.45, 0.56, 0.45);
          const cap = new THREE.Mesh(geos.leaf, accMat);
          cap.position.y = 0.24;
          cap.rotation.x = Math.PI * 0.4;
          grp.add(seed, cap);
        }
        grp.userData = { delay: i * 0.055, spread: (i - (n - 1) * 0.5) * 0.18 };
        root.add(grp);
        bombs.push(grp);
      }
      const dur = (isEgg ? 0.38 : 0.42) * durScale;
      this._add(
        root,
        dur,
        (t) => {
          for (const b of bombs) {
            const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.76));
            b.position.lerpVectors(fromC, toC, lt);
            b.position.x += b.userData.spread * Math.sin(lt * Math.PI);
            b.position.y += Math.sin(lt * Math.PI) * (isEgg ? 1.05 : 0.72);
            b.rotation.set(lt * 9, lt * 5, lt * 6);
            b.visible = t >= b.userData.delay;
          }
        },
        [bodyMat, accMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }

    if (phase === 'impact') {
      const shellMat = this._flatMat(isEgg ? 0xfef3c7 : 0x84cc16, { roughness: 0.75 });
      const coreMat = this._flatMat(isEgg ? 0xfacc15 : 0xf97316, { roughness: 0.65 });
      const root = new THREE.Group();
      root.position.copy(isEgg ? toC : toG.clone().add(new THREE.Vector3(0, 0.45, 0)));
      const shards = [];
      const n = animOff ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const s = new THREE.Mesh(i % 2 === 0 ? geos.icosa : geos.octa, i % 3 === 0 ? coreMat : shellMat);
        const a = (i / n) * Math.PI * 2;
        s.userData = { a, up: 0.35 + (i % 3) * 0.2 };
        root.add(s);
        shards.push(s);
      }
      this._add(
        root,
        0.38 * durScale,
        (t) => {
          for (const s of shards) {
            const r = 0.2 + t * 0.95;
            s.position.set(Math.cos(s.userData.a) * r, Math.sin(t * Math.PI) * s.userData.up, Math.sin(s.userData.a) * r);
            s.rotation.set(t * 9, s.userData.a, t * 6);
            s.scale.setScalar(0.28 * (1 - t * 0.7));
          }
        },
        [shellMat, coreMat]
      );
      this.ctrl._shake?.(animOff ? 0.05 : 0.16, 0.22 * durScale);
      return { handled: true };
    }
    return null;
  }

  _playTriAttack(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const fireMat = this._flatMat(0xcc4622, { roughness: 0.85 });
    const iceMat = this._flatMat(0x22d3ee, { roughness: 0.35 });
    const elecMat = this._flatMat(0xeab308, { roughness: 0.7 });

    const root = new THREE.Group();
    const elems = [
      new THREE.Mesh(geos.coneUnit, fireMat),
      new THREE.Mesh(geos.spire, iceMat),
      new THREE.Mesh(geos.bolt, elecMat),
    ];
    elems.forEach((e, idx) => {
      e.userData = { a: (idx / 3) * Math.PI * 2 };
      e.scale.setScalar(0.55);
      root.add(e);
    });
    const dur = 0.36 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        for (const e of elems) {
          const a = e.userData.a + t * 12;
          const r = 0.34 * (1 - t * 0.5);
          e.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
          e.rotation.z = a;
        }
      },
      [fireMat, iceMat, elecMat]
    );
    void animOff;
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  // ---------------------------------------------------------------------------
  // 21. Claw Swipes, Sword Cuts & Palm Chops/Slaps
  // ---------------------------------------------------------------------------
  _playClawSlash(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 70 : 190 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const isCut = key === 'cut';
    const isSlash = key === 'slash';
    const mainMat = this._flatMat(isCut ? 0xe2e8f0 : isSlash ? 0xf8fafc : 0xf1f5f9, {
      roughness: isCut ? 0.3 : 0.45,
      metalness: isCut ? 0.72 : 0.2,
    });
    const edgeMat = this._flatMat(isSlash ? 0xef4444 : 0x94a3b8, { roughness: 0.5 });

    const root = new THREE.Group();
    root.position.copy(toC);
    const dir = toC.clone().sub(fromC).normalize();
    this._faceDir(root, dir);

    const blades = [];
    const count = key === 'furyswipes' ? (animOff ? 2 : 4) : isCut ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geos.crescent, i === 0 && isSlash ? edgeMat : mainMat);
      if (isCut) {
        m.rotation.z = i === 0 ? 0.08 : -0.18;
        m.rotation.x = Math.PI * 0.45;
      } else if (key === 'furyswipes') {
        m.rotation.z = (i % 2 === 0 ? 0.65 : -0.65) + (i - 1.5) * 0.14;
        m.position.set((i - 1.5) * 0.14, (i % 2 === 0 ? 0.12 : -0.12), 0.15);
      } else {
        m.rotation.z = 0.62;
        m.position.set((i - 1) * 0.18, (i - 1) * -0.1, 0.16);
      }
      m.userData = { delay: key === 'furyswipes' ? i * 0.12 : i * 0.04 };
      m.scale.setScalar(isSlash ? 1.18 : 0.92);
      root.add(m);
      blades.push(m);
    }

    this._add(
      root,
      (key === 'furyswipes' ? 0.44 : 0.34) * durScale,
      (t) => {
        for (const b of blades) {
          const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.65));
          b.visible = t >= b.userData.delay;
          const sc = (0.55 + lt * 0.72) * (lt > 0.7 ? Math.max(0.01, (1 - lt) / 0.3) : 1);
          b.scale.setScalar(sc * (isSlash ? 1.18 : 0.94));
        }
      },
      [mainMat, edgeMat]
    );
    this.ctrl._shake?.(animOff ? 0.06 : isSlash ? 0.22 : 0.16, 0.22 * durScale);
    return { handled: true };
  }

  _playChopSlap(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 70 : 190 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const isChop = key === 'karatechop';
    const isSlap = key === 'doubleslap';
    const mat = this._flatMat(isChop ? 0xf97316 : 0xfef3c7, { roughness: 0.62 });
    const ringMat = this._flatMat(isChop ? 0xfef08a : 0xfbbf24, { roughness: 0.72, side: THREE.DoubleSide });

    const root = new THREE.Group();
    root.position.copy(toC);
    const dir = toC.clone().sub(fromC).normalize();
    this._faceDir(root, dir);

    const paddle = new THREE.Mesh(geos.box, mat);
    paddle.scale.set(isChop ? 0.16 : 0.52, isChop ? 0.68 : 0.44, 0.22);
    const ring = new THREE.Mesh(geos.ringHex, ringMat);
    ring.scale.setScalar(0.8);
    root.add(paddle, ring);

    this._add(
      root,
      0.34 * durScale,
      (t) => {
        if (isSlap) {
          paddle.position.x = Math.sin(t * Math.PI * 3) * 0.42;
          paddle.rotation.y = Math.cos(t * Math.PI * 3) * 0.5;
        } else {
          paddle.position.y = (1 - Math.min(1, t / 0.35)) * 0.85;
          paddle.rotation.x = -0.6 + Math.min(1, t / 0.35) * 1.1;
        }
        ring.scale.setScalar(0.4 + t * 1.1);
        const fade = t > 0.74 ? Math.max(0.01, (1 - t) / 0.26) : 1;
        root.scale.setScalar(fade);
      },
      [mat, ringMat]
    );
    this.ctrl._shake?.(animOff ? 0.05 : 0.18, 0.22 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 22. Kinetic Tackles, Slams, Rage, Counter, Bide, Submission & Struggle
  // ---------------------------------------------------------------------------
  _playKineticBash(phase, key, fromC, toG, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    if (phase === 'charge' && key === 'bide') {
      const armorMat = this._flatMat(0x64748b, { roughness: 0.5, metalness: 0.45, transparent: true, opacity: 0.76 });
      const shardMat = this._flatMat(0xdc2626, { roughness: 0.65 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const prism = new THREE.Mesh(geos.icosa, armorMat);
      const ring = new THREE.Mesh(geos.ringHex, shardMat);
      ring.rotation.x = Math.PI * 0.5;
      root.add(prism, ring);
      const shards = [];
      for (let i = 0; i < (animOff ? 3 : 6); i++) {
        const s = new THREE.Mesh(geos.coneUnit, shardMat);
        const a = (i / (animOff ? 3 : 6)) * Math.PI * 2;
        s.userData = { a };
        s.scale.set(0.35, 0.45, 0.35);
        root.add(s);
        shards.push(s);
      }
      this._add(
        root,
        0.55 * durScale,
        (t) => {
          prism.rotation.y = t * 5;
          prism.scale.setScalar(0.95 + Math.sin(t * Math.PI * 4) * 0.2);
          ring.scale.setScalar(0.75 + Math.sin(t * Math.PI * 3) * 0.25);
          for (const s of shards) {
            const r = Math.max(0.12, (1 - t) * 1.15);
            s.position.set(Math.cos(s.userData.a + t * 5) * r, Math.sin(t * 8 + s.userData.a) * 0.22, Math.sin(s.userData.a + t * 5) * r);
            s.lookAt(root.position);
          }
        },
        [armorMat, shardMat]
      );
      return { handled: true };
    }
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 75 : 210 };
    if (phase !== 'impact') return null;

    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    if (key === 'strength') {
      const rockMat = this._flatMat(0x78716c, { roughness: 0.92 });
      const dustMat = this._flatMat(0xd6d3d1, { roughness: 0.9, transparent: true, opacity: 0.78 });
      const root = new THREE.Group();
      root.position.copy(toG);
      const boulder = new THREE.Mesh(geos.fistSlab, rockMat);
      boulder.scale.set(1.85, 1.55, 1.7);
      const shards = [];
      const n = animOff ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const s = new THREE.Mesh(geos.octa, i % 2 === 0 ? rockMat : dustMat);
        const a = (i / n) * Math.PI * 2;
        s.userData = { a };
        root.add(s);
        shards.push(s);
      }
      root.add(boulder);
      this._add(
        root,
        0.46 * durScale,
        (t) => {
          const drop = t < 0.35 ? 1.5 * (1 - t / 0.35) : 0;
          const bounce = t >= 0.35 ? Math.abs(Math.sin((t - 0.35) * Math.PI * 1.5)) * 0.25 : 0;
          boulder.position.y = 0.52 + drop + bounce;
          boulder.rotation.set(t * 2.4, t * 3.1, 0);
          boulder.scale.setScalar((t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1) * 1.65);
          for (const s of shards) {
            const st = Math.max(0, t - 0.28) / 0.72;
            const r = 0.35 + st * 0.95;
            s.position.set(Math.cos(s.userData.a) * r, 0.1 + Math.sin(st * Math.PI) * 0.45, Math.sin(s.userData.a) * r);
            s.scale.setScalar(0.28 * Math.max(0.01, 1 - st * 0.75));
          }
        },
        [rockMat, dustMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.26, 0.28 * durScale);
      return { handled: true };
    }

    if (key === 'submission') {
      const cloudMat = this._flatMat(0xd6d3d1, { roughness: 0.88, transparent: true, opacity: 0.8 });
      const starMat = this._flatMat(0xfacc15, { roughness: 0.62 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const ring = new THREE.Mesh(geos.torusCoil, cloudMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.scale.setScalar(1.35);
      const stars = [];
      const n = animOff ? 3 : 5;
      for (let i = 0; i < n; i++) {
        const s = new THREE.Mesh(geos.star, starMat);
        s.userData = { a: (i / n) * Math.PI * 2 };
        root.add(s);
        stars.push(s);
      }
      root.add(ring);
      this._add(
        root,
        0.44 * durScale,
        (t) => {
          ring.rotation.z = t * 14;
          ring.scale.setScalar((1.15 + Math.sin(t * Math.PI) * 0.45) * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1));
          for (const s of stars) {
            const a = s.userData.a + t * 12;
            s.position.set(Math.cos(a) * 0.85, Math.sin(t * 14 + a) * 0.35, Math.sin(a) * 0.85);
            s.rotation.set(t * 8, a, t * 6);
            s.scale.setScalar(0.9 * Math.sin(t * Math.PI));
          }
        },
        [cloudMat, starMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.24, 0.26 * durScale);
      return { handled: true };
    }

    if (key === 'bide') {
      const redMat = this._flatMat(0xdc2626, { roughness: 0.6 });
      const goldMat = this._flatMat(0xf59e0b, { roughness: 0.65 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);
      const spear = new THREE.Mesh(geos.spire, redMat);
      spear.rotation.x = Math.PI * 0.5;
      spear.scale.set(2.3, 1.85, 2.3);
      const ring = new THREE.Mesh(geos.ringHex, goldMat);
      root.add(spear, ring);
      this._add(
        root,
        0.42 * durScale,
        (t) => {
          spear.position.z = -0.8 + Math.min(1, t * 1.8) * 1.15;
          spear.scale.setScalar((t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1) * 1.6);
          ring.scale.setScalar(0.45 + t * 1.65);
        },
        [redMat, goldMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.28, 0.28 * durScale);
      return { handled: true };
    }

    if (key === 'counter') {
      const redMat = this._flatMat(0xdc2626, { roughness: 0.58 });
      const goldMat = this._flatMat(0xfbbf24, { roughness: 0.48, metalness: 0.35 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);
      const shield = new THREE.Mesh(geos.shieldPlate, goldMat);
      shield.rotation.x = Math.PI * 0.5;
      shield.position.z = -0.4;
      shield.scale.setScalar(1.3);
      const ring = new THREE.Mesh(geos.ringHex, redMat);
      ring.position.z = -0.35;
      const fist = new THREE.Mesh(geos.fistSlab, redMat);
      fist.scale.set(1.25, 1.2, 1.45);
      const arm = new THREE.Mesh(geos.cyl, goldMat);
      arm.rotation.x = Math.PI * 0.5;
      arm.scale.set(2.2, 0.65, 2.2);
      arm.position.z = -0.35;
      fist.add(arm);
      root.add(shield, ring, fist);
      this._add(
        root,
        0.42 * durScale,
        (t) => {
          const punch = Math.sin(Math.min(1, t * 1.65) * Math.PI * 0.5);
          fist.position.z = -0.45 + punch * 0.85;
          shield.scale.setScalar(1.25 * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1));
          ring.scale.setScalar(0.55 + t * 1.4);
        },
        [redMat, goldMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.24, 0.26 * durScale);
      return { handled: true };
    }

    if (key === 'rage' || key === 'thrash') {
      const redMat = this._flatMat(0xdc2626, { roughness: 0.62 });
      const dustMat = this._flatMat(key === 'thrash' ? 0xf97316 : 0xd6d3d1, { roughness: 0.85 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const veins = new THREE.Group();
      veins.position.set(0.35, 0.75, 0);
      for (let i = 0; i < 4; i++) {
        const ch = new THREE.Mesh(geos.chevron, redMat);
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        ch.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
        ch.rotation.z = a + Math.PI * 0.5;
        ch.scale.setScalar(0.52);
        veins.add(ch);
      }
      const skids = [];
      for (let i = 0; i < (animOff ? 3 : 5); i++) {
        const s = new THREE.Mesh(geos.octa, dustMat);
        s.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
        root.add(s);
        skids.push(s);
      }
      root.add(veins);
      this._add(
        root,
        0.4 * durScale,
        (t) => {
          const pop = 0.75 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.45;
          veins.scale.setScalar(pop * (t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1));
          for (const s of skids) {
            const r = 0.28 + t * 0.82;
            s.position.set(Math.cos(s.userData.a) * r, -0.45 + Math.sin(t * Math.PI) * 0.25, Math.sin(s.userData.a) * r);
            s.scale.setScalar(0.24 * (1 - t * 0.6));
          }
        },
        [redMat, dustMat]
      );
      this.ctrl._shake?.(animOff ? 0.07 : 0.22, 0.25 * durScale);
      return { handled: true };
    }

    if (key === 'doubleedge') {
      const whiteMat = this._flatMat(0xf8fafc, { roughness: 0.58 });
      const redMat = this._flatMat(0xdc2626, { roughness: 0.62 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);
      const spearOuter = new THREE.Mesh(geos.coneUnit, whiteMat);
      spearOuter.rotation.x = Math.PI * 0.5;
      spearOuter.scale.set(1.9, 1.9, 1.9);
      const spearInner = new THREE.Mesh(geos.coneUnit, redMat);
      spearInner.rotation.x = Math.PI * 0.5;
      spearInner.scale.set(1.15, 2.25, 1.15);
      const recoilRing = new THREE.Mesh(geos.ringHex, redMat);
      const recoilRing2 = new THREE.Mesh(geos.ringHex, whiteMat);
      recoilRing2.position.z = -0.35;
      root.add(spearOuter, spearInner, recoilRing, recoilRing2);
      this._add(
        root,
        0.4 * durScale,
        (t) => {
          const p = t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1;
          spearOuter.scale.setScalar(1.5 * p);
          spearInner.scale.setScalar(1.2 * p);
          recoilRing.scale.setScalar(0.45 + t * 1.45);
          recoilRing2.scale.setScalar(0.25 + t * 1.15);
        },
        [whiteMat, redMat]
      );
      this.ctrl._shake?.(animOff ? 0.08 : 0.26, 0.26 * durScale);
      return { handled: true };
    }

    if (key === 'slam') {
      const arcMat = this._flatMat(0xf8fafc, { roughness: 0.68 });
      const dustMat = this._flatMat(0xd6d3d1, { roughness: 0.88 });
      const root = new THREE.Group();
      root.position.copy(toC);
      this._faceDir(root, dir);
      const crescent = new THREE.Mesh(geos.crescent, arcMat);
      crescent.scale.setScalar(1.65);
      const wedges = [];
      for (let i = 0; i < (animOff ? 3 : 5); i++) {
        const w = new THREE.Mesh(geos.octa, dustMat);
        w.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
        root.add(w);
        wedges.push(w);
      }
      root.add(crescent);
      this._add(
        root,
        0.38 * durScale,
        (t) => {
          crescent.rotation.z = -0.9 + t * 1.9;
          crescent.scale.setScalar(1.65 * (t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1));
          for (const w of wedges) {
            const r = 0.3 + t * 0.88;
            w.position.set(Math.cos(w.userData.a) * r, -0.35 + Math.sin(t * Math.PI) * 0.28, Math.sin(w.userData.a) * r);
            w.scale.setScalar(0.25 * (1 - t * 0.6));
          }
        },
        [arcMat, dustMat]
      );
      this.ctrl._shake?.(animOff ? 0.07 : 0.2, 0.24 * durScale);
      return { handled: true };
    }

    // tackle, takedown, struggle: distinct crisp angular starburst wedges + motion-streak chevrons
    const isTD = key === 'takedown';
    const isStruggle = key === 'struggle';
    const mainMat = this._flatMat(isStruggle ? 0xef4444 : isTD ? 0xf8fafc : 0xfef3c7, { roughness: 0.7 });
    const accMat = this._flatMat(isStruggle ? 0x94a3b8 : isTD ? 0xf59e0b : 0xfacc15, { roughness: 0.72 });
    const root = new THREE.Group();
    root.position.copy(toC);
    this._faceDir(root, dir);

    const star = new THREE.Mesh(geos.star, mainMat);
    star.scale.setScalar(isTD ? 1.55 : 1.25);
    const streaks = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const ch = new THREE.Mesh(geos.chevron, i % 2 === 0 ? accMat : mainMat);
      const a = (i / n) * Math.PI * 2;
      ch.userData = { a };
      ch.rotation.z = a - Math.PI * 0.5;
      root.add(ch);
      streaks.push(ch);
    }
    root.add(star);
    this._add(
      root,
      0.36 * durScale,
      (t) => {
        star.rotation.z = isStruggle ? t * 14 : t * 4;
        star.scale.setScalar((isTD ? 1.55 : 1.2) * Math.sin(t * Math.PI));
        for (const ch of streaks) {
          const r = 0.25 + t * (isTD ? 0.85 : 0.65);
          ch.position.set(Math.cos(ch.userData.a) * r, Math.sin(ch.userData.a) * r, 0);
          ch.scale.setScalar((isTD ? 0.85 : 0.65) * (1 - t * 0.65));
        }
      },
      [mainMat, accMat]
    );
    this.ctrl._shake?.(animOff ? 0.05 : isTD ? 0.22 : 0.15, 0.22 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 23. Beak/Horn Stabs & Fly
  // ---------------------------------------------------------------------------
  _playBeakStab(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 70 : key === 'furyattack' ? 240 : 185 };
    if (phase !== 'impact') return null;

    const geos = this._ensureGeos();
    const mat = this._flatMat(0xf5f1e6, { roughness: 0.45 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC).normalize();
    root.position.copy(toC);
    this._faceDir(root, dir);

    const count = key === 'furyattack' ? (animOff ? 2 : 3) : 1;
    const jabs = [];
    for (let i = 0; i < count; i++) {
      const j = new THREE.Mesh(geos.drillCone, mat);
      j.position.set((i - (count - 1) * 0.5) * 0.22, (i % 2) * 0.14, -0.45);
      j.userData = { delay: i * 0.1 };
      j.scale.set(0.65, 0.65, 0.85);
      root.add(j);
      jabs.push(j);
    }

    this._add(
      root,
      0.32 * durScale,
      (t) => {
        for (const j of jabs) {
          const lt = Math.min(1, Math.max(0, (t - j.userData.delay) / 0.65));
          j.visible = t >= j.userData.delay;
          j.position.z = -0.6 + Math.sin(lt * Math.PI) * 0.65;
        }
      },
      [mat]
    );
    return { handled: true };
  }

  _playFly(phase, fromG, fromC, toG, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    if (phase === 'charge') {
      const windMat = this._flatMat(0xe0f2fe, { roughness: 0.72, side: THREE.DoubleSide });
      const root = new THREE.Group();
      root.position.copy(fromG);
      const ring = new THREE.Mesh(geos.ringHex, windMat);
      ring.rotation.x = -Math.PI * 0.5;
      root.add(ring);
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          ring.position.y = t * 1.8;
          ring.scale.setScalar(0.8 + t * 1.1);
          ring.rotation.z = t * 6;
        },
        [windMat]
      );
      return { handled: true };
    }
    if (phase === 'travel') {
      const coneMat = this._flatMat(0x60a5fa, { roughness: 0.65, transparent: true, opacity: 0.78 });
      const root = new THREE.Group();
      const skyStart = toC.clone().add(new THREE.Vector3(0, 2.8, 0));
      const dir = toC.clone().sub(skyStart).normalize();
      root.position.copy(skyStart);
      this._faceDir(root, dir);
      const dive = new THREE.Mesh(geos.drillCone, coneMat);
      dive.scale.set(1.25, 1.25, 1.4);
      root.add(dive);
      const dur = 0.3 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(skyStart, toC, t);
          dive.rotation.z = t * 8;
        },
        [coneMat]
      );
      void fromC;
      void toG;
      void animOff;
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 24. Pressurized Water Jets & Faceted Bubble Streams
  // ---------------------------------------------------------------------------
  _playWaterJet(phase, key, fromC, toG, toC, durScale, animOff) {
    const isPump = key === 'hydropump';
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const jetMat = this._flatMat(0x0ea5e9, { roughness: 0.35, transparent: true, opacity: 0.9 });
      const deepMat = this._flatMat(0x0284c7, { roughness: 0.42 });
      const ringMat = this._flatMat(0xe0f2fe, { roughness: 0.48, side: THREE.DoubleSide });

      const root = new THREE.Group();
      const dir = toC.clone().sub(fromC);
      const dist = Math.max(0.5, dir.length());
      root.position.copy(fromC.clone().lerp(toC, 0.5));
      this._faceDir(root, dir.clone().normalize());

      if (isPump) {
        const jetA = new THREE.Mesh(geos.cyl, jetMat);
        const jetB = new THREE.Mesh(geos.cyl, deepMat);
        jetA.rotation.x = Math.PI * 0.5;
        jetB.rotation.x = Math.PI * 0.5;
        const helix = new THREE.Group();
        helix.add(jetA, jetB);
        root.add(helix);

        const collars = [];
        const cCount = animOff ? 3 : 6;
        for (let i = 0; i < cCount; i++) {
          const c = new THREE.Mesh(geos.torusCoil, ringMat);
          c.position.z = ((i + 0.5) / cCount - 0.5) * dist;
          root.add(c);
          collars.push(c);
        }

        const dur = 0.42 * durScale;
        this._add(
          root,
          dur,
          (t) => {
            const pulse = Math.sin(t * Math.PI);
            helix.rotation.z = t * 14;
            jetA.position.set(Math.cos(t * 10) * 0.14, Math.sin(t * 10) * 0.14, 0);
            jetB.position.set(-jetA.position.x, -jetA.position.y, 0);
            jetA.scale.set(2.3 * pulse, dist, 2.3 * pulse);
            jetB.scale.set(1.85 * pulse, dist, 1.85 * pulse);
            for (let i = 0; i < collars.length; i++) {
              const shift = ((t * 1.4 + i / cCount) % 1) - 0.5;
              collars[i].position.z = shift * dist;
              collars[i].rotation.z = t * 10 * (i % 2 === 0 ? 1 : -1);
              collars[i].scale.setScalar((0.55 + (i % 2) * 0.22) * pulse);
            }
          },
          [jetMat, deepMat, ringMat]
        );
        return { handled: true, travelMs: Math.round(dur * 1000) };
      }

      const shaft = new THREE.Mesh(geos.cyl, jetMat);
      shaft.rotation.x = Math.PI * 0.5;
      shaft.scale.set(1.55, dist, 1.55);
      root.add(shaft);

      const collars = [];
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(geos.ringHex, ringMat);
        c.position.z = ((i + 0.5) / 4 - 0.5) * dist;
        c.scale.setScalar(0.42);
        root.add(c);
        collars.push(c);
      }

      const dur = 0.3 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          const pulse = Math.sin(t * Math.PI);
          shaft.scale.set(1.55 * pulse, dist, 1.55 * pulse);
          shaft.rotation.y = t * 6;
          for (let i = 0; i < collars.length; i++) {
            collars[i].rotation.z = t * 8 * (i % 2 === 0 ? 1 : -1);
            collars[i].scale.setScalar(0.42 * pulse);
          }
        },
        [jetMat, deepMat, ringMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const geos = this._ensureGeos();
      const foamMat = this._flatMat(0xbae6fd, { roughness: 0.55 });
      const waveMat = this._flatMat(0x0ea5e9, { roughness: 0.45 });
      const root = new THREE.Group();
      root.position.copy(isPump ? toG : toC);

      if (isPump) {
        const crown = [];
        const n = animOff ? 5 : 8;
        for (let i = 0; i < n; i++) {
          const s = new THREE.Mesh(geos.spire, i % 2 === 0 ? waveMat : foamMat);
          const a = (i / n) * Math.PI * 2;
          s.position.set(Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62);
          s.rotation.z = -Math.cos(a) * 0.45;
          s.rotation.x = Math.sin(a) * 0.45;
          s.scale.set(0.85, 1.05, 0.85);
          root.add(s);
          crown.push(s);
        }
        const crestRing = new THREE.Mesh(geos.torusCoil, foamMat);
        crestRing.rotation.x = Math.PI * 0.5;
        crestRing.position.y = 0.28;
        root.add(crestRing);
        this._add(
          root,
          0.44 * durScale,
          (t) => {
            const p = Math.sin(t * Math.PI);
            crestRing.scale.setScalar(0.45 + t * 1.45);
            crestRing.position.y = 0.16 + t * 0.55;
            for (const s of crown) {
              s.scale.set(0.85, 0.35 + p * 1.35, 0.85);
            }
          },
          [foamMat, waveMat]
        );
        this.ctrl._shake?.(animOff ? 0.08 : 0.24, 0.28 * durScale);
        return { handled: true };
      }

      const drops = [];
      const n = animOff ? 4 : 8;
      for (let i = 0; i < n; i++) {
        const d = new THREE.Mesh(geos.octa, foamMat);
        const a = (i / n) * Math.PI * 2;
        d.userData = { dx: Math.cos(a) * 1.15, dz: Math.sin(a) * 1.15 };
        root.add(d);
        drops.push(d);
      }
      this._add(
        root,
        0.38 * durScale,
        (t) => {
          for (const d of drops) {
            d.position.set(d.userData.dx * t, Math.sin(t * Math.PI) * 0.72 - 0.25, d.userData.dz * t);
            d.scale.setScalar(0.24 * (1 - t * 0.65));
          }
        },
        [foamMat, waveMat]
      );
      return { handled: true };
    }
    return null;
  }

  _playBubbles(phase, key, fromC, toC, durScale, animOff) {
    if (phase === 'travel') {
      const geos = this._ensureGeos();
      const bubMat = this._flatMat(0x38bdf8, { roughness: 0.28, transparent: true, opacity: 0.78 });
      const root = new THREE.Group();
      const bubbles = [];
      const n = key === 'bubblebeam' ? (animOff ? 4 : 7) : (animOff ? 3 : 5);
      for (let i = 0; i < n; i++) {
        const b = new THREE.Mesh(geos.icosa, bubMat);
        b.userData = { delay: i * 0.045, sy: ((i % 3) - 1) * 0.16, sx: (i % 2 === 0 ? 1 : -1) * 0.16 };
        b.scale.setScalar(0.24 + (i % 2) * 0.08);
        root.add(b);
        bubbles.push(b);
      }
      const dur = 0.34 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          for (const b of bubbles) {
            const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.75));
            b.position.lerpVectors(fromC, toC, lt);
            b.position.y += b.userData.sy + Math.sin(lt * Math.PI) * 0.28;
            b.position.x += b.userData.sx * Math.sin(lt * Math.PI);
            b.rotation.y = lt * 5;
            b.visible = t >= b.userData.delay;
          }
        },
        [bubMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const geos = this._ensureGeos();
      const shardMat = this._flatMat(0xe0f2fe, { roughness: 0.38 });
      const root = new THREE.Group();
      root.position.copy(toC);
      const shards = [];
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(geos.octa, shardMat);
        const a = (i / 6) * Math.PI * 2;
        s.userData = { dx: Math.cos(a) * 0.85, dy: (i % 2 === 0 ? 0.35 : -0.2), dz: Math.sin(a) * 0.85 };
        root.add(s);
        shards.push(s);
      }
      this._add(
        root,
        0.3 * durScale,
        (t) => {
          for (const s of shards) {
            s.position.set(s.userData.dx * t, s.userData.dy * t, s.userData.dz * t);
            s.scale.setScalar(0.18 * (1 - t));
          }
        },
        [shardMat]
      );
      return { handled: true };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 25. Fire Blast, Hyper Beam, Dragon Vortex, Sonic Boom, Shadow Ball & Explosions
  // ---------------------------------------------------------------------------
  _playFireBlast(phase, fromC, toG, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    const outMat = this._flatMat(0xcc4622, { roughness: 0.88 });
    const midMat = this._flatMat(0xdd782c, { roughness: 0.88 });
    const inMat = this._flatMat(0xe2ae3d, { roughness: 0.88 });

    if (phase === 'travel') {
      const root = new THREE.Group();
      const star = new THREE.Mesh(geos.star, outMat);
      const core = new THREE.Mesh(geos.star, inMat);
      core.scale.set(0.58, 0.58, 1.3);
      root.add(star, core);
      const dur = 0.4 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(fromC, toC, t);
          root.position.y += Math.sin(t * Math.PI) * 0.32;
          root.rotation.z = t * Math.PI * 3;
          root.scale.setScalar((0.8 + t * 0.9) * 1.3);
        },
        [outMat, midMat, inMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const root = new THREE.Group();
      root.position.copy(toG);
      const pillars = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? outMat : midMat);
        p.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
        p.scale.set(0.95, 1.65, 0.95);
        root.add(p);
        pillars.push(p);
      }
      const centerStar = new THREE.Mesh(geos.star, inMat);
      centerStar.position.y = 0.72;
      centerStar.scale.setScalar(1.85);
      root.add(centerStar);
      this._add(
        root,
        0.54 * durScale,
        (t) => {
          const pop = Math.sin(t * Math.PI);
          for (const p of pillars) p.scale.set(0.95 * pop, 1.7 * pop, 0.95 * pop);
          centerStar.rotation.z = t * 4;
          centerStar.scale.setScalar(1.85 * pop);
        },
        [outMat, midMat, inMat]
      );
      void animOff;
      this.ctrl._shake?.(animOff ? 0.1 : 0.32, 0.34 * durScale);
      this.ctrl._cameraPulse?.(-4.2, 0.3 * durScale);
      return { handled: true };
    }
    return null;
  }

  _playHyperBeam(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const beamMat = this._flatMat(0xf59e0b, { roughness: 0.72, emissive: 0xd97706, emissiveIntensity: 0.14 });
    const ringMat = this._flatMat(0xfef3c7, { roughness: 0.7, side: THREE.DoubleSide });

    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    const dist = dir.length();
    root.position.copy(fromC.clone().lerp(toC, 0.5));
    this._faceDir(root, dir.clone().normalize());

    const shaft = new THREE.Mesh(geos.cyl, beamMat);
    shaft.rotation.x = Math.PI * 0.5;
    shaft.scale.set(3.4, dist, 3.4);
    root.add(shaft);

    const rings = [];
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(geos.ringHex, ringMat);
      r.position.z = ((i + 0.5) / 5 - 0.5) * dist;
      root.add(r);
      rings.push(r);
    }

    const dur = 0.44 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        shaft.scale.set(3.4 * pulse, dist, 3.4 * pulse);
        for (let i = 0; i < rings.length; i++) {
          rings[i].scale.setScalar((0.6 + i * 0.15) * pulse);
          rings[i].rotation.z = t * 8 * (i % 2 === 0 ? 1 : -1);
        }
      },
      [beamMat, ringMat]
    );
    void animOff;
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playDragonVortex(phase, key, fromC, toG, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const isTwister = key === 'twister';
    const matA = this._flatMat(isTwister ? 0x64748b : 0x4f46e5, { roughness: 0.72 });
    const matB = this._flatMat(key === 'outrage' ? 0xdc2626 : 0xf59e0b, { roughness: 0.72 });

    const root = new THREE.Group();
    const scales = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.octa, i % 2 === 0 ? matA : matB);
      m.userData = { a: (i / n) * Math.PI * 2, h: (i % 4) * 0.24 };
      m.scale.setScalar(0.32);
      root.add(m);
      scales.push(m);
    }
    const dur = 0.42 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, phase === 'travel' ? toC : toG, phase === 'travel' ? t : 1);
        if (phase === 'impact') root.position.y += 0.35;
        for (const s of scales) {
          const a = s.userData.a + t * 10;
          const r = 0.52 * Math.sin(t * Math.PI);
          s.position.set(Math.cos(a) * r, s.userData.h + t * 0.55 - 0.25, Math.sin(a) * r);
          s.rotation.y = a * 2;
        }
      },
      [matA, matB]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }

  _playSonicBoom(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'travel') return null;
    const geos = this._ensureGeos();
    const ringMat = this._flatMat(0xbae6fd, { roughness: 0.52, side: THREE.DoubleSide });
    const coneMat = this._flatMat(0x38bdf8, { roughness: 0.58, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();
    const waves = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const cone = new THREE.Mesh(geos.tornadoRing, coneMat);
      cone.rotation.x = -Math.PI * 0.5;
      const ring = new THREE.Mesh(geos.ringHex, ringMat);
      grp.add(cone, ring);
      grp.userData = { delay: i * 0.055 };
      this._faceDir(grp, dir);
      root.add(grp);
      waves.push(grp);
    }
    const dur = 0.36 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const w of waves) {
          const lt = Math.min(1, Math.max(0, (t - w.userData.delay) / 0.76));
          w.position.lerpVectors(fromC, toC, lt);
          w.scale.setScalar((0.45 + lt * 1.15) * (lt > 0.8 ? Math.max(0.01, (1 - lt) / 0.2) : 1));
          w.visible = t >= w.userData.delay;
        }
      },
      [ringMat, coneMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }

  _playShadowBall(phase, fromC, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    const darkMat = this._flatMat(0x312e81, { roughness: 0.85 });
    const vioMat = this._flatMat(0x7e22ce, { roughness: 0.82 });
    if (phase === 'travel') {
      const root = new THREE.Group();
      const core = new THREE.Mesh(geos.icosa, darkMat);
      core.scale.setScalar(0.68);
      const aura = new THREE.Mesh(geos.octa, vioMat);
      aura.scale.setScalar(0.85);
      root.add(core, aura);
      const dur = 0.34 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(fromC, toC, t);
          core.rotation.y = t * 8;
          aura.rotation.x = -t * 10;
        },
        [darkMat, vioMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const root = new THREE.Group();
      root.position.copy(toC);
      const shards = [];
      for (let i = 0; i < (animOff ? 4 : 8); i++) {
        const s = new THREE.Mesh(geos.octa, i % 2 === 0 ? darkMat : vioMat);
        const a = (i / 8) * Math.PI * 2;
        s.userData = { dx: Math.cos(a) * 1.1, dy: (i % 2 === 0 ? 0.45 : -0.3), dz: Math.sin(a) * 1.1 };
        root.add(s);
        shards.push(s);
      }
      this._add(
        root,
        0.38 * durScale,
        (t) => {
          for (const s of shards) {
            s.position.set(s.userData.dx * t, s.userData.dy * t, s.userData.dz * t);
            s.scale.setScalar(0.28 * (1 - t));
          }
        },
        [darkMat, vioMat]
      );
      return { handled: true };
    }
    return null;
  }

  _playSludgeBomb(phase, fromC, toG, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    const purpMat = this._flatMat(0x7e22ce, { roughness: 0.58 });
    const toxicMat = this._flatMat(0xa3e635, { roughness: 0.65 });
    if (phase === 'travel') {
      const root = new THREE.Group();
      const sphere = new THREE.Mesh(geos.icosa, purpMat);
      sphere.scale.setScalar(0.75);
      root.add(sphere);
      const drips = [];
      for (let i = 0; i < 4; i++) {
        const d = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? toxicMat : purpMat);
        const a = (i / 4) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.24, -0.22, Math.sin(a) * 0.24);
        d.rotation.x = Math.PI;
        d.scale.set(0.45, 0.55, 0.45);
        root.add(d);
        drips.push(d);
      }
      const dur = 0.38 * durScale;
      this._add(
        root,
        dur,
        (t) => {
          root.position.lerpVectors(fromC, toC, t);
          root.position.y += Math.sin(t * Math.PI) * 0.72;
          root.rotation.set(t * 5, t * 7, 0);
          for (let i = 0; i < drips.length; i++) {
            drips[i].scale.y = 0.45 + Math.sin(t * 14 + i) * 0.22;
          }
        },
        [purpMat, toxicMat]
      );
      return { handled: true, travelMs: Math.round(dur * 1000) };
    }
    if (phase === 'impact') {
      const root = new THREE.Group();
      root.position.copy(toG).add(new THREE.Vector3(0, 0.08, 0));
      const puddle = new THREE.Mesh(geos.shieldPlate, purpMat);
      puddle.scale.set(1.65, 0.65, 1.65);
      const ring = new THREE.Mesh(geos.torusCoil, toxicMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.08;
      root.add(puddle, ring);
      const globs = [];
      const n = animOff ? 4 : 8;
      for (let i = 0; i < n; i++) {
        const g = new THREE.Mesh(i % 2 === 0 ? geos.icosa : geos.octa, i % 2 === 0 ? purpMat : toxicMat);
        const a = (i / n) * Math.PI * 2;
        g.userData = { a, r: 0.45 + (i % 3) * 0.25 };
        root.add(g);
        globs.push(g);
      }
      this._add(
        root,
        0.46 * durScale,
        (t) => {
          const pop = Math.sin(t * Math.PI);
          puddle.scale.set(1.4 + t * 0.5, 0.65 * Math.max(0.1, pop), 1.4 + t * 0.5);
          ring.scale.setScalar(0.55 + t * 1.25);
          for (const g of globs) {
            g.position.set(Math.cos(g.userData.a) * g.userData.r * (0.3 + t), Math.sin(t * Math.PI) * 0.78, Math.sin(g.userData.a) * g.userData.r * (0.3 + t));
            g.scale.setScalar(0.28 * (1 - t * 0.6));
          }
        },
        [purpMat, toxicMat]
      );
      return { handled: true };
    }
    return null;
  }

  _playExplosion(phase, fromC, toC, durScale, animOff) {
    const geos = this._ensureGeos();
    if (phase === 'travel') return { handled: true, travelMs: animOff ? 80 : 220 };
    if (phase !== 'impact') return null;

    const matOut = this._flatMat(0xcc4622, { roughness: 0.88 });
    const matIn = this._flatMat(0xe2ae3d, { roughness: 0.88 });
    const smokeMat = this._flatMat(0x475569, { roughness: 0.92 });

    const root = new THREE.Group();
    root.position.copy(fromC.clone().lerp(toC, 0.35));
    const core = new THREE.Mesh(geos.icosa, matIn);
    const outer = new THREE.Mesh(geos.icosa, matOut);
    root.add(core, outer);

    const debris = [];
    const n = animOff ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(geos.octa, i % 2 === 0 ? smokeMat : matOut);
      const a = (i / n) * Math.PI * 2;
      d.userData = { dx: Math.cos(a) * 1.9, dy: 0.4 + (i % 3) * 0.45, dz: Math.sin(a) * 1.9 };
      root.add(d);
      debris.push(d);
    }

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        core.scale.setScalar(1.8 * pop);
        outer.scale.setScalar(2.4 * pop);
        for (const d of debris) {
          d.position.set(d.userData.dx * t, d.userData.dy * t, d.userData.dz * t);
          d.rotation.x = t * 8;
          d.scale.setScalar(0.32 * (1 - t * 0.7));
        }
      },
      [matOut, matIn, smokeMat]
    );
    this.ctrl._shake?.(animOff ? 0.14 : 0.42, 0.5 * durScale);
    this.ctrl._cameraPulse?.(-5.2, 0.38 * durScale);
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 26. Drains & Sprouting Leech Seed
  // ---------------------------------------------------------------------------
  _playDrain(phase, key, fromG, fromC, toC, durScale, animOff) {
    if (phase !== 'travel' && phase !== 'impact') return null;
    const geos = this._ensureGeos();
    const isLeech = key === 'leechlife';
    const mat = this._flatMat(isLeech ? 0xef4444 : 0x4ade80, { roughness: 0.72 });
    const root = new THREE.Group();
    const motes = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.octa, mat);
      m.userData = { delay: i * 0.05, off: (i % 3 - 1) * 0.22 };
      m.scale.setScalar(0.24);
      root.add(m);
      motes.push(m);
    }
    const dur = 0.42 * durScale;
    this._add(
      root,
      dur,
      (t) => {
        for (const m of motes) {
          const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.74));
          if (phase === 'travel') {
            m.position.lerpVectors(fromC, toC, lt);
          } else {
            m.position.lerpVectors(toC, fromC, lt);
          }
          m.position.y += Math.sin(lt * Math.PI) * 0.42 + m.userData.off * 0.3;
          m.rotation.y = lt * 8;
          m.visible = t >= m.userData.delay;
        }
      },
      [mat]
    );
    void fromG;
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 800) } : { handled: true };
  }

  _playLeechSeed(phase, fromC, toG, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const seedMat = this._flatMat(0x65a30d, { roughness: 0.8 });
    const leafMat = this._flatMat(0x4ade80, { roughness: 0.78 });

    const root = new THREE.Group();
    const seed = new THREE.Mesh(geos.octa, seedMat);
    seed.scale.setScalar(0.24);
    root.add(seed);

    const vines = [];
    for (let i = 0; i < 4; i++) {
      const lf = new THREE.Mesh(geos.leaf, leafMat);
      const a = (i / 4) * Math.PI * 2;
      lf.position.set(toG.x + Math.cos(a) * 0.52, toG.y + 0.25, toG.z + Math.sin(a) * 0.52);
      lf.rotation.y = -a;
      lf.rotation.x = 0.6;
      root.add(lf);
      vines.push(lf);
    }

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        const flyT = Math.min(1, t / 0.45);
        seed.position.lerpVectors(fromC, toC, flyT);
        seed.position.y += Math.sin(flyT * Math.PI) * 0.68;
        seed.visible = t < 0.5;

        const sprout = Math.max(0, (t - 0.42) / 0.58);
        for (const v of vines) {
          v.visible = t >= 0.42;
          v.scale.setScalar(Math.sin(sprout * Math.PI) * 1.15);
        }
      },
      [seedMat, leafMat]
    );
    void animOff;
    return { handled: true };
  }

  // ---------------------------------------------------------------------------
  // 27. Remaining Status, Buff, Debuff, Heal & Psychic Utility Props
  // ---------------------------------------------------------------------------
  _playTailWhip(phase, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const ribbonMat = this._flatMat(0xfef08a, { roughness: 0.65, side: THREE.DoubleSide });
    const starMat = this._flatMat(0xfacc15, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const arcA = new THREE.Mesh(geos.crescent, ribbonMat);
    arcA.rotation.x = Math.PI * 0.5;
    arcA.position.x = 0.28;
    const arcB = new THREE.Mesh(geos.crescent, ribbonMat);
    arcB.rotation.x = Math.PI * 0.5;
    arcB.rotation.z = Math.PI;
    arcB.position.x = -0.28;
    const stars = [];
    const n = animOff ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geos.star, starMat);
      s.userData = { a: (i / n) * Math.PI * 2 };
      root.add(s);
      stars.push(s);
    }
    root.add(arcA, arcB);
    this._add(
      root,
      0.48 * durScale,
      (t) => {
        const wag = Math.sin(t * Math.PI * 4);
        arcA.rotation.z = wag * 1.1;
        arcB.rotation.z = Math.PI - wag * 1.1;
        const sc = Math.sin(t * Math.PI) * 1.12;
        arcA.scale.setScalar(Math.max(0.01, sc));
        arcB.scale.setScalar(Math.max(0.01, sc));
        for (const s of stars) {
          const a = s.userData.a + t * 8;
          const r = 0.35 + t * 0.65;
          s.position.set(Math.cos(a) * r, 0.25 + Math.sin(t * Math.PI) * 0.35, Math.sin(a) * r);
          s.rotation.z = t * 10;
          s.scale.setScalar(0.55 * Math.sin(t * Math.PI));
        }
      },
      [ribbonMat, starMat]
    );
    return { handled: true };
  }

  _playBuffAura(phase, key, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();

    if (key === 'amnesia') {
      const qMat = this._flatMat(0xc084fc, { roughness: 0.6 });
      const dotMat = this._flatMat(0xfef08a, { roughness: 0.6 });
      const root = new THREE.Group();
      root.position.copy(fromC).add(new THREE.Vector3(0, 0.68, 0));
      const q = new THREE.Mesh(geos.questionMark, qMat);
      q.scale.setScalar(1.35);
      const dot = new THREE.Mesh(geos.octa, dotMat);
      dot.position.set(0, -0.42, 0);
      dot.scale.setScalar(0.18);
      root.add(q, dot);
      this._add(
        root,
        0.58 * durScale,
        (t) => {
          root.position.y = fromC.y + 0.68 + Math.sin(t * Math.PI) * 0.28;
          root.rotation.y = t * Math.PI * 3;
          root.scale.setScalar(Math.sin(t * Math.PI) * 1.15);
        },
        [qMat, dotMat]
      );
      return { handled: true };
    }

    if (key === 'meditate') {
      const goldMat = this._flatMat(0xfacc15, { roughness: 0.58 });
      const lotusMat = this._flatMat(0xf472b6, { roughness: 0.65 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const ring = new THREE.Mesh(geos.ringHex, goldMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.scale.setScalar(1.1);
      root.add(ring);
      const petals = [];
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(geos.leaf, i % 2 === 0 ? lotusMat : goldMat);
        const a = (i / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72);
        p.rotation.y = -a;
        p.rotation.x = 0.65;
        p.scale.setScalar(1.3);
        root.add(p);
        petals.push(p);
      }
      this._add(
        root,
        0.58 * durScale,
        (t) => {
          root.rotation.y = t * 4.5;
          root.position.y = fromC.y + Math.sin(t * Math.PI) * 0.25;
          const sc = Math.sin(t * Math.PI) * 1.1;
          root.scale.setScalar(Math.max(0.01, sc));
        },
        [goldMat, lotusMat]
      );
      return { handled: true };
    }

    if (key === 'growth') {
      const leafMat = this._flatMat(0x22c55e, { roughness: 0.72 });
      const goldMat = this._flatMat(0xfacc15, { roughness: 0.65 });
      const root = new THREE.Group();
      root.position.copy(fromG);
      const leaves = [];
      const n = animOff ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const l = new THREE.Mesh(geos.leaf, leafMat);
        const a = (i / n) * Math.PI * 2;
        l.position.set(Math.cos(a) * 0.68, 0.22, Math.sin(a) * 0.68);
        l.rotation.y = -a;
        l.rotation.x = 0.75;
        root.add(l);
        leaves.push(l);
      }
      const chevrons = [];
      for (let i = 0; i < 3; i++) {
        const c = new THREE.Mesh(geos.chevron, goldMat);
        c.userData = { a: (i / 3) * Math.PI * 2 };
        c.scale.setScalar(0.65);
        root.add(c);
        chevrons.push(c);
      }
      this._add(
        root,
        0.56 * durScale,
        (t) => {
          const bloom = Math.sin(t * Math.PI);
          for (const l of leaves) l.scale.setScalar(0.6 + bloom * 1.15);
          for (const c of chevrons) {
            c.position.set(Math.cos(c.userData.a) * 0.52, 0.35 + t * 0.95, Math.sin(c.userData.a) * 0.52);
            c.scale.setScalar(0.65 * bloom);
          }
        },
        [leafMat, goldMat]
      );
      return { handled: true };
    }

    if (key === 'sharpen') {
      const silverMat = this._flatMat(0xe2e8f0, { roughness: 0.35, metalness: 0.65 });
      const blueMat = this._flatMat(0x38bdf8, { roughness: 0.45, metalness: 0.4 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const polys = [];
      const n = animOff ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const p = new THREE.Mesh(i % 2 === 0 ? geos.octa : geos.shieldPlate, i % 2 === 0 ? silverMat : blueMat);
        const a = (i / n) * Math.PI * 2;
        p.userData = { a };
        p.scale.setScalar(0.45);
        root.add(p);
        polys.push(p);
      }
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          const r = 1.05 - Math.sin(Math.min(1, t * 1.55) * Math.PI * 0.5) * 0.62;
          const fade = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
          for (const p of polys) {
            const a = p.userData.a + t * 3;
            p.position.set(Math.cos(a) * r, Math.sin(a * 2) * 0.2, Math.sin(a) * r);
            p.rotation.set(t * 6, a, t * 4);
            p.scale.setScalar(0.42 * fade);
          }
        },
        [silverMat, blueMat]
      );
      return { handled: true };
    }

    if (key === 'focusenergy') {
      const redMat = this._flatMat(0xef4444, { roughness: 0.62 });
      const goldMat = this._flatMat(0xfacc15, { roughness: 0.58 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const reticle = new THREE.Mesh(geos.ringHex, redMat);
      const core = new THREE.Mesh(geos.octa, goldMat);
      core.scale.setScalar(0.32);
      const ticks = [];
      for (let i = 0; i < 4; i++) {
        const tk = new THREE.Mesh(geos.chevron, goldMat);
        const a = (i / 4) * Math.PI * 2;
        tk.userData = { a };
        tk.rotation.z = a + Math.PI * 0.5;
        tk.scale.setScalar(0.55);
        root.add(tk);
        ticks.push(tk);
      }
      root.add(reticle, core);
      this._add(
        root,
        0.54 * durScale,
        (t) => {
          const lock = 1.15 - Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * 0.58;
          reticle.scale.setScalar(lock);
          reticle.rotation.z = t * 5;
          core.rotation.y = t * 8;
          for (const tk of ticks) {
            const r = 0.95 - Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * 0.52;
            tk.position.set(Math.cos(tk.userData.a) * r, Math.sin(tk.userData.a) * r, 0);
          }
          if (t > 0.78) root.scale.setScalar(Math.max(0.01, (1 - t) / 0.22));
        },
        [redMat, goldMat]
      );
      return { handled: true };
    }

    // agility: 3 flashing cyan-gold speed silhouettes & chevrons
    const cyanMat = this._flatMat(0x38bdf8, { roughness: 0.55, transparent: true, opacity: 0.8 });
    const goldMat = this._flatMat(0xfef08a, { roughness: 0.58 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const blurs = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(geos.spire, i % 2 === 0 ? cyanMat : goldMat);
      b.userData = { side: i - 1, delay: i * 0.1 };
      b.scale.set(0.85, 1.0, 0.85);
      root.add(b);
      blurs.push(b);
    }
    const ch = new THREE.Mesh(geos.chevron, goldMat);
    ch.position.y = 0.45;
    root.add(ch);
    this._add(
      root,
      0.5 * durScale,
      (t) => {
        ch.position.y = 0.2 + t * 0.85;
        ch.scale.setScalar(0.8 * Math.sin(t * Math.PI));
        for (const b of blurs) {
          const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.7));
          b.position.set(b.userData.side * 0.48, -0.35 + Math.sin(lt * Math.PI) * 0.3, (lt - 0.5) * 1.1);
          b.scale.setScalar(Math.max(0.01, Math.sin(lt * Math.PI) * 0.9));
        }
      },
      [cyanMat, goldMat]
    );
    return { handled: true };
  }

  _playMinimize(phase, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const cyanMat = this._flatMat(0x38bdf8, { roughness: 0.45, side: THREE.DoubleSide });
    const glintMat = this._flatMat(0xfef9c3, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? geos.torusCoil : geos.ringHex, cyanMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.y = (i - 1) * 0.28;
      r.userData = { s0: 1.45 - i * 0.16 };
      root.add(r);
      rings.push(r);
    }
    const stars = [];
    const n = animOff ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const st = new THREE.Mesh(geos.star, glintMat);
      st.userData = { a: (i / n) * Math.PI * 2 };
      root.add(st);
      stars.push(st);
    }
    this._add(
      root,
      0.48 * durScale,
      (t) => {
        const shrink = Math.max(0.08, 1.0 - t * 0.88);
        for (let i = 0; i < rings.length; i++) {
          rings[i].scale.setScalar(rings[i].userData.s0 * shrink);
          rings[i].rotation.z = t * (i % 2 === 0 ? 9 : -9);
        }
        for (const st of stars) {
          const a = st.userData.a + t * 10;
          const r = 0.85 * shrink;
          st.position.set(Math.cos(a) * r, (1 - t) * 0.35, Math.sin(a) * r);
          st.scale.setScalar(0.5 * Math.sin(t * Math.PI));
        }
      },
      [cyanMat, glintMat]
    );
    return { handled: true };
  }

  _playHealProp(phase, key, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const isEgg = key === 'softboiled';
    const matA = this._flatMat(isEgg ? 0xfef3c7 : 0x4ade80, { roughness: 0.7 });
    const matB = this._flatMat(0xf472b6, { roughness: 0.72 });

    const root = new THREE.Group();
    root.position.copy(fromG);
    const motes = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(isEgg && i === 0 ? geos.icosa : geos.octa, i % 2 === 0 ? matA : matB);
      const a = (i / n) * Math.PI * 2;
      m.userData = { a, isEggCore: isEgg && i === 0 };
      root.add(m);
      motes.push(m);
    }
    this._add(
      root,
      0.56 * durScale,
      (t) => {
        for (const m of motes) {
          if (m.userData.isEggCore) {
            m.position.set(0, 0.9 + Math.sin(t * Math.PI) * 0.4, 0);
            m.scale.set(0.35, 0.48, 0.35);
          } else {
            const a = m.userData.a + t * 5;
            m.position.set(Math.cos(a) * 0.62, 0.25 + t * 1.15, Math.sin(a) * 0.62);
            m.scale.setScalar(0.22 * Math.sin(t * Math.PI));
          }
        }
      },
      [matA, matB]
    );
    void fromC;
    return { handled: true };
  }

  _playRestSleep(phase, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const zMat = this._flatMat(0x93c5fd, { roughness: 0.75 });
    const root = new THREE.Group();
    root.position.copy(fromC);

    const zLetters = [];
    const n = animOff ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const zGrp = new THREE.Group();
      const top = new THREE.Mesh(geos.box, zMat);
      top.position.y = 0.1;
      top.scale.set(0.18, 0.04, 0.04);
      const diag = new THREE.Mesh(geos.box, zMat);
      diag.rotation.z = 0.78;
      diag.scale.set(0.22, 0.04, 0.04);
      const bot = new THREE.Mesh(geos.box, zMat);
      bot.position.y = -0.1;
      bot.scale.set(0.18, 0.04, 0.04);
      zGrp.add(top, diag, bot);
      zGrp.userData = { delay: i * 0.14 };
      root.add(zGrp);
      zLetters.push(zGrp);
    }
    this._add(
      root,
      0.66 * durScale,
      (t) => {
        for (const z of zLetters) {
          const lt = Math.min(1, Math.max(0, (t - z.userData.delay) / 0.72));
          z.visible = t >= z.userData.delay;
          z.position.set(Math.sin(lt * 4) * 0.15, 0.5 + lt * 0.95, 0);
          z.scale.setScalar((0.6 + lt * 0.5) * Math.sin(lt * Math.PI));
        }
      },
      [zMat]
    );
    return { handled: true };
  }

  _playLovelyKiss(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const lipMat = this._flatMat(0xe11d48, { roughness: 0.55 });
    const heartMat = this._flatMat(0xf472b6, { roughness: 0.62 });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();

    const lips = new THREE.Mesh(geos.lips, lipMat);
    this._faceDir(lips, dir);
    root.add(lips);

    const trailHearts = [];
    const tCount = animOff ? 2 : 3;
    for (let i = 0; i < tCount; i++) {
      const h = new THREE.Mesh(geos.heart, i % 2 === 0 ? heartMat : lipMat);
      h.userData = { delay: 0.06 + i * 0.08 };
      h.scale.setScalar(0.58);
      root.add(h);
      trailHearts.push(h);
    }

    const halo = new THREE.Group();
    halo.position.copy(toC).add(new THREE.Vector3(0, 0.58, 0));
    const haloHearts = [];
    for (let i = 0; i < 4; i++) {
      const hh = new THREE.Mesh(geos.heart, i % 2 === 0 ? heartMat : lipMat);
      hh.userData = { a: (i / 4) * Math.PI * 2 };
      hh.scale.setScalar(0.55);
      halo.add(hh);
      haloHearts.push(hh);
    }
    root.add(halo);

    this._add(
      root,
      0.56 * durScale,
      (t) => {
        const flyT = Math.min(1, t * 1.45);
        lips.position.lerpVectors(fromC, toC, flyT);
        lips.position.y += 0.25 + Math.sin(flyT * Math.PI) * 0.28;
        lips.scale.setScalar(Math.max(0.01, Math.sin(flyT * Math.PI) * 1.25));
        for (const h of trailHearts) {
          const lt = Math.min(1, Math.max(0, (t - h.userData.delay) / 0.65));
          h.position.lerpVectors(fromC, toC, lt);
          h.position.y += 0.35 + Math.sin(lt * Math.PI) * 0.32;
          h.rotation.y = lt * 6;
          h.scale.setScalar(0.6 * Math.sin(lt * Math.PI));
          h.visible = t >= h.userData.delay;
        }
        const popT = Math.max(0, (t - 0.45) / 0.55);
        halo.visible = t >= 0.45;
        for (const hh of haloHearts) {
          const a = hh.userData.a + popT * 7;
          hh.position.set(Math.cos(a) * 0.55, Math.sin(popT * Math.PI) * 0.16, Math.sin(a) * 0.55);
          hh.rotation.y = -a;
          hh.scale.setScalar(0.58 * Math.sin(popT * Math.PI));
        }
      },
      [lipMat, heartMat]
    );
    return { handled: true };
  }

  _playDisableLock(phase, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const steelMat = this._flatMat(0x94a3b8, { roughness: 0.35, metalness: 0.65 });
    const darkMat = this._flatMat(0x1e293b, { roughness: 0.85 });
    const redMat = this._flatMat(0xef4444, { roughness: 0.68, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);

    const padlock = new THREE.Group();
    const body = new THREE.Mesh(geos.box, steelMat);
    body.scale.set(0.52, 0.46, 0.22);
    const keyhole = new THREE.Mesh(geos.octa, darkMat);
    keyhole.position.set(0, -0.02, 0.12);
    keyhole.scale.set(0.12, 0.18, 0.08);
    const shackle = new THREE.Mesh(geos.lockShackle, steelMat);
    shackle.position.y = 0.22;
    padlock.add(body, keyhole, shackle);

    const ring = new THREE.Mesh(geos.ringHex, redMat);
    const bar1 = new THREE.Mesh(geos.box, redMat);
    bar1.rotation.z = Math.PI * 0.25;
    bar1.scale.set(1.25, 0.1, 0.1);
    const bar2 = new THREE.Mesh(geos.box, redMat);
    bar2.rotation.z = -Math.PI * 0.25;
    bar2.scale.set(1.25, 0.1, 0.1);
    root.add(ring, bar1, bar2, padlock);

    this._add(
      root,
      0.54 * durScale,
      (t) => {
        const snap = Math.min(1, t * 2.2);
        shackle.position.y = 0.4 - snap * 0.18;
        const pop = Math.sin(t * Math.PI);
        padlock.scale.setScalar(Math.max(0.01, pop * 1.15));
        ring.scale.setScalar(1.35 - pop * 0.35);
        root.rotation.y = t * 1.6;
      },
      [steelMat, darkMat, redMat]
    );
    void animOff;
    return { handled: true };
  }

  _playMetronome(phase, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const woodMat = this._flatMat(0x92400e, { roughness: 0.78 });
    const goldMat = this._flatMat(0xfacc15, { roughness: 0.32, metalness: 0.7 });
    const faceMat = this._flatMat(0xfef3c7, { roughness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(fromC).add(new THREE.Vector3(0, 0.52, 0));

    const pyramid = new THREE.Mesh(geos.pyramid, woodMat);
    pyramid.position.y = 0.42;
    const plate = new THREE.Mesh(geos.box, faceMat);
    plate.position.set(0, 0.36, 0.18);
    plate.scale.set(0.24, 0.56, 0.04);

    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.14, 0.22);
    const arm = new THREE.Mesh(geos.cyl, goldMat);
    arm.position.y = 0.34;
    arm.scale.set(0.38, 0.7, 0.38);
    const weight = new THREE.Mesh(geos.octa, goldMat);
    weight.position.y = 0.54;
    weight.scale.setScalar(0.18);
    armPivot.add(arm, weight);

    const chimeL = new THREE.Mesh(geos.chevron, goldMat);
    chimeL.position.set(-0.55, 0.62, 0);
    chimeL.rotation.z = Math.PI * 0.5;
    chimeL.scale.setScalar(0.45);
    const chimeR = new THREE.Mesh(geos.chevron, goldMat);
    chimeR.position.set(0.55, 0.62, 0);
    chimeR.rotation.z = -Math.PI * 0.5;
    chimeR.scale.setScalar(0.45);
    root.add(pyramid, plate, armPivot, chimeL, chimeR);

    this._add(
      root,
      0.62 * durScale,
      (t) => {
        const wag = Math.sin(t * Math.PI * 6);
        armPivot.rotation.z = wag * 0.78;
        chimeL.scale.setScalar(Math.max(0.01, Math.max(0, wag) * 0.55));
        chimeR.scale.setScalar(Math.max(0.01, Math.max(0, -wag) * 0.55));
        root.scale.setScalar(Math.sin(t * Math.PI) * 1.15);
      },
      [woodMat, goldMat, faceMat]
    );
    void animOff;
    return { handled: true };
  }

  _playMimicMirror(phase, key, fromC, toC, durScale) {
    if (phase !== 'status' && phase !== 'travel') return null;
    const geos = this._ensureGeos();

    if (key === 'transform') {
      const pinkMat = this._flatMat(0xf472b6, { roughness: 0.55 });
      const lavMat = this._flatMat(0xd8b4fe, { roughness: 0.55 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const cubes = [];
      for (let i = 0; i < 8; i++) {
        const c = new THREE.Mesh(geos.box, i % 2 === 0 ? pinkMat : lavMat);
        c.userData = { a: (i / 8) * Math.PI * 2, y0: -0.42 + (i % 4) * 0.28 };
        c.scale.setScalar(0.24);
        root.add(c);
        cubes.push(c);
      }
      this._add(
        root,
        0.56 * durScale,
        (t) => {
          const r = 0.62 * Math.sin(t * Math.PI);
          for (const c of cubes) {
            const a = c.userData.a + t * 9;
            c.position.set(Math.cos(a) * r, c.userData.y0 + t * 0.45, Math.sin(a) * r);
            c.rotation.set(t * 7, a, t * 5);
            c.scale.setScalar(0.26 * Math.sin(t * Math.PI));
          }
        },
        [pinkMat, lavMat]
      );
      return { handled: true };
    }

    if (key === 'conversion') {
      const cyanMat = this._flatMat(0x22d3ee, { roughness: 0.4 });
      const magMat = this._flatMat(0xe879f9, { roughness: 0.4 });
      const root = new THREE.Group();
      root.position.copy(fromC);
      const polys = [];
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(i % 2 === 0 ? geos.octa : geos.shieldPlate, i % 2 === 0 ? cyanMat : magMat);
        p.userData = { a: (i / 6) * Math.PI * 2 };
        p.scale.setScalar(0.36);
        root.add(p);
        polys.push(p);
      }
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          for (const p of polys) {
            const a = p.userData.a + t * 8;
            p.position.set(Math.cos(a) * 0.72, Math.sin(t * 10 + a) * 0.28, Math.sin(a) * 0.72);
            p.rotation.set(t * 6, a, t * 8);
            p.scale.setScalar(0.38 * Math.sin(t * Math.PI));
          }
        },
        [cyanMat, magMat]
      );
      return { handled: true };
    }

    if (key === 'mirrormove') {
      const glassMat = this._flatMat(0xe0f2fe, {
        roughness: 0.22,
        metalness: 0.55,
        transparent: true,
        opacity: 0.78,
      });
      const beamMat = this._flatMat(0xf472b6, { roughness: 0.4 });
      const root = new THREE.Group();
      const dir = toC.clone().sub(fromC);
      const dist = Math.max(0.5, dir.length());
      const shield = new THREE.Mesh(geos.shieldPlate, glassMat);
      shield.position.copy(fromC);
      this._faceDir(shield, dir.clone().normalize());
      shield.rotateX(Math.PI * 0.5);
      shield.scale.setScalar(1.45);
      const beam = new THREE.Mesh(geos.cyl, beamMat);
      beam.position.copy(fromC.clone().lerp(toC, 0.5));
      this._faceDir(beam, dir.clone().normalize());
      beam.rotateX(Math.PI * 0.5);
      beam.scale.set(0.9, dist, 0.9);
      root.add(shield, beam);
      this._add(
        root,
        0.52 * durScale,
        (t) => {
          const p = Math.sin(t * Math.PI);
          shield.scale.setScalar(1.45 * p);
          beam.scale.set(0.95 * p, dist, 0.95 * p);
        },
        [glassMat, beamMat]
      );
      return { handled: true };
    }

    // mimic: floating golden echo-bubble prism drifting from target to attacker
    const goldMat = this._flatMat(0xfef08a, { roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.8 });
    const ringMat = this._flatMat(0xfbbf24, { roughness: 0.45, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const prism = new THREE.Mesh(geos.icosa, goldMat);
    const ring = new THREE.Mesh(geos.ringHex, ringMat);
    root.add(prism, ring);
    this._add(
      root,
      0.52 * durScale,
      (t) => {
        root.position.lerpVectors(toC, fromC, t);
        root.position.y += Math.sin(t * Math.PI) * 0.45;
        prism.rotation.y = t * 8;
        ring.rotation.x = t * 6;
        root.scale.setScalar(Math.sin(t * Math.PI) * 1.05);
      },
      [goldMat, ringMat]
    );
    return { handled: true };
  }

  _playSubstituteDoll(phase, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const greenMat = this._flatMat(0x22c55e, { roughness: 0.8 });
    const bellyMat = this._flatMat(0xfef3c7, { roughness: 0.82 });
    const eyeMat = this._flatMat(0x1e293b, { roughness: 0.85 });
    const puffMat = this._flatMat(0xe2e8f0, { roughness: 0.9 });
    const root = new THREE.Group();
    root.position.copy(fromG);

    const doll = new THREE.Group();
    const body = new THREE.Mesh(geos.icosa, greenMat);
    body.position.y = 0.42;
    body.scale.set(0.72, 0.82, 0.65);
    const belly = new THREE.Mesh(geos.shieldPlate, bellyMat);
    belly.position.set(0, 0.42, 0.28);
    belly.rotation.x = Math.PI * 0.5;
    belly.scale.set(0.55, 0.8, 0.65);
    const head = new THREE.Mesh(geos.icosa, greenMat);
    head.position.y = 0.92;
    head.scale.set(0.62, 0.54, 0.58);
    const snout = new THREE.Mesh(geos.icosa, greenMat);
    snout.position.set(0, 0.88, 0.26);
    snout.scale.set(0.32, 0.24, 0.34);
    const tail = new THREE.Mesh(geos.coneUnit, greenMat);
    tail.position.set(0, 0.25, -0.35);
    tail.rotation.x = -0.95;
    tail.scale.set(0.55, 0.55, 0.55);
    doll.add(body, belly, head, snout, tail);

    for (const s of [-0.18, 0.18]) {
      const ear = new THREE.Mesh(geos.coneUnit, greenMat);
      ear.position.set(s * 0.95, 1.18, 0.02);
      ear.rotation.z = s > 0 ? -0.38 : 0.38;
      ear.scale.set(0.35, 0.42, 0.35);
      const eye = new THREE.Mesh(geos.octa, eyeMat);
      eye.position.set(s * 0.72, 0.98, 0.25);
      eye.scale.set(0.08, 0.08, 0.08);
      const arm = new THREE.Mesh(geos.icosa, greenMat);
      arm.position.set(s * 1.9, 0.5, 0.06);
      arm.scale.set(0.24, 0.18, 0.18);
      const foot = new THREE.Mesh(geos.icosa, greenMat);
      foot.position.set(s * 1.25, 0.1, 0.12);
      foot.scale.set(0.26, 0.14, 0.32);
      doll.add(ear, eye, arm, foot);
    }
    root.add(doll);

    const puffs = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, puffMat);
      p.userData = { a: (i / n) * Math.PI * 2 };
      root.add(p);
      puffs.push(p);
    }

    this._add(
      root,
      0.58 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        doll.scale.setScalar(Math.max(0.01, pop * 1.12));
        doll.rotation.y = t * 2.5;
        for (const p of puffs) {
          const r = 0.25 + t * 0.78;
          p.position.set(Math.cos(p.userData.a) * r, 0.2 + Math.sin(t * Math.PI) * 0.25, Math.sin(p.userData.a) * r);
          p.scale.setScalar(0.32 * (1 - t * 0.65));
        }
      },
      [greenMat, bellyMat, eyeMat, puffMat]
    );
    void fromC;
    return { handled: true };
  }

  _playTeleportWarp(phase, fromG, fromC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const cyanMat = this._flatMat(0x38bdf8, { roughness: 0.45, side: THREE.DoubleSide });
    const vioMat = this._flatMat(0xc084fc, { roughness: 0.45, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const gates = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const ring = new THREE.Mesh(geos.ringHex, i % 2 === 0 ? cyanMat : vioMat);
      ring.rotation.x = Math.PI * 0.5;
      const edge = new THREE.Mesh(geos.ringEdge, i % 2 === 0 ? vioMat : cyanMat);
      edge.rotation.x = Math.PI * 0.5;
      grp.add(ring, edge);
      grp.userData = { y0: 0.14 + i * 0.24 };
      root.add(grp);
      gates.push(grp);
    }
    this._add(
      root,
      0.5 * durScale,
      (t) => {
        for (let i = 0; i < gates.length; i++) {
          gates[i].position.y = gates[i].userData.y0 + t * 1.15;
          gates[i].scale.setScalar(Math.max(0.05, 1.25 - t * 1.05));
          gates[i].rotation.y = t * (i % 2 === 0 ? 10 : -10);
        }
      },
      [cyanMat, vioMat]
    );
    void fromC;
    return { handled: true };
  }

  _playMistHaze(phase, key, fromG, fromC, toG, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const isMist = key === 'mist';
    const matA = this._flatMat(isMist ? 0xbae6fd : 0x94a3b8, { roughness: 0.9, transparent: true, opacity: 0.72 });
    const matB = this._flatMat(isMist ? 0xe0f2fe : 0x7c3aed, { roughness: 0.9, transparent: true, opacity: 0.65 });
    const root = new THREE.Group();
    const puffs = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? matA : matB);
      const base = isMist ? fromG : i < n / 2 ? fromG : toG;
      const a = (i / n) * Math.PI * 2;
      p.userData = { base, dx: Math.cos(a) * (0.45 + (i % 3) * 0.22), dz: Math.sin(a) * (0.45 + (i % 3) * 0.22), sc: 0.42 + (i % 2) * 0.16 };
      root.add(p);
      puffs.push(p);
    }
    this._add(
      root,
      0.62 * durScale,
      (t) => {
        for (const p of puffs) {
          p.position.set(p.userData.base.x + p.userData.dx * (0.35 + t), p.userData.base.y + 0.18 + Math.sin(t * Math.PI) * 0.22, p.userData.base.z + p.userData.dz * (0.35 + t));
          p.rotation.y = t * 2.5;
          p.scale.setScalar(p.userData.sc * Math.sin(t * Math.PI));
        }
      },
      [matA, matB]
    );
    void fromC;
    void toC;
    return { handled: true };
  }

  _playScreenWall(phase, key, fromG, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const isReflect = key === 'reflect';
    const panelMat = this._flatMat(isReflect ? 0xf59e0b : 0x38bdf8, {
      roughness: 0.32,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    });
    const trimMat = this._flatMat(isReflect ? 0xfef08a : 0xe0f2fe, { roughness: 0.45, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const dir = toC.clone().sub(fromC);
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
    dir.normalize();
    root.position.copy(fromG).addScaledVector(dir, 0.85);
    this._faceDir(root, dir);

    const panels = [];
    for (let i = -1; i <= 1; i++) {
      const p = new THREE.Mesh(geos.shieldPlate, panelMat);
      p.rotation.x = Math.PI * 0.5;
      p.rotation.z = i * 0.3;
      p.position.set(i * 0.68, 0.68, Math.abs(i) * -0.16);
      const edge = new THREE.Mesh(geos.ringHex, trimMat);
      edge.rotation.x = Math.PI * 0.5;
      edge.scale.setScalar(0.68);
      p.add(edge);
      root.add(p);
      panels.push(p);
    }
    this._add(
      root,
      0.56 * durScale,
      (t) => {
        const rise = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
        const fade = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
        for (const p of panels) {
          p.position.y = 0.68 * rise;
          p.scale.set(1.05 * fade, 1.0 * fade, 1.45 * rise * fade);
        }
      },
      [panelMat, trimMat]
    );
    void animOff;
    return { handled: true };
  }

  _playFlashBurst(phase, fromC, toC, durScale, animOff) {
    if (phase !== 'status') return null;
    const geos = this._ensureGeos();
    const goldMat = this._flatMat(0xfde047, { roughness: 0.45 });
    const creamMat = this._flatMat(0xfef9c3, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(fromC.clone().lerp(toC, 0.5));

    const star12 = new THREE.Mesh(geos.star12, goldMat);
    star12.scale.setScalar(1.35);
    const core = new THREE.Mesh(geos.octa, creamMat);
    core.scale.setScalar(0.55);
    const rays = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const ray = new THREE.Mesh(geos.spire, i % 2 === 0 ? creamMat : goldMat);
      const a = (i / n) * Math.PI * 2;
      ray.userData = { a };
      ray.rotation.z = a - Math.PI * 0.5;
      ray.scale.set(0.65, 1.2, 0.65);
      root.add(ray);
      rays.push(ray);
    }
    root.add(star12, core);

    this._add(
      root,
      0.46 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        star12.rotation.z = t * 5;
        star12.scale.setScalar(Math.max(0.01, pop * 1.65));
        core.rotation.y = t * 8;
        core.scale.setScalar(Math.max(0.01, pop * 0.72));
        for (const r of rays) {
          r.position.set(Math.cos(r.userData.a) * (0.25 + t * 0.65), Math.sin(r.userData.a) * (0.25 + t * 0.65), 0);
          r.scale.setScalar(Math.max(0.01, pop * 0.85));
        }
      },
      [goldMat, creamMat]
    );
    return { handled: true };
  }

  dispose() {
    for (const mat of this._matCache.values()) {
      mat?.dispose?.();
    }
    this._matCache.clear();
    if (!this._geos) return;
    for (const geo of Object.values(this._geos)) {
      geo?.dispose?.();
    }
    this._geos = null;
  }
}
