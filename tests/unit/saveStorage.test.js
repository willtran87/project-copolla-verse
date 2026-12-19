import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  SAVE_KEY,
  SAVE_TEMP_KEY,
  SAVE_BACKUP_KEYS,
  createDefaultSave,
  writeSave,
  loadSave,
  hasSave,
  clearSave,
  getLastLoadInfo,
} from '../../src/engine/saveSystem.js';

const [BAK1, BAK2] = SAVE_BACKUP_KEYS;

function stateNamed(name, extra = {}) {
  return { ...createDefaultSave(), locationId: 'house_1f', playerName: name, ...extra };
}

function nameAt(key) {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw).playerName : null;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('saveStorage: rotating backups', () => {
  it('first write creates only the primary', () => {
    expect(writeSave(stateNamed('A'))).toBe(true);
    expect(nameAt(SAVE_KEY)).toBe('A');
    expect(localStorage.getItem(BAK1)).toBeNull();
    expect(localStorage.getItem(BAK2)).toBeNull();
    expect(localStorage.getItem(SAVE_TEMP_KEY)).toBeNull();
  });

  it('keeps the previous two good saves as bak1 / bak2', () => {
    for (const n of ['A', 'B', 'C', 'D']) expect(writeSave(stateNamed(n))).toBe(true);
    expect(nameAt(SAVE_KEY)).toBe('D');
    expect(nameAt(BAK1)).toBe('C');
    expect(nameAt(BAK2)).toBe('B');
    expect(localStorage.getItem(SAVE_TEMP_KEY)).toBeNull();
  });

  it('a corrupt primary is not rotated into the backups', () => {
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    localStorage.setItem(SAVE_KEY, '{"broken');
    writeSave(stateNamed('C'));
    expect(nameAt(SAVE_KEY)).toBe('C');
    expect(nameAt(BAK1)).toBe('A');
  });

  it('clearSave removes the primary, the backups and any temp copy', () => {
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    writeSave(stateNamed('C'));
    localStorage.setItem(SAVE_TEMP_KEY, '{}');
    clearSave();
    for (const k of [SAVE_KEY, SAVE_TEMP_KEY, BAK1, BAK2]) expect(localStorage.getItem(k)).toBeNull();
    expect(loadSave()).toBeNull();
    expect(hasSave()).toBe(false);
  });
});

describe('saveStorage: backup fallback on load', () => {
  it('falls back to bak1 when the primary is corrupt, and reports it', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    localStorage.setItem(SAVE_KEY, '{"party": [');
    const s = loadSave();
    expect(s.playerName).toBe('A');
    const info = getLastLoadInfo();
    expect(info.source).toBe('backup1');
    expect(info.usedBackup).toBe(true);
    expect(info.corrupt).toEqual(['primary']);
    expect(hasSave()).toBe(true);
  });

  it('falls back to bak2 when both primary and bak1 are corrupt', () => {
    for (const n of ['A', 'B', 'C']) writeSave(stateNamed(n));
    localStorage.setItem(SAVE_KEY, 'garbage');
    localStorage.setItem(BAK1, '42');
    expect(loadSave().playerName).toBe('A');
    const info = getLastLoadInfo();
    expect(info.source).toBe('backup2');
    expect(info.corrupt).toEqual(['primary', 'backup1']);
  });

  it('falls back when the primary is missing but a backup exists', () => {
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    localStorage.removeItem(SAVE_KEY);
    expect(loadSave().playerName).toBe('A');
    expect(getLastLoadInfo().source).toBe('backup1');
  });

  it('loading from a backup does not rewrite storage; the next save restores the primary', () => {
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    localStorage.setItem(SAVE_KEY, 'garbage');
    const s = loadSave();
    expect(localStorage.getItem(SAVE_KEY)).toBe('garbage');
    // A second load (e.g. title screen summary, then Continue) still reports the backup.
    loadSave();
    expect(getLastLoadInfo().source).toBe('backup1');
    writeSave(s);
    expect(nameAt(SAVE_KEY)).toBe('A');
    expect(nameAt(BAK1)).toBe('A');
    loadSave();
    expect(getLastLoadInfo()).toMatchObject({ source: 'primary', usedBackup: false, corrupt: [] });
  });

  it('all copies corrupt -> null with every source listed', () => {
    localStorage.setItem(SAVE_KEY, 'x');
    localStorage.setItem(BAK1, 'y');
    localStorage.setItem(BAK2, 'null');
    expect(loadSave()).toBeNull();
    expect(getLastLoadInfo()).toMatchObject({ source: null, corrupt: ['primary', 'backup1', 'backup2'] });
    expect(hasSave()).toBe(false);
  });

  it('a migrating load keeps the pre-migration save as bak1', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 5, locationId: 'house_1f', playerName: 'OLD' }));
    loadSave();
    expect(getLastLoadInfo().rewritten).toBe(true);
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)).version).toBe(6);
    expect(JSON.parse(localStorage.getItem(BAK1))).toMatchObject({ version: 5, playerName: 'OLD' });
  });

  it('getLastLoadInfo returns a copy', () => {
    writeSave(stateNamed('A'));
    loadSave();
    const info = getLastLoadInfo();
    info.corrupt.push('tamper');
    expect(getLastLoadInfo().corrupt).toEqual([]);
  });
});

describe('saveStorage: failed writes keep the previous save', () => {
  it('temp write throwing leaves primary and backups untouched', () => {
    writeSave(stateNamed('A'));
    writeSave(stateNamed('B'));
    const before = {
      primary: localStorage.getItem(SAVE_KEY),
      bak1: localStorage.getItem(BAK1),
    };
    const real = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === SAVE_TEMP_KEY) throw new Error('disk on fire');
      return real(k, v);
    });
    expect(writeSave(stateNamed('C'))).toBe(false);
    expect(localStorage.getItem(SAVE_KEY)).toBe(before.primary);
    expect(localStorage.getItem(BAK1)).toBe(before.bak1);
    expect(localStorage.getItem(SAVE_TEMP_KEY)).toBeNull();
    expect(loadSave().playerName).toBe('B');
  });

  it('temp write that silently truncates fails verification and keeps the old save', () => {
    writeSave(stateNamed('A'));
    const real = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === SAVE_TEMP_KEY) return real(k, String(v).slice(0, 20));
      return real(k, v);
    });
    expect(writeSave(stateNamed('B'))).toBe(false);
    expect(nameAt(SAVE_KEY)).toBe('A');
    expect(localStorage.getItem(SAVE_TEMP_KEY)).toBeNull();
  });

  it('quota errors drop the oldest backup and retry once', () => {
    for (const n of ['A', 'B', 'C']) writeSave(stateNamed(n));
    const real = localStorage.setItem.bind(localStorage);
    let thrown = false;
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === SAVE_TEMP_KEY && !thrown) {
        thrown = true;
        const err = new Error('full');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return real(k, v);
    });
    expect(writeSave(stateNamed('D'))).toBe(true);
    expect(nameAt(SAVE_KEY)).toBe('D');
    expect(nameAt(BAK1)).toBe('C');
    // bak2 (A) was sacrificed, then refilled from the old bak1 (B) by the rotation.
    expect(nameAt(BAK2)).toBe('B');
  });

  it('primary write failure after rotation still leaves a loadable save', () => {
    writeSave(stateNamed('A'));
    const real = localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === SAVE_KEY) throw new Error('nope');
      return real(k, v);
    });
    expect(writeSave(stateNamed('B'))).toBe(false);
    vi.restoreAllMocks();
    expect(loadSave().playerName).toBe('A');
  });

  it('a non-serializable state fails cleanly', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeSave(stateNamed('A'));
    const s = stateNamed('B');
    s.options = { loop: null };
    s.options.loop = s.options;
    expect(writeSave(s)).toBe(false);
    expect(nameAt(SAVE_KEY)).toBe('A');
  });
});
