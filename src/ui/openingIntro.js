import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { BADGE_LIST } from '../data/trainers.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';

const GB_FPS = 59.7275;
const gbFrames = (n) => n / GB_FPS;

const STAGE_Y = 120;
const CORE_TITLE_IDS = new Set(['pyrojoe', 'aquajoe', 'bulbajoe', 'voltajoe']);
export const TITLE_MON_SPECS = [
  { id: 'pyrojoe', height: 1.12 },       // STARTER1: Charmander (ALWAYS shown first!)
  { id: 'aquajoe', height: 1.02 },       // STARTER2: Squirtle
  { id: 'bulbajoe', height: 0.96 },      // STARTER3: Bulbasaur
  { id: 'weedlejoe', height: 0.78 },     // Weedle
  { id: 'nidoranjoe', height: 0.86 },    // Nidoran♂
  { id: 'scytherjoe', height: 1.38 },    // Scyther
  { id: 'voltajoe', height: 0.94 },      // Pikachu
  { id: 'clefairyjoe', height: 0.92 },   // Clefairy
  { id: 'rhydonjoe', height: 1.42 },     // Rhydon
  { id: 'abrajoe', height: 0.98 },       // Abra
  { id: 'gastlyjoe', height: 1.08 },     // Gastly
  { id: 'dittojoe', height: 0.76 },      // Ditto
  { id: 'pidgeottojoe', height: 1.18 },  // Pidgeotto
  { id: 'onixjoe', height: 1.50 },       // Onix
  { id: 'ponytajoe', height: 1.18 },     // Ponyta
  { id: 'magikarpjoe', height: 0.96 },   // Magikarp
];
const STINGER_DURATION = gbFrames(20 + 36 + 30 + 144 + 40); // ~4.52s (splash.asm + PlayShootingStar)
const CLASH_DURATION = gbFrames(561); // ~9.39s (intro.asm PlayIntroScene + GBFadeOutToWhite)
const SHOWCASE_HOLD_DURATION = gbFrames(200); // ~3.35s (title.asm)
const SLIDE_OUT_DURATION = gbFrames(18); // ~0.30s (title2.asm TitleScroll_Out)
const SLIDE_IN_DURATION = gbFrames(17); // ~0.28s (title2.asm TitleScroll_In)

let _meadowSkyTexture = null;

function createMeadowSkyTexture() {
  if (_meadowSkyTexture) return _meadowSkyTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#4ea3f5');
  grad.addColorStop(0.42, '#9cd6ff');
  grad.addColorStop(0.68, '#dff4ff');
  grad.addColorStop(1.0, '#f4fbff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft retro cloud bands along the sky
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (const [cx, cy, rx, ry] of [
    [42, 48, 28, 8],
    [118, 42, 34, 9],
    [205, 52, 30, 8],
    [82, 62, 22, 6],
    [168, 60, 26, 7],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _meadowSkyTexture = tex;
  return tex;
}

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
    .opening-overlay {
      position: fixed;
      inset: 0;
      pointer-events: auto;
      z-index: 30;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 0;
      color: #181818;
      background: transparent;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      overflow: hidden;
    }

    .opening-overlay.phase-stinger,
    .opening-overlay.phase-menu {
      background: #f8f8f0;
    }

    .opening-overlay.phase-title {
      padding: 20px 24px 22px;
    }

    .opening-overlay.phase-menu {
      align-items: flex-start;
      justify-content: flex-start;
      padding: 28px 32px;
      gap: 18px;
    }

    /* Classic Game Boy double-bordered paper-white box */
    .pkred-box {
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 2px;
    }

    /* Phase 1: Shooting Star Stinger */
    .pkred-stinger-stage {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: #f8f8f0;
    }

    .pkred-shooting-star {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 92px;
      height: 92px;
      margin-top: -120px;
      margin-left: -16px;
      pointer-events: none;
      opacity: 0;
      animation: pkredStarSweep 0.603s linear 0.335s forwards;
    }

    @keyframes pkredStarSweep {
      0% {
        opacity: 0;
        transform: translate(240px, -200px) scale(0.9);
      }
      8% {
        opacity: 1;
      }
      90% {
        opacity: 1;
        transform: translate(-18px, -12px) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-42px, 6px) scale(0.5);
      }
    }

    .pkred-star-burst {
      position: relative;
      width: 220px;
      height: 76px;
      margin-bottom: 6px;
      pointer-events: none;
    }

    .pkred-twinkle {
      position: absolute;
      top: 0;
      width: 16px;
      height: 16px;
      opacity: 0;
      animation: pkredTwinkleFall 1.68s steps(16, end) var(--delay, 1.44s) forwards;
    }

    .pkred-twinkle svg {
      display: block;
      width: 100%;
      height: 100%;
      animation: pkredTwinkleFlash 0.10s steps(2, end) infinite;
    }

    @keyframes pkredTwinkleFall {
      0% {
        opacity: 0;
        transform: translate(0, -18px) scale(0.6);
      }
      12% {
        opacity: 1;
        transform: translate(var(--dx, 0px), 8px) scale(1);
      }
      84% {
        opacity: 1;
        transform: translate(calc(var(--dx, 0px) * 1.4), 54px) scale(0.92);
      }
      100% {
        opacity: 0;
        transform: translate(calc(var(--dx, 0px) * 1.5), 68px) scale(0.5);
      }
    }

    @keyframes pkredTwinkleFlash {
      0% { opacity: 1; }
      50% { opacity: 0.3; }
    }

    .pkred-stinger-brand {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      opacity: 0;
      animation:
        pkredBrandAppear 0.14s steps(2, end) 0.94s forwards,
        pkredLogoFlash 0.167s steps(2, end) 0.94s 3;
    }

    @keyframes pkredBrandAppear {
      0% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 1; transform: translateY(0); }
    }

    @keyframes pkredLogoFlash {
      0%, 49% { filter: invert(0); }
      50%, 100% { filter: invert(0.85); }
    }

    .pkred-gb-badge {
      width: 56px;
      height: 56px;
      image-rendering: pixelated;
    }

    .pkred-gamejoe-title {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(20px, 3.6vw, 34px);
      line-height: 1.2;
      letter-spacing: 0.14em;
      color: #181818;
      text-align: center;
    }

    .pkred-gamejoe-sub {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.2vw, 11px);
      letter-spacing: 0.22em;
      color: #52525b;
      text-align: center;
    }

    .pkred-stinger-skip {
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.12em;
      color: #71717a;
      white-space: nowrap;
    }

    .pkred-flash-veil {
      position: fixed;
      inset: 0;
      background: #ffffff;
      pointer-events: none;
      opacity: 0;
      z-index: 40;
    }

    /* Phase 2: FireRed Cinema Letterboxed Meadow Duel */
    .pkred-clash-shell {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      pointer-events: auto;
    }

    .pkred-letterbox-bar {
      width: 100%;
      height: 14vh;
      background: #101010;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      z-index: 2;
    }

    .pkred-clash-band {
      position: relative;
      flex: 1;
      width: 100%;
      pointer-events: none;
      overflow: hidden;
    }

    .pkred-clash-skip {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.14em;
      color: #a1a1aa;
    }

    .pkred-speed-lines {
      position: absolute;
      inset: -35%;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.08s linear;
      background: repeating-conic-gradient(
        from 0deg,
        rgba(255, 255, 255, 0.55) 0deg 2deg,
        transparent 2deg 11deg
      );
      -webkit-mask-image: radial-gradient(circle, transparent 28%, rgba(0, 0, 0, 0.9) 76%);
      mask-image: radial-gradient(circle, transparent 28%, rgba(0, 0, 0, 0.9) 76%);
      z-index: 1;
    }

    .pkred-speed-lines.active {
      opacity: 0.36;
      animation: pkredSpeedSpin 0.42s linear infinite;
    }

    @keyframes pkredSpeedSpin {
      0% { transform: rotate(0deg) scale(1); }
      50% { transform: rotate(6deg) scale(1.03); }
      100% { transform: rotate(12deg) scale(1); }
    }

    /* Phase 3: Exact Pokémon Red Title Screen */
    .pkred-title-header {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-top: 2px;
      pointer-events: none;
    }

    .pkred-logo-row {
      display: inline-flex;
      align-items: flex-start;
      gap: 4px;
    }

    .pkred-logo-word {
      margin: 0;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(24px, 4.9vw, 56px);
      line-height: 1.04;
      letter-spacing: 0.06em;
      white-space: nowrap;
      color: #facc15;
      -webkit-text-stroke: 3px #1d4ed8;
      paint-order: stroke fill;
      text-shadow:
        -3px -3px 0 #1d4ed8,
         3px -3px 0 #1d4ed8,
        -3px  3px 0 #1d4ed8,
         3px  3px 0 #1d4ed8,
         0px -3px 0 #1d4ed8,
         0px  3px 0 #1d4ed8,
        -3px  0px 0 #1d4ed8,
         3px  0px 0 #1d4ed8,
         6px  6px 0 #1e3a8a;
    }

    .pkred-logo-tm {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.1vw, 12px);
      color: #1d4ed8;
      margin-top: 4px;
      letter-spacing: 0.02em;
    }

    .pkred-version-stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
    }

    .pkred-version-banner {
      display: inline-block;
      padding: 6px 20px;
      background: #181818;
      color: #f8f8f0;
      border: 3px solid #181818;
      box-shadow: 4px 4px 0 #cc2929;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(12px, 1.75vw, 18px);
      letter-spacing: 0.14em;
    }

    .pkred-version-banner span {
      color: #ff4b4b;
    }

    .pkred-title-footer {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-bottom: 2px;
    }

    .opening-overlay .pkred-press-start {
      appearance: none;
      background: transparent;
      border: 2px solid transparent;
      border-radius: 2px;
      padding: 6px 14px;
      color: #181818;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(12px, 1.6vw, 15px);
      letter-spacing: 0.14em;
      cursor: pointer;
      animation: pkredStartBlink 1.05s steps(2, end) infinite;
    }

    .opening-overlay .pkred-press-start:hover {
      background: #ececd8;
      border-color: #181818;
      animation: none;
      opacity: 1;
    }

    @keyframes pkredStartBlink {
      0%, 55% { opacity: 1; }
      56%, 100% { opacity: 0.12; }
    }

    .pkred-copyright {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.15vw, 11px);
      letter-spacing: 0.12em;
      color: #181818;
      text-align: center;
    }

    /* Phase 4: Classic Pokémon Red Top-Left Main Menu */
    .pkred-menu-layout {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      width: min(420px, 92vw);
    }

    .pkred-menu-box {
      width: min(340px, 90vw);
      padding: 16px 16px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      border-top: 5px solid #cc2929;
      box-shadow: 0 16px 36px rgba(10, 12, 20, 0.25), inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 5px;
    }

    .opening-overlay .opening-menu-btn {
      width: 100%;
      border: 2px solid transparent;
      border-left: 4px solid transparent;
      background: transparent;
      color: #181818;
      border-radius: 3px;
      padding: 9px 10px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 13px;
      line-height: 1.4;
      letter-spacing: 0.06em;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
      transition: transform 0.08s ease, background 0.1s ease, border-color 0.1s ease;
    }

    .opening-overlay .opening-menu-btn.is-focused,
    .opening-overlay .opening-menu-btn:hover {
      background: #ececd8;
      border-color: #181818;
      border-left-color: #cc2929;
      transform: translateX(2px);
    }

    .opening-overlay .opening-cursor {
      display: inline-block;
      width: 16px;
      color: #cc2929;
      font-weight: 900;
      flex-shrink: 0;
    }

    .pkred-save-box {
      width: min(360px, 90vw);
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 12px 28px rgba(10, 12, 20, 0.16), inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 5px;
    }

    .pkred-save-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      line-height: 1.4;
      color: #181818;
    }

    .pkred-save-key {
      color: #52525b;
    }

    .pkred-save-val {
      color: #181818;
      text-align: right;
    }

    .pkred-menu-hint {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.08em;
      color: #71717a;
      padding-left: 4px;
    }
  `;
  document.head.appendChild(style);
}

function buildPixelStarSvg(fill = '#181818', accent = '#facc15') {
  return `
    <svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="14" fill="${fill}"/>
      <rect x="1" y="7" width="14" height="2" fill="${fill}"/>
      <rect x="5" y="5" width="6" height="6" fill="${accent}"/>
      <rect x="7" y="3" width="2" height="10" fill="${accent}"/>
      <rect x="3" y="7" width="10" height="2" fill="${accent}"/>
    </svg>
  `;
}

function buildShootingStarSvg() {
  return `
    <svg viewBox="0 0 48 48" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Diagonal trail upper-right to lower-left -->
      <rect x="38" y="4" width="4" height="4" fill="#d4d4c8"/>
      <rect x="34" y="8" width="4" height="4" fill="#a1a1aa"/>
      <rect x="30" y="12" width="4" height="4" fill="#71717a"/>
      <rect x="26" y="16" width="4" height="4" fill="#52525b"/>
      <rect x="22" y="20" width="4" height="4" fill="#181818"/>
      <rect x="32" y="6" width="3" height="3" fill="#eab308"/>
      <rect x="25" y="13" width="3" height="3" fill="#facc15"/>
      <!-- Star head -->
      <rect x="14" y="20" width="4" height="16" fill="#181818"/>
      <rect x="8" y="26" width="16" height="4" fill="#181818"/>
      <rect x="12" y="24" width="8" height="8" fill="#facc15"/>
      <rect x="14" y="22" width="4" height="12" fill="#facc15"/>
      <rect x="10" y="26" width="12" height="4" fill="#facc15"/>
    </svg>
  `;
}

function buildGameBoyBadgeSvg() {
  return `
    <svg class="pkred-gb-badge" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Outer dark ink pixel Game Boy shell -->
      <rect x="5" y="2" width="14" height="20" fill="#181818"/>
      <rect x="6" y="3" width="12" height="18" fill="#e4e4d4"/>
      <!-- Screen bezel -->
      <rect x="7" y="4" width="10" height="8" fill="#181818"/>
      <rect x="8" y="5" width="8" height="6" fill="#9bbc0f"/>
      <!-- Tiny pixel star inside Game Boy screen -->
      <rect x="11" y="6" width="2" height="4" fill="#0f380f"/>
      <rect x="10" y="7" width="4" height="2" fill="#0f380f"/>
      <!-- D-pad -->
      <rect x="8" y="14" width="2" height="4" fill="#181818"/>
      <rect x="7" y="15" width="4" height="2" fill="#181818"/>
      <!-- A/B buttons -->
      <rect x="14" y="15" width="2" height="2" fill="#cc2929"/>
      <rect x="16" y="13" width="2" height="2" fill="#cc2929"/>
      <!-- Start/Select -->
      <rect x="10" y="19" width="2" height="1" fill="#52525b"/>
      <rect x="13" y="19" width="2" height="1" fill="#52525b"/>
    </svg>
  `;
}

const freezeStaticMesh = (obj) => {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
};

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

    this.whiteDome = null;
    this.clashEnvGroup = null;
    this.grassTufts = [];

    this.trainer = null;
    this.spectrajoe = null;
    this.nidojoe = null;
    this.showcaseModels = [];
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;
    this.showcaseSlidePhase = 'hold'; // 'hold' | 'slideOut' | 'slideIn'
    this.showcaseSlideTime = 0;

    // Intro choreography one-shot cue flags
    this._stingerChimeFired = false;
    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._hop3Fired = false;
    this._hop4Fired = false;
    this._raiseCueFired = false;
    this._slashCrashFired = false;
    this._evadeHopFired = false;
    this._stepBackFired = false;
    this._smirkCloseUpFired = false;
    this._feintHop1Fired = false;
    this._feintHop2Fired = false;
    this._crouchCoilFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = 0;
    this._titleCrashFired = false;
    this._titleWhooshFired = false;
    this._titleMusicStarted = false;
    this._titleExitPending = false;
    this._titleExitTimer = 0;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 0.85, 5.4);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.85, 0);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
      // Holding Enter/Space/F must not skip through the intro, title and menu in one press.
      if (e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (this.phase === 'stinger' || this.phase === 'clash') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
          e.preventDefault();
          e.stopImmediatePropagation();
          audio.unlock?.();
          this._setPhase('title');
        }
        return;
      }

      if (this.phase === 'title') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
          e.preventDefault();
          e.stopImmediatePropagation();
          audio.unlock?.();
          this._triggerTitleStart();
        }
        return;
      }

      if (this.phase === 'menu' && this._menuItems.length > 0) {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._moveMenuCursor(-1);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._moveMenuCursor(1);
        } else if (e.code === 'Enter' || e.code === 'KeyF' || e.code === 'Space') {
          e.preventDefault();
          e.stopImmediatePropagation();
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
        this._triggerTitleStart();
      }
    });
  }

  async init() {
    // Pure crisp Game Boy / Pokémon Red paper-white sky dome for stinger, title & menu
    this.whiteDome = new THREE.Mesh(
      new THREE.SphereGeometry(42, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0xf8f8f0,
        side: THREE.BackSide,
        fog: false,
        toneMapped: false,
      })
    );
    this.whiteDome.position.set(0, STAGE_Y, 0);
    freezeStaticMesh(this.whiteDome);
    this.group.add(this.whiteDome);

    // Shadow-catcher floor plane directly over the paper-white backdrop
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.ShadowMaterial({ color: 0x181818, opacity: 0.14, transparent: true })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.set(0, STAGE_Y, 0);
    shadowFloor.receiveShadow = true;
    freezeStaticMesh(shadowFloor);
    this.group.add(shadowFloor);

    // Dedicated FireRed 3D sunlit meadow environment shown exclusively during 'clash'
    this.clashEnvGroup = new THREE.Group();
    this.clashEnvGroup.name = 'ClashMeadowEnv';
    this.clashEnvGroup.visible = false;
    this.group.add(this.clashEnvGroup);

    const meadowSky = new THREE.Mesh(
      new THREE.SphereGeometry(42, 24, 16),
      new THREE.MeshBasicMaterial({
        map: createMeadowSkyTexture(),
        side: THREE.BackSide,
        fog: false,
        toneMapped: false,
      })
    );
    meadowSky.position.set(0, STAGE_Y, 0);
    freezeStaticMesh(meadowSky);
    this.clashEnvGroup.add(meadowSky);

    const meadowFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 0.4, 36),
      new THREE.MeshLambertMaterial({ color: 0x58b848 })
    );
    meadowFloor.position.set(0, STAGE_Y - 0.2, 0);
    meadowFloor.receiveShadow = true;
    freezeStaticMesh(meadowFloor);
    this.clashEnvGroup.add(meadowFloor);

    const grassRing = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.04, 36),
      new THREE.MeshLambertMaterial({ color: 0x8fd16a })
    );
    grassRing.position.set(0, STAGE_Y - 0.01, 0);
    grassRing.receiveShadow = true;
    freezeStaticMesh(grassRing);
    this.clashEnvGroup.add(grassRing);

    const dirtClearing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.75, 0.05, 32),
      new THREE.MeshLambertMaterial({ color: 0xcfc295 })
    );
    dirtClearing.position.set(0, STAGE_Y - 0.005, 0);
    dirtClearing.receiveShadow = true;
    freezeStaticMesh(dirtClearing);
    this.clashEnvGroup.add(dirtClearing);

    // Clean neutral-warm directional + hemisphere lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8eed8, 0.78);
    hemiLight.position.set(0, STAGE_Y + 10, 0);
    this.group.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffaf0, 1.12);
    dirLight.position.set(2.8, STAGE_Y + 6.5, 5.4);
    dirLight.target.position.set(0, STAGE_Y + 0.6, 0);
    this.group.add(dirLight, dirLight.target);

    const rimLight = new THREE.DirectionalLight(0xfef9ec, 0.44);
    rimLight.position.set(-3.0, STAGE_Y + 3.0, -3.5);
    rimLight.target.position.set(0, STAGE_Y + 0.6, 0);
    this.group.add(rimLight, rimLight.target);

    const spectraUrl = SPECIES.spectrajoe?.modelUrl || '/models/creatures/spectrajoe.glb';
    const nidoUrl = SPECIES.nidojoe?.modelUrl || '/models/creatures/nidojoe.glb';

    const grassCoords = [
      // Foreground framing tufts (kept out of central camera lane)
      [-3.5, 2.15],
      [-2.7, 2.45],
      [-2.05, 2.25],
      [2.05, 2.25],
      [2.75, 2.45],
      [3.55, 2.15],
      // Mid-back clearing border tufts
      [-4.2, -2.9],
      [-2.6, -3.5],
      [-0.9, -4.1],
      [0.9, -4.1],
      [2.6, -3.5],
      [4.2, -2.9],
    ];

    const treeCoords = [
      [-9.5, -10.5],
      [-6.0, -12.0],
      [-2.4, -12.8],
      [2.4, -12.8],
      [6.0, -12.0],
      [9.5, -10.5],
    ];

    const coreTitleSpecs = TITLE_MON_SPECS.filter((spec) => CORE_TITLE_IDS.has(spec.id));

    const [trainerInst, spectra, nido, coreShowcase, grassList, treeList] = await Promise.all([
      instantiateModel('/models/trainer.glb', { targetHeight: 1.58 }),
      instantiateModel(spectraUrl, { targetHeight: (SPECIES.spectrajoe?.targetHeight || 1.12) * 1.28 }),
      instantiateModel(nidoUrl, { targetHeight: (SPECIES.nidojoe?.targetHeight || 1.05) * 1.24 }),
      Promise.all(
        coreTitleSpecs.map((spec) =>
          instantiateModel(SPECIES[spec.id]?.modelUrl || `/models/creatures/${spec.id}.glb`, {
            targetHeight: (SPECIES[spec.id]?.targetHeight || spec.height) * 1.15,
          })
        )
      ),
      Promise.all(
        grassCoords.map(() =>
          instantiateModel('/models/props/tall_grass.glb', { targetHeight: 0.78, fallbackColor: 0x22c55e })
        )
      ),
      Promise.all(
        treeCoords.map(() =>
          instantiateModel('/models/props/tree_oak.glb', { targetHeight: 4.3, fallbackColor: 0x15803d })
        )
      ),
    ]);

    this.grassTufts = grassCoords.map(([gx, gz], i) => {
      const tuft = grassList[i];
      tuft.root.position.set(gx, STAGE_Y - 0.02, gz);
      tuft.root.rotation.y = (i * 0.9) % (Math.PI * 2);
      this.clashEnvGroup.add(tuft.root);
      return { root: tuft.root, phase: i * 0.75 };
    });

    treeCoords.forEach(([tx, tz], i) => {
      const tree = treeList[i];
      tree.root.position.set(tx, STAGE_Y - 0.04, tz);
      tree.root.rotation.y = i * 1.1;
      tree.root.traverse(freezeStaticMesh);
      this.clashEnvGroup.add(tree.root);
    });

    trainerInst.root.position.set(1.05, STAGE_Y, 0.2);
    trainerInst.root.rotation.y = -0.28;
    trainerInst.root.visible = false;
    trainerInst.play('Idle');
    this.group.add(trainerInst.root);
    this.trainer = trainerInst;

    spectra.root.visible = false;
    nido.root.visible = false;
    this.group.add(spectra.root, nido.root);
    this.spectrajoe = spectra;
    this.nidojoe = nido;

    const coreMap = new Map(coreTitleSpecs.map((spec, i) => [spec.id, coreShowcase[i]]));
    this.showcaseModels = TITLE_MON_SPECS.map((spec) => {
      const inst = coreMap.get(spec.id);
      if (!inst) return null;
      inst.root.position.set(-1.05, STAGE_Y, 0.2);
      inst.root.rotation.y = 0.35;
      inst.root.visible = false;
      inst.play('Idle');
      this.group.add(inst.root);
      return { id: spec.id, inst };
    });

    // Load the remaining 12 canonical Red TitleMons asynchronously without blocking boot
    this._loadExtraTitleMons();
  }

  _loadExtraTitleMons() {
    const tasks = TITLE_MON_SPECS.map((spec, idx) => {
      if (CORE_TITLE_IDS.has(spec.id)) return Promise.resolve();
      return instantiateModel(`/models/creatures/${spec.id}.glb`, {
        targetHeight: spec.height * 1.15,
      }).then((inst) => {
        if (!inst?.root) return;
        inst.root.position.set(-1.05, STAGE_Y, 0.2);
        inst.root.rotation.y = 0.35;
        inst.root.visible = false;
        inst.play('Idle');
        this.group.add(inst.root);
        this.showcaseModels[idx] = { id: spec.id, inst };
      });
    });
    return Promise.allSettled(tasks);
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
    this.showcaseSlidePhase = 'hold';
    this.showcaseSlideTime = 0;
    this.menuIdx = 0;
    this._setPhase('stinger');
  }

  hide() {
    this.isOpen = false;
    this.group.visible = false;
    this.el.classList.add('hidden');
    this.vfx?.clear?.();
  }

  _applyCamera() {
    const aspect = Math.max(0.45, this.camera.aspect || 1.6);
    const pullBack = Math.max(1, 1.38 / aspect);
    if (pullBack > 1) {
      this.camera.position.copy(this.camPos).sub(this.camLook).multiplyScalar(pullBack).add(this.camLook);
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
  }

  _hideAllModels() {
    if (this.trainer) this.trainer.root.visible = false;
    if (this.spectrajoe) {
      this.spectrajoe.root.visible = false;
      this.spectrajoe.root.scale.set(1, 1, 1);
      this.spectrajoe.root.rotation.x = 0;
    }
    if (this.nidojoe) {
      this.nidojoe.root.visible = false;
      this.nidojoe.root.scale.set(1, 1, 1);
      this.nidojoe.root.rotation.x = 0;
    }
    this.showcaseModels.forEach((m) => {
      if (!m?.inst) return;
      m.inst.root.visible = false;
      m.inst.root.scale.set(1, 1, 1);
    });
  }

  _setPhase(nextPhase) {
    const prevPhase = this.phase;
    this.phase = nextPhase;
    this.phaseTime = 0;

    this._stingerChimeFired = false;
    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._hop3Fired = false;
    this._hop4Fired = false;
    this._raiseCueFired = false;
    this._slashCrashFired = false;
    this._evadeHopFired = false;
    this._stepBackFired = false;
    this._smirkCloseUpFired = false;
    this._feintHop1Fired = false;
    this._feintHop2Fired = false;
    this._crouchCoilFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = prevPhase === 'clash' && nextPhase === 'title' ? 0.2 : 0;
    this._titleCrashFired = false;
    this._titleWhooshFired = false;
    this._titleMusicStarted = false;
    this._titleExitPending = false;
    this._titleExitTimer = 0;

    this._hideAllModels();
    this.vfx?.clear?.();

    if (this.whiteDome) this.whiteDome.visible = nextPhase !== 'clash';
    if (this.clashEnvGroup) this.clashEnvGroup.visible = nextPhase === 'clash';

    this.el.className = `opening-overlay phase-${nextPhase}`;

    if (nextPhase === 'stinger') {
      audio.playMusic?.('none');
      this.camPos.set(0, STAGE_Y + 0.85, 5.4);
      this.camLook.set(0, STAGE_Y + 0.85, 0);
      this._applyCamera();
    } else if (nextPhase === 'clash') {
      audio.playMusic?.('intro');
      if (this.spectrajoe) {
        this.spectrajoe.root.visible = true;
        this.spectrajoe.root.position.set(-3.2, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
        this.spectrajoe.play('Idle');
      }
      if (this.nidojoe) {
        this.nidojoe.root.visible = true;
        this.nidojoe.root.position.set(3.2, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
        this.nidojoe.play('Idle');
      }
      this.camPos.set(-0.55, STAGE_Y + 0.62, 4.75);
      this.camLook.set(0, STAGE_Y + 0.72, 0);
      this._applyCamera();
    } else if (nextPhase === 'title') {
      audio.playMusic?.('none');
      this.showcaseIdx = 0;
      this.showcaseTimer = 0;
      this.showcaseSlidePhase = 'hold';
      this.showcaseSlideTime = 0;

      if (this.trainer) {
        this.trainer.root.visible = true;
        this.trainer.root.position.set(1.05, STAGE_Y, 0.2);
        this.trainer.root.rotation.y = -0.28;
        this.trainer.play('Idle');
      }
      this.showcaseModels.forEach((m, i) => {
        if (!m?.inst) return;
        const active = i === this.showcaseIdx;
        m.inst.root.visible = active;
        if (active) {
          m.inst.root.position.set(-1.05, STAGE_Y, 0.2);
          m.inst.root.rotation.y = 0.35;
          m.inst.play('Idle');
        }
      });

      this.camPos.set(0, STAGE_Y + 1.05, 5.4);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this._applyCamera();
    } else if (nextPhase === 'menu') {
      this.menuIdx = 0;
      audio.playMusic?.('title');
      audio.playMenuOpen?.() ?? audio.playSelect?.();
      this.camPos.set(0, STAGE_Y + 1.05, 5.4);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this._applyCamera();
    }

    this._render();
  }

  _triggerTitleStart() {
    if (this.phase !== 'title') return;
    if (this._titleExitPending) {
      this._setPhase('menu');
      return;
    }
    this._titleExitPending = true;
    this._titleExitTimer = 0.36;
    audio.playMusic?.('title');
    const activeId = this.showcaseModels[this.showcaseIdx]?.id || 'pyrojoe';
    audio.playCreatureCry?.(activeId);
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
      const twinkles = [
        { left: '14%', delay: '1.44s', dx: '-22px', fill: '#181818', accent: '#facc15' },
        { left: '30%', delay: '1.68s', dx: '-12px', fill: '#cc2929', accent: '#facc15' },
        { left: '46%', delay: '1.52s', dx: '0px', fill: '#181818', accent: '#ffffff' },
        { left: '62%', delay: '1.84s', dx: '12px', fill: '#181818', accent: '#facc15' },
        { left: '78%', delay: '1.72s', dx: '22px', fill: '#cc2929', accent: '#facc15' },
        { left: '90%', delay: '2.04s', dx: '28px', fill: '#181818', accent: '#eab308' },
      ];
      const twinkleHtml = twinkles
        .map(
          (tw) =>
            `<div class="pkred-twinkle" style="left:${tw.left};--delay:${tw.delay};--dx:${tw.dx};">${buildPixelStarSvg(tw.fill, tw.accent)}</div>`
        )
        .join('');

      this.el.innerHTML = `
        <div class="pkred-stinger-stage">
          <div class="pkred-shooting-star">${buildShootingStarSvg()}</div>
          <div class="pkred-star-burst">${twinkleHtml}</div>
          <div class="pkred-stinger-brand">
            ${buildGameBoyBadgeSvg()}
            <div class="pkred-gamejoe-title">GAME JOE</div>
            <div class="pkred-gamejoe-sub">THE COPOLLA VERSE</div>
          </div>
          <div class="pkred-stinger-skip">CLICK OR PRESS SPACE / ENTER / F</div>
          <div class="pkred-flash-veil" id="pkred-stinger-flash"></div>
        </div>
      `;
      return;
    }

    if (this.phase === 'clash') {
      this.el.innerHTML = `
        <div class="pkred-clash-shell">
          <div class="pkred-letterbox-bar"></div>
          <div class="pkred-clash-band">
            <div class="pkred-speed-lines" id="pkred-clash-speedlines"></div>
          </div>
          <div class="pkred-letterbox-bar">
            <span class="pkred-clash-skip">SPACE / CLICK TO SKIP</span>
          </div>
          <div class="pkred-flash-veil" id="pkred-clash-flash" style="opacity:1;"></div>
        </div>
      `;
      return;
    }

    if (this.phase === 'title') {
      const showFlash = this._titleFadeInTimer > 0;
      this.el.innerHTML = `
        <div class="pkred-title-header">
          <div class="pkred-logo-row" id="pkred-title-logo-row" style="transform:translateY(-128px);">
            <h1 class="pkred-logo-word">COPOLLAMON</h1>
            <sup class="pkred-logo-tm">TM</sup>
          </div>
          <div class="pkred-version-stack" id="pkred-title-version-stack" style="transform:translateX(120vw);">
            <div class="pkred-version-banner"><span>All-Joe</span> Version</div>
          </div>
        </div>
        <div class="pkred-title-footer">
          <button type="button" class="pkred-press-start" id="btn-press-start" style="visibility:hidden;">PRESS START</button>
          <div class="pkred-copyright">'96.'98  GAME JOE inc.</div>
        </div>
        <div class="pkred-flash-veil" id="pkred-title-flash" style="display:${showFlash ? 'block' : 'none'};opacity:${showFlash ? 1 : 0};"></div>
      `;
      this.el.querySelector('#btn-press-start')?.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        audio.unlock?.();
        this._triggerTitleStart();
      });
      return;
    }

    // 'menu' (Pokémon Red main_menu.asm)
    const saved = this._resolveSaveSummary();
    this._menuItems = [];
    if (saved) this._menuItems.push({ id: 'continue' });
    this._menuItems.push({ id: 'newgame' }, { id: 'options' }, { id: 'replay' });
    if (this.menuIdx >= this._menuItems.length) this.menuIdx = 0;

    const menuEntries = [];
    if (saved) {
      menuEntries.push({ id: 'continue', elId: 'btn-menu-continue', label: 'CONTINUE' });
    }
    menuEntries.push(
      { id: 'newgame', elId: 'btn-menu-newgame', label: 'NEW GAME' },
      { id: 'options', elId: 'btn-menu-options', label: 'OPTION' },
      { id: 'replay', elId: 'btn-menu-replay', label: 'REPLAY INTRO' }
    );

    const menuHtml = menuEntries
      .map((entry, idx) => {
        const isFocused = idx === this.menuIdx;
        return `
          <button type="button" class="opening-menu-btn ${isFocused ? 'is-focused' : ''}" id="${entry.elId}" data-menu-id="${entry.id}" data-menu-idx="${idx}">
            <span class="opening-cursor">${isFocused ? '▶' : ' '}</span>
            <span>${entry.label}</span>
          </button>
        `;
      })
      .join('');

    const saveCardHtml = saved
      ? (() => {
          const badges = saved.badgeCount ?? saved.badges?.size ?? saved.badges?.length ?? 0;
          const caught = saved.caughtCount ?? saved.joedexCaught?.size ?? saved.joedexCaught?.length ?? 0;
          const money = saved.money ?? 0;
          const playerName = escapeHtml((saved.playerName || 'JOE').toUpperCase());
          return `
            <div class="pkred-box pkred-save-box" aria-label="Save Summary">
              <div class="pkred-save-row">
                <span class="pkred-save-key">PLAYER</span>
                <span class="pkred-save-val">${playerName}</span>
              </div>
              <div class="pkred-save-row">
                <span class="pkred-save-key">BADGES</span>
                <span class="pkred-save-val">${badges}/${BADGE_LIST.length || 8}</span>
              </div>
              <div class="pkred-save-row">
                <span class="pkred-save-key">JOEDEX</span>
                <span class="pkred-save-val">${caught}/${SPECIES_LIST.length}</span>
              </div>
              <div class="pkred-save-row">
                <span class="pkred-save-key">MONEY</span>
                <span class="pkred-save-val">₽${money.toLocaleString()}</span>
              </div>
            </div>
          `;
        })()
      : '';

    this.el.innerHTML = `
      <div class="pkred-menu-layout">
        <div class="pkred-box pkred-menu-box" role="menu" aria-label="Main Menu">
          ${menuHtml}
        </div>
        ${saveCardHtml}
        <div class="pkred-menu-hint">UP/DOWN &middot; ENTER/SPACE</div>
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
      btn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        this._activateMenuItem(id);
      });
    });
  }

  _updateClash(dt, elapsed = 0) {
    const t = this.phaseTime;
    const f = t * GB_FPS;
    const flashEl = this.el.querySelector('#pkred-clash-flash');
    const speedLinesEl = this.el.querySelector('#pkred-clash-speedlines');

    if (flashEl) {
      if (f < 8) {
        flashEl.style.opacity = String(Math.max(0, 1 - f / 8));
      } else if (f >= 537) {
        // GBFadeOutToWhite over last 24 frames (537f -> 561f)
        flashEl.style.opacity = String(Math.min(1, (f - 537) / 24));
      } else {
        flashEl.style.opacity = '0';
      }
    }

    for (const tuft of this.grassTufts) {
      tuft.root.rotation.z = Math.sin(elapsed * 2.4 + tuft.phase) * 0.06;
    }

    // Brief apex impact freeze during 536f -> 543f (~0.12s)
    const impactFreeze = f >= 536 && f < 543;
    if (!impactFreeze) {
      if (this.spectrajoe) this.spectrajoe.update(dt);
      if (this.nidojoe) this.nidojoe.update(dt);
    }

    if (f < 80) {
      // Beat 1 (0f - 80f, 0.00s - 1.34s): IntroMoveMon horizontal slide-in face-off
      speedLinesEl?.classList.remove('active');
      const slideU = Math.min(1, f / 80);
      const panEase = 1 - Math.pow(1 - slideU, 2);

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(THREE.MathUtils.lerp(-3.2, -1.60, slideU), STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(THREE.MathUtils.lerp(3.2, 1.60, slideU), STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(
        THREE.MathUtils.lerp(-0.55, 0.0, panEase),
        STAGE_Y + THREE.MathUtils.lerp(0.62, 0.66, panEase),
        THREE.MathUtils.lerp(4.75, 4.40, panEase)
      );
      this.camLook.set(0, STAGE_Y + 0.72, 0);
    } else if (f < 140) {
      // Beat 2 (80f - 140f, 1.34s - 2.34s): Nidorino Hip+Hop #1 (25f + 25f + 10f delay)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 1.60;
      let hopY = 0;
      if (f < 105) {
        if (!this._hop1Fired) {
          this._hop1Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 80) / 25;
        nX = THREE.MathUtils.lerp(1.60, 1.42, hu);
        hopY = Math.sin(hu * Math.PI) * 0.24;
      } else if (f < 130) {
        if (!this._hop2Fired) {
          this._hop2Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 105) / 25;
        nX = THREE.MathUtils.lerp(1.42, 1.60, hu);
        hopY = Math.sin(hu * Math.PI) * 0.24;
      }

      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(0.05, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.08, STAGE_Y + 0.70, 0);
    } else if (f < 220) {
      // Beat 3 (140f - 220f, 2.34s - 3.68s): Nidorino Hip+Hop #2 (25f + 25f + 30f standoff pause)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 1.60;
      let hopY = 0;
      let sY = 1;
      let sXZ = 1;
      let rotX = 0;
      if (f < 165) {
        if (!this._hop3Fired) {
          this._hop3Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 140) / 25;
        nX = THREE.MathUtils.lerp(1.60, 1.42, hu);
        hopY = Math.sin(hu * Math.PI) * 0.26;
      } else if (f < 190) {
        if (!this._hop4Fired) {
          this._hop4Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 165) / 25;
        nX = THREE.MathUtils.lerp(1.42, 1.60, hu);
        hopY = Math.sin(hu * Math.PI) * 0.26;
      } else {
        const cu = Math.min(1, (f - 190) / 20);
        sY = THREE.MathUtils.lerp(1, 0.88, cu);
        sXZ = THREE.MathUtils.lerp(1, 1.06, cu);
        rotX = THREE.MathUtils.lerp(0, 0.10, cu);
      }

      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.15);
        this.nidojoe.root.rotation.set(rotX, -1.18, 0);
        this.nidojoe.root.scale.set(sXZ, sY, sXZ);
      }

      this.camPos.set(0.05, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.10, STAGE_Y + 0.70, 0);
    } else if (f < 258) {
      // Beat 4 (220f - 258f, 3.68s - 4.32s): Gengar arm raise close-up (8f recoil + 30f pause, SFX_INTRO_RAISE)
      speedLinesEl?.classList.add('active');
      if (!this._raiseCueFired) {
        this._raiseCueFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(-1.60, STAGE_Y + 0.90, -0.15), 'Ghost', 28, 4.2, 0.75);
        audio.playIntroRaise?.();
      }
      const pullU = Math.min(1, (f - 220) / 8);
      const specX = THREE.MathUtils.lerp(-1.60, -1.78, pullU);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(specX, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 0.78, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(1.60, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0.10, -1.18, 0);
        this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
      }

      const cu = Math.min(1, (f - 220) / 38);
      this.camPos.set(-0.62 + cu * 0.06, STAGE_Y + 0.72 + cu * 0.04, 1.38 - cu * 0.12);
      this.camLook.set(specX + 0.08, STAGE_Y + 0.84, -0.15);
    } else if (f < 274) {
      // Beat 5A (258f - 274f, 4.32s - 4.59s): Gengar slash lunge (16f, SFX_INTRO_CRASH)
      speedLinesEl?.classList.add('active');
      if (!this._slashCrashFired) {
        this._slashCrashFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(-0.15, STAGE_Y + 0.84, 0.05), 'Ghost', 24, 4.6, 0.65);
        this.vfx?.spawnBurst?.(new THREE.Vector3(0.05, STAGE_Y + 0.84, 0.05), 'Normal', 14, 3.8, 0.55);
        audio.playIntroCrash?.();
      }
      const u = Math.min(1, (f - 258) / 16);
      const ease = 1 - Math.pow(1 - u, 2);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(
          THREE.MathUtils.lerp(-1.78, -0.35, ease),
          STAGE_Y + Math.sin(u * Math.PI) * 0.16,
          THREE.MathUtils.lerp(-0.15, -0.05, ease)
        );
        this.spectrajoe.root.rotation.set(0, 1.24, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(1.60, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0.10, -1.18, 0);
        this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
      }

      this.camPos.set(0.0, STAGE_Y + 0.68, 4.30);
      this.camLook.set(0.0, STAGE_Y + 0.72, 0);
    } else if (f < 329) {
      // Beat 5B (274f - 329f, 4.59s - 5.51s): Over-the-shoulder Nidojoe big evade hop (25f) + 30f crouch hold
      const ot = f - 274;
      const oEase = 1 - Math.pow(1 - Math.min(1, ot / 55), 2);
      if (f < 299) {
        speedLinesEl?.classList.remove('active');
        if (!this._evadeHopFired) {
          this._evadeHopFired = true;
          audio.playIntroHip?.();
          this.vfx?.spawnBurst?.(new THREE.Vector3(1.60, STAGE_Y + 0.18, 0.15), 'Normal', 16, 3.2, 0.5);
        }
        const hu = Math.min(1, ot / 25);
        if (this.nidojoe) {
          this.nidojoe.root.position.set(
            THREE.MathUtils.lerp(1.60, 2.35, hu),
            STAGE_Y + Math.sin(hu * Math.PI) * 0.48,
            THREE.MathUtils.lerp(0.15, 0.25, hu)
          );
          this.nidojoe.root.rotation.set(0, -1.12, 0);
          this.nidojoe.root.scale.set(1, 1, 1);
        }
      } else {
        speedLinesEl?.classList.add('active');
        const cu = Math.min(1, (f - 299) / 14);
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(THREE.MathUtils.lerp(0, 0.18, cu), -1.12, 0);
          this.nidojoe.root.scale.set(THREE.MathUtils.lerp(1, 1.08, cu), THREE.MathUtils.lerp(1, 0.85, cu), THREE.MathUtils.lerp(1, 1.08, cu));
        }
      }
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-0.35, STAGE_Y, -0.05);
        this.spectrajoe.root.rotation.set(0, 1.24, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(
        THREE.MathUtils.lerp(-1.45, -1.10, oEase),
        STAGE_Y + THREE.MathUtils.lerp(0.78, 0.72, oEase),
        THREE.MathUtils.lerp(1.65, 1.95, oEase)
      );
      this.camLook.set(1.75, STAGE_Y + 0.68, 0.20);
    } else if (f < 397) {
      // Beat 6 (329f - 397f, 5.51s - 6.65s): Gengar steps back (18f) -> iconic sustained smirk close-up (50f)
      if (f < 347) {
        speedLinesEl?.classList.remove('active');
        const gu = Math.min(1, (f - 329) / 18);
        const gEase = 1 - Math.pow(1 - gu, 2);
        if (!this._stepBackFired) {
          this._stepBackFired = true;
          this.vfx?.spawnBurst?.(new THREE.Vector3(-0.65, STAGE_Y + 0.84, -0.08), 'Ghost', 22, 3.6, 0.7);
        }
        if (this.spectrajoe) {
          this.spectrajoe.root.position.set(
            THREE.MathUtils.lerp(-0.35, -1.60, gEase),
            STAGE_Y + Math.sin(gu * Math.PI) * 0.18,
            THREE.MathUtils.lerp(-0.05, -0.15, gEase)
          );
          this.spectrajoe.root.rotation.set(0, 1.18, 0);
          this.spectrajoe.root.scale.set(1, 1, 1);
        }
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(0.14, -1.16, 0);
          this.nidojoe.root.scale.set(1.06, 0.88, 1.06);
        }
        this.camPos.set(-0.10, STAGE_Y + 0.66, 4.35);
        this.camLook.set(-0.10, STAGE_Y + 0.72, 0);
      } else {
        speedLinesEl?.classList.add('active');
        const cu = Math.min(1, (f - 347) / 50);
        if (!this._smirkCloseUpFired) {
          this._smirkCloseUpFired = true;
          this.vfx?.spawnBurst?.(new THREE.Vector3(-1.60, STAGE_Y + 0.90, -0.15), 'Ghost', 18, 3.0, 0.7);
          audio.playCreatureCry?.('spectrajoe');
        }
        if (this.spectrajoe) {
          this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
          this.spectrajoe.root.rotation.set(0, 0.65, 0);
          const sY = THREE.MathUtils.lerp(1, 0.90, cu);
          const sXZ = THREE.MathUtils.lerp(1, 1.06, cu);
          this.spectrajoe.root.scale.set(sXZ, sY, sXZ);
        }
        if (this.nidojoe) {
          this.nidojoe.root.position.set(2.35, STAGE_Y, 0.25);
          this.nidojoe.root.rotation.set(0.14, -1.16, 0);
          this.nidojoe.root.scale.set(1, 1, 1);
        }
        this.camPos.set(-0.62 - cu * 0.06, STAGE_Y + 0.84 + cu * 0.02, 1.05 - cu * 0.10);
        this.camLook.set(-1.58, STAGE_Y + 0.86, -0.15);
      }
    } else if (f < 467) {
      // Beat 7 (397f - 467f, 6.65s - 7.82s): Nidorino aggressive back-and-forth feint hops (25f + 25f + 20f pause)
      speedLinesEl?.classList.remove('active');
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let nX = 2.25;
      let hopY = 0;
      if (f < 422) {
        if (!this._feintHop1Fired) {
          this._feintHop1Fired = true;
          audio.playIntroHip?.();
        }
        const hu = (f - 397) / 25;
        nX = THREE.MathUtils.lerp(2.35, 1.65, hu);
        hopY = Math.sin(hu * Math.PI) * 0.42;
      } else if (f < 447) {
        if (!this._feintHop2Fired) {
          this._feintHop2Fired = true;
          audio.playIntroHop?.();
        }
        const hu = (f - 422) / 25;
        nX = THREE.MathUtils.lerp(1.65, 2.25, hu);
        hopY = Math.sin(hu * Math.PI) * 0.42;
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(nX, STAGE_Y + hopY, 0.20);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      this.camPos.set(0.0, STAGE_Y + 0.66, 4.35);
      this.camLook.set(0.0, STAGE_Y + 0.72, 0);
    } else if (f < 517) {
      // Beat 8 (467f - 517f, 7.82s - 8.66s): Low-angle reverse shot Nidojoe crouch & coil (20f crouch + 30f tense hold)
      speedLinesEl?.classList.add('active');
      if (!this._crouchCoilFired) {
        this._crouchCoilFired = true;
        this.nidojoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(2.05, STAGE_Y + 0.68, 0.18), 'Poison', 24, 4.4, 0.7);
        audio.playCreatureCry?.('nidojoe');
      }
      const cu = Math.min(1, (f - 467) / 20);
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.60, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1.04, 0.92, 1.04);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(2.25, STAGE_Y, 0.20);
        this.nidojoe.root.rotation.set(THREE.MathUtils.lerp(0, 0.24, cu), -1.16, 0);
        this.nidojoe.root.scale.set(
          THREE.MathUtils.lerp(1, 1.12, cu),
          THREE.MathUtils.lerp(1, 0.80, cu),
          THREE.MathUtils.lerp(1, 1.12, cu)
        );
      }

      const holdU = Math.min(1, (f - 467) / 50);
      this.camPos.set(-0.95 + holdU * 0.25, STAGE_Y + 0.56 + holdU * 0.04, 1.85 + holdU * 0.30);
      this.camLook.set(1.45, STAGE_Y + 0.74, 0.16);
    } else {
      // Beat 9 (517f - 561f, 8.66s - 9.39s): Final diagonal lunge (SFX_INTRO_LUNGE) -> apex freeze -> white fade
      speedLinesEl?.classList.add('active');
      const ftF = f - 517;
      const fu = Math.min(1, ftF / 44);
      const motionF = Math.min(ftF, 19); // freeze motion during 536f - 543f apex
      const leapU = Math.min(1, motionF / 19);
      const leapEase = 1 - Math.pow(1 - leapU, 2);
      const gengarAirY = Math.sin(leapU * Math.PI * 0.6) * 0.52;
      const nidoAirY = Math.sin(leapU * Math.PI * 0.6) * 0.60;

      if (!this._finalClashFired) {
        this._finalClashFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
        this.nidojoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
        audio.playIntroLunge?.();
      }
      if (!this._finalImpactFired && f >= 534) {
        this._finalImpactFired = true;
        const center = new THREE.Vector3(0, STAGE_Y + 1.05, 0);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Ghost', 'Poison');
        } else {
          this.vfx?.spawnBurst?.(center, 'Ghost', 24, 4.8, 0.85);
          this.vfx?.spawnBurst?.(center, 'Poison', 24, 4.8, 0.85);
        }
        audio.playSuperEffective?.();
      }

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(
          THREE.MathUtils.lerp(-1.60, -0.58, leapEase),
          STAGE_Y + gengarAirY,
          THREE.MathUtils.lerp(-0.15, -0.06, leapEase)
        );
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.nidojoe) {
        this.nidojoe.root.position.set(
          THREE.MathUtils.lerp(2.25, 0.56, leapEase),
          STAGE_Y + nidoAirY,
          THREE.MathUtils.lerp(0.20, 0.06, leapEase)
        );
        this.nidojoe.root.rotation.set(0.14, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
      }

      const shake = f >= 534 && f < 552 ? Math.sin(ftF * 1.15) * 0.048 : 0;
      const zoomEase = 1 - Math.pow(1 - fu, 2);
      this.camPos.set(
        shake,
        STAGE_Y + THREE.MathUtils.lerp(0.68, 0.58, zoomEase),
        THREE.MathUtils.lerp(3.85, 2.75, zoomEase)
      );
      this.camLook.set(shake * 0.35, STAGE_Y + 0.96, 0);
    }

    this._applyCamera();

    if (t >= CLASH_DURATION) {
      this._setPhase('title');
    }
  }

  _updateTitle(dt) {
    const f = this.phaseTime * GB_FPS;

    if (this._titleFadeInTimer > 0) {
      this._titleFadeInTimer = Math.max(0, this._titleFadeInTimer - dt);
      const titleFlash = this.el.querySelector('#pkred-title-flash');
      if (titleFlash) {
        const op = this._titleFadeInTimer / 0.2;
        titleFlash.style.opacity = String(op);
        if (this._titleFadeInTimer <= 0) {
          titleFlash.style.display = 'none';
        }
      }
    }

    if (this._titleExitPending) {
      this._titleExitTimer -= dt;
      if (this._titleExitTimer <= 0) {
        this._setPhase('menu');
        return;
      }
    }

    // title.asm logo drop & bounce (32f = -4x16, +3x4, -3x4, +2x2, -2x2, +1x2, -1x2)
    const logoRow = this.el.querySelector('#pkred-title-logo-row');
    if (logoRow) {
      let yPx = 0;
      if (f < 16) {
        yPx = THREE.MathUtils.lerp(-128, 0, f / 16);
      } else if (f < 20) {
        yPx = THREE.MathUtils.lerp(0, -18, (f - 16) / 4);
      } else if (f < 24) {
        if (!this._titleCrashFired) {
          this._titleCrashFired = true;
          audio.playIntroCrash?.();
        }
        yPx = THREE.MathUtils.lerp(-18, 0, (f - 20) / 4);
      } else if (f < 26) {
        yPx = THREE.MathUtils.lerp(0, -8, (f - 24) / 2);
      } else if (f < 28) {
        yPx = THREE.MathUtils.lerp(-8, 0, (f - 26) / 2);
      } else if (f < 30) {
        yPx = THREE.MathUtils.lerp(0, -3, (f - 28) / 2);
      } else if (f < 32) {
        yPx = THREE.MathUtils.lerp(-3, 0, (f - 30) / 2);
      } else {
        if (!this._titleCrashFired) {
          this._titleCrashFired = true;
          audio.playIntroCrash?.();
        }
        yPx = 0;
      }
      logoRow.style.transform = `translateY(${yPx.toFixed(1)}px)`;
    }

    // After 32f logo bounce + 36f hold = 68f: Red Version scrolls in from right over 28f (SFX_INTRO_WHOOSH)
    const versionStack = this.el.querySelector('#pkred-title-version-stack');
    if (versionStack) {
      if (f < 68) {
        versionStack.style.transform = 'translateX(120vw)';
      } else if (f < 96) {
        if (!this._titleWhooshFired) {
          this._titleWhooshFired = true;
          audio.playIntroWhoosh?.();
        }
        const wu = Math.min(1, (f - 68) / 28);
        const ease = 1 - Math.pow(1 - wu, 3);
        versionStack.style.transform = `translateX(${((1 - ease) * 120).toFixed(2)}vw)`;
      } else {
        if (!this._titleWhooshFired) {
          this._titleWhooshFired = true;
        }
        versionStack.style.transform = 'translateX(0px)';
      }
    }

    // At 96f (~1.61s): reveal PRESS START & begin MUSIC_TITLE_SCREEN
    if (f >= 96) {
      if (!this._titleMusicStarted) {
        this._titleMusicStarted = true;
        audio.playMusic?.('title');
      }
      const startBtn = this.el.querySelector('#btn-press-start');
      if (startBtn && startBtn.style.visibility !== 'visible') {
        startBtn.style.visibility = 'visible';
      }
    }

    if (this.trainer) {
      this.trainer.update(dt);
      this.trainer.root.position.set(1.05, STAGE_Y, 0.2);
      this.trainer.root.rotation.y = -0.28;
    }

    const activeModel = this.showcaseModels[this.showcaseIdx];
    if (activeModel?.inst) {
      activeModel.inst.update(dt);
      activeModel.inst.root.rotation.y = 0.35;
    }

    if (this.showcaseModels.length > 0) {
      if (this.showcaseSlidePhase === 'hold') {
        this.showcaseTimer += dt;
        if (activeModel?.inst) {
          activeModel.inst.root.position.set(-1.05, STAGE_Y, 0.2);
        }
        if (this.showcaseTimer >= SHOWCASE_HOLD_DURATION) {
          this.showcaseSlidePhase = 'slideOut';
          this.showcaseSlideTime = 0;
        }
      } else if (this.showcaseSlidePhase === 'slideOut') {
        this.showcaseSlideTime += dt;
        const u = Math.min(1, this.showcaseSlideTime / SLIDE_OUT_DURATION);
        const ease = u * u;
        if (activeModel?.inst) {
          activeModel.inst.root.position.set(THREE.MathUtils.lerp(-1.05, -5.5, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          if (activeModel?.inst) activeModel.inst.root.visible = false;
          // Mirror TitleScreenPickNewMon (title.asm lines 275-289): randomly pick another loaded mon
          const candidates = [];
          for (let i = 0; i < this.showcaseModels.length; i++) {
            if (this.showcaseModels[i]?.inst && i !== this.showcaseIdx) {
              candidates.push(i);
            }
          }
          if (candidates.length > 0) {
            this.showcaseIdx = candidates[Math.floor(Math.random() * candidates.length)];
          } else if (!this.showcaseModels[this.showcaseIdx]?.inst) {
            const fallbackIdx = this.showcaseModels.findIndex((m) => Boolean(m?.inst));
            this.showcaseIdx = fallbackIdx >= 0 ? fallbackIdx : 0;
          }
          const next = this.showcaseModels[this.showcaseIdx];
          if (next?.inst) {
            next.inst.root.visible = true;
            next.inst.root.position.set(4.5, STAGE_Y, 0.2);
            next.inst.root.rotation.y = 0.35;
            next.inst.play('Idle');
          }
          this.showcaseSlidePhase = 'slideIn';
          this.showcaseSlideTime = 0;
        }
      } else if (this.showcaseSlidePhase === 'slideIn') {
        this.showcaseSlideTime += dt;
        const u = Math.min(1, this.showcaseSlideTime / SLIDE_IN_DURATION);
        const ease = 1 - Math.pow(1 - u, 3);
        const current = this.showcaseModels[this.showcaseIdx];
        if (current?.inst) {
          current.inst.root.position.set(THREE.MathUtils.lerp(4.5, -1.05, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          this.showcaseSlidePhase = 'hold';
          this.showcaseTimer = 0;
        }
      }
    }

    this._applyCamera();
  }

  update(dt, _elapsed) {
    if (!this.isOpen) return;
    this.phaseTime += dt;

    if (this.phase === 'stinger') {
      if (!this._stingerChimeFired && this.phaseTime >= gbFrames(20)) {
        this._stingerChimeFired = true;
        audio.playIntroChime?.();
      }
      const flashEl = this.el.querySelector('#pkred-stinger-flash');
      if (flashEl) {
        if (this.phaseTime >= STINGER_DURATION - 0.16) {
          const fu = Math.min(1, (this.phaseTime - (STINGER_DURATION - 0.16)) / 0.16);
          flashEl.style.opacity = String(fu);
        } else {
          flashEl.style.opacity = '0';
        }
      }

      if (this.phaseTime >= STINGER_DURATION) {
        this._setPhase('clash');
      }
      return;
    }

    if (this.phase === 'clash') {
      this._updateClash(dt, _elapsed);
      return;
    }

    if (this.phase === 'title') {
      this._updateTitle(dt);
      return;
    }

    // 'menu': all 3D models hidden on crisp #f8f8f0 screen
    this._applyCamera();
  }
}
