import { describe, it, expect, afterEach } from 'vitest';
import {
  LEGACY_SILPH_CARD_DOOR_FLAG,
  SILPH_CARD_DOORS_V2_FLAG,
  silphDoorFlag,
  findCardDoorClusters,
  getRoomCardDoors,
  listAllCardDoors,
  cardDoorIdAt,
  isCardDoorOpen,
  isLegacyAllDoorsOpen,
  cardDoorUnlockFlags,
} from '../../src/world/dungeonBuilder/cardDoors.js';
import { POKERED_DUNGEONS, DUNGEON_TILES, decodeDungeonTiles } from '../../src/data/pokeredDungeonData.js';
import { createDefaultSave, writeSave, loadSave, clearSave } from '../../src/engine/saveSystem.js';

describe('Silph Co. card doors: ids', () => {
  it('maps every CARD_DOOR tile to exactly one door id', () => {
    let tileCount = 0;
    for (const [roomId, spec] of Object.entries(POKERED_DUNGEONS)) {
      const tiles = decodeDungeonTiles(roomId);
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i] !== DUNGEON_TILES.CARD_DOOR) continue;
        tileCount++;
        const id = cardDoorIdAt(roomId, i % spec.w, (i / spec.w) | 0);
        expect(id, `${roomId} tile ${i}`).toBeTruthy();
        expect(id.startsWith(`${roomId}_`)).toBe(true);
      }
    }
    const doors = listAllCardDoors();
    expect(doors.reduce((a, d) => a + d.tiles.length, 0)).toBe(tileCount);
    expect(new Set(doors.map((d) => d.id)).size).toBe(doors.length);
  });

  it('only Silph Co. floors have card doors, each door a 2-tile cluster', () => {
    const doors = listAllCardDoors();
    expect(doors.length).toBeGreaterThan(0);
    for (const d of doors) {
      expect(d.roomId.startsWith('silph_co_')).toBe(true);
      expect(d.tiles).toHaveLength(2);
    }
  });

  it('ids are anchored on the first tile in row-major order (stable)', () => {
    // silph_co_3f has two vertical doors at x=9 and x=17 spanning y=8..9.
    expect(getRoomCardDoors('silph_co_3f').map((d) => d.id)).toEqual(['silph_co_3f_9_8', 'silph_co_3f_17_8']);
    expect(cardDoorIdAt('silph_co_3f', 9, 9)).toBe('silph_co_3f_9_8');
    expect(cardDoorIdAt('silph_co_3f', 10, 9)).toBe(null);
    expect(getRoomCardDoors('not_a_room')).toEqual([]);
  });

  it('findCardDoorClusters groups 4-connected tiles only', () => {
    const D = 21;
    // 4x3 grid: a horizontal pair, and two diagonal singles (not connected to each other).
    const tiles = [D, D, 0, 0, 0, 0, D, 0, 0, 0, 0, D];
    const doors = findCardDoorClusters('r', tiles, 4, 3, D);
    expect(doors.map((d) => d.id)).toEqual(['r_0_0', 'r_2_1', 'r_3_2']);
    expect(doors[0].tiles).toEqual([[0, 0], [1, 0]]);
  });
});

describe('Silph Co. card doors: open state', () => {
  const [a, b] = getRoomCardDoors('silph_co_5f');

  it('a fresh save has every door closed', () => {
    const flags = new Set();
    for (const d of listAllCardDoors()) expect(isCardDoorOpen(flags, d.id)).toBe(false);
  });

  it('unlocking one door opens only that door, even if the legacy flag is added afterwards', () => {
    const flags = new Set(cardDoorUnlockFlags(a.id));
    flags.add(LEGACY_SILPH_CARD_DOOR_FLAG); // host interaction handler still writes the old flag
    expect(isCardDoorOpen(flags, a.id)).toBe(true);
    expect(isCardDoorOpen(flags, b.id)).toBe(false);
    expect(isLegacyAllDoorsOpen(flags)).toBe(false);
  });

  it('legacy save (global flag, no marker) maps to "all doors open"', () => {
    const flags = new Set([LEGACY_SILPH_CARD_DOOR_FLAG]);
    expect(isLegacyAllDoorsOpen(flags)).toBe(true);
    for (const d of listAllCardDoors()) expect(isCardDoorOpen(flags, d.id)).toBe(true);
  });

  it('rescuing the President opens every door', () => {
    const flags = new Set(['silph_saved']);
    for (const d of listAllCardDoors()) expect(isCardDoorOpen(flags, d.id)).toBe(true);
  });

  it('unlock flags put the marker first', () => {
    expect(cardDoorUnlockFlags('x')).toEqual([SILPH_CARD_DOORS_V2_FLAG, silphDoorFlag('x')]);
  });
});

describe('Silph Co. card doors: save/reload', () => {
  afterEach(() => clearSave());

  it('per-door flags survive a saveSystem round trip', () => {
    const [a, b] = getRoomCardDoors('silph_co_9f');
    const save = createDefaultSave();
    save.storyFlags = [...cardDoorUnlockFlags(a.id)];
    expect(writeSave(save)).toBe(true);
    const flags = new Set(loadSave().storyFlags);
    expect(isCardDoorOpen(flags, a.id)).toBe(true);
    expect(isCardDoorOpen(flags, b.id)).toBe(false);
  });

  it('an old save with only the global flag still loads with every door open', () => {
    const save = createDefaultSave();
    save.storyFlags = [LEGACY_SILPH_CARD_DOOR_FLAG];
    writeSave(save);
    const flags = new Set(loadSave().storyFlags);
    for (const d of listAllCardDoors()) expect(isCardDoorOpen(flags, d.id)).toBe(true);
  });
});
