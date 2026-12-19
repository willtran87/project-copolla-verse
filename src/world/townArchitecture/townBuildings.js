/** Region building palettes and the unclaimed-town building builder (split from ../townArchitecture.js) */
import * as THREE from 'three';
import { createUnitUrnGeo, createUnitHippedRoofGeo, createUnitWindowFrameGeo } from './unitGeometry.js';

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
