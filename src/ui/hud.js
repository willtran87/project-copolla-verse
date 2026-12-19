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
            <div class="minimap-label">COPOLLA MAP</div>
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

    this._hasRendered = false;
    this._lastZoneName = '';
    this._lastRepelSteps = -1;
    this._lastBikeActive = false;
    this._lastSurfActive = false;
    this._lastFlashLit = false;
    this._lastBadgesCount = -1;
    this._lastMoney = NaN;
    this._prevParty = Array.from({ length: 6 }, () => ({
      present: false,
      speciesId: '',
      name: '',
      nickname: '',
      level: 0,
      hp: 0,
      maxHp: 0,
      status: null,
    }));
    this._lastToolbarMask = -1;
    this._lastPromptPresent = false;
    this._lastPromptText = '';
    this._lastPromptKind = null;
    this._lastNearShrine = false;
    this._lastMinimapHidden = null;

    this._syncMinimapVisibility();
  }

  _syncMinimapVisibility() {
    if (!this.minimapWrapEl) return;
    const shouldHide = this.interiorMode || !this.radarOpen;
    if (shouldHide !== this._lastMinimapHidden) {
      this._lastMinimapHidden = shouldHide;
      this.minimapWrapEl.classList.toggle('hidden', shouldHide);
    }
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

    const zoneStr = String(this.zoneName || 'Pallet Town');
    const activeRepelSteps = Math.max(0, Math.floor(Number(repelSteps) || 0));
    const isBike = Boolean(bikeActive);
    const isSurf = Boolean(surfActive);
    const inRockTunnel =
      state.locationId === 'rock_tunnel' || /rock\s*tunnel/i.test(zoneStr);
    const flashLit = Boolean(
      inRockTunnel &&
        (state.flashActive ??
          (hasStateToken(state.keyItems, 'hm05_flash') &&
            hasStateToken(state.badges, 'boulder_badge')))
    );
    const badgesCount =
      state.badges instanceof Set
        ? state.badges.size
        : Array.isArray(state.badges)
        ? state.badges.length
        : 0;
    const moneyVal = state.money ?? 0;

    let partyDirty = false;
    for (let idx = 0; idx < 6; idx++) {
      const c = party[idx];
      const prev = this._prevParty[idx];
      if (!c) {
        if (prev.present) {
          prev.present = false;
          partyDirty = true;
        }
      } else {
        const sp = c.speciesId ?? '';
        const nm = c.name ?? '';
        const nn = c.nickname ?? '';
        const lv = c.level ?? 1;
        const hp = c.hp ?? 0;
        const mhp = c.maxHp ?? 0;
        const st = c.status ?? null;
        if (
          !prev.present ||
          prev.speciesId !== sp ||
          prev.name !== nm ||
          prev.nickname !== nn ||
          prev.level !== lv ||
          prev.hp !== hp ||
          prev.maxHp !== mhp ||
          prev.status !== st
        ) {
          prev.present = true;
          prev.speciesId = sp;
          prev.name = nm;
          prev.nickname = nn;
          prev.level = lv;
          prev.hp = hp;
          prev.maxHp = mhp;
          prev.status = st;
          partyDirty = true;
        }
      }
    }

    const leftDirty =
      !this._hasRendered ||
      partyDirty ||
      zoneStr !== this._lastZoneName ||
      activeRepelSteps !== this._lastRepelSteps ||
      isBike !== this._lastBikeActive ||
      isSurf !== this._lastSurfActive ||
      flashLit !== this._lastFlashLit ||
      badgesCount !== this._lastBadgesCount ||
      moneyVal !== this._lastMoney;

    if (leftDirty) {
      this._lastZoneName = zoneStr;
      this._lastRepelSteps = activeRepelSteps;
      this._lastBikeActive = isBike;
      this._lastSurfActive = isSurf;
      this._lastFlashLit = flashLit;
      this._lastBadgesCount = badgesCount;
      this._lastMoney = moneyVal;

      const zoneLabel = escapeHtml(zoneStr.toUpperCase());

      let pipsHtml = '';
      for (let idx = 0; idx < 6; idx++) {
        const c = party[idx];
        if (!c) {
          pipsHtml += `<span class="pkball-pip empty" title="Empty Slot"></span>`;
        } else {
          const alive = (c.hp ?? 0) > 0;
          const name = escapeHtml(getDisplayName(c));
          const title = `${name} Lv.${c.level ?? 1} (${c.hp ?? 0}/${c.maxHp ?? 0} HP)`;
          pipsHtml += `<span class="pkball-pip ${alive ? 'alive' : 'fainted'}" title="${title}"></span>`;
        }
      }

      const modePills = [];
      if (isBike) {
        modePills.push(`<span class="hud-mode-pill bike" title="Bicycle equipped (C to toggle)">🚲 BIKE</span>`);
      }
      if (isSurf) {
        modePills.push(`<span class="hud-mode-pill surf" title="Surfing on Copolla waters">🌊 SURF</span>`);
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
    }

    const toolbarMask =
      (this.interiorMode ? 1 : 0) |
      (this.radarOpen ? 2 : 0) |
      (this.musicMuted ? 4 : 0) |
      (this.muted ? 8 : 0);

    if (!this._hasRendered || toolbarMask !== this._lastToolbarMask) {
      this._lastToolbarMask = toolbarMask;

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
    }

    this._syncMinimapVisibility();

    const promptPresent = Boolean(this.interactionPrompt);
    const promptRawText = promptPresent
      ? typeof this.interactionPrompt === 'string'
        ? this.interactionPrompt
        : this.interactionPrompt.label || this.interactionPrompt.text || 'Interact'
      : '';
    const promptKind = promptPresent ? (this.interactionPrompt?.kind ?? null) : null;
    const nearShrine = Boolean(this.nearShrine);

    if (
      !this._hasRendered ||
      promptPresent !== this._lastPromptPresent ||
      promptRawText !== this._lastPromptText ||
      promptKind !== this._lastPromptKind ||
      nearShrine !== this._lastNearShrine
    ) {
      this._lastPromptPresent = promptPresent;
      this._lastPromptText = promptRawText;
      this._lastPromptKind = promptKind;
      this._lastNearShrine = nearShrine;

      let promptHtml = '';
      if (promptPresent) {
        const cleaned = promptRawText.replace(/^press\s+f\s+to\s+/i, '').trim();
        const lower = promptRawText.toLowerCase();
        const isAlert =
          promptKind === 'alert' ||
          lower.includes('spotted you') ||
          promptRawText.startsWith('!');
        const labelText = escapeHtml(isAlert ? promptRawText : `[F] ${cleaned}`);
        promptHtml = `<button type="button" class="hud-interact-bar ${isAlert ? 'alert-prompt' : ''}" id="btn-hud-interact">${labelText}</button>`;
      } else if (nearShrine) {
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

    this._hasRendered = true;
  }
}
