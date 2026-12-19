import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';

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
  const safeHash = typeof hash2D === 'function' ? hash2D : localHash2D;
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
  const safeHash = typeof hash2D === 'function' ? hash2D : localHash2D;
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

// ---------------------------------------------------------------------------
// 6. Joe-verse Overworld Monuments, Mt. Rush-Joe, "J" Totems, Vending,
//    Fluttering "J" Pennants & Drifting Joe Sky Cloud
// ---------------------------------------------------------------------------

const _envPortraitCache = new Map();
const _envCanvasMatCache = new Map();
const _envCanvasTexCache = new Map();

function getEnvPortraitEntry(portraitKey = 'prof_joe') {
  const key = portraitKey || 'prof_joe';
  let entry = _envPortraitCache.get(key);
  if (!entry) {
    entry = { img: null, loaded: false, loading: false, callbacks: [] };
    _envPortraitCache.set(key, entry);
  }
  return entry;
}

function drawEnvProceduralJoeFace(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.66, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f5cfa0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.12, r * 0.5, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - r * 0.62, cy - r * 0.24, r * 1.24, r * 0.18);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - r * 0.3, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.fillRect(cx + r * 0.12, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.3, r * 0.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

function loadEnvJoePortrait(onReady, portraitKey = 'prof_joe') {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  const entry = getEnvPortraitEntry(portraitKey);
  if (entry.loaded && entry.img) {
    if (typeof onReady === 'function') onReady(entry.img);
    return entry.img;
  }
  if (typeof onReady === 'function') entry.callbacks.push(onReady);
  if (!entry.loading) {
    entry.loading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      entry.img = img;
      entry.loaded = true;
      while (entry.callbacks.length > 0) {
        const cb = entry.callbacks.shift();
        try { cb(img); } catch { /* ignore */ }
      }
    };
    img.onerror = () => {
      entry.callbacks.length = 0;
    };
    img.src = `${import.meta.env.BASE_URL}models/portraits/${portraitKey || 'prof_joe'}.webp`;
  }
  return null;
}

function getJoeMedallionMaterial(theme = 'bronze', portraitKey = 'prof_joe') {
  const pKey = portraitKey || 'prof_joe';
  const key = `joeMedallion:${theme}:${pKey}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const draw = (img) => {
      ctx.clearRect(0, 0, 256, 256);
      // Outer ring
      ctx.fillStyle = theme === 'stone' ? '#64748b' : '#b45309';
      ctx.beginPath();
      ctx.arc(128, 128, 124, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme === 'stone' ? '#cbd5e1' : '#facc15';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(128, 128, 114, 0, Math.PI * 2);
      ctx.stroke();

      // Inner portrait circle
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(128, 128, 102, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = theme === 'stone' ? '#334155' : '#451a03';
        ctx.fillRect(0, 0, 256, 256);
        ctx.drawImage(img, 24, 24, 208, 208);
        if (theme === 'stone') {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.fillRect(0, 0, 256, 256);
        } else {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
          ctx.fillRect(0, 0, 256, 256);
        }
        ctx.restore();
      } else {
        drawEnvProceduralJoeFace(ctx, 128, 128, 96);
      }

      // Small top "J" laurel badge
      ctx.fillStyle = theme === 'stone' ? '#334155' : '#78350f';
      ctx.beginPath();
      ctx.arc(128, 224, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('J', 128, 225);
    };

    const entry = getEnvPortraitEntry(pKey);
    draw(entry.loaded ? entry.img : null);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);

    loadEnvJoePortrait((img) => {
      draw(img);
      tex.needsUpdate = true;
    }, pKey);
  }

  const mat = new THREE.MeshLambertMaterial({
    map: tex,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoePlaqueMaterial(text, bg = '#1e293b', border = '#facc15', fg = '#fef08a') {
  const key = `joePlaque:${bg}:${text}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = fg;
    ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoeColaFrontMaterial() {
  const key = 'joeColaFront';
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');

    // Red cabinet body
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 192, 320);
    // White stripe + header banner
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(10, 14, 172, 62);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 14, 172, 62);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 29px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE-COLA', 96, 46);

    // Drink display window
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 92, 156, 114);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 92, 156, 114);

    const canColors = ['#ef4444', '#38bdf8', '#facc15', '#22c55e'];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = 30 + col * 36;
        const cy = 104 + row * 50;
        ctx.fillStyle = canColors[(col + row) % canColors.length];
        ctx.fillRect(cx, cy, 24, 34);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + 2, cy + 12, 20, 6);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx, cy + 37, 24, 5);
      }
    }

    // Coin slot & push panel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(130, 218, 42, 34);
    ctx.fillStyle = '#334155';
    ctx.fillRect(148, 224, 6, 20);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('J₽100', 72, 236);

    // Dispense chute
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 260, 148, 44);
    ctx.fillStyle = '#475569';
    ctx.fillRect(28, 266, 136, 10);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 0.22,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoeTotemFaceMaterial() {
  const key = 'joeTotemJ';
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 240);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 92, 220);

    // Carved glowing gold "J" glyph
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 132px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', 66, 134);
    ctx.fillStyle = '#facc15';
    ctx.fillText('J', 62, 130);

    // Small chevron runes above/below
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(64, 34); ctx.lineTo(80, 52); ctx.lineTo(48, 52); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(64, 222); ctx.lineTo(80, 204); ctx.lineTo(48, 204); ctx.closePath(); ctx.fill();

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoePennantMaterial(colorHex = 0xdc2626, accentHex = 0xfacc15) {
  const key = `joePennant:${colorHex}:${accentHex}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const bg = '#' + new THREE.Color(colorHex).getHexString();
    const ac = '#' + new THREE.Color(accentHex).getHexString();
    ctx.clearRect(0, 0, 192, 96);

    // Swallowtail/triangular pennant shape
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(188, 48);
    ctx.lineTo(0, 92);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ac;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = ac;
    ctx.font = '900 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', 54, 49);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.25,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

/**
 * Builds sculpted low-poly Joe monument statues (tiered stone/bronze pedestal + faceted
 * Joe bust + framed relief medallion compositing setting-specific NPC Joe portraits).
 */
export function buildJoeStatues({
  placements = [],
  getEffectiveGroundHeight,
  boxGeo,
  cachedGeo,
  stdMat,
  registerStaticGroup,
  obstacles = null,
}) {
  if (typeof document === 'undefined' || !placements.length) return;
  const stoneDark = stdMat(0x475569, { flatShading: true, roughness: 0.88 });
  const stoneMid = stdMat(0x94a3b8, { flatShading: true, roughness: 0.82 });
  const stoneLight = stdMat(0xe2e8f0, { flatShading: true, roughness: 0.78 });
  const bronzeMat = stdMat(0xb45309, { flatShading: true, roughness: 0.36, metalness: 0.58 });
  const goldMat = stdMat(0xfacc15, { flatShading: true, roughness: 0.28, metalness: 0.65 });
  const medalGeo = cachedGeo('joe:statue:medal', () => new THREE.CircleGeometry(0.32, 16));
  const headGeo = cachedGeo('joe:statue:head', () => new THREE.DodecahedronGeometry(0.28, 0));
  const plaqueGeo = cachedGeo('joe:statue:plaque', () => new THREE.PlaneGeometry(0.74, 0.19));

  for (const p of placements) {
    const medalMat = getJoeMedallionMaterial('bronze', p.portraitKey || 'prof_joe');
    const scale = p.scale || 1.0;
    const baseY = (p.y != null ? p.y : getEffectiveGroundHeight(p.x, p.z)) - 0.03;
    const grp = new THREE.Group();
    grp.position.set(p.x, baseY, p.z);
    if (p.rotY) grp.rotation.y = p.rotY;
    grp.scale.setScalar(scale);

    // Tiered stone pedestal
    const step1 = new THREE.Mesh(boxGeo(1.18, 0.18, 1.18), stoneDark);
    step1.position.y = 0.09;
    step1.receiveShadow = true;
    grp.add(step1);

    const step2 = new THREE.Mesh(boxGeo(0.92, 0.16, 0.92), stoneMid);
    step2.position.y = 0.26;
    step2.receiveShadow = true;
    grp.add(step2);

    const plinth = new THREE.Mesh(boxGeo(0.72, 0.86, 0.72), stoneLight);
    plinth.position.y = 0.77;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const cap = new THREE.Mesh(boxGeo(0.86, 0.12, 0.86), goldMat);
    cap.position.y = 1.26;
    cap.castShadow = true;
    grp.add(cap);

    // Sculpted bronze faceted Joe bust
    const shoulders = new THREE.Mesh(boxGeo(0.68, 0.34, 0.42), bronzeMat);
    shoulders.position.y = 1.49;
    shoulders.castShadow = true;
    grp.add(shoulders);

    const neck = new THREE.Mesh(boxGeo(0.22, 0.14, 0.22), bronzeMat);
    neck.position.y = 1.72;
    grp.add(neck);

    const head = new THREE.Mesh(headGeo, bronzeMat);
    head.position.set(0, 1.98, 0.02);
    head.scale.set(0.96, 1.08, 0.96);
    head.castShadow = true;
    grp.add(head);

    // Iconic sculpted cap & brim
    const capCrown = new THREE.Mesh(boxGeo(0.46, 0.16, 0.46), goldMat);
    capCrown.position.set(0, 2.2, 0.0);
    grp.add(capCrown);

    const capBrim = new THREE.Mesh(boxGeo(0.44, 0.06, 0.24), goldMat);
    capBrim.position.set(0, 2.13, 0.26);
    grp.add(capBrim);

    // Framed Joe portrait medallion on front (and back) of the pedestal
    const medalRim = new THREE.Mesh(boxGeo(0.68, 0.68, 0.05), goldMat);
    medalRim.position.set(0, 0.82, 0.365);
    medalRim.rotation.z = Math.PI * 0.25;
    grp.add(medalRim);

    const medalFront = new THREE.Mesh(medalGeo, medalMat);
    medalFront.position.set(0, 0.82, 0.4);
    grp.add(medalFront);

    const medalBack = new THREE.Mesh(medalGeo, medalMat);
    medalBack.position.set(0, 0.82, -0.375);
    medalBack.rotation.y = Math.PI;
    grp.add(medalBack);

    // Bronze label plaque at pedestal base
    const plaqueMat = getJoePlaqueMaterial(p.label || 'JOE MONUMENT');
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, 0.34, 0.475);
    grp.add(plaque);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, p.x, p.z, 5);
    if (obstacles && p.collide !== false) {
      obstacles.push({ x: p.x, z: p.z, radius: 0.56 * scale });
    }
  }
}

/**
 * Builds cliffside carved "Mt. Rush-Joe" granite reliefs and carved stone "J" totems
 * flanking Victory Road / Indigo League entrances.
 */
export function buildMtRushJoeAndTotems({
  rushPlacements = [],
  totemPlacements = [],
  getEffectiveGroundHeight,
  boxGeo,
  cachedGeo,
  stdMat,
  registerStaticGroup,
}) {
  if (typeof document === 'undefined') return;
  const graniteDark = stdMat(0x475569, { flatShading: true, roughness: 0.92 });
  const graniteMid = stdMat(0x64748b, { flatShading: true, roughness: 0.9 });
  const graniteLight = stdMat(0x94a3b8, { flatShading: true, roughness: 0.86 });
  const goldMat = stdMat(0xfacc15, { flatShading: true, roughness: 0.35, metalness: 0.55 });
  const stoneMedalMat = getJoeMedallionMaterial('stone');
  const headGeo = cachedGeo('joe:rush:head', () => new THREE.DodecahedronGeometry(0.68, 0));
  const medalGeo = cachedGeo('joe:rush:medal', () => new THREE.CircleGeometry(0.54, 16));
  const plaqueGeo = cachedGeo('joe:rush:plaque', () => new THREE.PlaneGeometry(2.8, 0.5));

  for (const r of rushPlacements) {
    const stoneMedalMat = getJoeMedallionMaterial('stone', r.portraitKey || 'prof_joe');
    const scale = r.scale || 1.0;
    const baseY = r.y != null ? r.y : getEffectiveGroundHeight(r.x, r.z);
    const grp = new THREE.Group();
    grp.position.set(r.x, baseY, r.z);
    if (r.rotY) grp.rotation.y = r.rotY;
    grp.scale.setScalar(scale);

    // Wide carved cliff slab backing
    const cliffSlab = new THREE.Mesh(boxGeo(5.6, 2.9, 1.5), graniteDark);
    cliffSlab.position.set(0, 1.45, -0.5);
    cliffSlab.castShadow = true;
    cliffSlab.receiveShadow = true;
    grp.add(cliffSlab);

    // Three monumental carved Joe faces (Mt. Rush-Joe!)
    const offsets = [
      { x: -1.65, y: 1.55, z: 0.12, yaw: -0.22, s: 0.82 },
      { x: 0.0, y: 1.82, z: 0.34, yaw: 0.0, s: 1.05 },
      { x: 1.65, y: 1.52, z: 0.12, yaw: 0.22, s: 0.82 },
    ];
    for (const o of offsets) {
      const bust = new THREE.Group();
      bust.position.set(o.x, o.y, o.z);
      bust.rotation.y = o.yaw;
      bust.scale.setScalar(o.s);

      const crag = new THREE.Mesh(headGeo, graniteMid);
      crag.scale.set(1.05, 1.18, 0.85);
      crag.castShadow = true;
      bust.add(crag);

      const brow = new THREE.Mesh(boxGeo(0.95, 0.18, 0.38), graniteLight);
      brow.position.set(0, 0.22, 0.44);
      bust.add(brow);

      const nose = new THREE.Mesh(boxGeo(0.22, 0.36, 0.36), graniteLight);
      nose.position.set(0, -0.02, 0.56);
      bust.add(nose);

      const chin = new THREE.Mesh(boxGeo(0.56, 0.24, 0.3), graniteLight);
      chin.position.set(0, -0.44, 0.4);
      bust.add(chin);

      const visor = new THREE.Mesh(boxGeo(0.96, 0.14, 0.52), graniteDark);
      visor.position.set(0, 0.52, 0.34);
      bust.add(visor);

      grp.add(bust);
    }

    // Center subtle carved stone portrait relief medallion
    const medal = new THREE.Mesh(medalGeo, stoneMedalMat);
    medal.position.set(0, 1.72, 1.02);
    grp.add(medal);

    // Subtle carved bronze ridge plaque
    const plaque = new THREE.Mesh(
      plaqueGeo,
      getJoePlaqueMaterial(r.label || 'MT. RUSH-JOE', '#334155', '#facc15', '#fef9c3')
    );
    plaque.position.set(0, 0.42, 0.32);
    grp.add(plaque);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh || obj.isGroup) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });

    registerStaticGroup(grp, r.x, r.z, 10);
  }

  // Carved stone "J" totems flanking Victory Road / Indigo League entrances
  const totemFaceMat = getJoeTotemFaceMaterial();
  const totemFaceGeo = cachedGeo('joe:totem:face', () => new THREE.PlaneGeometry(0.56, 1.18));
  for (const t of totemPlacements) {
    const baseY = (t.y != null ? t.y : getEffectiveGroundHeight(t.x, t.z)) - 0.04;
    const grp = new THREE.Group();
    grp.position.set(t.x, baseY, t.z);
    if (t.rotY) grp.rotation.y = t.rotY;

    const base = new THREE.Mesh(boxGeo(0.86, 0.24, 0.86), graniteDark);
    base.position.y = 0.12;
    grp.add(base);

    const shaft = new THREE.Mesh(boxGeo(0.64, 1.56, 0.64), graniteMid);
    shaft.position.y = 1.02;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    grp.add(shaft);

    const cap = new THREE.Mesh(boxGeo(0.82, 0.18, 0.82), goldMat);
    cap.position.y = 1.88;
    grp.add(cap);

    const finial = new THREE.Mesh(boxGeo(0.28, 0.28, 0.28), goldMat);
    finial.position.y = 2.12;
    finial.rotation.z = Math.PI * 0.25;
    finial.rotation.y = Math.PI * 0.25;
    grp.add(finial);

    for (const side of [1, -1]) {
      const f = new THREE.Mesh(totemFaceGeo, totemFaceMat);
      f.position.set(0, 1.04, side * 0.33);
      if (side < 0) f.rotation.y = Math.PI;
      grp.add(f);
    }

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, t.x, t.z, 5);
  }
}

/**
 * Places branded low-poly "JOE-COLA" vending machines cleanly off walkable paths.
 */
export function buildJoeVendingMachines({
  placements = [],
  getEffectiveGroundHeight,
  boxGeo,
  stdMat,
  registerStaticGroup,
  obstacles = null,
}) {
  if (typeof document === 'undefined' || !placements.length) return;
  const redMat = stdMat(0xdc2626, { flatShading: true, roughness: 0.42, metalness: 0.2 });
  const darkMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.65, metalness: 0.35 });
  const frontMat = getJoeColaFrontMaterial();
  const frontGeo = new THREE.PlaneGeometry(0.76, 1.38);

  for (const v of placements) {
    const baseY = getEffectiveGroundHeight(v.x, v.z) - 0.02;
    const grp = new THREE.Group();
    grp.position.set(v.x, baseY, v.z);
    if (v.rotY) grp.rotation.y = v.rotY;

    const foot = new THREE.Mesh(boxGeo(0.84, 0.08, 0.62), darkMat);
    foot.position.y = 0.04;
    grp.add(foot);

    const body = new THREE.Mesh(boxGeo(0.82, 1.44, 0.56), redMat);
    body.position.y = 0.8;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const front = new THREE.Mesh(frontGeo, frontMat);
    front.position.set(0, 0.8, 0.29);
    grp.add(front);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, v.x, v.z, 4);
    if (obstacles && v.collide !== false) {
      obstacles.push({ x: v.x, z: v.z, radius: 0.42 });
    }
  }
}

/**
 * Creates a pole-mounted fluttering "J" pennant returning `{ grp, pivot, phase }`
 * for lightweight zero-allocation animation in `Overworld.update`.
 */
export function createJoePennant({
  x,
  y,
  z,
  color = 0xdc2626,
  accentColor = 0xfacc15,
  height = 2.6,
  phase = 0,
  boxGeo,
  cachedGeo,
  stdMat,
}) {
  if (typeof document === 'undefined') return null;
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const poleMat = stdMat(0x475569, { roughness: 0.4, metalness: 0.6 });
  const goldMat = stdMat(0xfacc15, { roughness: 0.28, metalness: 0.68 });
  const poleGeo = cachedGeo('joe:pennant:pole', () => new THREE.CylinderGeometry(0.035, 0.048, 1.0, 6));
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.scale.set(1, height, 1);
  pole.position.y = height * 0.5;
  pole.castShadow = true;
  grp.add(pole);

  const finial = new THREE.Mesh(boxGeo(0.11, 0.11, 0.11), goldMat);
  finial.position.y = height + 0.05;
  finial.rotation.y = Math.PI * 0.25;
  grp.add(finial);

  const pivot = new THREE.Group();
  pivot.position.set(0.03, height - 0.24, 0);

  const flagGeo = cachedGeo('joe:pennant:flag', () => {
    const g = new THREE.PlaneGeometry(0.84, 0.42);
    g.translate(0.42, 0, 0);
    return g;
  });
  const flag = new THREE.Mesh(flagGeo, getJoePennantMaterial(color, accentColor));
  pivot.add(flag);
  grp.add(pivot);

  return { grp, pivot, phase };
}

/**
 * Builds a subtle low-poly Joe-shaped cloud high in the overworld sky that drifts slowly.
 */
export function buildJoeSkyCloud({ x = -60, y = 44, z = -40, scale = 1.0, stdMat, group }) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);

  const cloudMat = stdMat(0xf8fafc, {
    flatShading: true,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });
  const capCloudMat = stdMat(0xe2e8f0, {
    flatShading: true,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.68,
  });

  // Soft puffy silhouette evoking a friendly capped Joe profile in the clouds
  const puffs = [
    { px: 0, py: 0, pz: 0, sx: 6.2, sy: 2.2, sz: 4.4, mat: cloudMat },        // Main head puff
    { px: -4.2, py: -0.6, pz: 0.4, sx: 3.4, sy: 1.8, sz: 3.2, mat: cloudMat }, // Left cheek puff
    { px: 4.2, py: -0.6, pz: 0.3, sx: 3.2, sy: 1.8, sz: 3.0, mat: cloudMat },  // Right cheek puff
    { px: 0.4, py: 1.8, pz: -0.4, sx: 4.8, sy: 1.4, sz: 3.4, mat: capCloudMat }, // Cap crown puff
    { px: 4.6, py: 1.35, pz: 0.1, sx: 3.6, sy: 0.72, sz: 2.2, mat: capCloudMat }, // Iconic cap brim!
    { px: -1.8, py: -1.4, pz: 1.2, sx: 2.8, sy: 1.0, sz: 2.0, mat: cloudMat }, // Chin/collar trail
    { px: 2.0, py: -1.4, pz: 1.0, sx: 2.8, sy: 1.0, sz: 2.0, mat: cloudMat },
  ];
  const puffGeo = new THREE.DodecahedronGeometry(1.0, 0);
  for (const pf of puffs) {
    const m = new THREE.Mesh(puffGeo, pf.mat);
    m.position.set(pf.px, pf.py, pf.pz);
    m.scale.set(pf.sx, pf.sy, pf.sz);
    grp.add(m);
  }
  mergeStaticGroupMeshes(grp);
  grp.traverse((obj) => {
    if (obj.isMesh) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });
  group.add(grp);
  return { grp, baseY: y, minX: -290, maxX: 290, speed: 1.9, z };
}
