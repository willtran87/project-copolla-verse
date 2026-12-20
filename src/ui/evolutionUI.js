import * as THREE from 'three';
import { SPECIES, computeStats, evolveCreature } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';

const EVO_INTRO_END = 1.8;   // 0.0 -> 1.8s: anticipation beat + pre-evolution cry
const EVO_MORPH_END = 8.0;   // 1.8 -> 8.0s (6.2s): accelerating old <-> new silhouette swaps
const EVO_FLASH_PEAK = 8.55; // 8.0 -> 8.55s: blinding white-gold flash peak + BGM fade-out
const EVO_FLASH_END = 9.4;   // 8.55 -> 9.4s: reveal evolved form + evolved cry -> done fanfare

export class EvolutionUI {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.phase = 'idle'; // 'loading' | 'intro' | 'morph' | 'flash' | 'done' | 'cancelled'
    this.canCancel = true;
    this.timer = 0;
    this.yaw = 0;

    this._introCryPlayed = false;
    this._flashRevealed = false;
    this._morphMidTextShown = false;
    this._showingTo = false;
    this._swapTimer = 0;
    this._flashOverlayEl = null;
    this._statusMsgEl = null;
    this._cancelHintEl = null;
    this._tmpScale = new THREE.Vector3(1, 1, 1);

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
      new THREE.MeshLambertMaterial({ color: 0x1e293b, flatShading: true })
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

    this.fromModel = null;
    this.toModel = null;
    this._loadToken = 0;
    this._rafId = 0;
  }

  _clearModels() {
    if (this.fromModel) {
      this.scene.remove(this.fromModel.root);
      this.fromModel.dispose?.();
      this.fromModel = null;
    }
    if (this.toModel) {
      this.scene.remove(this.toModel.root);
      this.toModel.dispose?.();
      this.toModel = null;
    }
  }

  _ensureRenderer() {
    if (!this.renderer) {
      try {
        this.canvas?.addEventListener?.('webglcontextlost', (e) => {
          e.preventDefault();
        });
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        this.renderer.setSize(360, 310, false);
      } catch (err) {
        console.warn('[EvolutionUI] WebGL renderer unavailable; running without 3D preview:', err);
        this.renderer = null;
      }
    }
    return this.renderer;
  }

  async start(creature, toSpeciesId, onComplete, { canCancel = true } = {}) {
    this.creature = creature;
    this.fromSpecies = SPECIES[creature.speciesId];
    this.toSpecies = SPECIES[toSpeciesId];
    if (!this.fromSpecies || !this.toSpecies) {
      onComplete?.(null);
      return;
    }

    const token = ++this._loadToken;
    this._clearModels();

    this.oldStats = {
      hp: creature.maxHp,
      atk: creature.atk,
      def: creature.def,
      spd: creature.spd,
    };
    this.newStats = computeStats(toSpeciesId, creature.level, creature.nature, creature.vitaminUses);
    this.onComplete = onComplete;
    this.canCancel = Boolean(canCancel);
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('evolution', (e, ctx) => this._onKey(e, ctx), { isActive: () => this.isOpen });
    this.phase = 'loading';
    this.timer = 0;
    this.yaw = 0;
    this._introCryPlayed = false;
    this._flashRevealed = false;
    this._morphMidTextShown = false;
    this._showingTo = false;
    this._swapTimer = 0;
    this.pointLight.intensity = 0.35;

    this.el.classList.remove('hidden');
    this._ensureRenderer();
    this._renderUI();

    audio.playSelect();

    // A failed/null model load must never strand the overlay in 'loading':
    // fall back to running the evolution sequence without that 3D model.
    const loadSafe = (url) =>
      Promise.resolve()
        .then(() =>
          instantiateModel(url, {
            targetHeight: 1.32,
            castShadow: false,
            receiveShadow: false,
          })
        )
        .then((inst) => (inst?.root ? inst : (inst?.dispose?.(), null)))
        .catch((err) => {
          console.warn('[EvolutionUI] model load failed:', url, err);
          return null;
        });
    const [fromInst, toInst] = await Promise.all([
      loadSafe(this.fromSpecies?.modelUrl),
      loadSafe(this.toSpecies?.modelUrl),
    ]);

    if (token !== this._loadToken || !this.isOpen) {
      fromInst?.dispose?.();
      toInst?.dispose?.();
      return;
    }

    if (fromInst) {
      fromInst.root.position.set(0, 0, 0);
      fromInst.root.visible = true;
      fromInst.play?.('Idle');
      this.scene.add(fromInst.root);
    }

    if (toInst) {
      toInst.root.position.set(0, 0, 0);
      toInst.root.visible = false;
      toInst.play?.('Idle');
      this.scene.add(toInst.root);
    }

    this.fromModel = fromInst;
    this.toModel = toInst;

    this.phase = 'intro';
    this.timer = 0;
    if (this._statusMsgEl) {
      this._statusMsgEl.textContent = 'Hold tight! Transformation in progress...';
    }
    if (this._cancelHintEl) {
      this._cancelHintEl.hidden = !this.canCancel;
    }
  }

  /** Router layer handler (moved here from main.js's global shortcut handler). */
  _onKey(e, ctx) {
    if (!this.isOpen) return;
    if (this.phase === 'done' || this.phase === 'cancelled') {
      if (ctx.isAny('confirm', 'cancel')) {
        e.preventDefault();
        this.close();
        return;
      }
    } else if ((this.phase === 'intro' || this.phase === 'morph') && ctx.isAny('cancel', 'bag')) {
      e.preventDefault();
      this.cancelEvolution();
      return;
    }
    // Modal: swallow everything else (Tab focus moves, Space page scroll).
    if (ctx.isDirection() || ctx.isAny('confirm', 'cancel', 'menu', 'dex', 'bag') || ctx.code === 'Tab') {
      e.preventDefault();
    }
  }

  cancelEvolution() {
    if (!this.isOpen || !this.canCancel) return;
    if (this.phase !== 'intro' && this.phase !== 'morph') return;

    this.phase = 'cancelled';
    if (this.toModel) {
      this.toModel.root.visible = false;
      this._setEmissivePulse(this.toModel, 0);
    }
    if (this.fromModel) {
      this.fromModel.root.visible = true;
      this.fromModel.root.scale.setScalar(1);
      this._setEmissivePulse(this.fromModel, 0);
      this.fromModel.play?.('Idle');
    }
    this.pointLight.intensity = 0.45;
    if (this._flashOverlayEl) {
      this._flashOverlayEl.style.opacity = '0';
    }
    audio.fadeOutMusic?.(0.25);
    audio.playCatchFail?.();
    this._renderUI();
  }

  close() {
    if (!this.isOpen) return;
    const wasDone = this.phase === 'done';
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.phase = 'idle';
    this._loadToken++;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._clearModels();
    this.renderer?.renderLists?.dispose?.();
    this.renderer?.clear?.();
    this._flashOverlayEl = null;
    this._statusMsgEl = null;
    this._cancelHintEl = null;
    this.el.innerHTML = '';
    this.el.classList.add('hidden');
    this.creature = null;
    this.oldStats = null;
    this.newStats = null;
    const cb = this.onComplete;
    const evolvedSp = wasDone ? this.toSpecies : null;
    this.fromSpecies = null;
    this.toSpecies = null;
    this.onComplete = null;
    cb?.(evolvedSp?.id || null);
  }

  _setEmissivePulse(modelInst, intensity) {
    if (!modelInst?.model) return;
    modelInst.model.traverse((obj) => {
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

  _completeEvolution() {
    this.phase = 'done';
    if (this._flashOverlayEl) {
      this._flashOverlayEl.style.opacity = '0';
    }
    if (this.fromModel) {
      this.fromModel.root.visible = false;
    }
    if (this.toModel) {
      this.toModel.root.visible = true;
      this._setEmissivePulse(this.toModel, 0);
    }
    evolveCreature(this.creature, this.toSpecies.id);
    audio.playEvolve?.() ?? audio.playLevelUp();
    this.pointLight.intensity = 1.4;
    this._renderUI();
  }

  update(dt) {
    if (!this.isOpen) return;
    const stepDt = Math.min(Math.max(0, dt || 0), 0.05);

    if (this.phase === 'loading') {
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.04;
      this.ringMesh.scale.setScalar(pulse);
      this.renderer?.render(this.scene, this.camera);
      return;
    }

    this.timer += stepDt;

    if (this.phase === 'intro') {
      this.yaw += stepDt * 0.9;
      const t = Math.min(1, this.timer / EVO_INTRO_END);
      const breathe = 1 + Math.sin(this.timer * 5.2) * 0.035;
      if (this.fromModel) {
        this.fromModel.root.visible = true;
        this.fromModel.root.rotation.y = this.yaw;
        this.fromModel.root.scale.setScalar(breathe);
        this.fromModel.update(stepDt);
      }
      if (this.toModel) {
        this.toModel.root.visible = false;
      }
      this.pointLight.intensity = 0.4 + t * 0.45;
      this.ringMesh.scale.setScalar(1 + Math.sin(this.timer * 6) * 0.05);

      if (this.timer >= 0.25 && !this._introCryPlayed) {
        this._introCryPlayed = true;
        audio.playCreatureCry?.(this.fromSpecies.id);
      }
      if (this.timer >= EVO_INTRO_END) {
        this.phase = 'morph';
        this._swapTimer = 0;
        this._showingTo = false;
        if (this._statusMsgEl) {
          this._statusMsgEl.textContent = 'A bright light envelops the form...';
        }
        if (this._cancelHintEl) {
          this._cancelHintEl.hidden = !this.canCancel;
        }
      }
    } else if (this.phase === 'morph') {
      const progress = Math.min(1, (this.timer - EVO_INTRO_END) / (EVO_MORPH_END - EVO_INTRO_END));
      this.yaw += stepDt * (1.6 + progress * 7.2);

      const swapInterval = 0.58 * Math.pow(0.11, progress);
      this._swapTimer += stepDt;
      if (this._swapTimer >= swapInterval) {
        this._swapTimer -= swapInterval;
        this._showingTo = !this._showingTo;
      }

      const glow = 0.25 + progress * 1.45;
      const swell = 0.93 + 0.14 * Math.sin(Math.min(1, this._swapTimer / Math.max(0.001, swapInterval)) * Math.PI);

      if (this.fromModel) {
        this.fromModel.root.visible = !this._showingTo;
        if (!this._showingTo) {
          this.fromModel.root.rotation.y = this.yaw;
          this.fromModel.root.scale.setScalar(swell);
          this._setEmissivePulse(this.fromModel, glow);
          this.fromModel.update(stepDt);
        }
      }
      if (this.toModel) {
        this.toModel.root.visible = this._showingTo;
        if (this._showingTo) {
          this.toModel.root.rotation.y = this.yaw;
          this.toModel.root.scale.setScalar(swell);
          this._setEmissivePulse(this.toModel, glow);
          this.toModel.update(stepDt);
        }
      }

      this.pointLight.intensity = 0.85 + progress * 2.6;
      this.ringMesh.scale.setScalar(1 + progress * 0.35 + Math.sin(this.timer * 10) * 0.04);

      if (progress >= 0.55 && !this._morphMidTextShown) {
        this._morphMidTextShown = true;
        if (this._statusMsgEl) {
          this._statusMsgEl.textContent = 'Radiant energy surrounds Joe’s face...';
        }
      }

      if (this.timer >= EVO_MORPH_END) {
        this.phase = 'flash';
        if (this._cancelHintEl) {
          this._cancelHintEl.hidden = true;
        }
        if (this._statusMsgEl) {
          this._statusMsgEl.textContent = 'Here it comes!';
        }
        if (this.fromModel) {
          this.fromModel.root.visible = false;
        }
        if (this.toModel) {
          this.toModel.root.visible = true;
        }
        audio.fadeOutMusic?.(0.28);
      }
    } else if (this.phase === 'flash') {
      if (this.timer < EVO_FLASH_PEAK) {
        const p = Math.min(1, (this.timer - EVO_MORPH_END) / (EVO_FLASH_PEAK - EVO_MORPH_END));
        this.yaw += stepDt * (8.8 - p * 4.5);
        if (this._flashOverlayEl) {
          this._flashOverlayEl.style.opacity = String(p.toFixed(3));
        }
        this.pointLight.intensity = 3.5 + p * 1.5;
        if (this.toModel) {
          this.toModel.root.visible = true;
          this.toModel.root.rotation.y = this.yaw;
          this.toModel.root.scale.setScalar(1 + p * 0.12);
          this._setEmissivePulse(this.toModel, 1.7 + p * 0.8);
          this.toModel.update(stepDt);
        }
      } else {
        if (!this._flashRevealed) {
          this._flashRevealed = true;
          this.toModel?.play?.('Attack');
          this.toModel?.triggerJuice?.('victory');
          audio.playCreatureCry?.(this.toSpecies.id);
        }
        const p = Math.min(1, (this.timer - EVO_FLASH_PEAK) / (EVO_FLASH_END - EVO_FLASH_PEAK));
        this.yaw += stepDt * (2.2 - p * 1.35);
        if (this._flashOverlayEl) {
          this._flashOverlayEl.style.opacity = String((1 - p).toFixed(3));
        }
        this.pointLight.intensity = 5.0 - p * 3.6;
        this.ringMesh.scale.setScalar(1.35 - p * 0.35);
        if (this.toModel) {
          this.toModel.root.visible = true;
          this.toModel.root.rotation.y = this.yaw;
          this.toModel.root.scale.lerp(this._tmpScale, Math.min(1, stepDt * 6));
          this._setEmissivePulse(this.toModel, 1.8 * (1 - p));
          this.toModel.update(stepDt);
        }
      }

      if (this.timer >= EVO_FLASH_END) {
        this._completeEvolution();
      }
    } else if (this.phase === 'done') {
      this.yaw += stepDt * 0.85;
      if (this.toModel) {
        this.toModel.root.visible = true;
        this.toModel.root.rotation.y = this.yaw;
        this.toModel.root.scale.lerp(this._tmpScale, Math.min(1, stepDt * 8));
        this.toModel.update(stepDt);
      }
      this.pointLight.intensity = Math.max(0.6, this.pointLight.intensity - stepDt * 1.2);
      this.ringMesh.scale.lerp(this._tmpScale, Math.min(1, stepDt * 6));
    } else if (this.phase === 'cancelled') {
      this.yaw += stepDt * 0.85;
      if (this.fromModel) {
        this.fromModel.root.visible = true;
        this.fromModel.root.rotation.y = this.yaw;
        this.fromModel.root.scale.lerp(this._tmpScale, Math.min(1, stepDt * 8));
        this.fromModel.update(stepDt);
      }
      this.pointLight.intensity = Math.max(0.45, this.pointLight.intensity - stepDt * 1.0);
      this.ringMesh.scale.lerp(this._tmpScale, Math.min(1, stepDt * 6));
    }

    this.renderer?.render(this.scene, this.camera);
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
    const isCancelled = this.phase === 'cancelled';
    const titleText = isDone
      ? `🎉 Congratulations! ${this.fromSpecies.name} evolved into ${this.toSpecies.name}!`
      : isCancelled
      ? `Huh? ${this.fromSpecies.name} stopped evolving!`
      : `✨ What? ${this.fromSpecies.name} is evolving!`;

    const bodyHtml = isDone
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
        <button class="action-btn primary-cta kb-focus" id="btn-evo-done">Continue Adventure</button>
      `
      : isCancelled
      ? `
        <p class="evo-status-msg muted">${this.fromSpecies.name} remained unchanged.</p>
        <button class="action-btn primary-cta kb-focus" id="btn-evo-done">Continue Adventure</button>
      `
      : `
        <p class="evo-status-msg muted" id="evo-status-msg">${
          this.phase === 'loading'
            ? 'Preparing transformation...'
            : 'Hold tight! Transformation in progress...'
        }</p>
        <p class="evo-cancel-hint muted" id="evo-cancel-hint" ${
          this.canCancel && (this.phase === 'intro' || this.phase === 'morph') ? '' : 'hidden'
        }>Press B / Esc to stop evolution</p>
      `;

    this.el.innerHTML = `
      <div class="modal-card evo-card" role="dialog" aria-modal="true" aria-label="Evolution">
        <div class="evo-header">
          <div class="brand-badge">EVOLUTION</div>
          <h2>${titleText}</h2>
        </div>
        <div class="evo-canvas-wrap" id="evo-canvas-wrap">
          <div class="evo-flash-overlay" id="evo-flash-overlay"></div>
        </div>
        ${bodyHtml}
      </div>
    `;

    const wrap = this.el.querySelector('#evo-canvas-wrap');
    this._flashOverlayEl = this.el.querySelector('#evo-flash-overlay');
    this._statusMsgEl = this.el.querySelector('#evo-status-msg');
    this._cancelHintEl = this.el.querySelector('#evo-cancel-hint');
    if (wrap) {
      wrap.insertBefore(this.canvas, this._flashOverlayEl || null);
    }

    this.el.querySelector('#btn-evo-done')?.addEventListener('click', () => {
      audio.playSelect();
      this.close();
    });
  }
}
