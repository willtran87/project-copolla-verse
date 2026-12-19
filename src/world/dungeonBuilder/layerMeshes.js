/**
 * dungeonBuilder submodule: instanced floor/wall/feature layer construction of buildExactPokeredDungeon.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  buildFacetedRockGeo,
  mergePartGeometries,
  getTallGrassTuftGeo,
  getPineCrownGeo,
  getOakCrownGeo,
  getCrystalClusterGeo,
} from '../dungeonStyles.js';
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';
import { decorateArchitecturalWalls } from '../wallDetailBuilder.js';
import {
  getBiomePropGeometries,
  getCavernWallSet,
  getCavernWallMat,
} from '../dungeonBiomeProps.js';
import { S, tileToLocal, sharedGeo, buildInstancedLayer } from './tileUtils.js';

/**
 * Instantiates the batched floor/path layers and the per-tileset wall layers (forest, cavern, architectural).
 * Extracted verbatim from buildExactPokeredDungeon(); `ctx` carries the room-build locals it reads.
 */
export function buildDungeonBaseLayers(ctx) {
  const {
    roomId, spec, halfW, halfD, style, pal, mats, tiles, isSsAnneBow, wallTheme, wallTextured,
    wallMats, grp, floorXforms, floorColors, pathXforms, pathCurbXforms, wallEdgeXforms,
    wallBaseboardXforms, wallWainscotXforms, wallCorniceXforms, wallDeepXforms, wallTopCapXforms,
    southCutawayXforms, southCutawayMask, northWallBackMask, mansionSwitchMask, cavernPlinthXforms, cavernSpireXforms,
    cavernAccentXforms, forestBedXforms, treeTrunkXforms, treePineXforms, treeOakXforms, isForest,
    isCavern,
  } = ctx;

  // Instantiate batched floor & path layers (zero 0.005 tile cracks!)
  buildInstancedLayer(
    grp,
    sharedGeo('tileFloorSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.42, S * 1.002)),
    mats.floor,
    floorXforms,
    floorColors
  );
  buildInstancedLayer(
    grp,
    sharedGeo('tilePathSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.424, S * 1.002)),
    mats.path,
    pathXforms
  );
  if (pathCurbXforms.length && mats.pathCurb) {
    buildInstancedLayer(
      grp,
      sharedGeo('pathCurbStrip', () => new THREE.BoxGeometry(S * 1.04, 0.014, 0.11)),
      mats.pathCurb,
      pathCurbXforms
    );
  }

  // Instantiate wall layers per tileset
  if (isForest) {
    if (forestBedXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('forestBedTile', () => new THREE.BoxGeometry(S * 1.004, 0.46, S * 1.004)),
        mats.forestBed,
        forestBedXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (treeTrunkXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('treeTrunk', () => new THREE.CylinderGeometry(0.18, 0.25, 0.90, 6)),
        getStdMat(pal.treeTrunk, { roughness: 0.88, flatShading: true }),
        treeTrunkXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (treePineXforms.length) {
      buildInstancedLayer(
        grp,
        getPineCrownGeo(),
        getStdMat(0xffffff, { roughness: 0.82, flatShading: true, vertexColors: true }),
        treePineXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (treeOakXforms.length) {
      buildInstancedLayer(
        grp,
        getOakCrownGeo(),
        getStdMat(0xffffff, { roughness: 0.84, flatShading: true, vertexColors: true }),
        treeOakXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
  } else if (isCavern) {
    const wallSet = getCavernWallSet(style);
    const biomeWallMat = getCavernWallMat();
    if (cavernPlinthXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('cavernPlinth', () => new THREE.BoxGeometry(S * 1.004, 0.50, S * 1.004)),
        getStdMat(wallSet.plinthColor, { roughness: 0.92, metalness: 0.02, flatShading: true }),
        cavernPlinthXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallEdgeXforms.length) {
      buildInstancedLayer(
        grp,
        wallSet.cliffGeo,
        biomeWallMat,
        wallEdgeXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (cavernSpireXforms.length) {
      buildInstancedLayer(
        grp,
        wallSet.spireGeo,
        biomeWallMat,
        cavernSpireXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (cavernAccentXforms.length) {
      const accentMat = pal.accentEmissive
        ? getEmissiveMat(pal.accent, pal.accentEmissive, 0.48, { roughness: 0.24, metalness: 0.12, flatShading: true })
        : getStdMat(pal.accent, { roughness: 0.8, metalness: 0.06, flatShading: true });
      const accentGeo =
        style.biomeFeature === 'frost_crystal' ||
        style.biomeFeature === 'amethyst_crystal' ||
        style.biomeFeature === 'moonstone_crystal'
          ? getCrystalClusterGeo()
          : sharedGeo('cavernOutcrop', () => buildFacetedRockGeo(0.16, 0.34, 0.56, 6, 1, 0.15, 0.05, 83));
      buildInstancedLayer(grp, accentGeo, accentMat, cavernAccentXforms, null, { castShadow: false, receiveShadow: false });
    }
    if (wallDeepXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallDeep_rock', () => new THREE.BoxGeometry(S * 1.005, 2.35, S * 1.005)),
        mats.wallDeep,
        wallDeepXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
  } else {
    // Paneled architectural walls with baseboards, wainscot trim strips & cornice caps
    if (wallEdgeXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallEdgePaneled', () => new THREE.BoxGeometry(S * 1.002, 2.57, S * 1.002)),
        wallMats.wall,
        wallEdgeXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (wallBaseboardXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallBaseboard', () => new THREE.BoxGeometry(S * 1.024, 0.22, S * 1.024)),
        wallMats.baseboard,
        wallBaseboardXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallWainscotXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallWainscot', () => new THREE.BoxGeometry(S * 1.020, 0.09, S * 1.020)),
        wallMats.wainscot,
        wallWainscotXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
      buildInstancedLayer(
        grp,
        sharedGeo('wallCorniceBevel', () => {
          const lower = new THREE.BoxGeometry(S * 1.028, 0.08, S * 1.028);
          const upper = new THREE.BoxGeometry(S * 1.048, 0.075, S * 1.048);
          const merged = mergePartGeometries([
            { geo: lower, pos: [0, -0.035, 0] },
            { geo: upper, pos: [0, 0.04, 0] },
          ]);
          lower.dispose();
          upper.dispose();
          return merged;
        }),
        wallMats.cornice,
        wallCorniceXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallDeepXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('wallDeep_arch', () => new THREE.BoxGeometry(S * 1.005, 2.58, S * 1.005)),
        wallMats.wallDeep,
        wallDeepXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
    if (wallTopCapXforms.length) {
      // Single uniform cut-section cap across ALL wallEdge & wallDeep tiles (zero patchy dark-vs-pale tops)
      buildInstancedLayer(
        grp,
        sharedGeo('wallTopCap_arch', () => new THREE.BoxGeometry(S * 1.008, 0.045, S * 1.008)),
        wallMats.wallTopCap || wallMats.wallDeep,
        wallTopCapXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
    if (southCutawayXforms.length) {
      // Low ~0.55m cutaway south-rim wainscot walls with clean bevel cap for compact dungeon rooms
      buildInstancedLayer(
        grp,
        sharedGeo('southCutawayBody', () => new THREE.BoxGeometry(S * 1.002, 0.90, S * 1.002)),
        wallMats.wall,
        southCutawayXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
      buildInstancedLayer(
        grp,
        sharedGeo('southCutawayCap', () => {
          const lower = new THREE.BoxGeometry(S * 1.028, 0.035, S * 1.028);
          const upper = new THREE.BoxGeometry(S * 1.046, 0.04, S * 1.046);
          const merged = mergePartGeometries([
            { geo: lower, pos: [0, 0.4675, 0] },
            { geo: upper, pos: [0, 0.505, 0] },
          ]);
          lower.dispose();
          upper.dispose();
          return merged;
        }),
        wallMats.cornice,
        southCutawayXforms,
        null,
        { castShadow: false, receiveShadow: true }
      );
    }
    if (wallTextured) {
      // Mask open-air bow gunwale & deck bollard tiles (tx < 14) and cutaway south-rim walls
      // so tall wall fixtures / portholes / pilasters never render on low rims or gunwales.
      let decorTiles = tiles;
      if (isSsAnneBow || southCutawayMask.size || northWallBackMask.size || mansionSwitchMask.size) {
        decorTiles = new Uint8Array(tiles);
        if (isSsAnneBow) {
          for (let ty = 0; ty < spec.h; ty++) {
            for (let tx = 0; tx < Math.min(14, spec.w); tx++) {
              const idx = ty * spec.w + tx;
              if (decorTiles[idx] === DUNGEON_TILES.WALL) {
                decorTiles[idx] = DUNGEON_TILES.FLOOR;
              }
            }
          }
        }
        for (const key of southCutawayMask) {
          const [cx, cy] = key.split(',').map(Number);
          decorTiles[cy * spec.w + cx] = DUNGEON_TILES.FLOOR;
        }
        for (const key of northWallBackMask) {
          const [cx, cy] = key.split(',').map(Number);
          decorTiles[cy * spec.w + cx] = DUNGEON_TILES.WALL;
        }
        for (const key of mansionSwitchMask) {
          const [cx, cy] = key.split(',').map(Number);
          decorTiles[cy * spec.w + cx] = DUNGEON_TILES.FLOOR;
        }
      }
      decorateArchitecturalWalls(grp, {
        roomId,
        spec,
        tiles: decorTiles,
        tileSize: S,
        halfW,
        halfD,
        theme: wallTheme,
        warps: spec.warps || [],
        bgEvents: spec.bgEvents || [],
        tileIds: DUNGEON_TILES,
        wallHeight: 2.57,
        topY: 2.09,
        wallTopY: 2.195,
        includeCutawayTops: false,
      });
    }
  }
}

/**
 * S.S. Anne bow: gunwale, rails, bollards and the aft upper-deck roof.
 * Extracted verbatim from buildExactPokeredDungeon(); `ctx` carries the room-build locals it reads.
 */
export function buildSsAnneBowDeck(ctx) {
  const {
    spec, isSsAnneBow, grp, bowGunwaleXforms, bowRailXforms, bowBollardXforms,
  } = ctx;

  if (bowGunwaleXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('ssAnneBowGunwale', () => new THREE.BoxGeometry(S * 1.004, 0.66, S * 1.004)),
      getStdMat(0xe2e8f0, { roughness: 0.72, metalness: 0.08, flatShading: true }),
      bowGunwaleXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
  }
  if (bowRailXforms.length) {
    const bowRailGeo = sharedGeo('ssAnneBowRailEdge_v2', () => {
      const cap = new THREE.BoxGeometry(S * 1.04, 0.09, 0.16);
      const topBar = new THREE.BoxGeometry(S * 1.04, 0.065, 0.09);
      const midBar = new THREE.BoxGeometry(S * 1.04, 0.04, 0.055);
      const post = new THREE.BoxGeometry(0.10, 0.36, 0.10);
      return mergePartGeometries([
        { geo: cap, pos: [0, 0.045, 0], color: 0x6b3c22 },
        { geo: post, pos: [-S * 0.44, 0.22, 0], color: 0xf8fafc },
        { geo: post, pos: [S * 0.44, 0.22, 0], color: 0xf8fafc },
        { geo: midBar, pos: [0, 0.24, 0], color: 0xf1f5f9 },
        { geo: topBar, pos: [0, 0.40, 0], color: 0xeab308 },
      ]);
    });
    buildInstancedLayer(
      grp,
      bowRailGeo,
      getStdMat(0xffffff, { roughness: 0.48, metalness: 0.25, flatShading: true, vertexColors: true }),
      bowRailXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }
  if (bowBollardXforms.length) {
    const bollardGeo = sharedGeo('ssAnneBowBollard', () => {
      const plinth = new THREE.BoxGeometry(0.76, 0.14, 0.76);
      const post = new THREE.CylinderGeometry(0.18, 0.22, 0.50, 6);
      const cap = new THREE.CylinderGeometry(0.24, 0.20, 0.10, 6);
      return mergePartGeometries([
        { geo: plinth, pos: [0, 0.07, 0], color: 0x334155 },
        { geo: post, pos: [0, 0.39, 0], color: 0x5b321b },
        { geo: cap, pos: [0, 0.67, 0], color: 0xeab308 },
      ]);
    });
    buildInstancedLayer(
      grp,
      bollardGeo,
      getStdMat(0xffffff, { roughness: 0.52, metalness: 0.24, flatShading: true, vertexColors: true }),
      bowBollardXforms,
      null,
      { castShadow: true, receiveShadow: true }
    );
  }
  // Crisp white upper boat deck roof over ss_anne_bow aft bulkhead (tx >= 14) matching moored S.S. Anne hull
  if (isSsAnneBow) {
    const aftCenter = tileToLocal(spec, 16.5, 6.5);
    const deckW = 6 * S;
    const deckD = spec.h * S;
    const baseY = 2.195;
    const aftGrp = new THREE.Group();
    aftGrp.name = 'SSAnneBowAftRoofDeck';
    aftGrp.position.set(aftCenter.x, baseY, aftCenter.z);
    grp.add(aftGrp);

    const roofWhiteMat = getStdMat(0xf8fafc, { roughness: 0.62, metalness: 0.05, flatShading: true });
    const deckPanelMat = getStdMat(0xf1f5f9, { roughness: 0.68, metalness: 0.04, flatShading: true });
    const mahoganyMat = getStdMat(0x6b3c22, { roughness: 0.62, metalness: 0.06, flatShading: true });
    const redMat = getStdMat(0xdc2626, { roughness: 0.58, metalness: 0.06, flatShading: true });
    const darkMat = getStdMat(0x1e293b, { roughness: 0.78, metalness: 0.14, flatShading: true });
    const glassMat = getStdMat(0x38bdf8, { roughness: 0.26, metalness: 0.22, flatShading: true });
    const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.35, flatShading: true });

    // Inset white boat-deck plate (sits flush above white wallTopCap)
    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.30, 0.05, deckD - 0.30), deckPanelMat);
    deckPlate.position.set(0, 0.025, 0);
    deckPlate.receiveShadow = true;
    aftGrp.add(deckPlate);

    // Subtle white transverse deck seam ribs
    for (const tz of [2.5, 6.5, 10.5]) {
      const zp = tileToLocal(spec, 16.5, tz).z - aftCenter.z;
      const seam = new THREE.Mesh(new THREE.BoxGeometry(deckW - 0.42, 0.02, 0.08), roofWhiteMat);
      seam.position.set(0, 0.06, zp);
      aftGrp.add(seam);
    }

    // Mahogany perimeter coaming trim framing all 4 edges of the aft upper deck
    const coamT = 0.24;
    const coamH = 0.16;
    const coamWGeo = new THREE.BoxGeometry(coamT, coamH, deckD + 0.06);
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(coamWGeo, mahoganyMat);
      beam.position.set(sx * (deckW * 0.5 - coamT * 0.42), coamH * 0.5, 0);
      beam.castShadow = true;
      beam.receiveShadow = true;
      aftGrp.add(beam);
    }
    const coamDGeo = new THREE.BoxGeometry(deckW + 0.06, coamH, coamT);
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(coamDGeo, mahoganyMat);
      beam.position.set(0, coamH * 0.5, sz * (deckD * 0.5 - coamT * 0.42));
      beam.castShadow = true;
      beam.receiveShadow = true;
      aftGrp.add(beam);
    }

    // Brass accent safety rail along the west coaming overlooking the bow deck & ss_anne_3f stairs
    const railX = -(deckW * 0.5 - coamT * 0.42);
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, deckD - 0.36), brassMat);
    railBar.position.set(railX, coamH + 0.22, 0);
    aftGrp.add(railBar);
    const postGeo = new THREE.BoxGeometry(0.07, 0.24, 0.07);
    for (let pz = -deckD * 0.44; pz <= deckD * 0.44 + 0.01; pz += deckD * 0.11) {
      const post = new THREE.Mesh(postGeo, roofWhiteMat);
      post.position.set(railX, coamH + 0.11, pz);
      aftGrp.add(post);
    }

    // Twin nautical skylight hatches + ventilator cowls matching vermilion_dock moored liner
    for (const ty of [4.0, 9.0]) {
      const unitPos = tileToLocal(spec, 16.0, ty);
      const uz = unitPos.z - aftCenter.z;
      const ux = unitPos.x - aftCenter.x;

      // Mahogany-framed glazed skylight hatch
      const skyBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 1.68), mahoganyMat);
      skyBase.position.set(ux, 0.16, uz);
      skyBase.castShadow = true;
      skyBase.receiveShadow = true;
      aftGrp.add(skyBase);

      const skyFrame = new THREE.Mesh(new THREE.BoxGeometry(2.30, 0.10, 1.82), roofWhiteMat);
      skyFrame.position.set(ux, 0.30, uz);
      skyFrame.castShadow = true;
      aftGrp.add(skyFrame);

      for (const gz of [-0.40, 0.40]) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.62), glassMat);
        pane.position.set(ux, 0.35, uz + gz);
        aftGrp.add(pane);
      }
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.09, 0.12), brassMat);
      ridge.position.set(ux, 0.38, uz);
      aftGrp.add(ridge);
      for (const mx of [-0.62, 0, 0.62]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 1.60), mahoganyMat);
        mullion.position.set(ux + mx, 0.37, uz);
        aftGrp.add(mullion);
      }

      // Red/slate nautical ventilator cowl / funnel hood flanking aft of each skylight
      const vx = ux + 1.95;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.09, 10), brassMat);
      collar.position.set(vx, 0.095, uz);
      aftGrp.add(collar);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.64, 10), redMat);
      stack.position.set(vx, 0.45, uz);
      stack.castShadow = true;
      aftGrp.add(stack);

      const cowlCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.18, 10), darkMat);
      cowlCap.position.set(vx, 0.84, uz);
      cowlCap.castShadow = true;
      aftGrp.add(cowlCap);

      // Forward-facing brass-rimmed air scoop lip
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.42), roofWhiteMat);
      scoop.position.set(vx - 0.22, 0.68, uz);
      aftGrp.add(scoop);
      const scoopRim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.38), brassMat);
      scoopRim.position.set(vx - 0.34, 0.68, uz);
      aftGrp.add(scoopRim);
    }

    aftGrp.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
  }
}

/**
 * Feature layers: grass, water, holes, ledges, props, mats/carpets, heal/warp/spin pads.
 * Extracted verbatim from buildExactPokeredDungeon(); `ctx` carries the room-build locals it reads.
 */
export function buildDungeonFeatureLayers(ctx) {
  const {
    spec, style, pal, mats, grp, grassPadXforms, grassTuftXforms, waterXforms, waterCurbXforms,
    propPrimaryXforms, propSecondaryXforms, propTertiaryXforms, propCabinetXforms,
    propDividerXforms, silphPanelXforms, propEmissiveXforms, holeShaftXforms, holeRimXforms,
    ledgeLipXforms, ledgeBodyXforms, doorMatXforms, carpetXforms, carpetTrimXforms,
    elevatorTrimXforms, healBaseXforms, healGlowXforms, warpBaseXforms, warpRingXforms,
    stopBaseXforms, stopCoreXforms, spinBaseXforms, spinArrowXforms,
  } = ctx;

  // Stylized multi-blade tall grass tufts (procedural fallback hidden once tall_grass.glb loads)
  let grassTuftFallback = null;
  if (grassPadXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('tallGrassPad', () => new THREE.BoxGeometry(S * 1.002, 0.012, S * 1.002)),
      getStdMat(0x1b5e30, { roughness: 0.9, flatShading: true }),
      grassPadXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
    grassTuftFallback = buildInstancedLayer(
      grp,
      getTallGrassTuftGeo(S),
      getStdMat(0xffffff, { roughness: 0.74, metalness: 0.02, flatShading: true, vertexColors: true }),
      grassTuftXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Rippled water + beveled stone/timber shoreline curbs
  if (waterXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('waterTileSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.38, S * 1.002)),
      mats.water,
      waterXforms
    );
  }
  if (waterCurbXforms.length && mats.waterCurb) {
    buildInstancedLayer(
      grp,
      sharedGeo('waterShoreCurb', () => new THREE.BoxGeometry(S * 1.04, 0.07, 0.11)),
      mats.waterCurb,
      waterCurbXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Recessed HOLE shaft + beveled drop collar
  if (holeShaftXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('holeShaftFloor', () => new THREE.BoxGeometry(S * 0.94, 0.06, S * 0.94)),
      getStdMat(0x05070c, { roughness: 0.98, flatShading: true }),
      holeShaftXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('holeDropCollar', () => new THREE.BoxGeometry(S * 0.96, 0.09, 0.13)),
      getStdMat(pal.curb ?? pal.wallCap, { roughness: 0.86, metalness: 0.08, flatShading: true }),
      holeRimXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Overhanging LEDGE_DOWN matching overworld ledges
  if (ledgeBodyXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('ledgeUnder', () => new THREE.BoxGeometry(S * 1.002, 0.16, 0.24)),
      getStdMat(0x451a03, { roughness: 0.92, flatShading: true }),
      ledgeBodyXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
    buildInstancedLayer(
      grp,
      sharedGeo('ledgeOverhang', () => new THREE.BoxGeometry(S * 1.004, 0.08, 0.34)),
      getStdMat(0x92400e, { roughness: 0.84, flatShading: true }),
      ledgeLipXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }

  // Tileset-appropriate detailed low-poly PROPs
  if (
    propPrimaryXforms.length ||
    propSecondaryXforms.length ||
    propTertiaryXforms.length ||
    propCabinetXforms.length ||
    propDividerXforms.length ||
    silphPanelXforms.length
  ) {
    const propInfo = getBiomePropGeometries(style);
    const propMat = getStdMat(0xffffff, {
      roughness: 0.78,
      metalness: 0.08,
      flatShading: true,
      ...(propInfo.primaryMatOpts || {}),
    });
    if (propPrimaryXforms.length) {
      buildInstancedLayer(grp, propInfo.primaryGeo, propMat, propPrimaryXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (propSecondaryXforms.length) {
      buildInstancedLayer(
        grp,
        propInfo.secondaryGeo || propInfo.primaryGeo,
        propMat,
        propSecondaryXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propTertiaryXforms.length) {
      buildInstancedLayer(
        grp,
        propInfo.tertiaryGeo || propInfo.secondaryGeo || propInfo.primaryGeo,
        propMat,
        propTertiaryXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propCabinetXforms.length && propInfo.wallCabinetGeo) {
      buildInstancedLayer(grp, propInfo.wallCabinetGeo, propMat, propCabinetXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (propDividerXforms.length && propInfo.dividerGeo) {
      const dividerMat = propInfo.dividerMatOpts
        ? getStdMat(0xffffff, { flatShading: true, ...propInfo.dividerMatOpts })
        : propMat;
      buildInstancedLayer(grp, propInfo.dividerGeo, dividerMat, propDividerXforms, null, { castShadow: true, receiveShadow: true });
    }
    if (silphPanelXforms.length) {
      const silphPanelGeo = sharedGeo('prop_silph_arch_panel_v1', () => {
        const plinth = new THREE.BoxGeometry(1.22, 0.14, 0.84);
        const body = new THREE.BoxGeometry(1.22, 0.80, 0.78);
        const stile = new THREE.BoxGeometry(0.08, 0.78, 0.06);
        const inset = new THREE.BoxGeometry(0.92, 0.48, 0.04);
        const trim = new THREE.BoxGeometry(0.92, 0.05, 0.05);
        const rail = new THREE.BoxGeometry(1.24, 0.09, 0.86);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.07, -0.04], color: 0x1e293b },
          { geo: body, pos: [0, 0.54, -0.06], color: 0xcbd5e1 },
          { geo: stile, pos: [-0.54, 0.54, 0.33], color: 0x94a3b8 },
          { geo: stile, pos: [0.54, 0.54, 0.33], color: 0x94a3b8 },
          { geo: inset, pos: [0, 0.56, 0.32], color: 0xe2e8f0 },
          { geo: trim, pos: [0, 0.72, 0.34], color: 0x22d3ee },
          { geo: rail, pos: [0, 0.985, -0.04], color: 0x64748b },
        ]);
        plinth.dispose();
        body.dispose();
        stile.dispose();
        inset.dispose();
        trim.dispose();
        rail.dispose();
        return merged;
      });
      buildInstancedLayer(
        grp,
        silphPanelGeo,
        getStdMat(0xffffff, { roughness: 0.72, metalness: 0.1, flatShading: true, vertexColors: true }),
        silphPanelXforms,
        null,
        { castShadow: true, receiveShadow: true }
      );
    }
    if (propEmissiveXforms.length && propInfo.emissiveGeo) {
      buildInstancedLayer(
        grp,
        propInfo.emissiveGeo,
        getEmissiveMat(propInfo.emissiveColor, propInfo.emissiveColor, 0.75, { roughness: 0.2, flatShading: true }),
        propEmissiveXforms,
        null,
        { castShadow: false, receiveShadow: false }
      );
    }
  }

  // Pokémon Red crimson & gold exit mats / royal carpet runners
  if (doorMatXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('doorExitMat', () => new THREE.BoxGeometry(S * 0.90, 0.028, S * 0.90)),
      mats.exitMat,
      doorMatXforms
    );
  }
  if (elevatorTrimXforms.length) {
    const accentHex = spec.complex === 'rocket_hideout' ? 0xdc2626 : 0x22d3ee;
    const elevPlateGeo = sharedGeo(`elevCabTrim_${spec.complex}`, () => {
      const plate = new THREE.BoxGeometry(S * 0.96, 0.024, S * 0.96);
      const strip = new THREE.BoxGeometry(S * 0.88, 0.030, 0.08);
      return mergePartGeometries([
        { geo: plate, pos: [0, 0, 0], color: 0x475569 },
        { geo: strip, pos: [0, 0.004, -S * 0.40], color: accentHex },
        { geo: strip, pos: [0, 0.004, S * 0.40], color: 0x94a3b8 },
      ]);
    });
    buildInstancedLayer(
      grp,
      elevPlateGeo,
      getStdMat(0xffffff, { roughness: 0.56, metalness: 0.22, flatShading: true, vertexColors: true }),
      elevatorTrimXforms,
      null,
      { castShadow: false, receiveShadow: true }
    );
  }
  if (carpetXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('royalCarpetSeamless', () => new THREE.BoxGeometry(S * 1.002, 0.028, S * 1.002)),
      mats.carpet || getStdMat(0xb91c1c, { roughness: 0.88, flatShading: true }),
      carpetXforms
    );
    if (carpetTrimXforms.length) {
      buildInstancedLayer(
        grp,
        sharedGeo('royalCarpetGoldTrim', () => new THREE.BoxGeometry(S * 1.01, 0.032, 0.09)),
        mats.carpetTrim || getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
        carpetTrimXforms
      );
    }
  }

  // Purified HEAL_PAD (Pokemon Tower 5F)
  if (healBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('healPadBase', () => new THREE.CylinderGeometry(S * 0.45, S * 0.48, 0.044, 8)),
      getStdMat(0xe2e8f0, { roughness: 0.55, metalness: 0.08, flatShading: true }),
      healBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('healPadGlow', () => new THREE.CylinderGeometry(S * 0.34, S * 0.34, 0.024, 8)),
      getEmissiveMat(0x10b981, 0x059669, 0.65, { roughness: 0.25, flatShading: true }),
      healGlowXforms
    );
  }

  // Glowing layered WARP_PAD teleporters
  if (warpBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('warpPadBase', () => new THREE.CylinderGeometry(S * 0.44, S * 0.48, 0.05, 8)),
      getStdMat(0x1e293b, { roughness: 0.5, metalness: 0.35, flatShading: true }),
      warpBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('warpPadGlow', () => new THREE.CylinderGeometry(S * 0.34, S * 0.36, 0.028, 8)),
      getEmissiveMat(0xc084fc, 0x9333ea, 0.72, { roughness: 0.22, flatShading: true }),
      warpRingXforms
    );
  }

  // SPIN_STOP arrestor tiles
  if (stopBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('stopPadBase', () => new THREE.BoxGeometry(S * 0.90, 0.044, S * 0.90)),
      getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.25, flatShading: true }),
      stopBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('stopPadCore', () => new THREE.CylinderGeometry(S * 0.32, S * 0.34, 0.026, 8)),
      getEmissiveMat(0xfacc15, 0xca8a04, 0.42, { roughness: 0.35, flatShading: true }),
      stopCoreXforms
    );
  }

  // SPIN_* directional conveyor tiles
  if (spinBaseXforms.length) {
    buildInstancedLayer(
      grp,
      sharedGeo('spinBasePlate', () => new THREE.BoxGeometry(S * 0.92, 0.04, S * 0.92)),
      getStdMat(0x1e293b, { roughness: 0.58, metalness: 0.28, flatShading: true }),
      spinBaseXforms
    );
    buildInstancedLayer(
      grp,
      sharedGeo('spinChevronGlow', () => {
        const g = new THREE.ConeGeometry(0.32, 0.58, 3);
        g.rotateX(Math.PI * 0.5);
        return g;
      }),
      getEmissiveMat(0x38bdf8, 0x0284c7, 0.65, { roughness: 0.26, flatShading: true }),
      spinArrowXforms
    );
  }

  return { grassTuftFallback };
}
