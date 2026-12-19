/**
 * dungeonBuilder submodule: card-key doors and per-complex landmark flair of buildExactPokeredDungeon.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, getEmissiveMat, mergePartGeometries } from '../dungeonStyles.js';
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';
import { createFramedJoePortrait, createJoeFloorCrestMesh } from '../interiorStyles.js';
import { HERO_URLS } from '../interiorHeroProps.js';
import {
  S,
  hash2D,
  tileToLocal,
  tileAt,
  sharedGeo,
  buildInstancedLayer,
  findNearestWalkable,
} from './tileUtils.js';
import { findCardDoorClusters, isCardDoorOpen } from './cardDoors.js';

/**
 * Silph Co. card-key doors plus per-complex flair (Rocket decals/posters, Silph crest, S.S. Anne, Tower, cemetery markers).
 * Extracted verbatim from buildExactPokeredDungeon(); `ctx` carries the room-build locals it reads.
 */
export function buildCardDoorsAndFlair(ctx) {
  const {
    interiors, roomId, spec, tiles, isElevatorRoom, grp, heroBuckets, dynObjs, room,
  } = ctx;

  // Silph Co. Card Key doors (dynamic security barriers + keycard readers). Each door (a cluster of
  // CARD_DOOR tiles) has its own id and persisted open flag — see ./cardDoors.js.
  const cardDoors = findCardDoorClusters(roomId, tiles, spec.w, spec.h, DUNGEON_TILES.CARD_DOOR);
  if (cardDoors.length) {
    // Live collision: the room keeps its own copy of the grid in which a closed door is WALL and an
    // open door is FLOOR, so InteriorManager._isDungeonTileSolid() never sees CARD_DOOR here and the
    // legacy global open flag cannot open every door at once. (The shared decoded grid is untouched.)
    if (room.tileGrid && room.tileGrid.tiles === tiles) room.tileGrid.tiles = tiles.slice();
    const cardFrameGeo = sharedGeo('cardDoorFrame', () => {
      const shutter = new THREE.BoxGeometry(S * 0.88, 1.88, S * 0.88);
      const header = new THREE.BoxGeometry(S * 0.96, 0.2, S * 0.96);
      const base = new THREE.BoxGeometry(S * 0.96, 0.14, S * 0.96);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.07, 0], color: 0x1e293b },
        { geo: shutter, pos: [0, 0.98, 0], color: 0x991b1b },
        { geo: header, pos: [0, 1.94, 0], color: 0x334155 },
      ]);
      shutter.dispose();
      header.dispose();
      base.dispose();
      return merged;
    });
    const cardLockGeo = sharedGeo('cardDoorReader', () => {
      const strip = new THREE.BoxGeometry(S * 0.72, 0.12, S * 0.94);
      const merged = mergePartGeometries([
        { geo: strip, pos: [0, 1.05, 0] },
      ]);
      strip.dispose();
      return merged;
    });

    const frameMat = getStdMat(0xffffff, { roughness: 0.42, metalness: 0.35, flatShading: true, vertexColors: true });
    const lockMat = getEmissiveMat(0xf59e0b, 0xef4444, 0.65, { roughness: 0.24, flatShading: true });
    const doorViews = cardDoors.map((door) => {
      const doorGrp = new THREE.Group();
      const xforms = door.tiles.map(([tx, ty]) => {
        const p = tileToLocal(spec, tx, ty);
        return { x: p.x, y: 0, z: p.z };
      });
      buildInstancedLayer(doorGrp, cardFrameGeo, frameMat, xforms, null, { castShadow: true, receiveShadow: true });
      buildInstancedLayer(doorGrp, cardLockGeo, lockMat, xforms, null, { castShadow: false, receiveShadow: false });
      grp.add(doorGrp);
      dynObjs.push(doorGrp);
      const isOpen = () => isCardDoorOpen(interiors.state.storyFlags, door.id);
      const cx = xforms.reduce((a, p) => a + p.x, 0) / xforms.length;
      const cz = xforms.reduce((a, p) => a + p.z, 0) / xforms.length;
      room.entities.push({
        id: `${door.id}_card_door`,
        kind: 'card_key_door',
        cardDoorId: door.id,
        mesh: doorGrp,
        x: cx,
        z: cz,
        interactRadius: 2.1,
        checkVisible: () => !isOpen(),
        label: 'Unlock Security Door',
      });
      return { door, doorGrp, isOpen };
    });

    const syncDoors = () => {
      const live = room.tileGrid?.tiles;
      for (const { door, doorGrp, isOpen } of doorViews) {
        const open = isOpen();
        doorGrp.visible = !open;
        if (live && live !== tiles) {
          for (const [tx, ty] of door.tiles) live[ty * spec.w + tx] = open ? DUNGEON_TILES.FLOOR : DUNGEON_TILES.WALL;
        }
      }
    };
    syncDoors();
    interiors._dynamicSyncCallbacks.push(syncDoors);
  }

  // Joe-Verse Dungeon Flair: Rocket "R-J" floor decals & Wanted Posters, Silph Lobby "J" crest, Tower epitaphs
  const findDungeonNorthWall = (preferTx, preferTy = 0, used = []) => {
    let best = null;
    let bestDist = Infinity;
    for (let ty = preferTy; ty < Math.min(spec.h - 2, preferTy + 10); ty++) {
      for (let tx = 1; tx < spec.w - 1; tx++) {
        if (tileAt(tiles, spec.w, spec.h, tx, ty) !== DUNGEON_TILES.WALL) continue;
        if (tileAt(tiles, spec.w, spec.h, tx, ty + 1) !== DUNGEON_TILES.FLOOR) continue;
        if (tileAt(tiles, spec.w, spec.h, tx - 1, ty) !== DUNGEON_TILES.WALL) continue;
        if (tileAt(tiles, spec.w, spec.h, tx + 1, ty) !== DUNGEON_TILES.WALL) continue;
        if (used.some((u) => Math.hypot(u.x - tx, u.y - ty) < 5)) continue;
        const d = Math.hypot(tx - preferTx, ty - preferTy);
        if (d < bestDist) {
          bestDist = d;
          best = { x: tx, y: ty };
        }
      }
    }
    return best;
  };

  if (spec.complex === 'rocket_hideout' && !isElevatorRoom) {
    // Flush non-colliding "R-J" floor emblem decals on open floor tiles
    const decalTargets = roomId === 'rocket_hideout_b4f'
      ? [[25, 6], [12, 16]]
      : [[Math.floor(spec.w * 0.5), Math.floor(spec.h * 0.5)], [Math.floor(spec.w * 0.3), Math.floor(spec.h * 0.7)]];
    for (const [dtx, dty] of decalTargets) {
      const open = findNearestWalkable(tiles, spec.w, spec.h, dtx, dty, 5);
      const dp = tileToLocal(spec, open.x, open.y);
      const decal = createJoeFloorCrestMesh(1.1, 'rocket_rj');
      decal.position.set(dp.x, 0.015, dp.z);
      grp.add(decal);
    }

    // Mount "WANTED: GIOVANNI JOE" posters on north-facing interior walls
    const usedWalls = [];
    for (const ptx of [Math.floor(spec.w * 0.32), Math.floor(spec.w * 0.72)]) {
      const wt = findDungeonNorthWall(ptx, 0, usedWalls);
      if (!wt) continue;
      usedWalls.push(wt);
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('wanted_giovanni', { scale: 0.92 });
      poster.position.set(wp.x, 1.48, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'silph_co' || roomId === 'silph_co_11f') {
    if (roomId === 'silph_co') {
      const lobbyCenter = findNearestWalkable(tiles, spec.w, spec.h, Math.floor(spec.w * 0.5), Math.floor(spec.h * 0.65), 4);
      const lp = tileToLocal(spec, lobbyCenter.x, lobbyCenter.y);
      const crest = createJoeFloorCrestMesh(1.65, 'silph');
      crest.position.set(lp.x, 0.015, lp.z);
      grp.add(crest);
    }
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('silph_president', { scale: 0.96 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'ss_anne' || roomId === 'ss_anne_captains_room') {
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('captain_joe', { scale: 0.94 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  if (roomId === 'pokemon_tower') {
    const wt = findDungeonNorthWall(Math.floor(spec.w * 0.5), 0, []);
    if (wt) {
      const wp = tileToLocal(spec, wt.x, wt.y);
      const poster = createFramedJoePortrait('mr_fuji', { scale: 0.94 });
      poster.position.set(wp.x, 1.5, wp.z + S * 0.5 + 0.03);
      grp.add(poster);
    }
  }

  // Copollamon Tower memorial garden: sparse tower_gravestone.glb markers on fully-open floor tiles only
  // (all 8 neighbours plain FLOOR) so no corridor can ever be pinched shut.
  if (spec.tileset === 'CEMETERY') {
    const memorial = { url: HERO_URLS.towerGravestone, h: 1.15, placements: [], avoid: true };
    const memorialCands = [];
    for (let my = 1; my < spec.h - 1; my++) {
      for (let mx = 1; mx < spec.w - 1; mx++) {
        if (tiles[my * spec.w + mx] !== DUNGEON_TILES.FLOOR) continue;
        let open = true;
        for (let oy = -1; oy <= 1 && open; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if ((ox || oy) && tileAt(tiles, spec.w, spec.h, mx + ox, my + oy) !== DUNGEON_TILES.FLOOR) {
              open = false;
              break;
            }
          }
        }
        if (open) memorialCands.push([mx, my]);
      }
    }
    // Keep roughly 6 markers per cramped floor, ~16 in the big 1F lobby
    const keepRatio = Math.min(0.5, 16 / Math.max(1, memorialCands.length));
    for (const [mx, my] of memorialCands) {
      if (hash2D(mx * 5 + 1, my * 3 + 2) >= keepRatio) continue;
      const mp = tileToLocal(spec, mx, my);
      memorial.placements.push({ x: mp.x, z: mp.z, yaw: (hash2D(mx, my + 9) - 0.5) * 0.5 });
    }
    if (memorial.placements.length) heroBuckets.set('memorial', memorial);
  }
}
