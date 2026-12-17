import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 120;
const SHOWCASE_IDS = ['pyrojoe', 'bulbajoe', 'aquajoe', 'voltajoe', 'omnijoe'];
const STINGER_DURATION = 1.4;
const CLASH_DURATION = 2.8;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureOpeningStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-opening-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-opening-styles';
  style.textContent = `
    :where(.opening-overlay) {
      position: fixed;
      inset: 0;
      pointer-events: auto;
      z-index: 14;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 24px 24px 32px;
      color: #181818;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
    }
    :where(.opening-red-box) {
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.35);
      border-radius: 4px;
    }
    :where(.opening-stinger) {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 14px;
    }
    :where(.opening-stinger-card) {
      padding: 20px 32px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    :where(.opening-stinger-kicker) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      letter-spacing: 0.14em;
      color: #cc2929;
    }
    :where(.opening-stinger-title) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(18px, 3vw, 28px);
      line-height: 1.35;
      letter-spacing: 0.08em;
      color: #181818;
    }
    :where(.opening-clash-banner) {
      padding: 10px 22px;
      text-align: center;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(12px, 1.8vw, 16px);
      letter-spacing: 0.1em;
      color: #181818;
    }
    :where(.opening-title-banner) {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    :where(.opening-logo-stack) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    :where(.opening-logo-title) {
      margin: 0;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(32px, 5.4vw, 58px);
      line-height: 1.08;
      letter-spacing: 0.06em;
      background: linear-gradient(180deg, #fef08a 0%, #eab308 38%, #dc2626 74%, #991b1b 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      -webkit-text-stroke: 2px #181818;
      filter: drop-shadow(4px 4px 0 #181818);
    }
    :where(.opening-version-ribbon) {
      display: inline-block;
      padding: 6px 16px;
      background: #cc2929;
      color: #f8f8f0;
      border: 3px solid #181818;
      box-shadow: 3px 3px 0 #181818;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(10px, 1.3vw, 12px);
      letter-spacing: 0.12em;
    }
    :where(.opening-title-footer) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    :where(.opening-species-tag) {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 6px 14px;
      background: #f8f8f0;
      color: #181818;
      border: 2px solid #181818;
      box-shadow: 3px 3px 0 rgba(24, 24, 24, 0.35);
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      letter-spacing: 0.06em;
    }
    :where(.opening-press-start) {
      padding: 13px 26px;
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.4);
      border-radius: 4px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 13px;
      letter-spacing: 0.1em;
      cursor: pointer;
      animation: copollaStartPulse 1.2s steps(2, end) infinite;
    }
    :where(.opening-press-start:hover) {
      background: #ececd8;
    }
    @keyframes copollaStartPulse {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-2px); }
    }
    :where(.opening-copyright) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      letter-spacing: 0.08em;
      color: #181818;
      background: rgba(248, 248, 240, 0.88);
      padding: 4px 10px;
      border: 2px solid #181818;
    }
    :where(.opening-skip-hint) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      letter-spacing: 0.06em;
      color: #181818;
      background: #f8f8f0;
      border: 2px solid #181818;
      padding: 6px 12px;
      box-shadow: 2px 2px 0 rgba(24, 24, 24, 0.35);
    }
    :where(.opening-menu-card) {
      width: min(490px, 94vw);
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    :where(.opening-menu-heading) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      letter-spacing: 0.1em;
      color: #52525b;
      padding: 0 6px 6px;
      border-bottom: 2px solid #181818;
      margin-bottom: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    :where(.opening-menu-btn) {
      width: 100%;
      border: 2px solid transparent;
      background: transparent;
      color: #181818;
      border-radius: 3px;
      padding: 9px 12px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 12px;
      line-height: 1.4;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    :where(.opening-menu-btn.is-focused),
    :where(.opening-menu-btn:hover) {
      background: #ececd8;
      border-color: #181818;
    }
    :where(.opening-menu-btn.continue-card) {
      flex-direction: column;
      align-items: stretch;
      gap: 6px;
      padding: 11px 12px;
      border-bottom: 2px dashed #c4c4b0;
      margin-bottom: 2px;
    }
    :where(.opening-menu-btn.continue-card.is-focused),
    :where(.opening-menu-btn.continue-card:hover) {
      border-bottom-style: solid;
    }
    :where(.opening-menu-label) {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    :where(.opening-cursor) {
      display: inline-block;
      width: 14px;
      color: #cc2929;
      font-weight: 900;
    }
    :where(.opening-menu-sub) {
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      font-size: 18px;
      line-height: 1.1;
      color: #52525b;
    }
    :where(.opening-continue-stats) {
      padding-left: 22px;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      font-size: 19px;
      line-height: 1.25;
      color: #3f3f46;
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
    }
    :where(.opening-player-pill) {
      font-size: 10px;
      padding: 3px 8px;
      background: #181818;
      color: #f8f8f0;
      border-radius: 2px;
    }
  `;
  document.head.appendChild(style);
}

export class OpeningIntro {
  constructor(scene, camera, vfx, rootEl, handlers = {}) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureOpeningStyles();

    this.group = new THREE.Group();
    this.group.name = 'OpeningIntroStage';
    this.group.visible = false;
    this.scene.add(this.group);

    this.el = document.createElement('div');
    this.el.className = 'opening-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.phase = 'stinger'; // 'stinger' | 'clash' | 'title' | 'menu'
    this.phaseTime = 0;
    this.saveSummary = null;
    this.menuIdx = 0;
    this._menuItems = [];

    this.trainer = null;
    this.blazojoe = null;
    this.hydrojoe = null;
    this.showcaseModels = [];
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;

    this.arenaRing = null;

    this._stingerVfxFired = false;
    this._clashVfxFired = false;
    this._clashPulseTimer = 0;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 2.0, 6.2);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.85, 0);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (this.phase === 'stinger' || this.phase === 'clash') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
          e.preventDefault();
          e.stopPropagation();
          audio.unlock?.();
          this._setPhase('title');
        }
        return;
      }

      if (this.phase === 'title') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
          e.preventDefault();
          e.stopPropagation();
          audio.unlock?.();
          this._setPhase('menu');
        }
        return;
      }

      if (this.phase === 'menu' && this._menuItems.length > 0) {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          e.stopPropagation();
          this._moveMenuCursor(-1);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          e.stopPropagation();
          this._moveMenuCursor(1);
        } else if (e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space') {
          e.preventDefault();
          e.stopPropagation();
          const item = this._menuItems[this.menuIdx];
          if (item) this._activateMenuItem(item.id);
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    this.el.addEventListener('click', (e) => {
      if (!this.isOpen) return;
      if (this.phase === 'stinger' || this.phase === 'clash') {
        audio.unlock?.();
        this._setPhase('title');
      } else if (this.phase === 'title') {
        if (e.target.closest('button')) return;
        audio.unlock?.();
        this._setPhase('menu');
      }
    });
  }

  async init() {
    // Bright Pokémon Red retro showcase sky dome (unaffected by scene fog)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(36, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xe8f2fa, side: THREE.BackSide, fog: false })
    );
    dome.position.set(0, STAGE_Y, 0);
    this.group.add(dome);

    // Clean pale arena plinth & floor disc
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(6.1, 6.5, 0.28, 40),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.78, metalness: 0.06, flatShading: true })
    );
    plinth.position.set(0, STAGE_Y - 0.16, 0);
    plinth.receiveShadow = true;
    this.group.add(plinth);

    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(5.35, 5.45, 0.08, 40),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72, metalness: 0.05, flatShading: true })
    );
    floorDisc.position.set(0, STAGE_Y - 0.03, 0);
    floorDisc.receiveShadow = true;
    this.group.add(floorDisc);

    // Subtle gold accent ring
    this.arenaRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.65, 0.05, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xc98a00, transparent: true, opacity: 0.62 })
    );
    this.arenaRing.rotation.x = Math.PI / 2;
    this.arenaRing.position.set(0, STAGE_Y + 0.025, 0);
    this.group.add(this.arenaRing);

    // Warm bright showcase lighting
    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    dirLight.position.set(3.2, STAGE_Y + 6.5, 5.0);
    dirLight.target.position.set(0, STAGE_Y, 0);
    this.group.add(dirLight, dirLight.target);

    const keyLight = new THREE.PointLight(0xfff4d6, 2.8, 22);
    keyLight.position.set(0, STAGE_Y + 4.4, 3.8);
    const warmFill = new THREE.PointLight(0xfde68a, 1.9, 18);
    warmFill.position.set(-3.2, STAGE_Y + 2.4, 2.4);
    const skyFill = new THREE.PointLight(0xbae6fd, 1.8, 18);
    skyFill.position.set(3.2, STAGE_Y + 2.4, 2.4);
    this.group.add(keyLight, warmFill, skyFill);

    const blazoUrl = SPECIES.blazojoe?.modelUrl || '/models/creatures/blazojoe.glb';
    const hydroUrl = SPECIES.hydrojoe?.modelUrl || '/models/creatures/hydrojoe.glb';

    const [trainerInst, blazo, hydro, ...showcase] = await Promise.all([
      instantiateModel('/models/trainer.glb', { targetHeight: 1.58 }),
      instantiateModel(blazoUrl, { targetHeight: (SPECIES.blazojoe?.targetHeight || 1.42) * 1.32 }),
      instantiateModel(hydroUrl, { targetHeight: (SPECIES.hydrojoe?.targetHeight || 1.35) * 1.32 }),
      ...SHOWCASE_IDS.map((id) =>
        instantiateModel(SPECIES[id]?.modelUrl || `/models/creatures/${id}.glb`, {
          targetHeight: (SPECIES[id]?.targetHeight || 1.15) * 1.25,
        })
      ),
    ]);

    trainerInst.root.position.set(-1.05, STAGE_Y, 0.2);
    trainerInst.root.rotation.y = 0.25;
    trainerInst.root.visible = false;
    trainerInst.play('Idle');
    this.group.add(trainerInst.root);
    this.trainer = trainerInst;

    blazo.root.visible = false;
    hydro.root.visible = false;
    this.group.add(blazo.root, hydro.root);
    this.blazojoe = blazo;
    this.hydrojoe = hydro;

    this.showcaseModels = SHOWCASE_IDS.map((id, i) => {
      const inst = showcase[i];
      inst.root.position.set(1.05, STAGE_Y + 0.02, 0.15);
      inst.root.visible = false;
      inst.play('Idle');
      this.group.add(inst.root);
      return { id, inst };
    });
  }

  setSaveSummary(saveSummary) {
    this.saveSummary = saveSummary || null;
    if (this.isOpen && this.phase === 'menu') {
      this._render();
    }
  }

  show(saveSummary) {
    if (saveSummary !== undefined) {
      this.saveSummary = saveSummary;
    }
    this.isOpen = true;
    this.group.visible = true;
    this.el.classList.remove('hidden');
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;
    this.menuIdx = 0;
    audio.playMusic?.('title');
    this._setPhase('stinger');
  }

  hide() {
    this.isOpen = false;
    this.group.visible = false;
    this.el.classList.add('hidden');
    this.vfx?.clear?.();
  }

  _setPhase(nextPhase) {
    this.phase = nextPhase;
    this.phaseTime = 0;
    this._stingerVfxFired = false;
    this._clashVfxFired = false;
    this._clashPulseTimer = 0;

    if (this.blazojoe) this.blazojoe.root.visible = nextPhase === 'clash';
    if (this.hydrojoe) this.hydrojoe.root.visible = nextPhase === 'clash';

    const showShowcase = nextPhase === 'title' || nextPhase === 'menu';
    if (this.trainer) {
      this.trainer.root.visible = showShowcase;
      if (showShowcase) {
        this.trainer.root.position.set(-1.05, STAGE_Y, 0.2);
        this.trainer.root.rotation.y = 0.25;
        this.trainer.play('Idle');
      }
    }

    this.showcaseModels.forEach((m, i) => {
      m.inst.root.visible = showShowcase && i === this.showcaseIdx;
      if (m.inst.root.visible) {
        m.inst.root.position.set(1.05, STAGE_Y + 0.02, 0.15);
        m.inst.play('Idle');
      }
    });

    if (nextPhase === 'stinger') {
      audio.playIntroChime?.();
      this.camPos.set(0, STAGE_Y + 2.2, 7.2);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (nextPhase === 'clash') {
      audio.playEncounter?.();
      if (this.blazojoe) {
        this.blazojoe.root.position.set(-2.35, STAGE_Y, 0.35);
        this.blazojoe.root.rotation.y = 0.72;
        this.blazojoe.play('Attack');
      }
      if (this.hydrojoe) {
        this.hydrojoe.root.position.set(2.35, STAGE_Y, 0.35);
        this.hydrojoe.root.rotation.y = -0.72;
        this.hydrojoe.play('Attack');
      }
    } else if (nextPhase === 'title') {
      this.vfx?.clear?.();
      audio.playSelect?.();
      this.camPos.set(0, STAGE_Y + 1.48, 5.25);
      this.camLook.set(0, STAGE_Y + 0.85, 0.1);
    } else if (nextPhase === 'menu') {
      this.menuIdx = 0;
      audio.playMenuOpen?.() ?? audio.playSelect?.();
      this.camPos.set(-0.35, STAGE_Y + 1.55, 5.6);
      this.camLook.set(0, STAGE_Y + 0.72, 0.1);
    }

    this._render();
  }

  _resolveSaveSummary() {
    if (this.saveSummary && typeof this.saveSummary === 'object') {
      if (this.saveSummary.hasSave === false) return null;
      if (
        this.saveSummary.party?.length > 0 ||
        this.saveSummary.hasSave ||
        (this.saveSummary.locationId && this.saveSummary.locationId !== 'overworld')
      ) {
        return this.saveSummary;
      }
    }
    if (hasSave()) {
      const saved = loadSave();
      if (saved && (saved.party?.length > 0 || saved.locationId || saved.playerName)) {
        return saved;
      }
    }
    return null;
  }

  _moveMenuCursor(delta) {
    if (!this._menuItems.length) return;
    this.menuIdx = (this.menuIdx + delta + this._menuItems.length) % this._menuItems.length;
    audio.playSelect?.();
    this._syncMenuCursor();
  }

  _syncMenuCursor() {
    this.el.querySelectorAll('.opening-menu-btn').forEach((btn, idx) => {
      const active = idx === this.menuIdx;
      btn.classList.toggle('is-focused', active);
      const cursorEl = btn.querySelector('.opening-cursor');
      if (cursorEl) cursorEl.textContent = active ? '▶' : ' ';
    });
  }

  _activateMenuItem(id) {
    audio.unlock?.();
    audio.playSelect?.();
    if (id === 'continue') {
      this.handlers.onContinue?.();
    } else if (id === 'newgame') {
      this.handlers.onNewGame?.();
    } else if (id === 'options') {
      this.handlers.onOptions?.();
    } else if (id === 'replay') {
      this._setPhase('stinger');
      this.handlers.onReplayIntro?.();
    }
  }

  _render() {
    if (!this.isOpen) return;

    if (this.phase === 'stinger') {
      this.el.innerHTML = `
        <div></div>
        <div class="opening-stinger">
          <div class="opening-red-box opening-stinger-card">
            <div class="opening-stinger-kicker">COPOLLA FREAK PRESENTS</div>
            <div class="opening-stinger-title">COPOLLA-VERSE</div>
          </div>
        </div>
        <div class="opening-skip-hint">CLICK OR PRESS SPACE / ENTER / F</div>
      `;
      return;
    }

    if (this.phase === 'clash') {
      this.el.innerHTML = `
        <div class="opening-red-box opening-clash-banner">BLAZOJOE VS HYDROJOE</div>
        <div></div>
        <div class="opening-skip-hint">CLICK OR PRESS SPACE / ENTER / F</div>
      `;
      return;
    }

    if (this.phase === 'title') {
      const sp = SPECIES[SHOWCASE_IDS[this.showcaseIdx]] || SPECIES.pyrojoe;
      const tc = TYPE_COLORS[sp.type] || TYPE_COLORS.Normal;
      const num = escapeHtml(sp.number || '001');
      const spName = escapeHtml((sp.name || 'PYROJOE').toUpperCase());
      this.el.innerHTML = `
        <div class="opening-title-banner">
          <div class="opening-logo-stack">
            <h1 class="opening-logo-title">COPOLLA</h1>
            <div class="opening-version-ribbon">RED VERSION &middot; JOE EDITION</div>
          </div>
        </div>
        <div class="opening-title-footer">
          <div class="opening-species-tag">
            <span>#${num} ${spName}</span>
            <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(sp.type)}</span>
          </div>
          <button type="button" class="opening-press-start" id="btn-press-start">
            ▶ PRESS START
          </button>
          <div class="opening-copyright">&copy; COPOLLA-VERSE</div>
        </div>
      `;
      this.el.querySelector('#btn-press-start')?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock?.();
        this._setPhase('menu');
      });
      return;
    }

    // 'menu'
    const saved = this._resolveSaveSummary();
    this._menuItems = [];
    if (saved) this._menuItems.push({ id: 'continue' });
    this._menuItems.push({ id: 'newgame' }, { id: 'options' }, { id: 'replay' });
    if (this.menuIdx >= this._menuItems.length) this.menuIdx = 0;

    const continueHtml = saved
      ? (() => {
          const lead = saved.lead || saved.party?.[0];
          const badges = saved.badgeCount ?? saved.badges?.size ?? saved.badges?.length ?? 0;
          const caught = saved.caughtCount ?? saved.joedexCaught?.size ?? saved.joedexCaught?.length ?? 0;
          const money = saved.money ?? 0;
          const playerName = escapeHtml((saved.playerName || 'JOE').toUpperCase());
          const leadPart = lead
            ? `<span>${escapeHtml((lead.name || '').toUpperCase())} Lv.${lead.level}</span>`
            : `<span>NEW JOURNEY</span>`;
          const isFocused = this._menuItems[this.menuIdx]?.id === 'continue';
          return `
            <button type="button" class="opening-menu-btn continue-card ${isFocused ? 'is-focused' : ''}" id="btn-menu-continue" data-menu-id="continue" data-menu-idx="0">
              <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
                <span class="opening-menu-label">
                  <span class="opening-cursor">${isFocused ? '▶' : ' '}</span>
                  <span>CONTINUE</span>
                </span>
                <span class="opening-player-pill">${playerName}</span>
              </div>
              <div class="opening-continue-stats">
                ${leadPart}
                <span>BADGES ${badges}/3</span>
                <span>JOEDEX ${caught}/${SPECIES_LIST.length}</span>
                <span>P${money.toLocaleString()}</span>
              </div>
            </button>
          `;
        })()
      : '';

    const standardEntries = [
      { id: 'newgame', elId: 'btn-menu-newgame', label: 'NEW GAME', hint: 'FRESH ADVENTURE' },
      { id: 'options', elId: 'btn-menu-options', label: 'OPTION', hint: 'SPEED & AUDIO' },
      { id: 'replay', elId: 'btn-menu-replay', label: 'REPLAY INTRO', hint: 'BLAZOJOE VS HYDROJOE' },
    ];

    const standardHtml = standardEntries
      .map((entry) => {
        const idx = this._menuItems.findIndex((m) => m.id === entry.id);
        const isFocused = idx === this.menuIdx;
        return `
          <button type="button" class="opening-menu-btn ${isFocused ? 'is-focused' : ''}" id="${entry.elId}" data-menu-id="${entry.id}" data-menu-idx="${idx}">
            <span class="opening-menu-label">
              <span class="opening-cursor">${isFocused ? '▶' : ' '}</span>
              <span>${entry.label}</span>
            </span>
            <span class="opening-menu-sub">${entry.hint}</span>
          </button>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="opening-title-banner">
        <div class="opening-logo-stack">
          <h1 class="opening-logo-title">COPOLLA</h1>
          <div class="opening-version-ribbon">RED VERSION &middot; JOE EDITION</div>
        </div>
      </div>
      <div class="opening-red-box opening-menu-card" role="menu" aria-label="Main Menu">
        <div class="opening-menu-heading">
          <span>MAIN MENU</span>
          <span>UP/DOWN &middot; ENTER/F</span>
        </div>
        ${continueHtml}
        ${standardHtml}
      </div>
    `;

    this.el.querySelectorAll('.opening-menu-btn').forEach((btn) => {
      const idx = Number(btn.dataset.menuIdx);
      const id = btn.dataset.menuId;
      btn.addEventListener('mouseenter', () => {
        if (Number.isFinite(idx) && idx !== this.menuIdx) {
          this.menuIdx = idx;
          this._syncMenuCursor();
        }
      });
      btn.addEventListener('click', () => this._activateMenuItem(id));
    });
  }

  update(dt, elapsed) {
    if (!this.isOpen) return;
    this.phaseTime += dt;

    if (this.arenaRing) {
      this.arenaRing.rotation.z = elapsed * 0.25;
    }

    if (this.phase === 'stinger') {
      if (!this._stingerVfxFired && this.phaseTime >= 0.12) {
        this._stingerVfxFired = true;
        this.vfx?.spawnBurst?.(new THREE.Vector3(0, STAGE_Y + 1.25, 0), 'Evolve', 28, 4.2, 0.95);
      }
      this.camPos.set(Math.sin(this.phaseTime * 0.6) * 0.7, STAGE_Y + 1.9, 7.0 - this.phaseTime * 0.6);
      this.camLook.set(0, STAGE_Y + 1.0, 0);
      this.camera.position.lerp(this.camPos, Math.min(1, dt * 4));
      this.camera.lookAt(this.camLook);

      if (this.phaseTime >= STINGER_DURATION) {
        this._setPhase('clash');
      }
      return;
    }

    if (this.phase === 'clash') {
      const t = this.phaseTime;
      const lungeProgress = Math.min(1, t / 0.8);
      const ease = 1 - Math.pow(1 - lungeProgress, 3);
      const offsetX = THREE.MathUtils.lerp(2.4, 0.96, ease);
      const bob = Math.sin(t * 7.5) * 0.08;

      if (this.blazojoe) {
        this.blazojoe.update(dt);
        this.blazojoe.root.position.set(-offsetX, STAGE_Y + Math.abs(bob) * 0.5, 0.3);
        this.blazojoe.root.rotation.y = 0.72 + Math.sin(t * 3.0) * 0.12;
      }
      if (this.hydrojoe) {
        this.hydrojoe.update(dt);
        this.hydrojoe.root.position.set(offsetX, STAGE_Y + Math.abs(bob) * 0.5, 0.3);
        this.hydrojoe.root.rotation.y = -0.72 - Math.sin(t * 3.0) * 0.12;
      }

      if (!this._clashVfxFired && t >= 0.55) {
        this._clashVfxFired = true;
        const center = new THREE.Vector3(0, STAGE_Y + 0.95, 0.35);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Fire', 'Water');
        } else {
          this.vfx?.spawnBurst?.(center, 'Fire', 22, 4.5, 0.7);
          this.vfx?.spawnBurst?.(center, 'Water', 22, 4.5, 0.7);
        }
        audio.playSuperEffective?.();
      }

      this._clashPulseTimer += dt;
      if (t > 0.85 && this._clashPulseTimer >= 0.75) {
        this._clashPulseTimer = 0;
        const center = new THREE.Vector3(0, STAGE_Y + 0.95, 0.35);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Fire', 'Water');
        } else {
          this.vfx?.spawnBurst?.(center, 'Fire', 12, 3.8, 0.55);
          this.vfx?.spawnBurst?.(center, 'Water', 12, 3.8, 0.55);
        }
        this.blazojoe?.play('Attack');
        this.hydrojoe?.play('Attack');
      }

      const sweepAngle = -0.45 + (t / CLASH_DURATION) * 0.9;
      const dist = t < 0.7 ? 5.8 - t * 1.4 : 4.7 + Math.sin(t * 2.2) * 0.35;
      this.camPos.set(Math.sin(sweepAngle) * dist, STAGE_Y + 1.55 + Math.cos(t * 1.6) * 0.25, Math.cos(sweepAngle) * dist);
      this.camLook.set(0, STAGE_Y + 0.85, 0.2);
      this.camera.position.lerp(this.camPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.camLook);

      if (t >= CLASH_DURATION) {
        this._setPhase('title');
      }
      return;
    }

    // 'title' or 'menu' showcase rotation
    if (this.trainer) {
      this.trainer.update(dt);
      this.trainer.root.rotation.y = 0.25 + Math.sin(elapsed * 0.8) * 0.06;
    }

    this.showcaseTimer += dt;
    if (this.showcaseTimer >= 3.2 && this.showcaseModels.length > 0) {
      this.showcaseTimer = 0;
      const prev = this.showcaseModels[this.showcaseIdx];
      if (prev) prev.inst.root.visible = false;
      this.showcaseIdx = (this.showcaseIdx + 1) % this.showcaseModels.length;
      const next = this.showcaseModels[this.showcaseIdx];
      if (next) {
        next.inst.root.visible = true;
        next.inst.play('Idle');
      }
      if (this.phase === 'title') {
        this._render();
      }
    }

    const activeModel = this.showcaseModels[this.showcaseIdx];
    if (activeModel) {
      activeModel.inst.update(dt);
      activeModel.inst.root.rotation.y += dt * 0.72;
    }

    this.camera.position.lerp(this.camPos, Math.min(1, dt * 5));
    this.camera.lookAt(this.camLook);
  }
}
