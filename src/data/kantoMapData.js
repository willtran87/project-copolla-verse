// Canonical Kanto Region map data — aligned 1:1 with pret/pokered world grid
// (src/data/pokeredWorldGrid.js, 340 x 360 tiles, TILE_SIZE = 1.4, [-238..238, -252..252]).

import {
  WORLD_BOUNDS,
  TILE_CODES,
  TILE_SIZE,
  POKERED_MAP_RECTS,
  POKERED_WARPS,
  POKERED_LEDGES,
  POKERED_CUT_TREES,
  tileToWorld,
  worldToTile,
  getPokeredTile,
  canWalkPokeredTile,
  isWalkableTileCode,
} from './pokeredWorldGrid.js';

export { WORLD_BOUNDS };

export const HM_REQUIREMENTS = {
  hm01_cut: 'cascade_badge',
  hm02_fly: 'thunder_badge',
  hm03_surf: 'soul_badge',
  hm04_strength: 'rainbow_badge',
  hm05_flash: 'boulder_badge',
};

const RECT_BY_ID = new Map(POKERED_MAP_RECTS.map((m) => [m.id, m]));

function rectCenter(id) {
  const m = RECT_BY_ID.get(id);
  if (!m) return { x: 0, z: 0 };
  const tl = tileToWorld(m.tx, m.tz);
  const br = tileToWorld(m.tx + m.w - 1, m.tz + m.h - 1);
  return {
    x: Number(((tl.x + br.x) * 0.5).toFixed(2)),
    z: Number(((tl.z + br.z) * 0.5).toFixed(2)),
  };
}

function pt(tx, tz) {
  const w = tileToWorld(tx, tz);
  return [Number(w.x.toFixed(2)), Number(w.z.toFixed(2))];
}

function findWarp(mapKey, destMap, warpIndex) {
  const matches = POKERED_WARPS.filter(
    (w) =>
      w.mapKey === mapKey &&
      w.destMap === destMap &&
      (warpIndex == null || w.warpIndex === warpIndex)
  );
  if (matches.length <= 1) return matches[0] || null;
  return matches.find((w) => isWalkableTileCode(getPokeredTile(w.tx, w.tz))) || matches[0];
}

function resolveWalkableExit(tx, tz, preferDir = 's') {
  const candidates =
    preferDir === 'n'
      ? [
          [tx, tz - 1, Math.PI],
          [tx, tz + 1, 0],
          [tx + 1, tz, -Math.PI * 0.5],
          [tx - 1, tz, Math.PI * 0.5],
        ]
      : preferDir === 'e'
        ? [
            [tx + 1, tz, Math.PI * 0.5],
            [tx - 1, tz, -Math.PI * 0.5],
            [tx, tz + 1, 0],
            [tx, tz - 1, Math.PI],
          ]
        : preferDir === 'w'
          ? [
              [tx - 1, tz, -Math.PI * 0.5],
              [tx + 1, tz, Math.PI * 0.5],
              [tx, tz + 1, 0],
              [tx, tz - 1, Math.PI],
            ]
          : [
              [tx, tz + 1, 0],
              [tx, tz - 1, Math.PI],
              [tx + 1, tz, -Math.PI * 0.5],
              [tx - 1, tz, Math.PI * 0.5],
            ];
  for (const [ex, ez, yaw] of candidates) {
    if (isWalkableTileCode(getPokeredTile(ex, ez))) {
      const pos = tileToWorld(ex, ez);
      return {
        exitX: Number(pos.x.toFixed(2)),
        exitZ: Number(pos.z.toFixed(2)),
        exitYaw: yaw,
      };
    }
  }
  const fallback = tileToWorld(tx, tz + 1);
  return {
    exitX: Number(fallback.x.toFixed(2)),
    exitZ: Number(fallback.z.toFixed(2)),
    exitYaw: 0,
  };
}

function makeDoor({
  doorId,
  roomId,
  label,
  mapKey,
  destMap,
  warpIndex,
  kind,
  preferDir = 's',
  txOffset = 0,
  pairTiles = null,
}) {
  const w = findWarp(mapKey, destMap, warpIndex);
  if (!w) {
    throw new Error(`Missing POKERED_WARPS entry for ${doorId} (${mapKey} -> ${destMap} #${warpIndex})`);
  }
  const basePos = tileToWorld(w.tx + txOffset, w.tz);
  const exit = resolveWalkableExit(w.tx, w.tz, preferDir);
  const door = {
    doorId,
    roomId,
    label,
    x: Number(basePos.x.toFixed(2)),
    z: Number(basePos.z.toFixed(2)),
    exitX: exit.exitX,
    exitZ: exit.exitZ,
    exitYaw: exit.exitYaw,
    preferDir,
    kind,
  };
  if (Array.isArray(pairTiles) && pairTiles.length > 0) {
    door.pairTiles = pairTiles.map(([tx, tz]) => [tx, tz]);
  }
  return door;
}

function makeTown({
  id,
  name,
  r,
  flyMapKey,
  flyDestMap,
  flyWarpIndex = 1,
  centerDoorId,
  gymDoorId = null,
  badgeId = null,
  gymLeaderId = null,
}) {
  const center = rectCenter(id);
  const w = findWarp(flyMapKey, flyDestMap, flyWarpIndex);
  const exit = w ? resolveWalkableExit(w.tx, w.tz, 's') : { exitX: center.x, exitZ: center.z };
  return {
    id,
    name,
    x: center.x,
    z: center.z,
    r,
    flyX: exit.exitX,
    flyZ: exit.exitZ,
    flyYaw: Math.PI,
    centerDoorId,
    gymDoorId,
    badgeId,
    gymLeaderId,
  };
}

export const KANTO_TOWNS = [
  makeTown({
    id: 'pallet_town',
    name: 'Pallet Town',
    r: 12.6,
    flyMapKey: 'PalletTown',
    flyDestMap: 'REDS_HOUSE_1F',
    flyWarpIndex: 1,
    centerDoorId: 'house_1f',
  }),
  makeTown({
    id: 'viridian_city',
    name: 'Viridian City',
    r: 25.0,
    flyMapKey: 'ViridianCity',
    flyDestMap: 'VIRIDIAN_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center',
    gymDoorId: 'viridian_gym',
    badgeId: 'earth_badge',
    gymLeaderId: 'gym_viridian',
  }),
  makeTown({
    id: 'pewter_city',
    name: 'Pewter City',
    r: 25.0,
    flyMapKey: 'PewterCity',
    flyDestMap: 'PEWTER_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_pewter',
    gymDoorId: 'pewter_gym',
    badgeId: 'boulder_badge',
    gymLeaderId: 'gym_pewter',
  }),
  makeTown({
    id: 'cerulean_city',
    name: 'Cerulean City',
    r: 25.0,
    flyMapKey: 'CeruleanCity',
    flyDestMap: 'CERULEAN_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_cerulean',
    gymDoorId: 'cerulean_gym',
    badgeId: 'cascade_badge',
    gymLeaderId: 'gym_cerulean',
  }),
  makeTown({
    id: 'saffron_city',
    name: 'Saffron City',
    r: 25.0,
    flyMapKey: 'SaffronCity',
    flyDestMap: 'SAFFRON_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_saffron',
    gymDoorId: 'saffron_gym',
    badgeId: 'marsh_badge',
    gymLeaderId: 'gym_saffron',
  }),
  makeTown({
    id: 'vermilion_city',
    name: 'Vermilion City',
    r: 25.0,
    flyMapKey: 'VermilionCity',
    flyDestMap: 'VERMILION_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_vermilion',
    gymDoorId: 'vermilion_gym',
    badgeId: 'thunder_badge',
    gymLeaderId: 'gym_vermilion',
  }),
  makeTown({
    id: 'celadon_city',
    name: 'Celadon City',
    r: 28.0,
    flyMapKey: 'CeladonCity',
    flyDestMap: 'CELADON_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_celadon',
    gymDoorId: 'celadon_gym',
    badgeId: 'rainbow_badge',
    gymLeaderId: 'gym_celadon',
  }),
  makeTown({
    id: 'lavender_town',
    name: 'Lavender Town',
    r: 12.6,
    flyMapKey: 'LavenderTown',
    flyDestMap: 'LAVENDER_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_lavender',
  }),
  makeTown({
    id: 'fuchsia_city',
    name: 'Fuchsia City',
    r: 25.0,
    flyMapKey: 'FuchsiaCity',
    flyDestMap: 'FUCHSIA_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_fuchsia',
    gymDoorId: 'fuchsia_gym',
    badgeId: 'soul_badge',
    gymLeaderId: 'gym_fuchsia',
  }),
  makeTown({
    id: 'cinnabar_island',
    name: 'Cinnabar Island',
    r: 12.6,
    flyMapKey: 'CinnabarIsland',
    flyDestMap: 'CINNABAR_POKECENTER',
    flyWarpIndex: 1,
    centerDoorId: 'joe_center_cinnabar',
    gymDoorId: 'cinnabar_gym',
    badgeId: 'volcano_badge',
    gymLeaderId: 'gym_cinnabar',
  }),
  makeTown({
    id: 'indigo_plateau',
    name: 'Indigo Plateau',
    r: 12.6,
    flyMapKey: 'IndigoPlateau',
    flyDestMap: 'INDIGO_PLATEAU_LOBBY',
    flyWarpIndex: 1,
    centerDoorId: 'indigo_lobby',
    gymDoorId: 'indigo_lobby',
    gymLeaderId: 'champion_rival',
  }),
];

// Genuine Pokemon Red bridges and boardwalks (for minimap & Town Map rendering)
export const KANTO_BRIDGES = [
  {
    id: 'bridge_r12_n',
    name: 'Route 12 Silence Bridge North',
    points: [pt(330.5, 138), pt(330.5, 217), pt(323.5, 217), pt(323.5, 210)],
    halfWidth: 1.5,
    deckY: 0.42,
  },
  {
    id: 'bridge_r13_s',
    name: 'Route 12-13 Silence Bridge South',
    points: [pt(330.5, 217), pt(330.5, 241), pt(323.5, 248), pt(300, 248)],
    halfWidth: 1.5,
    deckY: 0.42,
  },
  {
    id: 'bridge_cycling',
    name: 'Route 16-18 Cycling Road Causeway',
    points: [pt(114, 126), pt(114, 286), pt(146, 286)],
    halfWidth: 1.8,
    deckY: 0.5,
  },
  {
    id: 'bridge_nugget',
    name: 'Route 24 Nugget Bridge',
    points: [pt(240.5, 16), pt(240.5, 39)],
    halfWidth: 1.5,
    deckY: 0.42,
  },
];

// Surfable water corridors requiring HM03 Surf + Soul Badge
export const KANTO_SEA_ROUTES = [
  {
    id: 'route_21_sea',
    name: 'Route 21 Sea Route',
    launchFrom: tileToWorld(54, 250),
    launchTo: tileToWorld(60, 342),
    points: [pt(54, 250), pt(58, 296), pt(60, 342)],
  },
  {
    id: 'route_20_west',
    name: 'Route 20 West (Cinnabar - Seafoam)',
    launchFrom: tileToWorld(69, 348),
    launchTo: tileToWorld(118, 348),
    points: [pt(69, 348), pt(94, 350), pt(118, 348)],
  },
  {
    id: 'route_19_20_east',
    name: 'Route 19-20 East (Fuchsia - Seafoam)',
    launchFrom: tileToWorld(176, 305),
    launchTo: tileToWorld(128, 351),
    points: [pt(176, 305), pt(178, 348), pt(128, 351)],
  },
  {
    id: 'cerulean_river',
    name: 'Cerulean River (To Cerulean Cave)',
    launchFrom: tileToWorld(236, 40),
    launchTo: tileToWorld(224, 48),
    points: [pt(236, 40), pt(226, 44), pt(224, 48)],
  },
  {
    id: 'route_10_river',
    name: 'Route 10 River (To Power Plant)',
    launchFrom: tileToWorld(334, 64),
    launchTo: tileToWorld(328, 84),
    points: [pt(334, 64), pt(334, 88), pt(328, 84)],
  },
];

// Summary road spine polylines aligned to POKERED_MAP_RECTS (for minimap & Town Map)
export const KANTO_ROADS = [
  { id: 'road_pallet_route1', points: [pt(60, 241), pt(60, 234), pt(60, 198), pt(60, 188)], width: 2.8, surface: 'trail' },
  { id: 'road_viridian_route2', points: [pt(58, 188), pt(58, 162), pt(53, 134)], width: 2.8, surface: 'trail' },
  { id: 'road_route2_pewter', points: [pt(53, 100), pt(58, 90), pt(58, 72)], width: 2.8, surface: 'trail' },
  { id: 'road_pewter_route3', points: [pt(64, 72), pt(148, 72), pt(148, 50)], width: 2.8, surface: 'rock' },
  { id: 'road_route4_cerulean', points: [pt(154, 50), pt(239, 50), pt(239, 54)], width: 2.8, surface: 'trail' },
  { id: 'road_cerulean_r24_r25', points: [pt(240, 52), pt(240, 10), pt(295, 4)], width: 2.6, surface: 'trail' },
  { id: 'road_cerulean_r9_r10', points: [pt(256, 52), pt(331, 52), pt(331, 64)], width: 2.6, surface: 'rock' },
  { id: 'road_r10_lavender', points: [pt(328, 98), pt(328, 122)], width: 2.6, surface: 'rock' },
  { id: 'road_cerulean_r5_saffron', points: [pt(256, 64), pt(240, 72), pt(240, 122)], width: 2.6, surface: 'trail' },
  { id: 'road_saffron_r6_vermilion', points: [pt(240, 122), pt(240, 184), pt(231, 184)], width: 2.6, surface: 'trail' },
  { id: 'road_celadon_saffron_lavender', points: [pt(158, 122), pt(240, 122), pt(323, 122)], width: 2.8, surface: 'street' },
  { id: 'road_vermilion_r11', points: [pt(245, 196), pt(330, 196)], width: 2.6, surface: 'trail' },
  { id: 'road_r12_fuchsia', points: [pt(330, 134), pt(330, 248), pt(272, 248), pt(272, 286), pt(180, 286)], width: 2.8, surface: 'trail' },
  { id: 'road_celadon_cycling_fuchsia', points: [pt(150, 126), pt(114, 126), pt(114, 286), pt(180, 286)], width: 2.8, surface: 'trail' },
  { id: 'road_viridian_r22_r23_indigo', points: [pt(40, 178), pt(8, 178), pt(8, 58), pt(18, 58), pt(10, 14)], width: 2.8, surface: 'rock' },
];

export const KANTO_TOWN_PLAZAS = [];

export const KANTO_LEDGES = POKERED_LEDGES;

export const KANTO_CUT_BUSHES = POKERED_CUT_TREES;

export const KANTO_WORLD_GATES = [
  {
    id: 'gate_pallet_north',
    name: 'Pallet Town North Exit',
    ...tileToWorld(60.5, 234.5),
    hw: 2.0,
    hd: 0.7,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'hasStarter',
    blockedSpeaker: 'Prof. Joe',
    blockedLines: [
      "Hey! Wait! Don't go out into the tall grass!",
      'Wild Copollamons live in tall grass! Visit my Lab in Pallet Town to pick your first partner!',
    ],
  },
  {
    id: 'gate_viridian_old_man',
    name: 'Viridian Old Man Path',
    ...tileToWorld(58, 164.5),
    hw: 3.5,
    hd: 0.8,
    radius: 2.8,
    orientation: 'ns',
    flagOrCondition: 'delivered_oaks_parcel',
    blockedSpeaker: 'Grumpy Old Man Joe',
    blockedLines: [
      "You can't go through here! This is private property—wait until I've had my coffee!",
      "(Hint: Pick up Prof. Joe's Parcel at Viridian Joe-Mart and deliver it to Prof. Joe in Pallet Town!)",
    ],
  },
  {
    id: 'gate_pewter_east',
    name: 'Pewter City East Exit',
    ...tileToWorld(79.5, 71.5),
    hw: 0.8,
    hd: 3.5,
    radius: 2.8,
    orientation: 'ew',
    flagOrCondition: 'boulder_badge',
    blockedSpeaker: 'Pewter Guide Joe',
    blockedLines: [
      'Hold on, rookie! Have you challenged Gym Leader Brock Joe at Pewter Gym yet?',
      'Earn the Boulder Badge before heading east onto Route 3 and Mt. Moon!',
    ],
  },
  {
    id: 'gate_cerulean_south',
    name: 'Cerulean City South Exit',
    ...tileToWorld(256.5, 64),
    hw: 2.1,
    hd: 0.8,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'bill_helped',
    blockedSpeaker: 'Officer Joe',
    blockedLines: [
      'Hold it! A Team Rocket burglar just ransacked a house in Cerulean City!',
      '(Head north across Nugget Bridge and help Bill Joe at Route 25 Sea Cottage first!)',
    ],
  },
  {
    id: 'gate_saffron_n',
    name: 'Saffron North Gate',
    ...tileToWorld(239.5, 103.5),
    hw: 1.4,
    hd: 2.8,
    radius: 1.6,
    orientation: 'ns',
    flagOrCondition: 'saffron_unlocked',
    blockedSpeaker: 'Saffron Gate Guard',
    blockedLines: [
      "I'm on guard duty. Gee, I'm thirsty, though! Oh wait there, the road's closed.",
      '(Grab a Fresh Water or frosty Joe-Cola at Celadon Dept. Store rooftop vending machine!)',
    ],
  },
  {
    id: 'gate_saffron_s',
    name: 'Saffron South Gate',
    ...tileToWorld(239.5, 148.5),
    hw: 1.4,
    hd: 4.2,
    radius: 1.6,
    orientation: 'ns',
    flagOrCondition: 'saffron_unlocked',
    blockedSpeaker: 'Saffron Gate Guard',
    blockedLines: [
      "I'm on guard duty. Gee, I'm thirsty, though! Oh wait there, the road's closed.",
      '(Take the Underground Path east of Route 5/6 or bring Fresh Water from Celadon Dept. Store!)',
    ],
  },
  {
    id: 'gate_saffron_w',
    name: 'Saffron West Gate',
    ...tileToWorld(214, 125.5),
    hw: 4.9,
    hd: 1.4,
    radius: 1.6,
    orientation: 'ew',
    flagOrCondition: 'saffron_unlocked',
    blockedSpeaker: 'Saffron Gate Guard',
    blockedLines: [
      "I'm on guard duty. Gee, I'm thirsty, though! Oh wait there, the road's closed.",
      '(Bring a Fresh Water from Celadon Dept. Store rooftop, or use the Route 7/8 Underground Path!)',
    ],
  },
  {
    id: 'gate_saffron_e',
    name: 'Saffron East Gate',
    ...tileToWorld(264.5, 125.5),
    hw: 4.2,
    hd: 1.4,
    radius: 1.6,
    orientation: 'ew',
    flagOrCondition: 'saffron_unlocked',
    blockedSpeaker: 'Saffron Gate Guard',
    blockedLines: [
      "I'm on guard duty. Gee, I'm thirsty, though! Oh wait there, the road's closed.",
      '(Bring a Fresh Water from Celadon Dept. Store rooftop, or use the Route 7/8 Underground Path!)',
    ],
  },
  {
    id: 'gate_cycling_north',
    name: 'Cycling Road North Gate',
    ...tileToWorld(130.5, 126.5),
    hw: 4.2,
    hd: 1.4,
    radius: 1.6,
    orientation: 'ew',
    flagOrCondition: 'keyItem:bicycle',
    blockedSpeaker: 'Cycling Road Guard',
    blockedLines: [
      'Whoa there! Only trainers riding a Bicycle may enter Cycling Road!',
      '(Redeem your Bike Voucher from the Vermilion Fan Club at Miracle Cycle in Cerulean City!)',
    ],
  },
  {
    id: 'gate_cycling_south',
    name: 'Cycling Road South Gate',
    ...tileToWorld(146.5, 286.5),
    hw: 4.2,
    hd: 1.4,
    radius: 1.6,
    orientation: 'ew',
    flagOrCondition: 'keyItem:bicycle',
    blockedSpeaker: 'Cycling Road Guard',
    blockedLines: [
      'Hold on! Cycling Road is a bicycle-only highway—you need a Bicycle to enter!',
      '(Redeem your Bike Voucher from the Vermilion Fan Club at Miracle Cycle in Cerulean City!)',
    ],
  },
  {
    id: 'gate_route23_boulder',
    name: 'Route 23 Boulder Badge Gate',
    ...tileToWorld(7.5, 162.5),
    hw: 3.0,
    hd: 1.4,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'boulder_badge',
    blockedSpeaker: 'Boulder Badge Guard',
    blockedLines: [
      'Halt! You may pass only if you have the BOULDER BADGE from Pewter Gym!',
    ],
  },
  {
    id: 'gate_route23_cascade',
    name: 'Route 23 Cascade Badge Gate',
    ...tileToWorld(14.5, 155.5),
    hw: 1.6,
    hd: 1.4,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'cascade_badge',
    blockedSpeaker: 'Cascade Badge Guard',
    blockedLines: [
      'Halt! Only trainers bearing Cerulean Gym’s CASCADE BADGE may pass this checkpoint!',
    ],
  },
  {
    id: 'gate_route23_thunder',
    name: 'Route 23 Thunder Badge Gate',
    ...tileToWorld(8.5, 147.5),
    hw: 1.6,
    hd: 1.4,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'thunder_badge',
    blockedSpeaker: 'Thunder Badge Guard',
    blockedLines: [
      'Halt! Only trainers holding Vermilion Gym’s THUNDER BADGE may pass this gate!',
    ],
  },
  {
    id: 'gate_route23_rainbow',
    name: 'Route 23 Rainbow Badge Gate',
    ...tileToWorld(12.5, 131.5),
    hw: 4.4,
    hd: 1.4,
    radius: 2.2,
    orientation: 'ns',
    flagOrCondition: 'rainbow_badge',
    blockedSpeaker: 'Rainbow Badge Guard',
    blockedLines: [
      'Halt! This Route 23 checkpoint requires Celadon Gym’s RAINBOW BADGE!',
    ],
  },
  {
    id: 'gate_route23_soul',
    name: 'Route 23 Soul Badge Gate',
    ...tileToWorld(13.5, 95.5),
    hw: 8.6,
    hd: 1.4,
    radius: 2.5,
    orientation: 'ns',
    flagOrCondition: 'soul_badge',
    blockedSpeaker: 'Soul Badge Guard',
    blockedLines: [
      'Halt! Only trainers bearing Fuchsia Gym’s SOUL BADGE may pass!',
    ],
  },
  {
    id: 'gate_route23_marsh',
    name: 'Route 23 Marsh Badge Gate',
    ...tileToWorld(12.5, 79.5),
    hw: 1.6,
    hd: 1.4,
    radius: 2.0,
    orientation: 'ns',
    flagOrCondition: 'marsh_badge',
    blockedSpeaker: 'Marsh Badge Guard',
    blockedLines: [
      'Stop! You may pass this checkpoint only if you hold Saffron Gym’s MARSH BADGE!',
    ],
  },
  {
    id: 'gate_route23_volcano',
    name: 'Route 23 Volcano Badge Gate',
    ...tileToWorld(4.0, 65.5),
    hw: 6.4,
    hd: 1.4,
    radius: 2.4,
    orientation: 'ns',
    flagOrCondition: 'volcano_badge',
    blockedSpeaker: 'Volcano Badge Guard',
    blockedLines: [
      'Halt! Present Cinnabar Gym’s VOLCANO BADGE to advance toward Victory Road!',
    ],
  },
  {
    id: 'gate_route23_earth',
    name: 'Route 23 Earth Badge Gate',
    ...tileToWorld(4.0, 59.5),
    hw: 6.4,
    hd: 1.4,
    radius: 2.4,
    orientation: 'ns',
    flagOrCondition: 'earth_badge',
    blockedSpeaker: 'Earth Badge Guard',
    blockedLines: [
      'Final Checkpoint! Only trainers bearing Viridian Gym’s EARTH BADGE may enter Victory Road!',
    ],
  },
  {
    id: 'gate_cerulean_cave',
    name: 'Cerulean Cave Guard',
    ...tileToWorld(222.5, 48),
    hw: 4.5,
    hd: 1.8,
    radius: 2.5,
    orientation: 'ns',
    flagOrCondition: 'hallOfFame',
    blockedSpeaker: 'Cerulean Cave Guard',
    blockedLines: [
      'Only trainers who have defeated the Indigo League and entered the Hall of Fame may enter Cerulean Cave!',
      'An immensely powerful Copollamon slumbers deep within...',
    ],
  },
];

// All building doors & dungeon entrances/exits mapped directly from POKERED_WARPS
export const KANTO_DOORS = [
  // Pallet Town
  makeDoor({ doorId: 'house_1f', roomId: 'house_1f', label: "{PLAYER}'s House", mapKey: 'PalletTown', destMap: 'REDS_HOUSE_1F', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'rival_house', roomId: 'rival_house', label: "{RIVAL}'s House", mapKey: 'PalletTown', destMap: 'BLUES_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'prof_lab', roomId: 'prof_lab', label: "Prof. Joe's Lab", mapKey: 'PalletTown', destMap: 'OAKS_LAB', warpIndex: 2, kind: 'lab' }),

  // Viridian City
  makeDoor({ doorId: 'joe_center', roomId: 'joe_center', label: 'Viridian Joe-Center', mapKey: 'ViridianCity', destMap: 'VIRIDIAN_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart', roomId: 'joe_mart', label: 'Viridian Joe-Mart', mapKey: 'ViridianCity', destMap: 'VIRIDIAN_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'viridian_school_house', roomId: 'viridian_school_house', label: 'Viridian Trainer School', mapKey: 'ViridianCity', destMap: 'VIRIDIAN_SCHOOL_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'viridian_nickname_house', roomId: 'viridian_nickname_house', label: 'Viridian Nickname House', mapKey: 'ViridianCity', destMap: 'VIRIDIAN_NICKNAME_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'viridian_gym', roomId: 'viridian_gym', label: 'Viridian Gym', mapKey: 'ViridianCity', destMap: 'VIRIDIAN_GYM', warpIndex: 1, kind: 'gym' }),

  // Route 2 (Viridian Forest Gates, Route 2 Gatehouse, Diglett's Cave Hut, Aide House)
  makeDoor({ doorId: 'viridian_forest_s', roomId: 'viridian_forest_south_gate', label: 'Viridian Forest (South Gate)', mapKey: 'Route2', destMap: 'VIRIDIAN_FOREST_SOUTH_GATE', warpIndex: 3, kind: 'cave' }),
  makeDoor({ doorId: 'viridian_forest_n', roomId: 'viridian_forest_north_gate', label: 'Viridian Forest (North Gate)', mapKey: 'Route2', destMap: 'VIRIDIAN_FOREST_NORTH_GATE', warpIndex: 2, kind: 'cave', preferDir: 'n' }),
  makeDoor({ doorId: 'route2_gate_n', roomId: 'route2_gate', label: 'Route 2 Gatehouse (North)', mapKey: 'Route2', destMap: 'ROUTE_2_GATE', warpIndex: 2, kind: 'house', preferDir: 'n' }),
  makeDoor({ doorId: 'route2_gate_s', roomId: 'route2_gate', label: 'Route 2 Gatehouse (South)', mapKey: 'Route2', destMap: 'ROUTE_2_GATE', warpIndex: 3, kind: 'house' }),
  makeDoor({ doorId: 'digletts_cave', roomId: 'digletts_cave_route2', label: "Diglettjoe's Cave (North)", mapKey: 'Route2', destMap: 'DIGLETTS_CAVE_ROUTE_2', warpIndex: 1, kind: 'cave' }),
  makeDoor({ doorId: 'route2_aide_house', roomId: 'route2_aide_house', label: 'Route 2 Aide House', mapKey: 'Route2', destMap: 'ROUTE_2_TRADE_HOUSE', warpIndex: 1, kind: 'house' }),

  // Pewter City
  makeDoor({ doorId: 'joe_center_pewter', roomId: 'joe_center', label: 'Pewter Joe-Center', mapKey: 'PewterCity', destMap: 'PEWTER_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_pewter', roomId: 'joe_mart', label: 'Pewter Joe-Mart', mapKey: 'PewterCity', destMap: 'PEWTER_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'pewter_gym', roomId: 'pewter_gym', label: 'Pewter Gym', mapKey: 'PewterCity', destMap: 'PEWTER_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'pewter_museum', roomId: 'pewter_museum', label: 'Pewter Museum of Science', mapKey: 'PewterCity', destMap: 'MUSEUM_1F', warpIndex: 1, kind: 'museum' }),
  makeDoor({ doorId: 'pewter_museum_east', roomId: 'pewter_museum', label: 'Pewter Museum (East Wing)', mapKey: 'PewterCity', destMap: 'MUSEUM_1F', warpIndex: 3, kind: 'museum' }),
  makeDoor({ doorId: 'pewter_nidoran_house', roomId: 'pewter_nidoran_house', label: 'Pewter Nidoranjoe House', mapKey: 'PewterCity', destMap: 'PEWTER_NIDORAN_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'pewter_speech_house', roomId: 'pewter_speech_house', label: 'Pewter Town House', mapKey: 'PewterCity', destMap: 'PEWTER_SPEECH_HOUSE', warpIndex: 1, kind: 'house' }),

  // Route 4 & Mt. Moon
  makeDoor({ doorId: 'joe_center_mtmoon', roomId: 'joe_center', label: 'Mt. Moon Joe-Center', mapKey: 'Route4', destMap: 'MT_MOON_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'mt_moon', roomId: 'mt_moon', label: 'Mt. Moon (West Entrance)', mapKey: 'Route4', destMap: 'MT_MOON_1F', warpIndex: 1, kind: 'cave' }),
  makeDoor({ doorId: 'mt_moon_east', roomId: 'mt_moon', label: 'Mt. Moon (East Exit)', mapKey: 'Route4', destMap: 'MT_MOON_B1F', warpIndex: 8, kind: 'cave' }),

  // Cerulean City
  makeDoor({ doorId: 'joe_center_cerulean', roomId: 'joe_center', label: 'Cerulean Joe-Center', mapKey: 'CeruleanCity', destMap: 'CERULEAN_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_cerulean', roomId: 'joe_mart', label: 'Cerulean Joe-Mart', mapKey: 'CeruleanCity', destMap: 'CERULEAN_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'cerulean_gym', roomId: 'cerulean_gym', label: 'Cerulean Gym', mapKey: 'CeruleanCity', destMap: 'CERULEAN_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'bike_shop', roomId: 'bike_shop', label: 'Miracle Cycle Bike Shop', mapKey: 'CeruleanCity', destMap: 'BIKE_SHOP', warpIndex: 1, kind: 'shop' }),
  makeDoor({ doorId: 'cerulean_trade_house', roomId: 'cerulean_trade_house', label: 'Cerulean Trade House', mapKey: 'CeruleanCity', destMap: 'CERULEAN_TRADE_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'cerulean_badge_house', roomId: 'cerulean_badge_house', label: 'Cerulean Badge House (Front)', mapKey: 'CeruleanCity', destMap: 'CERULEAN_BADGE_HOUSE', warpIndex: 2, kind: 'house' }),
  makeDoor({ doorId: 'cerulean_badge_house_back', roomId: 'cerulean_badge_house', label: 'Cerulean Badge House (Back)', mapKey: 'CeruleanCity', destMap: 'CERULEAN_BADGE_HOUSE', warpIndex: 1, kind: 'house', preferDir: 'n' }),
  makeDoor({ doorId: 'cerulean_trashed_house', roomId: 'cerulean_trashed_house', label: 'Burgled House (Front)', mapKey: 'CeruleanCity', destMap: 'CERULEAN_TRASHED_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'cerulean_trashed_back', roomId: 'cerulean_trashed_house', label: 'Burgled House (Backyard)', mapKey: 'CeruleanCity', destMap: 'CERULEAN_TRASHED_HOUSE', warpIndex: 3, kind: 'house', preferDir: 'n' }),

  // Route 25 & Cerulean Cave
  makeDoor({ doorId: 'bills_cottage', roomId: 'bills_cottage', label: "Bill's Sea Cottage", mapKey: 'Route25', destMap: 'BILLS_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'cerulean_cave', roomId: 'cerulean_cave', label: 'Cerulean Cave', mapKey: 'CeruleanCity', destMap: 'CERULEAN_CAVE_1F', warpIndex: 1, kind: 'cave' }),

  // Route 5 / 6
  makeDoor({ doorId: 'route5_daycare', roomId: 'route5_daycare', label: 'Route 5 Copollamon Daycare', mapKey: 'Route5', destMap: 'DAYCARE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'route5_gate_n', roomId: 'route5_gate', label: 'Route 5 Saffron Gate (North)', mapKey: 'Route5', destMap: 'ROUTE_5_GATE', warpIndex: 4, kind: 'house', preferDir: 'n', pairTiles: [[239, 101], [240, 101]] }),
  makeDoor({ doorId: 'route5_gate_s', roomId: 'route5_gate', label: 'Route 5 Saffron Gate (South)', mapKey: 'Route5', destMap: 'ROUTE_5_GATE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'underground_5_6_n', roomId: 'underground_path_route5', label: 'Underground Path (Route 5)', mapKey: 'Route5', destMap: 'UNDERGROUND_PATH_ROUTE_5', warpIndex: 1, kind: 'underground' }),
  makeDoor({ doorId: 'route6_gate_n', roomId: 'route6_gate', label: 'Route 6 Saffron Gate (North)', mapKey: 'Route6', destMap: 'ROUTE_6_GATE', warpIndex: 3, kind: 'house', preferDir: 'n' }),
  makeDoor({ doorId: 'route6_gate_s', roomId: 'route6_gate', label: 'Route 6 Saffron Gate (South)', mapKey: 'Route6', destMap: 'ROUTE_6_GATE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'underground_5_6_s', roomId: 'underground_path_route6', label: 'Underground Path (Route 6)', mapKey: 'Route6', destMap: 'UNDERGROUND_PATH_ROUTE_6', warpIndex: 1, kind: 'underground' }),

  // Vermilion City
  makeDoor({ doorId: 'joe_center_vermilion', roomId: 'joe_center', label: 'Vermilion Joe-Center', mapKey: 'VermilionCity', destMap: 'VERMILION_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_vermilion', roomId: 'joe_mart', label: 'Vermilion Joe-Mart', mapKey: 'VermilionCity', destMap: 'VERMILION_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'vermilion_gym', roomId: 'vermilion_gym', label: 'Vermilion Gym', mapKey: 'VermilionCity', destMap: 'VERMILION_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'vermilion_fan_club', roomId: 'vermilion_fan_club', label: 'Copollamon Fan Club', mapKey: 'VermilionCity', destMap: 'POKEMON_FAN_CLUB', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'vermilion_pidgey_house', roomId: 'vermilion_pidgey_house', label: 'Vermilion Pidgeyjoe House', mapKey: 'VermilionCity', destMap: 'VERMILION_PIDGEY_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'vermilion_old_rod_house', roomId: 'vermilion_old_rod_house', label: 'Vermilion Fishing Guru', mapKey: 'VermilionCity', destMap: 'VERMILION_OLD_ROD_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'vermilion_trade_house', roomId: 'vermilion_trade_house', label: 'Vermilion Trade House', mapKey: 'VermilionCity', destMap: 'VERMILION_TRADE_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'ss_anne', roomId: 'vermilion_dock', label: 'Vermilion Harbor Dock', mapKey: 'VermilionCity', destMap: 'VERMILION_DOCK', warpIndex: 1, kind: 'ship', preferDir: 'n', txOffset: 0.5, pairTiles: [[238, 211], [239, 211]] }),

  // Route 11 & Route 12
  makeDoor({ doorId: 'digletts_cave_s', roomId: 'digletts_cave_route11', label: "Diglettjoe's Cave (South)", mapKey: 'Route11', destMap: 'DIGLETTS_CAVE_ROUTE_11', warpIndex: 1, kind: 'cave' }),
  makeDoor({ doorId: 'route11_gate_1f_w', roomId: 'route11_gate_1f', label: 'Route 11 Gatehouse (West)', mapKey: 'Route11', destMap: 'ROUTE_11_GATE_1F', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[309, 196], [309, 197]] }),
  makeDoor({ doorId: 'route11_gate_1f_e', roomId: 'route11_gate_1f', label: 'Route 11 Gatehouse (East)', mapKey: 'Route11', destMap: 'ROUTE_11_GATE_1F', warpIndex: 3, kind: 'house', preferDir: 'e', pairTiles: [[318, 196], [318, 197]] }),
  makeDoor({ doorId: 'route12_gate_1f_n', roomId: 'route12_gate_1f', label: 'Route 12 Gatehouse (North)', mapKey: 'Route12', destMap: 'ROUTE_12_GATE_1F', warpIndex: 1, kind: 'house', preferDir: 'n', pairTiles: [[330, 149], [331, 149]] }),
  makeDoor({ doorId: 'route12_gate_1f_s', roomId: 'route12_gate_1f', label: 'Route 12 Gatehouse (South)', mapKey: 'Route12', destMap: 'ROUTE_12_GATE_1F', warpIndex: 3, kind: 'house' }),
  makeDoor({ doorId: 'route12_super_rod_house', roomId: 'route12_super_rod_house', label: 'Route 12 Fishing Guru House', mapKey: 'Route12', destMap: 'ROUTE_12_SUPER_ROD_HOUSE', warpIndex: 1, kind: 'house' }),

  // Route 7 / 8
  makeDoor({ doorId: 'route7_gate_w', roomId: 'route7_gate', label: 'Route 7 Saffron Gate (West)', mapKey: 'Route7', destMap: 'ROUTE_7_GATE', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[211, 125], [211, 126]] }),
  makeDoor({ doorId: 'route7_gate_e', roomId: 'route7_gate', label: 'Route 7 Saffron Gate (East)', mapKey: 'Route7', destMap: 'ROUTE_7_GATE', warpIndex: 3, kind: 'house', preferDir: 'e', pairTiles: [[218, 125], [218, 126]] }),
  makeDoor({ doorId: 'underground_7_8_w', roomId: 'underground_path_route7', label: 'Underground Path (Route 7)', mapKey: 'Route7', destMap: 'UNDERGROUND_PATH_ROUTE_7', warpIndex: 1, kind: 'underground' }),
  makeDoor({ doorId: 'route8_gate_w', roomId: 'route8_gate', label: 'Route 8 Saffron Gate (West)', mapKey: 'Route8', destMap: 'ROUTE_8_GATE', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[261, 125], [261, 126]] }),
  makeDoor({ doorId: 'route8_gate_e', roomId: 'route8_gate', label: 'Route 8 Saffron Gate (East)', mapKey: 'Route8', destMap: 'ROUTE_8_GATE', warpIndex: 3, kind: 'house', preferDir: 'e', pairTiles: [[268, 125], [268, 126]] }),
  makeDoor({ doorId: 'underground_7_8_e', roomId: 'underground_path_route8', label: 'Underground Path (Route 8)', mapKey: 'Route8', destMap: 'UNDERGROUND_PATH_ROUTE_8', warpIndex: 1, kind: 'underground' }),

  // Saffron City
  makeDoor({ doorId: 'joe_center_saffron', roomId: 'joe_center', label: 'Saffron Joe-Center', mapKey: 'SaffronCity', destMap: 'SAFFRON_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_saffron', roomId: 'joe_mart', label: 'Saffron Joe-Mart', mapKey: 'SaffronCity', destMap: 'SAFFRON_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'saffron_gym', roomId: 'saffron_gym', label: 'Saffron Gym', mapKey: 'SaffronCity', destMap: 'SAFFRON_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'fighting_dojo', roomId: 'fighting_dojo', label: 'Saffron Fighting Dojo', mapKey: 'SaffronCity', destMap: 'FIGHTING_DOJO', warpIndex: 1, kind: 'dojo' }),
  makeDoor({ doorId: 'silph_co', roomId: 'silph_co', label: 'Silph Co. HQ', mapKey: 'SaffronCity', destMap: 'SILPH_CO_1F', warpIndex: 1, kind: 'lab' }),
  makeDoor({ doorId: 'copycats_house_1f', roomId: 'copycats_house_1f', label: "Copycat's House", mapKey: 'SaffronCity', destMap: 'COPYCATS_HOUSE_1F', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'saffron_pidgey_house', roomId: 'saffron_pidgey_house', label: 'Saffron Pidgeyjoe House', mapKey: 'SaffronCity', destMap: 'SAFFRON_PIDGEY_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'mr_psychics_house', roomId: 'mr_psychics_house', label: "Mr. Psychic's House", mapKey: 'SaffronCity', destMap: 'MR_PSYCHICS_HOUSE', warpIndex: 1, kind: 'house' }),

  // Celadon City
  makeDoor({ doorId: 'joe_center_celadon', roomId: 'joe_center', label: 'Celadon Joe-Center', mapKey: 'CeladonCity', destMap: 'CELADON_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'celadon_dept', roomId: 'celadon_dept', label: 'Celadon Dept. Store', mapKey: 'CeladonCity', destMap: 'CELADON_MART_1F', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'celadon_dept_east', roomId: 'celadon_dept', label: 'Celadon Dept. Store (East)', mapKey: 'CeladonCity', destMap: 'CELADON_MART_1F', warpIndex: 3, kind: 'mart' }),
  makeDoor({ doorId: 'joe_corner', roomId: 'joe_corner', label: 'Celadon Game Corner', mapKey: 'CeladonCity', destMap: 'GAME_CORNER', warpIndex: 1, kind: 'corner' }),
  makeDoor({ doorId: 'joe_corner_prize_room', roomId: 'joe_corner_prize_room', label: 'Game Corner Prize Exchange', mapKey: 'CeladonCity', destMap: 'GAME_CORNER_PRIZE_ROOM', warpIndex: 1, kind: 'corner' }),
  makeDoor({ doorId: 'celadon_mansion', roomId: 'celadon_mansion', label: 'Celadon Condominiums', mapKey: 'CeladonCity', destMap: 'CELADON_MANSION_1F', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'celadon_mansion_back', roomId: 'celadon_mansion', label: 'Celadon Condominiums (Back)', mapKey: 'CeladonCity', destMap: 'CELADON_MANSION_1F', warpIndex: 3, kind: 'house', preferDir: 'n', txOffset: 0.5, pairTiles: [[174, 111], [175, 111]] }),
  makeDoor({ doorId: 'celadon_gym', roomId: 'celadon_gym', label: 'Celadon Gym', mapKey: 'CeladonCity', destMap: 'CELADON_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'celadon_diner', roomId: 'celadon_diner', label: 'Celadon Diner', mapKey: 'CeladonCity', destMap: 'CELADON_DINER', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'celadon_chief_house', roomId: 'celadon_chief_house', label: 'Celadon Team Rocket House', mapKey: 'CeladonCity', destMap: 'CELADON_CHIEF_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'celadon_hotel', roomId: 'celadon_hotel', label: 'Celadon Hotel', mapKey: 'CeladonCity', destMap: 'CELADON_HOTEL', warpIndex: 1, kind: 'house' }),

  // Route 16 & Route 18 Cycling Gates
  makeDoor({ doorId: 'route16_fly_house', roomId: 'route16_fly_house', label: 'Route 16 Secret House', mapKey: 'Route16', destMap: 'ROUTE_16_FLY_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'route16_gate_1f_w', roomId: 'route16_gate_1f', label: 'Route 16 Cycling Gate (West)', mapKey: 'Route16', destMap: 'ROUTE_16_GATE_1F', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[127, 126], [127, 127]] }),
  makeDoor({ doorId: 'route16_gate_1f_e', roomId: 'route16_gate_1f', label: 'Route 16 Cycling Gate (East)', mapKey: 'Route16', destMap: 'ROUTE_16_GATE_1F', warpIndex: 3, kind: 'house', preferDir: 'e' }),
  makeDoor({ doorId: 'route16_gate_1f_w_upper', roomId: 'route16_gate_1f', label: 'Route 16 Cycling Gate (Upper West)', mapKey: 'Route16', destMap: 'ROUTE_16_GATE_1F', warpIndex: 5, kind: 'house', preferDir: 'w', pairTiles: [[127, 120], [127, 121]] }),
  makeDoor({ doorId: 'route16_gate_1f_e_upper', roomId: 'route16_gate_1f', label: 'Route 16 Cycling Gate (Upper East)', mapKey: 'Route16', destMap: 'ROUTE_16_GATE_1F', warpIndex: 7, kind: 'house', preferDir: 'e', pairTiles: [[134, 120], [134, 121]] }),
  makeDoor({ doorId: 'route18_gate_1f_w', roomId: 'route18_gate_1f', label: 'Route 18 Cycling Gate (West)', mapKey: 'Route18', destMap: 'ROUTE_18_GATE_1F', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[143, 286], [143, 287]] }),
  makeDoor({ doorId: 'route18_gate_1f_e', roomId: 'route18_gate_1f', label: 'Route 18 Cycling Gate (East)', mapKey: 'Route18', destMap: 'ROUTE_18_GATE_1F', warpIndex: 3, kind: 'house', preferDir: 'e', pairTiles: [[150, 286], [150, 287]] }),

  // Route 10
  makeDoor({ doorId: 'joe_center_r10', roomId: 'joe_center', label: 'Route 10 Joe-Center', mapKey: 'Route10', destMap: 'ROCK_TUNNEL_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'rock_tunnel_n', roomId: 'rock_tunnel', label: 'Rock Tunnel (North)', mapKey: 'Route10', destMap: 'ROCK_TUNNEL_1F', warpIndex: 1, kind: 'cave' }),
  makeDoor({ doorId: 'rock_tunnel_s', roomId: 'rock_tunnel', label: 'Rock Tunnel (South)', mapKey: 'Route10', destMap: 'ROCK_TUNNEL_1F', warpIndex: 3, kind: 'cave' }),
  makeDoor({ doorId: 'power_plant', roomId: 'power_plant', label: 'Copolla Power Plant', mapKey: 'Route10', destMap: 'POWER_PLANT', warpIndex: 1, kind: 'lab' }),

  // Lavender Town
  makeDoor({ doorId: 'joe_center_lavender', roomId: 'joe_center', label: 'Lavender Joe-Center', mapKey: 'LavenderTown', destMap: 'LAVENDER_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_lavender', roomId: 'joe_mart', label: 'Lavender Joe-Mart', mapKey: 'LavenderTown', destMap: 'LAVENDER_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'pokemon_tower', roomId: 'pokemon_tower', label: 'Copollamon Tower', mapKey: 'LavenderTown', destMap: 'POKEMON_TOWER_1F', warpIndex: 1, kind: 'tower' }),
  makeDoor({ doorId: 'fuji_house', roomId: 'fuji_house', label: "Mr. Fuji's Volunteer House", mapKey: 'LavenderTown', destMap: 'MR_FUJIS_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'lavender_cubone_house', roomId: 'lavender_cubone_house', label: 'Lavender Cubonejoe House', mapKey: 'LavenderTown', destMap: 'LAVENDER_CUBONE_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'name_raters_house', roomId: 'name_raters_house', label: "Name Rater's House", mapKey: 'LavenderTown', destMap: 'NAME_RATERS_HOUSE', warpIndex: 1, kind: 'house' }),

  // Fuchsia City, Route 15 Gate & Safari Zone
  makeDoor({ doorId: 'joe_center_fuchsia', roomId: 'joe_center', label: 'Fuchsia Joe-Center', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_fuchsia', roomId: 'joe_mart', label: 'Fuchsia Joe-Mart', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'fuchsia_gym', roomId: 'fuchsia_gym', label: 'Fuchsia Gym', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'warden_house', roomId: 'warden_house', label: "Safari Warden's House", mapKey: 'FuchsiaCity', destMap: 'WARDENS_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'safari_secret_house', roomId: 'safari_zone_gate', label: 'Safari Zone Gate', mapKey: 'FuchsiaCity', destMap: 'SAFARI_ZONE_GATE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'fuchsia_bills_grandpas_house', roomId: 'fuchsia_bills_grandpas_house', label: "Bill's Grandpa's House", mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_BILLS_GRANDPAS_HOUSE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'fuchsia_meeting_room', roomId: 'fuchsia_meeting_room', label: 'Safari Meeting Room', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_MEETING_ROOM', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'fuchsia_good_rod_house', roomId: 'fuchsia_good_rod_house', label: 'Fishing Brother House (Front)', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_GOOD_ROD_HOUSE', warpIndex: 2, kind: 'house' }),
  makeDoor({ doorId: 'fuchsia_good_rod_house_back', roomId: 'fuchsia_good_rod_house', label: 'Fishing Brother House (Back)', mapKey: 'FuchsiaCity', destMap: 'FUCHSIA_GOOD_ROD_HOUSE', warpIndex: 1, kind: 'house', preferDir: 'n' }),
  makeDoor({ doorId: 'route15_gate_1f_w', roomId: 'route15_gate_1f', label: 'Route 15 Gatehouse (West)', mapKey: 'Route15', destMap: 'ROUTE_15_GATE_1F', warpIndex: 1, kind: 'house', preferDir: 'w', pairTiles: [[207, 286], [207, 287]] }),
  makeDoor({ doorId: 'route15_gate_1f_e', roomId: 'route15_gate_1f', label: 'Route 15 Gatehouse (East)', mapKey: 'Route15', destMap: 'ROUTE_15_GATE_1F', warpIndex: 3, kind: 'house', preferDir: 'e', pairTiles: [[214, 286], [214, 287]] }),

  // Route 20
  makeDoor({ doorId: 'seafoam_islands', roomId: 'seafoam_islands', label: 'Seafoam Islands (East)', mapKey: 'Route20', destMap: 'SEAFOAM_ISLANDS_1F', warpIndex: 3, kind: 'cave' }),
  makeDoor({ doorId: 'seafoam_islands_w', roomId: 'seafoam_islands', label: 'Seafoam Islands (West)', mapKey: 'Route20', destMap: 'SEAFOAM_ISLANDS_1F', warpIndex: 1, kind: 'cave' }),

  // Cinnabar Island
  makeDoor({ doorId: 'joe_center_cinnabar', roomId: 'joe_center', label: 'Cinnabar Joe-Center', mapKey: 'CinnabarIsland', destMap: 'CINNABAR_POKECENTER', warpIndex: 1, kind: 'center' }),
  makeDoor({ doorId: 'joe_mart_cinnabar', roomId: 'joe_mart', label: 'Cinnabar Joe-Mart', mapKey: 'CinnabarIsland', destMap: 'CINNABAR_MART', warpIndex: 1, kind: 'mart' }),
  makeDoor({ doorId: 'cinnabar_gym', roomId: 'cinnabar_gym', label: 'Cinnabar Gym', mapKey: 'CinnabarIsland', destMap: 'CINNABAR_GYM', warpIndex: 1, kind: 'gym' }),
  makeDoor({ doorId: 'pokemon_mansion', roomId: 'pokemon_mansion', label: 'Copollamon Mansion', mapKey: 'CinnabarIsland', destMap: 'POKEMON_MANSION_1F', warpIndex: 2, kind: 'lab' }),
  makeDoor({ doorId: 'cinnabar_lab', roomId: 'cinnabar_lab', label: 'Cinnabar Research Lab', mapKey: 'CinnabarIsland', destMap: 'CINNABAR_LAB', warpIndex: 1, kind: 'lab' }),

  // Route 22 / Route 23 / Indigo Plateau
  makeDoor({ doorId: 'route22_gate_s', roomId: 'route22_gate', label: 'Route 22 League Badge Gate (South)', mapKey: 'Route22', destMap: 'ROUTE_22_GATE', warpIndex: 1, kind: 'house' }),
  makeDoor({ doorId: 'route22_gate_n', roomId: 'route22_gate', label: 'Route 22 League Badge Gate (North)', mapKey: 'Route23', destMap: 'ROUTE_22_GATE', warpIndex: 3, kind: 'house', preferDir: 'n', pairTiles: [[7, 165], [8, 165]] }),
  makeDoor({ doorId: 'victory_road_s', roomId: 'victory_road', label: 'Victory Road (South)', mapKey: 'Route23', destMap: 'VICTORY_ROAD_1F', warpIndex: 1, kind: 'cave' }),
  makeDoor({ doorId: 'victory_road_n', roomId: 'victory_road', label: 'Victory Road (North)', mapKey: 'Route23', destMap: 'VICTORY_ROAD_2F', warpIndex: 2, kind: 'cave' }),
  makeDoor({ doorId: 'indigo_lobby', roomId: 'indigo_lobby', label: 'Indigo Plateau League Hall', mapKey: 'IndigoPlateau', destMap: 'INDIGO_PLATEAU_LOBBY', warpIndex: 1, kind: 'summit', txOffset: 0.5, pairTiles: [[9, 13], [10, 13]] }),
];

const DOOR_BY_ID = new Map(KANTO_DOORS.map((d) => [d.doorId, d]));

function makeLandmark(id, kind, label, doorId, dz = -2.2, dx = 0) {
  const d = DOOR_BY_ID.get(doorId);
  if (!d) {
    throw new Error(`Missing KANTO_DOORS entry '${doorId}' for landmark '${id}'`);
  }
  return {
    id,
    kind,
    label,
    x: Number((d.x + dx).toFixed(2)),
    z: Number((d.z + dz).toFixed(2)),
    doorId,
  };
}

export const KANTO_LANDMARKS = [
  // Pallet Town
  makeLandmark('pallet_house', 'house', "Player's House", 'house_1f'),
  makeLandmark('pallet_rival', 'house', "Rival's House", 'rival_house'),
  makeLandmark('prof_lab', 'lab', "Prof. Joe's Lab", 'prof_lab'),

  // Viridian City
  makeLandmark('viridian_center', 'center', 'Viridian Joe-Center', 'joe_center'),
  makeLandmark('viridian_mart', 'mart', 'Viridian Joe-Mart', 'joe_mart'),
  makeLandmark('viridian_gym', 'gym', 'Viridian Gym', 'viridian_gym'),

  // Route 2
  makeLandmark('viridian_forest_s', 'house', 'Viridian Forest South Gate', 'viridian_forest_s'),
  makeLandmark('viridian_forest_n', 'house', 'Viridian Forest North Gate', 'viridian_forest_n', 2.2),
  makeLandmark('digletts_cave_n', 'cave', "Diglettjoe's Cave (North)", 'digletts_cave'),
  makeLandmark('route2_aide_house', 'house', 'Route 2 Aide House', 'route2_aide_house'),

  // Pewter City
  makeLandmark('pewter_center', 'center', 'Pewter Joe-Center', 'joe_center_pewter'),
  makeLandmark('pewter_mart', 'mart', 'Pewter Joe-Mart', 'joe_mart_pewter'),
  makeLandmark('pewter_gym', 'gym', 'Pewter Gym', 'pewter_gym'),
  makeLandmark('pewter_museum', 'museum', 'Pewter Museum of Science', 'pewter_museum'),

  // Route 3 / 4 & Mt. Moon
  makeLandmark('mtmoon_center', 'center', 'Mt. Moon Joe-Center', 'joe_center_mtmoon'),
  makeLandmark('mt_moon_w', 'cave', 'Mt. Moon (West)', 'mt_moon'),
  makeLandmark('mt_moon_e', 'cave', 'Mt. Moon (East)', 'mt_moon_east'),

  // Cerulean City & Cape
  makeLandmark('cerulean_center', 'center', 'Cerulean Joe-Center', 'joe_center_cerulean'),
  makeLandmark('cerulean_mart', 'mart', 'Cerulean Joe-Mart', 'joe_mart_cerulean'),
  makeLandmark('cerulean_gym', 'gym', 'Cerulean Gym', 'cerulean_gym'),
  makeLandmark('bike_shop', 'shop', 'Miracle Cycle Bike Shop', 'bike_shop'),
  {
    ...makeLandmark('cerulean_badge_house', 'house', 'Cerulean Badge House', 'cerulean_badge_house'),
    backDoorId: 'cerulean_badge_house_back',
  },
  {
    ...makeLandmark('cerulean_trashed_house', 'house', 'Burgled House', 'cerulean_trashed_house'),
    backDoorId: 'cerulean_trashed_back',
  },
  makeLandmark('bills_cottage', 'house', "Bill's Sea Cottage", 'bills_cottage'),
  makeLandmark('cerulean_cave_ent', 'cave', 'Cerulean Cave', 'cerulean_cave'),

  // Route 5 / 6
  makeLandmark('route5_daycare', 'house', 'Route 5 Daycare', 'route5_daycare'),
  makeLandmark('underground_5_6_n', 'underground', 'Underground Path N (R5)', 'underground_5_6_n'),
  makeLandmark('underground_5_6_s', 'underground', 'Underground Path S (R6)', 'underground_5_6_s'),

  // Vermilion City & Route 11
  makeLandmark('vermilion_center', 'center', 'Vermilion Joe-Center', 'joe_center_vermilion'),
  makeLandmark('vermilion_mart', 'mart', 'Vermilion Joe-Mart', 'joe_mart_vermilion'),
  makeLandmark('vermilion_gym', 'gym', 'Vermilion Gym', 'vermilion_gym'),
  makeLandmark('vermilion_fan_club', 'house', 'Copollamon Fan Club', 'vermilion_fan_club'),
  makeLandmark('ss_anne', 'ship', 'S.S. Anne Pier', 'ss_anne', 3.2),
  makeLandmark('digletts_cave_s', 'cave', "Diglettjoe's Cave (South)", 'digletts_cave_s'),

  // Route 7 / 8
  makeLandmark('underground_7_8_w', 'underground', 'Underground Path W (R7)', 'underground_7_8_w'),
  makeLandmark('underground_7_8_e', 'underground', 'Underground Path E (R8)', 'underground_7_8_e'),

  // Saffron City
  makeLandmark('saffron_center', 'center', 'Saffron Joe-Center', 'joe_center_saffron'),
  makeLandmark('saffron_mart', 'mart', 'Saffron Joe-Mart', 'joe_mart_saffron'),
  makeLandmark('saffron_gym', 'gym', 'Saffron Gym', 'saffron_gym'),
  makeLandmark('fighting_dojo', 'dojo', 'Fighting Dojo', 'fighting_dojo'),
  makeLandmark('silph_co', 'lab', 'Silph Co. HQ', 'silph_co'),

  // Celadon City & Route 16
  makeLandmark('celadon_center', 'center', 'Celadon Joe-Center', 'joe_center_celadon'),
  makeLandmark('celadon_dept', 'mart', 'Celadon Dept. Store', 'celadon_dept'),
  makeLandmark('celadon_corner', 'corner', 'Celadon Game Corner', 'joe_corner'),
  makeLandmark('celadon_prize_exchange', 'prize_exchange', 'Game Corner Prize Exchange', 'joe_corner_prize_room'),
  {
    ...makeLandmark('celadon_mansion', 'house', 'Celadon Condominiums', 'celadon_mansion'),
    backDoorId: 'celadon_mansion_back',
  },
  makeLandmark('celadon_gym', 'gym', 'Celadon Gym', 'celadon_gym'),
  makeLandmark('route16_fly_house', 'house', 'Route 16 Fly House', 'route16_fly_house'),

  // Route 10
  makeLandmark('r10_center', 'center', 'Route 10 Joe-Center', 'joe_center_r10'),
  makeLandmark('rock_tunnel_n', 'cave', 'Rock Tunnel (North)', 'rock_tunnel_n'),
  makeLandmark('rock_tunnel_s', 'cave', 'Rock Tunnel (South)', 'rock_tunnel_s'),
  makeLandmark('power_plant', 'lab', 'Power Plant', 'power_plant'),

  // Lavender Town
  makeLandmark('lavender_center', 'center', 'Lavender Joe-Center', 'joe_center_lavender'),
  makeLandmark('lavender_mart', 'mart', 'Lavender Joe-Mart', 'joe_mart_lavender'),
  makeLandmark('lavender_tower', 'tower', 'Copollamon Tower', 'pokemon_tower'),
  makeLandmark('fuji_house', 'house', "Mr. Fuji's House", 'fuji_house'),

  // Fuchsia City & Safari Zone
  makeLandmark('fuchsia_center', 'center', 'Fuchsia Joe-Center', 'joe_center_fuchsia'),
  makeLandmark('fuchsia_mart', 'mart', 'Fuchsia Joe-Mart', 'joe_mart_fuchsia'),
  makeLandmark('fuchsia_gym', 'gym', 'Fuchsia Gym', 'fuchsia_gym'),
  makeLandmark('warden_house', 'house', "Warden's House", 'warden_house'),
  {
    ...makeLandmark('fuchsia_good_rod_house', 'house', 'Fishing Brother House', 'fuchsia_good_rod_house'),
    backDoorId: 'fuchsia_good_rod_house_back',
  },
  makeLandmark('safari_secret_house', 'house', 'Safari Secret House', 'safari_secret_house'),

  // Seafoam Islands & Cinnabar Island
  makeLandmark('seafoam_islands', 'cave', 'Seafoam Islands (East)', 'seafoam_islands'),
  makeLandmark('seafoam_islands_w', 'cave', 'Seafoam Islands (West)', 'seafoam_islands_w'),
  makeLandmark('cinnabar_center', 'center', 'Cinnabar Joe-Center', 'joe_center_cinnabar'),
  makeLandmark('cinnabar_mart', 'mart', 'Cinnabar Joe-Mart', 'joe_mart_cinnabar'),
  makeLandmark('cinnabar_gym', 'gym', 'Cinnabar Gym', 'cinnabar_gym'),
  makeLandmark('pokemon_mansion', 'lab', 'Copollamon Mansion', 'pokemon_mansion'),
  makeLandmark('cinnabar_lab', 'lab', 'Cinnabar Lab', 'cinnabar_lab'),

  // Victory Road & Indigo Plateau
  makeLandmark('victory_road_s', 'cave', 'Victory Road (South)', 'victory_road_s'),
  makeLandmark('victory_road_n', 'cave', 'Victory Road (North)', 'victory_road_n'),
  makeLandmark('indigo_lobby', 'summit', 'Indigo Plateau League', 'indigo_lobby'),
];

export const KANTO_MAINLAND_POLY = [
  pt(0, 8),
  pt(20, 8),
  pt(80, 54),
  pt(220, 36),
  pt(250, 0),
  pt(310, 0),
  pt(339, 44),
  pt(339, 255),
  pt(280, 259),
  pt(260, 295),
  pt(200, 305),
  pt(160, 305),
  pt(110, 295),
  pt(110, 120),
  pt(80, 198),
  pt(70, 251),
  pt(40, 198),
  pt(0, 187),
];

export const KANTO_ISLANDS = [
  { id: 'cinnabar_island', name: 'Cinnabar Island', ...rectCenter('cinnabar_island'), radius: 14.0, color: '#7c3f34', biome: 'volcanic' },
  { id: 'seafoam_islands', name: 'Seafoam Islands', ...tileToWorld(123, 350), radius: 11.0, color: '#cbd5e1', biome: 'frost' },
  { id: 'silence_peninsula', name: 'Route 13-14 Peninsula', ...rectCenter('route_13'), radius: 12.0, color: '#489b4c', biome: 'meadow' },
  { id: 'cerulean_cave_isle', name: 'Cerulean Cave Isle', ...tileToWorld(223, 47), radius: 6.5, color: '#6d5e8c', biome: 'cave' },
  { id: 'power_plant_isle', name: 'Power Plant Isle', ...tileToWorld(325, 83), radius: 7.5, color: '#eab308', biome: 'electric' },
];

const TOWN_BY_ID = new Map(KANTO_TOWNS.map((t) => [t.id, t]));

function townMapCoords(townId) {
  const t = TOWN_BY_ID.get(townId);
  return { x: t.x, z: t.z, flyX: t.flyX, flyZ: t.flyZ, flyYaw: t.flyYaw };
}

export const KANTO_TOWN_MAP_LOCATIONS = [
  // Cities & Towns (11 Fly destinations)
  {
    id: 'pallet_town',
    name: 'Pallet Town',
    kind: 'town',
    biome: 'Starting Town',
    ...townMapCoords('pallet_town'),
    canFly: true,
    color: '#4ade80',
    icon: '🏘️',
    desc: 'Shades of your journey await! Home to your house, Rival’s house, and Prof. Joe’s Lab.',
    facilities: ["Player's House", "Rival's House", "Prof. Joe's Lab"],
    aliases: ['pallet_town', 'Pallet Town', 'village', 'copolla_village'],
  },
  {
    id: 'viridian_city',
    name: 'Viridian City',
    kind: 'city',
    biome: 'Copolla City',
    ...townMapCoords('viridian_city'),
    canFly: true,
    color: '#16a34a',
    icon: '🌲',
    desc: 'The Eternally Green Paradise. Viridian Gym unlocks once you hold 7 Copolla Gym Badges.',
    facilities: ['Viridian Joe-Center', 'Viridian Joe-Mart', 'Viridian Gym'],
    aliases: ['viridian_city', 'Viridian City', 'viridian_gym'],
    gymLeaderId: 'gym_viridian',
    badgeId: 'earth_badge',
  },
  {
    id: 'pewter_city',
    name: 'Pewter City',
    kind: 'city',
    biome: 'Stone City',
    ...townMapCoords('pewter_city'),
    canFly: true,
    color: '#a8a29e',
    icon: '🪨',
    desc: 'A quiet gray stone city beneath Mt. Moon. Challenge Brock Joe for the Boulder Badge!',
    facilities: ['Pewter Joe-Center', 'Pewter Joe-Mart', 'Pewter Gym', 'Pewter Museum'],
    aliases: ['pewter_city', 'Pewter City', 'pewter_gym'],
    gymLeaderId: 'gym_pewter',
    badgeId: 'boulder_badge',
  },
  {
    id: 'cerulean_city',
    name: 'Cerulean City',
    kind: 'city',
    biome: 'Coastal City',
    ...townMapCoords('cerulean_city'),
    canFly: true,
    color: '#38bdf8',
    icon: '💧',
    desc: 'A mysterious blue aura surrounds Cerulean City. Battle Misty Joe for the Cascade Badge!',
    facilities: ['Cerulean Joe-Center', 'Cerulean Joe-Mart', 'Cerulean Gym', 'Miracle Cycle'],
    aliases: ['cerulean_city', 'Cerulean City', 'cerulean_gym'],
    gymLeaderId: 'gym_cerulean',
    badgeId: 'cascade_badge',
  },
  {
    id: 'vermilion_city',
    name: 'Vermilion City',
    kind: 'city',
    biome: 'Harbor Port',
    ...townMapCoords('vermilion_city'),
    canFly: true,
    color: '#eab308',
    icon: '⚓',
    desc: 'The Port of Exquisite Sunsets. Board the S.S. Anne and challenge Lt. Surge Joe!',
    facilities: ['Vermilion Joe-Center', 'Vermilion Joe-Mart', 'Vermilion Gym', 'Fan Club', 'S.S. Anne'],
    aliases: ['vermilion_city', 'Vermilion City', 'vermilion_gym'],
    gymLeaderId: 'gym_vermilion',
    badgeId: 'thunder_badge',
  },
  {
    id: 'lavender_town',
    name: 'Lavender Town',
    kind: 'town',
    biome: 'Misty Town',
    ...townMapCoords('lavender_town'),
    canFly: true,
    color: '#c084fc',
    icon: '👻',
    desc: 'The Noble Purple Town, home to Copollamon Tower and Mr. Fuji’s Volunteer House.',
    facilities: ['Lavender Joe-Center', 'Lavender Joe-Mart', 'Copollamon Tower', "Mr. Fuji's House"],
    aliases: ['lavender_town', 'Lavender Town', 'lavender_tower'],
  },
  {
    id: 'celadon_city',
    name: 'Celadon City',
    kind: 'city',
    biome: 'Garden Metropolis',
    ...townMapCoords('celadon_city'),
    canFly: true,
    color: '#4ade80',
    icon: '🎰',
    desc: 'City of Rainbow Dreams! Visit the Dept. Store, Game Corner, Condominiums, and Celadon Gym.',
    facilities: ['Celadon Joe-Center', 'Celadon Dept. Store', 'Game Corner', 'Celadon Gym'],
    aliases: ['celadon_city', 'Celadon City', 'celadon_gym', 'joe_corner'],
    gymLeaderId: 'gym_celadon',
    badgeId: 'rainbow_badge',
  },
  {
    id: 'saffron_city',
    name: 'Saffron City',
    kind: 'city',
    biome: 'Central Metropolis',
    ...townMapCoords('saffron_city'),
    canFly: true,
    color: '#ec4899',
    icon: '🏙️',
    desc: 'Shining heart of Copolla crossroads, home to Silph Co., Fighting Dojo, and Sabrina Joe’s Gym!',
    facilities: ['Saffron Joe-Center', 'Saffron Joe-Mart', 'Silph Co.', 'Fighting Dojo', 'Saffron Gym'],
    aliases: ['saffron_city', 'Saffron City', 'saffron_gym'],
    gymLeaderId: 'gym_saffron',
    badgeId: 'marsh_badge',
  },
  {
    id: 'fuchsia_city',
    name: 'Fuchsia City',
    kind: 'city',
    biome: 'Southern City',
    ...townMapCoords('fuchsia_city'),
    canFly: true,
    color: '#a855f7',
    icon: '🥷',
    desc: 'Blossoming southern city bordering the Safari Zone. Earn the Soul Badge at Fuchsia Gym!',
    facilities: ['Fuchsia Joe-Center', 'Fuchsia Joe-Mart', 'Fuchsia Gym', "Warden's House"],
    aliases: ['fuchsia_city', 'Fuchsia City', 'fuchsia_gym'],
    gymLeaderId: 'gym_fuchsia',
    badgeId: 'soul_badge',
  },
  {
    id: 'cinnabar_island',
    name: 'Cinnabar Island',
    kind: 'city',
    biome: 'Volcanic Island',
    ...townMapCoords('cinnabar_island'),
    canFly: true,
    color: '#ef4444',
    icon: '🌋',
    desc: 'Fiery southern isle reached by surfing from Pallet Town or Seafoam. Earn the Volcano Badge!',
    facilities: ['Cinnabar Joe-Center', 'Cinnabar Joe-Mart', 'Cinnabar Gym', 'Copollamon Mansion', 'Cinnabar Lab'],
    aliases: ['cinnabar_island', 'Cinnabar Island', 'cinnabar_gym'],
    gymLeaderId: 'gym_cinnabar',
    badgeId: 'volcano_badge',
  },
  {
    id: 'indigo_plateau',
    name: 'Indigo Plateau',
    kind: 'city',
    biome: 'Copollamon League',
    ...townMapCoords('indigo_plateau'),
    canFly: true,
    color: '#f59e0b',
    icon: '👑',
    desc: 'Ultimate goal of all Copolla Trainers! Requires 8 Gym Badges to challenge the Elite Four.',
    facilities: ['Indigo Plateau League Hall'],
    aliases: ['indigo_plateau', 'Indigo Plateau', 'indigo_league', 'indigo_lobby'],
    gymLeaderId: 'champion_rival',
  },

  // Kanto Routes & Dungeons (21 additional map nodes = 32 total)
  {
    id: 'route_1',
    name: 'Route 1',
    kind: 'route',
    biome: 'Copolla Meadow',
    ...rectCenter('route_1'),
    color: '#22c55e',
    icon: '🌿',
    desc: 'Gentle country path with one-way south ledges linking Pallet Town and Viridian City.',
    encounterZoneIds: ['route_1'],
    aliases: ['route_1', 'Route 1'],
  },
  {
    id: 'route_2',
    name: 'Route 2',
    kind: 'route',
    biome: 'Woodland Trail',
    ...rectCenter('route_2'),
    color: '#4ade80',
    icon: '🌳',
    desc: 'Trail linking Viridian and Pewter around Viridian Forest. East Cut spur leads to Diglettjoe’s Cave.',
    encounterZoneIds: ['route_2'],
    aliases: ['route_2', 'Route 2'],
  },
  {
    id: 'viridian_forest',
    name: 'Viridian Forest',
    kind: 'dungeon',
    biome: 'Dense Forest',
    ...tileToWorld(53, 117),
    color: '#15803d',
    icon: '🪲',
    desc: 'Deep emerald woodland teeming with Bug-types and rare wild Pikajoe.',
    encounterZoneIds: ['viridian_forest'],
    aliases: ['viridian_forest', 'Viridian Forest'],
  },
  {
    id: 'digletts_cave',
    name: "Diglettjoe's Cave",
    kind: 'dungeon',
    biome: 'Subterranean Tunnel',
    ...tileToWorld(62, 99),
    color: '#a16207',
    icon: '🕳️',
    desc: 'Long tunnel carved by Diglettjoe connecting Route 2 near Pewter to Route 11 near Vermilion.',
    encounterZoneIds: ['digletts_cave'],
    aliases: ['digletts_cave', "Diglett's Cave", "Diglettjoe's Cave"],
  },
  {
    id: 'route_3',
    name: 'Route 3',
    kind: 'route',
    biome: 'Foothill Trail',
    ...rectCenter('route_3'),
    color: '#eab308',
    icon: '⛰️',
    desc: 'Winding mountain road east of Pewter City leading up toward Mt. Moon.',
    encounterZoneIds: ['route_3'],
    aliases: ['route_3', 'Route 3'],
  },
  {
    id: 'mt_moon',
    name: 'Mt. Moon',
    kind: 'dungeon',
    biome: 'Mountain Cavern',
    ...tileToWorld(151, 49),
    color: '#78716c',
    icon: '🌙',
    desc: 'Craggy cavern famous for Moon Stones, Clefairyjoe, and ancient Helix/Dome Fossils.',
    encounterZoneIds: ['mt_moon'],
    aliases: ['mt_moon', 'Mt. Moon'],
  },
  {
    id: 'route_4',
    name: 'Route 4',
    kind: 'route',
    biome: 'Highland Slope',
    ...rectCenter('route_4'),
    color: '#ca8a04',
    icon: '🪨',
    desc: 'One-way ledge descent from Mt. Moon eastward into Cerulean City.',
    encounterZoneIds: ['route_4'],
    aliases: ['route_4', 'Route 4'],
  },
  {
    id: 'route_24',
    name: 'Route 24 · Nugget Bridge',
    kind: 'route',
    biome: 'Northern Bridge',
    ...rectCenter('route_24'),
    color: '#2dd4bf',
    icon: '🌉',
    desc: 'Iconic five-trainer gauntlet bridge north of Cerulean City.',
    encounterZoneIds: ['route_24'],
    aliases: ['route_24', 'Route 24', 'Route 24 · Nugget Bridge'],
  },
  {
    id: 'route_25',
    name: 'Route 25 · Sea Cottage',
    kind: 'route',
    biome: 'Northern Cape',
    ...rectCenter('route_25'),
    color: '#14b8a6',
    icon: '🏡',
    desc: 'Scenic coastal headland leading to Bill Joe’s Sea Cottage.',
    encounterZoneIds: ['route_25'],
    aliases: ['route_25', 'Route 25', 'Route 25 · Sea Cottage'],
  },
  {
    id: 'cerulean_cave',
    name: 'Cerulean Cave',
    kind: 'dungeon',
    biome: 'Mystic Grotto',
    ...tileToWorld(224, 47),
    color: '#9333ea',
    icon: '🔮',
    desc: 'Post-Champion grotto across Cerulean River where Lv.70 Mewtwojoe slumbers.',
    encounterZoneIds: ['cerulean_cave'],
    aliases: ['cerulean_cave', 'Cerulean Cave'],
  },
  {
    id: 'route_5',
    name: 'Route 5',
    kind: 'route',
    biome: 'Meadow Corridor',
    ...rectCenter('route_5'),
    color: '#22c55e',
    icon: '🌼',
    desc: 'Southbound road from Cerulean housing the Copollamon Daycare and Underground Path.',
    encounterZoneIds: ['route_5'],
    aliases: ['route_5', 'Route 5'],
  },
  {
    id: 'route_6',
    name: 'Route 6',
    kind: 'route',
    biome: 'Harbor Approach',
    ...rectCenter('route_6'),
    color: '#16a34a',
    icon: '🌿',
    desc: 'Verdant lane connecting Saffron City and the Underground Path south to Vermilion.',
    encounterZoneIds: ['route_6'],
    aliases: ['route_6', 'Route 6'],
  },
  {
    id: 'route_7',
    name: 'Route 7',
    kind: 'route',
    biome: 'Urban Grass',
    ...rectCenter('route_7'),
    color: '#4ade80',
    icon: '🏙️',
    desc: 'Short avenue linking Celadon City and Saffron City.',
    encounterZoneIds: ['route_7'],
    aliases: ['route_7', 'Route 7'],
  },
  {
    id: 'route_8',
    name: 'Route 8',
    kind: 'route',
    biome: 'East Meadow',
    ...rectCenter('route_8'),
    color: '#22c55e',
    icon: '🌾',
    desc: 'Grassland route between Saffron City and Lavender Town.',
    encounterZoneIds: ['route_8'],
    aliases: ['route_8', 'Route 8'],
  },
  {
    id: 'route_9',
    name: 'Route 9',
    kind: 'route',
    biome: 'Rocky Trail',
    ...rectCenter('route_9'),
    color: '#a16207',
    icon: '🥾',
    desc: 'Cut-gated mountain trail heading east from Cerulean toward Rock Tunnel.',
    encounterZoneIds: ['route_9'],
    aliases: ['route_9', 'Route 9'],
  },
  {
    id: 'rock_tunnel',
    name: 'Route 10 · Rock Tunnel',
    kind: 'dungeon',
    biome: 'Pitch-Black Cave',
    ...rectCenter('route_10'),
    color: '#57534e',
    icon: '🔦',
    desc: 'Dark cavern between Route 9 and Lavender Town. Use HM05 Flash to light the way!',
    encounterZoneIds: ['route_10_rock_tunnel', 'rock_tunnel'],
    aliases: ['rock_tunnel', 'route_10', 'route_10_rock_tunnel', 'Route 10 · Rock Tunnel'],
  },
  {
    id: 'power_plant',
    name: 'Power Plant',
    kind: 'dungeon',
    biome: 'Electric Facility',
    ...tileToWorld(326, 83),
    color: '#facc15',
    icon: '⚡',
    desc: 'Abandoned substation off Route 10 River where Legendary Zapdosjoe nests.',
    encounterZoneIds: ['power_plant'],
    aliases: ['power_plant', 'Power Plant'],
  },
  {
    id: 'pokemon_tower',
    name: 'Copollamon Tower',
    kind: 'dungeon',
    biome: 'Spectral Shrine',
    ...tileToWorld(334, 121),
    color: '#7c3aed',
    icon: '🕯️',
    desc: 'Seven-story memorial in Lavender Town haunted by Gastlyjoe and Haunterjoe.',
    encounterZoneIds: ['pokemon_tower', 'lavender_tower'],
    aliases: ['pokemon_tower', 'lavender_tower', 'Pokemon Tower', 'Copollamon Tower'],
  },
  {
    id: 'route_11',
    name: 'Route 11',
    kind: 'route',
    biome: 'Coastal Scrub',
    ...rectCenter('route_11'),
    color: '#eab308',
    icon: '🌊',
    desc: 'Route stretching east from Vermilion City toward Silence Bridge and Diglettjoe’s Cave.',
    encounterZoneIds: ['route_11'],
    aliases: ['route_11', 'Route 11'],
  },
  {
    id: 'route_12_15',
    name: 'Route 12–15 · Silence Bridge',
    kind: 'route',
    biome: 'Coastal Boardwalk',
    ...rectCenter('route_12'),
    color: '#10b981',
    icon: '🪈',
    desc: 'Long seaside boardwalk south of Lavender Town blocked by a sleeping Snorlajoe.',
    encounterZoneIds: ['route_12_15'],
    aliases: ['route_12_15', 'Route 12-15 · Silence Bridge', 'silence_bridge'],
  },
  {
    id: 'route_16_18',
    name: 'Route 16–18 · Cycling Road',
    kind: 'route',
    biome: 'Elevated Causeway',
    ...rectCenter('route_17'),
    color: '#f97316',
    icon: '🚴',
    desc: 'Sweeping downhill cycling highway linking Celadon City to Fuchsia City.',
    encounterZoneIds: ['route_16_18', 'cycling_road'],
    aliases: ['route_16_18', 'cycling_road', 'Cycling Road', 'Route 16-18 · Cycling Road'],
  },
  {
    id: 'safari_zone',
    name: 'Safari Zone',
    kind: 'dungeon',
    biome: 'Wildlife Preserve',
    ...tileToWorld(178, 273),
    color: '#84cc16',
    icon: '🦒',
    desc: 'Rare preserve north of Fuchsia holding HM03 Surf and the Warden’s Gold Teeth.',
    encounterZoneIds: ['safari_zone'],
    aliases: ['safari_zone', 'Safari Zone'],
  },
  {
    id: 'seafoam_islands',
    name: 'Seafoam Islands',
    kind: 'dungeon',
    biome: 'Glacial Sea Cavern',
    ...tileToWorld(123, 350),
    color: '#67e8f9',
    icon: '❄️',
    desc: 'Twin icy sea caverns on Route 20 where Legendary Articunojoe roosts.',
    encounterZoneIds: ['seafoam_islands', 'route_19_21_water'],
    aliases: ['seafoam_islands', 'Seafoam Islands', 'sea_routes_seafoam'],
  },
  {
    id: 'route_21',
    name: 'Route 21 · Sea Route',
    kind: 'route',
    biome: 'Southern Sea & Isle',
    ...rectCenter('route_21'),
    color: '#0ea5e9',
    icon: '🌊',
    desc: 'Open surf route connecting Pallet Town’s southern beach to Cinnabar Island.',
    encounterZoneIds: ['route_19_21_water', 'route_21_grass'],
    aliases: ['route_21', 'route_21_sea', 'Route 21'],
  },
  {
    id: 'pokemon_mansion',
    name: 'Copollamon Mansion',
    kind: 'dungeon',
    biome: 'Ruined Lab',
    ...tileToWorld(56, 345),
    color: '#991b1b',
    icon: '🏚️',
    desc: 'Burned-out Cinnabar mansion holding research logs and Blaine Joe’s Secret Key.',
    encounterZoneIds: ['pokemon_mansion'],
    aliases: ['pokemon_mansion', 'Pokemon Mansion', 'Copollamon Mansion'],
  },
  {
    id: 'route_22',
    name: 'Route 22',
    kind: 'route',
    biome: 'Western Foothills',
    ...rectCenter('route_22'),
    color: '#ca8a04',
    icon: '⚔️',
    desc: 'Foothill path west of Viridian City where your Rival tests your early team.',
    encounterZoneIds: ['route_22'],
    aliases: ['route_22', 'Route 22'],
  },
  {
    id: 'victory_road',
    name: 'Route 23 · Victory Road',
    kind: 'dungeon',
    biome: 'Championship Cavern',
    ...rectCenter('route_23'),
    color: '#d97706',
    icon: '🔥',
    desc: 'Grueling alpine road & Strength cavern before Indigo Plateau. Roost of Moltresjoe!',
    encounterZoneIds: ['route_23', 'victory_road'],
    aliases: ['victory_road', 'route_23', 'Victory Road', 'Route 23 · Victory Road'],
  },
];

// Boundary walls are enforced directly by pokeredWorldGrid.js tile collision
export const KANTO_BOUNDARY_WALLS = [];

export const KANTO_WALKABLE_POCKETS = [];

// Summary Surf Zones (actual water walkability is enforced by pokeredWorldGrid.js TILE_CODES.WATER)
export const KANTO_SURF_ZONES = [
  {
    id: 'surf_southern_sea',
    name: 'Southern Copolla Sea (Routes 19-21)',
    rects: [
      { minX: -168, maxX: -140, minZ: 100, maxZ: 252 },
      { minX: -168, maxX: 28, minZ: 176, maxZ: 252 },
    ],
  },
  {
    id: 'surf_cerulean_river',
    name: 'Cerulean River (To Cerulean Cave Isle)',
    rects: [
      { minX: 70, maxX: 112, minZ: -202, maxZ: -176 },
    ],
  },
  {
    id: 'surf_route10_river',
    name: 'Route 10 River (To Power Plant Isle)',
    rects: [
      { minX: 210, maxX: 238, minZ: -166, maxZ: -120 },
    ],
  },
];

export function isInsideWalkableFootprint(x, z, extraMargin = 0) {
  const { tx, tz } = worldToTile(x, z);
  if (canWalkPokeredTile(tx, tz)) return true;
  const m = Number.isFinite(extraMargin) && extraMargin > 0 ? extraMargin : 0;
  if (m <= 0) return false;
  const span = Math.ceil(m / TILE_SIZE);
  const half = TILE_SIZE * 0.5;
  for (let dz = -span; dz <= span; dz++) {
    for (let dx = -span; dx <= span; dx++) {
      const ntx = tx + dx;
      const ntz = tz + dz;
      if (!canWalkPokeredTile(ntx, ntz)) continue;
      const c = tileToWorld(ntx, ntz);
      const cx = Math.max(c.x - half, Math.min(c.x + half, x));
      const cz = Math.max(c.z - half, Math.min(c.z + half, z));
      if (Math.hypot(x - cx, z - cz) <= m) return true;
    }
  }
  return false;
}

export function isInsideSurfZone(x, z) {
  const { tx, tz } = worldToTile(x, z);
  return getPokeredTile(tx, tz) === TILE_CODES.WATER;
}

export function isBlockedByBoundaryWall(x, z, radius = 0.36) {
  const rad = Number.isFinite(radius) ? Math.max(0, radius) : 0.36;
  const { tx, tz } = worldToTile(x, z);
  const isWallCode = (code) =>
    code === TILE_CODES.VOID ||
    code === TILE_CODES.TREE ||
    code === TILE_CODES.CLIFF ||
    code === TILE_CODES.FENCE ||
    code === TILE_CODES.BUILDING;
  if (rad <= 0) {
    return isWallCode(getPokeredTile(tx, tz));
  }
  const half = TILE_SIZE * 0.5;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ntx = tx + dx;
      const ntz = tz + dz;
      if (!isWallCode(getPokeredTile(ntx, ntz))) continue;
      const c = tileToWorld(ntx, ntz);
      const cx = Math.max(c.x - half, Math.min(c.x + half, x));
      const cz = Math.max(c.z - half, Math.min(c.z + half, z));
      const ddx = x - cx;
      const ddz = z - cz;
      if (ddx * ddx + ddz * ddz < rad * rad) return true;
    }
  }
  return false;
}
