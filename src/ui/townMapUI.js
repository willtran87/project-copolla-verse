import { SPECIES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { BADGES, TRAINERS } from '../data/trainers.js';
import { audio } from '../engine/audio.js';

const MAP_LOCATIONS = [
  {
    id: 'copolla_village',
    name: 'Copolla Village',
    biome: 'Village Hub',
    x: 0,
    z: -9,
    flyX: 0,
    flyZ: -6,
    flyYaw: Math.PI,
    color: '#4ade80',
    icon: '🏘️',
    desc: 'A peaceful hometown featuring Prof. Joe’s Lab, the Joe-Center (Free Heal & PC Box), and Joe-Mart.',
    facilities: ["Prof. Joe's Lab", 'Joe-Center (Heal & PC)', 'Joe-Mart (Shop)'],
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'route1_glade',
    name: 'Route 1 · Sunlit Glade',
    biome: 'Verdant Meadow',
    x: -26,
    z: 10,
    color: '#22c55e',
    icon: '🌿',
    desc: 'Breezy starter meadow west of Copolla Village, home to wild Bulbajoe, Pikajoe, Pidgejoe, and Nidojoe.',
    wildIds: ['bulbajoe', 'voltajoe', 'aerojoe', 'nidojoe'],
    levelRange: [3, 5],
    trainerNames: ['Scout Joey'],
  },
  {
    id: 'route1_pond',
    name: 'Route 1 · Pondside Reeds',
    biome: 'Verdant Meadow',
    x: -44,
    z: 16,
    color: '#38bdf8',
    icon: '💧',
    desc: 'Sparkling western pond crossed by a wooden plank bridge, teeming with wild Squirtjoe, Bulbajoe, and Pikajoe.',
    wildIds: ['aquajoe', 'bulbajoe', 'voltajoe'],
    levelRange: [4, 7],
    trainerNames: ['Scout Joe-Bob'],
  },
  {
    id: 'verdant_gym',
    name: 'Verdant Gym',
    biome: 'Route 1 Gym',
    x: -58,
    z: -22,
    flyX: -53,
    flyZ: -22,
    flyYaw: Math.PI / 2,
    color: '#16a34a',
    icon: '🏅',
    desc: 'Botanical sanctuary guarded by Gym Leader Sprout Joe and his Venusjoe. Win to earn the Sprout Badge!',
    wildIds: ['bulbajoe', 'aerojoe', 'psyjoe', 'florajoe'],
    levelRange: [6, 9],
    gymLeaderId: 'gym_flora',
    badgeId: 'sprout_badge',
  },
  {
    id: 'route2_foothills',
    name: 'Route 2 · Ember Foothills',
    biome: 'Ember Badlands',
    x: 28,
    z: 8,
    color: '#f97316',
    icon: '🔥',
    desc: 'Sun-baked terracotta canyon east of Copolla Village where wild Charjoe, Geojoe, Magmarjoe, and Nidojoe roam.',
    wildIds: ['pyrojoe', 'bouldajoe', 'magmajoe', 'nidojoe'],
    levelRange: [5, 8],
    trainerNames: ['Hiker Joe'],
  },
  {
    id: 'route2_basin',
    name: 'Route 2 · Volcanic Basin',
    biome: 'Ember Badlands',
    x: 48,
    z: 16,
    color: '#ea580c',
    icon: '🌋',
    desc: 'Molten desert basin filled with volcanic cacti, Magmarjoe, and evolved Charizoe.',
    wildIds: ['magmajoe', 'bouldajoe', 'pyrojoe', 'blazojoe'],
    levelRange: [7, 10],
    trainerNames: ['Biker Joe'],
  },
  {
    id: 'ember_gym',
    name: 'Ember Volt Gym',
    biome: 'Route 2 Gym',
    x: 60,
    z: -20,
    flyX: 55,
    flyZ: -20,
    flyYaw: -Math.PI / 2,
    color: '#eab308',
    icon: '⚡',
    desc: 'High-voltage canyon arena led by Gym Leader Lt. Joe and his Raijoe. Win to earn the Thunder Badge!',
    wildIds: ['voltajoe', 'thundajoe', 'magmajoe', 'aerojoe'],
    levelRange: [8, 11],
    gymLeaderId: 'gym_sparks',
    badgeId: 'thunder_badge',
  },
  {
    id: 'route3_pass',
    name: 'Route 3 · Frost & Mystic Pass',
    biome: 'Frost & Mystic Pass',
    x: 0,
    z: -46,
    color: '#a855f7',
    icon: '❄️',
    desc: 'High-altitude alpine pass north of Rival Joe’s gate. Home to Laprajoe, Gengarjoe, Alakajoe, and Dragonjoe.',
    wildIds: ['frostajoe', 'aquajoe', 'hydrojoe', 'galejoe', 'spectrajoe', 'psyjoe', 'dracojoe', 'titanojoe'],
    levelRange: [10, 15],
    trainerNames: ['Rival Joe', 'Ace Trainer Joette', 'Ace Trainer Joseph'],
  },
  {
    id: 'apex_summit',
    name: 'Champion Apex Summit',
    biome: 'Apex Summit',
    x: 0,
    z: -82,
    flyX: 0,
    flyZ: -73,
    flyYaw: Math.PI,
    color: '#f59e0b',
    icon: '👑',
    desc: 'Requires 2 Badges. Face Champion Grand Joe for the Crown Badge, then challenge Legendary Lv.18 Mewtwojoe at the altar!',
    wildIds: ['omnijoe'],
    levelRange: [18, 18],
    gymLeaderId: 'champion_draco',
    badgeId: 'crown_badge',
  },
];

function ensureTownMapStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-townmap-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-townmap-styles';
  style.textContent = `
    :where(.townmap-card) { width: min(880px, 95vw); }
    :where(.townmap-body) {
      display: grid; grid-template-columns: 380px 1fr; gap: 18px; align-items: start;
    }
    :where(.townmap-board) {
      position: relative; width: 100%; aspect-ratio: 1 / 1; border-radius: 18px; overflow: hidden;
      border: 2px solid rgba(255,255,255,0.16);
      background:
        radial-gradient(circle at 50% 45%, rgba(101, 179, 89, 0.35), transparent 24%),
        linear-gradient(180deg, #4c1d95 0%, #3b82f6 28%, #1e3a2f 38%, #14532d 100%);
      box-shadow: inset 0 0 40px rgba(0,0,0,0.45);
    }
    :where(.townmap-biome-west) {
      position: absolute; left: 0; top: 34%; width: 42%; height: 66%;
      background: rgba(34, 197, 94, 0.28); border-right: 1px dashed rgba(255,255,255,0.12);
    }
    :where(.townmap-biome-east) {
      position: absolute; right: 0; top: 34%; width: 42%; height: 66%;
      background: rgba(234, 88, 12, 0.32); border-left: 1px dashed rgba(255,255,255,0.12);
    }
    :where(.townmap-biome-north) {
      position: absolute; left: 0; top: 0; width: 100%; height: 34%;
      background: linear-gradient(180deg, rgba(245,158,11,0.22), rgba(168,85,247,0.28));
      border-bottom: 1px dashed rgba(255,255,255,0.15);
    }
    :where(.townmap-node) {
      position: absolute; transform: translate(-50%, -50%);
      display: flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; border-radius: 50%;
      border: 2px solid #fff; background: #1e293b; color: #fff;
      font-size: 15px; cursor: pointer; z-index: 2;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      transition: transform 0.14s ease, box-shadow 0.14s ease;
    }
    :where(.townmap-node:hover), :where(.townmap-node.selected) {
      transform: translate(-50%, -50%) scale(1.18);
      border-color: #facc15;
      box-shadow: 0 0 0 4px rgba(250,204,21,0.32), 0 6px 16px rgba(0,0,0,0.6);
      z-index: 4;
    }
    :where(.townmap-player-pin) {
      position: absolute; transform: translate(-50%, -50%);
      z-index: 5; pointer-events: none;
      display: flex; flex-direction: column; align-items: center; gap: 2px;
    }
    :where(.townmap-player-dot) {
      width: 14px; height: 14px; border-radius: 50%;
      background: #facc15; border: 2px solid #0f172a;
      box-shadow: 0 0 0 5px rgba(250,204,21,0.35);
    }
    :where(.townmap-player-tag) {
      font-size: 9px; font-weight: 900; padding: 1px 5px; border-radius: 999px;
      background: #0f172a; color: #fef08a; border: 1px solid #facc15;
    }
    :where(.townmap-detail) {
      background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 12px;
    }
    :where(.townmap-wild-grid) {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 8px;
    }
    :where(.townmap-wild-chip) {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; padding: 7px 10px; font-size: 12.5px;
    }
    :where(.townmap-fly-row) {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      flex-wrap: wrap; padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.1);
    }
    :where(.townmap-fly-btn) {
      background: linear-gradient(135deg, #0ea5e9, #2563eb);
      box-shadow: 0 8px 20px rgba(14, 165, 233, 0.35);
    }
    @media (max-width: 760px) {
      :where(.townmap-body) { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

export class TownMapUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureTownMapStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden townmap-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.minimapState = null;
    this.selectedId = 'copolla_village';

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state, minimapState = null) {
    this.state = state || {};
    this.minimapState = minimapState || null;
    this.isOpen = true;

    const px = minimapState?.player?.x ?? state?.playerPos?.x ?? 0;
    const pz = minimapState?.player?.z ?? state?.playerPos?.z ?? -9;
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

  _toPercent(x, z) {
    const bounds = this.minimapState?.worldBounds || { minX: -95, maxX: 95, minZ: -95, maxZ: 95 };
    const pad = 7;
    const span = 100 - pad * 2;
    const left = pad + ((x - bounds.minX) / (bounds.maxX - bounds.minX)) * span;
    const top = pad + ((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * span;
    return {
      left: Math.max(5, Math.min(95, left)).toFixed(2),
      top: Math.max(5, Math.min(95, top)).toFixed(2),
    };
  }

  _hasBadge(id) {
    const badges = this.state?.badges;
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _isTrainerDefeated(id) {
    const def = this.state?.defeatedTrainers;
    if (def instanceof Set) return def.has(id);
    if (Array.isArray(def)) return def.includes(id);
    return false;
  }

  _isLocationVisited(loc) {
    if (!loc) return false;
    if (loc.id === 'copolla_village') return true;
    const raw = this.state?.visitedLandmarks;
    const visited = raw instanceof Set ? raw : new Set(Array.isArray(raw) ? raw : []);
    const aliases = {
      copolla_village: ['copolla_village', 'village'],
      verdant_gym: ['verdant_gym', 'gym1', 'gym_flora'],
      ember_gym: ['ember_gym', 'gym2', 'gym_sparks'],
      apex_summit: ['apex_summit', 'summit', 'champion_draco'],
    };
    const keys = aliases[loc.id] || [loc.id, loc.name];
    return keys.some((k) => visited.has(k));
  }

  _canFlyTo(loc) {
    if (!loc) return false;
    if (loc.id === 'copolla_village') return true;
    if (this._isLocationVisited(loc)) return true;
    const isGymOrSummit =
      loc.id === 'verdant_gym' ||
      loc.id === 'ember_gym' ||
      loc.id === 'apex_summit' ||
      Boolean(loc.gymLeaderId);
    if (isGymOrSummit) {
      if (this._hasBadge('sprout_badge')) return true;
      if (loc.badgeId && this._hasBadge(loc.badgeId)) return true;
      if (loc.gymLeaderId && this._isTrainerDefeated(loc.gymLeaderId)) return true;
    }
    return false;
  }

  render() {
    if (!this.isOpen || !this.state) return;
    const loc = MAP_LOCATIONS.find((l) => l.id === this.selectedId) || MAP_LOCATIONS[0];

    const px = this.minimapState?.player?.x ?? this.state?.playerPos?.x ?? 0;
    const pz = this.minimapState?.player?.z ?? this.state?.playerPos?.z ?? -2;
    const playerPct = this._toPercent(px, pz);

    const caughtSet = this.state.joedexCaught instanceof Set
      ? this.state.joedexCaught
      : new Set(this.state.joedexCaught || []);
    const seenSet = this.state.joedexSeen instanceof Set
      ? this.state.joedexSeen
      : new Set(this.state.joedexSeen || []);

    const nodesHtml = MAP_LOCATIONS.map((item) => {
      const pos = this._toPercent(item.x, item.z);
      const selected = item.id === loc.id;
      return `
        <button
          type="button"
          class="townmap-node ${selected ? 'selected' : ''}"
          data-map-loc="${item.id}"
          title="${item.name}"
          style="left:${pos.left}%;top:${pos.top}%;background:${item.color}"
        >${item.icon}</button>
      `;
    }).join('');

    const wildHtml = loc.wildIds.length > 0
      ? loc.wildIds
          .map((spId) => {
            const sp = SPECIES[spId];
            if (!sp) return '';
            const tc = TYPE_COLORS[sp.type] || TYPE_COLORS.Normal;
            const caught = caughtSet.has(spId);
            const seen = seenSet.has(spId);
            const badge = caught ? '✓' : seen ? '👁️' : '•';
            return `
              <div class="townmap-wild-chip">
                <div>
                  <strong>${badge} ${caught || seen ? sp.name : '???'}</strong>
                  <div class="muted" style="font-size:11px">${sp.type}</div>
                </div>
                <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${sp.type}</span>
              </div>
            `;
          })
          .join('')
      : `<div class="muted">Safe village zone — no wild encounters here.</div>`;

    let leaderHtml = '';
    if (loc.gymLeaderId && TRAINERS[loc.gymLeaderId]) {
      const tr = TRAINERS[loc.gymLeaderId];
      const badge = loc.badgeId ? BADGES[loc.badgeId] : null;
      const defeated = this._isTrainerDefeated(tr.id);
      const badgeEarned = badge ? this._hasBadge(badge.id) : false;
      leaderHtml = `
        <div class="option-row" style="padding:10px 12px;background:rgba(250,204,21,0.08);border:1px solid rgba(250,204,21,0.3);border-radius:12px">
          <div>
            <strong>${tr.name}</strong>
            <div class="muted">${badge ? `${badge.name}` : tr.title} • Reward ₽${tr.rewardMoney}</div>
          </div>
          <span class="type-pill" style="background:${defeated || badgeEarned ? '#16a34a' : '#f59e0b'};color:#fff">
            ${defeated || badgeEarned ? '🏅 Defeated' : '⚔️ Undefeated'}
          </span>
        </div>
      `;
    }

    const facilitiesHtml = loc.facilities?.length
      ? `<div><strong>Facilities:</strong> <span class="muted">${loc.facilities.join(' • ')}</span></div>`
      : '';

    const canFly = this._canFlyTo(loc);
    const isGymOrSummit =
      loc.id === 'verdant_gym' ||
      loc.id === 'ember_gym' ||
      loc.id === 'apex_summit' ||
      Boolean(loc.gymLeaderId);
    const flyHtml = canFly
      ? `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">Fast Travel unlocked for ${loc.name}</span>
          <button type="button" class="action-btn townmap-fly-btn" id="btn-townmap-fly">🦅 Fly Here</button>
        </div>
      `
      : `
        <div class="townmap-fly-row">
          <span class="muted" style="font-size:12px">${
            isGymOrSummit
              ? 'Visit this landmark or earn the Sprout Badge to unlock Fly.'
              : 'Explore this route on foot to unlock Fly fast-travel.'
          }</span>
          <button type="button" class="action-btn secondary" disabled>🔒 Locked</button>
        </div>
      `;

    this.el.innerHTML = `
      <div class="modal-card townmap-card" role="dialog" aria-label="Copolla Region Town Map">
        <div class="modal-header">
          <div>
            <h2>🗺️ Copolla Region Town Map</h2>
            <div class="muted">Click any landmark or route node to inspect wild Joe-creatures and Gym Leaders.</div>
          </div>
          <button class="hud-btn close" id="btn-close-townmap">✕ Close (Esc)</button>
        </div>

        <div class="townmap-body">
          <div class="townmap-board">
            <div class="townmap-biome-north"></div>
            <div class="townmap-biome-west"></div>
            <div class="townmap-biome-east"></div>
            <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.65">
              <path d="M50 53 L50 13 M50 50 L21 50 L19 40 M50 50 L78 50 L80 41" stroke="#e2d1a7" stroke-width="2.4" fill="none" stroke-linecap="round"/>
              <circle cx="31" cy="52" r="4.2" fill="#38bdf8" stroke="#e0f2fe" stroke-width="0.8"/>
            </svg>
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
            <p style="margin:0;font-size:13.5px;line-height:1.45;color:#cbd5e1">${loc.desc}</p>
            ${facilitiesHtml}
            ${leaderHtml}
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <strong>Wild Joe-Creatures</strong>
                ${loc.levelRange ? `<span class="muted">Lv. ${loc.levelRange[0]}–${loc.levelRange[1]}</span>` : ''}
              </div>
              <div class="townmap-wild-grid">${wildHtml}</div>
            </div>
            ${flyHtml}
            <div class="muted" style="font-size:11.5px;margin-top:4px">
              Player Coordinates: (${Math.round(px)}, ${Math.round(pz)}) • Click nodes on the map to explore routes.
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
      if (!this._canFlyTo(loc)) return;
      audio.playSelect?.();
      const targetLoc = {
        ...loc,
        x: loc.flyX ?? loc.x,
        z: loc.flyZ ?? loc.z,
        yaw: loc.flyYaw ?? Math.PI,
      };
      this.close();
      this.handlers.onFlyTo?.(targetLoc);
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
