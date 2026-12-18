import { POKERED_MAP_RECTS, tileToWorld } from './pokeredWorldGrid.js';

const MAP_RECT_BY_KEY = new Map(POKERED_MAP_RECTS.map((m) => [m.key, m]));

function mapPt(mapKey, lx, lz) {
  const m = MAP_RECT_BY_KEY.get(mapKey);
  if (!m) throw new Error(`Unknown pokered mapKey: ${mapKey}`);
  const p = tileToWorld(m.tx + lx, m.tz + lz);
  return {
    x: Number(p.x.toFixed(2)),
    z: Number(p.z.toFixed(2)),
  };
}

function mapEntityPos(mapKey, lx, lz) {
  const p = mapPt(mapKey, lx, lz);
  return { pos: { x: p.x, z: p.z }, x: p.x, z: p.z };
}

/**
 * Canonical Pokemon Red overworld SPRITE_POKE_BALL item balls (9 total)
 * matching scripts/pokered_cache/data/maps/objects/Route*.asm 1:1.
 */
export const POKERED_EXTRA_ITEM_ORBS = [
  {
    id: 'orb_r2_moonstone',
    zone: 'Route 2',
    ...mapEntityPos('Route2', 13, 54),
    itemId: 'moon_stone',
    qty: 1,
  },
  {
    id: 'orb_r2_rarecandy',
    zone: 'Route 2',
    ...mapEntityPos('Route2', 13, 45),
    itemId: 'rare_candy',
    qty: 1,
  },
  {
    id: 'orb_r4_greatball',
    zone: 'Route 4',
    ...mapEntityPos('Route4', 57, 3),
    itemId: 'great_joeball',
    qty: 2,
  },
  {
    id: 'orb_r9_escaperope',
    zone: 'Route 9',
    ...mapEntityPos('Route9', 10, 15),
    itemId: 'escape_rope',
    qty: 1,
  },
  {
    id: 'orb_r12_payday',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 14, 35),
    itemId: 'tm04_pay_day',
    qty: 1,
  },
  {
    id: 'orb_r12_rarecandy',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 5, 89),
    itemId: 'rare_candy',
    qty: 1,
  },
  {
    id: 'orb_r15_lotuswhip',
    zone: 'Route 15',
    ...mapEntityPos('Route15', 18, 5),
    itemId: 'tm01_lotus_whip',
    qty: 1,
  },
  {
    id: 'orb_r24_voltsurge',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 10, 5),
    itemId: 'tm02_volt_surge',
    qty: 1,
  },
  {
    id: 'orb_r25_dracopulse',
    zone: 'Route 25',
    ...mapEntityPos('Route25', 22, 2),
    itemId: 'tm03_draco_pulse',
    qty: 1,
  },
];

/**
 * Canonical Pokemon Red overworld hidden items across Kanto cities and routes
 * for Joe-Finder (placed on walkable tiles adjacent d<=1 to solid props where needed).
 */
export const POKERED_EXTRA_HIDDEN_ITEMS = [
  {
    id: 'hidden_viridian_potion',
    zone: 'Viridian City',
    ...mapPt('ViridianCity', 15, 4),
    itemId: 'potion',
    qty: 1,
    hint: 'Tucked beside the cuttable tree in northern Viridian City.',
  },
  {
    id: 'hidden_cerulean_rarecandy',
    zone: 'Cerulean City',
    ...mapPt('CeruleanCity', 26, 7),
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Buried in the northwest corner of the Burgled House backyard in Cerulean City.',
  },
  {
    id: 'hidden_vermilion_ether',
    zone: 'Vermilion City',
    ...mapPt('VermilionCity', 15, 19),
    itemId: 'ether',
    qty: 1,
    hint: 'Tucked beside the shoreline tree near Vermilion City’s harbor dock.',
  },
  {
    id: 'hidden_celadon_ether',
    zone: 'Celadon City',
    ...mapPt('CeladonCity', 48, 16),
    itemId: 'ether',
    qty: 1,
    hint: 'Concealed at the end of the eastern hedge alley in Celadon City.',
  },
  {
    id: 'hidden_r4_greatball',
    zone: 'Route 4',
    ...mapPt('Route4', 40, 3),
    itemId: 'great_joeball',
    qty: 1,
    hint: 'Resting on the upper plateau along Route 4 east of Mt. Moon.',
  },
  {
    id: 'hidden_r9_ether',
    zone: 'Route 9',
    ...mapPt('Route9', 15, 7),
    itemId: 'ether',
    qty: 1,
    hint: 'Wedged beside the rocky ledge outcrop along Route 9.',
  },
  {
    id: 'hidden_r10_superpotion',
    zone: 'Route 10',
    ...mapPt('Route10', 7, 18),
    itemId: 'super_potion',
    qty: 1,
    hint: 'Tucked beside the ledge just outside Rock Tunnel’s northern entrance.',
  },
  {
    id: 'hidden_r10_ether',
    zone: 'Route 10',
    ...mapPt('Route10', 15, 53),
    itemId: 'ether',
    qty: 1,
    hint: 'Hidden near the eastern trees outside Rock Tunnel’s southern exit on Route 10.',
  },
  {
    id: 'hidden_r11_escaperope',
    zone: 'Route 11',
    ...mapPt('Route11', 49, 5),
    itemId: 'escape_rope',
    qty: 1,
    hint: 'Coiled beneath the lone tree east of Vermilion along Route 11.',
  },
  {
    id: 'hidden_r12_hyperpotion',
    zone: 'Route 12 · Silence Bridge',
    ...mapPt('Route12', 1, 63),
    itemId: 'hyper_potion',
    qty: 1,
    hint: 'Tucked into the quiet western clearing beside Silence Bridge on Route 12.',
  },
  {
    id: 'hidden_r13_rarecandy',
    zone: 'Route 13',
    ...mapPt('Route13', 1, 13),
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Concealed in the far-west dead-end inside Route 13’s fence maze.',
  },
  {
    id: 'hidden_r13_ether',
    zone: 'Route 13',
    ...mapPt('Route13', 17, 13),
    itemId: 'ether',
    qty: 1,
    hint: 'Hidden inside a central dead-end pocket of Route 13’s fence maze.',
  },
  {
    id: 'hidden_r17_rarecandy',
    zone: 'Route 17 · Cycling Road',
    ...mapPt('Route17', 15, 14),
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Hidden in the northern roadside grass along Cycling Road.',
  },
  {
    id: 'hidden_r17_fullrestore',
    zone: 'Route 17 · Cycling Road',
    ...mapPt('Route17', 14, 68),
    itemId: 'full_restore',
    qty: 1,
    hint: 'Tucked along the eastern lane halfway down Cycling Road.',
  },
  {
    id: 'hidden_r17_ether',
    zone: 'Route 17 · Cycling Road',
    ...mapPt('Route17', 17, 98),
    itemId: 'ether',
    qty: 1,
    hint: 'Nestling among the eastern flowers along lower Cycling Road.',
  },
  {
    id: 'hidden_r17_revive',
    zone: 'Route 17 · Cycling Road',
    ...mapPt('Route17', 9, 121),
    itemId: 'revive',
    qty: 1,
    hint: 'Resting on the open rest stop near the bottom of Cycling Road.',
  },
  {
    id: 'hidden_r17_maxrepel',
    zone: 'Route 17 · Cycling Road',
    ...mapPt('Route17', 8, 140),
    itemId: 'max_repel',
    qty: 1,
    hint: 'Dropped near the southern boardwalk exit of Cycling Road.',
  },
  {
    id: 'hidden_r23_ultraball',
    zone: 'Victory Road',
    ...mapPt('Route23', 10, 44),
    itemId: 'ultra_joeball',
    qty: 1,
    hint: 'Concealed beside the stone statue along Route 23’s badge gauntlet.',
  },
  {
    id: 'hidden_r23_fullrestore',
    zone: 'Victory Road',
    ...mapPt('Route23', 18, 70),
    itemId: 'full_restore',
    qty: 1,
    hint: 'Tucked beside the eastern stone pillars north of Route 23’s badge river.',
  },
  {
    id: 'hidden_r23_maxpotion',
    zone: 'Victory Road',
    ...mapPt('Route23', 9, 90),
    itemId: 'max_potion',
    qty: 1,
    hint: 'Resting on the tiny mid-river island along Route 23’s badge river.',
  },
  {
    id: 'hidden_r25_ether',
    zone: 'Route 25',
    ...mapPt('Route25', 38, 4),
    itemId: 'ether',
    qty: 1,
    hint: 'Tucked along the northern flowerbed fence west of Bill’s Cottage.',
  },
  {
    id: 'hidden_r25_rarecandy',
    zone: 'Route 25',
    ...mapPt('Route25', 52, 4),
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Hidden beside the north fence just east of Bill’s Cottage.',
  },
];
