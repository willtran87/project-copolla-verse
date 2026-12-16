import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import { NPCS } from '../data/trainers.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 160;

const PLAYER_PRESETS = ['Joe', 'Will', 'Red', 'Ash'];
const RIVAL_PRESETS = ['Vance', 'Gary', 'Blue', 'Chad'];

const INTRO_LINES = [
  'Hello there! Welcome to the world of JOE-CREATURES!',
  'My name is Professor Copolla! People call me the Joe-Creature Researcher.',
  'This world is inhabited far and wide by creatures called Joe-creatures — like this Voltajoe! Every single one wears Joe’s unmistakable, serene smile.',
  'Some trainers keep Joe-creatures as companions. Others challenge Gym Leaders across the Copolla Region.',
  'First, tell me a little about yourself! What is your name, Trainer?',
];

function ensureProfIntroStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-profintro-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-profintro-styles';
  style.textContent = `
    :where(.prof-intro-overlay) {
      position: fixed; inset: 0; pointer-events: auto; z-index: 15;
      display: flex; flex-direction: column; justify-content: space-between;
      align-items: center; padding: 24px 20px 30px;
    }
    :where(.prof-intro-header) {
      text-align: center; text-shadow: 0 3px 16px rgba(0,0,0,0.6);
    }
    :where(.prof-name-card) {
      width: min(560px, 95vw);
      background: rgba(15, 23, 42, 0.94);
      border: 2px solid rgba(250, 204, 21, 0.6);
      border-radius: 20px;
      padding: 18px 22px;
      backdrop-filter: blur(12px);
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.6);
      display: flex; flex-direction: column; gap: 12px;
    }
    :where(.prof-name-input) {
      width: 100%; padding: 11px 14px; border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.22);
      background: rgba(255,255,255,0.08); color: #fff;
      font-size: 16px; font-weight: 700; outline: none;
    }
    :where(.prof-name-input:focus) {
      border-color: #facc15; box-shadow: 0 0 0 3px rgba(250,204,21,0.22);
    }
    :where(.prof-presets-row) { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    :where(.prof-preset-btn) {
      border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.08);
      color: #f8fafc; border-radius: 999px; padding: 6px 14px;
      font-size: 12.5px; font-weight: 700; cursor: pointer;
    }
    :where(.prof-preset-btn.active), :where(.prof-preset-btn:hover) {
      background: rgba(250, 204, 21, 0.22); border-color: #facc15; color: #fef08a;
    }
  `;
  document.head.appendChild(style);
}

export class ProfIntro {
  constructor(scene, camera, rootEl, handlers = {}) {
    this.scene = scene;
    this.camera = camera;
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureProfIntroStyles();

    this.group = new THREE.Group();
    this.group.name = 'ProfIntroStage';
    this.group.visible = false;
    this.scene.add(this.group);

    this.el = document.createElement('div');
    this.el.className = 'prof-intro-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.step = 'dialogue'; // 'dialogue' | 'playerName' | 'rivalName' | 'outro'
    this.lineIdx = 0;
    this.playerName = 'Joe';
    this.rivalName = 'Vance';

    this.profModel = null;
    this.voltajoeModel = null;
    this.voltajoePopped = false;
    this.voltajoeScale = 0.001;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 1.55, 4.1);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.95, 0);
    this._scaleVec = new THREE.Vector3(1, 1, 1);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (this.step === 'dialogue' || this.step === 'outro') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          this._advanceDialogue();
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  async init() {
    const backdrop = new THREE.Mesh(
      new THREE.SphereGeometry(32, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x0b1224, side: THREE.BackSide, fog: false })
    );
    backdrop.position.set(0, STAGE_Y, 0);
    this.group.add(backdrop);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.8, 0.25, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.15, flatShading: true })
    );
    floor.position.set(0, STAGE_Y - 0.125, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.32, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, STAGE_Y + 0.02, 0);
    this.group.add(ring);

    const spot = new THREE.PointLight(0xfff7ed, 3.5, 16);
    spot.position.set(0, STAGE_Y + 4.2, 2.6);
    this.group.add(spot);

    const rim = new THREE.PointLight(0x38bdf8, 2.0, 14);
    rim.position.set(-2.5, STAGE_Y + 2.2, -2.0);
    this.group.add(rim);

    const profUrl = NPCS.prof_copolla?.modelUrl || '/models/npcs/prof_copolla.glb';
    const voltaUrl = SPECIES.voltajoe?.modelUrl || '/models/creatures/voltajoe.glb';

    const [prof, volta] = await Promise.all([
      instantiateModel(profUrl, { targetHeight: 1.62 }),
      instantiateModel(voltaUrl, { targetHeight: SPECIES.voltajoe?.targetHeight || 0.92 }),
    ]);

    prof.root.position.set(-0.2, STAGE_Y, 0);
    prof.play('Talk');
    this.group.add(prof.root);
    this.profModel = prof;

    volta.root.position.set(1.0, STAGE_Y, 0.45);
    volta.root.rotation.y = -0.35;
    volta.root.visible = false;
    volta.play('Idle');
    this.group.add(volta.root);
    this.voltajoeModel = volta;
  }

  show() {
    this.isOpen = true;
    this.step = 'dialogue';
    this.lineIdx = 0;
    this.playerName = 'Joe';
    this.rivalName = 'Vance';
    this.voltajoePopped = false;
    this.voltajoeScale = 0.001;
    if (this.voltajoeModel) {
      this.voltajoeModel.root.visible = false;
      this.voltajoeModel.root.scale.setScalar(0.001);
    }

    this.group.visible = true;
    this.el.classList.remove('hidden');
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.profModel?.play('Talk');
    this._render();
  }

  hide() {
    this.isOpen = false;
    this.group.visible = false;
    this.el.classList.add('hidden');
  }

  _popVoltajoe() {
    if (this.voltajoePopped) return;
    this.voltajoePopped = true;
    this.voltajoeScale = 0.05;
    if (this.voltajoeModel) {
      this.voltajoeModel.root.visible = true;
      this.voltajoeModel.play('Attack');
    }
    audio.playCreatureCry?.('voltajoe');
  }

  _advanceDialogue() {
    audio.playDialog?.() ?? audio.playSelect?.();
    if (this.step === 'dialogue') {
      if (this.lineIdx < INTRO_LINES.length - 1) {
        this.lineIdx += 1;
        if (this.lineIdx === 2) {
          this._popVoltajoe();
        }
        this._render();
      } else {
        this.step = 'playerName';
        this._render();
      }
    } else if (this.step === 'outro') {
      const result = {
        playerName: (this.playerName || 'Joe').trim() || 'Joe',
        rivalName: (this.rivalName || 'Vance').trim() || 'Vance',
      };
      this.hide();
      this.handlers.onComplete?.(result);
    }
  }

  _render() {
    if (!this.isOpen) return;

    const headerHtml = `
      <div class="prof-intro-header">
        <div class="brand-badge">COPOLLA RESEARCH LAB • WELCOME</div>
      </div>
    `;

    if (this.step === 'dialogue' || this.step === 'outro') {
      const text =
        this.step === 'outro'
          ? `Right! ${this.playerName} and ${this.rivalName}! Your very own Joe-verse legend is about to unfold! Let’s choose your partner!`
          : INTRO_LINES[this.lineIdx];
      const progress = this.step === 'outro' ? 'Ready!' : `${this.lineIdx + 1} / ${INTRO_LINES.length}`;

      this.el.innerHTML = `
        ${headerHtml}
        <div class="dialogue-box" id="prof-dialogue-box" role="button" tabindex="0">
          <div class="dialogue-speaker">Prof. Copolla</div>
          <div class="dialogue-text">${text}</div>
          <div class="dialogue-footer">
            <span class="dialogue-progress">${progress}</span>
            <span class="dialogue-continue">Click or Space/Enter ▼</span>
          </div>
        </div>
      `;

      this.el.querySelector('#prof-dialogue-box')?.addEventListener('click', () => {
        this._advanceDialogue();
      });
      return;
    }

    const isPlayer = this.step === 'playerName';
    const presets = isPlayer ? PLAYER_PRESETS : RIVAL_PRESETS;
    const currentVal = isPlayer ? this.playerName : this.rivalName;
    const title = isPlayer ? 'What is your Trainer Name?' : 'What is your Rival’s Name?';
    const subtitle = isPlayer
      ? 'Prof. Copolla wants to register your Trainer Card.'
      : 'This is my grandson! He’s been your rival since you were kids!';

    this.el.innerHTML = `
      ${headerHtml}
      <div class="prof-name-card">
        <div class="dialogue-speaker">Prof. Copolla</div>
        <div>
          <h3 style="margin:0 0 4px">${title}</h3>
          <div class="muted">${subtitle}</div>
        </div>
        <input
          type="text"
          id="prof-name-input"
          class="prof-name-input"
          maxlength="14"
          value="${currentVal.replace(/"/g, '&quot;')}"
          placeholder="${isPlayer ? 'Joe' : 'Vance'}"
        />
        <div class="prof-presets-row">
          <span class="muted" style="font-size:12px">Presets:</span>
          ${presets
            .map(
              (p) => `
                <button
                  type="button"
                  class="prof-preset-btn ${currentVal === p ? 'active' : ''}"
                  data-preset="${p}"
                >${p}</button>
              `
            )
            .join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:4px">
          ${!isPlayer ? `<button type="button" class="action-btn secondary" id="btn-prof-back">← Back</button>` : ''}
          <button type="button" class="action-btn primary-cta" id="btn-prof-confirm" style="width:auto;padding:11px 22px">
            ${isPlayer ? 'Next: Rival Name →' : 'Begin Adventure! →'}
          </button>
        </div>
      </div>
    `;

    const inputEl = this.el.querySelector('#prof-name-input');
    const commitName = () => {
      const val = (inputEl?.value || '').trim();
      if (isPlayer) {
        this.playerName = val || 'Joe';
        this.step = 'rivalName';
        audio.playSelect?.();
        this._render();
      } else {
        this.rivalName = val || 'Vance';
        this.step = 'outro';
        audio.playCatchSuccess?.() ?? audio.playSelect?.();
        this._render();
      }
    };

    if (inputEl) {
      inputEl.focus();
      inputEl.select();
      inputEl.addEventListener('input', () => {
        if (isPlayer) this.playerName = inputEl.value;
        else this.rivalName = inputEl.value;
      });
      inputEl.addEventListener('keydown', (e) => {
        if (e.code === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          commitName();
        }
      });
    }

    this.el.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        const preset = btn.dataset.preset;
        if (isPlayer) this.playerName = preset;
        else this.rivalName = preset;
        if (inputEl) inputEl.value = preset;
        this.el.querySelectorAll('[data-preset]').forEach((b) =>
          b.classList.toggle('active', b.dataset.preset === preset)
        );
      });
    });

    this.el.querySelector('#btn-prof-back')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.step = 'playerName';
      this._render();
    });

    this.el.querySelector('#btn-prof-confirm')?.addEventListener('click', commitName);
  }

  update(dt, elapsed) {
    if (!this.isOpen) return;
    this.profModel?.update(dt);
    if (this.profModel) {
      this.profModel.root.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
    }

    if (this.voltajoeModel && this.voltajoePopped) {
      this.voltajoeModel.update(dt);
      this.voltajoeScale = THREE.MathUtils.lerp(this.voltajoeScale, 1.0, Math.min(1, dt * 8));
      this._scaleVec.setScalar(this.voltajoeScale);
      this.voltajoeModel.root.scale.copy(this._scaleVec);
      this.voltajoeModel.root.rotation.y = -0.35 + Math.sin(elapsed * 1.8) * 0.22;
    }

    this.camera.position.lerp(this.camPos, Math.min(1, dt * 5));
    this.camera.lookAt(this.camLook);
  }
}
