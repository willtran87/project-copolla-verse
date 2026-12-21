import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SPECIES_LIST } from '../data/creatures.js';
import { instantiateModel, JUICE_DURATIONS, preloadModel } from '../engine/assetLoader.js';
import { VfxManager } from '../engine/vfx.js';
import {
  buildFishingRod,
  buildFishingWaterRig,
  buildMountedBicycle,
  buildSurfboardRig,
  ROD_VISUAL_PALETTES,
  updateFishingLineGeometry,
} from '../engine/playerProps.js';
import { NPC_MODELS } from './npcCatalog.js';
import './modelViewer.css';
import './animationsViewer.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world|animations))?(?:\/index\.html)?\/?$/i,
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

const FPS = 30;
const BIKE_WHEEL_RADIUS = 0.25;
const BIKE_SIM_SPEED = 4.6;
const WATER_SURFACE_Y = 0.02;

const LIGHTING_PRESETS = {
  studio: {
    label: 'Studio',
    hemiSky: 0xe0f2fe,
    hemiGround: 0x26324d,
    hemiIntensity: 1.15,
    keyColor: 0xfff5e0,
    keyIntensity: 1.85,
    keyPos: [3.2, 5.2, 4.0],
    fillColor: 0xbfd9ff,
    fillIntensity: 0.7,
    fillPos: [-3.5, 2.2, 2.6],
    rimColor: 0x7dd3fc,
    rimIntensity: 1.15,
    rimPos: [-2.0, 3.4, -4.0],
    exposure: 1.05,
  },
  overworld: {
    label: 'Overworld',
    hemiSky: 0xf0f9ff,
    hemiGround: 0x3b6e38,
    hemiIntensity: 1.08,
    keyColor: 0xfff5db,
    keyIntensity: 1.65,
    keyPos: [4.5, 7.0, 3.6],
    fillColor: 0xdbeafe,
    fillIntensity: 0.4,
    fillPos: [-3.0, 2.0, 2.0],
    rimColor: 0xfef3c7,
    rimIntensity: 0.55,
    rimPos: [-2.4, 3.0, -3.6],
    exposure: 1.08,
  },
  dramatic: {
    label: 'Dramatic',
    hemiSky: 0x475569,
    hemiGround: 0x090d16,
    hemiIntensity: 0.55,
    keyColor: 0xffedd5,
    keyIntensity: 2.35,
    keyPos: [2.8, 4.4, 2.6],
    fillColor: 0x38bdf8,
    fillIntensity: 0.45,
    fillPos: [-3.6, 1.4, 1.8],
    rimColor: 0xf97316,
    rimIntensity: 1.75,
    rimPos: [-1.8, 3.2, -3.8],
    exposure: 1.1,
  },
};

const BG_SWATCHES = [
  { id: 'slate', label: 'Slate Studio', hex: '#141c2f' },
  { id: 'charcoal', label: 'Dark Charcoal', hex: '#0d1117' },
  { id: 'sky', label: 'Sky Blue', hex: '#7fc8f8' },
  { id: 'light', label: 'Soft Light', hex: '#e2e8f0' },
];

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2];

const ITEM_ANIM_MODELS = [
  {
    id: 'joeball',
    name: 'Joeball (Throw Prop)',
    subtitle: 'Root battle throw ball',
    modelUrl: '/models/joeball.glb',
    targetHeight: 0.72,
  },
  {
    id: 'item_joeball',
    name: 'Joeball (Item)',
    subtitle: 'Classic Pokéball variant',
    modelUrl: '/models/items/joeball.glb',
    targetHeight: 0.72,
  },
  {
    id: 'great_joeball',
    name: 'Great Joeball',
    subtitle: 'Enhanced capture ball',
    modelUrl: '/models/items/great_joeball.glb',
    targetHeight: 0.72,
  },
  {
    id: 'ultra_joeball',
    name: 'Ultra Joeball',
    subtitle: 'High-rate capture ball',
    modelUrl: '/models/items/ultra_joeball.glb',
    targetHeight: 0.72,
  },
  {
    id: 'master_joeball',
    name: 'Master Joeball',
    subtitle: 'Guaranteed capture ball',
    modelUrl: '/models/items/master_joeball.glb',
    targetHeight: 0.72,
  },
  {
    id: 'safari_joeball',
    name: 'Safari Joeball',
    subtitle: 'Safari Zone capture ball',
    modelUrl: '/models/items/safari_joeball.glb',
    targetHeight: 0.72,
  },
];

function buildCatalog() {
  const entries = [];
  const trainer = NPC_MODELS.find((m) => m.id === 'trainer');
  if (trainer) {
    entries.push({
      key: 'Player:trainer',
      id: 'trainer',
      category: 'Player',
      name: trainer.name,
      subtitle: '9 clips · Bike, Fishing, Surf rigs',
      modelUrl: trainer.modelUrl,
      targetHeight: trainer.targetHeight || 1.58,
    });
  }
  for (const m of NPC_MODELS) {
    if (m.id === 'trainer') continue;
    entries.push({
      key: `NPCs:${m.id}`,
      id: m.id,
      category: 'NPCs',
      name: m.name,
      subtitle: `${m.category} · ${m.role}`,
      modelUrl: m.modelUrl,
      targetHeight: m.targetHeight || 1.6,
    });
  }
  for (const sp of SPECIES_LIST) {
    entries.push({
      key: `Copollamon:${sp.id}`,
      id: sp.id,
      category: 'Copollamon',
      name: `#${String(sp.dexNum ?? 0).padStart(3, '0')} ${sp.name}`,
      subtitle: (sp.types || []).join(' / ') || 'Copollamon',
      modelUrl: `/models/creatures/${sp.id}.glb`,
      targetHeight: sp.height || 1.25,
    });
  }
  for (const it of ITEM_ANIM_MODELS) {
    entries.push({
      key: `Items:${it.id}`,
      id: it.id,
      category: 'Items',
      name: it.name,
      subtitle: it.subtitle,
      modelUrl: it.modelUrl,
      targetHeight: it.targetHeight,
    });
  }
  return entries;
}

const CATALOG = buildCatalog();
const CATALOG_BY_KEY = Object.fromEntries(CATALOG.map((e) => [e.key, e]));
const CATEGORIES = ['Player', 'NPCs', 'Copollamon', 'Items'];
const JUICE_KEYS = Object.keys(JUICE_DURATIONS);

const PLAYER_PRESETS = [
  { id: 'joe_bike', label: 'Bike Riding', category: 'Player', entryId: 'trainer', clip: 'Bike', prop: 'bike', loop: true },
  { id: 'joe_bike_idle', label: 'Bike Idle', category: 'Player', entryId: 'trainer', clip: 'BikeIdle', prop: 'bike', loop: true },
  { id: 'joe_fish', label: 'Fishing Sequence', category: 'Player', entryId: 'trainer', clip: 'FishCast', prop: 'fish', rod: 'super_rod', fishSeq: true },
  { id: 'joe_surf', label: 'Surfboard', category: 'Player', entryId: 'trainer', clip: 'Idle', prop: 'surf', loop: true },
  { id: 'joe_throw', label: 'Throw', category: 'Player', entryId: 'trainer', clip: 'Throw', prop: 'none', loop: false },
  { id: 'joe_run', label: 'Sprint Run', category: 'Player', entryId: 'trainer', clip: 'Run', prop: 'none', loop: true },
];

class AnimationsViewerApp {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.activeCategory = 'Player';
    this.searchQuery = '';
    this.juiceQuery = '';
    this.activePresetId = null;
    this.selectedEntry = CATALOG_BY_KEY['Player:trainer'] || CATALOG[0];

    this.currentInst = null;
    this.currentAction = null;
    this.currentClips = [];
    this.activeClipName = 'Idle';
    this.activeJuiceKind = null;
    this.activeJuiceTimer = 0;

    this.paused = false;
    this.loopMode = true;
    this.speed = 1;
    this.autoRotate = false;
    this.showBounds = false;
    this.showAxes = false;
    this.showSkeleton = false;
    this.inspectorOpen = true;
    this.lightingPreset = 'studio';
    this.bgId = 'slate';

    // Joe prop staging
    this.propMode = 'none'; // 'none' | 'bike' | 'fish' | 'surf'
    this.rodId = 'super_rod';
    this.fishSequenceActive = false;
    this.fishPhase = 'wait'; // 'cast' | 'wait' | 'bite'
    this.fishSeqElapsed = 0;
    this.fishPhaseElapsed = 0;
    this.fishSplashFired = false;
    this.fishBiteSplashAccum = 0;
    this.bikeRig = null;
    this.surfRig = null;
    this.rodRig = null;
    this.waterRig = null;
    this.skeletonHelper = null;

    this.currentBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1.6, 0.5));
    this.modelStats = { bones: 0, tris: 0, mats: 0 };
    this.loadToken = 0;
    this.disposed = false;
    this.elapsed = 0;

    this._bobberTarget = new THREE.Vector3(-0.24, WATER_SURFACE_Y + 0.04, 2.35);
    this._bobberPos = new THREE.Vector3().copy(this._bobberTarget);
    this._tipWorld = new THREE.Vector3();

    this._buildDom();
    this._initThree();
    this._bindEvents();
    this._renderPresets();
    this._renderCategoryPills();
    this._renderSidebar();
    this._renderJuiceGrid();
    this._applyInitialUrlParams();
  }

  _buildDom() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">Animation Studio</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <div class="av-sidebar-nav">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">← Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/npcs/'))}">NPCs</a>
            </div>
          </div>
          <input class="mv-search" id="av-search" type="search" placeholder="Search 214 animated rigs…" autocomplete="off" />
          <div class="av-cat-pills" id="av-cat-pills"></div>
          <div class="mv-count" id="av-count"></div>
        </div>

        <div class="av-presets">
          <span class="av-presets-label">Featured Joe Rigs</span>
          <div class="av-presets-grid" id="av-presets-grid"></div>
        </div>

        <div class="mv-list" id="av-list"></div>
      </aside>

      <main class="mv-stage" id="av-stage">
        <div class="mv-viewport" id="av-viewport">
          <canvas class="mv-canvas" id="av-canvas"></canvas>

          <div class="mv-hud-top">
            <div class="mv-hud-card">
              <div class="mv-hud-title">
                <span class="av-badge-chip" id="av-hud-cat">Player</span>
                <span class="mv-hud-name" id="av-hud-name">Player Trainer (Joe)</span>
                <span class="mv-hud-id" id="av-hud-id">trainer</span>
              </div>
              <span class="mv-status-badge is-loading" id="av-status">Loading…</span>
            </div>
            <div class="mv-hud-actions">
              <button class="mv-btn" id="av-prev-btn" type="button" title="Previous rig">‹</button>
              <button class="mv-btn" id="av-next-btn" type="button" title="Next rig">›</button>
              <button class="mv-btn active" id="av-inspector-toggle" type="button">Inspector</button>
            </div>
          </div>

          <div class="av-prop-hud hidden" id="av-prop-hud">
            <span class="av-prop-label">Joe Rig</span>
            <button class="mv-btn" data-prop="none" type="button">None</button>
            <button class="mv-btn" data-prop="bike" type="button">Bike</button>
            <button class="mv-btn" data-prop="fish" type="button">Fishing</button>
            <button class="mv-btn" data-prop="surf" type="button">Surf</button>
            <select class="av-rod-select hidden" id="av-rod-select" aria-label="Fishing rod variant">
              <option value="old_rod">Old Rod</option>
              <option value="good_rod">Good Rod</option>
              <option value="super_rod" selected>Super Rod</option>
            </select>
            <button class="mv-btn av-seq-btn hidden" id="av-fish-seq-btn" type="button">▶ Cast → Wait → Bite</button>
          </div>

          <div class="av-transport">
            <div class="av-scrubber-row">
              <span class="av-clip-pill" id="av-clip-pill">Idle</span>
              <input class="av-scrubber" id="av-scrubber" type="range" min="0" max="1000" value="0" aria-label="Timeline scrubber" />
              <span class="av-timecode" id="av-timecode"><strong>0.00s</strong> / 0.00s · 0/0f</span>
            </div>
            <div class="av-transport-row">
              <button class="mv-btn active" id="av-play-btn" type="button" title="Play/Pause (Space)">Pause</button>
              <button class="mv-btn" id="av-step-back" type="button" title="Step -1 frame ([)">-1f</button>
              <button class="mv-btn" id="av-step-fwd" type="button" title="Step +1 frame (])">+1f</button>
              <button class="mv-btn" id="av-restart-btn" type="button" title="Restart clip (R)">↺</button>
              <button class="mv-btn active" id="av-loop-btn" type="button">Loop</button>
              <div class="av-speed-group" id="av-speed-group">
                ${SPEED_OPTIONS.map(
                  (s) =>
                    `<button class="mv-btn av-speed-btn${s === 1 ? ' active' : ''}" data-speed="${s}" type="button">${s}×</button>`
                ).join('')}
              </div>
              <span class="av-spacer"></span>
              <button class="mv-btn" id="av-cam-reset" type="button">3/4</button>
              <button class="mv-btn" data-cam="front" type="button">Front</button>
              <button class="mv-btn" data-cam="side" type="button">Side</button>
              <button class="mv-btn" data-cam="back" type="button">Back</button>
              <button class="mv-btn" data-cam="top" type="button">Top</button>
              <span class="av-shortcuts">Space · [ ] · R</span>
            </div>
          </div>
        </div>
      </main>

      <aside class="mv-inspector" id="av-inspector">
        <div class="mv-inspector-section">
          <div class="mv-section-title">Skeletal Clips <span id="av-clip-count">(0)</span></div>
          <div class="av-clip-list" id="av-clip-list"></div>
        </div>

        <div class="mv-inspector-section">
          <div class="mv-section-title">Procedural Juice <span id="av-juice-count">(${JUICE_KEYS.length})</span></div>
          <input class="av-juice-search" id="av-juice-search" type="search" placeholder="Filter battle juice…" autocomplete="off" />
          <div class="av-juice-grid" id="av-juice-grid"></div>
          <p class="av-inspector-note">Triggers whole-body &amp; bone battle juice via <code>inst.triggerJuice()</code>.</p>
        </div>

        <div class="mv-inspector-section">
          <div class="mv-section-title">Stage Helpers</div>
          <div class="mv-btn-grid">
            <button class="mv-btn" id="av-skeleton-btn" type="button">Skeleton</button>
            <button class="mv-btn" id="av-bounds-btn" type="button">Bounds</button>
            <button class="mv-btn" id="av-axes-btn" type="button">Axes</button>
            <button class="mv-btn" id="av-rotate-btn" type="button">Orbit</button>
          </div>
        </div>

        <div class="mv-inspector-section">
          <div class="mv-section-title">Lighting</div>
          <div class="mv-btn-grid" id="av-light-group">
            ${Object.entries(LIGHTING_PRESETS)
              .map(
                ([k, p]) =>
                  `<button class="mv-btn${k === this.lightingPreset ? ' active' : ''}" data-light="${k}" type="button">${escapeHtml(p.label)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="mv-inspector-section">
          <div class="mv-section-title">Background</div>
          <div class="mv-swatch-row" id="av-bg-group">
            ${BG_SWATCHES.map(
              (s) =>
                `<button class="mv-swatch${s.id === this.bgId ? ' active' : ''}" data-bg="${s.id}" title="${escapeHtml(s.label)}" style="background:${s.hex}" type="button"></button>`
            ).join('')}
          </div>
        </div>

        <div class="mv-inspector-section">
          <div class="mv-section-title">Rig Telemetry</div>
          <div class="mv-stat-grid">
            <div class="mv-stat"><span class="mv-stat-label">Bones</span><span class="mv-stat-val" id="av-stat-bones">—</span></div>
            <div class="mv-stat"><span class="mv-stat-label">Triangles</span><span class="mv-stat-val" id="av-stat-tris">—</span></div>
            <div class="mv-stat"><span class="mv-stat-label">Materials</span><span class="mv-stat-val" id="av-stat-mats">—</span></div>
            <div class="mv-stat"><span class="mv-stat-label">Clips</span><span class="mv-stat-val" id="av-stat-clips">—</span></div>
          </div>
        </div>
      </aside>
    `;

    this.els = {
      search: this.rootEl.querySelector('#av-search'),
      catPills: this.rootEl.querySelector('#av-cat-pills'),
      count: this.rootEl.querySelector('#av-count'),
      presetsGrid: this.rootEl.querySelector('#av-presets-grid'),
      list: this.rootEl.querySelector('#av-list'),
      viewport: this.rootEl.querySelector('#av-viewport'),
      canvas: this.rootEl.querySelector('#av-canvas'),
      hudCat: this.rootEl.querySelector('#av-hud-cat'),
      hudName: this.rootEl.querySelector('#av-hud-name'),
      hudId: this.rootEl.querySelector('#av-hud-id'),
      status: this.rootEl.querySelector('#av-status'),
      prevBtn: this.rootEl.querySelector('#av-prev-btn'),
      nextBtn: this.rootEl.querySelector('#av-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#av-inspector-toggle'),
      propHud: this.rootEl.querySelector('#av-prop-hud'),
      rodSelect: this.rootEl.querySelector('#av-rod-select'),
      fishSeqBtn: this.rootEl.querySelector('#av-fish-seq-btn'),
      clipPill: this.rootEl.querySelector('#av-clip-pill'),
      scrubber: this.rootEl.querySelector('#av-scrubber'),
      timecode: this.rootEl.querySelector('#av-timecode'),
      playBtn: this.rootEl.querySelector('#av-play-btn'),
      stepBack: this.rootEl.querySelector('#av-step-back'),
      stepFwd: this.rootEl.querySelector('#av-step-fwd'),
      restartBtn: this.rootEl.querySelector('#av-restart-btn'),
      loopBtn: this.rootEl.querySelector('#av-loop-btn'),
      speedGroup: this.rootEl.querySelector('#av-speed-group'),
      camReset: this.rootEl.querySelector('#av-cam-reset'),
      clipCount: this.rootEl.querySelector('#av-clip-count'),
      clipList: this.rootEl.querySelector('#av-clip-list'),
      juiceSearch: this.rootEl.querySelector('#av-juice-search'),
      juiceGrid: this.rootEl.querySelector('#av-juice-grid'),
      skeletonBtn: this.rootEl.querySelector('#av-skeleton-btn'),
      boundsBtn: this.rootEl.querySelector('#av-bounds-btn'),
      axesBtn: this.rootEl.querySelector('#av-axes-btn'),
      rotateBtn: this.rootEl.querySelector('#av-rotate-btn'),
      lightGroup: this.rootEl.querySelector('#av-light-group'),
      bgGroup: this.rootEl.querySelector('#av-bg-group'),
      statBones: this.rootEl.querySelector('#av-stat-bones'),
      statTris: this.rootEl.querySelector('#av-stat-tris'),
      statMats: this.rootEl.querySelector('#av-stat-mats'),
      statClips: this.rootEl.querySelector('#av-stat-clips'),
    };
  }

  _initThree() {
    const stage = this.els.viewport;
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BG_SWATCHES[0].hex);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 80);
    this.camera.position.set(2.4, 1.8, 3.3);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.els.canvas,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_PRESETS.studio.exposure;

    this.controls = new OrbitControls(this.camera, this.els.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.8, 0);
    this.controls.minDistance = 0.7;
    this.controls.maxDistance = 16;

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const sb = 3.8;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;
    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.7);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(8, 16, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    // Translucent water disc shown during Fishing & Surf previews
    const pondGeo = new THREE.CircleGeometry(2.6, 36);
    pondGeo.rotateX(-Math.PI / 2);
    const pondMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
      emissive: 0x0369a1,
      emissiveIntensity: 0.22,
    });
    this.waterPond = new THREE.Mesh(pondGeo, pondMat);
    this.waterPond.position.set(0, WATER_SURFACE_Y, 1.9);
    this.waterPond.visible = false;
    this.scene.add(this.waterPond);

    this.axesHelper = new THREE.AxesHelper(1.2);
    this.axesHelper.visible = this.showAxes;
    this.scene.add(this.axesHelper);

    this.boundsHelper = new THREE.Box3Helper(this.currentBox, 0x38bdf8);
    this.boundsHelper.visible = this.showBounds;
    this.scene.add(this.boundsHelper);

    this.vfx = new VfxManager(this.scene);

    // Shared world-space fishing water rig (reused across Trainer loads)
    this.waterRig = buildFishingWaterRig();
    this.waterRig.group.visible = false;
    this.scene.add(this.waterRig.group);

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
    this._tick = this._tick.bind(this);
    this._rafId = requestAnimationFrame(this._tick);
  }

  _bindEvents() {
    this.els.search.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this._renderSidebar();
    });

    this.els.catPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      this.activeCategory = btn.dataset.cat;
      this._renderCategoryPills();
      this._renderSidebar();
    });

    this.els.presetsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const preset = PLAYER_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (preset) this.applyPreset(preset);
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-key]');
      if (!btn) return;
      const entry = CATALOG_BY_KEY[btn.dataset.key];
      if (entry) {
        this.activePresetId = null;
        this._renderPresets();
        this.selectEntry(entry);
      }
    });

    this.els.prevBtn.addEventListener('click', () => this._stepEntry(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepEntry(1));

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
    });

    this.els.propHud.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-prop]');
      if (!btn) return;
      this.fishSequenceActive = false;
      this.setPropMode(btn.dataset.prop);
      if (btn.dataset.prop === 'bike' && this.activeClipName !== 'Bike' && this.activeClipName !== 'BikeIdle') {
        this.playClip('Bike', { loop: true });
      } else if (btn.dataset.prop === 'fish' && !this.activeClipName.startsWith('Fish')) {
        this.playClip('FishHold', { loop: true });
      } else if (btn.dataset.prop === 'surf') {
        this.playClip('Idle', { loop: true });
      }
      this._syncUrl();
    });

    this.els.rodSelect.addEventListener('change', (e) => {
      this.rodId = e.target.value;
      this._applyRodPalette();
      this._syncUrl();
    });

    this.els.fishSeqBtn.addEventListener('click', () => {
      this.startFishingSequence();
    });

    this.els.playBtn.addEventListener('click', () => this.togglePause());
    this.els.stepBack.addEventListener('click', () => this.stepFrames(-1));
    this.els.stepFwd.addEventListener('click', () => this.stepFrames(1));
    this.els.restartBtn.addEventListener('click', () => this.restartClip());
    this.els.loopBtn.addEventListener('click', () => {
      this.loopMode = !this.loopMode;
      this._updateTransportUI();
      if (this.currentAction) {
        this.currentAction.setLoop(this.loopMode ? THREE.LoopRepeat : THREE.LoopOnce, this.loopMode ? Infinity : 1);
        this.currentAction.clampWhenFinished = !this.loopMode;
      }
    });

    this.els.speedGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speed]');
      if (!btn) return;
      this.speed = Number(btn.dataset.speed) || 1;
      this.els.speedGroup.querySelectorAll('[data-speed]').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.speed) === this.speed);
      });
      if (this.currentAction) this.currentAction.setEffectiveTimeScale(this.speed);
    });

    this.els.scrubber.addEventListener('input', (e) => {
      this._scrubToRatio(Number(e.target.value) / 1000);
    });

    this.els.clipList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-clip]');
      if (!btn) return;
      const clipName = btn.dataset.clip;
      this.fishSequenceActive = false;
      this.activePresetId = null;
      this._renderPresets();
      this._autoSyncPropForClip(clipName);
      const isOneShot = clipName === 'Throw' || clipName === 'FishCast';
      this.playClip(clipName, { loop: !isOneShot });
      this._syncUrl();
    });

    this.els.juiceSearch.addEventListener('input', (e) => {
      this.juiceQuery = e.target.value;
      this._renderJuiceGrid();
    });

    this.els.juiceGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-juice]');
      if (!btn) return;
      this.triggerJuice(btn.dataset.juice);
    });

    this.els.camReset.addEventListener('click', () => this._applyCameraPreset('three_quarter'));
    this.rootEl.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this._applyCameraPreset(btn.dataset.cam));
    });

    this.els.skeletonBtn.addEventListener('click', () => {
      this.showSkeleton = !this.showSkeleton;
      this.els.skeletonBtn.classList.toggle('active', this.showSkeleton);
      if (this.skeletonHelper) this.skeletonHelper.visible = this.showSkeleton;
    });

    this.els.boundsBtn.addEventListener('click', () => {
      this.showBounds = !this.showBounds;
      this.els.boundsBtn.classList.toggle('active', this.showBounds);
      this.boundsHelper.visible = this.showBounds;
    });

    this.els.axesBtn.addEventListener('click', () => {
      this.showAxes = !this.showAxes;
      this.els.axesBtn.classList.toggle('active', this.showAxes);
      this.axesHelper.visible = this.showAxes;
    });

    this.els.rotateBtn.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      this.els.rotateBtn.classList.toggle('active', this.autoRotate);
    });

    this.els.lightGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-light]');
      if (!btn) return;
      this._applyLightingPreset(btn.dataset.light);
    });

    this.els.bgGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bg]');
      if (!btn) return;
      this._applyBg(btn.dataset.bg);
    });

    this._onKeyDown = (e) => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePause();
      } else if (e.key === '[' || (this.paused && e.key === 'ArrowLeft')) {
        e.preventDefault();
        this.stepFrames(-1);
      } else if (e.key === ']' || (this.paused && e.key === 'ArrowRight')) {
        e.preventDefault();
        this.stepFrames(1);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.restartClip();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  _applyInitialUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const presetId = params.get('preset');
    const rodParam = params.get('rod');
    if (rodParam && ROD_VISUAL_PALETTES[rodParam]) {
      this.rodId = rodParam;
      this.els.rodSelect.value = rodParam;
    }

    if (presetId) {
      const preset = PLAYER_PRESETS.find((p) => p.id === presetId);
      if (preset) {
        this.applyPreset(preset);
        return;
      }
    }

    const cat = params.get('category');
    const id = params.get('id');
    const clip = params.get('clip');
    const prop = params.get('prop');
    if (cat && CATEGORIES.includes(cat)) {
      this.activeCategory = cat;
      this._renderCategoryPills();
      this._renderSidebar();
    }

    let entry = null;
    if (cat && id) entry = CATALOG_BY_KEY[`${cat}:${id}`];
    if (!entry && id) entry = CATALOG.find((c) => c.id === id);
    this.selectEntry(entry || CATALOG_BY_KEY['Player:trainer'] || CATALOG[0], {
      clip,
      prop,
    });
  }

  _syncUrl() {
    const params = new URLSearchParams();
    if (this.activePresetId) {
      params.set('preset', this.activePresetId);
    } else if (this.selectedEntry) {
      params.set('category', this.selectedEntry.category);
      params.set('id', this.selectedEntry.id);
      if (this.activeClipName) params.set('clip', this.activeClipName);
      if (this.selectedEntry.id === 'trainer' && this.propMode !== 'none') {
        params.set('prop', this.propMode);
      }
      if (this.selectedEntry.id === 'trainer' && this.propMode === 'fish') {
        params.set('rod', this.rodId);
      }
    }
    const q = params.toString();
    const nextUrl = `${window.location.pathname}${q ? `?${q}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }

  _renderPresets() {
    this.els.presetsGrid.innerHTML = PLAYER_PRESETS.map(
      (p) =>
        `<button class="av-preset-btn${p.id === this.activePresetId ? ' active' : ''}" data-preset="${p.id}" type="button">${escapeHtml(p.label)}</button>`
    ).join('');
  }

  _renderCategoryPills() {
    this.els.catPills.innerHTML = CATEGORIES.map(
      (c) =>
        `<button class="av-cat-pill${c === this.activeCategory ? ' active' : ''}" data-cat="${c}" type="button">${escapeHtml(c)}</button>`
    ).join('');
  }

  _getFilteredEntries() {
    const q = this.searchQuery.trim().toLowerCase();
    return CATALOG.filter((e) => {
      if (e.category !== this.activeCategory && !q) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredEntries();
    this.els.count.textContent = `${filtered.length} of ${CATALOG.length} animated models`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = '<div class="mv-empty">No matching rigs.</div>';
      return;
    }
    this.els.list.innerHTML = filtered
      .map(
        (e) => `
        <button class="mv-item${this.selectedEntry?.key === e.key ? ' active' : ''}" data-key="${escapeHtml(e.key)}" type="button">
          <div class="mv-item-main">
            <span class="mv-item-name">${escapeHtml(e.name)}</span>
            <span class="mv-item-meta">${escapeHtml(e.subtitle)}</span>
          </div>
        </button>`
      )
      .join('');
  }

  _renderClipList() {
    this.els.clipCount.textContent = `(${this.currentClips.length})`;
    if (this.currentClips.length === 0) {
      this.els.clipList.innerHTML = '<div class="mv-empty">No skeletal clips.</div>';
      return;
    }
    this.els.clipList.innerHTML = this.currentClips
      .map(
        (c) => `
        <button class="av-clip-card${c.name === this.activeClipName ? ' active' : ''}" data-clip="${escapeHtml(c.name)}" type="button">
          <span class="av-clip-name">${escapeHtml(c.name)}</span>
          <span class="av-clip-meta">${c.duration > 0 ? `${c.duration.toFixed(2)}s · ${c.tracks} trk` : 'click to load'}</span>
        </button>`
      )
      .join('');
  }

  _renderJuiceGrid() {
    const q = this.juiceQuery.trim().toLowerCase();
    const keys = q ? JUICE_KEYS.filter((k) => k.toLowerCase().includes(q)) : JUICE_KEYS;
    this.els.juiceGrid.innerHTML = keys
      .map(
        (k) =>
          `<button class="av-juice-btn${k === this.activeJuiceKind ? ' active' : ''}" data-juice="${escapeHtml(k)}" title="${escapeHtml(k)} (${JUICE_DURATIONS[k].toFixed(2)}s)" type="button">${escapeHtml(k)}</button>`
      )
      .join('');
  }

  async applyPreset(preset) {
    this.activePresetId = preset.id;
    this.activeCategory = preset.category;
    if (preset.rod) {
      this.rodId = preset.rod;
      this.els.rodSelect.value = preset.rod;
    }
    this._renderCategoryPills();
    this._renderPresets();
    this._renderSidebar();

    const entry = CATALOG_BY_KEY[`${preset.category}:${preset.entryId}`];
    if (!entry) return;
    await this.selectEntry(entry, {
      clip: preset.clip,
      prop: preset.prop,
      loop: preset.loop ?? true,
      fishSeq: Boolean(preset.fishSeq),
    });
  }

  _stepEntry(dir) {
    const list = this._getFilteredEntries();
    if (list.length === 0) return;
    const idx = Math.max(0, list.findIndex((e) => e.key === this.selectedEntry?.key));
    const next = list[(idx + dir + list.length) % list.length];
    if (next) {
      this.activePresetId = null;
      this._renderPresets();
      this.selectEntry(next);
    }
  }

  async selectEntry(entry, opts = {}) {
    if (!entry) return;
    this.selectedEntry = entry;
    this.els.hudCat.textContent = entry.category;
    this.els.hudName.textContent = entry.name;
    this.els.hudId.textContent = entry.id;
    this.els.status.textContent = 'Loading…';
    this.els.status.className = 'mv-status-badge is-loading';
    this._renderSidebar();

    const token = ++this.loadToken;
    this.fishSequenceActive = false;

    const resolvedUrl = resolveModelUrl(entry.modelUrl);
    let inst;
    try {
      await preloadModel(resolvedUrl);
      inst = await instantiateModel(resolvedUrl, { targetHeight: entry.targetHeight });
    } catch (err) {
      console.error('[animationsViewer] Failed to load model', entry.modelUrl, err);
      if (token === this.loadToken) {
        this.els.status.textContent = 'Load failed';
        this.els.status.className = 'mv-status-badge is-warn';
      }
      return;
    }
    if (token !== this.loadToken || this.disposed) {
      inst?.dispose?.();
      return;
    }

    this._clearCurrentModel();
    this.currentInst = inst;
    this.scene.add(inst.root);

    // Build props for Player Trainer Joe
    if (entry.id === 'trainer') {
      this.bikeRig = buildMountedBicycle();
      this.bikeRig.bike.visible = false;
      inst.root.add(this.bikeRig.bike);

      this.surfRig = buildSurfboardRig();
      this.surfRig.surfboard.visible = false;
      this.surfRig.ripple.visible = false;
      inst.root.add(this.surfRig.surfboard, this.surfRig.ripple);

      const forearmR =
        inst.root.getObjectByName('Forearm.R') || inst.root.getObjectByName('ForearmR') || null;
      this.rodRig = buildFishingRod(undefined, Boolean(forearmR));
      this.rodRig.group.visible = false;
      (forearmR || inst.root).add(this.rodRig.group);
      this._applyRodPalette();
      this.els.propHud.classList.remove('hidden');
    } else {
      this.els.propHud.classList.add('hidden');
      this.propMode = 'none';
      this.waterRig.group.visible = false;
      this.waterPond.visible = false;
    }

    // Gather clip metadata from mixer._actions / root clips
    this.currentClips = this._extractClipMeta(inst);
    this._computeModelStats(inst.root);
    this._attachSkeletonHelper(inst.root);
    this._updateBounds();

    const preferredClip =
      (opts.clip && this.currentClips.some((c) => c.name === opts.clip) && opts.clip) ||
      (this.currentClips.some((c) => c.name === 'Idle') ? 'Idle' : this.currentClips[0]?.name || 'Idle');

    if (entry.id === 'trainer') {
      if (opts.prop) {
        this.setPropMode(opts.prop);
      } else {
        this._autoSyncPropForClip(preferredClip);
      }
    }

    if (opts.fishSeq && entry.id === 'trainer') {
      this.startFishingSequence();
    } else {
      const isOneShot = opts.loop === false || preferredClip === 'Throw' || preferredClip === 'FishCast';
      this.playClip(preferredClip, { loop: !isOneShot });
    }

    this._renderClipList();
    this._applyCameraPreset(this.propMode === 'fish' ? 'side' : 'three_quarter');
    this.els.status.textContent = 'Ready';
    this.els.status.className = 'mv-status-badge is-ready';
    this._syncUrl();
  }

  _clearCurrentModel() {
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.dispose?.();
      this.skeletonHelper = null;
    }
    if (this.currentInst) {
      this.scene.remove(this.currentInst.root);
      this.currentInst.dispose?.();
      this.currentInst = null;
    }
    this.currentAction = null;
    this.bikeRig = null;
    this.surfRig = null;
    this.rodRig = null;
    this.waterRig.group.visible = false;
    this.waterPond.visible = false;
  }

  _extractClipMeta(inst) {
    const names = inst.clips || [];
    const mixer = inst.mixer;
    return names.map((name) => {
      let duration = 0;
      let tracks = 0;
      if (mixer?._root) {
        const anims = mixer._root.animations || [];
        const clip = anims.find((c) => c.name === name);
        if (clip) {
          duration = clip.duration;
          tracks = clip.tracks.length;
        }
      }
      return { name, duration, tracks };
    });
  }

  _computeModelStats(root) {
    let bones = 0;
    let tris = 0;
    const mats = new Set();
    root.traverse((obj) => {
      if (obj.isBone) bones++;
      if (obj.isMesh && obj.geometry) {
        const idx = obj.geometry.index;
        const pos = obj.geometry.getAttribute('position');
        tris += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
        const arr = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of arr) if (m) mats.add(m.uuid);
      }
    });
    this.modelStats = { bones, tris: Math.round(tris), mats: mats.size };
    this.els.statBones.textContent = String(bones);
    this.els.statTris.textContent = String(Math.round(tris));
    this.els.statMats.textContent = String(mats.size);
    this.els.statClips.textContent = String(this.currentClips.length);
  }

  _attachSkeletonHelper(root) {
    let hasSkinned = false;
    root.traverse((obj) => {
      if (obj.isSkinnedMesh) hasSkinned = true;
    });
    if (!hasSkinned) return;
    const helper = new THREE.SkeletonHelper(root);
    helper.visible = this.showSkeleton;
    this.skeletonHelper = helper;
    this.scene.add(helper);
  }

  _updateBounds() {
    if (!this.currentInst?.root) return;
    this.currentInst.root.updateMatrixWorld(true);
    this.currentBox.setFromObject(this.currentInst.root);
    if (this.currentBox.isEmpty()) {
      this.currentBox.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1.5, 0.5));
    }
    this.boundsHelper.visible = this.showBounds;
  }

  _autoSyncPropForClip(clipName) {
    if (this.selectedEntry?.id !== 'trainer') return;
    if (clipName === 'Bike' || clipName === 'BikeIdle') {
      this.setPropMode('bike');
    } else if (clipName === 'FishCast' || clipName === 'FishHold' || clipName === 'FishBite') {
      this.setPropMode('fish');
      this.fishPhase = clipName === 'FishCast' ? 'cast' : clipName === 'FishBite' ? 'bite' : 'wait';
      this.fishPhaseElapsed = 0;
      this.fishSplashFired = false;
    } else if (this.propMode === 'bike' || this.propMode === 'fish') {
      this.setPropMode('none');
    }
  }

  setPropMode(mode) {
    this.propMode = mode;
    const isTrainer = this.selectedEntry?.id === 'trainer';
    this.els.propHud.querySelectorAll('[data-prop]').forEach((b) => {
      b.classList.toggle('active', b.dataset.prop === mode);
    });
    this.els.rodSelect.classList.toggle('hidden', mode !== 'fish');
    this.els.fishSeqBtn.classList.toggle('hidden', mode !== 'fish');
    this.els.fishSeqBtn.classList.toggle('active', this.fishSequenceActive && mode === 'fish');

    if (this.bikeRig) this.bikeRig.bike.visible = isTrainer && mode === 'bike';
    if (this.surfRig) {
      const showSurf = isTrainer && mode === 'surf';
      this.surfRig.surfboard.visible = showSurf;
      this.surfRig.ripple.visible = showSurf;
    }
    if (this.rodRig) this.rodRig.group.visible = isTrainer && mode === 'fish';
    if (this.waterRig) this.waterRig.group.visible = isTrainer && mode === 'fish';
    this.waterPond.visible = isTrainer && (mode === 'fish' || mode === 'surf');
    if (this.waterPond.visible) {
      this.waterPond.position.set(0, WATER_SURFACE_Y, mode === 'surf' ? 0 : 1.9);
    }
    if (mode === 'fish') {
      this.fishPhaseElapsed = 0;
      this.fishSplashFired = false;
      this._updateFishingRig(0);
    }
  }

  _applyRodPalette() {
    if (!this.rodRig) return;
    const pal = ROD_VISUAL_PALETTES[this.rodId] || ROD_VISUAL_PALETTES.super_rod;
    this.rodRig.poleMat.color.setHex(pal.pole);
    this.rodRig.accentMat.color.setHex(pal.accent);
  }

  startFishingSequence() {
    if (this.selectedEntry?.id !== 'trainer') return;
    this.paused = false;
    this.fishSequenceActive = true;
    this.fishPhase = 'cast';
    this.fishSeqElapsed = 0;
    this.fishPhaseElapsed = 0;
    this.fishSplashFired = false;
    this.fishBiteSplashAccum = 0;
    this.setPropMode('fish');
    this.playClip('FishCast', { loop: false, fade: 0.08 });
    this.els.fishSeqBtn.classList.add('active');
    this._updateTransportUI();
  }

  playClip(clipName, { loop = true, fade = 0.12 } = {}) {
    if (!this.currentInst) return;
    this.activeClipName = clipName;
    this.loopMode = Boolean(loop);
    const action = this.currentInst.play(clipName, {
      loop: this.loopMode ? THREE.LoopRepeat : THREE.LoopOnce,
      clampWhenFinished: !this.loopMode,
      fade,
      timeScale: this.speed,
    });
    this.currentAction = action;
    // Capture accurate clip duration/tracks from the active AnimationAction
    if (action?.getClip) {
      const clip = action.getClip();
      const meta = this.currentClips.find((c) => c.name === clipName);
      if (meta) {
        meta.duration = clip.duration;
        meta.tracks = clip.tracks.length;
      }
    }
    if (this.propMode === 'fish') {
      this.fishPhase = clipName === 'FishCast' ? 'cast' : clipName === 'FishBite' ? 'bite' : 'wait';
      this.fishPhaseElapsed = 0;
      this.fishSplashFired = false;
    }
    this._renderClipList();
    this._updateTransportUI();
  }

  togglePause() {
    this.paused = !this.paused;
    this._updateTransportUI();
  }

  restartClip() {
    if (!this.currentAction) return;
    this.currentAction.reset();
    this.currentAction.setEffectiveTimeScale(this.speed);
    this.currentAction.play();
    if (this.currentInst?.mixer) this.currentInst.mixer.update(0);
    if (this.propMode === 'fish') {
      this.fishPhaseElapsed = 0;
      this.fishSplashFired = false;
      this._updateFishingRig(0);
    }
    this._updateTransportUI();
  }

  stepFrames(deltaFrames) {
    if (!this.currentAction) return;
    this.paused = true;
    const dur = Math.max(0.001, this.currentAction.getClip()?.duration || 1);
    const step = deltaFrames / FPS;
    let t = (this.currentAction.time + step) % dur;
    if (t < 0) t += dur;
    this._scrubToRatio(t / dur);
    this._updateTransportUI();
  }

  _scrubToRatio(ratio) {
    if (!this.currentAction || !this.currentInst?.mixer) return;
    const u = Math.max(0, Math.min(1, ratio));
    const clip = this.currentAction.getClip();
    const dur = Math.max(0.001, clip?.duration || 1);
    this.paused = true;
    this.currentAction.enabled = true;
    this.currentAction.paused = false;
    this.currentAction.time = u * dur;
    this.currentInst.mixer.update(0);
    if (this.propMode === 'fish') {
      this.fishPhaseElapsed = this.currentAction.time;
      this._updateFishingRig(0);
    }
    this._updateTransportUI();
  }

  triggerJuice(kind) {
    if (!this.currentInst || !JUICE_DURATIONS[kind]) return;
    this.paused = false;
    this.activeJuiceKind = kind;
    this.activeJuiceTimer = JUICE_DURATIONS[kind];
    this.currentInst.triggerJuice(kind);
    this._renderJuiceGrid();
    this._updateTransportUI();
  }

  _updateTransportUI() {
    this.els.playBtn.textContent = this.paused ? 'Play' : 'Pause';
    this.els.playBtn.classList.toggle('active', !this.paused);
    this.els.loopBtn.textContent = this.loopMode ? 'Loop' : 'Once';
    this.els.loopBtn.classList.toggle('active', this.loopMode);
    this.els.clipPill.textContent = this.activeClipName || '—';

    const clip = this.currentAction?.getClip?.();
    const dur = clip?.duration || 0;
    const cur = dur > 0 ? Math.min(dur, Math.max(0, this.currentAction.time)) : 0;
    const ratio = dur > 0 ? cur / dur : 0;
    this.els.scrubber.value = String(Math.round(ratio * 1000));
    const totalFrames = Math.max(1, Math.round(dur * FPS));
    const curFrame = Math.min(totalFrames, Math.round(cur * FPS));
    this.els.timecode.innerHTML = `<strong>${cur.toFixed(2)}s</strong> / ${dur.toFixed(2)}s · ${curFrame}/${totalFrames}f`;
  }

  _updateFishingRig(dt) {
    if (!this.rodRig || !this.waterRig || this.propMode !== 'fish') return;

    this.fishPhaseElapsed += dt;
    if (this.currentInst?.root) {
      this.currentInst.root.updateMatrixWorld(true);
      this.rodRig.tip.getWorldPosition(this._tipWorld);
    }

    let sag = 0.16;
    const bobber = this.waterRig.bobber;
    const ripple = this.waterRig.ripple;

    if (this.fishPhase === 'cast') {
      const t = this.fishPhaseElapsed;
      if (t < 0.32) {
        this._bobberPos.set(this._tipWorld.x, this._tipWorld.y - 0.18, this._tipWorld.z);
        bobber.rotation.set(0, 0, 0);
        ripple.visible = false;
        sag = 0.02;
      } else if (t < 0.68) {
        const u = Math.min(1, (t - 0.32) / 0.36);
        const ease = 1 - (1 - u) * (1 - u);
        this._bobberPos.lerpVectors(this._tipWorld, this._bobberTarget, ease);
        this._bobberPos.y += Math.sin(Math.PI * u) * 0.95;
        bobber.rotation.set(0.35 * (1 - u), 0, 0);
        ripple.visible = false;
        sag = 0.08 * (1 - u);
      } else {
        this._bobberPos.copy(this._bobberTarget);
        if (!this.fishSplashFired && dt > 0) {
          this.fishSplashFired = true;
          this.vfx.spawnBurst(
            new THREE.Vector3(this._bobberTarget.x, this._bobberTarget.y + 0.14, this._bobberTarget.z),
            'Water',
            12,
            2.4,
            0.45
          );
        }
        if (this.fishSequenceActive) {
          this.fishPhase = 'wait';
          this.fishPhaseElapsed = 0;
          this.playClip('FishHold', { loop: true, fade: 0.14 });
        }
      }
    } else if (this.fishPhase === 'wait') {
      const bob = Math.sin(this.elapsed * 3.8) * 0.032;
      this._bobberPos.set(this._bobberTarget.x, this._bobberTarget.y + bob, this._bobberTarget.z);
      bobber.rotation.set(Math.sin(this.elapsed * 2.1) * 0.1, 0, Math.sin(this.elapsed * 2.6) * 0.14);
      ripple.visible = true;
      const p = (this.elapsed * 0.75) % 1.0;
      const sc = 0.6 + p * 2.2;
      ripple.position.set(this._bobberTarget.x, this._bobberTarget.y - 0.01, this._bobberTarget.z);
      ripple.scale.set(sc, sc, 1);
      ripple.material.opacity = (1 - p) * 0.65;
      sag = 0.18;

      if (this.fishSequenceActive && this.fishPhaseElapsed >= 1.65) {
        this.fishPhase = 'bite';
        this.fishPhaseElapsed = 0;
        this.fishBiteSplashAccum = 0;
        this.playClip('FishBite', { loop: true, fade: 0.08 });
        this.vfx.spawnBurst(
          new THREE.Vector3(this._bobberTarget.x, this._bobberTarget.y + 0.18, this._bobberTarget.z),
          'Water',
          16,
          3.0,
          0.5
        );
      }
    } else if (this.fishPhase === 'bite') {
      const plunge = -0.09 + Math.sin(this.fishPhaseElapsed * 28.0) * 0.06;
      this._bobberPos.set(this._bobberTarget.x, this._bobberTarget.y + plunge, this._bobberTarget.z);
      bobber.rotation.set(
        Math.sin(this.fishPhaseElapsed * 24.0) * 0.35,
        0,
        Math.cos(this.fishPhaseElapsed * 30.0) * 0.42
      );
      ripple.visible = true;
      const p = (this.fishPhaseElapsed * 2.2) % 1.0;
      const sc = 0.8 + p * 3.2;
      ripple.position.set(this._bobberTarget.x, this._bobberTarget.y - 0.01, this._bobberTarget.z);
      ripple.scale.set(sc, sc, 1);
      ripple.material.opacity = (1 - p) * 0.85;
      sag = 0.02;

      if (dt > 0) {
        this.fishBiteSplashAccum += dt;
        if (this.fishBiteSplashAccum >= 0.28) {
          this.fishBiteSplashAccum -= 0.28;
          this.vfx.spawnBurst(
            new THREE.Vector3(this._bobberTarget.x, this._bobberTarget.y + 0.16, this._bobberTarget.z),
            'Water',
            8,
            2.6,
            0.38
          );
        }
      }

      if (this.fishSequenceActive && this.fishPhaseElapsed >= 1.65) {
        this.fishPhase = 'cast';
        this.fishPhaseElapsed = 0;
        this.fishSplashFired = false;
        this.playClip('FishCast', { loop: false, fade: 0.1 });
      }
    }

    bobber.position.copy(this._bobberPos);
    updateFishingLineGeometry(this.waterRig.line, this._tipWorld, this._bobberPos, sag);
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const radius = Math.max(1.0, Math.max(size.x, size.y, size.z) * 1.45);
    const targetY = Math.max(0.4, center.y);
    const targetZ = this.propMode === 'fish' ? 0.75 : center.z;
    const dist = this.propMode === 'fish' ? Math.max(4.4, radius * 1.9) : radius * 1.75;

    this.controls.target.set(center.x, targetY, targetZ);
    switch (preset) {
      case 'front':
        this.camera.position.set(center.x, targetY + 0.35, targetZ + dist);
        break;
      case 'side':
        this.camera.position.set(center.x + dist, targetY + 0.45, targetZ);
        break;
      case 'back':
        this.camera.position.set(center.x, targetY + 0.45, targetZ - dist);
        break;
      case 'top':
        this.camera.position.set(center.x, targetY + dist * 1.15, targetZ + 0.05);
        break;
      default:
        this.camera.position.set(center.x + dist * 0.72, targetY + dist * 0.48, targetZ + dist * 0.85);
        break;
    }
    this.controls.update();
  }

  _applyLightingPreset(id) {
    const p = LIGHTING_PRESETS[id] || LIGHTING_PRESETS.studio;
    this.lightingPreset = id;
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.keyLight.color.setHex(p.keyColor);
    this.keyLight.intensity = p.keyIntensity;
    this.keyLight.position.set(...p.keyPos);
    this.fillLight.color.setHex(p.fillColor);
    this.fillLight.intensity = p.fillIntensity;
    this.fillLight.position.set(...p.fillPos);
    this.rimLight.color.setHex(p.rimColor);
    this.rimLight.intensity = p.rimIntensity;
    this.rimLight.position.set(...p.rimPos);
    this.renderer.toneMappingExposure = p.exposure;
    this.els.lightGroup.querySelectorAll('[data-light]').forEach((b) => {
      b.classList.toggle('active', b.dataset.light === id);
    });
  }

  _applyBg(id) {
    const sw = BG_SWATCHES.find((s) => s.id === id) || BG_SWATCHES[0];
    this.bgId = sw.id;
    this.scene.background = new THREE.Color(sw.hex);
    this.els.bgGroup.querySelectorAll('[data-bg]').forEach((b) => {
      b.classList.toggle('active', b.dataset.bg === sw.id);
    });
  }

  _tick() {
    if (this.disposed) return;
    this._rafId = requestAnimationFrame(this._tick);

    const rawDt = Math.min(0.05, this.clock.getDelta());
    const simDt = this.paused ? 0 : rawDt * this.speed;
    this.elapsed += simDt;

    if (this.currentInst) {
      if (!this.paused) {
        this.currentInst.update(rawDt);
      }
      if (this.activeJuiceKind && !this.paused) {
        this.activeJuiceTimer -= rawDt;
        if (this.activeJuiceTimer <= 0) {
          this.activeJuiceKind = null;
          this._renderJuiceGrid();
        }
      }
      if (this.propMode === 'bike' && this.bikeRig && this.activeClipName === 'Bike' && simDt > 0) {
        const wheelAngle = (BIKE_SIM_SPEED * simDt) / BIKE_WHEEL_RADIUS;
        this.bikeRig.frontWheel.rotation.x += wheelAngle;
        this.bikeRig.rearWheel.rotation.x += wheelAngle;
        this.bikeRig.crank.rotation.x += wheelAngle * 0.85;
      }
      if (this.propMode === 'surf' && this.surfRig) {
        this.surfRig.surfboard.position.y = 0.04 + Math.sin(this.elapsed * 4.4) * 0.02;
        const rs = 1.0 + Math.sin(this.elapsed * 5.2) * 0.14;
        this.surfRig.ripple.scale.set(rs, rs, 1);
      }
      if (this.propMode === 'fish') {
        this._updateFishingRig(simDt);
      }
      this._updateTransportUI();
    }

    this.vfx.update(rawDt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const root = document.getElementById('viewer-app');
if (root) {
  window.__animationsViewer = new AnimationsViewerApp(root);
}
