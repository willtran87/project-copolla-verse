// Battle engine / presentation split: the rules modules must stay free of three.js and the DOM,
// the turn state machine must keep the `busy` contract battleUI and main.js rely on, and the
// pure helpers that moved out of BattleScene keep their behaviour.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BattleScene, TURN_PHASE } from '../../src/battle/battleScene.js';
import { resolveTrainerPartyDefs } from '../../src/battle/engine/trainerParty.js';
import { getCounterStarter, getEvolvedStarter } from '../../src/data/trainers.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ENGINE_DIR = join(ROOT, 'src/battle/engine');
const engineFiles = readdirSync(ENGINE_DIR).filter((f) => f.endsWith('.js'));

const importsOf = (file) =>
  [...readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map(
    (m) => m[1]
  );

/** Every bare package and every source file reachable from `entry` through static imports. */
function importClosure(entry) {
  const files = new Set();
  const packages = new Set();
  const walk = (file) => {
    if (files.has(file)) return;
    files.add(file);
    for (const spec of importsOf(file)) {
      if (!spec.startsWith('.')) {
        packages.add(spec);
        continue;
      }
      const target = resolve(dirname(file), spec);
      if (existsSync(target)) walk(target);
    }
  };
  walk(entry);
  return { files, packages };
}

describe('battle rules boundary (src/battle/engine)', () => {
  it('has the expected rules modules', () => {
    expect(engineFiles).toEqual(
      expect.arrayContaining(['battleState.js', 'turnFlow.js', 'attack.js', 'supportMoves.js', 'damage.js'])
    );
  });

  it.each(engineFiles)('%s never reaches three.js or presentation code through imports', (f) => {
    const { files, packages } = importClosure(join(ENGINE_DIR, f));
    expect([...packages]).not.toContain('three');
    const rel = [...files].map((p) => p.slice(ROOT.length + 1).replace(/\\/g, '/'));
    const presentation = rel.filter(
      (p) =>
        p.startsWith('src/battle/presentation/') ||
        p.startsWith('src/engine/') ||
        /src\/battle\/(battleVfx|battleArenaEnv|bespokeVfx|skillChoreography|vfx\w*)\.js$/.test(p) ||
        p.startsWith('src/ui/')
    );
    expect(presentation).toEqual([]);
  });

  it.each(engineFiles)('%s does not touch the DOM, timers or three.js globals directly', (f) => {
    const src = readFileSync(join(ENGINE_DIR, f), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    expect(src).not.toMatch(
      /\b(document|window|requestAnimationFrame|setTimeout|setInterval|THREE|instantiateModel)\b/
    );
    // Scene graph and camera belong to the presenter.
    expect(src).not.toMatch(/this\.(camera|group|scene|camTarget\w*)\b/);
  });
});

describe('turn state machine', () => {
  const make = (phase = TURN_PHASE.CHOOSING) => {
    const s = Object.create(BattleScene.prototype);
    s.turnPhase = phase;
    s.active = true;
    s._animDepth = 0;
    s._battleEpoch = 1;
    return s;
  };

  it('busy is true only while RESOLVING or ANIMATING', () => {
    expect(make(TURN_PHASE.CHOOSING).busy).toBe(false);
    expect(make(TURN_PHASE.RESOLVING).busy).toBe(true);
    expect(make(TURN_PHASE.ANIMATING).busy).toBe(true);
    expect(make(TURN_PHASE.END).busy).toBe(false);
  });

  it('assigning busy moves CHOOSING <-> RESOLVING and keeps ANIMATING', () => {
    const s = make();
    s.busy = true;
    expect(s.turnPhase).toBe(TURN_PHASE.RESOLVING);
    s.turnPhase = TURN_PHASE.ANIMATING;
    s.busy = true;
    expect(s.turnPhase).toBe(TURN_PHASE.ANIMATING);
    s.busy = false;
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
  });

  it('END is sticky until the next battle and refuses input', () => {
    const ends = [];
    const s = make(TURN_PHASE.RESOLVING);
    s.callbacks = { onBattleEnd: (r) => ends.push(r.outcome) };
    s._finishBattle({ outcome: 'win' });
    expect(ends).toEqual(['win']);
    expect(s.turnPhase).toBe(TURN_PHASE.END);
    s.busy = false;
    s.busy = true;
    expect(s.turnPhase).toBe(TURN_PHASE.END);
    expect(s._acceptsInput()).toBe(false);
  });

  it('accepts input only in CHOOSING while active', () => {
    const s = make();
    expect(s._acceptsInput()).toBe(true);
    s.active = false;
    expect(s._acceptsInput()).toBe(false);
    for (const phase of [TURN_PHASE.RESOLVING, TURN_PHASE.ANIMATING, TURN_PHASE.END]) {
      const t = make(phase);
      expect(t._acceptsInput()).toBe(false);
    }
  });

  it('presentation waits flip RESOLVING -> ANIMATING -> RESOLVING (nested, stale epochs ignored)', async () => {
    const s = make(TURN_PHASE.RESOLVING);
    let r1;
    let r2;
    const p1 = s._trackAnimation(new Promise((r) => (r1 = r)));
    const p2 = s._trackAnimation(new Promise((r) => (r2 = r)));
    expect(s.turnPhase).toBe(TURN_PHASE.ANIMATING);
    expect(s.busy).toBe(true);
    r1();
    await p1;
    expect(s.turnPhase).toBe(TURN_PHASE.ANIMATING);
    r2();
    await p2;
    expect(s.turnPhase).toBe(TURN_PHASE.RESOLVING);

    // A wait from an older battle resolving late must not disturb the new battle's phase.
    let stale;
    const p3 = s._trackAnimation(new Promise((r) => (stale = r)));
    s._battleEpoch += 1;
    s._animDepth = 0;
    s.turnPhase = TURN_PHASE.CHOOSING;
    stale();
    await p3;
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
    expect(s._animDepth).toBe(0);
  });

  it('a wait started while CHOOSING does not make the battle busy', async () => {
    const s = make(TURN_PHASE.CHOOSING);
    let r;
    const p = s._trackAnimation(new Promise((res) => (r = res)));
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
    r();
    await p;
    expect(s.turnPhase).toBe(TURN_PHASE.CHOOSING);
  });
});

describe('resolveTrainerPartyDefs', () => {
  it('returns a copy of a plain trainer party', () => {
    const party = [{ speciesId: 'a', level: 3 }];
    const defs = resolveTrainerPartyDefs({ party });
    expect(defs).toEqual(party);
    expect(defs).not.toBe(party);
  });

  it('replaces the rival starter placeholder with the counter of the player starter', () => {
    const trainer = {
      usesRivalStarter: true,
      party: [
        { speciesId: 'x', level: 9 },
        { speciesId: 'pyrojoe', level: 12 },
      ],
    };
    const defs = resolveTrainerPartyDefs(trainer, { starterId: 'bulbajoe' });
    expect(defs[1]).toEqual({ speciesId: getCounterStarter('bulbajoe'), level: 12 });
    // Evolved player starters map back to their base form first.
    const fromParty = resolveTrainerPartyDefs(trainer, { party: [{ speciesId: 'hydrojoe' }] });
    expect(fromParty[1].speciesId).toBe(getCounterStarter('aquajoe'));
  });

  it('uses the evolved rival ace and an explicit rival starter', () => {
    const trainer = { usesRivalEvolvedStarter: true, party: [{ speciesId: 'x', level: 20 }] };
    const defs = resolveTrainerPartyDefs(trainer, { rivalStarterId: 'aquajoe' });
    expect(defs).toEqual([
      { speciesId: 'x', level: 20 },
      { speciesId: getEvolvedStarter('aquajoe'), level: 20 },
    ]);
  });

  it('picks the party listed for the rival starter', () => {
    const trainer = {
      partyByRivalStarter: { aquajoe: [{ speciesId: 'w', level: 5 }] },
      party: [{ speciesId: 'fallback', level: 5 }],
    };
    expect(resolveTrainerPartyDefs(trainer, { rivalStarterId: 'aquajoe' })).toEqual([{ speciesId: 'w', level: 5 }]);
  });
});
