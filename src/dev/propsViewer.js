import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PROP_MODELS, PROP_MODELS_BY_ID } from '../data/propsCatalog.js';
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
    keyPos: [4.5, 7.0, 5.2],
    fillColor: 0xbfd9ff,
    fillIntensity: 0.72,
    fillPos: [-4.0, 3.2, 3.0],
    rimColor: 0x7dd3fc,
    rimIntensity: 1.15,
    rimPos: [-3.0, 4.5, -5.0],
    exposure: 1.05,
  },
  overworld: {
    label: 'Daylight',
    hemiSky: 0xf0f9ff,
    hemiGround: 0x3b6e38,
    hemiIntensity: 1.12,
    keyColor: 0xfff5db,
    keyIntensity: 1.75,
    keyPos: [6.0, 9.0, 5.0],
    fillColor: 0xdbeafe,
    fillIntensity: 0.48,
    fillPos: [-4.5, 3.0, 3.2],
    rimColor: 0xfef3c7,
    rimIntensity: 0.62,
    rimPos: [-3.5, 4.0, -4.5],
    exposure: 1.08,
  },
  dramatic: {
    label: 'Dramatic',
    hemiSky: 0x475569,
    hemiGround: 0x090d16,
    hemiIntensity: 0.55,
    keyColor: 0xffedd5,
    keyIntensity: 2.35,
    keyPos: [4.2, 6.6, 4.0],
    fillColor: 0x38bdf8,
    fillIntensity: 0.45,
    fillPos: [-4.8, 2.2, 2.8],
    rimColor: 0xf97316,
    rimIntensity: 1.75,
    rimPos: [-2.6, 4.5, -5.2],
    exposure: 1.1,
  },
};

const BG_SWATCHES = [
  { id: 'slate', label: 'Slate Studio', hex: '#141c2f' },
  { id: 'charcoal', label: 'Dark Charcoal', hex: '#0d1117' },
  { id: 'sky', label: 'Sky Blue', hex: '#7fc8f8' },
  { id: 'light', label: 'Soft Light', hex: '#e2e8f0' },
];

const CATEGORY_META = {
  building: { label: 'Building', bg: '#dc2626', text: '#fee2e2', icon: '🏛️' },
  overworld: { label: 'Overworld', bg: '#0284c7', text: '#e0f2fe', icon: '🚢' },
  interior: { label: 'Interior', bg: '#7c3aed', text: '#f3e8ff', icon: '🖥️' },
  nature: { label: 'Nature', bg: '#16a34a', text: '#dcfce7', icon: '🌲' },
};

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'building', label: 'Buildings' },
  { id: 'overworld', label: 'Overworld' },
  { id: 'interior', label: 'Interiors' },
  { id: 'nature', label: 'Nature' },
];

const TEXTURE_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap'];

function computeDiagnostics(inst, rawEntry) {
  let meshCount = 0;
  let triangleCount = 0;
  let vertexCount = 0;
  const materials = new Set();
  const textures = new Set();
  const bones = new Set();

  inst.model.traverse((obj) => {
    if (obj.isMesh) {
      meshCount += 1;
      const geom = obj.geometry;
      if (geom) {
        const pos = geom.attributes?.position;
        if (pos) vertexCount += pos.count;
        triangleCount += geom.index ? geom.index.count / 3 : pos ? pos.count / 3 : 0;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        materials.add(mat);
        for (const key of TEXTURE_KEYS) {
          if (mat[key]) textures.add(mat[key]);
        }
      }
    } else if (obj.isBone) {
      bones.add(obj.name || obj.uuid);
    }
  });

  const scaledBox = new THREE.Box3().setFromObject(inst.root);
  const scaledSize = new THREE.Vector3();
  scaledBox.getSize(scaledSize);

  const rawSize = new THREE.Vector3();
  if (rawEntry?.rawSize) {
    rawSize.copy(rawEntry.rawSize);
  } else if (rawEntry?.gltf?.scene) {
    new THREE.Box3().setFromObject(rawEntry.gltf.scene).getSize(rawSize);
  } else {
    rawSize.copy(scaledSize);
  }

  return {
    meshCount,
    triangleCount: Math.round(triangleCount),
    vertexCount,
    materialCount: materials.size,
    textureCount: textures.size,
    boneCount: bones.size,
    scaledBox,
    scaledSize,
    rawSize,
  };
}

class PropsViewerApp {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.selectedId = PROP_MODELS[0]?.id || 'lab_building';
    this.searchQuery = '';
    this.categoryFilter = 'ALL';
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.autoRotate = true;
    this.paused = false;
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.inspectorOpen = true;

    this.activeClipName = null;
    this.currentModel = null;
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1));
    this.wireframeOriginals = new Map();
    this._loadToken = 0;

    this._buildShell();
    this._initThree();
    this._bindEvents();

    const reqProp = new URLSearchParams(window.location.search).get('prop');
    const initialId = reqProp && PROP_MODELS_BY_ID[reqProp] ? reqProp : this.selectedId;
    this.selectModel(initialId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">3D Props &amp; Buildings</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/badges/'))}">Badges ↗</a>
            </div>
            <span id="pv-count">${PROP_MODELS.length} / ${PROP_MODELS.length}</span>
          </div>
        </div>

        <div class="mv-filters">
          <input id="pv-search" class="mv-input" type="search" placeholder="Search prop, building, or location..." autocomplete="off" />
          <div id="pv-cat-pills" class="iv-cat-pills" role="group" aria-label="Filter props by category">
            ${CATEGORY_FILTERS.map(
              (f) => `<button type="button" class="mv-btn iv-cat-pill${f.id === this.categoryFilter ? ' active' : ''}" data-cat-filter="${escapeHtml(f.id)}">${escapeHtml(f.label)}</button>`
            ).join('')}
          </div>
        </div>

        <div id="pv-list" class="mv-list" role="listbox" aria-label="3D Props"></div>
      </aside>

      <main id="pv-stage" class="mv-stage">
        <canvas id="pv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="pv-hud-num" class="mv-hud-num">#01</span>
              <span id="pv-hud-name" class="mv-hud-name">Prop</span>
              <span id="pv-hud-id" class="mv-hud-id">id</span>
            </div>
            <div id="pv-hud-cat" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="pv-status" class="mv-status-badge is-loading">Loading…</span>
            <select id="pv-select" class="mv-select mv-species-select" aria-label="Select prop model">
              ${PROP_MODELS.map(
                (p, idx) => `<option value="${escapeHtml(p.id)}">#${String(idx + 1).padStart(2, '0')} ${escapeHtml(p.name)}</option>`
              ).join('')}
            </select>
            <button id="pv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
            <button id="pv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
            <button id="pv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Anim</span>
            <div id="pv-clip-buttons" class="mv-btn-row"></div>
            <button id="pv-pause-btn" class="mv-btn" type="button">Pause</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
            <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
            <button class="mv-btn" type="button" data-cam-preset="back">Back</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button id="pv-autorotate-btn" class="mv-btn active" type="button">Auto-Rotate</button>
          </div>
        </div>
      </main>

      <aside id="pv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#pv-count'),
      search: this.rootEl.querySelector('#pv-search'),
      catPills: this.rootEl.querySelector('#pv-cat-pills'),
      list: this.rootEl.querySelector('#pv-list'),
      stage: this.rootEl.querySelector('#pv-stage'),
      canvas: this.rootEl.querySelector('#pv-canvas'),
      hudNum: this.rootEl.querySelector('#pv-hud-num'),
      hudName: this.rootEl.querySelector('#pv-hud-name'),
      hudId: this.rootEl.querySelector('#pv-hud-id'),
      hudCat: this.rootEl.querySelector('#pv-hud-cat'),
      status: this.rootEl.querySelector('#pv-status'),
      modelSelect: this.rootEl.querySelector('#pv-select'),
      prevBtn: this.rootEl.querySelector('#pv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#pv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#pv-inspector-toggle'),
      clipButtons: this.rootEl.querySelector('#pv-clip-buttons'),
      pauseBtn: this.rootEl.querySelector('#pv-pause-btn'),
      autoRotateBtn: this.rootEl.querySelector('#pv-autorotate-btn'),
      inspector: this.rootEl.querySelector('#pv-inspector'),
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

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 160);
    this.camera.position.set(5, 4, 8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 40;
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 1.8;

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.18);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.9);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.2;
    this.keyLight.shadow.camera.far = 42;
    const sb = 8.5;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.72);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);

    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(12, 24, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 48),
      new THREE.ShadowMaterial({ opacity: 0.32 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.002;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    this.axesHelper = new THREE.AxesHelper(1.5);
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
      const btn = e.target.closest('[data-prop-id]');
      if (!btn) return;
      this.selectModel(btn.dataset.propId);
    });

    this.els.modelSelect.addEventListener('change', (e) => this.selectModel(e.target.value));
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
      btn.addEventListener('click', () => this._applyCameraPreset(btn.dataset.camPreset));
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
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
      }
    });
  }

  _getFilteredModels() {
    const q = this.searchQuery.trim().toLowerCase();
    return PROP_MODELS.filter((p) => {
      if (this.categoryFilter !== 'ALL' && p.category !== this.categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredModels();
    this.els.count.textContent = `${filtered.length} / ${PROP_MODELS.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No props match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map((prop) => {
        const cm = CATEGORY_META[prop.category] || CATEGORY_META.overworld;
        return `
          <button type="button" class="mv-item${prop.id === this.selectedId ? ' active' : ''}" data-prop-id="${escapeHtml(prop.id)}">
            <span class="iv-thumb-box" style="font-size:18px;">${cm.icon}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(prop.name)}</span>
              <span class="mv-item-id">${escapeHtml(prop.location)}</span>
            </span>
            <span class="mv-type-pill" style="background:${cm.bg};color:${cm.text}">${escapeHtml(cm.label)}</span>
          </button>
        `;
      })
      .join('');
  }

  _stepModel(delta) {
    const list = this._getFilteredModels();
    const pool = list.length > 0 ? list : PROP_MODELS;
    const idx = pool.findIndex((p) => p.id === this.selectedId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    this.selectModel(pool[nextIdx].id);
  }

  selectModel(id) {
    const prop = PROP_MODELS_BY_ID[id] || PROP_MODELS[0];
    if (!prop) return;
    this.selectedId = prop.id;
    const indexNum = PROP_MODELS.findIndex((x) => x.id === prop.id) + 1;
    const cm = CATEGORY_META[prop.category] || CATEGORY_META.overworld;

    document.title = `${prop.name} — Copollamon 3D Props Viewer`;
    this.els.hudNum.textContent = `#${String(indexNum).padStart(2, '0')}`;
    this.els.hudName.textContent = prop.name;
    this.els.hudId.textContent = prop.id;
    this.els.hudCat.innerHTML = `<span class="mv-type-pill" style="background:${cm.bg};color:${cm.text}">${escapeHtml(cm.label)}</span> <span class="mv-type-pill" style="background:#1e293b;color:#cbd5e1">${escapeHtml(prop.location)}</span>`;
    this.els.modelSelect.value = prop.id;

    this._renderSidebar();
    this._loadActiveModel();

    const url = new URL(window.location.href);
    url.searchParams.set('prop', prop.id);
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
        if (!this.wireframeOriginals.has(mat)) this.wireframeOriginals.set(mat, Boolean(mat.wireframe));
        mat.wireframe = true;
      }
    });
  }

  async _loadActiveModel() {
    const prop = PROP_MODELS_BY_ID[this.selectedId];
    if (!prop) return;

    const token = ++this._loadToken;
    if (this.currentModel) {
      this._restoreWireframeOriginals();
      this.scene.remove(this.currentModel.root);
      this.currentModel.dispose?.();
      this.currentModel = null;
    }

    this.currentDiagnostics = null;
    this._renderClipButtons([]);
    this._setStatus(`Loading ${prop.id}.glb…`, 'is-loading');
    this._renderInspector();

    const resolvedUrl = resolveModelUrl(prop.modelUrl);
    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolvedUrl),
      instantiateModel(resolvedUrl, {
        targetHeight: null,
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

    const diag = computeDiagnostics(inst, rawEntry);
    this.currentDiagnostics = diag;
    if (!diag.scaledBox.isEmpty()) this.currentBox.copy(diag.scaledBox);
    this.boundsHelper.box.copy(this.currentBox);
    this.boundsHelper.visible = this.showBounds;

    this._applyWireframeState(inst);
    this._applyCameraPreset('reset');
    this._renderClipButtons(inst.clips || []);

    const defaultClip = inst.clips?.includes('Idle') ? 'Idle' : inst.clips?.[0] || null;
    if (defaultClip) this._playClip(defaultClip);
    else this.activeClipName = null;

    this._setStatus(inst.isFallback ? 'Fallback Mesh (GLB missing)' : 'GLB Loaded', inst.isFallback ? 'is-warn' : 'is-ready');
    this._renderInspector();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.2, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.72);

    const dirs = {
      reset: new THREE.Vector3(0.62, 0.40, 1.0),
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
        (clipName) => `<button type="button" class="mv-btn${clipName === this.activeClipName ? ' active' : ''}" data-clip-name="${escapeHtml(clipName)}">${escapeHtml(clipName)}</button>`
      )
      .join('');
    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.addEventListener('click', () => this._playClip(btn.dataset.clipName));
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
    model.play(clipName, { loop: isOneShot ? THREE.LoopOnce : THREE.LoopRepeat, clampWhenFinished: isOneShot });
  }

  _renderInspector() {
    const prop = PROP_MODELS_BY_ID[this.selectedId];
    if (!prop) return;
    const d = this.currentDiagnostics;
    const cm = CATEGORY_META[prop.category] || CATEGORY_META.overworld;

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Prop Summary</h2>
        <div style="font-weight:700;font-size:14px;">${escapeHtml(cm.icon)} ${escapeHtml(prop.name)}</div>
        <div class="mv-k" style="font-size:11px;margin-top:2px;">${escapeHtml(cm.label)} • ${escapeHtml(prop.location)}</div>
        <p class="mv-lore" style="margin-top:8px;">${escapeHtml(prop.desc)}</p>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Mesh &amp; Scale Telemetry</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(prop.modelUrl)}</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Materials</span><span class="mv-v">${d ? d.materialCount : '—'}</span>
          <span class="mv-k">Bones</span><span class="mv-v">${d ? d.boneCount : '—'}</span>
          <span class="mv-k">Size (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scene &amp; Lighting</h2>
        <div class="mv-btn-row">
          ${Object.entries(LIGHTING_PRESETS)
            .map(([id, preset]) => `<button type="button" class="mv-btn${this.lightingPreset === id ? ' active' : ''}" data-light-preset="${escapeHtml(id)}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>
        <div class="mv-swatches" role="group" aria-label="Background color">
          <span class="mv-k">BG</span>
          ${BG_SWATCHES.map(
            (sw) => `<button type="button" class="mv-swatch${this.bgId === sw.id ? ' active' : ''}" data-bg-id="${escapeHtml(sw.id)}" title="${escapeHtml(sw.label)}" style="background:${sw.hex}"></button>`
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
        } else if (kind === 'axes') {
          this.showAxes = !this.showAxes;
          this.axesHelper.visible = this.showAxes;
        } else if (kind === 'bounds') {
          this.showBounds = !this.showBounds;
          this.boundsHelper.visible = this.showBounds;
        } else if (kind === 'wireframe') {
          this.wireframe = !this.wireframe;
          this._applyWireframeState(this.currentModel);
        }
        this._renderInspector();
      });
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && this.currentModel) this.currentModel.update(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const appRoot = document.getElementById('viewer-app');
if (appRoot) new PropsViewerApp(appRoot);
