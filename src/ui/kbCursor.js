/**
 * Keyboard / gamepad focus cursor for DOM overlays — the ONE cursor helper.
 *
 * The cursor is the `.kb-focus` class (styled in style.css). It is independent of DOM focus so
 * it never fights the input router or native button activation; overlays drive it from their
 * input-router layer (the cursor never listens to keys itself).
 *
 * Because the cursor is not DOM focus, screen readers can't follow it on their own, so it is
 * mirrored into ARIA (`aria-selected` where the role supports it, otherwise `aria-current`) and
 * the newly selected item is spoken through the aria-live region.
 *
 * Exports
 *   KbCursor                      stateful cursor over a (re-rendered) container
 *   navTargets / setKbFocus / clearKbFocus / currentKbFocus / stepKbFocus / moveSpatial
 *                                 stateless helpers (used by the small modals)
 *   setCursorAria / speechLabel / announceCursor / elementKey
 */
import { announce } from '../engine/accessibility.js';

const FOCUS_CLASS = 'kb-focus';
const TEXT_TYPES = new Set(['text', 'search', 'email', 'number', 'password', 'tel', 'url', '']);

// --- ARIA / speech -------------------------------------------------------------------------------

/** Roles for which aria-selected is valid (ARIA 1.2). */
const SELECTABLE_ROLES = new Set(['option', 'tab', 'gridcell', 'row', 'treeitem', 'columnheader', 'rowheader']);

/** Reflect cursor state on an element as aria-selected (selectable roles) or aria-current. */
export function setCursorAria(el, on) {
  if (!el?.setAttribute) return;
  const role = el.getAttribute?.('role');
  if (role && SELECTABLE_ROLES.has(role)) {
    el.setAttribute('aria-selected', on ? 'true' : 'false');
  } else if (on) {
    el.setAttribute('aria-current', 'true');
  } else {
    el.removeAttribute?.('aria-current');
  }
}

/** Short spoken label for an element: aria-label, else its visible text (trimmed, capped). */
export function speechLabel(el) {
  if (!el) return '';
  const aria = el.getAttribute?.('aria-label');
  const raw = aria || el.textContent || el.value || el.title || '';
  const text = String(raw)
    .replace(/[▶▸▼▾◀►]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 140 ? `${text.slice(0, 137)}...` : text;
}

const lastSpoken = new WeakMap();

/** Announce el's label unless it is what this root announced last (re-renders stay quiet). */
export function announceCursor(root, el) {
  const label = speechLabel(el);
  if (!label) return;
  const key = root && typeof root === 'object' ? root : null;
  if (key && lastSpoken.get(key) === label) return;
  if (key) lastSpoken.set(key, label);
  announce(label);
}

// --- element helpers -----------------------------------------------------------------------------

/** Stable identity for an element across re-renders: #id, else its data-* attributes, else tag+text. */
export function elementKey(el) {
  if (!el) return null;
  if (el.id) return `#${el.id}`;
  const parts = [];
  for (const attr of el.attributes || []) {
    if (attr.name.startsWith('data-')) parts.push(`${attr.name}=${attr.value}`);
  }
  if (parts.length) return parts.join('|');
  const text = String(el.textContent || '').trim().slice(0, 40);
  return text ? `${el.tagName}:${text}` : null;
}

function isTextField(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  return TEXT_TYPES.has(String(el.type || 'text').toLowerCase());
}

function isDisabled(el) {
  return Boolean(el?.disabled) || el?.getAttribute?.('aria-disabled') === 'true';
}

function isShown(el) {
  if (!el || el.isConnected === false) return false;
  if (el.closest?.('.hidden,[hidden]')) return false;
  if (typeof el.getClientRects !== 'function') return true;
  return el.getClientRects().length > 0;
}

/** Visible elements matching selector inside root, in DOM order (enabled only by default). */
export function navTargets(root, selector, { includeDisabled = false } = {}) {
  if (!root || !selector) return [];
  return [...root.querySelectorAll(selector)].filter((el) => isShown(el) && (includeDisabled || !isDisabled(el)));
}

/** Mark el as the keyboard cursor within root (clears any previous cursor in root). */
export function setKbFocus(root, el, scroll = true, { speak = true } = {}) {
  if (!root) return;
  root.querySelectorAll(`.${FOCUS_CLASS}`).forEach((n) => {
    if (n !== el) {
      n.classList.remove(FOCUS_CLASS);
      setCursorAria(n, false);
    }
  });
  if (el) {
    el.classList.add(FOCUS_CLASS);
    setCursorAria(el, true);
    if (speak) announceCursor(root, el);
    if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}

export function clearKbFocus(root) {
  root?.querySelectorAll(`.${FOCUS_CLASS}`).forEach((n) => {
    n.classList.remove(FOCUS_CLASS);
    setCursorAria(n, false);
  });
}

/** The element holding the cursor among items (or null). */
export function currentKbFocus(root, items) {
  return items.find((el) => el.classList.contains(FOCUS_CLASS)) || null;
}

/**
 * Nearest element to `current` in direction (dx, dy) among `items`, by on-screen edge distance
 * (with a penalty for drifting sideways). When nothing lies that way it returns the next / previous
 * item in list order (wrapping) if `wrap`, else null. Without layout it always uses list order.
 */
export function moveSpatial(items, current, dx, dy, { wrap = true } = {}) {
  if (!items.length) return null;
  const idx = items.indexOf(current);
  if (idx < 0) return items[0];
  const linear = () => {
    const step = dx + dy > 0 ? 1 : -1;
    return items[(idx + step + items.length) % items.length];
  };
  const r = current.getBoundingClientRect?.();
  if (!r || (r.width === 0 && r.height === 0)) return linear();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === current) continue;
    const c = el.getBoundingClientRect();
    if (c.width === 0 && c.height === 0) continue;
    const ccx = c.left + c.width / 2;
    const ccy = c.top + c.height / 2;
    let primary;
    let ortho;
    if (dy) {
      if ((ccy - cy) * dy <= 2) continue;
      primary = Math.max(0, dy > 0 ? c.top - r.bottom : r.top - c.bottom) + Math.abs(ccy - cy) * 0.1;
      ortho = Math.max(0, c.left - r.right, r.left - c.right) + Math.abs(ccx - cx) * 0.05;
    } else {
      if ((ccx - cx) * dx <= 2) continue;
      primary = Math.max(0, dx > 0 ? c.left - r.right : r.left - c.right) + Math.abs(ccx - cx) * 0.1;
      ortho = Math.max(0, c.top - r.bottom, r.top - c.bottom) + Math.abs(ccy - cy) * 0.05;
    }
    const score = primary + ortho * 3;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) return best;
  return wrap ? linear() : null;
}

/** Stateless cursor step by a router ctx (ctx.dx / ctx.dy); returns the element now focused. */
export function stepKbFocus(root, items, ctx) {
  const current = currentKbFocus(root, items);
  const next = current ? moveSpatial(items, current, ctx.dx, ctx.dy) : items[0] || null;
  setKbFocus(root, next);
  return next;
}

// --- stateful cursor -----------------------------------------------------------------------------

/**
 * A keyboard cursor over the matching elements of a (re-rendered) container. It remembers the
 * focused element by elementKey() so it survives innerHTML re-renders.
 *
 * Construct with an options object
 *   new KbCursor({ root, selector, includeDisabled, onLand, preferred, activateRestores })
 * or positionally (older call sites)
 *   new KbCursor(getRoot, selector, { preferred })
 * `root` is a function returning the container; `selector` a string or a function returning one.
 *
 * After a re-render call sync() (keep the remembered item, or the one at its old index) or
 * restore() (same, but always lands somewhere: remembered -> old index -> preferred -> first).
 */
export class KbCursor {
  constructor(rootOrOpts, selector, opts = {}) {
    const o =
      typeof rootOrOpts === 'function'
        ? { ...opts, root: rootOrOpts, selector, activateRestores: opts.activateRestores ?? true }
        : { ...(rootOrOpts || {}) };
    this._root = o.root || (() => null);
    this._selector = o.selector || 'button';
    this.includeDisabled = Boolean(o.includeDisabled);
    this.onLand = o.onLand || null;
    this.preferred = o.preferred || null;
    /** activate() with nothing focused: restore() and click (true) or do nothing (false). */
    this.activateRestores = Boolean(o.activateRestores);
    /** Remembered element key (public: some overlays check it). */
    this.key = null;
    this._lastIdx = -1;
    this._tracking = false;
  }

  /** Back-compat alias for the positional constructor's property names. */
  getRoot() {
    return this._root?.() || null;
  }

  get selector() {
    return typeof this._selector === 'function' ? this._selector() : this._selector;
  }

  items() {
    return navTargets(this.getRoot(), this.selector, { includeDisabled: this.includeDisabled });
  }

  /** The focused element: the remembered one if it is still there, else whatever has the class. */
  current() {
    const items = this.items();
    if (this.key) {
      const byKey = items.find((el) => elementKey(el) === this.key);
      if (byKey) return byKey;
    }
    return items.find((el) => el.classList.contains(FOCUS_CLASS)) || null;
  }

  index() {
    const cur = this.current();
    return cur ? this.items().indexOf(cur) : -1;
  }

  /** Re-apply the cursor after a re-render (falls back to the old index if the item is gone). */
  sync() {
    const root = this.getRoot();
    if (!root) return null;
    if (!this.key) {
      clearKbFocus(root);
      return null;
    }
    const items = this.items();
    let el = items.find((it) => elementKey(it) === this.key) || null;
    if (!el && items.length && this._lastIdx >= 0) {
      el = items[Math.min(this._lastIdx, items.length - 1)];
      this.key = elementKey(el);
    }
    if (!el) {
      clearKbFocus(root);
      return null;
    }
    this._lastIdx = items.indexOf(el);
    setKbFocus(root, el, false, { speak: false });
    return el;
  }

  /** Move the cursor to an element (null clears it). Speaks it; calls onLand when `land`. */
  set(el, { land = true, scroll = true } = {}) {
    const root = this.getRoot();
    if (!el) {
      this.key = null;
      this._lastIdx = -1;
      clearKbFocus(root);
      return null;
    }
    this.key = elementKey(el);
    this._lastIdx = this.items().indexOf(el);
    setKbFocus(root, el, scroll);
    if (land) this.onLand?.(el);
    return el;
  }

  /** set() without onLand (positional-API name). */
  focus(el, scroll = true) {
    return this.set(el, { land: false, scroll });
  }

  /** Put the cursor on `preferred` / the first item if it has none (or its target vanished). */
  ensure(preferred = null) {
    const cur = this.current();
    if (cur) {
      this.sync();
      return cur;
    }
    const items = this.items();
    const pick = (preferred && items.includes(preferred) ? preferred : null) || items[0] || null;
    if (!pick) {
      this.clear();
      return null;
    }
    return this.set(pick, { land: false });
  }

  /** Re-apply after a re-render, always landing somewhere when there are items. No scrolling. */
  restore() {
    const items = this.items();
    if (!items.length) {
      clearKbFocus(this.getRoot());
      return null;
    }
    let el = null;
    if (this.key) el = items.find((n) => elementKey(n) === this.key) || null;
    if (!el && this.key && this._lastIdx >= 0) el = items[Math.min(this._lastIdx, items.length - 1)];
    if (!el) el = this.preferred?.() || items[0];
    if (!items.includes(el)) el = items[0];
    // No scrolling on re-render: a mouse click further down the list must not jump the view.
    return this.set(el, { land: false, scroll: false });
  }

  /** Forget the remembered target but leave the DOM alone (next restore() picks preferred/first). */
  reset() {
    this.key = null;
    this._lastIdx = -1;
  }

  /** Forget the target and remove the cursor from the DOM. */
  clear() {
    this.reset();
    clearKbFocus(this.getRoot());
  }

  /**
   * move(delta, { wrap }) — list-order step by a number (wraps by default).
   * move(ctx)             — spatial step by a router ctx (ctx.dx / ctx.dy), wrapping in list order
   *                         when nothing lies that way; lands on restore() if nothing is focused.
   */
  move(deltaOrCtx, { wrap = true } = {}) {
    const items = this.items();
    if (!items.length) return null;
    const cur = this.current();
    if (typeof deltaOrCtx === 'object' && deltaOrCtx !== null) {
      if (!cur) return this.restore();
      return this.set(moveSpatial(items, cur, deltaOrCtx.dx || 0, deltaOrCtx.dy || 0, { wrap: true }));
    }
    const delta = Number(deltaOrCtx) || 0;
    let idx = cur ? items.indexOf(cur) : -1;
    if (idx < 0) idx = delta > 0 ? -1 : items.length;
    let next = idx + delta;
    if (wrap) next = (next + items.length) % items.length;
    else next = Math.max(0, Math.min(items.length - 1, next));
    return this.set(items[next]);
  }

  /** Spatial step to the nearest element in direction (dx, dy); null (no move) at an edge. */
  moveSpatial(dx, dy) {
    const items = this.items();
    if (!items.length) return null;
    const cur = this.current();
    if (!cur) return this.set(items[0]);
    const next = moveSpatial(items, cur, dx, dy, { wrap: false });
    return next ? this.set(next) : null;
  }

  /** Activate the focused element: click it, or focus it if it is a text field. */
  activate() {
    const el = this.current() || (this.activateRestores ? this.restore() : null);
    if (!el) return null;
    if (isTextField(el)) {
      el.focus?.({ preventScroll: true });
      return el;
    }
    if (isDisabled(el)) return null;
    el.click?.();
    return el;
  }

  /** Move the cursor to whatever the pointer presses, so keyboard and mouse stay in step. */
  trackPointer() {
    const root = this.getRoot();
    if (!root || this._tracking) return this;
    this._tracking = true;
    root.addEventListener(
      'pointerdown',
      (e) => {
        const sel = this.selector;
        const hit = sel ? e.target?.closest?.(sel) : null;
        if (hit && root.contains(hit) && this.items().includes(hit)) this.set(hit, { land: false, scroll: false });
      },
      true
    );
    return this;
  }
}
