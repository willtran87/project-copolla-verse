import * as THREE from 'three';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';

export class JoedexUI {
  constructor(rootEl, handlers) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'joedex-modal hidden';
    this.rootEl.appendChild(this.el);

    this.selectedSpeciesId = SPECIES_LIST[0].id;
    this.activeTab = 'joedex'; // 'joedex' | 'party'
    this.isOpen = false;

    // Dedicated mini 3D turntable renderer
    this.viewerRenderer = null;
    this.viewerScene = new THREE.Scene();
    this.viewerScene.background = new THREE.Color(0x16213e);
    this.viewerCam = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    this.viewerCam.position.set(0, 1.05, 2.8);
    this.viewerCam.lookAt(0, 0.62, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b4d70, 1.4);
    const dir = new THREE.DirectionalLight(0xfff4e0, 1.5);
    dir.position.set(2.5, 4.0, 3.2);
    this.viewerScene.add(hemi, dir);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, flatShading: true })
    );
    ped.position.y = -0.06;
    this.viewerScene.add(ped);

    this.previewModel = null;
    this.previewYaw = 0.25;
    this.dragging = false;
    this.lastX = 0;
  }

  open(state) {
    this.isOpen = true;
    this.state = state;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  async _loadPreview(speciesId) {
    if (this.previewModel) {
      this.viewerScene.remove(this.previewModel.root);
      this.previewModel = null;
    }
    const sp = SPECIES[speciesId];
    const isCaught = this.state?.joedexCaught?.has(speciesId);
    const inst = await instantiateModel(sp.modelUrl, { targetHeight: 1.22, castShadow: false, receiveShadow: false });
    if (!isCaught) {
      inst.model.traverse((obj) => {
        if (obj.isMesh) {
          obj.material = new THREE.MeshBasicMaterial({ color: 0x090f1e });
        }
      });
    }
    inst.root.position.set(0, 0, 0);
    inst.play('Idle');
    this.viewerScene.add(inst.root);
    this.previewModel = inst;
  }

  render() {
    if (!this.isOpen) return;
    const { party, joedexCaught } = this.state;
    const sp = SPECIES[this.selectedSpeciesId];
    const isCaught = joedexCaught.has(sp.id);
    const tc = TYPE_COLORS[sp.type];

    const listHtml = SPECIES_LIST.map((item) => {
      const caught = joedexCaught.has(item.id);
      const ic = TYPE_COLORS[item.type];
      return `
        <button class="dex-entry ${item.id === sp.id ? 'selected' : ''} ${caught ? '' : 'locked'}" data-species="${item.id}">
          <span class="dex-num">#${item.number}</span>
          <span class="dex-name">${caught ? item.name : '??? (Uncaught)'}</span>
          <span class="type-pill" style="background:${ic.bg};color:${ic.text}">${item.type}</span>
        </button>
      `;
    }).join('');

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.round((c.hp / c.maxHp) * 100);
        const cc = TYPE_COLORS[c.type];
        return `
          <div class="party-manage-card">
            <div>
              <strong>${c.name}</strong>
              <span class="type-pill" style="background:${cc.bg};color:${cc.text}">${c.type}</span>
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-track"><div class="hp-fill" style="width:${pct}%"></div></div>
            <div class="party-manage-row">
              <span>HP ${c.hp}/${c.maxHp} • ATK ${c.atk} • DEF ${c.def} • SPD ${c.spd}</span>
              ${
                idx === 0
                  ? `<span class="lead-badge">Lead Creature</span>`
                  : `<button class="action-btn secondary" data-lead="${idx}">Set as Lead</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="joedex-card">
        <div class="joedex-header">
          <div>
            <h2>📖 Copolla Joedex &amp; Party</h2>
            <span class="muted">${joedexCaught.size} of ${SPECIES_LIST.length} Joe-creatures collected</span>
          </div>
          <div class="dex-tab-row">
            <button class="hud-btn ${this.activeTab === 'joedex' ? 'active' : ''}" id="tab-dex">Joedex (3D Viewer)</button>
            <button class="hud-btn ${this.activeTab === 'party' ? 'active' : ''}" id="tab-party">My Party (${party.length}/6)</button>
            <button class="hud-btn close" id="btn-close-dex">✕ Close (Esc)</button>
          </div>
        </div>

        ${
          this.activeTab === 'party'
            ? `<div class="party-manage-grid">${partyHtml}</div>`
            : `
              <div class="joedex-body">
                <div class="dex-list">${listHtml}</div>
                <div class="dex-detail">
                  <div class="dex-viewer-wrap">
                    <canvas id="joedex-canvas" width="320" height="290"></canvas>
                    <div class="viewer-hint">Drag to spin &amp; inspect Joe’s face</div>
                  </div>
                  <div class="dex-info">
                    <div class="starter-title-row">
                      <h3>#${sp.number} ${isCaught ? sp.name : 'Unknown Joe-Creature'}</h3>
                      <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${sp.type}</span>
                    </div>
                    <p>${isCaught ? sp.lore : `Explore ${sp.habitat} to encounter and catch this Joe-faced creature!`}</p>
                    <div class="dex-meta"><strong>Habitat:</strong> ${sp.habitat}</div>
                    <div class="starter-stats">
                      <span>HP <b>${sp.baseStats.hp}</b></span>
                      <span>ATK <b>${sp.baseStats.atk}</b></span>
                      <span>DEF <b>${sp.baseStats.def}</b></span>
                      <span>SPD <b>${sp.baseStats.spd}</b></span>
                    </div>
                  </div>
                </div>
              </div>
            `
        }
      </div>
    `;

    this.el.querySelector('#tab-dex')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'joedex';
      this.render();
    });
    this.el.querySelector('#tab-party')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'party';
      this.render();
    });
    this.el.querySelector('#btn-close-dex')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('.dex-entry').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.selectedSpeciesId = btn.dataset.species;
        this.render();
      });
    });
    this.el.querySelectorAll('[data-lead]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.handlers.onSetLead?.(Number(btn.dataset.lead));
        this.render();
      });
    });

    const canvas = this.el.querySelector('#joedex-canvas');
    if (canvas) {
      if (!this.viewerRenderer) {
        this.viewerRenderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.viewerRenderer.outputColorSpace = THREE.SRGBColorSpace;
        this.viewerRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      } else {
        // Recreate renderer attached to the freshly mounted canvas
        this.viewerRenderer.dispose();
        this.viewerRenderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.viewerRenderer.outputColorSpace = THREE.SRGBColorSpace;
        this.viewerRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      }
      this.viewerRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.viewerRenderer.setSize(320, 290, false);

      canvas.addEventListener('pointerdown', (e) => {
        this.dragging = true;
        this.lastX = e.clientX;
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.dragging || !this.isOpen) return;
        const dx = e.clientX - this.lastX;
        this.lastX = e.clientX;
        this.previewYaw += dx * 0.014;
      });
      window.addEventListener('pointerup', () => {
        this.dragging = false;
      });

      this._loadPreview(sp.id);
    }
  }

  update(dt) {
    if (!this.isOpen || this.activeTab !== 'joedex' || !this.viewerRenderer) return;
    if (this.previewModel) {
      if (!this.dragging) {
        this.previewYaw += dt * 0.55;
      }
      this.previewModel.root.rotation.y = this.previewYaw;
      this.previewModel.update(dt);
    }
    this.viewerRenderer.render(this.viewerScene, this.viewerCam);
  }
}
