import * as THREE from 'three';
import {
  getStdMat,
  buildFacetedRockGeo,
  getTallGrassTuftGeo,
  getPineCrownGeo,
  getOakCrownGeo,
} from './dungeonStyles.js';
import { interiorTileToLocal } from './pokeredInteriorBuilder.js';
import { PARITY_TILES, decodeParityTiles } from '../data/pokeredParityData.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import { decorateArchitecturalWalls } from './wallDetailBuilder.js';
import {
  HERO_URLS,
  buildOverworldStyleGrassPlacements,
  getHeroLayout,
  placeHeroLayout,
  placeGlbInstances,
} from './interiorHeroProps.js';
import { createFramedJoePortrait } from './interiorStyles.js';
import {
  S,
  hash2D,
  sharedGeo,
  tileAt,
  isWallOrVoid,
  pickOpenAdjacentYaw,
  getStairTarget,
  getPropFacingYaw,
  resolvePortalFacing,
  buildInstancedLayer,
} from './pokeredParityBuilder/tileUtils.js';
import {
  getParityStyle,
  getCounterGeo,
  getTableGeo,
  getShelfGeo,
  getPlantGeo,
  getTerminalGeo,
  getBinocularGeo,
  getPierBollardGeo,
  getSafariSignGeo,
  getSafariFenceGeo,
  getRestCabinWallGeo,
} from './pokeredParityBuilder/styles.js';
import {
  buildPickupTruckMesh,
  buildSSAnneDockedHull,
  buildSSAnneGangway,
  buildTruckParkingPad,
  buildFloorRunnerLayer,
  isGuardCounterTile,
  getGuardCounterYaw,
  getGuardDeskBlotterTile,
  getGuardCounterGeo,
  getGuardBlotterGeo,
  buildCopycatBedAndSnes,
  buildCopycatDeskAndPlant,
  buildViridianSchoolDetails,
  buildCeladonDinerDetails,
  buildCeladonHotelDetails,
  buildHouseDiningDetails,
  buildHouseWallMap,
  buildFloorTvMesh,
  buildStaircaseMesh,
  buildPortalArchway,
} from './pokeredParityBuilder/setPieces.js';
import { populateParityEntities } from './pokeredParityBuilder/entities.js';

// ---------------------------------------------------------------------------
// Main Entry: buildExactPokeredParityRoom
// ---------------------------------------------------------------------------

export function buildExactPokeredParityRoom(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  const style = getParityStyle(spec, roomId);
  const { pal, mats } = style;
  const tiles = new Uint8Array(decodeParityTiles(roomId));

  // Architectural wall theme (procedural textured walls + wall-detail fixtures).
  // Forest trees, Cavern cliffs/spires and the Vermilion dock seawall are left untouched.
  const wallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTextured =
    !wallTheme.skip && spec.tileset !== 'FOREST' && spec.tileset !== 'CAVERN' && spec.tileset !== 'SHIP_PORT' && roomId !== 'vermilion_dock';
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: 0.8, metalness: 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 3.6, 0.3, spec.h * S + 3.6),
    getStdMat(pal.skirt ?? 0x1e293b, { roughness: 0.95, metalness: 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  skirt.receiveShadow = false;
  grp.add(skirt);

  const warpByCoord = new Map();
  const warpCoordSet = new Set();
  for (const w of spec.warps || []) {
    const wk = `${w.x},${w.y}`;
    warpByCoord.set(wk, w);
    warpCoordSet.add(wk);
  }

  const isForest = spec.tileset === 'FOREST';
  const isSafariPark = Boolean(style.isSafariPark);
  const isCavern = spec.tileset === 'CAVERN';
  const isShipPort = spec.tileset === 'SHIP_PORT';

  // Detect Safari Zone Rest House / Secret House cabin footprints + signs inside FOREST
  const restCabinWallSet = new Set();
  const safariSignTileSet = new Set();
  if (isForest) {
    for (const w of spec.warps || []) {
      if (w.warpTo && (w.warpTo.includes('rest_house') || w.warpTo === 'safari_secret_house')) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 2; dx++) {
            const cx = w.x + dx;
            const cy = w.y + dy;
            if (tileAt(tiles, spec.w, spec.h, cx, cy) === PARITY_TILES.WALL) {
              restCabinWallSet.add(`${cx},${cy}`);
            }
          }
        }
      }
    }
    for (const bg of spec.bgEvents || []) {
      if (tileAt(tiles, spec.w, spec.h, bg.x, bg.y) === PARITY_TILES.WALL) {
        safariSignTileSet.add(`${bg.x},${bg.y}`);
        restCabinWallSet.delete(`${bg.x},${bg.y}`);
      }
    }
  }

  // Detect special prop coords so we don't double-render default props underneath landmarks
  const skipPropCoord = new Set();
  if (isShipPort) {
    skipPropCoord.add('20,0');
    skipPropCoord.add('21,0');
    for (let y = 3; y <= 5; y++) {
      for (let x = 10; x <= 17; x++) {
        skipPropCoord.add(`${x},${y}`);
      }
    }
  } else if (roomId === 'copycats_house_2f') {
    skipPropCoord.add('0,1');
    skipPropCoord.add('1,0');
    skipPropCoord.add('2,0');
    skipPropCoord.add('1,1');
    skipPropCoord.add('2,1');
    skipPropCoord.add('0,6');
    skipPropCoord.add('0,7');
    skipPropCoord.add('3,4');
    skipPropCoord.add('3,5');
    skipPropCoord.add('6,6');
    skipPropCoord.add('6,7');
  } else if (roomId === 'viridian_school_house') {
    skipPropCoord.add('3,0');
    skipPropCoord.add('4,0');
  } else if (roomId === 'copycats_house_1f') {
    skipPropCoord.add('3,1');
  }

  // Hero GLB layout (gate binoculars, link machines, ...)
  const heroPropTiles = [];
  for (let ty0 = 0; ty0 < spec.h; ty0++) {
    for (let tx0 = 0; tx0 < spec.w; tx0++) {
      if (tiles[ty0 * spec.w + tx0] === PARITY_TILES.PROP) heroPropTiles.push([tx0, ty0]);
    }
  }
  const heroLayout = getHeroLayout(roomId, heroPropTiles);
  const heroSuppressed = (tx0, ty0) => heroLayout.suppress.has(`${tx0},${ty0}`);
  const deferredHero = [];

  const binocularCoords = new Set();
  for (const bg of spec.bgEvents || []) {
    if (bg.textId?.includes('BINOCULARS')) {
      binocularCoords.add(`${bg.x},${bg.y}`);
    }
  }

  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const pathCurbXforms = [];
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const cutWallXforms = [];
  const cutWallCapXforms = [];
  const openCurbXforms = [];
  const openCurbCornerXforms = [];
  const isOutdoorParity =
    isForest || isSafariPark || isCavern || isShipPort || roomId === 'vermilion_dock' || roomId.endsWith('_roof');
  const wallDetailTiles = wallTextured ? new Uint8Array(tiles) : null;
  const isSouthCutawayWall = (tx, ty) => {
    if (isOutdoorParity || ty < spec.h - 2) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (!isWallOrVoid(n1) && n1 !== PARITY_TILES.WATER) return true;
    if (ty === spec.h - 1 && n1 === PARITY_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (!isWallOrVoid(n2) && n2 !== PARITY_TILES.WATER) return true;
    }
    return false;
  };
  const cavernPlinthXforms = [];
  const cavernSpireXforms = [];
  const forestBedXforms = [];
  const treeTrunkXforms = [];
  const treePineXforms = [];
  const treeOakXforms = [];
  const restCabinXforms = [];
  const safariSignXforms = [];
  const safariFenceXforms = [];
  const grassPadXforms = [];
  const grassTuftXforms = [];
  const waterXforms = [];
  const waterCurbXforms = [];
  const bollardXforms = [];
  const counterXforms = [];
  const guardCounterXforms = [];
  const guardBlotterXforms = [];
  const tableXforms = [];
  const shelfXforms = [];
  const plantXforms = [];
  const terminalXforms = [];
  const binocularXforms = [];
  const ledgeBodyXforms = [];
  const ledgeLipXforms = [];
  const doorMatXforms = [];
  const portalTiles = [];

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  const isNorthWallFill = (tx, ty) => {
    if (ty !== 0) return false;
    if (roomId === 'copycats_house_2f') return tx >= 0 && tx <= 2;
    if (roomId === 'copycats_house_1f') return tx === 0 || tx === 1;
    if (roomId === 'viridian_school_house') return tx === 3 || tx === 4;
    if (roomId === 'celadon_chief_house') return tx === 0 || tx === 1 || tx === 6 || tx === 7;
    if (roomId === 'celadon_hotel') return tx === 12 || tx === 13;
    if (roomId === 'trade_center') return tx === 2 || tx === 3 || tx === 6 || tx === 7;
    if (
      roomId === 'route11_gate_2f' ||
      roomId === 'route12_gate_2f' ||
      roomId === 'route15_gate_2f' ||
      roomId === 'route16_gate_2f' ||
      roomId === 'route18_gate_2f'
    ) {
      return tx === 6;
    }
    if (roomId === 'route22_gate') return tx === 3 || tx === 6;
    if (spec.tileset === 'HOUSE') return tx === 0 || tx === 1 || tx === 3;
    return false;
  };

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = interiorTileToLocal(spec, tx, ty);
      const jitter = hash2D(tx, ty);
      const warpHere = warpCoordSet.has(`${tx},${ty}`) ? warpByCoord.get(`${tx},${ty}`) : null;
      const coordKey = `${tx},${ty}`;

      if (t === PARITY_TILES.VOID) continue;

      if (t === PARITY_TILES.WALL) {
        let adjOpen = false;
        let nearOpen = false;
        for (let oy = -2; oy <= 2 && !adjOpen; oy++) {
          for (let ox = -2; ox <= 2; ox++) {
            if (!isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + ox, ty + oy))) {
              nearOpen = true;
              if (Math.abs(ox) <= 1 && Math.abs(oy) <= 1) adjOpen = true;
            }
          }
        }

        if (isForest) {
          forestBedXforms.push({ x, y: -0.19, z });
          if (safariSignTileSet.has(coordKey)) {
            safariSignXforms.push({ x, y: 0, z, ry: 0 });
          } else if (restCabinWallSet.has(coordKey)) {
            restCabinXforms.push({ x, y: 0, z });
          } else if (
            isSafariPark &&
            tx > 0 && tx < spec.w - 1 && ty > 0 && ty < spec.h - 1 &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx, ty - 1)) &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx, ty + 1))
          ) {
            safariFenceXforms.push({ x, y: 0, z, ry: 0 });
          } else if (
            isSafariPark &&
            tx > 0 && tx < spec.w - 1 && ty > 0 && ty < spec.h - 1 &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx - 1, ty)) &&
            !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + 1, ty))
          ) {
            safariFenceXforms.push({ x, y: 0, z, ry: Math.PI * 0.5 });
          } else {
            const isInner = !nearOpen;
            const hSc = isInner ? 1.06 + jitter * 0.28 : 0.88 + jitter * 0.30;
            const yaw = jitter * Math.PI * 2;
            const ox = (hash2D(tx + 3, ty) - 0.5) * 0.14;
            const oz = (hash2D(tx, ty + 7) - 0.5) * 0.14;
            treeTrunkXforms.push({ x: x + ox, y: 0.45 * hSc, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            if (Math.floor(jitter * 10) % 3 === 0) {
              treeOakXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            } else {
              treePineXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
            }
          }
        } else if (isCavern) {
          if (nearOpen) {
            const cliffH = 1.65 + jitter * 0.65;
            const yaw = Math.floor(jitter * 8) * (Math.PI * 0.25);
            cavernPlinthXforms.push({ x, y: -0.17, z });
            wallEdgeXforms.push({ x, y: 0, z, ry: yaw, sx: 1.05, sy: cliffH, sz: 1.05 });
            if (adjOpen && jitter > 0.44) {
              cavernSpireXforms.push({
                x: x + (jitter - 0.5) * 0.16,
                y: cliffH - 0.12,
                z: z + (hash2D(tx, ty + 13) - 0.5) * 0.16,
                ry: yaw + 0.4,
                sx: 0.9,
                sy: 0.52 + hash2D(tx + 11, ty + 5) * 0.48,
                sz: 0.9,
              });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.755, z });
          }
        } else if (isShipPort) {
          // Low concrete seawall / harbor pilings so ocean view stays open
          wallEdgeXforms.push({ x, y: 0.36, z });
          wallCorniceXforms.push({ x, y: 0.76, z });
        } else if (isGuardCounterTile(roomId, tx, ty, t)) {
          const ry = getGuardCounterYaw(roomId, ty);
          floorXforms.push({ x, y: -0.21, z });
          floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
          guardCounterXforms.push({ x, y: 0, z, ry });
          const blotterTile = getGuardDeskBlotterTile(roomId);
          if (blotterTile && blotterTile.x === tx && blotterTile.y === ty) {
            guardBlotterXforms.push({ x, y: 0.95, z, ry });
          }
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.VOID;
          continue;
        } else {
          if (isSouthCutawayWall(tx, ty)) {
            cutWallXforms.push({ x, y: 0.03, z });
            wallBaseboardXforms.push({ x, y: 0.10, z });
            cutWallCapXforms.push({ x, y: 0.515, z });
            if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.VOID;
            continue;
          }
          if (nearOpen) {
            wallEdgeXforms.push({ x, y: 0.815, z });
            if (adjOpen) {
              wallBaseboardXforms.push({ x, y: 0.10, z });
              wallWainscotXforms.push({ x, y: 0.88, z });
              wallCorniceXforms.push({ x, y: 2.04, z });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.82, z });
          }
        }
        continue;
      }

      // Close north-wall y=0 furniture-backing black-void holes continuously (collision unchanged)
      if (isNorthWallFill(tx, ty)) {
        wallEdgeXforms.push({ x, y: 0.815, z });
        wallBaseboardXforms.push({ x, y: 0.10, z });
        wallWainscotXforms.push({ x, y: 0.88, z });
        wallCorniceXforms.push({ x, y: 2.04, z });
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = PARITY_TILES.WALL;
        continue;
      }

      if (!isOutdoorParity && !warpHere) {
        const openW = tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.VOID;
        const openE = tileAt(tiles, spec.w, spec.h, tx + 1, ty) === PARITY_TILES.VOID;
        const openS = tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.VOID;
        if (openW) openCurbXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openE) openCurbXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openS) openCurbXforms.push({ x, y: 0.16, z: z + S * 0.5 + 0.09, ry: 0 });
        if (openW && openS) openCurbCornerXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
        if (openE && openS) openCurbCornerXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
      }

      if (t === PARITY_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== PARITY_TILES.WATER && nt !== PARITY_TILES.VOID) {
            waterCurbXforms.push({ x: x + dx * S * 0.46, y: 0.015, z: z + dy * S * 0.46, ry: edgeYaw });
          }
        }
        continue;
      }

      if (t === PARITY_TILES.STAIR_DOWN) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      // Base floor / path slab
      if (t === PARITY_TILES.PATH) {
        pathXforms.push({ x, y: -0.208, z });
        if (isForest || isCavern) {
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
            if (nt === PARITY_TILES.FLOOR || nt === PARITY_TILES.TALL_GRASS) {
              pathCurbXforms.push({ x: x + dx * S * 0.46, y: 0.006, z: z + dy * S * 0.46, ry: edgeYaw });
            }
          }
        }
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
      }

      // Harbor pier bollards along concrete edges bordering ocean water in vermilion_dock
      if (isShipPort && t === PARITY_TILES.FLOOR) {
        if (ty === 1 && tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.WATER && tx % 2 === 0 && tx !== 14) {
          bollardXforms.push({ x, y: 0, z: z + S * 0.36 });
        } else if (tx === 26 && tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.WATER && ty % 3 === 0) {
          bollardXforms.push({ x: x - S * 0.36, y: 0, z });
        }
      }

      if (t === PARITY_TILES.TALL_GRASS) {
        grassPadXforms.push({ x, y: 0.012, z });
        grassTuftXforms.push({
          x,
          y: 0.01,
          z,
          ry: jitter * Math.PI * 2,
          sx: isSafariPark ? 1.00 + jitter * 0.16 : 0.94 + jitter * 0.14,
          sy: isSafariPark ? 0.98 + jitter * 0.30 : 0.88 + jitter * 0.28,
          sz: isSafariPark ? 1.00 + jitter * 0.16 : 0.94 + jitter * 0.14,
        });
      } else if (t === PARITY_TILES.STAIR_UP) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, true, yaw, pal);
      } else if (t === PARITY_TILES.DOOR) {
        if (warpCoordSet.has(coordKey)) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty, roomId);
          const isCabinDoor =
            isForest &&
            Boolean(warpHere.warpTo && (warpHere.warpTo.includes('rest_house') || warpHere.warpTo === 'safari_secret_house'));
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isCabinDoor });
        } else {
          // Non-warp DOOR tile: render clean runner if part of a PATH corridor (e.g. route22_gate), else flush floor
          const adjPath =
            tileAt(tiles, spec.w, spec.h, tx - 1, ty) === PARITY_TILES.PATH ||
            tileAt(tiles, spec.w, spec.h, tx + 1, ty) === PARITY_TILES.PATH ||
            tileAt(tiles, spec.w, spec.h, tx, ty - 1) === PARITY_TILES.DOOR ||
            tileAt(tiles, spec.w, spec.h, tx, ty + 1) === PARITY_TILES.DOOR;
          if (adjPath && roomId === 'route22_gate') {
            pathXforms.push({ x, y: -0.204, z });
          }
        }
      } else if (t === PARITY_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === PARITY_TILES.COUNTER) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!heroSuppressed(tx, ty)) counterXforms.push({ x, y: 0, z, ry: yaw });
      } else if (t === PARITY_TILES.TABLE) {
        if (!skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) tableXforms.push({ x, y: 0, z });
      } else if (t === PARITY_TILES.SHELF) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) shelfXforms.push({ x, y: 0, z, ry: yaw });
      } else if (t === PARITY_TILES.PROP && !skipPropCoord.has(coordKey) && !heroSuppressed(tx, ty)) {
        if (binocularCoords.has(coordKey)) {
          binocularXforms.push({ x, y: 0, z, ry: 0 });
        } else {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const isConsole =
            spec.tileset === 'CLUB' ||
            spec.tileset === 'LAB' ||
            (spec.tileset === 'GATE' && ty <= 1) ||
            (roomId === 'copycats_house_2f' && ty === 0);
          if (isConsole) {
            terminalXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            plantXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      if (warpHere && (t === PARITY_TILES.PATH || t === PARITY_TILES.FLOOR)) {
        doorMatXforms.push({ x, y: 0.014, z });
        const skipCustomPortal = roomId === 'vermilion_dock' && tx === 14 && ty === 2;
        if ((!isForest || isSafariPark) && !skipCustomPortal) {
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty, roomId);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isCabinDoor: false });
        }
      }
    }
  }

  // Group contiguous portal tiles into clean archways
  const portalUsed = new Set();
  for (const pt of portalTiles) {
    const key = `${pt.tx},${pt.ty}`;
    if (portalUsed.has(key)) continue;
    portalUsed.add(key);
    let minX = pt.tx;
    let maxX = pt.tx;
    let minY = pt.ty;
    let maxY = pt.ty;
    if (pt.dx === 0) {
      for (let c = pt.tx - 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === c && o.dx === pt.dx && o.dy === pt.dy); c--) {
        portalUsed.add(`${c},${pt.ty}`);
        minX = c;
      }
      for (let c = pt.tx + 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === c && o.dx === pt.dx && o.dy === pt.dy); c++) {
        portalUsed.add(`${c},${pt.ty}`);
        maxX = c;
      }
    } else {
      for (let c = pt.ty - 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === c && o.dx === pt.dx && o.dy === pt.dy); c--) {
        portalUsed.add(`${pt.tx},${c}`);
        minY = c;
      }
      for (let c = pt.ty + 1; portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === c && o.dx === pt.dx && o.dy === pt.dy); c++) {
        portalUsed.add(`${pt.tx},${c}`);
        maxY = c;
      }
    }
    buildPortalArchway(grp, spec, style, { minX, maxX, minY, maxY, dx: pt.dx, dy: pt.dy, isCabinDoor: pt.isCabinDoor });
  }

  // Batched InstancedMesh Layers
  buildInstancedLayer(grp, sharedGeo('tileFloor', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)), mats.floor, floorXforms, floorColors);
  buildInstancedLayer(grp, sharedGeo('tilePath', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)), mats.path, pathXforms);
  if (pathCurbXforms.length && mats.pathCurb) {
    buildInstancedLayer(grp, sharedGeo('pathCurb', () => new THREE.BoxGeometry(S * 1.04, 0.014, 0.11)), mats.pathCurb, pathCurbXforms);
  }

  if (isForest) {
    buildInstancedLayer(grp, sharedGeo('forestBed', () => new THREE.BoxGeometry(S * 1.004, 0.46, S * 1.004)), mats.forestBed, forestBedXforms);
    buildInstancedLayer(grp, sharedGeo('treeTrunk', () => new THREE.CylinderGeometry(0.18, 0.25, 0.90, 6)), getStdMat(pal.treeTrunk, { roughness: 0.88, flatShading: true }), treeTrunkXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getPineCrownGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), treePineXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getOakCrownGeo(), getStdMat(0xffffff, { roughness: 0.84, flatShading: true, vertexColors: true }), treeOakXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getRestCabinWallGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), restCabinXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getSafariSignGeo(), getStdMat(0xffffff, { roughness: 0.78, flatShading: true, vertexColors: true }), safariSignXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getSafariFenceGeo(), getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }), safariFenceXforms, null, { castShadow: true });
  } else if (isCavern) {
    buildInstancedLayer(grp, sharedGeo('cavPlinth', () => new THREE.BoxGeometry(S * 1.004, 0.50, S * 1.004)), getStdMat(pal.curb, { roughness: 0.92, flatShading: true }), cavernPlinthXforms);
    buildInstancedLayer(grp, sharedGeo('cavCliff', () => buildFacetedRockGeo(0.56, 0.78, 1.0, 7, 2, 0.16, 0.07, 13)), mats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('cavSpire', () => buildFacetedRockGeo(0.10, 0.44, 1.0, 6, 1, 0.18, 0.06, 47)), getStdMat(pal.wallCap, { roughness: 0.9, flatShading: true }), cavernSpireXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('cavDeep', () => new THREE.BoxGeometry(S * 1.005, 2.35, S * 1.005)), mats.wallDeep, wallDeepXforms, null, { receiveShadow: false });
  } else if (isShipPort) {
    buildInstancedLayer(grp, sharedGeo('seawall', () => new THREE.BoxGeometry(S * 1.002, 0.72, S * 1.002)), mats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('seawallCap', () => new THREE.BoxGeometry(S * 1.03, 0.10, S * 1.03)), mats.cornice, wallCorniceXforms);
    buildInstancedLayer(grp, getPierBollardGeo(), getStdMat(0xffffff, { roughness: 0.65, metalness: 0.18, flatShading: true, vertexColors: true }), bollardXforms, null, { castShadow: false });
  } else {
    buildInstancedLayer(grp, sharedGeo('wallEdge', () => new THREE.BoxGeometry(S * 1.002, 2.47, S * 1.002)), wallMats.wall, wallEdgeXforms, null, { castShadow: true });
    buildInstancedLayer(grp, sharedGeo('wallBase', () => new THREE.BoxGeometry(S * 1.022, 0.20, S * 1.022)), wallMats.baseboard, wallBaseboardXforms);
    buildInstancedLayer(grp, sharedGeo('wallWain', () => new THREE.BoxGeometry(S * 1.018, 0.08, S * 1.018)), wallMats.wainscot, wallWainscotXforms);
    buildInstancedLayer(grp, sharedGeo('wallCornice', () => new THREE.BoxGeometry(S * 1.036, 0.12, S * 1.036)), wallMats.cornice, wallCorniceXforms, null, { castShadow: false });
    buildInstancedLayer(grp, sharedGeo('wallDeep', () => new THREE.BoxGeometry(S * 1.004, 2.48, S * 1.004)), wallMats.wallDeep, wallDeepXforms, null, { receiveShadow: false });
    if (cutWallXforms.length) {
      buildInstancedLayer(grp, sharedGeo('cutWall', () => new THREE.BoxGeometry(S * 1.002, 0.90, S * 1.002)), wallMats.wainscot, cutWallXforms, null, { castShadow: false });
      buildInstancedLayer(grp, sharedGeo('cutWallCap', () => new THREE.BoxGeometry(S * 1.044, 0.07, S * 1.044)), wallMats.cornice, cutWallCapXforms, null, { castShadow: false });
    }
    if (openCurbXforms.length) {
      buildInstancedLayer(grp, sharedGeo('openCurb', () => new THREE.BoxGeometry(S * 1.004, 0.36, 0.18)), wallMats.baseboard, openCurbXforms, null, { castShadow: false });
    }
    if (openCurbCornerXforms.length) {
      buildInstancedLayer(grp, sharedGeo('openCurbCorner', () => new THREE.BoxGeometry(0.18, 0.36, 0.18)), wallMats.baseboard, openCurbCornerXforms, null, { castShadow: false });
    }
    if (wallTextured) {
      // wallDeep box: y 0.82, h 2.48 -> top 2.06; plate (h 0.024) rests flush on it at 2.072
      decorateArchitecturalWalls(grp, {
        roomId,
        spec,
        tiles: wallDetailTiles || tiles,
        tileSize: S,
        halfW,
        halfD,
        theme: wallTheme,
        warps: spec.warps || [],
        bgEvents: spec.bgEvents || [],
        tileIds: PARITY_TILES,
        wallHeight: 2.47,
        topY: 2.04,
        wallTopY: 0.82 + 2.48 * 0.5 + 0.012,
      });
    }
  }

  if (grassPadXforms.length) {
    const grassPadColor = isSafariPark ? 0x226b32 : 0x1b5e30;
    buildInstancedLayer(grp, sharedGeo('tallGrassPad', () => new THREE.BoxGeometry(S * 1.002, 0.012, S * 1.002)), getStdMat(grassPadColor, { roughness: 0.9, flatShading: true }), grassPadXforms);
    const grassTuftFallback = buildInstancedLayer(grp, getTallGrassTuftGeo(S), getStdMat(0xffffff, { roughness: 0.74, metalness: 0.02, flatShading: true, vertexColors: true }), grassTuftXforms);
    const grassPlacements = buildOverworldStyleGrassPlacements(grassTuftXforms, S);
    deferredHero.push((room) =>
      placeGlbInstances(interiors, room, grp, HERO_URLS.tallGrass, grassPlacements, {
        h: 0.72,
        castShadow: false,
        fallbackColor: 0x16a34a,
        hide: grassTuftFallback ? [grassTuftFallback] : [],
      })
    );
  }

  buildInstancedLayer(grp, sharedGeo('waterTile', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)), mats.water, waterXforms);
  buildInstancedLayer(grp, sharedGeo('waterCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)), mats.waterCurb, waterCurbXforms);

  buildInstancedLayer(grp, sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)), getStdMat(0x451a03, { roughness: 0.9, flatShading: true }), ledgeBodyXforms, null, { castShadow: false });
  buildInstancedLayer(grp, sharedGeo('ledgeLip', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)), getStdMat(0x92400e, { roughness: 0.84, flatShading: true }), ledgeLipXforms, null, { castShadow: false });

  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.05, flatShading: true, vertexColors: true });
  buildInstancedLayer(grp, getCounterGeo(pal), vColMat, counterXforms, null, { castShadow: true });
  if (guardCounterXforms.length) {
    buildInstancedLayer(grp, getGuardCounterGeo(pal), vColMat, guardCounterXforms, null, { castShadow: true });
    buildInstancedLayer(grp, getGuardBlotterGeo(), vColMat, guardBlotterXforms, null, { castShadow: false });
  }
  buildInstancedLayer(grp, getTableGeo(pal), vColMat, tableXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal), vColMat, shelfXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getPlantGeo(pal.accent), vColMat, plantXforms, null, { castShadow: false });
  const terminalLayer = buildInstancedLayer(grp, getTerminalGeo(pal), vColMat, terminalXforms, null, { castShadow: false });
  buildInstancedLayer(grp, getBinocularGeo(), vColMat, binocularXforms, null, { castShadow: false });
  // Console props -> real pc_terminal.glb (procedural console is the load-failure fallback)
  if (terminalXforms.length) {
    const pcPlacements = terminalXforms.map((t) => ({ x: t.x, z: t.z, yaw: t.ry || 0 }));
    deferredHero.push((room) =>
      placeGlbInstances(interiors, room, grp, HERO_URLS.pcTerminal, pcPlacements, { h: 1.3, hide: [terminalLayer] })
    );
  }

  buildFloorRunnerLayer(grp, spec, pal, roomId);
  buildInstancedLayer(grp, sharedGeo('doorMat', () => new THREE.BoxGeometry(S * 0.90, 0.028, S * 0.90)), mats.exitMat, doorMatXforms);

  // Landmark custom assemblies (procedural versions are hidden once the hero GLBs load)
  const heroSwaps = {};
  if (roomId === 'vermilion_dock') {
    buildSSAnneDockedHull(grp, spec);
    buildSSAnneGangway(grp, spec);
    buildTruckParkingPad(grp, spec);
    const truckPt = interiorTileToLocal(spec, 20.5, 0);
    heroSwaps.truck = buildPickupTruckMesh(grp, truckPt.x, truckPt.z);
  } else if (roomId === 'copycats_house_1f') {
    buildFloorTvMesh(grp, spec, 3, 1);
  } else if (roomId === 'copycats_house_2f') {
    heroSwaps.tv = buildCopycatBedAndSnes(grp, spec);
    buildCopycatDeskAndPlant(grp, spec, pal);
  } else if (roomId === 'viridian_school_house') {
    buildViridianSchoolDetails(grp, spec, pal);
    buildHouseDiningDetails(grp, spec, pal, roomId);
  } else if (roomId === 'celadon_diner') {
    buildCeladonDinerDetails(grp, spec);
  } else if (roomId === 'celadon_hotel') {
    buildCeladonHotelDetails(grp, spec);
    const hp = interiorTileToLocal(spec, Math.floor(spec.w * 0.5), 0);
    const hostPortrait = createFramedJoePortrait('hotel_host', { scale: 0.9 });
    hostPortrait.position.set(hp.x, 1.5, hp.z + S * 0.5 + 0.03);
    grp.add(hostPortrait);
  } else if (roomId === 'safari_zone_gate') {
    const sp = interiorTileToLocal(spec, Math.floor(spec.w * 0.35), 0);
    const wardenPortrait = createFramedJoePortrait('safari_warden', { scale: 0.9 });
    wardenPortrait.position.set(sp.x, 1.5, sp.z + S * 0.5 + 0.03);
    grp.add(wardenPortrait);
  } else if (spec.tileset === 'HOUSE') {
    buildHouseDiningDetails(grp, spec, pal, roomId);
    buildHouseWallMap(grp, spec);
  }

  // Build warps & spawns
  const warps = (spec.warps || []).map((w) => {
    const pt = interiorTileToLocal(spec, w.x, w.y);
    return {
      idx: w.idx,
      x: pt.x,
      z: pt.z,
      tx: w.x,
      ty: w.y,
      radius: w.kind === 'exit' ? 0.58 : 0.48,
      kind: w.kind,
      exitToOverworld: w.exitToOverworld,
      warpTo: w.warpTo,
      spawnKey: w.spawnKey,
      isElevatorTrigger: Boolean(w.isElevatorTrigger),
    };
  });

  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = interiorTileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }

  // No duplicate room.boxes on tileGrid-solid tiles! tileGrid handles WALL/VOID/PROP/COUNTER/TABLE/SHELF/WATER.
  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: Boolean(spec.isDungeon),
    isDarkCave: false,
    group: grp,
    boxes: [],
    circles: [],
    entities: [],
    warps,
    spinTiles: [],
    stopTiles: [],
    spawns,
    _pendingModels: [],
    _dynamicObjects: [],
    tileGrid: {
      w: spec.w,
      h: spec.h,
      tileSize: S,
      tiles,
      halfW,
      halfD,
      tileset: spec.tileset,
      hasWildGrassOnly: Boolean(spec.hasWildGrassOnly),
      complex: spec.complex,
    },
  };

  interiors.rooms.set(roomId, room);
  populateParityEntities(interiors, room, spec, tiles);

  placeHeroLayout(interiors, room, spec, interiorTileToLocal, heroLayout, {
    facingYaw: (tx, ty) => getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0),
    swaps: { ...heroSwaps, ...(room._heroSwaps || {}) },
  });
  for (const run of deferredHero) run(room);

  return room;
}
