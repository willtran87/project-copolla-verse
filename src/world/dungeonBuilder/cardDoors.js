/**
 * Silph Co. card-key doors: per-door ids and persisted open state. Pure (no three.js / DOM), so the
 * validators and unit tests can import it.
 *
 * DOOR IDS
 *   A door is one 4-connected cluster of CARD_DOOR tiles in a pokered dungeon room (every Silph door
 *   is two tiles wide). Its id is `${roomId}_${x}_${y}`, where (x, y) is the cluster's first tile in
 *   row-major order — stable for as long as that tile stays a card door in the map data.
 *
 * PERSISTENCE (rides on the existing storyFlags save field — no save-schema change)
 *   - `silph_door_open_${doorId}`  — that door has been unlocked.
 *   - `silph_card_doors_v2`        — per-door tracking is active for this save (written together with
 *                                    the first per-door flag).
 *   - `silph_saved`                — President rescued: every door counts as open (unchanged rule).
 *
 * LEGACY SAVES (load-time mapping, no write needed)
 *   Before per-door ids every door shared the global flag 'silph_card_door_open'. That flag WITHOUT the
 *   v2 marker means "all doors open" (an old save that had unlocked any door had unlocked all of them).
 *   With the marker present the legacy flag is ignored — the host's interaction handler may still add
 *   it after a per-door unlock, and it must not open the other doors.
 */
import { POKERED_DUNGEONS, DUNGEON_TILES, decodeDungeonTiles } from '../../data/pokeredDungeonData.js';

export const LEGACY_SILPH_CARD_DOOR_FLAG = 'silph_card_door_open';
export const SILPH_CARD_DOORS_V2_FLAG = 'silph_card_doors_v2';
export const SILPH_DOOR_FLAG_PREFIX = 'silph_door_open_';

/** Story flag that persists one door's open state. */
export const silphDoorFlag = (doorId) => `silph_door_open_${doorId}`;

/**
 * Group the CARD_DOOR tiles of a grid into doors (4-connected clusters).
 * @returns {{ id: string, roomId: string, tiles: [number, number][] }[]} doors in row-major order of their anchor tile
 */
export function findCardDoorClusters(roomId, tiles, w, h, cardDoorTile = DUNGEON_TILES.CARD_DOOR) {
  const seen = new Uint8Array(w * h);
  const doors = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || tiles[i] !== cardDoorTile) continue;
    const cluster = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop();
      const x = j % w;
      const y = (j / w) | 0;
      cluster.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx;
        if (!seen[k] && tiles[k] === cardDoorTile) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    cluster.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const [ax, ay] = cluster[0];
    doors.push({ id: `${roomId}_${ax}_${ay}`, roomId, tiles: cluster });
  }
  return doors;
}

const _roomDoors = new Map();

/** Doors of a pokered dungeon room (memoized; [] for rooms without card doors or unknown ids). */
export function getRoomCardDoors(roomId) {
  let doors = _roomDoors.get(roomId);
  if (doors) return doors;
  const spec = POKERED_DUNGEONS[roomId];
  const tiles = spec ? decodeDungeonTiles(roomId) : null;
  doors = tiles ? findCardDoorClusters(roomId, tiles, spec.w, spec.h) : [];
  _roomDoors.set(roomId, doors);
  return doors;
}

/** Every card door in the game, in room order. */
export function listAllCardDoors() {
  return Object.keys(POKERED_DUNGEONS).flatMap((id) => getRoomCardDoors(id));
}

/** Door id covering tile (tx, ty) of a room, or null. */
export function cardDoorIdAt(roomId, tx, ty) {
  for (const d of getRoomCardDoors(roomId)) {
    if (d.tiles.some(([x, y]) => x === tx && y === ty)) return d.id;
  }
  return null;
}

/** Legacy save state: the old global flag without the per-door marker opens every door. */
export function isLegacyAllDoorsOpen(flags) {
  return Boolean(flags?.has('silph_card_door_open') && !flags.has('silph_card_doors_v2'));
}

/** Whether a door is open for the given story-flag Set. */
export function isCardDoorOpen(flags, doorId) {
  if (!flags) return false;
  if (flags.has('silph_saved')) return true;
  if (isLegacyAllDoorsOpen(flags)) return true;
  return flags.has(`silph_door_open_${doorId}`);
}

/** Flags to write when a door is unlocked (marker first, so the legacy flag is ignored from then on). */
export function cardDoorUnlockFlags(doorId) {
  return [SILPH_CARD_DOORS_V2_FLAG, silphDoorFlag(doorId)];
}
