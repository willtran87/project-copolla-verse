import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bindWorldState,
  createWorldStateView,
  liveArraySet,
  setStoryFlag,
  subscribe,
  worldStateDescriptors,
} from '../../src/game/store.js';
import { createDefaultSave, loadSave, writeSave } from '../../src/engine/saveSystem.js';
import { worldStateMethods } from '../../src/world/overworld/worldState.js';

/** A game-state-shaped object, like src/game/state.js after applySaveData(). */
function freshState() {
  const s = createDefaultSave();
  s.mode = 'OVERWORLD';
  s.party = [{ speciesId: 'pyrojoe', level: 12, hp: 0 }, { speciesId: 'aquajoe', level: 9, hp: 20 }];
  return s;
}

/** Mimics applySaveData(): every Set on `state` is replaced by a new one. */
function reloadInto(state, saved) {
  Object.assign(state, saved);
  for (const k of ['storyFlags', 'defeatedTrainers', 'defeatedStatics', 'cutBushesCleared', 'pushedBoulders', 'hiddenItemsFound']) {
    state[k] = new Set(state[k] || []);
  }
}

describe('store: world view reads and writes the one state', () => {
  let state;
  let view;
  beforeEach(() => {
    state = freshState();
    view = createWorldStateView(() => state);
  });

  it('a flag set through the view (InteriorManager._setStoryFlag) is in state immediately', () => {
    view.storyFlags.add('mansion_switch_on');
    expect(state.storyFlags.has('mansion_switch_on')).toBe(true);
    view.storyFlags.delete('mansion_switch_on');
    expect(state.storyFlags.has('mansion_switch_on')).toBe(false);
  });

  it('puzzle progress written by the world (cut bush, boulder, defeated trainer) lands in state', () => {
    view.cutBushesCleared.add('cut_r9');
    view.pushedBoulders.add('seafoam_b1');
    view.defeatedTrainers.add('route_3_youngster');
    view.defeatedStatics.add('static_snorlax');
    expect([...state.cutBushesCleared]).toContain('cut_r9');
    expect([...state.pushedBoulders]).toContain('seafoam_b1');
    expect(state.defeatedTrainers.has('route_3_youngster')).toBe(true);
    expect(state.defeatedStatics.has('static_snorlax')).toBe(true);
  });

  it('follows state when its Sets are replaced (Continue / applySaveData)', () => {
    const before = view.storyFlags;
    state.storyFlags = new Set(['loaded_flag']);
    expect(view.storyFlags).not.toBe(before);
    expect(view.storyFlags.has('loaded_flag')).toBe(true);
    view.storyFlags.add('after_load');
    expect(state.storyFlags.has('after_load')).toBe(true);
  });

  it('assigning a collection keeps the live Set (no copy split)', () => {
    const live = state.storyFlags;
    view.storyFlags = ['a', 'b'];
    expect(state.storyFlags).toBe(live);
    expect([...live]).toEqual(['a', 'b']);
  });

  it('converts a legacy array field to a live Set in place', () => {
    state.storyFlags = ['legacy'];
    expect(view.storyFlags).toBeInstanceOf(Set);
    expect(state.storyFlags).toBe(view.storyFlags);
    expect(view.storyFlags.has('legacy')).toBe(true);
  });

  it('badges / keyItems stay arrays in state but read like Sets', () => {
    state.badges = ['boulder_badge'];
    state.keyItems = ['town_map'];
    expect(view.badges.has('boulder_badge')).toBe(true);
    expect(view.badges.size).toBe(1);
    expect(view.badgeCount).toBe(1);
    view.keyItems.add('card_key'); // interiors puzzles.pickupSilphCardKey
    view.keyItems.add('card_key');
    expect(state.keyItems).toEqual(['town_map', 'card_key']);
    expect([...view.keyItems]).toEqual(['town_map', 'card_key']);
    expect(view.keyItems.delete('town_map')).toBe(true);
    expect(state.keyItems).toEqual(['card_key']);
    // removeKeyItem() replaces the array: the view follows.
    state.keyItems = [];
    expect(view.keyItems.has('card_key')).toBe(false);
    expect(Array.isArray(state.keyItems)).toBe(true);
    // A Set-valued field is returned as-is.
    state.badges = new Set(['x']);
    expect(liveArraySet(state, 'badges')).toBe(state.badges);
  });

  it('scalars are live; derived values are computed', () => {
    state.hasStarter = true;
    state.playerName = 'ASH';
    state.repelSteps = 42.7;
    expect(view.hasStarter).toBe(true);
    expect(view.playerName).toBe('ASH');
    expect(view.repelSteps).toBe(42);
    expect(view.leadLevel).toBe(9); // first conscious party member
    view.labRivalDone = 1; // interiorCutscenes playLabRivalExit
    expect(state.labRivalDone).toBe(true);
    view.leadLevel = 99; // ignored
    view.badgeCount = 99; // ignored
    expect(view.leadLevel).toBe(9);
  });

  it('worldStateDescriptors rejects unknown keys', () => {
    expect(() => worldStateDescriptors(() => state, ['nope'])).toThrow();
  });

  it('setStoryFlag notifies subscribers only on a change', () => {
    const seen = [];
    const off = subscribe((c) => seen.push(c));
    expect(setStoryFlag(state, 'bill_helped')).toBe(true);
    expect(setStoryFlag(state, 'bill_helped')).toBe(false);
    expect(setStoryFlag(state, 'bill_helped', false)).toBe(true);
    off();
    setStoryFlag(state, 'other');
    expect(seen).toEqual([
      { key: 'storyFlags', id: 'bill_helped', value: true },
      { key: 'storyFlags', id: 'bill_helped', value: false },
    ]);
  });

  it('a subscriber that throws does not break the others', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ok = vi.fn();
    const offA = subscribe(() => {
      throw new Error('bad');
    });
    const offB = subscribe(ok);
    setStoryFlag(state, 'x');
    expect(ok).toHaveBeenCalledOnce();
    offA();
    offB();
    err.mockRestore();
  });
});

describe('store: world-layer writes persist through save / load', () => {
  it('flags and puzzle progress written through the view survive writeSave -> loadSave -> reload', () => {
    const state = freshState();
    const view = createWorldStateView(() => state);
    // What the interior puzzles do (no host sync in between).
    view.storyFlags.add('mansion_switch_on');
    view.storyFlags.add('seafoam_current_off');
    view.cutBushesCleared.add('cut_celadon');
    view.pushedBoulders.add('victory_road_b2');
    view.keyItems.add('card_key');
    expect(writeSave(state)).toBe(true);

    const loaded = loadSave();
    expect(loaded.storyFlags.has('mansion_switch_on')).toBe(true);
    expect(loaded.storyFlags.has('seafoam_current_off')).toBe(true);
    expect(loaded.cutBushesCleared.has('cut_celadon')).toBe(true);
    expect(loaded.pushedBoulders.has('victory_road_b2')).toBe(true);

    // Continue: state's Sets are replaced; the same (still bound) view sees the loaded data.
    const sameState = freshState();
    const boundView = createWorldStateView(() => sameState);
    reloadInto(sameState, loaded);
    expect(boundView.storyFlags.has('mansion_switch_on')).toBe(true);
    expect(boundView.pushedBoulders.has('victory_road_b2')).toBe(true);
    expect(boundView.keyItems.has('card_key')).toBe(true);
  });
});

describe('store: Overworld bound to the store (worldState.js)', () => {
  /** The smallest Overworld `this` the worldState methods need. */
  function fakeOverworld() {
    const ow = {
      trainerEntities: [{ data: { id: 'bug_catcher_1' }, inst: null }],
      storyEntities: [],
      cutBushEntities: [{ id: 'cut_r2', x: -150, z: 40, mesh: { visible: true } }],
      orbEntities: [],
      staticEntities: [],
      worldGateEntities: [],
      // the constructor's private copies (replaced by bindStore)
      storyFlags: new Set(['stale']),
      defeatedTrainers: new Set(),
      defeatedStatics: new Set(),
      cutBushesCleared: new Set(),
      hiddenItemsFound: new Set(),
      badges: new Set(),
      keyItems: new Set(),
      hasStarter: true,
      hallOfFame: false,
      active: false,
      setNames() {},
      setBikeActive() {},
      setSurfActive() {},
      markStaticDefeated(id) {
        this.defeatedStatics.add(id);
      },
      _updateInteractionPrompt() {},
      _updateVisibilityCulling() {},
    };
    for (const [k, fn] of Object.entries(worldStateMethods)) ow[k] = fn;
    return ow;
  }
  const KEYS = ['storyFlags', 'defeatedTrainers', 'defeatedStatics', 'cutBushesCleared', 'hiddenItemsFound', 'badges', 'keyItems', 'hasStarter', 'hallOfFame'];

  it('marks written by the overworld go straight into state; sync never replaces state Sets', () => {
    const state = freshState();
    state.hasStarter = false;
    const ow = fakeOverworld();
    ow.bindStore(worldStateDescriptors(() => state, KEYS));
    expect(ow.storyFlags).toBe(state.storyFlags);
    expect(ow.storyFlags.has('stale')).toBe(false);
    expect(ow.hasStarter).toBe(false);

    ow.markTrainerDefeated('bug_catcher_1');
    ow.markCutBushCleared('cut_r2');
    ow.markHiddenItemCollected('hidden_potion_r1');
    expect(state.defeatedTrainers.has('bug_catcher_1')).toBe(true);
    expect(state.cutBushesCleared.has('cut_r2')).toBe(true);
    expect(state.hiddenItemsFound.has('hidden_potion_r1')).toBe(true);

    const sets = ['storyFlags', 'defeatedTrainers', 'defeatedStatics', 'cutBushesCleared', 'hiddenItemsFound'].map((k) => state[k]);
    // The host's refresh (syncOverworldState) passes copies of old data: they must be ignored.
    ow.syncWorldState({ storyFlags: new Set(), defeatedTrainers: [], cutBushesCleared: [], hasStarter: true });
    expect(['storyFlags', 'defeatedTrainers', 'defeatedStatics', 'cutBushesCleared', 'hiddenItemsFound'].map((k) => state[k])).toEqual(sets);
    expect(state.defeatedTrainers.has('bug_catcher_1')).toBe(true);
    expect(state.hasStarter).toBe(false);
    expect(ow.trainerEntities[0].defeated).toBe(true);
    expect(ow.cutBushEntities[0].mesh.visible).toBe(false);
  });

  it('a flag the host sets is visible to the overworld with no sync call', () => {
    const state = freshState();
    const ow = fakeOverworld();
    bindWorldState(ow, () => state, KEYS);
    state.storyFlags.add('ss_anne_departed');
    state.badges.push('cascade_badge');
    expect(ow.storyFlags.has('ss_anne_departed')).toBe(true);
    expect(ow.badges.has('cascade_badge')).toBe(true);
  });
});
