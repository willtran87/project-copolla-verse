import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { hasSave, loadSave } from '../engine/saveSystem.js';
import { audio } from '../engine/audio.js';

const STAGE_Y = 120;
const SHOWCASE_IDS = ['pyrojoe', 'voltajoe', 'omnijoe', 'bulbajoe', 'aquajoe'];

function ensureOpeningStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-opening-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-opening-styles';
  style.textContent = `
    :where(.opening-overlay) {
      position: fixed; inset: 0; pointer-events: auto; z-index: 14;
      display: flex; flex-direction: column; justify-content: space-between; align-items: center;
      padding: 28px 24px 36px;
    }
    :where(.opening-stinger) {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; gap: 10px;
    }
    :where(.opening-stinger-title) {
      font-size: clamp(22px, 3.6vw, 38px); font-weight: 900; letter-spacing: 0.14em;
      color: #fef08a; text-shadow: 0 0 28px rgba(250,204,21,0.55);
    }
    :where(.opening-clash-banner) {
      text-align: center; text-shadow: 0 4px 18px rgba(0,0,0,0.65);
    }
    :where(.opening-title-banner) {
      text-align: center; text-shadow: 0 6px 28px rgba(0,0,0,0.7);
    }
    :where(.opening-title-banner h1) {
      margin: 6px 0 4px; font-size: clamp(38px, 6vw, 64px); font-weight: 900; letter-spacing: 0.05em;
      background: linear-gradient(180deg, #fef08a 0%, #f59e0b 55%, #ef4444 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 6px 18px rgba(0,0,0,0.65));
    }
    :where(.opening-version-tag) {
      display: inline-block; padding: 4px 16px; border-radius: 999px;
      background: linear-gradient(135deg, #2563eb, #0ea5e9);
      border: 1px solid rgba(255,255,255,0.45);
      color: #fff; font-size: 13px; font-weight: 900; letter-spacing: 0.18em;
    }
    :where(.opening-press-start) {
      padding: 12px 26px; border-radius: 999px;
      background: rgba(15, 23, 42, 0.85); border: 2px solid #facc15;
      color: #fef08a; font-weight: 900; letter-spacing: 0.14em; font-size: 14px;
      animation: copollaPulse 1.3s ease-in-out infinite;
    }
    @keyframes copollaPulse {
      0%, 100% { transform: scale(1); opacity: 0.92; }
      50% { transform: scale(1.04); opacity: 1; }
    }
    :where(.opening-menu-card) {
      width: min(440px, 94vw);
      background: rgba(15, 23, 42, 0.92);
      border: 2px solid rgba(250, 204, 21, 0.52);
      border-radius: 22px; padding: 18px;
      backdrop-filter: blur(12px);
      box-shadow: 0 24px 64px rgba(0,0,0,0.65);
      display: flex; flex-direction: column; gap: 10px;
    }
    :where(.opening-menu-btn) {
      width: 100%; border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.08); color: #fff;
      border-radius: 13px; padding: 12px 16px;
      font-size: 15px; font-weight: 800; letter-spacing: 0.05em;
      cursor: pointer; text-align: left; display: flex; align-items: center; justify-content: space-between;
      transition: transform 0.12s ease, background 0.12s ease, border-color 0.12s ease;
    }
    :where(.opening-menu-btn:hover) {
      background: rgba(250, 204, 21, 0.18); border-color: #facc15; transform: translateY(-1px);
    }
    :where(.opening-menu-btn.continue-card) {
      flex-direction: column; align-items: stretch; gap: 6px;
      background: rgba(16, 185, 129, 0.16); border-color: rgba(16, 185, 129, 0.55);
    }
    :where(.opening-skip-hint) {
      font-size: 12px; color: rgba(226, 232, 240, 0.78); letter-spacing: 0.06em;
    }
  `;
  document.head.appendChild(style);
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

    this.blazojoe = null;
    this.hydrojoe = null;
    this.showcaseModels = [];
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;

    this.arenaRing = null;
    this.starField = null;

    this._stingerVfxFired = false;
    this._clashVfxFired = false;
    this._clashPulseTimer = 0;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 2.0, 6.2);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.85, 0);

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (this.phase === 'stinger' || this.phase === 'clash') {
          e.preventDefault();
          e.stopPropagation();
          audio.unlock?.();
          this._setPhase('title');
        } else if (this.phase === 'title') {
          e.preventDefault();
          e.stopPropagation();
          audio.unlock?.();
          this._setPhase('menu');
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
    // Deep indigo stadium dome (unaffected by scene fog)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(36, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x070b1a, side: THREE.BackSide, fog: false })
    );
    dome.position.set(0, STAGE_Y, 0);
    this.group.add(dome);

    // Glowing arena platform
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(5.8, 6.4, 0.36, 40),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.25, flatShading: true })
    );
    stage.position.set(0, STAGE_Y - 0.18, 0);
    stage.receiveShadow = true;
    this.group.add(stage);

    this.arenaRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.06, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.72 })
    );
    this.arenaRing.rotation.x = Math.PI / 2;
    this.arenaRing.position.set(0, STAGE_Y + 0.04, 0);
    this.group.add(this.arenaRing);

    // Starfield particles around stage
    const starCount = 120;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 7 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.25) * 10;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = STAGE_Y + y;
      positions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfef08a, size: 0.16, transparent: true, opacity: 0.85, fog: false })
    );
    this.group.add(this.starField);

    // Accent lights inside stage group
    const fireLight = new THREE.PointLight(0xff6b2b, 3.2, 16);
    fireLight.position.set(-3.2, STAGE_Y + 2.4, 2.0);
    const waterLight = new THREE.PointLight(0x38bdf8, 3.2, 16);
    waterLight.position.set(3.2, STAGE_Y + 2.4, 2.0);
    const keyLight = new THREE.PointLight(0xfef08a, 2.6, 18);
    keyLight.position.set(0, STAGE_Y + 4.5, 3.5);
    this.group.add(fireLight, waterLight, keyLight);

    const blazoUrl = SPECIES.blazojoe?.modelUrl || '/models/creatures/blazojoe.glb';
    const hydroUrl = SPECIES.hydrojoe?.modelUrl || '/models/creatures/hydrojoe.glb';

    const [blazo, hydro, ...showcase] = await Promise.all([
      instantiateModel(blazoUrl, { targetHeight: (SPECIES.blazojoe?.targetHeight || 1.42) * 1.35 }),
      instantiateModel(hydroUrl, { targetHeight: (SPECIES.hydrojoe?.targetHeight || 1.35) * 1.35 }),
      ...SHOWCASE_IDS.map((id) =>
        instantiateModel(SPECIES[id]?.modelUrl || `/models/creatures/${id}.glb`, {
          targetHeight: (SPECIES[id]?.targetHeight || 1.15) * 1.3,
        })
      ),
    ]);

    blazo.root.visible = false;
    hydro.root.visible = false;
    this.group.add(blazo.root, hydro.root);
    this.blazojoe = blazo;
    this.hydrojoe = hydro;

    this.showcaseModels = SHOWCASE_IDS.map((id, i) => {
      const inst = showcase[i];
      inst.root.position.set(0, STAGE_Y + 0.04, 0);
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
    audio.playMusic?.('title');
    this._setPhase('stinger');
  }

  hide() {
    this.isOpen = false;
    this.group.visible = false;
    this.el.classList.add('hidden');
    this.vfx?.clear?.();
  }

  _setPhase(nextPhase) {
    this.phase = nextPhase;
    this.phaseTime = 0;
    this._stingerVfxFired = false;
    this._clashVfxFired = false;
    this._clashPulseTimer = 0;

    if (this.blazojoe) this.blazojoe.root.visible = nextPhase === 'clash';
    if (this.hydrojoe) this.hydrojoe.root.visible = nextPhase === 'clash';

    const showShowcase = nextPhase === 'title' || nextPhase === 'menu';
    this.showcaseModels.forEach((m, i) => {
      m.inst.root.visible = showShowcase && i === this.showcaseIdx;
      if (m.inst.root.visible) m.inst.play('Idle');
    });

    if (nextPhase === 'stinger') {
      audio.playIntroChime?.();
      this.camPos.set(0, STAGE_Y + 2.3, 7.4);
      this.camLook.set(0, STAGE_Y + 1.0, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    } else if (nextPhase === 'clash') {
      audio.playEncounter?.();
      if (this.blazojoe) {
        this.blazojoe.root.position.set(-2.35, STAGE_Y, 0.35);
        this.blazojoe.root.rotation.y = 0.72;
        this.blazojoe.play('Attack');
      }
      if (this.hydrojoe) {
        this.hydrojoe.root.position.set(2.35, STAGE_Y, 0.35);
        this.hydrojoe.root.rotation.y = -0.72;
        this.hydrojoe.play('Attack');
      }
    } else if (nextPhase === 'title') {
      this.vfx?.clear?.();
      audio.playSelect?.();
      this.camPos.set(0, STAGE_Y + 1.45, 4.4);
      this.camLook.set(0, STAGE_Y + 0.78, 0);
    } else if (nextPhase === 'menu') {
      audio.playMenuOpen?.() ?? audio.playSelect?.();
      this.camPos.set(-1.1, STAGE_Y + 1.4, 4.6);
      this.camLook.set(-0.35, STAGE_Y + 0.78, 0);
    }

    this._render();
  }

  _resolveSaveSummary() {
    if (this.saveSummary && typeof this.saveSummary === 'object') {
      if (this.saveSummary.hasSave === false) return null;
      if (this.saveSummary.party?.length > 0 || this.saveSummary.hasSave) return this.saveSummary;
    }
    if (hasSave()) {
      const saved = loadSave();
      if (saved && saved.party?.length > 0) return saved;
    }
    return null;
  }

  _render() {
    if (!this.isOpen) return;

    if (this.phase === 'stinger') {
      this.el.innerHTML = `
        <div></div>
        <div class="opening-stinger">
          <div class="brand-badge">★ ★ ★</div>
          <div class="opening-stinger-title">COPOLLA FREAK • JOE-VERSE PRESENTS</div>
        </div>
        <div class="opening-skip-hint">Click or press Space / Enter to skip</div>
      `;
      return;
    }

    if (this.phase === 'clash') {
      this.el.innerHTML = `
        <div class="opening-clash-banner">
          <div class="brand-badge">BLAZOJOE VS HYDROJOE</div>
        </div>
        <div></div>
        <div class="opening-skip-hint">Click or press Space / Enter to skip</div>
      `;
      return;
    }

    if (this.phase === 'title') {
      const sp = SPECIES[SHOWCASE_IDS[this.showcaseIdx]] || SPECIES.pyrojoe;
      const tc = TYPE_COLORS[sp.type] || TYPE_COLORS.Normal;
      this.el.innerHTML = `
        <div class="opening-title-banner">
          <div class="brand-badge">3D POKÉMON-STYLE RPG • 18 JOE-FACED CREATURES</div>
          <h1>COPOLLA-VERSE</h1>
          <div class="opening-version-tag">JOE VERSION</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:12px">
          <div class="counter-pill" style="pointer-events:none">
            <span>Featuring</span>
            <strong>${sp.name}</strong>
            <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${sp.type}</span>
          </div>
          <button type="button" class="opening-press-start" id="btn-press-start">
            PRESS START / CLICK TO CONTINUE
          </button>
        </div>
      `;
      this.el.querySelector('#btn-press-start')?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock?.();
        this._setPhase('menu');
      });
      return;
    }

    // 'menu'
    const saved = this._resolveSaveSummary();
    const continueHtml = saved
      ? (() => {
          const lead = saved.lead || saved.party?.[0];
          const badges = saved.badgeCount ?? saved.badges?.size ?? saved.badges?.length ?? 0;
          const caught = saved.caughtCount ?? saved.joedexCaught?.size ?? saved.joedexCaught?.length ?? 0;
          const money = saved.money ?? 0;
          const playerName = saved.playerName || 'Joe';
          return `
            <button type="button" class="opening-menu-btn continue-card" id="btn-menu-continue">
              <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
                <span>▶ CONTINUE</span>
                <span class="type-pill" style="background:#10b981;color:#fff">${playerName}</span>
              </div>
              <div class="muted" style="font-size:12px;color:#d1fae5">
                ${lead ? `${lead.name} Lv.${lead.level} • ` : ''}Badges: ${badges}/3 • Joedex: ${caught}/${SPECIES_LIST.length} • ₽${money.toLocaleString()}
              </div>
            </button>
          `;
        })()
      : '';

    this.el.innerHTML = `
      <div class="opening-title-banner">
        <h1>COPOLLA-VERSE</h1>
        <div class="opening-version-tag">JOE VERSION</div>
      </div>
      <div class="opening-menu-card" role="menu" aria-label="Main Menu">
        ${continueHtml}
        <button type="button" class="opening-menu-btn" id="btn-menu-newgame">
          <span>✨ NEW GAME</span>
          <span class="muted">Start a fresh adventure</span>
        </button>
        <button type="button" class="opening-menu-btn" id="btn-menu-options">
          <span>⚙️ OPTIONS</span>
          <span class="muted">Speed, Audio &amp; Graphics</span>
        </button>
        <button type="button" class="opening-menu-btn" id="btn-menu-replay">
          <span>🎬 REPLAY INTRO</span>
          <span class="muted">Watch Blazojoe vs Hydrojoe</span>
        </button>
      </div>
    `;

    this.el.querySelector('#btn-menu-continue')?.addEventListener('click', () => {
      audio.unlock?.();
      audio.playSelect?.();
      this.handlers.onContinue?.();
    });

    this.el.querySelector('#btn-menu-newgame')?.addEventListener('click', () => {
      audio.unlock?.();
      audio.playSelect?.();
      this.handlers.onNewGame?.();
    });

    this.el.querySelector('#btn-menu-options')?.addEventListener('click', () => {
      audio.unlock?.();
      audio.playSelect?.();
      this.handlers.onOptions?.();
    });

    this.el.querySelector('#btn-menu-replay')?.addEventListener('click', () => {
      audio.unlock?.();
      audio.playSelect?.();
      this._setPhase('stinger');
      this.handlers.onReplayIntro?.();
    });
  }

  update(dt, elapsed) {
    if (!this.isOpen) return;
    this.phaseTime += dt;

    if (this.arenaRing) {
      this.arenaRing.rotation.z = elapsed * 0.4;
    }
    if (this.starField) {
      this.starField.rotation.y = elapsed * 0.08;
    }

    if (this.phase === 'stinger') {
      if (!this._stingerVfxFired && this.phaseTime >= 0.14) {
        this._stingerVfxFired = true;
        this.vfx?.spawnBurst?.(new THREE.Vector3(0, STAGE_Y + 1.25, 0), 'Evolve', 34, 4.6, 1.15);
      }
      this.camPos.set(Math.sin(this.phaseTime * 0.6) * 0.9, STAGE_Y + 1.9, 7.2 - this.phaseTime * 0.7);
      this.camLook.set(0, STAGE_Y + 1.0, 0);
      this.camera.position.lerp(this.camPos, Math.min(1, dt * 4));
      this.camera.lookAt(this.camLook);

      if (this.phaseTime >= 2.0) {
        this._setPhase('clash');
      }
      return;
    }

    if (this.phase === 'clash') {
      const t = this.phaseTime;
      const lungeProgress = Math.min(1, t / 0.95);
      const ease = 1 - Math.pow(1 - lungeProgress, 3);
      const offsetX = THREE.MathUtils.lerp(2.4, 0.96, ease);
      const bob = Math.sin(t * 7.5) * 0.08;

      if (this.blazojoe) {
        this.blazojoe.update(dt);
        this.blazojoe.root.position.set(-offsetX, STAGE_Y + Math.abs(bob) * 0.5, 0.3);
        this.blazojoe.root.rotation.y = 0.72 + Math.sin(t * 3.0) * 0.12;
      }
      if (this.hydrojoe) {
        this.hydrojoe.update(dt);
        this.hydrojoe.root.position.set(offsetX, STAGE_Y + Math.abs(bob) * 0.5, 0.3);
        this.hydrojoe.root.rotation.y = -0.72 - Math.sin(t * 3.0) * 0.12;
      }

      if (!this._clashVfxFired && t >= 0.68) {
        this._clashVfxFired = true;
        const center = new THREE.Vector3(0, STAGE_Y + 0.95, 0.35);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Fire', 'Water');
        } else {
          this.vfx?.spawnBurst?.(center, 'Fire', 22, 4.5, 0.7);
          this.vfx?.spawnBurst?.(center, 'Water', 22, 4.5, 0.7);
        }
        audio.playSuperEffective?.();
      }

      this._clashPulseTimer += dt;
      if (t > 0.95 && this._clashPulseTimer >= 0.85) {
        this._clashPulseTimer = 0;
        const center = new THREE.Vector3(0, STAGE_Y + 0.95, 0.35);
        if (typeof this.vfx?.spawnClash === 'function') {
          this.vfx.spawnClash(center, 'Fire', 'Water');
        } else {
          this.vfx?.spawnBurst?.(center, 'Fire', 12, 3.8, 0.55);
          this.vfx?.spawnBurst?.(center, 'Water', 12, 3.8, 0.55);
        }
        this.blazojoe?.play('Attack');
        this.hydrojoe?.play('Attack');
      }

      // Dynamic camera sweep during clash
      const sweepAngle = -0.45 + (t / 4.2) * 0.9;
      const dist = t < 0.8 ? 5.8 - t * 1.4 : 4.7 + Math.sin(t * 2.2) * 0.35;
      this.camPos.set(Math.sin(sweepAngle) * dist, STAGE_Y + 1.55 + Math.cos(t * 1.6) * 0.25, Math.cos(sweepAngle) * dist);
      this.camLook.set(0, STAGE_Y + 0.85, 0.2);
      this.camera.position.lerp(this.camPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.camLook);

      if (t >= 4.2) {
        this._setPhase('title');
      }
      return;
    }

    // 'title' or 'menu' showcase rotation
    this.showcaseTimer += dt;
    if (this.showcaseTimer >= 3.2 && this.showcaseModels.length > 0) {
      this.showcaseTimer = 0;
      const prev = this.showcaseModels[this.showcaseIdx];
      if (prev) prev.inst.root.visible = false;
      this.showcaseIdx = (this.showcaseIdx + 1) % this.showcaseModels.length;
      const next = this.showcaseModels[this.showcaseIdx];
      if (next) {
        next.inst.root.visible = true;
        next.inst.play('Idle');
      }
      if (this.phase === 'title') {
        this._render();
      }
    }

    const activeModel = this.showcaseModels[this.showcaseIdx];
    if (activeModel) {
      activeModel.inst.update(dt);
      activeModel.inst.root.rotation.y += dt * 0.72;
    }

    this.camera.position.lerp(this.camPos, Math.min(1, dt * 5));
    this.camera.lookAt(this.camLook);
  }
}
