import { describe, it, expect, beforeEach } from 'vitest';
import {
  SAVE_KEY,
  MANUAL_SAVE_KEY,
  MANUAL_SAVE_BACKUP_KEYS,
  createDefaultSave,
  writeSave,
  loadSave,
  hasSave,
  clearSave,
  listSaveSlots,
  peekSaveSlot,
  getLastLoadInfo,
  exportSaveJson,
  importSaveJson,
} from '../../src/engine/saveSystem.js';
import { createGameStateMachine } from '../../src/game/gameState.js';

function makeState(name, extra = {}) {
  return { ...createDefaultSave(), locationId: 'house_1f', playerName: name, ...extra };
}

beforeEach(() => {
  localStorage.clear();
});

describe('save slots: independent manual and auto slots', () => {
  it('stores auto and manual saves in separate keys without overwriting each other', () => {
    expect(writeSave(makeState('MANUAL_JOE', { money: 1234, locationId: 'prof_lab' }), { slot: 'manual' })).toBe(true);
    expect(writeSave(makeState('AUTO_JOE', { money: 5678, locationId: 'viridian_city' }), { slot: 'auto' })).toBe(true);

    expect(localStorage.getItem(MANUAL_SAVE_KEY)).not.toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull();

    expect(loadSave({ slot: 'manual' }).playerName).toBe('MANUAL_JOE');
    expect(getLastLoadInfo().slot).toBe('manual');
    expect(loadSave({ slot: 'auto' }).playerName).toBe('AUTO_JOE');
    expect(getLastLoadInfo().slot).toBe('auto');

    // Subsequent autosaves leave the intentional manual slot untouched
    expect(writeSave(makeState('AUTO_JOE_2', { money: 9999 }))).toBe(true);
    expect(loadSave({ slot: 'manual' }).money).toBe(1234);
    expect(loadSave({ slot: 'auto' }).money).toBe(9999);
  });

  it('hasSave checks a specific slot or any slot when omitted', () => {
    expect(hasSave()).toBe(false);
    expect(hasSave('manual')).toBe(false);
    expect(hasSave('auto')).toBe(false);

    writeSave(makeState('ONLY_MANUAL'), { slot: 'manual' });
    expect(hasSave()).toBe(true);
    expect(hasSave('manual')).toBe(true);
    expect(hasSave('auto')).toBe(false);
  });

  it('clearSave({ slot: "auto" }) preserves the intentional manual save slot', () => {
    writeSave(makeState('KEEP_ME'), { slot: 'manual' });
    writeSave(makeState('CLEAR_ME'), { slot: 'auto' });

    clearSave({ slot: 'auto' });
    expect(hasSave('auto')).toBe(false);
    expect(hasSave('manual')).toBe(true);
    expect(loadSave({ slot: 'manual' }).playerName).toBe('KEEP_ME');

    clearSave();
    expect(hasSave()).toBe(false);
    expect(hasSave('manual')).toBe(false);
  });

  it('rotates independent backups for the manual slot and recovers from corruption', () => {
    writeSave(makeState('M1'), { slot: 'manual' });
    writeSave(makeState('M2'), { slot: 'manual' });
    expect(JSON.parse(localStorage.getItem(MANUAL_SAVE_BACKUP_KEYS[0])).playerName).toBe('M1');

    localStorage.setItem(MANUAL_SAVE_KEY, '{corrupt');
    const recovered = loadSave({ slot: 'manual' });
    expect(recovered.playerName).toBe('M1');
    expect(getLastLoadInfo()).toMatchObject({ slot: 'manual', source: 'backup1', usedBackup: true });
  });

  it('listSaveSlots / peekSaveSlot inspect both slots without mutating lastLoadInfo', () => {
    writeSave(makeState('AUTO_ONE', { badges: ['boulder_badge'] }), { slot: 'auto' });
    writeSave(makeState('MANUAL_ONE', { badges: ['boulder_badge', 'cascade_badge'] }), { slot: 'manual' });

    loadSave({ slot: 'auto' });
    const beforeInfo = getLastLoadInfo();

    const slots = listSaveSlots();
    expect(slots.manual?.summary.playerName).toBe('MANUAL_ONE');
    expect(slots.manual?.summary.badgeCount).toBe(2);
    expect(slots.auto?.summary.playerName).toBe('AUTO_ONE');
    expect(slots.auto?.summary.badgeCount).toBe(1);
    expect(peekSaveSlot('manual')?.state.playerName).toBe('MANUAL_ONE');

    expect(getLastLoadInfo()).toEqual(beforeInfo);
  });

  it('exportSaveJson falls back to manual slot when auto is empty, and importSaveJson supports target slot', () => {
    writeSave(makeState('MANUAL_EXPORT'), { slot: 'manual' });
    const json = exportSaveJson();
    expect(json).not.toBeNull();
    expect(JSON.parse(json).save.playerName).toBe('MANUAL_EXPORT');

    clearSave();
    const res = importSaveJson(json, { slot: 'manual' });
    expect(res.ok).toBe(true);
    expect(hasSave('manual')).toBe(true);
    expect(hasSave('auto')).toBe(false);
  });

  it('gameState.requestSave forwards explicit slot and upgrades deferred auto -> manual', async () => {
    let mode = 'OVERWORLD';
    const writes = [];
    const gs = createGameStateMachine({ getMode: () => mode });
    gs.setSaveWriter((showToast, slot) => {
      writes.push({ showToast, slot });
      return true;
    });

    gs.requestSave({ showToast: false, slot: 'auto' });
    gs.requestSave({ showToast: true, slot: 'manual' });
    expect(writes).toEqual([
      { showToast: false, slot: 'auto' },
      { showToast: true, slot: 'manual' },
    ]);

    writes.length = 0;
    mode = 'BATTLE';
    gs.requestSave({ showToast: false, slot: 'auto' });
    gs.requestSave({ showToast: true, slot: 'manual' });
    gs.requestSave({ showToast: false, slot: 'auto' });
    mode = 'OVERWORLD';
    gs.notifyModeChange();
    await new Promise((r) => setTimeout(r, 0));
    expect(writes).toEqual([{ showToast: true, slot: 'manual' }]);
  });
});
