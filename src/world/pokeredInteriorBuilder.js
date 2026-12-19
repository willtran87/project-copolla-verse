import * as THREE from 'three';
import { getStdMat, getEmissiveMat, mergePartGeometries } from './dungeonStyles.js';
import { INTERIOR_TILES, decodeInteriorTiles } from '../data/pokeredInteriorData.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import { decorateArchitecturalWalls } from './wallDetailBuilder.js';
import {
  HERO_URLS,
  GYM_STATUE_PAIRS,
  getHeroLayout,
  placeHeroLayout,
  placeGlbInstances,
} from './interiorHeroProps.js';
import {
  S,
  interiorTileToLocal,
  tileAt,
  isWallOrVoid,
  sharedGeo,
  buildInstancedLayer,
  pickOpenAdjacentYaw,
  getStairTarget,
  getPropFacingYaw,
  resolvePortalFacing,
} from './pokeredInteriorBuilder/tileUtils.js';
import {
  getInteriorStyle,
  getCounterGeo,
  getTableGeo,
  getShelfGeo,
  getIndoorPropGeometries,
  buildStaircaseMesh,
  buildPortalArchway,
} from './pokeredInteriorBuilder/styles.js';
import {
  addDecorativeBed,
  addDecorativeTv,
  addCornerPlanter,
  addBedroomCornerPlants,
  addTuckedDiningChair,
  addDiningTableDressing,
  addWallPlaque,
  addBedroomDeskAndNotebook,
  addLabOakDeskWithPokedexes,
  addClinicalWallDecor,
  addWaitingLoungeSofa,
  addMartRegister,
  addBillMainframeDecor,
  addSafariVitrine,
  addDirectoryKiosk,
  addPatioUmbrella,
  addTeleportCapsule,
} from './pokeredInteriorBuilder/decorProps.js';
import { GYM_META } from './pokeredInteriorBuilder/entityData.js';
import { populateExactInteriorEntities } from './pokeredInteriorBuilder/entities.js';
export { INTERIOR_TILE_SIZE, interiorTileToLocal } from './pokeredInteriorBuilder/tileUtils.js';

// ---------------------------------------------------------------------------
// Main Entry: buildExactPokeredInterior
// ---------------------------------------------------------------------------

export function buildExactPokeredInterior(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  const style = getInteriorStyle(spec, roomId);
  const { pal, mats } = style;
  const tiles = new Uint8Array(decodeInteriorTiles(roomId));

  // Architectural wall theme (procedural textured walls + wall-detail fixtures)
  const wallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTextured = !wallTheme.skip;
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: 0.8, metalness: 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  // Replace Vermilion GATE_A in tileGrid with FLOOR so _isDungeonTileSolid doesn't tie it to mansionSwitchState
  const gateATiles = [];
  if (roomId === 'vermilion_gym') {
    for (let ty = 0; ty < spec.h; ty++) {
      for (let tx = 0; tx < spec.w; tx++) {
        const k = ty * spec.w + tx;
        if (tiles[k] === INTERIOR_TILES.GATE_A) {
          gateATiles.push([tx, ty]);
          tiles[k] = INTERIOR_TILES.FLOOR;
        }
      }
    }
  }

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 3.5, 0.3, spec.h * S + 3.5),
    getStdMat(pal.skirt, { roughness: 0.95, metalness: 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  grp.add(skirt);

  const warpByCoord = new Map();
  for (const w of spec.warps || []) warpByCoord.set(`${w.x},${w.y}`, w);

  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const cutWallXforms = [];
  const cutWallCapXforms = [];
  const openCurbXforms = [];
  const openCurbCornerXforms = [];
  const wallDetailTiles = wallTextured ? new Uint8Array(tiles) : null;
  const isOpenAirRooftop =
    roomId === 'celadon_dept_roof' ||
    roomId === 'celadon_mansion_roof' ||
    roomId.endsWith('_roof');
  const isSouthCutawayWall = (tx, ty) => {
    if (ty < spec.h - 2) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (!isWallOrVoid(n1) && n1 !== INTERIOR_TILES.WATER) return true;
    if (ty === spec.h - 1 && n1 === INTERIOR_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (!isWallOrVoid(n2) && n2 !== INTERIOR_TILES.WATER) return true;
    }
    return false;
  };
  const waterXforms = [];
  const waterCurbXforms = [];
  const counterXforms = [];
  const tableXforms = [];
  const shelfXforms = [];
  const lowShelfXforms = [];
  const propPrimaryXforms = [];
  const propSecondaryXforms = [];
  const propEmissiveXforms = [];
  const invisWallXforms = [];
  const trashCanXforms = [];
  const ledgeBodyXforms = [];
  const ledgeLipXforms = [];
  const doorMatXforms = [];
  const vestibuleXforms = [];
  const healBaseXforms = [];
  const healGlowXforms = [];
  const warpBaseXforms = [];
  const warpRingXforms = [];
  const stopBaseXforms = [];
  const stopCoreXforms = [];
  const spinBaseXforms = [];
  const spinArrowXforms = [];

  const boxColliderTiles = new Set();
  const deferredHero = []; // GLB swaps that need the finished `room` (run after interiors.rooms.set)
  const portalTiles = [];

  // Hero GLB layout for this room (suppressed tiles skip their procedural COUNTER/TABLE/SHELF/PROP geometry)
  const heroPropTiles = [];
  for (let ty0 = 0; ty0 < spec.h; ty0++) {
    for (let tx0 = 0; tx0 < spec.w; tx0++) {
      if (tiles[ty0 * spec.w + tx0] === INTERIOR_TILES.PROP) heroPropTiles.push([tx0, ty0]);
    }
  }
  const heroLayout = getHeroLayout(roomId, heroPropTiles);
  const heroSuppressed = (tx0, ty0) => heroLayout.suppress.has(`${tx0},${ty0}`);
  const gymStatues = [];
  const trashCans = [];
  const cutBushes = [];
  const dynObjs = [];

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  // Helper to identify exact 1×2 Gym / Dojo entrance statue tiles from GYM_STATUE_PAIRS
  const statuePairs = GYM_STATUE_PAIRS[roomId] || [];
  const isGymStatueTile = (tx, ty) =>
    statuePairs.some(([stx, y0, y1]) => tx === stx && ty >= y0 && ty <= y1);

  // Smooth clinical north-wall PROP cavities in joe_center & indigo_lobby
  const isCenterWallFill = (tx, ty) =>
    (roomId === 'joe_center' && ((ty === 0 && (tx === 2 || tx === 4 || tx === 7)) || (ty === 1 && (tx === 1 || tx === 6)))) ||
    (roomId === 'indigo_lobby' && ((ty === 4 && (tx === 6 || tx === 8 || tx === 11)) || (ty === 5 && (tx === 5 || tx === 10))));

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = interiorTileToLocal(spec, tx, ty);
      const warpHere = warpByCoord.get(`${tx},${ty}`);

      if (t === INTERIOR_TILES.VOID) continue;

      // joe_mart (0..1, 4): waist-high L-shaped checkout counter return instead of a 2.5m wall trapping the clerk!
      if (roomId === 'joe_mart' && ty === 4 && (tx === 0 || tx === 1)) {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
        counterXforms.push({ x, y: 0, z, ry: 0 });
        boxColliderTiles.add(`${tx},${ty}`);
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.VOID;
        continue;
      }

      if (t === INTERIOR_TILES.WALL) {
        if (isSouthCutawayWall(tx, ty)) {
          cutWallXforms.push({ x, y: 0.03, z });
          wallBaseboardXforms.push({ x, y: 0.10, z });
          cutWallCapXforms.push({ x, y: 0.515, z });
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.VOID;
          continue;
        }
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
        continue;
      }

      // Close north-wall y = 0 furniture-backing black-void holes continuously (collision / tiles untouched).
      // cerulean_trashed_house keeps (3, 0) open as the canonical Rocket burglary exit hole!
      const isNorthWallFill =
        ty === 0 &&
        ((roomId === 'bedroom_2f' && tx >= 0 && tx <= 2) ||
          (roomId === 'house_1f' && tx >= 0 && tx <= 1) ||
          ((roomId === 'rival_house' ||
            roomId === 'fuji_house' ||
            roomId === 'route16_fly_house' ||
            roomId === 'route2_aide_house' ||
            roomId === 'route5_daycare') &&
            (tx <= 1 || tx === 3)) ||
          (roomId === 'prof_lab' && tx >= 4 && tx <= 9) ||
          (roomId === 'fighting_dojo' && tx >= 4 && tx <= 5) ||
          (roomId === 'vermilion_gym' && tx === 7) ||
          (roomId === 'cinnabar_gym' && ((tx >= 2 && tx <= 5) || (tx >= 10 && tx <= 11))) ||
          (roomId === 'cerulean_trashed_house' && (tx === 2 || (tx >= 6 && tx <= 7))) ||
          (roomId === 'bike_shop' && tx === 5) ||
          (roomId === 'celadon_dept_elevator' && tx === 3));
      if (isNorthWallFill) {
        wallEdgeXforms.push({ x, y: 0.815, z });
        wallBaseboardXforms.push({ x, y: 0.10, z });
        wallWainscotXforms.push({ x, y: 0.88, z });
        wallCorniceXforms.push({ x, y: 2.04, z });
        if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.WALL;
        continue;
      }

      if (!isOpenAirRooftop && !warpHere) {
        const openW = tileAt(tiles, spec.w, spec.h, tx - 1, ty) === INTERIOR_TILES.VOID;
        const openE = tileAt(tiles, spec.w, spec.h, tx + 1, ty) === INTERIOR_TILES.VOID;
        const openS = tileAt(tiles, spec.w, spec.h, tx, ty + 1) === INTERIOR_TILES.VOID;
        if (openW) openCurbXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openE) openCurbXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z, ry: Math.PI * 0.5 });
        if (openS) openCurbXforms.push({ x, y: 0.16, z: z + S * 0.5 + 0.09, ry: 0 });
        if (openW && openS) openCurbCornerXforms.push({ x: x - S * 0.5 - 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
        if (openE && openS) openCurbCornerXforms.push({ x: x + S * 0.5 + 0.09, y: 0.16, z: z + S * 0.5 + 0.09 });
      }

      if (t === INTERIOR_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== INTERIOR_TILES.WATER && nt !== INTERIOR_TILES.VOID) {
            waterCurbXforms.push({ x: x + dx * S * 0.46, y: 0.015, z: z + dy * S * 0.46, ry: edgeYaw });
          }
        }
        continue;
      }

      if (t === INTERIOR_TILES.STAIR_DOWN) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      if (t === INTERIOR_TILES.HIDDEN_STAIRS) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        const stairGrp = buildStaircaseMesh(grp, x, z, false, yaw, pal);
        const coverMesh = new THREE.Mesh(
          sharedGeo('hiddenStairCover', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)),
          mats.floor
        );
        coverMesh.position.set(x, -0.21, z);
        coverMesh.receiveShadow = true;
        grp.add(coverMesh);
        dynObjs.push(stairGrp, coverMesh);

        const syncHidden = () => {
          const opened = Boolean(interiors.isRocketPosterOpened?.());
          stairGrp.visible = opened;
          coverMesh.visible = !opened;
        };
        syncHidden();
        interiors._dynamicSyncCallbacks.push(syncHidden);
        continue;
      }

      // Base floor / path slab (skip orphan red PATH square at joe_center (1,4) beside the bench)
      const isStrayCenterTile = roomId === 'joe_center' && tx === 1 && ty === 4;
      if (t === INTERIOR_TILES.PATH && !isStrayCenterTile) {
        pathXforms.push({ x, y: -0.208, z });
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
      }

      if (t === INTERIOR_TILES.STAIR_UP) {
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, true, yaw, pal);
      } else if (t === INTERIOR_TILES.WARP_PAD) {
        warpBaseXforms.push({ x, y: 0.025, z });
        warpRingXforms.push({ x, y: 0.055, z });
      } else if (t === INTERIOR_TILES.DOOR) {
        if (warpHere) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: warpHere.kind === 'elevator' || warpHere.isElevatorTrigger });
        } else {
          // Non-warp DOOR tiles in Pokered (counter backs / alcoves in joe_center, joe_mart, indigo_lobby):
          // render clean flush vestibule trim matching the room floor instead of fake exit doormats or loud path slabs.
          vestibuleXforms.push({ x, y: 0.004, z });
        }
      } else if (t === INTERIOR_TILES.HEAL_PAD) {
        healBaseXforms.push({ x, y: 0.022, z });
        healGlowXforms.push({ x, y: 0.048, z });
      } else if (t === INTERIOR_TILES.SPIN_STOP) {
        stopBaseXforms.push({ x, y: 0.022, z });
        stopCoreXforms.push({ x, y: 0.046, z });
      } else if (
        t === INTERIOR_TILES.SPIN_UP ||
        t === INTERIOR_TILES.SPIN_DOWN ||
        t === INTERIOR_TILES.SPIN_LEFT ||
        t === INTERIOR_TILES.SPIN_RIGHT
      ) {
        const yaw =
          t === INTERIOR_TILES.SPIN_UP
            ? Math.PI
            : t === INTERIOR_TILES.SPIN_DOWN
            ? 0
            : t === INTERIOR_TILES.SPIN_LEFT
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
        spinBaseXforms.push({ x, y: 0.02, z });
        spinArrowXforms.push({ x, y: 0.052, z, ry: yaw });
      } else if (t === INTERIOR_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === INTERIOR_TILES.COUNTER) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        if (!heroSuppressed(tx, ty)) counterXforms.push({ x, y: 0, z, ry: yaw });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.TABLE) {
        if (roomId === 'bedroom_2f' && ty === 1 && (tx === 1 || tx === 2)) {
          // Drawn by custom wide wooden PC desk & notebook table
        } else if (roomId === 'prof_lab' && (ty === 6 || ty === 7) && ((tx >= 0 && tx <= 3) || (tx >= 6 && tx <= 9))) {
          // Twin Lab Bookshelves (back-to-back bank: ty=6 faces north, ty=7 faces south)
          shelfXforms.push({ x, y: 0, z, ry: ty === 6 ? Math.PI : 0 });
        } else if (roomId === 'prof_lab' && ty === 1 && tx >= 6 && tx <= 9) {
          // Tall north lab bookshelves sitting flush against the continuous y = 0 north wall
          shelfXforms.push({ x, y: 0, z: z - 0.14, ry: 0 });
        } else if (!heroSuppressed(tx, ty)) {
          tableXforms.push({ x, y: 0, z });
        }
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.SHELF) {
        const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
        const isLow =
          (roomId === 'prof_lab' && ty === 3 && tx >= 6 && tx <= 8) ||
          (roomId === 'hall_of_fame' && ty === 1);
        if (roomId === 'bedroom_2f' && tx === 0 && ty === 1) {
          // Drawn as low PC desk extension so the PC terminal at (0,0) is NEVER blocked!
        } else if (roomId === 'prof_lab' && ty === 1 && tx >= 0 && tx <= 3) {
          // Drawn as Oak's low Research Desk holding the 2 Pokédexes at (2,1),(3,1)
        } else if (heroSuppressed(tx, ty)) {
          // drawn by a hero GLB (starter table / HoF recorder)
        } else if (isLow) lowShelfXforms.push({ x, y: 0, z, ry: yaw });
        else shelfXforms.push({ x, y: 0, z, ry: yaw });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.INVISIBLE_WALL) {
        invisWallXforms.push({ x, y: 0.015, z });
        boxColliderTiles.add(`${tx},${ty}`);
      } else if (t === INTERIOR_TILES.TRASH_CAN) {
        trashCanXforms.push({ x, y: 0, z });
        trashCans.push([tx, ty]);
      } else if (t === INTERIOR_TILES.CUT_BUSH) {
        cutBushes.push([tx, ty]);
      } else if (t === INTERIOR_TILES.PROP) {
        if (isCenterWallFill(tx, ty)) {
          // Smooth stepped north-wall cavity behind Nurse Joe with continuous clinical wall!
          wallEdgeXforms.push({ x, y: 0.815, z });
          wallBaseboardXforms.push({ x, y: 0.10, z });
          wallWainscotXforms.push({ x, y: 0.88, z });
          wallCorniceXforms.push({ x, y: 2.04, z });
          if (wallDetailTiles) wallDetailTiles[ty * spec.w + tx] = INTERIOR_TILES.WALL;
        } else if (isGymStatueTile(tx, ty)) {
          // Record exact midpoint once per 1×2 statue pair; suppress potted plant on both tiles!
          const southIsAlsoStatue =
            tileAt(tiles, spec.w, spec.h, tx, ty + 1) === INTERIOR_TILES.PROP && isGymStatueTile(tx, ty + 1);
          if (!southIsAlsoStatue && GYM_META[roomId]) {
            gymStatues.push([tx, ty - 0.5]);
          }
        } else if (heroSuppressed(tx, ty)) {
          // drawn by a hero GLB (slot machines, PCs, vending machines, cryo tanks, gym statues...)
        } else if (roomId === 'bedroom_2f' && tx === 0 && (ty === 6 || ty === 7)) {
          if (ty === 6) addDecorativeBed(grp, x, z + S * 0.5, 0xdc2626);
        } else if (roomId === 'bedroom_2f' && tx === 6 && (ty === 6 || ty === 7)) {
          if (ty === 6) addBedroomCornerPlants(grp, x, z + S * 0.5);
        } else if (roomId === 'bedroom_2f' && tx === 3 && (ty === 4 || ty === 5)) {
          if (ty === 4) addDecorativeTv(grp, x, z + S * 0.4, true);
        } else if (roomId === 'house_1f' && tx === 3 && ty === 1) {
          addDecorativeTv(grp, x, z, false);
        } else if ((roomId === 'rival_house' || roomId === 'fuji_house' || roomId === 'celadon_mansion_roof_house') && (tx === 0 || tx === 7) && (ty === 6 || ty === 7)) {
          if (ty === 6) addCornerPlanter(grp, x, z + S * 0.5, 1.02);
        } else if (roomId === 'joe_center' && (tx === 6 || tx === 7) && (ty === 6 || ty === 7)) {
          if (tx === 6 && ty === 6) addWaitingLoungeSofa(grp, x + S * 0.5, z + S * 0.5, { width: S * 1.88, sofaHex: 0xe11d48, woodHex: 0x94a3b8 });
        } else if (roomId === 'joe_center' && (tx === 0 || tx === 1 || tx === 12 || tx === 13) && (ty === 6 || ty === 7)) {
          if ((tx === 0 || tx === 13) && ty === 6) addCornerPlanter(grp, x + (tx === 0 ? S * 0.5 : -S * 0.5), z + S * 0.5, 1.12, S * 1.88, S * 1.88);
        } else if (roomId === 'indigo_lobby' && tx >= 12 && tx <= 15 && (ty === 10 || ty === 11)) {
          if (tx === 12 && ty === 10) addWaitingLoungeSofa(grp, x + S * 0.5, z + S * 0.5, { width: S * 1.9, sofaHex: 0x991b1b, woodHex: 0xca8a04 });
          if (tx === 14 && ty === 10) addCornerPlanter(grp, x + S * 0.5, z + S * 0.5, 1.12, S * 1.88, S * 1.88);
        } else if (roomId === 'bills_cottage' && (tx === 1 || tx === 6) && ty === 2) {
          addTeleportCapsule(grp, x, z);
        } else if (roomId === 'bills_cottage' && tx === 2 && ty === 4) {
          // Drawn as Bill's Mainframe Data Desk in addBillMainframeDecor
        } else if (roomId === 'warden_house' && tx === 4 && (ty === 2 || ty === 3)) {
          addSafariVitrine(grp, x, z);
        } else if (roomId === 'cinnabar_lab_metronome_room' && (tx === 0 || tx === 1) && ty === 4) {
          propPrimaryXforms.push({ x, y: 0, z, ry: 0 });
          propEmissiveXforms.push({ x, y: 0, z, ry: 0 });
        } else if (/^celadon_mansion/.test(roomId) && tx === 4 && ty === 9) {
          addWallPlaque(grp, x, z - S * 0.34, { kind: 'sign', y: 1.48, w: 0.96, h: 0.60 });
        } else if (roomId === 'celadon_mansion_2f' && tx === 0 && (ty === 7 || ty === 8)) {
          if (ty === 7) addCornerPlanter(grp, x, z + S * 0.5, 1.02);
        } else if (roomId === 'celadon_mansion_3f' && ((tx === 0 || tx === 3) && ty === 3 || (tx === 0 && ty === 6))) {
          lowShelfXforms.push({ x, y: 0, z, ry: 0 });
        } else if (roomId === 'celadon_dept' && ((tx === 6 && ty === 4) || (ty === 1 && (tx === 16 || tx === 17)))) {
          addDirectoryKiosk(grp, x, z, 0x0284c7);
        } else if (/^celadon_dept(_[2-5]f)?$/.test(roomId) && ((tx === 4 && ty === 4) || (tx === 2 && ty === 1))) {
          addDirectoryKiosk(grp, x, z, 0x0369a1);
        } else if (roomId === 'celadon_dept_roof' && tx === 18) {
          if (ty % 2 === 1) addCornerPlanter(grp, x, z, 0.85, 0.88, 0.88);
        } else if (roomId === 'joe_corner_prize_room' && ty === 1 && (tx === 2 || tx === 4 || tx === 6)) {
          // Prize Exchange clerk booths behind the counter: keep open so NPC clerks stand cleanly with zero clipping.
        } else {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const isTerminal =
            roomId === 'joe_corner' ||
            roomId === 'cinnabar_gym' ||
            spec.tileset === 'LAB' ||
            (roomId === 'joe_center' && tx === 13 && ty === 3) ||
            (roomId === 'indigo_lobby' && tx === 15 && ty === 7);
          if (isTerminal) {
            propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
            propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      if (warpHere && warpHere.kind === 'exit' && (t === INTERIOR_TILES.PATH || t === INTERIOR_TILES.FLOOR)) {
        doorMatXforms.push({ x, y: 0.014, z });
        const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
        portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false });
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
    buildPortalArchway(grp, spec, style, { minX, maxX, minY, maxY, dx: pt.dx, dy: pt.dy, isElevator: pt.isElevator });
  }

  // Custom iconic Gen-1 room dressings (pure visual, zero collision changes)
  if (roomId === 'bedroom_2f') {
    addBedroomDeskAndNotebook(grp, spec);
  } else if (roomId === 'house_1f') {
    const tc = interiorTileToLocal(spec, 3.5, 4.5);
    addDiningTableDressing(grp, tc.x, tc.z, 'home');
    for (const ty of [4, 5]) {
      const l = interiorTileToLocal(spec, 2.58, ty);
      const r = interiorTileToLocal(spec, 4.42, ty);
      addTuckedDiningChair(grp, l.x, l.z, Math.PI * 0.5, 0x78350f, 0xb91c1c);
      addTuckedDiningChair(grp, r.x, r.z, -Math.PI * 0.5, 0x78350f, 0xb91c1c);
    }
  } else if (roomId === 'rival_house' || roomId === 'fuji_house' || roomId === 'celadon_mansion_roof_house') {
    const tc = interiorTileToLocal(spec, 3.5, 3.5);
    const variant = roomId === 'rival_house' ? 'rival' : roomId === 'fuji_house' ? 'fuji' : 'home';
    addDiningTableDressing(grp, tc.x, tc.z, variant);
    const cushion = roomId === 'rival_house' ? 0x2563eb : roomId === 'fuji_house' ? 0x15803d : 0xd97706;
    for (const ty of [3, 4]) {
      const l = interiorTileToLocal(spec, 2.58, ty);
      const r = interiorTileToLocal(spec, 4.42, ty);
      addTuckedDiningChair(grp, l.x, l.z, Math.PI * 0.5, 0x78350f, cushion);
      addTuckedDiningChair(grp, r.x, r.z, -Math.PI * 0.5, 0x78350f, cushion);
    }
    if (roomId === 'rival_house' || roomId === 'fuji_house') {
      const wallPt = interiorTileToLocal(spec, 3, 0);
      addWallPlaque(grp, wallPt.x, wallPt.z + S * 0.5 + 0.045, {
        kind: roomId === 'rival_house' ? 'town_map' : 'scroll',
        y: 1.48,
        w: 1.04,
        h: 0.72,
      });
    }
  } else if (roomId === 'route16_fly_house' || roomId === 'route2_aide_house' || roomId === 'route5_daycare') {
    const wallPt = interiorTileToLocal(spec, 3, 0);
    addWallPlaque(grp, wallPt.x, wallPt.z + S * 0.5 + 0.045, {
      kind: roomId === 'route5_daycare' ? 'town_map' : 'scroll',
      y: 1.48,
      w: 0.98,
      h: 0.68,
    });
  } else if (roomId === 'prof_lab') {
    addLabOakDeskWithPokedexes(grp, spec);
    const diplPt = interiorTileToLocal(spec, 5, 0);
    addWallPlaque(grp, diplPt.x, diplPt.z + S * 0.5 + 0.045, {
      kind: 'diploma',
      y: 1.52,
      w: 1.00,
      h: 0.72,
    });
  } else if (roomId === 'fighting_dojo') {
    for (const tx of [4, 5]) {
      const sp = interiorTileToLocal(spec, tx, 0);
      addWallPlaque(grp, sp.x, sp.z + S * 0.5 + 0.045, {
        kind: 'scroll',
        y: 1.48,
        w: 0.92,
        h: 0.78,
      });
    }
  } else if (roomId === 'joe_center') {
    addClinicalWallDecor(grp, spec, { nurseX: 3, wallY: 0, doorXs: [10, 12] });
  } else if (roomId === 'indigo_lobby') {
    addClinicalWallDecor(grp, spec, { nurseX: 7, wallY: 4, doorXs: [12, 14] });
  } else if (roomId === 'joe_mart') {
    const rp = interiorTileToLocal(spec, 1, 5);
    addMartRegister(grp, rp.x, rp.z);
  } else if (roomId === 'bills_cottage') {
    addBillMainframeDecor(grp, spec);
  } else if (roomId === 'warden_house') {
    const wt = interiorTileToLocal(spec, 0, 2);
    const mapSheet = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.025, 0.50), getStdMat(0xfef3c7, { roughness: 0.85, flatShading: true }));
    mapSheet.position.set(wt.x, 0.735, wt.z);
    grp.add(mapSheet);
  } else if (roomId === 'cinnabar_lab') {
    const fp = interiorTileToLocal(spec, 3, 2);
    addWallPlaque(grp, fp.x, fp.z + S * 0.50, { kind: 'photo', y: 1.50, w: 0.92, h: 0.72 });
  } else if (roomId === 'cinnabar_lab_trade_room') {
    for (const tx of [3, 5]) {
      const n = interiorTileToLocal(spec, tx, 2.55);
      const s = interiorTileToLocal(spec, tx, 4.45);
      addTuckedDiningChair(grp, n.x, n.z, 0, 0x475569, 0x0284c7);
      addTuckedDiningChair(grp, s.x, s.z, Math.PI, 0x475569, 0x0284c7);
    }
  } else if (roomId === 'cinnabar_lab_metronome_room') {
    const ap = interiorTileToLocal(spec, 2, 1);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.9, 10), getEmissiveMat(0xf59e0b, 0xd97706, 0.52, { roughness: 0.3, flatShading: true }));
    pipe.position.set(ap.x, 0.98, ap.z + S * 0.54);
    grp.add(pipe);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), getStdMat(0x475569, { roughness: 0.5, metalness: 0.35 }));
    collar.position.set(ap.x, 0.12, ap.z + S * 0.54);
    grp.add(collar);
  } else if (roomId === 'celadon_mansion') {
    const t1 = interiorTileToLocal(spec, 2, 3);
    addDiningTableDressing(grp, t1.x, t1.z, 'fuji', true);
    for (const tx of [1, 3]) {
      const c = interiorTileToLocal(spec, tx, 3.55);
      addTuckedDiningChair(grp, c.x, c.z, Math.PI, 0x78350f, 0x15803d);
    }
  } else if (roomId === 'celadon_mansion_2f') {
    for (const tx of [1, 3]) {
      const c = interiorTileToLocal(spec, tx, 3.55);
      addTuckedDiningChair(grp, c.x, c.z, Math.PI, 0x78350f, 0x166534);
    }
    const p = interiorTileToLocal(spec, 2, 2.5);
    const draft = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.52), getStdMat(0xfefce8, { roughness: 0.85, flatShading: true }));
    draft.position.set(p.x, 0.735, p.z);
    grp.add(draft);
  } else if (roomId === 'celadon_mansion_3f') {
    for (const [tx, ty] of [[0, 3], [3, 3], [0, 6]]) {
      const dp = interiorTileToLocal(spec, tx, ty);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.42), getStdMat(0xfef9ee, { roughness: 0.85, flatShading: true }));
      sheet.position.set(dp.x, 0.84, dp.z);
      grp.add(sheet);
    }
  } else if (roomId === 'celadon_dept_3f') {
    const boxColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308];
    [[3, 4], [6, 4], [3, 6], [6, 6]].forEach(([tx, ty], i) => {
      const gp = interiorTileToLocal(spec, tx, ty);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.34), getStdMat(boxColors[i], { roughness: 0.65, flatShading: true }));
      box.position.set(gp.x, 0.86, gp.z);
      grp.add(box);
    });
  } else if (roomId === 'celadon_dept_roof') {
    const u1 = interiorTileToLocal(spec, 3.5, 2.5);
    const u2 = interiorTileToLocal(spec, 6.5, 4.5);
    addPatioUmbrella(grp, u1.x, u1.z, 0x0284c7);
    addPatioUmbrella(grp, u2.x, u2.z, 0xe11d48);
  }

  // Batched InstancedMesh Layers
  buildInstancedLayer(grp, sharedGeo('tileFloor', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)), mats.floor, floorXforms, floorColors);
  buildInstancedLayer(grp, sharedGeo('tilePath', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)), mats.path, pathXforms);
  buildInstancedLayer(grp, sharedGeo('wallEdge', () => new THREE.BoxGeometry(S * 1.002, 2.47, S * 1.002)), wallMats.wall, wallEdgeXforms, null, { castShadow: true });
  buildInstancedLayer(grp, sharedGeo('wallBase', () => new THREE.BoxGeometry(S * 1.022, 0.20, S * 1.022)), wallMats.baseboard, wallBaseboardXforms);
  buildInstancedLayer(grp, sharedGeo('wallWain', () => new THREE.BoxGeometry(S * 1.018, 0.08, S * 1.018)), wallMats.wainscot, wallWainscotXforms);
  buildInstancedLayer(grp, sharedGeo('wallCornice', () => new THREE.BoxGeometry(S * 1.036, 0.12, S * 1.036)), wallMats.cornice, wallCorniceXforms, null, { castShadow: true });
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
      tileIds: INTERIOR_TILES,
      wallHeight: 2.47,
      topY: 2.04,
      wallTopY: 0.82 + 2.48 * 0.5 + 0.012,
      doorAsPortal: false,
    });
  }

  buildInstancedLayer(grp, sharedGeo('waterTile', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)), mats.water, waterXforms);
  buildInstancedLayer(grp, sharedGeo('waterCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)), mats.waterCurb, waterCurbXforms);

  buildInstancedLayer(grp, sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)), getStdMat(0x451a03, { roughness: 0.9, flatShading: true }), ledgeBodyXforms, null, { castShadow: true });
  buildInstancedLayer(grp, sharedGeo('ledgeLip', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)), getStdMat(0x92400e, { roughness: 0.84, flatShading: true }), ledgeLipXforms, null, { castShadow: true });

  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.05, flatShading: true, vertexColors: true });
  buildInstancedLayer(grp, getCounterGeo(pal), vColMat, counterXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getTableGeo(pal), vColMat, tableXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal, spec.tileset === 'MART' || spec.tileset === 'LOBBY', false), vColMat, shelfXforms, null, { castShadow: true });
  buildInstancedLayer(grp, getShelfGeo(pal, false, true), vColMat, lowShelfXforms, null, { castShadow: true });

  if (propPrimaryXforms.length || propSecondaryXforms.length) {
    const pInfo = getIndoorPropGeometries(style);
    const primaryLayer = buildInstancedLayer(grp, pInfo.primaryGeo, vColMat, propPrimaryXforms, null, { castShadow: true });
    buildInstancedLayer(grp, pInfo.secondaryGeo, vColMat, propSecondaryXforms, null, { castShadow: true });
    let emissiveLayer = null;
    if (propEmissiveXforms.length && pInfo.emissiveGeo) {
      emissiveLayer = buildInstancedLayer(
        grp,
        pInfo.emissiveGeo,
        getEmissiveMat(pInfo.emissiveColor, pInfo.emissiveColor, 0.42, { roughness: 0.25, flatShading: true }),
        propEmissiveXforms,
        null,
        { receiveShadow: false }
      );
    }
    // Workstation consoles -> real pc_terminal.glb (procedural console stays as the load-failure fallback)
    if (pInfo.kind === 'terminal' && propPrimaryXforms.length) {
      const pcPlacements = propPrimaryXforms.map((t) => ({ x: t.x, z: t.z, yaw: t.ry || 0 }));
      deferredHero.push((room) =>
        placeGlbInstances(interiors, room, grp, HERO_URLS.pcTerminal, pcPlacements, {
          h: 1.3,
          hide: [primaryLayer, emissiveLayer],
        })
      );
    }
  }

  // Fuchsia Gym subtle glass/chalk floor boundary seam for INVISIBLE_WALL
  if (invisWallXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('invisWallSeam', () => {
        const rim = new THREE.BoxGeometry(S * 0.94, 0.024, S * 0.94);
        const stud = new THREE.BoxGeometry(0.10, 0.04, 0.10);
        const merged = mergePartGeometries([
          { geo: rim, pos: [0, 0, 0], color: 0xcbd5e1 },
          { geo: stud, pos: [-0.42, 0.01, -0.42], color: 0xa855f7 },
          { geo: stud, pos: [0.42, 0.01, 0.42], color: 0xa855f7 },
        ]);
        rim.dispose();
        stud.dispose();
        return merged;
      }),
      getStdMat(0xffffff, { roughness: 0.55, transparent: true, opacity: 0.34, flatShading: true, vertexColors: true }),
      invisWallXforms,
      null,
      { receiveShadow: false }
    );
  }

  // Vermilion Gym trash cans
  if (trashCanXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('trashCanMesh', () => {
        const body = new THREE.CylinderGeometry(0.28, 0.24, 0.64, 10);
        const lid = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 10);
        const knob = new THREE.BoxGeometry(0.14, 0.06, 0.08);
        const merged = mergePartGeometries([
          { geo: body, pos: [0, 0.32, 0], color: 0x64748b },
          { geo: lid, pos: [0, 0.68, 0], color: 0x94a3b8 },
          { geo: knob, pos: [0, 0.75, 0], color: 0x475569 },
        ]);
        body.dispose();
        lid.dispose();
        knob.dispose();
        return merged;
      }),
      getStdMat(0xffffff, { roughness: 0.58, metalness: 0.28, flatShading: true, vertexColors: true }),
      trashCanXforms,
      null,
      { castShadow: true }
    );
  }

  if (doorMatXforms.length) {
    const doorMatGeo = sharedGeo(`doorMatBordered_${pal.exitMat}_${pal.accent}`, () => {
      const border = new THREE.BoxGeometry(S * 0.90, 0.024, S * 0.90);
      const inner = new THREE.BoxGeometry(S * 0.72, 0.028, S * 0.72);
      const merged = mergePartGeometries([
        { geo: border, pos: [0, 0, 0], color: pal.accent },
        { geo: inner, pos: [0, 0.002, 0], color: pal.exitMat },
      ]);
      border.dispose();
      inner.dispose();
      return merged;
    });
    buildInstancedLayer(grp, doorMatGeo, vColMat, doorMatXforms);
  }
  if (vestibuleXforms.length) {
    const vestColor = new THREE.Color(pal.floorA).multiplyScalar(0.92).getHex();
    buildInstancedLayer(
      grp,
      sharedGeo('vestibuleTrim', () => new THREE.BoxGeometry(S * 0.92, 0.008, S * 0.92)),
      getStdMat(vestColor, { roughness: 0.88, metalness: 0.02, flatShading: true }),
      vestibuleXforms
    );
  }

  // Heal pads
  if (healBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('healBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.04, 8)), getStdMat(0xe2e8f0, { roughness: 0.6, flatShading: true }), healBaseXforms);
    buildInstancedLayer(grp, sharedGeo('healGlow', () => new THREE.CylinderGeometry(S * 0.32, S * 0.32, 0.022, 8)), getEmissiveMat(0x10b981, 0x059669, 0.48, { roughness: 0.3, flatShading: true }), healGlowXforms);
  }

  // Saffron Gym Warp Pads
  if (warpBaseXforms.length) {
    const warpBaseLayer = buildInstancedLayer(grp, sharedGeo('warpBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.05, 8)), getStdMat(0x1e293b, { roughness: 0.55, metalness: 0.3, flatShading: true }), warpBaseXforms);
    const warpRingLayer = buildInstancedLayer(grp, sharedGeo('warpGlow', () => new THREE.CylinderGeometry(S * 0.33, S * 0.35, 0.026, 8)), getEmissiveMat(0xc084fc, 0x9333ea, 0.52, { roughness: 0.26, flatShading: true }), warpRingXforms);
    const warpPlacements = warpBaseXforms.map((t) => ({ x: t.x, z: t.z, yaw: 0 }));
    deferredHero.push((room) =>
      placeGlbInstances(interiors, room, grp, HERO_URLS.warpPad, warpPlacements, {
        h: 0.13,
        hide: [warpBaseLayer, warpRingLayer],
      })
    );
  }

  // Viridian Gym Spin & Stop Tiles (pre-rotated ConeGeometry once in sharedGeo!)
  if (stopBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('stopBase', () => new THREE.BoxGeometry(S * 0.90, 0.042, S * 0.90)), getStdMat(0x334155, { roughness: 0.62, metalness: 0.22, flatShading: true }), stopBaseXforms);
    buildInstancedLayer(grp, sharedGeo('stopCore', () => new THREE.CylinderGeometry(S * 0.30, S * 0.32, 0.024, 8)), getEmissiveMat(0xeab308, 0xca8a04, 0.36, { roughness: 0.35, flatShading: true }), stopCoreXforms);
  }
  if (spinBaseXforms.length) {
    buildInstancedLayer(grp, sharedGeo('spinBase', () => new THREE.BoxGeometry(S * 0.92, 0.04, S * 0.92)), getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.25, flatShading: true }), spinBaseXforms);
    buildInstancedLayer(
      grp,
      sharedGeo('spinArrow', () => {
        const g = new THREE.ConeGeometry(0.32, 0.58, 3);
        g.rotateX(Math.PI * 0.5);
        return g;
      }),
      getEmissiveMat(0x38bdf8, 0x0284c7, 0.5, { roughness: 0.28, flatShading: true }),
      spinArrowXforms
    );
  }

  // Build warps (wiring teleporters, rocket_poster, badge gates, E4 gates)
  const teleportByWarpIdx = new Map();
  for (const tp of spec.teleports || []) {
    teleportByWarpIdx.set(tp.fromWarpIdx, tp);
  }

  const e4NorthWarpGate = {
    indigo_league: { target: 'brunos_room', boss: 'e4_lorelei' },
    brunos_room: { target: 'agathas_room', boss: 'e4_bruno' },
    agathas_room: { target: 'lances_room', boss: 'e4_agatha' },
    lances_room: { target: 'champions_room', boss: 'e4_lance' },
    champions_room: { target: 'hall_of_fame', boss: 'champion_rival' },
  }[roomId];

  const warps = (spec.warps || []).map((w) => {
    const pt = interiorTileToLocal(spec, w.x, w.y);
    if (w.kind === 'pad') {
      const tp = teleportByWarpIdx.get(w.idx);
      const dest = tp ? interiorTileToLocal(spec, tp.destX, tp.destY) : pt;
      return {
        idx: w.idx,
        x: pt.x,
        z: pt.z,
        tx: w.x,
        ty: w.y,
        radius: 0.48,
        kind: 'pad',
        teleporterTo: { x: dest.x, z: dest.z, yaw: Math.PI },
      };
    }

    // Route multi-entrance interior exits to their exact matching overworld doorId
    let exitToOverworld = w.exitToOverworld;
    if (w.kind === 'exit') {
      if (roomId === 'pewter_museum' && (w.idx === 2 || w.idx === 3)) {
        exitToOverworld = 'pewter_museum_east';
      } else if (roomId === 'celadon_mansion' && w.idx === 2) {
        exitToOverworld = 'celadon_mansion_back';
      } else if (roomId === 'celadon_dept' && (w.idx === 2 || w.idx === 3)) {
        exitToOverworld = 'celadon_dept_east';
      }
    }

    const warpObj = {
      idx: w.idx,
      x: pt.x,
      z: pt.z,
      tx: w.x,
      ty: w.y,
      radius: w.kind === 'exit' ? 0.58 : 0.48,
      kind: w.kind,
      exitToOverworld,
      warpTo: w.warpTo,
      spawnKey: w.spawnKey,
      isElevatorTrigger: Boolean(w.isElevatorTrigger),
    };

    if (roomId === 'joe_corner' && w.warpTo === 'rocket_hideout') {
      warpObj.checkActive = () => interiors.isRocketPosterOpened();
    }
    if (roomId === 'indigo_lobby' && w.warpTo === 'indigo_league') {
      warpObj.requiresBadges = 8;
    }
    if (e4NorthWarpGate && w.warpTo === e4NorthWarpGate.target) {
      warpObj.checkActive = () => interiors.state.defeatedTrainers.has(e4NorthWarpGate.boss);
    }
    return warpObj;
  });

  // Build spawns (+ doorId aliases for multi-entrance overworld doors)
  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = interiorTileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }
  if (roomId === 'pewter_museum' && spawns.warp_2) spawns.pewter_museum_east = { ...spawns.warp_2 };
  if (roomId === 'celadon_mansion' && spawns.warp_2) spawns.celadon_mansion_back = { ...spawns.warp_2 };
  if (roomId === 'celadon_dept' && spawns.warp_2) spawns.celadon_dept_east = { ...spawns.warp_2 };

  // Non-tileGrid solid colliders (COUNTER, TABLE, SHELF, INVISIBLE_WALL boxes + TRASH_CAN circles)
  // Avoids duplicate box colliders on WALL / VOID / PROP / WATER tiles already checked by tileGrid!
  const boxes = [];
  for (const key of boxColliderTiles) {
    const [txs, tys] = key.split(',');
    const p = interiorTileToLocal(spec, Number(txs), Number(tys));
    boxes.push({ x: p.x, z: p.z, hw: S * 0.5, hd: S * 0.5 });
  }
  const circles = [];
  for (const [tx, ty] of trashCans) {
    const p = interiorTileToLocal(spec, tx, ty);
    circles.push({ x: p.x, z: p.z, radius: 0.36 });
  }

  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: false,
    isDarkCave: false,
    group: grp,
    boxes,
    circles,
    entities: [],
    warps,
    spinTiles: [],
    stopTiles: [],
    spawns,
    _pendingModels: [],
    _dynamicObjects: dynObjs,
    tileGrid: {
      w: spec.w,
      h: spec.h,
      tileSize: S,
      tiles,
      halfW,
      halfD,
      tileset: spec.tileset,
      hasWildGrassOnly: false,
      complex: spec.complex,
    },
  };

  interiors.rooms.set(roomId, room);
  populateExactInteriorEntities(interiors, room, spec, tiles, style, {
    gymStatues,
    trashCans,
    cutBushes,
    gateATiles,
  });

  // Purpose-built hero prop GLBs (museum exhibits, slot machines, PCs, vending machines, bikes, ...)
  placeHeroLayout(interiors, room, spec, interiorTileToLocal, heroLayout, {
    facingYaw: (tx, ty) => getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0),
  });
  for (const run of deferredHero) run(room);

  return room;
}
