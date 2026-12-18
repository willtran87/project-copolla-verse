import * as THREE from 'three';
import { SPECIES, computeStats, evolveCreature } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';

export class EvolutionUI {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.phase = 'idle'; // 'spin' | 'morph' | 'done'
    this.timer = 0;
    this.yaw = 0;

    this.creature = null;
    this.fromSpecies = null;
    this.toSpecies = null;
    this.oldStats = null;
    this.newStats = null;
    this.onComplete = null;

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'evo-canvas';
    this.canvas.width = 360;
    this.canvas.height = 310;
    this.renderer = null;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b132b);
    this.camera = new THREE.PerspectiveCamera(38, 1.15, 0.1, 30);
    this.camera.position.set(0, 1.1, 3.1);
    this.camera.lookAt(0, 0.65, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b4d70, 1.45);
    const dir = new THREE.DirectionalLight(0xfff5db, 1.6);
    dir.position.set(2.5, 4.2, 3.2);
    this.pointLight = new THREE.PointLight(0xfacc15, 0, 6);
    this.pointLight.position.set(0, 1.1, 1.2);
    this.scene.add(hemi, dir, this.pointLight);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.15, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, flatShading: true })
    );
    ped.position.y = -0.07;
    this.scene.add(ped);

    this.ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.035, 10, 40),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.6 })
    );
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.02;
    this.scene.add(this.ringMesh);

    this.activeModel = null;
    this._loadToken = 0;
    this._rafId = 0;
  }

  _clearModel() {
    if (this.activeModel) {
      this.scene.remove(this.activeModel.root);
      this.activeModel.dispose?.();
      this.activeModel = null;
    }
  }

  async _loadModel(speciesId, glow = false) {
    const token = ++this._loadToken;
    this._clearModel();
    const sp = SPECIES[speciesId];
    if (!sp) return;
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: 1.32,
      castShadow: false,
      receiveShadow: false,
    });
    if (token !== this._loadToken || !this.isOpen) {
      inst.dispose?.();
      return;
    }
    inst.root.position.set(0, 0, 0);
    inst.play('Idle');
    this.scene.add(inst.root);
    this.activeModel = inst;
    if (glow) {
      inst.play('Attack');
    }
  }

  _ensureRenderer() {
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(360, 310, false);
    }
    return this.renderer;
  }

  async start(creature, toSpeciesId, onComplete) {
    this.creature = creature;
    this.fromSpecies = SPECIES[creature.speciesId];
    this.toSpecies = SPECIES[toSpeciesId];
    if (!this.fromSpecies || !this.toSpecies) {
      onComplete?.(null);
      return;
    }

    this.oldStats = {
      hp: creature.maxHp,
      atk: creature.atk,
      def: creature.def,
      spd: creature.spd,
    };
    this.newStats = computeStats(toSpeciesId, creature.level, creature.nature);
    this.onComplete = onComplete;
    this.isOpen = true;
    this.phase = 'spin';
    this.timer = 0;
    this.yaw = 0;
    this.pointLight.intensity = 0.3;

    this.el.classList.remove('hidden');
    this._ensureRenderer();
    this._renderUI();

    audio.playSelect();
    await this._loadModel(this.fromSpecies.id, false);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.phase = 'idle';
    this._loadToken++;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._clearModel();
    this.renderer?.renderLists?.dispose?.();
    this.renderer?.clear?.();
    this.el.innerHTML = '';
    this.el.classList.add('hidden');
    this.creature = null;
    this.oldStats = null;
    this.newStats = null;
    const cb = this.onComplete;
    const evolvedSp = this.toSpecies;
    this.fromSpecies = null;
    this.toSpecies = null;
    this.onComplete = null;
    cb?.(evolvedSp?.id || null);
  }

  _setEmissivePulse(intensity) {
    if (!this.activeModel?.model) return;
    this.activeModel.model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (!obj.material._evoCloned) {
          obj.material = obj.material.clone();
          obj.material._evoCloned = true;
          obj.material._clonedInstance = true;
        }
        if (obj.material.emissive) {
          obj.material.emissive.setHex(0xfef08a);
          obj.material.emissiveIntensity = intensity;
        }
      }
    });
  }

  async _completeEvolution() {
    this.phase = 'done';
    evolveCreature(this.creature, this.toSpecies.id);
    audio.playEvolve?.() ?? audio.playLevelUp();
    this.pointLight.intensity = 1.6;
    await this._loadModel(this.toSpecies.id, true);
    audio.playCreatureCry?.(this.toSpecies.id);
    this._renderUI();
  }

  update(dt) {
    if (!this.isOpen || !this.renderer) return;
    this.timer += dt;

    if (this.phase === 'spin') {
      const spinSpeed = 2.0 + this.timer * 4.5;
      this.yaw += dt * spinSpeed;
      const pulse = 1 + Math.sin(this.timer * 12) * 0.07;
      if (this.activeModel) {
        this.activeModel.root.rotation.y = this.yaw;
        this.activeModel.root.scale.setScalar(pulse);
        this.activeModel.update(dt);
      }
      this.pointLight.intensity = 0.5 + this.timer * 1.1;
      this.ringMesh.scale.setScalar(1 + Math.sin(this.timer * 8) * 0.08);
      if (this.timer >= 1.5) {
        this.phase = 'morph';
        this._renderUI();
      }
    } else if (this.phase === 'morph') {
      const progress = Math.min(1, (this.timer - 1.5) / 1.6);
      this.yaw += dt * (10 + progress * 16);
      const pulse = 0.85 + Math.abs(Math.sin(this.timer * 20)) * 0.35;
      if (this.activeModel) {
        this.activeModel.root.rotation.y = this.yaw;
        this.activeModel.root.scale.setScalar(pulse);
        this.activeModel.update(dt);
      }
      this._setEmissivePulse(0.4 + progress * 1.4);
      this.pointLight.intensity = 1.8 + progress * 2.5;
      this.ringMesh.scale.setScalar(1 + progress * 0.35);
      if (this.timer >= 3.1) {
        this._completeEvolution();
      }
    } else if (this.phase === 'done') {
      this.yaw += dt * 0.85;
      if (this.activeModel) {
        this.activeModel.root.rotation.y = this.yaw;
        this.activeModel.root.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));
        this.activeModel.update(dt);
      }
      this.pointLight.intensity = Math.max(0.6, this.pointLight.intensity - dt * 1.2);
      this.ringMesh.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 6));
    }

    this.renderer.render(this.scene, this.camera);
  }

  _renderTypePills(sp) {
    const primary = sp?.type || sp?.types?.[0] || 'Normal';
    const secondary = sp?.type2 ?? (Array.isArray(sp?.types) ? sp.types[1] : null);
    const types = [primary, secondary].filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
      })
      .join('');
  }

  _renderUI() {
    const isDone = this.phase === 'done';
    const titleText = isDone
      ? `🎉 Congratulations! ${this.fromSpecies.name} evolved into ${this.toSpecies.name}!`
      : `✨ What? ${this.fromSpecies.name} is evolving!`;

    const statsDiffHtml = isDone
      ? `
        <div class="evo-stats-grid">
          <div class="evo-stat"><span>HP</span><b>${this.oldStats.hp} → ${this.creature.maxHp}</b></div>
          <div class="evo-stat"><span>ATK</span><b>${this.oldStats.atk} → ${this.creature.atk}</b></div>
          <div class="evo-stat"><span>DEF</span><b>${this.oldStats.def} → ${this.creature.def}</b></div>
          <div class="evo-stat"><span>SPD</span><b>${this.oldStats.spd} → ${this.creature.spd}</b></div>
        </div>
        <div class="evo-new-types">
          <span>New Form:</span>
          <strong>${this.toSpecies.name}</strong>
          ${this._renderTypePills(this.toSpecies)}
        </div>
        <p class="muted">${this.toSpecies.lore}</p>
        <button class="action-btn primary-cta" id="btn-evo-done">Continue Adventure</button>
      `
      : `<p class="evo-status-msg muted">${
          this.phase === 'morph'
            ? 'Radiant energy surrounds Joe’s face...'
            : 'Hold tight! Transformation in progress...'
        }</p>`;

    this.el.innerHTML = `
      <div class="modal-card evo-card">
        <div class="evo-header">
          <div class="brand-badge">EVOLUTION</div>
          <h2>${titleText}</h2>
        </div>
        <div class="evo-canvas-wrap" id="evo-canvas-wrap"></div>
        ${statsDiffHtml}
      </div>
    `;

    this.el.querySelector('#evo-canvas-wrap')?.appendChild(this.canvas);

    this.el.querySelector('#btn-evo-done')?.addEventListener('click', () => {
      audio.playSelect();
      this.close();
    });
  }
}
