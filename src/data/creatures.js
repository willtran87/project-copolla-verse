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

export const SPECIES = {
  pyrojoe: {
    id: 'pyrojoe',
    number: '001',
    name: 'Pyrojoe',
    speciesTitle: 'Flame Lizard Joe',
    heightM: 0.7,
    weightKg: 9.5,
    type: 'Fire',
    types: ['Fire'],
    isStarter: true,
    modelUrl: '/models/creatures/pyrojoe.glb',
    targetHeight: 1.12,
    catchRate: 0.72,
    habitat: 'Copolla Village & Route 2 Ember Badlands',
    lore: 'An exuberant flame lizard bearing Joe’s unmistakable warm smile. Its tail flame burns brighter whenever someone compliments its eyebrows.',
    baseStats: { hp: 56, atk: 64, def: 48, spAtk: 68, spDef: 52, spd: 62 },
    evolvesTo: { speciesId: 'blazojoe', level: 9 },
    moves: [
      { id: 'ember_toss', name: 'Ember Toss', type: 'Fire', power: 44, accuracy: 100, maxPp: 25, category: 'special', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Hurls swirling sparks straight from Joe’s tail flame. May burn.' },
      { id: 'joe_glare_dash', name: 'Joe Tackle', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Charges headfirst with unwavering eye contact.' },
      { id: 'warm_stubble_scorch', name: 'Cinder Snap', type: 'Fire', power: 54, accuracy: 96, maxPp: 15, category: 'physical', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Snaps fiery jaws with polite suburban confidence.' },
      { id: 'stoke_flame', name: 'Stoke Smile', type: 'Fire', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Fire', desc: 'Fans its tail flame to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 6, move: { id: 'flame_wheel_joe', name: 'Searing Dash', type: 'Fire', power: 58, accuracy: 98, maxPp: 18, category: 'physical', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Cloaks itself in flame and charges at full speed.' } },
      { level: 7, move: { id: 'focus_energy_joe', name: 'Focus Energy', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, category: 'status', focusEnergy: true, vfx: 'Fire', desc: 'Takes a deep breath to quadruple its critical-hit ratio.' } },
      { level: 8, move: { id: 'smokescreen_grin', name: 'Ember Burst', type: 'Fire', power: 66, accuracy: 95, maxPp: 15, category: 'special', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Fires a focused ring of crimson sparks.' } },
      { level: 11, move: { id: 'fire_fang_joe', name: 'Blaze Fang', type: 'Fire', power: 74, accuracy: 95, maxPp: 14, category: 'physical', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Bites down with superheated fangs.' } },
      { level: 14, move: { id: 'solar_flare_joe', name: 'Hearth Nova', type: 'Fire', power: 86, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Releases a dazzling wave of roaring fire.' } },
    ],
  },
  blazojoe: {
    id: 'blazojoe',
    number: '002',
    name: 'Blazojoe',
    speciesTitle: 'Inferno Dragon Joe',
    heightM: 1.7,
    weightKg: 88.5,
    type: 'Fire',
    types: ['Fire'],
    isStarter: false,
    modelUrl: '/models/creatures/blazojoe.glb',
    targetHeight: 1.42,
    catchRate: 0.38,
    habitat: 'Evolved from Pyrojoe',
    lore: 'Sprouting blazing draconic wings and twin horns, Blazojoe radiates heroic furnace heat while keeping Joe’s most reassuring Tuesday-morning grin.',
    baseStats: { hp: 78, atk: 88, def: 66, spAtk: 92, spDef: 72, spd: 82 },
    moves: [
      { id: 'pyro_joe_flare', name: 'Pyro Joe Flare', type: 'Fire', power: 68, accuracy: 94, maxPp: 15, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Unleashes a roaring orange vortex of heat. May cause a burn.' },
      { id: 'wing_blaze', name: 'Blaze Wing', type: 'Flying', power: 60, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Flying', desc: 'Strikes with sweeping, ember-trailing wings.' },
      { id: 'inferno_crest', name: 'Inferno Crest', type: 'Fire', power: 82, accuracy: 88, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.3, vfx: 'Fire', desc: 'Erupts a blazing column of dragonfire over the foe.' },
      { id: 'will_o_grin', name: 'Searing Gaze', type: 'Fire', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'burn', statusChance: 1.0, vfx: 'Fire', desc: 'Focuses a friendly yet scorching stare that burns the foe.' },
    ],
    learnset: [
      { level: 11, move: { id: 'dragon_claw_joe', name: 'Crimson Claw', type: 'Dragon', power: 76, accuracy: 96, maxPp: 14, category: 'physical', vfx: 'Dragon', desc: 'Slashes with blazing draconic talons.' } },
      { level: 14, move: { id: 'heat_wave_joe', name: 'Furnace Gale', type: 'Fire', power: 92, accuracy: 90, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Whips up a scorching tempest across the arena.' } },
    ],
  },
  bulbajoe: {
    id: 'bulbajoe',
    number: '003',
    name: 'Bulbajoe',
    speciesTitle: 'Meadow Bulb Joe',
    heightM: 0.7,
    weightKg: 8.4,
    type: 'Grass',
    types: ['Grass'],
    isStarter: true,
    modelUrl: '/models/creatures/bulbajoe.glb',
    targetHeight: 0.96,
    catchRate: 0.75,
    habitat: 'Route 1 Verdant Meadow & Pond',
    lore: 'A sturdy sprout-dino powered by photosynthesis and a relaxed closed-lip grin. The onion bulb on its back stores fresh meadow dew.',
    baseStats: { hp: 64, atk: 54, def: 62, spAtk: 66, spDef: 66, spd: 48 },
    evolvesTo: { speciesId: 'florajoe', level: 9 },
    moves: [
      { id: 'vine_whip', name: 'Leaf Whirl', type: 'Grass', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Grass', desc: 'Launches razor-edged emerald leaves from its back bulb.' },
      { id: 'tackle', name: 'Meadow Ram', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'A solid, friendly shoulder bump.' },
      { id: 'petal_slam', name: 'Sprout Slam', type: 'Grass', power: 54, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Grass', desc: 'Drops leafy weight onto the target.' },
      { id: 'sleep_spore_joe', name: 'Meadow Lullaby', type: 'Grass', power: 0, accuracy: 82, maxPp: 12, category: 'status', statusEffect: 'sleep', statusChance: 1.0, vfx: 'Grass', desc: 'Scatters calming pollen spores that put the foe to sleep.' },
    ],
    learnset: [
      { level: 6, move: { id: 'razor_leaf_joe', name: 'Razor Leaf', type: 'Grass', power: 56, accuracy: 98, maxPp: 20, category: 'physical', vfx: 'Grass', desc: 'Flings sharp spinning leaves at the target.' } },
      { level: 7, move: { id: 'leech_seed_joe', name: 'Leech Seed', type: 'Grass', power: 0, accuracy: 90, maxPp: 10, category: 'status', leechSeed: true, vfx: 'Grass', desc: 'Plants a draining seed on the foe that steals HP every turn.' } },
      { level: 8, move: { id: 'acid_dew_joe', name: 'Dew Burst', type: 'Grass', power: 64, accuracy: 96, maxPp: 15, category: 'special', drain: 0.5, vfx: 'Grass', desc: 'Fires pressurized emerald droplets that drain 50% of damage as HP.' } },
      { level: 11, move: { id: 'seed_bomb_joe', name: 'Seed Volley', type: 'Grass', power: 22, accuracy: 95, maxPp: 15, category: 'physical', multiHit: [2, 5], vfx: 'Grass', desc: 'Launches 2–5 hard-shelled meadow seeds in rapid succession.' } },
      { level: 14, move: { id: 'verdant_beam_joe', name: 'Sunlit Beam', type: 'Grass', power: 86, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Grass', desc: 'Releases stored sunlight in a vibrant beam.' } },
    ],
  },
  florajoe: {
    id: 'florajoe',
    number: '004',
    name: 'Florajoe',
    speciesTitle: 'Lotus Canopy Joe',
    heightM: 1.6,
    weightKg: 78.0,
    type: 'Grass',
    types: ['Grass'],
    isStarter: false,
    modelUrl: '/models/creatures/florajoe.glb',
    targetHeight: 1.22,
    catchRate: 0.38,
    habitat: 'Evolved from Bulbajoe',
    lore: 'Its back bulb has blossomed into a luminous pink-and-gold lotus canopy. Walking beside Florajoe smells like fresh rain and quiet optimism.',
    baseStats: { hp: 86, atk: 72, def: 84, spAtk: 90, spDef: 88, spd: 64 },
    moves: [
      { id: 'solar_bloom', name: 'Lotus Bloom', type: 'Grass', power: 68, accuracy: 95, maxPp: 15, category: 'special', drain: 0.5, vfx: 'Grass', desc: 'Bursts radiant forest petals and drains 50% of damage dealt as HP.' },
      { id: 'root_quake', name: 'Earthbound Root', type: 'Ground', power: 60, accuracy: 95, maxPp: 15, category: 'physical', vfx: 'Ground', desc: 'Sends thick subterranean roots surging under the target.' },
      { id: 'emerald_tempest', name: 'Solar Canopy', type: 'Grass', power: 82, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Grass', desc: 'Channels concentrated sunlight through its lotus crown.' },
      { id: 'toxic_pollen', name: 'Venom Petal', type: 'Poison', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Dusts the opponent with shimmering purple spores that poison.' },
    ],
    learnset: [
      { level: 10, move: { id: 'leech_seed_joe', name: 'Leech Seed', type: 'Grass', power: 0, accuracy: 90, maxPp: 10, category: 'status', leechSeed: true, vfx: 'Grass', desc: 'Plants a draining seed on the foe that steals HP every turn.' } },
      { level: 11, move: { id: 'petal_blizzard_joe', name: 'Petal Surge', type: 'Grass', power: 84, accuracy: 94, maxPp: 12, category: 'physical', vfx: 'Grass', desc: 'Whips up a swirling blizzard of razor petals.' } },
      { level: 14, move: { id: 'sludge_bloom_joe', name: 'Spore Nova', type: 'Poison', power: 82, accuracy: 92, maxPp: 10, category: 'special', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Unleashes violet pollen waves that may poison.' } },
    ],
  },
  aquajoe: {
    id: 'aquajoe',
    number: '005',
    name: 'Aquajoe',
    speciesTitle: 'Pond Turtle Joe',
    heightM: 0.6,
    weightKg: 10.2,
    type: 'Water',
    types: ['Water'],
    isStarter: true,
    modelUrl: '/models/creatures/aquajoe.glb',
    targetHeight: 1.02,
    catchRate: 0.74,
    habitat: 'Route 1 Verdant Pond',
    lore: 'An amphibious turtle with a polished chestnut shell and Joe’s calmest expression. Splashes foes with joyful precision.',
    baseStats: { hp: 60, atk: 56, def: 60, spAtk: 64, spDef: 64, spd: 54 },
    evolvesTo: { speciesId: 'hydrojoe', level: 9 },
    moves: [
      { id: 'aqua_jet', name: 'Splash Surge', type: 'Water', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Water', desc: 'Sprays a pressurized jet of sparkling pond water.' },
      { id: 'shell_bash', name: 'Shell Bump', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Tucks slightly and rams with its smooth shell.' },
      { id: 'bubble_ring', name: 'Bubble Burst', type: 'Water', power: 54, accuracy: 96, maxPp: 15, category: 'special', vfx: 'Water', desc: 'Fires shimmering cerulean water spheres.' },
      { id: 'shell_fortify', name: 'Shell Polish', type: 'Water', power: 0, accuracy: 100, maxPp: 20, category: 'status', statBoost: { def: 2 }, vfx: 'Water', desc: 'Hardens its chestnut shell to sharply raise Defense.' },
    ],
    learnset: [
      { level: 6, move: { id: 'bite_shell_joe', name: 'Pond Crunch', type: 'Normal', power: 56, accuracy: 100, maxPp: 20, category: 'physical', flinchChance: 0.3, vfx: 'Normal', desc: 'Snaps swiftly with sturdy jaws. May cause flinching.' } },
      { level: 8, move: { id: 'water_pulse_joe', name: 'Ripple Pulse', type: 'Water', power: 64, accuracy: 96, maxPp: 16, category: 'special', confuseChance: 0.25, vfx: 'Water', desc: 'Sends concentric rings of rushing water. May confuse.' } },
      { level: 11, move: { id: 'aqua_tail_joe', name: 'Crest Slam', type: 'Water', power: 76, accuracy: 92, maxPp: 12, category: 'physical', vfx: 'Water', desc: 'Swings a torrent-wrapped tail at full force.' } },
      { level: 14, move: { id: 'frost_breath_joe', name: 'Pond Frost', type: 'Ice', power: 72, accuracy: 95, maxPp: 12, category: 'special', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Exhales icy mist that may freeze the target.' } },
    ],
  },
  hydrojoe: {
    id: 'hydrojoe',
    number: '006',
    name: 'Hydrojoe',
    speciesTitle: 'Hydro Cannon Joe',
    heightM: 1.6,
    weightKg: 85.5,
    type: 'Water',
    types: ['Water'],
    isStarter: false,
    modelUrl: '/models/creatures/hydrojoe.glb',
    targetHeight: 1.35,
    catchRate: 0.38,
    habitat: 'Evolved from Aquajoe',
    lore: 'Outfitted with dual shoulder hydro-cannons and navy armor plating, Hydrojoe fires torrential geysers while blinking serenely.',
    baseStats: { hp: 82, atk: 78, def: 82, spAtk: 90, spDef: 86, spd: 68 },
    moves: [
      { id: 'tidal_wave', name: 'Joe Tsunami', type: 'Water', power: 68, accuracy: 94, maxPp: 15, category: 'special', vfx: 'Water', desc: 'Summons a crashing cresting wave across the arena.' },
      { id: 'frost_spray', name: 'Riptide Chill', type: 'Ice', power: 58, accuracy: 96, maxPp: 15, category: 'special', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Blasts frigid pressurized water that may freeze.' },
      { id: 'hydro_cannon_joe', name: 'Twin Hydro Jet', type: 'Water', power: 84, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Water', desc: 'Fires both shoulder cannons in a roaring deluge.' },
      { id: 'tide_stance', name: 'Tidal Focus', type: 'Water', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Water', desc: 'Calms breathing to raise Attack and Defense.' },
    ],
    learnset: [
      { level: 11, move: { id: 'steel_ram_joe', name: 'Armored Tackle', type: 'Normal', power: 84, accuracy: 96, maxPp: 14, category: 'physical', recoil: 0.25, vfx: 'Normal', desc: 'Charges head-on with heavy shell plating. Deals 25% recoil.' } },
      { level: 14, move: { id: 'blizzard_cannon_joe', name: 'Glacier Cannon', type: 'Ice', power: 86, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Fires dual beams of sub-zero torrential frost.' } },
    ],
  },
  voltajoe: {
    id: 'voltajoe',
    number: '007',
    name: 'Voltajoe',
    speciesTitle: 'Static Cheek Joe',
    heightM: 0.5,
    weightKg: 6.4,
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/voltajoe.glb',
    targetHeight: 0.92,
    catchRate: 0.70,
    habitat: 'Route 1 Meadow & Route 2 Badlands',
    lore: 'Stores static charge inside its crimson cheek pouches while maintaining Joe’s signature stoic charm. Its zigzag tail acts as a lightning rod.',
    baseStats: { hp: 50, atk: 60, def: 44, spAtk: 66, spDef: 50, spd: 76 },
    evolvesTo: { speciesId: 'thundajoe', level: 10 },
    moves: [
      { id: 'spark_zap', name: 'Cheek Spark', type: 'Electric', power: 44, accuracy: 100, maxPp: 25, category: 'special', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Electric', desc: 'Zaps the foe with golden static bolts. May paralyze.' },
      { id: 'quick_dash', name: 'Zip Dash', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'physical', vfx: 'Normal', desc: 'Strikes at blinding meadow speed.' },
      { id: 'tail_arc', name: 'Zigzag Shock', type: 'Electric', power: 54, accuracy: 96, maxPp: 15, category: 'special', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'Whips its lightning tail in an electrified arc.' },
      { id: 'static_wave', name: 'Static Wink', type: 'Electric', power: 0, accuracy: 92, maxPp: 18, category: 'status', statusEffect: 'paralyze', statusChance: 1.0, vfx: 'Electric', desc: 'Emits a harmless-looking jolt that paralyzes the target.' },
    ],
    learnset: [
      { level: 6, move: { id: 'spark_tackle_joe', name: 'Spark Dash', type: 'Electric', power: 56, accuracy: 98, maxPp: 20, category: 'physical', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Electric', desc: 'Rams the target wrapped in crackling static.' } },
      { level: 7, move: { id: 'pay_day_joe', name: 'Pay Day', type: 'Normal', power: 45, accuracy: 100, maxPp: 20, category: 'physical', payDay: true, vfx: 'Normal', desc: 'Hurls gleaming Joe-coins at the foe. Scatters bonus coins after battle!' } },
      { level: 8, move: { id: 'electro_ball_joe', name: 'Volt Orb', type: 'Electric', power: 64, accuracy: 96, maxPp: 15, category: 'special', vfx: 'Electric', desc: 'Hurls a dense sphere of golden electricity.' } },
      { level: 9, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Electric', desc: 'Erects a barrier of light that halves Special damage for 5 turns.' } },
      { level: 11, move: { id: 'iron_tail_joe', name: 'Bolt Tail', type: 'Electric', power: 74, accuracy: 92, maxPp: 12, category: 'physical', vfx: 'Electric', desc: 'Slams the foe with its hardened zigzag tail.' } },
      { level: 14, move: { id: 'discharge_joe', name: 'Sky Discharge', type: 'Electric', power: 84, accuracy: 92, maxPp: 10, category: 'special', statusEffect: 'paralyze', statusChance: 0.25, vfx: 'Electric', desc: 'Releases a dazzling storm of golden arcs.' } },
    ],
  },
  thundajoe: {
    id: 'thundajoe',
    number: '008',
    name: 'Thundajoe',
    speciesTitle: 'Thunder Fox Joe',
    heightM: 1.2,
    weightKg: 34.0,
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/thundajoe.glb',
    targetHeight: 1.20,
    catchRate: 0.40,
    habitat: 'Route 2 Ember Badlands',
    lore: 'A sleek orange-gold thunder-fox crowned with a forked lightning tail. It outruns summer storms just to arrive five minutes early.',
    baseStats: { hp: 68, atk: 84, def: 60, spAtk: 90, spDef: 68, spd: 98 },
    moves: [
      { id: 'thunder_joe', name: 'Volta Strike', type: 'Electric', power: 68, accuracy: 94, maxPp: 15, category: 'special', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'Calls down a jagged pillar of yellow thunder.' },
      { id: 'volt_dash', name: 'Flash Blitz', type: 'Normal', power: 58, accuracy: 100, maxPp: 18, category: 'physical', vfx: 'Normal', desc: 'Tackles at crackling supersonic velocity.' },
      { id: 'storm_fork', name: 'Storm Fork', type: 'Electric', power: 84, accuracy: 86, maxPp: 8, category: 'special', statusEffect: 'paralyze', statusChance: 0.3, vfx: 'Electric', desc: 'Unleashes twin forks of sky-splitting lightning.' },
      { id: 'charge_stride', name: 'Overcharge', type: 'Electric', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Electric', desc: 'Supercharges its coat to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'wild_volt_joe', name: 'Thunder Rush', type: 'Electric', power: 88, accuracy: 95, maxPp: 12, category: 'physical', statusEffect: 'paralyze', statusChance: 0.2, recoil: 0.25, vfx: 'Electric', desc: 'Surges forward cloaked in lightning. Deals 25% recoil.' } },
      { level: 12, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Electric', desc: 'Erects a barrier of light that halves Special damage for 5 turns.' } },
      { level: 14, move: { id: 'tempest_bolt_joe', name: 'Apex Volt', type: 'Electric', power: 94, accuracy: 88, maxPp: 8, category: 'special', statusEffect: 'paralyze', statusChance: 0.3, vfx: 'Electric', desc: 'Summons an overhead stormburst of pure voltage.' } },
    ],
  },
  bouldajoe: {
    id: 'bouldajoe',
    number: '009',
    name: 'Bouldajoe',
    speciesTitle: 'Granite Float Joe',
    heightM: 1.1,
    weightKg: 112.0,
    type: 'Rock',
    types: ['Rock'],
    isStarter: false,
    modelUrl: '/models/creatures/bouldajoe.glb',
    targetHeight: 1.24,
    catchRate: 0.65,
    habitat: 'Route 1 Ridge & Route 2 Badlands',
    lore: 'A levitating granite monolith crowned with amber quartz—and somehow, right in the middle of the rock face, it is Joe.',
    baseStats: { hp: 72, atk: 62, def: 74, spAtk: 42, spDef: 60, spd: 34 },
    evolvesTo: { speciesId: 'titanojoe', level: 10 },
    moves: [
      { id: 'rock_toss', name: 'Quartz Throw', type: 'Rock', power: 46, accuracy: 96, maxPp: 22, category: 'physical', vfx: 'Rock', desc: 'Hurls sharp faceted granite chunks.' },
      { id: 'heavy_slam', name: 'Granite Clap', type: 'Normal', power: 44, accuracy: 100, maxPp: 25, category: 'physical', vfx: 'Normal', desc: 'Slams both hovering stone fists together.' },
      { id: 'cliff_stare', name: 'Stoic Crush', type: 'Rock', power: 56, accuracy: 94, maxPp: 15, category: 'physical', vfx: 'Rock', desc: 'Drops heavy highland boulders from above.' },
      { id: 'mineral_guard', name: 'Quartz Bastion', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Aligns orbiting stone plates to sharply raise Defense.' },
    ],
    learnset: [
      { level: 6, move: { id: 'rock_tomb_joe', name: 'Slate Drop', type: 'Rock', power: 58, accuracy: 95, maxPp: 18, category: 'physical', targetStatDrop: { spd: -1 }, vfx: 'Rock', desc: 'Pins the target beneath slate slabs, lowering its Speed.' } },
      { level: 7, move: { id: 'reflect_wall_joe', name: 'Reflect', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'reflect', vfx: 'Rock', desc: 'Raises a crystalline wall that halves Physical damage for 5 turns.' } },
      { level: 8, move: { id: 'mud_shot_joe', name: 'Seismic Tremor', type: 'Ground', power: 62, accuracy: 95, maxPp: 15, category: 'physical', vfx: 'Ground', desc: 'Slams the ground to trigger a localized tremor.' } },
      { level: 11, move: { id: 'rock_slide_joe', name: 'Quarry Slide', type: 'Rock', power: 75, accuracy: 92, maxPp: 12, category: 'physical', flinchChance: 0.3, vfx: 'Rock', desc: 'Sends jagged stones crashing down. May cause flinching.' } },
      { level: 14, move: { id: 'power_gem_joe', name: 'Amber Beam', type: 'Rock', power: 78, accuracy: 96, maxPp: 12, category: 'special', vfx: 'Rock', desc: 'Refracts blinding light through its quartz crown.' } },
    ],
  },
  titanojoe: {
    id: 'titanojoe',
    number: '010',
    name: 'Titanojoe',
    speciesTitle: 'Monolith Colossus Joe',
    heightM: 2.1,
    weightKg: 285.0,
    type: 'Rock',
    types: ['Rock', 'Ground'],
    isStarter: false,
    modelUrl: '/models/creatures/titanojoe.glb',
    targetHeight: 1.58,
    catchRate: 0.35,
    habitat: 'Route 2 Canyon & Route 3 Pass',
    lore: 'An obsidian and amethyst crystal colossus orbited by floating monoliths. Beneath its jagged mineral crown sits Joe’s utterly unbothered expression.',
    baseStats: { hp: 96, atk: 88, def: 98, spAtk: 56, spDef: 78, spd: 42 },
    moves: [
      { id: 'amber_quake', name: 'Crystal Quake', type: 'Rock', power: 70, accuracy: 92, maxPp: 12, category: 'physical', targetStatDrop: { def: -1 }, vfx: 'Rock', desc: 'Shatters amethyst spires beneath the target, lowering Defense.' },
      { id: 'tectonic_joe', name: 'Tectonic Stomp', type: 'Ground', power: 76, accuracy: 92, maxPp: 10, category: 'physical', vfx: 'Ground', desc: 'Splits the battlefield with a seismic shockwave.' },
      { id: 'obsidian_meteor', name: 'Obsidian Crash', type: 'Rock', power: 86, accuracy: 85, maxPp: 8, category: 'physical', vfx: 'Rock', desc: 'Hurls all orbiting obsidian stones in a crushing barrage.' },
      { id: 'bedrock_stance', name: 'Bedrock Focus', type: 'Ground', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Ground', desc: 'Anchors into the earth to boost Attack and Defense.' },
    ],
    learnset: [
      { level: 11, move: { id: 'stone_edge_joe', name: 'Amethyst Spear', type: 'Rock', power: 88, accuracy: 88, maxPp: 8, category: 'physical', vfx: 'Rock', desc: 'Thrusts razor-sharp crystal pillars from below.' } },
      { level: 12, move: { id: 'reflect_wall_joe', name: 'Reflect', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'reflect', vfx: 'Rock', desc: 'Raises a crystalline wall that halves Physical damage for 5 turns.' } },
      { level: 14, move: { id: 'earth_power_joe', name: 'Fissure Surge', type: 'Ground', power: 84, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Ground', desc: 'Ruptures the ground with geothermal energy.' } },
    ],
  },
  aerojoe: {
    id: 'aerojoe',
    number: '011',
    name: 'Aerojoe',
    speciesTitle: 'Breeze Wing Joe',
    heightM: 1.0,
    weightKg: 16.5,
    type: 'Flying',
    types: ['Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/aerojoe.glb',
    targetHeight: 1.18,
    catchRate: 0.68,
    habitat: 'Route 1 Meadow & Route 3 Pass',
    lore: 'Glides silently over Copolla Region on broad cobalt wings. Birdwatchers are perpetually startled when it turns around and has Joe’s face.',
    baseStats: { hp: 56, atk: 58, def: 50, spAtk: 56, spDef: 52, spd: 72 },
    evolvesTo: { speciesId: 'galejoe', level: 10 },
    moves: [
      { id: 'gust_slice', name: 'Gale Wing', type: 'Flying', power: 44, accuracy: 100, maxPp: 25, category: 'special', vfx: 'Flying', desc: 'Whips up cutting crescents of meadow wind.' },
      { id: 'talon_tap', name: 'Talon Dive', type: 'Normal', power: 40, accuracy: 100, maxPp: 28, category: 'physical', vfx: 'Normal', desc: 'Swoops in swiftly with golden talons.' },
      { id: 'feather_dart', name: 'Feather Volley', type: 'Flying', power: 20, accuracy: 96, maxPp: 18, category: 'physical', multiHit: [2, 5], vfx: 'Flying', desc: 'Fires 2–5 crisp cobalt wing feathers in a flurry.' },
      { id: 'tailwind_joe', name: 'Updraft Glide', type: 'Flying', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { spd: 2 }, vfx: 'Flying', desc: 'Rides high thermals to sharply raise Speed.' },
    ],
    learnset: [
      { level: 6, move: { id: 'aerial_ace_joe', name: 'Swift Swoop', type: 'Flying', power: 60, accuracy: 100, maxPp: 20, category: 'physical', vfx: 'Flying', desc: 'Strikes from high altitude in an unavoidable arc.' } },
      { level: 8, move: { id: 'air_cutter_joe', name: 'Cobalt Gust', type: 'Flying', power: 64, accuracy: 96, maxPp: 16, category: 'special', vfx: 'Flying', desc: 'Launches twin blades of compressed wind.' } },
      { level: 11, move: { id: 'acrobat_joe', name: 'Sky Plunge', type: 'Flying', power: 76, accuracy: 95, maxPp: 12, category: 'physical', vfx: 'Flying', desc: 'Loops overhead and strikes at terminal dive speed.' } },
      { level: 14, move: { id: 'air_slash_joe', name: 'Razor Thermal', type: 'Flying', power: 82, accuracy: 94, maxPp: 12, category: 'special', flinchChance: 0.3, vfx: 'Flying', desc: 'Slices the air with a shimmering blade of wind. May flinch.' } },
    ],
  },
  galejoe: {
    id: 'galejoe',
    number: '012',
    name: 'Galejoe',
    speciesTitle: 'Sky Griffin Joe',
    heightM: 1.8,
    weightKg: 54.0,
    type: 'Flying',
    types: ['Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/galejoe.glb',
    targetHeight: 1.48,
    catchRate: 0.36,
    habitat: 'Route 3 Alpine Pass',
    lore: 'A royal-blue and gold sky-griffin whose wingspan commands mountain updrafts. Sailors spot its serene Joe profile soaring above storm clouds.',
    baseStats: { hp: 76, atk: 84, def: 68, spAtk: 78, spDef: 70, spd: 92 },
    moves: [
      { id: 'sky_tempest', name: 'Aero Vortex', type: 'Flying', power: 68, accuracy: 94, maxPp: 15, category: 'special', vfx: 'Flying', desc: 'Summons a spiraling cobalt updraft around the foe.' },
      { id: 'royal_talon', name: 'Griffin Dive', type: 'Normal', power: 62, accuracy: 98, maxPp: 15, category: 'physical', vfx: 'Normal', desc: 'Plunges from altitude with armored golden claws.' },
      { id: 'hurricane_joe', name: 'Cyclone Crest', type: 'Flying', power: 84, accuracy: 86, maxPp: 8, category: 'special', vfx: 'Flying', desc: 'Generates a howling gale across the summit.' },
      { id: 'sky_focus', name: 'Hawk Eye', type: 'Flying', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Flying', desc: 'Sharpens aerial focus to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'brave_wing_joe', name: 'Sovereign Dive', type: 'Flying', power: 90, accuracy: 94, maxPp: 10, category: 'physical', recoil: 0.25, vfx: 'Flying', desc: 'Tucks both golden wings and dives like a comet. Deals 25% recoil.' } },
      { level: 14, move: { id: 'tempest_gale_joe', name: 'Gale Tempest', type: 'Flying', power: 92, accuracy: 90, maxPp: 8, category: 'special', vfx: 'Flying', desc: 'Unleashes an alpine windstorm across the sky.' } },
    ],
  },
  spectrajoe: {
    id: 'spectrajoe',
    number: '013',
    name: 'Spectrajoe',
    speciesTitle: 'Twilight Phantom Joe',
    heightM: 1.3,
    weightKg: 1.2,
    type: 'Ghost',
    types: ['Ghost', 'Poison'],
    isStarter: false,
    modelUrl: '/models/creatures/spectrajoe.glb',
    targetHeight: 1.12,
    catchRate: 0.50,
    habitat: 'Route 3 Mystic Pass',
    lore: 'A levitating violet phantom wrapped in smoky twilight robes. Pull back its shadowy hood and—yes—it politely smiles back with Joe’s face.',
    baseStats: { hp: 66, atk: 82, def: 62, spAtk: 90, spDef: 74, spd: 78 },
    moves: [
      { id: 'shadow_wink', name: 'Phantom Glance', type: 'Ghost', power: 54, accuracy: 100, maxPp: 20, category: 'special', vfx: 'Ghost', desc: 'Sends a chilling purple apparition through the target.' },
      { id: 'sludge_hex', name: 'Miasma Puff', type: 'Poison', power: 56, accuracy: 96, maxPp: 16, category: 'special', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Breathes eerie toxic smoke that may poison the foe.' },
      { id: 'spectral_nova', name: 'Twilight Wail', type: 'Ghost', power: 76, accuracy: 92, maxPp: 10, category: 'special', vfx: 'Ghost', desc: 'Detonates condensed spectral mist around the target.' },
      { id: 'toxic_veil', name: 'Venom Mist', type: 'Poison', power: 0, accuracy: 92, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Envelops the opponent in lingering toxic fog.' },
    ],
    learnset: [
      { level: 8, move: { id: 'shadow_claw_joe', name: 'Shade Swipe', type: 'Ghost', power: 68, accuracy: 98, maxPp: 15, category: 'physical', vfx: 'Ghost', desc: 'Slashes with elongated violet shadow claws.' } },
      { level: 9, move: { id: 'confuse_ray_joe', name: 'Confuse Ray', type: 'Ghost', power: 0, accuracy: 100, maxPp: 10, category: 'status', confuseChance: 1.0, vfx: 'Ghost', desc: 'Projects a sinister floating orb that confuses the target.' } },
      { level: 11, move: { id: 'venoshock_joe', name: 'Hex Venom', type: 'Poison', power: 74, accuracy: 96, maxPp: 12, category: 'special', statusEffect: 'poison', statusChance: 0.25, vfx: 'Poison', desc: 'Fires concentrated twilight toxins.' } },
      { level: 14, move: { id: 'shadow_ball_joe', name: 'Umbra Sphere', type: 'Ghost', power: 86, accuracy: 95, maxPp: 10, category: 'special', vfx: 'Ghost', desc: 'Hurls a dense orb of swirling twilight energy.' } },
    ],
  },
  frostajoe: {
    id: 'frostajoe',
    number: '014',
    name: 'Frostajoe',
    speciesTitle: 'Glacier Yeti Joe',
    heightM: 1.2,
    weightKg: 64.5,
    type: 'Ice',
    types: ['Ice'],
    isStarter: false,
    modelUrl: '/models/creatures/frostajoe.glb',
    targetHeight: 1.05,
    catchRate: 0.52,
    habitat: 'Route 3 Frost Pass',
    lore: 'A chubby crystalline glacier-yeti wearing an icicle crown and knitted scarf. It chills lemonade instantly just by looking at the pitcher.',
    baseStats: { hp: 82, atk: 68, def: 78, spAtk: 82, spDef: 84, spd: 54 },
    moves: [
      { id: 'frost_shard', name: 'Icicle Toss', type: 'Ice', power: 52, accuracy: 100, maxPp: 20, category: 'special', statusEffect: 'freeze', statusChance: 0.15, targetStatDrop: { spd: -1 }, vfx: 'Ice', desc: 'Fires alpine ice needles that lower Speed. May freeze.' },
      { id: 'glacier_bump', name: 'Snowdrift Slam', type: 'Normal', power: 50, accuracy: 100, maxPp: 22, category: 'physical', vfx: 'Normal', desc: 'Slides forward and bumps the foe with icy heft.' },
      { id: 'blizzard_joe', name: 'Glacier Gale', type: 'Ice', power: 76, accuracy: 90, maxPp: 10, category: 'special', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Summons a howling crystal snowstorm.' },
      { id: 'deep_chill', name: 'Permafrost Gaze', type: 'Ice', power: 0, accuracy: 80, maxPp: 10, category: 'status', statusEffect: 'freeze', statusChance: 1.0, vfx: 'Ice', desc: 'Exhales sub-zero mist that freezes the target solid.' },
    ],
    learnset: [
      { level: 8, move: { id: 'ice_punch_joe', name: 'Frost Knuckle', type: 'Ice', power: 66, accuracy: 98, maxPp: 16, category: 'physical', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Punches with a frost-armored yeti fist.' } },
      { level: 11, move: { id: 'aurora_beam_joe', name: 'Rime Prism', type: 'Ice', power: 74, accuracy: 96, maxPp: 14, category: 'special', statusEffect: 'freeze', statusChance: 0.15, targetStatDrop: { atk: -1 }, vfx: 'Ice', desc: 'Projects an aurora ray that lowers Attack. May freeze.' } },
      { level: 14, move: { id: 'avalanche_joe', name: 'Whiteout Crash', type: 'Ice', power: 86, accuracy: 90, maxPp: 10, category: 'physical', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Charges downhill with a cascade of glacier ice.' } },
    ],
  },
  psyjoe: {
    id: 'psyjoe',
    number: '015',
    name: 'Psyjoe',
    speciesTitle: 'Astral Sage Joe',
    heightM: 1.1,
    weightKg: 24.0,
    type: 'Psychic',
    types: ['Psychic'],
    isStarter: false,
    modelUrl: '/models/creatures/psyjoe.glb',
    targetHeight: 1.15,
    catchRate: 0.48,
    habitat: 'Route 3 Mystic Pass',
    lore: 'A floating lavender-and-gold sage orbited by psychic rings. Its forehead gem lets it remember every birthday in Copolla Village.',
    baseStats: { hp: 70, atk: 84, def: 64, spAtk: 94, spDef: 84, spd: 76 },
    moves: [
      { id: 'mind_ripple', name: 'Aura Ripple', type: 'Psychic', power: 54, accuracy: 100, maxPp: 20, category: 'special', confuseChance: 0.25, vfx: 'Psychic', desc: 'Projects lavender waves of telekinetic force. May confuse.' },
      { id: 'halo_pulse', name: 'Zen Pulse', type: 'Psychic', power: 74, accuracy: 94, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'Releases a focused psychic beam from its forehead gem.' },
      { id: 'astral_crash', name: 'Astral Shift', type: 'Ghost', power: 62, accuracy: 96, maxPp: 14, category: 'special', vfx: 'Ghost', desc: 'Bends space to strike from an unexpected angle.' },
      { id: 'calm_joe', name: 'Serene Mind', type: 'Psychic', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Psychic', desc: 'Meditates mid-air to raise Attack and Defense.' },
    ],
    learnset: [
      { level: 7, move: { id: 'light_screen_joe', name: 'Light Screen', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, category: 'status', screen: 'lightScreen', vfx: 'Psychic', desc: 'Erects a wall of light that halves Special damage for 5 turns.' } },
      { level: 8, move: { id: 'zen_headbutt_joe', name: 'Halo Ram', type: 'Psychic', power: 68, accuracy: 96, maxPp: 15, category: 'physical', flinchChance: 0.3, vfx: 'Psychic', desc: 'Focuses golden rings into a swift charge. May flinch.' } },
      { level: 9, move: { id: 'recover_joe', name: 'Astral Recover', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', selfHeal: 0.5, vfx: 'Psychic', desc: 'Restores 50% of max HP by harmonizing psychic energy.' } },
      { level: 11, move: { id: 'psyshock_joe', name: 'Mind Crush', type: 'Psychic', power: 78, accuracy: 95, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'Strikes the target with condensed psychic rings.' } },
      { level: 14, move: { id: 'psychic_nova_joe', name: 'Sage Nova', type: 'Psychic', power: 88, accuracy: 94, maxPp: 10, category: 'special', vfx: 'Psychic', desc: 'Overwhelms the foe with radiant lavender energy.' } },
    ],
  },
  magmajoe: {
    id: 'magmajoe',
    number: '016',
    name: 'Magmajoe',
    speciesTitle: 'Molten Basalt Joe',
    heightM: 1.1,
    weightKg: 94.0,
    type: 'Fire',
    types: ['Fire', 'Rock'],
    isStarter: false,
    modelUrl: '/models/creatures/magmajoe.glb',
    targetHeight: 1.08,
    catchRate: 0.50,
    habitat: 'Route 2 Ember Badlands',
    lore: 'Forged from molten basalt and glowing magma fissures, Magmajoe lounges in desert craters with Joe’s calmest backyard-barbecue smile.',
    baseStats: { hp: 78, atk: 80, def: 82, spAtk: 84, spDef: 74, spd: 46 },
    moves: [
      { id: 'lava_lob', name: 'Magma Lob', type: 'Fire', power: 56, accuracy: 96, maxPp: 18, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Flings glowing molten slag. High chance to burn.' },
      { id: 'basalt_bash', name: 'Basalt Crush', type: 'Rock', power: 58, accuracy: 95, maxPp: 16, category: 'physical', flinchChance: 0.3, vfx: 'Rock', desc: 'Rams with volcanic stone armor. May cause flinching.' },
      { id: 'caldera_burst', name: 'Caldera Eruption', type: 'Fire', power: 80, accuracy: 88, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Triggers a volcanic blast beneath the opponent.' },
      { id: 'crust_harden', name: 'Basalt Shell', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Cools its outer magma shell to sharply raise Defense.' },
    ],
    learnset: [
      { level: 8, move: { id: 'flame_charge_joe', name: 'Cinder Roll', type: 'Fire', power: 62, accuracy: 98, maxPp: 16, category: 'physical', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Tumbles forward like a glowing volcanic boulder.' } },
      { level: 11, move: { id: 'rock_blast_joe', name: 'Scoria Smash', type: 'Rock', power: 24, accuracy: 92, maxPp: 15, category: 'physical', multiHit: [2, 5], vfx: 'Rock', desc: 'Hurls 2–5 jagged obsidian plates in a relentless volley.' } },
      { level: 14, move: { id: 'lava_plume_joe', name: 'Pyroclast', type: 'Fire', power: 88, accuracy: 90, maxPp: 8, category: 'special', statusEffect: 'burn', statusChance: 0.3, vfx: 'Fire', desc: 'Geysers molten magma across the field.' } },
    ],
  },
  dracojoe: {
    id: 'dracojoe',
    number: '017',
    name: 'Dracojoe',
    speciesTitle: 'Emerald Wyrm Joe',
    heightM: 2.2,
    weightKg: 128.0,
    type: 'Dragon',
    types: ['Dragon'],
    isStarter: false,
    modelUrl: '/models/creatures/dracojoe.glb',
    targetHeight: 1.38,
    catchRate: 0.34,
    habitat: 'Route 3 Mystic Pass & Apex Summit',
    lore: 'An emerald-and-gold serpentine dragon revered across Copolla Region. Despite its regal horns, it insists everyone call it just Joe.',
    baseStats: { hp: 86, atk: 92, def: 78, spAtk: 90, spDef: 80, spd: 80 },
    moves: [
      { id: 'dragon_breath_joe', name: 'Emerald Breath', type: 'Dragon', power: 64, accuracy: 98, maxPp: 16, category: 'special', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Dragon', desc: 'Exhales golden dragon energy. May paralyze.' },
      { id: 'crest_slash', name: 'Gale Claw', type: 'Flying', power: 62, accuracy: 96, maxPp: 15, category: 'physical', vfx: 'Flying', desc: 'Slices forward with wind-charged dragon claws.' },
      { id: 'draco_meteor_joe', name: 'Crown Comet', type: 'Dragon', power: 88, accuracy: 88, maxPp: 8, category: 'special', vfx: 'Dragon', desc: 'Calls down blazing indigo-gold starlight.' },
      { id: 'dragon_dance_joe', name: 'Sovereign Coil', type: 'Dragon', power: 0, accuracy: 100, maxPp: 14, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Dragon', desc: 'Performs an ancient coil dance to raise Attack and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'dragon_rush_joe', name: 'Wyrm Charge', type: 'Dragon', power: 82, accuracy: 92, maxPp: 10, category: 'physical', vfx: 'Dragon', desc: 'Lunges forward wrapped in emerald dragon aura.' } },
      { level: 12, move: { id: 'focus_energy_joe', name: 'Focus Energy', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, category: 'status', focusEnergy: true, vfx: 'Dragon', desc: 'Takes a deep breath to quadruple its critical-hit ratio.' } },
      { level: 14, move: { id: 'outrage_joe', name: 'Imperial Fang', type: 'Dragon', power: 94, accuracy: 90, maxPp: 8, category: 'physical', vfx: 'Dragon', desc: 'Strikes relentlessly with ancient sovereign power.' } },
    ],
  },
  omnijoe: {
    id: 'omnijoe',
    number: '018',
    name: 'Omnijoe',
    speciesTitle: 'Celestial Guardian Joe',
    heightM: 2.8,
    weightKg: 196.0,
    type: 'Dragon',
    types: ['Dragon', 'Psychic'],
    isStarter: false,
    isLegendary: true,
    modelUrl: '/models/creatures/omnijoe.glb',
    targetHeight: 1.72,
    catchRate: 0.22,
    habitat: 'Champion Apex Summit Altar',
    lore: 'The Legendary Guardian of Copolla-verse. Crowned by twin celestial halos and radiant white-gold wings, Omnijoe watches over every timeline with Joe’s eternal smile.',
    baseStats: { hp: 102, atk: 98, def: 90, spAtk: 106, spDef: 96, spd: 92 },
    moves: [
      { id: 'celestial_beam', name: 'Celestial Beam', type: 'Psychic', power: 78, accuracy: 98, maxPp: 12, category: 'special', vfx: 'Psychic', desc: 'Fires prism-bright cosmic light from its double halos.' },
      { id: 'omni_dragon_flare', name: 'Genesis Draco', type: 'Dragon', power: 92, accuracy: 92, maxPp: 8, category: 'special', vfx: 'Dragon', desc: 'Channels ancient starlight into a sovereign dragon surge.' },
      { id: 'astral_judgment', name: 'Halo Judgment', type: 'Fire', power: 76, accuracy: 95, maxPp: 10, category: 'special', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Rains golden solar sparks across the battlefield.' },
      { id: 'cosmic_ascend', name: 'Astral Ascension', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', statBoost: { atk: 1, def: 1, spd: 1 }, vfx: 'Evolve', desc: 'Harmonizes both celestial rings to raise Attack, Defense, and Speed.' },
    ],
    learnset: [
      { level: 11, move: { id: 'astral_wing_joe', name: 'Seraph Strike', type: 'Flying', power: 84, accuracy: 96, maxPp: 10, category: 'physical', vfx: 'Flying', desc: 'Cleaves the air with white-gold celestial wings.' } },
      { level: 12, move: { id: 'celestial_recover', name: 'Celestial Recover', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', selfHeal: 0.5, vfx: 'Evolve', desc: 'Restores 50% of max HP using twin halo radiance.' } },
      { level: 14, move: { id: 'chronos_pulse_joe', name: 'Timeline Pulse', type: 'Dragon', power: 118, accuracy: 92, maxPp: 5, category: 'special', recharge: true, vfx: 'Dragon', desc: 'Unleashes a transcendent cosmic wave. Must recharge next turn.' } },
    ],
  },
};

export const SPECIES_LIST = Object.values(SPECIES);
export const STARTER_IDS = ['pyrojoe', 'bulbajoe', 'aquajoe'];

export const TM_MOVES = {
  tm01_lotus_whip: {
    tmId: 'tm01_lotus_whip',
    number: 'TM01',
    name: 'Lotus Whip',
    type: 'Grass',
    power: 72,
    accuracy: 98,
    maxPp: 15,
    category: 'special',
    vfx: 'Grass',
    desc: 'Lashes out with fragrant emerald lotus vines.',
    compatibleTypes: ['Grass', 'Water', 'Ground', 'Poison', 'Psychic', 'Flying', 'Dragon'],
    move: {
      id: 'tm_lotus_whip',
      name: 'Lotus Whip',
      type: 'Grass',
      power: 72,
      accuracy: 98,
      maxPp: 15,
      category: 'special',
      vfx: 'Grass',
      desc: 'Lashes out with fragrant emerald lotus vines.',
    },
  },
  tm02_volt_surge: {
    tmId: 'tm02_volt_surge',
    number: 'TM02',
    name: 'Volt Surge',
    type: 'Electric',
    power: 76,
    accuracy: 95,
    maxPp: 15,
    category: 'special',
    statusEffect: 'paralyze',
    statusChance: 0.2,
    vfx: 'Electric',
    desc: 'Discharges a high-voltage golden surge. May paralyze.',
    compatibleTypes: ['Electric', 'Fire', 'Flying', 'Water', 'Psychic', 'Dragon', 'Ghost'],
    move: {
      id: 'tm_volt_surge',
      name: 'Volt Surge',
      type: 'Electric',
      power: 76,
      accuracy: 95,
      maxPp: 15,
      category: 'special',
      statusEffect: 'paralyze',
      statusChance: 0.2,
      vfx: 'Electric',
      desc: 'Discharges a high-voltage golden surge. May paralyze.',
    },
  },
  tm03_draco_pulse: {
    tmId: 'tm03_draco_pulse',
    number: 'TM03',
    name: 'Draco Pulse',
    type: 'Dragon',
    power: 86,
    accuracy: 96,
    maxPp: 10,
    category: 'special',
    vfx: 'Dragon',
    desc: 'Projects a shimmering dragonic shockwave from deep aura.',
    compatibleTypes: ['Dragon', 'Fire', 'Water', 'Grass', 'Psychic', 'Flying', 'Rock'],
    move: {
      id: 'tm_draco_pulse',
      name: 'Draco Pulse',
      type: 'Dragon',
      power: 86,
      accuracy: 96,
      maxPp: 10,
      category: 'special',
      vfx: 'Dragon',
      desc: 'Projects a shimmering dragonic shockwave from deep aura.',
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
    category: 'special',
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
      category: 'special',
      recharge: true,
      vfx: 'Normal',
      desc: 'Fires a devastating hyper-energy beam. User must recharge next turn.',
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

export function computeStats(speciesId, level, nature = null) {
  const sp = SPECIES[speciesId];
  if (!sp) {
    throw new Error(`Unknown speciesId: ${speciesId}`);
  }
  const scale = 1 + (level - 1) * 0.16;
  const nat = resolveNature(nature);
  const mult = (statKey) => {
    if (!nat || !nat.up || !nat.down || nat.up === nat.down) return 1.0;
    if (nat.up === statKey) return 1.1;
    if (nat.down === statKey) return 0.9;
    return 1.0;
  };
  return {
    maxHp: Math.round(sp.baseStats.hp * scale + level * 3),
    atk: Math.round(sp.baseStats.atk * scale * mult('atk')),
    def: Math.round(sp.baseStats.def * scale * mult('def')),
    spAtk: Math.round((sp.baseStats.spAtk ?? sp.baseStats.atk) * scale * mult('spAtk')),
    spDef: Math.round((sp.baseStats.spDef ?? sp.baseStats.def) * scale * mult('spDef')),
    spd: Math.round(sp.baseStats.spd * scale * mult('spd')),
  };
}

export function xpForNextLevel(level) {
  return 40 + level * 25;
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
  const physicalTypes = new Set(['Normal', 'Rock', 'Ground', 'Flying']);
  return { ...move, category: physicalTypes.has(move.type) ? 'physical' : 'special' };
}

export function ensureCreatureFields(c) {
  if (!c || typeof c !== 'object') return c;
  const sp = SPECIES[c.speciesId];
  const level = Math.max(1, Number(c.level) || 5);
  const nat = resolveNature(c.nature);
  c.nature = nat.id;
  if (c.nickname === undefined) {
    c.nickname = null;
  } else if (typeof c.nickname === 'string') {
    const trimmed = c.nickname.trim();
    c.nickname = trimmed ? trimmed.slice(0, 12) : null;
  }

  if (sp) {
    const stats = computeStats(sp.id, level, c.nature);
    c.uid = c.uid || `${sp.id}_${Math.random().toString(36).slice(2, 10)}`;
    c.name = c.name || sp.name;
    c.type = sp.type;
    c.types = [...sp.types];
    c.level = level;
    c.xp = Math.max(0, Number(c.xp) || 0);
    c.nextXp = Number(c.nextXp) || xpForNextLevel(level);
    c.maxHp = Number(c.maxHp) || stats.maxHp;
    c.hp = Math.min(c.maxHp, Math.max(0, Number(c.hp ?? c.maxHp)));
    c.atk = Number(c.atk) || stats.atk;
    c.def = Number(c.def) || stats.def;
    c.spAtk = Number(c.spAtk) || stats.spAtk;
    c.spDef = Number(c.spDef) || stats.spDef;
    c.spd = Number(c.spd) || stats.spd;
    c.status = c.status ?? null;
    c.statusTurns = Number(c.statusTurns) || 0;
    c.atkStage = Number(c.atkStage) || 0;
    c.defStage = Number(c.defStage) || 0;
    c.spAtkStage = Number(c.spAtkStage) || 0;
    c.spDefStage = Number(c.spDefStage) || 0;
    c.spdStage = Number(c.spdStage) || 0;
    c.isTraded = Boolean(c.isTraded);
    if (Array.isArray(c.moves) && c.moves.length > 0) {
      c.moves = c.moves.map((m, i) => {
        const tmMatch = Object.values(TM_MOVES).find((tm) => tm.move.id === m.id)?.move;
        const learnMatch = sp.learnset?.find((e) => e.move?.id === m.id)?.move;
        const template =
          sp.moves.find((sm) => sm.id === m.id) ||
          learnMatch ||
          tmMatch ||
          (!m.id ? sp.moves[i] : null) ||
          m;
        const maxPp = Number(m.maxPp ?? template?.maxPp ?? 15);
        return normalizeMoveCategory(
          {
            ...template,
            ...m,
            maxPp,
            pp: Math.min(maxPp, Math.max(0, Number(m.pp ?? maxPp))),
          },
          sp
        );
      });
    } else {
      c.moves = sp.moves.map((m) => ({ ...m, pp: m.maxPp }));
    }
  } else {
    c.isTraded = Boolean(c.isTraded);
    c.spAtk = Number(c.spAtk) || Number(c.atk) || 10;
    c.spDef = Number(c.spDef) || Number(c.def) || 10;
    if (Array.isArray(c.moves)) {
      c.moves = c.moves.map((m) => normalizeMoveCategory(m, null));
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
    isTraded: false,
    moves: sp.moves.map((m) => ({ ...m, pp: m.maxPp })),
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
  const nextStats = computeStats(creature.speciesId, creature.level, creature.nature);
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

  while (creature.xp >= creature.nextXp) {
    creature.xp -= creature.nextXp;
    applySingleLevelUp(creature, statDeltas, pendingMoves);
    leveledUp = true;
    levelsGained += 1;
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

export function evolveCreature(creature) {
  ensureCreatureFields(creature);
  const sp = SPECIES[creature.speciesId];
  const targetId = sp?.evolvesTo?.speciesId;
  if (!targetId || !SPECIES[targetId]) {
    return null;
  }
  const nextSp = SPECIES[targetId];
  const oldMax = creature.maxHp;
  const nextStats = computeStats(nextSp.id, creature.level, creature.nature);

  const tmMoveIds = new Set(Object.values(TM_MOVES).map((tm) => tm.move.id));
  const preservedTmMoves = (creature.moves || []).filter((m) => tmMoveIds.has(m.id));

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
    creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(4, creature.maxHp - oldMax));
  }
  const nextMoves = nextSp.moves.map((m) => ({ ...m, pp: m.maxPp }));
  for (const tmMove of preservedTmMoves) {
    if (!nextMoves.some((m) => m.id === tmMove.id)) {
      nextMoves[nextMoves.length - 1] = { ...tmMove };
    }
  }
  creature.moves = nextMoves;
  return creature;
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
  if (Array.isArray(creature.moves)) {
    for (const move of creature.moves) {
      move.pp = move.maxPp;
    }
  }
  return creature;
}
