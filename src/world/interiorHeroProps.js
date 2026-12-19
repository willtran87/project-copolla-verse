import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';

/**
 * Hero prop wiring shared by pokeredInteriorBuilder / pokeredParityBuilder / dungeonBuilder.
 *
 * Every purpose-built `public/models/props/*.glb` is placed through `placeGlbInstances`, which loads the
 * model ONCE and turns it into InstancedMesh layers (one per GLB sub-mesh) so repeated props
 * (56 Game Corner slot machines, gravestones, warp pads...) cost a handful of draw calls rather than
 * N skeleton clones. Models face +Z at yaw 0 (Blender -Y front), are grounded at y = 0 and centred in XZ.
 */

const P = (name) => `/models/props/${name}.glb`;
export const HERO_URLS = {
  towerGravestone: P('tower_gravestone'),
  powerGenerator: P('power_generator'),
  silphServerRack: P('silph_server_rack'),
  officeDesk: P('office_desk'),
  shipBunk: P('ship_bunk'),
  galleyStove: P('galley_stove'),
  cryoTank: P('cryo_tank'),
  museumAerodactyl: P('museum_aerodactyl'),
  museumKabutops: P('museum_kabutops'),
  museumShuttle: P('museum_shuttle'),
  museumMoonStone: P('museum_moon_stone'),
  vendingMachine: P('vending_machine'),
  displayBicycle: P('display_bicycle'),
  fossilReviver: P('fossil_reviver'),
  hofRecorder: P('hof_recorder'),
  gateBinoculars: P('gate_binoculars'),
  linkMachine: P('link_machine'),
  vermilionTruck: P('vermilion_truck'),
  slotMachine: P('slot_machine'),
  snesTv: P('snes_tv'),
  pcTerminal: P('pc_terminal'),
  healingMachine: P('healing_machine'),
  starterTable: P('starter_table'),
  mewtwoStatue: P('mewtwo_statue'),
  gymStatue: P('gym_statue'),
  warpPad: P('warp_pad'),
  cutBush: P('cut_bush'),
  itemOrb: P('item_orb'),
  tallGrass: P('tall_grass'),
};

const OVERWORLD_GRASS_OFFSETS = [
  [-0.31, -0.27, 0.0, 0.90],
  [0.29, -0.25, 0.28, 1.02],
  [-0.25, 0.29, 0.54, 0.98],
  [0.30, 0.25, 0.81, 0.88],
  [0.01, 0.02, 0.14, 1.08],
];

/**
 * Expands tile centers into the same 5-clump sculpted tall_grass.glb layout used in the overworld.
 */
export function buildOverworldStyleGrassPlacements(tileXforms, tileSize = 1.25) {
  if (!Array.isArray(tileXforms) || !tileXforms.length) return [];
  const k = tileSize / 1.6;
  const out = [];
  for (let i = 0; i < tileXforms.length; i++) {
    const t = tileXforms[i];
    const baseYaw = t.ry || 0;
    for (let ti = 0; ti < OVERWORLD_GRASS_OFFSETS.length; ti++) {
      const [ox, oz, rotOff, sBase] = OVERWORLD_GRASS_OFFSETS[ti];
      out.push({
        x: t.x + ox * k,
        y: -0.02,
        z: t.z + oz * k,
        yaw: baseYaw + rotOff * Math.PI * 2,
        s: sBase + ((i + ti) % 3) * 0.05,
      });
    }
  }
  return out;
}

const rect = (x0, y0, x1, y1) => {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]);
  return out;
};
const HALF_PI = Math.PI * 0.5;

/**
 * Per-room hero props. Coordinates are in tile units (fractional = between tiles; integer = tile centre).
 *  - at: [tx, ty]            single placement (yaw numeric)
 *  - tiles: [[tx, ty], ...]  one placement per tile, yaw = 'auto' (faces the open side) or numeric
 *  - allProp: true           every PROP tile in the room (supplied by the builder)
 *  - suppress: tiles whose procedural COUNTER/TABLE/SHELF/PROP geometry is NOT drawn (collision untouched)
 *  - h: target height (world units) -> uniform scale; scale: extra [sx, sy, sz] multiplier
 *  - y: lift (e.g. machine standing on a counter top); swap: key of a procedural group to hide once loaded
 *  - skipMat: RegExp of material names to drop (starter_table's baked balls -> real balls stay interactive)
 *  - collide: [hw, hd] extra AABB for props that stand on walkable floor
 */
export const GYM_STATUE_PAIRS = {
  pewter_gym: [[3, 9, 10], [6, 9, 10]],
  cerulean_gym: [[3, 10, 11], [6, 10, 11]],
  vermilion_gym: [[3, 13, 14], [6, 13, 14]],
  celadon_gym: [[3, 14, 15], [6, 14, 15]],
  fuchsia_gym: [[3, 14, 15], [6, 14, 15]],
  saffron_gym: [[9, 14, 15]],
  cinnabar_gym: [[17, 12, 13]],
  viridian_gym: [[15, 14, 15], [18, 14, 15]],
  fighting_dojo: [[3, 8, 9], [6, 8, 9]],
};

const gymStatueEntries = (roomId, h = 2.15) =>
  (GYM_STATUE_PAIRS[roomId] || []).map(([tx, y0, y1]) => ({
    url: HERO_URLS.gymStatue,
    h,
    at: [tx, (y0 + y1) * 0.5],
    yaw: 0,
    suppress: rect(tx, y0, tx, y1),
  }));

export const HERO_ROOM_PROPS = {
  // ---- Gyms & Fighting Dojo (1×2 entrance statue pairs) ------------------------------------------------
  pewter_gym: gymStatueEntries('pewter_gym'),
  cerulean_gym: gymStatueEntries('cerulean_gym'),
  vermilion_gym: gymStatueEntries('vermilion_gym'),
  celadon_gym: gymStatueEntries('celadon_gym'),
  fuchsia_gym: gymStatueEntries('fuchsia_gym'),
  saffron_gym: gymStatueEntries('saffron_gym'),
  cinnabar_gym: gymStatueEntries('cinnabar_gym'),
  viridian_gym: gymStatueEntries('viridian_gym'),
  fighting_dojo: gymStatueEntries('fighting_dojo'),
  // ---- Pewter Museum -------------------------------------------------------------------------------------
  pewter_museum: [
    { url: HERO_URLS.museumAerodactyl, h: 1.5, at: [2.5, 2.5], yaw: 0, suppress: rect(1, 2, 4, 3) },
    { url: HERO_URLS.museumKabutops, h: 2.1, at: [2.5, 5.5], yaw: 0, suppress: rect(1, 5, 4, 6) },
  ],
  pewter_museum_2f: [
    { url: HERO_URLS.museumShuttle, h: 1.8, at: [11, 1.5], yaw: 0, suppress: rect(10, 1, 12, 2) },
    { url: HERO_URLS.museumMoonStone, h: 2.1, at: [2.5, 4.5], yaw: 0, suppress: rect(2, 4, 3, 5) },
  ],
  // ---- Game Corner ---------------------------------------------------------------------------------------
  joe_corner: [{ url: HERO_URLS.slotMachine, h: 1.7, allProp: true, yaw: 'auto' }],
  // Note: joe_corner_prize_room PROP tiles at (2,1),(4,1),(6,1) are clerk booths behind the counter (no slot machines).
  // ---- Houses / Centers / Lab ---------------------------------------------------------------------------
  bedroom_2f: [
    { url: HERO_URLS.pcTerminal, h: 1.38, at: [0, 0.94], yaw: 0, suppress: [[0, 0], [0, 1]] },
    { url: HERO_URLS.snesTv, h: 1.25, at: [3, 4.5], yaw: 0, suppress: [[3, 4], [3, 5]] },
  ],
  copycats_house_2f: [
    { url: HERO_URLS.pcTerminal, h: 1.38, at: [0, 0.94], yaw: 0, suppress: [[0, 0], [0, 1]] },
    { url: HERO_URLS.snesTv, h: 1.25, at: [3, 4.5], yaw: 0, swap: 'tv' },
  ],
  joe_center: [
    { url: HERO_URLS.healingMachine, h: 1.15, at: [4, 2], y: 0.94, yaw: 0 },
    { url: HERO_URLS.pcTerminal, h: 1.4, tiles: [[13, 3]], yaw: 'auto' },
  ],
  indigo_lobby: [
    { url: HERO_URLS.healingMachine, h: 1.15, at: [9, 6], y: 0.94, yaw: 0 },
    { url: HERO_URLS.pcTerminal, h: 1.4, tiles: [[15, 7]], yaw: 'auto' },
  ],
  prof_lab: [
    {
      url: HERO_URLS.starterTable,
      h: 1.32,
      scale: [1.736, 0.8, 1.1],
      at: [7, 3],
      yaw: 0,
      suppress: rect(6, 3, 8, 3),
      skipMat: /gloss$/i,
    },
    { url: HERO_URLS.pcTerminal, h: 1.4, at: [4, 0.86], yaw: 0, suppress: [[4, 0]] },
  ],
  bills_cottage: [
    { url: HERO_URLS.cryoTank, h: 1.9, scale: [0.76, 1.0, 0.76], at: [1, 2], yaw: 0, suppress: [[1, 2]] },
    { url: HERO_URLS.cryoTank, h: 1.9, scale: [0.76, 1.0, 0.76], at: [6, 2], yaw: 0, suppress: [[6, 2]] },
    { url: HERO_URLS.pcTerminal, h: 1.4, at: [1, 4], yaw: 0, suppress: [[1, 4]] },
  ],
  celadon_dept_3f: [
    { url: HERO_URLS.snesTv, h: 0.78, y: 0.72, tiles: [[2, 4], [5, 4], [2, 6], [5, 6]], yaw: 0 },
  ],
  celadon_mansion_2f: [
    { url: HERO_URLS.pcTerminal, h: 1.32, tiles: [[0, 5], [1, 5]], yaw: 0 },
  ],
  celadon_mansion_3f: [
    { url: HERO_URLS.pcTerminal, h: 1.32, tiles: [[1, 3], [4, 3], [1, 6]], yaw: 0 },
  ],
  celadon_dept_roof: [{ url: HERO_URLS.vendingMachine, h: 1.75, tiles: [[10, 1], [11, 1], [12, 2]], yaw: 'auto' }],
  bike_shop: [
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [0.5, 2], yaw: HALF_PI, suppress: rect(0, 2, 1, 2) },
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [2.5, 1.5], yaw: HALF_PI, suppress: rect(2, 1, 3, 2) },
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [0, 4.5], yaw: 0, suppress: rect(0, 4, 0, 5) },
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [1, 4.5], yaw: 0, suppress: rect(1, 4, 1, 5) },
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [6, 6], yaw: HALF_PI, suppress: [[6, 6]] },
    { url: HERO_URLS.displayBicycle, h: 1.0, at: [7, 7], yaw: 0, suppress: [[7, 7]] },
  ],
  cinnabar_lab_fossil_room: [
    { url: HERO_URLS.fossilReviver, h: 1.95, at: [6.5, 0.5], yaw: 0, suppress: rect(6, 0, 7, 1) },
    { url: HERO_URLS.cryoTank, h: 1.72, scale: [0.72, 1.0, 0.72], at: [1, 4], yaw: 0, suppress: [[1, 4]] },
    { url: HERO_URLS.cryoTank, h: 1.72, scale: [0.72, 1.0, 0.72], at: [2, 4], yaw: 0, suppress: [[2, 4]] },
    { url: HERO_URLS.pcTerminal, h: 1.35, tiles: [[0, 4], [3, 4]], yaw: 0 },
  ],
  hall_of_fame: [{ url: HERO_URLS.hofRecorder, h: 1.7, at: [4.5, 0.85], yaw: 0, suppress: [[4, 1], [5, 1]] }],
  // ---- 2F Gatehouse observation decks (barrels point out of the window = -Z) -----------------------------
  route11_gate_2f: [{ url: HERO_URLS.gateBinoculars, h: 1.4, tiles: [[1, 2], [6, 2]], yaw: Math.PI }],
  route12_gate_2f: [{ url: HERO_URLS.gateBinoculars, h: 1.4, tiles: [[1, 2], [6, 2]], yaw: Math.PI }],
  route15_gate_2f: [{ url: HERO_URLS.gateBinoculars, h: 1.4, tiles: [[6, 2]], yaw: Math.PI }],
  route16_gate_2f: [{ url: HERO_URLS.gateBinoculars, h: 1.4, tiles: [[1, 2], [6, 2]], yaw: Math.PI }],
  route18_gate_2f: [{ url: HERO_URLS.gateBinoculars, h: 1.4, tiles: [[1, 2], [6, 2]], yaw: Math.PI }],
  // ---- Cable Club ---------------------------------------------------------------------------------------
  trade_center: [
    { url: HERO_URLS.linkMachine, h: 1.85, at: [4.5, 4], yaw: 0, suppress: [[4, 4], [5, 4]], swap: 'link_terminal' },
    { url: HERO_URLS.linkMachine, h: 1.7, at: [2.5, 0], yaw: 0, suppress: [[2, 0], [3, 0]] },
    { url: HERO_URLS.linkMachine, h: 1.7, at: [6.5, 0], yaw: 0, suppress: [[6, 0], [7, 0]] },
  ],
  colosseum: [{ url: HERO_URLS.linkMachine, h: 1.7, at: [4.5, 1], yaw: 0, collide: [1.1, 0.62] }],
  // ---- Vermilion harbour (hood points west along the pier) -----------------------------------------------
  vermilion_dock: [{ url: HERO_URLS.vermilionTruck, h: 1.0, at: [20.5, 0], yaw: -HALF_PI, swap: 'truck' }],
};

/**
 * Resolve the per-room layout. `propTiles` is the list of [tx, ty] PROP tiles (used by `allProp` entries).
 * Returns { entries, suppress:Set('tx,ty') } - builders skip drawing procedural geometry on suppressed tiles.
 */
export function getHeroLayout(roomId, propTiles = []) {
  const entries = (HERO_ROOM_PROPS[roomId] || []).map((e) => (e.allProp ? { ...e, tiles: propTiles } : e));
  const suppress = new Set();
  for (const e of entries) {
    for (const [x, y] of e.suppress || []) suppress.add(`${x},${y}`);
    // Per-tile entries replace what was drawn on exactly those tiles (unless they stand on a counter top)
    if (e.tiles && !e.y) for (const [x, y] of e.tiles) suppress.add(`${x},${y}`);
  }
  return { entries, suppress };
}

// Interiors have no environment map, so fully-metallic PBR props render pitch black. Clamp once per cached
// material (flat-shaded low-poly look: matte-satin metals, never mirror-black).
function tameHeroMaterials(mats) {
  for (const m of mats) {
    if (!m || m.userData?._heroTamed) continue;
    m.userData = m.userData || {};
    m.userData._heroTamed = true;
    if (typeof m.metalness === 'number') m.metalness = Math.min(m.metalness, 0.28);
    if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, 0.5);
    m.needsUpdate = true;
  }
}

/**
 * Load `url` once and add it to `parent` as InstancedMesh layers (one per GLB sub-mesh).
 * placements: [{ x, z, y?, yaw?, s? }] in `parent` local space. Safe: a missing model yields the loader's
 * stylised placeholder, and `hide` objects (procedural fallbacks) are only hidden once the model is attached.
 */
export function placeGlbInstances(
  interiors,
  room,
  parent,
  url,
  placements,
  { h = null, scale = null, hide = [], skipMat = null, fallbackColor = 0x94a3b8, castShadow = true, receiveShadow = true } = {}
) {
  if (!url || !placements?.length || typeof instantiateModel !== 'function') return null;
  let p;
  try {
    p = instantiateModel(url, { targetHeight: h, fallbackColor, castShadow, receiveShadow, proceduralMotion: false })
      .then((inst) => {
        if (!inst?.root) return null;
        if (interiors?.rooms && !interiors.rooms.has(room.id)) {
          inst.dispose?.();
          return null;
        }
        inst.root.updateMatrixWorld(true);
        const group = new THREE.Group();
        group.name = `Hero_${url.split('/').pop().replace('.glb', '')}`;
        const sc = scale || [1, 1, 1];
        const place = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const world = new THREE.Matrix4();
        inst.root.traverse((o) => {
          if (!o.isMesh || !o.geometry || o.isSkinnedMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          if (skipMat && mats.some((m) => m && skipMat.test(m.name || ''))) return;
          tameHeroMaterials(mats);
          const im = new THREE.InstancedMesh(o.geometry, o.material, placements.length);
          for (let i = 0; i < placements.length; i++) {
            const t = placements[i];
            pos.set(t.x, t.y || 0, t.z);
            e.set(0, t.yaw || 0, 0);
            q.setFromEuler(e);
            const us = t.s ?? 1;
            scl.set(sc[0] * us, sc[1] * us, sc[2] * us);
            place.compose(pos, q, scl);
            world.multiplyMatrices(place, o.matrixWorld);
            im.setMatrixAt(i, world);
          }
          im.instanceMatrix.needsUpdate = true;
          im.castShadow = castShadow;
          im.receiveShadow = receiveShadow;
          group.add(im);
        });
        parent.add(group);
        for (const m of hide) if (m) m.visible = false;
        if (!Array.isArray(room._propInstances)) room._propInstances = [];
        room._propInstances.push(inst); // keep the cached GLB resident while the room lives
        return group;
      })
      .catch(() => null);
  } catch {
    return null;
  }
  room._pendingModels?.push(p);
  return p;
}

/** Attach a single GLB under `parent` (non-instanced: keeps the clone's own hierarchy, e.g. for toggled groups). */
export function attachRoomGlb(interiors, room, parent, url, { h = 0.4, y = 0, yaw = 0, hide = [], fallbackColor = 0x94a3b8 } = {}) {
  if (!url || typeof instantiateModel !== 'function') return null;
  let p;
  try {
    p = instantiateModel(url, { targetHeight: h, fallbackColor, proceduralMotion: false })
      .then((inst) => {
        if (!inst?.root) return null;
        if (interiors?.rooms && !interiors.rooms.has(room.id)) {
          inst.dispose?.();
          return null;
        }
        inst.root.position.y = y;
        inst.root.rotation.y = yaw;
        parent.add(inst.root);
        for (const m of hide) if (m) m.visible = false;
        if (!Array.isArray(room._propInstances)) room._propInstances = [];
        room._propInstances.push(inst);
        return inst;
      })
      .catch(() => null);
  } catch {
    return null;
  }
  room._pendingModels?.push(p);
  return p;
}

/**
 * Place a room's hero layout. `toLocal(spec, tx, ty)` converts tile coords; `facingYaw(tx, ty)` resolves
 * 'auto' yaw; `swaps` maps `swap` keys to procedural objects hidden once the GLB is attached.
 */
export function placeHeroLayout(interiors, room, spec, toLocal, layout, { facingYaw = null, swaps = {} } = {}) {
  if (!layout?.entries?.length) return;
  for (const e of layout.entries) {
    const placements = [];
    if (e.tiles) {
      for (const [tx, ty] of e.tiles) {
        const l = toLocal(spec, tx, ty);
        const yaw = e.yaw === 'auto' ? (facingYaw ? facingYaw(tx, ty) : 0) : e.yaw || 0;
        placements.push({ x: l.x, z: l.z, y: e.y || 0, yaw });
      }
    } else if (e.at) {
      const l = toLocal(spec, e.at[0], e.at[1]);
      placements.push({ x: l.x, z: l.z, y: e.y || 0, yaw: typeof e.yaw === 'number' ? e.yaw : 0 });
      if (e.collide) {
        room.boxes.push({ x: l.x, z: l.z, hw: e.collide[0], hd: e.collide[1] });
      }
    }
    if (!placements.length) continue;
    const hide = e.swap && swaps[e.swap] ? [].concat(swaps[e.swap]) : [];
    placeGlbInstances(interiors, room, room.group, e.url, placements, {
      h: e.h,
      scale: e.scale || null,
      skipMat: e.skipMat || null,
      hide,
    });
  }
}
