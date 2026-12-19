/**
 * pokeredInteriorBuilder submodule: custom room visual props (beds, TVs, planters, desks, plaques, gym statues, capsules, ...).
 * Split verbatim out of pokeredInteriorBuilder.js (pure refactor); import the public API from ../pokeredInteriorBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, getEmissiveMat, mergePartGeometries } from '../dungeonStyles.js';
import { S, interiorTileToLocal, sharedGeo } from './tileUtils.js';

// ---------------------------------------------------------------------------
// Custom Room Visual Props (Beds, TVs, Gym Statues, Capsules, Poster, Etc.)
// ---------------------------------------------------------------------------

function addDecorativeBed(group, x, z, blanketColor = 0xdc2626) {
  const frameMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const postMat = getStdMat(0x5c2b0e, { roughness: 0.74, flatShading: true });
  const sheetMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const quiltMat = getStdMat(blanketColor, { roughness: 0.84, flatShading: true });
  const quiltTrimMat = getStdMat(0xfecaca, { roughness: 0.84, flatShading: true });

  // Solid slatted wood bedframe box
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.30, 2.16), frameMat);
  frame.position.set(x, 0.15, z);
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);

  // Tall headboard + low footboard
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.86, 0.12), frameMat);
  headboard.position.set(x, 0.43, z - 1.03);
  headboard.castShadow = true;
  group.add(headboard);
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.16), postMat);
  headCap.position.set(x, 0.89, z - 1.03);
  group.add(headCap);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.48, 0.10), frameMat);
  footboard.position.set(x, 0.24, z + 1.04);
  footboard.castShadow = true;
  group.add(footboard);

  // Corner bedposts
  const postGeo = sharedGeo('bedPost', () => new THREE.BoxGeometry(0.11, 0.56, 0.11));
  for (const sx of [-0.52, 0.52]) {
    const pFoot = new THREE.Mesh(postGeo, postMat);
    pFoot.position.set(x + sx, 0.28, z + 1.04);
    group.add(pFoot);
  }

  // Mattress & white sheet
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.18, 1.96), sheetMat);
  mattress.position.set(x, 0.39, z + 0.01);
  mattress.receiveShadow = true;
  group.add(mattress);

  // Fluffy white pillow
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.38), sheetMat);
  pillow.position.set(x, 0.53, z - 0.70);
  pillow.castShadow = false;
  group.add(pillow);

  // Red quilt with folded white/blush collar
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 1.32), quiltMat);
  quilt.position.set(x, 0.49, z + 0.32);
  quilt.castShadow = false;
  group.add(quilt);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.18), quiltTrimMat);
  fold.position.set(x, 0.54, z - 0.28);
  group.add(fold);
}

function addDecorativeTv(group, x, z, withSnes = false) {
  const standMat = getStdMat(0x5c3416, { roughness: 0.78, flatShading: true });
  const shelfMat = getStdMat(0x3b210e, { roughness: 0.84, flatShading: true });
  const bodyMat = getStdMat(0x1e293b, { roughness: 0.62, flatShading: true });
  const bezelMat = getStdMat(0x334155, { roughness: 0.68, flatShading: true });
  const scrMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.42, { roughness: 0.22, flatShading: true });
  const antMat = getStdMat(0xcbd5e1, { roughness: 0.4, metalness: 0.4, flatShading: true });

  // Wooden TV cabinet stand with VCR bay
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.50, 0.68), standMat);
  stand.position.set(x, 0.25, z);
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  const standTop = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.74), shelfMat);
  standTop.position.set(x, 0.52, z);
  group.add(standTop);

  const vcr = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.06), bodyMat);
  vcr.position.set(x, 0.34, z + 0.33);
  group.add(vcr);
  const vcrLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), getEmissiveMat(0x22c55e, 0x16a34a, 0.55));
  vcrLed.position.set(x + 0.22, 0.35, z + 0.365);
  group.add(vcrLed);

  // CRT TV cabinet & glowing screen
  const tv = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.50), bodyMat);
  tv.position.set(x, 0.86, z - 0.04);
  tv.castShadow = true;
  group.add(tv);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.04), bezelMat);
  bezel.position.set(x, 0.87, z + 0.22);
  group.add(bezel);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.40, 0.03), scrMat);
  screen.position.set(x - 0.04, 0.88, z + 0.245);
  group.add(screen);

  // Side speaker & dial buttons
  const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.03), getStdMat(0x0f172a, { roughness: 0.9, flatShading: true }));
  speaker.position.set(x + 0.31, 0.88, z + 0.24);
  group.add(speaker);

  // Rabbit-ear antenna
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), antMat);
    ear.position.set(x + side * 0.14, 1.30, z - 0.08);
    ear.rotation.z = side * -0.45;
    group.add(ear);
  }

  if (withSnes) {
    const snes = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.32), getStdMat(0xcbd5e1, { roughness: 0.6, flatShading: true }));
    snes.position.set(x, 0.04, z + 0.62);
    group.add(snes);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.08), getStdMat(0x7c3aed, { roughness: 0.6, flatShading: true }));
    slot.position.set(x, 0.09, z + 0.60);
    group.add(slot);
  }
}

function addCornerPlanter(group, x, z, scale = 1.0, baseW = 0.92, baseD = 1.98) {
  // Floor-seated octagonal terracotta ficus pot + companion ceramic ferns (no dark rectangular coffin plinths!)
  const ficusGeo = sharedGeo('corner_planter_v1', () => {
    const saucer = new THREE.CylinderGeometry(0.36, 0.34, 0.05, 8);
    const pot = new THREE.CylinderGeometry(0.34, 0.25, 0.44, 8);
    const rim = new THREE.CylinderGeometry(0.38, 0.35, 0.07, 8);
    const soil = new THREE.CylinderGeometry(0.31, 0.31, 0.04, 8);
    const trunk = new THREE.CylinderGeometry(0.065, 0.095, 0.46, 6);
    const c1 = new THREE.DodecahedronGeometry(0.41, 0);
    const c2 = new THREE.DodecahedronGeometry(0.29, 0);
    const c3 = new THREE.DodecahedronGeometry(0.24, 0);
    const c4 = new THREE.DodecahedronGeometry(0.22, 0);
    const merged = mergePartGeometries([
      { geo: saucer, pos: [0, 0.025, 0], color: 0x7c2d12 },
      { geo: pot, pos: [0, 0.26, 0], color: 0xb45309 },
      { geo: rim, pos: [0, 0.485, 0], color: 0xc2410c },
      { geo: soil, pos: [0, 0.505, 0], color: 0x451a03 },
      { geo: trunk, pos: [0, 0.72, 0], color: 0x78350f },
      { geo: c1, pos: [0, 1.04, 0], color: 0x15803d },
      { geo: c2, pos: [0.17, 1.24, -0.09], color: 0x16a34a },
      { geo: c3, pos: [-0.15, 1.20, 0.11], color: 0x22c55e },
      { geo: c4, pos: [0.02, 1.40, 0.03], color: 0x22c55e },
    ]);
    [saucer, pot, rim, soil, trunk, c1, c2, c3, c4].forEach((g) => g.dispose());
    return merged;
  });
  const fernGeo = sharedGeo('corner_fern_v1', () => {
    const saucer = new THREE.CylinderGeometry(0.24, 0.22, 0.04, 8);
    const pot = new THREE.CylinderGeometry(0.21, 0.16, 0.28, 8);
    const rim = new THREE.CylinderGeometry(0.23, 0.21, 0.045, 8);
    const soil = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8);
    const f1 = new THREE.DodecahedronGeometry(0.21, 0);
    const f2 = new THREE.DodecahedronGeometry(0.15, 0);
    const f3 = new THREE.DodecahedronGeometry(0.14, 0);
    const merged = mergePartGeometries([
      { geo: saucer, pos: [0, 0.02, 0], color: 0x7c2d12 },
      { geo: pot, pos: [0, 0.18, 0], color: 0xf8fafc },
      { geo: rim, pos: [0, 0.32, 0], color: 0xe2e8f0 },
      { geo: soil, pos: [0, 0.33, 0], color: 0x451a03 },
      { geo: f1, pos: [0, 0.46, 0], color: 0x15803d },
      { geo: f2, pos: [0.12, 0.54, -0.06], color: 0x16a34a },
      { geo: f3, pos: [-0.11, 0.57, 0.08], color: 0x22c55e },
    ]);
    [saucer, pot, rim, soil, f1, f2, f3].forEach((g) => g.dispose());
    return merged;
  });
  const vMat = getStdMat(0xffffff, { roughness: 0.8, flatShading: true, vertexColors: true });

  const addPlant = (geo, px, pz, s) => {
    const m = new THREE.Mesh(geo, vMat);
    m.position.set(px, 0, pz);
    m.scale.setScalar(s);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };

  if (baseW > 1.3 && baseD > 1.3) {
    // 2×2 corner lounge cluster (joe_center, indigo_lobby)
    addPlant(ficusGeo, x - 0.18, z - 0.24, scale * 0.96);
    addPlant(fernGeo, x + 0.44, z + 0.30, scale * 1.05);
    addPlant(fernGeo, x - 0.38, z + 0.46, scale * 0.88);
  } else if (baseD > 1.3) {
    // 1×2 vertical corner pair (rival_house, fuji_house, celadon_mansion_roof_house, celadon_mansion_2f)
    addPlant(ficusGeo, x, z - 0.36, scale * 0.95);
    addPlant(fernGeo, x + 0.04, z + 0.52, scale * 0.96);
  } else {
    // Single-tile potted ficus (celadon_dept_roof)
    addPlant(ficusGeo, x, z, scale);
  }
}

function addBedroomCornerPlants(group, x, z) {
  const saucerMat = getStdMat(0x7c2d12, { roughness: 0.84, flatShading: true });
  const potMat = getStdMat(0xb45309, { roughness: 0.8, flatShading: true });
  const rimMat = getStdMat(0xc2410c, { roughness: 0.78, flatShading: true });
  const soilMat = getStdMat(0x451a03, { roughness: 0.92, flatShading: true });
  const trunkMat = getStdMat(0x78350f, { roughness: 0.86, flatShading: true });
  const leafDarkMat = getStdMat(0x15803d, { roughness: 0.78, flatShading: true });
  const leafMidMat = getStdMat(0x16a34a, { roughness: 0.78, flatShading: true });
  const leafLitMat = getStdMat(0x22c55e, { roughness: 0.78, flatShading: true });
  const creamPotMat = getStdMat(0xf8fafc, { roughness: 0.72, flatShading: true });

  // North half (6, 6): tall floor-seated indoor ficus tree in octagonal terracotta pot (no flat plinth slab)
  const fz = z - 0.36;
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.05, 8), saucerMat);
  saucer.position.set(x, 0.025, fz);
  saucer.receiveShadow = true;
  group.add(saucer);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.24, 0.46, 8), potMat);
  pot.position.set(x, 0.28, fz);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.07, 8), rimMat);
  rim.position.set(x, 0.525, fz);
  rim.castShadow = true;
  group.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 8), soilMat);
  soil.position.set(x, 0.545, fz);
  group.add(soil);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.52, 6), trunkMat);
  trunk.position.set(x, 0.80, fz);
  trunk.castShadow = true;
  group.add(trunk);

  const canopyClusters = [
    { pos: [0, 1.12, 0], r: 0.40, mat: leafDarkMat },
    { pos: [0.20, 1.28, -0.10], r: 0.29, mat: leafMidMat },
    { pos: [-0.18, 1.24, 0.14], r: 0.26, mat: leafLitMat },
    { pos: [0.02, 1.44, 0.04], r: 0.24, mat: leafLitMat },
  ];
  for (const c of canopyClusters) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 0), c.mat);
    leaf.position.set(x + c.pos[0], c.pos[1], fz + c.pos[2]);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    group.add(leaf);
  }

  // South half (6, 7): companion smaller cream-ceramic potted fern seated cleanly on the floor
  const sx = x + 0.04;
  const sz = z + 0.56;
  const smSaucer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 8), saucerMat);
  smSaucer.position.set(sx, 0.02, sz);
  smSaucer.receiveShadow = true;
  group.add(smSaucer);

  const smPot = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.28, 8), creamPotMat);
  smPot.position.set(sx, 0.18, sz);
  smPot.castShadow = true;
  smPot.receiveShadow = true;
  group.add(smPot);

  const smSoil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8), soilMat);
  smSoil.position.set(sx, 0.315, sz);
  group.add(smSoil);

  const fernClusters = [
    { pos: [0, 0.44, 0], r: 0.21, mat: leafDarkMat },
    { pos: [0.12, 0.52, -0.06], r: 0.15, mat: leafMidMat },
    { pos: [-0.11, 0.56, 0.08], r: 0.14, mat: leafLitMat },
  ];
  for (const c of fernClusters) {
    const frond = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r, 0), c.mat);
    frond.position.set(sx + c.pos[0], c.pos[1], sz + c.pos[2]);
    frond.castShadow = true;
    group.add(frond);
  }
}

function addTuckedDiningChair(group, x, z, yaw = 0, woodHex = 0x78350f, cushionHex = 0xb91c1c) {
  const geo = sharedGeo(`chair_${woodHex}_${cushionHex}`, () => {
    const leg = new THREE.BoxGeometry(0.06, 0.36, 0.06);
    const seat = new THREE.BoxGeometry(0.46, 0.06, 0.42);
    const cushion = new THREE.BoxGeometry(0.40, 0.04, 0.36);
    const stile = new THREE.BoxGeometry(0.06, 0.48, 0.06);
    const back = new THREE.BoxGeometry(0.44, 0.18, 0.05);
    const merged = mergePartGeometries([
      { geo: leg, pos: [-0.18, 0.18, -0.16], color: woodHex },
      { geo: leg, pos: [0.18, 0.18, -0.16], color: woodHex },
      { geo: leg, pos: [-0.18, 0.18, 0.16], color: woodHex },
      { geo: leg, pos: [0.18, 0.18, 0.16], color: woodHex },
      { geo: seat, pos: [0, 0.38, 0], color: woodHex },
      { geo: cushion, pos: [0, 0.42, 0], color: cushionHex },
      { geo: stile, pos: [-0.18, 0.64, -0.17], color: woodHex },
      { geo: stile, pos: [0.18, 0.64, -0.17], color: woodHex },
      { geo: back, pos: [0, 0.72, -0.17], color: woodHex },
    ]);
    [leg, seat, cushion, stile, back].forEach((g) => g.dispose());
    return merged;
  });
  const mesh = new THREE.Mesh(geo, getStdMat(0xffffff, { roughness: 0.78, flatShading: true, vertexColors: true }));
  mesh.position.set(x, 0, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function addDiningTableDressing(group, cx, cz, variant = 'home', horizontal = false) {
  const y = 0.725;
  const runnerColor = variant === 'rival' ? 0x2563eb : variant === 'fuji' ? 0x15803d : 0xdc2626;
  const runner = new THREE.Mesh(
    new THREE.BoxGeometry(horizontal ? 2.6 : 0.68, 0.015, horizontal ? 0.68 : 2.05),
    getStdMat(runnerColor, { roughness: 0.88, flatShading: true })
  );
  runner.position.set(cx, y, cz);
  group.add(runner);

  if (variant === 'rival') {
    // Tabletop Kanto Town Map (rolled tubes + open illustrated sheet)
    const mapMat = getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true });
    const map = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.02, 0.76), mapMat);
    map.position.set(cx, y + 0.012, cz - 0.12);
    map.rotation.y = 0.06;
    group.add(map);
    const land = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.01, 0.42), getStdMat(0x22c55e, { roughness: 0.88, flatShading: true }));
    land.position.set(cx + 0.04, y + 0.026, cz - 0.14);
    group.add(land);
    const sea = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.01, 0.46), getStdMat(0x38bdf8, { roughness: 0.6, flatShading: true }));
    sea.position.set(cx - 0.24, y + 0.025, cz - 0.10);
    group.add(sea);
    const redPin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), getStdMat(0xef4444, { roughness: 0.5, flatShading: true }));
    redPin.position.set(cx + 0.16, y + 0.04, cz - 0.16);
    group.add(redPin);
  } else {
    // Cozy teapot & two ceramic teacups
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 8), getStdMat(0xf8fafc, { roughness: 0.42, flatShading: true }));
    pot.position.set(cx, y + 0.09, cz);
    group.add(pot);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 8), getStdMat(runnerColor, { roughness: 0.45, flatShading: true }));
    lid.position.set(cx, y + 0.19, cz);
    group.add(lid);
    for (const sz of [-0.52, 0.52]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 7), getStdMat(0xfef3c7, { roughness: 0.45, flatShading: true }));
      cup.position.set(cx + (sz > 0 ? 0.16 : -0.16), y + 0.045, cz + sz);
      group.add(cup);
    }
  }
}

function addWallPlaque(group, x, z, { kind = 'diploma', y = 1.48, w = 1.02, h = 0.72, yaw = 0 } = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  group.add(grp);

  const frameColor = kind === 'town_map' ? 0x78350f : kind === 'photo' ? 0x451a03 : 0x92400e;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), getStdMat(frameColor, { roughness: 0.68, flatShading: true }));
  grp.add(frame);

  if (kind === 'town_map') {
    const sea = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(0x38bdf8, { roughness: 0.75, flatShading: true }));
    sea.position.z = 0.03;
    grp.add(sea);
    const kanto = new THREE.Mesh(new THREE.BoxGeometry((w - 0.24) * 0.78, (h - 0.22) * 0.62, 0.035), getStdMat(0x4ade80, { roughness: 0.85, flatShading: true }));
    kanto.position.set(0.06, 0.04, 0.035);
    grp.add(kanto);
    const mtn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.04), getStdMat(0x94a3b8, { roughness: 0.85, flatShading: true }));
    mtn.position.set(-0.08, 0.12, 0.038);
    grp.add(mtn);
    const route = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.042), getStdMat(0xef4444, { roughness: 0.7, flatShading: true }));
    route.position.set(0.05, -0.02, 0.04);
    grp.add(route);
  } else if (kind === 'diploma') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true }));
    paper.position.z = 0.03;
    grp.add(paper);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, h - 0.22, 0.032), getStdMat(0xca8a04, { roughness: 0.55, flatShading: true }));
    trim.position.z = 0.032;
    grp.add(trim);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, h - 0.28, 0.035), getStdMat(0xfffbeb, { roughness: 0.88, flatShading: true }));
    inner.position.z = 0.035;
    grp.add(inner);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), getStdMat(0xdc2626, { roughness: 0.55, flatShading: true }));
    seal.rotation.x = Math.PI * 0.5;
    seal.position.set(w * 0.22, -h * 0.16, 0.045);
    grp.add(seal);
  } else if (kind === 'scroll') {
    const rod = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, 0.06, 0.08), getStdMat(0x5c2b0e, { roughness: 0.7, flatShading: true }));
    rod.position.set(0, h * 0.5, 0.02);
    grp.add(rod);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, h - 0.08, 0.03), getStdMat(0xfaf3e0, { roughness: 0.9, flatShading: true }));
    cloth.position.z = 0.03;
    grp.add(cloth);
    const ink = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.55, 0.035), getStdMat(0x1e293b, { roughness: 0.9, flatShading: true }));
    ink.position.z = 0.035;
    grp.add(ink);
  } else {
    const mat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, h - 0.12, 0.03), getStdMat(kind === 'photo' ? 0xd6d3d1 : 0xf1f5f9, { roughness: 0.82, flatShading: true }));
    mat.position.z = 0.03;
    grp.add(mat);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h * 0.42, 0.036), getStdMat(kind === 'photo' ? 0x78716c : 0x0284c7, { roughness: 0.78, flatShading: true }));
    accent.position.set(0, 0.03, 0.035);
    grp.add(accent);
  }
}

function addBedroomDeskAndNotebook(group, spec) {
  const deskWood = getStdMat(0x7c4a21, { roughness: 0.78, flatShading: true });
  const deskTop = getStdMat(0xd4a373, { roughness: 0.72, flatShading: true });
  const drawerFrontMat = getStdMat(0x9a6234, { roughness: 0.76, flatShading: true });
  const brassMat = getStdMat(0xca8a04, { roughness: 0.45, metalness: 0.35, flatShading: true });
  const creamMat = getStdMat(0xfef9ee, { roughness: 0.84, flatShading: true });
  const legMat = getStdMat(0x5c3416, { roughness: 0.82, flatShading: true });

  // Single cohesive oak study desk spanning (1..2, 1) flush against the continuous north wall
  const p1 = interiorTileToLocal(spec, 1, 1);
  const p2 = interiorTileToLocal(spec, 2, 1);
  const cx = (p1.x + p2.x) * 0.5;
  const cz = p1.z - 0.04;
  const wSpan = S * 1.94;
  const depth = S * 0.84;

  const top = new THREE.Mesh(new THREE.BoxGeometry(wSpan, 0.08, depth), deskTop);
  top.position.set(cx, 0.70, cz);
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(wSpan - 0.14, 0.11, depth - 0.14), deskWood);
  apron.position.set(cx, 0.605, cz);
  group.add(apron);

  // Right-side drawer pedestal with two recessed drawer fronts & brass pulls
  const drawX = p2.x - 0.05;
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, depth - 0.12), deskWood);
  drawer.position.set(drawX, 0.30, cz);
  drawer.castShadow = true;
  drawer.receiveShadow = true;
  group.add(drawer);
  for (const dy of [0.22, 0.44]) {
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, 0.04), drawerFrontMat);
    front.position.set(drawX, dy, cz + (depth - 0.12) * 0.5 + 0.01);
    group.add(front);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.045), brassMat);
    pull.position.set(drawX, dy, cz + (depth - 0.12) * 0.5 + 0.035);
    group.add(pull);
  }

  // Left-side solid wood legs framing knee space at (1, 1)
  for (const lz of [-0.32, 0.32]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.66, 0.10), legMat);
    leg.position.set(p1.x - 0.46, 0.33, cz + lz);
    leg.castShadow = true;
    group.add(leg);
  }

  // Tucked wooden study chair cleanly inside tile (1, 1) knee space
  addTuckedDiningChair(group, p1.x + 0.06, cz + 0.14, Math.PI, 0x78350f, 0x2563eb);

  // Open blue Trainer Notebook + cream pages + tiny pencil on left-center of desk
  const nbX = p1.x + 0.05;
  const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.38), getStdMat(0x2563eb, { roughness: 0.75, flatShading: true }));
  bookCover.position.set(nbX, 0.755, cz + 0.06);
  bookCover.rotation.y = -0.14;
  group.add(bookCover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.32), creamMat);
  pages.position.set(nbX, 0.765, cz + 0.06);
  pages.rotation.y = -0.14;
  group.add(pages);
  const pencil = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.24), getStdMat(0xeab308, { roughness: 0.6, flatShading: true }));
  pencil.position.set(nbX + 0.32, 0.752, cz + 0.08);
  pencil.rotation.y = 0.28;
  group.add(pencil);

  // Red pen cup + warm glowing brass desk lamp on right of desk
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.14, 7), getStdMat(0xdc2626, { roughness: 0.55, flatShading: true }));
  cup.position.set(p2.x + 0.18, 0.81, cz - 0.16);
  group.add(cup);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 8), brassMat);
  lampBase.position.set(p2.x - 0.16, 0.765, cz - 0.16);
  group.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 6), brassMat);
  lampStem.position.set(p2.x - 0.16, 0.94, cz - 0.16);
  group.add(lampStem);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.20, 8), getEmissiveMat(0xfef08a, 0xeab308, 0.35, { roughness: 0.6, flatShading: true }));
  lampShade.position.set(p2.x - 0.16, 1.12, cz - 0.16);
  group.add(lampShade);

  // Framed Kanto Town Map mounted cleanly on the solid north wall face at tx = 2 (avoids window at tx = 1)
  const wallPt = interiorTileToLocal(spec, 2, 0);
  addWallPlaque(group, wallPt.x, wallPt.z + S * 0.5 + 0.045, { kind: 'town_map', y: 1.38, w: 0.74, h: 0.56, yaw: 0 });

  // Cozy ultra-flat woven bedroom rugs (purely visual, zero collision changes)
  const rugTrimMat = getStdMat(0xb91c1c, { roughness: 0.92, flatShading: true });
  const rugCenterMat = getStdMat(0xfef3c7, { roughness: 0.94, flatShading: true });
  const addFlatRug = (tx, ty, outerW, outerD, innerW, innerD) => {
    const rp = interiorTileToLocal(spec, tx, ty);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(outerW, 0.012, outerD), rugTrimMat);
    outer.position.set(rp.x, 0.006, rp.z);
    outer.receiveShadow = true;
    outer.castShadow = false;
    group.add(outer);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.014, innerD), rugCenterMat);
    inner.position.set(rp.x, 0.007, rp.z);
    inner.receiveShadow = true;
    inner.castShadow = false;
    group.add(inner);
  };
  addFlatRug(3, 6.0, 2.28, 1.38, 1.96, 1.06);
  addFlatRug(1.0, 6.5, 0.78, 1.62, 0.58, 1.40);
}

function addLabOakDeskWithPokedexes(group, spec) {
  const p0 = interiorTileToLocal(spec, 0, 1);
  const p3 = interiorTileToLocal(spec, 3, 1);
  const cx = (p0.x + p3.x) * 0.5;
  const cz = p0.z;
  const bodyMat = getStdMat(0x475569, { roughness: 0.72, flatShading: true });
  const trimMat = getStdMat(0x0284c7, { roughness: 0.55, flatShading: true });
  const topMat = getStdMat(0xf1f5f9, { roughness: 0.62, flatShading: true });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(S * 3.92, 0.72, S * 0.86), bodyMat);
  desk.position.set(cx, 0.36, cz);
  desk.castShadow = true;
  desk.receiveShadow = true;
  group.add(desk);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(S * 3.92, 0.08, 0.05), trimMat);
  stripe.position.set(cx, 0.60, cz + S * 0.43);
  group.add(stripe);

  const top = new THREE.Mesh(new THREE.BoxGeometry(S * 3.98, 0.08, S * 0.94), topMat);
  top.position.set(cx, 0.76, cz);
  top.receiveShadow = true;
  group.add(top);

  // Two crisp red Pokédexes resting at (2,1) and (3,1)!
  const dexBodyMat = getStdMat(0xdc2626, { roughness: 0.46, flatShading: true });
  const dexLensMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55);
  const dexTrimMat = getStdMat(0x1e293b, { roughness: 0.5, flatShading: true });
  for (const tx of [2, 3]) {
    const dp = interiorTileToLocal(spec, tx, 1);
    const dex = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.52), dexBodyMat);
    dex.position.set(dp.x, 0.84, dp.z + 0.04);
    dex.castShadow = true;
    group.add(dex);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8), dexLensMat);
    lens.position.set(dp.x - 0.11, 0.89, dp.z - 0.13);
    group.add(lens);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.22), dexTrimMat);
    screen.position.set(dp.x + 0.04, 0.89, dp.z + 0.06);
    group.add(screen);
  }

  // Open research binder & brass microscope at (0,1),(1,1)
  const bPos = interiorTileToLocal(spec, 0.4, 1);
  const binder = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.40), getStdMat(0x1d4ed8, { roughness: 0.72, flatShading: true }));
  binder.position.set(bPos.x, 0.825, bPos.z);
  group.add(binder);
  const mPos = interiorTileToLocal(spec, 1.2, 1);
  const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.30), dexTrimMat);
  scopeBase.position.set(mPos.x, 0.83, mPos.z);
  group.add(scopeBase);
  const scopeArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), getStdMat(0xcbd5e1, { roughness: 0.4, metalness: 0.4 }));
  scopeArm.position.set(mPos.x, 1.02, mPos.z - 0.08);
  scopeArm.rotation.x = 0.25;
  group.add(scopeArm);
}

function addClinicalWallDecor(group, spec, { nurseX, wallY, doorXs }) {
  // Sleek clinical medical monitor bay behind Nurse Joe & healing machine
  const mCenter = interiorTileToLocal(spec, nurseX + 0.5, wallY);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(S * 2.55, 0.92, 0.14), getStdMat(0xf1f5f9, { roughness: 0.5, flatShading: true }));
  housing.position.set(mCenter.x, 1.56, mCenter.z + S * 0.50);
  housing.castShadow = false;
  group.add(housing);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(S * 2.62, 0.10, 0.16), getStdMat(0xe11d48, { roughness: 0.55, flatShading: true }));
  trim.position.set(mCenter.x, 2.04, mCenter.z + S * 0.50);
  group.add(trim);

  const scr = new THREE.Mesh(new THREE.BoxGeometry(S * 2.22, 0.62, 0.04), getEmissiveMat(0x0f172a, 0x0ea5e9, 0.22));
  scr.position.set(mCenter.x, 1.56, mCenter.z + S * 0.57);
  group.add(scr);

  const ecg = new THREE.Mesh(new THREE.BoxGeometry(S * 1.86, 0.06, 0.03), getEmissiveMat(0x22d3ee, 0x06b6d4, 0.65));
  ecg.position.set(mCenter.x, 1.60, mCenter.z + S * 0.595);
  group.add(ecg);

  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(S * 1.24, 0.04, 0.03), getEmissiveMat(0x34d399, 0x10b981, 0.6));
  bar2.position.set(mCenter.x - 0.30, 1.44, mCenter.z + S * 0.595);
  group.add(bar2);

  // Medical cross badge beside monitors
  const crossMat = getStdMat(0xe11d48, { roughness: 0.5, flatShading: true });
  const cH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.04), crossMat);
  cH.position.set(mCenter.x + S * 0.85, 1.46, mCenter.z + S * 0.60);
  group.add(cH);
  const cV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.04), crossMat);
  cV.position.set(mCenter.x + S * 0.85, 1.46, mCenter.z + S * 0.60);
  group.add(cV);

  // Framed Twin Cable Club Link Doors in exact non-warp `d` tiles
  const frameMat = getStdMat(0x475569, { roughness: 0.58, metalness: 0.2, flatShading: true });
  const leafMat = getStdMat(0x1e293b, { roughness: 0.45, metalness: 0.28, flatShading: true });
  const glassMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.25, { roughness: 0.2, flatShading: true });
  const handleMat = getStdMat(0xeab308, { roughness: 0.4, metalness: 0.4 });
  doorXs.forEach((dtx, i) => {
    const dp = interiorTileToLocal(spec, dtx, wallY);
    const doorZ = dp.z + S * 0.44;
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.02, 0.22), frameMat);
    frameL.position.set(dp.x - S * 0.44, 1.01, doorZ);
    group.add(frameL);
    const frameR = frameL.clone();
    frameR.position.x = dp.x + S * 0.44;
    group.add(frameR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(S * 1.04, 0.20, 0.26), frameMat);
    lintel.position.set(dp.x, 1.98, doorZ);
    group.add(lintel);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(S * 0.74, 1.88, 0.08), leafMat);
    leaf.position.set(dp.x, 0.94, doorZ - 0.04);
    group.add(leaf);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(S * 0.44, 0.56, 0.04), glassMat);
    pane.position.set(dp.x, 1.38, doorZ + 0.01);
    group.add(pane);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.06), handleMat);
    bar.position.set(dp.x, 0.92, doorZ + 0.02);
    group.add(bar);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.05), getStdMat(i === 0 ? 0x2563eb : 0xe11d48, { roughness: 0.5, flatShading: true }));
    plaque.position.set(dp.x, 1.98, doorZ + 0.14);
    group.add(plaque);
  });
}

function addWaitingLoungeSofa(group, cx, cz, { width = 2.25, sofaHex = 0xe11d48, woodHex = 0x94a3b8 } = {}) {
  const sofaMat = getStdMat(sofaHex, { roughness: 0.82, flatShading: true });
  const cushionMat = getStdMat(0xf8fafc, { roughness: 0.84, flatShading: true });
  const baseMat = getStdMat(0x334155, { roughness: 0.72, flatShading: true });
  const tableMat = getStdMat(woodHex, { roughness: 0.65, flatShading: true });
  const glassMat = getStdMat(0xbae6fd, { roughness: 0.25, metalness: 0.1, flatShading: true });

  // Plush waiting sofa on the south half facing north (-Z)
  const sz = cz + 0.42;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.82), baseMat);
  plinth.position.set(cx, 0.07, sz);
  group.add(plinth);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.28, 0.74), sofaMat);
  seat.position.set(cx, 0.28, sz);
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, 0.20), sofaMat);
  back.position.set(cx, 0.50, sz + 0.30);
  back.castShadow = true;
  group.add(back);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.82), sofaMat);
    arm.position.set(cx + side * (width * 0.5 - 0.08), 0.38, sz);
    group.add(arm);
  }
  const trim = new THREE.Mesh(new THREE.BoxGeometry(width - 0.32, 0.06, 0.54), cushionMat);
  trim.position.set(cx, 0.43, sz - 0.04);
  group.add(trim);

  // Low magazine/coffee table on the north half
  const tz = cz - 0.54;
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.32, 0.62), tableMat);
  tBase.position.set(cx, 0.16, tz);
  tBase.castShadow = true;
  group.add(tBase);
  const tTop = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.05, 0.68), glassMat);
  tTop.position.set(cx, 0.34, tz);
  group.add(tTop);
  const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.22), getStdMat(0xf59e0b, { roughness: 0.8, flatShading: true }));
  mag1.position.set(cx - 0.28, 0.375, tz + 0.04);
  mag1.rotation.y = 0.22;
  group.add(mag1);
  const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.20), getStdMat(0x2563eb, { roughness: 0.8, flatShading: true }));
  mag2.position.set(cx + 0.24, 0.375, tz - 0.04);
  mag2.rotation.y = -0.18;
  group.add(mag2);
}

function addMartRegister(group, x, z) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.36), getStdMat(0x334155, { roughness: 0.55, flatShading: true }));
  base.position.set(x, 1.00, z);
  base.castShadow = true;
  group.add(base);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), getEmissiveMat(0x38bdf8, 0x0284c7, 0.35));
  screen.position.set(x, 1.14, z - 0.08);
  group.add(screen);
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), getStdMat(0xe2e8f0, { roughness: 0.5 }));
  drawer.position.set(x, 0.99, z + 0.19);
  group.add(drawer);
}

function addBillMainframeDecor(group, spec) {
  // Glowing cyan circular teleporter rings right under cryoTank hero GLBs at (1,2) and (6,2)
  const padMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.58, { roughness: 0.25, flatShading: true });
  const ringMat = getStdMat(0x334155, { roughness: 0.55, metalness: 0.35, flatShading: true });
  for (const tx of [1, 6]) {
    const tp = interiorTileToLocal(spec, tx, 2);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.05, 12), ringMat);
    outer.position.set(tp.x, 0.025, tp.z);
    group.add(outer);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.02, 12), padMat);
    glow.position.set(tp.x, 0.052, tp.z);
    group.add(glow);
  }

  // Bill's Mainframe Data Desk on (2,4) next to pcTerminal at (1,4)
  const mp = interiorTileToLocal(spec, 2, 4);
  const deskMat = getStdMat(0x334155, { roughness: 0.6, metalness: 0.22, flatShading: true });
  const topMat = getStdMat(0xe2e8f0, { roughness: 0.55, flatShading: true });
  const rack = new THREE.Mesh(new THREE.BoxGeometry(S * 0.92, 0.92, S * 0.80), deskMat);
  rack.position.set(mp.x, 0.46, mp.z);
  rack.castShadow = true;
  group.add(rack);
  const top = new THREE.Mesh(new THREE.BoxGeometry(S * 0.98, 0.08, S * 0.86), topMat);
  top.position.set(mp.x, 0.96, mp.z);
  group.add(top);
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.04), getEmissiveMat(0x22d3ee, 0x06b6d4, 0.62));
  ledStrip.position.set(mp.x, 0.64, mp.z + S * 0.41);
  group.add(ledStrip);
  const amberLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), getEmissiveMat(0xf59e0b, 0xd97706, 0.6));
  amberLed.position.set(mp.x - 0.18, 0.36, mp.z + S * 0.41);
  group.add(amberLed);
  // Subtle floor cable connecting mainframe to left & right teleporter pods
  const cableMat = getStdMat(0x0284c7, { roughness: 0.6, flatShading: true });
  const pLeft = interiorTileToLocal(spec, 1, 3);
  const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, S * 1.8), cableMat);
  cLeft.position.set(pLeft.x, 0.015, pLeft.z);
  group.add(cLeft);
}

function addSafariVitrine(group, x, z) {
  const geo = sharedGeo('safari_vitrine_v1', () => {
    const plinth = new THREE.BoxGeometry(0.96, 0.72, 0.88);
    const rim = new THREE.BoxGeometry(1.02, 0.08, 0.94);
    const relic = new THREE.DodecahedronGeometry(0.22, 0);
    const glass = new THREE.BoxGeometry(0.80, 0.50, 0.72);
    const merged = mergePartGeometries([
      { geo: plinth, pos: [0, 0.36, 0], color: 0x78350f },
      { geo: rim, pos: [0, 0.76, 0], color: 0xd97706 },
      { geo: relic, pos: [0, 0.96, 0], color: 0xeab308 },
      { geo: glass, pos: [0, 1.04, 0], color: 0xbae6fd },
    ]);
    [plinth, rim, relic, glass].forEach((g) => g.dispose());
    return merged;
  });
  const m = new THREE.Mesh(geo, getStdMat(0xffffff, { roughness: 0.52, flatShading: true, vertexColors: true }));
  m.position.set(x, 0, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
}

function addDirectoryKiosk(group, x, z, accentHex = 0x0284c7) {
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.94, 0.42), getStdMat(0x334155, { roughness: 0.55, flatShading: true }));
  base.position.set(x, 0.47, z);
  base.castShadow = true;
  group.add(base);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 0.14), getStdMat(accentHex, { roughness: 0.5, flatShading: true }));
  board.position.set(x, 1.24, z);
  group.add(board);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.04), getStdMat(0xf8fafc, { roughness: 0.7, flatShading: true }));
  face.position.set(x, 1.24, z + 0.075);
  group.add(face);
}

function addPatioUmbrella(group, x, z, canopyHex = 0x0284c7) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), getStdMat(0x475569, { roughness: 0.5, metalness: 0.35 }));
  pole.position.set(x, 1.0, z);
  group.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.46, 8), getStdMat(canopyHex, { roughness: 0.8, flatShading: true }));
  canopy.position.set(x, 2.04, z);
  canopy.castShadow = true;
  group.add(canopy);
}

function addGymStatueMesh(parentGroup, x, z, accentColor) {
  // Procedural statue lives in its own group so the real gym_statue.glb can replace it once loaded.
  const group = new THREE.Group();
  parentGroup.add(group);
  const plinthMat = getStdMat(0x64748b, { roughness: 0.82, flatShading: true });
  const crestMat = getStdMat(accentColor, { roughness: 0.58, metalness: 0.18, flatShading: true });
  const goldMat = getStdMat(0xeab308, { roughness: 0.42, metalness: 0.36, flatShading: true });

  const base = new THREE.Mesh(sharedGeo('gymStBase', () => new THREE.CylinderGeometry(0.46, 0.52, 0.28, 8)), plinthMat);
  base.position.set(x, 0.14, z);
  base.castShadow = false;
  group.add(base);

  const col = new THREE.Mesh(sharedGeo('gymStCol', () => new THREE.CylinderGeometry(0.28, 0.32, 0.92, 8)), plinthMat);
  col.position.set(x, 0.74, z);
  col.castShadow = true;
  group.add(col);

  const head = new THREE.Mesh(sharedGeo('gymStOrb', () => new THREE.DodecahedronGeometry(0.28, 0)), crestMat);
  head.position.set(x, 1.42, z);
  head.castShadow = false;
  group.add(head);

  const plaque = new THREE.Mesh(sharedGeo('gymStPlaque', () => new THREE.BoxGeometry(0.36, 0.24, 0.06)), goldMat);
  plaque.position.set(x, 0.76, z + 0.30);
  group.add(plaque);
  return group;
}

function addTeleportCapsule(group, x, z) {
  const baseMat = getStdMat(0x334155, { roughness: 0.58, metalness: 0.3, flatShading: true });
  const glassMat = getStdMat(0x7dd3fc, { roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.72, flatShading: true });
  const base = new THREE.Mesh(sharedGeo('capBase', () => new THREE.CylinderGeometry(0.52, 0.56, 0.18, 10)), baseMat);
  base.position.set(x, 0.09, z);
  base.castShadow = false;
  group.add(base);
  const tube = new THREE.Mesh(sharedGeo('capTube', () => new THREE.CylinderGeometry(0.44, 0.44, 1.56, 10)), glassMat);
  tube.position.set(x, 0.96, z);
  group.add(tube);
  const cap = new THREE.Mesh(sharedGeo('capTop', () => new THREE.CylinderGeometry(0.54, 0.50, 0.18, 10)), baseMat);
  cap.position.set(x, 1.82, z);
  group.add(cap);
}

export {
  addDecorativeBed, addDecorativeTv, addCornerPlanter, addBedroomCornerPlants, addTuckedDiningChair,
  addDiningTableDressing, addWallPlaque, addBedroomDeskAndNotebook, addLabOakDeskWithPokedexes,
  addClinicalWallDecor, addWaitingLoungeSofa, addMartRegister, addBillMainframeDecor,
  addSafariVitrine, addDirectoryKiosk, addPatioUmbrella, addGymStatueMesh, addTeleportCapsule,
};
