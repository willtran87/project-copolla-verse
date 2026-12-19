/**
 * dungeonBuilder submodule: per-tile classification pass of buildExactPokeredDungeon.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';
import { HERO_URLS } from '../interiorHeroProps.js';
import {
  SS_ANNE_BUNK_ROOMS,
  S,
  hash2D,
  tileToLocal,
  tileAt,
  isWallOrVoid,
  isWalkableBase,
  getStairTarget,
  isCabinDoorWarp,
  getPropFacingYaw,
  resolvePortalFacing,
} from './tileUtils.js';
import { buildStaircaseMesh, buildWaterWhirlpool, buildWaterStairLanding } from './meshes.js';

/**
 * Per-tile pass: classifies every tile and fills the instance-transform buckets, portal list and hero buckets.
 * Extracted verbatim from buildExactPokeredDungeon(); `ctx` carries the room-build locals it reads.
 */
export function collectDungeonTileLayers(ctx) {
  const {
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
  } = ctx;

  for (let ty = 0; ty < spec.h; ty++) {
    for (let tx = 0; tx < spec.w; tx++) {
      const t = tiles[ty * spec.w + tx];
      const { x, z } = tileToLocal(spec, tx, ty);
      const jitter = hash2D(tx, ty);
      const warpHere = warpByCoord.get(`${tx},${ty}`);

      if (t === DUNGEON_TILES.VOID) continue;

      if (t === DUNGEON_TILES.WALL) {
        let adjOpen = false;
        let nearOpen = false;
        for (let oy = -2; oy <= 2 && !adjOpen; oy++) {
          for (let ox = -2; ox <= 2; ox++) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + ox, ty + oy);
            if (!isWallOrVoid(nt)) {
              nearOpen = true;
              if (Math.abs(ox) <= 1 && Math.abs(oy) <= 1) {
                adjOpen = true;
              }
            }
          }
        }

        if (isForest) {
          // Dark mossy forest-bed canopy skirt + dense stylized pine/oak clusters (no tall wallDeep box!)
          forestBedXforms.push({ x, y: -0.19, z });
          const isInner = !nearOpen;
          const hSc = isInner ? 1.06 + jitter * 0.28 : 0.88 + jitter * 0.30;
          const yaw = jitter * Math.PI * 2;
          const ox = (hash2D(tx + 3, ty) - 0.5) * 0.14;
          const oz = (hash2D(tx, ty + 7) - 0.5) * 0.14;
          treeTrunkXforms.push({ x: x + ox, y: 0.45 * hSc, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
          if (hash2D(tx + 17, ty + 29) < 0.44) {
            treeOakXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc * 1.06, sy: hSc * (0.94 + jitter * 0.1), sz: hSc * 1.06 });
          } else {
            treePineXforms.push({ x: x + ox, y: 0, z: z + oz, ry: yaw, sx: hSc, sy: hSc, sz: hSc });
          }
        } else if (isCavern) {
          if (nearOpen) {
            const cliffH = 1.65 + jitter * 0.72;
            const yaw = Math.floor(jitter * 8) * (Math.PI * 0.25);
            cavernPlinthXforms.push({ x, y: -0.17, z });
            wallEdgeXforms.push({
              x,
              y: 0,
              z,
              ry: yaw,
              sx: 1.0,
              sy: cliffH,
              sz: 1.0,
            });
            if (adjOpen && jitter > 0.42) {
              const spireH = 0.55 + hash2D(tx + 11, ty + 5) * 0.55;
              cavernSpireXforms.push({
                x: x + (jitter - 0.5) * 0.16,
                y: cliffH - 0.12,
                z: z + (hash2D(tx, ty + 13) - 0.5) * 0.16,
                ry: yaw + 0.4,
                sx: 0.9,
                sy: spireH,
                sz: 0.9,
              });
            }
            if (adjOpen && hash2D(tx * 3, ty * 7) > 0.68) {
              cavernAccentXforms.push({
                x: x + (jitter - 0.5) * 0.24,
                y: cliffH * 0.62,
                z: z + (hash2D(tx + 5, ty) - 0.5) * 0.24,
                rx: (jitter - 0.5) * 0.5,
                ry: jitter * Math.PI * 2,
                rz: (hash2D(tx, ty + 3) - 0.5) * 0.5,
                sx: 0.85 + jitter * 0.35,
                sy: 0.85 + jitter * 0.45,
                sz: 0.85 + jitter * 0.35,
              });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.755, z });
          }
        } else if (isSsAnneBow && tx < 14) {
          // Open-air S.S. Anne bow prow: low white steel gunwale + brass/mahogany railing overlooking the sea,
          // while preserving the full mahogany bulkhead at tx >= 14 framing the ss_anne_3f stairs.
          const adjNonWallCardinal = cardinalDirs.filter(([dx, dy]) => !isWallOrVoid(tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy)));
          const isIsolatedDeckPillar =
            tx >= 5 &&
            tx <= 11 &&
            ty >= 3 &&
            ty <= 10 &&
            adjNonWallCardinal.length >= 2 &&
            !cardinalDirs.some(([dx, dy]) => tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy) === DUNGEON_TILES.WATER);
          if (isIsolatedDeckPillar) {
            floorXforms.push({ x, y: -0.21, z });
            floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
            bowBollardXforms.push({ x, y: 0, z });
          } else {
            bowGunwaleXforms.push({ x, y: 0.12, z });
            // Emit sleek single-edge brass/mahogany railing ONLY along faces bordering open deck
            // (eliminates thick multi-tile square waffle grid on the curved prow!).
            for (const [dx, dy, edgeYaw] of cardinalDirs) {
              const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
              if (nt === DUNGEON_TILES.FLOOR || nt === DUNGEON_TILES.PATH) {
                bowRailXforms.push({
                  x: x + dx * (S * 0.42),
                  y: 0.44,
                  z: z + dy * (S * 0.42),
                  ry: edgeYaw,
                });
              }
            }
          }
        } else {
          // Architectural paneled walls (SHIP, FACILITY, LOBBY, CEMETERY, UNDERGROUND, INTERIOR)
          if (mansionSwitchTiles && mansionSwitchTiles.some(([sx, sy]) => sx === tx && sy === ty)) {
            // Carve a recessed alcove visually so the Mewtwo switch statue stands grounded on floor at y=0
            // (room.tileGrid keeps the tile WALL for 100% collision parity).
            floorXforms.push({ x, y: -0.21, z });
            floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
            mansionSwitchMask.add(`${tx},${ty}`);
          } else if (isSouthCutawayWall(tx, ty)) {
            southCutawayXforms.push({ x, y: 0.03, z });
            southCutawayMask.add(`${tx},${ty}`);
            wallBaseboardXforms.push({ x, y: 0.11, z });
          } else if (nearOpen) {
            wallEdgeXforms.push({ x, y: 0.865, z });
            wallTopCapXforms.push({ x, y: 2.1725, z });
            if (adjOpen) {
              wallBaseboardXforms.push({ x, y: 0.11, z });
              wallWainscotXforms.push({ x, y: 0.92, z });
              wallCorniceXforms.push({ x, y: 2.09, z });
            }
          } else {
            wallDeepXforms.push({ x, y: 0.86, z });
            wallTopCapXforms.push({ x, y: 2.1725, z });
          }
        }
        continue;
      }

      if (t === DUNGEON_TILES.WATER) {
        waterXforms.push({ x, y: -0.23, z });
        // Shoreline stone/timber curbs along edges bordering non-water, non-void tiles
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
          if (nt !== DUNGEON_TILES.WATER && nt !== DUNGEON_TILES.VOID) {
            waterCurbXforms.push({
              x: x + dx * (S * 0.46),
              y: 0.015,
              z: z + dy * (S * 0.46),
              ry: edgeYaw,
            });
          }
        }
        if (warpHere) {
          if (warpHere.kind === 'stairs') {
            // Find open water approach side (+Z local) so player swimming/surfing sees the stair pier directly
            let approachYaw = 0;
            let bestScore = -1;
            const approachDirs = [
              [0, 1, 0],
              [0, -1, Math.PI],
              [1, 0, Math.PI * 0.5],
              [-1, 0, -Math.PI * 0.5],
            ];
            for (const [dx, dy, ay] of approachDirs) {
              const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
              const score =
                nt === DUNGEON_TILES.WATER
                  ? 10
                  : isWalkableBase(nt)
                  ? 8
                  : nt === DUNGEON_TILES.VOID
                  ? 0
                  : 2;
              if (score > bestScore) {
                bestScore = score;
                approachYaw = ay;
              }
            }
            const targetIsUpper = /b3f/i.test(warpHere.warpTo || '') && /b4f/i.test(roomId);
            const isUp = targetIsUpper || !/b4f/i.test(warpHere.warpTo || '');
            // Local +X in Three.js after rotation.y = yaw maps to world (cos(yaw), -sin(yaw))
            const px = Math.round(Math.cos(approachYaw));
            const py = Math.round(-Math.sin(approachYaw));
            const joinPlusX = waterStairCoordSet.has(`${tx + px},${ty + py}`);
            const joinMinusX = waterStairCoordSet.has(`${tx - px},${ty - py}`);
            buildWaterStairLanding(grp, x, z, isUp, approachYaw, pal, {
              tx,
              ty,
              joinPlusX,
              joinMinusX,
            });
          } else {
            buildWaterWhirlpool(grp, x, z, style);
          }
        }
        continue;
      }

      if (t === DUNGEON_TILES.HOLE) {
        // Skip base floor slab so HOLE opens cleanly to bedrock below!
        holeShaftXforms.push({ x, y: -0.39, z });
        for (const [dx, dy, edgeYaw] of cardinalDirs) {
          holeRimXforms.push({
            x: x + dx * (S * 0.42),
            y: 0.035,
            z: z + dy * (S * 0.42),
            ry: edgeYaw,
          });
        }
        continue;
      }

      if (t === DUNGEON_TILES.STAIR_DOWN) {
        if (isCabinDoorWarp(spec, roomId, warpHere)) {
          floorXforms.push({ x, y: -0.21, z });
          floorColors.push((tx + ty) % 2 === 0 ? pal.floorTintA : pal.floorTintB);
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: true });
          continue;
        }
        // Skip solid base floor slab on STAIR_DOWN so recessed stairwell shaft & steps are never buried!
        const yaw = getStairTarget(spec, tx, ty, tiles);
        buildStaircaseMesh(grp, x, z, false, yaw, pal);
        continue;
      }

      if (t === DUNGEON_TILES.PROP && ty === 0 && !isForest && !isCavern && !isSsAnneBow) {
        // Row y=0 non-portal PROP tiles in indoor architectural dungeons must form a continuous
        // north wall so the camera never stares over a prop into pitch-black void.
        // Portals (DOOR=9, STAIR_UP=6, STAIR_DOWN=7) are separate tile types and stay untouched.
        wallEdgeXforms.push({ x, y: 0.865, z });
        wallTopCapXforms.push({ x, y: 2.1725, z });
        wallBaseboardXforms.push({ x, y: 0.11, z });
        wallWainscotXforms.push({ x, y: 0.92, z });
        wallCorniceXforms.push({ x, y: 2.09, z });
        northWallBackMask.add(`${tx},${ty}`);
        continue;
      }

      // Base walkable slab: distinct seamless PATH vs FLOOR layers (0.42m deep down to skirt at -0.42)
      if (t === DUNGEON_TILES.PATH && !isSsAnneBow) {
        pathXforms.push({ x, y: -0.208, z });
        if (isForest || isCavern) {
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
            if (nt === DUNGEON_TILES.FLOOR || nt === DUNGEON_TILES.TALL_GRASS) {
              pathCurbXforms.push({
                x: x + dx * (S * 0.46),
                y: 0.006,
                z: z + dy * (S * 0.46),
                ry: edgeYaw,
              });
            }
          }
        }
      } else {
        floorXforms.push({ x, y: -0.21, z });
        floorColors.push(
          t === DUNGEON_TILES.PATH && isSsAnneBow
            ? 0xe8d0a4
            : (tx + ty) % 2 === 0
              ? pal.floorTintA
              : pal.floorTintB
        );
      }

      if (t === DUNGEON_TILES.TALL_GRASS) {
        grassPadXforms.push({ x, y: 0.012, z });
        grassTuftXforms.push({
          x,
          y: 0.01,
          z,
          ry: jitter * Math.PI * 2,
          sx: 0.94 + jitter * 0.14,
          sy: 0.88 + jitter * 0.28,
          sz: 0.94 + jitter * 0.14,
        });
      } else if (t === DUNGEON_TILES.STAIR_UP) {
        if (isCabinDoorWarp(spec, roomId, warpHere)) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: true });
        } else {
          const yaw = getStairTarget(spec, tx, ty, tiles);
          buildStaircaseMesh(grp, x, z, true, yaw, pal);
        }
      } else if (t === DUNGEON_TILES.WARP_PAD) {
        warpBaseXforms.push({ x, y: 0.025, z });
        warpRingXforms.push({ x, y: 0.055, z });
      } else if (t === DUNGEON_TILES.DOOR) {
        if (warpHere) {
          doorMatXforms.push({ x, y: 0.014, z });
          const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
          portalTiles.push({
            tx,
            ty,
            dx: fdx,
            dy: fdy,
            isElevator: warpHere.kind === 'elevator' || warpHere.isElevatorTrigger,
            isCabinDoor: isCabinDoorWarp(spec, roomId, warpHere),
          });
        } else if (isElevatorRoom) {
          // Non-warp DOOR tiles inside elevators (e.g. Rocket Hideout Elevator (2,2)/(3,2)):
          // crisp brushed-steel industrial floor plate & accent trim — never a fake exit doormat or mansion carpet!
          elevatorTrimXforms.push({ x, y: 0.012, z });
        } else {
          // Non-warp DOOR tiles (e.g. Pokémon Mansion grand crimson carpet runner)
          carpetXforms.push({ x, y: 0.014, z });
          for (const [dx, dy, edgeYaw] of cardinalDirs) {
            if (!isRoyalCarpetTile(tx + dx, ty + dy)) {
              carpetTrimXforms.push({
                x: x + dx * (S * 0.455),
                y: 0.018,
                z: z + dy * (S * 0.455),
                ry: edgeYaw,
              });
            }
          }
        }
      } else if (t === DUNGEON_TILES.HEAL_PAD) {
        healBaseXforms.push({ x, y: 0.022, z });
        healGlowXforms.push({ x, y: 0.048, z });
      } else if (t === DUNGEON_TILES.SPIN_STOP) {
        stopBaseXforms.push({ x, y: 0.022, z });
        stopCoreXforms.push({ x, y: 0.046, z });
      } else if (
        t === DUNGEON_TILES.SPIN_UP ||
        t === DUNGEON_TILES.SPIN_DOWN ||
        t === DUNGEON_TILES.SPIN_LEFT ||
        t === DUNGEON_TILES.SPIN_RIGHT
      ) {
        const yaw =
          t === DUNGEON_TILES.SPIN_UP
            ? Math.PI
            : t === DUNGEON_TILES.SPIN_DOWN
            ? 0
            : t === DUNGEON_TILES.SPIN_LEFT
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
        spinBaseXforms.push({ x, y: 0.02, z });
        spinArrowXforms.push({ x, y: 0.052, z, ry: yaw });
      } else if (t === DUNGEON_TILES.LEDGE_DOWN) {
        ledgeBodyXforms.push({ x, y: 0.08, z: z + S * 0.36 });
        ledgeLipXforms.push({ x, y: 0.19, z: z + S * 0.39 });
      } else if (t === DUNGEON_TILES.PROP) {
        if (isTechFacility) {
          const yaw = getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0);
          const nT = tileAt(tiles, spec.w, spec.h, tx, ty - 1);
          const sT = tileAt(tiles, spec.w, spec.h, tx, ty + 1);
          const wT = tileAt(tiles, spec.w, spec.h, tx - 1, ty);
          const eT = tileAt(tiles, spec.w, spec.h, tx + 1, ty);
          const neighbors = [nT, sT, wT, eT];
          const onOuterBorder = tx === 0 || ty === 0 || tx === spec.w - 1 || ty === spec.h - 1;
          const bordersWallOrVoid = neighbors.some(isWallOrVoid);
          const propNeighborCount = neighbors.filter((nt) => nt === DUNGEON_TILES.PROP).length;
          const hasOpenFront = neighbors.some(isWalkableBase);
          const hasAdjEmissive =
            emissivePropCoords.has(`${tx - 1},${ty}`) ||
            emissivePropCoords.has(`${tx},${ty - 1}`);

          if (spec.complex === 'power_plant') {
            if (onOuterBorder || (bordersWallOrVoid && (!hasOpenFront || propNeighborCount <= 1))) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else if (hasOpenFront && !onOuterBorder && hash2D(tx, ty) > 0.80 && !hasAdjEmissive) {
              emissivePropCoords.add(`${tx},${ty}`);
              // Landmark generator (power_generator.glb) aligned to its prop run AND facing open walkable floor
              const ewRun = wT === DUNGEON_TILES.PROP || eT === DUNGEON_TILES.PROP;
              const nsRun = nT === DUNGEON_TILES.PROP || sT === DUNGEON_TILES.PROP;
              const axisYaw =
                ewRun && (isWalkableBase(sT) || isWalkableBase(nT))
                  ? isWalkableBase(sT) ? 0 : Math.PI
                  : nsRun && (isWalkableBase(eT) || isWalkableBase(wT))
                  ? isWalkableBase(eT) ? Math.PI * 0.5 : -Math.PI * 0.5
                  : yaw;
              pushHero(HERO_URLS.powerGenerator, 1.05, { x, z, yaw: axisYaw });
            } else {
              propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            }
          } else {
            // silph_co & rocket_hideout: clean wall cabinetry / desk counters / frosted dividers, sparse terminals
            const hasAdjWarp =
              warpCoordSet.has(`${tx},${ty - 1}`) ||
              warpCoordSet.has(`${tx},${ty + 1}`) ||
              warpCoordSet.has(`${tx - 1},${ty}`) ||
              warpCoordSet.has(`${tx + 1},${ty}`);
            if (spec.complex === 'silph_co' && (onOuterBorder || bordersWallOrVoid)) {
              // Break up repetitive perimeter server rows by alternating architectural panels,
              // frosted office dividers / counters, and spaced server racks (colliders unchanged).
              const slot = (tx + ty) % 4;
              if (slot === 0) {
                propCabinetXforms.push({ x, y: 0, z, ry: yaw });
              } else if (slot === 2 && propNeighborCount >= 1) {
                propDividerXforms.push({ x, y: 0, z, ry: yaw });
              } else if (slot === 2) {
                propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
              } else {
                silphPanelXforms.push({ x, y: 0, z, ry: yaw });
              }
            } else if (onOuterBorder || (bordersWallOrVoid && !hasOpenFront)) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else if (hasOpenFront && !onOuterBorder && hash2D(tx, ty) > 0.76 && !hasAdjEmissive) {
              if (spec.complex === 'silph_co') {
                if (!hasAdjWarp) {
                  emissivePropCoords.add(`${tx},${ty}`);
                  // Silph Co. server racks (silph_server_rack.glb) replace the sparse generic terminals
                  pushHero(HERO_URLS.silphServerRack, 1.8, { x, z, yaw });
                } else {
                  propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
                }
              } else {
                emissivePropCoords.add(`${tx},${ty}`);
                propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
                propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
              }
            } else if (!bordersWallOrVoid && propNeighborCount >= 1 && (tx + ty) % 2 === 0) {
              propDividerXforms.push({ x, y: 0, z, ry: yaw });
            } else if (bordersWallOrVoid) {
              propCabinetXforms.push({ x, y: 0, z, ry: yaw });
            } else {
              propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            }
          }
        } else {
          const orientClean =
            spec.complex === 'pokemon_mansion' ||
            spec.tileset === 'SHIP' ||
            spec.tileset === 'CEMETERY';
          const yaw = orientClean
            ? getPropFacingYaw(tiles, spec.w, spec.h, tx, ty, 0)
            : Math.floor(jitter * 4) * (Math.PI * 0.5);
          if (spec.tileset === 'SHIP') {
            const shipHasOpen =
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx, ty - 1)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx, ty + 1)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx - 1, ty)) ||
              isWalkableBase(tileAt(tiles, spec.w, spec.h, tx + 1, ty));
            if (roomId === 'ss_anne_kitchen' && jitter < 0.5 && shipHasOpen) {
              pushHero(HERO_URLS.galleyStove, 1.5, { x, z, yaw });
            } else if (jitter <= 0.34 && SS_ANNE_BUNK_ROOMS.has(roomId) && shipHasOpen) {
              pushHero(HERO_URLS.shipBunk, 1.1, { x, z, yaw });
            } else if (jitter > 0.62) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.34) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (spec.tileset === 'CEMETERY' || isForest) {
            if (jitter > 0.78) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.44) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (spec.tileset === 'CEMETERY') pushHero(HERO_URLS.towerGravestone, 1.15, { x, z, yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (spec.complex === 'pokemon_mansion') {
            if (jitter > 0.86 && roomId === 'pokemon_mansion_b1f') pushHero(HERO_URLS.cryoTank, 1.35, { x, z, yaw });
            else if (jitter > 0.86) propTertiaryXforms.push({ x, y: 0, z, ry: yaw });
            else if (jitter > 0.5) propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
            else propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
          } else if (jitter > 0.48) {
            propSecondaryXforms.push({ x, y: 0, z, ry: yaw });
          } else {
            propPrimaryXforms.push({ x, y: 0, z, ry: yaw });
            propEmissiveXforms.push({ x, y: 0, z, ry: yaw });
          }
        }
      }

      // Check exit warps sitting on plain PATH / FLOOR tiles
      if (warpHere && warpHere.kind === 'exit' && (t === DUNGEON_TILES.PATH || t === DUNGEON_TILES.FLOOR)) {
        if (!isForest) {
          doorMatXforms.push({ x, y: 0.014, z });
        }
        const [fdx, fdy] = resolvePortalFacing(tiles, spec.w, spec.h, tx, ty);
        portalTiles.push({ tx, ty, dx: fdx, dy: fdy, isElevator: false, isCabinDoor: false });
      }
    }
  }

  // Purely visual outer cavern cliff rim along open non-warp north/west/east boundaries
  // so cavern floors (e.g. digletts_cave, mt_moon, rock_tunnel, cerulean_cave, seafoam, victory_road)
  // never look awkwardly sliced off into pitch-black void. Colliders/warps/tileGrid are untouched.
  if (isCavern) {
    const isPortalKind = (t) =>
      t === DUNGEON_TILES.DOOR || t === DUNGEON_TILES.STAIR_UP || t === DUNGEON_TILES.STAIR_DOWN;
    const emitOuterCavernCliff = (otx, oty, inTx, inTy) => {
      const nt = tileAt(tiles, spec.w, spec.h, inTx, inTy);
      if (isWallOrVoid(nt) || isPortalKind(nt)) return;
      if (warpCoordSet.has(`${inTx},${inTy}`)) return;
      const { x, z } = tileToLocal(spec, otx, oty);
      const jitter = hash2D(otx + 31, oty + 17);
      const cliffH = 1.75 + jitter * 0.7;
      const yaw = Math.floor(jitter * 8) * (Math.PI * 0.25);
      cavernPlinthXforms.push({ x, y: -0.17, z });
      wallEdgeXforms.push({ x, y: 0, z, ry: yaw, sx: 1.0, sy: cliffH, sz: 1.0 });
      if (jitter > 0.48) {
        const spireH = 0.55 + hash2D(otx + 11, oty + 5) * 0.55;
        cavernSpireXforms.push({
          x: x + (jitter - 0.5) * 0.16,
          y: cliffH - 0.12,
          z: z + (hash2D(otx, oty + 13) - 0.5) * 0.16,
          ry: yaw + 0.4,
          sx: 0.9,
          sy: spireH,
          sz: 0.9,
        });
      }
    };
    for (let tx = 0; tx < spec.w; tx++) emitOuterCavernCliff(tx, -1, tx, 0);
    for (let ty = 0; ty < spec.h; ty++) {
      emitOuterCavernCliff(-1, ty, 0, ty);
      emitOuterCavernCliff(spec.w, ty, spec.w - 1, ty);
    }
  }
}
