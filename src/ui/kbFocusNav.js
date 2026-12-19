/**
 * Small helpers for keyboard focus cursors in DOM overlays (used with the input router).
 * The cursor is the `.kb-focus` class (styled in style.css); it is independent of DOM focus so
 * it never fights the router or native button activation.
 */

/** Visible, enabled elements matching selector inside root, in DOM order. */
export function navTargets(root, selector) {
  if (!root) return [];
  return [...root.querySelectorAll(selector)].filter((el) => {
    if (el.disabled || el.getAttribute?.('aria-disabled') === 'true') return false;
    if (el.closest?.('.hidden,[hidden]')) return false;
    // offsetParent is null for display:none subtrees (but also for position:fixed; allow those).
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
    return true;
  });
}

/** Mark el as the keyboard cursor within root (clears any previous cursor in root). */
export function setKbFocus(root, el, scroll = true) {
  if (!root) return;
  root.querySelectorAll('.kb-focus').forEach((n) => {
    if (n !== el) n.classList.remove('kb-focus');
  });
  if (el) {
    el.classList.add('kb-focus');
    if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}

export function clearKbFocus(root) {
  root?.querySelectorAll('.kb-focus').forEach((n) => n.classList.remove('kb-focus'));
}

/**
 * Next element from `current` in direction (dx, dy) among `items`, by on-screen position.
 * Falls back to list order (wrapping) when layout is unavailable or nothing lies that way.
 */
export function moveSpatial(items, current, dx, dy) {
  if (!items.length) return null;
  const idx = items.indexOf(current);
  if (idx < 0) return items[0];
  const linear = () => {
    const step = dx + dy > 0 ? 1 : -1;
    return items[(idx + step + items.length) % items.length];
  };
  const r0 = current.getBoundingClientRect?.();
  if (!r0 || (r0.width === 0 && r0.height === 0)) return linear();
  const cx = r0.left + r0.width / 2;
  const cy = r0.top + r0.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;
    const ddx = ex - cx;
    const ddy = ey - cy;
    // Must lie in the requested direction (with a little tolerance for same-row/column).
    if (dx > 0 && ddx <= 4) continue;
    if (dx < 0 && ddx >= -4) continue;
    if (dy > 0 && ddy <= 4) continue;
    if (dy < 0 && ddy >= -4) continue;
    const primary = dx !== 0 ? Math.abs(ddx) : Math.abs(ddy);
    const secondary = dx !== 0 ? Math.abs(ddy) : Math.abs(ddx);
    const score = primary + secondary * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best || linear();
}

/**
 * Generic cursor step: returns the element now focused. `items` from navTargets(); current is the
 * element holding `.kb-focus` (or null).
 */
export function stepKbFocus(root, items, ctx) {
  const current = items.find((el) => el.classList.contains('kb-focus')) || null;
  let next;
  if (!current) next = items[0] || null;
  else next = moveSpatial(items, current, ctx.dx, ctx.dy);
  setKbFocus(root, next);
  return next;
}

/** The element currently holding the cursor inside root (if still a valid target). */
export function currentKbFocus(root, items) {
  return items.find((el) => el.classList.contains('kb-focus')) || null;
}

function keyOf(el) {
  if (!el) return null;
  if (el.id) return `#${el.id}`;
  const ds = el.dataset ? Object.entries(el.dataset).map(([k, v]) => `${k}=${v}`).join('&') : '';
  if (ds) return `${el.tagName}[${ds}]`;
  return `${el.tagName}:${(el.textContent || '').trim().slice(0, 40)}`;
}

/**
 * A keyboard cursor over the matching elements of a (re-rendered) container. It remembers the
 * focused element by id / data-* / text so it survives innerHTML re-renders: call restore()
 * after each render.
 */
export class KbCursor {
  /**
   * @param {() => Element|null} getRoot
   * @param {string} selector focusable targets
   * @param {{ preferred?: () => Element|null }} [opts] default target when nothing is focused
   */
  constructor(getRoot, selector, opts = {}) {
    this.getRoot = getRoot;
    this.selector = selector;
    this.opts = opts;
    this._key = null;
    this._idx = 0;
  }

  items() {
    return navTargets(this.getRoot(), this.selector);
  }

  current() {
    const root = this.getRoot();
    if (!root) return null;
    const items = this.items();
    return items.find((el) => el.classList.contains('kb-focus')) || null;
  }

  focus(el, scroll = true) {
    const root = this.getRoot();
    setKbFocus(root, el, scroll);
    if (el) {
      this._key = keyOf(el);
      this._idx = Math.max(0, this.items().indexOf(el));
    }
    return el;
  }

  /** Forget the remembered target (next restore() picks the preferred/first element). */
  reset() {
    this._key = null;
    this._idx = 0;
  }

  /** Move the cursor to whatever the mouse presses, so keyboard and mouse stay in step. */
  trackPointer() {
    const root = this.getRoot();
    if (!root || this._tracking) return this;
    this._tracking = true;
    root.addEventListener(
      'pointerdown',
      (e) => {
        const hit = e.target?.closest?.(this.selector);
        if (hit && root.contains(hit) && this.items().includes(hit)) this.focus(hit, false);
      },
      true
    );
    return this;
  }

  /** Re-apply the cursor after a re-render. */
  restore() {
    const items = this.items();
    if (!items.length) {
      clearKbFocus(this.getRoot());
      return null;
    }
    let el = null;
    if (this._key) el = items.find((n) => keyOf(n) === this._key) || null;
    if (!el && this._key) el = items[Math.min(this._idx, items.length - 1)];
    if (!el) el = this.opts.preferred?.() || items[0];
    if (el && !items.includes(el)) el = items[0];
    // No scrolling on re-render: a mouse click further down the list must not jump the view.
    return this.focus(el, false);
  }

  /** Move by a router ctx (ctx.dx / ctx.dy). */
  move(ctx) {
    const items = this.items();
    if (!items.length) return null;
    const cur = this.current();
    const next = cur ? moveSpatial(items, cur, ctx.dx, ctx.dy) : this.restore();
    return this.focus(next);
  }

  /** Click the focused element; returns true if something was activated. */
  activate() {
    const el = this.current() || this.restore();
    if (!el) return false;
    el.click();
    return true;
  }
}
