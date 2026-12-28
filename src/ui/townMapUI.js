import { SPECIES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { BADGES, TRAINERS, formatTrainerName } from '../data/trainers.js';
import { KANTO_ENCOUNTER_ZONES, getEncounterZoneById } from '../data/kantoEncounters.js';
import {
  WORLD_BOUNDS,
  HM_REQUIREMENTS,
  KANTO_TOWN_MAP_LOCATIONS,
} from '../data/kantoMapData.js';
import {
  POKERED_W,
  POKERED_H,
  POKERED_MAP_RECTS,
  WORLD_BOUNDS as POKERED_WORLD_BOUNDS,
} from '../data/pokeredWorldGrid.js';
import { getPokeredGridCanvas } from '../world/minimap.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { escapeHtml } from './escapeHtml.js';

const ZONE_BY_ID = new Map((KANTO_ENCOUNTER_ZONES || []).map((z) => [z.id, z]));
const TOWN_RECT_IDS = new Set([
  'pallet_town',
  'viridian_city',
  'pewter_city',
  'cerulean_city',
  'lavender_town',
  'vermilion_city',
  'celadon_city',
  'fuchsia_city',
  'cinnabar_island',
  'indigo_plateau',
  'saffron_city',
]);
const SEA_ROUTE_IDS = new Set(['route_19', 'route_20', 'route_21']);

let cachedBaseMapDataUrl = undefined;

/**
 * Generate the crisp 340 x 360 Kanto base map PNG data URL once from POKERED_GRID.
 * Returns null in headless environments where canvas 2D is unavailable.
 */
function getBaseMapDataUrl() {
  if (cachedBaseMapDataUrl !== undefined) return cachedBaseMapDataUrl;
  const gridCanvas = getPokeredGridCanvas();
  if (!gridCanvas || typeof gridCanvas.toDataURL !== 'function') {
    cachedBaseMapDataUrl = null;
    return null;
  }
  try {
    const url = gridCanvas.toDataURL('image/png');
    cachedBaseMapDataUrl = typeof url === 'string' && url.startsWith('data:image/') ? url : null;
  } catch {
    cachedBaseMapDataUrl = null;
  }
  return cachedBaseMapDataUrl;
}

function zoneWilds(...zoneIds) {
  const wildSet = new Set();
  let minLv = Infinity;
  let maxLv = -Infinity;
  for (const id of zoneIds) {
    const z = getEncounterZoneById?.(id) || ZONE_BY_ID.get(id);
    if (!z) continue;
    const pool =
      Array.isArray(z.pool) && z.pool.length
        ? z.pool
        : (z.slots || []).map((s) => s.speciesId).filter(Boolean);
    for (const spId of pool) {
      wildSet.add(spId);
    }
    if (Array.isArray(z.levelRange) && z.levelRange.length >= 2) {
      minLv = Math.min(minLv, z.levelRange[0]);
      maxLv = Math.max(maxLv, z.levelRange[1]);
    }
  }
  return {
    wildIds: Array.from(wildSet),
    levelRange: Number.isFinite(minLv) && Number.isFinite(maxLv) ? [minLv, maxLv] : null,
  };
}

const MAP_LOCATIONS = KANTO_TOWN_MAP_LOCATIONS.map((loc) => ({
  ...loc,
  ...(Array.isArray(loc.encounterZoneIds) && loc.encounterZoneIds.length
    ? zoneWilds(...loc.encounterZoneIds)
    : { wildIds: [], levelRange: null }),
}));

function ensureTownMapJoeStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-townmap-joe-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-townmap-joe-styles';
  style.textContent = `
    :where(.townmap-board) {
      position: relative;
    }
    .townmap-compass-rose {
      position: absolute;
      right: 10px;
      bottom: 10px;
      width: 68px;
      height: 68px;
      pointer-events: none;
      z-index: 4;
      opacity: 0.94;
      filter: drop-shadow(0 3px 6px rgba(2, 6, 23, 0.72));
    }
  `;
  document.head.appendChild(style);
}

export class TownMapUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureTownMapJoeStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden townmap-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.minimapState = null;
    this.selectedId = 'pallet_town';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });

    // Keys arrive through the input router: layer pushed in open(), popped in close().
    this._popLayer = null;
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
        return;
      }
      if (ctx.is('confirm')) {
        e.preventDefault();
        const loc = MAP_LOCATIONS.find((l) => l.id === this.selectedId);
        if (loc && this._canFlyTo(loc)) {
          this._flyToLocation(loc);
        }
        return;
      }
      if (ctx.dx || ctx.dy) {
        e.preventDefault();
        this._navigateDirection(ctx.dx, ctx.dy);
        return;
      }
      if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) e.preventDefault();
    };
  }

  _navigateDirection(dx, dz) {
    const cur = MAP_LOCATIONS.find((l) => l.id === this.selectedId) || MAP_LOCATIONS[0];
    if (!cur) return;

    const findBest = (minCos) => {
      let best = null;
      let bestScore = Infinity;
      for (const cand of MAP_LOCATIONS) {
        if (cand.id === cur.id) continue;
        const vx = cand.x - cur.x;
        const vz = cand.z - cur.z;
        const dist = Math.hypot(vx, vz);
        if (dist < 0.01) continue;
        const dot = vx * dx + vz * dz;
        const cos = dot / dist;
        if (cos <= minCos) continue;
        const perp = Math.abs(vx * dz - vz * dx);
        const score = dist + perp * 1.75;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      return best;
    };

    const next = findBest(0.25) || findBest(0);
    if (next) {
      audio.playSelect?.();
      this.selectedId = next.id;
      this.render();
    }
  }

  _flyToLocation(loc) {
    if (!loc || !this._canFlyTo(loc)) return;
    audio.playSelect?.();
    const targetLoc = {
      ...loc,
      x: loc.flyX ?? loc.x,
      z: loc.flyZ ?? loc.z,
      yaw: loc.flyYaw ?? Math.PI,
    };
    this.close();
    this.handlers.onFlyTo?.(targetLoc);
  }

  open(state, minimapState = null) {
    this.state = state || {};
    this.minimapState = minimapState || null;
    this.isOpen = true;

    const fallbackLoc = MAP_LOCATIONS[0];
    const px =
      minimapState?.player?.x ??
      state?.playerPos?.x ??
      fallbackLoc?.flyX ??
      fallbackLoc?.x ??
      -153.3;
    const pz =
      minimapState?.player?.z ??
      state?.playerPos?.z ??
      fallbackLoc?.flyZ ??
      fallbackLoc?.z ??
      88.9;
    let closest = MAP_LOCATIONS[0];
    let bestD = Infinity;
    for (const loc of MAP_LOCATIONS) {
      const d = Math.hypot(px - loc.x, pz - loc.z);
      if (d < bestD) {
        bestD = d;
        closest = loc;
      }
    }
    this.selectedId = closest.id;

    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('townMap', this._onKeyDown, { isActive: () => this.isOpen });
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _getBounds() {
    const b = this.minimapState?.worldBounds || WORLD_BOUNDS;
    if (b && b.maxX >= 200) return b;
    return POKERED_WORLD_BOUNDS;
  }

  _getMapMetrics() {
    const bounds = this._getBounds();
    const pad = 0;
    const span = 100;
    const dx = bounds.maxX - bounds.minX || 476;
    const dz = bounds.maxZ - bounds.minZ || 504;
    return { bounds, pad, span, dx, dz };
  }

  _vx(wx, metrics = this._getMapMetrics()) {
    return metrics.pad + ((wx - metrics.bounds.minX) / metrics.dx) * metrics.span;
  }

  _vz(wz, metrics = this._getMapMetrics()) {
    return metrics.pad + ((wz - metrics.bounds.minZ) / metrics.dz) * metrics.span;
  }

  _toPercent(x, z) {
    const metrics = this._getMapMetrics();
    const left = this._vx(x, metrics);
    const top = this._vz(z, metrics);
    return {
      left: Math.max(0, Math.min(100, left)).toFixed(2),
      top: Math.max(0, Math.min(100, top)).toFixed(2),
    };
  }

  _hasBadge(id) {
    const badges = this.state?.badges;
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _hasKeyItem(id) {
    const keyItems = this.state?.keyItems;
    if (keyItems instanceof Set) return keyItems.has(id);
    if (Array.isArray(keyItems)) return keyItems.includes(id);
    return (this.state?.bag?.[id] ?? 0) > 0;
  }

  _isTrainerDefeated(id) {
    const def = this.state?.defeatedTrainers;
    if (def instanceof Set) return def.has(id);
    if (Array.isArray(def)) return def.includes(id);
    return false;
  }

  _isLocationVisited(loc) {
    if (!loc) return false;
    if (loc.id === 'pallet_town') return true;
    const raw = this.state?.visitedLandmarks;
    const visited = raw instanceof Set ? raw : new Set(Array.isArray(raw) ? raw : []);
    const keys = [loc.id, loc.name, ...(loc.aliases || [])];
    if (keys.some((k) => k && visited.has(k))) return true;
    if (loc.badgeId && this._hasBadge(loc.badgeId)) return true;
    if (loc.gymLeaderId && this._isTrainerDefeated(loc.gymLeaderId)) return true;
    if (loc.id === 'indigo_plateau' && this.state?.hallOfFame) return true;
    return false;
  }

  _getFlyStatus(loc) {
    if (!loc || !loc.canFly) {
      return {
        allowed: false,
        reason: 'Fly fast-travel lands at Pallet Town, Copolla Cities & Indigo Plateau.',
      };
    }

    const hasHmFly = this._hasKeyItem('hm02_fly');
    const reqBadgeId = HM_REQUIREMENTS.hm02_fly || 'thunder_badge';
    const badgeName = BADGES[reqBadgeId]?.name || 'Thunder Badge';
    const hasFlyBadge = this._hasBadge(reqBadgeId);

    if (!hasHmFly && !hasFlyBadge) {
      return {
        allowed: false,
        reason: `Requires HM02 Fly (Route 16) & ${badgeName} to fast-travel.`,
      };
    }
    if (!hasHmFly) {
      return {
        allowed: false,
        reason: 'Requires HM02 Fly (Route 16 Secret House) to fast-travel.',
      };
    }
    if (!hasFlyBadge) {
      return {
        allowed: false,
        reason: `Requires ${badgeName} (Vermilion Gym) to use HM02 Fly.`,
      };
    }

    if (!this._isLocationVisited(loc)) {
      return {
        allowed: false,
        reason: `Visit ${loc.name} on foot first to unlock Fly.`,
      };
    }

    return {
      allowed: true,
      reason: `Fast Travel unlocked for ${loc.name}`,
    };
  }

  _canFlyTo(loc) {
    return this._getFlyStatus(loc).allowed;
  }

  _buildFallbackMapRectsSvg() {
    return POKERED_MAP_RECTS.map((r) => {
      const x = ((r.tx / POKERED_W) * 100).toFixed(2);
      const y = ((r.tz / POKERED_H) * 100).toFixed(2);
      const w = ((r.w / POKERED_W) * 100).toFixed(2);
      const h = ((r.h / POKERED_H) * 100).toFixed(2);
      const isTown = TOWN_RECT_IDS.has(r.id);
      const isSea = SEA_ROUTE_IDS.has(r.id);
      const fill = isSea
        ? '#0ea5e9'
        : r.tileset === 'PLATEAU'
          ? '#64748b'
          : isTown
            ? '#e6d29e'
            : '#4ea952';
      const stroke = isTown ? '#14532d' : 'rgba(20, 83, 45, 0.55)';
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${isTown ? '0.45' : '0.25'}" />`;
    }).join('');
  }

  _buildSvgMapHtml() {
    const mapDataUrl = getBaseMapDataUrl();
    const baseLayerHtml = mapDataUrl
      ? `<image href="${mapDataUrl}" x="0" y="0" width="100" height="100" preserveAspectRatio="none" style="image-rendering: pixelated; image-rendering: crisp-edges;" />`
      : `<rect x="0" y="0" width="100" height="100" fill="#0b3c61" />${this._buildFallbackMapRectsSvg()}`;

    return `
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="townmap-svg" aria-hidden="true">
        ${baseLayerHtml}

        <!-- Coordinate grid -->
        <g stroke="rgba(255,255,255,0.08)" stroke-width="0.3">
          <line x1="25" y1="0" x2="25" y2="100" />
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="75" y1="0" x2="75" y2="100" />
          <line x1="0" y1="25" x2="100" y2="25" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="75" x2="100" y2="75" />
        </g>
      </svg>
    `;
  }

  _buildCompassRoseHtml() {
    return `
      <div class="townmap-compass-rose" aria-hidden="true" title="Joe-Versal Compass Rose">
        <svg viewBox="0 0 80 80" width="68" height="68" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="joeCompassGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fef08a" />
              <stop offset="50%" stop-color="#f59e0b" />
              <stop offset="100%" stop-color="#b45309" />
            </linearGradient>
            <radialGradient id="joeCompassDisc" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stop-color="rgba(15,23,42,0.88)" />
              <stop offset="100%" stop-color="rgba(2,6,23,0.94)" />
            </radialGradient>
          </defs>
          <circle cx="40" cy="40" r="36" fill="url(#joeCompassDisc)" stroke="url(#joeCompassGold)" stroke-width="2" />
          <circle cx="40" cy="40" r="30" fill="none" stroke="rgba(250,204,21,0.35)" stroke-width="1" stroke-dasharray="2 2" />
          <!-- Intercardinal points -->
          <polygon points="40,40 53,27 44,40" fill="#a16207" />
          <polygon points="40,40 53,27 40,36" fill="#ca8a04" />
          <polygon points="40,40 53,53 40,44" fill="#a16207" />
          <polygon points="40,40 53,53 44,40" fill="#ca8a04" />
          <polygon points="40,40 27,53 36,40" fill="#a16207" />
          <polygon points="40,40 27,53 40,44" fill="#ca8a04" />
          <polygon points="40,40 27,27 40,36" fill="#a16207" />
          <polygon points="40,40 27,27 36,40" fill="#ca8a04" />
          <!-- Cardinal points -->
          <polygon points="40,12 45,35 40,40" fill="#facc15" />
          <polygon points="40,12 35,35 40,40" fill="#fef08a" />
          <polygon points="68,40 45,45 40,40" fill="#b45309" />
          <polygon points="68,40 45,35 40,40" fill="#f59e0b" />
          <polygon points="40,68 35,45 40,40" fill="#b45309" />
          <polygon points="40,68 45,45 40,40" fill="#f59e0b" />
          <polygon points="12,40 35,35 40,40" fill="#b45309" />
          <polygon points="12,40 35,45 40,40" fill="#f59e0b" />
          <!-- Cardinal letters -->
          <text x="40" y="10" text-anchor="middle" font-size="8" font-weight="900" fill="#fef08a" font-family="serif">N</text>
          <text x="73" y="42.5" text-anchor="middle" font-size="7" font-weight="800" fill="#fde68a" font-family="serif">E</text>
          <text x="40" y="76" text-anchor="middle" font-size="7" font-weight="800" fill="#fde68a" font-family="serif">S</text>
          <text x="7" y="42.5" text-anchor="middle" font-size="7" font-weight="800" fill="#fde68a" font-family="serif">W</text>
          <!-- Gold center J medallion -->
          <circle cx="40" cy="40" r="11" fill="#0f172a" stroke="url(#joeCompassGold)" stroke-width="2" />
          <text x="40" y="44.5" text-anchor="middle" font-size="13" font-weight="900" fill="#facc15" font-family="Georgia, serif">J</text>
        </svg>
      </div>
    `;
  }

  render() {
    if (!this.isOpen || !this.state) return;
    const loc = MAP_LOCATIONS.find((l) => l.id === this.selectedId) || MAP_LOCATIONS[0];

    const fallbackLoc = MAP_LOCATIONS[0];
    const px =
      this.minimapState?.player?.x ??
      this.state?.playerPos?.x ??
      fallbackLoc?.flyX ??
      fallbackLoc?.x ??
      -153.3;
    const pz =
      this.minimapState?.player?.z ??
      this.state?.playerPos?.z ??
      fallbackLoc?.flyZ ??
      fallbackLoc?.z ??
      88.9;
    const playerPct = this._toPercent(px, pz);

    const caughtSet =
      this.state.joedexCaught instanceof Set
        ? this.state.joedexCaught
        : new Set(this.state.joedexCaught || []);
    const seenSet =
      this.state.joedexSeen instanceof Set
        ? this.state.joedexSeen
        : new Set(this.state.joedexSeen || []);

    const nodesHtml = MAP_LOCATIONS.map((item) => {
      const pos = this._toPercent(item.x, item.z);
      const selected = item.id === loc.id;
      const cityCls = item.canFly ? 'city-node' : '';
      return `
        <button
          type="button"
          class="townmap-node ${cityCls} ${selected ? 'selected' : ''}"
          data-map-loc="${item.id}"
          title="${item.name}"
          style="left:${pos.left}%;top:${pos.top}%;background:${item.color}"
        >${item.icon}</button>
      `;
    }).join('');

    const EXTRA_TYPE_COLORS = {
      Bug: { bg: '#84cc16', text: '#1a2e05' },
      Fighting: { bg: '#dc2626', text: '#ffffff' },
    };
    const wildHtml =
      loc.wildIds && loc.wildIds.length > 0
        ? loc.wildIds
            .map((spId) => {
              const sp = SPECIES[spId];
              if (!sp) return '';
              const primaryType = sp.type || sp.types?.[0] || 'Normal';
              const secondaryType =
                sp.type2 ?? (Array.isArray(sp.types) ? sp.types[1] : null);
              const typeList = [primaryType, secondaryType].filter(
                (t, i, arr) => Boolean(t) && arr.indexOf(t) === i
              );
              const typeLabel = typeList.join(' / ');
              const pillsHtml = typeList
                .map((t) => {
                  const tc = TYPE_COLORS[t] || EXTRA_TYPE_COLORS[t] || TYPE_COLORS.Normal;
                  return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
                })
                .join('');
              const caught = caughtSet.has(spId);
              const seen = seenSet.has(spId);
              const badge = caught ? '✓' : seen ? '👁️' : '•';
              return `
                <div class="townmap-wild-chip">
                  <div>
                    <strong>${badge} ${escapeHtml(caught || seen ? sp.name : '???')}</strong>
                    <div class="muted" style="font-size:11px">${escapeHtml(typeLabel)}</div>
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${pillsHtml}</div>
                </div>
              `;
            })
            .join('')
        : `<div class="muted">Safe town zone — no wild encounters here.</div>`;

    let leaderHtml = '';
    if (loc.gymLeaderId && TRAINERS[loc.gymLeaderId]) {
      const tr = TRAINERS[loc.gymLeaderId];
      const trName =
        typeof formatTrainerName === 'function'
          ? formatTrainerName(tr, this.state.rivalName)
          : (tr.name || 'Trainer').replace(/\{RIVAL\}/g, this.state.rivalName || 'EVIL JOE');
      const badge = loc.badgeId ? BADGES[loc.badgeId] : null;
      const defeated = this._isTrainerDefeated(tr.id);
      const badgeEarned = badge ? this._hasBadge(badge.id) : false;
      const cleared =
        loc.id === 'indigo_plateau'
          ? Boolean(this.state.hallOfFame || defeated)
          : defeated || badgeEarned;
      leaderHtml = `
        <div class="option-row" style="padding:10px 12px;background:rgba(250,204,21,0.08);border:1px solid rgba(250,204,21,0.3);border-radius:12px">
          <div>
            <strong>${escapeHtml(trName)}</strong>
            <div class="muted">${escapeHtml(badge ? `${badge.name}` : tr.title || 'Copollamon League')} • Reward ₽${(tr.rewardMoney || 0).toLocaleString()}</div>
          </div>
          <span class="type-pill" style="background:${cleared ? '#16a34a' : '#f59e0b'};color:#fff">
            ${cleared ? '🏅 Defeated' : '⚔️ Undefeated'}
          </span>
        </div>
      `;
    }

    const facilitiesHtml = loc.facilities?.length
      ? `<div><strong>Facilities:</strong> <span class="muted">${escapeHtml(loc.facilities.join(' • '))}</span></div>`
      : '';

    const flyStatus = this._getFlyStatus(loc);
    const flyHtml = flyStatus.allowed
      ? `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">${escapeHtml(flyStatus.reason)}</span>
          <button type="button" class="action-btn townmap-fly-btn" id="btn-townmap-fly">🦅 Fly Here (Enter)</button>
        </div>
      `
      : `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">${escapeHtml(flyStatus.reason)}</span>
          <button type="button" class="action-btn secondary" disabled>🔒 Locked</button>
        </div>
      `;

    this.el.innerHTML = `
      <div class="modal-card townmap-card" role="dialog" aria-modal="true" aria-label="KANTO JOE-VERSAL ATLAS">
        <div class="modal-header">
          <div>
            <h2>🗺️ KANTO JOE-VERSAL ATLAS</h2>
            <div class="muted">Click or use Arrow keys to inspect Copolla cities, routes &amp; dungeons. Enter to Fly • Esc to close.</div>
          </div>
          <button class="hud-btn close" id="btn-close-townmap">[ESC] CLOSE</button>
        </div>

        <div class="townmap-body">
          <div class="townmap-board">
            ${this._buildSvgMapHtml()}
            ${nodesHtml}
            <div class="townmap-player-pin" style="left:${playerPct.left}%;top:${playerPct.top}%">
              <div class="townmap-player-dot"></div>
              <div class="townmap-player-tag">YOU</div>
            </div>
            ${this._buildCompassRoseHtml()}
          </div>

          <div class="townmap-detail">
            <div class="starter-title-row">
              <h3>${loc.icon} ${loc.name}</h3>
              <span class="type-pill" style="background:${loc.color};color:#0f172a">${loc.biome}</span>
            </div>
            <p class="map-desc">${loc.desc}</p>
            ${facilitiesHtml}
            ${leaderHtml}
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <strong>Wild Copollamons</strong>
                ${loc.levelRange ? `<span class="muted">Lv. ${loc.levelRange[0]}–${loc.levelRange[1]}</span>` : ''}
              </div>
              <div class="townmap-wild-grid">${wildHtml}</div>
            </div>
            ${flyHtml}
            <div class="muted" style="font-size:11.5px;margin-top:4px">
              Player Coordinates: (${Math.round(px)}, ${Math.round(pz)}) • Arrows: Move • Enter: Fly • Esc: Close
            </div>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-townmap')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });

    this.el.querySelector('#btn-townmap-fly')?.addEventListener('click', () => {
      this._flyToLocation(loc);
    });

    this.el.querySelectorAll('[data-map-loc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect?.();
        this.selectedId = btn.dataset.mapLoc;
        this.render();
      });
    });
  }
}
