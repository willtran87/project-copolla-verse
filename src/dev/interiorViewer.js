import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { InteriorManager } from '../world/interiors.js';
import { POKERED_DUNGEON_ORDER, POKERED_DUNGEONS } from '../data/pokeredDungeonData.js';
import { POKERED_INTERIOR_ORDER, POKERED_INTERIORS } from '../data/pokeredInteriorData.js';
import { POKERED_PARITY_ORDER, POKERED_PARITY_MAPS } from '../data/pokeredParityData.js';
import { VfxManager } from '../engine/vfx.js';
import './interiorViewer.css';

const STAGE_Y = 210;

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const OPEN_AIR_ATMOSPHERES = {
  safari_zone_center: { bg: '#7ec8e3', fogColor: 0xdbeee8, fogDensity: 0.0042, hemiSky: 0xf4fbff, hemiGround: 0x5c8a47, hemiIntensity: 1.28, sunColor: 0xfff6dc, sunIntensity: 1.75, fillIntensity: 0.48, exposure: 1.06 },
  safari_zone_east: { bg: '#7ec8e3', fogColor: 0xdbeee8, fogDensity: 0.0042, hemiSky: 0xf4fbff, hemiGround: 0x5c8a47, hemiIntensity: 1.28, sunColor: 0xfff6dc, sunIntensity: 1.75, fillIntensity: 0.48, exposure: 1.06 },
  safari_zone_north: { bg: '#7ec8e3', fogColor: 0xdbeee8, fogDensity: 0.0042, hemiSky: 0xf4fbff, hemiGround: 0x5c8a47, hemiIntensity: 1.28, sunColor: 0xfff6dc, sunIntensity: 1.75, fillIntensity: 0.48, exposure: 1.06 },
  safari_zone_west: { bg: '#7ec8e3', fogColor: 0xdbeee8, fogDensity: 0.0042, hemiSky: 0xf4fbff, hemiGround: 0x5c8a47, hemiIntensity: 1.28, sunColor: 0xfff6dc, sunIntensity: 1.75, fillIntensity: 0.48, exposure: 1.06 },
  vermilion_dock: { bg: '#87cefa', fogColor: 0xd2ecfc, fogDensity: 0.0038, hemiSky: 0xf0f9ff, hemiGround: 0x3b6e8c, hemiIntensity: 1.32, sunColor: 0xfff8e7, sunIntensity: 1.82, fillIntensity: 0.52, exposure: 1.08 },
  ss_anne_bow: { bg: '#87cefa', fogColor: 0xd2ecfc, fogDensity: 0.0038, hemiSky: 0xf0f9ff, hemiGround: 0x3b6e8c, hemiIntensity: 1.32, sunColor: 0xfff8e7, sunIntensity: 1.82, fillIntensity: 0.52, exposure: 1.08 },
  celadon_dept_roof: { bg: '#87cefa', fogColor: 0xd2ecfc, fogDensity: 0.0038, hemiSky: 0xf0f9ff, hemiGround: 0x64748b, hemiIntensity: 1.3, sunColor: 0xfff8e7, sunIntensity: 1.8, fillIntensity: 0.5, exposure: 1.08 },
  celadon_mansion_roof: { bg: '#87cefa', fogColor: 0xd2ecfc, fogDensity: 0.0038, hemiSky: 0xf0f9ff, hemiGround: 0x64748b, hemiIntensity: 1.3, sunColor: 0xfff8e7, sunIntensity: 1.8, fillIntensity: 0.5, exposure: 1.08 },
};

const BIOME_BACKDROPS = [
  {
    prefix: 'viridian_forest',
    bg: '#1c3522',
    fogColor: 0x1c3522,
    fogDensity: 0.0045,
    hemiSky: 0xdff5df,
    hemiGround: 0x1f3620,
    hemiIntensity: 1.18,
    sunColor: 0xf4ffd8,
    sunIntensity: 1.48,
    fillIntensity: 0.42,
    exposure: 1.04,
  },
  {
    prefix: 'seafoam_islands',
    bg: '#152538',
    fogColor: 0x152538,
    fogDensity: 0.0048,
    hemiSky: 0xcbe8ff,
    hemiGround: 0x1e3248,
    hemiIntensity: 1.15,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.42,
    fillIntensity: 0.46,
    exposure: 1.04,
  },
  {
    prefix: 'pokemon_tower',
    bg: '#1b152a',
    fogColor: 0x1b152a,
    fogDensity: 0.0052,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x1d162c,
    hemiIntensity: 1.02,
    sunColor: 0xe9d5ff,
    sunIntensity: 1.25,
    fillIntensity: 0.42,
    exposure: 1.04,
  },
];

function getRoomAtmosphere(roomId) {
  const key = String(roomId || '').toLowerCase();
  if (OPEN_AIR_ATMOSPHERES[key]) return OPEN_AIR_ATMOSPHERES[key];
  for (const b of BIOME_BACKDROPS) {
    if (key === b.prefix || key.startsWith(`${b.prefix}_`)) return b;
  }
  return null;
}

const LIGHTING_PRESETS = {
  indoor: {
    label: 'Indoor',
    bg: '#0f172a',
    hemiSky: 0xeaf6ff,
    hemiGround: 0x334155,
    hemiIntensity: 1.15,
    sunColor: 0xfff5e4,
    sunIntensity: 1.55,
    fillIntensity: 0.42,
    exposure: 1.05,
  },
  bright: {
    label: 'Bright',
    bg: '#1e293b',
    hemiSky: 0xf8fafc,
    hemiGround: 0x475569,
    hemiIntensity: 1.65,
    sunColor: 0xffffff,
    sunIntensity: 1.85,
    fillIntensity: 0.72,
    exposure: 1.15,
  },
  dramatic: {
    label: 'Dramatic',
    bg: '#070a12',
    hemiSky: 0x64748b,
    hemiGround: 0x090d16,
    hemiIntensity: 0.58,
    sunColor: 0xffedd5,
    sunIntensity: 2.1,
    fillIntensity: 0.22,
    exposure: 1.08,
  },
};

const INTERIOR_CATEGORY_OVERRIDES = {
  prof_lab: 'services',
  joe_center: 'services',
  joe_mart: 'services',
  joe_corner: 'services',
  joe_corner_prize_room: 'services',
  pewter_museum: 'services',
  pewter_museum_2f: 'services',
  celadon_dept: 'services',
  celadon_dept_2f: 'services',
  celadon_dept_3f: 'services',
  celadon_dept_4f: 'services',
  celadon_dept_5f: 'services',
  celadon_dept_roof: 'services',
  celadon_dept_elevator: 'services',
  cinnabar_lab: 'services',
  cinnabar_lab_trade_room: 'services',
  cinnabar_lab_metronome_room: 'services',
  cinnabar_lab_fossil_room: 'services',
  bike_shop: 'services',
  route5_daycare: 'services',
  fighting_dojo: 'gyms',
  indigo_lobby: 'gyms',
  indigo_league: 'gyms',
  brunos_room: 'gyms',
  agathas_room: 'gyms',
  lances_room: 'gyms',
  champions_room: 'gyms',
  hall_of_fame: 'gyms',
};

const INTERIOR_NAME_OVERRIDES = {
  bedroom_2f: "Joe's Room 2F",
  house_1f: "Joe's House 1F",
  prof_lab: "Prof. Joe's Lab",
  rival_house: "Evil Joe's House",
  joe_center: 'Joe-Center',
  joe_mart: 'Joe-Mart',
  joe_corner: 'Celadon Game Corner',
  joe_corner_prize_room: 'Game Corner Prize Exchange',
  pewter_gym: 'Pewter City Gym',
  cerulean_gym: 'Cerulean City Gym',
  vermilion_gym: 'Vermilion City Gym',
  celadon_gym: 'Celadon City Gym',
  fuchsia_gym: 'Fuchsia City Gym',
  saffron_gym: 'Saffron City Gym',
  cinnabar_gym: 'Cinnabar Island Gym',
  viridian_gym: 'Viridian City Gym',
  fighting_dojo: 'Saffron Fighting Dojo',
  indigo_lobby: 'Indigo Plateau Lobby',
  indigo_league: "Elite Four · Lorelei's Room",
  brunos_room: "Elite Four · Bruno's Room",
  agathas_room: "Elite Four · Agatha's Room",
  lances_room: "Elite Four · Lance's Room",
  champions_room: 'Indigo Champion Chamber',
  hall_of_fame: 'Indigo Hall of Fame',
  pewter_museum: 'Pewter Museum of Science 1F',
  pewter_museum_2f: 'Pewter Museum of Science 2F',
  celadon_dept: 'Celadon Dept. Store 1F',
  celadon_dept_2f: 'Celadon Dept. Store 2F',
  celadon_dept_3f: 'Celadon Dept. Store 3F',
  celadon_dept_4f: 'Celadon Dept. Store 4F',
  celadon_dept_5f: 'Celadon Dept. Store 5F',
  celadon_dept_roof: 'Celadon Dept. Store Roof',
  celadon_dept_elevator: 'Celadon Dept. Store Elevator',
  celadon_mansion: 'Celadon Condominiums 1F',
  celadon_mansion_2f: 'Celadon Condominiums 2F',
  celadon_mansion_3f: 'Celadon Condominiums 3F',
  celadon_mansion_roof: 'Celadon Condominiums Roof',
  celadon_mansion_roof_house: 'Celadon Condo Roof House',
  cinnabar_lab: 'Cinnabar Research Lab',
  cinnabar_lab_trade_room: 'Cinnabar Lab · Trade Room',
  cinnabar_lab_metronome_room: 'Cinnabar Lab · R&D Room',
  cinnabar_lab_fossil_room: 'Cinnabar Lab · Fossil Room',
  bike_shop: 'Miracle Cycle Bike Shop',
  vermilion_fan_club: 'Copollamon Fan Club',
  route16_fly_house: 'Route 16 Secret House',
  route2_aide_house: 'Route 2 Aide House',
  route5_daycare: 'Route 5 Daycare',
  warden_house: "Safari Warden's House",
  safari_secret_house: 'Safari Zone Secret House',
  bills_cottage: "Bill's Sea Cottage",
  fuji_house: "Mr. Fuji's Volunteer House",
  cerulean_trashed_house: 'Cerulean Trashed House',
};

function inferInteriorCat(id) {
  if (INTERIOR_CATEGORY_OVERRIDES[id]) return INTERIOR_CATEGORY_OVERRIDES[id];
  if (id.endsWith('_gym')) return 'gyms';
  return 'houses';
}

const EXACT_INTERIOR_META = Object.fromEntries(
  POKERED_INTERIOR_ORDER.map((id) => [
    id,
    {
      name:
        INTERIOR_NAME_OVERRIDES[id] ||
        POKERED_INTERIORS[id]?.title ||
        id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      cat: inferInteriorCat(id),
    },
  ])
);

const DUNGEON_META = Object.fromEntries(
  POKERED_DUNGEON_ORDER.map((id) => [
    id,
    { name: POKERED_DUNGEONS[id]?.title || id, cat: 'dungeons' },
  ])
);

const PARITY_SERVICE_IDS = new Set([
  'safari_zone_gate',
  'safari_zone_center_rest_house',
  'safari_zone_east_rest_house',
  'safari_zone_north_rest_house',
  'safari_zone_west_rest_house',
  'vermilion_dock',
  'celadon_diner',
  'celadon_hotel',
  'viridian_forest_south_gate',
  'viridian_forest_north_gate',
  'route2_gate',
  'digletts_cave_route2',
  'digletts_cave_route11',
  'underground_path_route5',
  'underground_path_route6',
  'underground_path_route7',
  'underground_path_route8',
  'route5_gate',
  'route6_gate',
  'route7_gate',
  'route8_gate',
  'route11_gate_1f',
  'route11_gate_2f',
  'route12_gate_1f',
  'route12_gate_2f',
  'route15_gate_1f',
  'route15_gate_2f',
  'route16_gate_1f',
  'route16_gate_2f',
  'route18_gate_1f',
  'route18_gate_2f',
  'route22_gate',
  'trade_center',
  'colosseum',
]);

function inferParityCat(id, spec) {
  if (spec?.isDungeon) return 'dungeons';
  if (PARITY_SERVICE_IDS.has(id)) return 'services';
  return 'houses';
}

const PARITY_META = Object.fromEntries(
  POKERED_PARITY_ORDER.map((id) => {
    const spec = POKERED_PARITY_MAPS[id];
    return [
      id,
      {
        name: spec?.title || id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        cat: inferParityCat(id, spec),
      },
    ];
  })
);

const ROOM_META = {
  ...EXACT_INTERIOR_META,
  ...DUNGEON_META,
  ...PARITY_META,
};

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'houses', label: 'Houses' },
  { id: 'services', label: 'Labs & Shops' },
  { id: 'gyms', label: 'Gyms & League' },
  { id: 'dungeons', label: 'Dungeons & Forest' },
];

const CAT_LABELS = {
  houses: 'House',
  services: 'Service',
  gyms: 'Gym/League',
  dungeons: 'Dungeon',
};

function formatRoomName(id) {
  return ROOM_META[id]?.name || id.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getRoomCat(id) {
  return ROOM_META[id]?.cat || 'houses';
}

function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m) m.dispose();
      }
    }
  });
}

class InteriorDevViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.catFilter = 'all';
    this.lightingPreset = 'indoor';
    this.cameraPreset = 'game';
    this.wireframe = false;
    this.showBounds = true;
    this.showColliders = false;
    this.showWarps = true;
    this.showSpawns = false;
    this.showTrainer = true;
    this.inspectorCollapsed = false;

    this.selectedRoomId = null;
    this.activeRoom = null;
    this._selectToken = 0;

    this._initThree();
  }

  async start() {
    this.vfx = new VfxManager(this.scene);
    this.interiors = new InteriorManager(this.scene, this.camera, this.vfx, {});
    this.interiors.active = false;
    this.interiors.group.visible = true;

    this.roomsList = [...this.interiors._roomRegistry.keys()].map((id, idx) => ({
      id,
      idx,
      name: formatRoomName(id),
      cat: getRoomCat(id),
    }));

    this._buildShell();
    this._bindEvents();
    this._renderSidebar();

    try {
      await this.interiors._spawnPlayer();
    } catch (err) {
      console.warn('[InteriorViewer] Failed to spawn preview trainer:', err);
    }

    const reqRoom = new URLSearchParams(window.location.search).get('room');
    const initialId =
      reqRoom && this.interiors._roomRegistry.has(reqRoom) ? reqRoom : this.roomsList[0]?.id || 'bedroom_2f';

    await this.selectRoom(initialId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">Interiors</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div class="mv-sub-links">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/world/'))}">World ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/props/'))}">Props ↗</a>
            </div>
            <span id="iv-count">0 / ${this.roomsList.length}</span>
          </div>
        </div>

        <div class="mv-filters">
          <input
            id="iv-search"
            class="mv-input"
            type="search"
            placeholder="Search room name or id..."
            autocomplete="off"
          />
          <div id="iv-cats" class="iv-cat-pills">
            ${CATEGORIES.map(
              (c) =>
                `<button type="button" class="iv-cat-pill${c.id === this.catFilter ? ' active' : ''}" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>`
            ).join('')}
          </div>
        </div>

        <div id="iv-list" class="mv-list" role="listbox" aria-label="Game interiors"></div>
      </aside>

      <main id="iv-stage" class="mv-stage">
        <canvas id="iv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="iv-hud-idx" class="mv-hud-num">#01</span>
              <span id="iv-hud-name" class="mv-hud-name">Loading…</span>
              <span id="iv-hud-id" class="mv-hud-id"></span>
            </div>
          </div>

          <div class="mv-hud-actions">
            <span id="iv-status" class="mv-status-badge is-loading">Loading…</span>
            <button id="iv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
            <button id="iv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
            <button id="iv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · R: Reset Camera · W: Wireframe · [ / ]: Prev/Next</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn active" type="button" data-cam-preset="game">Game</button>
            <button class="mv-btn" type="button" data-cam-preset="orbit">3/4 Orbit</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
          </div>

          <div class="mv-bar-group">
            <span class="mv-bar-label">Light</span>
            ${Object.entries(LIGHTING_PRESETS)
              .map(
                ([k, p]) =>
                  `<button class="mv-btn${k === this.lightingPreset ? ' active' : ''}" type="button" data-light-preset="${escapeHtml(k)}">${escapeHtml(p.label)}</button>`
              )
              .join('')}
          </div>

          <div class="mv-bar-group">
            <span class="mv-bar-label">Overlay</span>
            <button id="iv-toggle-colliders" class="mv-btn" type="button">Colliders</button>
            <button id="iv-toggle-warps" class="mv-btn active" type="button">Warps</button>
            <button id="iv-toggle-spawns" class="mv-btn" type="button">Spawns</button>
            <button id="iv-toggle-wireframe" class="mv-btn" type="button">Wireframe</button>
          </div>
        </div>
      </main>

      <aside id="iv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#iv-count'),
      search: this.rootEl.querySelector('#iv-search'),
      cats: this.rootEl.querySelector('#iv-cats'),
      list: this.rootEl.querySelector('#iv-list'),
      stage: this.rootEl.querySelector('#iv-stage'),
      canvas: this.rootEl.querySelector('#iv-canvas'),
      hudIdx: this.rootEl.querySelector('#iv-hud-idx'),
      hudName: this.rootEl.querySelector('#iv-hud-name'),
      hudId: this.rootEl.querySelector('#iv-hud-id'),
      status: this.rootEl.querySelector('#iv-status'),
      prevBtn: this.rootEl.querySelector('#iv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#iv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#iv-inspector-toggle'),
      toggleColliders: this.rootEl.querySelector('#iv-toggle-colliders'),
      toggleWarps: this.rootEl.querySelector('#iv-toggle-warps'),
      toggleSpawns: this.rootEl.querySelector('#iv-toggle-spawns'),
      toggleWireframe: this.rootEl.querySelector('#iv-toggle-wireframe'),
      inspector: this.rootEl.querySelector('#iv-inspector'),
    };

    this._attachStageRenderHooks();
  }

  _initThree() {
    this.renderer = null;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f172a');

    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 450);
    this.camera.position.set(0, STAGE_Y + 12, 12);

    this.hemiLight = new THREE.HemisphereLight(0xeaf6ff, 0x334155, 1.15);
    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xbfdbfe, 0.42);
    this.scene.add(this.hemiLight, this.sunLight, this.fillLight);

    this.overlayGroup = new THREE.Group();
    this.overlayGroup.name = 'InteriorDevOverlays';
    this.scene.add(this.overlayGroup);

    this.clock = new THREE.Clock();
  }

  _attachStageRenderHooks() {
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
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 180;
    this.controls.maxPolarAngle = Math.PI * 0.49;

    this._applyLightingPreset(this.lightingPreset);

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(stage);
  }

  _bindEvents() {
    this.els.search.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this._renderSidebar();
    });

    this.els.cats.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      this.catFilter = btn.dataset.cat;
      this.els.cats.querySelectorAll('.iv-cat-pill').forEach((el) => {
        el.classList.toggle('active', el.dataset.cat === this.catFilter);
      });
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-room-id]');
      if (!btn) return;
      this.selectRoom(btn.dataset.roomId);
    });

    this.els.prevBtn.addEventListener('click', () => this._stepRoom(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepRoom(1));

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorCollapsed = !this.inspectorCollapsed;
      this.rootEl.classList.toggle('inspector-collapsed', this.inspectorCollapsed);
      this.els.inspectorToggle.classList.toggle('active', !this.inspectorCollapsed);
    });

    this.rootEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyCameraPreset(btn.dataset.camPreset);
      });
    });

    this.rootEl.querySelectorAll('[data-light-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyLightingPreset(btn.dataset.lightPreset);
      });
    });

    this.els.toggleColliders.addEventListener('click', () => {
      this.showColliders = !this.showColliders;
      this.els.toggleColliders.classList.toggle('active', this.showColliders);
      this._rebuildOverlays();
    });

    this.els.toggleWarps.addEventListener('click', () => {
      this.showWarps = !this.showWarps;
      this.els.toggleWarps.classList.toggle('active', this.showWarps);
      this._rebuildOverlays();
    });

    this.els.toggleSpawns.addEventListener('click', () => {
      this.showSpawns = !this.showSpawns;
      this.els.toggleSpawns.classList.toggle('active', this.showSpawns);
      this._rebuildOverlays();
    });

    this.els.toggleWireframe.addEventListener('click', () => {
      this.wireframe = !this.wireframe;
      this.els.toggleWireframe.classList.toggle('active', this.wireframe);
      this._applyWireframe();
    });

    this.els.inspector.addEventListener('click', (e) => {
      const focusBtn = e.target.closest('[data-focus-x]');
      if (focusBtn) {
        const lx = Number(focusBtn.dataset.focusX) || 0;
        const lz = Number(focusBtn.dataset.focusZ) || 0;
        if (this.activeRoom) {
          this.controls.target.set(this.activeRoom.offsetX + lx, STAGE_Y + 0.5, lz);
          this.camera.position.set(this.activeRoom.offsetX + lx, STAGE_Y + 6.5, lz + 6.2);
          this.controls.update();
        }
        return;
      }

      const jumpBtn = e.target.closest('[data-jump-room]');
      if (jumpBtn) {
        e.stopPropagation();
        this.selectRoom(jumpBtn.dataset.jumpRoom);
        return;
      }

      const toggleBtn = e.target.closest('[data-inspector-toggle]');
      if (toggleBtn) {
        const key = toggleBtn.dataset.inspectorToggle;
        if (key === 'bounds') {
          this.showBounds = !this.showBounds;
          this._rebuildOverlays();
          this._renderInspector();
        } else if (key === 'trainer') {
          this.showTrainer = !this.showTrainer;
          if (this.interiors.trainer?.root) {
            this.interiors.trainer.root.visible = this.showTrainer;
          }
          this._renderInspector();
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'BracketLeft') {
        e.preventDefault();
        this._stepRoom(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'BracketRight') {
        e.preventDefault();
        this._stepRoom(1);
      } else if (e.code === 'KeyR') {
        this._applyCameraPreset(this.cameraPreset);
      } else if (e.code === 'KeyW') {
        this.wireframe = !this.wireframe;
        this.els.toggleWireframe.classList.toggle('active', this.wireframe);
        this._applyWireframe();
      } else if (e.code === 'Digit1') {
        this._applyCameraPreset('game');
      } else if (e.code === 'Digit2') {
        this._applyCameraPreset('orbit');
      } else if (e.code === 'Digit3') {
        this._applyCameraPreset('top');
      } else if (e.code === 'Digit4') {
        this._applyCameraPreset('front');
      }
    });
  }

  _getFilteredRooms() {
    const q = this.searchQuery.trim().toLowerCase();
    return this.roomsList.filter((r) => {
      if (this.catFilter !== 'all' && r.cat !== this.catFilter) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q);
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredRooms();
    this.els.count.textContent = `${filtered.length} / ${this.roomsList.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No interiors match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map(
        (r) => `
          <button
            type="button"
            class="mv-item${r.id === this.selectedRoomId ? ' active' : ''}"
            data-room-id="${escapeHtml(r.id)}"
          >
            <span class="mv-item-num">${String(r.idx + 1).padStart(2, '0')}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(r.name)}</span>
              <span class="mv-item-id">${escapeHtml(r.id)}</span>
            </span>
            <span class="iv-badge cat-${escapeHtml(r.cat)}">${escapeHtml(CAT_LABELS[r.cat] || r.cat)}</span>
          </button>
        `
      )
      .join('');

    const activeEl = this.els.list.querySelector('.mv-item.active');
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }

  _stepRoom(delta) {
    const list = this._getFilteredRooms();
    const pool = list.length > 0 ? list : this.roomsList;
    if (pool.length === 0) return;
    const curIdx = pool.findIndex((r) => r.id === this.selectedRoomId);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + delta + pool.length) % pool.length;
    this.selectRoom(pool[nextIdx].id);
  }

  async selectRoom(roomId) {
    const token = ++this._selectToken;
    this.selectedRoomId = roomId;
    this._renderSidebar();

    this.els.status.className = 'mv-status-badge is-loading';
    this.els.status.textContent = 'Building…';

    const meta = this.roomsList.find((r) => r.id === roomId);
    this.els.hudIdx.textContent = `#${String((meta?.idx ?? 0) + 1).padStart(2, '0')}`;
    this.els.hudName.textContent = formatRoomName(roomId);
    this.els.hudId.textContent = roomId;

    try {
      const room = await this.interiors.waitForRoomModels(roomId);
      if (token !== this._selectToken) return;
      if (!room) {
        this.els.status.className = 'mv-status-badge is-warn';
        this.els.status.textContent = 'Missing Room';
        return;
      }

      this.activeRoom = room;
      for (const [id, r] of this.interiors.rooms.entries()) {
        r.group.visible = id === roomId;
      }

      // Position preview trainer at default spawn
      if (this.interiors.trainer?.root) {
        const sp = room.spawns?.default || { x: 0, z: 0, yaw: 0 };
        this.interiors.trainer.root.position.set(room.offsetX + (sp.x || 0), STAGE_Y, sp.z || 0);
        this.interiors.trainer.root.rotation.y = sp.yaw ?? 0;
        this.interiors.trainer.root.visible = this.showTrainer;
      }

      // Relocate directional sun & shadow frustum onto this room's offsetX (scaled for large dungeons)
      const sb = Math.max(14, (room.halfW || 6) + 5, (room.halfD || 6) + 5);
      const lScale = Math.max(1, sb / 16);
      this.sunLight.target.position.set(room.offsetX, STAGE_Y, 0);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.position.set(room.offsetX + 10 * lScale, STAGE_Y + 18 * lScale, 12 * lScale);
      this.fillLight.position.set(room.offsetX - 9 * lScale, STAGE_Y + 10 * lScale, -10 * lScale);
      this.sunLight.shadow.camera.left = -sb;
      this.sunLight.shadow.camera.right = sb;
      this.sunLight.shadow.camera.top = sb;
      this.sunLight.shadow.camera.bottom = -sb;
      this.sunLight.shadow.camera.far = Math.max(90, lScale * 75);
      this.sunLight.shadow.camera.updateProjectionMatrix();

      this._syncRoomAtmosphere(roomId);
      this._applyWireframe();
      this._rebuildOverlays();
      this._applyCameraPreset(this.cameraPreset);
      this._renderInspector();

      const resolvedLabel = this.interiors.getRoomLabel(roomId);
      this.els.hudName.textContent = resolvedLabel || formatRoomName(roomId);
      this.els.status.className = 'mv-status-badge is-ready';
      this.els.status.textContent = 'Ready';

      const url = new URL(window.location.href);
      url.searchParams.set('room', roomId);
      window.history.replaceState(null, '', url);
    } catch (err) {
      if (token !== this._selectToken) return;
      console.error('[InteriorViewer] Failed to load room:', roomId, err);
      this.els.status.className = 'mv-status-badge is-warn';
      this.els.status.textContent = 'Load Error';
    }
  }

  _syncRoomAtmosphere(roomId) {
    const atmo = getRoomAtmosphere(roomId);
    if (atmo) {
      this.scene.background.set(atmo.bg);
      this.scene.fog = new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
      this.hemiLight.color.setHex(atmo.hemiSky);
      this.hemiLight.groundColor.setHex(atmo.hemiGround);
      this.hemiLight.intensity = atmo.hemiIntensity;
      this.sunLight.color.setHex(atmo.sunColor);
      this.sunLight.intensity = atmo.sunIntensity;
      this.fillLight.intensity = atmo.fillIntensity;
      if (this.renderer) {
        this.renderer.toneMappingExposure = atmo.exposure;
      }
      return;
    }
    this._applyLightingPreset(this.lightingPreset);
  }

  _applyLightingPreset(presetKey) {
    const preset = LIGHTING_PRESETS[presetKey] || LIGHTING_PRESETS.indoor;
    this.lightingPreset = presetKey;
    const atmo = getRoomAtmosphere(this.selectedRoomId);
    if (atmo && presetKey === 'indoor') {
      this.scene.background.set(atmo.bg);
      this.scene.fog = new THREE.FogExp2(atmo.fogColor, atmo.fogDensity);
      this.hemiLight.color.setHex(atmo.hemiSky);
      this.hemiLight.groundColor.setHex(atmo.hemiGround);
      this.hemiLight.intensity = atmo.hemiIntensity;
      this.sunLight.color.setHex(atmo.sunColor);
      this.sunLight.intensity = atmo.sunIntensity;
      this.fillLight.intensity = atmo.fillIntensity;
      if (this.renderer) {
        this.renderer.toneMappingExposure = atmo.exposure;
      }
    } else {
      this.scene.background.set(preset.bg);
      this.scene.fog = null;
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
      this.hemiLight.intensity = preset.hemiIntensity;
      this.sunLight.color.setHex(preset.sunColor);
      this.sunLight.intensity = preset.sunIntensity;
      this.fillLight.intensity = preset.fillIntensity;
      if (this.renderer) {
        this.renderer.toneMappingExposure = preset.exposure;
      }
    }

    this.rootEl?.querySelectorAll('[data-light-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lightPreset === presetKey);
    });
  }

  _applyCameraPreset(preset) {
    this.cameraPreset = preset;
    this.rootEl?.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.camPreset === preset);
    });
    if (!this.activeRoom || !this.controls) return;

    const room = this.activeRoom;
    const hw = Math.max(4, room.halfW || 5);
    const hd = Math.max(4, room.halfD || 5);
    const cx = room.offsetX;
    const cy = STAGE_Y + 0.8;
    const cz = 0;

    // Aspect- and FOV-aware camera distance so small interiors and huge 60m dungeons frame cleanly
    const vFov = THREE.MathUtils.degToRad(this.camera.fov || 40);
    const tanHalfV = Math.tan(vFov * 0.5);
    const tanHalfH = tanHalfV * Math.max(0.65, this.camera.aspect || 1.5);
    const fitWidth = (hw + 1.4) / tanHalfH;
    const fitDepth = (hd + 1.4) / tanHalfV;
    const span = Math.max(hw, hd);
    const dist = Math.max(10.5, fitWidth * 0.88, fitDepth * 0.92, span * 1.75);

    this.controls.target.set(cx, cy, cz);

    if (preset === 'top') {
      const topDist = Math.max(12, (hw + 1.2) / tanHalfH, (hd + 1.2) / tanHalfV);
      this.camera.position.set(cx, STAGE_Y + topDist, 0.01);
    } else if (preset === 'front') {
      this.camera.position.set(cx, STAGE_Y + Math.max(4.5, dist * 0.34), dist * 1.05);
    } else if (preset === 'orbit') {
      this.camera.position.set(cx + dist * 0.64, STAGE_Y + dist * 0.68, dist * 0.76);
    } else {
      // 'game' preset matching InteriorManager isometric pitch while fitting full room/dungeon
      this.camera.position.set(cx, STAGE_Y + dist * 0.76, dist * 0.72);
    }
    this.controls.update();
  }

  _applyWireframe() {
    if (!this.activeRoom?.group) return;
    this.activeRoom.group.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && 'wireframe' in m) {
          m.wireframe = this.wireframe;
        }
      }
    });
  }

  _rebuildOverlays() {
    while (this.overlayGroup.children.length > 0) {
      const child = this.overlayGroup.children.pop();
      disposeObject3D(child);
    }

    const room = this.activeRoom;
    if (!room) return;
    this.overlayGroup.position.set(room.offsetX, STAGE_Y, 0);

    if (this.showBounds) {
      const boxGeo = new THREE.BoxGeometry(room.halfW * 2, 3.2, room.halfD * 2);
      const edges = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
      );
      line.position.set(0, 1.6, 0);
      this.overlayGroup.add(line);
    }

    if (this.showColliders) {
      const colMat = new THREE.LineBasicMaterial({ color: 0xf59e0b });
      for (const b of room.boxes || []) {
        const w = Math.max(0.1, (b.hw || 0.25) * 2);
        const d = Math.max(0.1, (b.hd || 0.25) * 2);
        const g = new THREE.BoxGeometry(w, 1.35, d);
        const e = new THREE.EdgesGeometry(g);
        g.dispose();
        const seg = new THREE.LineSegments(e, colMat.clone());
        seg.position.set(b.x, 0.68, b.z);
        this.overlayGroup.add(seg);
      }

      const circMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      });
      for (const c of room.circles || []) {
        const r = Math.max(0.15, c.radius || 0.4);
        const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.05, r - 0.08), r, 24), circMat.clone());
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(c.x, 0.07, c.z);
        this.overlayGroup.add(ring);
      }
    }

    if (this.showWarps) {
      for (const w of room.warps || []) {
        const r = Math.max(0.45, w.radius || 0.75);
        const color = w.teleporterTo
          ? 0xd946ef
          : w.exitToOverworld
          ? 0xef4444
          : w.warpTo
          ? 0x22c55e
          : 0xf59e0b;
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(r, 24),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(w.x, 0.06, w.z);
        this.overlayGroup.add(disc);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r - 0.07, r, 24),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(w.x, 0.065, w.z);
        this.overlayGroup.add(ring);
      }
    }

    if (this.showSpawns) {
      for (const sp of Object.values(room.spawns || {})) {
        if (!sp || typeof sp.x !== 'number') continue;
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.26, 0.7, 12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
        );
        pin.position.set(sp.x, 0.35, sp.z);
        this.overlayGroup.add(pin);
      }
    }
  }

  _computeRoomStats(room) {
    let meshes = 0;
    let triangles = 0;
    room?.group?.traverse((obj) => {
      if (obj.isMesh) {
        meshes++;
        const idx = obj.geometry?.index;
        const pos = obj.geometry?.attributes?.position;
        if (idx) triangles += Math.floor(idx.count / 3);
        else if (pos) triangles += Math.floor(pos.count / 3);
      }
    });
    return { meshes, triangles };
  }

  _renderInspector() {
    const room = this.activeRoom;
    if (!room) {
      this.els.inspector.innerHTML = '';
      return;
    }

    const stats = this._computeRoomStats(room);
    const warps = room.warps || [];
    const spawns = Object.entries(room.spawns || {});
    const trainers = (room.entities || []).filter((e) => e.kind === 'trainer').length;
    const npcs = (room.entities || []).filter((e) => e.kind !== 'trainer').length;

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Room Telemetry</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">ID</span>
          <span class="mv-v">${escapeHtml(room.id)}</span>
          <span class="mv-k">Footprint</span>
          <span class="mv-v">${(room.halfW * 2).toFixed(1)} × ${(room.halfD * 2).toFixed(1)} m</span>
          <span class="mv-k">Stage Offset X</span>
          <span class="mv-v">${room.offsetX.toFixed(1)}</span>
          <span class="mv-k">Flags</span>
          <span class="mv-v">${
            room.isDungeon
              ? `${room.isDarkCave ? 'Dark Cave' : 'Dungeon'}${room.tileGrid?.tileset ? ` · ${room.tileGrid.tileset}` : ''}`
              : 'Handcrafted'
          }</span>
          <span class="mv-k">Meshes / Tris</span>
          <span class="mv-v">${stats.meshes} / ${stats.triangles.toLocaleString()}</span>
          <span class="mv-k">Colliders</span>
          <span class="mv-v">${(room.boxes || []).length} box · ${(room.circles || []).length} circ</span>
          <span class="mv-k">Entities</span>
          <span class="mv-v">${npcs} NPC/Obj · ${trainers} Trainer</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Quick Toggles</h2>
        <div class="mv-toggle-grid">
          <button class="mv-btn${this.showBounds ? ' active' : ''}" type="button" data-inspector-toggle="bounds">Bounds</button>
          <button class="mv-btn${this.showTrainer ? ' active' : ''}" type="button" data-inspector-toggle="trainer">Trainer</button>
        </div>
        <a class="mv-btn iv-live-btn" href="${escapeHtml(appUrl(`?inspect=interior:${encodeURIComponent(room.id)}`))}">
          Open Live in Game ↗
        </a>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Warps &amp; Exits (${warps.length})</h2>
        <div class="iv-row-list">
          ${
            warps.length === 0
              ? '<span class="mv-k">No warps registered</span>'
              : warps
                  .map((w, i) => {
                    const tp = w.teleporterTo;
                    const target = w.exitToOverworld
                      ? `Exit → ${w.exitToOverworld}`
                      : w.warpTo
                      ? `Warp → ${w.warpTo}`
                      : tp
                      ? `Teleporter → (${Number(tp.x || 0).toFixed(1)}, ${Number(tp.z || 0).toFixed(1)})`
                      : `Warp #${i + 1}`;
                    const canJump = Boolean(w.warpTo && this.interiors._roomRegistry.has(w.warpTo));
                    return `
                      <div class="iv-row-btn" data-focus-x="${escapeHtml(w.x)}" data-focus-z="${escapeHtml(w.z)}" title="Click to focus camera">
                        <div>
                          <div>${escapeHtml(target)}</div>
                          <div class="iv-row-meta">(${Number(w.x).toFixed(1)}, ${Number(w.z).toFixed(1)}) r=${Number(w.radius || 0.8).toFixed(1)}</div>
                        </div>
                        ${
                          canJump
                            ? `<button type="button" class="iv-jump-link" data-jump-room="${escapeHtml(w.warpTo)}">Go →</button>`
                            : ''
                        }
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Spawn Points (${spawns.length})</h2>
        <div class="iv-row-list">
          ${spawns
            .map(
              ([key, sp]) => `
                <button type="button" class="iv-row-btn" data-focus-x="${escapeHtml(sp.x)}" data-focus-z="${escapeHtml(sp.z)}">
                  <span>${escapeHtml(key)}</span>
                  <span class="iv-row-meta">(${Number(sp.x).toFixed(1)}, ${Number(sp.z).toFixed(1)})</span>
                </button>
              `
            )
            .join('')}
        </div>
      </section>
    `;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.showTrainer && this.interiors?.trainer?.update) {
      this.interiors.trainer.update(dt);
    }
    if (this.activeRoom?.entities) {
      for (const ent of this.activeRoom.entities) {
        if (ent.inst?.update && ent.inst.root?.visible !== false) {
          ent.inst.update(dt);
        }
      }
    }
    if (this.activeRoom && Array.isArray(this.interiors?._glowMeshes)) {
      const rid = this.activeRoom.id;
      for (let i = 0; i < this.interiors._glowMeshes.length; i++) {
        const g = this.interiors._glowMeshes[i];
        if (g.roomId === rid && g.mesh?.material) {
          g.mesh.material.emissiveIntensity = 0.55 + Math.sin(elapsed * 3.0 + i) * 0.25;
        }
      }
    }

    this.controls?.update();
    this.renderer?.render(this.scene, this.camera);
  }
}

const rootEl = document.getElementById('interior-app');
if (rootEl) {
  const viewer = new InteriorDevViewer(rootEl);
  viewer.start();
}
