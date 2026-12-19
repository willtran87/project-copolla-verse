import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SPECIES, SPECIES_LIST, TM_MOVES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';
import { VfxManager } from '../engine/vfx.js';
import { BattleArenaEnvironment } from '../battle/battleArenaEnv.js';
import { BattleVfxController } from '../battle/battleVfx.js';
import { BESPOKE_SIGNATURE_KEYS, ensureBespokeVfxLoaded } from '../battle/bespokeVfx.js';
import {
  animateSkillTrajectory,
  getSkillChoreography,
  normalizeSkillKey,
} from '../battle/skillChoreography.js';
import './vfxViewer.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

function resolveModelUrl(modelUrl) {
  if (!modelUrl) return '';
  return new URL(appUrl(modelUrl), window.location.origin).href;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const ARENA_ORIGIN = new THREE.Vector3(0, 0, 0);
const PLAYER_POS = new THREE.Vector3(-1.9, 0.02, 2.0);
const WILD_POS = new THREE.Vector3(2.0, 0.02, -2.0);

const BIOME_CONFIG = {
  meadow: { label: 'Meadow', sky: 0xaad6f5, fog: 0xaad6f5, density: 0.011, hemiSky: 0xdbeafe, hemiGround: 0x3b6e38, hemiInt: 0.9, keyCol: 0xfff1d6, keyInt: 1.3 },
  forest: { label: 'Viridian Forest', sky: 0x8cc7a1, fog: 0x6ca882, density: 0.015, hemiSky: 0xbfe3c0, hemiGround: 0x274e2b, hemiInt: 0.84, keyCol: 0xecfccb, keyInt: 1.18 },
  lab: { label: 'Research Lab', sky: 0xc8d2de, fog: 0xc8d2de, density: 0.008, hemiSky: 0xe2e8f0, hemiGround: 0x475569, hemiInt: 0.92, keyCol: 0xf8fafc, keyInt: 1.2 },
  gym: { label: 'Copolla Gym', sky: 0x607085, fog: 0x607085, density: 0.011, hemiSky: 0xdbeafe, hemiGround: 0x334155, hemiInt: 0.88, keyCol: 0xf8fafc, keyInt: 1.22 },
  cave: { label: 'Dark Cave', sky: 0x1e2436, fog: 0x1e2436, density: 0.022, hemiSky: 0x818cf8, hemiGround: 0x1c1917, hemiInt: 0.72, keyCol: 0xe0e7ff, keyInt: 1.05 },
  rock: { label: 'Mt. Moon / Rock', sky: 0xbfad93, fog: 0xb5a38e, density: 0.013, hemiSky: 0xfef3c7, hemiGround: 0x57483a, hemiInt: 0.82, keyCol: 0xfff0d4, keyInt: 1.22 },
  ember: { label: 'Cinnabar Ember', sky: 0xcc6b24, fog: 0x6b2814, density: 0.016, hemiSky: 0xfed7aa, hemiGround: 0x3b1810, hemiInt: 0.76, keyCol: 0xffedd5, keyInt: 1.22 },
  water: { label: 'Sea Route', sky: 0x82c7eb, fog: 0x7fc4e8, density: 0.012, hemiSky: 0xe0f2fe, hemiGround: 0x0c4a6e, hemiInt: 0.9, keyCol: 0xf8fafc, keyInt: 1.25 },
  frost: { label: 'Seafoam Frost', sky: 0xaecae0, fog: 0xaecae0, density: 0.013, hemiSky: 0xe0f2fe, hemiGround: 0x3b5978, hemiInt: 0.9, keyCol: 0xf0f9ff, keyInt: 1.2 },
  summit: { label: 'Apex Summit', sky: 0x45277a, fog: 0x45277a, density: 0.013, hemiSky: 0xe9d5ff, hemiGround: 0x2e1065, hemiInt: 0.86, keyCol: 0xfef3c7, keyInt: 1.22 },
};

function buildMoveCatalog() {
  const byNorm = new Map();
  const addMove = (m, source) => {
    if (!m || !m.name) return;
    const norm = normalizeSkillKey(m.name);
    if (!norm || norm === 'struggle') return;
    if (!byNorm.has(norm)) {
      byNorm.set(norm, {
        key: norm,
        id: m.id || norm,
        name: m.name,
        type: m.type || 'Normal',
        category: m.category || (m.power > 0 ? 'physical' : 'status'),
        power: m.power ?? 0,
        statusEffect: m.statusEffect || null,
        desc: m.desc || source || '',
      });
    }
  };

  for (const sp of SPECIES_LIST) {
    for (const m of sp.moves || []) addMove(m, sp.name);
    for (const e of sp.learnset || []) addMove(e?.move, sp.name);
  }
  for (const tm of Object.values(TM_MOVES || {})) {
    addMove(tm?.move || tm, 'TM Move');
  }
  for (const sigKey of BESPOKE_SIGNATURE_KEYS) {
    if (!byNorm.has(sigKey)) {
      const title = sigKey.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      byNorm.set(sigKey, {
        key: sigKey,
        id: sigKey,
        name: title,
        type: 'Normal',
        category: 'physical',
        power: 65,
        statusEffect: null,
        desc: 'Signature Gen-1 VFX move profile',
      });
    }
  }
  return Array.from(byNorm.values()).sort((a, b) => a.name.localeCompare(b.name));
}

const ALL_MOVES = buildMoveCatalog();
const MOVES_BY_KEY = Object.fromEntries(ALL_MOVES.map((m) => [m.key, m]));
const ALL_TYPES = ['ALL', ...Object.keys(TYPE_COLORS)];

function faceTargetYaw(obj, fromPos, toPos) {
  if (!obj || !fromPos || !toPos) return;
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  if (dx * dx + dz * dz < 1e-8) return;
  obj.rotation.set(0, Math.atan2(dx, dz), 0);
}

class VfxSandboxApp {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.biome = 'meadow';
    this.attackerId = 'blazojoe';
    this.defenderId = 'hydrojoe';
    this.selectedMoveKey = MOVES_BY_KEY.flamethrower ? 'flamethrower' : ALL_MOVES[0]?.key;
    this.typeFilter = 'ALL';
    this.searchQuery = '';
    this.effMult = 1;
    this.isCrit = false;
    this.muteSfx = false;
    this.busy = false;
    this.inspectorOpen = true;

    this.attackerModel = null;
    this.defenderModel = null;
    this._loadToken = 0;

    const params = new URLSearchParams(window.location.search);
    const reqBiome = params.get('biome');
    if (reqBiome && BIOME_CONFIG[reqBiome]) this.biome = reqBiome;
    const reqMove = params.get('move');
    if (reqMove) {
      const n = normalizeSkillKey(reqMove);
      if (MOVES_BY_KEY[n]) this.selectedMoveKey = n;
    }

    this._buildShell();
    this._initThree();
    this._bindEvents();
    this._renderSidebar();
    this.setBiome(this.biome);
    this.selectMove(this.selectedMoveKey);
    this._loadCombatants();
    ensureBespokeVfxLoaded().then(() => {
      this._setStatus('VFX Engine Ready', 'is-ready');
      this._renderInspector();
    });
    this._animate();
  }

  _buildShell() {
    this.rootEl.className = 'vf-shell';
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">Battle VFX Sandbox</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/audio/'))}">Audio ↗</a>
            </div>
            <span id="vf-count">${ALL_MOVES.length} moves</span>
          </div>
        </div>

        <div class="mv-filters">
          <input id="vf-search" class="mv-input" type="search" placeholder="Search move or type..." autocomplete="off" />
          <div id="vf-type-pills" class="iv-cat-pills">
            ${ALL_TYPES.map(
              (t) => `<button type="button" class="mv-btn iv-cat-pill${t === this.typeFilter ? ' active' : ''}" data-type-filter="${escapeHtml(t)}">${escapeHtml(t === 'ALL' ? 'All' : t)}</button>`
            ).join('')}
          </div>
        </div>

        <div id="vf-move-list" class="mv-list" role="listbox" aria-label="Bespoke Moves"></div>
      </aside>

      <main id="vf-stage" class="mv-stage">
        <canvas id="vf-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="vf-hud-biome" class="mv-hud-num">MEADOW</span>
              <span id="vf-hud-move" class="mv-hud-name">Flamethrower</span>
            </div>
            <div id="vf-hud-meta" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="vf-status" class="mv-status-badge is-loading">Loading VFX…</span>
            <button id="vf-inspector-toggle" class="mv-btn active" type="button">Controls</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Replay Move · Click any move to play!</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Quick Action</span>
            <button id="vf-play-btn" class="mv-btn active" type="button">▶ Play Move</button>
            <button id="vf-ball-btn" class="mv-btn" type="button">🔴 Capture Throw</button>
            <button id="vf-sendout-btn" class="mv-btn" type="button">✨ Send-Out</button>
            <button id="vf-faint-btn" class="mv-btn" type="button">💫 Faint</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Camera</span>
            <button class="mv-btn" type="button" data-cam-preset="battle">Battle</button>
            <button class="mv-btn" type="button" data-cam-preset="attacker">Attacker</button>
            <button class="mv-btn" type="button" data-cam-preset="defender">Defender</button>
            <button class="mv-btn" type="button" data-cam-preset="overhead">Overhead</button>
          </div>
        </div>
      </main>

      <aside id="vf-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#vf-count'),
      search: this.rootEl.querySelector('#vf-search'),
      typePills: this.rootEl.querySelector('#vf-type-pills'),
      moveList: this.rootEl.querySelector('#vf-move-list'),
      stage: this.rootEl.querySelector('#vf-stage'),
      canvas: this.rootEl.querySelector('#vf-canvas'),
      hudBiome: this.rootEl.querySelector('#vf-hud-biome'),
      hudMove: this.rootEl.querySelector('#vf-hud-move'),
      hudMeta: this.rootEl.querySelector('#vf-hud-meta'),
      status: this.rootEl.querySelector('#vf-status'),
      inspectorToggle: this.rootEl.querySelector('#vf-inspector-toggle'),
      playBtn: this.rootEl.querySelector('#vf-play-btn'),
      ballBtn: this.rootEl.querySelector('#vf-ball-btn'),
      sendoutBtn: this.rootEl.querySelector('#vf-sendout-btn'),
      faintBtn: this.rootEl.querySelector('#vf-faint-btn'),
      inspector: this.rootEl.querySelector('#vf-inspector'),
    };
  }

  _initThree() {
    const { stage, canvas } = this.els;
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xaad6f5);
    this.scene.fog = new THREE.FogExp2(0xaad6f5, 0.011);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 24.0;
    this.controls.maxPolarAngle = Math.PI * 0.48;

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b6e38, 0.9);
    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.3);
    this.keyLight.position.set(6, 11, 6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.hemiLight, this.keyLight);

    this.battleGroup = new THREE.Group();
    this.scene.add(this.battleGroup);

    this.arenaEnv = new BattleArenaEnvironment(this.battleGroup, ARENA_ORIGIN, PLAYER_POS, WILD_POS);
    this.vfx = new VfxManager(this.scene);
    this.battleVfx = new BattleVfxController(this.scene, this.battleGroup, this.vfx, {
      getPlayerObj: () => this.attackerModel?.root || null,
      getEnemyObj: () => this.defenderModel?.root || null,
      triggerModelHit: (side) => {
        const m = side === 'enemy' ? this.defenderModel : this.attackerModel;
        m?.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: true });
        setTimeout(() => m?.play?.('Idle', { loop: THREE.LoopRepeat }), 480);
      },
    });
    this.battleVfx.prewarm?.();

    this._applyCameraPreset('battle');

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(stage);
    this.clock = new THREE.Clock();
  }

  _bindEvents() {
    this.els.search.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this._renderSidebar();
    });

    this.els.typePills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type-filter]');
      if (!btn) return;
      this.typeFilter = btn.dataset.typeFilter;
      this.els.typePills.querySelectorAll('[data-type-filter]').forEach((el) => {
        el.classList.toggle('active', el.dataset.typeFilter === this.typeFilter);
      });
      this._renderSidebar();
    });

    this.els.moveList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-move-key]');
      if (!btn) return;
      this.selectMove(btn.dataset.moveKey);
      this.playSelectedMove();
    });

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
    });

    this.els.playBtn.addEventListener('click', () => this.playSelectedMove());
    this.els.ballBtn.addEventListener('click', () => this.playCaptureSequence());
    this.els.sendoutBtn.addEventListener('click', () => {
      const m = MOVES_BY_KEY[this.selectedMoveKey];
      this.battleVfx.playSendOut(PLAYER_POS, m?.type || 'Fire');
      if (!this.muteSfx) audio.playBallPoof?.();
    });
    this.els.faintBtn.addEventListener('click', () => {
      const m = MOVES_BY_KEY[this.selectedMoveKey];
      this.battleVfx.playFaint(WILD_POS, m?.type || 'Normal');
      if (!this.muteSfx) audio.playFaint?.();
    });

    this.rootEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => this._applyCameraPreset(btn.dataset.camPreset));
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.playSelectedMove();
      }
    });
  }

  _setStatus(text, tone) {
    this.els.status.textContent = text;
    this.els.status.className = `mv-status-badge ${tone}`;
  }

  _applyCameraPreset(preset) {
    if (preset === 'attacker') {
      this.controls.target.copy(PLAYER_POS).add(new THREE.Vector3(0, 0.7, 0));
      this.camera.position.set(-4.8, 2.3, 4.6);
    } else if (preset === 'defender') {
      this.controls.target.copy(WILD_POS).add(new THREE.Vector3(0, 0.7, 0));
      this.camera.position.set(-0.2, 2.4, 2.4);
    } else if (preset === 'overhead') {
      this.controls.target.set(0.05, 0.4, 0.0);
      this.camera.position.set(0.1, 10.5, 6.2);
    } else {
      this.controls.target.set(0.3, 0.7, -0.3);
      this.camera.position.set(-3.2, 2.9, 6.4);
    }
    this.controls.update();
  }

  setBiome(biomeId) {
    const cfg = BIOME_CONFIG[biomeId] || BIOME_CONFIG.meadow;
    this.biome = biomeId;
    this.arenaEnv.setBiome(biomeId);
    this.scene.background.setHex(cfg.sky);
    this.scene.fog = new THREE.FogExp2(cfg.fog, cfg.density);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiInt;
    this.keyLight.color.setHex(cfg.keyCol);
    this.keyLight.intensity = cfg.keyInt;
    this.els.hudBiome.textContent = cfg.label.toUpperCase();
    this._renderInspector();
  }

  async _loadCombatants() {
    const token = ++this._loadToken;
    const atkSp = SPECIES[this.attackerId] || SPECIES_LIST[0];
    const defSp = SPECIES[this.defenderId] || SPECIES_LIST[1] || SPECIES_LIST[0];

    if (this.attackerModel) {
      this.battleGroup.remove(this.attackerModel.root);
      this.attackerModel.dispose?.();
      this.attackerModel = null;
    }
    if (this.defenderModel) {
      this.battleGroup.remove(this.defenderModel.root);
      this.defenderModel.dispose?.();
      this.defenderModel = null;
    }

    const [atkInst, defInst] = await Promise.all([
      instantiateModel(resolveModelUrl(atkSp.modelUrl), { targetHeight: atkSp.targetHeight || 1.2, castShadow: true, receiveShadow: true }),
      instantiateModel(resolveModelUrl(defSp.modelUrl), { targetHeight: defSp.targetHeight || 1.2, castShadow: true, receiveShadow: true }),
    ]);

    if (token !== this._loadToken) {
      atkInst.dispose?.();
      defInst.dispose?.();
      return;
    }

    atkInst.root.position.copy(PLAYER_POS);
    defInst.root.position.copy(WILD_POS);
    faceTargetYaw(atkInst.root, PLAYER_POS, WILD_POS);
    faceTargetYaw(defInst.root, WILD_POS, PLAYER_POS);
    atkInst.play?.('Idle', { loop: THREE.LoopRepeat });
    defInst.play?.('Idle', { loop: THREE.LoopRepeat });

    this.battleGroup.add(atkInst.root, defInst.root);
    this.attackerModel = atkInst;
    this.defenderModel = defInst;
  }

  _getFilteredMoves() {
    const q = this.searchQuery.trim().toLowerCase();
    return ALL_MOVES.filter((m) => {
      if (this.typeFilter !== 'ALL' && m.type !== this.typeFilter) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q);
    });
  }

  _renderSidebar() {
    const list = this._getFilteredMoves();
    this.els.count.textContent = `${list.length} / ${ALL_MOVES.length}`;
    if (list.length === 0) {
      this.els.moveList.innerHTML = `<div class="mv-empty">No moves match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }
    this.els.moveList.innerHTML = list
      .map((m) => {
        const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
        return `
          <button type="button" class="mv-item${m.key === this.selectedMoveKey ? ' active' : ''}" data-move-key="${escapeHtml(m.key)}">
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(m.name)}</span>
              <span class="mv-item-id">${escapeHtml(m.category)} · ${m.power > 0 ? `${m.power} PWR` : 'Status'}</span>
            </span>
            <span class="mv-type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(m.type)}</span>
          </button>
        `;
      })
      .join('');
  }

  selectMove(key) {
    const m = MOVES_BY_KEY[key] || ALL_MOVES[0];
    if (!m) return;
    this.selectedMoveKey = m.key;
    const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
    const choreo = getSkillChoreography(m);
    this.els.hudMove.textContent = m.name;
    this.els.hudMeta.innerHTML = `
      <span class="mv-type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(m.type)}</span>
      <span class="mv-type-pill" style="background:#1e293b;color:#cbd5e1">${escapeHtml(m.category.toUpperCase())}</span>
      <span class="mv-type-pill" style="background:#1e293b;color:#38bdf8">${escapeHtml(choreo.travelStyle || 'none')}</span>
    `;
    this._renderSidebar();
    this._renderInspector();

    const url = new URL(window.location.href);
    url.searchParams.set('move', m.key);
    url.searchParams.set('biome', this.biome);
    window.history.replaceState(null, '', url);
  }

  async playSelectedMove() {
    if (this.busy) return;
    const move = MOVES_BY_KEY[this.selectedMoveKey];
    if (!move) return;

    this.busy = true;
    this._setStatus(`Playing ${move.name}…`, 'is-loading');

    try {
      await ensureBespokeVfxLoaded();
      const choreo = getSkillChoreography(move);
      if (this.attackerModel) {
        this.attackerModel.root.position.copy(PLAYER_POS);
        faceTargetYaw(this.attackerModel.root, PLAYER_POS, WILD_POS);
        this.attackerModel.play?.(choreo.clip || 'Attack', { loop: THREE.LoopOnce, clampWhenFinished: true, timeScale: choreo.timeScale || 1.15 });
      }

      if (move.category === 'status') {
        this.battleVfx.playStatusMove(move.statusEffect ? 'status' : 'buff', PLAYER_POS, WILD_POS, { style: move.type, move });
        if (!this.muteSfx) audio.playStatus?.(move.statusEffect || 'stat');
        await waitMs(560);
      } else {
        this.battleVfx.playChargeEffect(move, PLAYER_POS, WILD_POS);
        this.battleVfx.playMoveWindup(move, PLAYER_POS, WILD_POS);
        if (choreo.travelStyle && choreo.travelStyle !== 'none') {
          await animateSkillTrajectory(this.attackerModel, this.defenderModel, PLAYER_POS, WILD_POS, choreo.travelStyle, 'forward', false);
        } else {
          await waitMs(220);
        }

        const travelMs = this.battleVfx.playMoveTravel(move, PLAYER_POS, WILD_POS);
        await waitMs(Math.max(120, Math.min(700, travelMs)));

        this.battleVfx.playMoveImpact(move, WILD_POS, { eff: this.effMult, crit: this.isCrit });
        if (!this.muteSfx) {
          if (this.isCrit) audio.playCrit?.();
          else if (this.effMult > 1) audio.playSuperEffective?.();
          else if (this.effMult < 1) audio.playNotVeryEffective?.();
          else audio.playHit?.();
        }

        if (choreo.travelStyle && choreo.travelStyle !== 'none') {
          await animateSkillTrajectory(this.attackerModel, this.defenderModel, PLAYER_POS, WILD_POS, choreo.travelStyle, 'return', false);
        } else {
          await waitMs(260);
        }
      }

      if (this.attackerModel) {
        this.attackerModel.root.position.copy(PLAYER_POS);
        faceTargetYaw(this.attackerModel.root, PLAYER_POS, WILD_POS);
        this.attackerModel.play?.('Idle', { loop: THREE.LoopRepeat });
      }
      if (this.defenderModel) {
        this.defenderModel.root.position.copy(WILD_POS);
        faceTargetYaw(this.defenderModel.root, WILD_POS, PLAYER_POS);
      }
    } finally {
      this.busy = false;
      this._setStatus('VFX Engine Ready', 'is-ready');
    }
  }

  async playCaptureSequence() {
    if (this.busy) return;
    this.busy = true;
    this._setStatus('Playing Capture Throw…', 'is-loading');
    try {
      if (!this.muteSfx) audio.playThrow?.();
      this.battleVfx.playCaptureThrow(PLAYER_POS, WILD_POS, { ballId: 'joeball' });
      await waitMs(480);
      if (!this.muteSfx) audio.playBallPoof?.();
      this.battleVfx.playCaptureAbsorb(WILD_POS, { ballId: 'joeball' });
      await waitMs(380);
      for (let w = 0; w < 2; w++) {
        if (!this.muteSfx) audio.playWobble?.();
        this.battleVfx.playCaptureWobble(WILD_POS, w);
        await waitMs(460);
      }
      if (!this.muteSfx) audio.playCatchSuccess?.();
      this.battleVfx.playCaptureSuccess(WILD_POS);
      await waitMs(520);
    } finally {
      this.busy = false;
      this._setStatus('VFX Engine Ready', 'is-ready');
    }
  }

  _renderInspector() {
    const move = MOVES_BY_KEY[this.selectedMoveKey] || ALL_MOVES[0];
    const choreo = getSkillChoreography(move);
    const spOptions = SPECIES_LIST.map(
      (s) => `<option value="${escapeHtml(s.id)}">#${escapeHtml(s.number || '')} ${escapeHtml(s.name)}</option>`
    ).join('');

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <button id="vf-side-play" class="vf-play-cta" type="button">▶ Play ${escapeHtml(move.name)} VFX</button>
        <p class="mv-lore" style="margin-top:8px;">${escapeHtml(move.desc)}</p>
        <div class="mv-kv-grid">
          <span class="mv-k">Choreography</span><span class="mv-v">${escapeHtml(choreo.travelStyle || 'none')}</span>
          <span class="mv-k">Windup</span><span class="mv-v">${escapeHtml(choreo.windupJuice || '—')}</span>
          <span class="mv-k">Hit Reaction</span><span class="mv-v">${escapeHtml(choreo.hitJuice || 'hit')}</span>
          <span class="mv-k">Anchor</span><span class="mv-v">${escapeHtml(choreo.anchor || 'mouth')}</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Combatants</h2>
        <div class="vf-select-row">
          <label for="vf-atk-select">Attacker (Player Side)</label>
          <select id="vf-atk-select" class="mv-select">${spOptions}</select>
        </div>
        <div class="vf-select-row" style="margin-top:6px;">
          <label for="vf-def-select">Defender (Enemy Side)</label>
          <select id="vf-def-select" class="mv-select">${spOptions}</select>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Arena Biome (All 10)</h2>
        <div class="vf-biome-grid">
          ${Object.entries(BIOME_CONFIG)
            .map(([id, cfg]) => `<button type="button" class="mv-btn${this.biome === id ? ' active' : ''}" data-biome="${escapeHtml(id)}">${escapeHtml(cfg.label)}</button>`)
            .join('')}
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Impact Modifiers</h2>
        <div class="mv-btn-row">
          <button type="button" class="mv-btn${this.effMult === 2 ? ' active' : ''}" data-eff="2">Super Eff (2×)</button>
          <button type="button" class="mv-btn${this.effMult === 1 ? ' active' : ''}" data-eff="1">Normal (1×)</button>
          <button type="button" class="mv-btn${this.effMult === 0.5 ? ' active' : ''}" data-eff="0.5">Resist (½×)</button>
        </div>
        <div class="vf-action-grid" style="margin-top:6px;">
          <button id="vf-crit-btn" type="button" class="mv-btn${this.isCrit ? ' active' : ''}">Critical Hit</button>
          <button id="vf-mute-btn" type="button" class="mv-btn${this.muteSfx ? ' active' : ''}">${this.muteSfx ? 'SFX Muted' : 'SFX On'}</button>
        </div>
      </section>
    `;

    const atkSel = this.els.inspector.querySelector('#vf-atk-select');
    const defSel = this.els.inspector.querySelector('#vf-def-select');
    if (atkSel) {
      atkSel.value = this.attackerId;
      atkSel.addEventListener('change', (e) => {
        this.attackerId = e.target.value;
        this._loadCombatants();
      });
    }
    if (defSel) {
      defSel.value = this.defenderId;
      defSel.addEventListener('change', (e) => {
        this.defenderId = e.target.value;
        this._loadCombatants();
      });
    }

    this.els.inspector.querySelector('#vf-side-play')?.addEventListener('click', () => this.playSelectedMove());
    this.els.inspector.querySelectorAll('[data-biome]').forEach((btn) => {
      btn.addEventListener('click', () => this.setBiome(btn.dataset.biome));
    });
    this.els.inspector.querySelectorAll('[data-eff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.effMult = Number(btn.dataset.eff) || 1;
        this._renderInspector();
      });
    });
    this.els.inspector.querySelector('#vf-crit-btn')?.addEventListener('click', () => {
      this.isCrit = !this.isCrit;
      this._renderInspector();
    });
    this.els.inspector.querySelector('#vf-mute-btn')?.addEventListener('click', () => {
      this.muteSfx = !this.muteSfx;
      this._renderInspector();
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;
    this.attackerModel?.update?.(dt);
    this.defenderModel?.update?.(dt);
    this.arenaEnv?.update?.(dt, elapsed);
    this.vfx?.update?.(dt);
    this.battleVfx?.update?.(dt, elapsed);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const appRoot = document.getElementById('vfx-app');
if (appRoot) new VfxSandboxApp(appRoot);
