import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';

/**
 * Creates a MeshLambertMaterial factory matching the existing `stdMat(color, opts)`
 * signature and caching behavior so shared overworld architecture materials
 * deduplicate across chunks with crisp flat-shaded low-poly consistency.
 */
export function createCoherentMaterialFactory(cachedMat) {
  return (color, opts = {}) => {
    const {
      flatShading = false,
      emissive = 0x000000,
      emissiveIntensity = 0.0,
      transparent = false,
      opacity = 1.0,
    } = opts;
    const ei = Number(emissiveIntensity).toFixed(3);
    const op = Number(opacity).toFixed(3);
    const key = `lambert:${color}:${flatShading ? 1 : 0}:${emissive}:${ei}:${transparent ? 1 : 0}:${op}`;
    return cachedMat(
      key,
      () =>
        new THREE.MeshLambertMaterial({
          color,
          flatShading,
          emissive,
          emissiveIntensity,
          transparent,
          opacity,
        })
    );
  };
}

/**
 * Region-coherent stucco & roof palettes keyed by `getPokeredMapAt(...).key`.
 */
const REGION_BUILDING_PALETTES = {
  PalletTown: {
    walls: [0xf7f4ec, 0xf3efe4],
    roofs: [0x2d7a53, 0xc8372d],
  },
  ViridianCity: {
    walls: [0xf7f4ec, 0xf1f5ec],
    roofs: [0x2d7a53, 0xc8372d],
  },
  PewterCity: {
    walls: [0xebeef2, 0xe2e6ec],
    roofs: [0x4b5b6e, 0x5c6b7d],
  },
  CeruleanCity: {
    walls: [0xf8fafc, 0xf1f6fb],
    roofs: [0x2b5fb8, 0x1d4ed8],
  },
  VermilionCity: {
    walls: [0xfaf3e6, 0xf6ecdc],
    roofs: [0xb8651f, 0xa85818],
  },
  SaffronCity: {
    walls: [0xf6f5f0, 0xeeede6],
    roofs: [0x3b4978, 0x4b598a],
  },
  CeladonCity: {
    walls: [0xf7f4ec, 0xf1f6f3],
    roofs: [0x1b8278, 0x157268],
  },
  LavenderTown: {
    walls: [0xedeaf3, 0xe5e0ef],
    roofs: [0x6b3b82, 0x59306e],
  },
  FuchsiaCity: {
    walls: [0xf8f3f6, 0xf4ecf0],
    roofs: [0xa63a68, 0x8f3059],
  },
  CinnabarIsland: {
    walls: [0xdedad6, 0xd4ceca],
    roofs: [0xa63228, 0x8d2920],
  },
  IndigoPlateau: {
    walls: [0xe2e8f0, 0xdce2ec],
    roofs: [0x4f46e5, 0x4338ca],
  },
};

const DEFAULT_BUILDING_PALETTE = {
  walls: [0xf7f4ec, 0xf1f5f9, 0xebeef2],
  roofs: [0x2d7a53, 0xc8372d, 0x4b5b6e, 0xb8651f],
};

function createUnitUrnGeo(mergeGeoParts) {
  const base = new THREE.CylinderGeometry(0.18, 0.24, 0.14, 8);
  base.translate(0, 0.07, 0);
  const stem = new THREE.CylinderGeometry(0.10, 0.15, 0.16, 8);
  stem.translate(0, 0.22, 0);
  const bowl = new THREE.CylinderGeometry(0.26, 0.14, 0.22, 8);
  bowl.translate(0, 0.41, 0);
  const rim = new THREE.CylinderGeometry(0.29, 0.27, 0.06, 8);
  rim.translate(0, 0.55, 0);
  return mergeGeoParts([base, stem, bowl, rim]);
}

/**
 * Creates a unit 1x1x1 tapered hipped roof prism centered at XZ with y in [0..1].
 * Includes position, normal, and uv attributes with outward CCW triangle winding.
 */
function createUnitHippedRoofGeo(ridgeRatioX = 0.28, ridgeRatioZ = 0.04) {
  const bx = 0.5;
  const bz = 0.5;
  const rx = ridgeRatioX;
  const rz = ridgeRatioZ;

  // Bottom corners (y = 0)
  const b0 = [-bx, 0, bz];
  const b1 = [bx, 0, bz];
  const b2 = [bx, 0, -bz];
  const b3 = [-bx, 0, -bz];

  // Top ridge corners (y = 1)
  const t0 = [-rx, 1, rz];
  const t1 = [rx, 1, rz];
  const t2 = [rx, 1, -rz];
  const t3 = [-rx, 1, -rz];

  const positions = [];
  const uvs = [];

  const pushTri = (a, b, c, ua, ub, uc) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c, [0, 0], [1, 0], [1, 1]);
    pushTri(a, c, d, [0, 0], [1, 1], [0, 1]);
  };

  // 4 pitched slopes + top ridge cap + bottom
  pushQuad(b0, b1, t1, t0); // Front (+Z)
  pushQuad(b1, b2, t2, t1); // Right (+X)
  pushQuad(b2, b3, t3, t2); // Back (-Z)
  pushQuad(b3, b0, t0, t3); // Left (-X)
  pushQuad(t0, t1, t2, t3); // Top ridge (+Y)
  pushQuad(b0, b3, b2, b1); // Bottom (-Y)

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a unit 1x1x1 recessed hollow window frame with a central vertical mullion,
 * centered at XZ with y in [0..1].
 */
function createUnitWindowFrameGeo(mergeGeoParts) {
  const barT = 0.11;
  const sillH = 0.12;
  const mullionW = 0.06;

  const topBar = new THREE.BoxGeometry(1, barT, 1);
  topBar.translate(0, 1 - barT * 0.5, 0);

  const bottomSill = new THREE.BoxGeometry(1.1, sillH, 1.35);
  bottomSill.translate(0, sillH * 0.5, 0.12);

  const leftJamb = new THREE.BoxGeometry(barT, 1 - barT - sillH, 1);
  leftJamb.translate(-0.5 + barT * 0.5, sillH + (1 - barT - sillH) * 0.5, 0);

  const rightJamb = new THREE.BoxGeometry(barT, 1 - barT - sillH, 1);
  rightJamb.translate(0.5 - barT * 0.5, sillH + (1 - barT - sillH) * 0.5, 0);

  const vMullion = new THREE.BoxGeometry(mullionW, 1 - barT - sillH, 0.38);
  vMullion.translate(0, sillH + (1 - barT - sillH) * 0.5, 0.18);

  const hMullion = new THREE.BoxGeometry(1 - barT * 2, mullionW, 0.38);
  hMullion.translate(0, sillH + (1 - barT - sillH) * 0.55, 0.18);

  return mergeGeoParts([topBar, bottomSill, leftJamb, rightJamb, vMullion, hMullion]);
}

/**
 * Creates a unit 1x1x1 chamfered pillar prism centered at XZ with y in [0..1].
 */
function createUnitChamferPillarGeo(chamfer = 0.16) {
  const c = chamfer;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5 + c, -0.5);
  shape.lineTo(0.5 - c, -0.5);
  shape.lineTo(0.5, -0.5 + c);
  shape.lineTo(0.5, 0.5 - c);
  shape.lineTo(0.5 - c, 0.5);
  shape.lineTo(-0.5 + c, 0.5);
  shape.lineTo(-0.5, 0.5 - c);
  shape.lineTo(-0.5, -0.5 + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

/**
 * Renders remaining uncovered `TILE_CODES.BUILDING` footprints as detailed,
 * region-coherent low-poly town buildings across 16 spatial chunks.
 */
export function buildUnclaimedTownBuildings({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  getPokeredTile,
  getPokeredMapAt,
  tileToWorld,
  getEffectiveGroundHeight,
  coveredBuilding,
  getChunkIndex,
  emitChunkedBatches,
  cachedGeo,
  stdMat,
  mergeGeoParts,
  functionalDoorSet = null,
}) {
  const unitBoxGeo = cachedGeo('bldg:unitBox', () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    return g;
  });

  const hippedRoofGeo = cachedGeo('bldg:hippedRoof', () => createUnitHippedRoofGeo(0.28, 0.04));

  const winFrameGeo = cachedGeo('bldg:winFrame', () => {
    if (typeof mergeGeoParts === 'function') {
      return createUnitWindowFrameGeo(mergeGeoParts);
    }
    return unitBoxGeo;
  });

  const urnGeo = cachedGeo('bldg:stoneUrn', () => {
    if (typeof mergeGeoParts === 'function') {
      return createUnitUrnGeo(mergeGeoParts);
    }
    return unitBoxGeo;
  });

  const makeBuckets = () => Array.from({ length: 16 }, () => []);
  const plinthBuckets = makeBuckets();
  const wallBuckets = makeBuckets();
  const trimBuckets = makeBuckets();
  const roofBuckets = makeBuckets();
  const winFrameBuckets = makeBuckets();
  const winGlassBuckets = makeBuckets();
  const doorBuckets = makeBuckets();
  const shutterBuckets = makeBuckets();
  const goldBuckets = makeBuckets();
  const urnBuckets = makeBuckets();
  const flameBuckets = makeBuckets();

  const doorLookupSet =
    functionalDoorSet == null
      ? null
      : typeof functionalDoorSet.has === 'function'
      ? functionalDoorSet
      : new Set(functionalDoorSet);

  const isFunctionalDoorAt = (bx, bz) => {
    if (!doorLookupSet) return getPokeredTile(bx, bz) === TILE_CODES.DOOR;
    return doorLookupSet.has(`${bx},${bz}`) || doorLookupSet.has(bz * POKERED_W + bx);
  };

  const pushWindow = (ci, { x, y, z, rotY = 0, w, h, frameDepth = 0.09, shutterColor = null }) => {
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    const tx = Math.cos(rotY);
    const tz = -Math.sin(rotY);
    winFrameBuckets[ci].push({
      x: x + nx * 0.025,
      y,
      z: z + nz * 0.025,
      rotY,
      sx: w,
      sy: h,
      sz: frameDepth,
    });
    // Subtle light stone trim sill beneath the mullioned window frame
    plinthBuckets[ci].push({
      x: x + nx * 0.036,
      y: y - 0.008,
      z: z + nz * 0.036,
      rotY,
      sx: w * 1.14,
      sy: Math.max(0.055, h * 0.11),
      sz: frameDepth * 1.45,
      color: 0xcbd5e1,
    });
    // Glass sits recessed inside the hollow frame opening, behind mullions
    winGlassBuckets[ci].push({
      x: x + nx * 0.018,
      y: y + h * 0.11,
      z: z + nz * 0.018,
      rotY,
      sx: Math.max(0.18, w * 0.8),
      sy: Math.max(0.18, h * 0.77),
      sz: 0.024,
    });
    // Louvered shutters flanking town windows
    if (typeof shutterColor === 'number') {
      const shW = Math.max(0.12, w * 0.28);
      const shH = h * 0.94;
      const shOff = w * 0.5 + shW * 0.5 + 0.025;
      for (const side of [-1, 1]) {
        shutterBuckets[ci].push({
          x: x + nx * 0.02 + tx * (side * shOff),
          y: y + h * 0.03,
          z: z + nz * 0.02 + tz * (side * shOff),
          rotY,
          sx: shW,
          sy: shH,
          sz: 0.04,
          color: shutterColor,
        });
      }
    }
  };

  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const idx = tz * POKERED_W + tx;
      if (getPokeredTile(tx, tz) !== TILE_CODES.BUILDING || coveredBuilding[idx]) continue;

      let maxX = tx;
      while (
        maxX + 1 < POKERED_W &&
        maxX - tx + 1 < 6 &&
        getPokeredTile(maxX + 1, tz) === TILE_CODES.BUILDING &&
        !coveredBuilding[tz * POKERED_W + (maxX + 1)]
      ) {
        maxX++;
      }

      let maxZ = tz;
      while (maxZ + 1 < POKERED_H && maxZ - tz + 1 < 4) {
        let ok = true;
        let hasUnclaimedBuilding = false;
        for (let cx = tx; cx <= maxX; cx++) {
          const nidx = (maxZ + 1) * POKERED_W + cx;
          const nc = getPokeredTile(cx, maxZ + 1);
          if (nc === TILE_CODES.BUILDING && !coveredBuilding[nidx]) {
            hasUnclaimedBuilding = true;
          } else if (nc !== TILE_CODES.DOOR) {
            ok = false;
            break;
          }
        }
        if (!ok || !hasUnclaimedBuilding) break;
        maxZ++;
      }

      for (let bz = tz; bz <= maxZ; bz++) {
        for (let bx = tx; bx <= maxX; bx++) {
          coveredBuilding[bz * POKERED_W + bx] = 1;
        }
      }

      const c0 = tileToWorld(tx, tz);
      const c1 = tileToWorld(maxX, maxZ);
      const cx = (c0.x + c1.x) * 0.5;
      const tilesW = maxX - tx + 1;
      const tilesD = maxZ - tz + 1;
      const w = tilesW * TILE_SIZE - 0.12;

      // Determine doorway BEFORE sizing building depth so embedded DOOR tiles are never buried
      let hasDoor = false;
      let embeddedDoor = false;
      let doorX = cx;
      if (tilesW >= 2 && tilesD >= 2) {
        const halfMargin = Math.max(0, w * 0.5 - 0.65);
        for (let bx = tx; bx <= maxX; bx++) {
          if (isFunctionalDoorAt(bx, maxZ)) {
            const dw = tileToWorld(bx, maxZ);
            doorX = Math.max(cx - halfMargin, Math.min(cx + halfMargin, dw.x));
            hasDoor = true;
            embeddedDoor = true;
            break;
          }
        }
        if (!embeddedDoor && maxZ + 1 < POKERED_H) {
          for (let bx = tx; bx <= maxX; bx++) {
            if (isFunctionalDoorAt(bx, maxZ + 1)) {
              const dw = tileToWorld(bx, maxZ + 1);
              doorX = Math.max(cx - halfMargin, Math.min(cx + halfMargin, dw.x));
              hasDoor = true;
              break;
            }
          }
        }
      }

      let cz;
      let d;
      if (hasDoor && embeddedDoor) {
        const northEdge = c0.z - TILE_SIZE * 0.5 + 0.08;
        const southEdge = c1.z - 0.46;
        d = Math.max(0.8, southEdge - northEdge);
        cz = (northEdge + southEdge) * 0.5;
      } else {
        cz = (c0.z + c1.z) * 0.5;
        d = tilesD * TILE_SIZE - 0.12;
      }
      const baseY = getEffectiveGroundHeight(cx, cz) - 0.04;
      const ci = getChunkIndex(tx, tz);
      const seed = (tx * 31 + tz * 17) >>> 0;

      const mapInfo = getPokeredMapAt
        ? getPokeredMapAt(Math.floor((tx + maxX) * 0.5), Math.floor((tz + maxZ) * 0.5))
        : null;
      const isPlateau =
        (mapInfo &&
          (mapInfo.tileset === 'PLATEAU' ||
            mapInfo.key === 'IndigoPlateau' ||
            mapInfo.key === 'Route23')) ||
        (tx < 24 && tz < 30);
      const palette =
        (mapInfo && REGION_BUILDING_PALETTES[mapInfo.key]) || DEFAULT_BUILDING_PALETTE;
      const wallColor = palette.walls[seed % palette.walls.length];
      const roofColor = palette.roofs[(seed >> 1) % palette.roofs.length];

      // Heights scaled cleanly by footprint
      const plinthLowerH = 0.11;
      const plinthUpperH = 0.13;
      const plinthH = plinthLowerH + plinthUpperH;

      // Monumental pale-stone League terraces, colonnade wings & carved urn pedestals on Indigo Plateau / Route 23
      if (isPlateau) {
        const pushLeagueUrn = (ux, uy, uz, withFlame = true) => {
          plinthBuckets[ci].push({
            x: ux,
            y: uy,
            z: uz,
            sx: 0.58,
            sy: 0.12,
            sz: 0.58,
            color: 0xcbd5e1,
          });
          goldBuckets[ci].push({
            x: ux,
            y: uy + 0.12,
            z: uz,
            sx: 0.62,
            sy: 0.05,
            sz: 0.62,
          });
          urnBuckets[ci].push({
            x: ux,
            y: uy + 0.17,
            z: uz,
            sx: 1.0,
            sy: 1.0,
            sz: 1.0,
          });
          if (withFlame) {
            flameBuckets[ci].push({
              x: ux,
              y: uy + 0.72,
              z: uz,
              sx: 0.24,
              sy: 0.24,
              sz: 0.24,
            });
          }
        };

        if (tilesW < 2 || tilesD < 2) {
          const pedH = tilesW === 1 && tilesD === 1 ? 1.02 : 1.12;
          const pedY = baseY + 0.26;
          plinthBuckets[ci].push({
            x: cx,
            y: baseY,
            z: cz,
            sx: w + 0.18,
            sy: 0.12,
            sz: d + 0.18,
            color: 0x64748b,
          });
          plinthBuckets[ci].push({
            x: cx,
            y: baseY + 0.12,
            z: cz,
            sx: w + 0.1,
            sy: 0.14,
            sz: d + 0.1,
            color: 0x94a3b8,
          });
          wallBuckets[ci].push({
            x: cx,
            y: pedY,
            z: cz,
            sx: w,
            sy: pedH,
            sz: d,
            color: 0xe2e8f0,
          });
          plinthBuckets[ci].push({
            x: cx,
            y: pedY + pedH * 0.55,
            z: cz,
            sx: w + 0.05,
            sy: 0.1,
            sz: d + 0.05,
            color: 0x4338ca,
          });
          plinthBuckets[ci].push({
            x: cx,
            y: pedY + pedH,
            z: cz,
            sx: w + 0.14,
            sy: 0.1,
            sz: d + 0.14,
            color: 0xcbd5e1,
          });
          goldBuckets[ci].push({
            x: cx,
            y: pedY + pedH + 0.1,
            z: cz,
            sx: w + 0.18,
            sy: 0.06,
            sz: d + 0.18,
          });
          const topY = pedY + pedH + 0.16;
          if (tilesW === 1 && tilesD === 1) {
            pushLeagueUrn(cx, topY, cz, true);
          } else if (tilesW <= 2 && tilesD <= 2) {
            pushLeagueUrn(cx, topY, cz, true);
          } else if (tilesW >= tilesD) {
            const endOff = Math.max(0.35, w * 0.5 - 0.45);
            pushLeagueUrn(cx - endOff, topY, cz, false);
            pushLeagueUrn(cx + endOff, topY, cz, false);
          } else {
            const endOff = Math.max(0.35, d * 0.5 - 0.45);
            pushLeagueUrn(cx, topY, cz - endOff, false);
            pushLeagueUrn(cx, topY, cz + endOff, false);
          }
          continue;
        }

        // Multi-tile Plateau wings: monumental pale-stone League terraces / colonnade wings
        const isPlazaWing = tz < 28 && tx < 24;
        const wingH = isPlazaWing ? (tz <= 12 ? 2.65 : 2.1) : 1.75;
        const stepH = 0.28;
        plinthBuckets[ci].push({
          x: cx,
          y: baseY,
          z: cz,
          sx: w + 0.24,
          sy: 0.14,
          sz: d + 0.24,
          color: 0x64748b,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: baseY + 0.14,
          z: cz,
          sx: w + 0.14,
          sy: 0.14,
          sz: d + 0.14,
          color: 0x94a3b8,
        });

        const bodyY = baseY + stepH;
        wallBuckets[ci].push({
          x: cx,
          y: bodyY,
          z: cz,
          sx: w,
          sy: wingH,
          sz: d,
          color: 0xe2e8f0,
        });
        // Royal indigo frieze band + gold belt courses
        plinthBuckets[ci].push({
          x: cx,
          y: bodyY + wingH - 0.34,
          z: cz,
          sx: w + 0.06,
          sy: 0.22,
          sz: d + 0.06,
          color: 0x4338ca,
        });
        goldBuckets[ci].push({
          x: cx,
          y: bodyY + wingH - 0.38,
          z: cz,
          sx: w + 0.1,
          sy: 0.05,
          sz: d + 0.1,
        });
        goldBuckets[ci].push({
          x: cx,
          y: bodyY + wingH - 0.12,
          z: cz,
          sx: w + 0.16,
          sy: 0.07,
          sz: d + 0.16,
        });

        // Engaged pale-stone colonnade pilasters with gold capitals along front & back
        const colCount = Math.max(2, Math.min(6, Math.floor(w / 1.45) + 1));
        const usableSpan = Math.max(0.6, w - 0.44);
        for (let i = 0; i < colCount; i++) {
          const px =
            colCount === 1
              ? cx
              : cx + (-0.5 + i / (colCount - 1)) * usableSpan;
          for (const szSide of [-1, 1]) {
            const pz = cz + szSide * (d * 0.5 + 0.01);
            plinthBuckets[ci].push({
              x: px,
              y: bodyY,
              z: pz,
              sx: 0.28,
              sy: 0.16,
              sz: 0.24,
              color: 0xcbd5e1,
            });
            plinthBuckets[ci].push({
              x: px,
              y: bodyY + 0.16,
              z: pz,
              sx: 0.22,
              sy: wingH - 0.34,
              sz: 0.18,
              color: 0xf1f5f9,
            });
            goldBuckets[ci].push({
              x: px,
              y: bodyY + wingH - 0.18,
              z: pz,
              sx: 0.3,
              sy: 0.09,
              sz: 0.24,
            });
          }
        }

        // Gold-trimmed parapet & recessed flat stone terrace deck (NO cottage roof!)
        const deckY = bodyY + wingH;
        plinthBuckets[ci].push({
          x: cx,
          y: deckY,
          z: cz,
          sx: w + 0.24,
          sy: 0.12,
          sz: d + 0.24,
          color: 0xcbd5e1,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: deckY + 0.12,
          z: cz,
          sx: w - 0.16,
          sy: 0.18,
          sz: d - 0.16,
          color: 0x94a3b8,
        });
        // Parapet front/back/side rails with gold coping
        const paraH = 0.28;
        for (const szSide of [-1, 1]) {
          plinthBuckets[ci].push({
            x: cx,
            y: deckY + 0.12,
            z: cz + szSide * (d * 0.5 - 0.05),
            sx: w + 0.14,
            sy: paraH,
            sz: 0.16,
            color: 0xdce2ec,
          });
          goldBuckets[ci].push({
            x: cx,
            y: deckY + 0.12 + paraH,
            z: cz + szSide * (d * 0.5 - 0.05),
            sx: w + 0.18,
            sy: 0.06,
            sz: 0.2,
          });
        }
        for (const sxSide of [-1, 1]) {
          plinthBuckets[ci].push({
            x: cx + sxSide * (w * 0.5 - 0.05),
            y: deckY + 0.12,
            z: cz,
            sx: 0.16,
            sy: paraH,
            sz: d + 0.14,
            color: 0xdce2ec,
          });
          goldBuckets[ci].push({
            x: cx + sxSide * (w * 0.5 - 0.05),
            y: deckY + 0.12 + paraH,
            z: cz,
            sx: 0.2,
            sy: 0.06,
            sz: d + 0.18,
          });
        }

        // Corner parapet urns / lit League braziers
        const cornerUrnY = deckY + 0.12 + paraH + 0.06;
        for (const sxSide of [-1, 1]) {
          const ux = cx + sxSide * (w * 0.5 - 0.16);
          const uz = cz + (d * 0.5 - 0.14);
          pushLeagueUrn(ux, cornerUrnY, uz, isPlazaWing);
          if (tilesD >= 3 || isPlazaWing) {
            pushLeagueUrn(ux, cornerUrnY, cz - (d * 0.5 - 0.14), false);
          }
        }
        continue;
      }

      // Thin 1xN / Nx1 perimeter slivers: coherent 1.18m low-poly cut-stone town/garden walls
      if (tilesW < 2 || tilesD < 2) {
        const stoneWallH = 0.74;
        const wallFootH = 0.12;
        const wallPlinthH = 0.14;
        const wallPlinthCapH = 0.04;
        const wallBaseH = wallFootH + wallPlinthH + wallPlinthCapH; // 0.30m
        const copingLowerH = 0.06;
        const copingUpperH = 0.08; // total height = 0.30 + 0.74 + 0.14 = 1.18m
        const warmAshlar =
          mapInfo && (mapInfo.key === 'PewterCity' || mapInfo.key === 'IndigoPlateau')
            ? 0xc4cbd6
            : mapInfo && mapInfo.key === 'CinnabarIsland'
            ? 0xc2b8b2
            : 0xd6d0c4;
        const ashlarMid =
          mapInfo && (mapInfo.key === 'PewterCity' || mapInfo.key === 'IndigoPlateau')
            ? 0x9aa4b2
            : 0xa69f93;

        // Stepped stone footing & plinth
        plinthBuckets[ci].push({
          x: cx,
          y: baseY,
          z: cz,
          sx: w + 0.18,
          sy: wallFootH,
          sz: d + 0.18,
          color: 0x64748b,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: baseY + wallFootH,
          z: cz,
          sx: w + 0.1,
          sy: wallPlinthH,
          sz: d + 0.1,
          color: 0x7c899c,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: baseY + wallFootH + wallPlinthH,
          z: cz,
          sx: w + 0.13,
          sy: wallPlinthCapH,
          sz: d + 0.13,
          color: 0x94a3b8,
        });

        // Warm cut-stone ashlar body + mid-course mortar/reveal band
        const bodyY = baseY + wallBaseH;
        wallBuckets[ci].push({
          x: cx,
          y: bodyY,
          z: cz,
          sx: w,
          sy: stoneWallH,
          sz: d,
          color: warmAshlar,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: bodyY + stoneWallH * 0.46,
          z: cz,
          sx: w + 0.03,
          sy: 0.045,
          sz: d + 0.03,
          color: ashlarMid,
        });

        // Overhanging beveled stone coping cap (top at baseY + 1.18m)
        const copingY = bodyY + stoneWallH;
        plinthBuckets[ci].push({
          x: cx,
          y: copingY,
          z: cz,
          sx: w + 0.14,
          sy: copingLowerH,
          sz: d + 0.14,
          color: 0x94a3b8,
        });
        plinthBuckets[ci].push({
          x: cx,
          y: copingY + copingLowerH,
          z: cz,
          sx: w + 0.06,
          sy: copingUpperH,
          sz: d + 0.06,
          color: 0xcbd5e1,
        });

        // Clean corner/end pilaster joints
        const pushStonePilaster = (px, pz, pw, pd) => {
          plinthBuckets[ci].push({
            x: px,
            y: baseY + wallFootH,
            z: pz,
            sx: pw + 0.08,
            sy: wallPlinthH + wallPlinthCapH,
            sz: pd + 0.08,
            color: 0x7c899c,
          });
          wallBuckets[ci].push({
            x: px,
            y: bodyY,
            z: pz,
            sx: pw,
            sy: stoneWallH + copingLowerH,
            sz: pd,
            color: warmAshlar,
          });
          plinthBuckets[ci].push({
            x: px,
            y: copingY + copingLowerH,
            z: pz,
            sx: pw + 0.09,
            sy: 0.06,
            sz: pd + 0.09,
            color: 0x94a3b8,
          });
          plinthBuckets[ci].push({
            x: px,
            y: copingY + copingLowerH + 0.06,
            z: pz,
            sx: pw + 0.02,
            sy: 0.05,
            sz: pd + 0.02,
            color: 0xcbd5e1,
          });
        };

        if (tilesW === 1 && tilesD === 1) {
          pushStonePilaster(cx, cz, w * 0.78, d * 0.78);
        } else if (tilesW > 1) {
          const pw = 0.34;
          const pd = d + 0.08;
          const endOff = w * 0.5 - pw * 0.5;
          pushStonePilaster(cx - endOff, cz, pw, pd);
          pushStonePilaster(cx + endOff, cz, pw, pd);
          if (tilesW >= 4) {
            pushStonePilaster(cx, cz, pw, pd);
          }
        } else {
          const pw = w + 0.08;
          const pd = 0.34;
          const endOff = d * 0.5 - pd * 0.5;
          pushStonePilaster(cx, cz - endOff, pw, pd);
          pushStonePilaster(cx, cz + endOff, pw, pd);
          if (tilesD >= 4) {
            pushStonePilaster(cx, cz, pw, pd);
          }
        }
        continue;
      }
      const wallH =
        tilesW >= 4 && tilesD >= 3
          ? 2.55
          : tilesW >= 3 && tilesD >= 2
          ? 2.15
          : tilesW >= 2 && tilesD >= 2
          ? 1.85
          : 1.5;
      const roofH = Math.min(1.28, Math.max(0.56, Math.min(w, d) * 0.36));
      const isWarmRegion =
        mapInfo && (mapInfo.key === 'VermilionCity' || mapInfo.key === 'PalletTown' || mapInfo.key === 'CinnabarIsland');
      const pilasterColor = isWarmRegion ? 0xefe3ce : 0xdbe2ea;
      const useParapetAccent =
        tilesW >= 4 && tilesD >= 3 && (mapInfo?.key === 'SaffronCity' || mapInfo?.key === 'CeladonCity');

      // 1. Stepped stone foundation plinth + crisp base molding cap
      plinthBuckets[ci].push({
        x: cx,
        y: baseY,
        z: cz,
        sx: w + 0.22,
        sy: plinthLowerH,
        sz: d + 0.22,
        color: 0x64748b,
      });
      plinthBuckets[ci].push({
        x: cx,
        y: baseY + plinthLowerH,
        z: cz,
        sx: w + 0.12,
        sy: plinthUpperH,
        sz: d + 0.12,
        color: 0x788496,
      });
      const wallY = baseY + plinthH;
      plinthBuckets[ci].push({
        x: cx,
        y: wallY - 0.025,
        z: cz,
        sx: w + 0.15,
        sy: 0.05,
        sz: d + 0.15,
        color: 0x94a3b8,
      });

      // 2. Region-coherent stucco wall body + corner pilasters + caps
      wallBuckets[ci].push({
        x: cx,
        y: wallY,
        z: cz,
        sx: w,
        sy: wallH,
        sz: d,
        color: wallColor,
      });
      for (const sxCorner of [-1, 1]) {
        for (const szCorner of [-1, 1]) {
          plinthBuckets[ci].push({
            x: cx + sxCorner * (w * 0.5 - 0.05),
            y: wallY,
            z: cz + szCorner * (d * 0.5 - 0.05),
            sx: 0.22,
            sy: wallH,
            sz: 0.22,
            color: pilasterColor,
          });
          plinthBuckets[ci].push({
            x: cx + sxCorner * (w * 0.5 - 0.05),
            y: wallY + wallH - 0.14,
            z: cz + szCorner * (d * 0.5 - 0.05),
            sx: 0.26,
            sy: 0.07,
            sz: 0.26,
            color: 0x94a3b8,
          });
        }
      }

      // 3. Under-eave fascia, overhanging soffit cornice & horizontal belt courses
      const roofBaseY = wallY + wallH;
      trimBuckets[ci].push({
        x: cx,
        y: roofBaseY - 0.11,
        z: cz,
        sx: w + 0.2,
        sy: 0.08,
        sz: d + 0.2,
      });
      trimBuckets[ci].push({
        x: cx,
        y: roofBaseY - 0.03,
        z: cz,
        sx: w + 0.36,
        sy: 0.06,
        sz: d + 0.36,
      });
      if (wallH >= 1.85) {
        plinthBuckets[ci].push({
          x: cx,
          y: wallY + (wallH >= 2.45 ? 1.24 : wallH * 0.48),
          z: cz,
          sx: w + 0.1,
          sy: 0.06,
          sz: d + 0.1,
          color: 0xcbd5e1,
        });
      }

      // 4. Overhanging pitched hipped roof + stepped parapet accent + ridge beam + chimneys/vents
      if (useParapetAccent) {
        // Subtle stepped urban parapet framing commercial rooftops
        plinthBuckets[ci].push({
          x: cx,
          y: roofBaseY,
          z: cz,
          sx: w + 0.22,
          sy: 0.24,
          sz: d + 0.22,
          color: pilasterColor,
        });
        trimBuckets[ci].push({
          x: cx,
          y: roofBaseY + 0.24,
          z: cz,
          sx: w + 0.3,
          sy: 0.07,
          sz: d + 0.3,
        });
        // Raised front pediment step
        plinthBuckets[ci].push({
          x: cx,
          y: roofBaseY + 0.24,
          z: cz + d * 0.5 - 0.02,
          sx: w * 0.52,
          sy: 0.22,
          sz: 0.22,
          color: pilasterColor,
        });
      }
      const roofStartY = useParapetAccent ? roofBaseY + 0.26 : roofBaseY + 0.015;
      const roofW = useParapetAccent ? w - 0.08 : w + 0.48;
      const roofD = useParapetAccent ? d - 0.08 : d + 0.48;
      const rotateRoof = w < d;
      const activeRoofH = useParapetAccent ? Math.max(0.46, roofH * 0.65) : roofH;
      roofBuckets[ci].push({
        x: cx,
        y: roofStartY,
        z: cz,
        rotY: rotateRoof ? Math.PI * 0.5 : 0,
        sx: rotateRoof ? roofD : roofW,
        sy: activeRoofH,
        sz: rotateRoof ? roofW : roofD,
        color: roofColor,
      });

      const ridgeSpan = (rotateRoof ? roofD : roofW) * 0.58;
      const ridgeCross = Math.max(0.15, (rotateRoof ? roofW : roofD) * 0.11);
      trimBuckets[ci].push({
        x: cx,
        y: roofStartY + activeRoofH - 0.015,
        z: cz,
        sx: rotateRoof ? ridgeCross : ridgeSpan,
        sy: 0.09,
        sz: rotateRoof ? ridgeSpan : ridgeCross,
      });
      for (const side of [-1, 1]) {
        const finOff = side * (ridgeSpan * 0.48);
        trimBuckets[ci].push({
          x: cx + (rotateRoof ? 0 : finOff),
          y: roofStartY + activeRoofH + 0.05,
          z: cz + (rotateRoof ? finOff : 0),
          sx: 0.12,
          sy: 0.12,
          sz: 0.12,
        });
      }

      if (tilesW >= 3 && tilesD >= 2) {
        if (seed % 3 === 0) {
          // Louvered architectural ridge vent cap
          trimBuckets[ci].push({
            x: cx,
            y: roofStartY + activeRoofH + 0.04,
            z: cz,
            sx: 0.48,
            sy: 0.16,
            sz: 0.48,
          });
          plinthBuckets[ci].push({
            x: cx,
            y: roofStartY + activeRoofH + 0.15,
            z: cz,
            sx: 0.56,
            sy: 0.06,
            sz: 0.56,
            color: 0xcbd5e1,
          });
        } else if (seed % 3 === 1 && !useParapetAccent) {
          // Architectural roof vent / skylight cupola on front slope
          const ventX = cx + (seed % 2 === 0 ? 1 : -1) * (w * 0.22);
          const ventZ = cz + d * 0.18;
          const ventY = roofStartY + activeRoofH * 0.46;
          trimBuckets[ci].push({
            x: ventX,
            y: ventY,
            z: ventZ,
            sx: 0.52,
            sy: 0.24,
            sz: 0.42,
          });
          winGlassBuckets[ci].push({
            x: ventX,
            y: ventY + 0.06,
            z: ventZ + 0.215,
            sx: 0.36,
            sy: 0.14,
            sz: 0.03,
          });
          roofBuckets[ci].push({
            x: ventX,
            y: ventY + 0.24,
            z: ventZ,
            sx: 0.62,
            sy: 0.18,
            sz: 0.5,
            color: roofColor,
          });
        } else {
          // Compact stone chimney with cap on rear roof slope
          const chimX = cx + (seed % 2 === 0 ? -1 : 1) * (w * 0.26);
          const chimZ = cz - d * 0.18;
          const chimY = roofStartY + activeRoofH * 0.42;
          plinthBuckets[ci].push({
            x: chimX,
            y: chimY,
            z: chimZ,
            sx: 0.36,
            sy: activeRoofH * 0.72,
            sz: 0.36,
            color: isWarmRegion ? 0x9c6b4e : 0x7c8594,
          });
          plinthBuckets[ci].push({
            x: chimX,
            y: chimY + activeRoofH * 0.72,
            z: chimZ,
            sx: 0.44,
            sy: 0.08,
            sz: 0.44,
            color: 0xcbd5e1,
          });
        }
      }

      // 5. Front doorway (when row maxZ has a DOOR tile or maxZ + 1 has a functional DOOR)
      const southWallZ = cz + d * 0.5;
      if (hasDoor) {
        // Stone threshold step
        plinthBuckets[ci].push({
          x: doorX,
          y: baseY,
          z: southWallZ + 0.14,
          sx: 1.12,
          sy: plinthLowerH + 0.04,
          sz: 0.28,
          color: 0x788496,
        });

        // Door frame surround
        trimBuckets[ci].push({
          x: doorX,
          y: wallY,
          z: southWallZ + 0.025,
          sx: 0.92,
          sy: 1.28,
          sz: 0.07,
        });

        // Warm timber door slab
        doorBuckets[ci].push({
          x: doorX,
          y: wallY + 0.02,
          z: southWallZ + 0.045,
          sx: 0.74,
          sy: 1.16,
          sz: 0.05,
        });

        // Upper door glass pane
        winGlassBuckets[ci].push({
          x: doorX,
          y: wallY + 0.76,
          z: southWallZ + 0.06,
          sx: 0.48,
          sy: 0.32,
          sz: 0.035,
        });

        // Porch canopy / pitched awning
        trimBuckets[ci].push({
          x: doorX,
          y: wallY + 1.26,
          z: southWallZ + 0.19,
          sx: 1.24,
          sy: 0.06,
          sz: 0.38,
        });
        roofBuckets[ci].push({
          x: doorX,
          y: wallY + 1.32,
          z: southWallZ + 0.19,
          sx: 1.3,
          sy: 0.22,
          sz: 0.42,
          color: roofColor,
        });
      }

      // 6. Framed recessed mullioned windows + shutters on south facade (+ side walls)
      const isTwoStory = wallH >= 2.45;
      const winY1 = wallY + (isTwoStory ? 0.56 : wallH * (!hasDoor ? 0.40 : 0.36));
      const winH1 = isTwoStory ? 0.56 : Math.min(!hasDoor ? 0.72 : 0.66, wallH * (!hasDoor ? 0.44 : 0.42));
      const winW1 = !hasDoor ? 0.56 : tilesW >= 2 ? 0.52 : 0.44;
      const useShutterColor = tilesW >= 3 ? roofColor : null;

      const frontCols = Math.max(1, Math.min(4, tilesW));
      const usableW = Math.max(0.5, w - 0.68);
      for (let i = 0; i < frontCols; i++) {
        const wx =
          frontCols === 1
            ? cx
            : cx + (-0.5 + (i + 0.5) / frontCols) * usableW;
        if (!hasDoor || Math.abs(wx - doorX) >= 0.78) {
          pushWindow(ci, {
            x: wx,
            y: winY1,
            z: southWallZ,
            rotY: 0,
            w: tilesW === 2 && hasDoor ? 0.44 : winW1,
            h: winH1,
            shutterColor: useShutterColor,
          });
        }
        if (isTwoStory) {
          pushWindow(ci, {
            x: wx,
            y: wallY + 1.54,
            z: southWallZ,
            rotY: 0,
            w: winW1,
            h: 0.52,
            shutterColor: useShutterColor,
          });
        }
      }

      if (tilesW >= 3 || tilesD >= 3 || !hasDoor) {
        const sideCols = tilesD >= 3 ? 2 : 1;
        const usableD = Math.max(0.5, d - 0.72);
        const sideWinW = tilesD >= 2 ? (!hasDoor ? 0.52 : 0.5) : 0.42;
        for (const side of [-1, 1]) {
          const sxPos = cx + side * (w * 0.5);
          const rotY = side * Math.PI * 0.5;
          for (let i = 0; i < sideCols; i++) {
            const wz =
              sideCols === 1
                ? cz
                : cz + (-0.5 + (i + 0.5) / sideCols) * usableD;
            pushWindow(ci, {
              x: sxPos,
              y: winY1,
              z: wz,
              rotY,
              w: sideWinW,
              h: winH1,
              shutterColor: tilesD >= 3 ? roofColor : null,
            });
            if (isTwoStory) {
              pushWindow(ci, {
                x: sxPos,
                y: wallY + 1.54,
                z: wz,
                rotY,
                w: sideWinW,
                h: 0.52,
                shutterColor: tilesD >= 3 ? roofColor : null,
              });
            }
          }
        }
      }
    }
  }

  emitChunkedBatches(
    plinthBuckets,
    unitBoxGeo,
    stdMat(0xffffff, { flatShading: true, roughness: 0.85 }),
    { castShadow: false, receiveShadow: true }
  );
  emitChunkedBatches(
    wallBuckets,
    unitBoxGeo,
    stdMat(0xffffff, { flatShading: true, roughness: 0.84 }),
    { castShadow: true, receiveShadow: true }
  );
  emitChunkedBatches(
    trimBuckets,
    unitBoxGeo,
    stdMat(0x1e293b, { flatShading: true, roughness: 0.72 }),
    { castShadow: true, receiveShadow: true }
  );
  emitChunkedBatches(
    roofBuckets,
    hippedRoofGeo,
    stdMat(0xffffff, { flatShading: true, roughness: 0.72 }),
    { castShadow: true, receiveShadow: true }
  );
  emitChunkedBatches(
    shutterBuckets,
    unitBoxGeo,
    stdMat(0xffffff, { flatShading: true, roughness: 0.74 }),
    { castShadow: false, receiveShadow: true }
  );
  emitChunkedBatches(
    winFrameBuckets,
    winFrameGeo,
    stdMat(0x1e293b, { flatShading: true, roughness: 0.72 }),
    { castShadow: false, receiveShadow: true }
  );
  emitChunkedBatches(
    winGlassBuckets,
    unitBoxGeo,
    stdMat(0x7dd3fc, {
      emissive: 0x0284c7,
      emissiveIntensity: 0.26,
      roughness: 0.22,
      metalness: 0.25,
    }),
    { castShadow: false, receiveShadow: false }
  );
  emitChunkedBatches(
    doorBuckets,
    unitBoxGeo,
    stdMat(0x7c3f1d, { flatShading: true, roughness: 0.74 }),
    { castShadow: false, receiveShadow: true }
  );
  emitChunkedBatches(
    goldBuckets,
    unitBoxGeo,
    stdMat(0xfacc15, {
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.55,
    }),
    { castShadow: false, receiveShadow: true }
  );
  emitChunkedBatches(
    urnBuckets,
    urnGeo,
    stdMat(0x94a3b8, { flatShading: true, roughness: 0.82 }),
    { castShadow: true, receiveShadow: true }
  );
  emitChunkedBatches(
    flameBuckets,
    unitBoxGeo,
    stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
    { castShadow: false, receiveShadow: false }
  );
}

/**
 * Upgrades `POKERED_GATE_ARCHES` into detailed Kanto route gatehouses with
 * stepped stone plinths, chamfered pillars, tiled hipped roofs, recessed gold
 * signage fascia, and glowing pillar lanterns while keeping >= 2.6m headroom.
 */
export function buildDetailedGateArches({
  POKERED_GATE_ARCHES,
  TILE_SIZE,
  tileToWorld,
  getEffectiveGroundHeight,
  boxGeo,
  stdMat,
  group,
  cachedGeo,
}) {
  const footStoneMat = stdMat(0x475569, { flatShading: true, roughness: 0.9 });
  const stoneMat = stdMat(0x64748b, { flatShading: true, roughness: 0.86 });
  const capStoneMat = stdMat(0x94a3b8, { flatShading: true, roughness: 0.82 });
  const wallMat = stdMat(0xc8372d, { flatShading: true, roughness: 0.78 });
  const trimMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
  const roofMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.70 });
  const roofTileMat = stdMat(0x334155, { flatShading: true, roughness: 0.72 });
  const goldMat = stdMat(0xfacc15, {
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.55,
  });
  const lanternMat = stdMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });
  const ironMat = stdMat(0x1e293b, { roughness: 0.45, metalness: 0.55 });
  const portalVoidMat = stdMat(0x0b101b, { flatShading: true, roughness: 0.98 });
  const portalCheekMat = stdMat(0x151c2c, { flatShading: true, roughness: 0.94 });
  const thresholdGlowMat = stdMat(0xfde68a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.48,
    roughness: 0.4,
  });
  const soffitGlowMat = stdMat(0xfef08a, {
    emissive: 0xd97706,
    emissiveIntensity: 0.36,
    roughness: 0.35,
  });
  const thresholdWashMat = stdMat(0xfbbf24, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.26,
    roughness: 0.55,
  });
  thresholdWashMat.depthWrite = false;

  const getGeo = (key, factory) => (cachedGeo ? cachedGeo(key, factory) : factory());
  const chamferPillarGeo = getGeo('gateArch:chamferPillar', () => createUnitChamferPillarGeo(0.16));
  const hippedRoofGeo = getGeo('gateArch:hippedRoof', () => createUnitHippedRoofGeo(0.28, 0.04));
  // Segmental arch spandrel geometry (normalized 1m wide; single non-self-intersecting shape, no holes)
  // With position.y = 0.04: shoulders sit at y = 2.62m (>= 2.6m headroom), apex at 2.78m, outer top at 2.82m.
  const archSpandrelGeo = getGeo('gateArch:spandrel', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 2.58);
    s.quadraticCurveTo(0, 2.90, 0.5, 2.58);
    s.lineTo(0.5, 2.78);
    s.lineTo(-0.5, 2.78);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.26,
      bevelEnabled: false,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.13);
    return geo;
  });

  for (const arch of POKERED_GATE_ARCHES) {
    if (!Array.isArray(arch.tiles) || arch.tiles.length === 0) continue;
    let minTx = Infinity;
    let maxTx = -Infinity;
    let minTz = Infinity;
    let maxTz = -Infinity;
    for (let i = 0; i < arch.tiles.length; i++) {
      const [tx, tz] = arch.tiles[i];
      if (tx < minTx) minTx = tx;
      if (tx > maxTx) maxTx = tx;
      if (tz < minTz) minTz = tz;
      if (tz > maxTz) maxTz = tz;
    }

    const spanX = maxTx - minTx + 1;
    const spanZ = maxTz - minTz + 1;
    const c0 = tileToWorld(minTx, minTz);
    const c1 = tileToWorld(maxTx, maxTz);
    const cx = (c0.x + c1.x) * 0.5;
    const cz = (c0.z + c1.z) * 0.5;
    const baseY = getEffectiveGroundHeight(cx, cz);

    const isNS = spanX <= spanZ;
    const passW = (isNS ? spanX : spanZ) * TILE_SIZE;
    // Span full corridor length right to BOTH entrance mouths above the double-wide red doormats
    const passLen = (isNS ? spanZ : spanX) * TILE_SIZE + 0.16;
    const pillarOffset = passW * 0.5 + 0.46;

    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);
    if (!isNS) grp.rotation.y = Math.PI * 0.5;

    // 1. Flush pale-stone threshold strips & framed stone archway portals at BOTH entrance mouths
    for (const sz of [-1, 1]) {
      const mouthZ = sz * (passLen * 0.5);
      const threshold = new THREE.Mesh(boxGeo(passW + 0.24, 0.06, 0.26), capStoneMat);
      threshold.position.set(0, 0.01, mouthZ + sz * 0.06);
      threshold.receiveShadow = true;
      grp.add(threshold);

      // Framing stone archway jamb pilasters at each mouth
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(boxGeo(0.28, 2.74, 0.34), capStoneMat);
        jamb.position.set(side * (passW * 0.5 + 0.14), 1.44, mouthZ + sz * 0.08);
        jamb.castShadow = true;
        jamb.receiveShadow = true;
        grp.add(jamb);

        const jambBase = new THREE.Mesh(boxGeo(0.36, 0.22, 0.42), footStoneMat);
        jambBase.position.set(side * (passW * 0.5 + 0.14), 0.11, mouthZ + sz * 0.08);
        grp.add(jambBase);
      }

      // Stone arch keystone & molded portal header spanning the mouth
      const portalHeader = new THREE.Mesh(boxGeo(passW + 0.68, 0.2, 0.38), capStoneMat);
      portalHeader.position.set(0, 2.86, mouthZ + sz * 0.08);
      grp.add(portalHeader);

      const keystone = new THREE.Mesh(boxGeo(0.42, 0.28, 0.44), stoneMat);
      keystone.position.set(0, 2.88, mouthZ + sz * 0.1);
      grp.add(keystone);

      // Dark recessed entrance arch cutout (backing + inner jamb cheeks + upper soffit & segmental arch spandrel)
      // Keeps >= 2.60m headroom across the entire doorway opening while reading unmistakably from the elevated camera.
      const recessZ = mouthZ - sz * 0.14;
      const portalBack = new THREE.Mesh(boxGeo(passW + 0.04, 2.74, 0.16), portalVoidMat);
      portalBack.position.set(0, 1.40, recessZ - sz * 0.08);
      grp.add(portalBack);

      const portalSoffit = new THREE.Mesh(boxGeo(passW + 0.04, 0.14, 0.36), portalCheekMat);
      portalSoffit.position.set(0, 2.71, recessZ + sz * 0.06);
      grp.add(portalSoffit);

      const archSpandrel = new THREE.Mesh(archSpandrelGeo, trimMat);
      archSpandrel.scale.set(passW + 0.06, 1, 1);
      archSpandrel.position.set(0, 0.04, mouthZ + sz * 0.02);
      grp.add(archSpandrel);

      for (const side of [-1, 1]) {
        const innerCheek = new THREE.Mesh(boxGeo(0.10, 2.72, 0.36), portalCheekMat);
        innerCheek.position.set(side * (passW * 0.5 - 0.03), 1.40, recessZ + sz * 0.06);
        grp.add(innerCheek);
      }

      // Subtle warm archway threshold glow bar tucked inside the doorway sill + faint warm upper soffit rim light
      const thresholdGlowBar = new THREE.Mesh(boxGeo(passW - 0.18, 0.022, 0.12), thresholdGlowMat);
      thresholdGlowBar.position.set(0, 0.052, mouthZ - sz * 0.02);
      grp.add(thresholdGlowBar);

      const soffitGlowBar = new THREE.Mesh(boxGeo(passW - 0.42, 0.04, 0.09), soffitGlowMat);
      soffitGlowBar.position.set(0, 2.63, recessZ + sz * 0.04);
      grp.add(soffitGlowBar);
    }

    // 2. Stepped stone plinths + chamfered brick pillars + pillar capitals + mouth lanterns
    for (const side of [-1, 1]) {
      const px = side * pillarOffset;

      const footPlinth = new THREE.Mesh(boxGeo(0.86, 0.14, passLen + 0.48), footStoneMat);
      footPlinth.position.set(px, 0.07, 0);
      footPlinth.receiveShadow = true;
      grp.add(footPlinth);

      const upperPlinth = new THREE.Mesh(boxGeo(0.74, 0.2, passLen + 0.34), stoneMat);
      upperPlinth.position.set(px, 0.24, 0);
      upperPlinth.receiveShadow = true;
      grp.add(upperPlinth);

      const plinthCap = new THREE.Mesh(boxGeo(0.78, 0.06, passLen + 0.38), capStoneMat);
      plinthCap.position.set(px, 0.37, 0);
      grp.add(plinthCap);

      const pillar = new THREE.Mesh(chamferPillarGeo, wallMat);
      pillar.scale.set(0.62, 2.38, passLen);
      pillar.position.set(px, 0.4, 0);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      grp.add(pillar);

      const pillarCap = new THREE.Mesh(boxGeo(0.74, 0.14, passLen + 0.22), capStoneMat);
      pillarCap.position.set(px, 2.81, 0);
      grp.add(pillarCap);

      // Subtle mid-corridor stone pilaster buttresses on long gatehouses (>= 5 tiles)
      if (passLen >= 6.5) {
        const midZ = passLen * 0.22;
        for (const mz of [-midZ, midZ]) {
          const ribPil = new THREE.Mesh(boxGeo(0.72, 2.38, 0.26), capStoneMat);
          ribPil.position.set(px, 1.59, mz);
          grp.add(ribPil);
        }
      }

      // Glowing lantern accents flanking BOTH entrance mouths
      for (const sz of [-1, 1]) {
        const lz = sz * (passLen * 0.5 + 0.26);

        const bracket = new THREE.Mesh(boxGeo(0.08, 0.07, 0.26), ironMat);
        bracket.position.set(px, 2.08, sz * (passLen * 0.5 + 0.14));
        grp.add(bracket);

        const lanternCap = new THREE.Mesh(boxGeo(0.2, 0.05, 0.2), ironMat);
        lanternCap.position.set(px, 2.13, lz);
        grp.add(lanternCap);

        const lanternGlow = new THREE.Mesh(boxGeo(0.14, 0.22, 0.14), lanternMat);
        lanternGlow.position.set(px, 1.99, lz);
        grp.add(lanternGlow);

        const lanternBase = new THREE.Mesh(boxGeo(0.18, 0.04, 0.18), ironMat);
        lanternBase.position.set(px, 1.86, lz);
        grp.add(lanternBase);
      }
    }

    // 3. Full-span overhead lintel (bottom at 2.81m >= 2.6m passageway height) & recessed gold signage fascia
    const lintelW = passW + 1.66;
    const lintel = new THREE.Mesh(boxGeo(lintelW, 0.46, passLen + 0.34), stoneMat);
    lintel.position.set(0, 3.04, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    grp.add(lintel);

    for (const sz of [-1, 1]) {
      const faceZ = sz * (passLen * 0.5 + 0.18);
      const signFrame = new THREE.Mesh(boxGeo(passW + 0.48, 0.32, 0.08), trimMat);
      signFrame.position.set(0, 3.04, faceZ);
      grp.add(signFrame);

      const signBack = new THREE.Mesh(boxGeo(passW + 0.28, 0.2, 0.05), goldMat);
      signBack.position.set(0, 3.04, faceZ + sz * 0.018);
      grp.add(signBack);

      const crestDiamond = new THREE.Mesh(boxGeo(0.22, 0.22, 0.06), lanternMat);
      crestDiamond.position.set(0, 3.04, faceZ + sz * 0.032);
      crestDiamond.rotation.z = Math.PI * 0.25;
      grp.add(crestDiamond);
    }

    // 4. Full-span cornice trim & overhanging tiled hipped gatehouse roof (ridge aligned to corridor!)
    const cornice = new THREE.Mesh(boxGeo(passW + 1.92, 0.12, passLen + 0.58), trimMat);
    cornice.position.set(0, 3.31, 0);
    cornice.castShadow = true;
    grp.add(cornice);

    const roofW = passW + 2.18;
    const roofD = passLen + 0.94;
    const roofH = Math.min(1.05, Math.max(0.76, passW * 0.32));
    const roofY = 3.37;
    const rotateRoof = roofD > roofW;

    const roof = new THREE.Mesh(hippedRoofGeo, roofMat);
    if (rotateRoof) {
      roof.rotation.y = Math.PI * 0.5;
      roof.scale.set(roofD, roofH, roofW);
    } else {
      roof.scale.set(roofW, roofH, roofD);
    }
    roof.position.set(0, roofY, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Tiled roof ribs along the long roof slopes
    if (rotateRoof) {
      const slopeRunX = roofW * 0.5 - roofW * 0.04;
      const slopeAngle = Math.atan2(roofH, slopeRunX);
      const ribLen = Math.hypot(slopeRunX, roofH) * 0.94;
      const ribCount = Math.max(4, Math.min(10, Math.round(roofD / 1.45)));
      for (const sx of [-1, 1]) {
        for (let ri = 0; ri < ribCount; ri++) {
          const rz = (-0.5 + (ri + 0.5) / ribCount) * (roofD * 0.72);
          const rib = new THREE.Mesh(boxGeo(ribLen, 0.05, 0.08), roofTileMat);
          rib.position.set(sx * (roofW * 0.27), roofY + roofH * 0.5 + 0.015, rz);
          rib.rotation.z = -sx * slopeAngle;
          grp.add(rib);
        }
      }
      const ridgeLen = roofD * 0.58;
      const ridgeBeam = new THREE.Mesh(boxGeo(Math.max(0.18, roofW * 0.11), 0.1, ridgeLen), trimMat);
      ridgeBeam.position.set(0, roofY + roofH + 0.02, 0);
      grp.add(ridgeBeam);
      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(boxGeo(0.14, 0.16, 0.14), goldMat);
        finial.position.set(0, roofY + roofH + 0.06, side * (ridgeLen * 0.5));
        grp.add(finial);
      }
    } else {
      const slopeRunZ = roofD * 0.5 - roofD * 0.04;
      const slopeAngle = Math.atan2(roofH, slopeRunZ);
      const ribLen = Math.hypot(slopeRunZ, roofH) * 0.94;
      const ribCount = 4;
      for (const sz of [-1, 1]) {
        for (let ri = 0; ri < ribCount; ri++) {
          const rx = (-0.5 + (ri + 0.5) / ribCount) * (roofW * 0.52);
          const rib = new THREE.Mesh(boxGeo(0.08, 0.05, ribLen), roofTileMat);
          rib.position.set(rx, roofY + roofH * 0.5 + 0.015, sz * (roofD * 0.27));
          rib.rotation.x = sz * slopeAngle;
          grp.add(rib);
        }
      }
      const ridgeLen = roofW * 0.58;
      const ridgeBeam = new THREE.Mesh(boxGeo(ridgeLen, 0.1, Math.max(0.18, roofD * 0.11)), trimMat);
      ridgeBeam.position.set(0, roofY + roofH + 0.02, 0);
      grp.add(ridgeBeam);
      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(boxGeo(0.14, 0.16, 0.14), goldMat);
        finial.position.set(side * (ridgeLen * 0.5), roofY + roofH + 0.06, 0);
        grp.add(finial);
      }
    }

    mergeStaticGroupMeshes(grp);
    // Soft transparent warm threshold floor spill added after static opaque merge (prevents z-fighting/batch breaks)
    const washGeo = getGeo(`gateArch:wash:${passW.toFixed(2)}`, () => boxGeo(passW - 0.06, 0.012, 0.44));
    for (const sz of [-1, 1]) {
      const mouthZ = sz * (passLen * 0.5);
      const wash = new THREE.Mesh(washGeo, thresholdWashMat);
      wash.position.set(0, 0.048, mouthZ + sz * 0.10);
      grp.add(wash);
    }
    if (typeof document !== 'undefined') {
      const bannerInfo = getGateBannerSpec(arch);
      const bannerMat = getGateBannerMaterial(bannerInfo.text, bannerInfo.theme);
      const signW = Math.min(passW + 0.36, 3.6);
      const signH = 0.24;
      const signGeo = getGeo(`gateArch:banner:${signW.toFixed(2)}`, () => new THREE.PlaneGeometry(signW, signH));
      for (const sz of [-1, 1]) {
        const faceZ = sz * (passLen * 0.5 + 0.255);
        const plaque = new THREE.Mesh(signGeo, bannerMat);
        plaque.position.set(0, 3.04, faceZ);
        if (sz < 0) plaque.rotation.y = Math.PI;
        grp.add(plaque);
      }
    }
    grp.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    group.add(grp);
  }
}

// ---------------------------------------------------------------------------
// Joe-verse shared portrait loader, gate banners, welcome arch & building signs
// ---------------------------------------------------------------------------

let _joePortraitImg = null;
let _joePortraitLoaded = false;
let _joePortraitLoading = false;
const _joePortraitCallbacks = [];
const _joeSignMatCache = new Map();

function drawProceduralJoeFace(ctx, cx, cy, r) {
  ctx.save();
  // Warm subtle halo
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Hair/cap top
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.66, Math.PI, 0);
  ctx.fill();
  // Face oval
  ctx.fillStyle = '#f5cfa0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.12, r * 0.5, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cap brim
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - r * 0.62, cy - r * 0.24, r * 1.24, r * 0.18);
  // Crisp brows & eyes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - r * 0.3, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.fillRect(cx + r * 0.12, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // Nose & friendly smirk
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.12);
  ctx.lineTo(cx + r * 0.05, cy + r * 0.3);
  ctx.lineTo(cx - r * 0.05, cy + r * 0.31);
  ctx.stroke();
  ctx.strokeStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.32, r * 0.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Lazily loads `${import.meta.env.BASE_URL}models/portraits/prof_joe.webp` once per module
 * and notifies subscribers once ready so canvas textures can redraw & set `needsUpdate = true`.
 */
export function ensureJoePortraitLoaded(onReady) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  if (_joePortraitLoaded && _joePortraitImg) {
    if (typeof onReady === 'function') onReady(_joePortraitImg);
    return _joePortraitImg;
  }
  if (typeof onReady === 'function') _joePortraitCallbacks.push(onReady);
  if (!_joePortraitLoading) {
    _joePortraitLoading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      _joePortraitImg = img;
      _joePortraitLoaded = true;
      while (_joePortraitCallbacks.length > 0) {
        const cb = _joePortraitCallbacks.shift();
        try { cb(img); } catch { /* ignore listener errors */ }
      }
    };
    img.onerror = () => {
      _joePortraitCallbacks.length = 0;
    };
    img.src = `${import.meta.env.BASE_URL}models/portraits/prof_joe.webp`;
  }
  return null;
}

export function drawJoeFaceOnCanvas(ctx, cx, cy, r) {
  if (_joePortraitLoaded && _joePortraitImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(_joePortraitImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    drawProceduralJoeFace(ctx, cx, cy, r);
  }
}

const GATE_BANNER_BY_ID = {
  route_2_gate: { text: 'VIRIDIAN JOE GATE', theme: 'forest' },
  route_5_gate: { text: 'SAFFRON NORTH · JOE GATE', theme: 'royal' },
  route_6_gate: { text: 'VERMILION JOE GATE', theme: 'harbor' },
  route_7_gate: { text: 'CELADON · JOE GATE', theme: 'emerald' },
  route_8_gate: { text: 'LAVENDER · JOE GATE', theme: 'violet' },
  route_11_gate: { text: 'ROUTE 11 · JOE GATE', theme: 'harbor' },
  route_12_gate: { text: 'SILENCE JOE BRIDGE', theme: 'violet' },
  route_15_gate: { text: 'FUCHSIA · JOE GATE', theme: 'emerald' },
  route_16_gate_n: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_16_gate_s: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_18_gate: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_22_gate: { text: 'JOE LEAGUE AHEAD', theme: 'league' },
};

const GATE_BANNER_THEMES = {
  forest: { bg: '#14532d', border: '#86efac', fg: '#fef9c3' },
  royal: { bg: '#1e3a8a', border: '#facc15', fg: '#f8fafc' },
  harbor: { bg: '#0f172a', border: '#fbbf24', fg: '#fef08a' },
  emerald: { bg: '#065f46', border: '#6ee7b7', fg: '#fefce8' },
  violet: { bg: '#4c1d95', border: '#e9d5ff', fg: '#faf5ff' },
  gold: { bg: '#78350f', border: '#facc15', fg: '#fef9c3' },
  league: { bg: '#312e81', border: '#facc15', fg: '#fef08a' },
};

function getGateBannerSpec(arch) {
  if (arch?.id && GATE_BANNER_BY_ID[arch.id]) return GATE_BANNER_BY_ID[arch.id];
  return { text: 'COPOLLA JOE GATE', theme: 'royal' };
}

function getGateBannerMaterial(text, theme = 'royal') {
  const key = `gateBanner:${theme}:${text}`;
  if (_joeSignMatCache.has(key)) return _joeSignMatCache.get(key);
  const pal = GATE_BANNER_THEMES[theme] || GATE_BANNER_THEMES.royal;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 512, 64);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 56);

  // Small gold diamond accents flanking text
  ctx.fillStyle = pal.border;
  for (const dx of [32, 480]) {
    ctx.beginPath();
    ctx.moveTo(dx, 18);
    ctx.lineTo(dx + 12, 32);
    ctx.lineTo(dx, 46);
    ctx.lineTo(dx - 12, 32);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = pal.fg;
  ctx.font = '900 28px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _joeSignMatCache.set(key, mat);
  return mat;
}

/**
 * Shared cached canvas-textured signage for Kanto's iconic Joe buildings and S.S. Joe-Anne.
 */
export function getJoeBuildingSignMaterial(kind) {
  const key = `joeBldgSign:${kind}`;
  if (_joeSignMatCache.has(key)) return _joeSignMatCache.get(key);
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  }

  const canvas = document.createElement('canvas');
  let texOpts = { transparent: false, emissive: false };

  if (kind === 'center') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 100);

    // Red/white Joeball crest
    const bx = 76;
    const by = 64;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(bx, by, 34, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 34, by);
    ctx.lineTo(bx + 34, by);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE CENTER', 302, 67);
  } else if (kind === 'mart') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(16, 98, 480, 12);

    ctx.fillStyle = '#eff6ff';
    ctx.font = '900 62px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE MART', 256, 56);
  } else if (kind === 'dept') {
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 7;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CELADON JOE DEPT.', 256, 50);
  } else if (kind === 'corner' || kind === 'prize') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const isPrize = kind === 'prize';
    ctx.fillStyle = isPrize ? '#3b0764' : '#1e1b4b';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = isPrize ? '#34d399' : '#f472b6';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 100);

    // Corner marquee bulbs
    ctx.fillStyle = '#fef08a';
    for (let bx = 30; bx <= 482; bx += 56) {
      ctx.beginPath();
      ctx.arc(bx, 22, 4.5, 0, Math.PI * 2);
      ctx.arc(bx, 106, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isPrize ? '#6ee7b7' : '#f9a8d4';
    ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPrize ? 'JOE PRIZE' : 'JOE CORNER', 256, 65);
    texOpts.emissive = true;
  } else if (kind === 'silph') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(14, 14, 10, 100);
    ctx.fillRect(488, 14, 10, 100);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 48px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SILPH JOE CO.', 256, 66);
    texOpts.emissive = true;
  } else if (kind === 'ss_anne') {
    canvas.width = 768;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 768, 112);
    ctx.fillStyle = 'rgba(30, 58, 138, 0.0)';
    ctx.fillRect(0, 0, 768, 112);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.font = '900 66px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('S.S. JOE-ANNE', 384, 58);
    ctx.fillStyle = '#fde047';
    ctx.fillText('S.S. JOE-ANNE', 384, 58);
    texOpts.transparent = true;
  } else if (kind === 'ss_anne_arch') {
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S.S. JOE-ANNE', 256, 50);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  let mat;
  if (texOpts.emissive) {
    mat = new THREE.MeshLambertMaterial({
      map: tex,
      emissive: new THREE.Color(kind === 'silph' ? 0x38bdf8 : kind === 'prize' ? 0x34d399 : 0xf472b6),
      emissiveMap: tex,
      emissiveIntensity: 0.9,
    });
  } else {
    mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: texOpts.transparent,
      alphaTest: texOpts.transparent ? 0.12 : 0,
    });
  }
  _joeSignMatCache.set(key, mat);
  return mat;
}

/**
 * Builds the iconic wooden-and-gold welcome arch banner spanning Pallet Town's north exit
 * (`tx=60..61, tz=235`). Pillars sit outside the walkable gap so player path stays 100% clear.
 */
export function buildPalletWelcomeArch({
  x,
  z,
  baseY,
  boxGeo,
  stdMat,
  group,
}) {
  if (typeof document === 'undefined') return null;
  const grp = new THREE.Group();
  grp.position.set(x, baseY, z);

  const woodMat = stdMat(0x6b3e24, { flatShading: true, roughness: 0.86 });
  const darkWoodMat = stdMat(0x3f200d, { flatShading: true, roughness: 0.88 });
  const goldMat = stdMat(0xfacc15, {
    emissive: 0xd97706,
    emissiveIntensity: 0.3,
    roughness: 0.32,
    metalness: 0.55,
  });
  const roofMat = stdMat(0x2d7a53, { flatShading: true, roughness: 0.72 });
  const lanternMat = stdMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const halfSpan = 2.02;
  for (const side of [-1, 1]) {
    const px = side * halfSpan;
    const base = new THREE.Mesh(boxGeo(0.42, 0.22, 0.42), darkWoodMat);
    base.position.set(px, 0.11, 0);
    grp.add(base);

    const post = new THREE.Mesh(boxGeo(0.26, 2.95, 0.26), woodMat);
    post.position.set(px, 1.62, 0);
    post.castShadow = true;
    grp.add(post);

    const cap = new THREE.Mesh(boxGeo(0.36, 0.12, 0.36), goldMat);
    cap.position.set(px, 3.12, 0);
    grp.add(cap);

    const lamp = new THREE.Mesh(boxGeo(0.18, 0.22, 0.18), lanternMat);
    lamp.position.set(px - side * 0.26, 2.35, 0);
    grp.add(lamp);
  }

  // Overhead lintel at y=2.98 (headroom >= 2.75m)
  const beam = new THREE.Mesh(boxGeo(halfSpan * 2 + 0.7, 0.44, 0.32), darkWoodMat);
  beam.position.set(0, 2.98, 0);
  beam.castShadow = true;
  grp.add(beam);

  const roof = new THREE.Mesh(boxGeo(halfSpan * 2 + 1.15, 0.2, 0.72), roofMat);
  roof.position.set(0, 3.3, 0);
  roof.castShadow = true;
  grp.add(roof);

  const ridge = new THREE.Mesh(boxGeo(halfSpan * 2 + 1.22, 0.08, 0.16), goldMat);
  ridge.position.set(0, 3.43, 0);
  grp.add(ridge);

  const bannerMat = getGateBannerMaterial('WELCOME TO PALLET JOE', 'forest');
  const signGeo = new THREE.PlaneGeometry(3.45, 0.32);
  for (const sz of [-1, 1]) {
    const face = new THREE.Mesh(signGeo, bannerMat);
    face.position.set(0, 2.98, sz * 0.175);
    if (sz < 0) face.rotation.y = Math.PI;
    grp.add(face);
  }

  grp.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
  group.add(grp);
  return grp;
}
