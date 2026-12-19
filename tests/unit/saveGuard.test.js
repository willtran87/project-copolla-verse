import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameStateMachine, GS } from '../../src/game/gameState.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

/** A machine + a recording save writer that snapshots `env.room` at write time. */
function setup(initial = {}) {
  const env = { mode: 'OVERWORLD', overlay: false, cutscene: false, room: 'overworld', ...initial };
  const gs = createGameStateMachine({
    getMode: () => env.mode,
    overlayProbe: () => env.overlay,
    cutsceneProbe: () => env.cutscene,
  });
  const writes = [];
  gs.setSaveWriter((showToast) => {
    writes.push({ showToast, mode: env.mode, room: env.room });
    return true;
  });
  /** What the state.mode setter does. */
  const setMode = (m) => {
    env.mode = m;
    gs.notifyModeChange();
  };
  return { env, gs, writes, setMode };
}

describe('save guard: saveGame() writes only in stable field states', () => {
  it('writes at once in FIELD, OVERLAY (Start Menu Save) and FIELD_SCRIPT', () => {
    const { env, gs, writes } = setup();
    expect(gs.requestSave()).toEqual({ status: 'written', ok: true });
    env.overlay = true;
    expect(gs.requestSave({ showToast: true }).status).toBe('written');
    env.overlay = false;
    gs.hold(GS.FIELD_SCRIPT, 'nurseHeal');
    expect(gs.requestSave().status).toBe('written');
    expect(writes.map((w) => w.showToast)).toEqual([false, true, false]);
  });

  for (const mode of ['BATTLE', 'EVOLUTION', 'HALL_OF_FAME', 'OPENING', 'PROF_INTRO', 'STARTER']) {
    it(`defers in ${mode} and writes once the field is back`, async () => {
      const { gs, writes, setMode } = setup({ mode });
      expect(gs.requestSave()).toEqual({ status: 'deferred', ok: false });
      expect(gs.requestSave()).toEqual({ status: 'deferred', ok: false });
      await flush();
      expect(writes).toHaveLength(0);
      expect(gs.hasPendingSave()).toBe(true);
      setMode('INTERIOR');
      await flush();
      expect(writes).toHaveLength(1); // two requests -> one write
      expect(writes[0].mode).toBe('INTERIOR');
      expect(gs.hasPendingSave()).toBe(false);
    });
  }

  it('defers during a TRANSITION and writes when it is released', async () => {
    const { gs, writes } = setup();
    const release = gs.hold(GS.TRANSITION, 'roomFade');
    expect(gs.requestSave().status).toBe('deferred');
    await flush();
    expect(writes).toHaveLength(0);
    release();
    await flush();
    expect(writes).toHaveLength(1);
  });

  it('never flushes synchronously inside a mode change (the room is swapped after the mode)', async () => {
    const { env, gs, writes, setMode } = setup({ mode: 'BATTLE', room: 'battle' });
    gs.requestSave();
    // enterInterior(): mode first, then the room swap, all in one synchronous call.
    setMode('INTERIOR');
    env.room = 'viridian_forest';
    expect(writes).toHaveLength(0);
    await flush();
    expect(writes).toEqual([{ showToast: false, mode: 'INTERIOR', room: 'viridian_forest' }]);
  });

  it('stays deferred when the field is passed through on the way to another unstable mode', async () => {
    const { gs, writes, setMode } = setup({ mode: 'BATTLE' });
    gs.requestSave();
    setMode('INTERIOR'); // restoreLocation()
    setMode('EVOLUTION'); // ...then an evolution starts in the same tick
    await flush();
    expect(writes).toHaveLength(0);
    setMode('OVERWORLD');
    await flush();
    expect(writes).toHaveLength(1);
  });

  it('a deferred request keeps the strongest showToast', async () => {
    const { gs, writes, setMode } = setup({ mode: 'HALL_OF_FAME' });
    gs.requestSave({ showToast: true });
    gs.requestSave({ showToast: false });
    setMode('OVERWORLD');
    await flush();
    expect(writes).toEqual([{ showToast: true, mode: 'OVERWORLD', room: 'overworld' }]);
  });

  it('update() also flushes (per-frame safety net)', () => {
    const { env, gs, writes } = setup({ mode: 'BATTLE' });
    gs.requestSave();
    env.mode = 'OVERWORLD'; // changed without notifying
    gs.update(1 / 60);
    expect(writes).toHaveLength(1);
  });

  it('cancelPendingSave() drops a queued save (back to the title screen)', async () => {
    const { gs, writes, setMode } = setup({ mode: 'BATTLE' });
    gs.requestSave();
    gs.cancelPendingSave();
    setMode('OVERWORLD');
    await flush();
    expect(writes).toHaveLength(0);
  });

  it('a failing writer reports failed, not written', () => {
    const { gs } = setup();
    gs.setSaveWriter(() => false);
    expect(gs.requestSave()).toEqual({ status: 'failed', ok: false });
  });

  it('without a writer the request waits', async () => {
    const gs = createGameStateMachine({ getMode: () => 'OVERWORLD' });
    expect(gs.requestSave().status).toBe('deferred');
    const writes = [];
    gs.setSaveWriter(() => writes.push(1) > 0);
    gs.update(0);
    expect(writes).toHaveLength(1);
  });
});

describe('save guard: saveGame() is the only writer', () => {
  const ROOT = path.resolve(__dirname, '../..');
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) return d.name === 'dev' ? [] : walk(p);
      return d.name.endsWith('.js') ? [p] : [];
    });

  it('no game module calls writeSave() except saveFlow.js (and saveSystem.js itself)', () => {
    const offenders = [];
    for (const file of walk(path.join(ROOT, 'src'))) {
      const rel = path.relative(ROOT, file).split(path.sep).join('/');
      if (rel === 'src/engine/saveSystem.js' || rel === 'src/flows/saveFlow.js') continue;
      const src = fs
        .readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      if (/\bwriteSave\s*\(/.test(src)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  it('saveFlow.js calls writeSave() only from the writer the machine runs', () => {
    const src = fs
      .readFileSync(path.join(ROOT, 'src/flows/saveFlow.js'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(src.match(/\bwriteSave\s*\(/g)).toHaveLength(1);
    expect(src).toMatch(/gameState\.setSaveWriter\(writeSaveNow\)/);
    expect(src).toMatch(/export function saveGame\([^)]*\)\s*\{\s*return gameState\.requestSave\(/);
  });
});
