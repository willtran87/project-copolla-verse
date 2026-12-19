// src/engine/accessibility.js: settings persistence, <html> classes, reduced-motion resolution
// and the aria-live announcer. Runs in Node with a tiny fake document / matchMedia.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  A11Y_STORAGE_KEY,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  __resetAccessibilityForTests,
  announce,
  applyAccessibility,
  getAccessibilitySettings,
  initAccessibility,
  isReducedMotion,
  motionScale,
  onAccessibilityChange,
  resetAccessibility,
  sanitizeA11ySettings,
  setHighContrast,
  setReducedMotion,
  setTextScale,
} from '../../src/engine/accessibility.js';
import { setCursorAria, speechLabel } from '../../src/ui/kbCursor.js';
import { keyboardRows, gamepadRows, tabForSource, HELP_TIPS } from '../../src/ui/helpUI.js';
import { ACTIONS, DEFAULT_BINDINGS } from '../../src/engine/input.js';
import { A11Y_ROWS, a11yValueIndex } from '../../src/ui/optionsUI.js';

class FakeEl {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.attrs = new Map();
    this.children = [];
    this.textContent = '';
    this.id = '';
    this.className = '';
    this.dataset = {};
    const classes = new Set();
    this.classList = {
      toggle: (c, on) => {
        const want = on === undefined ? !classes.has(c) : Boolean(on);
        if (want) classes.add(c);
        else classes.delete(c);
        return want;
      },
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
    };
    const props = new Map();
    this.style = { setProperty: (k, v) => props.set(k, v), getPropertyValue: (k) => props.get(k) ?? '' };
  }
  setAttribute(k, v) {
    this.attrs.set(k, String(v));
  }
  getAttribute(k) {
    return this.attrs.has(k) ? this.attrs.get(k) : null;
  }
  removeAttribute(k) {
    this.attrs.delete(k);
  }
  appendChild(el) {
    this.children.push(el);
    return el;
  }
}

function installFakeDom({ prefersReduced = false } = {}) {
  const documentElement = new FakeEl('html');
  const body = new FakeEl('body');
  const doc = {
    documentElement,
    body,
    createElement: (tag) => new FakeEl(tag),
    getElementById: (id) => body.children.find((c) => c.id === id) || null,
  };
  const mq = { matches: prefersReduced, listeners: new Set() };
  mq.addEventListener = (_t, fn) => mq.listeners.add(fn);
  mq.removeEventListener = (_t, fn) => mq.listeners.delete(fn);
  globalThis.document = doc;
  globalThis.matchMedia = () => mq;
  return { doc, mq, html: documentElement };
}

describe('accessibility settings', () => {
  let dom;
  beforeEach(() => {
    localStorage.clear();
    __resetAccessibilityForTests();
    dom = installFakeDom();
  });
  afterEach(() => {
    __resetAccessibilityForTests();
    delete globalThis.document;
    delete globalThis.matchMedia;
  });

  it('defaults: scale 1, no contrast, motion follows the OS', () => {
    const s = initAccessibility();
    expect(s).toMatchObject({ textScale: 1, highContrast: false, reducedMotion: null, effectiveReducedMotion: false });
    expect(dom.html.classList.contains('a11y-text-scaled')).toBe(false);
    expect(dom.html.style.getPropertyValue('--a11y-text-scale')).toBe('1');
  });

  it('setTextScale clamps, sets the CSS variable and class, and persists', () => {
    setTextScale(1.3);
    expect(dom.html.style.getPropertyValue('--a11y-text-scale')).toBe('1.3');
    expect(dom.html.classList.contains('a11y-text-scaled')).toBe(true);
    expect(JSON.parse(localStorage.getItem(A11Y_STORAGE_KEY)).textScale).toBe(1.3);
    expect(setTextScale(9).textScale).toBe(TEXT_SCALE_MAX);
    expect(setTextScale(0.2).textScale).toBe(TEXT_SCALE_MIN);
    expect(setTextScale('nope').textScale).toBe(1);
  });

  it('setHighContrast toggles html.a11y-high-contrast', () => {
    setHighContrast(true);
    expect(dom.html.classList.contains('a11y-high-contrast')).toBe(true);
    setHighContrast(false);
    expect(dom.html.classList.contains('a11y-high-contrast')).toBe(false);
  });

  it('reduced motion: explicit setting wins over the OS, null follows the OS', () => {
    expect(isReducedMotion()).toBe(false);
    setReducedMotion(true);
    expect(isReducedMotion()).toBe(true);
    expect(dom.html.classList.contains('a11y-reduced-motion')).toBe(true);
    expect(motionScale(0.3)).toBe(0);
    expect(motionScale(0.3, 0.05)).toBe(0.05);

    dom.mq.matches = true;
    setReducedMotion(false);
    expect(isReducedMotion()).toBe(false);
    expect(dom.html.classList.contains('a11y-motion-full')).toBe(true);
    expect(motionScale(0.3)).toBe(0.3);

    setReducedMotion('system');
    expect(getAccessibilitySettings().reducedMotion).toBe(null);
    expect(isReducedMotion()).toBe(true);
    expect(dom.html.classList.contains('a11y-motion-full')).toBe(false);
  });

  it('reacts to OS preference changes while following the system', () => {
    initAccessibility();
    const seen = [];
    onAccessibilityChange((s) => seen.push(s.effectiveReducedMotion));
    dom.mq.matches = true;
    for (const fn of dom.mq.listeners) fn();
    expect(dom.html.classList.contains('a11y-reduced-motion')).toBe(true);
    expect(seen).toEqual([true]);
  });

  it('loads saved settings and survives corrupt storage', () => {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify({ textScale: 1.5, highContrast: true, reducedMotion: true }));
    __resetAccessibilityForTests();
    applyAccessibility();
    expect(getAccessibilitySettings()).toMatchObject({ textScale: 1.5, highContrast: true, reducedMotion: true });
    expect(dom.html.classList.contains('a11y-high-contrast')).toBe(true);

    localStorage.setItem(A11Y_STORAGE_KEY, '{not json');
    __resetAccessibilityForTests();
    expect(getAccessibilitySettings()).toMatchObject({ textScale: 1, highContrast: false, reducedMotion: null });
  });

  it('sanitizes garbage', () => {
    expect(sanitizeA11ySettings(null)).toEqual({ textScale: 1, highContrast: false, reducedMotion: null });
    expect(sanitizeA11ySettings({ textScale: 1.234, highContrast: 'yes', reducedMotion: 'reduce' })).toEqual({
      textScale: 1.23,
      highContrast: false,
      reducedMotion: true,
    });
  });

  it('notifies listeners and supports unsubscribe / reset', () => {
    const cb = vi.fn();
    const off = onAccessibilityChange(cb);
    setHighContrast(true);
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    resetAccessibility();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(getAccessibilitySettings().highContrast).toBe(false);
  });
});

describe('announce (aria-live)', () => {
  let dom;
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    __resetAccessibilityForTests();
    dom = installFakeDom();
  });
  afterEach(() => {
    __resetAccessibilityForTests();
    vi.useRealTimers();
    delete globalThis.document;
    delete globalThis.matchMedia;
  });

  const region = (id = 'a11y-live-polite') => dom.doc.getElementById(id);

  it('creates a polite status region and writes the text after a short delay', () => {
    expect(announce('  Hello   world ')).toBe(true);
    const el = region();
    expect(el.getAttribute('aria-live')).toBe('polite');
    expect(el.getAttribute('role')).toBe('status');
    expect(el.textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(el.textContent).toBe('Hello world');
  });

  it('plain messages replace each other; queued story text is never dropped', () => {
    announce('Yes');
    announce('No');
    vi.advanceTimersByTime(100);
    expect(region().textContent).toBe('No');

    announce('OAK: Hello there!', { queue: true });
    announce('FIGHT');
    vi.advanceTimersByTime(100);
    expect(region().textContent).toBe('OAK: Hello there! FIGHT');
  });

  it('ignores empty text and supports assertive', () => {
    expect(announce('   ')).toBe(false);
    announce('Danger', { politeness: 'assertive' });
    vi.advanceTimersByTime(100);
    expect(region('a11y-live-assertive').textContent).toBe('Danger');
    expect(region('a11y-live-assertive').getAttribute('role')).toBe('alert');
  });

  it('is a no-op without a document', () => {
    delete globalThis.document;
    expect(announce('hi')).toBe(false);
  });
});

describe('cursor ARIA helpers', () => {
  it('uses aria-selected for selectable roles and aria-current otherwise', () => {
    const opt = new FakeEl('button');
    opt.setAttribute('role', 'option');
    setCursorAria(opt, true);
    expect(opt.getAttribute('aria-selected')).toBe('true');
    setCursorAria(opt, false);
    expect(opt.getAttribute('aria-selected')).toBe('false');

    const item = new FakeEl('button');
    item.setAttribute('role', 'menuitem');
    setCursorAria(item, true);
    expect(item.getAttribute('aria-current')).toBe('true');
    expect(item.getAttribute('aria-selected')).toBe(null);
    setCursorAria(item, false);
    expect(item.getAttribute('aria-current')).toBe(null);
  });

  it('speechLabel prefers aria-label and strips cursor glyphs', () => {
    const a = new FakeEl('button');
    a.textContent = '▶  POTION   x3 ';
    expect(speechLabel(a)).toBe('POTION x3');
    a.setAttribute('aria-label', 'Potion, 3 left');
    expect(speechLabel(a)).toBe('Potion, 3 left');
  });
});

describe('help screen data', () => {
  it('lists every action with its current keys', () => {
    const rows = keyboardRows({ ...DEFAULT_BINDINGS, bag: ['KeyQ'] });
    expect(rows.map((r) => r.action)).toEqual([...ACTIONS]);
    expect(rows.find((r) => r.action === 'bag').keys).toEqual(['Q']);
    expect(rows.find((r) => r.action === 'up').keys).toEqual(['Up', 'W']);
  });

  it('maps gamepad buttons and the stick to actions', () => {
    const rows = gamepadRows();
    const confirm = rows.find((r) => r.action === 'confirm');
    expect(confirm.buttons).toContain('A');
    expect(rows.find((r) => r.action === 'up').buttons).toEqual(expect.arrayContaining(['D-pad Up', 'Left stick Up']));
    expect(rows.find((r) => r.action === 'menu').buttons).toContain('Start');
  });

  it('opens on the tab for the device used', () => {
    expect(tabForSource('touch')).toBe('touch');
    expect(tabForSource('touch-dpad')).toBe('touch');
    expect(tabForSource('pad0')).toBe('gamepad');
    expect(tabForSource('keyboard')).toBe('keyboard');
    expect(tabForSource(undefined)).toBe('keyboard');
    expect(HELP_TIPS.length).toBeGreaterThan(3);
  });
});

describe('Options: ACCESSIBILITY rows', () => {
  beforeEach(() => {
    localStorage.clear();
    __resetAccessibilityForTests();
    installFakeDom();
  });
  afterEach(() => {
    __resetAccessibilityForTests();
    delete globalThis.document;
    delete globalThis.matchMedia;
  });

  const row = (key) => A11Y_ROWS.find((r) => r.key === key);

  it('offers text size presets, high contrast and AUTO/ON/OFF reduced motion', () => {
    expect(A11Y_ROWS.map((r) => r.key)).toEqual(['textScale', 'highContrast', 'reducedMotion']);
    expect(row('textScale').values.map(row('textScale').label)).toEqual(['100%', '115%', '130%', '150%']);
    expect(row('reducedMotion').values.map(row('reducedMotion').label)).toEqual(['AUTO', 'ON', 'OFF']);
  });

  it('maps current settings to a choice (text size snaps to the nearest preset)', () => {
    expect(a11yValueIndex(row('textScale'), 1)).toBe(0);
    expect(a11yValueIndex(row('textScale'), 1.32)).toBe(2);
    expect(a11yValueIndex(row('textScale'), 1.6)).toBe(3);
    expect(a11yValueIndex(row('reducedMotion'), null)).toBe(0);
    expect(a11yValueIndex(row('reducedMotion'), false)).toBe(2);
    expect(a11yValueIndex(row('highContrast'), true)).toBe(1);
  });

  it('applying a row updates and persists the accessibility settings', () => {
    initAccessibility();
    row('textScale').apply(1.3);
    row('highContrast').apply(true);
    row('reducedMotion').apply(true);
    expect(getAccessibilitySettings()).toMatchObject({ textScale: 1.3, highContrast: true, reducedMotion: true });
    expect(JSON.parse(localStorage.getItem(A11Y_STORAGE_KEY))).toMatchObject({ textScale: 1.3, highContrast: true });
    row('reducedMotion').apply(null);
    expect(getAccessibilitySettings().reducedMotion).toBe(null);
  });
});
