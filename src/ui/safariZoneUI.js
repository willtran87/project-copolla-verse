import { SPECIES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeAssetUrl(rawUrl) {
  if (!rawUrl) return '';
  const str = String(rawUrl).trim();
  if (/^(https?:|data:|blob:|\.\/)/i.test(str)) return str;
  return `./${str.replace(/^\/+/, '')}`;
}

function ensureSafariZoneStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-safari-zone-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-safari-zone-styles';
  style.textContent = `
    :where(.sz-hud-bar) {
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 15;
      pointer-events: none;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      background: linear-gradient(180deg, var(--red-paper-top, #f8f8f0) 0%, var(--red-paper-bot, #ececd8) 100%);
      color: var(--red-ink, #181818);
      border: 3px solid var(--red-ink, #181818);
      border-top: 4px solid #15803d;
      box-shadow: 3px 3px 0 rgba(24, 24, 24, 0.35);
      border-radius: 5px;
      padding: 6px 14px;
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 10px;
      line-height: 1.3;
    }
    :where(.sz-hud-tag) {
      color: #166534;
      font-weight: 700;
    }
    :where(.sz-hud-stat) {
      background: #ffffff;
      border: 2px solid var(--red-ink, #181818);
      border-radius: 3px;
      padding: 3px 8px;
    }
    :where(.sz-hud-stat.warn) {
      background: #fef2f2;
      color: #b91c1c;
      border-color: #b91c1c;
    }
    :where(.sz-card) {
      width: min(580px, 95vw);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    :where(.sz-arena) {
      background: linear-gradient(180deg, #dcfce7 0%, #f0fdf4 60%, #ececd8 100%);
      border: 2px solid var(--red-ink, #181818);
      border-radius: 4px;
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    :where(.sz-foe-info) {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1;
      min-width: 190px;
    }
    :where(.sz-foe-name) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 13px;
      color: var(--red-ink, #181818);
      line-height: 1.4;
    }
    :where(.sz-badges-row) {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    :where(.sz-type-pill),
    :where(.sz-mood-pill) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 8.5px;
      padding: 3px 8px;
      border-radius: 2px;
      border: 1px solid var(--red-ink, #181818);
    }
    :where(.sz-mood-pill.calm) {
      background: #e0f2fe;
      color: #0369a1;
    }
    :where(.sz-mood-pill.angry) {
      background: #fee2e2;
      color: #b91c1c;
    }
    :where(.sz-mood-pill.eating) {
      background: #fef3c7;
      color: #92400e;
    }
    :where(.sz-sprite-frame) {
      width: 108px;
      height: 108px;
      flex-shrink: 0;
      background: rgba(255, 255, 255, 0.82);
      border: 2px solid var(--red-ink, #181818);
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      box-shadow: inset 0 0 0 2px #dcfce7;
    }
    :where(.sz-sprite-img) {
      width: 88px;
      height: 88px;
      object-fit: contain;
      image-rendering: pixelated;
    }
    :where(.sz-sprite-fallback) {
      font-size: 42px;
      line-height: 1;
    }
    :where(.sz-status-box) {
      background: #ffffff;
      border: 2px solid var(--red-ink, #181818);
      box-shadow: inset 0 0 0 2px var(--red-bg-alt, #ececd8);
      border-radius: 4px;
      padding: 12px 14px;
      font-size: 20px;
      line-height: 1.3;
      min-height: 52px;
      display: flex;
      align-items: center;
      color: var(--red-ink, #181818);
    }
    :where(.sz-actions-grid) {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    :where(.sz-action-btn) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 11px 14px;
      font-size: 11px;
    }
    :where(.sz-hotkey) {
      font-family: var(--font-pixel, 'Press Start 2P', monospace);
      font-size: 9px;
      opacity: 0.75;
      padding: 2px 5px;
      border: 1px solid currentColor;
      border-radius: 2px;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Safari Zone HUD bar and wild Safari encounter overlay UI.
 */
export class SafariZoneUI {
  constructor(rootEl, callbacks = {}) {
    ensureSafariZoneStyles();
    this.rootEl = rootEl;
    this.callbacks = callbacks;

    this.hudEl = document.createElement('div');
    this.hudEl.className = 'sz-hud-bar hidden';
    this.hudEl.setAttribute('aria-live', 'polite');
    this.rootEl.appendChild(this.hudEl);

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.hudState = null;
    this.encounter = null;
    this.statusMsg = '';

    // Keyboard: routed through the input router (layer pushed in openEncounter(), popped in
    // closeEncounter()). Arrows move a cursor over the 2x2 action grid, Confirm acts, 1-4 are
    // hotkeys, Cancel runs.
    this._popLayer = null;
    this._cursor = new KbCursor({
      root: () => this.el,
      selector: '[data-sz-action]',
      includeDisabled: true,
    });
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen || !this.encounter) return;
      const hotkeys = { Digit1: 'ball', Digit2: 'bait', Digit3: 'rock', Digit4: 'run' };
      if (hotkeys[ctx.code]) {
        e.preventDefault();
        this._triggerAction(hotkeys[ctx.code]);
      } else if (ctx.is('cancel')) {
        e.preventDefault();
        this._triggerAction('run', true);
      } else if (ctx.dx || ctx.dy) {
        e.preventDefault();
        if (!this._cursor.current()) this._cursor.ensure();
        else if (this._cursor.moveSpatial(ctx.dx, ctx.dy)) audio.playSelect?.();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        const el = this._cursor.current() || this._cursor.ensure();
        const action = el?.dataset?.szAction;
        if (action) this._triggerAction(action);
      } else if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) {
        e.preventDefault();
      }
    };
  }

  showHud({ steps = 0, maxSteps = 500, balls = 30 } = {}) {
    this.hudState = {
      steps: Math.max(0, Number(steps) || 0),
      maxSteps: Math.max(1, Number(maxSteps) || 500),
      balls: Math.max(0, Number(balls) || 0),
    };
    const isLowSteps = this.hudState.steps <= 50;
    const isLowBalls = this.hudState.balls <= 5;

    this.hudEl.innerHTML = `
      <span class="sz-hud-tag">🌿 SAFARI ZONE</span>
      <span class="sz-hud-stat ${isLowSteps ? 'warn' : ''}">STEPS: ${this.hudState.steps}/${this.hudState.maxSteps}</span>
      <span class="sz-hud-stat ${isLowBalls ? 'warn' : ''}">🔴 BALLS: ${this.hudState.balls}</span>
    `;
    this.hudEl.classList.remove('hidden');
  }

  hideHud() {
    this.hudEl.classList.add('hidden');
  }

  _resolveSpecies(species) {
    if (!species) return { id: 'unknown', name: 'Copollamon', types: ['Normal'] };
    if (typeof species === 'string') {
      return SPECIES[species] || { id: species, name: species, types: ['Normal'] };
    }
    const base = species.id ? SPECIES[species.id] : null;
    return {
      ...base,
      ...species,
      name: species.name || base?.name || species.id || 'Copollamon',
      types: Array.isArray(species.types) && species.types.length > 0 ? species.types : base?.types || ['Normal'],
    };
  }

  openEncounter({
    species,
    level = 1,
    balls = 30,
    angry = false,
    eating = false,
    busy = false,
    modelIconUrl = '',
    onAction = null,
  } = {}) {
    const resolved = this._resolveSpecies(species);
    this.encounter = {
      species: resolved,
      level: Math.max(1, Number(level) || 1),
      balls: Math.max(0, Number(balls) || 0),
      angry: Boolean(angry),
      eating: Boolean(eating),
      busy: Boolean(busy),
      modelIconUrl: modelIconUrl || resolved.iconUrl || resolved.spriteUrl || '',
      onAction: typeof onAction === 'function' ? onAction : null,
    };
    this.statusMsg = `Wild ${resolved.name} appeared! Throw a Safari Ball, Bait, or Rock!`;
    this.isOpen = true;
    this.el.classList.remove('hidden');
    this._cursor.clear();
    this._popLayer?.();
    this._popLayer = input.pushLayer('safariEncounter', this._onKeyDown, { isActive: () => this.isOpen });
    this._renderEncounter();
  }

  updateStatus(msg, opts = {}) {
    if (!this.encounter) return;
    if (typeof msg === 'string') {
      this.statusMsg = msg;
    }
    if (typeof opts?.balls === 'number') {
      this.encounter.balls = Math.max(0, opts.balls);
      if (this.hudState && !this.hudEl.classList.contains('hidden')) {
        this.showHud({ ...this.hudState, balls: this.encounter.balls });
      }
    }
    if (opts && 'angry' in opts) {
      this.encounter.angry = Boolean(opts.angry);
    }
    if (opts && 'eating' in opts) {
      this.encounter.eating = Boolean(opts.eating);
    }
    if (opts && 'busy' in opts) {
      this.encounter.busy = Boolean(opts.busy);
    }
    if (this.isOpen) {
      this._renderEncounter();
    }
  }

  closeEncounter() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.encounter = null;
    this.el.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  close() {
    this.closeEncounter();
  }

  _triggerAction(action, closeIfNoHandler = false) {
    if (!this.isOpen || !this.encounter || this.encounter.busy) return;
    if (action === 'ball' && this.encounter.balls <= 0) {
      audio.playCatchFail?.();
      this.updateStatus('Out of Safari Balls!');
      return;
    }

    audio.playSelect?.();
    const handler = this.encounter.onAction || this.callbacks.onAction;
    if (handler) {
      handler(action);
    } else if (action === 'run' || closeIfNoHandler) {
      this.closeEncounter();
    }
  }

  _renderEncounter() {
    if (!this.isOpen || !this.encounter) return;
    const { species, level, balls, angry, eating, busy, modelIconUrl } = this.encounter;

    const typesHtml = (species.types || ['Normal'])
      .map((t) => {
        const style = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="sz-type-pill" style="background:${escapeHtml(style.bg)};color:${escapeHtml(style.text)}">${escapeHtml(t)}</span>`;
      })
      .join('');

    let moodPill = `<span class="sz-mood-pill calm">👀 WATCHING</span>`;
    if (angry) {
      moodPill = `<span class="sz-mood-pill angry">💢 ANGRY</span>`;
    } else if (eating) {
      moodPill = `<span class="sz-mood-pill eating">🍎 EATING</span>`;
    }

    const imgSrc = normalizeAssetUrl(modelIconUrl);
    const portraitHtml = imgSrc
      ? `<img class="sz-sprite-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(species.name)}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span class="sz-sprite-fallback" style="display:none">🌿</span>`
      : `<span class="sz-sprite-fallback">🌿</span>`;

    this.el.innerHTML = `
      <div class="modal-card sz-card" role="dialog" aria-modal="true" aria-label="Safari Zone Encounter">
        <div class="modal-header">
          <div>
            <h2>🌿 Safari Zone Encounter</h2>
            <div class="muted">No battling allowed — use Bait, Rocks, and Safari Balls!</div>
          </div>
          <div class="modal-header-right">
            <div class="coin-pill">🔴 ${balls} Balls</div>
            <button type="button" class="hud-btn close" id="btn-sz-esc" ${busy ? 'disabled' : ''}>[ESC] RUN</button>
          </div>
        </div>

        <div class="sz-arena">
          <div class="sz-foe-info">
            <div class="sz-foe-name">WILD ${escapeHtml(String(species.name).toUpperCase())}</div>
            <div class="sz-badges-row">
              <span class="shop-cat-pill heal-tag">Lv.${level}</span>
              ${typesHtml}
              ${moodPill}
            </div>
          </div>
          <div class="sz-sprite-frame">${portraitHtml}</div>
        </div>

        <div class="sz-status-box" id="sz-status-log" role="status">${escapeHtml(this.statusMsg)}</div>

        <div class="sz-actions-grid">
          <button
            type="button"
            class="action-btn catch sz-action-btn"
            data-sz-action="ball"
            ${balls > 0 && !busy ? '' : 'disabled'}
          >
            <span>🔴 SAFARI BALL</span>
            <span class="sz-hotkey">1</span>
          </button>
          <button type="button" class="action-btn secondary sz-action-btn" data-sz-action="bait" ${busy ? 'disabled' : ''}>
            <span>🍎 BAIT</span>
            <span class="sz-hotkey">2</span>
          </button>
          <button type="button" class="action-btn secondary sz-action-btn" data-sz-action="rock" ${busy ? 'disabled' : ''}>
            <span>🪨 ROCK</span>
            <span class="sz-hotkey">3</span>
          </button>
          <button type="button" class="action-btn ghost sz-action-btn" data-sz-action="run" ${busy ? 'disabled' : ''}>
            <span>🏃 RUN</span>
            <span class="sz-hotkey">4</span>
          </button>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-sz-esc')?.addEventListener('click', () => {
      this._triggerAction('run', true);
    });
    this.el.querySelectorAll('[data-sz-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._triggerAction(btn.dataset.szAction);
      });
    });
    if (this._cursor.key) this._cursor.sync();
    else this._cursor.ensure();
  }
}
