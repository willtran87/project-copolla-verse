/**
 * Music track selection for areas, interiors and trainers.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../engine/audio.js';
import { G } from './context.js';
import { state } from './state.js';

export function getOverworldTrack(zoneName = '') {
  if (state.surfActive) return 'surfing';
  if (state.bikeActive) return 'bikeRiding';
  const z = String(zoneName || '').toLowerCase();
  // Explicit route numbers match pret/pokered data/maps/songs.asm before landmark substrings
  if (/\broute\s*23\b/.test(z)) return 'indigo';
  if (/\broute\s*(?:24|25)\b/.test(z) || z.includes('nugget bridge') || z.includes('sea cottage')) {
    return 'routes2';
  }
  if (/\broute\s*(?:1[1-5])\b/.test(z) || z.includes('silence')) return 'routes4';
  if (/\broute\s*[12]\b/.test(z)) return 'route1';
  if (/\broute\s*(?:[3-9]|10|1[6-9]|2[0-2])\b/.test(z) || z.includes('cycling road') || z.includes('sea route')) {
    return 'routes3';
  }
  if (z.includes('safari zone')) return 'safariZone';
  if (z.includes('viridian forest') || z.includes('diglett') || z.includes('seafoam')) return 'forest';
  if (z.includes('vermilion harbor') || z.includes('s.s. anne') || z.includes('ss anne')) {
    return 'ssAnne';
  }
  if (z.includes('mt. moon') || z.includes('mt moon') || z.includes('rock tunnel') || z.includes('victory road')) {
    return 'dungeon3';
  }
  if (z.includes('power plant') || z.includes('cerulean cave')) return 'cave';
  if (z.includes('indigo plateau') || z.includes('pokemon league') || z.includes('copollamon league')) return 'indigo';
  if (z.includes('lavender') || z.includes('pokemon tower') || z.includes('copollamon tower')) return 'lavender';
  if (z.includes('cinnabar')) return 'cinnabar';
  if (z.includes('pallet')) return 'pallet';
  if (z.includes('viridian') || z.includes('pewter') || z.includes('saffron')) return 'city';
  if (z.includes('cerulean') || z.includes('fuchsia')) return 'cerulean';
  if (z.includes('vermilion')) return 'vermilion';
  if (z.includes('celadon')) return 'celadon';
  if (z.includes('route')) return 'routes3';
  return 'route1';
}

const INTERIOR_TRACKS = {
  indigo_league: 'gym',
  indigo_lobby: 'indigo',
  brunos_room: 'cave',
  agathas_room: 'pokemonTower',
  lances_room: 'indigo',
  champions_room: 'indigo',
  hall_of_fame: 'hallOfFame',
  prof_lab: 'lab',
  joe_center: 'center',
  joe_mart: 'center',
  joe_corner: 'gamecorner',
  joe_corner_prize_room: 'celadon',
  pokemon_tower: 'pokemonTower',
  silph_co: 'silphCo',
  pokemon_mansion: 'cinnabarMansion',
  rival_house: 'pallet',
  house_1f: 'pallet',
  bedroom_2f: 'pallet',
  ss_anne: 'ssAnne',
  rocket_hideout: 'cave',
  mt_moon: 'dungeon3',
  rock_tunnel: 'dungeon3',
  digletts_cave: 'forest',
  viridian_forest: 'forest',
  victory_road: 'dungeon3',
  cerulean_cave: 'cave',
  seafoam_islands: 'forest',
  underground_5_6: 'route1',
  underground_7_8: 'route1',
  power_plant: 'cave',
  pewter_museum: 'city',
  pewter_museum_2f: 'city',
  bike_shop: 'cerulean',
  vermilion_fan_club: 'vermilion',
  fighting_dojo: 'city',
  celadon_dept: 'center',
  celadon_dept_2f: 'center',
  celadon_dept_3f: 'center',
  celadon_dept_4f: 'center',
  celadon_dept_5f: 'center',
  celadon_dept_roof: 'center',
  celadon_dept_elevator: 'center',
  celadon_mansion: 'celadon',
  celadon_mansion_2f: 'celadon',
  celadon_mansion_3f: 'celadon',
  celadon_mansion_roof: 'celadon',
  celadon_mansion_roof_house: 'celadon',
  warden_house: 'cerulean',
  cinnabar_lab: 'cinnabar',
  cinnabar_lab_trade_room: 'cinnabar',
  cinnabar_lab_metronome_room: 'cinnabar',
  cinnabar_lab_fossil_room: 'cinnabar',
  fuji_house: 'lavender',
  bills_cottage: 'cerulean',
  route16_fly_house: 'celadon',
  route2_aide_house: 'city',
  route5_daycare: 'city',
  safari_secret_house: 'safariZone',
  cerulean_trashed_house: 'cerulean',
  safari_zone_gate: 'cerulean',
  safari_zone_center: 'safariZone',
  safari_zone_east: 'safariZone',
  safari_zone_north: 'safariZone',
  safari_zone_west: 'safariZone',
  safari_zone_center_rest_house: 'safariZone',
  safari_zone_east_rest_house: 'safariZone',
  safari_zone_north_rest_house: 'safariZone',
  safari_zone_west_rest_house: 'safariZone',
  vermilion_dock: 'ssAnne',
  viridian_school_house: 'city',
  viridian_nickname_house: 'city',
  pewter_nidoran_house: 'city',
  pewter_speech_house: 'city',
  cerulean_trade_house: 'cerulean',
  cerulean_badge_house: 'city',
  vermilion_pidgey_house: 'vermilion',
  vermilion_old_rod_house: 'cerulean',
  vermilion_trade_house: 'vermilion',
  lavender_cubone_house: 'lavender',
  name_raters_house: 'cerulean',
  celadon_diner: 'celadon',
  celadon_chief_house: 'celadon',
  celadon_hotel: 'celadon',
  fuchsia_bills_grandpas_house: 'cerulean',
  fuchsia_meeting_room: 'cerulean',
  fuchsia_good_rod_house: 'cerulean',
  copycats_house_1f: 'city',
  copycats_house_2f: 'city',
  saffron_pidgey_house: 'city',
  mr_psychics_house: 'city',
  route12_super_rod_house: 'celadon',
  viridian_forest_south_gate: 'city',
  viridian_forest_north_gate: 'city',
  route2_gate: 'city',
  digletts_cave_route2: 'forest',
  digletts_cave_route11: 'forest',
  underground_path_route5: 'city',
  underground_path_route6: 'city',
  underground_path_route7: 'city',
  underground_path_route8: 'city',
  route5_gate: 'city',
  route6_gate: 'city',
  route7_gate: 'city',
  route8_gate: 'city',
  route11_gate_1f: 'vermilion',
  route11_gate_2f: 'vermilion',
  route12_gate_1f: 'city',
  route12_gate_2f: 'city',
  route15_gate_1f: 'city',
  route15_gate_2f: 'city',
  route16_gate_1f: 'city',
  route16_gate_2f: 'city',
  route18_gate_1f: 'city',
  route18_gate_2f: 'city',
  route22_gate: 'forest',
  trade_center: 'celadon',
  colosseum: 'celadon',
};

// Prefix rules (checked in order) so every floor/wing of a multi-room dungeon shares its Gen 1 BGM.
const INTERIOR_TRACK_PREFIXES = [
  ['ss_anne', 'ssAnne'],
  ['silph_co', 'silphCo'],
  ['pokemon_tower', 'pokemonTower'],
  ['pokemon_mansion', 'cinnabarMansion'],
  ['rocket_hideout', 'cave'],
  ['mt_moon', 'dungeon3'],
  ['rock_tunnel', 'dungeon3'],
  ['digletts_cave', 'forest'],
  ['victory_road', 'dungeon3'],
  ['cerulean_cave', 'cave'],
  ['seafoam_islands', 'forest'],
  ['power_plant', 'cave'],
  ['hall_of_fame', 'hallOfFame'],
];

export function getInteriorTrack(roomId = '') {
  const id = String(roomId || '');
  if (id.endsWith('_gym')) return 'gym';
  for (const [prefix, track] of INTERIOR_TRACK_PREFIXES) {
    if (id.startsWith(prefix)) return track;
  }
  return INTERIOR_TRACKS[id] || 'pallet';
}

// Gen 1 trainer-sight jingle: rival / evil / female / male variants.
const EVIL_TRAINER_RE = /rocket|burglar|scientist|channeler|juggler|giovanni|biker|cue_?ball/i;

const FEMALE_TRAINER_RE = /lass|jr_?trainer_?f|cooltrainer_?f|beauty|swimmer_?f|girl|waitress|\bf\b|_f_|female|erika|sabrina|misty|lorelei|agatha/i;

export function getTrainerEncounterTrack(trainer) {
  if (!trainer) return 'meetmaletrainer';
  if (trainer.encounterMusic) return trainer.encounterMusic;
  const id = String(trainer.id || '');
  if (id.startsWith('rival') && id !== 'champion_rival') return 'meetrival';
  const tag = `${trainer.trainerClass || ''} ${trainer.title || ''} ${id}`;
  if (EVIL_TRAINER_RE.test(tag)) return 'meeteviltrainer';
  if (FEMALE_TRAINER_RE.test(tag)) return 'meetfemaletrainer';
  return 'meetmaletrainer';
}

export function getTrainerBattleTrack(trainer) {
  if (trainer?.battleMusic) return trainer.battleMusic;
  if (trainer?.id === 'champion_rival' || trainer?.isChampion) return 'champion';
  if (trainer?.isGymLeader || String(trainer?.id || '').startsWith('e4_')) return 'gymbattle';
  return 'trainerbattle';
}

export function restoreAreaMusic() {
  if (state.mode === 'INTERIOR') audio.playMusic(getInteriorTrack(state.locationId));
  else if (state.mode === 'OVERWORLD') audio.playMusic(getOverworldTrack(G.hud.zoneName));
}
