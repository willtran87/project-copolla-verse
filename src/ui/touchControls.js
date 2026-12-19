/**
 * On-screen touch controls: a D-pad plus A (confirm), B (cancel) and START (menu).
 *
 * Feeds the shared input router (`input.press` / `input.release`), so every overlay and the
 * world see exactly the same actions as from a keyboard or gamepad. Shown only on touch
 * devices (coarse pointer, or after the first touch); hidden on desktop and in headless e2e.
 * While shown, `body.has-touch-controls` lifts the dialogue box above the controls. In battle
 * (`body.battle-ui-open`, toggled by battleUI.js) style.css compacts the controls, hides START
 * and makes the battle panel leave room for them, so they never cover the command buttons.
 */
import { input as sharedInput } from '../engine/input.js';

const DPAD_DEADZONE_PX = 10;

/** True when the primary pointer is a finger. */
export function isTouchDevice() {
  try {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(pointer: coarse)')?.matches) return true;
  } catch {
    // ignore
  }
  return false;
}

/** Directions (8-way) for a vector from the D-pad centre; screen Y grows downward. */
function directionsFor(dx, dy) {
  if (Math.hypot(dx, dy) < DPAD_DEADZONE_PX) return [];
  const angle = (Math.atan2(-dy, dx) * 180) / Math.PI; // 0 = right, 90 = up
  const a = (angle + 360) % 360;
  const sector = Math.round(a / 45) % 8;
  return [
    ['right'],
    ['up', 'right'],
    ['up'],
    ['up', 'left'],
    ['left'],
    ['down', 'left'],
    ['down'],
    ['down', 'right'],
  ][sector];
}

/**
 * Mount the controls under rootEl. Returns { el, destroy, setVisible, isVisible }.
 * opts.force: true/false to override touch detection (tests, settings).
 */
export function initTouchControls(rootEl, { input = sharedInput, force = null } = {}) {
  const host = rootEl || document.body;
  const el = document.createElement('div');
  el.className = 'touch-controls hidden';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <div class="touch-dpad" data-touch-dpad>
      <span class="touch-dpad-arm up" data-dir="up">&#9650;</span>
      <span class="touch-dpad-arm down" data-dir="down">&#9660;</span>
      <span class="touch-dpad-arm left" data-dir="left">&#9664;</span>
      <span class="touch-dpad-arm right" data-dir="right">&#9654;</span>
      <span class="touch-dpad-hub"></span>
    </div>
    <div class="touch-start-wrap">
      <button type="button" class="touch-btn touch-start" data-action="menu" tabindex="-1">START</button>
    </div>
    <div class="touch-ab">
      <button type="button" class="touch-btn touch-b" data-action="cancel" tabindex="-1">B</button>
      <button type="button" class="touch-btn touch-a" data-action="confirm" tabindex="-1">A</button>
    </div>
  `;
  host.appendChild(el);

  const cleanups = [];
  const on = (target, type, fn, options) => {
    target.addEventListener(type, fn, options);
    cleanups.push(() => target.removeEventListener(type, fn, options));
  };

  // --- D-pad: one pointer, slide between directions ---------------------------------------
  const dpad = el.querySelector('[data-touch-dpad]');
  let dpadPointer = null;
  let dpadDirs = new Set();
  const setDpadDirs = (dirs) => {
    const next = new Set(dirs);
    for (const d of dpadDirs) if (!next.has(d)) input.release(d, 'touch-dpad');
    for (const d of next) if (!dpadDirs.has(d)) input.press(d, 'touch-dpad');
    dpadDirs = next;
    dpad.querySelectorAll('[data-dir]').forEach((arm) => arm.classList.toggle('pressed', next.has(arm.dataset.dir)));
  };
  const dpadUpdate = (e) => {
    const r = dpad.getBoundingClientRect();
    setDpadDirs(directionsFor(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)));
  };
  const dpadEnd = (e) => {
    if (dpadPointer === null || (e && e.pointerId !== dpadPointer)) return;
    dpadPointer = null;
    setDpadDirs([]);
  };
  on(dpad, 'pointerdown', (e) => {
    e.preventDefault();
    if (dpadPointer !== null) return;
    dpadPointer = e.pointerId;
    try {
      dpad.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dpadUpdate(e);
  });
  on(dpad, 'pointermove', (e) => {
    if (e.pointerId !== dpadPointer) return;
    e.preventDefault();
    dpadUpdate(e);
  });
  on(dpad, 'pointerup', dpadEnd);
  on(dpad, 'pointercancel', dpadEnd);
  on(dpad, 'lostpointercapture', dpadEnd);

  // --- A / B / START ---------------------------------------------------------------------
  el.querySelectorAll('.touch-btn').forEach((btn) => {
    const action = btn.dataset.action;
    let pointer = null;
    const end = (e) => {
      if (pointer === null || (e && e.pointerId !== pointer)) return;
      pointer = null;
      btn.classList.remove('pressed');
      input.release(action, 'touch');
    };
    on(btn, 'pointerdown', (e) => {
      e.preventDefault();
      if (pointer !== null) return;
      pointer = e.pointerId;
      btn.classList.add('pressed');
      input.press(action, 'touch');
    });
    on(btn, 'pointerup', end);
    on(btn, 'pointercancel', end);
    on(btn, 'pointerleave', end);
    // The press already went through the router; don't let the synthetic click do anything.
    on(btn, 'click', (e) => e.preventDefault());
  });

  on(el, 'contextmenu', (e) => e.preventDefault());

  // --- Visibility ------------------------------------------------------------------------
  let visible = false;
  const setVisible = (show) => {
    visible = Boolean(show);
    el.classList.toggle('hidden', !visible);
    document.body?.classList.toggle('has-touch-controls', visible);
    if (!visible) {
      setDpadDirs([]);
      for (const btn of el.querySelectorAll('.touch-btn.pressed')) {
        btn.classList.remove('pressed');
        input.release(btn.dataset.action, 'touch');
      }
    }
  };

  if (force === true || (force === null && isTouchDevice())) {
    setVisible(true);
  } else if (force === null && typeof window !== 'undefined') {
    // Hybrid devices: reveal on the first real touch.
    const onFirstTouch = () => {
      window.removeEventListener('touchstart', onFirstTouch);
      setVisible(true);
    };
    on(window, 'touchstart', onFirstTouch, { passive: true });
  }

  return {
    el,
    setVisible,
    isVisible: () => visible,
    destroy() {
      setVisible(false);
      for (const fn of cleanups.splice(0)) fn();
      el.remove();
    },
  };
}

export default initTouchControls;
