export const SPECIES = {
  pyrojoe: {
    id: 'pyrojoe',
    number: '001',
    name: 'Pyrojoe',
    type: 'Fire',
    types: ['Fire'],
    isStarter: true,
    modelUrl: '/models/creatures/pyrojoe.glb',
    targetHeight: 1.12,
    catchRate: 0.72,
    habitat: 'Copolla Village & Route 2 Ember Badlands',
    lore: 'An exuberant flame lizard bearing Joe’s unmistakable warm smile. Its tail flame burns brighter whenever someone compliments its eyebrows.',
    baseStats: { hp: 56, atk: 64, def: 48, spd: 62 },
    evolvesTo: { speciesId: 'blazojoe', level: 9 },
    moves: [
      { id: 'ember_toss', name: 'Ember Toss', type: 'Fire', power: 44, accuracy: 100, maxPp: 25, category: 'attack', statusEffect: 'burn', statusChance: 0.15, vfx: 'Fire', desc: 'Hurls swirling sparks straight from Joe’s tail flame. May burn.' },
      { id: 'joe_glare_dash', name: 'Joe Tackle', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'attack', vfx: 'Normal', desc: 'Charges headfirst with unwavering eye contact.' },
      { id: 'warm_stubble_scorch', name: 'Cinder Snap', type: 'Fire', power: 54, accuracy: 96, maxPp: 15, category: 'attack', statusEffect: 'burn', statusChance: 0.2, vfx: 'Fire', desc: 'Snaps fiery jaws with polite suburban confidence.' },
      { id: 'stoke_flame', name: 'Stoke Smile', type: 'Fire', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Fire', desc: 'Fans its tail flame to raise Attack and Speed.' },
    ],
  },
  blazojoe: {
    id: 'blazojoe',
    number: '002',
    name: 'Blazojoe',
    type: 'Fire',
    types: ['Fire'],
    isStarter: false,
    modelUrl: '/models/creatures/blazojoe.glb',
    targetHeight: 1.42,
    catchRate: 0.38,
    habitat: 'Evolved from Pyrojoe',
    lore: 'Sprouting blazing draconic wings and twin horns, Blazojoe radiates heroic furnace heat while keeping Joe’s most reassuring Tuesday-morning grin.',
    baseStats: { hp: 78, atk: 88, def: 66, spd: 82 },
    moves: [
      { id: 'pyro_joe_flare', name: 'Pyro Joe Flare', type: 'Fire', power: 68, accuracy: 94, maxPp: 15, category: 'attack', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Unleashes a roaring orange vortex of heat. May cause a burn.' },
      { id: 'wing_blaze', name: 'Blaze Wing', type: 'Flying', power: 60, accuracy: 96, maxPp: 15, category: 'attack', vfx: 'Flying', desc: 'Strikes with sweeping, ember-trailing wings.' },
      { id: 'inferno_crest', name: 'Inferno Crest', type: 'Fire', power: 82, accuracy: 88, maxPp: 8, category: 'attack', statusEffect: 'burn', statusChance: 0.3, vfx: 'Fire', desc: 'Erupts a blazing column of dragonfire over the foe.' },
      { id: 'will_o_grin', name: 'Searing Gaze', type: 'Fire', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'burn', statusChance: 1.0, vfx: 'Fire', desc: 'Focuses a friendly yet scorching stare that burns the foe.' },
    ],
  },
  bulbajoe: {
    id: 'bulbajoe',
    number: '003',
    name: 'Bulbajoe',
    type: 'Grass',
    types: ['Grass'],
    isStarter: true,
    modelUrl: '/models/creatures/bulbajoe.glb',
    targetHeight: 0.96,
    catchRate: 0.75,
    habitat: 'Route 1 Verdant Meadow & Pond',
    lore: 'A sturdy sprout-dino powered by photosynthesis and a relaxed closed-lip grin. The onion bulb on its back stores fresh meadow dew.',
    baseStats: { hp: 64, atk: 54, def: 62, spd: 48 },
    evolvesTo: { speciesId: 'florajoe', level: 9 },
    moves: [
      { id: 'vine_whip', name: 'Leaf Whirl', type: 'Grass', power: 44, accuracy: 100, maxPp: 25, category: 'attack', vfx: 'Grass', desc: 'Launches razor-edged emerald leaves from its back bulb.' },
      { id: 'tackle', name: 'Meadow Ram', type: 'Normal', power: 38, accuracy: 100, maxPp: 30, category: 'attack', vfx: 'Normal', desc: 'A solid, friendly shoulder bump.' },
      { id: 'petal_slam', name: 'Sprout Slam', type: 'Grass', power: 54, accuracy: 96, maxPp: 15, category: 'attack', vfx: 'Grass', desc: 'Drops leafy weight onto the target.' },
      { id: 'sleep_spore_joe', name: 'Meadow Lullaby', type: 'Grass', power: 0, accuracy: 82, maxPp: 12, category: 'status', statusEffect: 'sleep', statusChance: 1.0, vfx: 'Grass', desc: 'Scatters calming pollen spores that put the foe to sleep.' },
    ],
  },
  florajoe: {
    id: 'florajoe',
    number: '004',
    name: 'Florajoe',
    type: 'Grass',
    types: ['Grass'],
    isStarter: false,
    modelUrl: '/models/creatures/florajoe.glb',
    targetHeight: 1.22,
    catchRate: 0.38,
    habitat: 'Evolved from Bulbajoe',
    lore: 'Its back bulb has blossomed into a luminous pink-and-gold lotus canopy. Walking beside Florajoe smells like fresh rain and quiet optimism.',
    baseStats: { hp: 86, atk: 72, def: 84, spd: 64 },
    moves: [
      { id: 'solar_bloom', name: 'Lotus Bloom', type: 'Grass', power: 68, accuracy: 95, maxPp: 15, category: 'attack', vfx: 'Grass', desc: 'Bursts radiant forest petals across the arena.' },
      { id: 'root_quake', name: 'Earthbound Root', type: 'Ground', power: 60, accuracy: 95, maxPp: 15, category: 'attack', vfx: 'Ground', desc: 'Sends thick subterranean roots surging under the target.' },
      { id: 'emerald_tempest', name: 'Solar Canopy', type: 'Grass', power: 82, accuracy: 88, maxPp: 8, category: 'attack', vfx: 'Grass', desc: 'Channels concentrated sunlight through its lotus crown.' },
      { id: 'toxic_pollen', name: 'Venom Petal', type: 'Poison', power: 0, accuracy: 90, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Dusts the opponent with shimmering purple spores that poison.' },
    ],
  },
  aquajoe: {
    id: 'aquajoe',
    number: '005',
    name: 'Aquajoe',
    type: 'Water',
    types: ['Water'],
    isStarter: true,
    modelUrl: '/models/creatures/aquajoe.glb',
    targetHeight: 1.02,
    catchRate: 0.74,
    habitat: 'Route 1 Verdant Pond',
    lore: 'An amphibious turtle with a polished chestnut shell and Joe’s calmest expression. Splashes foes with joyful precision.',
    baseStats: { hp: 60, atk: 56, def: 60, spd: 54 },
    evolvesTo: { speciesId: 'hydrojoe', level: 9 },
    moves: [
      { id: 'aqua_jet', name: 'Splash Surge', type: 'Water', power: 44, accuracy: 100, maxPp: 25, category: 'attack', vfx: 'Water', desc: 'Sprays a pressurized jet of sparkling pond water.' },
      { id: 'shell_bash', name: 'Shell Bump', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'attack', vfx: 'Normal', desc: 'Tucks slightly and rams with its smooth shell.' },
      { id: 'bubble_ring', name: 'Bubble Burst', type: 'Water', power: 54, accuracy: 96, maxPp: 15, category: 'attack', vfx: 'Water', desc: 'Fires shimmering cerulean water spheres.' },
      { id: 'shell_fortify', name: 'Shell Polish', type: 'Water', power: 0, accuracy: 100, maxPp: 20, category: 'status', statBoost: { def: 2 }, vfx: 'Water', desc: 'Hardens its chestnut shell to sharply raise Defense.' },
    ],
  },
  hydrojoe: {
    id: 'hydrojoe',
    number: '006',
    name: 'Hydrojoe',
    type: 'Water',
    types: ['Water'],
    isStarter: false,
    modelUrl: '/models/creatures/hydrojoe.glb',
    targetHeight: 1.35,
    catchRate: 0.38,
    habitat: 'Evolved from Aquajoe',
    lore: 'Outfitted with dual shoulder hydro-cannons and navy armor plating, Hydrojoe fires torrential geysers while blinking serenely.',
    baseStats: { hp: 82, atk: 78, def: 82, spd: 68 },
    moves: [
      { id: 'tidal_wave', name: 'Joe Tsunami', type: 'Water', power: 68, accuracy: 94, maxPp: 15, category: 'attack', vfx: 'Water', desc: 'Summons a crashing cresting wave across the arena.' },
      { id: 'frost_spray', name: 'Riptide Chill', type: 'Ice', power: 58, accuracy: 96, maxPp: 15, category: 'attack', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Blasts frigid pressurized water that may freeze.' },
      { id: 'hydro_cannon_joe', name: 'Twin Hydro Jet', type: 'Water', power: 84, accuracy: 88, maxPp: 8, category: 'attack', vfx: 'Water', desc: 'Fires both shoulder cannons in a roaring deluge.' },
      { id: 'tide_stance', name: 'Tidal Focus', type: 'Water', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Water', desc: 'Calms breathing to raise Attack and Defense.' },
    ],
  },
  voltajoe: {
    id: 'voltajoe',
    number: '007',
    name: 'Voltajoe',
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/voltajoe.glb',
    targetHeight: 0.92,
    catchRate: 0.70,
    habitat: 'Route 1 Meadow & Route 2 Badlands',
    lore: 'Stores static charge inside its crimson cheek pouches while maintaining Joe’s signature stoic charm. Its zigzag tail acts as a lightning rod.',
    baseStats: { hp: 50, atk: 60, def: 44, spd: 76 },
    evolvesTo: { speciesId: 'thundajoe', level: 10 },
    moves: [
      { id: 'spark_zap', name: 'Cheek Spark', type: 'Electric', power: 44, accuracy: 100, maxPp: 25, category: 'attack', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Electric', desc: 'Zaps the foe with golden static bolts. May paralyze.' },
      { id: 'quick_dash', name: 'Zip Dash', type: 'Normal', power: 40, accuracy: 100, maxPp: 30, category: 'attack', vfx: 'Normal', desc: 'Strikes at blinding meadow speed.' },
      { id: 'tail_arc', name: 'Zigzag Shock', type: 'Electric', power: 54, accuracy: 96, maxPp: 15, category: 'attack', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'Whips its lightning tail in an electrified arc.' },
      { id: 'static_wave', name: 'Static Wink', type: 'Electric', power: 0, accuracy: 92, maxPp: 18, category: 'status', statusEffect: 'paralyze', statusChance: 1.0, vfx: 'Electric', desc: 'Emits a harmless-looking jolt that paralyzes the target.' },
    ],
  },
  thundajoe: {
    id: 'thundajoe',
    number: '008',
    name: 'Thundajoe',
    type: 'Electric',
    types: ['Electric'],
    isStarter: false,
    modelUrl: '/models/creatures/thundajoe.glb',
    targetHeight: 1.20,
    catchRate: 0.40,
    habitat: 'Route 2 Ember Badlands',
    lore: 'A sleek orange-gold thunder-fox crowned with a forked lightning tail. It outruns summer storms just to arrive five minutes early.',
    baseStats: { hp: 68, atk: 84, def: 60, spd: 98 },
    moves: [
      { id: 'thunder_joe', name: 'Volta Strike', type: 'Electric', power: 68, accuracy: 94, maxPp: 15, category: 'attack', statusEffect: 'paralyze', statusChance: 0.2, vfx: 'Electric', desc: 'Calls down a jagged pillar of yellow thunder.' },
      { id: 'volt_dash', name: 'Flash Blitz', type: 'Normal', power: 58, accuracy: 100, maxPp: 18, category: 'attack', vfx: 'Normal', desc: 'Tackles at crackling supersonic velocity.' },
      { id: 'storm_fork', name: 'Storm Fork', type: 'Electric', power: 84, accuracy: 86, maxPp: 8, category: 'attack', statusEffect: 'paralyze', statusChance: 0.3, vfx: 'Electric', desc: 'Unleashes twin forks of sky-splitting lightning.' },
      { id: 'charge_stride', name: 'Overcharge', type: 'Electric', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Electric', desc: 'Supercharges its coat to raise Attack and Speed.' },
    ],
  },
  bouldajoe: {
    id: 'bouldajoe',
    number: '009',
    name: 'Bouldajoe',
    type: 'Rock',
    types: ['Rock'],
    isStarter: false,
    modelUrl: '/models/creatures/bouldajoe.glb',
    targetHeight: 1.24,
    catchRate: 0.65,
    habitat: 'Route 1 Ridge & Route 2 Badlands',
    lore: 'A levitating granite monolith crowned with amber quartz—and somehow, right in the middle of the rock face, it is Joe.',
    baseStats: { hp: 72, atk: 62, def: 74, spd: 34 },
    evolvesTo: { speciesId: 'titanojoe', level: 10 },
    moves: [
      { id: 'rock_toss', name: 'Quartz Throw', type: 'Rock', power: 46, accuracy: 96, maxPp: 22, category: 'attack', vfx: 'Rock', desc: 'Hurls sharp faceted granite chunks.' },
      { id: 'heavy_slam', name: 'Granite Clap', type: 'Normal', power: 44, accuracy: 100, maxPp: 25, category: 'attack', vfx: 'Normal', desc: 'Slams both hovering stone fists together.' },
      { id: 'cliff_stare', name: 'Stoic Crush', type: 'Rock', power: 56, accuracy: 94, maxPp: 15, category: 'attack', vfx: 'Rock', desc: 'Drops heavy highland boulders from above.' },
      { id: 'mineral_guard', name: 'Quartz Bastion', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Aligns orbiting stone plates to sharply raise Defense.' },
    ],
  },
  titanojoe: {
    id: 'titanojoe',
    number: '010',
    name: 'Titanojoe',
    type: 'Rock',
    types: ['Rock', 'Ground'],
    isStarter: false,
    modelUrl: '/models/creatures/titanojoe.glb',
    targetHeight: 1.58,
    catchRate: 0.35,
    habitat: 'Route 2 Canyon & Route 3 Pass',
    lore: 'An obsidian and amethyst crystal colossus orbited by floating monoliths. Beneath its jagged mineral crown sits Joe’s utterly unbothered expression.',
    baseStats: { hp: 96, atk: 88, def: 98, spd: 42 },
    moves: [
      { id: 'amber_quake', name: 'Crystal Quake', type: 'Rock', power: 70, accuracy: 92, maxPp: 12, category: 'attack', vfx: 'Rock', desc: 'Shatters amethyst spires beneath the target.' },
      { id: 'tectonic_joe', name: 'Tectonic Stomp', type: 'Ground', power: 76, accuracy: 92, maxPp: 10, category: 'attack', vfx: 'Ground', desc: 'Splits the battlefield with a seismic shockwave.' },
      { id: 'obsidian_meteor', name: 'Obsidian Crash', type: 'Rock', power: 86, accuracy: 85, maxPp: 8, category: 'attack', vfx: 'Rock', desc: 'Hurls all orbiting obsidian stones in a crushing barrage.' },
      { id: 'bedrock_stance', name: 'Bedrock Focus', type: 'Ground', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Ground', desc: 'Anchors into the earth to boost Attack and Defense.' },
    ],
  },
  aerojoe: {
    id: 'aerojoe',
    number: '011',
    name: 'Aerojoe',
    type: 'Flying',
    types: ['Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/aerojoe.glb',
    targetHeight: 1.18,
    catchRate: 0.68,
    habitat: 'Route 1 Meadow & Route 3 Pass',
    lore: 'Glides silently over Copolla Region on broad cobalt wings. Birdwatchers are perpetually startled when it turns around and has Joe’s face.',
    baseStats: { hp: 56, atk: 58, def: 50, spd: 72 },
    evolvesTo: { speciesId: 'galejoe', level: 10 },
    moves: [
      { id: 'gust_slice', name: 'Gale Wing', type: 'Flying', power: 44, accuracy: 100, maxPp: 25, category: 'attack', vfx: 'Flying', desc: 'Whips up cutting crescents of meadow wind.' },
      { id: 'talon_tap', name: 'Talon Dive', type: 'Normal', power: 40, accuracy: 100, maxPp: 28, category: 'attack', vfx: 'Normal', desc: 'Swoops in swiftly with golden talons.' },
      { id: 'feather_dart', name: 'Feather Volley', type: 'Flying', power: 54, accuracy: 96, maxPp: 15, category: 'attack', vfx: 'Flying', desc: 'Fires crisp cobalt wing feathers.' },
      { id: 'tailwind_joe', name: 'Updraft Glide', type: 'Flying', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { spd: 2 }, vfx: 'Flying', desc: 'Rides high thermals to sharply raise Speed.' },
    ],
  },
  galejoe: {
    id: 'galejoe',
    number: '012',
    name: 'Galejoe',
    type: 'Flying',
    types: ['Flying'],
    isStarter: false,
    modelUrl: '/models/creatures/galejoe.glb',
    targetHeight: 1.48,
    catchRate: 0.36,
    habitat: 'Route 3 Alpine Pass',
    lore: 'A royal-blue and gold sky-griffin whose wingspan commands mountain updrafts. Sailors spot its serene Joe profile soaring above storm clouds.',
    baseStats: { hp: 76, atk: 84, def: 68, spd: 92 },
    moves: [
      { id: 'sky_tempest', name: 'Aero Vortex', type: 'Flying', power: 68, accuracy: 94, maxPp: 15, category: 'attack', vfx: 'Flying', desc: 'Summons a spiraling cobalt updraft around the foe.' },
      { id: 'royal_talon', name: 'Griffin Dive', type: 'Normal', power: 62, accuracy: 98, maxPp: 15, category: 'attack', vfx: 'Normal', desc: 'Plunges from altitude with armored golden claws.' },
      { id: 'hurricane_joe', name: 'Cyclone Crest', type: 'Flying', power: 84, accuracy: 86, maxPp: 8, category: 'attack', vfx: 'Flying', desc: 'Generates a howling gale across the summit.' },
      { id: 'sky_focus', name: 'Hawk Eye', type: 'Flying', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Flying', desc: 'Sharpens aerial focus to raise Attack and Speed.' },
    ],
  },
  spectrajoe: {
    id: 'spectrajoe',
    number: '013',
    name: 'Spectrajoe',
    type: 'Ghost',
    types: ['Ghost', 'Poison'],
    isStarter: false,
    modelUrl: '/models/creatures/spectrajoe.glb',
    targetHeight: 1.12,
    catchRate: 0.50,
    habitat: 'Route 3 Mystic Pass',
    lore: 'A levitating violet phantom wrapped in smoky twilight robes. Pull back its shadowy hood and—yes—it politely smiles back with Joe’s face.',
    baseStats: { hp: 66, atk: 82, def: 62, spd: 78 },
    moves: [
      { id: 'shadow_wink', name: 'Phantom Glance', type: 'Ghost', power: 54, accuracy: 100, maxPp: 20, category: 'attack', vfx: 'Ghost', desc: 'Sends a chilling purple apparition through the target.' },
      { id: 'sludge_hex', name: 'Miasma Puff', type: 'Poison', power: 56, accuracy: 96, maxPp: 16, category: 'attack', statusEffect: 'poison', statusChance: 0.3, vfx: 'Poison', desc: 'Breathes eerie toxic smoke that may poison the foe.' },
      { id: 'spectral_nova', name: 'Twilight Wail', type: 'Ghost', power: 76, accuracy: 92, maxPp: 10, category: 'attack', vfx: 'Ghost', desc: 'Detonates condensed spectral mist around the target.' },
      { id: 'toxic_veil', name: 'Venom Mist', type: 'Poison', power: 0, accuracy: 92, maxPp: 15, category: 'status', statusEffect: 'poison', statusChance: 1.0, vfx: 'Poison', desc: 'Envelops the opponent in lingering toxic fog.' },
    ],
  },
  frostajoe: {
    id: 'frostajoe',
    number: '014',
    name: 'Frostajoe',
    type: 'Ice',
    types: ['Ice'],
    isStarter: false,
    modelUrl: '/models/creatures/frostajoe.glb',
    targetHeight: 1.05,
    catchRate: 0.52,
    habitat: 'Route 3 Frost Pass',
    lore: 'A chubby crystalline glacier-yeti wearing an icicle crown and knitted scarf. It chills lemonade instantly just by looking at the pitcher.',
    baseStats: { hp: 82, atk: 68, def: 78, spd: 54 },
    moves: [
      { id: 'frost_shard', name: 'Icicle Toss', type: 'Ice', power: 52, accuracy: 100, maxPp: 20, category: 'attack', statusEffect: 'freeze', statusChance: 0.15, vfx: 'Ice', desc: 'Fires sharp alpine ice needles. May freeze.' },
      { id: 'glacier_bump', name: 'Snowdrift Slam', type: 'Normal', power: 50, accuracy: 100, maxPp: 22, category: 'attack', vfx: 'Normal', desc: 'Slides forward and bumps the foe with icy heft.' },
      { id: 'blizzard_joe', name: 'Glacier Gale', type: 'Ice', power: 76, accuracy: 90, maxPp: 10, category: 'attack', statusEffect: 'freeze', statusChance: 0.2, vfx: 'Ice', desc: 'Summons a howling crystal snowstorm.' },
      { id: 'deep_chill', name: 'Permafrost Gaze', type: 'Ice', power: 0, accuracy: 80, maxPp: 10, category: 'status', statusEffect: 'freeze', statusChance: 1.0, vfx: 'Ice', desc: 'Exhales sub-zero mist that freezes the target solid.' },
    ],
  },
  psyjoe: {
    id: 'psyjoe',
    number: '015',
    name: 'Psyjoe',
    type: 'Psychic',
    types: ['Psychic'],
    isStarter: false,
    modelUrl: '/models/creatures/psyjoe.glb',
    targetHeight: 1.15,
    catchRate: 0.48,
    habitat: 'Route 3 Mystic Pass',
    lore: 'A floating lavender-and-gold sage orbited by psychic rings. Its forehead gem lets it remember every birthday in Copolla Village.',
    baseStats: { hp: 70, atk: 84, def: 64, spd: 76 },
    moves: [
      { id: 'mind_ripple', name: 'Aura Ripple', type: 'Psychic', power: 54, accuracy: 100, maxPp: 20, category: 'attack', vfx: 'Psychic', desc: 'Projects concentric lavender waves of telekinetic force.' },
      { id: 'halo_pulse', name: 'Zen Pulse', type: 'Psychic', power: 74, accuracy: 94, maxPp: 12, category: 'attack', vfx: 'Psychic', desc: 'Releases a focused psychic beam from its forehead gem.' },
      { id: 'astral_crash', name: 'Astral Shift', type: 'Ghost', power: 62, accuracy: 96, maxPp: 14, category: 'attack', vfx: 'Ghost', desc: 'Bends space to strike from an unexpected angle.' },
      { id: 'calm_joe', name: 'Serene Mind', type: 'Psychic', power: 0, accuracy: 100, maxPp: 15, category: 'status', statBoost: { atk: 1, def: 1 }, vfx: 'Psychic', desc: 'Meditates mid-air to raise Attack and Defense.' },
    ],
  },
  magmajoe: {
    id: 'magmajoe',
    number: '016',
    name: 'Magmajoe',
    type: 'Fire',
    types: ['Fire', 'Rock'],
    isStarter: false,
    modelUrl: '/models/creatures/magmajoe.glb',
    targetHeight: 1.08,
    catchRate: 0.50,
    habitat: 'Route 2 Ember Badlands',
    lore: 'Forged from molten basalt and glowing magma fissures, Magmajoe lounges in desert craters with Joe’s calmest backyard-barbecue smile.',
    baseStats: { hp: 78, atk: 80, def: 82, spd: 46 },
    moves: [
      { id: 'lava_lob', name: 'Magma Lob', type: 'Fire', power: 56, accuracy: 96, maxPp: 18, category: 'attack', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Flings glowing molten slag. High chance to burn.' },
      { id: 'basalt_bash', name: 'Basalt Crush', type: 'Rock', power: 58, accuracy: 95, maxPp: 16, category: 'attack', vfx: 'Rock', desc: 'Rams with superheated volcanic stone armor.' },
      { id: 'caldera_burst', name: 'Caldera Eruption', type: 'Fire', power: 80, accuracy: 88, maxPp: 10, category: 'attack', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Triggers a volcanic blast beneath the opponent.' },
      { id: 'crust_harden', name: 'Basalt Shell', type: 'Rock', power: 0, accuracy: 100, maxPp: 18, category: 'status', statBoost: { def: 2 }, vfx: 'Rock', desc: 'Cools its outer magma shell to sharply raise Defense.' },
    ],
  },
  dracojoe: {
    id: 'dracojoe',
    number: '017',
    name: 'Dracojoe',
    type: 'Dragon',
    types: ['Dragon'],
    isStarter: false,
    modelUrl: '/models/creatures/dracojoe.glb',
    targetHeight: 1.38,
    catchRate: 0.34,
    habitat: 'Route 3 Mystic Pass & Apex Summit',
    lore: 'An emerald-and-gold serpentine dragon revered across Copolla Region. Despite its regal horns, it insists everyone call it just Joe.',
    baseStats: { hp: 86, atk: 92, def: 78, spd: 80 },
    moves: [
      { id: 'dragon_breath_joe', name: 'Emerald Breath', type: 'Dragon', power: 64, accuracy: 98, maxPp: 16, category: 'attack', statusEffect: 'paralyze', statusChance: 0.15, vfx: 'Dragon', desc: 'Exhales golden dragon energy. May paralyze.' },
      { id: 'crest_slash', name: 'Gale Claw', type: 'Flying', power: 62, accuracy: 96, maxPp: 15, category: 'attack', vfx: 'Flying', desc: 'Slices forward with wind-charged dragon claws.' },
      { id: 'draco_meteor_joe', name: 'Crown Comet', type: 'Dragon', power: 88, accuracy: 88, maxPp: 8, category: 'attack', vfx: 'Dragon', desc: 'Calls down blazing indigo-gold starlight.' },
      { id: 'dragon_dance_joe', name: 'Sovereign Coil', type: 'Dragon', power: 0, accuracy: 100, maxPp: 14, category: 'status', statBoost: { atk: 1, spd: 1 }, vfx: 'Dragon', desc: 'Performs an ancient coil dance to raise Attack and Speed.' },
    ],
  },
  omnijoe: {
    id: 'omnijoe',
    number: '018',
    name: 'Omnijoe',
    type: 'Dragon',
    types: ['Dragon', 'Psychic'],
    isStarter: false,
    isLegendary: true,
    modelUrl: '/models/creatures/omnijoe.glb',
    targetHeight: 1.72,
    catchRate: 0.22,
    habitat: 'Champion Apex Summit Altar',
    lore: 'The Legendary Guardian of Copolla-verse. Crowned by twin celestial halos and radiant white-gold wings, Omnijoe watches over every timeline with Joe’s eternal smile.',
    baseStats: { hp: 102, atk: 98, def: 90, spd: 92 },
    moves: [
      { id: 'celestial_beam', name: 'Celestial Beam', type: 'Psychic', power: 78, accuracy: 98, maxPp: 12, category: 'attack', vfx: 'Psychic', desc: 'Fires prism-bright cosmic light from its double halos.' },
      { id: 'omni_dragon_flare', name: 'Genesis Draco', type: 'Dragon', power: 92, accuracy: 92, maxPp: 8, category: 'attack', vfx: 'Dragon', desc: 'Channels ancient starlight into a sovereign dragon surge.' },
      { id: 'astral_judgment', name: 'Halo Judgment', type: 'Fire', power: 76, accuracy: 95, maxPp: 10, category: 'attack', statusEffect: 'burn', statusChance: 0.25, vfx: 'Fire', desc: 'Rains golden solar sparks across the battlefield.' },
      { id: 'cosmic_ascend', name: 'Astral Ascension', type: 'Psychic', power: 0, accuracy: 100, maxPp: 10, category: 'status', statBoost: { atk: 1, def: 1, spd: 1 }, vfx: 'Evolve', desc: 'Harmonizes both celestial rings to raise Attack, Defense, and Speed.' },
    ],
  },
};

export const SPECIES_LIST = Object.values(SPECIES);
export const STARTER_IDS = ['pyrojoe', 'bulbajoe', 'aquajoe'];

export function computeStats(speciesId, level) {
  const sp = SPECIES[speciesId];
  if (!sp) {
    throw new Error(`Unknown speciesId: ${speciesId}`);
  }
  const scale = 1 + (level - 1) * 0.16;
  return {
    maxHp: Math.round(sp.baseStats.hp * scale + level * 3),
    atk: Math.round(sp.baseStats.atk * scale),
    def: Math.round(sp.baseStats.def * scale),
    spd: Math.round(sp.baseStats.spd * scale),
  };
}

export function xpForNextLevel(level) {
  return 40 + level * 25;
}

export function createCreatureInstance(speciesId, level = 5) {
  const sp = SPECIES[speciesId];
  if (!sp) {
    throw new Error(`Unknown speciesId: ${speciesId}`);
  }
  const stats = computeStats(speciesId, level);
  return {
    uid: `${speciesId}_${Math.random().toString(36).slice(2, 10)}`,
    speciesId,
    name: sp.name,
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
    spdStage: 0,
    moves: sp.moves.map((m) => ({ ...m, pp: m.maxPp })),
  };
}

export function awardCreatureXp(creature, xpGain) {
  creature.xp += xpGain;
  let leveledUp = false;
  while (creature.xp >= creature.nextXp) {
    creature.xp -= creature.nextXp;
    creature.level += 1;
    const oldMax = creature.maxHp;
    const nextStats = computeStats(creature.speciesId, creature.level);
    creature.maxHp = nextStats.maxHp;
    creature.atk = nextStats.atk;
    creature.def = nextStats.def;
    creature.spd = nextStats.spd;
    if (creature.hp > 0) {
      creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(2, creature.maxHp - oldMax));
    }
    creature.nextXp = xpForNextLevel(creature.level);
    leveledUp = true;
  }

  const sp = SPECIES[creature.speciesId];
  const canEvolveTo =
    sp?.evolvesTo && creature.level >= sp.evolvesTo.level
      ? sp.evolvesTo.speciesId
      : null;

  return { leveledUp, canEvolveTo };
}

export function evolveCreature(creature) {
  const sp = SPECIES[creature.speciesId];
  const targetId = sp?.evolvesTo?.speciesId;
  if (!targetId || !SPECIES[targetId]) {
    return null;
  }
  const nextSp = SPECIES[targetId];
  const oldMax = creature.maxHp;
  const nextStats = computeStats(nextSp.id, creature.level);

  creature.speciesId = nextSp.id;
  creature.name = nextSp.name;
  creature.type = nextSp.type;
  creature.types = [...nextSp.types];
  creature.maxHp = nextStats.maxHp;
  creature.atk = nextStats.atk;
  creature.def = nextStats.def;
  creature.spd = nextStats.spd;
  if (creature.hp > 0) {
    creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(4, creature.maxHp - oldMax));
  }
  creature.moves = nextSp.moves.map((m) => ({ ...m, pp: m.maxPp }));
  return creature;
}

export function healCreature(creature) {
  creature.hp = creature.maxHp;
  creature.status = null;
  creature.statusTurns = 0;
  creature.atkStage = 0;
  creature.defStage = 0;
  creature.spdStage = 0;
  if (Array.isArray(creature.moves)) {
    for (const move of creature.moves) {
      move.pp = move.maxPp;
    }
  }
  return creature;
}
