import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 120;
const SHOWCASE_IDS = ['blazojoe', 'pyrojoe', 'bulbajoe', 'aquajoe', 'voltajoe', 'omnijoe'];
const STINGER_DURATION = 2.6;
const CLASH_DURATION = 5.6;
const SHOWCASE_HOLD_DURATION = 3.4;
const SLIDE_OUT_DURATION = 0.28;
const SLIDE_IN_DURATION = 0.32;

function createMeadowSkyTexture() {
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
      animation: pkredStarSweep 0.88s cubic-bezier(0.2, 0.72, 0.35, 1) 0.12s forwards;
    }

    @keyframes pkredStarSweep {
      0% {
        opacity: 0;
        transform: translate(260px, -210px) scale(0.9);
      }
      12% {
        opacity: 1;
      }
      84% {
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
      animation: pkredTwinkleFall 1.35s steps(12, end) var(--delay, 0.82s) forwards;
    }

    .pkred-twinkle svg {
      display: block;
      width: 100%;
      height: 100%;
      animation: pkredTwinkleFlash 0.24s steps(2, end) infinite;
    }

    @keyframes pkredTwinkleFall {
      0% {
        opacity: 0;
        transform: translate(0, -18px) scale(0.6);
      }
      16% {
        opacity: 1;
        transform: translate(var(--dx, 0px), 8px) scale(1);
      }
      82% {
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
      animation: pkredBrandAppear 0.28s steps(3, end) 0.82s forwards;
    }

    @keyframes pkredBrandAppear {
      0% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 1; transform: translateY(0); }
    }

    .pkred-gb-badge {
      width: 56px;
      height: 56px;
      image-rendering: pixelated;
    }

    .pkred-joefreak-title {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(20px, 3.6vw, 34px);
      line-height: 1.2;
      letter-spacing: 0.14em;
      color: #181818;
      text-align: center;
    }

    .pkred-joefreak-sub {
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
      font-size: clamp(34px, 6.2vw, 66px);
      line-height: 1.04;
      letter-spacing: 0.06em;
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

    .pkred-version-sub {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(8px, 1.05vw, 10px);
      letter-spacing: 0.18em;
      color: #181818;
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
      width: min(330px, 90vw);
      padding: 14px 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .opening-overlay .opening-menu-btn {
      width: 100%;
      border: 2px solid transparent;
      background: transparent;
      color: #181818;
      border-radius: 2px;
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
    }

    .opening-overlay .opening-menu-btn.is-focused,
    .opening-overlay .opening-menu-btn:hover {
      background: #ececd8;
      border-color: #181818;
    }

    .opening-overlay .opening-cursor {
      display: inline-block;
      width: 16px;
      color: #181818;
      font-weight: 900;
      flex-shrink: 0;
    }

    .pkred-save-box {
      width: min(360px, 90vw);
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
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
    this.golemjoe = null;
    this.showcaseModels = [];
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;
    this.showcaseSlidePhase = 'hold'; // 'hold' | 'slideOut' | 'slideIn'
    this.showcaseSlideTime = 0;

    // Clash choreography one-shot cue flags
    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._lungeBurstFired = false;
    this._chargeBurstFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = 0;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 0.85, 5.4);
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
    this.group.add(this.whiteDome);

    // Shadow-catcher floor plane directly over the paper-white backdrop
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.ShadowMaterial({ color: 0x181818, opacity: 0.14, transparent: true })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.set(0, STAGE_Y, 0);
    shadowFloor.receiveShadow = true;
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
    this.clashEnvGroup.add(meadowSky);

    const meadowFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 0.4, 36),
      new THREE.MeshStandardMaterial({ color: 0x58b848, roughness: 0.94, metalness: 0.0 })
    );
    meadowFloor.position.set(0, STAGE_Y - 0.2, 0);
    meadowFloor.receiveShadow = true;
    this.clashEnvGroup.add(meadowFloor);

    const grassRing = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.04, 36),
      new THREE.MeshStandardMaterial({ color: 0x8fd16a, roughness: 0.9, metalness: 0.0 })
    );
    grassRing.position.set(0, STAGE_Y - 0.01, 0);
    grassRing.receiveShadow = true;
    this.clashEnvGroup.add(grassRing);

    const dirtClearing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.75, 0.05, 32),
      new THREE.MeshStandardMaterial({ color: 0xcfc295, roughness: 0.95, metalness: 0.0 })
    );
    dirtClearing.position.set(0, STAGE_Y - 0.005, 0);
    dirtClearing.receiveShadow = true;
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
    const golemUrl = SPECIES.titanojoe?.modelUrl || '/models/creatures/titanojoe.glb';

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

    const [trainerInst, spectra, golem, showcase, grassList, treeList] = await Promise.all([
      instantiateModel('/models/trainer.glb', { targetHeight: 1.58 }),
      instantiateModel(spectraUrl, { targetHeight: (SPECIES.spectrajoe?.targetHeight || 1.12) * 1.26 }),
      instantiateModel(golemUrl, { targetHeight: (SPECIES.titanojoe?.targetHeight || 1.58) * 1.05 }),
      Promise.all(
        SHOWCASE_IDS.map((id) =>
          instantiateModel(SPECIES[id]?.modelUrl || `/models/creatures/${id}.glb`, {
            targetHeight: (SPECIES[id]?.targetHeight || 1.15) * 1.18,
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
      this.clashEnvGroup.add(tree.root);
    });

    trainerInst.root.position.set(1.05, STAGE_Y, 0.2);
    trainerInst.root.rotation.y = -0.28;
    trainerInst.root.visible = false;
    trainerInst.play('Idle');
    this.group.add(trainerInst.root);
    this.trainer = trainerInst;

    spectra.root.visible = false;
    golem.root.visible = false;
    this.group.add(spectra.root, golem.root);
    this.spectrajoe = spectra;
    this.golemjoe = golem;

    this.showcaseModels = SHOWCASE_IDS.map((id, i) => {
      const inst = showcase[i];
      inst.root.position.set(-1.05, STAGE_Y, 0.2);
      inst.root.rotation.y = 0.35;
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
    this.showcaseSlidePhase = 'hold';
    this.showcaseSlideTime = 0;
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

  _hideAllModels() {
    if (this.trainer) this.trainer.root.visible = false;
    if (this.spectrajoe) {
      this.spectrajoe.root.visible = false;
      this.spectrajoe.root.scale.set(1, 1, 1);
    }
    if (this.golemjoe) {
      this.golemjoe.root.visible = false;
      this.golemjoe.root.scale.set(1, 1, 1);
    }
    this.showcaseModels.forEach((m) => {
      m.inst.root.visible = false;
      m.inst.root.scale.set(1, 1, 1);
    });
  }

  _setPhase(nextPhase) {
    const prevPhase = this.phase;
    this.phase = nextPhase;
    this.phaseTime = 0;

    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._lungeBurstFired = false;
    this._chargeBurstFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = prevPhase === 'clash' && nextPhase === 'title' ? 0.2 : 0;

    this._hideAllModels();
    this.vfx?.clear?.();

    if (this.whiteDome) this.whiteDome.visible = nextPhase !== 'clash';
    if (this.clashEnvGroup) this.clashEnvGroup.visible = nextPhase === 'clash';

    this.el.className = `opening-overlay phase-${nextPhase}`;

    if (nextPhase === 'stinger') {
      audio.playIntroChime?.();
      this.camPos.set(0, STAGE_Y + 0.85, 5.4);
      this.camLook.set(0, STAGE_Y + 0.85, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (nextPhase === 'clash') {
      audio.playEncounter?.();
      if (this.spectrajoe) {
        this.spectrajoe.root.visible = true;
        this.spectrajoe.root.position.set(-1.6, STAGE_Y, -0.45);
        this.spectrajoe.root.rotation.y = 0.58;
        this.spectrajoe.root.scale.set(1, 1, 1);
        this.spectrajoe.play('Idle');
      }
      if (this.golemjoe) {
        this.golemjoe.root.visible = true;
        this.golemjoe.root.position.set(1.6, STAGE_Y, 0.45);
        this.golemjoe.root.rotation.y = -0.78;
        this.golemjoe.root.scale.set(1, 1, 1);
        this.golemjoe.play('Idle');
      }
      this.camPos.set(-0.6, STAGE_Y + 1.35, 5.2);
      this.camLook.set(0, STAGE_Y + 0.85, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (nextPhase === 'title') {
      audio.playSelect?.();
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
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (nextPhase === 'menu') {
      this.menuIdx = 0;
      audio.playMenuOpen?.() ?? audio.playSelect?.();
      this.camPos.set(0, STAGE_Y + 1.05, 5.4);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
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
      const twinkles = [
        { left: '14%', delay: '0.78s', dx: '-22px', fill: '#181818', accent: '#facc15' },
        { left: '30%', delay: '0.84s', dx: '-12px', fill: '#cc2929', accent: '#facc15' },
        { left: '46%', delay: '0.80s', dx: '0px', fill: '#181818', accent: '#ffffff' },
        { left: '62%', delay: '0.86s', dx: '12px', fill: '#181818', accent: '#facc15' },
        { left: '78%', delay: '0.82s', dx: '22px', fill: '#cc2929', accent: '#facc15' },
        { left: '90%', delay: '0.90s', dx: '28px', fill: '#181818', accent: '#eab308' },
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
            <div class="pkred-joefreak-title">JOE FREAK</div>
            <div class="pkred-joefreak-sub">COPOLLA-VERSE</div>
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
          <div class="pkred-logo-row">
            <h1 class="pkred-logo-word">COPOLLA</h1>
            <sup class="pkred-logo-tm">TM</sup>
          </div>
          <div class="pkred-version-stack">
            <div class="pkred-version-banner"><span>Red</span> Version</div>
            <div class="pkred-version-sub">ALL-JOE EDITION</div>
          </div>
        </div>
        <div class="pkred-title-footer">
          <button type="button" class="pkred-press-start" id="btn-press-start">PRESS START</button>
          <div class="pkred-copyright">'96.'98  JOE FREAK inc.</div>
        </div>
        <div class="pkred-flash-veil" id="pkred-title-flash" style="display:${showFlash ? 'block' : 'none'};opacity:${showFlash ? 1 : 0};"></div>
      `;
      this.el.querySelector('#btn-press-start')?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock?.();
        this._setPhase('menu');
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
                <span class="pkred-save-val">${badges}/3</span>
              </div>
              <div class="pkred-save-row">
                <span class="pkred-save-key">JOEDEX</span>
                <span class="pkred-save-val">${caught}/${SPECIES_LIST.length}</span>
              </div>
              <div class="pkred-save-row">
                <span class="pkred-save-key">MONEY</span>
                <span class="pkred-save-val">P${money.toLocaleString()}</span>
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
        e.stopPropagation();
        this._activateMenuItem(id);
      });
    });
  }

  _updateClash(dt, elapsed = 0) {
    const t = this.phaseTime;
    const flashEl = this.el.querySelector('#pkred-clash-flash');
    const speedLinesEl = this.el.querySelector('#pkred-clash-speedlines');

    if (flashEl) {
      if (t < 0.16) {
        flashEl.style.opacity = String(Math.max(0, 1 - t / 0.16));
      } else if (t >= 5.35) {
        flashEl.style.opacity = String(Math.min(1, (t - 5.35) / 0.25));
      } else {
        flashEl.style.opacity = '0';
      }
    }

    for (const tuft of this.grassTufts) {
      tuft.root.rotation.z = Math.sin(elapsed * 2.4 + tuft.phase) * 0.06;
    }

    if (this.spectrajoe) this.spectrajoe.update(dt);
    if (this.golemjoe) this.golemjoe.update(dt);

    if (t < 1.35) {
      // Shot 1 (0.0 - 1.35s): Wide meadow establishing glide + Golemjoe double hop
      speedLinesEl?.classList.remove('active');
      const u = Math.min(1, t / 1.35);
      const ease = 1 - Math.pow(1 - u, 2);

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.6, STAGE_Y, -0.45);
        this.spectrajoe.root.rotation.y = 0.58;
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      let hopY = 0;
      let sY = 1;
      let sXZ = 1;
      if (t >= 0.22 && t <= 0.54) {
        if (!this._hop1Fired) {
          this._hop1Fired = true;
          audio.playLedgeHop?.();
        }
        const hu = (t - 0.22) / 0.32;
        hopY = Math.sin(hu * Math.PI) * 0.42;
      } else if (t >= 0.66 && t <= 0.98) {
        if (!this._hop2Fired) {
          this._hop2Fired = true;
          audio.playLedgeHop?.();
        }
        const hu = (t - 0.66) / 0.32;
        hopY = Math.sin(hu * Math.PI) * 0.42;
      } else if (t > 0.98) {
        const cu = Math.min(1, (t - 0.98) / 0.25);
        sY = 1 - 0.08 * cu;
        sXZ = 1 + 0.05 * cu;
      }

      if (this.golemjoe) {
        this.golemjoe.root.position.set(1.6, STAGE_Y + hopY, 0.45);
        this.golemjoe.root.rotation.y = -0.78;
        this.golemjoe.root.scale.set(sXZ, sY, sXZ);
      }

      this.camPos.set(THREE.MathUtils.lerp(-0.6, 0.0, ease), STAGE_Y + 1.35, THREE.MathUtils.lerp(5.2, 4.75, ease));
      this.camLook.set(0, STAGE_Y + 0.85, 0);
    } else if (t < 2.35) {
      // Shot 2 (1.35 - 2.35s): Dramatic close-up cut on Gengarjoe
      speedLinesEl?.classList.add('active');
      if (this._clashBeat < 2) {
        this._clashBeat = 2;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(-1.45, STAGE_Y + 0.95, -0.35), 'Ghost', 26, 4.0, 0.75);
        audio.playCreatureCry?.('spectrajoe');
      }

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.6, STAGE_Y, -0.45);
        this.spectrajoe.root.rotation.y = 0.52;
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.golemjoe) {
        this.golemjoe.root.position.set(1.6, STAGE_Y, 0.45);
        this.golemjoe.root.rotation.y = -0.78;
        this.golemjoe.root.scale.set(1, 1, 1);
      }

      const cu = Math.min(1, (t - 1.35) / 1.0);
      this.camPos.set(-0.4 + cu * 0.08, STAGE_Y + 1.0, 1.55 - cu * 0.14);
      this.camLook.set(-1.6, STAGE_Y + 0.92, -0.45);
    } else if (t < 3.35) {
      // Shot 3 (2.35 - 3.35s): Dramatic close-up cut on Golemjoe
      speedLinesEl?.classList.add('active');
      if (this._clashBeat < 3) {
        this._clashBeat = 3;
        this.golemjoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
        this.vfx?.spawnBurst?.(new THREE.Vector3(1.45, STAGE_Y + 1.0, 0.35), 'Rock', 26, 4.2, 0.75);
        audio.playCreatureCry?.('titanojoe');
      }

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(-1.6, STAGE_Y, -0.45);
        this.spectrajoe.root.rotation.y = 0.58;
        this.spectrajoe.root.scale.set(1, 1, 1);
      }
      if (this.golemjoe) {
        this.golemjoe.root.position.set(1.6, STAGE_Y, 0.45);
        this.golemjoe.root.rotation.y = -0.72;
        this.golemjoe.root.scale.set(1, 1, 1);
      }

      const cu = Math.min(1, (t - 2.35) / 1.0);
      this.camPos.set(0.4 - cu * 0.08, STAGE_Y + 1.05, 2.55 - cu * 0.14);
      this.camLook.set(1.6, STAGE_Y + 0.95, 0.45);
    } else if (t < 4.65) {
      // Shot 4 (3.35 - 4.65s): Wide action lunge, dodge & counter-charge
      const lt = t - 3.35;
      if (lt < 0.72) {
        speedLinesEl?.classList.remove('active');
      } else {
        speedLinesEl?.classList.add('active');
      }
      if (this._clashBeat < 4) {
        this._clashBeat = 4;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
      }

      // Gengarjoe lunges forward (-1.6 -> -0.55) then holds (-1.05)
      let specX = -1.05;
      let specZ = -0.28;
      let specY = STAGE_Y;
      if (lt < 0.36) {
        const u = lt / 0.36;
        const ease = 1 - Math.pow(1 - u, 2);
        specX = THREE.MathUtils.lerp(-1.6, -0.55, ease);
        specZ = THREE.MathUtils.lerp(-0.45, -0.15, ease);
        specY = STAGE_Y + Math.sin(u * Math.PI) * 0.14;
      } else if (lt < 0.85) {
        const u = (lt - 0.36) / 0.49;
        specX = THREE.MathUtils.lerp(-0.55, -1.05, u);
        specZ = THREE.MathUtils.lerp(-0.15, -0.28, u);
      }
      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(specX, specY, specZ);
        this.spectrajoe.root.rotation.y = 0.62;
        this.spectrajoe.root.scale.set(1, 1, 1);
      }

      if (!this._lungeBurstFired && lt >= 0.22) {
        this._lungeBurstFired = true;
        this.vfx?.spawnBurst?.(new THREE.Vector3(-0.3, STAGE_Y + 0.9, -0.05), 'Ghost', 24, 4.4, 0.65);
        audio.playCrit?.();
      }

      // Golemjoe leaps back (+1.6 -> +2.15) to evade, crouches, then charges (+2.15 -> +0.85)
      let gX = 1.6;
      let gZ = 0.45;
      let gY = STAGE_Y;
      let gScaleY = 1;
      let gScaleXZ = 1;

      if (lt < 0.45) {
        const u = Math.max(0, (lt - 0.08) / 0.37);
        const ease = 1 - Math.pow(1 - u, 2);
        gX = THREE.MathUtils.lerp(1.6, 2.15, ease);
        gZ = THREE.MathUtils.lerp(0.45, 0.62, ease);
        gY = STAGE_Y + Math.sin(u * Math.PI) * 0.34;
      } else if (lt < 0.72) {
        const u = (lt - 0.45) / 0.27;
        gX = 2.15;
        gZ = 0.62;
        gScaleY = 1 - 0.12 * Math.sin(u * Math.PI * 0.5);
        gScaleXZ = 1 + 0.07 * Math.sin(u * Math.PI * 0.5);
      } else {
        if (!this._chargeBurstFired) {
          this._chargeBurstFired = true;
          this.golemjoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: false });
          this.vfx?.spawnBurst?.(new THREE.Vector3(1.25, STAGE_Y + 0.85, 0.35), 'Rock', 20, 4.0, 0.55);
        }
        const u = Math.min(1, (lt - 0.72) / 0.58);
        const ease = u * u * (3 - 2 * u);
        gX = THREE.MathUtils.lerp(2.15, 0.85, ease);
        gZ = THREE.MathUtils.lerp(0.62, 0.22, ease);
      }

      if (this.golemjoe) {
        this.golemjoe.root.position.set(gX, gY, gZ);
        this.golemjoe.root.rotation.y = -0.82;
        this.golemjoe.root.scale.set(gScaleXZ, gScaleY, gScaleXZ);
      }

      this.camPos.set(0.0, STAGE_Y + 1.28, 4.7);
      this.camLook.set(0, STAGE_Y + 0.85, 0);
    } else {
      // Shot 5 (4.65 - 5.6s): Final mid-air clash -> white flash cut to Title Screen
      speedLinesEl?.classList.add('active');
      const ft = t - 4.65;
      const fu = Math.min(1, ft / 0.95);
      if (!this._finalClashFired) {
        this._finalClashFired = true;
        this.spectrajoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
        this.golemjoe?.play('Attack', { loop: THREE.LoopOnce, clampWhenFinished: true });
      }
      if (!this._finalImpactFired && ft >= 0.22) {
        this._finalImpactFired = true;
        const center = new THREE.Vector3(0, STAGE_Y + 1.05, 0);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Ghost', 'Rock');
        } else {
          this.vfx?.spawnBurst?.(center, 'Ghost', 22, 4.8, 0.8);
          this.vfx?.spawnBurst?.(center, 'Rock', 22, 4.8, 0.8);
        }
        audio.playSuperEffective?.();
      }

      const leapU = Math.min(1, ft / 0.42);
      const leapEase = 1 - Math.pow(1 - leapU, 2);
      const airY = Math.sin(Math.min(1, ft / 0.55) * Math.PI) * 0.42;

      if (this.spectrajoe) {
        this.spectrajoe.root.position.set(
          THREE.MathUtils.lerp(-1.05, -0.72, leapEase),
          STAGE_Y + airY,
          THREE.MathUtils.lerp(-0.28, -0.18, leapEase)
        );
        this.spectrajoe.root.rotation.y = 0.62;
      }
      if (this.golemjoe) {
        this.golemjoe.root.position.set(
          THREE.MathUtils.lerp(0.85, 0.72, leapEase),
          STAGE_Y + airY,
          THREE.MathUtils.lerp(0.22, 0.18, leapEase)
        );
        this.golemjoe.root.rotation.y = -0.82;
        this.golemjoe.root.scale.set(1, 1, 1);
      }

      const shake = ft >= 0.2 && ft <= 0.65 ? Math.sin(ft * 64) * 0.04 : 0;
      const zoomEase = 1 - Math.pow(1 - fu, 2);
      this.camPos.set(shake, STAGE_Y + THREE.MathUtils.lerp(1.22, 1.0, zoomEase), THREE.MathUtils.lerp(4.65, 3.65, zoomEase));
      this.camLook.set(shake * 0.4, STAGE_Y + 0.92, 0);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    if (t >= CLASH_DURATION) {
      this._setPhase('title');
    }
  }

  _updateTitle(dt) {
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

    if (this.trainer) {
      this.trainer.update(dt);
      this.trainer.root.position.set(1.05, STAGE_Y, 0.2);
      this.trainer.root.rotation.y = -0.28;
    }

    const activeModel = this.showcaseModels[this.showcaseIdx];
    if (activeModel) {
      activeModel.inst.update(dt);
      activeModel.inst.root.rotation.y = 0.35;
    }

    if (this.showcaseModels.length > 0) {
      if (this.showcaseSlidePhase === 'hold') {
        this.showcaseTimer += dt;
        if (activeModel) {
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
        if (activeModel) {
          activeModel.inst.root.position.set(THREE.MathUtils.lerp(-1.05, -5.5, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          if (activeModel) activeModel.inst.root.visible = false;
          this.showcaseIdx = (this.showcaseIdx + 1) % this.showcaseModels.length;
          const next = this.showcaseModels[this.showcaseIdx];
          if (next) {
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
        if (current) {
          current.inst.root.position.set(THREE.MathUtils.lerp(4.5, -1.05, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          this.showcaseSlidePhase = 'hold';
          this.showcaseTimer = 0;
        }
      }
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  update(dt, _elapsed) {
    if (!this.isOpen) return;
    this.phaseTime += dt;

    if (this.phase === 'stinger') {
      const flashEl = this.el.querySelector('#pkred-stinger-flash');
      if (flashEl) {
        if (this.phaseTime >= STINGER_DURATION - 0.22) {
          const fu = Math.min(1, (this.phaseTime - (STINGER_DURATION - 0.22)) / 0.22);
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
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }
}
