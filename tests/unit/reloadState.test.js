/**
 * Reload state: what the game looks like after save -> reload for state that changes over time or
 * mid-sequence (roadmap §3 "Remaining state gaps"). Every case goes through the real saveSystem
 * (writeSave -> localStorage shim -> loadSave), so schema hydration, migrations and load-time
 * repairs all run.
 *
 *   Daycare      — the whole daycare record persists (creature incl. exp/moves, deposit level, levels
 *                  gained, steps walked); fee and step counting continue exactly where the save left off.
 *   Game Corner  — coins and the Coin Case persist; a bet is persisted the moment the reels start (a
 *                  reload mid-spin does not refund it); a finished payout is persisted in full.
 *   Cutscenes    — a story sequence interrupted after its battle but before its closing flag is
 *                  completed by a load-time repair; sequences that are replayable keep their pending
 *                  state (the cutscene simply plays again).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createDefaultSave, writeSave, loadSave, clearSave } from '../../src/engine/saveSystem.js';
import { createCreatureInstance, computeStats, awardCreatureXp } from '../../src/data/creatures.js';
import { DaycareUI } from '../../src/ui/daycareUI.js';
import { SlotsUI } from '../../src/ui/slotsUI.js';

afterEach(() => {
  clearSave();
  vi.useRealTimers();
});

/** Save `state`, then load it back (the reload). */
function reload(state) {
  expect(writeSave(state)).toBe(true);
  const loaded = loadSave();
  expect(loaded).toBeTruthy();
  return loaded;
}

const asSet = (v) => (v instanceof Set ? v : new Set(v || []));

function mon(speciesId, level) {
  const c = createCreatureInstance(speciesId, level);
  const stats = computeStats(speciesId, level, 'stoic');
  Object.assign(c, stats, { nature: 'stoic', hp: stats.maxHp });
  return c;
}

// ---------------------------------------------------------------------------------------------
// Daycare
// ---------------------------------------------------------------------------------------------

/** DaycareUI logic without its DOM (methods only read this.state / call render). */
function daycareHost(state) {
  const ui = Object.create(DaycareUI.prototype);
  Object.assign(ui, { state, handlers: {}, render() {}, notice: '' });
  return ui;
}

/**
 * One overworld step for the daycare — the same bookkeeping as onPlayerStep in
 * src/game/prepareWorld.js (steps +1, 1 XP, levels gained tallied).
 */
function daycareStep(state) {
  const dc = state.daycare;
  const c = dc.creature || (dc.speciesId ? dc : null);
  dc.stepsWalked = (dc.stepsWalked ?? 0) + 1;
  const res = awardCreatureXp(c, 1);
  if (res?.levelsGained > 0) dc.levelsGained = (dc.levelsGained ?? 0) + res.levelsGained;
}

function stateWithDeposit() {
  const s = createDefaultSave();
  s.party = [mon('bulbajoe', 5), mon('pyrojoe', 6)];
  s.hasStarter = true;
  daycareHost(s)._deposit(1);
  return s;
}

describe('reload: Daycare', () => {
  it('deposit record persists and the fee is unchanged after reload', () => {
    const s = stateWithDeposit();
    expect(s.daycare).toMatchObject({ depositLevel: 6, levelsGained: 0, stepsWalked: 0 });
    for (let i = 0; i < 300; i++) daycareStep(s);
    const before = daycareHost(s)._getDaycareInfo(s);
    expect(before.levelsGained).toBeGreaterThan(0);

    const loaded = reload(s);
    const after = daycareHost(loaded)._getDaycareInfo(loaded);
    expect(loaded.party).toHaveLength(1);
    expect(after).toMatchObject({
      depositLevel: before.depositLevel,
      levelsGained: before.levelsGained,
      stepsWalked: 300,
      fee: before.fee,
    });
    expect(after.creature.level).toBe(before.creature.level);
    expect(after.creature.exp).toBe(before.creature.exp);
    expect(after.creature.moves.map((m) => m.id)).toEqual(before.creature.moves.map((m) => m.id));
  });

  it('step counting continues exactly where the save left off', () => {
    const a = stateWithDeposit();
    for (let i = 0; i < 250; i++) daycareStep(a);
    const resumed = reload(a);
    for (let i = 0; i < 250; i++) daycareStep(resumed);

    const b = stateWithDeposit(); // same walk, no reload
    for (let i = 0; i < 500; i++) daycareStep(b);

    const ia = daycareHost(resumed)._getDaycareInfo(resumed);
    const ib = daycareHost(b)._getDaycareInfo(b);
    expect(ia.stepsWalked).toBe(500);
    expect([ia.levelsGained, ia.fee, ia.creature.level, ia.creature.exp]).toEqual([ib.levelsGained, ib.fee, ib.creature.level, ib.creature.exp]);
  });

  it('steps walked after the last save are not in the reloaded game (creature XP and counters stay consistent)', () => {
    const s = stateWithDeposit();
    for (let i = 0; i < 100; i++) daycareStep(s);
    writeSave(s);
    for (let i = 0; i < 400; i++) daycareStep(s); // walked, then the tab closed without saving
    const loaded = loadSave();
    const info = daycareHost(loaded)._getDaycareInfo(loaded);
    expect(info.stepsWalked).toBe(100);
    expect(info.creature.level - info.depositLevel).toBe(info.levelsGained);
  });

  it('legacy flat daycare (creature at top level, `steps`, no levelsGained) loads with derived info', () => {
    const c = mon('bulbajoe', 9);
    const s = createDefaultSave();
    s.daycare = { ...c, depositLevel: 7, steps: 42 };
    const loaded = reload(s);
    const info = daycareHost(loaded)._getDaycareInfo(loaded);
    expect(info).toMatchObject({ depositLevel: 7, levelsGained: 2, stepsWalked: 42, fee: 300 });
  });

  it('an empty daycare stays empty', () => {
    expect(reload(createDefaultSave()).daycare).toBe(null);
  });
});

// ---------------------------------------------------------------------------------------------
// Game Corner
// ---------------------------------------------------------------------------------------------

/** SlotsUI logic without its DOM; onChange persists like src/game/lazyUI.js (saveGame). */
function slotsHost(state, saves) {
  const ui = Object.create(SlotsUI.prototype);
  Object.assign(ui, {
    state,
    isOpen: true,
    bet: 3,
    reels: ['7️⃣', '7️⃣', '7️⃣'],
    reelSpinning: [false, false, false],
    lastWinMult: 0,
    feedbackMsg: '',
    _spinInterval: null,
    _autoStopTimer: null,
    _payoutTimer: null,
    _pendingPayout: 0,
    el: { querySelector: () => null, classList: { add() {}, remove() {} } },
    handlers: {
      maxCoins: 9999,
      hasCoinCase: () => true,
      onChange: () => {
        writeSave(state);
        saves.push(state.coins);
      },
    },
    render() {},
  });
  return ui;
}

function cornerState(coins) {
  const s = createDefaultSave();
  s.coins = coins;
  s.keyItems = [...s.keyItems, 'coin_case'];
  return s;
}

describe('reload: Game Corner', () => {
  it('coins and the Coin Case persist', () => {
    const loaded = reload(cornerState(1234));
    expect(loaded.coins).toBe(1234);
    expect(loaded.keyItems).toContain('coin_case');
  });

  it('corrupt coin values load as a non-negative integer', () => {
    for (const bad of [-5, 3.7, 'abc', null]) {
      const s = cornerState(0);
      s.coins = bad;
      const c = reload(s).coins;
      expect(Number.isInteger(c) && c >= 0).toBe(true);
    }
  });

  it('the bet is saved when the reels start: a reload mid-spin does not refund it', () => {
    vi.useFakeTimers();
    const s = cornerState(100);
    const saves = [];
    const ui = slotsHost(s, saves);
    ui._startSpin();
    expect(ui._isAnySpinning()).toBe(true);
    ui._clearTimers();
    expect(loadSave().coins).toBe(97);
  });

  it('a finished winning spin is saved in full once the payout has ticked through', () => {
    vi.useFakeTimers();
    const s = cornerState(100);
    const saves = [];
    const ui = slotsHost(s, saves);
    ui._startSpin();
    ui.reels = ['7️⃣', '7️⃣', '7️⃣'];
    ui._stopAll(); // keep the jackpot symbols: 3 x 100
    vi.advanceTimersByTime(5000);
    expect(s.coins).toBe(97 + 300);
    expect(loadSave().coins).toBe(397);
  });

  // _finishSpin credits state.coins in full before its save; the coin-count ticks are display-only,
  // so closing the tab during that animation keeps the whole win.
  it('a reload during the payout animation keeps the full win', () => {
    vi.useFakeTimers();
    const s = cornerState(100);
    const ui = slotsHost(s, []);
    ui._startSpin();
    ui.reels = ['7️⃣', '7️⃣', '7️⃣'];
    ui._stopAll();
    vi.advanceTimersByTime(90); // two payout ticks, then the tab closes
    expect(loadSave().coins).toBe(397);
  });
});

// ---------------------------------------------------------------------------------------------
// Interruptible cutscenes / story sequences
// ---------------------------------------------------------------------------------------------

describe('reload: interrupted story sequences', () => {
  it('Silph Co.: Giovanni beaten but the rescue scene interrupted -> silph_saved on load', () => {
    const s = createDefaultSave();
    s.defeatedTrainers = new Set(['silph_giovanni']);
    const loaded = reload(s);
    expect(asSet(loaded.storyFlags).has('silph_saved')).toBe(true);
  });

  it('Pokémon Tower: ghost Marowak beaten but the scene interrupted -> tower_marowak_calmed on load', () => {
    const s = createDefaultSave();
    s.defeatedStatics = new Set(['tower_marowak']);
    expect(asSet(reload(s).storyFlags).has('tower_marowak_calmed')).toBe(true);
  });

  it('Mr. Fuji: flag set but the flute hand-over interrupted -> Poké Flute in key items on load', () => {
    for (const flag of ['fuji_saved', 'has_poke_flute']) {
      const s = createDefaultSave();
      s.storyFlags = new Set([flag]);
      expect(reload(s).keyItems).toContain('poke_flute');
    }
  });

  it('S.S. Anne departure interrupted: stays pending (replays on the next exit from the ship)', () => {
    const s = createDefaultSave();
    s.storyFlags = new Set(['got_hm01_cut']);
    s.keyItems = [...s.keyItems, 'hm01_cut', 'ss_ticket'];
    const loaded = reload(s);
    const flags = asSet(loaded.storyFlags);
    expect(flags.has('got_hm01_cut')).toBe(true);
    expect(flags.has('ss_anne_departed')).toBe(false);
    expect(loaded.keyItems).toContain('ss_ticket'); // the pier lets you back on board
  });

  it('a completed S.S. Anne departure stays completed', () => {
    const s = createDefaultSave();
    s.storyFlags = new Set(['got_hm01_cut', 'ss_anne_departed']);
    expect(asSet(reload(s).storyFlags).has('ss_anne_departed')).toBe(true);
  });

  it('Pokémon Mansion switch position persists', () => {
    const s = createDefaultSave();
    s.storyFlags = new Set(['mansion_switch_on']);
    expect(asSet(reload(s).storyFlags).has('mansion_switch_on')).toBe(true);
    expect(asSet(reload(createDefaultSave()).storyFlags).has('mansion_switch_on')).toBe(false);
  });

  it('Seafoam boulders / current, Rocket poster, quiz doors persist as story flags', () => {
    const flags = ['seafoam_b4f_current_stopped', 'rocket_poster_opened', 'cinnabar_quiz_1', 'vermilion_gym_solved'];
    const s = createDefaultSave();
    s.storyFlags = new Set(flags);
    const loaded = asSet(reload(s).storyFlags);
    for (const f of flags) expect(loaded.has(f), f).toBe(true);
  });

  it('a Safari Zone visit in progress survives the reload', () => {
    const s = createDefaultSave();
    s.safari = { active: true, steps: 321, balls: 17 };
    expect(reload(s).safari).toMatchObject({ active: true, steps: 321, balls: 17 });
  });
});
