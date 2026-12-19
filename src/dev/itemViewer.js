import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ALL_ITEM_MODELS, ITEM_MODELS_BY_ID, getSellPrice } from '../data/items.js';
import { BADGE_LIST } from '../data/trainers.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import './modelViewer.css';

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

function formatDims(vec) {
  if (!vec) return '—';
  return `${vec.x.toFixed(2)} × ${vec.y.toFixed(2)} × ${vec.z.toFixed(2)}`;
}

const LIGHTING_PRESETS = {
  studio: {
    label: 'Studio',
    hemiSky: 0xe0f2fe,
    hemiGround: 0x26324d,
    hemiIntensity: 1.18,
    keyColor: 0xfff5e0,
    keyIntensity: 1.9,
    keyPos: [2.4, 3.8, 3.0],
    fillColor: 0xbfd9ff,
    fillIntensity: 0.72,
    fillPos: [-2.6, 1.8, 2.0],
    rimColor: 0x7dd3fc,
    rimIntensity: 1.2,
    rimPos: [-1.8, 2.8, -3.2],
    exposure: 1.05,
  },
  overworld: {
    label: 'Overworld',
    hemiSky: 0xf0f9ff,
    hemiGround: 0x3b6e38,
    hemiIntensity: 1.1,
    keyColor: 0xfff5db,
    keyIntensity: 1.65,
    keyPos: [3.4, 5.2, 2.8],
    fillColor: 0xdbeafe,
    fillIntensity: 0.45,
    fillPos: [-2.4, 1.8, 1.8],
    rimColor: 0xfef3c7,
    rimIntensity: 0.58,
    rimPos: [-2.0, 2.4, -2.8],
    exposure: 1.08,
  },
  dramatic: {
    label: 'Dramatic',
    hemiSky: 0x475569,
    hemiGround: 0x090d16,
    hemiIntensity: 0.55,
    keyColor: 0xffedd5,
    keyIntensity: 2.35,
    keyPos: [2.2, 3.6, 2.2],
    fillColor: 0x38bdf8,
    fillIntensity: 0.45,
    fillPos: [-2.8, 1.2, 1.6],
    rimColor: 0xf97316,
    rimIntensity: 1.75,
    rimPos: [-1.4, 2.6, -3.0],
    exposure: 1.1,
  },
};

const BG_SWATCHES = [
  { id: 'slate', label: 'Slate Studio', hex: '#141c2f' },
  { id: 'charcoal', label: 'Dark Charcoal', hex: '#0d1117' },
  { id: 'sky', label: 'Sky Blue', hex: '#7fc8f8' },
  { id: 'light', label: 'Soft Light', hex: '#e2e8f0' },
];

const BADGE_ENTRIES = BADGE_LIST.map((b) => ({
  ...b,
  id: b.id,
  name: b.name,
  category: 'badge',
  price: 0,
  notForSale: true,
  color: b.color || '#a8a29e',
  desc: b.desc || `Gym Badge awarded at ${b.gym || 'a Copolla Gym'}.`,
  modelUrl: b.modelUrl || `/models/badges/${b.id}.glb`,
  iconUrl: b.iconUrl || `/models/badges/icons/${b.id}.webp`,
}));

// Every previewable model: items first, then the Gym Badges.
const VIEWER_MODELS = [...ALL_ITEM_MODELS, ...BADGE_ENTRIES];
const VIEWER_MODELS_BY_ID = {
  ...ITEM_MODELS_BY_ID,
  ...Object.fromEntries(BADGE_ENTRIES.map((b) => [b.id, b])),
};

const CATEGORY_META = {
  ball: { label: 'Joeball', bg: '#dc2626', text: '#fee2e2' },
  medicine: { label: 'Medicine', bg: '#0284c7', text: '#e0f2fe' },
  battle: { label: 'Battle', bg: '#e11d48', text: '#ffe4e6' },
  vitamin: { label: 'Vitamin', bg: '#16a34a', text: '#dcfce7' },
  stone: { label: 'Stone', bg: '#9333ea', text: '#f3e8ff' },
  tm: { label: 'TM / HM', bg: '#059669', text: '#d1fae5' },
  treasure: { label: 'Treasure', bg: '#d97706', text: '#fef3c7' },
  key: { label: 'Key Item', bg: '#4f46e5', text: '#e0e7ff' },
  badge: { label: 'Badge', bg: '#ca8a04', text: '#fef9c3' },
};

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'ball', label: 'Joeballs' },
  { id: 'medicine', label: 'Medicine' },
  { id: 'vitamin', label: 'Vitamins' },
  { id: 'battle', label: 'Battle' },
  { id: 'stone', label: 'Stones' },
  { id: 'tm', label: 'TMs & HMs' },
  { id: 'treasure', label: 'Treasure' },
  { id: 'key', label: 'Key Items' },
  { id: 'badge', label: 'Badges' },
];

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
];

function getItemCategoryDisplay(item) {
  if (!item) return { label: 'Item', bg: '#334155', text: '#e2e8f0' };
  if (item.hmId) return { label: 'HM', bg: '#0d9488', text: '#ccfbf1' };
  return CATEGORY_META[item.category] || { label: item.category || 'Item', bg: '#334155', text: '#e2e8f0' };
}

function getItemPriceTag(item) {
  if (!item) return '';
  if (item.category === 'key' || item.hmId) return 'Key';
  if (item.category === 'badge') return 'Gym Reward';
  if (item.category === 'treasure') {
    const sell = getSellPrice(item);
    return sell > 0 ? `Sell ₽${sell.toLocaleString()}` : 'Treasure';
  }
  if (!item.notForSale && item.price > 0) return `₽${item.price.toLocaleString()}`;
  return 'Not for Sale';
}

function getItemEmojiFallback(item) {
  if (!item) return '📦';
  if (item.icon) return item.icon;
  if (item.category === 'ball') return '🔴';
  if (item.category === 'badge') return '🏅';
  if (item.category === 'tm' || item.tmId) return '💿';
  if (item.category === 'treasure') return '💎';
  if (item.escapeRope) return '🪢';
  if (item.repelSteps) return '🛡️';
  if (item.rareCandy) return '🍬';
  return '🧪';
}

function matchesCategory(item, filterId) {
  if (filterId === 'ALL') return true;
  if (filterId === 'tm') {
    return item.category === 'tm' || Boolean(item.tmId) || Boolean(item.hmId);
  }
  return item.category === filterId;
}

function computeModelDiagnostics(inst, rawEntry) {
  let meshCount = 0;
  let triangleCount = 0;
  let vertexCount = 0;
  const materialSet = new Set();
  const textureSet = new Set();
  const boneSet = new Set();

  inst.model.traverse((obj) => {
    if (obj.isBone) boneSet.add(obj);
    if (!obj.isMesh) return;
    meshCount += 1;
    const geo = obj.geometry;
    if (geo) {
      const posAttr = geo.getAttribute('position');
      if (posAttr) vertexCount += posAttr.count;
      if (geo.index) triangleCount += Math.floor(geo.index.count / 3);
      else if (posAttr) triangleCount += Math.floor(posAttr.count / 3);
    }
    if (obj.isSkinnedMesh && obj.skeleton?.bones) {
      for (const bone of obj.skeleton.bones) {
        if (bone) boneSet.add(bone);
      }
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      materialSet.add(mat);
      for (const key of TEXTURE_KEYS) {
        if (mat[key]) textureSet.add(mat[key]);
      }
    }
  });

  inst.root.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(inst.root);
  const scaledSize = new THREE.Vector3();
  if (!scaledBox.isEmpty()) scaledBox.getSize(scaledSize);

  return {
    meshCount,
    triangleCount,
    vertexCount,
    materialCount: materialSet.size,
    textureCount: textureSet.size,
    boneCount: boneSet.size,
    rawSize: rawEntry?.rawSize ? rawEntry.rawSize.clone() : null,
    scaledSize,
    scaledBox,
  };
}

function injectViewerStyles() {
  if (document.getElementById('iv-extra-styles')) return;
  const style = document.createElement('style');
  style.id = 'iv-extra-styles';
  style.textContent = `
    .iv-cat-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .iv-cat-pill {
      padding: 4px 8px;
      font-size: 11px;
      border-radius: 999px;
    }
    .iv-item-row {
      grid-template-columns: 34px minmax(0, 1fr) auto;
    }
    .iv-thumb-box {
      width: 34px;
      height: 34px;
      border-radius: 7px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid var(--mv-border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }
    .iv-thumb-img {
      width: 30px;
      height: 30px;
      object-fit: contain;
      display: block;
    }
    .iv-meta-col {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 3px;
    }
    .iv-price-tag {
      font-family: var(--mv-mono);
      font-size: 10px;
      color: var(--mv-muted);
    }
    .iv-icon-preview {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px;
      border-radius: 8px;
      background: rgba(11, 16, 27, 0.65);
      border: 1px solid var(--mv-border);
    }
    .iv-icon-preview-frame {
      width: 64px;
      height: 64px;
      border-radius: 8px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid var(--mv-border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 28px;
    }
    .iv-icon-preview-img {
      width: 56px;
      height: 56px;
      object-fit: contain;
      display: block;
    }
  `;
  document.head.appendChild(style);
}

class ItemDevViewer {
  constructor(rootEl) {
    injectViewerStyles();
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.categoryFilter = 'ALL';
    this.selectedId = VIEWER_MODELS[0]?.id || 'joeball';
    this.scaleMode = 'game';
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.autoRotate = true;
    this.paused = false;
    this.inspectorOpen = true;

    this.activeClipName = null;
    this.currentModel = null;
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(
      new THREE.Vector3(-0.3, 0, -0.3),
      new THREE.Vector3(0.3, 0.6, 0.3)
    );
    this.wireframeOriginals = new Map();
    this._loadToken = 0;

    this._buildShell();
    this._initThree();
    this._bindEvents();

    const reqItem = new URLSearchParams(window.location.search).get('item');
    const initialId = reqItem && VIEWER_MODELS_BY_ID[reqItem] ? reqItem : this.selectedId;
    this.selectModel(initialId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">3D Item Models</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/props/'))}">Props ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/badges/'))}">Badges ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon ↗</a>
            </div>
            <span id="iv-count">${VIEWER_MODELS.length} / ${VIEWER_MODELS.length}</span>
          </div>
        </div>

        <div class="mv-filters">
          <input
            id="iv-search"
            class="mv-input"
            type="search"
            placeholder="Search item name, id, or desc..."
            autocomplete="off"
          />
          <div id="iv-cat-pills" class="iv-cat-pills" role="group" aria-label="Filter items by category">
            ${CATEGORY_FILTERS.map(
              (f) => `
                <button
                  type="button"
                  class="mv-btn iv-cat-pill${f.id === this.categoryFilter ? ' active' : ''}"
                  data-cat-filter="${escapeHtml(f.id)}"
                >${escapeHtml(f.label)}</button>
              `
            ).join('')}
          </div>
        </div>

        <div id="iv-list" class="mv-list" role="listbox" aria-label="Item 3D models"></div>
      </aside>

      <main id="iv-stage" class="mv-stage">
        <canvas id="iv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="iv-hud-num" class="mv-hud-num">#01</span>
              <span id="iv-hud-name" class="mv-hud-name">Joeball</span>
              <span id="iv-hud-id" class="mv-hud-id">joeball</span>
            </div>
            <div id="iv-hud-cat" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="iv-status" class="mv-status-badge is-loading">Loading…</span>
            <select id="iv-select" class="mv-select mv-species-select" aria-label="Select item model">
              ${VIEWER_MODELS.map(
                (item, idx) =>
                  `<option value="${escapeHtml(item.id)}">#${String(idx + 1).padStart(2, '0')} ${escapeHtml(item.name)}</option>`
              ).join('')}
            </select>
            <button id="iv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
            <button id="iv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
            <button id="iv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe · 1–3: Clips</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Anim</span>
            <div id="iv-clip-buttons" class="mv-btn-row"></div>
            <button id="iv-pause-btn" class="mv-btn" type="button">Pause</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
            <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
            <button class="mv-btn" type="button" data-cam-preset="back">Back</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button id="iv-autorotate-btn" class="mv-btn active" type="button">Auto-Rotate</button>
          </div>
        </div>
      </main>

      <aside id="iv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#iv-count'),
      search: this.rootEl.querySelector('#iv-search'),
      catPills: this.rootEl.querySelector('#iv-cat-pills'),
      list: this.rootEl.querySelector('#iv-list'),
      stage: this.rootEl.querySelector('#iv-stage'),
      canvas: this.rootEl.querySelector('#iv-canvas'),
      hudNum: this.rootEl.querySelector('#iv-hud-num'),
      hudName: this.rootEl.querySelector('#iv-hud-name'),
      hudId: this.rootEl.querySelector('#iv-hud-id'),
      hudCat: this.rootEl.querySelector('#iv-hud-cat'),
      status: this.rootEl.querySelector('#iv-status'),
      modelSelect: this.rootEl.querySelector('#iv-select'),
      prevBtn: this.rootEl.querySelector('#iv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#iv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#iv-inspector-toggle'),
      clipButtons: this.rootEl.querySelector('#iv-clip-buttons'),
      pauseBtn: this.rootEl.querySelector('#iv-pause-btn'),
      autoRotateBtn: this.rootEl.querySelector('#iv-autorotate-btn'),
      inspector: this.rootEl.querySelector('#iv-inspector'),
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141c2f');

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.03, 80);
    this.camera.position.set(1.1, 0.9, 1.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 10;
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 2.4;
    this.controls.target.set(0, 0.27, 0);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.18);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.9);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.2;
    this.keyLight.shadow.camera.far = 16;
    const sb = 1.6;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.72);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.2);

    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(3.2, 12, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    this.axesHelper = new THREE.AxesHelper(0.75);
    this.axesHelper.visible = this.showAxes;
    this.scene.add(this.axesHelper);

    this.boundsHelper = new THREE.Box3Helper(this.currentBox, 0x38bdf8);
    this.boundsHelper.visible = this.showBounds;
    this.scene.add(this.boundsHelper);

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

    this.els.catPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat-filter]');
      if (!btn) return;
      this.categoryFilter = btn.dataset.catFilter;
      this.els.catPills.querySelectorAll('[data-cat-filter]').forEach((el) => {
        el.classList.toggle('active', el.dataset.catFilter === this.categoryFilter);
      });
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-item-id]');
      if (!btn) return;
      this.selectModel(btn.dataset.itemId);
    });

    this.els.modelSelect.addEventListener('change', (e) => {
      this.selectModel(e.target.value);
    });

    this.els.prevBtn.addEventListener('click', () => this._stepModel(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepModel(1));

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
    });

    this.els.pauseBtn.addEventListener('click', () => {
      this.paused = !this.paused;
      this.els.pauseBtn.classList.toggle('active', this.paused);
      this.els.pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
    });

    this.els.autoRotateBtn.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      this.els.autoRotateBtn.classList.toggle('active', this.autoRotate);
    });

    this.rootEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyCameraPreset(btn.dataset.camPreset);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (
        e.target &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'SELECT' ||
          e.target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'BracketLeft') {
        e.preventDefault();
        this._stepModel(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'BracketRight') {
        e.preventDefault();
        this._stepModel(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.els.autoRotateBtn.click();
      } else if (e.code === 'KeyR') {
        this._applyCameraPreset('reset');
      } else if (e.code === 'KeyW') {
        this.wireframe = !this.wireframe;
        this._applyWireframeState(this.currentModel);
        this._renderInspector();
      } else if (/^Digit[1-9]$/.test(e.code)) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        const clips = this.currentModel?.clips || [];
        if (clips[idx]) this._playClip(clips[idx]);
      }
    });
  }

  _getFilteredModels() {
    const q = this.searchQuery.trim().toLowerCase();
    return VIEWER_MODELS.filter((item) => {
      if (!matchesCategory(item, this.categoryFilter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.desc || '').toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredModels();
    this.els.count.textContent = `${filtered.length} / ${VIEWER_MODELS.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No items match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map((item) => {
        const cc = getItemCategoryDisplay(item);
        const emoji = getItemEmojiFallback(item);
        const iconSrc = item.iconUrl ? appUrl(item.iconUrl) : '';
        const priceTag = getItemPriceTag(item);
        return `
          <button
            type="button"
            class="mv-item iv-item-row${item.id === this.selectedId ? ' active' : ''}"
            data-item-id="${escapeHtml(item.id)}"
          >
            <span class="iv-thumb-box">
              ${
                iconSrc
                  ? `<img class="iv-thumb-img" src="${escapeHtml(iconSrc)}" alt="" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span style="display:none">${escapeHtml(emoji)}</span>`
                  : `<span>${escapeHtml(emoji)}</span>`
              }
            </span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(item.name)}</span>
              <span class="mv-item-id">${escapeHtml(item.id)}</span>
            </span>
            <span class="iv-meta-col">
              <span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(cc.label)}</span>
              <span class="iv-price-tag">${escapeHtml(priceTag)}</span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  _stepModel(delta) {
    const list = this._getFilteredModels();
    const pool = list.length > 0 ? list : VIEWER_MODELS;
    const idx = pool.findIndex((item) => item.id === this.selectedId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    this.selectModel(pool[nextIdx].id);
  }

  selectModel(id) {
    const item = VIEWER_MODELS_BY_ID[id] || VIEWER_MODELS[0];
    if (!item) return;
    this.selectedId = item.id;

    const indexNum = VIEWER_MODELS.findIndex((x) => x.id === item.id) + 1;
    const numLabel = `#${String(Math.max(1, indexNum)).padStart(2, '0')}`;
    const cc = getItemCategoryDisplay(item);
    document.title = `${item.name} — Copollamon 3D Item Viewer`;
    this.els.hudNum.textContent = numLabel;
    this.els.hudName.textContent = item.name;
    this.els.hudId.textContent = item.id;
    this.els.hudCat.innerHTML = `<span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(cc.label)}</span>`;
    this.els.modelSelect.value = item.id;

    this._renderSidebar();
    this._loadActiveModel();

    const url = new URL(window.location.href);
    url.searchParams.set('item', item.id);
    window.history.replaceState(null, '', url);
  }

  _setStatus(text, tone) {
    this.els.status.textContent = text;
    this.els.status.className = `mv-status-badge ${tone}`;
  }

  _restoreWireframeOriginals() {
    for (const [mat, orig] of this.wireframeOriginals.entries()) {
      if (mat && 'wireframe' in mat) mat.wireframe = orig;
    }
    this.wireframeOriginals.clear();
  }

  _applyWireframeState(modelObj) {
    this._restoreWireframeOriginals();
    if (!modelObj || !this.wireframe) return;
    modelObj.model.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || !('wireframe' in mat)) continue;
        if (!this.wireframeOriginals.has(mat)) {
          this.wireframeOriginals.set(mat, Boolean(mat.wireframe));
        }
        mat.wireframe = true;
      }
    });
  }

  async _loadActiveModel() {
    const item = VIEWER_MODELS_BY_ID[this.selectedId];
    if (!item) return;

    const token = ++this._loadToken;
    if (this.currentModel) {
      this._restoreWireframeOriginals();
      this.scene.remove(this.currentModel.root);
      this.currentModel.dispose?.();
      this.currentModel = null;
    }

    this.currentDiagnostics = null;
    this._renderClipButtons([]);
    this._setStatus(`Loading ${item.id}.glb…`, 'is-loading');
    this._renderInspector();

    const resolvedUrl = resolveModelUrl(item.modelUrl);
    const targetHeight = this.scaleMode === 'game' ? 0.54 : null;

    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolvedUrl),
      instantiateModel(resolvedUrl, {
        targetHeight,
        castShadow: true,
        receiveShadow: true,
        proceduralMotion: false,
      }),
    ]);

    if (token !== this._loadToken) {
      inst.dispose?.();
      return;
    }

    inst.root.position.set(0, 0, 0);
    this.scene.add(inst.root);
    this.currentModel = inst;

    const diag = computeModelDiagnostics(inst, rawEntry);
    this.currentDiagnostics = diag;

    if (!diag.scaledBox.isEmpty()) {
      this.currentBox.copy(diag.scaledBox);
    }
    this.boundsHelper.box.copy(this.currentBox);
    this.boundsHelper.visible = this.showBounds;

    this._applyWireframeState(inst);
    this._applyCameraPreset('reset');
    this._renderClipButtons(inst.clips || []);

    const defaultClip = inst.clips?.includes('Idle') ? 'Idle' : inst.clips?.[0] || null;
    if (defaultClip) {
      this._playClip(defaultClip);
    } else {
      this.activeClipName = null;
    }

    this._setStatus(
      inst.isFallback ? 'Fallback Mesh (GLB missing)' : 'GLB Loaded',
      inst.isFallback ? 'is-warn' : 'is-ready'
    );
    this._renderInspector();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.4);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.05, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.75);

    const dirs = {
      reset: new THREE.Vector3(0.58, 0.36, 1.0),
      front: new THREE.Vector3(0, 0.16, 1.0),
      side: new THREE.Vector3(1.0, 0.16, 0),
      back: new THREE.Vector3(0, 0.16, -1.0),
      top: new THREE.Vector3(0, 1.0, 0.12),
    };
    const dir = (dirs[preset] || dirs.reset).clone().normalize();
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.controls.update();
  }

  _applyLightingPreset(presetId) {
    const preset = LIGHTING_PRESETS[presetId] || LIGHTING_PRESETS.studio;
    this.lightingPreset = presetId;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.keyLight.color.setHex(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity;
    this.keyLight.position.set(...preset.keyPos);

    this.fillLight.color.setHex(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
    this.fillLight.position.set(...preset.fillPos);

    this.rimLight.color.setHex(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    this.rimLight.position.set(...preset.rimPos);

    this.renderer.toneMappingExposure = preset.exposure;
  }

  _renderClipButtons(clips) {
    if (!clips || clips.length === 0) {
      this.els.clipButtons.innerHTML = `<span class="mv-k">Static prop</span>`;
      return;
    }
    this.els.clipButtons.innerHTML = clips
      .map(
        (clipName, idx) => `
          <button
            type="button"
            class="mv-btn${clipName === this.activeClipName ? ' active' : ''}"
            data-clip-name="${escapeHtml(clipName)}"
            title="Shortcut: ${idx + 1}"
          >${escapeHtml(clipName)}</button>
        `
      )
      .join('');

    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._playClip(btn.dataset.clipName);
      });
    });
  }

  _playClip(clipName) {
    const model = this.currentModel;
    if (!model) return;
    this.activeClipName = clipName;
    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clipName === clipName);
    });
    const isOneShot = clipName === 'Open';
    model.play(clipName, {
      loop: isOneShot ? THREE.LoopOnce : THREE.LoopRepeat,
      clampWhenFinished: isOneShot,
    });
  }

  _renderInspector() {
    const item = VIEWER_MODELS_BY_ID[this.selectedId];
    if (!item) return;

    const d = this.currentDiagnostics;
    const emoji = getItemEmojiFallback(item);
    const iconSrc = item.iconUrl ? appUrl(item.iconUrl) : '';
    const priceTag = getItemPriceTag(item);

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">192×192 PNG Icon &amp; Info</h2>
        <div class="iv-icon-preview">
          <div class="iv-icon-preview-frame">
            ${
              iconSrc
                ? `<img class="iv-icon-preview-img" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(item.name)}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span style="display:none">${escapeHtml(emoji)}</span>`
                : `<span>${escapeHtml(emoji)}</span>`
            }
          </div>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:13px;">${escapeHtml(item.name)}</div>
            <div class="mv-k" style="font-size:11px;">${escapeHtml(priceTag)} • ${escapeHtml(getItemCategoryDisplay(item).label)}</div>
            <div class="mv-v" style="text-align:left;font-size:10px;color:var(--mv-muted);margin-top:3px;">${escapeHtml(item.iconUrl || '—')}</div>
          </div>
        </div>
        <p class="mv-lore">${escapeHtml(item.desc || '')}</p>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Mesh &amp; Rig Telemetry</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(item.modelUrl || '—')}</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Materials</span><span class="mv-v">${d ? d.materialCount : '—'}</span>
          <span class="mv-k">Textures</span><span class="mv-v">${d ? d.textureCount : '—'}</span>
          <span class="mv-k">Bones</span><span class="mv-v">${d ? d.boneCount : '—'}</span>
          <span class="mv-k">Clips</span><span class="mv-v">${this.currentModel?.clips?.length ? escapeHtml(this.currentModel.clips.join(', ')) : '—'}</span>
          <span class="mv-k">Raw (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
          <span class="mv-k">Scaled (m)</span><span class="mv-v">${d ? formatDims(d.scaledSize) : '—'}</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scale &amp; Scene</h2>
        <div class="mv-btn-row">
          <button type="button" class="mv-btn${this.scaleMode === 'game' ? ' active' : ''}" data-scale-mode="game">Game Scale (0.54m)</button>
          <button type="button" class="mv-btn${this.scaleMode === 'raw' ? ' active' : ''}" data-scale-mode="raw">Raw GLB</button>
        </div>
        <div class="mv-btn-row">
          ${Object.entries(LIGHTING_PRESETS)
            .map(
              ([id, preset]) => `
                <button type="button" class="mv-btn${this.lightingPreset === id ? ' active' : ''}" data-light-preset="${escapeHtml(id)}">${escapeHtml(preset.label)}</button>
              `
            )
            .join('')}
        </div>
        <div class="mv-swatches" role="group" aria-label="Background color">
          <span class="mv-k">BG</span>
          ${BG_SWATCHES.map(
            (sw) => `
              <button
                type="button"
                class="mv-swatch${this.bgId === sw.id ? ' active' : ''}"
                data-bg-id="${escapeHtml(sw.id)}"
                title="${escapeHtml(sw.label)}"
                style="background:${sw.hex}"
              ></button>
            `
          ).join('')}
        </div>
        <div class="mv-toggle-grid">
          <button type="button" class="mv-btn${this.showGrid ? ' active' : ''}" data-scene-toggle="grid">Grid</button>
          <button type="button" class="mv-btn${this.showAxes ? ' active' : ''}" data-scene-toggle="axes">Axes</button>
          <button type="button" class="mv-btn${this.showBounds ? ' active' : ''}" data-scene-toggle="bounds">Bounds</button>
          <button type="button" class="mv-btn${this.wireframe ? ' active' : ''}" data-scene-toggle="wireframe">Wireframe</button>
        </div>
      </section>
    `;

    this.els.inspector.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.scaleMode === this.scaleMode) return;
        this.scaleMode = btn.dataset.scaleMode;
        this._loadActiveModel();
      });
    });

    this.els.inspector.querySelectorAll('[data-light-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyLightingPreset(btn.dataset.lightPreset);
        this._renderInspector();
      });
    });

    this.els.inspector.querySelectorAll('[data-bg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sw = BG_SWATCHES.find((s) => s.id === btn.dataset.bgId);
        if (!sw) return;
        this.bgId = sw.id;
        this.scene.background = new THREE.Color(sw.hex);
        this.els.stage.style.background = sw.hex;
        this._renderInspector();
      });
    });

    this.els.inspector.querySelectorAll('[data-scene-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.sceneToggle;
        if (kind === 'grid') {
          this.showGrid = !this.showGrid;
          this.gridHelper.visible = this.showGrid;
          this._renderInspector();
        } else if (kind === 'axes') {
          this.showAxes = !this.showAxes;
          this.axesHelper.visible = this.showAxes;
          this._renderInspector();
        } else if (kind === 'bounds') {
          this.showBounds = !this.showBounds;
          this.boundsHelper.visible = this.showBounds;
          this._renderInspector();
        } else if (kind === 'wireframe') {
          this.wireframe = !this.wireframe;
          this._applyWireframeState(this.currentModel);
          this._renderInspector();
        }
      });
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && this.currentModel) {
      this.currentModel.update(dt);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const appRoot = document.getElementById('viewer-app');
if (appRoot) {
  new ItemDevViewer(appRoot);
}
