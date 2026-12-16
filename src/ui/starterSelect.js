import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, STARTER_IDS } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 40;

export class StarterSelect {
  constructor(scene, camera, rootEl, onConfirm) {
    this.scene = scene;
    this.camera = camera;
    this.rootEl = rootEl;
    this.onConfirm = onConfirm;

    this.group = new THREE.Group();
    this.group.name = 'StarterShowcase';
    this.scene.add(this.group);

    this.el = document.createElement('div');
    this.el.className = 'starter-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.models = [];
    this.selectedIdx = 0;
    this.active = false;
    this.camPos = new THREE.Vector3(0, STAGE_Y + 2.2, 5.2);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.7, 0);
  }

  async init() {
    // Showcase floor disc
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.8, 0.4, 32),
      new THREE.MeshStandardMaterial({ color: 0x5ab850, roughness: 0.9, flatShading: true })
    );
    floor.position.set(0, STAGE_Y - 0.2, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    const xs = [-1.95, 0, 1.95];
    for (let i = 0; i < STARTER_IDS.length; i++) {
      const id = STARTER_IDS[i];
      const sp = SPECIES[id];
      const x = xs[i];

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.85, 0.14, 18),
        new THREE.MeshStandardMaterial({
          color: TYPE_COLORS[sp.type].glow,
          roughness: 0.75,
          flatShading: true,
        })
      );
      ped.position.set(x, STAGE_Y + 0.07, 0);
      ped.receiveShadow = true;
      this.group.add(ped);

      const inst = await instantiateModel(sp.modelUrl, { targetHeight: sp.targetHeight * 1.25 });
      inst.root.position.set(x, STAGE_Y + 0.14, 0);
      inst.play('Idle');
      this.group.add(inst.root);
      this.models.push({ id, x, inst, ped });
    }

    this._renderUI();
  }

  show() {
    this.active = true;
    this.group.visible = true;
    this.el.classList.remove('hidden');
    this._select(0, false);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  hide() {
    this.active = false;
    this.group.visible = false;
    this.el.classList.add('hidden');
  }

  _select(idx, playSound = true) {
    this.selectedIdx = idx;
    if (playSound) audio.playSelect();
    const targetX = this.models[idx]?.x ?? 0;
    this.camPos.set(targetX * 0.65, STAGE_Y + 1.85, 4.1);
    this.camLook.set(targetX * 0.85, STAGE_Y + 0.65, 0);
    this._renderUI();
  }

  _renderUI() {
    const selectedId = STARTER_IDS[this.selectedIdx];
    const sp = SPECIES[selectedId];
    const tc = TYPE_COLORS[sp.type];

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

    this.el.innerHTML = `
      <div class="starter-header">
        <div class="brand-badge">3D BLENDER CREATURE SLICE</div>
        <h1>COPOLLA-VERSE</h1>
        <p class="subtitle">Explore Copolla Meadow, battle wild creatures, and catch them all — every single one has Joe’s face.</p>
      </div>

      <div class="starter-panel">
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
          <button class="action-btn primary-cta" id="btn-confirm-starter">
            Choose ${sp.name} &amp; Enter Copolla Meadow
          </button>
        </div>
      </div>
    `;

    this.el.querySelectorAll('.starter-tab').forEach((btn) => {
      btn.addEventListener('click', () => this._select(Number(btn.dataset.idx)));
    });
    this.el.querySelector('#btn-confirm-starter')?.addEventListener('click', () => {
      audio.playCatchSuccess();
      this.onConfirm?.(selectedId);
    });
  }

  update(dt, elapsed) {
    if (!this.active) return;
    for (let i = 0; i < this.models.length; i++) {
      const m = this.models[i];
      m.inst.update(dt);
      const isSel = i === this.selectedIdx;
      m.inst.root.rotation.y = isSel ? Math.sin(elapsed * 1.4) * 0.32 : Math.sin(elapsed * 0.7 + i) * 0.14;
      const targetScale = isSel ? 1.12 : 0.94;
      m.inst.root.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), Math.min(1, dt * 8));
    }
    this.camera.position.lerp(this.camPos, Math.min(1, dt * 6));
    this.camera.lookAt(this.camLook);
  }
}
