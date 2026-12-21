import { SPECIES_LIST } from '../data/creatures.js';
import { ALL_ITEM_MODELS } from '../data/items.js';
import { BADGE_LIST } from '../data/trainers.js';
import { PROP_MODELS } from '../data/propsCatalog.js';
import { BESPOKE_SIGNATURE_KEYS } from '../battle/bespokeVfx.js';
import { POKERED_MUSIC_DATA } from '../data/pokeredMusicData.js';
import { POKERED_MAP_RECTS, POKERED_W, POKERED_H } from '../data/pokeredWorldGrid.js';
import { POKERED_DUNGEON_ORDER } from '../data/pokeredDungeonData.js';
import { POKERED_INTERIOR_ORDER } from '../data/pokeredInteriorData.js';
import { POKERED_PARITY_ORDER } from '../data/pokeredParityData.js';
import { JUICE_DURATIONS } from '../engine/assetLoader.js';
import './devIndex.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world|animations))?(?:\/index\.html)?\/?$/i,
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

const INTERIOR_COUNT =
  POKERED_INTERIOR_ORDER.length + POKERED_DUNGEON_ORDER.length + POKERED_PARITY_ORDER.length;
const NPC_MODEL_COUNT = 57;
const ANIMATED_RIG_COUNT = NPC_MODEL_COUNT + SPECIES_LIST.length + 6;
const JUICE_COUNT = Object.keys(JUICE_DURATIONS).length;
const TRACK_COUNT = Object.keys(POKERED_MUSIC_DATA).length + 2;
const townCount = POKERED_MAP_RECTS.filter((m) => !m.id.startsWith('route_')).length;
const routeCount = POKERED_MAP_RECTS.length - townCount;

const DEV_TOOLS = [
  {
    route: '/dev/world',
    href: 'dev/world/',
    title: '3D World Section Viewer',
    count: `${POKERED_MAP_RECTS.length} sections`,
    desc: `Inspect the full 3D Copolla overworld (${POKERED_W}×${POKERED_H} tiles: ${townCount} towns & cities, ${routeCount} routes) with an interactive minimap, OrbitControls, door/ledge/gate overlays, and direct interior links.`,
    chips: [
      { label: 'Pallet Town', href: 'dev/world/?section=pallet_town' },
      { label: 'Viridian City', href: 'dev/world/?section=viridian_city' },
      { label: 'Cerulean City', href: 'dev/world/?section=cerulean_city' },
      { label: 'Saffron City', href: 'dev/world/?section=saffron_city' },
      { label: 'Lavender Town', href: 'dev/world/?section=lavender_town' },
      { label: 'Route 1', href: 'dev/world/?section=route_1' },
    ],
  },
  {
    route: '/dev/interior',
    href: 'dev/interior/',
    title: '3D Interior Inspector',
    count: `${INTERIOR_COUNT} interiors`,
    desc: 'Browse every building, gym, cave, forest, tunnel, and Indigo League room in 3D with free orbit camera, indoor/bright lighting presets, collider/warp/spawn overlays, and room-to-room warp links.',
    chips: [
      { label: "Prof. Joe's Lab", href: 'dev/interior/?room=prof_lab' },
      { label: 'Viridian Forest', href: 'dev/interior/?room=viridian_forest' },
      { label: 'Mt. Moon', href: 'dev/interior/?room=mt_moon' },
      { label: 'Pewter Gym', href: 'dev/interior/?room=pewter_gym' },
      { label: 'S.S. Anne', href: 'dev/interior/?room=ss_anne' },
      { label: 'Indigo League', href: 'dev/interior/?room=indigo_league' },
    ],
  },
  {
    route: '/dev/copollamon',
    href: 'dev/copollamon/',
    title: '3D Copollamon Viewer',
    count: `${SPECIES_LIST.length} species`,
    desc: 'Inspect all 3D Copollamon creature GLBs with OrbitControls, animation clips, PBR material/texture/bone stats, wireframe & bounding-box helpers, and target vs. raw model height readouts.',
    chips: [
      { label: '#001 Bulbajoe', href: 'dev/copollamon/?species=bulbajoe' },
      { label: '#006 Charijoe', href: 'dev/copollamon/?species=blazojoe' },
      { label: '#025 Pikajoe', href: 'dev/copollamon/?species=voltajoe' },
      { label: '#150 Mewtwojoe', href: 'dev/copollamon/?species=omnijoe' },
    ],
  },
  {
    route: '/dev/npcs',
    href: 'dev/npcs/',
    title: '3D NPC & Character Viewer',
    count: `${NPC_MODEL_COUNT} character models`,
    desc: 'Inspect the player trainer and all NPC/Gym Leader/Rival GLB rigs with Idle & Walk animation playback, skeleton/material telemetry, lighting presets, and in-game character role mappings.',
    chips: [
      { label: 'Player Trainer', href: 'dev/npcs/?npc=trainer' },
      { label: 'Prof. Joe', href: 'dev/npcs/?npc=prof_copolla' },
      { label: 'Evil Joe (Rival)', href: 'dev/npcs/?npc=rival' },
      { label: 'Nurse Joe', href: 'dev/npcs/?npc=nurse_joe' },
      { label: 'Brock Joe', href: 'dev/npcs/?npc=brock_joe' },
      { label: 'Misty Joe', href: 'dev/npcs/?npc=misty_joe' },
      { label: 'Giovanni Joe', href: 'dev/npcs/?npc=giovanni_joe' },
      { label: 'Lance Joe', href: 'dev/npcs/?npc=lance_joe' },
      { label: 'Team Rocket', href: 'dev/npcs/?npc=rocket_grunt' },
      { label: 'Sailor Joe', href: 'dev/npcs/?npc=sailor_joe' },
      { label: 'Silph President', href: 'dev/npcs/?npc=silph_president' },
      { label: 'Copycat Joe', href: 'dev/npcs/?npc=copycat_joe' },
    ],
  },
  {
    route: '/dev/animations',
    href: 'dev/animations/',
    title: '3D Animation Studio',
    count: `${ANIMATED_RIG_COUNT} rigs · ${JUICE_COUNT} juice motions`,
    desc: `Scrub and inspect every skeletal clip, frame-by-frame timeline, skeleton overlay, procedural battle juice motion, and Joe’s mounted Miracle Cycle, Fishing Rod (cast → wait → bite), and Surfboard rigs across all ${ANIMATED_RIG_COUNT} animated GLBs.`,
    chips: [
      { label: 'Joe — Bike Riding', href: 'dev/animations/?preset=joe_bike' },
      { label: 'Joe — Fishing (Super Rod)', href: 'dev/animations/?preset=joe_fish' },
      { label: 'Joe — Surfboard', href: 'dev/animations/?preset=joe_surf' },
      { label: 'Joe — Throw', href: 'dev/animations/?preset=joe_throw' },
      { label: 'Charijoe Battle Juice', href: 'dev/animations/?category=Copollamon&id=blazojoe' },
      { label: 'Joeball Wobble', href: 'dev/animations/?category=Items&id=joeball&clip=Wobble' },
      { label: 'Brock Challenge', href: 'dev/animations/?category=NPCs&id=brock_joe&clip=Challenge' },
    ],
  },
  {
    route: '/dev/items',
    href: 'dev/items/',
    title: '3D Item Model Viewer',
    count: `${ALL_ITEM_MODELS.length} items + ${BADGE_LIST.length} badges`,
    desc: `Inspect all ${ALL_ITEM_MODELS.length} Joeball, Medicine, Vitamin, Battle Item, Stone, TM/HM, Treasure, and Key Item GLB props plus ${BADGE_LIST.length} Gym Badges and their 192×192 PNG icons with OrbitControls, animation clips, and mesh telemetry.`,
    chips: [
      { label: 'Joeball', href: 'dev/items/?item=joeball' },
      { label: 'Safari Joeball', href: 'dev/items/?item=safari_joeball' },
      { label: 'Master Joeball', href: 'dev/items/?item=master_joeball' },
      { label: 'Joe Doll', href: 'dev/items/?item=poke_doll' },
      { label: 'Fire Stone', href: 'dev/items/?item=fire_stone' },
      { label: 'TM38 Fire Blast', href: 'dev/items/?item=tm38_fire_blast' },
      { label: 'EXP.ALL', href: 'dev/items/?item=exp_all' },
      { label: 'Joe-Finder', href: 'dev/items/?item=joe_finder' },
      { label: 'Joedex', href: 'dev/items/?item=joedex' },
      { label: 'Boulder Badge', href: 'dev/items/?item=boulder_badge' },
    ],
  },
  {
    route: '/dev/props',
    href: 'dev/props/',
    title: '3D Props, Buildings & Vehicles',
    count: `${PROP_MODELS.length} props`,
    desc: `Inspect all ${PROP_MODELS.length} overworld buildings, S.S. Anne, Miracle Cycle Bicycle, HM Surf Mount, HM01/HM04 obstacles, interior kiosks (Healing Machine, PC, Slots, Retro Console/TV), and terrain foliage in 3D.`,
    chips: [
      { label: 'S.S. Anne', href: 'dev/props/?prop=ss_anne' },
      { label: 'Bicycle', href: 'dev/props/?prop=bike_mount' },
      { label: 'Silph Co. HQ', href: 'dev/props/?prop=silph_co_hq' },
      { label: 'Copollamon Tower', href: 'dev/props/?prop=copollamon_tower' },
      { label: 'Healing Machine', href: 'dev/props/?prop=healing_machine' },
      { label: 'Starter Table', href: 'dev/props/?prop=starter_table' },
    ],
  },
  {
    route: '/dev/badges',
    href: 'dev/badges/',
    title: 'Copolla Gym Badges & Case',
    count: `${BADGE_LIST.length} badges`,
    desc: 'Inspect all 8 sculpted metallic Copolla Gym Badges individually or arranged inside the velvet-lined Trophy Case alongside 192×192 PNG icons and Gym TM rewards.',
    chips: [
      { label: 'Boulder Badge', href: 'dev/badges/?badge=boulder_badge' },
      { label: 'Cascade Badge', href: 'dev/badges/?badge=cascade_badge' },
      { label: 'Thunder Badge', href: 'dev/badges/?badge=thunder_badge' },
      { label: 'Earth Badge', href: 'dev/badges/?badge=earth_badge' },
      { label: 'Trophy Case (All 8)', href: 'dev/badges/?mode=case' },
    ],
  },
  {
    route: '/dev/vfx',
    href: 'dev/vfx/',
    title: 'Battle Arenas & Move VFX Sandbox',
    count: `${BESPOKE_SIGNATURE_KEYS.size}+ VFX moves`,
    desc: 'Preview every bespoke 3D move VFX, choreography trajectory, and Capture/Send-Out/Faint effect across all 10 battle arena biomes with selectable 3D combatants.',
    chips: [
      { label: 'Flamethrower', href: 'dev/vfx/?move=flamethrower&biome=ember' },
      { label: 'Hydro Pump', href: 'dev/vfx/?move=hydropump&biome=water' },
      { label: 'Thunderbolt', href: 'dev/vfx/?move=thunderbolt&biome=gym' },
      { label: 'Hyper Beam', href: 'dev/vfx/?move=hyperbeam&biome=summit' },
      { label: 'Solar Beam', href: 'dev/vfx/?move=solarbeam&biome=forest' },
    ],
  },
  {
    route: '/dev/audio',
    href: 'dev/audio/',
    title: 'Chiptune Sound Test & Cries',
    count: `${TRACK_COUNT} tracks · ${SPECIES_LIST.length} cries`,
    desc: `Play all ${TRACK_COUNT} verbatim Gen-1 chiptune music tracks, trigger all ${SPECIES_LIST.length} synthesized Copollamon cries, and test every battle/capture/overworld SFX cue.`,
    chips: [
      { label: 'Title Theme', href: 'dev/audio/?tab=music&track=title' },
      { label: 'Pallet Town', href: 'dev/audio/?tab=music&track=pallet' },
      { label: 'Gym Battle', href: 'dev/audio/?tab=music&track=gymBattle' },
      { label: 'Species Cries', href: 'dev/audio/?tab=cries' },
      { label: 'SFX Soundboard', href: 'dev/audio/?tab=sfx' },
    ],
  },
  {
    route: '/dev/atlas',
    href: 'dev/atlas/',
    title: 'Dex Atlas & Reference Sheets',
    count: '18 sheets + Dex',
    desc: 'Compare all 151 rendered 3D creature previews side-by-side against Gen-1 reference sheets, scale lineups, and compiled full-dex atlas showcases.',
    chips: [
      { label: 'Interactive Dex', href: 'dev/atlas/' },
      { label: 'Scale Lineup', href: 'dev/atlas/?tab=sheets&sheet=scale_lineup' },
      { label: 'Atlas #001–#030', href: 'dev/atlas/?tab=sheets&sheet=atlas_001_030' },
    ],
  },
];

const LIVE_INSPECT_SHORTCUTS = [
  { label: 'Pallet Town', inspect: 'pallet_town' },
  { label: 'Route 1', inspect: 'route_1' },
  { label: 'Viridian City', inspect: 'viridian_city' },
  { label: 'Viridian Forest N', inspect: 'viridian_forest_n' },
  { label: 'Pewter City', inspect: 'pewter_city' },
  { label: 'Mt. Moon Exterior', inspect: 'mt_moon' },
  { label: 'Cerulean City', inspect: 'cerulean_city' },
  { label: 'Vermilion City', inspect: 'vermilion_city' },
  { label: 'Saffron City', inspect: 'saffron_city' },
  { label: 'Celadon City', inspect: 'celadon_city' },
  { label: 'Lavender Town', inspect: 'lavender_town' },
  { label: 'Fuchsia City', inspect: 'fuchsia_city' },
  { label: 'Cinnabar Island', inspect: 'cinnabar_island' },
  { label: "Prof. Joe's Lab", inspect: 'interior:prof_lab' },
  { label: 'Viridian Forest (Indoor)', inspect: 'interior:viridian_forest' },
  { label: 'Town Map Overlay', inspect: 'town_map' },
];

const rootEl = document.getElementById('dev-index-app');
if (rootEl) {
  rootEl.innerHTML = `
    <div class="dh-shell">
      <header class="dh-header">
        <div class="dh-brand">
          <h1 class="dh-title">Copollomon Dev Studio</h1>
          <span class="dh-dev-badge">DEV INDEX</span>
        </div>
        <div class="dh-header-actions">
          <a class="dh-back-link" href="${escapeHtml(appUrl(''))}">← Play Game</a>
        </div>
      </header>

      <main class="dh-main">
        <section class="dh-intro">
          <div>
            <h2 class="dh-card-title">Developer Routes &amp; Inspection Tools</h2>
            <p class="dh-subtitle">Standalone Three.js viewers and reference indices under <code>/dev/</code>.</p>
          </div>
          <div class="dh-meta-row">
            <span class="dh-stat-pill">${DEV_TOOLS.length} Dev Routes</span>
            <span class="dh-stat-pill">${POKERED_MAP_RECTS.length} World Sections</span>
            <span class="dh-stat-pill">${INTERIOR_COUNT} Interiors</span>
            <span class="dh-stat-pill">${SPECIES_LIST.length} Copollomon</span>
            <span class="dh-stat-pill">${NPC_MODEL_COUNT} NPCs</span>
            <span class="dh-stat-pill">${ALL_ITEM_MODELS.length} Items</span>
            <span class="dh-stat-pill">${PROP_MODELS.length} Props</span>
            <span class="dh-stat-pill">${BADGE_LIST.length} Badges</span>
            <span class="dh-stat-pill">${BESPOKE_SIGNATURE_KEYS.size}+ VFX</span>
            <span class="dh-stat-pill">${TRACK_COUNT} Tracks</span>
          </div>
        </section>

        <section class="dh-grid" aria-label="Developer tools">
          ${DEV_TOOLS.map(
            (tool) => `
              <article class="dh-card">
                <div class="dh-card-top">
                  <div>
                    <span class="dh-card-route">${escapeHtml(tool.route)}</span>
                    <h3 class="dh-card-title">${escapeHtml(tool.title)}</h3>
                  </div>
                  <span class="dh-card-count">${escapeHtml(tool.count)}</span>
                </div>
                <p class="dh-card-desc">${escapeHtml(tool.desc)}</p>
                <div class="dh-chips">
                  ${tool.chips
                    .map(
                      (c) =>
                        `<a class="dh-chip" href="${escapeHtml(appUrl(c.href))}">${escapeHtml(c.label)}</a>`
                    )
                    .join('')}
                </div>
                <div class="dh-card-footer">
                  <a class="dh-launch-btn" href="${escapeHtml(appUrl(tool.href))}">Open ${escapeHtml(tool.route)} →</a>
                </div>
              </article>
            `
          ).join('')}
        </section>

        <section class="dh-section" aria-label="Live game inspect presets">
          <div class="dh-section-head">
            <h3 class="dh-section-title">Live Game Inspect Presets</h3>
            <span class="dh-section-note">Opens the main game directly at <code>/?inspect=&lt;preset&gt;</code></span>
          </div>
          <div class="dh-inspect-grid">
            ${LIVE_INSPECT_SHORTCUTS.map(
              (item) => `
                <a class="dh-chip" href="${escapeHtml(appUrl(`?inspect=${encodeURIComponent(item.inspect)}`))}">
                  ${escapeHtml(item.label)} ↗
                </a>
              `
            ).join('')}
          </div>
        </section>
      </main>
    </div>
  `;
}
