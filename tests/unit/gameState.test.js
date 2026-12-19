import { describe, expect, it, vi } from 'vitest';
import { createGameStateMachine, DEFAULT_SCRIPT_WATCHDOG_MS, GS } from '../../src/game/gameState.js';

/** A machine with controllable probes. */
function setup(initial = {}) {
  const env = { mode: 'OVERWORLD', overlay: false, cutscene: false, focused: true, clock: 0, ...initial };
  const gs = createGameStateMachine({
    getMode: () => env.mode,
    overlayProbe: () => env.overlay,
    cutsceneProbe: () => env.cutscene,
    focusProbe: () => env.focused,
    now: () => env.clock,
  });
  return { env, gs };
}

describe('gameState: current()', () => {
  it('maps state.mode to machine states', () => {
    const { env, gs } = setup();
    const cases = {
      LOADING: GS.LOADING,
      OPENING: GS.TITLE,
      PROF_INTRO: GS.INTRO,
      STARTER: GS.INTRO,
      OVERWORLD: GS.FIELD,
      INTERIOR: GS.FIELD,
      BATTLE: GS.BATTLE,
      EVOLUTION: GS.EVOLUTION,
      HALL_OF_FAME: GS.HALL_OF_FAME,
      SOMETHING_NEW: GS.LOADING,
    };
    for (const [mode, expected] of Object.entries(cases)) {
      env.mode = mode;
      expect(gs.current(), mode).toBe(expected);
    }
  });

  it('field priority: TRANSITION > FIELD_SCRIPT (hold or cutscene) > OVERLAY > FIELD', () => {
    const { env, gs } = setup();
    expect(gs.current()).toBe(GS.FIELD);
    env.overlay = true;
    expect(gs.current()).toBe(GS.OVERLAY);
    env.cutscene = true;
    expect(gs.current()).toBe(GS.FIELD_SCRIPT);
    env.cutscene = false;
    const releaseScript = gs.hold(GS.FIELD_SCRIPT, 'fishing');
    expect(gs.current()).toBe(GS.FIELD_SCRIPT);
    const releaseFade = gs.hold(GS.TRANSITION, 'roomFade');
    expect(gs.current()).toBe(GS.TRANSITION);
    releaseFade();
    releaseScript();
    expect(gs.current()).toBe(GS.OVERLAY);
  });

  it('a TRANSITION outranks a non-field mode (battle-start swirl after mode = BATTLE)', () => {
    const { env, gs } = setup({ mode: 'BATTLE' });
    const release = gs.hold(GS.TRANSITION, 'battleStart');
    expect(gs.current()).toBe(GS.TRANSITION);
    release();
    expect(gs.current()).toBe(GS.BATTLE);
    env.mode = 'OVERWORLD';
    expect(gs.current()).toBe(GS.FIELD);
  });

  it('a throwing probe is treated as its safe default', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gs = createGameStateMachine({
      getMode: () => 'OVERWORLD',
      overlayProbe: () => {
        throw new Error('boom');
      },
    });
    expect(gs.current()).toBe(GS.FIELD);
    err.mockRestore();
  });
});

describe('gameState: queries', () => {
  it('free field allows everything', () => {
    const { gs } = setup();
    expect(gs.canWalk()).toBe(true);
    expect(gs.canInteract()).toBe(true);
    expect(gs.canOpenMenu()).toBe(true);
    expect(gs.canEncounter()).toBe(true);
    expect(gs.canStartBattle()).toBe(true);
    expect(gs.canTransition()).toBe(true);
    expect(gs.canSave()).toBe(true);
  });

  it('menus and interact need the world to own the keyboard', () => {
    const { env, gs } = setup({ focused: false });
    expect(gs.canWalk()).toBe(true);
    expect(gs.canInteract()).toBe(false);
    expect(gs.canOpenMenu()).toBe(false);
    env.focused = true;
    expect(gs.canOpenMenu()).toBe(true);
  });

  it('an overlay blocks walking, encounters and menus but not saving or trainer battles', () => {
    const { gs } = setup({ overlay: true });
    expect(gs.canWalk()).toBe(false);
    expect(gs.canOpenMenu()).toBe(false);
    expect(gs.canEncounter()).toBe(false);
    expect(gs.canSave()).toBe(true); // the Start Menu's Save
    expect(gs.canStartBattle()).toBe(true); // dialogue onComplete -> trainer battle
  });

  it('field scripts block the field; trainer battles from scripts still start', () => {
    const { gs } = setup();
    const release = gs.hold(GS.FIELD_SCRIPT, 'hmField');
    expect(gs.canWalk()).toBe(false);
    expect(gs.canInteract()).toBe(false);
    expect(gs.canEncounter()).toBe(false);
    expect(gs.canSave()).toBe(true);
    expect(gs.canStartBattle()).toBe(true);
    expect(gs.shouldFreezePlayer()).toBe(true);
    release();
    expect(gs.shouldFreezePlayer()).toBe(false);
  });

  it('transitions block everything including saves and other battles', () => {
    const { gs } = setup();
    gs.hold(GS.TRANSITION, 'roomFade');
    for (const q of ['canWalk', 'canInteract', 'canOpenMenu', 'canEncounter', 'canStartBattle', 'canTransition', 'canSave']) {
      expect(gs[q](), q).toBe(false);
    }
  });

  it('non-field modes block field actions and saving', () => {
    const { env, gs } = setup();
    for (const mode of ['BATTLE', 'EVOLUTION', 'HALL_OF_FAME', 'OPENING', 'PROF_INTRO', 'STARTER', 'LOADING']) {
      env.mode = mode;
      expect(gs.canWalk(), mode).toBe(false);
      expect(gs.canEncounter(), mode).toBe(false);
      expect(gs.canStartBattle(), mode).toBe(false);
      expect(gs.canSave(), mode).toBe(false);
    }
  });

  it('canUpdateWorld: overlays and freezeWorld holds pause the field, cutscenes always tick', () => {
    const { env, gs } = setup();
    expect(gs.canUpdateWorld()).toBe(true);
    const releaseFish = gs.hold(GS.FIELD_SCRIPT, 'fishing');
    expect(gs.canUpdateWorld()).toBe(true); // the cast animates; only input is frozen
    const releaseSafari = gs.hold(GS.FIELD_SCRIPT, 'safariEncounter', { freezeWorld: true });
    expect(gs.canUpdateWorld()).toBe(false);
    env.cutscene = true;
    expect(gs.canUpdateWorld()).toBe(true);
    expect(gs.shouldFreezePlayer()).toBe(false); // the cutscene drives the player
    env.cutscene = false;
    releaseSafari();
    releaseFish();
    env.overlay = true;
    expect(gs.canUpdateWorld()).toBe(false);
    expect(gs.hasOverlay()).toBe(true);
  });
});

describe('gameState: holds', () => {
  it('exclusive by reason; release is idempotent', () => {
    const { gs } = setup();
    const a = gs.hold(GS.FIELD_SCRIPT, 'hmField');
    expect(a).toBeTypeOf('function');
    expect(gs.hold(GS.FIELD_SCRIPT, 'hmField')).toBeNull();
    expect(gs.hold(GS.FIELD_SCRIPT, 'fishing')).toBeTypeOf('function');
    expect(a()).toBe(true);
    expect(a()).toBe(false);
    expect(gs.has('hmField')).toBe(false);
    expect(gs.has('fishing')).toBe(true);
  });

  it('non-exclusive holds stack', () => {
    const { gs } = setup();
    const a = gs.hold(GS.TRANSITION, 'x', { exclusive: false });
    const b = gs.hold(GS.TRANSITION, 'x', { exclusive: false });
    a();
    expect(gs.has('x')).toBe(true);
    b();
    expect(gs.has('x')).toBe(false);
  });

  it('rejects unknown kinds', () => {
    const { gs } = setup();
    expect(() => gs.hold('BATTLE', 'nope')).toThrow();
  });

  it('release(reason) ends a hold started elsewhere (Safari UI onClose)', () => {
    const { gs } = setup();
    gs.hold(GS.FIELD_SCRIPT, 'safariEncounter', { freezeWorld: true });
    expect(gs.release('safariEncounter')).toBe(true);
    expect(gs.release('safariEncounter')).toBe(false);
    expect(gs.current()).toBe(GS.FIELD);
  });

  it('run() releases the hold when the body throws (no stuck transition)', async () => {
    const { gs } = setup();
    await expect(
      gs.run(GS.TRANSITION, 'roomFade', async () => {
        expect(gs.current()).toBe(GS.TRANSITION);
        throw new Error('room swap failed');
      })
    ).rejects.toThrow('room swap failed');
    expect(gs.has('roomFade')).toBe(false);
    expect(gs.current()).toBe(GS.FIELD);
  });

  it('run() does not run the body when the exclusive hold is taken', async () => {
    const { gs } = setup();
    gs.hold(GS.TRANSITION, 'roomFade');
    const body = vi.fn();
    const res = await gs.run(GS.TRANSITION, 'roomFade', body);
    expect(res.acquired).toBe(false);
    expect(body).not.toHaveBeenCalled();
  });

  it('reset() drops holds (optionally by kind)', () => {
    const { gs } = setup();
    gs.hold(GS.FIELD_SCRIPT, 'fishing');
    gs.hold(GS.TRANSITION, 'roomFade');
    gs.reset({ kinds: [GS.FIELD_SCRIPT] });
    expect(gs.has('fishing')).toBe(false);
    expect(gs.has('roomFade')).toBe(true);
    gs.reset();
    expect(gs.current()).toBe(GS.FIELD);
  });

  it('watchdog releases a FIELD_SCRIPT hold left idle with nothing on screen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { env, gs } = setup();
    const W = DEFAULT_SCRIPT_WATCHDOG_MS;
    const tick = (ms) => {
      env.clock += ms;
      gs.update(ms / 1000);
    };
    gs.hold(GS.FIELD_SCRIPT, 'hmField');
    // While a dialogue is up the script is legitimately waiting: never released.
    env.overlay = true;
    for (let i = 0; i < 100; i++) tick(1000);
    expect(gs.has('hmField')).toBe(true);
    // Idle (no overlay, no cutscene) past the watchdog: released, game unstuck.
    env.overlay = false;
    tick(W / 2);
    expect(gs.has('hmField')).toBe(true);
    tick(W);
    expect(gs.has('hmField')).toBe(false);
    expect(gs.current()).toBe(GS.FIELD);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('watchdog needs wall-clock idle too (a fast-forwarded test loop cannot trip it)', () => {
    const { env, gs } = setup();
    gs.hold(GS.FIELD_SCRIPT, 'nurseHeal');
    // 10 simulated minutes inside 1 real second (fixed-step e2e step()).
    for (let i = 0; i < 600; i++) gs.update(1);
    env.clock += 1000;
    gs.update(0);
    expect(gs.has('nurseHeal')).toBe(true);
    // ...and a throttled background tab: lots of wall time, hardly any simulated frames.
    const bg = setup();
    bg.gs.hold(GS.FIELD_SCRIPT, 'fishing');
    bg.env.clock += 10 * DEFAULT_SCRIPT_WATCHDOG_MS;
    bg.gs.update(1 / 60);
    expect(bg.gs.has('fishing')).toBe(true);
  });

  it('transitions have no watchdog by default', () => {
    const { gs } = setup();
    gs.hold(GS.TRANSITION, 'roomFade');
    gs.update(3600);
    expect(gs.has('roomFade')).toBe(true);
  });

  it('onChange reports transitions with a cause', () => {
    const { env, gs } = setup();
    const seen = [];
    const off = gs.onChange((next, prev, cause) => seen.push([prev, next, cause]));
    const release = gs.hold(GS.TRANSITION, 'roomFade');
    release();
    env.mode = 'BATTLE';
    gs.notifyModeChange();
    env.overlay = true;
    env.mode = 'OVERWORLD';
    gs.update(0);
    off();
    gs.hold(GS.TRANSITION, 'roomFade');
    expect(seen).toEqual([
      [GS.FIELD, GS.TRANSITION, 'hold'],
      [GS.TRANSITION, GS.FIELD, 'release'],
      [GS.FIELD, GS.BATTLE, 'mode'],
      [GS.BATTLE, GS.OVERLAY, 'frame'],
    ]);
  });

  it('snapshot() lists holds and the pending save', () => {
    const { gs } = setup({ mode: 'BATTLE' });
    gs.setSaveWriter(() => true);
    gs.hold(GS.TRANSITION, 'battleStart');
    gs.requestSave({ showToast: true });
    const snap = gs.snapshot();
    expect(snap.state).toBe(GS.TRANSITION);
    expect(snap.holds).toEqual([{ kind: GS.TRANSITION, reason: 'battleStart' }]);
    expect(snap.pendingSave).toMatchObject({ showToast: true, requestedIn: GS.TRANSITION });
  });
});
