import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { NPC_LIST, STORY_NPCS, TRAINER_LIST } from '../data/trainers.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import { NPC_MODELS } from './npcCatalog.js';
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

function formatCharacterName(str) {
  return String(str ?? '')
    .replace(/\{PLAYER\}/gi, 'Joe')
    .replace(/\{RIVAL\}/gi, 'Evil Joe');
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

const CATEGORY_COLORS = {
  Player: { bg: '#0284c7', text: '#e0f2fe' },
  Story: { bg: '#7c3aed', text: '#ede9fe' },
  Leader: { bg: '#d97706', text: '#fef3c7' },
  'Elite Four': { bg: '#9333ea', text: '#f3e8ff' },
  Service: { bg: '#059669', text: '#d1fae5' },
  Trainer: { bg: '#dc2626', text: '#fee2e2' },
};

const CATEGORIES = ['ALL', 'Player', 'Story', 'Leader', 'Elite Four', 'Service', 'Trainer'];


const NPC_BY_ID = Object.fromEntries(NPC_MODELS.map((m) => [m.id, m]));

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

function collectModelUsages(modelUrl) {
  const npcs = [];
  const stories = [];
  const trainers = [];

  for (const n of NPC_LIST || []) {
    if (n?.modelUrl === modelUrl) {
      npcs.push({
        id: n.id,
        name: formatCharacterName(n.name || n.id),
        role: n.title || n.role || 'NPC',
        interiorId: n.interiorId || null,
      });
    }
  }

  for (const s of STORY_NPCS || []) {
    if (s?.modelUrl === modelUrl) {
      stories.push({
        id: s.id,
        name: formatCharacterName(s.name || s.id),
        role: s.title || s.zone || 'Story NPC',
        interiorId: s.interiorId || null,
      });
    }
  }

  for (const t of TRAINER_LIST || []) {
    const resolved = t?.modelUrl || (t?.isGymLeader ? '/models/npcs/gym_leader_draco.glb' : '/models/npcs/trainer_scout.glb');
    if (resolved === modelUrl) {
      trainers.push({
        id: t.id,
        name: formatCharacterName(t.name || t.id),
        role: t.zone || t.title || (t.isGymLeader ? 'Gym Leader' : 'Trainer'),
        interiorId: t.interiorId || null,
      });
    }
  }

  return { npcs, stories, trainers };
}

class NpcDevViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.categoryFilter = 'ALL';
    this.selectedId = NPC_MODELS[0].id;
    this.scaleMode = 'game';
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.autoRotate = false;
    this.paused = false;
    this.inspectorOpen = true;

    this.activeClipName = 'Idle';
    this.currentModel = null;
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(new THREE.Vector3(-0.4, 0, -0.4), new THREE.Vector3(0.4, 1.6, 0.4));
    this.wireframeOriginals = new Map();
    this._loadToken = 0;

    this._buildShell();
    this._initThree();
    this._bindEvents();

    const reqNpc = new URLSearchParams(window.location.search).get('npc');
    const initialId = reqNpc && NPC_BY_ID[reqNpc] ? reqNpc : NPC_MODELS[0].id;
    this.selectModel(initialId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">NPCs &amp; Characters</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/badges/'))}">Badges ↗</a>
            </div>
            <span id="nv-count">${NPC_MODELS.length} / ${NPC_MODELS.length}</span>
          </div>
        </div>

        <div class="mv-filters">
          <input
            id="nv-search"
            class="mv-input"
            type="search"
            placeholder="Search character or role..."
            autocomplete="off"
          />
          <select id="nv-cat-filter" class="mv-select" aria-label="Filter by category">
            ${CATEGORIES.map(
              (c) =>
                `<option value="${escapeHtml(c)}">${c === 'ALL' ? `All Categories (${NPC_MODELS.length})` : escapeHtml(c)}</option>`
            ).join('')}
          </select>
        </div>

        <div id="nv-list" class="mv-list" role="listbox" aria-label="NPC 3D models"></div>
      </aside>

      <main id="nv-stage" class="mv-stage">
        <canvas id="nv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="nv-hud-num" class="mv-hud-num">#01</span>
              <span id="nv-hud-name" class="mv-hud-name">Player Trainer</span>
              <span id="nv-hud-id" class="mv-hud-id">trainer</span>
            </div>
            <div id="nv-hud-cat" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="nv-status" class="mv-status-badge is-loading">Loading…</span>
            <select id="nv-select" class="mv-select mv-species-select" aria-label="Select NPC model">
              ${NPC_MODELS.map(
                (m) => `<option value="${escapeHtml(m.id)}">#${escapeHtml(m.num)} ${escapeHtml(m.name)}</option>`
              ).join('')}
            </select>
            <button id="nv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
            <button id="nv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
            <button id="nv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe · 1–4: Clips</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Anim</span>
            <div id="nv-clip-buttons" class="mv-btn-row"></div>
            <button id="nv-pause-btn" class="mv-btn" type="button">Pause</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
            <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
            <button class="mv-btn" type="button" data-cam-preset="back">Back</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button id="nv-autorotate-btn" class="mv-btn" type="button">Auto-Rotate</button>
          </div>
        </div>
      </main>

      <aside id="nv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#nv-count'),
      search: this.rootEl.querySelector('#nv-search'),
      catFilter: this.rootEl.querySelector('#nv-cat-filter'),
      list: this.rootEl.querySelector('#nv-list'),
      stage: this.rootEl.querySelector('#nv-stage'),
      canvas: this.rootEl.querySelector('#nv-canvas'),
      hudNum: this.rootEl.querySelector('#nv-hud-num'),
      hudName: this.rootEl.querySelector('#nv-hud-name'),
      hudId: this.rootEl.querySelector('#nv-hud-id'),
      hudCat: this.rootEl.querySelector('#nv-hud-cat'),
      status: this.rootEl.querySelector('#nv-status'),
      modelSelect: this.rootEl.querySelector('#nv-select'),
      prevBtn: this.rootEl.querySelector('#nv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#nv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#nv-inspector-toggle'),
      clipButtons: this.rootEl.querySelector('#nv-clip-buttons'),
      pauseBtn: this.rootEl.querySelector('#nv-pause-btn'),
      autoRotateBtn: this.rootEl.querySelector('#nv-autorotate-btn'),
      inspector: this.rootEl.querySelector('#nv-inspector'),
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

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    this.camera.position.set(1.6, 1.4, 2.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 16;
    this.controls.autoRotateSpeed = 2.2;
    this.controls.target.set(0, 0.8, 0);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    const sb = 3.2;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.7);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);

    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(6, 12, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 48),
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

    this.els.catFilter.addEventListener('change', (e) => {
      this.categoryFilter = e.target.value;
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-npc-id]');
      if (!btn) return;
      this.selectModel(btn.dataset.npcId);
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
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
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
    return NPC_MODELS.filter((m) => {
      if (this.categoryFilter !== 'ALL' && m.category !== this.categoryFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredModels();
    this.els.count.textContent = `${filtered.length} / ${NPC_MODELS.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No character models match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map((m) => {
        const cc = CATEGORY_COLORS[m.category] || { bg: '#334155', text: '#e2e8f0' };
        return `
          <button
            type="button"
            class="mv-item${m.id === this.selectedId ? ' active' : ''}"
            data-npc-id="${escapeHtml(m.id)}"
          >
            <span class="mv-item-num">#${escapeHtml(m.num)}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(m.name)}</span>
              <span class="mv-item-id">${escapeHtml(m.role)}</span>
            </span>
            <span class="mv-item-types">
              <span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(m.category)}</span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  _stepModel(delta) {
    const list = this._getFilteredModels();
    const pool = list.length > 0 ? list : NPC_MODELS;
    const idx = pool.findIndex((m) => m.id === this.selectedId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    this.selectModel(pool[nextIdx].id);
  }

  selectModel(id) {
    const m = NPC_BY_ID[id] || NPC_MODELS[0];
    this.selectedId = m.id;

    const cc = CATEGORY_COLORS[m.category] || { bg: '#334155', text: '#e2e8f0' };
    document.title = `#${m.num} ${m.name} — Copollamon NPC Viewer`;
    this.els.hudNum.textContent = `#${m.num}`;
    this.els.hudName.textContent = m.name;
    this.els.hudId.textContent = m.id;
    this.els.hudCat.innerHTML = `<span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(m.category)}</span>`;
    this.els.modelSelect.value = m.id;

    this._renderSidebar();
    this._loadActiveModel();

    const url = new URL(window.location.href);
    url.searchParams.set('npc', m.id);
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
    const m = NPC_BY_ID[this.selectedId];
    if (!m) return;

    const token = ++this._loadToken;
    if (this.currentModel) {
      this._restoreWireframeOriginals();
      this.scene.remove(this.currentModel.root);
      this.currentModel.dispose?.();
      this.currentModel = null;
    }

    this.currentDiagnostics = null;
    this._renderClipButtons([]);
    this._setStatus(`Loading ${m.id}.glb…`, 'is-loading');
    this._renderInspector();

    const resolvedUrl = resolveModelUrl(m.modelUrl);
    const targetHeight = this.scaleMode === 'game' ? m.targetHeight || 1.6 : null;

    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolvedUrl),
      instantiateModel(resolvedUrl, {
        targetHeight,
        castShadow: true,
        receiveShadow: true,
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

    this._setStatus(inst.isFallback ? 'Fallback Mesh (GLB missing)' : 'GLB Loaded', inst.isFallback ? 'is-warn' : 'is-ready');
    this._renderInspector();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.8, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.55);

    const dirs = {
      reset: new THREE.Vector3(0.45, 0.24, 1.0),
      front: new THREE.Vector3(0, 0.14, 1.0),
      side: new THREE.Vector3(1.0, 0.14, 0),
      back: new THREE.Vector3(0, 0.14, -1.0),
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

  _playClip(clipName) {
    const model = this.currentModel;
    if (!model) return;
    this.activeClipName = clipName;
    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clipName === clipName);
    });
    model.play(clipName, { loop: THREE.LoopRepeat, clampWhenFinished: false });
  }

  _renderInspector() {
    const m = NPC_BY_ID[this.selectedId];
    if (!m) return;

    const d = this.currentDiagnostics;
    const usages = collectModelUsages(m.modelUrl);
    const totalUsages = usages.npcs.length + usages.stories.length + usages.trainers.length;
    const combinedNamed = [...usages.npcs, ...usages.stories];
    const trainerSample = usages.trainers.slice(0, 12);
    const remainingTrainers = usages.trainers.length - trainerSample.length;

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Character Diagnostics</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(m.modelUrl)}</span>
          <span class="mv-k">Role</span><span class="mv-v">${escapeHtml(m.role)}</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Materials</span><span class="mv-v">${d ? d.materialCount : '—'}</span>
          <span class="mv-k">Textures</span><span class="mv-v">${d ? d.textureCount : '—'}</span>
          <span class="mv-k">Bones</span><span class="mv-v">${d ? d.boneCount : '—'}</span>
          <span class="mv-k">Clips</span><span class="mv-v">${this.currentModel?.clips?.length ? escapeHtml(this.currentModel.clips.join(', ')) : '—'}</span>
          <span class="mv-k">Raw (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
          <span class="mv-k">Scaled (m)</span><span class="mv-v">${d ? formatDims(d.scaledSize) : '—'}</span>
          <span class="mv-k">targetHeight</span><span class="mv-v">${m.targetHeight} m</span>
        </div>
        <p class="mv-lore">${escapeHtml(m.desc)}</p>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scale &amp; Scene</h2>
        <div class="mv-btn-row">
          <button type="button" class="mv-btn${this.scaleMode === 'game' ? ' active' : ''}" data-scale-mode="game">Game Scale</button>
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

      <section class="mv-section">
        <h2 class="mv-section-title">In-Game Uses (${m.id === 'trainer' ? 'Player Hero' : totalUsages})</h2>
        <div class="mv-evo-list">
          ${
            m.id === 'trainer'
              ? `<span class="mv-k">Controlled directly by the player across Overworld &amp; all 47 Interiors.</span>`
              : totalUsages === 0
              ? `<span class="mv-k">No matching entries in trainers.js</span>`
              : `
                ${combinedNamed
                  .map(
                    (c) => `
                      <div class="mv-stat-box" style="align-items:center;gap:8px;padding:6px 8px;">
                        <span style="font-weight:600;">${escapeHtml(c.name)}</span>
                        <span class="mv-k" style="font-size:11px;">${
                          c.interiorId
                            ? `<a style="color:var(--mv-accent);text-decoration:none;" href="${escapeHtml(appUrl(`dev/interior/?room=${encodeURIComponent(c.interiorId)}`))}">${escapeHtml(c.role)} ↗</a>`
                            : escapeHtml(c.role)
                        }</span>
                      </div>
                    `
                  )
                  .join('')}
                ${trainerSample
                  .map(
                    (t) => `
                      <div class="mv-stat-box" style="align-items:center;gap:8px;padding:6px 8px;">
                        <span>${escapeHtml(t.name)}</span>
                        <span class="mv-k" style="font-size:11px;">${escapeHtml(t.role)}</span>
                      </div>
                    `
                  )
                  .join('')}
                ${remainingTrainers > 0 ? `<span class="mv-k">+ ${remainingTrainers} more route &amp; interior trainers</span>` : ''}
              `
          }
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
  new NpcDevViewer(appRoot);
}
