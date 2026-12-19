import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';
export { buildJoeStatues, buildMtRushJoeAndTotems, buildJoeVendingMachines, createJoePennant, buildJoeSkyCloud } from './envStructures/joeMonuments.js';

function defaultMergeGeoParts(parts) {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < parts.length; i++) {
    if (normalized[i] !== parts[i]) normalized[i].dispose();
    parts[i].dispose();
  }
  return merged;
}

function localHash2D(ix, iz, seed = 0) {
  const h = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function hasMapKey(collection, key) {
  if (!collection || !key) return false;
  if (typeof collection.has === 'function') return collection.has(key);
  if (Array.isArray(collection)) return collection.includes(key);
  return false;
}

/**
 * Perturbs a cylinder/frustum geometry deterministically using quantized vertex positions
 * so seam vertices share identical displacements (zero cracks) before converting to
 * non-indexed flat-shaded facets.
 */
function buildFacetedRockGeo(rTop, rBot, height, radialSegs, heightSegs, jitterRadial, jitterY, seed) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, heightSegs);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r < 1e-4) continue;

    // Quantize coordinates so coincident seam vertices receive identical offsets
    const qx = Math.round(vx * 100);
    const qy = Math.round(vy * 100);
    const qz = Math.round(vz * 100);
    const hRad = localHash2D(qx + qy * 7, qz - qy * 5, seed);
    const hVer = localHash2D(qz + qy * 3, qx + qy * 11, seed + 17);

    const scaleR = 1 + (hRad - 0.5) * 2 * jitterRadial;
    // Keep bottom ring grounded (vy === 0) and top ring moderately level
    const dy = vy > 0.05 && vy < height - 0.05 ? (hVer - 0.5) * 2 * jitterY : 0;

    pos.setXYZ(i, vx * scaleR, vy + dy, vz * scaleR);
  }
  pos.needsUpdate = true;

  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

/**
 * 1. Chunk-instanced 3-tier faceted low-poly cliff rock formations.
 * Supports either precomputed `cliffTiles` OR direct grid scanning via `getPokeredTile`.
 */
export function buildDetailedCliffs({
  cliffTiles = null,
  excludeCliffSet = null,
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  HIGHLAND_MAP_KEYS,
  getPokeredTile,
  getPokeredMapAt,
  tileToWorld,
  getTerrainHeight,
  dist = null,
  hash2D = localHash2D,
  getChunkIndex,
  emitChunkedBatches,
  cachedGeo,
  stdMat,
}) {
  const safeHash = typeof hash2D === 'function' ? hash2D : localHash2D;
  const isExcludedCliff = (tx, tz) => {
    if (!excludeCliffSet) return false;
    const key = `${tx},${tz}`;
    if (typeof excludeCliffSet.has === 'function') return excludeCliffSet.has(key);
    if (Array.isArray(excludeCliffSet)) return excludeCliffSet.includes(key);
    return false;
  };
  const safeIdx = (val, len) => {
    const n = Number.isFinite(val) ? val : 0.5;
    return Math.max(0, Math.min(len - 1, Math.floor(n * len)));
  };
  const makeBuckets = () => Array.from({ length: 16 }, () => []);
  const baseBuckets = makeBuckets();
  const midBuckets = makeBuckets();
  const capBuckets = makeBuckets();

  const baseMat = stdMat(0xffffff, { flatShading: true, roughness: 0.9, metalness: 0.02 });
  const midMat = stdMat(0xffffff, { flatShading: true, roughness: 0.88, metalness: 0.02 });
  const capMat = stdMat(0xffffff, { flatShading: true, roughness: 0.84, metalness: 0.02 });

  // Unit-height [0..1] faceted rock strata so per-instance scale interlocks into continuous ridges
  const rockBaseGeo = cachedGeo('env:cliff:rockBase', () =>
    buildFacetedRockGeo(0.58, 0.68, 1.0, 8, 2, 0.08, 0.05, 11)
  );
  const rockMidGeo = cachedGeo('env:cliff:rockMid', () =>
    buildFacetedRockGeo(0.52, 0.62, 1.0, 6, 2, 0.1, 0.06, 29)
  );
  const rockCapGeo = cachedGeo('env:cliff:rockCap', () =>
    buildFacetedRockGeo(0.46, 0.56, 1.0, 6, 1, 0.08, 0.03, 47)
  );

  const lowlandBasePalette = [0x293548, 0x334155, 0x3d4c63];
  const lowlandMidPalette = [0x475569, 0x526177, 0x5c6d84];
  const lowlandCapPalette = [0x4d8b44, 0x457d3d, 0x58984e];

  const highlandBasePalette = [0x273244, 0x334155, 0x3a4759];
  const highlandMidPalette = [0x475569, 0x607087, 0x526074];
  const highlandCapPalette = [0xa1b0c4, 0xcbd5e1, 0xb5c3d4];

  const pushCliffTile = (entry) => {
    const { tx, tz, x, z, baseY, h, mapKey, isHighland, rotY } = entry;
    const ci = getChunkIndex(tx, tz);
    const hSafe = Number.isFinite(h) ? h : safeHash(tx, tz, 71);
    const h2Rand = safeHash(tx, tz, 73);
    const h3Rand = safeHash(tx, tz, 79);

    const palIdx = safeIdx(hSafe, 3);
    const midIdx = safeIdx(h2Rand, 3);
    const capIdx = safeIdx(h3Rand, 3);

    const baseColor = isHighland ? highlandBasePalette[palIdx] : lowlandBasePalette[palIdx];
    const midColor = isHighland ? highlandMidPalette[midIdx] : lowlandMidPalette[midIdx];
    let capColor = isHighland ? highlandCapPalette[capIdx] : lowlandCapPalette[capIdx];
    if (isHighland && (mapKey === 'IndigoPlateau' || mapKey === 'Route23') && h3Rand > 0.35) {
      capColor = 0xcbd5e1;
    }

    const baseFootprint = TILE_SIZE * 1.38;
    const midFootprint = TILE_SIZE * (1.24 + h2Rand * 0.08);
    const capFootprint = TILE_SIZE * (1.14 + h3Rand * 0.08);

    const baseAngle = typeof rotY === 'number' ? rotY : Math.floor(hSafe * 8) * (Math.PI * 0.25);
    const midAngle = baseAngle + (h2Rand - 0.5) * 0.75 + 0.35;
    const capAngle = midAngle + (h3Rand - 0.5) * 0.65;

    const offX = (h2Rand - 0.5) * 0.06;
    const offZ = (h3Rand - 0.5) * 0.06;
    const capH = 0.22 + h3Rand * 0.1;

    // Smooth ridge plateau heights so adjacent cliffs merge instead of spiky columns
    const smoothH1 = 1.18 + hSafe * 0.24;
    const smoothH2 = 0.62 + h2Rand * 0.2;

    baseBuckets[ci].push({
      x,
      y: baseY,
      z,
      rotY: baseAngle,
      sx: baseFootprint,
      sy: smoothH1,
      sz: baseFootprint,
      color: baseColor,
    });

    midBuckets[ci].push({
      x: x + offX,
      y: baseY + smoothH1 - 0.08,
      z: z + offZ,
      rotY: midAngle,
      sx: midFootprint,
      sy: smoothH2,
      sz: midFootprint,
      color: midColor,
    });

    capBuckets[ci].push({
      x: x + offX * 0.5,
      y: baseY + smoothH1 + smoothH2 - 0.1,
      z: z + offZ * 0.5,
      rotY: capAngle,
      sx: capFootprint,
      sy: capH,
      sz: capFootprint,
      color: capColor,
    });
  };

  if (Array.isArray(cliffTiles)) {
    for (let i = 0; i < cliffTiles.length; i++) {
      const t = cliffTiles[i];
      if (!t || typeof t.tx !== 'number' || typeof t.tz !== 'number') continue;
      if (isExcludedCliff(t.tx, t.tz)) continue;
      if (typeof t.dWalk === 'number' && t.dWalk > 4) continue;
      const worldPos =
        typeof t.x === 'number' && typeof t.z === 'number'
          ? { x: t.x, z: t.z }
          : tileToWorld
          ? tileToWorld(t.tx, t.tz)
          : null;
      if (!worldPos) continue;
      const mapKey = t.mapKey ?? getPokeredMapAt?.(t.tx, t.tz)?.key ?? '';
      const isHighland =
        typeof t.isHighland === 'boolean'
          ? t.isHighland
          : hasMapKey(HIGHLAND_MAP_KEYS, mapKey);
      const h = typeof t.h === 'number' ? t.h : safeHash(t.tx, t.tz, 71);
      const baseY =
        typeof t.baseY === 'number'
          ? t.baseY
          : (getTerrainHeight ? getTerrainHeight(worldPos.x, worldPos.z) : 0.72) - 0.14;

      pushCliffTile({
        tx: t.tx,
        tz: t.tz,
        x: worldPos.x,
        z: worldPos.z,
        baseY,
        h,
        mapKey,
        isHighland,
        rotY: t.rotY,
      });
    }
  } else if (getPokeredTile && TILE_CODES) {
    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        if (getPokeredTile(tx, tz) !== TILE_CODES.CLIFF) continue;
        if (isExcludedCliff(tx, tz)) continue;
        if (dist && dist[tz * POKERED_W + tx] > 4) continue;

        const { x, z } = tileToWorld(tx, tz);
        const h = safeHash(tx, tz, 71);
        const baseY = (getTerrainHeight ? getTerrainHeight(x, z) : 0.72) - 0.14;
        const mapKey = getPokeredMapAt?.(tx, tz)?.key || '';
        const isHighland = hasMapKey(HIGHLAND_MAP_KEYS, mapKey);

        pushCliffTile({ tx, tz, x, z, baseY, h, mapKey, isHighland });
      }
    }
  }

  emitChunkedBatches(baseBuckets, rockBaseGeo, baseMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(midBuckets, rockMidGeo, midMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(capBuckets, rockCapGeo, capMat, { castShadow: true, receiveShadow: true });
}

/**
 * 2. Detailed timber boardwalk bridges with recessed plank grooves, side stringers,
 *    capped water-edge rail posts, dual beveled guardrails, and banded water pilings.
 */
export function buildDetailedBridges({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  getPokeredTile,
  tileToWorld,
  getChunkIndex,
  emitChunkedBatches,
  cachedGeo,
  boxGeo,
  stdMat,
  mergeGeoParts,
}) {
  const safeHash = localHash2D;
  const merge = mergeGeoParts || defaultMergeGeoParts;

  const subDeckMat = stdMat(0x5c3721, { flatShading: true, roughness: 0.9 });
  const plankMat = stdMat(0xffffff, { flatShading: true, roughness: 0.82 });
  const stringerMat = stdMat(0x6b3e1b, { flatShading: true, roughness: 0.88 });
  const postMat = stdMat(0x6d3b17, { flatShading: true, roughness: 0.86 });
  const capMat = stdMat(0x4a2810, { flatShading: true, roughness: 0.82 });
  const railMat = stdMat(0x8c5220, { flatShading: true, roughness: 0.82 });
  const pilingMat = stdMat(0x4a2c16, { flatShading: true, roughness: 0.9 });
  const bandMat = stdMat(0x334155, { flatShading: true, roughness: 0.74, metalness: 0.25 });

  // Sub-deck stringer base sitting below the plank gaps (creates dark recessed plank grooves)
  const subDeckGeo = boxGeo(TILE_SIZE + 0.02, 0.11, TILE_SIZE + 0.02);

  // 4 spaced timber planks per tile with beveled edges
  const plankDeckGeo = cachedGeo('env:bridge:plankDeck', () => {
    const parts = [];
    const plankCount = 4;
    const pitch = TILE_SIZE / plankCount;
    const plankD = pitch - 0.036;
    for (let i = 0; i < plankCount; i++) {
      const zOff = -TILE_SIZE * 0.5 + pitch * (i + 0.5);
      const p = new THREE.BoxGeometry(TILE_SIZE + 0.015, 0.075, plankD);
      p.translate(0, 0, zOff);
      parts.push(p);
    }
    return merge(parts);
  });

  // Side curb stringer along water edge
  const stringerGeo = boxGeo(0.14, 0.14, TILE_SIZE + 0.04);

  // Dual beveled guardrails (upper handrail + mid rail) merged for one edge span
  const dualRailGeo = cachedGeo('env:bridge:dualRails', () => {
    const topRail = new THREE.CylinderGeometry(0.052, 0.052, TILE_SIZE + 0.04, 6);
    topRail.rotateX(Math.PI * 0.5);
    topRail.scale(0.9, 1.15, 1.0);
    topRail.translate(0, 0.55, 0);

    const midRail = new THREE.CylinderGeometry(0.042, 0.042, TILE_SIZE + 0.04, 6);
    midRail.rotateX(Math.PI * 0.5);
    midRail.scale(0.85, 1.05, 1.0);
    midRail.translate(0, 0.29, 0);

    return merge([topRail, midRail]);
  });

  // Chamfered rail post shaft (6-sided, origin at deckY)
  const railPostGeo = cachedGeo('env:bridge:railPost', () => {
    const g = new THREE.CylinderGeometry(0.072, 0.084, 0.72, 6);
    g.rotateY(Math.PI / 6);
    g.translate(0, 0.30, 0);
    return g;
  });

  // Pyramidal timber post cap
  const postCapGeo = cachedGeo('env:bridge:postCap', () => {
    const brim = new THREE.CylinderGeometry(0.105, 0.11, 0.04, 6);
    brim.rotateY(Math.PI / 6);
    brim.translate(0, 0.67, 0);
    const crown = new THREE.ConeGeometry(0.095, 0.075, 6);
    crown.rotateY(Math.PI / 6);
    crown.translate(0, 0.725, 0);
    return merge([brim, crown]);
  });

  // Tapered timber piling extending into water
  const pilingGeo = cachedGeo('env:bridge:piling', () => {
    const g = new THREE.CylinderGeometry(0.13, 0.18, 1.55, 6);
    g.translate(0, -0.78, 0);
    return g;
  });

  // Dual iron collar bands around water pilings
  const pilingBandGeo = cachedGeo('env:bridge:pilingBands', () => {
    const b1 = new THREE.CylinderGeometry(0.155, 0.155, 0.09, 6);
    b1.translate(0, -0.22, 0);
    const b2 = new THREE.CylinderGeometry(0.175, 0.175, 0.09, 6);
    b2.translate(0, -0.76, 0);
    return merge([b1, b2]);
  });

  const makeBuckets = () => Array.from({ length: 16 }, () => []);
  const subDeckBuckets = makeBuckets();
  const plankBuckets = makeBuckets();
  const stringerBuckets = makeBuckets();
  const railBuckets = makeBuckets();
  const postBuckets = makeBuckets();
  const capBuckets = makeBuckets();
  const pilingBuckets = makeBuckets();
  const bandBuckets = makeBuckets();

  const plankPalette = [0xb57432, 0xa8692b, 0xbe7c38, 0x9e6126];

  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const tileC = getPokeredTile(tx, tz);
      const isPierSpan =
        tz > 0 &&
        tz < POKERED_H - 1 &&
        ((tileC === TILE_CODES.FENCE &&
          (getPokeredTile(tx, tz - 1) === TILE_CODES.DOOR || getPokeredTile(tx, tz - 1) === TILE_CODES.BRIDGE) &&
          getPokeredTile(tx, tz + 1) === TILE_CODES.BRIDGE) ||
          (tileC === TILE_CODES.DOOR &&
            getPokeredTile(tx, tz - 1) === TILE_CODES.BRIDGE &&
            getPokeredTile(tx, tz + 1) === TILE_CODES.FENCE));
      if (tileC !== TILE_CODES.BRIDGE && !isPierSpan) continue;
      const { x, z } = tileToWorld(tx, tz);
      const ci = getChunkIndex(tx, tz);
      const deckY = 0.42;

      const isBridgeOrSpan = (bx, bz) => {
        const bc = getPokeredTile(bx, bz);
        if (bc === TILE_CODES.BRIDGE) return true;
        if (bz <= 0 || bz >= POKERED_H - 1) return false;
        return (
          (bc === TILE_CODES.FENCE &&
            (getPokeredTile(bx, bz - 1) === TILE_CODES.DOOR || getPokeredTile(bx, bz - 1) === TILE_CODES.BRIDGE) &&
            getPokeredTile(bx, bz + 1) === TILE_CODES.BRIDGE) ||
          (bc === TILE_CODES.DOOR &&
            getPokeredTile(bx, bz - 1) === TILE_CODES.BRIDGE &&
            getPokeredTile(bx, bz + 1) === TILE_CODES.FENCE)
        );
      };
      const bW = isBridgeOrSpan(tx - 1, tz);
      const bE = isBridgeOrSpan(tx + 1, tz);
      const bN = isBridgeOrSpan(tx, tz - 1);
      const bS = isBridgeOrSpan(tx, tz + 1);
      const isEW = (bE || bW) && !(bN || bS);
      const deckRotY = isEW ? Math.PI * 0.5 : 0;

      subDeckBuckets[ci].push({
        x,
        y: deckY - 0.125,
        z,
        rotY: 0,
        scale: 1,
      });

      plankBuckets[ci].push({
        x,
        y: deckY - 0.038,
        z,
        rotY: deckRotY,
        scale: 1,
        color: plankPalette[(tx * 3 + tz * 5) & 3],
      });

      const nW = getPokeredTile(tx - 1, tz) === TILE_CODES.WATER;
      const nE = getPokeredTile(tx + 1, tz) === TILE_CODES.WATER;
      const nN = getPokeredTile(tx, tz - 1) === TILE_CODES.WATER;
      const nS = getPokeredTile(tx, tz + 1) === TILE_CODES.WATER;

      const edgeOffset = TILE_SIZE * 0.45;
      const postInset = TILE_SIZE * 0.44;

      if (nW) {
        const ex = x - edgeOffset;
        stringerBuckets[ci].push({ x: ex, y: deckY + 0.01, z, rotY: 0, scale: 1 });
        railBuckets[ci].push({ x: ex, y: deckY, z, rotY: 0, scale: 1 });
        postBuckets[ci].push({ x: x - postInset, y: deckY, z, rotY: 0, scale: 1 });
        capBuckets[ci].push({ x: x - postInset, y: deckY, z, rotY: 0, scale: 1 });
      }
      if (nE) {
        const ex = x + edgeOffset;
        stringerBuckets[ci].push({ x: ex, y: deckY + 0.01, z, rotY: 0, scale: 1 });
        railBuckets[ci].push({ x: ex, y: deckY, z, rotY: 0, scale: 1 });
        postBuckets[ci].push({ x: x + postInset, y: deckY, z, rotY: 0, scale: 1 });
        capBuckets[ci].push({ x: x + postInset, y: deckY, z, rotY: 0, scale: 1 });
      }
      if (nN) {
        const ez = z - edgeOffset;
        stringerBuckets[ci].push({ x, y: deckY + 0.01, z: ez, rotY: Math.PI * 0.5, scale: 1 });
        railBuckets[ci].push({ x, y: deckY, z: ez, rotY: Math.PI * 0.5, scale: 1 });
        if (!nW && !nE) {
          postBuckets[ci].push({ x, y: deckY, z: z - postInset, rotY: 0, scale: 1 });
          capBuckets[ci].push({ x, y: deckY, z: z - postInset, rotY: 0, scale: 1 });
        }
      }
      if (nS) {
        const ez = z + edgeOffset;
        stringerBuckets[ci].push({ x, y: deckY + 0.01, z: ez, rotY: Math.PI * 0.5, scale: 1 });
        railBuckets[ci].push({ x, y: deckY, z: ez, rotY: Math.PI * 0.5, scale: 1 });
        if (!nW && !nE) {
          postBuckets[ci].push({ x, y: deckY, z: z + postInset, rotY: 0, scale: 1 });
          capBuckets[ci].push({ x, y: deckY, z: z + postInset, rotY: 0, scale: 1 });
        }
      }

      if ((nW || nE || nN || nS) && ((tx + tz) % 2 === 0)) {
        const px = nW ? x - TILE_SIZE * 0.36 : nE ? x + TILE_SIZE * 0.36 : x;
        const pz = nN ? z - TILE_SIZE * 0.36 : nS ? z + TILE_SIZE * 0.36 : z;
        pilingBuckets[ci].push({ x: px, y: deckY, z: pz, rotY: 0, scale: 1 });
        bandBuckets[ci].push({ x: px, y: deckY, z: pz, rotY: 0, scale: 1 });
      }
    }
  }

  emitChunkedBatches(subDeckBuckets, subDeckGeo, subDeckMat, { castShadow: false, receiveShadow: true });
  emitChunkedBatches(plankBuckets, plankDeckGeo, plankMat, { castShadow: false, receiveShadow: true });
  emitChunkedBatches(stringerBuckets, stringerGeo, stringerMat, { castShadow: false, receiveShadow: true });
  emitChunkedBatches(railBuckets, dualRailGeo, railMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(postBuckets, railPostGeo, postMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(capBuckets, postCapGeo, capMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(pilingBuckets, pilingGeo, pilingMat, { castShadow: false, receiveShadow: false });
  emitChunkedBatches(bandBuckets, pilingBandGeo, bandMat, { castShadow: false, receiveShadow: false });
}

/**
 * 3. Detailed low-poly ledges with earthen/rock embankment strata, faceted buttresses,
 *    overhanging top turf/stone lip, bright jump-direction trim, and directional chevron studs.
 */
export function buildDetailedLedges({
  POKERED_LEDGES,
  HIGHLAND_MAP_KEYS,
  getPokeredMapAt,
  getEffectiveGroundHeight,
  cachedGeo,
  boxGeo,
  stdMat,
  group,
  graphicsQuality = 'high',
  registerStaticChunk = null,
}) {
  const highQuality = graphicsQuality === 'high';

  const buttressGeo = cachedGeo('env:ledge:buttress', () => {
    const g = new THREE.CylinderGeometry(0.14, 0.25, 0.38, 5);
    g.scale(1.0, 1.0, 0.68);
    return g;
  });

  // Tapered end anchor stones flanking each ledge
  const endBoulderGeo = cachedGeo('env:ledge:endAnchor', () => {
    const g = new THREE.CylinderGeometry(0.18, 0.28, 0.36, 5);
    g.scale(0.8, 1.0, 1.15);
    return g;
  });

  // Crisp dark backing pad under each directional chevron for high camera contrast
  const chevronBaseGeo = cachedGeo('env:ledge:chevronBase', () => {
    const pad = new THREE.CylinderGeometry(0.155, 0.175, 0.026, 4);
    pad.rotateY(Math.PI * 0.25);
    pad.scale(1.32, 1.0, 1.15);
    return pad;
  });

  // Crisp chamfered directional chevron stud pointing in +Z (jump direction)
  const chevronGeo = cachedGeo('env:ledge:chevron', () => {
    const tip = new THREE.ConeGeometry(0.145, 0.22, 4);
    tip.rotateY(Math.PI * 0.25);
    tip.rotateX(Math.PI * 0.5);
    tip.scale(1.28, 0.38, 1.0);
    return tip;
  });

  for (const ledge of POKERED_LEDGES) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(ledge.x, ledge.z);
    const mapInfo = typeof ledge.tx === 'number' ? getPokeredMapAt(ledge.tx, ledge.tz) : null;
    const isRock = hasMapKey(HIGHLAND_MAP_KEYS, mapInfo?.key || '');

    const baseColor = isRock ? 0x334155 : 0x3b2314;
    const bodyColor = isRock ? 0x475569 : 0x6b3e24;
    const strataColor = isRock ? 0x64748b : 0x855233;
    const lipColor = isRock ? 0x94a3b8 : 0x67ba50;
    const trimColor = isRock ? 0xe2e8f0 : 0x84cc16;
    const chevronBaseColor = isRock ? 0x1e293b : 0x2f5e1e;
    const chevronColor = isRock ? 0xf8fafc : 0xd9f99d;

    const baseMat = stdMat(baseColor, { flatShading: true, roughness: 0.9 });
    const bodyMat = stdMat(bodyColor, { flatShading: true, roughness: 0.88 });
    const strataMat = stdMat(strataColor, { flatShading: true, roughness: 0.86 });
    const lipMat = stdMat(lipColor, { flatShading: true, roughness: 0.82 });
    const trimMat = stdMat(trimColor, { flatShading: true, roughness: 0.74 });
    const chevronBaseMat = stdMat(chevronBaseColor, { flatShading: true, roughness: 0.86 });
    const chevronMat = stdMat(chevronColor, { flatShading: true, roughness: 0.72 });

    const w = ledge.halfWidth * 2;

    // Lower flared base strata
    const step1 = new THREE.Mesh(boxGeo(w + 0.18, 0.13, 0.96), baseMat);
    step1.position.set(0, 0.065, 0.04);
    step1.castShadow = highQuality;
    step1.receiveShadow = true;
    grp.add(step1);

    // Mid embankment body
    const step2 = new THREE.Mesh(boxGeo(w + 0.06, 0.17, 0.8), bodyMat);
    step2.position.set(0, 0.21, 0.0);
    step2.castShadow = highQuality;
    step2.receiveShadow = true;
    grp.add(step2);

    // Upper compressed rock/earth strata
    const step3 = new THREE.Mesh(boxGeo(w, 0.13, 0.72), strataMat);
    step3.position.set(0, 0.35, -0.02);
    step3.castShadow = highQuality;
    step3.receiveShadow = true;
    grp.add(step3);

    // Faceted buttresses along the drop face
    const ribCount = Math.max(2, Math.round(w / 1.35));
    for (let ri = 0; ri < ribCount; ri++) {
      const t = ribCount === 1 ? 0.5 : ri / (ribCount - 1);
      const rx = -w * 0.42 + t * (w * 0.84);
      const rib = new THREE.Mesh(buttressGeo, ri % 2 === 0 ? bodyMat : baseMat);
      const s = 0.86 + ((ri * 37) % 10) * 0.026;
      rib.position.set(rx, 0.2, 0.39);
      rib.scale.set(s, 0.92 + (ri % 3) * 0.08, s);
      rib.castShadow = highQuality;
      rib.receiveShadow = true;
      grp.add(rib);
    }

    // End anchor stones
    for (const side of [-1, 1]) {
      const endStone = new THREE.Mesh(endBoulderGeo, baseMat);
      endStone.position.set(side * (w * 0.5 + 0.04), 0.18, 0.06);
      endStone.rotation.y = side * 0.35;
      endStone.castShadow = highQuality;
      endStone.receiveShadow = true;
      grp.add(endStone);
    }

    // Overhanging sunlit grass / highland stone turf lip + crisp directional undercut shadow
    const dropShadowMat = stdMat(isRock ? 0x101824 : 0x140b06, { flatShading: true, roughness: 0.96 });
    const dropShadow = new THREE.Mesh(boxGeo(w + 0.2, 0.08, 0.28), dropShadowMat);
    dropShadow.position.set(0, 0.405, 0.44);
    dropShadow.receiveShadow = true;
    grp.add(dropShadow);

    const sideBevelMat = stdMat(isRock ? 0x334155 : 0x4b2a17, { flatShading: true, roughness: 0.92 });
    for (const side of [-1, 1]) {
      const sideBevel = new THREE.Mesh(boxGeo(0.08, 0.22, 0.86), sideBevelMat);
      sideBevel.position.set(side * (w * 0.5 + 0.09), 0.34, 0.08);
      grp.add(sideBevel);
    }

    const capMesh = new THREE.Mesh(boxGeo(w + 0.18, 0.095, 0.92), lipMat);
    capMesh.position.set(0, 0.485, 0.08);
    capMesh.castShadow = highQuality;
    capMesh.receiveShadow = true;
    grp.add(capMesh);

    // Gentle back-lip transition on the approach side
    const backLip = new THREE.Mesh(boxGeo(w + 0.08, 0.055, 0.22), lipMat);
    backLip.position.set(0, 0.43, -0.34);
    backLip.receiveShadow = true;
    grp.add(backLip);

    // Bright jump-direction edge trim bar
    const jumpTrim = new THREE.Mesh(boxGeo(w + 0.18, 0.072, 0.125), trimMat);
    jumpTrim.position.set(0, 0.468, 0.52);
    grp.add(jumpTrim);

    // Directional chevron studs along front lip pointing in jump direction (+Z)
    const chevCount = Math.max(1, Math.round(w / 1.25));
    for (let ci = 0; ci < chevCount; ci++) {
      const cx = chevCount === 1 ? 0 : -w * 0.36 + (ci / (chevCount - 1)) * (w * 0.72);
      const pad = new THREE.Mesh(chevronBaseGeo, chevronBaseMat);
      pad.position.set(cx, 0.54, 0.36);
      grp.add(pad);
      const chev = new THREE.Mesh(chevronGeo, chevronMat);
      chev.position.set(cx, 0.562, 0.38);
      grp.add(chev);
    }

    grp.position.set(ledge.x, baseY - 0.06, ledge.z);
    grp.rotation.y = Math.atan2(ledge.dirX || 0, ledge.dirZ ?? 1);
    for (let mi = 0; mi < grp.children.length; mi++) {
      const m = grp.children[mi];
      m.updateMatrix();
      m.matrixAutoUpdate = false;
    }
    if (typeof registerStaticChunk === 'function') {
      const cx = ledge.x;
      const cz = ledge.z;
      const r = Math.max(w, 2) * 0.5 + 2;
      registerStaticChunk(grp, cx, cz, r);
    } else {
      mergeStaticGroupMeshes(grp);
      grp.updateMatrix();
      grp.matrixAutoUpdate = false;
      group.add(grp);
    }
  }
}

/**
 * 4. Detailed town white picket fences & route chamfered log timber fences.
 */
export function buildDetailedFences({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  TOWN_MAP_KEYS,
  getPokeredTile,
  getPokeredMapAt,
  tileToWorld,
  getEffectiveGroundHeight,
  getChunkIndex,
  emitChunkedBatches,
  cachedGeo,
  boxGeo,
  stdMat,
  mergeGeoParts,
}) {
  const safeHash = localHash2D;
  const merge = mergeGeoParts || defaultMergeGeoParts;
  const makeBuckets = () => Array.from({ length: 16 }, () => []);

  const whitePostBuckets = makeBuckets();
  const whiteCollarBuckets = makeBuckets();
  const whiteRailBuckets = makeBuckets();
  const whitePicketBuckets = makeBuckets();

  const woodPostBuckets = makeBuckets();
  const woodCollarBuckets = makeBuckets();
  const woodRailBuckets = makeBuckets();

  const dockPostBuckets = makeBuckets();
  const dockCapBuckets = makeBuckets();
  const dockRailBuckets = makeBuckets();

  const whiteWoodMat = stdMat(0xf8fafc, { flatShading: true, roughness: 0.72 });
  const whiteCollarMat = stdMat(0x475569, { flatShading: true, roughness: 0.88 });
  const woodPostMat = stdMat(0x78350f, { flatShading: true, roughness: 0.88 });
  const woodCollarMat = stdMat(0x3f200d, { flatShading: true, roughness: 0.86 });
  const woodRailMat = stdMat(0x92400e, { flatShading: true, roughness: 0.84 });
  const dockPostMat = stdMat(0x1e3a8a, { flatShading: true, roughness: 0.72 });
  const dockCapMat = stdMat(0xfacc15, { flatShading: true, roughness: 0.35, metalness: 0.5 });
  const dockRailMat = stdMat(0xd97706, { flatShading: true, roughness: 0.78 });

  // Town white picket fence geometries
  const whitePostGeo = cachedGeo('env:fence:whitePost', () => {
    const shaft = new THREE.BoxGeometry(0.15, 0.7, 0.15);
    shaft.translate(0, 0.42, 0);
    const brim = new THREE.BoxGeometry(0.2, 0.045, 0.2);
    brim.translate(0, 0.77, 0);
    const cap = new THREE.ConeGeometry(0.13, 0.11, 4);
    cap.rotateY(Math.PI * 0.25);
    cap.translate(0, 0.84, 0);
    return merge([shaft, brim, cap]);
  });

  const whiteCollarGeo = cachedGeo('env:fence:whiteCollar', () => {
    const plinth = new THREE.BoxGeometry(0.22, 0.09, 0.22);
    plinth.translate(0, 0.045, 0);
    return plinth;
  });

  // Unit-length (1.0 along X) white rail scaled by sx
  const whiteRailGeo = boxGeo(1.0, 0.095, 0.075);

  const picketGeo = cachedGeo('env:fence:whitePicket', () => {
    const slat = new THREE.BoxGeometry(0.105, 0.58, 0.048);
    slat.translate(0, 0.35, 0);
    const tip = new THREE.ConeGeometry(0.074, 0.11, 4);
    tip.rotateY(Math.PI * 0.25);
    tip.scale(1.0, 1.0, 0.45);
    tip.translate(0, 0.695, 0);
    return merge([slat, tip]);
  });

  // Route chamfered log post with pointed cap
  const woodPostGeo = cachedGeo('env:fence:woodPost', () => {
    const shaft = new THREE.CylinderGeometry(0.095, 0.115, 0.84, 6);
    shaft.rotateY(Math.PI / 6);
    shaft.translate(0, 0.42, 0);
    const cap = new THREE.ConeGeometry(0.108, 0.13, 6);
    cap.rotateY(Math.PI / 6);
    cap.translate(0, 0.905, 0);
    return merge([shaft, cap]);
  });

  // Dark timber / iron collar rings at post base and rail joints
  const woodCollarGeo = cachedGeo('env:fence:woodCollar', () => {
    const c0 = new THREE.CylinderGeometry(0.132, 0.136, 0.09, 6);
    c0.rotateY(Math.PI / 6);
    c0.translate(0, 0.06, 0);
    const c1 = new THREE.CylinderGeometry(0.122, 0.122, 0.065, 6);
    c1.rotateY(Math.PI / 6);
    c1.translate(0, 0.30, 0);
    const c2 = new THREE.CylinderGeometry(0.12, 0.12, 0.065, 6);
    c2.rotateY(Math.PI / 6);
    c2.translate(0, 0.64, 0);
    return merge([c0, c1, c2]);
  });

  // Unit-length (1.0 along X) beveled hexagonal timber rail scaled by sx
  const woodRailGeo = cachedGeo('env:fence:woodRail', () => {
    const g = new THREE.CylinderGeometry(0.056, 0.056, 1.0, 6);
    g.rotateZ(Math.PI * 0.5);
    g.scale(1.0, 1.08, 0.82);
    return g;
  });

  const dockPostGeo = cachedGeo('env:fence:dockPost', () => {
    const shaft = new THREE.CylinderGeometry(0.085, 0.105, 0.68, 6);
    shaft.rotateY(Math.PI / 6);
    shaft.translate(0, 0.34, 0);
    return shaft;
  });

  const dockCapGeo = cachedGeo('env:fence:dockCap', () => {
    const brim = new THREE.CylinderGeometry(0.115, 0.115, 0.06, 6);
    brim.rotateY(Math.PI / 6);
    brim.translate(0, 0.70, 0);
    const knob = new THREE.SphereGeometry(0.07, 6, 5);
    knob.translate(0, 0.77, 0);
    return merge([brim, knob]);
  });

  const emitSpan = (ci, fenceKind, cx, baseY, cz, rotY, spanLen, pA, pB) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const railHeights = fenceKind === 'town' ? [0.24, 0.56] : fenceKind === 'dock' ? [0.28, 0.56] : [0.30, 0.64];
    const railBuckets =
      fenceKind === 'town' ? whiteRailBuckets : fenceKind === 'dock' ? dockRailBuckets : woodRailBuckets;

    for (const ry of railHeights) {
      railBuckets[ci].push({
        x: cx,
        y: baseY + ry,
        z: cz,
        rotY,
        sx: spanLen,
        sy: 1,
        sz: 1,
      });
    }

    if (fenceKind === 'town') {
      // Evenly distribute pickets along span between post clearance margins
      const innerStart = pA + 0.19;
      const innerEnd = pB - 0.19;
      const innerLen = innerEnd - innerStart;
      if (innerLen > 0.04) {
        const count = Math.max(1, Math.round(innerLen / 0.28) + 1);
        for (let pi = 0; pi < count; pi++) {
          const t = count === 1 ? 0.5 : pi / (count - 1);
          const d = innerStart + t * innerLen;
          whitePicketBuckets[ci].push({
            x: cx + cosR * d,
            y: baseY,
            z: cz - sinR * d,
            rotY,
            scale: 1,
          });
        }
      }
    }
  };

  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      if (getPokeredTile(tx, tz) !== TILE_CODES.FENCE) continue;

      const { x, z } = tileToWorld(tx, tz);
      const ci = getChunkIndex(tx, tz);
      const mapKey = getPokeredMapAt(tx, tz)?.key || '';
      const isTown = hasMapKey(TOWN_MAP_KEYS, mapKey);

      const nE = getPokeredTile(tx + 1, tz) === TILE_CODES.FENCE;
      const nW = getPokeredTile(tx - 1, tz) === TILE_CODES.FENCE;
      const nN = getPokeredTile(tx, tz - 1) === TILE_CODES.FENCE;
      const nS = getPokeredTile(tx, tz + 1) === TILE_CODES.FENCE;

      const cN = getPokeredTile(tx, tz - 1);
      const cS = getPokeredTile(tx, tz + 1);
      const isDockRail =
        (cN === TILE_CODES.DOOR || cN === TILE_CODES.BRIDGE) && cS === TILE_CODES.BRIDGE;
      const fenceKind = isDockRail ? 'dock' : isTown ? 'town' : 'wood';
      const baseY = isDockRail ? 0.42 : getEffectiveGroundHeight(x, z) - 0.03;

      const postBuckets =
        fenceKind === 'dock' ? dockPostBuckets : fenceKind === 'town' ? whitePostBuckets : woodPostBuckets;

      const hasH = nE || nW;
      const hasV = nN || nS;

      const pushPost = (px, pz, rotY = 0) => {
        postBuckets[ci].push({ x: px, y: baseY, z: pz, rotY, scale: 1 });
        if (fenceKind === 'dock') {
          dockCapBuckets[ci].push({ x: px, y: baseY, z: pz, rotY, scale: 1 });
        } else if (fenceKind === 'town') {
          whiteCollarBuckets[ci].push({ x: px, y: baseY, z: pz, rotY, scale: 1 });
        } else {
          woodCollarBuckets[ci].push({ x: px, y: baseY, z: pz, rotY, scale: 1 });
        }
      };

      if (!hasH && !hasV) {
        // Isolated single-tile fence segment (e.g. Pallet Town house fence/mailbox)
        pushPost(x - 0.48, z, 0);
        pushPost(x + 0.48, z, 0);
        emitSpan(ci, fenceKind, x, baseY, z, 0, 1.06, -0.48, 0.48);
        continue;
      }

      if (hasH && hasV) {
        // Corner or T-junction: central corner post plus arms in connected directions
        pushPost(x, z, 0);
        if (nW) {
          emitSpan(ci, fenceKind, x - 0.35, baseY, z, 0, 0.72, -0.35, 0.35);
        }
        if (nE) {
          pushPost(x + TILE_SIZE * 0.5, z, 0);
          emitSpan(ci, fenceKind, x + 0.35, baseY, z, 0, 0.72, -0.35, 0.35);
        }
        if (nN) {
          emitSpan(ci, fenceKind, x, baseY, z - 0.35, Math.PI * 0.5, 0.72, -0.35, 0.35);
        }
        if (nS) {
          pushPost(x, z + TILE_SIZE * 0.5, Math.PI * 0.5);
          emitSpan(ci, fenceKind, x, baseY, z + 0.35, Math.PI * 0.5, 0.72, -0.35, 0.35);
        }
      } else if (hasH) {
        const minX = nW ? -TILE_SIZE * 0.5 : -0.54;
        const maxX = nE ? TILE_SIZE * 0.5 : 0.54;
        if (!nW) pushPost(x + minX, z, 0);
        if (!nE) pushPost(x + maxX, z, 0);
        if (nE) pushPost(x + TILE_SIZE * 0.5, z, 0);

        const spanLen = maxX - minX;
        const midOff = (minX + maxX) * 0.5;
        emitSpan(ci, fenceKind, x + midOff, baseY, z, 0, spanLen, -spanLen * 0.5, spanLen * 0.5);
      } else {
        // Pure vertical run
        const minZ = nN ? -TILE_SIZE * 0.5 : -0.54;
        const maxZ = nS ? TILE_SIZE * 0.5 : 0.54;
        if (!nN) pushPost(x, z + minZ, Math.PI * 0.5);
        if (!nS) pushPost(x, z + maxZ, Math.PI * 0.5);
        if (nS) pushPost(x, z + TILE_SIZE * 0.5, Math.PI * 0.5);

        const spanLen = maxZ - minZ;
        const midOff = (minZ + maxZ) * 0.5;
        emitSpan(
          ci,
          fenceKind,
          x,
          baseY,
          z + midOff,
          Math.PI * 0.5,
          spanLen,
          -spanLen * 0.5,
          spanLen * 0.5
        );
      }
    }
  }

  emitChunkedBatches(whitePostBuckets, whitePostGeo, whiteWoodMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(whiteCollarBuckets, whiteCollarGeo, whiteCollarMat, { castShadow: false, receiveShadow: true });
  emitChunkedBatches(whiteRailBuckets, whiteRailGeo, whiteWoodMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(whitePicketBuckets, picketGeo, whiteWoodMat, { castShadow: true, receiveShadow: true });

  emitChunkedBatches(woodPostBuckets, woodPostGeo, woodPostMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(woodCollarBuckets, woodCollarGeo, woodCollarMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(woodRailBuckets, woodRailGeo, woodRailMat, { castShadow: true, receiveShadow: true });

  emitChunkedBatches(dockPostBuckets, dockPostGeo, dockPostMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(dockCapBuckets, dockCapGeo, dockCapMat, { castShadow: true, receiveShadow: true });
  emitChunkedBatches(dockRailBuckets, woodRailGeo, dockRailMat, { castShadow: true, receiveShadow: true });
}

/**
 * 5. Subtle roadside ground accents: sparse chunk-instanced 3-blade meadow grass tufts
 *    and tiny flat roadside pebbles along route path edges.
 */
export function buildGroundAccents({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  getPokeredTile,
  getPokeredMapAt,
  tileToWorld,
  getEffectiveGroundHeight,
  TOWN_MAP_KEYS,
  HIGHLAND_MAP_KEYS,
  hash2D = localHash2D,
  getChunkIndex,
  emitChunkedBatches,
  cachedGeo,
  stdMat,
  mergeGeoParts,
}) {
  const safeHash = typeof hash2D === 'function' ? hash2D : localHash2D;
  const merge = mergeGeoParts || defaultMergeGeoParts;
  const makeBuckets = () => Array.from({ length: 16 }, () => []);

  const tuftBuckets = makeBuckets();
  const pebbleBuckets = makeBuckets();

  const tuftMat = stdMat(0xffffff, { flatShading: true, roughness: 0.85 });
  const pebbleMat = stdMat(0xffffff, { flatShading: true, roughness: 0.92 });

  // 3-blade low-poly meadow grass tuft
  const tuftGeo = cachedGeo('env:accent:grassTuft', () => {
    const blades = [
      { ang: 0.0, tilt: 0.28, h: 0.25, r: 0.044, ox: 0.02, oz: 0.0 },
      { ang: 2.15, tilt: 0.36, h: 0.2, r: 0.04, ox: -0.015, oz: 0.018 },
      { ang: 4.25, tilt: 0.32, h: 0.22, r: 0.042, ox: -0.01, oz: -0.02 },
    ];
    const parts = blades.map((b) => {
      const cone = new THREE.ConeGeometry(b.r, b.h, 3);
      cone.translate(0, b.h * 0.5, 0);
      cone.rotateZ(b.tilt);
      cone.rotateY(b.ang);
      cone.translate(b.ox, 0, b.oz);
      return cone;
    });
    return merge(parts);
  });

  // Cluster of 3 tiny flat roadside pebbles
  const pebbleGeo = cachedGeo('env:accent:pebbleCluster', () => {
    const specs = [
      { r: 0.068, sx: 1.15, sy: 0.38, sz: 0.9, ox: 0.0, oz: 0.0, rot: 0.2 },
      { r: 0.048, sx: 1.0, sy: 0.36, sz: 1.2, ox: 0.12, oz: 0.07, rot: 1.3 },
      { r: 0.04, sx: 1.1, sy: 0.35, sz: 0.85, ox: -0.09, oz: 0.08, rot: 2.4 },
    ];
    const parts = specs.map((s) => {
      const g = new THREE.DodecahedronGeometry(s.r, 0);
      g.scale(s.sx, s.sy, s.sz);
      g.rotateY(s.rot);
      g.translate(s.ox, s.r * s.sy * 0.45, s.oz);
      return g;
    });
    return merge(parts);
  });

  const tuftPalette = [0x58ae46, 0x5eb44b, 0x52a341];
  const pebblePalette = [0xb5aa96, 0x9c9486, 0xa89f8d];

  for (let tz = 1; tz < POKERED_H - 1; tz++) {
    for (let tx = 1; tx < POKERED_W - 1; tx++) {
      if (getPokeredTile(tx, tz) !== TILE_CODES.GROUND) continue;

      const cW = getPokeredTile(tx - 1, tz);
      const cE = getPokeredTile(tx + 1, tz);
      const cN = getPokeredTile(tx, tz - 1);
      const cS = getPokeredTile(tx, tz + 1);

      // Skip coastal sand tiles bordering water
      const nearWater =
        cW === TILE_CODES.WATER ||
        cE === TILE_CODES.WATER ||
        cN === TILE_CODES.WATER ||
        cS === TILE_CODES.WATER;
      if (nearWater) continue;

      const mapKey = getPokeredMapAt(tx, tz)?.key || '';
      const isTown = hasMapKey(TOWN_MAP_KEYS, mapKey);
      const isHighland = hasMapKey(HIGHLAND_MAP_KEYS, mapKey);

      const nearPath =
        cW === TILE_CODES.PATH ||
        cE === TILE_CODES.PATH ||
        cN === TILE_CODES.PATH ||
        cS === TILE_CODES.PATH;
      const nearTallGrass =
        cW === TILE_CODES.TALL_GRASS ||
        cE === TILE_CODES.TALL_GRASS ||
        cN === TILE_CODES.TALL_GRASS ||
        cS === TILE_CODES.TALL_GRASS;
      const nearFence =
        cW === TILE_CODES.FENCE ||
        cE === TILE_CODES.FENCE ||
        cN === TILE_CODES.FENCE ||
        cS === TILE_CODES.FENCE;

      if (!nearPath && !nearTallGrass && !nearFence) continue;

      const { x, z } = tileToWorld(tx, tz);
      const ci = getChunkIndex(tx, tz);
      const hA = safeHash(tx, tz, 83);
      const hB = safeHash(tx, tz, 89);

      // 1) Sparse 3-blade meadow grass tufts (~every 4th qualifying GROUND tile)
      //    In towns, exclude plaza/door-adjacent ground (only allow next to FENCE or TALL_GRASS)
      const allowTownTuft = !isTown || nearFence || nearTallGrass;
      if (!isHighland && allowTownTuft && hA < 0.25) {
        const ox = (safeHash(tx, tz, 91) - 0.5) * TILE_SIZE * 0.55;
        const oz = (safeHash(tx, tz, 97) - 0.5) * TILE_SIZE * 0.55;
        const wx = x + ox;
        const wz = z + oz;
        tuftBuckets[ci].push({
          x: wx,
          y: getEffectiveGroundHeight(wx, wz) - 0.012,
          z: wz,
          rotY: hB * Math.PI * 2,
          scale: 0.85 + hA * 1.4,
          color: tuftPalette[(tx + tz) % tuftPalette.length],
        });
      }

      // 2) Tiny flat roadside pebbles along route path edges
      if (!isTown && nearPath && hB < 0.24) {
        // Nudge cluster toward the bordering PATH tile edge
        let dirX = 0;
        let dirZ = 0;
        if (cE === TILE_CODES.PATH) dirX += 1;
        if (cW === TILE_CODES.PATH) dirX -= 1;
        if (cS === TILE_CODES.PATH) dirZ += 1;
        if (cN === TILE_CODES.PATH) dirZ -= 1;

        const edgeShift = TILE_SIZE * 0.34;
        const jitterX = (safeHash(tx, tz, 101) - 0.5) * 0.32;
        const jitterZ = (safeHash(tx, tz, 103) - 0.5) * 0.32;
        const px = x + dirX * edgeShift + jitterX;
        const pz = z + dirZ * edgeShift + jitterZ;

        pebbleBuckets[ci].push({
          x: px,
          y: getEffectiveGroundHeight(px, pz) - 0.008,
          z: pz,
          rotY: hA * Math.PI * 2,
          scale: 0.85 + hB * 1.3,
          color: pebblePalette[(tx * 2 + tz) % pebblePalette.length],
        });
      }
    }
  }

  emitChunkedBatches(tuftBuckets, tuftGeo, tuftMat, { castShadow: false, receiveShadow: true });
  emitChunkedBatches(pebbleBuckets, pebbleGeo, pebbleMat, { castShadow: false, receiveShadow: true });
}
