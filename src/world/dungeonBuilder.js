import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  mergePartGeometries,
  getDungeonStyle,
  JOE_GRAVESTONE_EPITAPHS,
} from './dungeonStyles.js';
import { DUNGEON_TILES, decodeDungeonTiles } from '../data/pokeredDungeonData.js';
import { getWallThemeConfig, getWallSurfaceMaterial } from './wallTextures.js';
import {
  HERO_URLS,
  buildOverworldStyleGrassPlacements,
  placeGlbInstances,
} from './interiorHeroProps.js';
import { getTintedCavernMats } from './dungeonBiomeProps.js';
import {
  MANSION_SWITCH_TILES,
  CUTAWAY_SOUTH_ROOMS,
  S,
  tileToLocal,
  tileAt,
  isWalkableBase,
  sharedGeo,
  buildInstancedLayer,
  pickOpenAdjacentYaw,
} from './dungeonBuilder/tileUtils.js';
import { buildPortalArchway } from './dungeonBuilder/meshes.js';
import { populateCanonicalDungeonEntities } from './dungeonBuilder/entities.js';
import { collectDungeonTileLayers } from './dungeonBuilder/tileLayers.js';
import {
  buildDungeonBaseLayers,
  buildSsAnneBowDeck,
  buildDungeonFeatureLayers,
} from './dungeonBuilder/layerMeshes.js';
import { buildCardDoorsAndFlair } from './dungeonBuilder/roomDressing.js';
export { DUNGEON_TILE_SIZE, tileToLocal, localToTile } from './dungeonBuilder/tileUtils.js';

export function buildExactPokeredDungeon(interiors, roomId, idx, spec) {
  const offsetX = idx * interiors._roomSpacingX;
  const halfW = (spec.w * S) * 0.5;
  const halfD = (spec.h * S) * 0.5;
  const style = getDungeonStyle(spec, roomId);
  const { pal } = style;
  const mats = style.tileset === 'CAVERN' ? getTintedCavernMats(style) : style.mats;
  const tiles = decodeDungeonTiles(roomId);

  const isElevatorRoom = roomId === 'rocket_hideout_elevator' || roomId === 'silph_co_elevator';
  const isSsAnneBow = roomId === 'ss_anne_bow';
  const mansionSwitchTiles = MANSION_SWITCH_TILES[roomId] || null;
  const isCutawaySouthRoom =
    CUTAWAY_SOUTH_ROOMS.has(roomId) || /^ss_anne_.*_rooms$/.test(roomId);

  // Architectural wall theme (procedural textured walls + wall-detail fixtures).
  // Cavern cliffs / ice spires and Forest trees are left untouched.
  const baseWallTheme = getWallThemeConfig(roomId, spec.tileset, spec.complex);
  const wallTheme = isSsAnneBow
    ? {
        ...baseWallTheme,
        textureStyle: 'steel_panels',
        wallColor: 0xf8fafc,
        wallDeepColor: 0xf1f5f9,
        baseboardColor: 0x5b321b,
        wainscotColor: 0xdc2626,
        corniceColor: 0x6b3c22,
      }
    : baseWallTheme;
  const wallTextured = !wallTheme.skip && spec.tileset !== 'FOREST' && spec.tileset !== 'CAVERN' && roomId !== 'vermilion_dock';
  const wallMats = wallTextured
    ? {
        wall: getWallSurfaceMaterial(wallTheme.textureStyle, wallTheme.wallColor, { repeat: [1, 2] }),
        wallDeep: getStdMat(wallTheme.wallDeepColor, { roughness: isSsAnneBow ? 0.72 : 0.94, metalness: isSsAnneBow ? 0.04 : 0.02, flatShading: true }),
        wallTopCap: getStdMat(isSsAnneBow ? 0xf8fafc : wallTheme.wallDeepColor, { roughness: isSsAnneBow ? 0.62 : 0.94, metalness: isSsAnneBow ? 0.05 : 0.02, flatShading: true }),
        baseboard: getStdMat(wallTheme.baseboardColor, { roughness: 0.78, metalness: 0.06, flatShading: true }),
        wainscot: getStdMat(wallTheme.wainscotColor, { roughness: isSsAnneBow ? 0.56 : 0.8, metalness: isSsAnneBow ? 0.08 : 0.04, flatShading: true }),
        cornice: getStdMat(wallTheme.corniceColor, { roughness: isSsAnneBow ? 0.64 : 0.76, metalness: 0.08, flatShading: true }),
      }
    : mats;

  const grp = new THREE.Group();
  grp.name = `Room_${roomId}`;
  grp.position.set(offsetX, interiors._stageY, 0);
  grp.visible = false;
  interiors.group.add(grp);

  // Under-floor bedrock apron positioned at y=-0.57 (top at y=-0.42)
  // so recessed STAIR_DOWN and HOLE shafts drop cleanly below y=0 without burying steps!
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(spec.w * S + 4, 0.3, spec.h * S + 4),
    getStdMat(isSsAnneBow ? 0x1d8fd4 : pal.skirt, { roughness: isSsAnneBow ? 0.35 : 0.95, metalness: isSsAnneBow ? 0.12 : 0.02, flatShading: true })
  );
  skirt.position.set(0, -0.57, 0);
  skirt.receiveShadow = false;
  grp.add(skirt);

  // Map warp lookup for doorway/whirlpool/water-stair visual coverage
  const warpByCoord = new Map();
  const warpCoordSet = new Set();
  const waterStairCoordSet = new Set();
  for (const w of spec.warps || []) {
    const key = `${w.x},${w.y}`;
    warpByCoord.set(key, w);
    warpCoordSet.add(key);
    if (tileAt(tiles, spec.w, spec.h, w.x, w.y) === DUNGEON_TILES.WATER && w.kind === 'stairs') {
      waterStairCoordSet.add(key);
    }
  }

  const isRoyalCarpetTile = (cx, cy) =>
    !isElevatorRoom &&
    tileAt(tiles, spec.w, spec.h, cx, cy) === DUNGEON_TILES.DOOR &&
    !warpCoordSet.has(`${cx},${cy}`);

  // Batch instance transforms
  const floorXforms = [];
  const floorColors = [];
  const pathXforms = [];
  const pathCurbXforms = [];

  // Wall layers
  const wallEdgeXforms = [];
  const wallBaseboardXforms = [];
  const wallWainscotXforms = [];
  const wallCorniceXforms = [];
  const wallDeepXforms = [];
  const wallTopCapXforms = [];
  const southCutawayXforms = [];
  const southCutawayMask = new Set();
  const northWallBackMask = new Set();
  const mansionSwitchMask = new Set();
  const cavernPlinthXforms = [];
  const cavernSpireXforms = [];
  const cavernAccentXforms = [];
  const forestBedXforms = [];
  const treeTrunkXforms = [];
  const treePineXforms = [];
  const treeOakXforms = [];

  // Feature layers
  const grassPadXforms = [];
  const grassTuftXforms = [];
  const waterXforms = [];
  const waterCurbXforms = [];
  const propPrimaryXforms = [];
  const propSecondaryXforms = [];
  const propTertiaryXforms = [];
  const propCabinetXforms = [];
  const propDividerXforms = [];
  const silphPanelXforms = [];
  const propEmissiveXforms = [];
  const holeShaftXforms = [];
  const holeRimXforms = [];
  const ledgeLipXforms = [];
  const ledgeBodyXforms = [];
  const doorMatXforms = [];
  const carpetXforms = [];
  const carpetTrimXforms = [];
  const elevatorTrimXforms = [];
  const bowGunwaleXforms = [];
  const bowRailXforms = [];
  const bowBollardXforms = [];
  const healBaseXforms = [];
  const healGlowXforms = [];
  const warpBaseXforms = [];
  const warpRingXforms = [];
  const stopBaseXforms = [];
  const stopCoreXforms = [];
  const spinBaseXforms = [];
  const spinArrowXforms = [];

  const portalTiles = [];
  const emissivePropCoords = new Set();
  // Landmark hero GLB buckets (one InstancedMesh set per model, no matter how many tiles use it)
  const heroBuckets = new Map();
  const pushHero = (url, h, placement) => {
    const key = `${url}|${h}`;
    if (!heroBuckets.has(key)) heroBuckets.set(key, { url, h, placements: [] });
    heroBuckets.get(key).placements.push(placement);
  };

  const isForest = spec.tileset === 'FOREST';
  const isCavern = spec.tileset === 'CAVERN';
  const isTechFacility =
    (spec.tileset === 'FACILITY' || spec.tileset === 'LOBBY' || spec.tileset === 'INTERIOR') &&
    (spec.complex === 'silph_co' || spec.complex === 'rocket_hideout' || spec.complex === 'power_plant');

  const cardinalDirs = [
    [0, -1, 0],
    [0, 1, Math.PI],
    [-1, 0, -Math.PI * 0.5],
    [1, 0, Math.PI * 0.5],
  ];

  const isSouthCutawayWall = (tx, ty) => {
    if (!isCutawaySouthRoom || ty < spec.h - 2) return false;
    if (tileAt(tiles, spec.w, spec.h, tx, ty) !== DUNGEON_TILES.WALL) return false;
    const n1 = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
    if (isWalkableBase(n1)) return true;
    if (ty === spec.h - 1 && n1 === DUNGEON_TILES.WALL) {
      const n2 = tileAt(tiles, spec.w, spec.h, tx, ty - 2);
      if (isWalkableBase(n2)) return true;
    }
    return false;
  };

  collectDungeonTileLayers({
    roomId, spec, style, pal, tiles, isElevatorRoom, isSsAnneBow, mansionSwitchTiles, grp,
    warpByCoord, warpCoordSet, waterStairCoordSet, isRoyalCarpetTile, floorXforms, floorColors,
    pathXforms, pathCurbXforms, wallEdgeXforms, wallBaseboardXforms, wallWainscotXforms,
    wallCorniceXforms, wallDeepXforms, wallTopCapXforms, southCutawayXforms, southCutawayMask,
    northWallBackMask, mansionSwitchMask, cavernPlinthXforms, cavernSpireXforms, cavernAccentXforms, forestBedXforms,
    treeTrunkXforms, treePineXforms, treeOakXforms, grassPadXforms, grassTuftXforms, waterXforms,
    waterCurbXforms, propPrimaryXforms, propSecondaryXforms, propTertiaryXforms, propCabinetXforms,
    propDividerXforms, silphPanelXforms, propEmissiveXforms, holeShaftXforms, holeRimXforms,
    ledgeLipXforms, ledgeBodyXforms, doorMatXforms, carpetXforms, carpetTrimXforms,
    elevatorTrimXforms, bowGunwaleXforms, bowRailXforms, bowBollardXforms, healBaseXforms,
    healGlowXforms, warpBaseXforms, warpRingXforms, stopBaseXforms, stopCoreXforms, spinBaseXforms,
    spinArrowXforms, portalTiles, emissivePropCoords, pushHero, isForest, isCavern, isTechFacility,
    cardinalDirs, isSouthCutawayWall,
  });

  // Group contiguous portal tiles sharing the same facing into clean framed archways
  const portalUsed = new Set();
  for (const pt of portalTiles) {
    const key = `${pt.tx},${pt.ty}`;
    if (portalUsed.has(key)) continue;
    portalUsed.add(key);

    let minX = pt.tx;
    let maxX = pt.tx;
    let minY = pt.ty;
    let maxY = pt.ty;
    const isElev = pt.isElevator;
    const isCabin = Boolean(pt.isCabinDoor);

    if (pt.dx === 0) {
      // Horizontal span along X
      let cur = pt.tx - 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${cur},${pt.ty}`);
        minX = cur;
        cur--;
      }
      cur = pt.tx + 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.ty === pt.ty && o.tx === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${cur},${pt.ty}`);
        maxX = cur;
        cur++;
      }
    } else {
      // Vertical span along Y
      let cur = pt.ty - 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${pt.tx},${cur}`);
        minY = cur;
        cur--;
      }
      cur = pt.ty + 1;
      while (portalTiles.some((o) => !portalUsed.has(`${o.tx},${o.ty}`) && o.tx === pt.tx && o.ty === cur && o.dx === pt.dx && o.dy === pt.dy && Boolean(o.isCabinDoor) === isCabin)) {
        portalUsed.add(`${pt.tx},${cur}`);
        maxY = cur;
        cur++;
      }
    }

    buildPortalArchway(grp, spec, style, roomId, {
      minX,
      maxX,
      minY,
      maxY,
      dx: pt.dx,
      dy: pt.dy,
      isElevator: isElev,
      isCabinDoor: isCabin,
    });
  }

  buildDungeonBaseLayers({
    roomId, spec, halfW, halfD, style, pal, mats, tiles, isSsAnneBow, wallTheme, wallTextured,
    wallMats, grp, floorXforms, floorColors, pathXforms, pathCurbXforms, wallEdgeXforms,
    wallBaseboardXforms, wallWainscotXforms, wallCorniceXforms, wallDeepXforms, wallTopCapXforms,
    southCutawayXforms, southCutawayMask, northWallBackMask, mansionSwitchMask, cavernPlinthXforms, cavernSpireXforms,
    cavernAccentXforms, forestBedXforms, treeTrunkXforms, treePineXforms, treeOakXforms, isForest,
    isCavern,
  });

  buildSsAnneBowDeck({
    spec, isSsAnneBow, grp, bowGunwaleXforms, bowRailXforms, bowBollardXforms,
  });
  const { grassTuftFallback } = buildDungeonFeatureLayers({
    spec, style, pal, mats, grp, grassPadXforms, grassTuftXforms, waterXforms, waterCurbXforms,
    propPrimaryXforms, propSecondaryXforms, propTertiaryXforms, propCabinetXforms,
    propDividerXforms, silphPanelXforms, propEmissiveXforms, holeShaftXforms, holeRimXforms,
    ledgeLipXforms, ledgeBodyXforms, doorMatXforms, carpetXforms, carpetTrimXforms,
    elevatorTrimXforms, healBaseXforms, healGlowXforms, warpBaseXforms, warpRingXforms,
    stopBaseXforms, stopCoreXforms, spinBaseXforms, spinArrowXforms,
  }) || {};

  // Dynamic Pokemon Mansion Switch Gates (GATE_A / GATE_B)
  const gateCoordsA = [];
  const gateCoordsB = [];
  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      if (t === DUNGEON_TILES.GATE_A) gateCoordsA.push([tx, ty]);
      else if (t === DUNGEON_TILES.GATE_B) gateCoordsB.push([tx, ty]);
    }
  }
  const addDynamicGateGroup = (coords, frameHex, barHex, showWhenActive) => {
    if (!coords.length) return;
    const g = new THREE.Group();
    const frameXforms = coords.map(([tx, ty]) => {
      const p = tileToLocal(spec, tx, ty);
      return { x: p.x, y: 0, z: p.z };
    });
    const gateFrameGeo = sharedGeo('mansionGateFrame', () => {
      const post = new THREE.BoxGeometry(0.16, 1.9, 0.16);
      const top = new THREE.BoxGeometry(S * 0.96, 0.16, 0.22);
      const bot = new THREE.BoxGeometry(S * 0.96, 0.14, 0.22);
      const merged = mergePartGeometries([
        { geo: post, pos: [-S * 0.40, 0.95, 0] },
        { geo: post, pos: [S * 0.40, 0.95, 0] },
        { geo: top, pos: [0, 1.82, 0] },
        { geo: bot, pos: [0, 0.07, 0] },
      ]);
      post.dispose();
      top.dispose();
      bot.dispose();
      return merged;
    });
    const gateBarsGeo = sharedGeo('mansionGateBars', () => {
      const bar = new THREE.BoxGeometry(S * 0.72, 0.10, 0.10);
      const merged = mergePartGeometries([
        { geo: bar, pos: [0, 0.52, 0] },
        { geo: bar, pos: [0, 0.96, 0] },
        { geo: bar, pos: [0, 1.40, 0] },
      ]);
      bar.dispose();
      return merged;
    });
    buildInstancedLayer(
      g,
      gateFrameGeo,
      getStdMat(frameHex, { roughness: 0.48, metalness: 0.35, flatShading: true }),
      frameXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
    buildInstancedLayer(
      g,
      gateBarsGeo,
      getEmissiveMat(barHex, barHex, 0.65, { roughness: 0.25, flatShading: true }),
      frameXforms,
      null,
      { castShadow: false, receiveShadow: false }
    );
    grp.add(g);
    const isVis = () => (showWhenActive ? Boolean(interiors._mansionSwitchState) : !interiors._mansionSwitchState);
    g.visible = isVis();
    interiors._dynamicSyncCallbacks.push(() => {
      g.visible = isVis();
    });
    return g;
  };

  const dynObjs = [];
  const gA = addDynamicGateGroup(gateCoordsA, 0x334155, 0xef4444, false);
  const gB = addDynamicGateGroup(gateCoordsB, 0x334155, 0x3b82f6, true);
  if (gA) dynObjs.push(gA);
  if (gB) dynObjs.push(gB);

  // Convert spawns & warps
  const spawns = {};
  for (const [key, sp] of Object.entries(spec.spawns || {})) {
    const pt = tileToLocal(spec, sp.x, sp.y);
    spawns[key] = {
      x: pt.x,
      z: pt.z,
      yaw: pickOpenAdjacentYaw(tiles, spec.w, spec.h, sp.x, sp.y, Math.PI),
    };
  }

  const warps = (spec.warps || []).map((w) => {
    const pt = tileToLocal(spec, w.x, w.y);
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

  const room = {
    id: roomId,
    index: idx,
    offsetX,
    labelTemplate: spec.title || roomId.toUpperCase(),
    halfW,
    halfD,
    theme: { name: spec.tileset },
    isDungeon: true,
    isDarkCave: Boolean(spec.isDarkCave),
    group: grp,
    boxes: [],
    circles: [],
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
      hasWildGrassOnly: Boolean(spec.hasWildGrassOnly),
      complex: spec.complex,
    },
  };

  buildCardDoorsAndFlair({
    interiors, roomId, spec, tiles, isElevatorRoom, grp, heroBuckets, dynObjs, room,
  });

  interiors.rooms.set(roomId, room);
  // Match overworld tall grass using sculpted tall_grass.glb (procedural tufts stay as fallback until loaded)
  if (grassTuftXforms.length) {
    placeGlbInstances(
      interiors,
      room,
      grp,
      HERO_URLS.tallGrass,
      buildOverworldStyleGrassPlacements(grassTuftXforms, S),
      {
        h: 0.72,
        castShadow: false,
        fallbackColor: 0x16a34a,
        hide: grassTuftFallback ? [grassTuftFallback] : [],
      }
    );
  }
  populateCanonicalDungeonEntities(interiors, room, spec);
  // Landmark hero GLBs: each model loads once and is instanced across every tile that uses it
  for (const [bKey, b] of heroBuckets.entries()) {
    let placements = b.placements;
    if (b.avoid) {
      const blockers = [...room.entities, ...room.warps];
      placements = placements.filter((pl) => !blockers.some((e) => Math.hypot((e.x ?? 1e9) - pl.x, (e.z ?? 1e9) - pl.z) < 1.9));
      for (const pl of placements) room.circles.push({ x: pl.x, z: pl.z, radius: 0.42 });
    }
    placeGlbInstances(interiors, room, grp, b.url, placements, { h: b.h });
    // Add witty readable Joe epitaphs to a few memorial gravestones in Copollamon Tower
    if (bKey === 'memorial' && placements.length) {
      const floorHash = [...roomId].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const count = Math.min(3, placements.length);
      for (let i = 0; i < count; i++) {
        const pl = placements[Math.floor((i * placements.length) / count)];
        const ep = JOE_GRAVESTONE_EPITAPHS[(floorHash + i) % JOE_GRAVESTONE_EPITAPHS.length];
        room.entities.push({
          id: `${roomId}_epitaph_${i}`,
          kind: 'npc',
          x: pl.x,
          z: pl.z,
          interactRadius: 1.85,
          label: `Read ${ep.name}`,
          npc: {
            id: `${roomId}_epitaph_${i}`,
            name: ep.name,
            dialogue: ep.dialogue,
          },
        });
      }
    }
  }
  return room;
}
