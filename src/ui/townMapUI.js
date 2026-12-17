import { SPECIES } from '../data/creatures.js';
import { TYPE_COLORS } from '../data/types.js';
import { BADGES, TRAINERS, formatTrainerName } from '../data/trainers.js';
import { KANTO_ENCOUNTER_ZONES, getEncounterZoneById } from '../data/kantoEncounters.js';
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

const MAP_LOCATIONS = [
  {
    id: 'pallet_town',
    name: 'Pallet Town',
    biome: 'Starting Town',
    x: -77,
    z: 49,
    flyX: -77,
    flyZ: 50,
    flyYaw: Math.PI,
    canFly: true,
    color: '#4ade80',
    icon: '🏘️',
    desc: 'Shades of your journey await! Home to your house, Rival’s house, and Prof. Joe’s Copollamon Lab.',
    facilities: ["Player's House", "Prof. Joe's Lab"],
    aliases: ['pallet_town', 'Pallet Town', 'village', 'copolla_village'],
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'route_1',
    name: 'Route 1',
    biome: 'Kanto Meadow',
    x: -77,
    z: 31,
    color: '#22c55e',
    icon: '🌿',
    desc: 'Quiet dirt path with one-way south ledges linking Pallet Town and Viridian City.',
    aliases: ['route_1', 'Route 1'],
    ...zoneWilds('route_1'),
  },
  {
    id: 'viridian_city',
    name: 'Viridian City',
    biome: 'Kanto City',
    x: -77,
    z: 7,
    flyX: -77,
    flyZ: 8,
    flyYaw: Math.PI,
    canFly: true,
    color: '#16a34a',
    icon: '🌲',
    desc: 'The Eternally Green Paradise. Its mysterious Viridian Gym unlocks only after you hold 7 Kanto Badges.',
    facilities: ['Viridian Joe-Center', 'Viridian Joe-Mart', 'Viridian Gym'],
    aliases: ['viridian_city', 'Viridian City', 'viridian_gym'],
    gymLeaderId: 'gym_viridian',
    badgeId: 'earth_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'viridian_forest',
    name: 'Viridian Forest',
    biome: 'Dense Forest',
    x: -77,
    z: -38,
    color: '#15803d',
    icon: '🪲',
    desc: 'Sun-dappled woodland north of Route 2, home to Bug-types and rare wild Pikajoe.',
    aliases: ['viridian_forest', 'Viridian Forest', 'route_2', 'Route 2'],
    ...zoneWilds('viridian_forest', 'route_2'),
  },
  {
    id: 'pewter_city',
    name: 'Pewter City',
    biome: 'Stone City',
    x: -77,
    z: -63,
    flyX: -77,
    flyZ: -62,
    flyYaw: Math.PI,
    canFly: true,
    color: '#a8a29e',
    icon: '🪨',
    desc: 'A quiet gray stone city nestled beneath Mt. Moon. Challenge Pewter Gym for the Boulder Badge!',
    facilities: ['Pewter Joe-Center', 'Pewter Gym'],
    aliases: ['pewter_city', 'Pewter City', 'pewter_gym'],
    gymLeaderId: 'gym_pewter',
    badgeId: 'boulder_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'mt_moon',
    name: 'Mt. Moon',
    biome: 'Mountain Cavern',
    x: -21,
    z: -77,
    color: '#78716c',
    icon: '⛰️',
    desc: 'Craggy subterranean cavern between Route 3 and Route 4, famous for Moon Stones and Clefairyjoe.',
    aliases: ['mt_moon', 'Mt. Moon', 'route_3', 'Route 3', 'route_4', 'Route 4'],
    ...zoneWilds('mt_moon'),
  },
  {
    id: 'cerulean_city',
    name: 'Cerulean City',
    biome: 'Coastal City',
    x: 35,
    z: -77,
    flyX: 35,
    flyZ: -75,
    flyYaw: Math.PI,
    canFly: true,
    color: '#38bdf8',
    icon: '💧',
    desc: 'A mysterious blue aura surrounds Cerulean City. Battle at Cerulean Gym for the Cascade Badge!',
    facilities: ['Cerulean Joe-Center', 'Cerulean Gym'],
    aliases: ['cerulean_city', 'Cerulean City', 'cerulean_gym'],
    gymLeaderId: 'gym_cerulean',
    badgeId: 'cascade_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'cerulean_cave',
    name: 'Cerulean Cave',
    biome: 'Mystic Grotto',
    x: 21,
    z: -93,
    color: '#9333ea',
    icon: '🔮',
    desc: 'High-level grotto northwest of Cerulean City where the legendary Lv.70 Mewtwojoe slumbers.',
    aliases: ['cerulean_cave', 'Cerulean Cave'],
    ...zoneWilds('cerulean_cave'),
  },
  {
    id: 'route_24',
    name: 'Route 24 · Nugget Bridge',
    biome: 'Northern Cape',
    x: 35,
    z: -96,
    color: '#2dd4bf',
    icon: '🌉',
    desc: 'Iconic northern bridge leading out to Route 25 and Bill’s Sea Cottage.',
    aliases: ['route_24', 'Route 24', 'Route 24 · Nugget Bridge', 'route_25', 'Route 25'],
    ...zoneWilds('route_24', 'route_25'),
  },
  {
    id: 'power_plant',
    name: 'Power Plant',
    biome: 'Electric Facility',
    x: 103,
    z: -49,
    color: '#facc15',
    icon: '⚡',
    desc: 'Abandoned eastern substation crackling with Electric Copollamons and Legendary Zapdosjoe.',
    aliases: ['power_plant', 'Power Plant'],
    ...zoneWilds('power_plant'),
  },
  {
    id: 'lavender_town',
    name: 'Lavender Town',
    biome: 'Misty Town',
    x: 91,
    z: -35,
    flyX: 91,
    flyZ: -35,
    flyYaw: Math.PI,
    canFly: true,
    color: '#c084fc',
    icon: '👻',
    desc: 'A solemn eastern town home to Pokémon Tower, where ghostly Gastlyjoe and Haunterjoe drift.',
    facilities: ['Pokémon Tower'],
    aliases: ['lavender_town', 'Lavender Town', 'lavender_tower', 'Lavender · Pokemon Tower'],
    ...zoneWilds('lavender_tower'),
  },
  {
    id: 'vermilion_city',
    name: 'Vermilion City',
    biome: 'Harbor Port',
    x: 35,
    z: 21,
    flyX: 35,
    flyZ: 23,
    flyYaw: Math.PI,
    canFly: true,
    color: '#eab308',
    icon: '⚓',
    desc: 'Southern port of exquisite sunsets. Challenge Vermilion Gym for the Thunder Badge!',
    facilities: ['Vermilion Joe-Center', 'Vermilion Gym'],
    aliases: ['vermilion_city', 'Vermilion City', 'vermilion_gym'],
    gymLeaderId: 'gym_vermilion',
    badgeId: 'thunder_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'saffron_city',
    name: 'Saffron City',
    biome: 'Central Metropolis',
    x: 35,
    z: -35,
    flyX: 35,
    flyZ: -33,
    flyYaw: Math.PI,
    canFly: true,
    color: '#ec4899',
    icon: '🏙️',
    desc: 'Shining heart of Kanto crossroads. Challenge Saffron’s Psychic Gym for the Marsh Badge!',
    facilities: ['Saffron Joe-Center', 'Saffron Gym'],
    aliases: ['saffron_city', 'Saffron City', 'saffron_gym'],
    gymLeaderId: 'gym_saffron',
    badgeId: 'marsh_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'celadon_city',
    name: 'Celadon City',
    biome: 'Garden Metropolis',
    x: -7,
    z: -35,
    flyX: -7,
    flyZ: -35,
    flyYaw: Math.PI,
    canFly: true,
    color: '#4ade80',
    icon: '🎰',
    desc: 'City of Rainbow Dreams! Visit the Celadon Game Corner, Joe-Mart, and earn the Rainbow Badge.',
    facilities: ['Celadon Joe-Mart', 'Celadon Game Corner', 'Celadon Gym'],
    aliases: ['celadon_city', 'Celadon City', 'celadon_gym', 'joe_corner'],
    gymLeaderId: 'gym_celadon',
    badgeId: 'rainbow_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'cycling_road',
    name: 'Route 16–18 · Cycling Road',
    biome: 'Elevated Highway',
    x: -42,
    z: 14,
    color: '#f97316',
    icon: '🚴',
    desc: 'Sweeping western causeway between Celadon and Fuchsia. Watch for a sleeping Snorlajoe near Route 16!',
    aliases: ['cycling_road', 'Cycling Road', 'Route 16-18 · Cycling Road'],
    ...zoneWilds('cycling_road'),
  },
  {
    id: 'fuchsia_city',
    name: 'Fuchsia City',
    biome: 'Southern City',
    x: 7,
    z: 77,
    flyX: 7,
    flyZ: 79,
    flyYaw: Math.PI,
    canFly: true,
    color: '#a855f7',
    icon: '🥷',
    desc: 'Historic southern city bordering the Safari Zone. Earn the Soul Badge at Fuchsia Gym!',
    facilities: ['Fuchsia Joe-Center', 'Fuchsia Gym', 'Safari Zone Gate'],
    aliases: ['fuchsia_city', 'Fuchsia City', 'fuchsia_gym'],
    gymLeaderId: 'gym_fuchsia',
    badgeId: 'soul_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'safari_zone',
    name: 'Safari Zone',
    biome: 'Wildlife Preserve',
    x: 7,
    z: 58,
    color: '#84cc16',
    icon: '🦒',
    desc: 'Rare preserve north of Fuchsia City teeming with Scytherjoe, Taurosjoe, Kangaskhanjoe, and Chanseyjoe.',
    aliases: ['safari_zone', 'Safari Zone'],
    ...zoneWilds('safari_zone'),
  },
  {
    id: 'seafoam_islands',
    name: 'Seafoam Islands',
    biome: 'Glacial Sea Route',
    x: -38,
    z: 105,
    color: '#67e8f9',
    icon: '❄️',
    desc: 'Twin icy islands along Sea Routes 19–21 where Legendary Articunojoe roosts.',
    aliases: ['seafoam_islands', 'Seafoam Islands', 'sea_routes_seafoam', 'Route 19-21 · Seafoam Islands'],
    ...zoneWilds('sea_routes_seafoam'),
  },
  {
    id: 'cinnabar_island',
    name: 'Cinnabar Island',
    biome: 'Volcanic Island',
    x: -77,
    z: 105,
    flyX: -77,
    flyZ: 106,
    flyYaw: Math.PI,
    canFly: true,
    color: '#ef4444',
    icon: '🌋',
    desc: 'Fiery southern isle reached by boardwalk from Fuchsia or Pallet Town. Earn the Volcano Badge!',
    facilities: ['Cinnabar Joe-Center', 'Cinnabar Gym'],
    aliases: ['cinnabar_island', 'Cinnabar Island', 'cinnabar_gym'],
    gymLeaderId: 'gym_cinnabar',
    badgeId: 'volcano_badge',
    wildIds: [],
    levelRange: null,
  },
  {
    id: 'victory_road',
    name: 'Route 22–23 · Victory Road',
    biome: 'Championship Trail',
    x: -105,
    z: -49,
    color: '#d97706',
    icon: '🔥',
    desc: 'Grueling western mountain pass leading to the Indigo Plateau. Home to Legendary Moltresjoe!',
    aliases: ['victory_road', 'Victory Road', 'Route 22-23 · Victory Road'],
    ...zoneWilds('victory_road'),
  },
  {
    id: 'indigo_plateau',
    name: 'Indigo Plateau',
    biome: 'Pokémon League',
    x: -105,
    z: -77,
    flyX: -105,
    flyZ: -76,
    flyYaw: Math.PI,
    canFly: true,
    color: '#f59e0b',
    icon: '👑',
    desc: 'Ultimate goal of all Kanto Trainers! Requires 8 Gym Badges to challenge the Elite Four and Champion.',
    facilities: ['Indigo Plateau League Hall'],
    aliases: ['indigo_plateau', 'Indigo Plateau', 'indigo_league'],
    gymLeaderId: 'champion_rival',
    wildIds: [],
    levelRange: null,
  },
];

function ensureTownMapStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-townmap-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-townmap-styles';
  style.textContent = `
    :where(.townmap-card) { width: min(920px, 96vw); }
    :where(.townmap-body) {
      display: grid; grid-template-columns: 410px 1fr; gap: 18px; align-items: start;
    }
    :where(.townmap-board) {
      position: relative; width: 100%; aspect-ratio: 1 / 1; border-radius: 18px; overflow: hidden;
      border: 2px solid rgba(255,255,255,0.2);
      background: linear-gradient(180deg, #1e3a5f 0%, #0f4c81 62%, #075985 100%);
      box-shadow: inset 0 0 42px rgba(0,0,0,0.48);
    }
    :where(.townmap-kanto-land) {
      position: absolute; left: 6%; top: 5%; width: 89%; height: 79%;
      border-radius: 24px 28px 34px 18px;
      background:
        radial-gradient(circle at 22% 52%, rgba(74, 222, 128, 0.34), transparent 28%),
        radial-gradient(circle at 60% 42%, rgba(34, 197, 94, 0.32), transparent 34%),
        linear-gradient(175deg, #275338 0%, #1c5e36 45%, #15803d 100%);
      box-shadow: 0 6px 20px rgba(0,0,0,0.35);
      clip-path: polygon(
        0% 0%, 100% 0%, 100% 80%, 72% 88%, 55% 94%, 44% 94%, 38% 82%, 34% 72%, 22% 72%, 14% 74%, 0% 62%
      );
    }
    :where(.townmap-kanto-mtns) {
      position: absolute; left: 5%; top: 4%; width: 90%; height: 24%;
      border-radius: 18px 18px 8px 8px;
      background: linear-gradient(180deg, rgba(120, 113, 108, 0.55) 0%, rgba(87, 83, 78, 0.16) 100%);
      border-bottom: 1px dashed rgba(255,255,255,0.12);
      pointer-events: none;
    }
    :where(.townmap-kanto-sea) {
      position: absolute; left: 0; bottom: 0; width: 100%; height: 28%;
      background: radial-gradient(circle at 28% 72%, rgba(56, 189, 248, 0.24), transparent 36%);
      pointer-events: none;
    }
    :where(.townmap-node) {
      position: absolute; transform: translate(-50%, -50%);
      display: flex; align-items: center; justify-content: center;
      width: 26px; height: 26px; border-radius: 50%;
      border: 2px solid #fff; background: #1e293b; color: #fff;
      font-size: 12px; cursor: pointer; z-index: 2;
      box-shadow: 0 3px 10px rgba(0,0,0,0.55);
      transition: transform 0.14s ease, box-shadow 0.14s ease;
    }
    :where(.townmap-node.city-node) {
      width: 30px; height: 30px; font-size: 14px; border-width: 2.5px;
    }
    :where(.townmap-node:hover), :where(.townmap-node.selected) {
      transform: translate(-50%, -50%) scale(1.22);
      border-color: #facc15;
      box-shadow: 0 0 0 4px rgba(250,204,21,0.34), 0 6px 16px rgba(0,0,0,0.65);
      z-index: 4;
    }
    :where(.townmap-player-pin) {
      position: absolute; transform: translate(-50%, -50%);
      z-index: 5; pointer-events: none;
      display: flex; flex-direction: column; align-items: center; gap: 2px;
    }
    :where(.townmap-player-dot) {
      width: 13px; height: 13px; border-radius: 50%;
      background: #facc15; border: 2px solid #0f172a;
      box-shadow: 0 0 0 5px rgba(250,204,21,0.38);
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
      display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 8px;
      max-height: 220px; overflow-y: auto; padding-right: 4px;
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
    @media (max-width: 780px) {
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
    this.selectedId = 'pallet_town';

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

  _toPercent(x, z) {
    const bounds = this.minimapState?.worldBounds || { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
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
    return keys.some((k) => k && visited.has(k));
  }

  _canFlyTo(loc) {
    if (!loc) return false;
    if (loc.id === 'pallet_town') return true;
    if (!loc.canFly) return false;
    if (this._isLocationVisited(loc)) return true;
    if (loc.badgeId && this._hasBadge(loc.badgeId)) return true;
    if (loc.gymLeaderId && this._isTrainerDefeated(loc.gymLeaderId)) return true;
    return false;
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
      const cleared = loc.id === 'indigo_plateau' ? Boolean(this.state.hallOfFame || defeated) : defeated || badgeEarned;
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

    const canFly = this._canFlyTo(loc);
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
            loc.canFly
              ? `Visit ${loc.name} on foot to unlock Fly fast-travel.`
              : 'Fly fast-travel lands at Pallet Town, Kanto Cities & Indigo Plateau.'
          }</span>
          <button type="button" class="action-btn secondary" disabled>🔒 Locked</button>
        </div>
      `;

    // Helper to convert world coords [-120..120] to SVG viewBox [0..100]
    const vx = (wx) => (7 + ((wx + 120) / 240) * 86).toFixed(1);
    const vz = (wz) => (7 + ((wz + 120) / 240) * 86).toFixed(1);

    this.el.innerHTML = `
      <div class="modal-card townmap-card" role="dialog" aria-label="Kanto Region Town Map">
        <div class="modal-header">
          <div>
            <h2>🗺️ Kanto Region Town Map</h2>
            <div class="muted">Click any city, route, or dungeon to inspect wild Copollamons, Gyms, and Fly targets.</div>
          </div>
          <button class="hud-btn close" id="btn-close-townmap">✕ Close (Esc)</button>
        </div>

        <div class="townmap-body">
          <div class="townmap-board">
            <div class="townmap-kanto-land"></div>
            <div class="townmap-kanto-mtns"></div>
            <div class="townmap-kanto-sea"></div>
            <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.78">
              <!-- Main Kanto Land Routes -->
              <path d="M ${vx(-77)} ${vz(49)} L ${vx(-77)} ${vz(-63)} L ${vx(35)} ${vz(-77)} L ${vx(77)} ${vz(-77)} L ${vx(91)} ${vz(-56)} L ${vx(91)} ${vz(-35)} L ${vx(-7)} ${vz(-35)}"
                    stroke="#e7d3a3" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- Cerulean Cape & Cave -->
              <path d="M ${vx(35)} ${vz(-77)} L ${vx(35)} ${vz(-96)} L ${vx(56)} ${vz(-102)} M ${vx(35)} ${vz(-77)} L ${vx(21)} ${vz(-93)}"
                    stroke="#e7d3a3" stroke-width="1.8" fill="none" stroke-linecap="round"/>
              <!-- North-South Central Corridor & Power Plant -->
              <path d="M ${vx(35)} ${vz(-77)} L ${vx(35)} ${vz(21)} L ${vx(63)} ${vz(21)} M ${vx(91)} ${vz(-56)} L ${vx(103)} ${vz(-49)}"
                    stroke="#e7d3a3" stroke-width="1.9" fill="none" stroke-linecap="round"/>
              <!-- Cycling Road & Silence Bridge -->
              <path d="M ${vx(-7)} ${vz(-35)} L ${vx(-35)} ${vz(-35)} L ${vx(-42)} ${vz(14)} L ${vx(-21)} ${vz(77)} L ${vx(7)} ${vz(77)} L ${vx(77)} ${vz(56)} L ${vx(91)} ${vz(21)} L ${vx(91)} ${vz(-35)}"
                    stroke="#e7d3a3" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- Safari Zone Spur -->
              <path d="M ${vx(7)} ${vz(77)} L ${vx(7)} ${vz(58)}"
                    stroke="#e7d3a3" stroke-width="1.9" fill="none" stroke-linecap="round"/>
              <!-- Victory Road -> Indigo Plateau -->
              <path d="M ${vx(-77)} ${vz(7)} L ${vx(-105)} ${vz(7)} L ${vx(-105)} ${vz(-77)}"
                    stroke="#f59e0b" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- Sea Routes 19-21 (Boardwalks / Seafoam / Cinnabar) -->
              <path d="M ${vx(7)} ${vz(77)} L ${vx(7)} ${vz(95)} L ${vx(-38)} ${vz(105)} L ${vx(-77)} ${vz(105)} L ${vx(-77)} ${vz(49)}"
                    stroke="#7dd3fc" stroke-width="2.0" stroke-dasharray="2.5 1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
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
                <strong>Wild Copollamons</strong>
                ${loc.levelRange ? `<span class="muted">Lv. ${loc.levelRange[0]}–${loc.levelRange[1]}</span>` : ''}
              </div>
              <div class="townmap-wild-grid">${wildHtml}</div>
            </div>
            ${flyHtml}
            <div class="muted" style="font-size:11.5px;margin-top:4px">
              Player Coordinates: (${Math.round(px)}, ${Math.round(pz)}) • Click nodes on the Kanto map to explore.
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
