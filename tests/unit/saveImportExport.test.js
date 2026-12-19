import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  SAVE_KEY,
  SAVE_BACKUP_KEYS,
  SAVE_EXPORT_FORMAT,
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  writeSave,
  loadSave,
  exportSaveJson,
  exportSaveFilename,
  importSaveJson,
  summarizeSave,
} from '../../src/engine/saveSystem.js';
import { createCreatureInstance, computeStats } from '../../src/data/creatures.js';

function mon(speciesId, level) {
  const c = createCreatureInstance(speciesId, level);
  const stats = computeStats(speciesId, level, 'stoic');
  Object.assign(c, stats, { nature: 'stoic', hp: stats.maxHp });
  return c;
}

function richState() {
  const s = createDefaultSave();
  Object.assign(s, {
    playerName: 'ASH',
    locationId: 'viridian_city',
    party: [mon('bulbajoe', 12)],
    badges: ['boulder_badge', 'cascade_badge'],
    joedexCaught: new Set(['bulbajoe']),
    storyFlags: new Set(['got_joedex']),
    money: 4321,
    playTimeSec: 600,
    safari: { active: true, steps: 3, maxSteps: 500, balls: 30 },
    playerPos: { x: -12.5, z: 40 },
  });
  return s;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('save export', () => {
  it('returns null when there is no save', () => {
    expect(exportSaveJson()).toBeNull();
  });

  it('wraps the stored save in a tagged envelope', () => {
    writeSave(richState());
    const file = JSON.parse(exportSaveJson());
    expect(file.format).toBe(SAVE_EXPORT_FORMAT);
    expect(file.formatVersion).toBe(1);
    expect(typeof file.exportedAt).toBe('string');
    expect(file.save.version).toBe(CURRENT_SAVE_VERSION);
    expect(file.save.playerName).toBe('ASH');
    expect(Array.isArray(file.save.storyFlags)).toBe(true);
  });

  it('exports a live state when one is passed (no storage needed)', () => {
    const file = JSON.parse(exportSaveJson(richState()));
    expect(file.save.locationId).toBe('viridian_city');
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('exports the best backup when the primary is corrupt', () => {
    writeSave(richState());
    writeSave({ ...richState(), playerName: 'NEWER' });
    localStorage.setItem(SAVE_KEY, '{oops');
    expect(JSON.parse(exportSaveJson()).save.playerName).toBe('ASH');
  });

  it('builds a dated .json filename', () => {
    expect(exportSaveFilename(new Date(2026, 11, 19, 9, 5))).toBe('copolla-verse-save-2026-12-19-0905.json');
  });
});

describe('save import', () => {
  it('export -> clear -> import round-trips every field', () => {
    const original = richState();
    writeSave(original);
    const before = loadSave();
    const text = exportSaveJson();
    localStorage.clear();
    const res = importSaveJson(text);
    expect(res.ok).toBe(true);
    expect(res.written).toBe(true);
    const after = loadSave();
    for (const k of Object.keys(before)) {
      if (k === 'savedAt') continue;
      if (k === 'party') {
        expect(after.party.map((c) => [c.uid, c.speciesId, c.level, c.hp, c.moves.length])).toEqual(
          before.party.map((c) => [c.uid, c.speciesId, c.level, c.hp, c.moves.length])
        );
        continue;
      }
      expect(after[k], k).toEqual(before[k]);
    }
  });

  it('the save being replaced is kept as backup 1', () => {
    writeSave({ ...richState(), playerName: 'CURRENT' });
    const text = exportSaveJson({ ...richState(), playerName: 'IMPORTED' });
    expect(importSaveJson(text).ok).toBe(true);
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)).playerName).toBe('IMPORTED');
    expect(JSON.parse(localStorage.getItem(SAVE_BACKUP_KEYS[0])).playerName).toBe('CURRENT');
  });

  it('accepts a bare raw save (what localStorage holds) and migrates old versions', () => {
    const res = importSaveJson(JSON.stringify({ version: 3, locationId: 'verdant_gym', playerName: 'OLD' }));
    expect(res.ok).toBe(true);
    expect(res.fromVersion).toBe(3);
    expect(res.state.locationId).toBe('pewter_gym');
    expect(res.state.version).toBe(CURRENT_SAVE_VERSION);
  });

  it('write: false validates without touching storage', () => {
    writeSave({ ...richState(), playerName: 'KEEP' });
    const before = localStorage.getItem(SAVE_KEY);
    const res = importSaveJson(exportSaveJson({ ...richState(), playerName: 'NEW' }), { write: false });
    expect(res.ok).toBe(true);
    expect(res.written).toBe(false);
    expect(res.summary.playerName).toBe('NEW');
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  });

  it('returns a summary for the confirm prompt', () => {
    const res = importSaveJson(exportSaveJson(richState()), { write: false });
    expect(res.summary).toMatchObject({ playerName: 'ASH', badgeCount: 2, partyCount: 1, caughtCount: 1, playTimeSec: 600 });
    expect(summarizeSave(null).playerName).toBe('JOE');
  });

  it.each([
    ['empty string', '', /empty/i],
    ['whitespace', '   \n', /empty/i],
    ['invalid JSON', '{"party": [', /not valid JSON/i],
    ['a number', '42', /a number/],
    ['a string', '"save"', /a string/],
    ['null', 'null', /null/],
    ['an array', '[1,2]', /a list/],
    ['unknown format', JSON.stringify({ format: 'other-game', save: {} }), /Unrecognised file format/],
    ['envelope without save', JSON.stringify({ format: 'copolla-verse-save', save: 5 }), /no save data/],
    ['no location or party', JSON.stringify({ playerName: 'X' }), /does not look like/],
    ['newer version', JSON.stringify({ version: 999, locationId: 'x' }), /newer version/],
    ['bad version', JSON.stringify({ version: 'abc', locationId: 'x' }), /invalid version/],
  ])('rejects %s', (_label, text, pattern) => {
    const res = importSaveJson(text);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(pattern);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('rejects non-string input', () => {
    expect(importSaveJson(undefined).ok).toBe(false);
    expect(importSaveJson({ locationId: 'x' }).ok).toBe(false);
  });

  it.each([
    ['party', 'nope', /"party" should be a list \(got string\)/],
    ['money', 'lots', /"money" should be a number \(got string\)/],
    ['storyFlags', { a: 1 }, /"storyFlags" should be a list \(got object\)/],
    ['playerName', 7, /"playerName" should be text \(got number\)/],
    ['hasStarter', 'yes', /"hasStarter" should be true\/false/],
    ['bag', [], /"bag" should be an object \(got array\)/],
    ['safari', 'x', /"safari" should be an object or null/],
  ])('rejects a wrongly typed %s with a clear error', (key, value, pattern) => {
    const base = { version: CURRENT_SAVE_VERSION, locationId: 'house_1f', [key]: value };
    const res = importSaveJson(JSON.stringify(base));
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/damaged/);
    expect(res.error).toMatch(pattern);
  });

  it('lists at most three type errors plus a count', () => {
    const res = importSaveJson(
      JSON.stringify({ locationId: 'x', party: 1, pcBox: 1, money: 'a', coins: 'b', bag: 1 })
    );
    expect(res.error).toMatch(/\(\+2 more\)/);
  });

  it('rejects oversized files', () => {
    const res = importSaveJson(' '.repeat(5 * 1024 * 1024 + 1) + '{}');
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/too large/);
  });

  it('reports a storage failure instead of claiming success', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const res = importSaveJson(JSON.stringify({ locationId: 'house_1f' }));
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/could not be written/);
  });

  it('an imported all-fainted party arrives healed', () => {
    const s = richState();
    s.party[0].hp = 0;
    const res = importSaveJson(exportSaveJson(s), { write: false });
    expect(res.state.party[0].hp).toBe(res.state.party[0].maxHp);
  });
});
