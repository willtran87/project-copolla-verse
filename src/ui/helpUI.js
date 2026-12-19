/**
 * Controls & Help screen (Start Menu -> HELP).
 *
 * Shows the live keyboard bindings (from the input router, so rebinding in Options is reflected
 * immediately), the gamepad and touch layouts, and short how-to-play tips.
 *
 * Input: pushes an input-router layer while open, so keyboard, gamepad and touch all work:
 *   left / right   switch tab          up / down   scroll the page
 *   confirm        close (on CLOSE) or next tab
 *   cancel / menu  close
 * Mouse / touch: tabs and CLOSE are clickable; the backdrop closes.
 */
import { audio } from '../engine/audio.js';
import { input as defaultInput, ACTIONS, ACTION_LABELS, GAMEPAD_BUTTONS, formatKeyCode } from '../engine/input.js';
import { announce } from '../engine/accessibility.js';

const TABS = Object.freeze([
  { id: 'keyboard', label: 'KEYBOARD' },
  { id: 'gamepad', label: 'GAMEPAD' },
  { id: 'touch', label: 'TOUCH' },
  { id: 'tips', label: 'HOW TO PLAY' },
]);

const PAD_BUTTON_NAMES = Object.freeze({
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  8: 'Select / Back',
  9: 'Start',
  12: 'D-pad Up',
  13: 'D-pad Down',
  14: 'D-pad Left',
  15: 'D-pad Right',
});

const STICK_FOR_ACTION = Object.freeze({
  up: 'Left stick Up',
  down: 'Left stick Down',
  left: 'Left stick Left',
  right: 'Left stick Right',
});

/** Touch layout, matching src/ui/touchControls.js. */
const TOUCH_ROWS = Object.freeze([
  { control: 'D-pad', action: 'Move (slide your thumb to change direction)' },
  { control: 'A', action: ACTION_LABELS.confirm },
  { control: 'B', action: ACTION_LABELS.cancel },
  { control: 'START', action: ACTION_LABELS.menu },
  { control: 'Tap a button / menu item', action: 'Select it directly' },
  { control: 'Tap the dialogue box', action: 'Advance text' },
]);

export const HELP_TIPS = Object.freeze([
  'Walk into tall grass, caves and water to find wild Copollamons. Talk to people and read signs with Confirm.',
  'In battle choose FIGHT to attack, JOE-TEAM to switch, ITEM to heal or throw a Joeball at a weakened wild Copollamon, or RUN to escape a wild battle.',
  'Type matchups matter: super-effective moves deal double damage. Each move has limited PP.',
  'Heal your team for free at any Joe-Center. Save often from the Start Menu.',
  'Beat the eight Gym Leaders to earn badges, then challenge the Elite Four.',
  'Hold Run to move faster. Get a Bicycle later for even quicker travel.',
  'Open OPTION from the Start Menu to change text speed, rebind keys and more.',
]);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Pure: rows of { action, label, keys[] } for the keyboard table. */
export function keyboardRows(bindings) {
  return ACTIONS.map((action) => ({
    action,
    label: ACTION_LABELS[action] || action,
    keys: (bindings?.[action] || []).map(formatKeyCode),
  }));
}

/** Pure: rows of { action, label, buttons[] } for the gamepad table (standard mapping). */
export function gamepadRows() {
  const byAction = new Map();
  for (const [idx, action] of Object.entries(GAMEPAD_BUTTONS)) {
    if (!byAction.has(action)) byAction.set(action, []);
    byAction.get(action).push(PAD_BUTTON_NAMES[idx] || `Button ${idx}`);
  }
  for (const [action, stick] of Object.entries(STICK_FOR_ACTION)) {
    if (!byAction.has(action)) byAction.set(action, []);
    byAction.get(action).push(stick);
  }
  return ACTIONS.filter((a) => byAction.has(a)).map((action) => ({
    action,
    label: ACTION_LABELS[action] || action,
    buttons: byAction.get(action),
  }));
}

/** Pick the tab that matches the device the player used to open help. */
export function tabForSource(source) {
  const s = String(source || '');
  if (s.startsWith('touch')) return 'touch';
  if (s.startsWith('pad') || s.startsWith('gamepad')) return 'gamepad';
  return 'keyboard';
}

export class HelpUI {
  /**
   * @param {HTMLElement} rootEl
   * @param {{ onClose?: () => void, input?: object }} [handlers]
   */
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.input = handlers.input || defaultInput;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden help-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.tab = 'keyboard';
    this._popLayer = null;
    this._unsubBindings = null;

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
        return;
      }
      const tabBtn = e.target.closest?.('[data-help-tab]');
      if (tabBtn) {
        this.setTab(tabBtn.dataset.helpTab);
        return;
      }
      if (e.target.closest?.('[data-help-close]')) {
        audio.playSelect?.();
        this.close();
      }
    });

    this._onKey = (e, ctx) => {
      if (!this.isOpen || ctx.type !== 'keydown') return;
      if (ctx.is('left')) {
        e.preventDefault?.();
        this._cycleTab(-1);
      } else if (ctx.is('right')) {
        e.preventDefault?.();
        this._cycleTab(1);
      } else if (ctx.is('up') || ctx.is('down')) {
        e.preventDefault?.();
        const body = this.el.querySelector('.help-body');
        if (body) body.scrollTop += ctx.is('up') ? -48 : 48;
      } else if (ctx.isAny('cancel', 'menu')) {
        e.preventDefault?.();
        if (ctx.repeat) return;
        audio.playSelect?.();
        this.close();
      } else if (ctx.is('confirm')) {
        e.preventDefault?.();
        if (ctx.repeat) return;
        audio.playSelect?.();
        this.close();
      } else if (ctx.code === 'Tab') {
        e.preventDefault?.();
      }
    };
  }

  /** @param {{ tab?: string, source?: string }} [opts] */
  open(opts = {}) {
    const wanted = opts.tab || (opts.source ? tabForSource(opts.source) : null);
    if (wanted && TABS.some((t) => t.id === wanted)) this.tab = wanted;
    this.isOpen = true;
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = this.input.pushLayer('help', this._onKey, { isActive: () => this.isOpen });
    this._unsubBindings?.();
    this._unsubBindings = this.input.onBindingsChange?.(() => this.render()) || null;
    audio.playMenuOpen?.() ?? audio.playSelect?.();
    this.render();
    announce(`Controls and help. ${this._tabLabel()} tab. Left and right switch tabs, cancel closes.`);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this._unsubBindings?.();
    this._unsubBindings = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  setTab(id) {
    if (!TABS.some((t) => t.id === id) || id === this.tab) return;
    this.tab = id;
    audio.playSelect?.();
    this.render();
    announce(`${this._tabLabel()} tab`);
  }

  _cycleTab(delta) {
    const idx = TABS.findIndex((t) => t.id === this.tab);
    const next = TABS[(idx + delta + TABS.length) % TABS.length];
    this.setTab(next.id);
  }

  _tabLabel() {
    return TABS.find((t) => t.id === this.tab)?.label || '';
  }

  _renderKeyboard() {
    const rows = keyboardRows(this.input.getBindings?.() || {});
    return `
      <table class="help-table">
        <caption class="sr-only">Keyboard bindings</caption>
        <thead><tr><th scope="col">Action</th><th scope="col">Keys</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (r) => `<tr><th scope="row">${escapeHtml(r.label)}</th><td>${
                r.keys.length ? r.keys.map((k) => `<kbd>${escapeHtml(k)}</kbd>`).join(' ') : '<span class="help-muted">unbound</span>'
              }</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
      <p class="help-note">Rebind keys in OPTION. Changes show here straight away.</p>
    `;
  }

  _renderGamepad() {
    const rows = gamepadRows();
    return `
      <table class="help-table">
        <caption class="sr-only">Gamepad buttons (standard layout)</caption>
        <thead><tr><th scope="col">Action</th><th scope="col">Buttons</th></tr></thead>
        <tbody>
          ${rows
            .map((r) => `<tr><th scope="row">${escapeHtml(r.label)}</th><td>${r.buttons.map((b) => `<kbd>${escapeHtml(b)}</kbd>`).join(' ')}</td></tr>`)
            .join('')}
        </tbody>
      </table>
      <p class="help-note">Standard layout (Xbox naming). Connect a pad and press any button to start using it.</p>
    `;
  }

  _renderTouch() {
    return `
      <table class="help-table">
        <caption class="sr-only">Touch controls</caption>
        <thead><tr><th scope="col">Control</th><th scope="col">Does</th></tr></thead>
        <tbody>
          ${TOUCH_ROWS.map((r) => `<tr><th scope="row"><kbd>${escapeHtml(r.control)}</kbd></th><td>${escapeHtml(r.action)}</td></tr>`).join('')}
        </tbody>
      </table>
      <p class="help-note">The on-screen pad appears automatically on touch screens.</p>
    `;
  }

  _renderTips() {
    return `<ul class="help-tips">${HELP_TIPS.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`;
  }

  render() {
    if (!this.isOpen) return;
    const body =
      this.tab === 'gamepad'
        ? this._renderGamepad()
        : this.tab === 'touch'
          ? this._renderTouch()
          : this.tab === 'tips'
            ? this._renderTips()
            : this._renderKeyboard();
    this.el.innerHTML = `
      <div class="modal-card help-card" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <h2 id="help-title" class="help-title">CONTROLS &amp; HELP</h2>
        <div class="help-tabs" role="tablist" aria-label="Help sections">
          ${TABS.map(
            (t) => `<button type="button" role="tab" id="help-tab-${t.id}" class="help-tab${t.id === this.tab ? ' kb-focus' : ''}"
              data-help-tab="${t.id}" aria-selected="${t.id === this.tab}" aria-controls="help-panel" tabindex="${t.id === this.tab ? '0' : '-1'}">${t.label}</button>`
          ).join('')}
        </div>
        <div class="help-body" id="help-panel" role="tabpanel" aria-labelledby="help-tab-${this.tab}" tabindex="0">
          ${body}
        </div>
        <div class="help-footer">
          <span class="help-hint" aria-hidden="true">&#9664; &#9654; TAB &nbsp; &#9650; &#9660; SCROLL &nbsp; B / ESC CLOSE</span>
          <button type="button" class="action-btn help-close" data-help-close>CLOSE</button>
        </div>
      </div>
    `;
  }
}
