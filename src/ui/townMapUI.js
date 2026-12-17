import { SPECIES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { BADGES, TRAINERS, formatTrainerName } from '../data/trainers.js';
import { KANTO_ENCOUNTER_ZONES, getEncounterZoneById } from '../data/kantoEncounters.js';
import {
  WORLD_BOUNDS,
  HM_REQUIREMENTS,
  KANTO_TOWN_MAP_LOCATIONS,
  KANTO_MAINLAND_POLY,
  KANTO_ISLANDS,
  KANTO_ROADS,
  KANTO_BRIDGES,
  KANTO_SEA_ROUTES,
} from '../data/kantoMapData.js';
import { audio } from '../engine/audio.js';

const ZONE_BY_ID = new Map((KANTO_ENCOUNTER_ZONES || []).map((z) => [z.id, z]));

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

export class TownMapUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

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

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;

      if (e.code === 'Escape' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        audio.playSelect?.();
        this.close();
        return;
      }

      if (e.code === 'Enter' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        const loc = MAP_LOCATIONS.find((l) => l.id === this.selectedId);
        if (loc && this._canFlyTo(loc)) {
          this._flyToLocation(loc);
        }
        return;
      }

      const dirMap = {
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
      };
      const dir = dirMap[e.code] || dirMap[e.key];
      if (dir) {
        e.preventDefault();
        e.stopPropagation();
        this._navigateDirection(dir[0], dir[1]);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown, true);
    }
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

    const px = minimapState?.player?.x ?? state?.playerPos?.x ?? -77;
    const pz = minimapState?.player?.z ?? state?.playerPos?.z ?? 50;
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
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _getBounds() {
    return this.minimapState?.worldBounds || WORLD_BOUNDS;
  }

  _toPercent(x, z) {
    const bounds = this._getBounds();
    const pad = 7;
    const span = 100 - pad * 2;
    const dx = bounds.maxX - bounds.minX || 240;
    const dz = bounds.maxZ - bounds.minZ || 240;
    const left = pad + ((x - bounds.minX) / dx) * span;
    const top = pad + ((z - bounds.minZ) / dz) * span;
    return {
      left: Math.max(4, Math.min(96, left)).toFixed(2),
      top: Math.max(4, Math.min(96, top)).toFixed(2),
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
        reason: 'Fly fast-travel lands at Pallet Town, Kanto Cities & Indigo Plateau.',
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

  _buildSvgMapHtml() {
    const bounds = this._getBounds();
    const pad = 7;
    const span = 100 - pad * 2;
    const dx = bounds.maxX - bounds.minX || 240;
    const dz = bounds.maxZ - bounds.minZ || 240;
    const vx = (wx) => (pad + ((wx - bounds.minX) / dx) * span).toFixed(2);
    const vz = (wz) => (pad + ((wz - bounds.minZ) / dz) * span).toFixed(2);
    const vr = (rad) => ((rad / dx) * span).toFixed(2);

    const pointsToAttr = (pts) => pts.map(([x, z]) => `${vx(x)},${vz(z)}`).join(' ');
    const pathFromPoints = (pts) =>
      pts.map(([x, z], i) => `${i === 0 ? 'M' : 'L'} ${vx(x)} ${vz(z)}`).join(' ');

    const mainlandPointsAttr = pointsToAttr(KANTO_MAINLAND_POLY);

    const islandsHtml = KANTO_ISLANDS.map(
      (isl) => `
        <circle
          cx="${vx(isl.x)}"
          cy="${vz(isl.z)}"
          r="${vr(isl.radius)}"
          fill="${isl.color || '#489b4c'}"
          stroke="#e7d7a7"
          stroke-width="0.7"
        />
      `
    ).join('');

    const seaRoutesHtml = KANTO_SEA_ROUTES.filter((sr) => sr.points?.length >= 2)
      .map(
        (sr) => `
          <path
            d="${pathFromPoints(sr.points)}"
            stroke="#38bdf8"
            stroke-width="1.35"
            stroke-dasharray="2.1 1.5"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.92"
          />
        `
      )
      .join('');

    const roadsHtml = KANTO_ROADS.filter((road) => road.points?.length >= 2)
      .map((road) => {
        const w = Math.max(0.85, (road.width || 2) * 0.56).toFixed(2);
        return `
          <path
            d="${pathFromPoints(road.points)}"
            stroke="#e7d3a3"
            stroke-width="${w}"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.9"
          />
        `;
      })
      .join('');

    const bridgesHtml = KANTO_BRIDGES.filter((b) => b.points?.length >= 2)
      .map(
        (b) => `
          <path
            d="${pathFromPoints(b.points)}"
            stroke="#713f12"
            stroke-width="2.2"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="${pathFromPoints(b.points)}"
            stroke="#d97706"
            stroke-width="1.2"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        `
      )
      .join('');

    return `
      <svg viewBox="0 0 100 100" class="townmap-svg" aria-hidden="true">
        <defs>
          <linearGradient id="townmap-land-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3c8d45" />
            <stop offset="55%" stop-color="#489b4c" />
            <stop offset="100%" stop-color="#2f7a3d" />
          </linearGradient>
          <linearGradient id="townmap-mtn-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#64748b" />
            <stop offset="60%" stop-color="#78716c" stop-opacity="0.72" />
            <stop offset="100%" stop-color="#78716c" stop-opacity="0" />
          </linearGradient>
          <clipPath id="townmap-mainland-clip">
            <polygon points="${mainlandPointsAttr}" />
          </clipPath>
        </defs>

        <!-- Coordinate grid -->
        <g stroke="rgba(255,255,255,0.08)" stroke-width="0.35">
          <line x1="25" y1="0" x2="25" y2="100" />
          <line x1="50" y1="0" x2="50" y2="100" />
          <line x1="75" y1="0" x2="75" y2="100" />
          <line x1="0" y1="25" x2="100" y2="25" />
          <line x1="0" y1="50" x2="100" y2="50" />
          <line x1="0" y1="75" x2="100" y2="75" />
        </g>

        <!-- Kanto Mainland -->
        <polygon
          points="${mainlandPointsAttr}"
          fill="url(#townmap-land-grad)"
          stroke="#e7d7a7"
          stroke-width="0.9"
          stroke-linejoin="round"
        />

        <!-- Clipped Interior Biomes & River Channels -->
        <g clip-path="url(#townmap-mainland-clip)">
          <rect x="0" y="0" width="100" height="${vz(-68)}" fill="url(#townmap-mtn-grad)" />
          <rect x="0" y="0" width="${vx(-92)}" height="${vz(12)}" fill="rgba(100, 116, 139, 0.68)" />
          <circle cx="${vx(-77)}" cy="${vz(-38)}" r="${vr(14)}" fill="rgba(21, 128, 61, 0.62)" />
          <circle cx="${vx(7)}" cy="${vz(58)}" r="${vr(14)}" fill="rgba(34, 197, 94, 0.42)" />

          <!-- Cerulean River & Cerulean Cave moat -->
          <path d="M ${vx(33)} ${vz(-84)} L ${vx(21)} ${vz(-93)}" stroke="#0ea5e9" stroke-width="${vr(5.5)}" stroke-linecap="round" />
          <circle cx="${vx(21)}" cy="${vz(-93)}" r="${vr(11.5)}" fill="#0ea5e9" />

          <!-- Route 10 River & Power Plant channel -->
          <path d="M ${vx(93)} ${vz(-58)} L ${vx(105)} ${vz(-50)}" stroke="#0ea5e9" stroke-width="${vr(5.2)}" stroke-linecap="round" />
          <circle cx="${vx(105)}" cy="${vz(-50)}" r="${vr(10.5)}" fill="#0ea5e9" />
        </g>

        <!-- Kanto Islands -->
        ${islandsHtml}

        <!-- Surf Sea Routes -->
        ${seaRoutesHtml}

        <!-- Land Routes -->
        ${roadsHtml}

        <!-- Genuine Wooden Bridges -->
        ${bridgesHtml}
      </svg>
    `;
  }

  render() {
    if (!this.isOpen || !this.state) return;
    const loc = MAP_LOCATIONS.find((l) => l.id === this.selectedId) || MAP_LOCATIONS[0];

    const px = this.minimapState?.player?.x ?? this.state?.playerPos?.x ?? -77;
    const pz = this.minimapState?.player?.z ?? this.state?.playerPos?.z ?? 50;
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
                  return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
                })
                .join('');
              const caught = caughtSet.has(spId);
              const seen = seenSet.has(spId);
              const badge = caught ? '✓' : seen ? '👁️' : '•';
              return `
                <div class="townmap-wild-chip">
                  <div>
                    <strong>${badge} ${caught || seen ? sp.name : '???'}</strong>
                    <div class="muted" style="font-size:11px">${typeLabel}</div>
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
            <strong>${trName}</strong>
            <div class="muted">${badge ? `${badge.name}` : tr.title || 'Pokémon League'} • Reward ₽${(tr.rewardMoney || 0).toLocaleString()}</div>
          </div>
          <span class="type-pill" style="background:${cleared ? '#16a34a' : '#f59e0b'};color:#fff">
            ${cleared ? '🏅 Defeated' : '⚔️ Undefeated'}
          </span>
        </div>
      `;
    }

    const facilitiesHtml = loc.facilities?.length
      ? `<div><strong>Facilities:</strong> <span class="muted">${loc.facilities.join(' • ')}</span></div>`
      : '';

    const flyStatus = this._getFlyStatus(loc);
    const flyHtml = flyStatus.allowed
      ? `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">${flyStatus.reason}</span>
          <button type="button" class="action-btn townmap-fly-btn" id="btn-townmap-fly">🦅 Fly Here (Enter)</button>
        </div>
      `
      : `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">${flyStatus.reason}</span>
          <button type="button" class="action-btn secondary" disabled>🔒 Locked</button>
        </div>
      `;

    this.el.innerHTML = `
      <div class="modal-card townmap-card" role="dialog" aria-label="Kanto Region Town Map">
        <div class="modal-header">
          <div>
            <h2>🗺️ Kanto Region Town Map</h2>
            <div class="muted">Click or use Arrow keys to inspect Kanto cities, routes &amp; dungeons. Enter to Fly • Esc to close.</div>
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
