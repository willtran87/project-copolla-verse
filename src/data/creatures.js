export const SPECIES = {
  pyrojoe: {
    id: 'pyrojoe',
    number: '001',
    name: 'Pyrojoe',
    type: 'Fire',
    isStarter: true,
    modelUrl: '/models/creatures/pyrojoe.glb',
    targetHeight: 1.12,
    catchRate: 0.72,
    habitat: 'Ember Clearing & Highland Ridge',
    lore: 'An exuberant flame lizard bearing Joe’s unmistakable warm smile. Its tail flame burns brighter whenever someone compliments its eyebrows.',
    baseStats: { hp: 56, atk: 64, def: 48, spd: 62 },
    moves: [
      { id: 'ember_toss', name: 'Ember Toss', type: 'Fire', power: 44, accuracy: 100, vfx: 'Fire', desc: 'Hurls swirling sparks straight from Joe’s tail flame.' },
      { id: 'joe_glare_dash', name: 'Joe Tackle', type: 'Normal', power: 38, accuracy: 100, vfx: 'Normal', desc: 'Charges headfirst with unwavering eye contact.' },
      { id: 'flame_burst', name: 'Pyro Joe Flare', type: 'Fire', power: 62, accuracy: 92, vfx: 'Fire', desc: 'Unleashes a roaring orange vortex of heat.' },
      { id: 'warm_stubble_scorch', name: 'Cinder Snap', type: 'Fire', power: 52, accuracy: 96, vfx: 'Fire', desc: 'Snaps fiery jaws with polite suburban confidence.' },
    ],
  },
  bulbajoe: {
    id: 'bulbajoe',
    number: '002',
    name: 'Bulbajoe',
    type: 'Grass',
    isStarter: true,
    modelUrl: '/models/creatures/bulbajoe.glb',
    targetHeight: 0.96,
    catchRate: 0.75,
    habitat: 'Sunlit Glade & Lakeside Reeds',
    lore: 'A sturdy sprout-dino powered by photosynthesis and a relaxed closed-lip grin. The onion bulb on its back stores fresh meadow dew.',
    baseStats: { hp: 64, atk: 54, def: 62, spd: 48 },
    moves: [
      { id: 'vine_whip', name: 'Leaf Whirl', type: 'Grass', power: 44, accuracy: 100, vfx: 'Grass', desc: 'Launches razor-edged emerald leaves from its back bulb.' },
      { id: 'tackle', name: 'Meadow Ram', type: 'Normal', power: 38, accuracy: 100, vfx: 'Normal', desc: 'A solid, friendly shoulder bump.' },
      { id: 'solar_bloom', name: 'Bulb Bloom', type: 'Grass', power: 60, accuracy: 92, vfx: 'Grass', desc: 'Bursts radiant forest spores across the arena.' },
      { id: 'petal_slam', name: 'Sprout Slam', type: 'Grass', power: 50, accuracy: 96, vfx: 'Grass', desc: 'Drops leafy weight onto the target.' },
    ],
  },
  aquajoe: {
    id: 'aquajoe',
    number: '003',
    name: 'Aquajoe',
    type: 'Water',
    isStarter: true,
    modelUrl: '/models/creatures/aquajoe.glb',
    targetHeight: 1.02,
    catchRate: 0.74,
    habitat: 'Lakeside Reeds',
    lore: 'An amphibious turtle with a polished chestnut shell and Joe’s calmest Tuesday-morning expression. Splashes foes with joyful precision.',
    baseStats: { hp: 60, atk: 56, def: 60, spd: 54 },
    moves: [
      { id: 'aqua_jet', name: 'Splash Surge', type: 'Water', power: 44, accuracy: 100, vfx: 'Water', desc: 'Sprays a pressurized jet of sparkling pond water.' },
      { id: 'shell_bash', name: 'Shell Bump', type: 'Normal', power: 40, accuracy: 100, vfx: 'Normal', desc: 'Tucks slightly and rams with its smooth shell.' },
      { id: 'tidal_wave', name: 'Joe Tsunami', type: 'Water', power: 62, accuracy: 92, vfx: 'Water', desc: 'Summons a crashing cresting wave.' },
      { id: 'bubble_ring', name: 'Bubble Burst', type: 'Water', power: 50, accuracy: 96, vfx: 'Water', desc: 'Fires shimmering cerulean water spheres.' },
    ],
  },
  voltajoe: {
    id: 'voltajoe',
    number: '004',
    name: 'Voltajoe',
    type: 'Electric',
    isStarter: false,
    modelUrl: '/models/creatures/voltajoe.glb',
    targetHeight: 0.92,
    catchRate: 0.70,
    habitat: 'Sunlit Glade & Lakeside Reeds',
    lore: 'Stores static charge inside its crimson cheek pouches while maintaining Joe’s signature stoic charm. Its zigzag tail acts as a lightning rod.',
    baseStats: { hp: 50, atk: 60, def: 44, spd: 76 },
    moves: [
      { id: 'spark_zap', name: 'Cheek Spark', type: 'Electric', power: 44, accuracy: 100, vfx: 'Electric', desc: 'Zaps the foe with golden static bolts.' },
      { id: 'quick_dash', name: 'Zip Dash', type: 'Normal', power: 40, accuracy: 100, vfx: 'Normal', desc: 'Strikes at blinding meadow speed.' },
      { id: 'thunder_joe', name: 'Volta Strike', type: 'Electric', power: 64, accuracy: 90, vfx: 'Electric', desc: 'Calls down a jagged pillar of yellow thunder.' },
      { id: 'tail_arc', name: 'Zigzag Shock', type: 'Electric', power: 52, accuracy: 96, vfx: 'Electric', desc: 'Whips its lightning tail in an electrified arc.' },
    ],
  },
  bouldajoe: {
    id: 'bouldajoe',
    number: '005',
    name: 'Bouldajoe',
    type: 'Rock',
    isStarter: false,
    modelUrl: '/models/creatures/bouldajoe.glb',
    targetHeight: 1.24,
    catchRate: 0.65,
    habitat: 'Ember Clearing & Highland Ridge',
    lore: 'A levitating granite monolith crowned with amber quartz—and somehow, right in the middle of the rock face, it is Joe.',
    baseStats: { hp: 72, atk: 62, def: 74, spd: 34 },
    moves: [
      { id: 'rock_toss', name: 'Quartz Throw', type: 'Rock', power: 46, accuracy: 96, vfx: 'Rock', desc: 'Hurls sharp faceted granite chunks.' },
      { id: 'heavy_slam', name: 'Granite Clap', type: 'Normal', power: 44, accuracy: 100, vfx: 'Normal', desc: 'Slams both hovering stone fists together.' },
      { id: 'amber_quake', name: 'Crystal Quake', type: 'Rock', power: 64, accuracy: 90, vfx: 'Rock', desc: 'Shatters amber quartz spires beneath the target.' },
      { id: 'cliff_stare', name: 'Stoic Crush', type: 'Rock', power: 54, accuracy: 95, vfx: 'Rock', desc: 'Drops heavy highland boulders from above.' },
    ],
  },
  aerojoe: {
    id: 'aerojoe',
    number: '006',
    name: 'Aerojoe',
    type: 'Flying',
    isStarter: false,
    modelUrl: '/models/creatures/aerojoe.glb',
    targetHeight: 1.18,
    catchRate: 0.68,
    habitat: 'Sunlit Glade & Highland Ridge',
    lore: 'Glides silently over Copolla Meadow on broad cobalt wings. Birdwatchers are perpetually startled when it turns around and has Joe’s face.',
    baseStats: { hp: 56, atk: 58, def: 50, spd: 72 },
    moves: [
      { id: 'gust_slice', name: 'Gale Wing', type: 'Flying', power: 44, accuracy: 100, vfx: 'Flying', desc: 'Whips up cutting crescents of meadow wind.' },
      { id: 'talon_tap', name: 'Talon Dive', type: 'Normal', power: 40, accuracy: 100, vfx: 'Normal', desc: 'Swoops in swiftly with golden talons.' },
      { id: 'sky_tempest', name: 'Aero Vortex', type: 'Flying', power: 62, accuracy: 92, vfx: 'Flying', desc: 'Summons a spiraling cobalt updraft.' },
      { id: 'feather_dart', name: 'Feather Volley', type: 'Flying', power: 52, accuracy: 96, vfx: 'Flying', desc: 'Fires crisp cobalt wing feathers.' },
    ],
  },
};

export const SPECIES_LIST = Object.values(SPECIES);
export const STARTER_IDS = ['pyrojoe', 'bulbajoe', 'aquajoe'];

export function computeStats(speciesId, level) {
  const sp = SPECIES[speciesId];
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
  const stats = computeStats(speciesId, level);
  return {
    uid: `${speciesId}_${Math.random().toString(36).slice(2, 8)}`,
    speciesId,
    name: sp.name,
    type: sp.type,
    level,
    xp: 0,
    nextXp: xpForNextLevel(level),
    hp: stats.maxHp,
    ...stats,
    moves: sp.moves,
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
    creature.hp = Math.min(creature.maxHp, creature.hp + Math.max(2, creature.maxHp - oldMax));
    creature.nextXp = xpForNextLevel(creature.level);
    leveledUp = true;
  }
  return leveledUp;
}
