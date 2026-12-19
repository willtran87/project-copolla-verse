/** Shared dungeon prop geometries (grass tufts, tree crowns, crystals, prop set), Dr. Joe diary prop and gravestone epitaphs (split from ../dungeonStyles.js) */
import * as THREE from 'three';
import { buildFacetedRockGeo } from '../interiorStyles.js';
import { getStdMat, getEmissiveMat, sharedDungeonGeo, mergePartGeometries } from './core.js';

// ============================================================================
// Stylized Shared Low-Poly Geometries (Grass Tufts, Trees, Props, Crystals)
// ============================================================================

export function getTallGrassTuftGeo(S) {
  return sharedDungeonGeo(`tallGrassTuft_${S}`, () => {
    const bladeBase = new THREE.ConeGeometry(0.085, 0.42, 4);
    bladeBase.translate(0, 0.21, 0);
    const parts = [];
    const offsets = [
      [0, 0, 0, 0.08, 0, 0.06, 1.05],
      [-0.28, -0.24, 0.22, 0.4, -0.18, 0.95],
      [0.28, -0.22, -0.2, 1.1, 0.2, 0.92],
      [-0.24, 0.26, -0.18, 2.3, 0.22, 1.0],
      [0.26, 0.24, 0.16, 3.8, -0.2, 0.9],
      [-0.04, -0.32, 0.24, 4.9, 0.05, 0.85],
      [0.06, 0.30, -0.22, 5.6, -0.08, 0.88],
    ];
    for (const [ox, oz, rx, ry, rz, sy] of offsets) {
      parts.push({
        geo: bladeBase,
        pos: [ox * S * 0.82, 0.018, oz * S * 0.82],
        rot: [rx, ry, rz],
        scale: [1, sy, 1],
        color: 0x15803d,
        topColor: 0x4ade80,
      });
    }
    const merged = mergePartGeometries(parts);
    bladeBase.dispose();
    return merged;
  });
}

export function getPineCrownGeo() {
  return sharedDungeonGeo('pineCrown3Tier', () => {
    const c1 = new THREE.ConeGeometry(0.70, 0.92, 7);
    const c2 = new THREE.ConeGeometry(0.56, 0.84, 7);
    const c3 = new THREE.ConeGeometry(0.40, 0.72, 7);
    const merged = mergePartGeometries([
      { geo: c1, pos: [0, 1.08, 0], color: 0x14532d, topColor: 0x166534 },
      { geo: c2, pos: [0, 1.62, 0], rot: [0, 0.4, 0], color: 0x166534, topColor: 0x15803d },
      { geo: c3, pos: [0, 2.12, 0], rot: [0, 0.8, 0], color: 0x15803d, topColor: 0x22c55e },
    ]);
    c1.dispose();
    c2.dispose();
    c3.dispose();
    return merged;
  });
}

export function getOakCrownGeo() {
  return sharedDungeonGeo('oakCrown3Cluster', () => {
    const d1 = new THREE.DodecahedronGeometry(0.68, 0);
    const d2 = new THREE.DodecahedronGeometry(0.52, 0);
    const d3 = new THREE.DodecahedronGeometry(0.42, 0);
    const merged = mergePartGeometries([
      { geo: d1, pos: [0, 1.18, 0], color: 0x14532d, topColor: 0x166534 },
      { geo: d2, pos: [-0.16, 1.56, 0.1], rot: [0, 0.8, 0], color: 0x166534, topColor: 0x15803d },
      { geo: d3, pos: [0.14, 1.78, -0.08], rot: [0, 1.6, 0], color: 0x15803d, topColor: 0x22c55e },
    ]);
    d1.dispose();
    d2.dispose();
    d3.dispose();
    return merged;
  });
}

export function getCrystalClusterGeo() {
  return sharedDungeonGeo('crystalCluster', () => {
    const shard = new THREE.ConeGeometry(0.14, 0.62, 5);
    shard.translate(0, 0.31, 0);
    const merged = mergePartGeometries([
      { geo: shard, pos: [0, 0, 0], rot: [0.1, 0, -0.08], scale: [1.1, 1.15, 1.1] },
      { geo: shard, pos: [0.14, 0, 0.08], rot: [0.35, 1.2, 0.28], scale: [0.8, 0.78, 0.8] },
      { geo: shard, pos: [-0.13, 0, -0.06], rot: [-0.28, 2.4, -0.32], scale: [0.72, 0.7, 0.72] },
    ]);
    shard.dispose();
    return merged;
  });
}

export function getPropGeometries(style) {
  const { tileset, complex } = style;

  if (tileset === 'CEMETERY') {
    const tombGeo = sharedDungeonGeo('prop_tombstone', () => {
      const base = new THREE.BoxGeometry(0.74, 0.2, 0.68);
      const slab = new THREE.BoxGeometry(0.56, 0.76, 0.26);
      const cap = new THREE.CylinderGeometry(0.28, 0.28, 0.26, 6);
      cap.rotateX(Math.PI * 0.5);
      const crest = new THREE.BoxGeometry(0.28, 0.08, 0.06);
      const crestV = new THREE.BoxGeometry(0.08, 0.32, 0.06);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.1, 0], color: 0x4c4063 },
        { geo: slab, pos: [0, 0.58, -0.06], color: 0x8d82a3 },
        { geo: cap, pos: [0, 0.96, -0.06], color: 0xa599bd },
        { geo: crest, pos: [0, 0.68, 0.08], color: 0xc4b5fd },
        { geo: crestV, pos: [0, 0.64, 0.08], color: 0xc4b5fd },
      ]);
      base.dispose();
      slab.dispose();
      cap.dispose();
      crest.dispose();
      crestV.dispose();
      return merged;
    });
    const urnGeo = sharedDungeonGeo('prop_urn', () => {
      const ped = new THREE.BoxGeometry(0.64, 0.36, 0.64);
      const body = new THREE.CylinderGeometry(0.24, 0.16, 0.42, 7);
      const rim = new THREE.CylinderGeometry(0.26, 0.22, 0.1, 7);
      const merged = mergePartGeometries([
        { geo: ped, pos: [0, 0.18, 0], color: 0x4c4063 },
        { geo: body, pos: [0, 0.57, 0], color: 0x9d91b5 },
        { geo: rim, pos: [0, 0.83, 0], color: 0xc4b5fd },
      ]);
      ped.dispose();
      body.dispose();
      rim.dispose();
      return merged;
    });
    return { primaryGeo: tombGeo, secondaryGeo: urnGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  if (tileset === 'SHIP') {
    const crateGeo = sharedDungeonGeo('prop_ship_crate', () => {
      const box = new THREE.BoxGeometry(0.76, 0.72, 0.76);
      const bandTop = new THREE.BoxGeometry(0.82, 0.1, 0.82);
      const bandBot = new THREE.BoxGeometry(0.82, 0.1, 0.82);
      const cross = new THREE.BoxGeometry(0.8, 0.54, 0.14);
      const merged = mergePartGeometries([
        { geo: box, pos: [0, 0.36, 0], color: 0x9a5b2c },
        { geo: bandTop, pos: [0, 0.66, 0], color: 0x5c3416 },
        { geo: bandBot, pos: [0, 0.06, 0], color: 0x5c3416 },
        { geo: cross, pos: [0, 0.36, 0], color: 0x472814 },
      ]);
      box.dispose();
      bandTop.dispose();
      bandBot.dispose();
      cross.dispose();
      return merged;
    });
    const tableGeo = sharedDungeonGeo('prop_ship_table', () => {
      const top = new THREE.BoxGeometry(0.92, 0.1, 0.78);
      const leg = new THREE.BoxGeometry(0.12, 0.58, 0.12);
      const cloth = new THREE.BoxGeometry(0.68, 0.03, 0.52);
      const merged = mergePartGeometries([
        { geo: top, pos: [0, 0.62, 0], color: 0xb46936 },
        { geo: leg, pos: [-0.34, 0.29, -0.26], color: 0x5c3416 },
        { geo: leg, pos: [0.34, 0.29, -0.26], color: 0x5c3416 },
        { geo: leg, pos: [-0.34, 0.29, 0.26], color: 0x5c3416 },
        { geo: leg, pos: [0.34, 0.29, 0.26], color: 0x5c3416 },
        { geo: cloth, pos: [0, 0.68, 0], color: 0xfef3c7 },
      ]);
      top.dispose();
      leg.dispose();
      cloth.dispose();
      return merged;
    });
    return { primaryGeo: crateGeo, secondaryGeo: tableGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  if (tileset === 'FACILITY' || tileset === 'LOBBY' || tileset === 'INTERIOR' || tileset === 'UNDERGROUND') {
    if (complex === 'pokemon_mansion') {
      const pillarGeo = sharedDungeonGeo('prop_mansion_pillar', () => {
        const plinth = new THREE.BoxGeometry(0.84, 0.22, 0.84);
        const col = new THREE.CylinderGeometry(0.28, 0.32, 0.86, 8);
        const cap = new THREE.BoxGeometry(0.78, 0.16, 0.78);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.11, 0], color: 0x57534e },
          { geo: col, pos: [0, 0.65, 0], color: 0x9c958f },
          { geo: cap, pos: [0, 1.14, 0], color: 0x78716c },
        ]);
        plinth.dispose();
        col.dispose();
        cap.dispose();
        return merged;
      });
      const bookcaseGeo = sharedDungeonGeo('prop_mansion_case', () => {
        const body = new THREE.BoxGeometry(0.92, 1.12, 0.64);
        const shelf = new THREE.BoxGeometry(0.84, 0.14, 0.56);
        const merged = mergePartGeometries([
          { geo: body, pos: [0, 0.56, 0], color: 0x5c2d0c },
          { geo: shelf, pos: [0, 0.42, 0.08], color: 0x991b1b },
          { geo: shelf, pos: [0, 0.78, 0.08], color: 0xb45309 },
        ]);
        body.dispose();
        shelf.dispose();
        return merged;
      });
      return { primaryGeo: pillarGeo, secondaryGeo: bookcaseGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
    }

    if (complex === 'power_plant') {
      // Solid brushed-steel industrial transformer / generator housing with dark louvered vents (no glowing topper)
      const transformerGeo = sharedDungeonGeo('prop_power_transformer_v2', () => {
        const base = new THREE.BoxGeometry(1.06, 0.20, 1.02);
        const body = new THREE.BoxGeometry(0.92, 0.70, 0.86);
        const cap = new THREE.BoxGeometry(0.98, 0.10, 0.92);
        const vent = new THREE.BoxGeometry(0.72, 0.09, 0.06);
        const fin = new THREE.BoxGeometry(0.08, 0.56, 0.92);
        const merged = mergePartGeometries([
          { geo: base, pos: [0, 0.10, 0], color: 0x1e293b },
          { geo: body, pos: [0, 0.55, 0], color: 0x64748b },
          { geo: cap, pos: [0, 0.95, 0], color: 0x94a3b8 },
          { geo: vent, pos: [0, 0.38, 0.42], color: 0x0f172a },
          { geo: vent, pos: [0, 0.55, 0.42], color: 0x0f172a },
          { geo: vent, pos: [0, 0.72, 0.42], color: 0x0f172a },
          { geo: fin, pos: [-0.46, 0.56, 0], color: 0x334155 },
          { geo: fin, pos: [0.46, 0.56, 0], color: 0x334155 },
        ]);
        base.dispose();
        body.dispose();
        cap.dispose();
        vent.dispose();
        fin.dispose();
        return merged;
      });
      // Sparse generator node with glowing amber coil topper
      const coilNodeGeo = sharedDungeonGeo('prop_power_coil_node_v2', () => {
        const base = new THREE.BoxGeometry(1.06, 0.20, 1.02);
        const body = new THREE.BoxGeometry(0.88, 0.72, 0.84);
        const cap = new THREE.BoxGeometry(0.94, 0.10, 0.88);
        const vent = new THREE.BoxGeometry(0.68, 0.10, 0.06);
        const collar = new THREE.CylinderGeometry(0.28, 0.32, 0.12, 8);
        const merged = mergePartGeometries([
          { geo: base, pos: [0, 0.10, 0], color: 0x1e293b },
          { geo: body, pos: [0, 0.56, 0], color: 0x475569 },
          { geo: cap, pos: [0, 0.96, 0], color: 0x94a3b8 },
          { geo: vent, pos: [0, 0.44, 0.41], color: 0x0f172a },
          { geo: vent, pos: [0, 0.64, 0.41], color: 0x0f172a },
          { geo: collar, pos: [0, 1.06, 0], color: 0xd97706 },
        ]);
        base.dispose();
        body.dispose();
        cap.dispose();
        vent.dispose();
        collar.dispose();
        return merged;
      });
      // Clean perimeter conduit wall panel (no bulbs)
      const conduitWallGeo = sharedDungeonGeo('prop_power_conduit_wall_v2', () => {
        const plinth = new THREE.BoxGeometry(1.22, 0.18, 0.94);
        const panel = new THREE.BoxGeometry(1.22, 0.56, 0.78);
        const topRail = new THREE.BoxGeometry(1.24, 0.08, 0.86);
        const pipe = new THREE.BoxGeometry(1.23, 0.08, 0.10);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.09, -0.04], color: 0x1e293b },
          { geo: panel, pos: [0, 0.46, -0.06], color: 0x475569 },
          { geo: topRail, pos: [0, 0.78, -0.05], color: 0x94a3b8 },
          { geo: pipe, pos: [0, 0.36, 0.35], color: 0xb45309 },
          { geo: pipe, pos: [0, 0.58, 0.35], color: 0x64748b },
        ]);
        plinth.dispose();
        panel.dispose();
        topRail.dispose();
        pipe.dispose();
        return merged;
      });
      const coilGlowGeo = sharedDungeonGeo('prop_power_coil_glow_v2', () => {
        const coil = new THREE.CylinderGeometry(0.20, 0.22, 0.26, 8);
        coil.translate(0, 1.24, 0);
        return coil;
      });
      return {
        primaryGeo: coilNodeGeo,
        secondaryGeo: transformerGeo,
        wallCabinetGeo: conduitWallGeo,
        dividerGeo: null,
        emissiveGeo: coilGlowGeo,
        emissiveColor: 0xf59e0b,
        primaryMatOpts: { vertexColors: true },
      };
    }

    const isRocket = complex === 'rocket_hideout';
    // Sleek wall-hugging architectural cabinetry / credenza (fuses cleanly along wall runs, zero screens)
    const wallCabinetGeo = sharedDungeonGeo(`prop_wall_cabinet_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.23, 0.14, 0.88);
      const body = new THREE.BoxGeometry(1.23, 0.56, 0.80);
      const top = new THREE.BoxGeometry(1.24, 0.08, 0.88);
      const door = new THREE.BoxGeometry(0.50, 0.42, 0.05);
      const trim = new THREE.BoxGeometry(1.23, 0.06, 0.06);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.07, -0.06], color: 0x171d29 },
        { geo: body, pos: [0, 0.42, -0.08], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.74, -0.06], color: isRocket ? 0x64748b : 0xcbd5e1 },
        { geo: door, pos: [-0.30, 0.40, 0.32], color: isRocket ? 0x334155 : 0x64748b },
        { geo: door, pos: [0.30, 0.40, 0.32], color: isRocket ? 0x334155 : 0x64748b },
        { geo: trim, pos: [0, 0.65, 0.33], color: isRocket ? 0xdc2626 : 0x22d3ee },
      ]);
      base.dispose();
      body.dispose();
      top.dispose();
      door.dispose();
      trim.dispose();
      return merged;
    });
    // Sleek open-facing desk counter (no monitor)
    const deskCounterGeo = sharedDungeonGeo(`prop_desk_counter_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.16, 0.64, 0.80);
      const top = new THREE.BoxGeometry(1.22, 0.09, 0.88);
      const trim = new THREE.BoxGeometry(1.18, 0.07, 0.05);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.32, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.685, 0], color: isRocket ? 0x94a3b8 : 0xe2e8f0 },
        { geo: trim, pos: [0, 0.58, 0.40], color: isRocket ? 0xdc2626 : 0x06b6d4 },
      ]);
      base.dispose();
      top.dispose();
      trim.dispose();
      return merged;
    });
    // Frosted glass office divider panel
    const dividerGeo = sharedDungeonGeo(`prop_glass_divider_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const sill = new THREE.BoxGeometry(1.22, 0.34, 0.24);
      const post = new THREE.BoxGeometry(0.08, 0.86, 0.16);
      const topBar = new THREE.BoxGeometry(1.22, 0.07, 0.16);
      const pane = new THREE.BoxGeometry(1.06, 0.74, 0.06);
      const merged = mergePartGeometries([
        { geo: sill, pos: [0, 0.17, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: post, pos: [-0.57, 0.76, 0], color: isRocket ? 0x64748b : 0x94a3b8 },
        { geo: post, pos: [0.57, 0.76, 0], color: isRocket ? 0x64748b : 0x94a3b8 },
        { geo: topBar, pos: [0, 1.18, 0], color: isRocket ? 0x94a3b8 : 0xcbd5e1 },
        { geo: pane, pos: [0, 0.74, 0], color: isRocket ? 0x64748b : 0xbae6fd },
      ]);
      sill.dispose();
      post.dispose();
      topBar.dispose();
      pane.dispose();
      return merged;
    });
    // Sparse workdesk with terminal monitor
    const consoleGeo = sharedDungeonGeo(`prop_console_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.14, 0.64, 0.80);
      const top = new THREE.BoxGeometry(1.20, 0.09, 0.88);
      const trim = new THREE.BoxGeometry(1.16, 0.07, 0.05);
      const tower = new THREE.BoxGeometry(0.76, 0.46, 0.34);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.32, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.685, 0], color: isRocket ? 0x94a3b8 : 0xe2e8f0 },
        { geo: trim, pos: [0, 0.58, 0.40], color: isRocket ? 0xdc2626 : 0x06b6d4 },
        { geo: tower, pos: [0, 0.96, -0.14], color: isRocket ? 0x334155 : 0x64748b },
      ]);
      base.dispose();
      top.dispose();
      trim.dispose();
      tower.dispose();
      return merged;
    });
    const screenGeo = sharedDungeonGeo('prop_console_screen_v2', () => {
      const g = new THREE.BoxGeometry(0.56, 0.28, 0.06);
      g.translate(0, 0.97, 0.04);
      return g;
    });
    return {
      primaryGeo: consoleGeo,
      secondaryGeo: deskCounterGeo,
      wallCabinetGeo,
      dividerGeo,
      emissiveGeo: screenGeo,
      emissiveColor: isRocket ? 0xef4444 : 0x22d3ee,
      primaryMatOpts: { vertexColors: true },
      dividerMatOpts: { vertexColors: true, roughness: 0.26, metalness: 0.14, transparent: true, opacity: 0.88 },
    };
  }

  if (tileset === 'FOREST') {
    const stumpGeo = sharedDungeonGeo('prop_forest_stump', () => {
      const trunk = new THREE.CylinderGeometry(0.28, 0.38, 0.48, 7);
      const ring = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 7);
      const merged = mergePartGeometries([
        { geo: trunk, pos: [0, 0.24, 0], color: 0x5c3416 },
        { geo: ring, pos: [0, 0.49, 0], color: 0xd9be83 },
      ]);
      trunk.dispose();
      ring.dispose();
      return merged;
    });
    const boulderGeo = sharedDungeonGeo('prop_forest_boulder', () => {
      const r1 = buildFacetedRockGeo(0.28, 0.48, 0.62, 7, 2, 0.16, 0.06, 51);
      const r2 = buildFacetedRockGeo(0.16, 0.28, 0.36, 6, 1, 0.15, 0.04, 73);
      return mergePartGeometries([
        { geo: r1, pos: [-0.04, 0, 0.02], color: 0x57534e, topColor: 0x87827d },
        { geo: r2, pos: [0.22, 0, -0.14], color: 0x44403c, topColor: 0x78716c },
      ]);
    });
    return { primaryGeo: stumpGeo, secondaryGeo: boulderGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  // CAVERN (boulders + stalagmites)
  const boulderGeo = sharedDungeonGeo(`prop_cavern_boulder_${complex}`, () => {
    const r1 = buildFacetedRockGeo(0.30, 0.50, 0.66, 7, 2, 0.16, 0.07, 17);
    const r2 = buildFacetedRockGeo(0.18, 0.32, 0.42, 6, 1, 0.18, 0.05, 41);
    const merged = mergePartGeometries([
      { geo: r1, pos: [-0.06, 0, 0.04], color: style.pal.propA },
      { geo: r2, pos: [0.22, 0, -0.14], color: style.pal.wallCap },
    ]);
    return merged;
  });
  const stalagmiteGeo = sharedDungeonGeo(`prop_cavern_stalagmite_${complex}`, () => {
    const s1 = buildFacetedRockGeo(0.10, 0.42, 1.05, 6, 2, 0.18, 0.06, 29);
    const s2 = buildFacetedRockGeo(0.08, 0.26, 0.65, 5, 1, 0.16, 0.05, 61);
    const merged = mergePartGeometries([
      { geo: s1, pos: [0, 0, 0], color: style.pal.propA },
      { geo: s2, pos: [0.2, 0, 0.15], color: style.pal.propB },
    ]);
    return merged;
  });
  return {
    primaryGeo: boulderGeo,
    secondaryGeo: stalagmiteGeo,
    emissiveGeo: null,
    emissiveColor: 0,
    primaryMatOpts: { vertexColors: true },
  };
}

/**
 * Low-poly "Diary of Dr. Joe" crimson leather journal prop with gold crest & parchment pages.
 */
export function createDiaryOfDrJoeProp({ withPedestal = true } = {}) {
  const grp = new THREE.Group();
  const woodMat = getStdMat(0x5c2d0c, { roughness: 0.78, flatShading: true });
  const leatherMat = getStdMat(0x991b1b, { roughness: 0.65, flatShading: true });
  const pageMat = getStdMat(0xfef3c7, { roughness: 0.82, flatShading: true });
  const goldMat = getStdMat(0xfacc15, { roughness: 0.36, metalness: 0.5, flatShading: true });

  const bookY = withPedestal ? 0.52 : 0.05;
  if (withPedestal) {
    const base = new THREE.Mesh(
      sharedDungeonGeo('diaryPedBase', () => new THREE.BoxGeometry(0.62, 0.09, 0.52)),
      woodMat
    );
    base.position.y = 0.045;
    grp.add(base);

    const post = new THREE.Mesh(
      sharedDungeonGeo('diaryPedPost', () => new THREE.BoxGeometry(0.32, 0.38, 0.28)),
      woodMat
    );
    post.position.y = 0.26;
    grp.add(post);

    const top = new THREE.Mesh(
      sharedDungeonGeo('diaryPedTop', () => new THREE.BoxGeometry(0.58, 0.06, 0.44)),
      woodMat
    );
    top.position.y = 0.47;
    top.rotation.x = 0.22;
    grp.add(top);
  }

  const cover = new THREE.Mesh(
    sharedDungeonGeo('diaryCover', () => new THREE.BoxGeometry(0.46, 0.04, 0.34)),
    leatherMat
  );
  cover.position.set(0, bookY, 0);
  if (withPedestal) cover.rotation.x = 0.22;
  grp.add(cover);

  const pages = new THREE.Mesh(
    sharedDungeonGeo('diaryPages', () => new THREE.BoxGeometry(0.41, 0.05, 0.30)),
    pageMat
  );
  pages.position.set(0, bookY + 0.025, 0);
  if (withPedestal) pages.rotation.x = 0.22;
  grp.add(pages);

  const clasp = new THREE.Mesh(
    sharedDungeonGeo('diaryClasp', () => new THREE.BoxGeometry(0.08, 0.03, 0.06)),
    goldMat
  );
  clasp.position.set(0.16, bookY + 0.045, 0.14);
  grp.add(clasp);

  // Small bookmark ribbon & subtle amber reading glow pip
  const ribbon = new THREE.Mesh(
    sharedDungeonGeo('diaryRibbon', () => new THREE.BoxGeometry(0.035, 0.02, 0.26)),
    getEmissiveMat(0xf59e0b, 0xd97706, 0.45, { roughness: 0.35 })
  );
  ribbon.position.set(-0.04, bookY + 0.052, 0.06);
  if (withPedestal) ribbon.rotation.x = 0.22;
  grp.add(ribbon);

  return grp;
}

export const JOE_GRAVESTONE_EPITAPHS = [
  {
    name: 'Ancient Joe Epitaph',
    dialogue: [
      'Here lies a trainer who forgot to buy Repels in Mt. Moon.',
      '"I only wanted one Zubatjoe... not seventy."',
    ],
  },
  {
    name: 'Haunted Joe Headstone',
    dialogue: [
      'In loving memory of a Magikarpjoe who only ever knew Splash.',
      'May it leap straight to Gyaradosjoe in the sky.',
    ],
  },
  {
    name: 'Weathered Joe Monument',
    dialogue: [
      '"Here rests Old Joe — he challenged Bruno with six Rattatajoes."',
      'Respect the hustle.',
    ],
  },
  {
    name: 'Mossy Joe Tablet',
    dialogue: [
      '"Always save before challenging a Gym Leader. Always."',
      '— Inscribed by a wiser Joe.',
    ],
  },
];
