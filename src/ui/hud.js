import { getDisplayName } from '../data/creatures.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureHudExtraStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-hud-extra-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-hud-extra-styles';
  style.textContent = `
    #hud-dark-cave {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      display: none;
      background: radial-gradient(
        circle at 50% 52%,
        rgba(2, 6, 23, 0) 0%,
        rgba(2, 6, 23, 0.25) 90px,
        rgba(2, 6, 23, 0.94) 170px,
        rgba(2, 6, 23, 0.985) 260px
      );
    }
    #hud-dark-cave.active {
      display: block;
    }
    .overworld-hud .hud-top-row,
    .overworld-hud .hud-bottom-bar,
    .overworld-hud .hud-toast {
      position: relative;
      z-index: 2;
    }
    .hud-mode-pills {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .hud-mode-pill {
      font-family: var(--font-pixel);
      font-size: 9px;
      line-height: 1.3;
      padding: 3px 7px;
      background: var(--red-bg-alt);
      border: 2px solid var(--red-ink);
      border-radius: 2px;
      color: var(--red-ink);
      white-space: nowrap;
    }
    .hud-mode-pill.bike {
      background: #fef3c7;
      border-color: #92400e;
      color: #78350f;
    }
    .hud-mode-pill.surf {
      background: #e0f2fe;
      border-color: #0369a1;
      color: #0c4a6e;
    }
    .hud-mode-pill.flash {
      background: #fef9c3;
      border-color: #a16207;
      color: #713f12;
    }
  `;
  document.head.appendChild(style);
}

function hasStateToken(collection, id) {
  if (!collection) return false;
  if (collection instanceof Set) return collection.has(id);
  if (Array.isArray(collection)) return collection.includes(id);
  return false;
}

export class OverworldHUD {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureHudExtraStyles();

    this.el = document.createElement('div');
    this.el.className = 'overworld-hud hidden';
    this.rootEl.appendChild(this.el);

    // Persistent structural containers so #minimap-canvas is never destroyed on render()
    this.el.innerHTML = `
      <div id="hud-dark-cave" aria-hidden="true"></div>
      <div class="poison-flash-overlay" id="hud-poison-flash"></div>
      <div class="hud-top-row">
        <div class="hud-top-left" id="hud-top-left"></div>
        <div class="hud-top-right">
          <div class="hud-toolbar" id="hud-toolbar"></div>
          <div class="minimap-wrap" id="hud-minimap-wrap">
            <canvas id="minimap-canvas" width="164" height="164"></canvas>
            <div class="minimap-label">KANTO MAP</div>
          </div>
        </div>
      </div>
      <div class="hud-toast hidden" id="hud-toast"></div>
      <div class="hud-bottom-bar" id="hud-bottom-bar"></div>
    `;

    this.darkCaveEl = this.el.querySelector('#hud-dark-cave');
    this.poisonFlashEl = this.el.querySelector('#hud-poison-flash');
    this.topLeftEl = this.el.querySelector('#hud-top-left');
    this.toolbarEl = this.el.querySelector('#hud-toolbar');
    this.minimapWrapEl = this.el.querySelector('#hud-minimap-wrap');
    this.toastEl = this.el.querySelector('#hud-toast');
    this.bottomBarEl = this.el.querySelector('#hud-bottom-bar');
    this.minimapCanvas = this.el.querySelector('#minimap-canvas');

    this.zoneName = 'Pallet Town';
    this.interactionPrompt = null; // { label, kind, ... } or string
    this.nearbyLabel = null;
    this.nearShrine = false;
    this.muted = false;
    this.musicMuted = false;
    this.interiorMode = false;
    this.darkCaveMode = false;
    this.radarOpen = true;
    this.toastTimer = null;
    this._poisonFlashTimer = null;

    this._lastLeftHtml = '';
    this._lastToolbarHtml = '';
    this._lastBottomHtml = '';
    this._lastState = null;

    this._syncMinimapVisibility();
  }

  _syncMinimapVisibility() {
    if (!this.minimapWrapEl) return;
    const shouldHide = this.interiorMode || !this.radarOpen;
    this.minimapWrapEl.classList.toggle('hidden', shouldHide);
  }

  setInteriorMode(isInterior) {
    this.interiorMode = Boolean(isInterior);
    this._syncMinimapVisibility();
    if (this._lastState) {
      this.render(this._lastState);
    }
  }

  setDarkCaveMode(isDark) {
    this.darkCaveMode = Boolean(isDark);
    if (this.darkCaveEl) {
      this.darkCaveEl.classList.toggle('active', this.darkCaveMode);
    }
  }

  triggerPoisonFlash() {
    if (!this.poisonFlashEl) return;
    this.poisonFlashEl.classList.remove('active');
    void this.poisonFlashEl.offsetWidth;
    this.poisonFlashEl.classList.add('active');
    if (this._poisonFlashTimer) clearTimeout(this._poisonFlashTimer);
    this._poisonFlashTimer = setTimeout(() => {
      this.poisonFlashEl?.classList.remove('active');
    }, 450);
  }

  getMinimapCanvas() {
    return this.minimapCanvas;
  }

  show(state) {
    this.el.classList.remove('hidden');
    if (state) this.render(state);
  }

  hide() {
    this.el.classList.add('hidden');
  }

  setToast(msg) {
    if (!this.toastEl) return;
    if (!msg) {
      this.toastEl.classList.add('hidden');
      this.toastEl.textContent = '';
      return;
    }
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 3400);
  }

  render(state) {
    if (!state) return;
    this._lastState = state;
    const {
      party = [],
      repelSteps = 0,
      bikeActive = false,
      surfActive = false,
    } = state;

    const activeRepelSteps = Math.max(0, Math.floor(Number(repelSteps) || 0));
    const zoneLabel = escapeHtml(String(this.zoneName || 'Pallet Town').toUpperCase());

    const pipsHtml = Array.from({ length: 6 }, (_, idx) => {
      const c = party[idx];
      if (!c) {
        return `<span class="pkball-pip empty" title="Empty Slot"></span>`;
      }
      const alive = (c.hp ?? 0) > 0;
      const name = escapeHtml(getDisplayName(c));
      const title = `${name} Lv.${c.level ?? 1} (${c.hp ?? 0}/${c.maxHp ?? 0} HP)`;
      return `<span class="pkball-pip ${alive ? 'alive' : 'fainted'}" title="${title}"></span>`;
    }).join('');

    const inRockTunnel =
      state.locationId === 'rock_tunnel' || /rock\s*tunnel/i.test(this.zoneName || '');
    const hasFlashUnlock =
      hasStateToken(state.keyItems, 'hm05_flash') &&
      hasStateToken(state.badges, 'boulder_badge');
    const flashLit = Boolean(inRockTunnel && (state.flashActive ?? hasFlashUnlock));

    const modePills = [];
    if (bikeActive) {
      modePills.push(`<span class="hud-mode-pill bike" title="Bicycle equipped (C to toggle)">🚲 BIKE</span>`);
    }
    if (surfActive) {
      modePills.push(`<span class="hud-mode-pill surf" title="Surfing on Kanto waters">🌊 SURF</span>`);
    }
    if (flashLit) {
      modePills.push(`<span class="hud-mode-pill flash" title="HM05 Flash illuminating Rock Tunnel">🔦 FLASH</span>`);
    }
    if (activeRepelSteps > 0) {
      modePills.push(
        `<div class="hud-repel-badge" title="Repel active: skips weaker wild encounters">REPEL: ${activeRepelSteps}</div>`
      );
    }

    const modePillsHtml = modePills.length
      ? `<div class="hud-mode-pills">${modePills.join('')}</div>`
      : '';

    const leftHtml = `
      <div class="hud-zone-sign">
        <div class="hud-zone-name">${zoneLabel}</div>
        <div class="hud-zone-meta">
          <div class="hud-party-pips" aria-label="Party Status">${pipsHtml}</div>
          ${modePillsHtml}
        </div>
      </div>
    `;

    if (leftHtml !== this._lastLeftHtml) {
      this._lastLeftHtml = leftHtml;
      this.topLeftEl.innerHTML = leftHtml;
    }

    const radarBtnHtml = this.interiorMode
      ? ''
      : `<button type="button" class="hud-tool-btn ${this.radarOpen ? 'active' : ''}" id="btn-toggle-radar" title="Toggle Radar Minimap">[RADAR]</button>`;

    const toolbarHtml = `
      <button type="button" class="hud-tool-btn" id="btn-open-menu" title="Open Start Menu (Esc)">[MENU ESC]</button>
      ${radarBtnHtml}
      <button type="button" class="hud-tool-btn ${this.musicMuted ? 'muted-off' : 'active'}" id="btn-toggle-music" title="Toggle Music">[BGM${this.musicMuted ? ' OFF' : ''}]</button>
      <button type="button" class="hud-tool-btn ${this.muted ? 'muted-off' : 'active'}" id="btn-toggle-mute" title="Toggle SFX">[SFX${this.muted ? ' OFF' : ''}]</button>
    `;

    if (toolbarHtml !== this._lastToolbarHtml) {
      this._lastToolbarHtml = toolbarHtml;
      this.toolbarEl.innerHTML = toolbarHtml;
      this.toolbarEl.querySelector('#btn-open-menu')?.addEventListener('click', () => this.handlers.onOpenMenu?.());
      this.toolbarEl.querySelector('#btn-toggle-radar')?.addEventListener('click', () => {
        this.radarOpen = !this.radarOpen;
        this._syncMinimapVisibility();
        this.render(this._lastState);
      });
      this.toolbarEl.querySelector('#btn-toggle-music')?.addEventListener('click', () => {
        this.musicMuted = !this.musicMuted;
        this.handlers.onToggleMusic?.(this.musicMuted);
        this.render(this._lastState);
      });
      this.toolbarEl.querySelector('#btn-toggle-mute')?.addEventListener('click', () => {
        this.muted = !this.muted;
        this.handlers.onToggleMute?.(this.muted);
        this.render(this._lastState);
      });
    }

    this._syncMinimapVisibility();

    let promptHtml = '';
    if (this.interactionPrompt) {
      const rawText =
        typeof this.interactionPrompt === 'string'
          ? this.interactionPrompt
          : this.interactionPrompt.label || this.interactionPrompt.text || 'Interact';
      const cleaned = rawText.replace(/^press\s+f\s+to\s+/i, '').trim();
      const lower = rawText.toLowerCase();
      const isAlert =
        this.interactionPrompt?.kind === 'alert' ||
        lower.includes('spotted you') ||
        rawText.startsWith('!');
      const labelText = escapeHtml(isAlert ? rawText : `[F] ${cleaned}`);
      promptHtml = `<button type="button" class="hud-interact-bar ${isAlert ? 'alert-prompt' : ''}" id="btn-hud-interact">${labelText}</button>`;
    } else if (this.nearShrine) {
      promptHtml = `<button type="button" class="hud-interact-bar heal" id="btn-hud-interact">[F] OPEN JOE-CENTER &amp; HEAL PARTY</button>`;
    }

    const bottomHtml = `
      ${promptHtml}
      <div class="controls-hint">WASD/ARROWS MOVE  |  SHIFT RUN  |  C BIKE  |  F/ENTER INTERACT  |  ESC MENU</div>
    `;

    if (bottomHtml !== this._lastBottomHtml) {
      this._lastBottomHtml = bottomHtml;
      this.bottomBarEl.innerHTML = bottomHtml;
      this.bottomBarEl.querySelector('#btn-hud-interact')?.addEventListener('click', () => {
        if (this.interactionPrompt) this.handlers.onInteract?.();
        else if (this.nearShrine) this.handlers.onHeal?.();
      });
    }
  }
}
