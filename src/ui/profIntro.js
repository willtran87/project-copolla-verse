import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import { NPCS } from '../data/trainers.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 160;

const PLAYER_PRESETS = ['JOE', 'JOSEPH', 'JOEY', 'JOJO', 'BIG JOE', 'LIL JOE', 'DR. JOE', 'SIR JOE'];
const RIVAL_PRESETS = ['EVIL JOE', 'DARK JOE', 'RIVAL JOE', 'BRO JOE', 'CHAD JOE', 'MEAN JOE', 'ANTI-JOE', 'BIZ-JOE'];

const INTRO_LINES = [
  'Hello there! Welcome to the world of COPOLLAMONS!',
  'My name is PROF. JOE! People call me the COPOLLAMON PROF!',
  "This world is inhabited by creatures called COPOLLAMONS! Just like this PIKAJOE—every single one wears JOE's serene smile!",
  'For some people, COPOLLAMONS are companions. Others use them for fights. Myself... I study COPOLLAMONS as a profession.',
  'First, what is your name?',
];

const RIVAL_PROMPT_LINE =
  "This is my grandson! He's been your rival since you were a baby! ...Erm, what is his name again?";

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureProfIntroStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-profintro-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-profintro-styles';
  style.textContent = `
    :where(.prof-intro-overlay) {
      position: fixed;
      inset: 0;
      pointer-events: auto;
      z-index: 15;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 20px 24px 24px;
      color: #181818;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
    }
    :where(.prof-red-box) {
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.35);
      border-radius: 4px;
    }
    :where(.prof-intro-header) {
      align-self: flex-start;
      padding: 7px 14px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      letter-spacing: 0.1em;
      color: #181818;
    }
    :where(.prof-mid-row) {
      width: min(960px, 96vw);
      flex: 1;
      display: flex;
      align-items: flex-start;
      justify-content: flex-start;
      padding-top: 14px;
    }
    :where(.prof-name-menu) {
      width: min(310px, 92vw);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    :where(.prof-name-menu-title) {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      line-height: 1.4;
      color: #cc2929;
      padding: 0 4px 8px;
      margin-bottom: 4px;
      border-bottom: 2px solid #181818;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    :where(.prof-name-list) {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    :where(.prof-preset-btn) {
      width: 100%;
      border: 2px solid transparent;
      background: transparent;
      color: #181818;
      border-radius: 3px;
      padding: 6px 10px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11.5px;
      line-height: 1.35;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    :where(.prof-preset-btn.active),
    :where(.prof-preset-btn:hover) {
      background: #ececd8;
      border-color: #181818;
    }
    :where(.prof-preset-btn.is-back) {
      margin-top: 6px;
      border-top: 2px dashed #c4c4b0;
      color: #52525b;
    }
    :where(.prof-preset-btn.is-back.active),
    :where(.prof-preset-btn.is-back:hover) {
      border-top-style: solid;
      color: #181818;
    }
    :where(.prof-cursor) {
      display: inline-block;
      width: 14px;
      color: #cc2929;
      font-weight: 900;
    }
    :where(.prof-name-hint) {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px solid #d4d4c4;
      font-size: 17px;
      color: #52525b;
      text-align: center;
    }
    :where(.prof-dialogue-box) {
      width: min(920px, 96vw);
      min-height: 118px;
      padding: 16px 22px 14px;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
    }
    :where(.prof-dialogue-speaker) {
      position: absolute;
      top: -16px;
      left: 16px;
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: 2px 2px 0 rgba(24, 24, 24, 0.3);
      padding: 3px 12px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10.5px;
      letter-spacing: 0.06em;
    }
    :where(.prof-dialogue-text) {
      margin-top: 6px;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      font-size: clamp(22px, 2.5vw, 27px);
      line-height: 1.28;
      color: #181818;
    }
    :where(.prof-dialogue-footer) {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 10px;
      color: #52525b;
    }
    :where(.prof-dialogue-advance) {
      color: #cc2929;
      animation: profBlink 0.9s steps(2, end) infinite;
    }
    @keyframes profBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.15; }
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
    this.cursorIdx = 0;
    this.playerName = PLAYER_PRESETS[0];
    this.rivalName = RIVAL_PRESETS[0];

    this.profModel = null;
    this.voltajoeModel = null;
    this.voltajoePopped = false;
    this.voltajoeScale = 0.001;
    this._shrinking = false;
    this._shrinkTimer = 0;
    this._pendingResult = null;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 1.55, 4.15);
    this.camLook = new THREE.Vector3(0.15, STAGE_Y + 0.92, 0);
    this._scaleVec = new THREE.Vector3(1, 1, 1);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      // Holding Enter/Space/F must not auto-advance dialogue or auto-pick a name preset.
      if (e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (this.step === 'dialogue' || this.step === 'outro') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._advanceDialogue();
        }
        return;
      }

      if (this.step === 'playerName' || this.step === 'rivalName') {
        const isRival = this.step === 'rivalName';
        const presets = isRival ? RIVAL_PRESETS : PLAYER_PRESETS;
        const total = isRival ? presets.length + 1 : presets.length; // +1 for BACK on rival step

        if (e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'KeyW' || e.code === 'KeyA') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._moveCursor(-1, total);
        } else if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'KeyS' || e.code === 'KeyD') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._moveCursor(1, total);
        } else if (e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (isRival && this.cursorIdx >= presets.length) {
            this._goBackToPlayerName();
          } else {
            this._commitPreset(presets[this.cursorIdx] || presets[0]);
          }
        } else if ((e.code === 'Escape' || e.code === 'Backspace') && isRival) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._goBackToPlayerName();
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  async init() {
    // Pure crisp Pokémon Red paper-white dome & subtle floor / shadow-catcher
    const backdrop = new THREE.Mesh(
      new THREE.SphereGeometry(32, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xf8f8f0, side: THREE.BackSide, fog: false })
    );
    backdrop.position.set(0, STAGE_Y, 0);
    this.group.add(backdrop);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 4.0, 0.25, 36),
      new THREE.MeshBasicMaterial({ color: 0xf8f8f0, fog: false })
    );
    floor.position.set(0, STAGE_Y - 0.125, 0);
    this.group.add(floor);

    const shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(3.6, 36),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.set(0, STAGE_Y + 0.005, 0);
    shadowCatcher.receiveShadow = true;
    this.group.add(shadowCatcher);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.24, 40),
      new THREE.MeshBasicMaterial({ color: 0xd8d8c8, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, STAGE_Y + 0.012, 0);
    this.group.add(ring);

    const keyDir = new THREE.DirectionalLight(0xfff7ed, 1.3);
    keyDir.position.set(2.5, STAGE_Y + 5.5, 4.5);
    keyDir.target.position.set(0, STAGE_Y, 0);
    this.group.add(keyDir, keyDir.target);

    const spot = new THREE.PointLight(0xfff7ed, 2.8, 18);
    spot.position.set(0, STAGE_Y + 4.2, 2.8);
    this.group.add(spot);

    const rim = new THREE.PointLight(0xbae6fd, 1.6, 16);
    rim.position.set(-2.5, STAGE_Y + 2.2, -2.0);
    this.group.add(rim);

    const profUrl = NPCS.prof_copolla?.modelUrl || '/models/npcs/prof_copolla.glb';
    const voltaUrl = SPECIES.voltajoe?.modelUrl || '/models/creatures/voltajoe.glb';

    const [prof, volta] = await Promise.all([
      instantiateModel(profUrl, { targetHeight: 1.62 }),
      instantiateModel(voltaUrl, { targetHeight: SPECIES.voltajoe?.targetHeight || 0.92 }),
    ]);

    prof.root.position.set(0.05, STAGE_Y, 0);
    prof.play('Talk');
    this.group.add(prof.root);
    this.profModel = prof;

    volta.root.position.set(1.15, STAGE_Y, 0.45);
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
    this.cursorIdx = 0;
    this.playerName = PLAYER_PRESETS[0];
    this.rivalName = RIVAL_PRESETS[0];
    this.voltajoePopped = false;
    this.voltajoeScale = 0.001;
    this._shrinking = false;
    this._shrinkTimer = 0;
    this._pendingResult = null;
    this.el.style.transition = '';
    this.el.style.opacity = '';
    if (this.profModel) {
      this.profModel.root.position.set(0.05, STAGE_Y, 0);
      this.profModel.root.scale.setScalar(1);
    }
    if (this.voltajoeModel) {
      this.voltajoeModel.root.visible = false;
      this.voltajoeModel.root.position.set(1.15, STAGE_Y, 0.45);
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
    this._shrinking = false;
    this._shrinkTimer = 0;
    this._pendingResult = null;
    this.el.style.transition = '';
    this.el.style.opacity = '';
    if (this.profModel) {
      this.profModel.root.position.set(0.05, STAGE_Y, 0);
      this.profModel.root.scale.setScalar(1);
    }
    if (this.voltajoeModel) {
      this.voltajoeModel.root.position.set(1.15, STAGE_Y, 0.45);
      this.voltajoeModel.root.scale.setScalar(this.voltajoePopped ? 1 : 0.001);
    }
    this.group.visible = false;
    this.el.classList.add('hidden');
  }

  _popPikajoe() {
    if (this.voltajoePopped) return;
    this.voltajoePopped = true;
    this.voltajoeScale = 0.05;
    if (this.voltajoeModel) {
      this.voltajoeModel.root.visible = true;
      this.voltajoeModel.play('Attack');
    }
    audio.playCreatureCry?.('voltajoe');
  }

  _moveCursor(delta, total) {
    if (!total) return;
    this.cursorIdx = (this.cursorIdx + delta + total) % total;
    audio.playSelect?.();
    this._syncCursor();
  }

  _syncCursor() {
    this.el.querySelectorAll('.prof-preset-btn').forEach((btn) => {
      const idx = Number(btn.dataset.idx);
      const active = idx === this.cursorIdx;
      btn.classList.toggle('active', active);
      const c = btn.querySelector('.prof-cursor');
      if (c) c.textContent = active ? '▶' : ' ';
    });
  }

  _goBackToPlayerName() {
    audio.playSelect?.();
    this.step = 'playerName';
    const existingIdx = PLAYER_PRESETS.indexOf(this.playerName);
    this.cursorIdx = existingIdx >= 0 ? existingIdx : 0;
    this._render();
  }

  _commitPreset(chosenName) {
    if (this.step === 'playerName') {
      this.playerName = chosenName || PLAYER_PRESETS[0];
      this.step = 'rivalName';
      const existingIdx = RIVAL_PRESETS.indexOf(this.rivalName);
      this.cursorIdx = existingIdx >= 0 ? existingIdx : 0;
      audio.playSelect?.();
      this._render();
    } else if (this.step === 'rivalName') {
      this.rivalName = chosenName || RIVAL_PRESETS[0];
      this.step = 'outro';
      audio.playCatchSuccess?.() ?? audio.playSelect?.();
      this._render();
    }
  }

  _advanceDialogue() {
    audio.playDialog?.() ?? audio.playSelect?.();
    if (this.step === 'dialogue') {
      if (this.lineIdx < INTRO_LINES.length - 1) {
        this.lineIdx += 1;
        if (this.lineIdx === 2) {
          this._popPikajoe();
        }
        this._render();
      } else {
        this.step = 'playerName';
        const existingIdx = PLAYER_PRESETS.indexOf(this.playerName);
        this.cursorIdx = existingIdx >= 0 ? existingIdx : 0;
        this._render();
      }
    } else if (this.step === 'outro') {
      if (this._shrinking) return;
      this._pendingResult = {
        playerName: this.playerName || PLAYER_PRESETS[0],
        rivalName: this.rivalName || RIVAL_PRESETS[0],
      };
      this.step = 'shrinking';
      this._shrinking = true;
      this._shrinkTimer = 0;
      audio.fadeOutMusic?.(0.9);
      audio.playWarp?.() ?? audio.playSelect?.();
      this.el.style.transition = 'opacity 0.45s ease';
      this.el.style.opacity = '0';
    }
  }

  _render() {
    if (!this.isOpen) return;

    const headerHtml = `
      <div class="prof-red-box prof-intro-header">PROF. JOE'S LAB</div>
    `;

    if (this.step === 'dialogue' || this.step === 'outro') {
      const text =
        this.step === 'outro'
          ? `Right! So your name is ${escapeHtml(this.playerName)}! And your rival is ${escapeHtml(this.rivalName)}! ${escapeHtml(this.playerName)}! Your very own JOE-VERSE legend is about to unfold! A world of dreams and adventures with COPOLLAMONS awaits! Let's go!`
          : INTRO_LINES[this.lineIdx];
      const progress = this.step === 'outro' ? 'READY' : `${this.lineIdx + 1}/${INTRO_LINES.length}`;

      this.el.innerHTML = `
        ${headerHtml}
        <div></div>
        <div class="prof-red-box prof-dialogue-box" id="prof-dialogue-box" role="button" tabindex="0">
          <div class="prof-dialogue-speaker">PROF. JOE</div>
          <div class="prof-dialogue-text">${escapeHtml(text)}</div>
          <div class="prof-dialogue-footer">
            <span>${progress}</span>
            <span class="prof-dialogue-advance">SPACE / ENTER / F ▼</span>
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
    const menuTitle = isPlayer ? 'YOUR NAME?' : "RIVAL'S NAME?";
    const promptLine = isPlayer ? 'First, what is your name?' : RIVAL_PROMPT_LINE;

    this.el.innerHTML = `
      ${headerHtml}
      <div class="prof-mid-row">
        <div class="prof-red-box prof-name-menu" role="menu" aria-label="${escapeHtml(menuTitle)}">
          <div class="prof-name-menu-title">
            <span>${menuTitle}</span>
            <span style="color:#52525b;font-size:9px">JOE EDITION</span>
          </div>
          <div class="prof-name-list">
            ${presets
              .map((p, idx) => {
                const active = idx === this.cursorIdx;
                return `
                  <button
                    type="button"
                    class="prof-preset-btn ${active ? 'active' : ''}"
                    data-preset="${escapeHtml(p)}"
                    data-idx="${idx}"
                  >
                    <span class="prof-cursor">${active ? '▶' : ' '}</span>
                    <span>${escapeHtml(p)}</span>
                  </button>
                `;
              })
              .join('')}
            ${
              !isPlayer
                ? `
                  <button
                    type="button"
                    class="prof-preset-btn is-back ${this.cursorIdx === presets.length ? 'active' : ''}"
                    id="btn-prof-back"
                    data-idx="${presets.length}"
                  >
                    <span class="prof-cursor">${this.cursorIdx === presets.length ? '▶' : ' '}</span>
                    <span>BACK</span>
                  </button>
                `
                : ''
            }
          </div>
          <div class="prof-name-hint">UP/DOWN + ENTER/F OR CLICK</div>
        </div>
      </div>
      <div class="prof-red-box prof-dialogue-box" style="cursor:default">
        <div class="prof-dialogue-speaker">PROF. JOE</div>
        <div class="prof-dialogue-text">${escapeHtml(promptLine)}</div>
        <div class="prof-dialogue-footer">
          <span>${isPlayer ? 'SELECT TRAINER NAME' : `TRAINER: ${escapeHtml(this.playerName)}`}</span>
          <span>CHOOSE A JOE</span>
        </div>
      </div>
    `;

    this.el.querySelectorAll('[data-preset]').forEach((btn) => {
      const idx = Number(btn.dataset.idx);
      const preset = btn.dataset.preset;
      btn.addEventListener('mouseenter', () => {
        if (Number.isFinite(idx) && idx !== this.cursorIdx) {
          this.cursorIdx = idx;
          this._syncCursor();
        }
      });
      btn.addEventListener('click', () => {
        this.cursorIdx = idx;
        this._commitPreset(preset);
      });
    });

    const backBtn = this.el.querySelector('#btn-prof-back');
    if (backBtn) {
      backBtn.addEventListener('mouseenter', () => {
        this.cursorIdx = presets.length;
        this._syncCursor();
      });
      backBtn.addEventListener('click', () => this._goBackToPlayerName());
    }
  }

  update(dt, elapsed) {
    if (!this.isOpen) return;
    if (this._shrinking) {
      const stepDt = Math.min(Math.max(0, dt || 0), 0.05);
      this._shrinkTimer += stepDt;
      const p = Math.min(1, this._shrinkTimer / 1.2);
      const ease = p * p;
      const s = Math.max(0.02, 1 - ease * 0.98);
      if (this.profModel) {
        this.profModel.root.scale.setScalar(s);
        this.profModel.root.position.y = STAGE_Y - ease * 0.35;
        this.profModel.update(stepDt);
      }
      if (this.voltajoeModel && this.voltajoePopped) {
        this.voltajoeModel.root.scale.setScalar(s);
        this.voltajoeModel.root.position.y = STAGE_Y - ease * 0.35;
        this.voltajoeModel.update(stepDt);
      }
      this.camera.position.z = THREE.MathUtils.lerp(this.camPos.z, 2.35, ease);
      this.camera.lookAt(this.camLook);
      if (this._shrinkTimer >= 1.2) {
        const res = this._pendingResult;
        this.hide();
        this.handlers.onComplete?.(res);
      }
      return;
    }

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
