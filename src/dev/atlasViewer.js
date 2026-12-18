import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { TYPE_COLORS, TYPES } from '../data/types.js';
import './atlasViewer.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

/** Compiled WebP atlas, scale lineup, evidence, and comparison sheets generated under dev/models/. */
const SHEET_GROUPS = [
  {
    label: 'Scale & Overhaul Evidence (6)',
    items: [
      { id: 'scale_lineup', title: 'Battle-Scale Lineup (Tiny to Colossal)', sub: 'scale_lineup.webp', src: appUrl('dev/models/scale_lineup.webp') },
      { id: 'evidence_core_starters', title: 'Evidence: Core Starters (6)', sub: 'evidence_core_starters.webp', src: appUrl('dev/models/evidence_core_starters.webp') },
      { id: 'evidence_flagship_evos', title: 'Evidence: Flagship Evos (13)', sub: 'evidence_flagship_evos.webp', src: appUrl('dev/models/evidence_flagship_evos.webp') },
      { id: 'evidence_title_icons', title: 'Evidence: Title & Iconic (12)', sub: 'evidence_title_icons.webp', src: appUrl('dev/models/evidence_title_icons.webp') },
      { id: 'evidence_early_dex', title: 'Evidence: Early Dex #002–#080 (60)', sub: 'evidence_early_dex.webp', src: appUrl('dev/models/evidence_early_dex.webp') },
      { id: 'evidence_late_dex', title: 'Evidence: Late Dex #081–#151 (60)', sub: 'evidence_late_dex.webp', src: appUrl('dev/models/evidence_late_dex.webp') },
    ],
  },
  {
    label: 'Full-Dex Atlas (5)',
    items: [
      { id: 'atlas_001_030', title: 'Atlas #001–#030', sub: 'atlas_001_030.webp', src: appUrl('dev/models/atlas_001_030.webp') },
      { id: 'atlas_031_060', title: 'Atlas #031–#060', sub: 'atlas_031_060.webp', src: appUrl('dev/models/atlas_031_060.webp') },
      { id: 'atlas_061_090', title: 'Atlas #061–#090', sub: 'atlas_061_090.webp', src: appUrl('dev/models/atlas_061_090.webp') },
      { id: 'atlas_091_120', title: 'Atlas #091–#120', sub: 'atlas_091_120.webp', src: appUrl('dev/models/atlas_091_120.webp') },
      { id: 'atlas_121_151', title: 'Atlas #121–#151', sub: 'atlas_121_151.webp', src: appUrl('dev/models/atlas_121_151.webp') },
    ],
  },
  {
    label: 'Comparison Showcases (3)',
    items: [
      { id: 'comparison_showcase_1', title: 'Comparison Showcase 1', sub: 'comparison_showcase_1.webp', src: appUrl('dev/models/comparison_showcase_1.webp') },
      { id: 'comparison_showcase_2', title: 'Comparison Showcase 2', sub: 'comparison_showcase_2.webp', src: appUrl('dev/models/comparison_showcase_2.webp') },
      { id: 'comparison_showcase_3', title: 'Comparison Showcase 3', sub: 'comparison_showcase_3.webp', src: appUrl('dev/models/comparison_showcase_3.webp') },
    ],
  },
  {
    label: 'Reference Overviews (4)',
    items: [
      { id: 'ref_sheet_001_051', title: 'Gen-1 Refs #001–#051', sub: 'ref_sheet_001_051.webp', src: appUrl('dev/models/ref_sheet_001_051.webp') },
      { id: 'ref_sheet_052_102', title: 'Gen-1 Refs #052–#102', sub: 'ref_sheet_052_102.webp', src: appUrl('dev/models/ref_sheet_052_102.webp') },
      { id: 'ref_sheet_103_151', title: 'Gen-1 Refs #103–#151', sub: 'ref_sheet_103_151.webp', src: appUrl('dev/models/ref_sheet_103_151.webp') },
      { id: 'ref_overhaul_targets', title: 'Overhaul Targets Sheet', sub: 'ref_overhaul_targets.webp', src: appUrl('dev/models/ref_overhaul_targets.webp') },
    ],
  },
];

const ALL_SHEETS = SHEET_GROUPS.flatMap((group) => group.items);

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

function padDexNumber(num) {
  return String(num ?? '').padStart(3, '0');
}

function getDefaultRefUrl(sp) {
  return appUrl(`dev/models/refs/${padDexNumber(sp.number)}_${sp.id}.webp`);
}

function getPreviewUrl(sp) {
  return appUrl(`dev/models/previews/${sp.id}.webp`);
}

function formatScaleLabel(sp, manifestEntry) {
  const heightM = manifestEntry?.heightM ?? sp.heightM;
  const targetHeight = manifestEntry?.targetHeight ?? sp.targetHeight;
  const parts = [];
  if (Number.isFinite(heightM)) parts.push(`${heightM}m`);
  if (Number.isFinite(targetHeight)) parts.push(`${Number(targetHeight).toFixed(2)}u`);
  return parts.join(' → ');
}

/** Dev-only Copollomon Reference Atlas & Sheet Comparison browser. */
class DevAtlasViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.manifest = {};

    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get('tab') === 'sheets' ? 'sheets' : 'dex';
    const initialSheet = params.get('sheet');
    const initialQuery = params.get('q') || '';
    const initialSpecies = params.get('species');

    this.state = {
      tab: initialTab,
      search: initialQuery,
      typeFilter: 'ALL',
      sortBy: 'dex',
      displayMode: 'both',
      density: 'standard',
      activeSheetId: ALL_SHEETS.some((s) => s.id === initialSheet) ? initialSheet : ALL_SHEETS[0].id,
      sheetFit: true,
      sheetZoom: 1,
      lightboxId: initialSpecies && SPECIES[initialSpecies] ? initialSpecies : null,
    };

    this._buildShell();
    this._bindEvents();
    this._renderAll();
    this._loadManifest();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <header class="at-header">
        <div class="at-brand">
          <h1 class="at-title">Copollomon Atlas</h1>
          <span class="mv-dev-badge">DEV</span>
          <span id="at-count" class="at-count-pill">${SPECIES_LIST.length} / ${SPECIES_LIST.length}</span>
        </div>

        <nav class="at-tabs" aria-label="Atlas view mode">
          <button type="button" class="at-tab-btn" data-tab="dex">Interactive Dex (${SPECIES_LIST.length})</button>
          <button type="button" class="at-tab-btn" data-tab="sheets">Atlas Sheets (${ALL_SHEETS.length})</button>
        </nav>

        <div class="at-nav">
          <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
          <a class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon 3D ↗</a>
          <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
          <a class="mv-back-link" href="${escapeHtml(appUrl('dev/vfx/'))}">VFX ↗</a>
          <a class="mv-back-link" href="${escapeHtml(appUrl('dev/audio/'))}">Audio ↗</a>
          <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
        </div>
      </header>

      <div class="at-body">
        <section id="at-panel-dex" class="at-view-panel" aria-label="Interactive Dex">
          <div class="at-toolbar">
            <input
              id="at-search"
              class="mv-input at-search"
              type="search"
              placeholder="Search #number, name, or id..."
              autocomplete="off"
              value="${escapeHtml(this.state.search)}"
            />

            <div class="at-control-group">
              <label class="at-control-label" for="at-type-filter">Type</label>
              <select id="at-type-filter" class="mv-select">
                <option value="ALL">All Types (${SPECIES_LIST.length})</option>
                ${TYPES.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
              </select>
            </div>

            <div class="at-control-group">
              <label class="at-control-label" for="at-sort">Sort</label>
              <select id="at-sort" class="mv-select">
                <option value="dex">Dex #</option>
                <option value="name">Name (A–Z)</option>
                <option value="height-desc">Target Height (Tall)</option>
                <option value="height-asc">Target Height (Short)</option>
              </select>
            </div>

            <div class="at-control-group">
              <label class="at-control-label" for="at-display">Media</label>
              <select id="at-display" class="mv-select">
                <option value="both">Side-by-Side</option>
                <option value="preview">3D Previews Only</option>
                <option value="ref">Gen-1 Refs Only</option>
              </select>
            </div>

            <div class="at-control-group">
              <label class="at-control-label" for="at-density">Size</label>
              <select id="at-density" class="mv-select">
                <option value="compact">Compact</option>
                <option value="standard" selected>Standard</option>
                <option value="large">Large</option>
              </select>
            </div>

            <button id="at-clear-btn" class="at-btn" type="button" hidden>Clear Filters</button>
          </div>

          <div class="at-grid-scroll">
            <div id="at-grid" class="at-grid density-standard"></div>
          </div>
        </section>

        <section id="at-panel-sheets" class="at-view-panel" aria-label="Compiled Atlas Sheets" hidden>
          <div class="at-sheets-layout">
            <aside class="at-sheets-sidebar">
              ${SHEET_GROUPS.map(
                (group) => `
                  <div>
                    <div class="at-sheet-group-title">${escapeHtml(group.label)}</div>
                    <div class="at-sheet-list">
                      ${group.items
                        .map(
                          (item) => `
                            <button type="button" class="at-sheet-item" data-sheet-id="${escapeHtml(item.id)}">
                              <span class="at-sheet-item-title">${escapeHtml(item.title)}</span>
                              <span class="at-sheet-item-sub">${escapeHtml(item.sub)}</span>
                            </button>
                          `
                        )
                        .join('')}
                    </div>
                  </div>
                `
              ).join('')}
            </aside>

            <main class="at-sheets-stage">
              <div class="at-sheet-toolbar">
                <div class="at-sheet-info">
                  <span id="at-sheet-title" class="at-sheet-active-title"></span>
                  <span id="at-sheet-dims" class="at-sheet-dims">Loading…</span>
                </div>
                <div class="at-sheet-controls">
                  <button id="at-sheet-prev" class="at-btn" type="button">◀ Prev</button>
                  <button id="at-sheet-next" class="at-btn" type="button">Next ▶</button>
                  <button id="at-sheet-fit" class="at-btn active" type="button">Fit</button>
                  <button id="at-sheet-100" class="at-btn" type="button">100%</button>
                  <button id="at-sheet-zoom-out" class="at-btn" type="button" title="Zoom out">−</button>
                  <span id="at-sheet-zoom-label" class="at-zoom-readout">Fit</span>
                  <button id="at-sheet-zoom-in" class="at-btn" type="button" title="Zoom in">+</button>
                  <a id="at-sheet-raw" class="mv-back-link" href="#" target="_blank" rel="noopener">Open Raw WebP ↗</a>
                </div>
              </div>
              <div id="at-sheet-viewport" class="at-sheet-viewport is-fit">
                <img id="at-sheet-img" class="at-sheet-img" alt="Compiled reference sheet" />
              </div>
            </main>
          </div>
        </section>
      </div>

      <div id="at-lightbox" class="at-lightbox" role="dialog" aria-modal="true" aria-label="Species comparison" hidden>
        <div class="at-lightbox-dialog">
          <div class="at-lightbox-head">
            <div class="at-lightbox-title">
              <span id="at-lb-num" class="at-card-num"></span>
              <span id="at-lb-name" class="at-lightbox-name"></span>
              <span id="at-lb-id" class="at-card-id"></span>
              <div id="at-lb-types" class="at-card-types"></div>
              <span id="at-lb-scale" class="at-height-chip"></span>
            </div>
            <div class="at-lightbox-actions">
              <button id="at-lb-prev" class="at-btn" type="button">◀ Prev</button>
              <button id="at-lb-next" class="at-btn" type="button">Next ▶</button>
              <a id="at-lb-inspect" class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Inspect 3D →</a>
              <button id="at-lb-close" class="at-btn" type="button">Close (Esc)</button>
            </div>
          </div>

          <div class="at-lightbox-body">
            <div class="at-lb-pane">
              <div class="at-lb-pane-head">
                <span>Official Gen-1 Reference</span>
                <a id="at-lb-ref-raw" href="#" target="_blank" rel="noopener">Raw WebP ↗</a>
              </div>
              <div class="at-lb-img-box is-ref">
                <img id="at-lb-ref-img" alt="Official Gen-1 reference artwork" />
              </div>
            </div>

            <div class="at-lb-pane">
              <div class="at-lb-pane-head">
                <span>Copollomon 4-Panel 3D Preview (Front · 3/4 · Side · Face)</span>
                <a id="at-lb-prev-raw" href="#" target="_blank" rel="noopener">Raw PNG ↗</a>
              </div>
              <div class="at-lb-img-box is-preview">
                <img id="at-lb-prev-img" alt="Copollomon 3D preview sheet" />
              </div>
            </div>
          </div>

          <div class="at-lightbox-foot">
            <span id="at-lb-lore"></span>
            <span>ArrowLeft / ArrowRight: Step · Esc: Close</span>
          </div>
        </div>
      </div>
    `;

    this.els = {
      count: this.rootEl.querySelector('#at-count'),
      tabBtns: [...this.rootEl.querySelectorAll('.at-tab-btn')],
      panelDex: this.rootEl.querySelector('#at-panel-dex'),
      panelSheets: this.rootEl.querySelector('#at-panel-sheets'),
      search: this.rootEl.querySelector('#at-search'),
      typeFilter: this.rootEl.querySelector('#at-type-filter'),
      sort: this.rootEl.querySelector('#at-sort'),
      display: this.rootEl.querySelector('#at-display'),
      density: this.rootEl.querySelector('#at-density'),
      clearBtn: this.rootEl.querySelector('#at-clear-btn'),
      grid: this.rootEl.querySelector('#at-grid'),
      sheetBtns: [...this.rootEl.querySelectorAll('.at-sheet-item')],
      sheetTitle: this.rootEl.querySelector('#at-sheet-title'),
      sheetDims: this.rootEl.querySelector('#at-sheet-dims'),
      sheetPrev: this.rootEl.querySelector('#at-sheet-prev'),
      sheetNext: this.rootEl.querySelector('#at-sheet-next'),
      sheetFit: this.rootEl.querySelector('#at-sheet-fit'),
      sheet100: this.rootEl.querySelector('#at-sheet-100'),
      sheetZoomOut: this.rootEl.querySelector('#at-sheet-zoom-out'),
      sheetZoomIn: this.rootEl.querySelector('#at-sheet-zoom-in'),
      sheetZoomLabel: this.rootEl.querySelector('#at-sheet-zoom-label'),
      sheetRaw: this.rootEl.querySelector('#at-sheet-raw'),
      sheetViewport: this.rootEl.querySelector('#at-sheet-viewport'),
      sheetImg: this.rootEl.querySelector('#at-sheet-img'),
      lightbox: this.rootEl.querySelector('#at-lightbox'),
      lbNum: this.rootEl.querySelector('#at-lb-num'),
      lbName: this.rootEl.querySelector('#at-lb-name'),
      lbId: this.rootEl.querySelector('#at-lb-id'),
      lbTypes: this.rootEl.querySelector('#at-lb-types'),
      lbScale: this.rootEl.querySelector('#at-lb-scale'),
      lbPrev: this.rootEl.querySelector('#at-lb-prev'),
      lbNext: this.rootEl.querySelector('#at-lb-next'),
      lbInspect: this.rootEl.querySelector('#at-lb-inspect'),
      lbClose: this.rootEl.querySelector('#at-lb-close'),
      lbRefRaw: this.rootEl.querySelector('#at-lb-ref-raw'),
      lbRefImg: this.rootEl.querySelector('#at-lb-ref-img'),
      lbPrevRaw: this.rootEl.querySelector('#at-lb-prev-raw'),
      lbPrevImg: this.rootEl.querySelector('#at-lb-prev-img'),
      lbLore: this.rootEl.querySelector('#at-lb-lore'),
    };
  }

  _bindEvents() {
    for (const btn of this.els.tabBtns) {
      btn.addEventListener('click', () => {
        this.state.tab = btn.dataset.tab;
        this._renderTabs();
      });
    }

    this.els.search.addEventListener('input', () => {
      this.state.search = this.els.search.value;
      this._renderDex();
    });

    this.els.typeFilter.addEventListener('change', () => {
      this.state.typeFilter = this.els.typeFilter.value;
      this._renderDex();
    });

    this.els.sort.addEventListener('change', () => {
      this.state.sortBy = this.els.sort.value;
      this._renderDex();
    });

    this.els.display.addEventListener('change', () => {
      this.state.displayMode = this.els.display.value;
      this._renderDex();
    });

    this.els.density.addEventListener('change', () => {
      this.state.density = this.els.density.value;
      this._renderGridClasses();
    });

    this.els.clearBtn.addEventListener('click', () => {
      this.state.search = '';
      this.state.typeFilter = 'ALL';
      this.state.sortBy = 'dex';
      this.els.search.value = '';
      this.els.typeFilter.value = 'ALL';
      this.els.sort.value = 'dex';
      this._renderDex();
    });

    this.els.grid.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-compare-id]');
      if (!trigger) return;
      this.openLightbox(trigger.dataset.compareId);
    });

    for (const btn of this.els.sheetBtns) {
      btn.addEventListener('click', () => {
        this.selectSheet(btn.dataset.sheetId);
      });
    }

    this.els.sheetPrev.addEventListener('click', () => this.stepSheet(-1));
    this.els.sheetNext.addEventListener('click', () => this.stepSheet(1));

    this.els.sheetFit.addEventListener('click', () => {
      this.state.sheetFit = true;
      this._applySheetZoom();
    });

    this.els.sheet100.addEventListener('click', () => {
      this.state.sheetFit = false;
      this.state.sheetZoom = 1;
      this._applySheetZoom();
    });

    this.els.sheetZoomOut.addEventListener('click', () => this._adjustZoom(-0.25));
    this.els.sheetZoomIn.addEventListener('click', () => this._adjustZoom(0.25));

    this.els.sheetImg.addEventListener('click', () => {
      this.state.sheetFit = !this.state.sheetFit;
      if (!this.state.sheetFit && this.state.sheetZoom <= 0) {
        this.state.sheetZoom = 1;
      }
      this._applySheetZoom();
    });

    this.els.sheetImg.addEventListener('load', () => {
      const { naturalWidth, naturalHeight } = this.els.sheetImg;
      this.els.sheetDims.textContent = `${naturalWidth} × ${naturalHeight} px`;
      this._applySheetZoom();
    });

    this.els.lbClose.addEventListener('click', () => this.closeLightbox());
    this.els.lbPrev.addEventListener('click', () => this.stepLightbox(-1));
    this.els.lbNext.addEventListener('click', () => this.stepLightbox(1));
    this.els.lightbox.addEventListener('click', (e) => {
      if (e.target === this.els.lightbox) this.closeLightbox();
    });

    window.addEventListener('keydown', (e) => {
      if (this.state.lightboxId) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeLightbox();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.stepLightbox(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.stepLightbox(1);
        }
        return;
      }

      if (this.state.tab === 'sheets' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.stepSheet(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.stepSheet(1);
        }
      }
    });
  }

  async _loadManifest() {
    try {
      const res = await fetch(appUrl('dev/models/manifest.json'));
      if (!res.ok) return;
      this.manifest = await res.json();
      this._renderDex();
      if (this.state.lightboxId) {
        this._renderLightbox();
      }
    } catch {
      // Optional enrichment; fallback paths already work without manifest.json.
    }
  }

  _getRefUrl(sp) {
    const entry = this.manifest[sp.id];
    if (entry?.refPath) {
      return appUrl(entry.refPath);
    }
    return getDefaultRefUrl(sp);
  }

  _getFilteredSpecies() {
    const q = this.state.search.trim().toLowerCase();
    const typeFilter = this.state.typeFilter;

    const list = SPECIES_LIST.filter((sp) => {
      if (typeFilter !== 'ALL' && !getSpeciesTypes(sp).includes(typeFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        sp.name.toLowerCase().includes(q) ||
        sp.id.toLowerCase().includes(q) ||
        String(sp.number).toLowerCase().includes(q) ||
        `#${String(sp.number).toLowerCase()}`.includes(q)
      );
    });

    const sortBy = this.state.sortBy;
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'height-desc' || sortBy === 'height-asc') {
      const dir = sortBy === 'height-desc' ? -1 : 1;
      return [...list].sort((a, b) => {
        const ha = this.manifest[a.id]?.targetHeight ?? a.targetHeight ?? 0;
        const hb = this.manifest[b.id]?.targetHeight ?? b.targetHeight ?? 0;
        return (ha - hb) * dir || Number(a.number) - Number(b.number);
      });
    }
    return list;
  }

  _renderAll() {
    this._renderTabs();
    this._renderDex();
    this.selectSheet(this.state.activeSheetId);
    if (this.state.lightboxId) {
      this._renderLightbox();
    }
  }

  _renderTabs() {
    const isDex = this.state.tab === 'dex';
    this.els.panelDex.hidden = !isDex;
    this.els.panelSheets.hidden = isDex;
    for (const btn of this.els.tabBtns) {
      btn.classList.toggle('active', btn.dataset.tab === this.state.tab);
    }
  }

  _renderGridClasses() {
    const singleClass = this.state.displayMode === 'both' ? '' : ' single-media';
    this.els.grid.className = `at-grid density-${this.state.density}${singleClass}`;
  }

  _renderDex() {
    const filtered = this._getFilteredSpecies();
    const isFiltered = Boolean(this.state.search.trim()) || this.state.typeFilter !== 'ALL' || this.state.sortBy !== 'dex';
    this.els.clearBtn.hidden = !isFiltered;
    this.els.count.textContent = `${filtered.length} / ${SPECIES_LIST.length}`;
    this._renderGridClasses();

    if (filtered.length === 0) {
      this.els.grid.innerHTML = `<div class="at-empty">No Copollomon match "${escapeHtml(this.state.search)}".</div>`;
      return;
    }

    const showRef = this.state.displayMode === 'both' || this.state.displayMode === 'ref';
    const showPreview = this.state.displayMode === 'both' || this.state.displayMode === 'preview';

    this.els.grid.innerHTML = filtered
      .map((sp) => {
        const refUrl = this._getRefUrl(sp);
        const previewUrl = getPreviewUrl(sp);
        const scaleLabel = formatScaleLabel(sp, this.manifest[sp.id]);

        const refTile = showRef
          ? `
            <button type="button" class="at-tile at-tile-ref" data-compare-id="${escapeHtml(sp.id)}" title="Compare #${escapeHtml(sp.number)} ${escapeHtml(sp.name)}">
              <div class="at-tile-img-wrap">
                <img src="${escapeHtml(refUrl)}" alt="${escapeHtml(sp.name)} Gen-1 reference" loading="lazy" />
              </div>
              <div class="at-tile-cap"><span>Gen-1 Ref</span><span>#${escapeHtml(padDexNumber(sp.number))}</span></div>
            </button>
          `
          : '';

        const previewTile = showPreview
          ? `
            <button type="button" class="at-tile at-tile-preview" data-compare-id="${escapeHtml(sp.id)}" title="Compare #${escapeHtml(sp.number)} ${escapeHtml(sp.name)}">
              <div class="at-tile-img-wrap">
                <img src="${escapeHtml(previewUrl)}" alt="${escapeHtml(sp.name)} 3D preview" loading="lazy" />
              </div>
              <div class="at-tile-cap"><span>3D Preview</span><span>4-Panel</span></div>
            </button>
          `
          : '';

        return `
          <article class="at-card" data-species-id="${escapeHtml(sp.id)}">
            <div class="at-card-head">
              <div class="at-card-title">
                <span class="at-card-num">#${escapeHtml(padDexNumber(sp.number))}</span>
                <span class="at-card-name">${escapeHtml(sp.name)}</span>
              </div>
              <div class="at-card-types">${renderTypePills(sp)}</div>
            </div>

            <div class="at-card-media">
              ${refTile}
              ${previewTile}
            </div>

            <div class="at-card-foot">
              <div class="at-card-meta">
                <span class="at-card-id">${escapeHtml(sp.id)}</span>
                ${scaleLabel ? `<span class="at-height-chip" title="Canonical height → 3D targetHeight">${escapeHtml(scaleLabel)}</span>` : ''}
              </div>
              <div class="at-card-actions">
                <button type="button" class="at-btn" data-compare-id="${escapeHtml(sp.id)}">Compare</button>
                <a class="at-inspect-link" href="${escapeHtml(`${appUrl('dev/copollamon/')}?species=${encodeURIComponent(sp.id)}`)}">Inspect 3D →</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  selectSheet(sheetId) {
    const sheet = ALL_SHEETS.find((s) => s.id === sheetId) || ALL_SHEETS[0];
    this.state.activeSheetId = sheet.id;

    for (const btn of this.els.sheetBtns) {
      btn.classList.toggle('active', btn.dataset.sheetId === sheet.id);
    }

    this.els.sheetTitle.textContent = sheet.title;
    this.els.sheetDims.textContent = 'Loading…';
    this.els.sheetRaw.href = sheet.src;
    this.els.sheetImg.alt = sheet.title;
    this.els.sheetImg.src = sheet.src;
    this._applySheetZoom();
  }

  stepSheet(delta) {
    const idx = ALL_SHEETS.findIndex((s) => s.id === this.state.activeSheetId);
    const nextIdx = (idx + delta + ALL_SHEETS.length) % ALL_SHEETS.length;
    this.selectSheet(ALL_SHEETS[nextIdx].id);
  }

  _adjustZoom(delta) {
    this.state.sheetFit = false;
    this.state.sheetZoom = Math.min(3, Math.max(0.25, Number((this.state.sheetZoom + delta).toFixed(2))));
    this._applySheetZoom();
  }

  _applySheetZoom() {
    const isFit = this.state.sheetFit;
    this.els.sheetViewport.classList.toggle('is-fit', isFit);
    this.els.sheetFit.classList.toggle('active', isFit);
    this.els.sheet100.classList.toggle('active', !isFit && Math.abs(this.state.sheetZoom - 1) < 0.01);

    if (isFit) {
      this.els.sheetImg.style.width = '';
      this.els.sheetImg.style.height = '';
      this.els.sheetZoomLabel.textContent = 'Fit';
    } else {
      const natW = this.els.sheetImg.naturalWidth;
      if (natW > 0) {
        this.els.sheetImg.style.width = `${Math.round(natW * this.state.sheetZoom)}px`;
        this.els.sheetImg.style.height = 'auto';
      }
      this.els.sheetZoomLabel.textContent = `${Math.round(this.state.sheetZoom * 100)}%`;
    }
  }

  openLightbox(speciesId) {
    if (!SPECIES[speciesId]) return;
    this.state.lightboxId = speciesId;
    this._renderLightbox();
    this.els.lightbox.hidden = false;
  }

  closeLightbox() {
    this.state.lightboxId = null;
    this.els.lightbox.hidden = true;
  }

  stepLightbox(delta) {
    const list = this._getFilteredSpecies();
    const pool = list.length > 0 ? list : SPECIES_LIST;
    const idx = pool.findIndex((sp) => sp.id === this.state.lightboxId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    this.openLightbox(pool[nextIdx].id);
  }

  _renderLightbox() {
    const sp = SPECIES[this.state.lightboxId];
    if (!sp) return;

    const refUrl = this._getRefUrl(sp);
    const previewUrl = getPreviewUrl(sp);
    const scaleLabel = formatScaleLabel(sp, this.manifest[sp.id]);

    this.els.lbNum.textContent = `#${padDexNumber(sp.number)}`;
    this.els.lbName.textContent = sp.name;
    this.els.lbId.textContent = sp.id;
    this.els.lbTypes.innerHTML = renderTypePills(sp);
    this.els.lbScale.textContent = scaleLabel || '—';
    this.els.lbScale.hidden = !scaleLabel;
    this.els.lbInspect.href = `${appUrl('dev/copollamon/')}?species=${encodeURIComponent(sp.id)}`;

    this.els.lbRefRaw.href = refUrl;
    this.els.lbRefImg.src = refUrl;
    this.els.lbRefImg.alt = `${sp.name} official Gen-1 reference`;

    this.els.lbPrevRaw.href = previewUrl;
    this.els.lbPrevImg.src = previewUrl;
    this.els.lbPrevImg.alt = `${sp.name} 3D preview sheet`;

    this.els.lbLore.textContent = sp.lore || sp.speciesTitle || '';
  }
}

const root = document.querySelector('#atlas-app');
if (root) {
  new DevAtlasViewer(root);
}
