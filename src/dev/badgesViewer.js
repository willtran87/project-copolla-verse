import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BADGES, BADGE_LIST } from '../data/trainers.js';
import { ITEMS } from '../data/items.js';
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
    label: 'Jeweler Studio',
    hemiSky: 0xe0f2fe,
    hemiGround: 0x26324d,
    hemiIntensity: 1.25,
    keyColor: 0xfff5e0,
    keyIntensity: 2.1,
    keyPos: [2.4, 3.6, 3.2],
    fillColor: 0xbfd9ff,
    fillIntensity: 0.78,
    fillPos: [-2.6, 1.8, 2.2],
    rimColor: 0x7dd3fc,
    rimIntensity: 1.25,
    rimPos: [-1.8, 2.8, -3.2],
    exposure: 1.08,
  },
  hall: {
    label: 'Indigo Hall',
    hemiSky: 0xfef3c7,
    hemiGround: 0x451a03,
    hemiIntensity: 1.0,
    keyColor: 0xfde68a,
    keyIntensity: 2.0,
    keyPos: [2.6, 4.0, 2.8],
    fillColor: 0xe0f2fe,
    fillIntensity: 0.65,
    fillPos: [-2.5, 2.0, 2.0],
    rimColor: 0xfbbf24,
    rimIntensity: 1.15,
    rimPos: [-1.5, 2.4, -3.0],
    exposure: 1.1,
  },
  dramatic: {
    label: 'Dramatic',
    hemiSky: 0x475569,
    hemiGround: 0x090d16,
    hemiIntensity: 0.58,
    keyColor: 0xffedd5,
    keyIntensity: 2.45,
    keyPos: [2.2, 3.6, 2.2],
    fillColor: 0x38bdf8,
    fillIntensity: 0.45,
    fillPos: [-2.8, 1.2, 1.6],
    rimColor: 0xf97316,
    rimIntensity: 1.8,
    rimPos: [-1.4, 2.6, -3.0],
    exposure: 1.12,
  },
};

const BG_SWATCHES = [
  { id: 'slate', label: 'Slate Studio', hex: '#141c2f' },
  { id: 'velvet', label: 'Crimson Velvet', hex: '#2a0f18' },
  { id: 'charcoal', label: 'Obsidian', hex: '#0d1117' },
  { id: 'light', label: 'Display Cream', hex: '#e2e8f0' },
];

class BadgesViewerApp {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.selectedId = BADGE_LIST[0]?.id || 'boulder_badge';
    this.viewMode = 'single'; // 'single' | 'case'
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.autoRotate = true;
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.inspectorOpen = true;

    this.activeGroup = null;
    this.disposables = [];
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 0.6, 0.3));
    this.wireframeOriginals = new Map();
    this._loadToken = 0;

    this._buildShell();
    this._initThree();
    this._bindEvents();

    const params = new URLSearchParams(window.location.search);
    const reqBadge = params.get('badge');
    if (params.get('mode') === 'case') this.viewMode = 'case';
    if (reqBadge && BADGES[reqBadge]) this.selectedId = reqBadge;

    this._syncModeButtons();
    this.selectBadge(this.selectedId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">Copolla Gym Badges</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/props/'))}">Props ↗</a>
            </div>
            <span>${BADGE_LIST.length} Badges</span>
          </div>
        </div>

        <div class="mv-filters">
          <div class="mv-btn-row" role="group" aria-label="View Mode">
            <button id="bv-mode-single" type="button" class="mv-btn active">Single Badge</button>
            <button id="bv-mode-case" type="button" class="mv-btn">Trophy Case (All 8)</button>
          </div>
        </div>

        <div id="bv-list" class="mv-list" role="listbox" aria-label="Copolla Gym Badges"></div>
      </aside>

      <main id="bv-stage" class="mv-stage">
        <canvas id="bv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="bv-hud-num" class="mv-hud-num">#01</span>
              <span id="bv-hud-name" class="mv-hud-name">Boulder Badge</span>
              <span id="bv-hud-id" class="mv-hud-id">boulder_badge</span>
            </div>
            <div id="bv-hud-cat" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="bv-status" class="mv-status-badge is-loading">Loading…</span>
            <button id="bv-prev-btn" class="mv-btn" type="button">◀ Prev</button>
            <button id="bv-next-btn" class="mv-btn" type="button">Next ▶</button>
            <button id="bv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Display</span>
            <button id="bv-case-btn" class="mv-btn" type="button">Toggle Case</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
            <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button id="bv-autorotate-btn" class="mv-btn active" type="button">Auto-Rotate</button>
          </div>
        </div>
      </main>

      <aside id="bv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      modeSingle: this.rootEl.querySelector('#bv-mode-single'),
      modeCase: this.rootEl.querySelector('#bv-mode-case'),
      caseBtn: this.rootEl.querySelector('#bv-case-btn'),
      list: this.rootEl.querySelector('#bv-list'),
      stage: this.rootEl.querySelector('#bv-stage'),
      canvas: this.rootEl.querySelector('#bv-canvas'),
      hudNum: this.rootEl.querySelector('#bv-hud-num'),
      hudName: this.rootEl.querySelector('#bv-hud-name'),
      hudId: this.rootEl.querySelector('#bv-hud-id'),
      hudCat: this.rootEl.querySelector('#bv-hud-cat'),
      status: this.rootEl.querySelector('#bv-status'),
      prevBtn: this.rootEl.querySelector('#bv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#bv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#bv-inspector-toggle'),
      autoRotateBtn: this.rootEl.querySelector('#bv-autorotate-btn'),
      inspector: this.rootEl.querySelector('#bv-inspector'),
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141c2f');

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.03, 80);
    this.camera.position.set(0.6, 0.5, 1.5);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.35;
    this.controls.maxDistance = 12;
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 2.0;

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.25);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 2.1);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0004;
    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.78);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.25);
    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(3.4, 12, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    this.axesHelper = new THREE.AxesHelper(0.65);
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
  }

  _bindEvents() {
    this.els.modeSingle.addEventListener('click', () => this._setViewMode('single'));
    this.els.modeCase.addEventListener('click', () => this._setViewMode('case'));
    this.els.caseBtn.addEventListener('click', () => this._setViewMode(this.viewMode === 'case' ? 'single' : 'case'));

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-badge-id]');
      if (!btn) return;
      this.viewMode = 'single';
      this._syncModeButtons();
      this.selectBadge(btn.dataset.badgeId);
    });

    this.els.prevBtn.addEventListener('click', () => this._stepBadge(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepBadge(1));

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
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
      if (e.code === 'ArrowLeft') this._stepBadge(-1);
      else if (e.code === 'ArrowRight') this._stepBadge(1);
      else if (e.code === 'Space') {
        e.preventDefault();
        this.els.autoRotateBtn.click();
      } else if (e.code === 'KeyR') this._applyCameraPreset('reset');
      else if (e.code === 'KeyW') {
        this.wireframe = !this.wireframe;
        this._applyWireframeState(this.activeGroup);
        this._renderInspector();
      }
    });
  }

  _syncModeButtons() {
    this.els.modeSingle.classList.toggle('active', this.viewMode === 'single');
    this.els.modeCase.classList.toggle('active', this.viewMode === 'case');
    this.els.caseBtn.classList.toggle('active', this.viewMode === 'case');
  }

  _setViewMode(mode) {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    if (mode === 'case') {
      this.autoRotate = false;
      this.controls.autoRotate = false;
      this.els.autoRotateBtn.classList.remove('active');
    }
    this._syncModeButtons();
    this._loadSceneContent();
  }

  _renderSidebar() {
    this.els.list.innerHTML = BADGE_LIST.map((b, idx) => {
      const iconSrc = b.iconUrl ? appUrl(b.iconUrl) : '';
      return `
        <button type="button" class="mv-item${b.id === this.selectedId ? ' active' : ''}" data-badge-id="${escapeHtml(b.id)}">
          <span class="iv-thumb-box">
            ${iconSrc ? `<img class="iv-thumb-img" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(b.name)}" />` : '🏅'}
          </span>
          <span class="mv-item-main">
            <span class="mv-item-name">${escapeHtml(b.name)}</span>
            <span class="mv-item-id">#${idx + 1} · ${escapeHtml(b.gym)}</span>
          </span>
        </button>
      `;
    }).join('');
  }

  _stepBadge(delta) {
    this.viewMode = 'single';
    this._syncModeButtons();
    const idx = BADGE_LIST.findIndex((b) => b.id === this.selectedId);
    const next = BADGE_LIST[(idx + delta + BADGE_LIST.length) % BADGE_LIST.length];
    this.selectBadge(next.id);
  }

  selectBadge(id) {
    const badge = BADGES[id] || BADGE_LIST[0];
    if (!badge) return;
    this.selectedId = badge.id;
    const idx = BADGE_LIST.findIndex((b) => b.id === badge.id) + 1;

    document.title = this.viewMode === 'case' ? 'Copolla Gym Badge Case — Dev Studio' : `${badge.name} — Copollamon 3D Badges`;
    this.els.hudNum.textContent = this.viewMode === 'case' ? 'ALL 8' : `#0${idx}`;
    this.els.hudName.textContent = this.viewMode === 'case' ? 'Copolla Trophy Badge Case' : badge.name;
    this.els.hudId.textContent = this.viewMode === 'case' ? 'kanto_badge_case' : badge.id;
    this.els.hudCat.innerHTML = `<span class="mv-type-pill" style="background:${badge.color};color:#0f172a;font-weight:700">${escapeHtml(badge.gym)}</span> <span class="mv-type-pill" style="background:#1e293b;color:#cbd5e1">${escapeHtml(badge.leader)}</span>`;

    this._renderSidebar();
    this._loadSceneContent();

    const url = new URL(window.location.href);
    url.searchParams.set('badge', badge.id);
    if (this.viewMode === 'case') url.searchParams.set('mode', 'case');
    else url.searchParams.delete('mode');
    window.history.replaceState(null, '', url);
  }

  _clearSceneContent() {
    this._restoreWireframeOriginals();
    if (this.activeGroup) {
      this.scene.remove(this.activeGroup);
      this.activeGroup = null;
    }
    for (const d of this.disposables) {
      if (typeof d.dispose === 'function') d.dispose();
    }
    this.disposables = [];
  }

  _restoreWireframeOriginals() {
    for (const [mat, orig] of this.wireframeOriginals.entries()) {
      if (mat && 'wireframe' in mat) mat.wireframe = orig;
    }
    this.wireframeOriginals.clear();
  }

  _applyWireframeState(root) {
    this._restoreWireframeOriginals();
    if (!root || !this.wireframe) return;
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || !('wireframe' in mat)) continue;
        if (!this.wireframeOriginals.has(mat)) this.wireframeOriginals.set(mat, Boolean(mat.wireframe));
        mat.wireframe = true;
      }
    });
  }

  async _loadSceneContent() {
    const token = ++this._loadToken;
    this._clearSceneContent();
    this.currentDiagnostics = null;

    if (this.viewMode === 'case') {
      this.els.hudNum.textContent = 'ALL 8';
      this.els.hudName.textContent = 'Copolla Trophy Badge Case';
      this.els.hudId.textContent = 'kanto_badge_case';
      this.els.status.textContent = 'Building 8-Badge Case…';
      this.els.status.className = 'mv-status-badge is-loading';

      const container = new THREE.Group();
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.55, metalness: 0.08 });
      const velvetMat = new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.92, metalness: 0.0 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

      const caseGeo = new THREE.BoxGeometry(2.85, 0.16, 1.55);
      const trayGeo = new THREE.BoxGeometry(2.60, 0.06, 1.32);
      const trimGeo = new THREE.BoxGeometry(2.74, 0.04, 1.44);
      const caseMesh = new THREE.Mesh(caseGeo, woodMat);
      caseMesh.position.y = 0.08;
      caseMesh.receiveShadow = true;
      const trimMesh = new THREE.Mesh(trimGeo, goldMat);
      trimMesh.position.y = 0.16;
      const trayMesh = new THREE.Mesh(trayGeo, velvetMat);
      trayMesh.position.y = 0.17;
      trayMesh.receiveShadow = true;
      container.add(caseMesh, trimMesh, trayMesh);
      container.rotation.x = 0.36;
      container.position.y = 0.32;
      this.disposables.push(caseGeo, trayGeo, trimGeo, woodMat, velvetMat, goldMat);

      const loaded = await Promise.all(
        BADGE_LIST.map((b) =>
          instantiateModel(resolveModelUrl(b.modelUrl), { targetHeight: 0.42, castShadow: true, receiveShadow: true, proceduralMotion: false })
        )
      );

      if (token !== this._loadToken) {
        loaded.forEach((inst) => inst.dispose?.());
        return;
      }

      loaded.forEach((inst, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        inst.root.rotation.x = -Math.PI * 0.5;
        inst.root.position.set((col - 1.5) * 0.62, 0.24, (row - 0.5) * 0.60);
        container.add(inst.root);
        this.disposables.push(inst);
      });

      this.scene.add(container);
      this.activeGroup = container;
      this.currentBox.setFromObject(container);
      this.boundsHelper.box.copy(this.currentBox);
      this.boundsHelper.visible = this.showBounds;
      this._applyWireframeState(container);
      this._applyCameraPreset('front');
      this.els.status.textContent = '8/8 Badges Loaded';
      this.els.status.className = 'mv-status-badge is-ready';
      this._renderInspector();
      return;
    }

    const badge = BADGES[this.selectedId] || BADGE_LIST[0];
    this.els.status.textContent = `Loading ${badge.id}.glb…`;
    this.els.status.className = 'mv-status-badge is-loading';
    this._renderInspector();

    const resolved = resolveModelUrl(badge.modelUrl);
    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolved),
      instantiateModel(resolved, { targetHeight: 0.58, castShadow: true, receiveShadow: true, proceduralMotion: false }),
    ]);

    if (token !== this._loadToken) {
      inst.dispose?.();
      return;
    }

    const container = new THREE.Group();
    container.add(inst.root);
    this.disposables.push(inst);
    this.scene.add(container);
    this.activeGroup = container;

    let meshCount = 0;
    let triangleCount = 0;
    let vertexCount = 0;
    inst.model.traverse((obj) => {
      if (!obj.isMesh) return;
      meshCount += 1;
      const pos = obj.geometry?.attributes?.position;
      if (pos) vertexCount += pos.count;
      triangleCount += obj.geometry?.index ? obj.geometry.index.count / 3 : pos ? pos.count / 3 : 0;
    });
    const scaledBox = new THREE.Box3().setFromObject(inst.root);
    const scaledSize = new THREE.Vector3();
    scaledBox.getSize(scaledSize);
    const rawSize = new THREE.Vector3();
    if (rawEntry?.rawSize) rawSize.copy(rawEntry.rawSize);
    else if (rawEntry?.gltf?.scene) new THREE.Box3().setFromObject(rawEntry.gltf.scene).getSize(rawSize);
    else rawSize.copy(scaledSize);

    this.currentDiagnostics = {
      meshCount,
      triangleCount: Math.round(triangleCount),
      vertexCount,
      scaledSize,
      rawSize,
    };
    this.currentBox.copy(scaledBox);
    this.boundsHelper.box.copy(this.currentBox);
    this.boundsHelper.visible = this.showBounds;

    this._applyWireframeState(container);
    this._applyCameraPreset('reset');
    this.els.status.textContent = inst.isFallback ? 'Fallback Mesh' : 'GLB Loaded';
    this.els.status.className = `mv-status-badge ${inst.isFallback ? 'is-warn' : 'is-ready'}`;
    this._renderInspector();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.45);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.05, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.72);
    const dirs = {
      reset: new THREE.Vector3(0.45, 0.25, 1.0),
      front: new THREE.Vector3(0, 0.14, 1.0),
      side: new THREE.Vector3(1.0, 0.14, 0),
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

  _renderInspector() {
    const badge = BADGES[this.selectedId] || BADGE_LIST[0];
    if (!badge) return;
    const d = this.currentDiagnostics;
    const tmItem = ITEMS[badge.tmReward];
    const iconSrc = badge.iconUrl ? appUrl(badge.iconUrl) : '';

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">192×192 PNG Icon &amp; Gym Info</h2>
        <div class="iv-icon-preview">
          <div class="iv-icon-preview-frame">
            ${iconSrc ? `<img class="iv-icon-preview-img" src="${escapeHtml(iconSrc)}" alt="${escapeHtml(badge.name)}" />` : '<span>🏅</span>'}
          </div>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:13px;">${escapeHtml(badge.name)}</div>
            <div class="mv-k" style="font-size:11px;">${escapeHtml(badge.gym)}</div>
            <div class="mv-k" style="font-size:11px;">${escapeHtml(badge.leader)}</div>
            <div class="mv-k" style="font-size:11px;margin-top:2px;">TM: ${escapeHtml(tmItem?.name || badge.tmReward)}</div>
          </div>
        </div>
        <p class="mv-lore">${escapeHtml(badge.desc)}</p>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Mesh Telemetry</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">Mode</span><span class="mv-v">${this.viewMode === 'case' ? 'Trophy Case (All 8)' : 'Single Badge'}</span>
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(badge.modelUrl)}</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Raw (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scene &amp; Lighting</h2>
        <div class="mv-btn-row">
          ${Object.entries(LIGHTING_PRESETS)
            .map(([id, preset]) => `<button type="button" class="mv-btn${this.lightingPreset === id ? ' active' : ''}" data-light-preset="${escapeHtml(id)}">${escapeHtml(preset.label)}</button>`)
            .join('')}
        </div>
        <div class="mv-swatches">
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
          this._applyWireframeState(this.activeGroup);
        }
        this._renderInspector();
      });
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const appRoot = document.getElementById('viewer-app');
if (appRoot) new BadgesViewerApp(appRoot);
