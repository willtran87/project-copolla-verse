import * as THREE from 'three';

const PHYSICAL_KEYS = new Set([
  'bite', 'crunch', 'hyperfang', 'superfang', 'lick',
  'vicegrip', 'clamp', 'guillotine', 'crabhammer', 'scratch', 'slash', 'cut', 'furyswipes', 'karatechop', 'doubleslap', 'pound', 'wrap', 'bind', 'constrict',
  'megapunch', 'firepunch', 'icepunch', 'thunderpunch', 'dizzypunch', 'cometpunch', 'machpunch',
  'megakick', 'highjumpkick', 'hijumpkick', 'jumpkick', 'rollingkick', 'lowkick', 'doublekick',
  'horndrill', 'drillpeck', 'hornattack', 'peck', 'furyattack', 'pinmissile', 'twineedle', 'spikecannon', 'poisonsting',
  'tackle', 'takedown', 'doubleedge', 'slam', 'strength', 'struggle', 'thrash', 'rage', 'bide', 'counter', 'submission', 'seismictoss', 'stomp', 'bodyslam', 'headbutt', 'skullbash', 'quickattack', 'boneclub', 'bonemerang', 'payday', 'barrage', 'eggbomb', 'swift', 'explosion', 'selfdestruct',
  'rockthrow', 'rockslide', 'earthquake', 'fissure', 'dig', 'gust', 'whirlwind', 'razorwind', 'wingattack', 'skyattack', 'fly',
  'swordsdance', 'tailwhip', 'sandattack', 'stringshot', 'doubleteam', 'splash', 'sharpen', 'focusenergy', 'agility', 'minimize', 'substitute', 'metronome', 'mimic', 'mirrormove', 'transform', 'conversion', 'growl', 'roar', 'screech', 'supersonic', 'leer', 'glare', 'sing', 'lovelykiss', 'disable', 'harden', 'withdraw', 'defensecurl', 'recover', 'softboiled', 'rest', 'flash',
]);

const ELEMENTAL_KEYS = new Set([
  'ember', 'flamethrower', 'firespin', 'fireblast',
  'watergun', 'hydropump', 'bubble', 'bubblebeam', 'surf', 'waterfall',
  'thundershock', 'thunderbolt', 'thunder', 'thunderwave', 'voltsurge',
  'icebeam', 'blizzard', 'aurorabeam', 'mist', 'haze',
  'vinewhip', 'lotuswhip', 'razorleaf', 'petaldance', 'solarbeam', 'absorb', 'megadrain', 'gigadrain', 'leechlife', 'leechseed', 'sleeppowder', 'poisonpowder', 'stunspore', 'spore', 'growth',
  'acid', 'sludge', 'sludgebomb', 'smog', 'poisongas', 'toxic', 'smokescreen', 'acidarmor',
  'confusion', 'psybeam', 'psychic', 'psywave', 'hypnosis', 'nightshade', 'dreameater', 'confuseray', 'shadowball', 'meditate', 'amnesia', 'barrier', 'reflect', 'lightscreen', 'teleport',
  'hyperbeam', 'sonicboom', 'triattack', 'dragonrage', 'dragonbreath', 'dracopulse', 'outrage', 'twister',
]);

export const BESPOKE_SIGNATURE_KEYS = new Set([...PHYSICAL_KEYS, ...ELEMENTAL_KEYS]);

let _playPhysicalVfx = null;
let _playElementalVfx = null;
let _bespokeLoadPromise = null;

/** Lazily load bespoke physical and elemental move VFX modules once. */
export function ensureBespokeVfxLoaded() {
  if (_playPhysicalVfx && _playElementalVfx) {
    return Promise.resolve(true);
  }
  if (!_bespokeLoadPromise) {
    _bespokeLoadPromise = Promise.all([
      import('./vfxPhysical.js'),
      import('./vfxElemental.js'),
    ])
      .then(([physMod, elemMod]) => {
        _playPhysicalVfx = physMod.playPhysicalVfx;
        _playElementalVfx = elemMod.playElementalVfx;
        return true;
      })
      .catch((err) => {
        _bespokeLoadPromise = null;
        throw err;
      });
  }
  return _bespokeLoadPromise;
}

function normalizeKey(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function cleanMoveKey(move, opts = {}) {
  const candidates = [];
  if (typeof move === 'string') {
    candidates.push(move);
  } else if (move && typeof move === 'object') {
    if (move.name) candidates.push(move.name);
    if (move.id) candidates.push(move.id);
  }
  if (opts?.move && opts.move !== move) {
    if (typeof opts.move === 'string') {
      candidates.push(opts.move);
    } else if (typeof opts.move === 'object') {
      if (opts.move.name) candidates.push(opts.move.name);
      if (opts.move.id) candidates.push(opts.move.id);
    }
  }
  for (const raw of candidates) {
    const key = normalizeKey(raw);
    if (key && BESPOKE_SIGNATURE_KEYS.has(key)) return key;
  }
  return candidates.length > 0 ? normalizeKey(candidates[0]) : '';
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

function makeSnowflakeShape() {
  const s = new THREE.Shape();
  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + Math.PI * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const py = ca;
    const nextA = ((i + 0.5) / arms) * Math.PI * 2 + Math.PI * 0.5;
    const pts = [
      [ca * 0.16 + px * 0.032, sa * 0.16 + py * 0.032],
      [ca * 0.21 + px * 0.11, sa * 0.21 + py * 0.11],
      [ca * 0.26 + px * 0.08, sa * 0.26 + py * 0.08],
      [ca * 0.23 + px * 0.032, sa * 0.23 + py * 0.032],
      [ca * 0.34, sa * 0.34],
      [ca * 0.23 - px * 0.032, sa * 0.23 - py * 0.032],
      [ca * 0.26 - px * 0.08, sa * 0.26 - py * 0.08],
      [ca * 0.21 - px * 0.11, sa * 0.21 - py * 0.11],
      [ca * 0.16 - px * 0.032, sa * 0.16 - py * 0.032],
      [Math.cos(nextA) * 0.09, Math.sin(nextA) * 0.09],
    ];
    for (let j = 0; j < pts.length; j++) {
      const [x, y] = pts[j];
      if (i === 0 && j === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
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

function makeFeatherShape() {
  const s = new THREE.Shape();
  const pts = [
    [0.01, 0.28],
    [0.09, 0.15],
    [0.11, 0.02],
    [0.05, -0.02],
    [0.10, -0.08],
    [0.07, -0.18],
    [0.02, -0.24],
    [0.015, -0.30],
    [-0.015, -0.30],
    [-0.02, -0.22],
    [-0.08, -0.14],
    [-0.10, 0.0],
    [-0.05, 0.04],
    [-0.09, 0.10],
    [-0.06, 0.20],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeWaveShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.68, 0.0);
  s.lineTo(0.48, 0.0);
  s.lineTo(0.24, 0.46);
  s.lineTo(-0.04, 0.86);
  s.lineTo(-0.36, 1.06);
  s.lineTo(-0.64, 0.92);
  s.lineTo(-0.52, 0.74);
  s.lineTo(-0.28, 0.82);
  s.lineTo(-0.14, 0.56);
  s.lineTo(-0.28, 0.28);
  s.lineTo(-0.50, 0.10);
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
    [0, 0.50],
    [0.09, 0.22],
    [0.15, -0.04],
    [0.11, -0.28],
    [0, -0.36],
    [-0.11, -0.28],
    [-0.15, -0.04],
    [-0.09, 0.22],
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

function makeChamferOctagonShape(r = 0.5) {
  const s = new THREE.Shape();
  const c = r * 0.42;
  const pts = [
    [-c, r],
    [c, r],
    [r, c],
    [r, -c],
    [c, -r],
    [-c, -r],
    [-r, -c],
    [-r, c],
  ];
  pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function makeSoleShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.12, 0.22],
    [0.12, 0.22],
    [0.18, 0.08],
    [0.13, -0.05],
    [0.15, -0.16],
    [0.09, -0.24],
    [-0.09, -0.24],
    [-0.15, -0.16],
    [-0.13, -0.05],
    [-0.18, 0.08],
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
    this._ringGeoCache = new Map();
    this._ctx = null;
  }

  prewarm() {
    this._ensureGeos();
    ensureBespokeVfxLoaded().catch(() => {});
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

    const normalizeUnit = (geo, sx = 1, sy = 1, sz = 1) => {
      geo.center();
      geo.computeBoundingBox();
      const size = new THREE.Vector3();
      geo.boundingBox.getSize(size);
      geo.scale(
        size.x > 1e-5 ? sx / size.x : 1,
        size.y > 1e-5 ? sy / size.y : 1,
        size.z > 1e-5 ? sz / size.z : 1
      );
      return geo;
    };

    const fangGeo = new THREE.ConeGeometry(0.085, 0.34, 5);
    fangGeo.translate(0, 0.17, 0);

    const clawTriGeo = new THREE.ConeGeometry(0.11, 0.46, 3);
    clawTriGeo.translate(0, 0.23, 0);

    const dragonHornGeo = new THREE.ConeGeometry(0.12, 0.54, 5);
    dragonHornGeo.translate(0, 0.27, 0);

    const spireGeo = new THREE.ConeGeometry(0.18, 0.96, 5);
    spireGeo.translate(0, 0.48, 0);

    const coneUnitGeo = new THREE.ConeGeometry(0.24, 0.72, 6);
    coneUnitGeo.translate(0, 0.36, 0);

    const drillConeGeo = new THREE.ConeGeometry(0.26, 0.95, 6);
    drillConeGeo.rotateX(Math.PI * 0.5);

    const needleGeo = new THREE.ConeGeometry(0.055, 0.42, 5);
    needleGeo.rotateX(Math.PI * 0.5);

    const swordBladeGeo = new THREE.ConeGeometry(0.055, 0.64, 4);
    swordBladeGeo.translate(0, 0.32, 0);

    const unitCyl = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6);
    const ringHexGeo = new THREE.RingGeometry(0.66, 0.76, 8);
    const ringEdgeGeo = new THREE.EdgesGeometry(ringHexGeo);

    const boulderGeo = new THREE.DodecahedronGeometry(0.4, 0);
    boulderGeo.scale(1.12, 0.86, 1.0);

    const skullDomeGeo = new THREE.DodecahedronGeometry(0.46, 0);
    skullDomeGeo.scale(0.92, 0.96, 1.12);

    const dropGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.32),
        new THREE.Vector2(0.24, -0.26),
        new THREE.Vector2(0.34, -0.08),
        new THREE.Vector2(0.21, 0.14),
        new THREE.Vector2(0.08, 0.30),
        new THREE.Vector2(0.0, 0.44),
      ],
      6
    );

    const mushroomCapGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.34),
        new THREE.Vector2(0.42, 0.28),
        new THREE.Vector2(0.68, 0.08),
        new THREE.Vector2(0.74, -0.06),
        new THREE.Vector2(0.58, -0.08),
        new THREE.Vector2(0.18, 0.02),
      ],
      8
    );

    const eggHalfTopGeo = new THREE.SphereGeometry(0.46, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.52);
    eggHalfTopGeo.scale(0.92, 1.18, 0.92);

    const eggHalfBotGeo = new THREE.SphereGeometry(0.46, 8, 4, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
    eggHalfBotGeo.scale(0.92, 1.12, 0.92);

    const crossBarGeo = normalizeUnit(extrude(makeChamferOctagonShape(0.45), 0.72, 0.08), 1, 1, 1);
    const palmSlabGeo = normalizeUnit(extrude(makeChamferOctagonShape(0.46), 0.78, 0.09), 1, 1, 1);
    const footStampGeo = normalizeUnit(extrude(makeSoleShape(), 0.22, 0.03), 0.36, 0.28, 0.44);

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
      wave: extrude(makeWaveShape(), 1.15, 0.02),
      bolt: extrude(makeBoltShape(), 0.08, 0.018),
      note: extrude(makeNoteShape(), 0.05, 0.012),
      shieldPlate: new THREE.CylinderGeometry(0.45, 0.45, 0.06, 6),
      torusCoil: new THREE.TorusGeometry(0.62, 0.034, 4, 12),
      shellDome: new THREE.SphereGeometry(0.68, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.58),
      bootWedge: new THREE.BoxGeometry(0.32, 0.24, 0.56),
      fistSlab: new THREE.DodecahedronGeometry(0.38, 0),
      chevron: extrude(makeChevronShape(), 0.07, 0.018),
      questionMark: extrude(makeQuestionShape(), 0.09, 0.02),
      zigzag: extrude(makeZigzagShape(), 0.06, 0.014),
      flameTongue: extrude(makeFlameTongueShape(), 0.06, 0.015),
      heart: extrude(makeHeartShape(), 0.09, 0.02),
      lips: extrude(makeLipsShape(), 0.1, 0.025),
      doubleNote: extrude(makeDoubleNoteShape(), 0.05, 0.012),
      wingBlade: extrude(makeWingShape(), 0.05, 0.015),
      star12: extrude(makeStarShape(0.46, 0.18, 12), 0.08, 0.02),
      lockShackle: new THREE.TorusGeometry(0.24, 0.055, 5, 8, Math.PI),
      pyramid: new THREE.ConeGeometry(0.42, 0.88, 4),
      watchDisc: new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8),
      eggGeo: new THREE.SphereGeometry(0.28, 7, 5),
      // 14 Wave 1-2 sculpted low-poly geometries
      snowflake: extrude(makeSnowflakeShape(), 0.05, 0.012),
      mushroomCap: mushroomCapGeo,
      clawTri: clawTriGeo,
      dragonHorn: dragonHornGeo,
      boulder: boulderGeo,
      drop: dropGeo,
      crossBar: crossBarGeo,
      skullDome: skullDomeGeo,
      feather: extrude(makeFeatherShape(), 0.025, 0.008),
      reticleRing: new THREE.TorusGeometry(0.66, 0.026, 4, 8),
      eggHalfTop: eggHalfTopGeo,
      eggHalfBot: eggHalfBotGeo,
      palmSlab: palmSlabGeo,
      footStamp: footStampGeo,
    };
    for (const geo of Object.values(this._geos)) {
      if (geo) {
        geo.userData = geo.userData || {};
        geo.userData.shared = true;
      }
    }
    return this._geos;
  }

  _flatMat(color, opts = {}) {
    return this._lambert(color, opts);
  }

  _lambert(color, opts = {}) {
    const {
      emissive = color,
      emissiveIntensity = 0.34,
      transparent = false,
      opacity = 1,
      side = THREE.FrontSide,
      depthWrite = true,
      dynamicOpacity = false,
    } = opts;
    const clampedEI = Math.min(0.44, Math.max(0, emissiveIntensity));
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
      mat.userData = mat.userData || {};
      mat.userData.shared = true;
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _lineMat(color, opacity = 0.9) {
    const m = new THREE.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
    });
    m._uncached = true;
    return m;
  }

  _makeGroundRing(color, rInner = 0.58, rOuter = 0.76) {
    const key = `${Number(rInner).toFixed(3)}:${Number(rOuter).toFixed(3)}`;
    let geo = this._ringGeoCache.get(key);
    if (!geo) {
      geo = new THREE.RingGeometry(rInner, rOuter, 8);
      geo.userData = geo.userData || {};
      geo.userData.shared = true;
      this._ringGeoCache.set(key, geo);
    }
    const mat = this._flatMat(color, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    return mesh;
  }

  _trackMats(mats, mesh) {
    const uncached = new Set();
    const collectMat = (m) => {
      if (!m || m.userData?.shared) return;
      if (m._uncached || typeof m.dispose === 'function') {
        if (!m.userData?.shared) {
          uncached.add(m);
        }
      }
      for (const texKey of ['map', 'alphaMap', 'emissiveMap']) {
        const tex = m[texKey];
        if (tex && !tex.userData?.shared && typeof tex.dispose === 'function') {
          uncached.add(tex);
        }
      }
    };
    if (Array.isArray(mats)) {
      for (const item of mats) {
        if (!item || item.userData?.shared) continue;
        if (item.isMaterial) collectMat(item);
        else if (typeof item.dispose === 'function') uncached.add(item);
      }
    }
    if (mesh && typeof mesh.traverse === 'function') {
      mesh.traverse((child) => {
        const g = child?.geometry;
        if (g && !g.userData?.shared && typeof g.dispose === 'function') {
          uncached.add(g);
        }
        const m = child?.material;
        if (Array.isArray(m)) {
          for (const item of m) collectMat(item);
        } else if (m) {
          collectMat(m);
        }
      });
    }
    if (uncached.size === 0) return () => {};
    return () => {
      for (const d of uncached) d.dispose();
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
      dispose: this._trackMats(mats, mesh),
    });
  }

  _faceDir(obj, dir) {
    if (!dir || dir.lengthSq() < 1e-8) return;
    const target = obj.position.clone().add(dir);
    obj.lookAt(target);
  }

  _getCtx() {
    const geos = this._ensureGeos();
    if (this._ctx) return this._ctx;
    // Family modules import what they need from 'three' themselves: passing the namespace
    // object around as a value would defeat three-vendor tree-shaking.
    this._ctx = {
      geos,
      ctrl: this.ctrl,
      flatMat: (color, opts) => this._flatMat(color, opts),
      lineMat: (color, opacity) => this._lineMat(color, opacity),
      add: (mesh, duration, onUpdate, disposables) => this._add(mesh, duration, onUpdate, disposables),
      faceDir: (obj, dir) => this._faceDir(obj, dir),
      makeGroundRing: (color, rInner, rOuter) => this._makeGroundRing(color, rInner, rOuter),
      shake: (amp, dur) => this.ctrl?._shake?.(amp, dur),
      cameraPulse: (fovDelta, dur) => this.ctrl?._cameraPulse?.(fovDelta, dur),
    };
    return this._ctx;
  }

  playBespoke(phase, move, fromPos, toPos, opts = {}) {
    const key = cleanMoveKey(move, opts);
    if (!key || !BESPOKE_SIGNATURE_KEYS.has(key)) return null;

    if (!_playPhysicalVfx || !_playElementalVfx) {
      ensureBespokeVfxLoaded().catch(() => {});
      return null;
    }

    const animOff = Boolean(opts.animOff);
    const durScale = animOff ? 0.34 : 1.0;
    const fromSplit = this._split(fromPos, true);
    const toSplit = this._split(toPos || fromPos, true);
    const ctx = this._getCtx();

    if (PHYSICAL_KEYS.has(key)) {
      return _playPhysicalVfx(
        ctx,
        phase,
        key,
        fromSplit.ground,
        fromSplit.center,
        toSplit.ground,
        toSplit.center,
        durScale,
        animOff,
        opts
      );
    }
    if (ELEMENTAL_KEYS.has(key)) {
      return _playElementalVfx(
        ctx,
        phase,
        key,
        fromSplit.ground,
        fromSplit.center,
        toSplit.ground,
        toSplit.center,
        durScale,
        animOff,
        opts
      );
    }
    return null;
  }

  dispose() {
    for (const mat of this._matCache.values()) {
      mat?.dispose?.();
    }
    this._matCache.clear();
    for (const geo of this._ringGeoCache.values()) {
      geo?.dispose?.();
    }
    this._ringGeoCache.clear();
    if (this._geos) {
      for (const geo of Object.values(this._geos)) {
        geo?.dispose?.();
      }
      this._geos = null;
    }
    this._ctx = null;
  }
}
