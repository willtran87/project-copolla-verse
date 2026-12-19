/**
 * Keyboard / gamepad focus cursor for DOM overlays.
 *
 * Tracks one "focused" element among the elements matching a selector inside a root, by a
 * stable key (id or data-* attributes), so the cursor survives the innerHTML re-renders most
 * overlays do. The focused element gets the `kb-focus` class (see style.css). Movement is
 * list-order (`move`) or spatial (`moveSpatial`, nearest element in a direction).
 *
 * The cursor does not listen to keys itself: overlays call it from their input-router layer.
 */

const FOCUS_CLASS = 'kb-focus';

/** Stable identity for an element across re-renders. */
export function elementKey(el) {
  if (!el) return null;
  if (el.id) return `#${el.id}`;
  const parts = [];
  for (const attr of el.attributes || []) {
    if (attr.name.startsWith('data-')) parts.push(`${attr.name}=${attr.value}`);
  }
  if (parts.length) return parts.join('|');
  return null;
}

function isVisible(el) {
  if (!el || !el.isConnected) return false;
  if (typeof el.getClientRects !== 'function') return true;
  return el.getClientRects().length > 0;
}

function isTextField(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag !== 'INPUT') return false;
  const type = String(el.type || 'text').toLowerCase();
  return ['text', 'search', 'email', 'number', 'password', 'tel', 'url', ''].includes(type);
}

export class KbCursor {
  /**
   * @param {object} opts
   * @param {() => Element|null} opts.root
   * @param {string|(() => string)} opts.selector  focusable elements
   * @param {boolean} [opts.includeDisabled=false] keep disabled elements in the set (cursor
   *   can rest on them; activate() is a no-op there)
   * @param {(el: Element) => void} [opts.onLand] called after the cursor moves onto an element
   */
  constructor({ root, selector = 'button', includeDisabled = false, onLand = null } = {}) {
    this._root = root;
    this._selector = selector;
    this.includeDisabled = includeDisabled;
    this.onLand = onLand;
    this.key = null;
    this._lastIdx = -1;
  }

  _sel() {
    return typeof this._selector === 'function' ? this._selector() : this._selector;
  }

  items() {
    const root = this._root?.();
    if (!root) return [];
    const sel = this._sel();
    if (!sel) return [];
    return [...root.querySelectorAll(sel)].filter(
      (el) => isVisible(el) && (this.includeDisabled || !el.disabled)
    );
  }

  current() {
    if (!this.key) return null;
    const items = this.items();
    return items.find((el) => elementKey(el) === this.key) || null;
  }

  index() {
    const cur = this.current();
    return cur ? this.items().indexOf(cur) : -1;
  }

  /** Re-apply the focus class after a re-render (falls back to the nearest index if gone). */
  sync() {
    const root = this._root?.();
    if (!root) return null;
    root.querySelectorAll(`.${FOCUS_CLASS}`).forEach((el) => el.classList.remove(FOCUS_CLASS));
    if (!this.key) return null;
    const items = this.items();
    let el = items.find((it) => elementKey(it) === this.key) || null;
    if (!el && items.length && this._lastIdx >= 0) {
      el = items[Math.min(this._lastIdx, items.length - 1)];
      this.key = elementKey(el);
    }
    if (!el) return null;
    this._lastIdx = items.indexOf(el);
    el.classList.add(FOCUS_CLASS);
    return el;
  }

  /** Move the cursor to an element (or the first item for null/undefined when `fallback`). */
  set(el, { land = true, scroll = true } = {}) {
    if (!el) {
      this.key = null;
      this._lastIdx = -1;
      this.sync();
      return null;
    }
    this.key = elementKey(el);
    const items = this.items();
    this._lastIdx = items.indexOf(el);
    this.sync();
    if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    if (land) this.onLand?.(el);
    return el;
  }

  /** Put the cursor on the first matching item if it has none (or its target vanished). */
  ensure(preferred = null) {
    const cur = this.current();
    if (cur) {
      this.sync();
      return cur;
    }
    const items = this.items();
    const pick = (preferred && items.includes(preferred) ? preferred : null) || items[0] || null;
    if (!pick) {
      this.key = null;
      this.sync();
      return null;
    }
    return this.set(pick, { land: false });
  }

  clear() {
    this.key = null;
    this._lastIdx = -1;
    this.sync();
  }

  /** List-order move (wraps by default). */
  move(delta, { wrap = true } = {}) {
    const items = this.items();
    if (!items.length) return null;
    const cur = this.current();
    let idx = cur ? items.indexOf(cur) : -1;
    if (idx < 0) idx = delta > 0 ? -1 : items.length;
    let next = idx + delta;
    if (wrap) next = (next + items.length) % items.length;
    else next = Math.max(0, Math.min(items.length - 1, next));
    return this.set(items[next]);
  }

  /** Spatial move: nearest element in direction (dx, dy). Falls back to list order. */
  moveSpatial(dx, dy) {
    const items = this.items();
    if (!items.length) return null;
    const cur = this.current();
    if (!cur) return this.set(items[0]);
    const r = cur.getBoundingClientRect?.();
    if (!r || (r.width === 0 && r.height === 0)) return this.move(dx + dy || 1);
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const c = el.getBoundingClientRect();
      if (c.width === 0 && c.height === 0) continue;
      const ccx = c.left + c.width / 2;
      const ccy = c.top + c.height / 2;
      let primary;
      let ortho;
      if (dy) {
        if ((ccy - cy) * dy <= 2) continue;
        primary = Math.max(0, dy > 0 ? c.top - r.bottom : r.top - c.bottom);
        ortho = Math.max(0, c.left - r.right, r.left - c.right);
        primary += Math.abs(ccy - cy) * 0.1;
        ortho += Math.abs(ccx - cx) * 0.05;
      } else {
        if ((ccx - cx) * dx <= 2) continue;
        primary = Math.max(0, dx > 0 ? c.left - r.right : r.left - c.right);
        ortho = Math.max(0, c.top - r.bottom, r.top - c.bottom);
        primary += Math.abs(ccx - cx) * 0.1;
        ortho += Math.abs(ccy - cy) * 0.05;
      }
      const score = primary + ortho * 3;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (!best) return null;
    return this.set(best);
  }

  /** Activate the focused element: click it, or focus it if it is a text field. */
  activate() {
    const el = this.current();
    if (!el) return null;
    if (isTextField(el)) {
      el.focus?.({ preventScroll: true });
      return el;
    }
    if (el.disabled) return null;
    el.click?.();
    return el;
  }
}
