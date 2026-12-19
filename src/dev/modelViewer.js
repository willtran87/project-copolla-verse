import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { TYPE_COLORS, TYPES } from '../data/types.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import './modelViewer.css';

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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSpeciesTypes(sp) {
  if (!sp) return [];
  const raw = Array.isArray(sp.types) && sp.types.length > 0 ? sp.types : [sp.type];
  return raw.filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
}

function renderTypePills(sp) {
  return getSpeciesTypes(sp)
    .map((typeName) => {
      const tc = TYPE_COLORS[typeName] || TYPE_COLORS.Normal;
      return `<span class="mv-type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(typeName)}</span>`;
    })
    .join('');
}

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

function padDexNumber(num) {
  return String(num ?? '').padStart(3, '0');
}

function resolveModelUrl(modelUrl) {
  if (!modelUrl) return '';
  return new URL(appUrl(modelUrl), window.location.origin).href;
}

function formatDims(vec) {
  if (!vec) return '—';
  return `${vec.x.toFixed(2)} × ${vec.y.toFixed(2)} × ${vec.z.toFixed(2)}`;
}

function computeModelDiagnostics(inst, rawEntry) {
  let meshCount = 0;
  let triangleCount = 0;
  let vertexCount = 0;
  const materialSet = new Set();
  const textureSet = new Set();
  const boneSet = new Set();

  inst.model.traverse((obj) => {
    if (obj.isBone) {
      boneSet.add(obj);
    }
    if (!obj.isMesh) return;
    meshCount += 1;
    const geo = obj.geometry;
    if (geo) {
      const posAttr = geo.getAttribute('position');
      if (posAttr) {
        vertexCount += posAttr.count;
      }
      if (geo.index) {
        triangleCount += Math.floor(geo.index.count / 3);
      } else if (posAttr) {
        triangleCount += Math.floor(posAttr.count / 3);
      }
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
  if (!scaledBox.isEmpty()) {
    scaledBox.getSize(scaledSize);
  }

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

function getEvolutionTargets(sp) {
  const results = [];
  const seenIds = new Set();

  if (sp?.evolvesTo?.speciesId && SPECIES[sp.evolvesTo.speciesId]) {
    seenIds.add(sp.evolvesTo.speciesId);
    results.push({
      species: SPECIES[sp.evolvesTo.speciesId],
      hint: sp.evolvesTo.level ? `Lv. ${sp.evolvesTo.level}` : 'Evolves',
    });
  }

  if (Array.isArray(sp?.evolutions)) {
    for (const evo of sp.evolutions) {
      if (!evo?.speciesId || !SPECIES[evo.speciesId] || seenIds.has(evo.speciesId)) continue;
      seenIds.add(evo.speciesId);
      let hint = 'Evolves';
      if (evo.method === 'level' && evo.level) hint = `Lv. ${evo.level}`;
      else if (evo.method === 'stone' && evo.stone) hint = evo.stone.replace(/_/g, ' ');
      else if (evo.method === 'trade') hint = 'Trade';
      results.push({ species: SPECIES[evo.speciesId], hint });
    }
  }

  return results;
}

class CopollomonModelViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.typeFilter = 'ALL';
    this.selectedSpeciesId = SPECIES_LIST[0].id;
    this.scaleMode = 'game'; // 'game' | 'raw'
    this.combatMode = false;
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.autoRotate = false;
    this.paused = false;
    this.inspectorOpen = true;
    this.refPanelOpen = true;
    this.manifest = {};

    this.activeClipName = 'Idle';
    this.currentModel = null;
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
    this.wireframeOriginals = new Map();
    this._loadToken = 0;
    this._animToken = 0;
    this._animFinishCleanup = null;

    this._buildShell();
    this._initThree();
    this._bindEvents();
    this._loadManifest();

    const requestedSpecies = new URLSearchParams(window.location.search).get('species')?.trim();
    const reqLower = requestedSpecies?.toLowerCase();
    const matchedSpecies =
      (requestedSpecies && SPECIES[requestedSpecies]) ||
      (reqLower &&
        SPECIES_LIST.find(
          (sp) => sp.id.toLowerCase() === reqLower || sp.name.toLowerCase() === reqLower || String(sp.number) === requestedSpecies
        ));
    const initialSpeciesId = matchedSpecies ? matchedSpecies.id : SPECIES_LIST[0].id;
    this.selectSpecies(initialSpeciesId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">Copollamon</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/npcs/'))}">NPCs ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/vfx/'))}">VFX ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/atlas/'))}">Atlas ↗</a>
            </div>
            <span id="mv-count">0 / ${SPECIES_LIST.length}</span>
          </div>
        </div>
        <div class="mv-filters">
          <input
            id="mv-search"
            class="mv-input"
            type="search"
            placeholder="Search #number, name, or id..."
            autocomplete="off"
          />
          <select id="mv-type-filter" class="mv-select" aria-label="Filter by type">
            <option value="ALL">All Types (${SPECIES_LIST.length})</option>
            ${TYPES.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
          </select>
        </div>
        <div id="mv-list" class="mv-list" role="listbox" aria-label="Copollomon species"></div>
      </aside>

      <main id="mv-stage" class="mv-stage">
        <div id="mv-viewport" class="mv-viewport">
          <canvas id="mv-canvas" class="mv-canvas"></canvas>

          <div class="mv-hud-top">
            <div class="mv-hud-card">
              <div class="mv-hud-title">
                <span id="mv-hud-num" class="mv-hud-num">#001</span>
                <span id="mv-hud-name" class="mv-hud-name">Bulbajoe</span>
                <span id="mv-hud-id" class="mv-hud-id">bulbajoe</span>
              </div>
              <div id="mv-hud-types" class="mv-hud-types"></div>
            </div>

            <div class="mv-hud-actions">
              <span id="mv-status" class="mv-status-badge is-loading">Loading…</span>
              <select id="mv-species-select" class="mv-select mv-species-select" aria-label="Select Copollomon">
                ${SPECIES_LIST.map(
                  (sp) =>
                    `<option value="${escapeHtml(sp.id)}">#${escapeHtml(sp.number)} ${escapeHtml(sp.name)}</option>`
                ).join('')}
              </select>
              <button id="mv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
              <button id="mv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
              <button id="mv-ref-toggle" class="mv-btn active" type="button" title="Toggle Gen 1 Reference Panel (G)">Gen 1 Ref</button>
              <button id="mv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
            </div>
          </div>

          <div class="mv-hint">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe · G: Gen 1 Ref · 1–4: Clips</div>

          <div class="mv-hud-bottom">
            <div class="mv-bar-group">
              <span class="mv-bar-label">Anim</span>
              <div id="mv-clip-buttons" class="mv-btn-row"></div>
              <button id="mv-pause-btn" class="mv-btn" type="button">Pause</button>
            </div>
            <div class="mv-bar-group">
              <span class="mv-bar-label">View</span>
              <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
              <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
              <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
              <button class="mv-btn" type="button" data-cam-preset="back">Back</button>
              <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
              <button id="mv-autorotate-btn" class="mv-btn" type="button">Auto-Rotate</button>
            </div>
          </div>
        </div>

        <aside id="mv-ref-panel" class="mv-ref-panel" aria-label="Gen 1 Reference Evidence">
          <div class="mv-ref-head">
            <div class="mv-ref-title-group">
              <span class="mv-ref-title">Gen 1 Reference</span>
              <span id="mv-ref-dex" class="mv-ref-badge">#001</span>
            </div>
            <button id="mv-ref-close" class="mv-btn mv-ref-close-btn" type="button" title="Hide Reference Panel (G)">×</button>
          </div>

          <div class="mv-ref-card">
            <img id="mv-ref-img" class="mv-ref-img" alt="Official Gen 1 reference artwork" loading="lazy" />
            <div id="mv-ref-fallback" class="mv-ref-fallback" hidden>Reference image unavailable</div>
          </div>

          <div class="mv-ref-metrics">
            <div class="mv-ref-metric-row">
              <span class="mv-k">Pokédex Height</span>
              <span id="mv-ref-heightm" class="mv-v">—</span>
            </div>
            <div class="mv-ref-metric-row">
              <span class="mv-k">3D targetHeight</span>
              <span id="mv-ref-targeth" class="mv-v">—</span>
            </div>
            <div class="mv-ref-metric-row">
              <span class="mv-k">Scale Ratio</span>
              <span id="mv-ref-ratio" class="mv-ratio-badge">—</span>
            </div>
          </div>

          <div class="mv-ref-actions">
            <a id="mv-ref-atlas-link" class="mv-back-link mv-ref-link" href="${escapeHtml(appUrl('dev/atlas/'))}">Full-Dex Atlas ↗</a>
            <a id="mv-ref-raw-link" class="mv-back-link mv-ref-link" href="#" target="_blank" rel="noopener">Raw WebP ↗</a>
          </div>
        </aside>
      </main>

      <aside id="mv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#mv-count'),
      search: this.rootEl.querySelector('#mv-search'),
      typeFilter: this.rootEl.querySelector('#mv-type-filter'),
      list: this.rootEl.querySelector('#mv-list'),
      stage: this.rootEl.querySelector('#mv-stage'),
      viewport: this.rootEl.querySelector('#mv-viewport'),
      canvas: this.rootEl.querySelector('#mv-canvas'),
      hudNum: this.rootEl.querySelector('#mv-hud-num'),
      hudName: this.rootEl.querySelector('#mv-hud-name'),
      hudId: this.rootEl.querySelector('#mv-hud-id'),
      hudTypes: this.rootEl.querySelector('#mv-hud-types'),
      status: this.rootEl.querySelector('#mv-status'),
      speciesSelect: this.rootEl.querySelector('#mv-species-select'),
      prevBtn: this.rootEl.querySelector('#mv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#mv-next-btn'),
      refToggle: this.rootEl.querySelector('#mv-ref-toggle'),
      inspectorToggle: this.rootEl.querySelector('#mv-inspector-toggle'),
      clipButtons: this.rootEl.querySelector('#mv-clip-buttons'),
      pauseBtn: this.rootEl.querySelector('#mv-pause-btn'),
      autoRotateBtn: this.rootEl.querySelector('#mv-autorotate-btn'),
      refPanel: this.rootEl.querySelector('#mv-ref-panel'),
      refClose: this.rootEl.querySelector('#mv-ref-close'),
      refDex: this.rootEl.querySelector('#mv-ref-dex'),
      refImg: this.rootEl.querySelector('#mv-ref-img'),
      refFallback: this.rootEl.querySelector('#mv-ref-fallback'),
      refHeightM: this.rootEl.querySelector('#mv-ref-heightm'),
      refTargetH: this.rootEl.querySelector('#mv-ref-targeth'),
      refRatio: this.rootEl.querySelector('#mv-ref-ratio'),
      refAtlasLink: this.rootEl.querySelector('#mv-ref-atlas-link'),
      refRawLink: this.rootEl.querySelector('#mv-ref-raw-link'),
      inspector: this.rootEl.querySelector('#mv-inspector'),
    };
  }

  _initThree() {
    const { viewport, canvas } = this.els;
    const width = Math.max(1, viewport.clientWidth);
    const height = Math.max(1, viewport.clientHeight);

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

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    this.camera.position.set(1.8, 1.4, 2.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 20;
    this.controls.autoRotateSpeed = 2.2;
    this.controls.target.set(0, 0.5, 0);

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    const sb = 3.5;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.7);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);

    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    // Floor helpers
    this.gridHelper = new THREE.GridHelper(8, 16, 0x475569, 0x1e293b);
    this.gridHelper.position.y = 0;
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 48),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    this.axesHelper = new THREE.AxesHelper(1.2);
    this.axesHelper.visible = this.showAxes;
    this.scene.add(this.axesHelper);

    this.boundsHelper = new THREE.Box3Helper(this.currentBox, 0x38bdf8);
    this.boundsHelper.visible = this.showBounds;
    this.scene.add(this.boundsHelper);

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, viewport.clientWidth);
      const h = Math.max(1, viewport.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(viewport);

    this.clock = new THREE.Clock();
  }

  _bindEvents() {
    this.els.search.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this._renderSidebar();
    });

    this.els.typeFilter.addEventListener('change', (e) => {
      this.typeFilter = e.target.value;
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-species-id]');
      if (!btn) return;
      this.selectSpecies(btn.dataset.speciesId);
    });

    this.els.speciesSelect.addEventListener('change', (e) => {
      this.selectSpecies(e.target.value);
    });

    this.els.prevBtn.addEventListener('click', () => this.stepSpecies(-1));
    this.els.nextBtn.addEventListener('click', () => this.stepSpecies(1));

    this.els.refToggle.addEventListener('click', () => {
      this._toggleRefPanel();
    });

    this.els.refClose.addEventListener('click', () => {
      this._toggleRefPanel(false);
    });

    this.els.refImg.addEventListener('error', () => {
      this.els.refImg.hidden = true;
      this.els.refFallback.hidden = false;
    });

    this.els.refImg.addEventListener('load', () => {
      this.els.refImg.hidden = false;
      this.els.refFallback.hidden = true;
    });

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
    });

    this.els.pauseBtn.addEventListener('click', () => {
      this.paused = !this.paused;
      this.els.pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
      this.els.pauseBtn.classList.toggle('active', this.paused);
    });

    this.els.autoRotateBtn.addEventListener('click', () => {
      this._toggleAutoRotate();
    });

    this.rootEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyCameraPreset(btn.dataset.camPreset);
      });
    });

    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'ArrowLeft' || e.code === 'BracketLeft') {
        e.preventDefault();
        this.stepSpecies(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'BracketRight') {
        e.preventDefault();
        this.stepSpecies(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        this._toggleAutoRotate();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        this._applyCameraPreset('reset');
      } else if (e.code === 'KeyW') {
        e.preventDefault();
        this._toggleWireframe();
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        this._toggleRefPanel();
      } else if (e.code >= 'Digit1' && e.code <= 'Digit4') {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        const clips = this.currentModel?.clips || [];
        if (clips[idx]) {
          e.preventDefault();
          this._playClip(clips[idx]);
        }
      }
    });
  }

  _getFilteredSpecies() {
    const q = this.searchQuery.trim().toLowerCase();
    return SPECIES_LIST.filter((sp) => {
      const types = getSpeciesTypes(sp);
      if (this.typeFilter !== 'ALL' && !types.includes(this.typeFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        sp.id.toLowerCase().includes(q) ||
        sp.name.toLowerCase().includes(q) ||
        sp.number.toLowerCase().includes(q) ||
        String(Number(sp.number)).includes(q) ||
        types.some((t) => t.toLowerCase().includes(q))
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredSpecies();
    this.els.count.textContent = `${filtered.length} / ${SPECIES_LIST.length}`;

    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No Copollomon match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map((sp) => {
        const activeClass = sp.id === this.selectedSpeciesId ? ' active' : '';
        return `
          <button
            type="button"
            class="mv-item${activeClass}"
            data-species-id="${escapeHtml(sp.id)}"
            role="option"
            aria-selected="${sp.id === this.selectedSpeciesId ? 'true' : 'false'}"
          >
            <span class="mv-item-num">#${escapeHtml(sp.number)}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(sp.name)}</span>
              <span class="mv-item-id">${escapeHtml(sp.id)}</span>
            </span>
            <span class="mv-item-types">${renderTypePills(sp)}</span>
          </button>
        `;
      })
      .join('');
  }

  _scrollSelectedIntoView() {
    requestAnimationFrame(() => {
      this.els.list.querySelector('.mv-item.active')?.scrollIntoView({ block: 'nearest' });
    });
  }

  stepSpecies(delta) {
    const filtered = this._getFilteredSpecies();
    const list = filtered.length > 0 ? filtered : SPECIES_LIST;
    const idx = list.findIndex((sp) => sp.id === this.selectedSpeciesId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
    this.selectSpecies(list[nextIdx].id);
  }

  selectSpecies(speciesId) {
    const sp = SPECIES[speciesId] || SPECIES_LIST[0];
    this.selectedSpeciesId = sp.id;

    document.title = `#${sp.number} ${sp.name} — Copollomon Model Viewer`;
    this.els.hudNum.textContent = `#${sp.number}`;
    this.els.hudName.textContent = sp.name;
    this.els.hudId.textContent = sp.id;
    this.els.hudTypes.innerHTML = renderTypePills(sp);
    this.els.speciesSelect.value = sp.id;

    this._renderSidebar();
    this._scrollSelectedIntoView();
    this._renderRefPanel();
    this._loadActiveModel();

    const url = new URL(window.location.href);
    url.searchParams.set('species', sp.id);
    window.history.replaceState(null, '', url);
  }

  async _loadManifest() {
    try {
      const res = await fetch(appUrl('dev/models/manifest.json'));
      if (!res.ok) return;
      this.manifest = await res.json();
      this._renderRefPanel();
    } catch {
      // Optional enrichment; fallback paths already work without manifest.json.
    }
  }

  _toggleRefPanel(forceState) {
    this.refPanelOpen = typeof forceState === 'boolean' ? forceState : !this.refPanelOpen;
    this.els.stage.classList.toggle('ref-collapsed', !this.refPanelOpen);
    this.els.refToggle.classList.toggle('active', this.refPanelOpen);
  }

  _renderRefPanel() {
    const sp = SPECIES[this.selectedSpeciesId];
    if (!sp || !this.els.refPanel) return;

    const entry = this.manifest?.[sp.id];
    const refRelPath = entry?.refPath || `dev/models/refs/${padDexNumber(sp.number)}_${sp.id}.webp`;
    const refUrl = appUrl(refRelPath);

    const heightM = Number.isFinite(entry?.heightM) ? entry.heightM : sp.heightM;
    const targetHeight = Number.isFinite(entry?.targetHeight) ? entry.targetHeight : sp.targetHeight;
    const hasHeightM = Number.isFinite(heightM) && heightM > 0;
    const hasTargetH = Number.isFinite(targetHeight) && targetHeight > 0;
    const ratio = hasHeightM && hasTargetH ? targetHeight / heightM : null;

    this.els.refDex.textContent = `#${padDexNumber(sp.number)}`;
    this.els.refImg.hidden = false;
    this.els.refFallback.hidden = true;
    this.els.refImg.alt = `${sp.name} official Gen 1 reference`;
    if (this.els.refImg.getAttribute('src') !== refUrl) {
      this.els.refImg.src = refUrl;
    }

    this.els.refHeightM.textContent = hasHeightM ? `${heightM.toFixed(1)} m` : '—';
    this.els.refTargetH.textContent = hasTargetH ? `${targetHeight.toFixed(2)} u` : '—';
    this.els.refRatio.textContent = ratio !== null ? `${ratio.toFixed(2)}× (u/m)` : '—';
    this.els.refAtlasLink.href = appUrl(`dev/atlas/?species=${encodeURIComponent(sp.id)}`);
    this.els.refRawLink.href = refUrl;
  }

  _setStatus(text, tone) {
    this.els.status.textContent = text;
    this.els.status.className = `mv-status-badge ${tone}`;
  }

  _restoreWireframeOriginals() {
    for (const [mat, orig] of this.wireframeOriginals.entries()) {
      if (mat && 'wireframe' in mat) {
        mat.wireframe = orig;
      }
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

  _toggleWireframe() {
    this.wireframe = !this.wireframe;
    if (this.currentModel) {
      this._applyWireframeState(this.currentModel);
    }
    this._renderInspector();
  }

  _toggleAutoRotate() {
    this.autoRotate = !this.autoRotate;
    this.controls.autoRotate = this.autoRotate;
    this.els.autoRotateBtn.classList.toggle('active', this.autoRotate);
  }

  async _loadActiveModel() {
    const sp = SPECIES[this.selectedSpeciesId];
    if (!sp) return;

    const token = ++this._loadToken;
    this._animFinishCleanup?.();
    this._animFinishCleanup = null;

    if (this.currentModel) {
      this._restoreWireframeOriginals();
      this.scene.remove(this.currentModel.root);
      this.currentModel.dispose?.();
      this.currentModel = null;
    }

    this.currentDiagnostics = null;
    this._renderClipButtons([]);
    this._setStatus(`Loading ${sp.id}.glb…`, 'is-loading');
    this._renderInspector();

    const resolvedUrl = resolveModelUrl(sp.modelUrl);
    const targetHeight = this.scaleMode === 'game' ? sp.targetHeight || 1.1 : null;

    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolvedUrl),
      instantiateModel(resolvedUrl, {
        targetHeight,
        castShadow: true,
        receiveShadow: true,
        combatMode: this.combatMode,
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
    } else {
      this.currentBox.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
    }
    this.boundsHelper.box.copy(this.currentBox);
    this.boundsHelper.visible = this.showBounds;

    this._applyWireframeState(inst);
    this._fitCameraToBox(this.currentBox);
    this._renderClipButtons(inst.clips || []);

    const defaultClip = inst.clips?.includes('Idle') ? 'Idle' : inst.clips?.[0] || null;
    if (defaultClip) {
      this._playClip(defaultClip);
    } else {
      this.activeClipName = null;
    }

    if (inst.isFallback) {
      this._setStatus('Fallback Mesh (GLB missing)', 'is-warn');
    } else {
      this._setStatus('GLB Loaded', 'is-ready');
    }

    this._renderInspector();
  }

  _fitCameraToBox(box) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.3, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.55);

    this.controls.target.copy(center);
    const dir = new THREE.Vector3(0.45, 0.28, 1.0).normalize();
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.controls.update();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.3, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.55);

    const dirs = {
      reset: new THREE.Vector3(0.45, 0.28, 1.0),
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
      this.els.clipButtons.innerHTML = `<span class="mv-k">No clips</span>`;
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

  _syncClipButtons() {
    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clipName === this.activeClipName);
    });
  }

  _playClip(clipName) {
    const model = this.currentModel;
    if (!model) return;

    this._animFinishCleanup?.();
    this._animFinishCleanup = null;

    this.activeClipName = clipName;
    this._syncClipButtons();

    const token = ++this._animToken;
    const isOneShot = clipName === 'Attack' || clipName === 'Hit';
    const action = model.play(clipName, {
      loop: isOneShot ? THREE.LoopOnce : THREE.LoopRepeat,
      clampWhenFinished: false,
    });

    if (clipName === 'Attack') {
      model.triggerJuice?.('attack');
    } else if (clipName === 'Hit') {
      model.triggerJuice?.('hit');
    } else {
      model.triggerJuice?.(null);
    }

    if (isOneShot && model.clips?.includes('Idle')) {
      if (model.mixer && action) {
        const onFinished = (e) => {
          if (e.action !== action) return;
          cleanup();
          if (token !== this._animToken || this.currentModel !== model) return;
          this.activeClipName = 'Idle';
          model.play('Idle', { loop: THREE.LoopRepeat });
          this._syncClipButtons();
        };
        const cleanup = () => {
          model.mixer?.removeEventListener('finished', onFinished);
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
        };
        this._animFinishCleanup = cleanup;
        model.mixer.addEventListener('finished', onFinished);
      } else {
        const tid = setTimeout(() => {
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
          if (token !== this._animToken || this.currentModel !== model) return;
          this.activeClipName = 'Idle';
          model.play('Idle', { loop: THREE.LoopRepeat });
          this._syncClipButtons();
        }, 450);
        const cleanup = () => {
          clearTimeout(tid);
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
        };
        this._animFinishCleanup = cleanup;
      }
    }
  }

  _renderInspector() {
    const sp = SPECIES[this.selectedSpeciesId];
    if (!sp) return;

    const d = this.currentDiagnostics;
    const evos = getEvolutionTargets(sp);
    const stats = sp.baseStats || {};

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Model Diagnostics</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(sp.modelUrl)}</span>
          <span class="mv-k">Status</span><span class="mv-v">${
            !this.currentModel ? 'Loading…' : this.currentModel.isFallback ? 'Fallback' : 'Loaded'
          }</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Materials</span><span class="mv-v">${d ? d.materialCount : '—'}</span>
          <span class="mv-k">Textures</span><span class="mv-v">${d ? d.textureCount : '—'}</span>
          <span class="mv-k">Bones</span><span class="mv-v">${d ? d.boneCount : '—'}</span>
          <span class="mv-k">Raw (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
          <span class="mv-k">Scaled (m)</span><span class="mv-v">${d ? formatDims(d.scaledSize) : '—'}</span>
          <span class="mv-k">targetHeight</span><span class="mv-v">${sp.targetHeight ?? '—'}</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scale &amp; Motion</h2>
        <div class="mv-btn-row">
          <button
            type="button"
            class="mv-btn${this.scaleMode === 'game' ? ' active' : ''}"
            data-scale-mode="game"
          >Game Scale</button>
          <button
            type="button"
            class="mv-btn${this.scaleMode === 'raw' ? ' active' : ''}"
            data-scale-mode="raw"
          >Raw GLB</button>
        </div>
        <button
          type="button"
          id="mv-combat-toggle"
          class="mv-btn${this.combatMode ? ' active' : ''}"
        >Combat Idle: ${this.combatMode ? 'ON' : 'OFF'}</button>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scene Controls</h2>
        <div class="mv-btn-row">
          ${Object.entries(LIGHTING_PRESETS)
            .map(
              ([id, preset]) => `
                <button
                  type="button"
                  class="mv-btn${this.lightingPreset === id ? ' active' : ''}"
                  data-light-preset="${escapeHtml(id)}"
                >${escapeHtml(preset.label)}</button>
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

      <section class="mv-section">
        <h2 class="mv-section-title">Species Metadata</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">Category</span><span class="mv-v">${escapeHtml(sp.speciesTitle || '—')}</span>
          <span class="mv-k">Dex Size</span><span class="mv-v">${sp.heightM ?? '—'} m / ${sp.weightKg ?? '—'} kg</span>
        </div>
        <div class="mv-stats-grid">
          <div class="mv-stat-box"><span class="mv-stat-label">HP</span><span class="mv-stat-val">${stats.hp ?? '—'}</span></div>
          <div class="mv-stat-box"><span class="mv-stat-label">ATK</span><span class="mv-stat-val">${stats.atk ?? '—'}</span></div>
          <div class="mv-stat-box"><span class="mv-stat-label">DEF</span><span class="mv-stat-val">${stats.def ?? '—'}</span></div>
          <div class="mv-stat-box"><span class="mv-stat-label">SPA</span><span class="mv-stat-val">${stats.spAtk ?? '—'}</span></div>
          <div class="mv-stat-box"><span class="mv-stat-label">SPD</span><span class="mv-stat-val">${stats.spDef ?? '—'}</span></div>
          <div class="mv-stat-box"><span class="mv-stat-label">SPE</span><span class="mv-stat-val">${stats.spd ?? '—'}</span></div>
        </div>
        ${sp.lore ? `<p class="mv-lore">${escapeHtml(sp.lore)}</p>` : ''}
        ${
          evos.length > 0
            ? `
              <div class="mv-evo-list">
                ${evos
                  .map(
                    ({ species, hint }) => `
                      <button type="button" class="mv-btn mv-evo-btn" data-jump-species="${escapeHtml(species.id)}">
                        <span>→ #${escapeHtml(species.number)} ${escapeHtml(species.name)}</span>
                        <span class="mv-k">${escapeHtml(hint)}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </section>
    `;

    this.els.inspector.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.scaleMode;
        if (next === this.scaleMode) return;
        this.scaleMode = next;
        this._loadActiveModel();
      });
    });

    this.els.inspector.querySelector('#mv-combat-toggle')?.addEventListener('click', () => {
      this.combatMode = !this.combatMode;
      this._loadActiveModel();
    });

    this.els.inspector.querySelectorAll('[data-light-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyLightingPreset(btn.dataset.lightPreset);
        this._renderInspector();
      });
    });

    this.els.inspector.querySelectorAll('[data-bg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const swatch = BG_SWATCHES.find((s) => s.id === btn.dataset.bgId);
        if (!swatch) return;
        this.bgId = swatch.id;
        this.scene.background = new THREE.Color(swatch.hex);
        this.els.stage.style.background = swatch.hex;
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
          this._toggleWireframe();
        }
      });
    });

    this.els.inspector.querySelectorAll('[data-jump-species]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectSpecies(btn.dataset.jumpSpecies);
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
  new CopollomonModelViewer(appRoot);
}
