import * as THREE from 'three';
import {
  buildFacetedRockGeo,
  sharedDungeonGeo,
  mergePartGeometries,
  getPropGeometries,
  getStdMat,
} from './dungeonStyles.js';

/**
 * Biome-specific flat-shaded low-poly silhouettes for dungeon PROPs and cavern walls.
 * Everything here is a single merged, vertex-coloured geometry per silhouette so each
 * layer stays one instanced draw call.
 */

const PI = Math.PI;

function bake(parts, opts = null) {
  // Part geometries are never uploaded to the GPU (and some are shared/cached rock geos), so no dispose.
  const g = mergePartGeometries(parts);
  if (opts) {
    g.computeBoundingBox();
    const bb = g.boundingBox;
    if (opts.seat && bb.min.y !== 0) {
      g.translate(0, -bb.min.y, 0);
      g.computeBoundingBox();
    }
    const maxXZ = opts.maxXZ;
    if (maxXZ) {
      const mx = Math.max(Math.abs(g.boundingBox.min.x), Math.abs(g.boundingBox.max.x));
      const mz = Math.max(Math.abs(g.boundingBox.min.z), Math.abs(g.boundingBox.max.z));
      const m = Math.max(mx, mz);
      if (m > maxXZ) {
        const s = maxXZ / m;
        g.scale(s, 1, s);
      }
    }
    if (opts.maxH) {
      const h = g.boundingBox.max.y - g.boundingBox.min.y;
      if (h > opts.maxH) {
        g.scale(1, opts.maxH / h, 1);
      }
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  return g;
}

// Square-tapered 4-sided column (CylinderGeometry with 4 segments rotated 45deg).
function taperedSquare(rTop, rBot, h, sx = 1, sz = 1) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, 4, 1);
  g.rotateY(PI * 0.25);
  g.scale(sx, 1, sz);
  return g;
}

function cone(r, h, seg = 5) {
  const g = new THREE.ConeGeometry(r, h, seg, 1);
  g.translate(0, h * 0.5, 0);
  return g;
}

// ---------------------------------------------------------------------------
// Prop sets (primary / secondary / tertiary + optional overrides)
// ---------------------------------------------------------------------------

function cemeteryProps() {
  const gravestone = sharedDungeonGeo('bp_gravestone_stepped', () => {
    const plinth = new THREE.BoxGeometry(0.80, 0.14, 0.62);
    const step = new THREE.BoxGeometry(0.64, 0.12, 0.48);
    const tablet = taperedSquare(0.17, 0.27, 0.62, 1.15, 0.46);
    const bevel = new THREE.ConeGeometry(0.2, 0.15, 4, 1);
    bevel.rotateY(PI * 0.25);
    bevel.scale(1.15, 1, 0.46);
    const rune = new THREE.BoxGeometry(0.16, 0.22, 0.04);
    return bake([
      { geo: plinth, pos: [0, 0.07, 0], color: 0x3f3556 },
      { geo: step, pos: [0, 0.2, 0], color: 0x56496f },
      { geo: tablet, pos: [0, 0.57, 0], color: 0x7d7296, topColor: 0xa99fc2 },
      { geo: bevel, pos: [0, 0.955, 0], color: 0xc4b5fd },
      { geo: rune, pos: [0, 0.6, 0.13], color: 0x4c4063 },
    ]);
  });
  const obelisk = sharedDungeonGeo('bp_grave_obelisk', () => {
    const plinth = new THREE.BoxGeometry(0.72, 0.16, 0.72);
    const step = new THREE.BoxGeometry(0.52, 0.14, 0.52);
    const shaft = taperedSquare(0.09, 0.19, 0.86);
    const tip = new THREE.ConeGeometry(0.1, 0.18, 4, 1);
    tip.rotateY(PI * 0.25);
    return bake([
      { geo: plinth, pos: [0, 0.08, 0], color: 0x3f3556 },
      { geo: step, pos: [0, 0.23, 0], color: 0x56496f },
      { geo: shaft, pos: [0, 0.73, 0], color: 0x8d82a3, topColor: 0xb4aacb },
      { geo: tip, pos: [0, 1.25, 0], color: 0xddd6fe },
    ]);
  });
  const cross = sharedDungeonGeo('bp_grave_cross', () => {
    const plinth = new THREE.BoxGeometry(0.7, 0.14, 0.52);
    const post = new THREE.BoxGeometry(0.15, 0.78, 0.12);
    const arm = new THREE.BoxGeometry(0.46, 0.14, 0.12);
    return bake([
      { geo: plinth, pos: [0, 0.07, 0], color: 0x3f3556 },
      { geo: post, pos: [0, 0.53, 0], color: 0x8d82a3 },
      { geo: arm, pos: [0, 0.72, 0], color: 0xa99fc2 },
    ]);
  });
  return {
    primaryGeo: gravestone,
    secondaryGeo: obelisk,
    tertiaryGeo: cross,
    emissiveGeo: null,
    emissiveColor: 0,
    primaryMatOpts: { vertexColors: true },
  };
}

function powerPlantOverrides() {
  const turbine = sharedDungeonGeo('bp_turbine', () => {
    const base = new THREE.BoxGeometry(1.0, 0.14, 1.0);
    const housing = new THREE.CylinderGeometry(0.38, 0.42, 0.64, 10, 1);
    const cap = new THREE.CylinderGeometry(0.26, 0.38, 0.12, 10, 1);
    const hub = new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8, 1);
    const copper = new THREE.TorusGeometry(0.42, 0.05, 4, 10);
    copper.rotateX(PI * 0.5);
    const yellow = new THREE.TorusGeometry(0.39, 0.04, 4, 10);
    yellow.rotateX(PI * 0.5);
    return bake([
      { geo: base, pos: [0, 0.07, 0], color: 0x1e293b },
      { geo: housing, pos: [0, 0.46, 0], color: 0x64748b, topColor: 0x94a3b8 },
      { geo: cap, pos: [0, 0.84, 0], color: 0x94a3b8 },
      { geo: hub, pos: [0, 1.0, 0], color: 0xd97706 },
      { geo: copper, pos: [0, 0.3, 0], color: 0xb45309 },
      { geo: yellow, pos: [0, 0.6, 0], color: 0xfacc15 },
    ]);
  });
  const generator = sharedDungeonGeo('bp_generator_drum', () => {
    const saddleA = new THREE.BoxGeometry(0.22, 0.3, 0.84);
    const saddleB = saddleA.clone();
    const drum = new THREE.CylinderGeometry(0.30, 0.30, 0.96, 10, 1);
    drum.rotateZ(PI * 0.5);
    const ringL = new THREE.TorusGeometry(0.31, 0.045, 4, 10);
    ringL.rotateY(PI * 0.5);
    const ringR = ringL.clone();
    const endcap = new THREE.CylinderGeometry(0.12, 0.2, 0.1, 8, 1);
    endcap.rotateZ(PI * 0.5);
    const pipe = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6, 1);
    return bake([
      { geo: saddleA, pos: [-0.3, 0.15, 0], color: 0x1e293b },
      { geo: saddleB, pos: [0.3, 0.15, 0], color: 0x1e293b },
      { geo: drum, pos: [0, 0.54, 0], color: 0x475569, topColor: 0x64748b },
      { geo: ringL, pos: [-0.28, 0.54, 0], color: 0xb45309 },
      { geo: ringR, pos: [0.28, 0.54, 0], color: 0xfacc15 },
      { geo: endcap, pos: [-0.54, 0.54, 0], color: 0x94a3b8 },
      { geo: pipe, pos: [0, 0.98, 0], color: 0x334155 },
    ]);
  });
  const glow = sharedDungeonGeo('bp_turbine_glow', () => {
    const g = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 8, 1);
    g.translate(0, 1.13, 0);
    return g;
  });
  return { primaryGeo: turbine, secondaryGeo: generator, emissiveGeo: glow, emissiveColor: 0xf59e0b };
}

function techOverrides(complex) {
  const isRocket = complex === 'rocket_hideout';
  const rack = sharedDungeonGeo(`bp_server_rack_${isRocket ? 'rkt' : 'silph'}`, () => {
    const plinth = new THREE.BoxGeometry(1.08, 0.1, 0.80);
    const body = new THREE.BoxGeometry(1.04, 1.08, 0.68);
    const top = new THREE.BoxGeometry(1.10, 0.08, 0.76);
    const stripe = new THREE.BoxGeometry(0.78, 0.06, 0.04);
    const led = new THREE.BoxGeometry(0.88, 0.04, 0.04);
    const parts = [
      { geo: plinth, pos: [0, 0.05, -0.04], color: 0x111827 },
      { geo: body, pos: [0, 0.64, -0.06], color: isRocket ? 0x1f2937 : 0x475569 },
      { geo: top, pos: [0, 1.22, -0.05], color: isRocket ? 0x64748b : 0xcbd5e1 },
    ];
    // Recessed vent stripes (dark slots sunk into the faceplate) + coloured status LED rails
    for (let i = 0; i < 5; i++) {
      parts.push({ geo: stripe, pos: [0, 0.3 + i * 0.19, 0.28], color: 0x0b1020 });
    }
    parts.push({ geo: led, pos: [0, 1.12, 0.29], color: isRocket ? 0xdc2626 : 0x22d3ee });
    parts.push({ geo: led, pos: [0, 0.2, 0.29], color: isRocket ? 0xf59e0b : 0x34d399 });
    return bake(parts, { seat: true, maxXZ: 0.56 });
  });
  return { wallCabinetGeo: rack };
}

function shipProps() {
  const crate = sharedDungeonGeo('bp_ship_crate_brass', () => {
    const box = new THREE.BoxGeometry(0.74, 0.7, 0.74);
    const band = new THREE.BoxGeometry(0.8, 0.08, 0.8);
    const post = new THREE.BoxGeometry(0.07, 0.72, 0.07);
    const slat = new THREE.BoxGeometry(0.78, 0.5, 0.06);
    const parts = [
      { geo: box, pos: [0, 0.35, 0], color: 0x8a4f26 },
      { geo: band, pos: [0, 0.06, 0], color: 0xd4a017 },
      { geo: band, pos: [0, 0.64, 0], color: 0xd4a017 },
      { geo: slat, pos: [0, 0.35, 0.37], color: 0x5c3416 },
      { geo: slat, pos: [0, 0.35, -0.37], color: 0x5c3416 },
    ];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      parts.push({ geo: post, pos: [sx * 0.38, 0.36, sz * 0.38], color: 0xe0b12a });
    }
    return bake(parts);
  });
  const table = sharedDungeonGeo('bp_ship_table_round', () => {
    const top = new THREE.CylinderGeometry(0.46, 0.46, 0.08, 8, 1);
    const rim = new THREE.CylinderGeometry(0.48, 0.48, 0.03, 8, 1);
    const leg = new THREE.CylinderGeometry(0.08, 0.1, 0.52, 6, 1);
    const foot = new THREE.CylinderGeometry(0.3, 0.34, 0.06, 8, 1);
    const cloth = new THREE.CylinderGeometry(0.3, 0.3, 0.02, 8, 1);
    return bake([
      { geo: foot, pos: [0, 0.03, 0], color: 0x3a1e0e },
      { geo: leg, pos: [0, 0.32, 0], color: 0x5c3416 },
      { geo: top, pos: [0, 0.62, 0], color: 0xb46936 },
      { geo: rim, pos: [0, 0.6, 0], color: 0xd4a017 },
      { geo: cloth, pos: [0, 0.665, 0], color: 0xfef3c7 },
    ]);
  });
  const bunk = sharedDungeonGeo('bp_ship_bunk', () => {
    const post = new THREE.BoxGeometry(0.07, 1.0, 0.07);
    const cap = new THREE.SphereGeometry(0.06, 5, 4);
    const mattress = new THREE.BoxGeometry(0.64, 0.1, 0.96);
    const frame = new THREE.BoxGeometry(0.68, 0.05, 1.00);
    const pillow = new THREE.BoxGeometry(0.44, 0.08, 0.2);
    const parts = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      parts.push({ geo: post, pos: [sx * 0.33, 0.5, sz * 0.49], color: 0x5c3416 });
      parts.push({ geo: cap, pos: [sx * 0.33, 1.03, sz * 0.49], color: 0xd4a017 });
    }
    for (const [y, blanket] of [[0.26, 0x1d4ed8], [0.68, 0xb91c1c]]) {
      parts.push({ geo: frame, pos: [0, y - 0.07, 0], color: 0x7c4a21 });
      parts.push({ geo: mattress, pos: [0, y, 0], color: blanket });
      parts.push({ geo: pillow, pos: [0, y + 0.08, -0.35], color: 0xf8fafc });
    }
    return bake(parts, { seat: true, maxXZ: 0.55 });
  });
  return { primaryGeo: crate, secondaryGeo: table, tertiaryGeo: bunk };
}

function mansionProps() {
  const tank = sharedDungeonGeo('bp_mansion_cryo_tank', () => {
    const base = new THREE.CylinderGeometry(0.4, 0.44, 0.14, 8, 1);
    const glass = new THREE.CylinderGeometry(0.31, 0.31, 0.82, 8, 1);
    const band = new THREE.CylinderGeometry(0.325, 0.325, 0.07, 8, 1);
    const cap = new THREE.CylinderGeometry(0.28, 0.38, 0.12, 8, 1);
    const pipe = new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6, 1);
    return bake([
      { geo: base, pos: [0, 0.07, 0], color: 0x334155 },
      { geo: glass, pos: [0, 0.55, 0], color: 0x7dd3c8, topColor: 0xd9f9ff },
      { geo: band, pos: [0, 0.32, 0], color: 0x475569 },
      { geo: band, pos: [0, 0.8, 0], color: 0x475569 },
      { geo: cap, pos: [0, 1.02, 0], color: 0x64748b },
      { geo: pipe, pos: [0.14, 1.2, 0], color: 0x94a3b8 },
    ]);
  });
  const column = sharedDungeonGeo('bp_mansion_broken_column', () => {
    const plinth = new THREE.BoxGeometry(0.82, 0.2, 0.82);
    const col = new THREE.CylinderGeometry(0.25, 0.3, 0.6, 8, 1);
    const jag = new THREE.ConeGeometry(0.26, 0.2, 5, 1);
    jag.translate(0, 0.1, 0);
    const drum = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8, 1);
    drum.rotateZ(PI * 0.5);
    return bake([
      { geo: plinth, pos: [0, 0.1, 0], color: 0x57534e },
      { geo: col, pos: [0, 0.5, 0], color: 0xbfb8b0, topColor: 0xe7e5e4 },
      { geo: jag, pos: [0.02, 0.8, 0], rot: [0.12, 0.3, -0.1], color: 0xe7e5e4 },
      { geo: drum, pos: [0.18, 0.2, 0.24], rot: [0, 0.5, 0], color: 0xa8a29e },
    ], { seat: true, maxXZ: 0.52 });
  });
  const bookcase = getPropGeometries({ tileset: 'FACILITY', complex: 'pokemon_mansion' }).secondaryGeo;
  return { primaryGeo: tank, secondaryGeo: column, tertiaryGeo: bookcase };
}

function forestProps() {
  const stump = sharedDungeonGeo('bp_forest_mossy_stump', () => {
    const trunk = new THREE.CylinderGeometry(0.28, 0.4, 0.5, 8, 1);
    const moss = new THREE.SphereGeometry(0.34, 7, 3, 0, PI * 2, 0, PI * 0.5);
    moss.scale(1, 0.45, 1);
    const ring = new THREE.CylinderGeometry(0.2, 0.2, 0.03, 8, 1);
    const root = new THREE.ConeGeometry(0.09, 0.34, 4, 1);
    root.translate(0, 0.17, 0);
    const parts = [
      { geo: trunk, pos: [0, 0.25, 0], color: 0x5c3416, topColor: 0x7a4a22 },
      { geo: moss, pos: [-0.05, 0.5, -0.04], color: 0x4d7c0f },
      { geo: ring, pos: [0.12, 0.505, 0.1], color: 0xd9be83 },
    ];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      parts.push({
        geo: root,
        pos: [Math.cos(a) * 0.28, 0.04, Math.sin(a) * 0.28],
        rot: [Math.sin(a) * 0.72, 0, -Math.cos(a) * 0.72],
        color: 0x4a2c12,
      });
    }
    return bake(parts, { seat: true, maxXZ: 0.54 });
  });
  const post = sharedDungeonGeo('bp_forest_trail_post', () => {
    const stone = buildFacetedRockGeo(0.2, 0.3, 0.16, 6, 1, 0.14, 0.03, 9);
    const pole = new THREE.CylinderGeometry(0.07, 0.09, 1.0, 6, 1);
    const board = new THREE.BoxGeometry(0.52, 0.17, 0.06);
    const tip = new THREE.ConeGeometry(0.1, 0.14, 3, 1);
    tip.rotateZ(-PI * 0.5);
    const capTop = new THREE.ConeGeometry(0.1, 0.12, 6, 1);
    const notch = new THREE.BoxGeometry(0.34, 0.03, 0.07);
    return bake([
      { geo: stone, pos: [0, 0, 0], color: 0x78716c, topColor: 0xa8a29e },
      { geo: pole, pos: [0, 0.6, 0], color: 0x6b4423 },
      { geo: capTop, pos: [0, 1.16, 0], color: 0x4d7c0f },
      { geo: board, pos: [0.02, 0.86, 0.06], color: 0xb7803f },
      { geo: tip, pos: [0.33, 0.86, 0.06], color: 0xb7803f },
      { geo: notch, pos: [0.0, 0.86, 0.1], color: 0x5c3416 },
      { geo: board, pos: [-0.02, 0.6, -0.06], rot: [0, PI, 0], color: 0x9a6a33 },
    ]);
  });
  const boulder = getPropGeometries({ tileset: 'FOREST', complex: 'viridian_forest' }).secondaryGeo;
  return { primaryGeo: stump, secondaryGeo: post, tertiaryGeo: boulder };
}

function crystalSpires(count, baseColor, topColor, seed, shardR = 0.15, maxH = 1.15) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + seed;
    const r = i === 0 ? 0 : 0.2 + (i % 2) * 0.06;
    const h = i === 0 ? maxH : maxH * (0.45 + ((i * 37 + seed * 13) % 10) / 22);
    const g = cone(shardR * (i === 0 ? 1.15 : 0.85), h, 5);
    parts.push({
      geo: g,
      pos: [Math.cos(a) * r, 0, Math.sin(a) * r],
      rot: [Math.sin(a) * 0.22, a, -Math.cos(a) * 0.22],
      color: baseColor,
      topColor,
    });
  }
  return parts;
}

function cavernProps(style) {
  const complex = style.complex;
  const pal = style.pal;
  if (complex === 'seafoam_islands') {
    const spikes = sharedDungeonGeo('bp_seafoam_ice_spikes', () => {
      const mound = buildFacetedRockGeo(0.2, 0.42, 0.18, 7, 1, 0.14, 0.03, 71);
      return bake([
        { geo: mound, pos: [0, 0, 0], color: 0xcfeaf7, topColor: 0xf0fbff },
        ...crystalSpires(5, 0x5fb4e0, 0xf5fdff, 3, 0.15, 1.15),
      ], { seat: true, maxXZ: 0.54 });
    });
    const berg = sharedDungeonGeo('bp_seafoam_ice_boulder', () => {
      const a = buildFacetedRockGeo(0.22, 0.52, 0.7, 6, 2, 0.16, 0.06, 5);
      const b = buildFacetedRockGeo(0.1, 0.28, 0.42, 5, 1, 0.16, 0.05, 19);
      return bake([
        { geo: a, pos: [-0.04, 0, 0], color: 0x8cc9e8, topColor: 0xf4fcff },
        { geo: b, pos: [0.26, 0, -0.16], color: 0x6fb3d8, topColor: 0xe0f5ff },
      ], { seat: true, maxXZ: 0.54 });
    });
    return { primaryGeo: spikes, secondaryGeo: berg, tertiaryGeo: spikes, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }
  if (complex === 'cerulean_cave') {
    const spires = sharedDungeonGeo('bp_cerulean_spires', () => {
      const base = buildFacetedRockGeo(0.2, 0.44, 0.2, 7, 1, 0.14, 0.03, 83);
      return bake([
        { geo: base, pos: [0, 0, 0], color: 0x2e2350, topColor: 0x44356f },
        ...crystalSpires(4, 0x7c3aed, 0xe9d5ff, 1, 0.16, 1.25),
      ], { seat: true, maxXZ: 0.54 });
    });
    const crag = sharedDungeonGeo('bp_cerulean_crag', () => {
      const a = buildFacetedRockGeo(0.2, 0.5, 0.78, 7, 2, 0.17, 0.07, 27);
      const b = buildFacetedRockGeo(0.08, 0.24, 0.5, 5, 1, 0.16, 0.05, 59);
      return bake([
        { geo: a, pos: [0, 0, 0], color: 0x3b2c59, topColor: 0x6b4a9e },
        { geo: b, pos: [0.24, 0, 0.14], color: 0x2e2350, topColor: 0x5b3f94 },
        ...crystalSpires(2, 0xa855f7, 0xf3e8ff, 5, 0.09, 0.45).map((p) => ({ ...p, pos: [p.pos[0] - 0.1, 0.72, p.pos[2]] })),
      ], { seat: true, maxXZ: 0.54 });
    });
    return { primaryGeo: spires, secondaryGeo: crag, tertiaryGeo: spires, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  const key = complex;
  const rockLo = pal.propA;
  const rockHi = pal.wallCap;
  const crags = sharedDungeonGeo(`bp_cavern_crags_${key}`, () => {
    const a = buildFacetedRockGeo(0.22, 0.52, 0.62, 7, 2, 0.18, 0.08, 17);
    const b = buildFacetedRockGeo(0.12, 0.3, 0.46, 6, 1, 0.18, 0.06, 41);
    const c = buildFacetedRockGeo(0.07, 0.2, 0.34, 5, 1, 0.16, 0.05, 63);
    const parts = [
      { geo: a, pos: [-0.06, 0, 0.04], rot: [0, 0.4, 0.05], color: rockLo, topColor: lighten(rockLo, 1.45) },
      { geo: b, pos: [0.24, 0, -0.14], rot: [0.08, 1.1, -0.1], color: rockHi, topColor: lighten(rockHi, 1.7) },
      { geo: c, pos: [-0.22, 0, -0.22], rot: [-0.1, 2.0, 0.12], color: rockLo, topColor: lighten(rockLo, 1.3) },
    ];
    if (style.biomeFeature === 'moonstone_crystal') {
      parts.push(...crystalSpires(2, 0x93c5fd, 0xeff6ff, 2, 0.08, 0.4).map((p) => ({ ...p, pos: [p.pos[0] + 0.1, 0.5, p.pos[2]] })));
    }
    return bake(parts, { seat: true, maxXZ: 0.54 });
  });
  const spires = sharedDungeonGeo(`bp_cavern_spire_${key}`, () => {
    const s1 = buildFacetedRockGeo(0.04, 0.26, 1.15, 6, 2, 0.18, 0.06, 29);
    const s2 = buildFacetedRockGeo(0.03, 0.18, 0.7, 5, 1, 0.16, 0.05, 61);
    return bake([
      { geo: s1, pos: [0, 0, 0], color: pal.propA, topColor: lighten(pal.propB, 1.0) },
      { geo: s2, pos: [0.24, 0, 0.14], rot: [0.1, 0, -0.14], color: pal.wallCap, topColor: lighten(pal.propA, 1.5) },
    ], { seat: true, maxXZ: 0.54 });
  });
  return { primaryGeo: crags, secondaryGeo: spires, tertiaryGeo: null, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
}

const _tmpC = new THREE.Color();
function lighten(hex, k) {
  _tmpC.setHex(hex);
  _tmpC.r = Math.min(1, _tmpC.r * k + 0.04);
  _tmpC.g = Math.min(1, _tmpC.g * k + 0.04);
  _tmpC.b = Math.min(1, _tmpC.b * k + 0.04);
  return _tmpC.getHex();
}

/**
 * Returns the PROP geometry bundle for a dungeon style. Extends the base bundle from
 * dungeonStyles.getPropGeometries with biome-specific silhouettes (and an optional tertiaryGeo).
 */
export function getBiomePropGeometries(style) {
  const base = getPropGeometries(style);
  const { tileset, complex } = style;
  let over = null;
  if (tileset === 'CEMETERY') over = cemeteryProps();
  else if (tileset === 'SHIP') over = shipProps();
  else if (tileset === 'FOREST') over = forestProps();
  else if (tileset === 'CAVERN') over = cavernProps(style);
  else if (complex === 'pokemon_mansion') over = mansionProps();
  else if (complex === 'power_plant') over = powerPlantOverrides();
  else if (complex === 'silph_co' || complex === 'rocket_hideout') over = techOverrides(complex);
  return over ? { ...base, ...over } : base;
}

// ---------------------------------------------------------------------------
// Cavern wall silhouettes (per biome) -- replace the single generic cliff slab
// ---------------------------------------------------------------------------

/**
 * Per-complex wall silhouette set. All geometries are authored at base y=0 and ~1 unit tall
 * (the builder scales Y by cliff height) with footprint ~= one dungeon tile.
 * Returns { cliffGeo, spireGeo, plinthColor, floorMul, pathMul }.
 */
export function getCavernWallSet(style) {
  const complex = style.complex;
  const key = `bp_wall_${complex}`;
  const cliffGeo = sharedDungeonGeo(`${key}_cliff`, () => {
    const norm = { seat: true, maxXZ: 0.59, maxH: 1.08 };
    switch (complex) {
      case 'seafoam_islands': {
        // tapered faceted ice-cliff: central glacier spike + leaning side shards
        const core = buildFacetedRockGeo(0.12, 0.66, 1.0, 6, 3, 0.1, 0.06, 13);
        const sideA = cone(0.34, 0.72, 5);
        const sideB = cone(0.28, 0.56, 5);
        return bake([
          { geo: core, pos: [0, 0, 0], color: 0x5fa6cf, topColor: 0xf4fcff },
          { geo: sideA, pos: [0.3, 0, 0.18], rot: [0.12, 0.5, -0.2], color: 0x78bde0, topColor: 0xe6f7ff },
          { geo: sideB, pos: [-0.3, 0, -0.2], rot: [-0.14, 1.2, 0.22], color: 0x6bb2d9, topColor: 0xdff4ff },
        ], norm);
      }
      case 'cerulean_cave': {
        const core = buildFacetedRockGeo(0.38, 0.64, 1.0, 7, 2, 0.17, 0.07, 31);
        const shardA = cone(0.12, 0.46, 5);
        const shardB = cone(0.09, 0.34, 5);
        return bake([
          { geo: core, pos: [0, 0, 0], color: 0x3b2c5c, topColor: 0x7855b0 },
          { geo: shardA, pos: [0.24, 0.55, 0.16], rot: [0.2, 0, -0.3], color: 0x9333ea, topColor: 0xe9d5ff },
          { geo: shardB, pos: [-0.22, 0.62, -0.12], rot: [-0.2, 0.8, 0.3], color: 0xa855f7, topColor: 0xf3e8ff },
        ], norm);
      }
      case 'mt_moon': {
        const core = buildFacetedRockGeo(0.28, 0.64, 1.0, 7, 2, 0.19, 0.08, 17);
        const jag = buildFacetedRockGeo(0.05, 0.28, 0.82, 5, 2, 0.2, 0.08, 53);
        return bake([
          { geo: core, pos: [0, 0, 0], color: 0x4a475f, topColor: 0x8a86a6 },
          { geo: jag, pos: [0.3, 0, -0.2], rot: [0.1, 0.4, -0.12], color: 0x5a5672, topColor: 0x9a96b6 },
        ], norm);
      }
      case 'rock_tunnel': {
        const core = buildFacetedRockGeo(0.3, 0.64, 1.0, 7, 2, 0.2, 0.09, 23);
        const jag = buildFacetedRockGeo(0.06, 0.26, 0.74, 5, 2, 0.2, 0.08, 67);
        return bake([
          { geo: core, pos: [0, 0, 0], color: 0x34241a, topColor: 0x74512f },
          { geo: jag, pos: [-0.3, 0, 0.2], rot: [-0.1, 0.9, 0.14], color: 0x422d1f, topColor: 0x8a6038 },
        ], norm);
      }
      case 'victory_road': {
        // layered canyon strata: terracotta base -> sandstone band -> rugged cap
        const lo = new THREE.CylinderGeometry(0.58, 0.66, 0.42, 6, 1);
        const mid = new THREE.CylinderGeometry(0.5, 0.58, 0.34, 6, 1);
        const up = new THREE.CylinderGeometry(0.4, 0.5, 0.3, 6, 1);
        const cap = buildFacetedRockGeo(0.12, 0.38, 0.34, 6, 1, 0.2, 0.06, 37);
        return bake([
          { geo: lo, pos: [0, 0.21, 0], rot: [0, 0.2, 0], color: 0x9a4e2f, topColor: 0xb5643e },
          { geo: mid, pos: [0.02, 0.59, 0], rot: [0, 0.7, 0], color: 0xc98a5a, topColor: 0xd9a46d },
          { geo: up, pos: [0, 0.91, 0], rot: [0, 0.4, 0], color: 0xb87345, topColor: 0xdcb98a },
          { geo: cap, pos: [0, 1.06, 0], color: 0xd9b382, topColor: 0xeed7ae },
        ], norm);
      }
      case 'digletts_cave': {
        // rounded clay tunnel walls: ellipsoid mound + smaller bump
        const mound = new THREE.SphereGeometry(0.64, 8, 6);
        mound.scale(1, 0.95, 1);
        mound.translate(0, 0.60, 0);
        const bump = new THREE.SphereGeometry(0.3, 6, 5);
        return bake([
          { geo: mound, pos: [0, 0, 0], color: 0x7d4f2c, topColor: 0xb98355 },
          { geo: bump, pos: [0.24, 0.74, 0.16], color: 0x93633a },
        ], norm);
      }
      default:
        return bake([
          { geo: buildFacetedRockGeo(0.5, 0.74, 1.0, 7, 2, 0.16, 0.07, 13), pos: [0, 0, 0], color: style.pal.wall ?? 0x475569, topColor: lighten(style.pal.wallCap ?? 0x64748b, 1.6) },
        ], norm);
    }
  });
  const spireGeo = sharedDungeonGeo(`${key}_spire`, () => {
    switch (complex) {
      case 'seafoam_islands':
        return bake([{ geo: cone(0.16, 1.0, 5), pos: [0, 0, 0], color: 0x7dc3e8, topColor: 0xffffff }]);
      case 'cerulean_cave':
        return bake([{ geo: cone(0.15, 1.0, 5), pos: [0, 0, 0], color: 0x7c3aed, topColor: 0xf3e8ff }]);
      case 'digletts_cave':
        return bake([{ geo: cone(0.18, 1.0, 6), pos: [0, 0, 0], color: 0x8a5a36, topColor: 0xb98355 }]);
      default:
        return bake([
          { geo: buildFacetedRockGeo(0.04, 0.2, 1.0, 6, 1, 0.18, 0.06, 47), pos: [0, 0, 0], color: lighten(style.pal.wallCap, 1.6), topColor: lighten(style.pal.wallCap, 2.4) },
        ]);
    }
  });
  const plinthColors = {
    seafoam_islands: 0x2a5578,
    cerulean_cave: 0x1c1330,
    mt_moon: 0x2e2c3e,
    rock_tunnel: 0x2a1c12,
    victory_road: 0x7a3e24,
    digletts_cave: 0x5a381d,
  };
  return { cliffGeo, spireGeo, plinthColor: plinthColors[complex] ?? style.pal.curb };
}

// Per-complex floor/path material tints (multiplies the procedural texture) so the ground
// reads as the intended biome: warm ochre/rust for Rock Tunnel, terracotta for Victory Road, etc.
const FLOOR_TINTS = {
  rock_tunnel: { floor: [1.75, 1.25, 0.72], path: [1.92, 1.48, 0.92] },
  victory_road: { floor: [1.28, 0.86, 0.70], path: [1.24, 0.94, 0.82] },
  mt_moon: { floor: [0.95, 0.93, 1.06], path: [1.0, 0.98, 1.08] },
  cerulean_cave: { floor: [0.94, 0.92, 1.16], path: [1.02, 0.98, 1.22] },
  seafoam_islands: { floor: [0.92, 1.0, 1.06], path: [0.96, 1.02, 1.06] },
};
const _tintCache = new Map();

export function getTintedCavernMats(style) {
  const t = FLOOR_TINTS[style.complex];
  if (!t) return style.mats;
  let cached = _tintCache.get(style.key);
  if (cached) return cached;
  const floor = style.mats.floor.clone();
  floor.color.setRGB(...t.floor);
  const path = style.mats.path.clone();
  path.color.setRGB(...t.path);
  cached = { ...style.mats, floor, path };
  _tintCache.set(style.key, cached);
  return cached;
}

export function getCavernWallMat() {
  return getStdMat(0xffffff, { roughness: 0.88, metalness: 0.03, flatShading: true, vertexColors: true });
}
