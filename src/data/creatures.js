import { GEN1_EXTRA_SPECIES } from './gen1DexExtra.js';
import { POKERED_GEN1_DATA } from './pokeredGen1Data.js';
import { TYPE_COLORS } from './types.js';
import { sanitizeDisplayText } from './textSafety.js';

const VALID_STATUSES = new Set(['burn', 'paralyze', 'poison', 'toxic', 'freeze', 'sleep']);
let _canonicalMovesById = null;

function getCanonicalMovesById() {
  if (_canonicalMovesById) return _canonicalMovesById;
  const map = new Map();
  for (const tm of Object.values(TM_MOVES)) {
    if (tm?.move?.id && !map.has(tm.move.id)) map.set(tm.move.id, tm.move);
  }
  for (const sp of Object.values(SPECIES)) {
    for (const m of [...(sp?.startMoves || []), ...(sp?.moves || [])]) {
      if (m?.id && !map.has(m.id)) map.set(m.id, m);
    }
    for (const entry of sp?.learnset || []) {
      if (entry?.move?.id && !map.has(entry.move.id)) map.set(entry.move.id, entry.move);
    }
  }
  _canonicalMovesById = map;
  return map;
}

function finitePosStat(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
}

function clampStage(val) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(-6, Math.min(6, Math.trunc(n))) : 0;
}

function sanitizeCreatureMove(m, sp, fallbackIdx) {
  const moveId = typeof m.id === 'string' ? m.id : null;
  const tmMatch = moveId ? Object.values(TM_MOVES).find((tm) => tm.move.id === moveId)?.move : null;
  const learnMatch = moveId ? sp?.learnset?.find((e) => e.move?.id === moveId)?.move : null;
  const template =
    (moveId && sp?.startMoves?.find((sm) => sm.id === moveId)) ||
    (moveId && sp?.moves?.find((sm) => sm.id === moveId)) ||
    learnMatch ||
    tmMatch ||
    (moveId ? getCanonicalMovesById().get(moveId) : null) ||
    (!moveId ? sp?.moves?.[fallbackIdx] : null) ||
    null;

  if (template) {
    const tplMaxPp = finitePosStat(template.maxPp, 15);
    const rawMaxPp = Number(m.maxPp);
    const maxPp = Number.isFinite(rawMaxPp) && rawMaxPp >= 1 ? Math.min(64, Math.floor(rawMaxPp)) : tplMaxPp;
    const rawPp = m.pp === undefined || m.pp === null ? maxPp : Number(m.pp);
    const pp = Number.isFinite(rawPp) ? Math.min(maxPp, Math.max(0, Math.floor(rawPp))) : maxPp;
    // Derive canonical move metadata (name, type, power, accuracy, desc) strictly from the template.
    return normalizeMoveCategory({ ...template, maxPp, pp }, sp);
  }

  const rawMaxPp = Number(m.maxPp);
  const maxPp = Number.isFinite(rawMaxPp) && rawMaxPp >= 1 ? Math.min(64, Math.floor(rawMaxPp)) : 15;
  const rawPp = m.pp === undefined || m.pp === null ? maxPp : Number(m.pp);
  const pp = Number.isFinite(rawPp) ? Math.min(maxPp, Math.max(0, Math.floor(rawPp))) : maxPp;
  const sanitized = { ...m, maxPp, pp };
  if (typeof sanitized.name === 'string') {
    sanitized.name = sanitizeDisplayText(sanitized.name, 24) || 'Tackle';
  }
  if (sanitized.type !== undefined) {
    sanitized.type = typeof sanitized.type === 'string' && TYPE_COLORS[sanitized.type] ? sanitized.type : 'Normal';
  }
  if (typeof sanitized.desc === 'string') {
    sanitized.desc = sanitizeDisplayText(sanitized.desc, 160);
  }
  return normalizeMoveCategory(sanitized, sp);
}

export const NATURES = {
  adamant: { id: 'adamant', name: 'Adamant', up: 'atk', down: 'spAtk' },
  modest: { id: 'modest', name: 'Modest', up: 'spAtk', down: 'atk' },
  bold: { id: 'bold', name: 'Bold', up: 'def', down: 'atk' },
  calm: { id: 'calm', name: 'Calm', up: 'spDef', down: 'atk' },
  jolly: { id: 'jolly', name: 'Jolly', up: 'spd', down: 'spAtk' },
  timid: { id: 'timid', name: 'Timid', up: 'spd', down: 'atk' },
  brave: { id: 'brave', name: 'Brave', up: 'atk', down: 'spd' },
  stoic: { id: 'stoic', name: 'Stoic', up: null, down: null },
};

export const NATURE_LIST = Object.values(NATURES);

export function resolveNature(nature) {
  if (!nature) return NATURES.stoic;
  if (typeof nature === 'object' && nature.id) {
    return NATURES[nature.id] || nature;
  }
  const key = String(nature).trim().toLowerCase();
  return NATURES[key] || NATURES.stoic;
}

export const CORE_SPECIES = {
  bulbajoe: {
    id: 'bulbajoe',
    number: '001',
    name: 'Bulbajoe',
    speciesTitle: 'Seed Joe',
    heightM: 0.7,
    weightKg: 6.9,
    type: 'Grass',
    types: ['Grass', 'Poison'],
    isStarter: true,
    modelUrl: '/models/creatures/bulbajoe.glb',
    targetHeight: 0.86,
    catchRate: 0.75,
    habitat: "Pallet Town · Prof. Joe's Lab & Route 25 · Sea Cottage",
    lore: 'A strange seed was planted on its back at birth. The plant sprouts and grows with this Bulbajoe—all while keeping Joe’s calmest smile.',
    baseStats: { hp: 64, atk: 54, def: 62, spAtk: 66, spDef: 66, spd: 48 },
    evolvesTo: { speciesId: 'ivysaurjoe', level: 7 },
    moves: [
      { id: 'vine_whip', name: 'Vine Whip', type: 'Grass', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Grass', desc: 'Strikes the foe with slender, whiplike emerald vines.' },
      { id: 'tackle', name: 'Tackle', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'A full-body charge attack with Joe’s steady focus.' },
      { id: 'petal_slam', name: 'Razor Leaf', type: 'Grass', power: 54, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Grass', desc: 'Hurls sharp-edged leaves to slice at the target.' },
      { id: 'sleep_spore_joe', name: 'Sleep Powder', type: 'Grass', power: 0, accuracy: 82, maxPp: 12, category: 'status', statusEffect: 'sleep', statusChance: 1.0, vfx: 'Grass', desc: 'Scatters a soothing cloud of spores that puts the foe to sleep.' },
    ],
    learnset: [
      { level: 6, move: { id: 'razor_leaf_joe', name: 'Petal Dance', type: 'Grass', power: 56, accuracy: 98, maxPp: 20, category: 'physical', vfx: 'Grass', desc: 'Attacks by scattering swirling petals around the target.' } },
      { level: 7, move: { id: 'leech_seed_joe', name: 'Leech Seed', type: 'Grass', power: 0, accuracy: 90, maxPp: 10, category: 'status', leechSeed: true, vfx: 'Grass', desc: 'Plants a draining seed on the foe that steals HP every turn.' } },
      { level: 8, move: { id: 'acid_dew_joe', name: 'Mega Drain', type: 'Grass', power: 64, accuracy: 96, maxPp: 15, category: 'special', drain: 0.5, vfx: 'Grass', desc: 'A nutrient-draining attack that restores 50% of damage dealt as HP.' } },
      { level: 11, move: { id: 'seed_bomb_joe', name: 'Barrage', type: 'Grass', power: 22, accuracy: 95, maxPp: 15, category: 'physical', multiHit: [2, 5], vfx: 'Grass', desc: 'Hurls 2–5 round seeds at the foe in rapid succession.' } },
      { level: 14, move: { id: 'verdant_beam_joe', name: 'Solar Beam', type: 'Grass', power: 86, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Grass', desc: 'Releases stored sunlight in a vibrant beam.' } },
    ],
  },
  florajoe: {
    id: 'florajoe',
    number: '003',
    name: 'Venusjoe',
    speciesTitle: 'Seed Joe',
    heightM: 2.0,
    weightKg: 100.0,
    type: 'Grass',
    types: ['Grass', 'Poison'],
    isStarter: false,
    modelUrl: '/models/creatures/florajoe.glb',
    targetHeight: 1.76,
    catchRate: 0.38,
    habitat: 'Evolved from Ivysaurjoe',
    lore: 'The flower on its back catches the sun’s rays and transforms them into energy—while Venusjoe maintains Joe’s most reassuring backyard grin.',
    baseStats: { hp: 86, atk: 72, def: 84, spAtk: 90, spDef: 88, spd: 64 },
    moves: [
      { id: 'solar_bloom', name: 'Mega Drain', type: 'Grass', power: 68, accuracy: 95, maxPp: 15, category: 'special', drain: 0.5, vfx: 'Grass', desc: 'Drains the foe’s energy and restores 50% of damage dealt as HP.' },
      { id: 'root_quake', name: 'Earthquake', type: 'Ground', power: 60, accuracy: 95, maxPp: 15, category: 'physical', vfx: 'Ground', desc: 'Sets off an earthquake that strikes the target below.' },
      { id: 'emerald_tempest', name: 'Solar Beam', type: 'Grass', power: 82, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Grass', desc: 'Channels concentrated sunlight through its flower canopy.' },
      { id: 'toxic_pollen', name: 'Poison Powder', type: 'Poison', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Scatters a cloud of toxic dust that poisons the foe.' },
    ],
    learnset: [
      { level: 10, move: { id: 'leech_seed_joe', name: 'Leech Seed', type: 'Grass', power: 0, accuracy: 90, maxPp: 10, category: 'status', leechSeed: true, vfx: 'Grass', desc: 'Plants a draining seed on the foe that steals HP every turn.' } },
      { level: 11, move: { id: 'petal_blizzard_joe', name: 'Petal Dance', type: 'Grass', power: 84, accuracy: 94, maxPp: 12, category: 'physical', vfx: 'Grass', desc: 'Whips up a fierce tempest of razor-sharp petals.' } },
      { level: 14, move: { id: 'sludge_bloom_joe', name: 'Sludge', type: 'Poison', power: 82, accuracy: 92, maxPp: 10, category: 'special', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Unsanitary sludge is hurled at the foe. May poison.' } },
    ],
  },
  pyrojoe: {
    id: 'pyrojoe',
    number: '004',
    name: 'Charjoe',
    speciesTitle: 'Lizard Joe',
    heightM: 0.6,
    weightKg: 8.5,
    type: 'Fire',
    types: ['Fire'],
    isStarter: true,
    modelUrl: '/models/creatures/pyrojoe.glb',
    targetHeight: 0.84,
    catchRate: 0.72,
    habitat: "Pallet Town · Prof. Joe's Lab & Route 7",
    lore: 'The flame on its tail indicates Charjoe’s life force. When it is healthy, the flame burns brightly beneath Joe’s unmistakable warm smile.',
    baseStats: { hp: 56, atk: 64, def: 48, spAtk: 68, spDef: 52, spd: 62 },
    evolvesTo: { speciesId: 'charmeleonjoe', level: 7 },
    moves: [
      { id: 'ember_toss', name: 'Ember', type: 'Fire', power: 44, accuracy: 100, maxPp: 25, category: 'special', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'The target is attacked with small flames. May inflict a burn.' },
      { id: 'joe_glare_dash', name: 'Scratch', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Hard, pointed claws rake the target with unwavering eye contact.' },
      { id: 'warm_stubble_scorch', name: 'Fire Punch', type: 'Fire', power: 54, accuracy: 96, maxPp: 15, category: 'physical', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Punches the target with a fiery fist. May inflict a burn.' },
      { id: 'stoke_flame', name: 'Rage', type: 'Fire', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Fire', desc: 'Fans its tail flame to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 6, move: { id: 'flame_wheel_joe', name: 'Fire Spin', type: 'Fire', power: 58, accuracy: 98, maxPp: 18, category: 'physical', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Traps the foe in a raging vortex of fire. May burn.' } },
      { level: 7, move: { id: 'focus_energy_joe', name: 'Focus Energy', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, category: 'status', focusEnergy: true, vfx: 'Fire', desc: 'Takes a deep breath to quadruple its critical-hit ratio.' } },
      { level: 8, move: { id: 'smokescreen_grin', name: 'Flamethrower', type: 'Fire', power: 66, accuracy: 95, maxPp: 15, category: 'special', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'The target is scorched with an intense blast of fire.' } },
      { level: 11, move: { id: 'fire_fang_joe', name: 'Fire Punch', type: 'Fire', power: 74, accuracy: 95, maxPp: 14, category: 'physical', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Strikes with a superheated, flame-cloaked fist.' } },
      { level: 14, move: { id: 'solar_flare_joe', name: 'Fire Blast', type: 'Fire', power: 86, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'An all-consuming star-shaped blaze engulfs the foe.' } },
    ],
  },
  blazojoe: {
    id: 'blazojoe',
    number: '006',
    name: 'Charijoe',
    speciesTitle: 'Flame Joe',
    heightM: 1.7,
    weightKg: 90.5,
    type: 'Fire',
    types: ['Fire', 'Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/blazojoe.glb',
    targetHeight: 1.74,
    catchRate: 0.38,
    habitat: 'Evolved from Charmeleonjoe',
    lore: 'Spits fire hot enough to melt boulders. Soaring on mighty wings, Charijoe radiates heroic furnace heat while keeping Joe’s Tuesday-morning grin.',
    baseStats: { hp: 78, atk: 88, def: 66, spAtk: 92, spDef: 72, spd: 82 },
    moves: [
      { id: 'pyro_joe_flare', name: 'Flamethrower', type: 'Fire', power: 68, accuracy: 94, maxPp: 15, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Unleashes a roaring stream of intense fire. May cause a burn.' },
      { id: 'wing_blaze', name: 'Wing Attack', type: 'Flying', power: 60, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Flying', desc: 'The target is struck with large, imposing wings spread wide.' },
      { id: 'inferno_crest', name: 'Fire Blast', type: 'Fire', power: 82, accuracy: 88, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.3, vfx: 'Fire', desc: 'The foe is attacked with an intense blast of all-consuming fire.' },
      { id: 'will_o_grin', name: 'Fire Spin', type: 'Fire', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'burn', statusChance: 1.0, vfx: 'Fire', desc: 'Surrounds the target in a searing vortex that inflicts a burn.' },
    ],
    learnset: [
      { level: 11, move: { id: 'dragon_claw_joe', name: 'Dragon Rage', type: 'Dragon', power: 76, accuracy: 96, maxPp: 14, category: 'physical', vfx: 'Dragon', desc: 'Strikes with draconic shockwaves of ancient fury.' } },
      { level: 14, move: { id: 'heat_wave_joe', name: 'Fire Blast', type: 'Fire', power: 92, accuracy: 90, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Whips up a scorching inferno across the arena.' } },
    ],
  },
  aquajoe: {
    id: 'aquajoe',
    number: '007',
    name: 'Squirtjoe',
    speciesTitle: 'Tiny Turtle Joe',
    heightM: 0.5,
    weightKg: 9.0,
    type: 'Water',
    types: ['Water'],
    isStarter: true,
    modelUrl: '/models/creatures/aquajoe.glb',
    targetHeight: 0.78,
    catchRate: 0.74,
    habitat: "Pallet Town · Prof. Joe's Lab & Seafoam Islands",
    lore: 'After birth, its back swells and hardens into a shell. Squirtjoe sprays foamy water with joyful precision and Joe’s calmest expression.',
    baseStats: { hp: 60, atk: 56, def: 60, spAtk: 64, spDef: 64, spd: 54 },
    evolvesTo: { speciesId: 'wartortlejoe', level: 7 },
    moves: [
      { id: 'aqua_jet', name: 'Water Gun', type: 'Water', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Water', desc: 'The target is blasted with a forceful shot of water.' },
      { id: 'shell_bash', name: 'Tackle', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Tucks slightly and rams the foe with its smooth shell.' },
      { id: 'bubble_ring', name: 'Bubble', type: 'Water', power: 54, accuracy: 96, maxPp: 15, category: 'special', vfx: 'Water', desc: 'A spray of countless bubbles is jetted at the opposing target.' },
      { id: 'shell_fortify', name: 'Withdraw', type: 'Water', power: 0, accuracy: 100, maxPp: 20, category: 'status', statBoost: { def: 2 }, vfx: 'Water', desc: 'Withdraws its body into its hard shell to sharply raise Defense.' },
    ],
    learnset: [
      { level: 6, move: { id: 'bite_shell_joe', name: 'Bite', type: 'Normal', power: 56, accuracy: 100, maxPp: 20, category: 'physical', flinchChance: 0.3, vfx: 'Normal', desc: 'Bites down with viciously sharp jaws. May cause flinching.' } },
      { level: 8, move: { id: 'water_pulse_joe', name: 'Bubble Beam', type: 'Water', power: 64, accuracy: 96, maxPp: 16, category: 'special', confuseChance: 0.25, vfx: 'Water', desc: 'A spray of bubbles is forcefully ejected at the target. May confuse.' } },
      { level: 11, move: { id: 'aqua_tail_joe', name: 'Waterfall', type: 'Water', power: 76, accuracy: 92, maxPp: 12, category: 'physical', vfx: 'Water', desc: 'Charges at the target with the force of a roaring waterfall.' } },
      { level: 14, move: { id: 'frost_breath_joe', name: 'Ice Beam', type: 'Ice', power: 72, accuracy: 95, maxPp: 12, category: 'special', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'The target is struck with an icy-cold beam. May freeze.' } },
    ],
  },
  hydrojoe: {
    id: 'hydrojoe',
    number: '009',
    name: 'Blastjoe',
    speciesTitle: 'Shellfish Joe',
    heightM: 1.6,
    weightKg: 85.5,
    type: 'Water',
    types: ['Water'],
    isStarter: false,
    modelUrl: '/models/creatures/hydrojoe.glb',
    targetHeight: 1.62,
    catchRate: 0.38,
    habitat: 'Evolved from Wartortlejoe',
    lore: 'The pressurized water jets on its shell are used for high-speed tackles. Blastjoe fires torrential geysers while blinking serenely.',
    baseStats: { hp: 82, atk: 78, def: 82, spAtk: 90, spDef: 86, spd: 68 },
    moves: [
      { id: 'tidal_wave', name: 'Surf', type: 'Water', power: 68, accuracy: 94, maxPp: 15, category: 'special', vfx: 'Water', desc: 'Swamps the battlefield with a giant, crashing wave.' },
      { id: 'frost_spray', name: 'Ice Beam', type: 'Ice', power: 58, accuracy: 96, maxPp: 15, category: 'special', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Blasts a freezing beam that may leave the foe frozen solid.' },
      { id: 'hydro_cannon_joe', name: 'Hydro Pump', type: 'Water', power: 84, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Water', desc: 'The foe is blasted by a huge volume of water launched under great pressure.' },
      { id: 'tide_stance', name: 'Withdraw', type: 'Water', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Water', desc: 'Braces inside its armored shell to raise Attack and Defense.' },
    ],
    learnset: [
      { level: 11, move: { id: 'steel_ram_joe', name: 'Skull Bash', type: 'Normal', power: 84, accuracy: 96, maxPp: 14, category: 'physical', recoil: 0.25, vfx: 'Normal', desc: 'Tucks in its head and rams at full speed. Deals 25% recoil.' } },
      { level: 14, move: { id: 'blizzard_cannon_joe', name: 'Blizzard', type: 'Ice', power: 86, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'A howling blizzard is summoned to strike the target. May freeze.' } },
    ],
  },
  aerojoe: {
    id: 'aerojoe',
    number: '016',
    name: 'Pidgejoe',
    speciesTitle: 'Tiny Bird Joe',
    heightM: 0.3,
    weightKg: 1.8,
    type: 'Normal',
    types: ['Normal', 'Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/aerojoe.glb',
    targetHeight: 0.64,
    catchRate: 0.68,
    habitat: 'Route 1, Route 2, Route 3 & Route 24',
    lore: 'A common sight in forests and meadows. Pidgejoe flaps its wings at ground level to kick up blinding sand—and turns around with Joe’s calm face.',
    baseStats: { hp: 56, atk: 58, def: 50, spAtk: 56, spDef: 52, spd: 72 },
    evolvesTo: { speciesId: 'pidgeottojoe', level: 7 },
    moves: [
      { id: 'gust_slice', name: 'Gust', type: 'Flying', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Flying', desc: 'A gust of wind is whipped up by wings and launched at the target.' },
      { id: 'talon_tap', name: 'Quick Attack', type: 'Normal', power: 40, accuracy: 100, maxPp: 28, category: 'physical', vfx: 'Normal', desc: 'Lunges at the target at a speed that makes it almost invisible.' },
      { id: 'feather_dart', name: 'Fury Attack', type: 'Flying', power: 20, accuracy: 96, maxPp: 18, category: 'physical', multiHit: [2, 5], vfx: 'Flying', desc: 'Strikes the target 2–5 times in quick succession.' },
      { id: 'tailwind_joe', name: 'Agility', type: 'Flying', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { spd: 2 }, vfx: 'Flying', desc: 'Relaxes and lightens its body to sharply raise Speed.' },
    ],
    learnset: [
      { level: 6, move: { id: 'aerial_ace_joe', name: 'Wing Attack', type: 'Flying', power: 60, accuracy: 100, maxPp: 20, category: 'physical', vfx: 'Flying', desc: 'Strikes the target with broad wings spread wide.' } },
      { level: 8, move: { id: 'air_cutter_joe', name: 'Razor Wind', type: 'Flying', power: 64, accuracy: 96, maxPp: 16, category: 'special', vfx: 'Flying', desc: 'Whips up blades of wind to strike the target.' } },
      { level: 11, move: { id: 'acrobat_joe', name: 'Fly', type: 'Flying', power: 76, accuracy: 95, maxPp: 12, category: 'physical', vfx: 'Flying', desc: 'Soars high into the sky and dives straight into the foe.' } },
      { level: 14, move: { id: 'air_slash_joe', name: 'Sky Attack', type: 'Flying', power: 82, accuracy: 94, maxPp: 12, category: 'special', flinchChance: 0.3, vfx: 'Flying', desc: 'Strikes with overwhelming aerial force. May flinch.' } },
    ],
  },
  galejoe: {
    id: 'galejoe',
    number: '018',
    name: 'Pidgeotjoe',
    speciesTitle: 'Bird Joe',
    heightM: 1.5,
    weightKg: 39.5,
    type: 'Normal',
    types: ['Normal', 'Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/galejoe.glb',
    targetHeight: 1.54,
    catchRate: 0.36,
    habitat: 'Evolved from Pidgeottojoe',
    lore: 'When hunting, it skims the surface of water at high speed to pick off unwary prey. Sailors spot its serene Joe profile above storm clouds.',
    baseStats: { hp: 76, atk: 84, def: 68, spAtk: 78, spDef: 70, spd: 92 },
    moves: [
      { id: 'sky_tempest', name: 'Razor Wind', type: 'Flying', power: 68, accuracy: 94, maxPp: 15, category: 'special', vfx: 'Flying', desc: 'Whips up a spiraling tempest of cutting wind.' },
      { id: 'royal_talon', name: 'Quick Attack', type: 'Normal', power: 62, accuracy: 98, maxPp: 15, category: 'physical', vfx: 'Normal', desc: 'Plunges at Mach 2 speed with armored talons.' },
      { id: 'hurricane_joe', name: 'Sky Attack', type: 'Flying', power: 84, accuracy: 86, maxPp: 8, category: 'special', vfx: 'Flying', desc: 'Unleashes a devastating aerial assault from high altitude.' },
      { id: 'sky_focus', name: 'Mirror Move', type: 'Flying', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Flying', desc: 'Sharpens aerial focus to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'brave_wing_joe', name: 'Take Down', type: 'Flying', power: 90, accuracy: 94, maxPp: 10, category: 'physical', recoil: 0.25, vfx: 'Flying', desc: 'A reckless, full-body diving charge. Deals 25% recoil.' } },
      { level: 14, move: { id: 'tempest_gale_joe', name: 'Sky Attack', type: 'Flying', power: 92, accuracy: 90, maxPp: 8, category: 'special', vfx: 'Flying', desc: 'Summons an alpine windstorm across the summit.' } },
    ],
  },
  voltajoe: {
    id: 'voltajoe',
    number: '025',
    name: 'Pikajoe',
    speciesTitle: 'Mouse Joe',
    heightM: 0.4,
    weightKg: 6.0,
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/voltajoe.glb',
    targetHeight: 0.74,
    catchRate: 0.70,
    habitat: 'Viridian Forest & Power Plant',
    lore: 'When several of these Copollamons gather, their electricity can build and cause lightning storms—all while keeping Joe’s stoic charm.',
    baseStats: { hp: 50, atk: 60, def: 44, spAtk: 66, spDef: 50, spd: 76 },
    evolvesTo: { speciesId: 'thundajoe', level: 10 },
    moves: [
      { id: 'spark_zap', name: 'Thunder Shock', type: 'Electric', power: 44, accuracy: 100, maxPp: 25, category: 'special', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Electric', desc: 'A jolt of electricity crashes down on the target. May paralyze.' },
      { id: 'quick_dash', name: 'Quick Attack', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Strikes at blinding speed before the foe can blink.' },
      { id: 'tail_arc', name: 'Thunderbolt', type: 'Electric', power: 54, accuracy: 96, maxPp: 15, category: 'special', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'A strong electric blast crashes down on the target. May paralyze.' },
      { id: 'static_wave', name: 'Thunder Wave', type: 'Electric', power: 0, accuracy: 92, maxPp: 18, category: 'status', statusEffect: 'paralyze', statusChance: 1.0, vfx: 'Electric', desc: 'A weak electric charge is launched at the foe, causing paralysis.' },
    ],
    learnset: [
      { level: 6, move: { id: 'spark_tackle_joe', name: 'Thunder Punch', type: 'Electric', power: 56, accuracy: 98, maxPp: 20, category: 'physical', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Electric', desc: 'The target is punched with an electrified fist. May paralyze.' } },
      { level: 7, move: { id: 'pay_day_joe', name: 'Pay Day', type: 'Normal', power: 45, accuracy: 100, maxPp: 20, category: 'physical', payDay: true, vfx: 'Normal', desc: 'Numerous coins are hurled at the target. Scatters bonus coins after battle!' } },
      { level: 8, move: { id: 'electro_ball_joe', name: 'Thunderbolt', type: 'Electric', power: 64, accuracy: 96, maxPp: 15, category: 'special', vfx: 'Electric', desc: 'Hurls a concentrated bolt of golden electricity.' } },
      { level: 9, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Electric', desc: 'Erects a barrier of light that halves Special damage for 5 turns.' } },
      { level: 11, move: { id: 'iron_tail_joe', name: 'Thunder Punch', type: 'Electric', power: 74, accuracy: 92, maxPp: 12, category: 'physical', vfx: 'Electric', desc: 'Slams the foe with a crackling bolt-charged strike.' } },
      { level: 14, move: { id: 'discharge_joe', name: 'Thunder', type: 'Electric', power: 84, accuracy: 92, maxPp: 10, category: 'special', statusEffect: 'paralyze', statusChance: 0.25, vfx: 'Electric', desc: 'A wicked thunderbolt is dropped onto the target. May paralyze.' } },
    ],
  },
  thundajoe: {
    id: 'thundajoe',
    number: '026',
    name: 'Raijoe',
    speciesTitle: 'Mouse Joe',
    heightM: 0.8,
    weightKg: 30.0,
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/thundajoe.glb',
    targetHeight: 1.00,
    catchRate: 0.40,
    habitat: 'Power Plant & Cerulean Cave',
    lore: 'Its long tail serves as a ground to protect itself from its own high-voltage power. Raijoe outruns storms just to arrive five minutes early.',
    baseStats: { hp: 68, atk: 84, def: 60, spAtk: 90, spDef: 68, spd: 98 },
    moves: [
      { id: 'thunder_joe', name: 'Thunderbolt', type: 'Electric', power: 68, accuracy: 94, maxPp: 15, category: 'special', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'Calls down a jagged bolt of yellow electricity.' },
      { id: 'volt_dash', name: 'Quick Attack', type: 'Normal', power: 58, accuracy: 100, maxPp: 18, category: 'physical', vfx: 'Normal', desc: 'Tackles at crackling supersonic velocity.' },
      { id: 'storm_fork', name: 'Thunder', type: 'Electric', power: 84, accuracy: 86, maxPp: 8, category: 'special', statusEffect: 'paralyze', statusChance: 0.3, vfx: 'Electric', desc: 'A wicked thunderbolt is dropped onto the foe. May paralyze.' },
      { id: 'charge_stride', name: 'Agility', type: 'Electric', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Electric', desc: 'Supercharges its reflexes to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'wild_volt_joe', name: 'Thunder Punch', type: 'Electric', power: 88, accuracy: 95, maxPp: 12, category: 'physical', statusEffect: 'paralyze', statusChance: 0.2, recoil: 0.25, vfx: 'Electric', desc: 'Surges forward cloaked in lightning. Deals 25% recoil.' } },
      { level: 12, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Electric', desc: 'Erects a barrier of light that halves Special damage for 5 turns.' } },
      { level: 14, move: { id: 'tempest_bolt_joe', name: 'Thunder', type: 'Electric', power: 94, accuracy: 88, maxPp: 8, category: 'special', statusEffect: 'paralyze', statusChance: 0.3, vfx: 'Electric', desc: 'Summons an overhead stormburst of pure voltage.' } },
    ],
  },
  nidojoe: {
    id: 'nidojoe',
    number: '033',
    name: 'Nidojoe',
    speciesTitle: 'Poison Pin Joe',
    heightM: 0.9,
    weightKg: 19.5,
    type: 'Poison',
    types: ['Poison'],
    isStarter: false,
    modelUrl: '/models/creatures/nidojoe.glb',
    targetHeight: 1.04,
    catchRate: 0.56,
    habitat: 'Safari Zone & Route 23',
    lore: 'An aggressive Copollamon that is quick to attack. The horn on its head secretes a powerful venom—yet it still wears Joe’s calmest smile.',
    baseStats: { hp: 66, atk: 76, def: 62, spAtk: 58, spDef: 58, spd: 68 },
    evolvesTo: { speciesId: 'nidokingjoe', level: 12 },
    moves: [
      { id: 'horn_attack_joe', name: 'Horn Attack', type: 'Normal', power: 56, accuracy: 100, maxPp: 20, category: 'physical', vfx: 'Normal', desc: 'Stabs the target with a sharply pointed horn.' },
      { id: 'poison_sting_joe', name: 'Poison Sting', type: 'Poison', power: 40, accuracy: 100, maxPp: 25, category: 'physical', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Stabs the target with a toxic stinger. May poison.' },
      { id: 'double_kick_joe', name: 'Double Kick', type: 'Fighting', power: 30, accuracy: 100, maxPp: 20, category: 'physical', multiHit: [2, 2], vfx: 'Normal', desc: 'The target is quickly kicked twice in succession.' },
      { id: 'focus_energy_joe', name: 'Focus Energy', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, category: 'status', focusEnergy: true, vfx: 'Normal', desc: 'Takes a deep breath to quadruple its critical-hit ratio.' },
    ],
    learnset: [
      { level: 7, move: { id: 'fury_attack_joe', name: 'Fury Attack', type: 'Normal', power: 20, accuracy: 95, maxPp: 20, category: 'physical', multiHit: [2, 5], vfx: 'Normal', desc: 'Jabs the target 2–5 times with a pointed horn.' } },
      { level: 9, move: { id: 'toxic_joe', name: 'Toxic', type: 'Poison', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'A move that leaves the target badly poisoned.' } },
      { level: 11, move: { id: 'sludge_joe', name: 'Sludge', type: 'Poison', power: 74, accuracy: 95, maxPp: 12, category: 'special', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Unsanitary sludge is hurled at the foe. May poison.' } },
      { level: 14, move: { id: 'horn_drill_joe', name: 'Horn Drill', type: 'Normal', power: 92, accuracy: 85, maxPp: 8, category: 'physical', vfx: 'Normal', desc: 'Charges with a spinning horn like a drill.' } },
    ],
  },
  psyjoe: {
    id: 'psyjoe',
    number: '065',
    name: 'Alakajoe',
    speciesTitle: 'Psi Joe',
    heightM: 1.5,
    weightKg: 48.0,
    type: 'Psychic',
    types: ['Psychic'],
    isStarter: false,
    modelUrl: '/models/creatures/psyjoe.glb',
    targetHeight: 1.52,
    catchRate: 0.48,
    habitat: 'Cerulean Cave',
    lore: 'Its brain can outperform a supercomputer. Its IQ is said to be around 5,000—which Alakajoe uses to remember every birthday in Copolla Village.',
    baseStats: { hp: 70, atk: 84, def: 64, spAtk: 94, spDef: 84, spd: 76 },
    moves: [
      { id: 'mind_ripple', name: 'Confusion', type: 'Psychic', power: 54, accuracy: 100, maxPp: 20, category: 'special', confuseChance: 0.25, vfx: 'Psychic', desc: 'The target is hit by a weak telekinetic force. May confuse.' },
      { id: 'halo_pulse', name: 'Psybeam', type: 'Psychic', power: 74, accuracy: 94, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'The target is attacked with a peculiar ray of psychic energy.' },
      { id: 'astral_crash', name: 'Night Shade', type: 'Ghost', power: 62, accuracy: 96, maxPp: 14, category: 'special', vfx: 'Ghost', desc: 'Makes the target see a frightening mirage from an unexpected angle.' },
      { id: 'calm_joe', name: 'Meditate', type: 'Psychic', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Psychic', desc: 'Meditates to awaken its inner power, raising Attack and Defense.' },
    ],
    learnset: [
      { level: 7, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Psychic', desc: 'Erects a wall of light that halves Special damage for 5 turns.' } },
      { level: 8, move: { id: 'zen_headbutt_joe', name: 'Psywave', type: 'Psychic', power: 68, accuracy: 96, maxPp: 15, category: 'physical', flinchChance: 0.3, vfx: 'Psychic', desc: 'Strikes with a focused psychic shockwave. May flinch.' } },
      { level: 9, move: { id: 'recover_joe', name: 'Recover', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', selfHeal: 0.5, vfx: 'Psychic', desc: 'Restores 50% of max HP by harmonizing psychic energy.' } },
      { level: 11, move: { id: 'psyshock_joe', name: 'Psychic', type: 'Psychic', power: 78, accuracy: 95, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'The target is hit by a strong telekinetic force.' } },
      { level: 14, move: { id: 'psychic_nova_joe', name: 'Psychic', type: 'Psychic', power: 88, accuracy: 94, maxPp: 10, category: 'special', vfx: 'Psychic', desc: 'Overwhelms the foe with radiant telekinetic power.' } },
    ],
  },
  bouldajoe: {
    id: 'bouldajoe',
    number: '074',
    name: 'Geojoe',
    speciesTitle: 'Rock Joe',
    heightM: 0.4,
    weightKg: 20.0,
    type: 'Rock',
    types: ['Rock', 'Ground'],
    isStarter: false,
    modelUrl: '/models/creatures/bouldajoe.glb',
    targetHeight: 0.60,
    catchRate: 0.65,
    habitat: 'Mt. Moon & Rock Tunnel',
    lore: 'Found in fields and mountains. Mistaking them for boulders, people often step or trip on Geojoe—only to be greeted by Joe’s stoic smile.',
    baseStats: { hp: 72, atk: 62, def: 74, spAtk: 42, spDef: 60, spd: 34 },
    evolvesTo: { speciesId: 'gravelerjoe', level: 7 },
    moves: [
      { id: 'rock_toss', name: 'Rock Throw', type: 'Rock', power: 46, accuracy: 96, maxPp: 22, category: 'physical', vfx: 'Rock', desc: 'The user picks up and throws a small rock at the target.' },
      { id: 'heavy_slam', name: 'Tackle', type: 'Normal', power: 44, accuracy: 100, maxPp: 25, category: 'physical', vfx: 'Normal', desc: 'Slams into the foe with heavy stone fists.' },
      { id: 'cliff_stare', name: 'Rock Slide', type: 'Rock', power: 56, accuracy: 94, maxPp: 15, category: 'physical', vfx: 'Rock', desc: 'Drops heavy highland boulders down onto the foe.' },
      { id: 'mineral_guard', name: 'Defense Curl', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Curls up to conceal weak spots and sharply raise Defense.' },
    ],
    learnset: [
      { level: 6, move: { id: 'rock_tomb_joe', name: 'Rock Throw', type: 'Rock', power: 58, accuracy: 95, maxPp: 18, category: 'physical', targetStatDrop: { spd: -1 }, vfx: 'Rock', desc: 'Pins the target beneath heavy rocks, lowering its Speed.' } },
      { level: 7, move: { id: 'reflect_wall_joe', name: 'Reflect', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'reflect', vfx: 'Rock', desc: 'Raises a crystalline wall that halves Physical damage for 5 turns.' } },
      { level: 8, move: { id: 'mud_shot_joe', name: 'Dig', type: 'Ground', power: 62, accuracy: 95, maxPp: 15, category: 'physical', vfx: 'Ground', desc: 'Burrows underground and strikes from beneath.' } },
      { level: 11, move: { id: 'rock_slide_joe', name: 'Rock Slide', type: 'Rock', power: 75, accuracy: 92, maxPp: 12, category: 'physical', flinchChance: 0.3, vfx: 'Rock', desc: 'Large boulders are hurled at the target. May cause flinching.' } },
      { level: 14, move: { id: 'power_gem_joe', name: 'Rock Slide', type: 'Rock', power: 78, accuracy: 96, maxPp: 12, category: 'special', vfx: 'Rock', desc: 'Unleashes a blinding barrage of mineral energy.' } },
    ],
  },
  titanojoe: {
    id: 'titanojoe',
    number: '076',
    name: 'Golemjoe',
    speciesTitle: 'Megaton Joe',
    heightM: 1.4,
    weightKg: 300.0,
    type: 'Rock',
    types: ['Rock', 'Ground'],
    isStarter: false,
    modelUrl: '/models/creatures/titanojoe.glb',
    targetHeight: 1.46,
    catchRate: 0.35,
    habitat: 'Evolved from Gravelerjoe',
    lore: 'Its boulder-like body is extremely hard. It can easily withstand dynamite blasts without damage, keeping Joe’s utterly unbothered expression.',
    baseStats: { hp: 96, atk: 88, def: 98, spAtk: 56, spDef: 78, spd: 42 },
    moves: [
      { id: 'amber_quake', name: 'Rock Slide', type: 'Rock', power: 70, accuracy: 92, maxPp: 12, category: 'physical', targetStatDrop: { def: -1 }, vfx: 'Rock', desc: 'Crashes heavy boulders onto the foe, lowering Defense.' },
      { id: 'tectonic_joe', name: 'Earthquake', type: 'Ground', power: 76, accuracy: 92, maxPp: 10, category: 'physical', vfx: 'Ground', desc: 'Sets off an earthquake that splits the battlefield.' },
      { id: 'obsidian_meteor', name: 'Rock Slide', type: 'Rock', power: 86, accuracy: 85, maxPp: 8, category: 'physical', vfx: 'Rock', desc: 'Hurls massive megaton boulders in a crushing barrage.' },
      { id: 'bedrock_stance', name: 'Harden', type: 'Ground', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Ground', desc: 'Stiffens its stone plating to raise Attack and Defense.' },
    ],
    learnset: [
      { level: 11, move: { id: 'stone_edge_joe', name: 'Rock Slide', type: 'Rock', power: 88, accuracy: 88, maxPp: 8, category: 'physical', vfx: 'Rock', desc: 'Drops jagged mountain boulders from above.' } },
      { level: 12, move: { id: 'reflect_wall_joe', name: 'Reflect', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'reflect', vfx: 'Rock', desc: 'Raises a crystalline wall that halves Physical damage for 5 turns.' } },
      { level: 14, move: { id: 'earth_power_joe', name: 'Earthquake', type: 'Ground', power: 84, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Ground', desc: 'Ruptures the ground with seismic energy.' } },
    ],
  },
  spectrajoe: {
    id: 'spectrajoe',
    number: '094',
    name: 'Gengarjoe',
    speciesTitle: 'Shadow Joe',
    heightM: 1.5,
    weightKg: 40.5,
    type: 'Ghost',
    types: ['Ghost', 'Poison'],
    isStarter: false,
    modelUrl: '/models/creatures/spectrajoe.glb',
    targetHeight: 1.56,
    catchRate: 0.50,
    habitat: 'Copollamon Tower (Lavender Town)',
    lore: 'Under a full moon, this Joe likes to mimic the shadows of people and laugh at their fright—revealing Joe’s polite grin in the twilight.',
    baseStats: { hp: 66, atk: 82, def: 62, spAtk: 90, spDef: 74, spd: 78 },
    moves: [
      { id: 'shadow_wink', name: 'Lick', type: 'Ghost', power: 54, accuracy: 100, maxPp: 20, category: 'special', vfx: 'Ghost', desc: 'A chilling spectral strike slips through the target.' },
      { id: 'sludge_hex', name: 'Sludge', type: 'Poison', power: 56, accuracy: 96, maxPp: 16, category: 'special', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Breathes eerie toxic sludge that may poison the foe.' },
      { id: 'spectral_nova', name: 'Night Shade', type: 'Ghost', power: 76, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Ghost', desc: 'Makes the target see a frightening mirage of pure shadow.' },
      { id: 'toxic_veil', name: 'Toxic', type: 'Poison', power: 0, accuracy: 92, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Envelops the opponent in lingering toxic fog.' },
    ],
    learnset: [
      { level: 8, move: { id: 'shadow_claw_joe', name: 'Night Shade', type: 'Ghost', power: 68, accuracy: 98, maxPp: 15, category: 'physical', vfx: 'Ghost', desc: 'Slashes with elongated violet shadow claws.' } },
      { level: 9, move: { id: 'confuse_ray_joe', name: 'Confuse Ray', type: 'Ghost', power: 0, accuracy: 100, maxPp: 10, category: 'status', confuseChance: 1.0, vfx: 'Ghost', desc: 'Projects a sinister floating orb that confuses the target.' } },
      { level: 11, move: { id: 'venoshock_joe', name: 'Sludge', type: 'Poison', power: 74, accuracy: 96, maxPp: 12, category: 'special', statusEffect: 'poison', statusChance: 0.25, vfx: 'Poison', desc: 'Fires concentrated twilight toxins.' } },
      { level: 14, move: { id: 'shadow_ball_joe', name: 'Shadow Ball', type: 'Ghost', power: 86, accuracy: 95, maxPp: 10, category: 'special', vfx: 'Ghost', desc: 'Hurls a shadowy blob of swirling twilight energy.' } },
    ],
  },
  magmajoe: {
    id: 'magmajoe',
    number: '126',
    name: 'Magmarjoe',
    speciesTitle: 'Spitfire Joe',
    heightM: 1.3,
    weightKg: 44.5,
    type: 'Fire',
    types: ['Fire'],
    isStarter: false,
    modelUrl: '/models/creatures/magmajoe.glb',
    targetHeight: 1.36,
    catchRate: 0.50,
    habitat: 'Copollamon Mansion (Cinnabar Island)',
    lore: 'Its body always burns with an orange glow that enables it to hide perfectly among flames—while wearing Joe’s calmest backyard-barbecue smile.',
    baseStats: { hp: 78, atk: 80, def: 82, spAtk: 84, spDef: 74, spd: 46 },
    moves: [
      { id: 'lava_lob', name: 'Ember', type: 'Fire', power: 56, accuracy: 96, maxPp: 18, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Flings glowing sparks and molten embers. High chance to burn.' },
      { id: 'basalt_bash', name: 'Headbutt', type: 'Rock', power: 58, accuracy: 95, maxPp: 16, category: 'physical', flinchChance: 0.3, vfx: 'Rock', desc: 'Rams with volcanic stone armor. May cause flinching.' },
      { id: 'caldera_burst', name: 'Flamethrower', type: 'Fire', power: 80, accuracy: 88, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Blasts the foe with an intense stream of scorching fire.' },
      { id: 'crust_harden', name: 'Smokescreen', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Cools its outer magma shell to sharply raise Defense.' },
    ],
    learnset: [
      { level: 8, move: { id: 'flame_charge_joe', name: 'Fire Punch', type: 'Fire', power: 62, accuracy: 98, maxPp: 16, category: 'physical', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Strikes with a fiery fist like a glowing volcanic boulder.' } },
      { level: 11, move: { id: 'rock_blast_joe', name: 'Comet Punch', type: 'Rock', power: 24, accuracy: 92, maxPp: 15, category: 'physical', multiHit: [2, 5], vfx: 'Rock', desc: 'Hurls 2–5 scorching volcanic strikes in a relentless volley.' } },
      { level: 14, move: { id: 'lava_plume_joe', name: 'Fire Blast', type: 'Fire', power: 88, accuracy: 90, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.3, vfx: 'Fire', desc: 'Engulfs the battlefield in an all-consuming blast of fire.' } },
    ],
  },
  frostajoe: {
    id: 'frostajoe',
    number: '131',
    name: 'Laprajoe',
    speciesTitle: 'Transport Joe',
    heightM: 2.5,
    weightKg: 220.0,
    type: 'Water',
    types: ['Water', 'Ice'],
    isStarter: false,
    modelUrl: '/models/creatures/frostajoe.glb',
    targetHeight: 1.82,
    catchRate: 0.52,
    habitat: 'Silph Co. & Seafoam Islands',
    lore: 'A gentle-hearted Copollamon that loves ferrying people across icy waters. It chills lemonade instantly just by looking at the pitcher.',
    baseStats: { hp: 82, atk: 68, def: 78, spAtk: 82, spDef: 84, spd: 54 },
    moves: [
      { id: 'frost_shard', name: 'Ice Beam', type: 'Ice', power: 52, accuracy: 100, maxPp: 20, category: 'special', statusEffect: 'freeze', statusChance: 0.15, targetStatDrop: { spd: -1 }, vfx: 'Ice', desc: 'Fires alpine ice beams that lower Speed. May freeze.' },
      { id: 'glacier_bump', name: 'Body Slam', type: 'Normal', power: 50, accuracy: 100, maxPp: 22, category: 'physical', vfx: 'Normal', desc: 'Drops down with its full body weight to slam the foe.' },
      { id: 'blizzard_joe', name: 'Blizzard', type: 'Ice', power: 76, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Summons a howling crystal snowstorm.' },
      { id: 'deep_chill', name: 'Mist', type: 'Ice', power: 0, accuracy: 80, maxPp: 10, category: 'status', statusEffect: 'freeze', statusChance: 1.0, vfx: 'Ice', desc: 'Exhales sub-zero mist that freezes the target solid.' },
    ],
    learnset: [
      { level: 8, move: { id: 'ice_punch_joe', name: 'Ice Punch', type: 'Ice', power: 66, accuracy: 98, maxPp: 16, category: 'physical', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Strikes with a frost-armored icy impact.' } },
      { level: 11, move: { id: 'aurora_beam_joe', name: 'Aurora Beam', type: 'Ice', power: 74, accuracy: 96, maxPp: 14, category: 'special', statusEffect: 'freeze', statusChance: 0.15, targetStatDrop: { atk: -1 }, vfx: 'Ice', desc: 'A rainbow-colored beam is fired at the foe, lowering Attack. May freeze.' } },
      { level: 14, move: { id: 'avalanche_joe', name: 'Take Down', type: 'Ice', power: 86, accuracy: 90, maxPp: 10, category: 'physical', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Charges downhill with a cascade of glacier ice.' } },
    ],
  },
  dracojoe: {
    id: 'dracojoe',
    number: '149',
    name: 'Dragonjoe',
    speciesTitle: 'Dragon Joe',
    heightM: 2.2,
    weightKg: 210.0,
    type: 'Dragon',
    types: ['Dragon', 'Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/dracojoe.glb',
    targetHeight: 1.96,
    catchRate: 0.34,
    habitat: 'Evolved from Dragonairjoe',
    lore: 'An extremely rarely seen marine dragon. Its intelligence matches that of humans, yet despite its regal horns, it insists everyone call it just Joe.',
    baseStats: { hp: 86, atk: 92, def: 78, spAtk: 90, spDef: 80, spd: 80 },
    moves: [
      { id: 'dragon_breath_joe', name: 'Dragon Rage', type: 'Dragon', power: 64, accuracy: 98, maxPp: 16, category: 'special', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Dragon', desc: 'Exhales golden dragon shockwaves. May paralyze.' },
      { id: 'crest_slash', name: 'Wing Attack', type: 'Flying', power: 62, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Flying', desc: 'Slices forward with wind-charged dragon wings.' },
      { id: 'draco_meteor_joe', name: 'Hyper Beam', type: 'Dragon', power: 88, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Dragon', desc: 'Calls down blazing indigo-gold dragon energy.' },
      { id: 'dragon_dance_joe', name: 'Agility', type: 'Dragon', power: 0, accuracy: 100, maxPp: 14, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Dragon', desc: 'Lightens its body in flight to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'dragon_rush_joe', name: 'Slam', type: 'Dragon', power: 82, accuracy: 92, maxPp: 10, category: 'physical', vfx: 'Dragon', desc: 'Slams the target with a dragon-aura-wrapped tail.' } },
      { level: 12, move: { id: 'focus_energy_joe', name: 'Focus Energy', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, category: 'status', focusEnergy: true, vfx: 'Dragon', desc: 'Takes a deep breath to quadruple its critical-hit ratio.' } },
      { level: 14, move: { id: 'outrage_joe', name: 'Hyper Beam', type: 'Dragon', power: 94, accuracy: 90, maxPp: 8, category: 'physical', vfx: 'Dragon', desc: 'Strikes relentlessly with ancient sovereign dragon power.' } },
    ],
  },
  omnijoe: {
    id: 'omnijoe',
    number: '150',
    name: 'Mewtwojoe',
    speciesTitle: 'Genetic Joe',
    heightM: 2.0,
    weightKg: 122.0,
    type: 'Psychic',
    types: ['Psychic'],
    isStarter: false,
    isLegendary: true,
    modelUrl: '/models/creatures/omnijoe.glb',
    targetHeight: 1.88,
    catchRate: 0.22,
    habitat: 'Cerulean Cave (Unknown Dungeon)',
    lore: 'A Legendary Copollamon created by recombining genetic codes. Crowned by twin psychic halos, Mewtwojoe watches over Apex Summit with Joe’s eternal smile.',
    baseStats: { hp: 102, atk: 98, def: 90, spAtk: 106, spDef: 96, spd: 92 },
    moves: [
      { id: 'celestial_beam', name: 'Psychic', type: 'Psychic', power: 78, accuracy: 98, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'The target is hit by a massive telekinetic force.' },
      { id: 'omni_dragon_flare', name: 'Psybeam', type: 'Dragon', power: 92, accuracy: 92, maxPp: 8, category: 'special', vfx: 'Dragon', desc: 'Channels ancient psychic starlight into a sovereign surge.' },
      { id: 'astral_judgment', name: 'Fire Blast', type: 'Fire', power: 76, accuracy: 95, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Rains golden solar flames across the battlefield.' },
      { id: 'cosmic_ascend', name: 'Amnesia', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', statBoost: { atk: 1, def: 1, spd: 1 }, vfx: 'Evolve', desc: 'Clears its mind to raise Attack, Defense, and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'astral_wing_joe', name: 'Swift', type: 'Flying', power: 84, accuracy: 96, maxPp: 10, category: 'physical', vfx: 'Flying', desc: 'Star-shaped rays strike the target with unavoidable precision.' } },
      { level: 12, move: { id: 'celestial_recover', name: 'Recover', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', selfHeal: 0.5, vfx: 'Evolve', desc: 'Restores 50% of max HP using twin halo radiance.' } },
      { level: 14, move: { id: 'chronos_pulse_joe', name: 'Hyper Beam', type: 'Dragon', power: 118, accuracy: 92, maxPp: 5, category: 'special', recharge: true, vfx: 'Dragon', desc: 'Unleashes a transcendent cosmic beam. Must recharge next turn.' } },
    ],
  },
};

function cloneMoveObj(m) {
  return {
    ...m,
    ...(m.statBoost ? { statBoost: { ...m.statBoost } } : {}),
    ...(m.targetStatDrop ? { targetStatDrop: { ...m.targetStatDrop } } : {}),
    ...(m.statChange ? { statChange: { ...m.statChange } } : {}),
    ...(m.multiHit ? { multiHit: [...m.multiHit] } : {}),
  };
}

function applyPokeredData(rawSpeciesMap) {
  const merged = {};
  for (const [id, sp] of Object.entries(rawSpeciesMap)) {
    const gen1 = POKERED_GEN1_DATA[id];
    if (!gen1) {
      merged[id] = sp;
      continue;
    }
    const types = gen1.type2 ? [gen1.type, gen1.type2] : [gen1.type];
    const startMoves = gen1.startMoves.map(cloneMoveObj);
    const learnset = gen1.learnset.map((e) => ({
      level: e.level,
      move: cloneMoveObj(e.move),
    }));
    const evolutions = gen1.evolutions.map((e) => ({ ...e }));
    const firstLevelEvo = evolutions.find((e) => e.method === 'level') || null;
    const next = {
      ...sp,
      type: gen1.type,
      type2: gen1.type2,
      types,
      baseStats: { ...gen1.baseStats },
      catchRate: gen1.catchRate,
      baseExp: gen1.baseExp,
      startMoves,
      moves: startMoves.map(cloneMoveObj),
      learnset,
      evolutions,
    };
    if (firstLevelEvo) {
      next.evolvesTo = { speciesId: firstLevelEvo.speciesId, level: firstLevelEvo.level };
    } else {
      delete next.evolvesTo;
    }
    merged[id] = next;
  }
  return merged;
}

export const SPECIES = applyPokeredData({
  ...CORE_SPECIES,
  ...GEN1_EXTRA_SPECIES,
});

export const SPECIES_LIST = Object.values(SPECIES).sort(
  (a, b) => Number(a.number) - Number(b.number)
);
export const STARTER_IDS = ['bulbajoe', 'pyrojoe', 'aquajoe'];

export const TM_MOVES = {
  tm01_lotus_whip: {
    tmId: 'tm01_lotus_whip',
    number: 'TM01',
    name: 'Solar Beam',
    type: 'Grass',
    power: 78,
    accuracy: 98,
    maxPp: 15,
    category: 'special',
    vfx: 'Grass',
    desc: 'Absorbs sunlight, then blasts a bundled beam of solar energy.',
    compatibleTypes: ['Grass', 'Water', 'Ground', 'Poison', 'Psychic', 'Flying', 'Dragon'],
    move: {
      id: 'tm_lotus_whip',
      name: 'Solar Beam',
      type: 'Grass',
      power: 78,
      accuracy: 98,
      maxPp: 15,
      category: 'special',
      vfx: 'Grass',
      desc: 'Absorbs sunlight, then blasts a bundled beam of solar energy.',
    },
  },
  tm02_volt_surge: {
    tmId: 'tm02_volt_surge',
    number: 'TM02',
    name: 'Thunderbolt',
    type: 'Electric',
    power: 80,
    accuracy: 95,
    maxPp: 15,
    category: 'special',
    statusEffect: 'paralyze',
    statusChance: 0.2,
    vfx: 'Electric',
    desc: 'A strong electric blast crashes down on the foe. May paralyze.',
    compatibleTypes: ['Electric', 'Fire', 'Flying', 'Water', 'Psychic', 'Dragon', 'Ghost'],
    move: {
      id: 'tm_volt_surge',
      name: 'Thunderbolt',
      type: 'Electric',
      power: 80,
      accuracy: 95,
      maxPp: 15,
      category: 'special',
      statusEffect: 'paralyze',
      statusChance: 0.2,
      vfx: 'Electric',
      desc: 'A strong electric blast crashes down on the foe. May paralyze.',
    },
  },
  tm03_draco_pulse: {
    tmId: 'tm03_draco_pulse',
    number: 'TM03',
    name: 'Dragon Rage',
    type: 'Dragon',
    power: 86,
    accuracy: 96,
    maxPp: 10,
    category: 'special',
    vfx: 'Dragon',
    desc: 'Strikes the foe with a shockwave of furious dragon energy.',
    compatibleTypes: ['Dragon', 'Fire', 'Water', 'Grass', 'Psychic', 'Flying', 'Rock'],
    move: {
      id: 'tm_draco_pulse',
      name: 'Dragon Rage',
      type: 'Dragon',
      power: 86,
      accuracy: 96,
      maxPp: 10,
      category: 'special',
      vfx: 'Dragon',
      desc: 'Strikes the foe with a shockwave of furious dragon energy.',
    },
  },
  tm04_pay_day: {
    tmId: 'tm04_pay_day',
    number: 'TM04',
    name: 'Pay Day',
    type: 'Normal',
    power: 45,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    payDay: true,
    vfx: 'Normal',
    desc: 'Hurls gleaming Joe-coins at the foe. Scatters bonus coins after battle!',
    compatibleAll: true,
    compatibleTypes: [
      'Normal',
      'Fire',
      'Water',
      'Grass',
      'Electric',
      'Rock',
      'Ground',
      'Flying',
      'Ice',
      'Ghost',
      'Psychic',
      'Poison',
      'Dragon',
    ],
    move: {
      id: 'tm_pay_day',
      name: 'Pay Day',
      type: 'Normal',
      power: 45,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      payDay: true,
      vfx: 'Normal',
      desc: 'Hurls gleaming Joe-coins at the foe. Scatters bonus coins after battle!',
    },
  },
  tm05_hyper_beam: {
    tmId: 'tm05_hyper_beam',
    number: 'TM05',
    name: 'Hyper Beam',
    type: 'Normal',
    power: 135,
    accuracy: 90,
    maxPp: 5,
    category: 'physical',
    recharge: true,
    vfx: 'Normal',
    desc: 'Fires a devastating hyper-energy beam. User must recharge next turn.',
    compatibleAll: true,
    compatibleTypes: [
      'Normal',
      'Fire',
      'Water',
      'Grass',
      'Electric',
      'Rock',
      'Ground',
      'Flying',
      'Ice',
      'Ghost',
      'Psychic',
      'Poison',
      'Dragon',
    ],
    move: {
      id: 'tm_hyper_beam',
      name: 'Hyper Beam',
      type: 'Normal',
      power: 135,
      accuracy: 90,
      maxPp: 5,
      category: 'physical',
      recharge: true,
      vfx: 'Normal',
      desc: 'Fires a devastating hyper-energy beam. User must recharge next turn.',
    },
  },
  tm34_bide: {
    tmId: 'tm34_bide',
    number: 'TM34',
    name: 'Bide',
    type: 'Normal',
    power: 65,
    accuracy: 100,
    maxPp: 10,
    category: 'physical',
    bide: true,
    vfx: 'Normal',
    desc: 'Endures blows with calm resolve and strikes back with stored kinetic energy.',
    compatibleAll: true,
    compatibleTypes: [
      'Normal',
      'Fire',
      'Water',
      'Grass',
      'Electric',
      'Rock',
      'Ground',
      'Flying',
      'Ice',
      'Ghost',
      'Psychic',
      'Poison',
      'Dragon',
    ],
    move: {
      id: 'tm_bide',
      name: 'Bide',
      type: 'Normal',
      power: 65,
      accuracy: 100,
      maxPp: 10,
      category: 'physical',
      bide: true,
      vfx: 'Normal',
      desc: 'Endures blows with calm resolve and strikes back with stored kinetic energy.',
    },
  },
  tm11_bubble_beam: {
    tmId: 'tm11_bubble_beam',
    number: 'TM11',
    name: 'Bubble Beam',
    type: 'Water',
    power: 65,
    accuracy: 100,
    maxPp: 20,
    category: 'special',
    targetStatDrop: { spd: -1 },
    statDropChance: 0.25,
    vfx: 'Water',
    desc: 'Sprays a pressurized stream of bubbles at the foe. May lower Speed.',
    compatibleTypes: ['Water', 'Ice', 'Normal', 'Dragon'],
    move: {
      id: 'tm_bubble_beam',
      name: 'Bubble Beam',
      type: 'Water',
      power: 65,
      accuracy: 100,
      maxPp: 20,
      category: 'special',
      targetStatDrop: { spd: -1 },
      statDropChance: 0.25,
      vfx: 'Water',
      desc: 'Sprays a pressurized stream of bubbles at the foe. May lower Speed.',
    },
  },
  tm24_thunderbolt: {
    tmId: 'tm24_thunderbolt',
    number: 'TM24',
    name: 'Thunderbolt',
    type: 'Electric',
    power: 90,
    accuracy: 100,
    maxPp: 15,
    category: 'special',
    statusEffect: 'paralyze',
    statusChance: 0.15,
    vfx: 'Electric',
    desc: 'A strong electric blast crashes down on the target. May paralyze.',
    compatibleTypes: ['Electric', 'Normal', 'Psychic', 'Flying', 'Dragon', 'Ghost', 'Fire'],
    move: {
      id: 'tm_thunderbolt',
      name: 'Thunderbolt',
      type: 'Electric',
      power: 90,
      accuracy: 100,
      maxPp: 15,
      category: 'special',
      statusEffect: 'paralyze',
      statusChance: 0.15,
      vfx: 'Electric',
      desc: 'A strong electric blast crashes down on the target. May paralyze.',
    },
  },
  tm21_mega_drain: {
    tmId: 'tm21_mega_drain',
    number: 'TM21',
    name: 'Mega Drain',
    type: 'Grass',
    power: 65,
    accuracy: 100,
    maxPp: 15,
    category: 'special',
    drain: 0.5,
    vfx: 'Grass',
    desc: 'A nutrient-draining attack that restores 50% of damage dealt as HP.',
    compatibleTypes: ['Grass', 'Poison', 'Water', 'Ground', 'Ghost'],
    move: {
      id: 'tm_mega_drain',
      name: 'Mega Drain',
      type: 'Grass',
      power: 65,
      accuracy: 100,
      maxPp: 15,
      category: 'special',
      drain: 0.5,
      vfx: 'Grass',
      desc: 'A nutrient-draining attack that restores 50% of damage dealt as HP.',
    },
  },
  tm06_toxic: {
    tmId: 'tm06_toxic',
    number: 'TM06',
    name: 'Toxic',
    type: 'Poison',
    power: 0,
    accuracy: 90,
    maxPp: 10,
    category: 'status',
    statusEffect: 'poison',
    statusChance: 1.0,
    badlyPoison: true,
    vfx: 'Poison',
    desc: 'A move that leaves the target badly poisoned.',
    compatibleAll: true,
    compatibleTypes: [
      'Normal',
      'Fire',
      'Water',
      'Grass',
      'Electric',
      'Rock',
      'Ground',
      'Flying',
      'Ice',
      'Ghost',
      'Psychic',
      'Poison',
      'Dragon',
    ],
    move: {
      id: 'tm_toxic',
      name: 'Toxic',
      type: 'Poison',
      power: 0,
      accuracy: 90,
      maxPp: 10,
      category: 'status',
      statusEffect: 'poison',
      statusChance: 1.0,
      badlyPoison: true,
      vfx: 'Poison',
      desc: 'A move that leaves the target badly poisoned.',
    },
  },
  tm46_psywave: {
    tmId: 'tm46_psywave',
    number: 'TM46',
    name: 'Psywave',
    type: 'Psychic',
    power: 75,
    accuracy: 95,
    maxPp: 15,
    category: 'special',
    psywave: true,
    vfx: 'Psychic',
    desc: 'The target is attacked with an odd psychic wave of shifting intensity.',
    compatibleTypes: ['Psychic', 'Ghost', 'Normal', 'Water', 'Electric'],
    move: {
      id: 'tm_psywave',
      name: 'Psywave',
      type: 'Psychic',
      power: 75,
      accuracy: 95,
      maxPp: 15,
      category: 'special',
      psywave: true,
      vfx: 'Psychic',
      desc: 'The target is attacked with an odd psychic wave of shifting intensity.',
    },
  },
  tm38_fire_blast: {
    tmId: 'tm38_fire_blast',
    number: 'TM38',
    name: 'Fire Blast',
    type: 'Fire',
    power: 110,
    accuracy: 85,
    maxPp: 5,
    category: 'special',
    statusEffect: 'burn',
    statusChance: 0.2,
    vfx: 'Fire',
    desc: 'An all-consuming star-shaped blaze engulfs the target. May inflict a burn.',
    compatibleTypes: ['Fire', 'Dragon', 'Normal', 'Rock', 'Ground', 'Flying'],
    move: {
      id: 'tm_fire_blast',
      name: 'Fire Blast',
      type: 'Fire',
      power: 110,
      accuracy: 85,
      maxPp: 5,
      category: 'special',
      statusEffect: 'burn',
      statusChance: 0.2,
      vfx: 'Fire',
      desc: 'An all-consuming star-shaped blaze engulfs the target. May inflict a burn.',
    },
  },
  tm27_fissure: {
    tmId: 'tm27_fissure',
    number: 'TM27',
    name: 'Fissure',
    type: 'Ground',
    power: 115,
    accuracy: 80,
    maxPp: 5,
    category: 'physical',
    ohko: true,
    vfx: 'Ground',
    desc: 'Opens a roaring tectonic rift beneath the target for massive Ground damage.',
    compatibleTypes: ['Ground', 'Rock', 'Normal', 'Dragon'],
    move: {
      id: 'tm_fissure',
      name: 'Fissure',
      type: 'Ground',
      power: 115,
      accuracy: 80,
      maxPp: 5,
      category: 'physical',
      ohko: true,
      vfx: 'Ground',
      desc: 'Opens a roaring tectonic rift beneath the target for massive Ground damage.',
    },
  },

  // --- Gen 1 Completion: canonical TM01-TM50 (42 new) ---
  tm01_mega_punch: {
    tmId: 'tm01_mega_punch',
    number: 'TM01',
    name: 'Mega Punch',
    type: 'Normal',
    power: 80,
    accuracy: 85,
    maxPp: 20,
    category: 'physical',
    vfx: 'Normal',
    desc: 'A tremendous punch thrown with overwhelming force.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm01_mega_punch',
      name: 'Mega Punch',
      type: 'Normal',
      power: 80,
      accuracy: 85,
      maxPp: 20,
      category: 'physical',
      vfx: 'Normal',
      desc: 'A tremendous punch thrown with overwhelming force.',
    },
  },
  tm02_razor_wind: {
    tmId: 'tm02_razor_wind',
    number: 'TM02',
    name: 'Razor Wind',
    type: 'Normal',
    power: 80,
    accuracy: 80,
    maxPp: 10,
    category: 'physical',
    highCrit: true,
    vfx: 'Normal',
    desc: 'Whips up whirling blades of wind on the first turn, then strikes. High critical-hit ratio.',
    compatibleTypes: ['Normal', 'Flying', 'Grass', 'Bug', 'Dragon', 'Psychic'],
    move: {
      id: 'tm02_razor_wind',
      name: 'Razor Wind',
      type: 'Normal',
      power: 80,
      accuracy: 80,
      maxPp: 10,
      category: 'physical',
      highCrit: true,
      vfx: 'Normal',
      desc: 'Whips up whirling blades of wind on the first turn, then strikes. High critical-hit ratio.',
    },
  },
  tm03_swords_dance: {
    tmId: 'tm03_swords_dance',
    number: 'TM03',
    name: 'Swords Dance',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 20,
    category: 'status',
    statBoost: { atk: 2 },
    vfx: 'Normal',
    desc: 'A frenetic dance that sharply raises the user’s Attack.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm03_swords_dance',
      name: 'Swords Dance',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 20,
      category: 'status',
      statBoost: { atk: 2 },
      vfx: 'Normal',
      desc: 'A frenetic dance that sharply raises the user’s Attack.',
    },
  },
  tm04_whirlwind: {
    tmId: 'tm04_whirlwind',
    number: 'TM04',
    name: 'Whirlwind',
    type: 'Normal',
    power: 0,
    accuracy: 85,
    maxPp: 20,
    category: 'status',
    vfx: 'Normal',
    desc: 'Blows the target away with a great gust, ending a wild encounter.',
    compatibleTypes: ['Normal', 'Flying', 'Dragon', 'Psychic'],
    move: {
      id: 'tm04_whirlwind',
      name: 'Whirlwind',
      type: 'Normal',
      power: 0,
      accuracy: 85,
      maxPp: 20,
      category: 'status',
      vfx: 'Normal',
      desc: 'Blows the target away with a great gust, ending a wild encounter.',
    },
  },
  tm05_mega_kick: {
    tmId: 'tm05_mega_kick',
    number: 'TM05',
    name: 'Mega Kick',
    type: 'Normal',
    power: 120,
    accuracy: 75,
    maxPp: 5,
    category: 'physical',
    vfx: 'Normal',
    desc: 'A powerful kick launched with incredible force.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm05_mega_kick',
      name: 'Mega Kick',
      type: 'Normal',
      power: 120,
      accuracy: 75,
      maxPp: 5,
      category: 'physical',
      vfx: 'Normal',
      desc: 'A powerful kick launched with incredible force.',
    },
  },
  tm07_horn_drill: {
    tmId: 'tm07_horn_drill',
    number: 'TM07',
    name: 'Horn Drill',
    type: 'Normal',
    power: 115,
    accuracy: 60,
    maxPp: 5,
    category: 'physical',
    ohko: true,
    vfx: 'Normal',
    desc: 'Spins its horn like a drill and gores the foe. Can cause a one-hit KO.',
    compatibleTypes: ['Normal', 'Ground', 'Rock', 'Poison', 'Bug', 'Dragon'],
    move: {
      id: 'tm07_horn_drill',
      name: 'Horn Drill',
      type: 'Normal',
      power: 115,
      accuracy: 60,
      maxPp: 5,
      category: 'physical',
      ohko: true,
      vfx: 'Normal',
      desc: 'Spins its horn like a drill and gores the foe. Can cause a one-hit KO.',
    },
  },
  tm08_body_slam: {
    tmId: 'tm08_body_slam',
    number: 'TM08',
    name: 'Body Slam',
    type: 'Normal',
    power: 85,
    accuracy: 100,
    maxPp: 15,
    category: 'physical',
    statusEffect: 'paralyze',
    statusChance: 0.3,
    vfx: 'Normal',
    desc: 'Drops its full body weight on the foe. May paralyze.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm08_body_slam',
      name: 'Body Slam',
      type: 'Normal',
      power: 85,
      accuracy: 100,
      maxPp: 15,
      category: 'physical',
      statusEffect: 'paralyze',
      statusChance: 0.3,
      vfx: 'Normal',
      desc: 'Drops its full body weight on the foe. May paralyze.',
    },
  },
  tm09_take_down: {
    tmId: 'tm09_take_down',
    number: 'TM09',
    name: 'Take Down',
    type: 'Normal',
    power: 90,
    accuracy: 85,
    maxPp: 20,
    category: 'physical',
    recoil: 0.25,
    vfx: 'Normal',
    desc: 'A reckless full-body charge. Deals 25% recoil.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm09_take_down',
      name: 'Take Down',
      type: 'Normal',
      power: 90,
      accuracy: 85,
      maxPp: 20,
      category: 'physical',
      recoil: 0.25,
      vfx: 'Normal',
      desc: 'A reckless full-body charge. Deals 25% recoil.',
    },
  },
  tm10_double_edge: {
    tmId: 'tm10_double_edge',
    number: 'TM10',
    name: 'Double-Edge',
    type: 'Normal',
    power: 100,
    accuracy: 100,
    maxPp: 15,
    category: 'physical',
    recoil: 0.25,
    vfx: 'Normal',
    desc: 'A life-risking tackle that deals heavy recoil damage to the user.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm10_double_edge',
      name: 'Double-Edge',
      type: 'Normal',
      power: 100,
      accuracy: 100,
      maxPp: 15,
      category: 'physical',
      recoil: 0.25,
      vfx: 'Normal',
      desc: 'A life-risking tackle that deals heavy recoil damage to the user.',
    },
  },
  tm12_water_gun: {
    tmId: 'tm12_water_gun',
    number: 'TM12',
    name: 'Water Gun',
    type: 'Water',
    power: 40,
    accuracy: 100,
    maxPp: 25,
    category: 'special',
    vfx: 'Water',
    desc: 'Squirts water forcefully at the target.',
    compatibleTypes: ['Water', 'Ice', 'Normal', 'Poison', 'Dragon'],
    move: {
      id: 'tm12_water_gun',
      name: 'Water Gun',
      type: 'Water',
      power: 40,
      accuracy: 100,
      maxPp: 25,
      category: 'special',
      vfx: 'Water',
      desc: 'Squirts water forcefully at the target.',
    },
  },
  tm13_ice_beam: {
    tmId: 'tm13_ice_beam',
    number: 'TM13',
    name: 'Ice Beam',
    type: 'Ice',
    power: 90,
    accuracy: 100,
    maxPp: 10,
    category: 'special',
    statusEffect: 'freeze',
    statusChance: 0.1,
    vfx: 'Ice',
    desc: 'Blasts the target with an icy beam. May freeze.',
    compatibleTypes: ['Ice', 'Water', 'Psychic', 'Dragon', 'Normal'],
    move: {
      id: 'tm13_ice_beam',
      name: 'Ice Beam',
      type: 'Ice',
      power: 90,
      accuracy: 100,
      maxPp: 10,
      category: 'special',
      statusEffect: 'freeze',
      statusChance: 0.1,
      vfx: 'Ice',
      desc: 'Blasts the target with an icy beam. May freeze.',
    },
  },
  tm14_blizzard: {
    tmId: 'tm14_blizzard',
    number: 'TM14',
    name: 'Blizzard',
    type: 'Ice',
    power: 110,
    accuracy: 85,
    maxPp: 5,
    category: 'special',
    statusEffect: 'freeze',
    statusChance: 0.1,
    vfx: 'Ice',
    desc: 'A howling blizzard engulfs the foe. May freeze.',
    compatibleTypes: ['Ice', 'Water', 'Psychic', 'Dragon', 'Normal'],
    move: {
      id: 'tm14_blizzard',
      name: 'Blizzard',
      type: 'Ice',
      power: 110,
      accuracy: 85,
      maxPp: 5,
      category: 'special',
      statusEffect: 'freeze',
      statusChance: 0.1,
      vfx: 'Ice',
      desc: 'A howling blizzard engulfs the foe. May freeze.',
    },
  },
  tm15_hyper_beam: {
    tmId: 'tm15_hyper_beam',
    number: 'TM15',
    name: 'Hyper Beam',
    type: 'Normal',
    power: 140,
    accuracy: 90,
    maxPp: 5,
    category: 'physical',
    recharge: true,
    vfx: 'Normal',
    desc: 'A devastating beam. The user must recharge on the next turn.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm15_hyper_beam',
      name: 'Hyper Beam',
      type: 'Normal',
      power: 140,
      accuracy: 90,
      maxPp: 5,
      category: 'physical',
      recharge: true,
      vfx: 'Normal',
      desc: 'A devastating beam. The user must recharge on the next turn.',
    },
  },
  tm16_pay_day: {
    tmId: 'tm16_pay_day',
    number: 'TM16',
    name: 'Pay Day',
    type: 'Normal',
    power: 40,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    payDay: true,
    vfx: 'Normal',
    desc: 'Hurls coins at the foe. Scatters bonus coins after battle.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm16_pay_day',
      name: 'Pay Day',
      type: 'Normal',
      power: 40,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      payDay: true,
      vfx: 'Normal',
      desc: 'Hurls coins at the foe. Scatters bonus coins after battle.',
    },
  },
  tm17_submission: {
    tmId: 'tm17_submission',
    number: 'TM17',
    name: 'Submission',
    type: 'Fighting',
    power: 80,
    accuracy: 80,
    maxPp: 25,
    category: 'physical',
    recoil: 0.25,
    vfx: 'Fighting',
    desc: 'A reckless grappling hold. The user takes 25% recoil.',
    compatibleTypes: ['Fighting', 'Normal', 'Rock', 'Ground', 'Poison', 'Bug', 'Psychic'],
    move: {
      id: 'tm17_submission',
      name: 'Submission',
      type: 'Fighting',
      power: 80,
      accuracy: 80,
      maxPp: 25,
      category: 'physical',
      recoil: 0.25,
      vfx: 'Fighting',
      desc: 'A reckless grappling hold. The user takes 25% recoil.',
    },
  },
  tm18_counter: {
    tmId: 'tm18_counter',
    number: 'TM18',
    name: 'Counter',
    type: 'Fighting',
    power: 40,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    vfx: 'Fighting',
    desc: 'Retaliates against a physical hit with double the damage taken.',
    compatibleTypes: ['Fighting', 'Normal', 'Rock', 'Ground', 'Psychic', 'Ghost'],
    move: {
      id: 'tm18_counter',
      name: 'Counter',
      type: 'Fighting',
      power: 40,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      vfx: 'Fighting',
      desc: 'Retaliates against a physical hit with double the damage taken.',
    },
  },
  tm19_seismic_toss: {
    tmId: 'tm19_seismic_toss',
    number: 'TM19',
    name: 'Seismic Toss',
    type: 'Fighting',
    power: 40,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    vfx: 'Fighting',
    desc: 'Hurls the foe skyward. Deals damage equal to the user’s level.',
    compatibleTypes: ['Fighting', 'Normal', 'Rock', 'Ground', 'Psychic'],
    move: {
      id: 'tm19_seismic_toss',
      name: 'Seismic Toss',
      type: 'Fighting',
      power: 40,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      vfx: 'Fighting',
      desc: 'Hurls the foe skyward. Deals damage equal to the user’s level.',
    },
  },
  tm20_rage: {
    tmId: 'tm20_rage',
    number: 'TM20',
    name: 'Rage',
    type: 'Normal',
    power: 40,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    vfx: 'Normal',
    desc: 'A furious, wild flurry of blows.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm20_rage',
      name: 'Rage',
      type: 'Normal',
      power: 40,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      vfx: 'Normal',
      desc: 'A furious, wild flurry of blows.',
    },
  },
  tm22_solar_beam: {
    tmId: 'tm22_solar_beam',
    number: 'TM22',
    name: 'Solar Beam',
    type: 'Grass',
    power: 100,
    accuracy: 100,
    maxPp: 10,
    category: 'special',
    vfx: 'Grass',
    desc: 'Gathers sunlight on the first turn, then fires a bundled beam.',
    compatibleTypes: ['Grass', 'Poison', 'Bug', 'Psychic', 'Flying', 'Dragon', 'Normal'],
    move: {
      id: 'tm22_solar_beam',
      name: 'Solar Beam',
      type: 'Grass',
      power: 100,
      accuracy: 100,
      maxPp: 10,
      category: 'special',
      vfx: 'Grass',
      desc: 'Gathers sunlight on the first turn, then fires a bundled beam.',
    },
  },
  tm23_dragon_rage: {
    tmId: 'tm23_dragon_rage',
    number: 'TM23',
    name: 'Dragon Rage',
    type: 'Dragon',
    power: 40,
    accuracy: 100,
    maxPp: 10,
    category: 'special',
    vfx: 'Dragon',
    desc: 'Hits the target with a shock wave of fixed 40 damage.',
    compatibleTypes: ['Dragon', 'Fire', 'Water', 'Flying', 'Psychic'],
    move: {
      id: 'tm23_dragon_rage',
      name: 'Dragon Rage',
      type: 'Dragon',
      power: 40,
      accuracy: 100,
      maxPp: 10,
      category: 'special',
      vfx: 'Dragon',
      desc: 'Hits the target with a shock wave of fixed 40 damage.',
    },
  },
  tm25_thunder: {
    tmId: 'tm25_thunder',
    number: 'TM25',
    name: 'Thunder',
    type: 'Electric',
    power: 100,
    accuracy: 80,
    maxPp: 10,
    category: 'special',
    statusEffect: 'paralyze',
    statusChance: 0.3,
    vfx: 'Electric',
    desc: 'A wicked thunderbolt is dropped onto the foe. May paralyze.',
    compatibleTypes: ['Electric', 'Flying', 'Water', 'Psychic', 'Dragon', 'Normal', 'Ghost'],
    move: {
      id: 'tm25_thunder',
      name: 'Thunder',
      type: 'Electric',
      power: 100,
      accuracy: 80,
      maxPp: 10,
      category: 'special',
      statusEffect: 'paralyze',
      statusChance: 0.3,
      vfx: 'Electric',
      desc: 'A wicked thunderbolt is dropped onto the foe. May paralyze.',
    },
  },
  tm26_earthquake: {
    tmId: 'tm26_earthquake',
    number: 'TM26',
    name: 'Earthquake',
    type: 'Ground',
    power: 100,
    accuracy: 100,
    maxPp: 10,
    category: 'physical',
    vfx: 'Ground',
    desc: 'Sets off an earthquake that strikes everything nearby.',
    compatibleTypes: ['Ground', 'Rock', 'Normal', 'Fighting', 'Dragon', 'Poison', 'Electric'],
    move: {
      id: 'tm26_earthquake',
      name: 'Earthquake',
      type: 'Ground',
      power: 100,
      accuracy: 100,
      maxPp: 10,
      category: 'physical',
      vfx: 'Ground',
      desc: 'Sets off an earthquake that strikes everything nearby.',
    },
  },
  tm28_dig: {
    tmId: 'tm28_dig',
    number: 'TM28',
    name: 'Dig',
    type: 'Ground',
    power: 80,
    accuracy: 100,
    maxPp: 10,
    category: 'physical',
    vfx: 'Ground',
    desc: 'Burrows underground on the first turn, then strikes from below.',
    compatibleTypes: ['Ground', 'Rock', 'Normal', 'Bug', 'Poison', 'Fighting', 'Water'],
    move: {
      id: 'tm28_dig',
      name: 'Dig',
      type: 'Ground',
      power: 80,
      accuracy: 100,
      maxPp: 10,
      category: 'physical',
      vfx: 'Ground',
      desc: 'Burrows underground on the first turn, then strikes from below.',
    },
  },
  tm29_psychic: {
    tmId: 'tm29_psychic',
    number: 'TM29',
    name: 'Psychic',
    type: 'Psychic',
    power: 90,
    accuracy: 100,
    maxPp: 10,
    category: 'special',
    targetStatDrop: { spDef: -1 },
    statDropChance: 0.3,
    vfx: 'Psychic',
    desc: 'A strong telekinetic force. May lower Sp.DEF.',
    compatibleTypes: ['Psychic', 'Ghost', 'Normal', 'Poison', 'Fighting', 'Water', 'Electric'],
    move: {
      id: 'tm29_psychic',
      name: 'Psychic',
      type: 'Psychic',
      power: 90,
      accuracy: 100,
      maxPp: 10,
      category: 'special',
      targetStatDrop: { spDef: -1 },
      statDropChance: 0.3,
      vfx: 'Psychic',
      desc: 'A strong telekinetic force. May lower Sp.DEF.',
    },
  },
  tm30_teleport: {
    tmId: 'tm30_teleport',
    number: 'TM30',
    name: 'Teleport',
    type: 'Psychic',
    power: 0,
    accuracy: 100,
    maxPp: 20,
    category: 'status',
    vfx: 'Psychic',
    desc: 'Warps away from danger, ending a wild encounter.',
    compatibleTypes: ['Psychic', 'Ghost'],
    move: {
      id: 'tm30_teleport',
      name: 'Teleport',
      type: 'Psychic',
      power: 0,
      accuracy: 100,
      maxPp: 20,
      category: 'status',
      vfx: 'Psychic',
      desc: 'Warps away from danger, ending a wild encounter.',
    },
  },
  tm31_mimic: {
    tmId: 'tm31_mimic',
    number: 'TM31',
    name: 'Mimic',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 10,
    category: 'status',
    vfx: 'Normal',
    desc: 'Copies the last move the foe used for the rest of the battle.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm31_mimic',
      name: 'Mimic',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 10,
      category: 'status',
      vfx: 'Normal',
      desc: 'Copies the last move the foe used for the rest of the battle.',
    },
  },
  tm32_double_team: {
    tmId: 'tm32_double_team',
    number: 'TM32',
    name: 'Double Team',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 15,
    category: 'status',
    statBoost: { eva: 1 },
    vfx: 'Normal',
    desc: 'Creates illusory copies to raise Evasion.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm32_double_team',
      name: 'Double Team',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 15,
      category: 'status',
      statBoost: { eva: 1 },
      vfx: 'Normal',
      desc: 'Creates illusory copies to raise Evasion.',
    },
  },
  tm33_reflect: {
    tmId: 'tm33_reflect',
    number: 'TM33',
    name: 'Reflect',
    type: 'Psychic',
    power: 0,
    accuracy: 100,
    maxPp: 20,
    category: 'status',
    screen: 'reflect',
    vfx: 'Psychic',
    desc: 'Raises a wall of light that halves Physical damage for 5 turns.',
    compatibleTypes: ['Psychic', 'Rock', 'Normal', 'Ice', 'Water', 'Ghost'],
    move: {
      id: 'tm33_reflect',
      name: 'Reflect',
      type: 'Psychic',
      power: 0,
      accuracy: 100,
      maxPp: 20,
      category: 'status',
      screen: 'reflect',
      vfx: 'Psychic',
      desc: 'Raises a wall of light that halves Physical damage for 5 turns.',
    },
  },
  tm35_metronome: {
    tmId: 'tm35_metronome',
    number: 'TM35',
    name: 'Metronome',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 10,
    category: 'status',
    vfx: 'Normal',
    desc: 'Waggles a finger to trigger a randomly chosen move.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'metronome',
      name: 'Metronome',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 10,
      category: 'status',
      vfx: 'Normal',
      desc: 'Waggles a finger to trigger a randomly chosen move.',
    },
  },
  tm36_self_destruct: {
    tmId: 'tm36_self_destruct',
    number: 'TM36',
    name: 'Self-Destruct',
    type: 'Normal',
    power: 130,
    accuracy: 100,
    maxPp: 5,
    category: 'physical',
    explode: true,
    vfx: 'Normal',
    desc: 'Explodes to inflict massive damage. The user faints.',
    compatibleTypes: ['Normal', 'Poison', 'Rock', 'Ground', 'Ghost', 'Electric'],
    move: {
      id: 'tm36_self_destruct',
      name: 'Self-Destruct',
      type: 'Normal',
      power: 130,
      accuracy: 100,
      maxPp: 5,
      category: 'physical',
      explode: true,
      vfx: 'Normal',
      desc: 'Explodes to inflict massive damage. The user faints.',
    },
  },
  tm37_egg_bomb: {
    tmId: 'tm37_egg_bomb',
    number: 'TM37',
    name: 'Egg Bomb',
    type: 'Normal',
    power: 100,
    accuracy: 75,
    maxPp: 10,
    category: 'physical',
    vfx: 'Normal',
    desc: 'Hurls a huge egg at the target with great force.',
    compatibleTypes: ['Normal', 'Grass', 'Psychic'],
    move: {
      id: 'tm37_egg_bomb',
      name: 'Egg Bomb',
      type: 'Normal',
      power: 100,
      accuracy: 75,
      maxPp: 10,
      category: 'physical',
      vfx: 'Normal',
      desc: 'Hurls a huge egg at the target with great force.',
    },
  },
  tm39_swift: {
    tmId: 'tm39_swift',
    number: 'TM39',
    name: 'Swift',
    type: 'Normal',
    power: 60,
    accuracy: 100,
    maxPp: 20,
    category: 'physical',
    alwaysHits: true,
    vfx: 'Normal',
    desc: 'Star-shaped rays strike the foe. This attack never misses.',
    compatibleTypes: ['Normal', 'Psychic', 'Flying', 'Fire', 'Electric'],
    move: {
      id: 'tm39_swift',
      name: 'Swift',
      type: 'Normal',
      power: 60,
      accuracy: 100,
      maxPp: 20,
      category: 'physical',
      alwaysHits: true,
      vfx: 'Normal',
      desc: 'Star-shaped rays strike the foe. This attack never misses.',
    },
  },
  tm40_skull_bash: {
    tmId: 'tm40_skull_bash',
    number: 'TM40',
    name: 'Skull Bash',
    type: 'Normal',
    power: 100,
    accuracy: 100,
    maxPp: 15,
    category: 'physical',
    vfx: 'Normal',
    desc: 'Tucks in its head on the first turn, then rams the foe.',
    compatibleTypes: ['Normal', 'Water', 'Rock', 'Ground', 'Dragon'],
    move: {
      id: 'tm40_skull_bash',
      name: 'Skull Bash',
      type: 'Normal',
      power: 100,
      accuracy: 100,
      maxPp: 15,
      category: 'physical',
      vfx: 'Normal',
      desc: 'Tucks in its head on the first turn, then rams the foe.',
    },
  },
  tm41_soft_boiled: {
    tmId: 'tm41_soft_boiled',
    number: 'TM41',
    name: 'Soft-Boiled',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 10,
    category: 'status',
    selfHeal: 0.5,
    vfx: 'Normal',
    desc: 'Restores up to half of the user’s maximum HP.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm41_soft_boiled',
      name: 'Soft-Boiled',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 10,
      category: 'status',
      selfHeal: 0.5,
      vfx: 'Normal',
      desc: 'Restores up to half of the user’s maximum HP.',
    },
  },
  tm42_dream_eater: {
    tmId: 'tm42_dream_eater',
    number: 'TM42',
    name: 'Dream Eater',
    type: 'Psychic',
    power: 100,
    accuracy: 100,
    maxPp: 15,
    category: 'special',
    drain: 0.5,
    vfx: 'Psychic',
    desc: 'Eats the dreams of a sleeping foe and absorbs HP. Fails on awake targets.',
    compatibleTypes: ['Psychic', 'Ghost', 'Poison'],
    move: {
      id: 'tm42_dream_eater',
      name: 'Dream Eater',
      type: 'Psychic',
      power: 100,
      accuracy: 100,
      maxPp: 15,
      category: 'special',
      drain: 0.5,
      vfx: 'Psychic',
      desc: 'Eats the dreams of a sleeping foe and absorbs HP. Fails on awake targets.',
    },
  },
  tm43_sky_attack: {
    tmId: 'tm43_sky_attack',
    number: 'TM43',
    name: 'Sky Attack',
    type: 'Flying',
    power: 140,
    accuracy: 90,
    maxPp: 5,
    category: 'physical',
    flinchChance: 0.3,
    vfx: 'Flying',
    desc: 'Glows on the first turn, then dives at the foe. May cause flinching.',
    compatibleTypes: ['Flying', 'Fire', 'Dragon', 'Normal'],
    move: {
      id: 'tm43_sky_attack',
      name: 'Sky Attack',
      type: 'Flying',
      power: 140,
      accuracy: 90,
      maxPp: 5,
      category: 'physical',
      flinchChance: 0.3,
      vfx: 'Flying',
      desc: 'Glows on the first turn, then dives at the foe. May cause flinching.',
    },
  },
  tm44_rest: {
    tmId: 'tm44_rest',
    number: 'TM44',
    name: 'Rest',
    type: 'Psychic',
    power: 0,
    accuracy: 100,
    maxPp: 10,
    category: 'status',
    vfx: 'Psychic',
    desc: 'Sleeps for two turns to fully restore HP and cure status.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm44_rest',
      name: 'Rest',
      type: 'Psychic',
      power: 0,
      accuracy: 100,
      maxPp: 10,
      category: 'status',
      vfx: 'Psychic',
      desc: 'Sleeps for two turns to fully restore HP and cure status.',
    },
  },
  tm45_thunder_wave: {
    tmId: 'tm45_thunder_wave',
    number: 'TM45',
    name: 'Thunder Wave',
    type: 'Electric',
    power: 0,
    accuracy: 100,
    maxPp: 20,
    category: 'status',
    statusEffect: 'paralyze',
    statusChance: 1,
    vfx: 'Electric',
    desc: 'A weak electric charge that paralyzes the foe.',
    compatibleTypes: ['Electric', 'Water', 'Normal', 'Psychic', 'Ghost', 'Flying', 'Dragon'],
    move: {
      id: 'tm45_thunder_wave',
      name: 'Thunder Wave',
      type: 'Electric',
      power: 0,
      accuracy: 100,
      maxPp: 20,
      category: 'status',
      statusEffect: 'paralyze',
      statusChance: 1,
      vfx: 'Electric',
      desc: 'A weak electric charge that paralyzes the foe.',
    },
  },
  tm47_explosion: {
    tmId: 'tm47_explosion',
    number: 'TM47',
    name: 'Explosion',
    type: 'Normal',
    power: 170,
    accuracy: 100,
    maxPp: 5,
    category: 'physical',
    explode: true,
    vfx: 'Normal',
    desc: 'A massive blast that devastates the foe. The user faints.',
    compatibleTypes: ['Normal', 'Poison', 'Rock', 'Ground', 'Ghost', 'Electric'],
    move: {
      id: 'tm47_explosion',
      name: 'Explosion',
      type: 'Normal',
      power: 170,
      accuracy: 100,
      maxPp: 5,
      category: 'physical',
      explode: true,
      vfx: 'Normal',
      desc: 'A massive blast that devastates the foe. The user faints.',
    },
  },
  tm48_rock_slide: {
    tmId: 'tm48_rock_slide',
    number: 'TM48',
    name: 'Rock Slide',
    type: 'Rock',
    power: 75,
    accuracy: 90,
    maxPp: 10,
    category: 'physical',
    flinchChance: 0.3,
    vfx: 'Rock',
    desc: 'Large boulders crash onto the foe. May cause flinching.',
    compatibleTypes: ['Rock', 'Ground', 'Fighting', 'Normal', 'Dragon'],
    move: {
      id: 'tm48_rock_slide',
      name: 'Rock Slide',
      type: 'Rock',
      power: 75,
      accuracy: 90,
      maxPp: 10,
      category: 'physical',
      flinchChance: 0.3,
      vfx: 'Rock',
      desc: 'Large boulders crash onto the foe. May cause flinching.',
    },
  },
  tm49_tri_attack: {
    tmId: 'tm49_tri_attack',
    number: 'TM49',
    name: 'Tri Attack',
    type: 'Normal',
    power: 80,
    accuracy: 100,
    maxPp: 10,
    category: 'physical',
    statusEffect: 'paralyze',
    statusChance: 0.2,
    vfx: 'Normal',
    desc: 'Fires three beams at once. May paralyze.',
    compatibleTypes: ['Normal', 'Psychic', 'Electric', 'Dragon', 'Flying'],
    move: {
      id: 'tm49_tri_attack',
      name: 'Tri Attack',
      type: 'Normal',
      power: 80,
      accuracy: 100,
      maxPp: 10,
      category: 'physical',
      statusEffect: 'paralyze',
      statusChance: 0.2,
      vfx: 'Normal',
      desc: 'Fires three beams at once. May paralyze.',
    },
  },
  tm50_substitute: {
    tmId: 'tm50_substitute',
    number: 'TM50',
    name: 'Substitute',
    type: 'Normal',
    power: 0,
    accuracy: 100,
    maxPp: 10,
    category: 'status',
    vfx: 'Normal',
    desc: 'Sacrifices a quarter of max HP to create a decoy that absorbs hits.',
    compatibleAll: true,
    compatibleTypes: ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon'],
    move: {
      id: 'tm50_substitute',
      name: 'Substitute',
      type: 'Normal',
      power: 0,
      accuracy: 100,
      maxPp: 10,
      category: 'status',
      vfx: 'Normal',
      desc: 'Sacrifices a quarter of max HP to create a decoy that absorbs hits.',
    },
  },
};

export function getDisplayName(creature) {
  if (!creature) return '';
  const nick = typeof creature.nickname === 'string' ? creature.nickname.trim() : '';
  return nick || creature.name || SPECIES[creature.speciesId]?.name || '';
}

export function canLearnTm(creature, tmId) {
  const tm =
    TM_MOVES[tmId] ||
    Object.values(TM_MOVES).find((entry) => entry.tmId === tmId || entry.move?.id === tmId);
  if (!creature || !tm) return false;
  if (Array.isArray(creature.moves) && creature.moves.some((m) => m.id === tm.move.id)) {
    return false;
  }
  if (tm.compatibleAll) return true;
  const sp = SPECIES[creature.speciesId];
  if (sp?.isLegendary) return true;
  const types = Array.isArray(creature.types) && creature.types.length > 0
    ? creature.types
    : sp?.types || (sp?.type ? [sp.type] : []);
  if (Array.isArray(tm.compatibleSpecies) && tm.compatibleSpecies.includes(creature.speciesId)) {
    return true;
  }
  if (Array.isArray(tm.compatibleTypes)) {
    return types.some((t) => tm.compatibleTypes.includes(t));
  }
  return true;
}

export function teachMove(creature, moveObj, replaceIdx = null) {
  if (!creature || !moveObj) {
    return { learned: false, reason: 'invalid', replacedMove: null };
  }
  const rawMove = moveObj.move ? moveObj.move : moveObj;
  const maxPp = Number(rawMove.maxPp) || 15;
  const newMove = { ...rawMove, maxPp, pp: maxPp };

  if (!Array.isArray(creature.moves)) {
    creature.moves = [];
  }
  if (creature.moves.some((m) => m.id === newMove.id)) {
    return { learned: false, reason: 'already_known', replacedMove: null };
  }
  if (creature.moves.length < 4 && (replaceIdx === null || replaceIdx === undefined)) {
    creature.moves.push(newMove);
    return { learned: true, replacedMove: null, move: newMove };
  }
  if (
    replaceIdx !== null &&
    replaceIdx !== undefined &&
    Number.isInteger(Number(replaceIdx)) &&
    Number(replaceIdx) >= 0 &&
    Number(replaceIdx) < creature.moves.length
  ) {
    const idx = Number(replaceIdx);
    const replacedMove = creature.moves[idx];
    creature.moves[idx] = newMove;
    return { learned: true, replacedMove, move: newMove };
  }
  return { learned: false, reason: 'full', replacedMove: null };
}

export function computeStats(speciesId, level, nature = null, vitaminUses = null) {
  const sp = SPECIES[speciesId];
  if (!sp) {
    throw new Error(`Unknown speciesId: ${speciesId}`);
  }
  const lvl = Math.max(1, Number(level) || 1);
  const nat = resolveNature(nature);
  const mult = (statKey) => {
    if (!nat || !nat.up || !nat.down || nat.up === nat.down) return 1.0;
    if (nat.up === statKey) return 1.1;
    if (nat.down === statKey) return 0.9;
    return 1.0;
  };
  const vit = (key) => {
    if (!vitaminUses || typeof vitaminUses !== 'object') return 0;
    return Math.min(10, Math.max(0, Number(vitaminUses[key]) || 0));
  };
  const calcStat = (base, statKey) =>
    Math.max(1, Math.round((Math.floor((base * 2 * lvl) / 100) + 5) * mult(statKey)));
  return {
    maxHp: Math.floor((sp.baseStats.hp * 2 * lvl) / 100) + lvl + 10 + vit('hp') * 4,
    atk: calcStat(sp.baseStats.atk, 'atk') + vit('atk') * 3,
    def: calcStat(sp.baseStats.def, 'def') + vit('def') * 3,
    spAtk: calcStat(sp.baseStats.spAtk ?? sp.baseStats.atk, 'spAtk') + vit('sp') * 3,
    spDef: calcStat(sp.baseStats.spDef ?? sp.baseStats.def, 'spDef') + vit('sp') * 3,
    spd: calcStat(sp.baseStats.spd, 'spd') + vit('spd') * 3,
  };
}

export function buildMovesForLevel(speciesId, level = 5) {
  const sp = SPECIES[speciesId];
  if (!sp) return [];
  const lvl = Math.max(1, Number(level) || 1);
  const list = [];
  const pushUnique = (rawMove) => {
    if (!rawMove) return;
    if (list.some((m) => m.id === rawMove.id)) return;
    const maxPp = Number(rawMove.maxPp) || 15;
    list.push({ ...cloneMoveObj(rawMove), maxPp, pp: maxPp });
    if (list.length > 4) {
      list.shift();
    }
  };
  const baseList = Array.isArray(sp.startMoves) && sp.startMoves.length > 0 ? sp.startMoves : sp.moves || [];
  for (const m of baseList) {
    pushUnique(m);
  }
  if (Array.isArray(sp.learnset)) {
    for (const entry of sp.learnset) {
      if (entry && entry.level <= lvl && entry.move) {
        pushUnique(entry.move);
      }
    }
  }
  return list;
}

export function xpForNextLevel(level) {
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  return lvl >= 100 ? Infinity : Math.max(15, Math.pow(lvl + 1, 3) - Math.pow(lvl, 3));
}

function normalizeMoveCategory(move, sp) {
  if (!move) return move;
  if (move.category === 'physical' || move.category === 'special' || move.category === 'status') {
    return move;
  }
  const spMatch = sp?.moves?.find((sm) => sm.id === move.id)
    || sp?.learnset?.find((e) => e.move?.id === move.id)?.move;
  if (spMatch) {
    return { ...move, category: spMatch.category };
  }
  const tmMatch = Object.values(TM_MOVES).find((tm) => tm.move.id === move.id);
  if (tmMatch) {
    return { ...move, category: tmMatch.move.category };
  }
  if (!move.power || move.power <= 0) {
    return { ...move, category: 'status' };
  }
  const physicalTypes = new Set(['Normal', 'Fighting', 'Poison', 'Ground', 'Flying', 'Bug', 'Rock', 'Ghost']);
  return { ...move, category: physicalTypes.has(move.type) ? 'physical' : 'special' };
}

export function ensureCreatureFields(c) {
  if (!c || typeof c !== 'object') return c;
  const sp = SPECIES[c.speciesId];
  const rawLevel = c.level === null || c.level === undefined || c.level === '' ? NaN : Number(c.level);
  const level = Number.isFinite(rawLevel) ? Math.max(1, Math.min(100, Math.floor(rawLevel))) : 5;
  const nat = resolveNature(c.nature);
  c.nature = nat.id;
  if (c.nickname === undefined || c.nickname === null) {
    c.nickname = null;
  } else if (typeof c.nickname === 'string') {
    const trimmed = sanitizeDisplayText(c.nickname, 12);
    c.nickname = trimmed || null;
  } else {
    c.nickname = null;
  }

  if (sp) {
    const stats = computeStats(sp.id, level, c.nature, c.vitaminUses);
    c.uid = typeof c.uid === 'string' && c.uid.trim() ? c.uid : `${sp.id}_${Math.random().toString(36).slice(2, 10)}`;
    c.name = sp.name;
    c.type = sp.type;
    c.types = [...sp.types];
    c.level = level;
    const rawXp = Number(c.xp);
    c.xp = Number.isFinite(rawXp) && rawXp > 0 ? Math.floor(rawXp) : 0;
    c.nextXp = xpForNextLevel(level);
    c.maxHp = finitePosStat(c.maxHp, stats.maxHp);
    const rawHp = c.hp === undefined || c.hp === null ? c.maxHp : Number(c.hp);
    c.hp = Number.isFinite(rawHp) ? Math.min(c.maxHp, Math.max(0, Math.floor(rawHp))) : c.maxHp;
    c.atk = finitePosStat(c.atk, stats.atk);
    c.def = finitePosStat(c.def, stats.def);
    c.spAtk = finitePosStat(c.spAtk, stats.spAtk);
    c.spDef = finitePosStat(c.spDef, stats.spDef);
    c.spd = finitePosStat(c.spd, stats.spd);
    c.status = typeof c.status === 'string' && VALID_STATUSES.has(c.status) ? c.status : null;
    const rawStatusTurns = Number(c.statusTurns);
    c.statusTurns = Number.isFinite(rawStatusTurns) && rawStatusTurns > 0 ? Math.floor(rawStatusTurns) : 0;
    c.atkStage = clampStage(c.atkStage);
    c.defStage = clampStage(c.defStage);
    c.spAtkStage = clampStage(c.spAtkStage);
    c.spDefStage = clampStage(c.spDefStage);
    c.spdStage = clampStage(c.spdStage);
    c.accStage = clampStage(c.accStage);
    c.evaStage = clampStage(c.evaStage);
    c.isTraded = Boolean(c.isTraded);
    const validMoves = Array.isArray(c.moves) ? c.moves.filter((m) => m && typeof m === 'object') : [];
    if (validMoves.length > 0) {
      c.moves = validMoves.map((m, i) => sanitizeCreatureMove(m, sp, i));
    } else {
      c.moves = buildMovesForLevel(sp.id, level);
    }
  } else {
    c.isTraded = Boolean(c.isTraded);
    c.status = typeof c.status === 'string' && VALID_STATUSES.has(c.status) ? c.status : null;
    c.spAtk = finitePosStat(c.spAtk, finitePosStat(c.atk, 10));
    c.spDef = finitePosStat(c.spDef, finitePosStat(c.def, 10));
    if (Array.isArray(c.moves)) {
      c.moves = c.moves
        .filter((m) => m && typeof m === 'object')
        .map((m, i) => sanitizeCreatureMove(m, null, i));
    }
  }
  return c;
}

export function createCreatureInstance(speciesId, level = 5) {
  const sp = SPECIES[speciesId];
  if (!sp) {
    throw new Error(`Unknown speciesId: ${speciesId}`);
  }
  const natureObj = NATURE_LIST[Math.floor(Math.random() * NATURE_LIST.length)] || NATURES.stoic;
  const stats = computeStats(speciesId, level, natureObj.id);
  return {
    uid: `${speciesId}_${Math.random().toString(36).slice(2, 10)}`,
    speciesId,
    name: sp.name,
    nickname: null,
    nature: natureObj.id,
    type: sp.type,
    types: [...sp.types],
    level,
    xp: 0,
    nextXp: xpForNextLevel(level),
    hp: stats.maxHp,
    ...stats,
    status: null,
    statusTurns: 0,
    atkStage: 0,
    defStage: 0,
    spAtkStage: 0,
    spDefStage: 0,
    spdStage: 0,
    accStage: 0,
    evaStage: 0,
    isTraded: false,
    moves: buildMovesForLevel(speciesId, level),
  };
}

function applySingleLevelUp(creature, statDeltas, pendingMoves) {
  ensureCreatureFields(creature);
  creature.level += 1;
  const prev = {
    maxHp: creature.maxHp,
    atk: creature.atk,
    def: creature.def,
    spAtk: creature.spAtk,
    spDef: creature.spDef,
    spd: creature.spd,
  };
  const nextStats = computeStats(creature.speciesId, creature.level, creature.nature, creature.vitaminUses);
  creature.maxHp = nextStats.maxHp;
  creature.atk = nextStats.atk;
  creature.def = nextStats.def;
  creature.spAtk = nextStats.spAtk;
  creature.spDef = nextStats.spDef;
  creature.spd = nextStats.spd;

  statDeltas.maxHp += nextStats.maxHp - prev.maxHp;
  statDeltas.atk += nextStats.atk - prev.atk;
  statDeltas.def += nextStats.def - prev.def;
  statDeltas.spAtk += nextStats.spAtk - prev.spAtk;
  statDeltas.spDef += nextStats.spDef - prev.spDef;
  statDeltas.spd += nextStats.spd - prev.spd;

  if (creature.hp > 0) {
    creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(2, nextStats.maxHp - prev.maxHp));
  }
  creature.nextXp = xpForNextLevel(creature.level);

  const sp = SPECIES[creature.speciesId];
  if (Array.isArray(sp?.learnset)) {
    for (const entry of sp.learnset) {
      if (entry.level === creature.level && entry.move) {
        const alreadyKnown = creature.moves?.some((m) => m.id === entry.move.id);
        const alreadyQueued = pendingMoves.some((m) => m.id === entry.move.id);
        if (!alreadyKnown && !alreadyQueued) {
          pendingMoves.push({ ...entry.move, pp: entry.move.maxPp });
        }
      }
    }
  }
}

export function awardCreatureXp(creature, xpGain) {
  ensureCreatureFields(creature);
  creature.xp += xpGain;
  let leveledUp = false;
  let levelsGained = 0;
  const statDeltas = { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 };
  const pendingMoves = [];

  while (creature.level < 100 && creature.xp >= creature.nextXp) {
    creature.xp -= creature.nextXp;
    applySingleLevelUp(creature, statDeltas, pendingMoves);
    leveledUp = true;
    levelsGained += 1;
  }
  if (creature.level >= 100) {
    creature.xp = 0;
    creature.nextXp = Infinity;
  }

  const sp = SPECIES[creature.speciesId];
  const canEvolveTo =
    sp?.evolvesTo && creature.level >= sp.evolvesTo.level
      ? sp.evolvesTo.speciesId
      : null;

  return { leveledUp, levelsGained, statDeltas, pendingMoves, canEvolveTo };
}

export function applyRareCandy(creature) {
  ensureCreatureFields(creature);
  const statDeltas = { maxHp: 0, atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0 };
  const pendingMoves = [];
  if (creature.level >= 100) {
    return {
      leveledUp: false,
      levelsGained: 0,
      statDeltas,
      pendingMoves,
      canEvolveTo: null,
    };
  }

  creature.xp = 0;
  applySingleLevelUp(creature, statDeltas, pendingMoves);

  const sp = SPECIES[creature.speciesId];
  const canEvolveTo =
    sp?.evolvesTo && creature.level >= sp.evolvesTo.level
      ? sp.evolvesTo.speciesId
      : null;

  return {
    leveledUp: true,
    levelsGained: 1,
    statDeltas,
    pendingMoves,
    canEvolveTo,
  };
}

export function getStoneEvolutionTarget(speciesId, itemId) {
  const sp = SPECIES[speciesId];
  if (!sp || !itemId || !Array.isArray(sp.evolutions)) return null;
  const match = sp.evolutions.find((evo) => {
    if (evo.method === 'stone') return evo.stone === itemId;
    if (evo.method === 'trade') return itemId === 'joe_link_cable';
    return false;
  });
  return match ? match.speciesId : null;
}

export function evolveCreature(creature, targetSpeciesId = null) {
  ensureCreatureFields(creature);
  const sp = SPECIES[creature.speciesId];
  const targetId = targetSpeciesId || sp?.evolvesTo?.speciesId;
  if (!targetId || !SPECIES[targetId]) {
    return null;
  }
  const nextSp = SPECIES[targetId];
  const oldMax = creature.maxHp;
  const nextStats = computeStats(nextSp.id, creature.level, creature.nature, creature.vitaminUses);

  creature.speciesId = nextSp.id;
  creature.name = nextSp.name;
  creature.type = nextSp.type;
  creature.types = [...nextSp.types];
  creature.maxHp = nextStats.maxHp;
  creature.atk = nextStats.atk;
  creature.def = nextStats.def;
  creature.spAtk = nextStats.spAtk;
  creature.spDef = nextStats.spDef;
  creature.spd = nextStats.spd;
  if (creature.hp > 0) {
    creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(1, creature.maxHp - oldMax));
  }
  if (!Array.isArray(creature.moves) || creature.moves.length === 0) {
    creature.moves = buildMovesForLevel(nextSp.id, creature.level);
  }
  return creature;
}

export function getEvolutionLearnedMoves(creature, { levelsGained = 1 } = {}) {
  if (!creature) return [];
  ensureCreatureFields(creature);
  const sp = SPECIES[creature.speciesId];
  if (!Array.isArray(sp?.learnset)) return [];
  const minLevel = creature.level - Math.max(1, Number(levelsGained) || 1) + 1;
  const knownIds = new Set((creature.moves || []).map((m) => m.id));
  const queuedIds = new Set();
  const out = [];
  for (const entry of sp.learnset) {
    if (!entry?.move || entry.level < minLevel || entry.level > creature.level) continue;
    const id = entry.move.id;
    if (knownIds.has(id) || queuedIds.has(id)) continue;
    queuedIds.add(id);
    out.push({ creature, move: { ...entry.move, pp: entry.move.maxPp } });
  }
  return out;
}

export function healCreature(creature) {
  ensureCreatureFields(creature);
  creature.hp = creature.maxHp;
  creature.status = null;
  creature.statusTurns = 0;
  creature.atkStage = 0;
  creature.defStage = 0;
  creature.spAtkStage = 0;
  creature.spDefStage = 0;
  creature.spdStage = 0;
  creature.accStage = 0;
  creature.evaStage = 0;
  if (Array.isArray(creature.moves)) {
    for (const move of creature.moves) {
      move.pp = move.maxPp;
    }
  }
  return creature;
}
