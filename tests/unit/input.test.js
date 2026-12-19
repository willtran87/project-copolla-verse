import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  createInputRouter,
  DEFAULT_BINDINGS,
  isTextEntryTarget,
  sanitizeBindings,
} from '../../src/engine/input.js';

/** Minimal EventTarget-like window. */
function fakeWindow() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, ev) {
      for (const fn of [...(listeners.get(type) || [])]) fn(ev);
    },
  };
}

/** Minimal KeyboardEvent stand-in. */
function key(code, { repeat = false, target = null, key: k = code } = {}) {
  return {
    code,
    key: k,
    repeat,
    target,
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {},
    stopImmediatePropagation() {},
  };
}

describe('input router', () => {
  let win;
  let input;
  const down = (code, opts) => win.dispatch('keydown', key(code, opts));
  const up = (code, opts) => win.dispatch('keyup', key(code, opts));

  beforeEach(() => {
    win = fakeWindow();
    input = createInputRouter({ win, autoAttach: true });
  });

  it('owns exactly one keydown and one keyup listener', () => {
    expect(win.listeners.get('keydown').size).toBe(1);
    expect(win.listeners.get('keyup').size).toBe(1);
    input.attach(win); // idempotent
    expect(win.listeners.get('keydown').size).toBe(1);
    input.detach();
    expect(win.listeners.get('keydown').size).toBe(0);
  });

  it('routes to the world when no layer is open', () => {
    const world = vi.fn();
    input.setWorldHandler(world);
    down('KeyF');
    expect(world).toHaveBeenCalledTimes(1);
    const ctx = world.mock.calls[0][1];
    expect(ctx.is('confirm')).toBe(true);
    expect(ctx.layer).toBe('world');
    expect(input.isWorldFocused()).toBe(true);
  });

  it('delivers keys to the top layer only', () => {
    const world = vi.fn();
    const a = vi.fn();
    const b = vi.fn();
    input.setWorldHandler(world);
    const popA = input.pushLayer('a', a);
    input.pushLayer('b', b);
    down('Enter');
    expect(b).toHaveBeenCalledTimes(1);
    expect(a).not.toHaveBeenCalled();
    expect(world).not.toHaveBeenCalled();
    expect(input.layerNames()).toEqual(['a', 'b']);
    expect(input.topLayerName()).toBe('b');
    popA();
    down('Enter');
    expect(b).toHaveBeenCalledTimes(2);
  });

  it('the key that closes a layer never reaches the world (softlock regression)', () => {
    const world = vi.fn();
    input.setWorldHandler(world);
    let pop = null;
    pop = input.pushLayer('dialogue', (e, ctx) => {
      if (ctx.is('confirm')) pop();
    });
    down('KeyF');
    expect(input.hasLayers()).toBe(false);
    expect(world).not.toHaveBeenCalled();
    down('KeyF'); // a new press does reach the world
    expect(world).toHaveBeenCalledTimes(1);
  });

  it('a layer opened by a handler does not receive the key that opened it', () => {
    const menu = vi.fn();
    input.setWorldHandler((e, ctx) => {
      if (ctx.is('menu')) input.pushLayer('menu', menu);
    });
    down('Escape');
    expect(menu).not.toHaveBeenCalled();
    down('Escape');
    expect(menu).toHaveBeenCalledTimes(1);
  });

  it('pop is idempotent and removes only its own layer, wherever it is', () => {
    const a = vi.fn();
    const b = vi.fn();
    const c = vi.fn();
    const popA = input.pushLayer('a', a);
    const popB = input.pushLayer('b', b);
    input.pushLayer('c', c);
    expect(popB()).toBe(true);
    expect(popB()).toBe(false);
    expect(input.layerNames()).toEqual(['a', 'c']);
    popA();
    popA();
    expect(input.layerNames()).toEqual(['c']);
    down('Enter');
    expect(c).toHaveBeenCalledTimes(1);
  });

  it('drops layers whose isActive() turns false (forgotten pop)', () => {
    const world = vi.fn();
    input.setWorldHandler(world);
    let open = true;
    const h = vi.fn();
    input.pushLayer('stale', h, { isActive: () => open });
    down('Enter');
    expect(h).toHaveBeenCalledTimes(1);
    open = false;
    down('Enter');
    expect(h).toHaveBeenCalledTimes(1);
    expect(world).toHaveBeenCalledTimes(1);
    expect(input.layerNames()).toEqual([]);
  });

  it('a throwing handler does not break routing', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    input.pushLayer('boom', () => {
      throw new Error('boom');
    });
    expect(() => down('Enter')).not.toThrow();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  describe('repeat rules', () => {
    it('drops auto-repeat for confirm / cancel / menu', () => {
      const h = vi.fn();
      input.pushLayer('l', h);
      down('Enter');
      down('Enter', { repeat: true });
      down('Escape', { repeat: true });
      down('KeyX', { repeat: true });
      down('KeyM', { repeat: true });
      expect(h).toHaveBeenCalledTimes(1);
    });

    it('keeps auto-repeat for directional navigation', () => {
      const h = vi.fn();
      input.pushLayer('l', h);
      down('ArrowDown');
      down('ArrowDown', { repeat: true });
      down('KeyS', { repeat: true });
      expect(h).toHaveBeenCalledTimes(3);
      expect(h.mock.calls[1][1].repeat).toBe(true);
      expect(h.mock.calls[1][1].dy).toBe(1);
    });

    it('keeps auto-repeat for unbound keys (raw text entry)', () => {
      const h = vi.fn();
      input.pushLayer('l', h);
      down('KeyQ', { repeat: true, key: 'q' });
      expect(h).toHaveBeenCalledTimes(1);
      expect(h.mock.calls[0][0].key).toBe('q');
      expect(h.mock.calls[0][1].actions).toEqual([]);
    });
  });

  describe('bindings', () => {
    it('maps the default keys to actions', () => {
      expect(input.actionsForCode('Enter')).toEqual(['confirm']);
      expect(input.actionsForCode('KeyZ')).toEqual(['confirm']);
      expect(input.actionsForCode('Escape')).toEqual(['cancel', 'menu']);
      expect(input.actionsForCode('KeyW')).toEqual(['up']);
      expect(input.actionsForCode('Tab')).toEqual(['dex']);
      expect(input.actionsForCode('KeyB')).toEqual(['bag']);
      expect(input.actionsForCode('KeyC')).toEqual(['bike']);
      expect(input.actionsForCode('ShiftLeft')).toEqual(['run']);
    });

    it('rebinding changes routing and notifies listeners', () => {
      const changed = vi.fn();
      input.onBindingsChange(changed);
      input.setBindings({ ...input.getBindings(), confirm: ['KeyK'] });
      expect(changed).toHaveBeenCalledTimes(1);
      const h = vi.fn();
      input.pushLayer('l', h);
      down('Enter');
      down('KeyK');
      expect(h.mock.calls[0][1].is('confirm')).toBe(false);
      expect(h.mock.calls[1][1].is('confirm')).toBe(true);
      input.resetBindings();
      expect(input.getBindings()).toEqual(sanitizeBindings(DEFAULT_BINDINGS));
    });

    it('getBindings returns a copy', () => {
      const b = input.getBindings();
      b.confirm.push('KeyQ');
      expect(input.actionsForCode('KeyQ')).toEqual([]);
    });

    it('sanitizes malformed saved bindings', () => {
      const s = sanitizeBindings({ confirm: 'Enter', cancel: [], up: [1, null, 'KeyI', 'KeyI'], bogus: ['KeyP'], menu: ['F5'] });
      expect(s.confirm).toEqual([...DEFAULT_BINDINGS.confirm]);
      expect(s.cancel).toEqual([...DEFAULT_BINDINGS.cancel]);
      expect(s.up).toEqual(['KeyI']);
      expect(s.menu).toEqual([...DEFAULT_BINDINGS.menu]);
      expect(s.bogus).toBeUndefined();
      expect(sanitizeBindings(null)).toEqual(sanitizeBindings(DEFAULT_BINDINGS));
    });

    it('captureNextKey takes the next key instead of routing it', () => {
      const h = vi.fn();
      input.pushLayer('options', h);
      const got = vi.fn();
      input.captureNextKey(got);
      expect(input.isCapturing()).toBe(true);
      down('KeyJ');
      expect(got).toHaveBeenCalledWith('KeyJ', expect.anything());
      expect(h).not.toHaveBeenCalled();
      expect(input.isCapturing()).toBe(false);
    });
  });

  describe('held keys', () => {
    it('tracks held actions for movement', () => {
      down('KeyW');
      expect(input.isHeld('up')).toBe(true);
      down('ShiftLeft');
      expect(input.isHeld('run')).toBe(true);
      up('KeyW');
      expect(input.isHeld('up')).toBe(false);
    });

    it('releaseAll suppresses holds until released or pressed again', () => {
      down('ArrowLeft');
      input.releaseAll();
      expect(input.isHeld('left')).toBe(false);
      down('ArrowLeft', { repeat: true }); // auto-repeat counts as pressed again
      expect(input.isHeld('left')).toBe(true);
      input.releaseAll();
      up('ArrowLeft');
      down('ArrowLeft');
      expect(input.isHeld('left')).toBe(true);
    });

    it('window blur releases everything', () => {
      down('KeyD');
      win.dispatch('blur', {});
      expect(input.isHeld('right')).toBe(false);
    });

    it('virtual (touch / gamepad) presses feed the same actions', () => {
      const world = vi.fn();
      input.setWorldHandler(world);
      input.press('up', 'touch');
      expect(input.isHeld('up')).toBe(true);
      expect(world).toHaveBeenCalledTimes(1);
      expect(world.mock.calls[0][1].is('up')).toBe(true);
      expect(world.mock.calls[0][1].source).toBe('touch');
      input.release('up', 'touch');
      expect(input.isHeld('up')).toBe(false);
      // A synthetic cancel is only cancel (gamepad B must not open the field menu).
      input.emit('cancel', 'pad0');
      const ctx = world.mock.calls[1][1];
      expect(ctx.is('cancel')).toBe(true);
      expect(ctx.is('menu')).toBe(false);
    });
  });

  describe('text entry', () => {
    const textInput = { tagName: 'INPUT', type: 'text' };

    it('detects text targets', () => {
      expect(isTextEntryTarget(textInput)).toBe(true);
      expect(isTextEntryTarget({ tagName: 'TEXTAREA' })).toBe(true);
      expect(isTextEntryTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
      expect(isTextEntryTarget({ tagName: 'INPUT', type: 'range' })).toBe(false);
      expect(isTextEntryTarget({ tagName: 'BUTTON' })).toBe(false);
      expect(isTextEntryTarget(null)).toBe(false);
    });

    it('passes raw keys to the field untouched, except Escape', () => {
      const world = vi.fn();
      const h = vi.fn();
      input.setWorldHandler(world);
      down('KeyF', { target: textInput });
      down('Space', { target: textInput });
      expect(world).not.toHaveBeenCalled();
      expect(input.isHeld('confirm')).toBe(false);
      input.pushLayer('search', h);
      const ev = key('KeyW', { target: textInput });
      win.dispatch('keydown', ev);
      expect(h).not.toHaveBeenCalled();
      expect(ev.defaultPrevented).toBe(false);
      down('Escape', { target: textInput });
      expect(h).toHaveBeenCalledTimes(1);
      expect(h.mock.calls[0][1].textEntry).toBe(true);
      expect(h.mock.calls[0][1].is('cancel')).toBe(true);
    });

    it('delivers Enter from a text field only to layers that opt in', () => {
      const plain = vi.fn();
      const pop = input.pushLayer('plain', plain);
      down('Enter', { target: textInput });
      expect(plain).not.toHaveBeenCalled();
      pop();
      const naming = vi.fn();
      input.pushLayer('naming', naming, { textEntry: true });
      down('Enter', { target: textInput });
      expect(naming).toHaveBeenCalledTimes(1);
      expect(naming.mock.calls[0][1].is('confirm')).toBe(true);
      expect(naming.mock.calls[0][1].textEntry).toBe(true);
    });
  });

  describe('gamepad', () => {
    it('maps buttons and the stick to actions with edge detection', () => {
      const pad = { index: 0, connected: true, buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })), axes: [0, 0] };
      const nav = { getGamepads: () => [pad] };
      vi.stubGlobal('navigator', nav);
      try {
        const h = vi.fn();
        input.pushLayer('l', h);
        pad.buttons[0].pressed = true; // A
        input.poll(0);
        input.poll(10);
        expect(h).toHaveBeenCalledTimes(1);
        expect(h.mock.calls[0][1].is('confirm')).toBe(true);
        pad.buttons[0].pressed = false;
        pad.axes[1] = 0.9; // stick down
        input.poll(20);
        expect(h).toHaveBeenCalledTimes(2);
        expect(h.mock.calls[1][1].is('down')).toBe(true);
        expect(input.isHeld('down')).toBe(true);
        input.poll(20 + 1000); // held long enough to auto-repeat
        expect(h.mock.calls.length).toBeGreaterThanOrEqual(3);
        expect(h.mock.calls.at(-1)[1].repeat).toBe(true);
        pad.axes[1] = 0;
        input.poll(2000);
        expect(input.isHeld('down')).toBe(false);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});

describe('input router: native defaults', () => {
  it('confirm keys never also click the focused button', () => {
    const win = fakeWindow();
    const input = createInputRouter({ win, autoAttach: true });
    input.setWorldHandler(() => {});
    const ev = key('Enter');
    win.dispatch('keydown', ev);
    expect(ev.defaultPrevented).toBe(true);
    const rep = key('Space', { repeat: true });
    win.dispatch('keydown', rep);
    expect(rep.defaultPrevented).toBe(true);
    const other = key('KeyQ');
    win.dispatch('keydown', other);
    expect(other.defaultPrevented).toBe(false);
  });
});
