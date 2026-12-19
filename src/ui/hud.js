import { getDisplayName } from '../data/creatures.js';
import { hmBadgeFor, hmGateLabel } from '../data/hmGates.js';
import { input } from '../engine/input.js';
import { announce } from '../engine/accessibility.js';

/** localStorage key: the one-time "open the menu" hint has been shown (per browser, not per save). */
export const MENU_HINT_STORAGE_KEY = 'copolla.hint.menu.v1';
const MENU_HINT_MS = 9000;

/**
 * Text for the one-time menu hint, using the live binding / device: touch -> on-screen START,
 * gamepad -> START (plus the keyboard key), keyboard -> the current Menu key.
 */
export function menuHintText({ touch = false, gamepad = false, menuKey = 'Esc' } = {}) {
  const key = String(menuKey || 'Esc').toUpperCase();
  if (touch) return 'Tap START for the menu: party, bag, Joedex, save & options.';
  if (gamepad) return `Press START (or ${key}) for the menu: party, bag, Joedex, save & options.`;
  return `Press ${key} for the menu: party, bag, Joedex, save & options.`;
}

function readHintSeen() {
  try {
    return globalThis.localStorage?.getItem(MENU_HINT_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeHintSeen() {
  try {
    globalThis.localStorage?.setItem(MENU_HINT_STORAGE_KEY, '1');
  } catch {
    /* storage unavailable: the hint may show again next session */
  }
}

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
    .hud-mode-pill.dark {
      background: #1e1b4b;
      border-color: #a5b4fc;
      color: #e0e7ff;
      white-space: normal;
      max-width: 340px;
    }
    .hud-first-hint {
      position: absolute;
      top: 76px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 3;
      display: flex;
      align-items: center;
      gap: 10px;
      max-width: min(520px, calc(100vw - 24px));
      padding: 8px 8px 8px 14px;
      background: var(--red-bg-alt, #f8f8f0);
      color: var(--red-ink, #181818);
      border: 3px solid var(--red-ink, #181818);
      border-radius: 4px;
      box-shadow: 3px 3px 0 rgba(24, 24, 24, 0.35);
      font-family: var(--font-pixel);
      font-size: 10px;
      line-height: 1.5;
      pointer-events: none;
      animation: hudHintIn 0.28s ease-out;
    }
    .hud-first-hint.hidden {
      display: none;
    }
    .hud-first-hint-close {
      pointer-events: auto;
      flex: none;
      min-width: 32px;
      min-height: 32px;
      font-family: inherit;
      font-size: 10px;
      background: transparent;
      color: inherit;
      border: 2px solid currentColor;
      border-radius: 3px;
      cursor: pointer;
    }
    @keyframes hudHintIn {
      from { opacity: 0; transform: translate(-50%, -8px); }
      to { opacity: 1; transform: translate(-50%, 0); }
    }
    html.a11y-reduced-motion .hud-first-hint {
      animation: none;
    }
    @media (prefers-reduced-motion: reduce) {
      html:not(.a11y-motion-full) .hud-first-hint {
        animation: none;
      }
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
      <div class="hud-first-hint hidden" id="hud-first-hint" role="note">
        <span class="hud-first-hint-text"></span>
        <button type="button" class="hud-first-hint-close" aria-label="Dismiss tip">✕</button>
      </div>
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
    this.firstHintEl = this.el.querySelector('#hud-first-hint');
    this.firstHintEl?.querySelector('.hud-first-hint-close')?.addEventListener('click', () => this.dismissMenuHint());
    this._menuHintState = readHintSeen() ? 'done' : 'pending'; // 'pending' | 'showing' | 'done'
    this._menuHintTimer = null;
    this._menuHintRetry = null;
    this._menuHintUnsub = null;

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
    this._lastDarkLabel = '';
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
    const next = Boolean(isDark);
    const changed = next !== this.darkCaveMode;
    this.darkCaveMode = next;
    if (this.darkCaveEl) {
      this.darkCaveEl.classList.toggle('active', this.darkCaveMode);
    }
    if (changed && this._lastState) this.render(this._lastState); // dark-cave hint pill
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
    if (this._menuHintState === 'showing') this.dismissMenuHint();
  }

  /**
   * One-time tip: the first time the field HUD is up after the player has a starter (and no
   * dialogue / menu is open), say how to open the menu. Remembered in localStorage once shown.
   * Never takes focus or blocks input; dismissed by the close button, by opening the menu, or
   * after a few seconds.
   */
  _maybeShowMenuHint(state) {
    if (this._menuHintState !== 'pending' || !this.firstHintEl) return;
    const inField = state?.mode === 'OVERWORLD' || state?.mode === 'INTERIOR';
    if (!state?.hasStarter || !inField || this.el.classList.contains('hidden')) return;
    const busy =
      typeof document !== 'undefined' &&
      document.querySelector(
        '.dialogue-overlay:not(.hidden), .modal-backdrop:not(.hidden), .start-menu-backdrop:not(.hidden), .joedex-modal:not(.hidden)'
      );
    if (busy) {
      // Try again once the dialogue / overlay closes (render() is not called every frame).
      if (!this._menuHintRetry) {
        this._menuHintRetry = setTimeout(() => {
          this._menuHintRetry = null;
          if (this._lastState) this._maybeShowMenuHint(this._lastState);
        }, 800);
      }
      return;
    }
    const touch = typeof document !== 'undefined' && document.body?.classList.contains('has-touch-controls');
    let gamepad = false;
    try {
      gamepad = Array.from(globalThis.navigator?.getGamepads?.() || []).some(Boolean);
    } catch {
      gamepad = false;
    }
    const text = menuHintText({ touch, gamepad, menuKey: input.describeAction('menu', 1) });
    this.firstHintEl.querySelector('.hud-first-hint-text').textContent = `TIP: ${text}`;
    this.firstHintEl.classList.remove('hidden');
    this._menuHintState = 'showing';
    writeHintSeen();
    announce(`Tip: ${text}`, { queue: true });
    this._menuHintUnsub = input.onDispatch((d) => {
      if (Array.isArray(d?.actions) && d.actions.includes('menu')) this.dismissMenuHint();
    });
    this._menuHintTimer = setTimeout(() => this.dismissMenuHint(), MENU_HINT_MS);
  }

  dismissMenuHint() {
    if (this._menuHintState !== 'showing') return;
    this._menuHintState = 'done';
    this.firstHintEl?.classList.add('hidden');
    clearTimeout(this._menuHintTimer);
    this._menuHintTimer = null;
    this._menuHintUnsub?.();
    this._menuHintUnsub = null;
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
            hasStateToken(state.badges, hmBadgeFor('hm05_flash') || 'boulder_badge')))
    );
    // Dark cave without Flash: say what would light it (HM + badge from the game's requirements).
    const darkLabel =
      (this.darkCaveMode || inRockTunnel) && !flashLit
        ? hmGateLabel(
            'flash',
            hasStateToken(state.keyItems, 'hm05_flash'),
            hasStateToken(state.badges, hmBadgeFor('hm05_flash') || 'boulder_badge')
          )
        : '';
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
      darkLabel !== this._lastDarkLabel ||
      badgesCount !== this._lastBadgesCount ||
      moneyVal !== this._lastMoney;

    if (leftDirty) {
      this._lastZoneName = zoneStr;
      this._lastRepelSteps = activeRepelSteps;
      this._lastBikeActive = isBike;
      this._lastSurfActive = isSurf;
      this._lastFlashLit = flashLit;
      this._lastDarkLabel = darkLabel;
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
        const flashTitle = escapeHtml(hmGateLabel('flash', true, true));
        modePills.push(`<span class="hud-mode-pill flash" title="${flashTitle}">🔦 FLASH</span>`);
      } else if (darkLabel) {
        modePills.push(`<span class="hud-mode-pill dark" role="status">🌑 ${escapeHtml(darkLabel)}</span>`);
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
    this._maybeShowMenuHint(state);
  }
}
