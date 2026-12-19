// Audio content coverage: every species has a cry, and every music track id the game asks for
// resolves to real music data. Loads the real modules in Node (audio.js has no import-time DOM use).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll } from 'vitest';
import { SPECIES } from '../../src/data/creatures.js';
import { POKERED_CRY_DATA, POKERED_BASE_CRIES } from '../../src/data/pokeredCryData.js';
import { POKERED_MUSIC_DATA } from '../../src/data/pokeredMusicData.js';
import { CRY_PROFILES, TRACKS, ensureMusicDataLoaded, getCompiledTrack } from '../../src/engine/audio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'src');

function listJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name !== 'dev') listJs(full, out);
    } else if (ent.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

const QUOTED = /['"]([A-Za-z][A-Za-z0-9_]*)['"]/g;

/**
 * Every music track id the source can request, with where it came from:
 *  - string literals inside playMusic(...) / playJingle(...) calls,
 *  - trainer `encounterMusic:` / `battleMusic:` fields,
 *  - src/game/music.js lookups (`return '...'`, ['prefix', 'track'] pairs, INTERIOR_TRACKS values),
 *  - ternary results in `const somethingTrack = cond ? 'a' : 'b'` expressions (a few lines).
 */
function collectTrackRefs() {
  const refs = new Map();
  const add = (id, where) => {
    if (!refs.has(id)) refs.set(id, where);
  };
  for (const file of listJs(SRC)) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    if (rel === 'src/engine/audio.js') continue; // the engine's own internals, not requests
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    const isMusicModule = rel === 'src/game/music.js';
    let inInteriorTracks = false;
    lines.forEach((line, i) => {
      const where = `${rel}:${i + 1}`;
      for (const call of line.matchAll(/play(?:Music|Jingle)\??\.?\(([^)]*)\)?/g)) {
        // Only the first argument: stop at the options object, if any.
        const firstArg = call[1].split('{')[0];
        for (const m of firstArg.matchAll(QUOTED)) add(m[1], where);
      }
      for (const m of line.matchAll(/\b(?:encounterMusic|battleMusic)\s*:\s*['"]([A-Za-z0-9_]+)['"]/g)) add(m[1], where);
      if (/\bconst\s+\w*Track\s*=/.test(line)) {
        // Only ternary results (`? 'a' : 'b'`), not strings used in the condition.
        const expr = lines.slice(i, i + 5).join(' ').split(';')[0];
        for (const m of expr.matchAll(/[?:]\s*['"]([A-Za-z][A-Za-z0-9_]*)['"]/g)) add(m[1], where);
      }
      if (isMusicModule) {
        for (const m of line.matchAll(/\breturn\s+['"]([A-Za-z0-9_]+)['"]/g)) add(m[1], where);
        for (const m of line.matchAll(/\[\s*['"][^'"]+['"]\s*,\s*['"]([A-Za-z0-9_]+)['"]\s*\]/g)) add(m[1], where);
        if (/INTERIOR_TRACKS\s*=\s*\{/.test(line)) inInteriorTracks = true;
        else if (inInteriorTracks && /^\s*\};?\s*$/.test(line)) inInteriorTracks = false;
        else if (inInteriorTracks) {
          for (const m of line.matchAll(/:\s*['"]([A-Za-z0-9_]+)['"]/g)) add(m[1], where);
        }
      }
    });
  }
  return refs;
}

describe('audio coverage: cries', () => {
  const speciesIds = Object.keys(SPECIES);

  it('has species to check', () => {
    expect(speciesIds.length).toBeGreaterThanOrEqual(151);
  });

  it('every species has a Pokered cry entry (with a valid base cry) or a CRY_PROFILES fallback', () => {
    const missing = speciesIds.filter((id) => {
      const cry = POKERED_CRY_DATA[id];
      const pokeredOk = Boolean(cry) && Number.isInteger(cry.baseCry) && Boolean(POKERED_BASE_CRIES[cry.baseCry]);
      return !pokeredOk && !CRY_PROFILES[id];
    });
    expect(missing).toEqual([]);
  });

  it('cry data has sane pitch / length values', () => {
    const bad = Object.entries(POKERED_CRY_DATA)
      .filter(([, c]) => !(Number.isFinite(c.pitch) && c.pitch >= 0 && c.pitch <= 255 && Number.isFinite(c.length) && c.length >= 0 && c.length <= 255))
      .map(([id]) => id);
    expect(bad).toEqual([]);
  });

  it('no cry entries for species that do not exist', () => {
    const stale = [...Object.keys(POKERED_CRY_DATA), ...Object.keys(CRY_PROFILES)].filter((id) => !SPECIES[id]);
    expect(stale).toEqual([]);
  });
});

describe('audio coverage: music tracks', () => {
  const refs = collectTrackRefs();

  beforeAll(async () => {
    await ensureMusicDataLoaded();
  });

  it('finds the track ids the game requests', () => {
    expect(refs.size).toBeGreaterThan(10);
    // Sanity: the scan sees the well-known call sites.
    for (const id of ['battle', 'title', 'surfing', 'routes4', 'meetMaleTrainer', 'gymVictory', 'pkmnHealed']) {
      expect(refs.has(id), id).toBe(true);
    }
  });

  it('every requested track id resolves to music data (or is "none")', () => {
    const unresolved = [];
    for (const [id, where] of refs) {
      if (id === 'none') continue;
      let track;
      try {
        track = getCompiledTrack(id);
      } catch (err) {
        unresolved.push(`${id} (${where}): ${err.message}`);
        continue;
      }
      if (!track) unresolved.push(`${id} (${where})`);
    }
    expect(unresolved).toEqual([]);
  });

  it('every Pokered track key the engine exposes has data in pokeredMusicData.js', () => {
    // TRACKS defines lazy getters for Pokered keys + aliases; each must compile from real data.
    const broken = Object.keys(TRACKS).filter((k) => {
      try {
        return !getCompiledTrack(k);
      } catch {
        return true;
      }
    });
    expect(broken).toEqual([]);
    expect(Object.keys(POKERED_MUSIC_DATA).length).toBeGreaterThan(0);
  });
});
