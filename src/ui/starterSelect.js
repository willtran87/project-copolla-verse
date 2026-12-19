import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST, STARTER_IDS } from '../data/creatures.js';
import { BADGE_LIST } from '../data/trainers.js';
import { TYPE_COLORS } from '../data/types.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';

const STAGE_Y = 40;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureStarterModalStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-starter-preview-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-starter-preview-styles';
  style.textContent = `
    :where(.lab-ball-backdrop) {
      position: fixed;
      inset: 0;
      z-index: 36;
      background: rgba(15, 23, 42, 0.56);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      pointer-events: auto;
    }
    :where(.lab-ball-card) {
      width: min(500px, 94vw);
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 5px 5px 0 rgba(24, 24, 24, 0.4);
      border-radius: 4px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
    }
    :where(.lab-ball-kicker) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9.5px;
      letter-spacing: 0.08em;
      color: #cc2929;
    }
    :where(.lab-ball-head) {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      padding-bottom: 8px;
      border-bottom: 2px solid #181818;
    }
    :where(.lab-ball-title) {
      margin: 0;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 15px;
      color: #181818;
    }
    :where(.lab-ball-meta) {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      font-size: 20px;
      color: #3f3f46;
    }
    :where(.lab-ball-lore) {
      margin: 0;
      padding: 10px 12px;
      background: #ececd8;
      border: 2px solid #181818;
      border-radius: 3px;
      font-size: 20px;
      line-height: 1.28;
      color: #181818;
    }
    :where(.lab-ball-stats) {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }
    :where(.lab-ball-stat) {
      background: #ececd8;
      border: 2px solid #181818;
      border-radius: 3px;
      padding: 6px 8px;
      text-align: center;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9.5px;
      color: #52525b;
    }
    :where(.lab-ball-stat b) {
      display: block;
      margin-top: 4px;
      font-size: 13px;
      color: #181818;
    }
    :where(.lab-ball-prompt) {
      font-size: 21px;
      font-weight: 700;
      color: #181818;
    }
    :where(.lab-ball-actions) {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    :where(.lab-ball-choice) {
      width: 100%;
      padding: 10px 12px;
      background: #f8f8f0;
      color: #181818;
      border: 2px solid #181818;
      border-radius: 3px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      line-height: 1.4;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    :where(.lab-ball-choice.is-focused),
    :where(.lab-ball-choice:hover) {
      background: #ececd8;
      box-shadow: 2px 2px 0 #181818;
    }
    :where(.lab-ball-choice.is-confirm.is-focused),
    :where(.lab-ball-choice.is-confirm:hover) {
      background: #fef3c7;
    }
    :where(.lab-ball-cursor) {
      display: inline-block;
      width: 12px;
      color: #cc2929;
      font-weight: 900;
    }
  `;
  document.head.appendChild(style);
}

const freezeStaticMesh = (obj) => {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
};

export class StarterSelect {
  constructor(scene, camera, rootEl, handlers = {}) {
    this.scene = scene;
    this.camera = camera;
    this.rootEl = rootEl;

    ensureStarterModalStyles();

    if (typeof handlers === 'function') {
      this.onConfirm = handlers;
      this.onContinue = null;
      this.onBackToTitle = null;
    } else {
      this.onConfirm = handlers?.onNewGame || handlers?.onConfirm || null;
      this.onContinue = handlers?.onContinue || null;
      this.onBackToTitle = handlers?.onBackToTitle || null;
    }

    this.group = new THREE.Group();
    this.group.name = 'StarterShowcase';
    this.group.visible = false;
    this.scene.add(this.group);

    this.el = document.createElement('div');
    this.el.className = 'starter-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.previewEl = document.createElement('div');
    this.previewEl.className = 'lab-ball-backdrop hidden';
    this.rootEl.appendChild(this.previewEl);

    this.models = [];
    this.selectedIdx = 0;
    this.active = false;
    this.isOpen = false;
    this.isPreviewOpen = false;
    this._previewSpeciesId = null;
    this._previewOnConfirm = null;
    this._previewOnCancel = null;
    this._previewCursorIdx = 0; // 0 = Confirm, 1 = Cancel
    this._previewOpenedAt = 0;
    this._initPromise = null;
    this._inited = false;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 2.2, 5.2);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.7, 0);
    this._targetScaleVec = new THREE.Vector3(1, 1, 1);

    // Keys arrive through the input router: the lab-ball preview pushes its own layer
    // (openLabBallPreview / closeLabBallPreview) and the starter screen pushes one in show()/hide().
    this._popPreviewLayer = null;
    this._popLayer = null;
    this._onPreviewKeyDown = (e, ctx) => {
      if (!this.isPreviewOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        this._cancelPreview();
      } else if (ctx.isAny('up', 'down')) {
        e.preventDefault();
        this._previewCursorIdx = this._previewCursorIdx === 0 ? 1 : 0;
        audio.playSelect?.();
        this._syncPreviewCursor();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        if (ctx.repeat) return;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - this._previewOpenedAt < 260) return;
        if (this._previewCursorIdx === 0) {
          this._confirmPreview();
        } else {
          this._cancelPreview();
        }
      } else if (ctx.isAny('menu', 'bag', 'dex') || ctx.code === 'Tab') {
        e.preventDefault(); // modal: swallow field shortcuts
      }
    };
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('left')) {
        e.preventDefault();
        this._select((this.selectedIdx + STARTER_IDS.length - 1) % STARTER_IDS.length);
      } else if (ctx.is('right')) {
        e.preventDefault();
        this._select((this.selectedIdx + 1) % STARTER_IDS.length);
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        if (ctx.repeat) return;
        this.el.querySelector('#btn-confirm-starter')?.click();
      } else if (ctx.is('cancel')) {
        const back = this.el.querySelector('#btn-back-to-title');
        if (back) {
          e.preventDefault();
          back.click();
        }
      } else if (ctx.code === 'Tab') {
        e.preventDefault();
      }
    };
  }

  init() {
    if (this._inited) return Promise.resolve();
    if (this._initPromise) return this._initPromise;
    this._initPromise = this._buildShowcase().then(() => {
      this._inited = true;
    }).catch((err) => {
      this._initPromise = null;
      throw err;
    });
    return this._initPromise;
  }

  async _buildShowcase() {
    // Prof. Joe's Lab floor & table stage
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(6.2, 6.5, 0.4, 32),
      new THREE.MeshLambertMaterial({ color: 0xd8e2dc, flatShading: true })
    );
    floor.position.set(0, STAGE_Y - 0.2, 0);
    floor.receiveShadow = true;
    freezeStaticMesh(floor);
    this.group.add(floor);

    const labRing = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.1, 40),
      new THREE.MeshBasicMaterial({ color: 0xc98a00, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    labRing.rotation.x = -Math.PI / 2;
    labRing.position.set(0, STAGE_Y + 0.02, 0);
    freezeStaticMesh(labRing);
    this.group.add(labRing);

    const xs = [-1.95, 0, 1.95];
    for (let i = 0; i < STARTER_IDS.length; i++) {
      const id = STARTER_IDS[i];
      const sp = SPECIES[id];
      const x = xs[i];

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.88, 0.18, 20),
        new THREE.MeshLambertMaterial({
          color: TYPE_COLORS[sp.type].glow,
          flatShading: true,
        })
      );
      ped.position.set(x, STAGE_Y + 0.09, 0);
      ped.receiveShadow = true;
      freezeStaticMesh(ped);
      this.group.add(ped);

      const inst = await instantiateModel(sp.modelUrl, { targetHeight: sp.targetHeight * 1.25 });
      inst.root.position.set(x, STAGE_Y + 0.18, 0);
      inst.play('Idle');
      this.group.add(inst.root);
      this.models.push({ id, x, inst, ped });
    }

    this._renderUI();
  }

  openLabBallPreview(speciesId, { onConfirm, onCancel } = {}) {
    if (this.isPreviewOpen) return;
    const sp = SPECIES[speciesId];
    if (!sp) return;

    this._previewSpeciesId = speciesId;
    this._previewOnConfirm = typeof onConfirm === 'function' ? onConfirm : null;
    this._previewOnCancel = typeof onCancel === 'function' ? onCancel : null;
    this._previewCursorIdx = 0;
    this._previewOpenedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.isPreviewOpen = true;
    this.previewEl.classList.remove('hidden');
    this._popPreviewLayer?.();
    this._popPreviewLayer = input.pushLayer('starterPreview', this._onPreviewKeyDown, {
      isActive: () => this.isPreviewOpen,
    });

    audio.playCreatureCry?.(speciesId);
    this._renderLabBallPreview();
  }

  closeLabBallPreview() {
    if (!this.isPreviewOpen) return;
    this.isPreviewOpen = false;
    this._popPreviewLayer?.();
    this._popPreviewLayer = null;
    this._previewSpeciesId = null;
    this._previewOnConfirm = null;
    this._previewOnCancel = null;
    this.previewEl.classList.add('hidden');
    this.previewEl.innerHTML = '';
  }

  _confirmPreview() {
    if (!this.isPreviewOpen) return;
    const speciesId = this._previewSpeciesId;
    const cb = this._previewOnConfirm;
    audio.playCatchSuccess?.() ?? audio.playSelect?.();
    this.closeLabBallPreview();
    cb?.(speciesId);
  }

  _cancelPreview() {
    if (!this.isPreviewOpen) return;
    const cb = this._previewOnCancel;
    audio.playSelect?.();
    this.closeLabBallPreview();
    cb?.();
  }

  _syncPreviewCursor() {
    this.previewEl.querySelectorAll('[data-preview-idx]').forEach((btn) => {
      const idx = Number(btn.dataset.previewIdx);
      const active = idx === this._previewCursorIdx;
      btn.classList.toggle('is-focused', active);
      const c = btn.querySelector('.lab-ball-cursor');
      if (c) c.textContent = active ? '▶' : ' ';
    });
  }

  _renderLabBallPreview() {
    const sp = SPECIES[this._previewSpeciesId];
    if (!sp) return;
    const tc = TYPE_COLORS[sp.type] || TYPE_COLORS.Normal;
    const num = escapeHtml(sp.number || '001');
    const nameUpper = escapeHtml((sp.name || this._previewSpeciesId).toUpperCase());
    const speciesTitle = escapeHtml(sp.speciesTitle || 'Copollamon');
    const heightM = sp.heightM ?? sp.targetHeight ?? '?';
    const weightKg = sp.weightKg ?? '?';
    const stats = sp.baseStats || { hp: 50, atk: 50, def: 50, spd: 50 };

    this.previewEl.innerHTML = `
      <div class="lab-ball-card" role="dialog" aria-modal="true" aria-label="Joeball Inspection">
        <div class="lab-ball-kicker">PROF. JOE'S LAB &middot; JOEBALL INSPECTION</div>
        <div class="lab-ball-head">
          <h2 class="lab-ball-title">#${num} ${nameUpper}</h2>
          <span class="type-pill" style="background:${tc.bg};color:${tc.text};border:1px solid #181818">${escapeHtml(sp.type)}</span>
        </div>
        <div class="lab-ball-meta">
          <span><strong>${speciesTitle}</strong></span>
          <span>HT <strong>${escapeHtml(heightM)}m</strong></span>
          <span>WT <strong>${escapeHtml(weightKg)}kg</strong></span>
        </div>
        <p class="lab-ball-lore">${escapeHtml(sp.lore || '')}</p>
        <div class="lab-ball-stats">
          <div class="lab-ball-stat">HP<b>${stats.hp}</b></div>
          <div class="lab-ball-stat">ATK<b>${stats.atk}</b></div>
          <div class="lab-ball-stat">DEF<b>${stats.def}</b></div>
          <div class="lab-ball-stat">SPD<b>${stats.spd}</b></div>
        </div>
        <div class="lab-ball-prompt">So! You want the ${escapeHtml(sp.type.toUpperCase())} COPOLLAMON, ${nameUpper}?</div>
        <div class="lab-ball-actions">
          <button
            type="button"
            class="lab-ball-choice is-confirm ${this._previewCursorIdx === 0 ? 'is-focused' : ''}"
            id="btn-lab-ball-confirm"
            data-preview-idx="0"
          >
            <span class="lab-ball-cursor">${this._previewCursorIdx === 0 ? '▶' : ' '}</span>
            <span>YES, I CHOOSE YOU!</span>
          </button>
          <button
            type="button"
            class="lab-ball-choice ${this._previewCursorIdx === 1 ? 'is-focused' : ''}"
            id="btn-lab-ball-cancel"
            data-preview-idx="1"
          >
            <span class="lab-ball-cursor">${this._previewCursorIdx === 1 ? '▶' : ' '}</span>
            <span>CHECK ANOTHER BALL</span>
          </button>
        </div>
      </div>
    `;

    const confirmBtn = this.previewEl.querySelector('#btn-lab-ball-confirm');
    const cancelBtn = this.previewEl.querySelector('#btn-lab-ball-cancel');

    confirmBtn?.addEventListener('mouseenter', () => {
      this._previewCursorIdx = 0;
      this._syncPreviewCursor();
    });
    cancelBtn?.addEventListener('mouseenter', () => {
      this._previewCursorIdx = 1;
      this._syncPreviewCursor();
    });

    confirmBtn?.addEventListener('click', () => this._confirmPreview());
    cancelBtn?.addEventListener('click', () => this._cancelPreview());
  }

  show() {
    this.active = true;
    this.isOpen = true;
    if (!this._inited) this.init();
    this._popLayer?.();
    this._popLayer = input.pushLayer('starterSelect', this._onKeyDown, { isActive: () => this.isOpen });
    this.group.visible = true;
    this.el.classList.remove('hidden');
    this._select(0, false);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  hide() {
    this.active = false;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.group.visible = false;
    this.el.classList.add('hidden');
  }

  _select(idx, playSound = true) {
    this.selectedIdx = idx;
    const id = STARTER_IDS[idx];
    if (playSound) {
      audio.playSelect?.();
      audio.playCreatureCry?.(id);
    }
    const targetX = this.models[idx]?.x ?? 0;
    this.camPos.set(targetX * 0.65, STAGE_Y + 1.85, 4.1);
    this.camLook.set(targetX * 0.85, STAGE_Y + 0.65, 0);
    this._renderUI();
  }

  _renderUI() {
    const selectedId = STARTER_IDS[this.selectedIdx];
    const sp = SPECIES[selectedId];
    const tc = TYPE_COLORS[sp.type];

    // Support legacy continue banner only if caller didn't supply onBackToTitle
    const showLegacyContinue = !this.onBackToTitle && this.onContinue && hasSave();
    const savedData = showLegacyContinue ? loadSave() : null;
    const savedCaughtCount = savedData?.joedexCaught?.size ?? savedData?.joedexCaught?.length ?? 0;
    const savedBadgeCount = savedData?.badges?.size ?? savedData?.badges?.length ?? 0;
    const savedMoney = savedData?.money ?? 0;
    const savedLead = savedData?.party?.[0];

    const continueHtml = showLegacyContinue
      ? `
        <div class="continue-banner">
          <div class="continue-info">
            <div class="continue-title">Saved Adventure Found</div>
            <div class="muted">
              ${savedLead ? `Lead: <b>${escapeHtml(savedLead.name)}</b> Lv.${savedLead.level} &middot; ` : ''}
              Badges: <b>${savedBadgeCount}/${BADGE_LIST.length || 8}</b> &middot; Joedex: <b>${savedCaughtCount}/${SPECIES_LIST.length}</b> &middot; P${savedMoney.toLocaleString()}
            </div>
          </div>
          <button class="action-btn heal-btn" id="btn-continue-adventure">▶ Continue Adventure</button>
        </div>
      `
      : '';

    const tabs = STARTER_IDS.map((id, i) => {
      const item = SPECIES[id];
      const c = TYPE_COLORS[item.type];
      const activeCls = i === this.selectedIdx ? 'active' : '';
      return `
        <button class="starter-tab ${activeCls}" data-idx="${i}">
          <span class="type-pill" style="background:${c.bg};color:${c.text}">${item.type}</span>
          <strong>${item.name}</strong>
        </button>
      `;
    }).join('');

    const backBtnHtml = this.onBackToTitle
      ? `<button type="button" class="action-btn secondary" id="btn-back-to-title" style="white-space:nowrap">&lt; Back to Title</button>`
      : '';

    this.el.innerHTML = `
      <div class="starter-header">
        <div class="brand-badge">PROF. JOE'S LAB &middot; CHOOSE YOUR FIRST PARTNER</div>
        <h1>CHOOSE A STARTER</h1>
        <p class="subtitle">Three Joe-faced Copollamon starters rest on Prof. Joe's lab pedestals. Inspect their stats &amp; lore to begin!</p>
      </div>

      <div class="starter-panel">
        ${continueHtml}
        <div class="starter-section-label">SELECT A STARTER PEDESTAL (LEFT / RIGHT)</div>
        <div class="starter-tabs">${tabs}</div>
        <div class="starter-details">
          <div class="starter-title-row">
            <h2>${sp.name}</h2>
            <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${sp.type} Type</span>
          </div>
          <p class="starter-lore">${sp.lore}</p>
          <div class="starter-stats">
            <span>HP <b>${sp.baseStats.hp}</b></span>
            <span>ATK <b>${sp.baseStats.atk}</b></span>
            <span>DEF <b>${sp.baseStats.def}</b></span>
            <span>SPD <b>${sp.baseStats.spd}</b></span>
          </div>
          <div style="display:flex;gap:10px;align-items:center">
            ${backBtnHtml}
            <button class="action-btn primary-cta" id="btn-confirm-starter">
              ▶ Choose ${sp.name} &amp; Enter Copolla Region
            </button>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-continue-adventure')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.onContinue?.();
    });

    this.el.querySelector('#btn-back-to-title')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.onBackToTitle?.();
    });

    this.el.querySelectorAll('.starter-tab').forEach((btn) => {
      btn.addEventListener('click', () => this._select(Number(btn.dataset.idx)));
    });

    this.el.querySelector('#btn-confirm-starter')?.addEventListener('click', () => {
      audio.playCatchSuccess?.();
      this.onConfirm?.(selectedId);
    });
  }

  update(dt, elapsed) {
    if (!this.isOpen) return;
    for (let i = 0; i < this.models.length; i++) {
      const m = this.models[i];
      m.inst.update(dt);
      const isSel = i === this.selectedIdx;
      m.inst.root.rotation.y = isSel ? Math.sin(elapsed * 1.4) * 0.32 : Math.sin(elapsed * 0.7 + i) * 0.14;
      const targetScale = isSel ? 1.12 : 0.94;
      this._targetScaleVec.setScalar(targetScale);
      m.inst.root.scale.lerp(this._targetScaleVec, Math.min(1, dt * 8));
    }
    this.camera.position.lerp(this.camPos, Math.min(1, dt * 6));
    this.camera.lookAt(this.camLook);
  }
}
