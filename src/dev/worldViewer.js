import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Overworld } from '../world/overworld.js';
import { VfxManager } from '../engine/vfx.js';
import {
  POKERED_MAP_RECTS,
  POKERED_GRID,
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  POKERED_LEDGES,
  POKERED_GATE_ARCHES,
  POKERED_CUT_TREES,
  tileToWorld,
  worldToTile,
  getPokeredMapAt,
} from '../data/pokeredWorldGrid.js';
import { ITEM_ORBS, HIDDEN_ITEMS } from '../data/trainers.js';
import './worldViewer.css';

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

function formatWorldLabel(str) {
  return String(str ?? '')
    .replace(/\{PLAYER\}/gi, 'Joe')
    .replace(/\{RIVAL\}/gi, 'Evil Joe');
}

const TILE_PALETTE = {
  [TILE_CODES.VOID]: [12, 18, 32],
  [TILE_CODES.GROUND]: [126, 200, 80],
  [TILE_CODES.PATH]: [216, 194, 138],
  [TILE_CODES.TALL_GRASS]: [46, 139, 64],
  [TILE_CODES.WATER]: [56, 152, 236],
  [TILE_CODES.TREE]: [26, 82, 42],
  [TILE_CODES.CLIFF]: [128, 102, 82],
  [TILE_CODES.FENCE]: [172, 128, 72],
  [TILE_CODES.BUILDING]: [214, 76, 76],
  [TILE_CODES.LEDGE_DOWN]: [166, 124, 82],
  [TILE_CODES.LEDGE_LEFT]: [166, 124, 82],
  [TILE_CODES.LEDGE_RIGHT]: [166, 124, 82],
  [TILE_CODES.CUT_TREE]: [132, 204, 22],
  [TILE_CODES.DOOR]: [250, 204, 21],
  [TILE_CODES.FLOWER]: [244, 114, 182],
  [TILE_CODES.BRIDGE]: [194, 146, 90],
  [TILE_CODES.GATE_PASS]: [168, 85, 247],
};

function getSectionBounds(sec) {
  const tl = tileToWorld(sec.tx, sec.tz);
  const br = tileToWorld(sec.tx + sec.w - 1, sec.tz + sec.h - 1);
  const halfTile = TILE_SIZE * 0.5;
  const minX = tl.x - halfTile;
  const maxX = br.x + halfTile;
  const minZ = tl.z - halfTile;
  const maxZ = br.z + halfTile;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    width: maxX - minX,
    depth: maxZ - minZ,
  };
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

class WorldDevViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.catFilter = 'all';
    this.cameraPreset = 'game';
    this.fogEnabled = true;
    this.showAllChunks = false;
    this.showBounds = true;
    this.showDoors = true;
    this.showLedges = false;
    this.showGatesAndCut = false;
    this.showTrainer = false;
    this.inspectorCollapsed = false;

    this.sections = POKERED_MAP_RECTS.map((m, idx) => ({
      ...m,
      idx,
      isRoute: m.id.startsWith('route_'),
      bounds: getSectionBounds(m),
    }));
    this.selectedSection = this.sections[0];
    this._panKeys = new Set();
    this._lastSyncX = Infinity;
    this._lastSyncZ = Infinity;

    this._initThree();
  }

  async start() {
    this._buildShell();
    this._buildMinimapBase();
    this._bindEvents();
    this._renderSidebar();

    this.vfx = new VfxManager(this.scene);
    this.overworld = new Overworld(this.scene, this.camera, this.vfx, {});
    await this.overworld.init();

    this.overworld.active = false;
    this.overworld.group.visible = true;
    if (this.overworld.trainer?.root) {
      this.overworld.trainer.root.visible = this.showTrainer;
    }

    this.els.loadingOverlay.hidden = true;
    this.els.status.className = 'mv-status-badge is-ready';
    this.els.status.textContent = 'Ready';

    const reqSection = new URLSearchParams(window.location.search).get('section');
    const matched =
      (reqSection &&
        this.sections.find(
          (s) => s.id.toLowerCase() === reqSection.toLowerCase() || s.key.toLowerCase() === reqSection.toLowerCase()
        )) ||
      this.sections[0];

    this.selectSection(matched.id);
    this._animate();
  }

  _buildShell() {
    const townCount = this.sections.filter((s) => !s.isRoute).length;
    const routeCount = this.sections.length - townCount;

    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">World Sections</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div class="mv-sub-links">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/interior/'))}">Interiors ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/props/'))}">Props ↗</a>
            </div>
            <span id="wv-count">${this.sections.length} / ${this.sections.length}</span>
          </div>
        </div>

        <div class="wv-minimap-wrap">
          <div class="wv-minimap-head">
            <span>Copolla Grid (${POKERED_W}×${POKERED_H})</span>
            <span id="wv-cursor-tile">Click to jump</span>
          </div>
          <canvas id="wv-minimap" class="wv-minimap-canvas" width="${POKERED_W}" height="${POKERED_H}"></canvas>
        </div>

        <div class="mv-filters">
          <input
            id="wv-search"
            class="mv-input"
            type="search"
            placeholder="Search town, route, or key..."
            autocomplete="off"
          />
          <div id="wv-cats" class="wv-cat-pills">
            <button type="button" class="wv-cat-pill active" data-cat="all">All (${this.sections.length})</button>
            <button type="button" class="wv-cat-pill" data-cat="towns">Towns (${townCount})</button>
            <button type="button" class="wv-cat-pill" data-cat="routes">Routes (${routeCount})</button>
          </div>
        </div>

        <div id="wv-list" class="mv-list" role="listbox" aria-label="Copolla sections"></div>
      </aside>

      <main id="wv-stage" class="mv-stage">
        <canvas id="wv-canvas" class="mv-canvas"></canvas>

        <div id="wv-loading-overlay" class="wv-loading-overlay">
          <div>Building 3D Copolla Overworld…</div>
          <div style="font-size:12px;color:#94a3b8;">Loading terrain, buildings, props &amp; NPCs</div>
        </div>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="wv-hud-idx" class="mv-hud-num">#01</span>
              <span id="wv-hud-name" class="mv-hud-name">Pallet Town</span>
              <span id="wv-hud-key" class="mv-hud-id">PalletTown</span>
            </div>
          </div>

          <div class="mv-hud-actions">
            <span id="wv-status" class="mv-status-badge is-loading">Loading World…</span>
            <button id="wv-prev-btn" class="mv-btn" type="button" title="Previous ([)">◀ Prev</button>
            <button id="wv-next-btn" class="mv-btn" type="button" title="Next (])">Next ▶</button>
            <button id="wv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint">Drag: Orbit · Right-Drag / WASD: Pan · Scroll: Zoom · R: Reset Camera · 1–4: Presets</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn active" type="button" data-cam-preset="game">Game Angle</button>
            <button class="mv-btn" type="button" data-cam-preset="overview">Overview</button>
            <button class="mv-btn" type="button" data-cam-preset="topdown">Top-Down</button>
            <button class="mv-btn" type="button" data-cam-preset="street">Street</button>
          </div>

          <div class="mv-bar-group">
            <span class="mv-bar-label">Overlay</span>
            <button id="wv-toggle-bounds" class="mv-btn active" type="button">Bounds</button>
            <button id="wv-toggle-doors" class="mv-btn active" type="button">Doors</button>
            <button id="wv-toggle-ledges" class="mv-btn" type="button">Ledges</button>
            <button id="wv-toggle-gates" class="mv-btn" type="button">Gates/Cut</button>
            <button id="wv-toggle-fog" class="mv-btn active" type="button">Fog</button>
            <button id="wv-toggle-chunks" class="mv-btn" type="button">All Chunks</button>
          </div>
        </div>
      </main>

      <aside id="wv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#wv-count'),
      minimap: this.rootEl.querySelector('#wv-minimap'),
      cursorTile: this.rootEl.querySelector('#wv-cursor-tile'),
      search: this.rootEl.querySelector('#wv-search'),
      cats: this.rootEl.querySelector('#wv-cats'),
      list: this.rootEl.querySelector('#wv-list'),
      stage: this.rootEl.querySelector('#wv-stage'),
      canvas: this.rootEl.querySelector('#wv-canvas'),
      loadingOverlay: this.rootEl.querySelector('#wv-loading-overlay'),
      hudIdx: this.rootEl.querySelector('#wv-hud-idx'),
      hudName: this.rootEl.querySelector('#wv-hud-name'),
      hudKey: this.rootEl.querySelector('#wv-hud-key'),
      status: this.rootEl.querySelector('#wv-status'),
      prevBtn: this.rootEl.querySelector('#wv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#wv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#wv-inspector-toggle'),
      toggleBounds: this.rootEl.querySelector('#wv-toggle-bounds'),
      toggleDoors: this.rootEl.querySelector('#wv-toggle-doors'),
      toggleLedges: this.rootEl.querySelector('#wv-toggle-ledges'),
      toggleGates: this.rootEl.querySelector('#wv-toggle-gates'),
      toggleFog: this.rootEl.querySelector('#wv-toggle-fog'),
      toggleChunks: this.rootEl.querySelector('#wv-toggle-chunks'),
      inspector: this.rootEl.querySelector('#wv-inspector'),
    };

    this._attachStageRenderHooks();
  }

  _initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fd3fe);
    this.defaultFog = new THREE.FogExp2(0xaadfff, 0.0065);
    this.scene.fog = this.defaultFog;

    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.2, 750);
    this.camera.position.set(-153, 24, 110);

    this.hemiLight = new THREE.HemisphereLight(0xf2faff, 0x4a7d42, 1.12);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.62);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 150;
    const sb = 46;
    this.sunLight.shadow.camera.left = -sb;
    this.sunLight.shadow.camera.right = sb;
    this.sunLight.shadow.camera.top = sb;
    this.sunLight.shadow.camera.bottom = -sb;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight.target);
    this.scene.add(this.hemiLight, this.sunLight);

    this.overlayGroup = new THREE.Group();
    this.overlayGroup.name = 'WorldDevOverlays';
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
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 320;
    this.controls.maxPolarAngle = Math.PI * 0.485;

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

  _buildMinimapBase() {
    const base = document.createElement('canvas');
    base.width = POKERED_W;
    base.height = POKERED_H;
    const ctx = base.getContext('2d');
    const img = ctx.createImageData(POKERED_W, POKERED_H);
    const data = img.data;

    for (let i = 0; i < POKERED_W * POKERED_H; i++) {
      const code = POKERED_GRID[i];
      const rgb = TILE_PALETTE[code] || [40, 40, 40];
      const p = i * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this._minimapBaseCanvas = base;
    this._drawMinimap();
  }

  _drawMinimap() {
    if (!this.els?.minimap || !this._minimapBaseCanvas) return;
    const ctx = this.els.minimap.getContext('2d');
    ctx.drawImage(this._minimapBaseCanvas, 0, 0);

    const sec = this.selectedSection;
    if (sec) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sec.tx + 0.5, sec.tz + 0.5, sec.w - 1, sec.h - 1);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(sec.tx, sec.tz, sec.w, sec.h);
    }

    if (this.controls) {
      const { tx, tz } = worldToTile(this.controls.target.x, this.controls.target.z);
      if (tx >= 0 && tx < POKERED_W && tz >= 0 && tz < POKERED_H) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, tz, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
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
      this.els.cats.querySelectorAll('.wv-cat-pill').forEach((el) => {
        el.classList.toggle('active', el.dataset.cat === this.catFilter);
      });
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-section-id]');
      if (!btn) return;
      this.selectSection(btn.dataset.sectionId);
    });

    this.els.minimap.addEventListener('click', (e) => {
      const rect = this.els.minimap.getBoundingClientRect();
      const tx = Math.max(0, Math.min(POKERED_W - 1, Math.floor(((e.clientX - rect.left) / rect.width) * POKERED_W)));
      const tz = Math.max(0, Math.min(POKERED_H - 1, Math.floor(((e.clientY - rect.top) / rect.height) * POKERED_H)));
      const clickedMap = getPokeredMapAt(tx, tz);
      const pos = tileToWorld(tx, tz);
      if (clickedMap) {
        this.selectSection(clickedMap.id, pos);
      } else {
        this._focusWorldPoint(pos.x, pos.z, 26);
      }
      this.els.cursorTile.textContent = `(${tx}, ${tz})`;
    });

    this.els.prevBtn.addEventListener('click', () => this._stepSection(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepSection(1));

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

    this.els.toggleBounds.addEventListener('click', () => {
      this.showBounds = !this.showBounds;
      this.els.toggleBounds.classList.toggle('active', this.showBounds);
      this._rebuildOverlays();
    });

    this.els.toggleDoors.addEventListener('click', () => {
      this.showDoors = !this.showDoors;
      this.els.toggleDoors.classList.toggle('active', this.showDoors);
      this._rebuildOverlays();
    });

    this.els.toggleLedges.addEventListener('click', () => {
      this.showLedges = !this.showLedges;
      this.els.toggleLedges.classList.toggle('active', this.showLedges);
      this._rebuildOverlays();
    });

    this.els.toggleGates.addEventListener('click', () => {
      this.showGatesAndCut = !this.showGatesAndCut;
      this.els.toggleGates.classList.toggle('active', this.showGatesAndCut);
      this._rebuildOverlays();
    });

    this.els.toggleFog.addEventListener('click', () => {
      this.fogEnabled = !this.fogEnabled;
      this.els.toggleFog.classList.toggle('active', this.fogEnabled);
      this.scene.fog = this.fogEnabled ? this.defaultFog : null;
    });

    this.els.toggleChunks.addEventListener('click', () => {
      this.showAllChunks = !this.showAllChunks;
      this.els.toggleChunks.classList.toggle('active', this.showAllChunks);
      if (this.overworld) {
        this.overworld._inspectTopDown = this.showAllChunks ? { height: 90 } : null;
        this.overworld._updateVisibilityCulling(true);
      }
    });

    this.els.inspector.addEventListener('click', (e) => {
      const doorBtn = e.target.closest('[data-focus-x]');
      if (doorBtn) {
        const fx = Number(doorBtn.dataset.focusX) || 0;
        const fz = Number(doorBtn.dataset.focusZ) || 0;
        this._focusWorldPoint(fx, fz, 14);
        return;
      }

      const toggleTrainer = e.target.closest('[data-toggle-trainer]');
      if (toggleTrainer) {
        this.showTrainer = !this.showTrainer;
        if (this.overworld?.trainer?.root) {
          this.overworld.trainer.root.visible = this.showTrainer;
        }
        this._renderInspector();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      this._panKeys.add(e.code);

      if (e.code === 'BracketLeft') {
        e.preventDefault();
        this._stepSection(-1);
      } else if (e.code === 'BracketRight') {
        e.preventDefault();
        this._stepSection(1);
      } else if (e.code === 'KeyR') {
        this._applyCameraPreset(this.cameraPreset);
      } else if (e.code === 'Digit1') {
        this._applyCameraPreset('game');
      } else if (e.code === 'Digit2') {
        this._applyCameraPreset('overview');
      } else if (e.code === 'Digit3') {
        this._applyCameraPreset('topdown');
      } else if (e.code === 'Digit4') {
        this._applyCameraPreset('street');
      }
    });

    window.addEventListener('keyup', (e) => {
      this._panKeys.delete(e.code);
    });
  }

  _getFilteredSections() {
    const q = this.searchQuery.trim().toLowerCase();
    return this.sections.filter((s) => {
      if (this.catFilter === 'towns' && s.isRoute) return false;
      if (this.catFilter === 'routes' && !s.isRoute) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.key.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredSections();
    this.els.count.textContent = `${filtered.length} / ${this.sections.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No sections match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map(
        (s) => `
          <button
            type="button"
            class="mv-item${s.id === this.selectedSection?.id ? ' active' : ''}"
            data-section-id="${escapeHtml(s.id)}"
          >
            <span class="mv-item-num">${String(s.idx + 1).padStart(2, '0')}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(s.name)}</span>
              <span class="mv-item-id">${s.w}×${s.h} tiles · ${escapeHtml(s.key)}</span>
            </span>
            <span class="wv-kind-badge${s.isRoute ? ' is-route' : ''}">${s.isRoute ? 'Route' : 'Town'}</span>
          </button>
        `
      )
      .join('');
  }

  _stepSection(delta) {
    const list = this._getFilteredSections();
    const pool = list.length > 0 ? list : this.sections;
    if (pool.length === 0) return;
    const curIdx = pool.findIndex((s) => s.id === this.selectedSection?.id);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + delta + pool.length) % pool.length;
    this.selectSection(pool[nextIdx].id);
  }

  selectSection(sectionId, customTarget = null) {
    const sec = this.sections.find((s) => s.id === sectionId) || this.sections[0];
    this.selectedSection = sec;
    this._renderSidebar();

    this.els.hudIdx.textContent = `#${String(sec.idx + 1).padStart(2, '0')}`;
    this.els.hudName.textContent = sec.name;
    this.els.hudKey.textContent = sec.key;

    if (customTarget) {
      this._focusWorldPoint(customTarget.x, customTarget.z, 22);
    } else {
      this._applyCameraPreset(this.cameraPreset);
    }

    this._rebuildOverlays();
    this._renderInspector();
    this._drawMinimap();

    const url = new URL(window.location.href);
    url.searchParams.set('section', sec.id);
    window.history.replaceState(null, '', url);
  }

  _syncWorldCenter(x, z, force = false) {
    if (!this.overworld) return;
    const dx = x - this._lastSyncX;
    const dz = z - this._lastSyncZ;
    if (!force && dx * dx + dz * dz < 16) return;

    this._lastSyncX = x;
    this._lastSyncZ = z;

    this.overworld.trainerPos.set(x, 0, z);
    if (this.showTrainer && this.overworld.trainer?.root) {
      this.overworld.trainer.root.position.set(x, 0, z);
    }

    this.sunLight.target.position.set(x, 0, z);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(x + 28, 46, z + 24);

    this.overworld._updateVisibilityCulling(force);
    this._drawMinimap();
  }

  _focusWorldPoint(x, z, dist = 16) {
    if (!this.controls) return;
    this.controls.target.set(x, 0.8, z);
    this.camera.position.set(x, dist * 0.88, z + dist * 0.72);
    this.controls.update();
    this._syncWorldCenter(x, z, true);
  }

  _applyCameraPreset(preset) {
    this.cameraPreset = preset;
    this.rootEl?.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.camPreset === preset);
    });
    const sec = this.selectedSection;
    if (!sec || !this.controls) return;

    const { cx, cz, width, depth } = sec.bounds;
    const span = Math.max(width, depth);

    const forceAll = this.showAllChunks || preset === 'topdown' || preset === 'overview';
    if (this.overworld) {
      this.overworld._inspectTopDown = forceAll ? { height: 90 } : null;
    }

    this.controls.target.set(cx, 0.6, cz);

    if (preset === 'topdown') {
      const h = Math.max(38, span * 1.15);
      this.camera.position.set(cx, h, cz + 0.01);
    } else if (preset === 'overview') {
      const d = Math.max(28, span * 0.82);
      this.camera.position.set(cx, d * 0.92, cz + d * 0.68);
    } else if (preset === 'street') {
      this.camera.position.set(cx + 4, 6.5, cz + 14);
    } else {
      // 'game' preset matching Overworld default camera pitch
      const camDist = 21.5;
      const camPitch = 1.04;
      const camOffZ = Math.cos(camPitch) * camDist;
      const camOffY = Math.sin(camPitch) * camDist + 1.5;
      this.camera.position.set(cx, camOffY, cz + camOffZ);
    }

    this.controls.update();
    this._syncWorldCenter(cx, cz, true);
  }

  _getSectionEntities(sec) {
    if (!sec || !this.overworld) {
      return {
        doors: [],
        landmarks: [],
        trainerCount: 0,
        npcCount: 0,
        storyCount: 0,
        orbCount: 0,
        hiddenCount: 0,
      };
    }
    const b = sec.bounds;
    const pad = 2.0;
    const inSec = (x, z) =>
      x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad;

    const doors = (this.overworld.doors || []).filter((d) => inSec(d.x, d.z));
    const landmarks = (this.overworld.landmarks || []).filter((l) => inSec(l.x, l.z));
    const trainerCount = (this.overworld.trainerEntities || []).filter((t) => inSec(t.x, t.z)).length;
    const npcCount = (this.overworld.npcEntities || []).filter((n) => inSec(n.x, n.z)).length;
    const storyCount = (this.overworld.storyEntities || []).filter(
      (s) => !s.isPedestal && inSec(s.x, s.z)
    ).length;
    const orbCount = (ITEM_ORBS || []).filter((o) => {
      if (o.interiorId) return false;
      const x = o.x ?? o.pos?.x;
      const z = o.z ?? o.pos?.z;
      return Number.isFinite(x) && Number.isFinite(z) && inSec(x, z);
    }).length;
    const hiddenCount = (HIDDEN_ITEMS || []).filter((h) => {
      if (h.interiorId) return false;
      const x = h.x ?? h.pos?.x;
      const z = h.z ?? h.pos?.z;
      return Number.isFinite(x) && Number.isFinite(z) && inSec(x, z);
    }).length;
    return {
      doors,
      landmarks,
      trainerCount,
      npcCount,
      storyCount,
      orbCount,
      hiddenCount,
    };
  }

  _rebuildOverlays() {
    while (this.overlayGroup.children.length > 0) {
      const child = this.overlayGroup.children.pop();
      disposeObject3D(child);
    }

    const sec = this.selectedSection;
    if (!sec) return;
    const b = sec.bounds;

    if (this.showBounds) {
      const boxGeo = new THREE.BoxGeometry(b.width, 6, b.depth);
      const edges = new THREE.EdgesGeometry(boxGeo);
      boxGeo.dispose();
      const frame = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
      );
      frame.position.set(b.cx, 3, b.cz);
      this.overlayGroup.add(frame);
    }

    const { doors } = this._getSectionEntities(sec);
    if (this.showDoors) {
      for (const d of doors) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.72, 24),
          new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(d.x, 0.14, d.z);
        this.overlayGroup.add(ring);

        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 2.6, 10),
          new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.85 })
        );
        pin.position.set(d.x, 1.4, d.z);
        this.overlayGroup.add(pin);
      }
    }

    if (this.showLedges) {
      const ledgeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.82 });
      for (const l of POKERED_LEDGES) {
        if (l.tx < sec.tx || l.tx >= sec.tx + sec.w || l.tz < sec.tz || l.tz >= sec.tz + sec.h) continue;
        const barW = l.dirX !== 0 ? 0.35 : (l.halfWidth || 1.0) * 2;
        const barD = l.dirZ !== 0 ? 0.35 : (l.halfWidth || 1.0) * 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.35, barD), ledgeMat.clone());
        bar.position.set(l.x, 0.35, l.z);
        this.overlayGroup.add(bar);
      }
    }

    if (this.showGatesAndCut) {
      const gateMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45 });
      for (const arch of POKERED_GATE_ARCHES) {
        for (const [tx, tz] of arch.tiles || []) {
          if (tx < sec.tx || tx >= sec.tx + sec.w || tz < sec.tz || tz >= sec.tz + sec.h) continue;
          const p = tileToWorld(tx, tz);
          const box = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.9, 1.8, TILE_SIZE * 0.9), gateMat.clone());
          box.position.set(p.x, 0.9, p.z);
          this.overlayGroup.add(box);
        }
      }

      const cutMat = new THREE.MeshBasicMaterial({ color: 0x84cc16, side: THREE.DoubleSide });
      for (const c of POKERED_CUT_TREES) {
        if (c.tx < sec.tx || c.tx >= sec.tx + sec.w || c.tz < sec.tz || c.tz >= sec.tz + sec.h) continue;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 20), cutMat.clone());
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(c.x, 0.16, c.z);
        this.overlayGroup.add(ring);
      }
    }
  }

  _renderInspector() {
    const sec = this.selectedSection;
    if (!sec) {
      this.els.inspector.innerHTML = '';
      return;
    }

    const b = sec.bounds;
    const {
      doors,
      landmarks,
      trainerCount,
      npcCount,
      storyCount,
      orbCount,
      hiddenCount,
    } = this._getSectionEntities(sec);

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Section Telemetry</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">Map Key</span>
          <span class="mv-v">${escapeHtml(sec.key)}</span>
          <span class="mv-k">Tile Rect</span>
          <span class="mv-v">${sec.tx}..${sec.tx + sec.w - 1}, ${sec.tz}..${sec.tz + sec.h - 1}</span>
          <span class="mv-k">Tile Size</span>
          <span class="mv-v">${sec.w} × ${sec.h} (${sec.w * sec.h})</span>
          <span class="mv-k">World Span</span>
          <span class="mv-v">${b.width.toFixed(1)} × ${b.depth.toFixed(1)} m</span>
          <span class="mv-k">World Center</span>
          <span class="mv-v">(${b.cx.toFixed(1)}, ${b.cz.toFixed(1)})</span>
          <span class="mv-k">Tileset</span>
          <span class="mv-v">${escapeHtml(sec.tileset || 'OVERWORLD')}</span>
          <span class="mv-k">Actors</span>
          <span class="mv-v">${npcCount + storyCount} NPC · ${trainerCount} Trainer</span>
          <span class="mv-k">Items</span>
          <span class="mv-v">${orbCount} Orb · ${hiddenCount} Hidden</span>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Quick Actions</h2>
        <div class="mv-toggle-grid">
          <button class="mv-btn${this.showTrainer ? ' active' : ''}" type="button" data-toggle-trainer="1">
            ${this.showTrainer ? 'Hide Trainer' : 'Show Trainer'}
          </button>
          <a class="mv-btn wv-live-btn" href="${escapeHtml(appUrl(`?inspect=world:${b.cx.toFixed(1)},${b.cz.toFixed(1)}`))}">
            Live in Game ↗
          </a>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Doors &amp; Entrances (${doors.length})</h2>
        <div class="wv-row-list">
          ${
            doors.length === 0
              ? '<span class="mv-k">No building entrances in section</span>'
              : doors
                  .map(
                    (d) => `
                      <div class="wv-row-btn" data-focus-x="${escapeHtml(d.x)}" data-focus-z="${escapeHtml(d.z)}" title="Focus door in 3D">
                        <div>
                          <div>${escapeHtml(formatWorldLabel(d.label || d.doorId))}</div>
                          <div class="wv-row-meta">(${Number(d.x).toFixed(1)}, ${Number(d.z).toFixed(1)})</div>
                        </div>
                        ${
                          d.roomId
                            ? `<a class="wv-interior-link" href="${escapeHtml(appUrl(`dev/interior/?room=${encodeURIComponent(d.roomId)}`))}">Interior ↗</a>`
                            : ''
                        }
                      </div>
                    `
                  )
                  .join('')
          }
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Landmarks (${landmarks.length})</h2>
        <div class="wv-row-list">
          ${
            landmarks.length === 0
              ? '<span class="mv-k">None listed</span>'
              : landmarks
                  .map(
                    (lm) => `
                      <button type="button" class="wv-row-btn" data-focus-x="${escapeHtml(lm.x)}" data-focus-z="${escapeHtml(lm.z)}">
                        <span>${escapeHtml(formatWorldLabel(lm.label || lm.id))}</span>
                        <span class="wv-row-meta">${escapeHtml(lm.kind || 'prop')}</span>
                      </button>
                    `
                  )
                  .join('')
          }
        </div>
      </section>
    `;
  }

  _updatePan(dt) {
    if (!this.controls || this._panKeys.size === 0) return;
    let mx = 0;
    let mz = 0;
    if (this._panKeys.has('KeyW') || this._panKeys.has('ArrowUp')) mz -= 1;
    if (this._panKeys.has('KeyS') || this._panKeys.has('ArrowDown')) mz += 1;
    if (this._panKeys.has('KeyA') || this._panKeys.has('ArrowLeft')) mx -= 1;
    if (this._panKeys.has('KeyD') || this._panKeys.has('ArrowRight')) mx += 1;
    if (mx === 0 && mz === 0) return;

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 1e-5) forward.set(0, 0, -1);
    forward.normalize();

    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const speed = 42 * dt;
    const delta = new THREE.Vector3()
      .addScaledVector(right, mx * speed)
      .addScaledVector(forward, -mz * speed);

    this.camera.position.add(delta);
    this.controls.target.add(delta);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this._updatePan(dt);
    this.controls?.update();

    if (this.controls) {
      this._syncWorldCenter(this.controls.target.x, this.controls.target.z, false);
    }

    if (this.overworld?._grassSwayUniforms?.uGrassTime) {
      this.overworld._grassSwayUniforms.uGrassTime.value = elapsed;
    }

    this.renderer?.render(this.scene, this.camera);
  }
}

const rootEl = document.getElementById('world-app');
if (rootEl) {
  const viewer = new WorldDevViewer(rootEl);
  viewer.start();
}
