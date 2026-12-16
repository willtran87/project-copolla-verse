import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST, STARTER_IDS } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 40;

export class StarterSelect {
  constructor(scene, camera, rootEl, handlers = {}) {
    this.scene = scene;
    this.camera = camera;
    this.rootEl = rootEl;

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

    this.models = [];
    this.selectedIdx = 0;
    this.active = false;
    this.isOpen = false;
    this.camPos = new THREE.Vector3(0, STAGE_Y + 2.2, 5.2);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.7, 0);
    this._targetScaleVec = new THREE.Vector3(1, 1, 1);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this._select((this.selectedIdx + STARTER_IDS.length - 1) % STARTER_IDS.length);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this._select((this.selectedIdx + 1) % STARTER_IDS.length);
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  async init() {
    // Prof. Copolla's Lab floor & table stage
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(6.2, 6.5, 0.4, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.12, flatShading: true })
    );
    floor.position.set(0, STAGE_Y - 0.2, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    const labRing = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.1, 40),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
    );
    labRing.rotation.x = -Math.PI / 2;
    labRing.position.set(0, STAGE_Y + 0.02, 0);
    this.group.add(labRing);

    const xs = [-1.95, 0, 1.95];
    for (let i = 0; i < STARTER_IDS.length; i++) {
      const id = STARTER_IDS[i];
      const sp = SPECIES[id];
      const x = xs[i];

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.76, 0.88, 0.18, 20),
        new THREE.MeshStandardMaterial({
          color: TYPE_COLORS[sp.type].glow,
          roughness: 0.55,
          metalness: 0.15,
          flatShading: true,
        })
      );
      ped.position.set(x, STAGE_Y + 0.09, 0);
      ped.receiveShadow = true;
      this.group.add(ped);

      const inst = await instantiateModel(sp.modelUrl, { targetHeight: sp.targetHeight * 1.25 });
      inst.root.position.set(x, STAGE_Y + 0.18, 0);
      inst.play('Idle');
      this.group.add(inst.root);
      this.models.push({ id, x, inst, ped });
    }

    this._renderUI();
  }

  show() {
    this.active = true;
    this.isOpen = true;
    this.group.visible = true;
    this.el.classList.remove('hidden');
    this._select(0, false);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  hide() {
    this.active = false;
    this.isOpen = false;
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
              ${savedLead ? `Lead: <b>${savedLead.name}</b> Lv.${savedLead.level} • ` : ''}
              Badges: <b>${savedBadgeCount}/3</b> • Joedex: <b>${savedCaughtCount}/${SPECIES_LIST.length}</b> • ₽${savedMoney.toLocaleString()}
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
      ? `<button type="button" class="action-btn secondary" id="btn-back-to-title" style="white-space:nowrap">← Back to Title</button>`
      : '';

    this.el.innerHTML = `
      <div class="starter-header">
        <div class="brand-badge">PROF. COPOLLA'S LAB • CHOOSE YOUR FIRST PARTNER</div>
        <h1>CHOOSE A STARTER</h1>
        <p class="subtitle">Three Joe-faced starters rest on Prof. Copolla’s lab pedestals. Inspect their stats &amp; lore to begin!</p>
      </div>

      <div class="starter-panel">
        ${continueHtml}
        <div class="starter-section-label">SELECT A STARTER PEDESTAL (← / →)</div>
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
              Choose ${sp.name} &amp; Enter Copolla Region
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
