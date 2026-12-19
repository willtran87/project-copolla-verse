// The merged keyboard-cursor helper (src/ui/kbCursor.js), exercised through both constructor
// styles that the overlays use, with a tiny fake DOM (Node environment).
import { describe, it, expect } from 'vitest';
import { KbCursor, moveSpatial, navTargets, setKbFocus, stepKbFocus, elementKey } from '../../src/ui/kbCursor.js';

class El {
  constructor({ id = '', data = {}, text = '', x = 0, y = 0, w = 40, h = 20, disabled = false, tag = 'BUTTON' } = {}) {
    this.id = id;
    this.tagName = tag;
    this.textContent = text;
    this.disabled = disabled;
    this.isConnected = true;
    this.rect = { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h };
    this.attrs = new Map(Object.entries(data).map(([k, v]) => [`data-${k}`, String(v)]));
    this.clicks = 0;
    const cls = new Set();
    this.classList = {
      add: (c) => cls.add(c),
      remove: (c) => cls.delete(c),
      contains: (c) => cls.has(c),
      toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)),
    };
  }
  get attributes() {
    return [...this.attrs].map(([name, value]) => ({ name, value }));
  }
  getAttribute(k) {
    return this.attrs.has(k) ? this.attrs.get(k) : null;
  }
  setAttribute(k, v) {
    this.attrs.set(k, String(v));
  }
  removeAttribute(k) {
    this.attrs.delete(k);
  }
  closest() {
    return null;
  }
  getClientRects() {
    return [this.rect];
  }
  getBoundingClientRect() {
    return this.rect;
  }
  click() {
    this.clicks += 1;
  }
}

class Root {
  constructor(items) {
    this.items = items;
  }
  querySelectorAll(sel) {
    if (sel === '.kb-focus') return this.items.filter((el) => el.classList.contains('kb-focus'));
    return this.items;
  }
}

// 2 x 2 grid:  a b
//              c d
function grid() {
  const a = new El({ id: 'a', x: 0, y: 0 });
  const b = new El({ id: 'b', x: 100, y: 0 });
  const c = new El({ id: 'c', x: 0, y: 50 });
  const d = new El({ id: 'd', x: 100, y: 50 });
  return { a, b, c, d, root: new Root([a, b, c, d]) };
}

describe('KbCursor (options-object style)', () => {
  it('moves spatially, stops at edges, and moves in list order', () => {
    const { a, b, c, d, root } = grid();
    const cur = new KbCursor({ root: () => root, selector: 'button' });
    expect(cur.ensure()).toBe(a);
    expect(a.classList.contains('kb-focus')).toBe(true);
    expect(a.getAttribute('aria-current')).toBe('true');
    expect(cur.moveSpatial(1, 0)).toBe(b);
    expect(a.classList.contains('kb-focus')).toBe(false);
    expect(cur.moveSpatial(0, 1)).toBe(d);
    expect(cur.moveSpatial(0, 1)).toBe(null); // edge: no wrap
    expect(cur.current()).toBe(d);
    expect(cur.move(1)).toBe(a); // list order wraps d -> a
    expect(cur.move(-1, { wrap: false })).toBe(a);
    expect(c).toBeTruthy();
  });

  it('survives a re-render by key (sync), and falls back to the old index', () => {
    const { root } = grid();
    const cur = new KbCursor({ root: () => root });
    cur.set(root.items[3]);
    // Re-render: brand-new elements with the same ids.
    root.items = ['a', 'b', 'c', 'd'].map((id, i) => new El({ id, x: (i % 2) * 100, y: Math.floor(i / 2) * 50 }));
    expect(cur.sync()).toBe(root.items[3]);
    root.items = root.items.slice(0, 2);
    expect(cur.sync()).toBe(root.items[1]);
  });

  it('activate() clicks the focused item but does nothing without one', () => {
    const { a, root } = grid();
    const cur = new KbCursor({ root: () => root });
    expect(cur.activate()).toBe(null);
    expect(a.clicks).toBe(0);
    cur.ensure();
    expect(cur.activate()).toBe(a);
    expect(a.clicks).toBe(1);
  });

  it('skips disabled items unless includeDisabled', () => {
    const g1 = grid();
    g1.a.disabled = true;
    expect(new KbCursor({ root: () => g1.root }).ensure()).toBe(g1.b);
    const g2 = grid();
    g2.a.disabled = true;
    expect(new KbCursor({ root: () => g2.root, includeDisabled: true }).ensure()).toBe(g2.a);
  });
});

describe('KbCursor (positional style)', () => {
  it('restore() lands on preferred, move(ctx) wraps, activate() restores and clicks', () => {
    const { a, b, c, d, root } = grid();
    const cur = new KbCursor(() => root, 'button', { preferred: () => c });
    expect(cur.restore()).toBe(c);
    expect(cur.move({ dx: 1, dy: 0 })).toBe(d);
    expect(cur.move({ dx: 1, dy: 0 })).toBe(a); // nothing to the right: list order wraps
    cur.reset();
    cur.clear();
    expect(cur.current()).toBe(null);
    expect(cur.activate()).toBe(c); // restores to preferred, then clicks
    expect(c.clicks).toBe(1);
    expect(cur.focus(b)).toBe(b);
    expect(cur.key).toBe('#b');
  });
});

describe('stateless helpers', () => {
  it('navTargets filters disabled; stepKbFocus / setKbFocus move the class', () => {
    const { a, b, root } = grid();
    b.setAttribute('aria-disabled', 'true');
    expect(navTargets(root, 'button')).not.toContain(b);
    const items = navTargets(root, 'button');
    expect(stepKbFocus(root, items, { dx: 0, dy: 0 })).toBe(a);
    setKbFocus(root, items[1]);
    expect(a.classList.contains('kb-focus')).toBe(false);
  });

  it('moveSpatial wraps only when asked', () => {
    const { a, b, c, d } = grid();
    const items = [a, b, c, d];
    expect(moveSpatial(items, b, 1, 0)).toBe(c);
    expect(moveSpatial(items, b, 1, 0, { wrap: false })).toBe(null);
    expect(moveSpatial(items, a, 0, 1)).toBe(c);
  });

  it('elementKey: id, data-*, then tag + text', () => {
    expect(elementKey(new El({ id: 'x' }))).toBe('#x');
    expect(elementKey(new El({ data: { item: 'potion' } }))).toBe('data-item=potion');
    expect(elementKey(new El({ text: ' Buy ' }))).toBe('BUTTON:Buy');
  });
});
