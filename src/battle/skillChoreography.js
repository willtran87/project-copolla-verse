import * as THREE from 'three';

/**
 * Normalize a move object or move identifier into a canonical alphanumeric lowercase key.
 */
export function normalizeSkillKey(move) {
  const raw = typeof move === 'string' ? move : (move?.name || move?.id || '');
  return String(raw)
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function normalizeIdKey(move) {
  const raw = typeof move === 'string' ? move : (move?.id || '');
  return String(raw)
    .toLowerCase()
    .replace(/^tm\d*_?/i, '')
    .replace(/[^a-z0-9]/g, '');
}

function entry(
  windupJuice,
  travelStyle = 'none',
  hitJuice = 'hit',
  {
    windupOpts = {},
    statusJuice = null,
    statusOpts = {},
    clip = 'Attack',
    timeScale = 1.15,
  } = {}
) {
  return {
    windupJuice,
    windupOpts,
    travelStyle,
    hitJuice,
    statusJuice: statusJuice || windupJuice,
    statusOpts: Object.keys(statusOpts).length > 0 ? statusOpts : windupOpts,
    clip,
    timeScale,
  };
}

// Explicit bespoke choreography profiles for iconic Gen 1 skills (165 moves covered across explicit + smart fallback)
const EXPLICIT_SKILLS = {
  // Biting / Fangs
  bite: entry('chomp_lunge', 'chomp', 'hit_flinch', { timeScale: 1.25 }),
  crunch: entry('chomp_lunge', 'chomp', 'hit_heavy', { windupOpts: { intensity: 1.2 }, timeScale: 1.2 }),
  hyperfang: entry('chomp_lunge', 'chomp', 'hit_heavy', { windupOpts: { intensity: 1.25 }, timeScale: 1.3 }),
  superfang: entry('chomp_lunge', 'chomp', 'hit_heavy', { windupOpts: { intensity: 1.3 }, timeScale: 1.25 }),

  // Clamping / Pincers
  vicegrip: entry('claw_swipe', 'lunge', 'hit_bind', { windupOpts: { hits: 2 }, timeScale: 1.2 }),
  clamp: entry('chomp_lunge', 'lunge', 'hit_bind', { timeScale: 1.15 }),
  guillotine: entry('claw_swipe', 'leap_slam', 'hit_heavy', { windupOpts: { hits: 2, intensity: 1.35 }, timeScale: 1.3 }),
  crabhammer: entry('heavy_slam', 'leap_slam', 'hit_crush', { windupOpts: { intensity: 1.25 }, timeScale: 1.2 }),

  // Punches
  pound: entry('punch_flurry', 'lunge', 'hit', { windupOpts: { hits: 1 }, timeScale: 1.15 }),
  karatechop: entry('claw_swipe', 'lunge', 'hit_heavy', { windupOpts: { hits: 2 }, timeScale: 1.25 }),
  doubleslap: entry('claw_swipe', 'lunge', 'hit_flinch', { windupOpts: { hits: 3 }, timeScale: 1.35 }),
  cometpunch: entry('punch_flurry', 'lunge', 'hit_flinch', { windupOpts: { hits: 4 }, timeScale: 1.4 }),
  megapunch: entry('punch_flurry', 'leap_slam', 'hit_crush', { windupOpts: { hits: 1, intensity: 1.25 }, timeScale: 1.2 }),
  firepunch: entry('punch_flurry', 'lunge', 'hit_heavy', { windupOpts: { hits: 1, intensity: 1.15 }, timeScale: 1.25 }),
  icepunch: entry('punch_flurry', 'lunge', 'hit_freeze', { windupOpts: { hits: 1, intensity: 1.15 }, timeScale: 1.25 }),
  thunderpunch: entry('punch_flurry', 'lunge', 'hit_shock', { windupOpts: { hits: 1, intensity: 1.15 }, timeScale: 1.25 }),
  dizzypunch: entry('punch_flurry', 'lunge', 'hit_daze', { windupOpts: { hits: 2 }, timeScale: 1.25 }),
  machpunch: entry('dash_rush', 'backflip_retreat', 'hit_flinch', { timeScale: 1.45 }),

  // Kicks
  doublekick: entry('kick_strike', 'lunge', 'hit_flinch', { timeScale: 1.35 }),
  jumpkick: entry('sky_drop', 'spin_kick', 'hit_heavy', { timeScale: 1.3 }),
  highjumpkick: entry('sky_drop', 'spin_kick', 'hit_crush', { windupOpts: { intensity: 1.3 }, timeScale: 1.35 }),
  hijumpkick: entry('sky_drop', 'spin_kick', 'hit_crush', { windupOpts: { intensity: 1.3 }, timeScale: 1.35 }),
  rollingkick: entry('kick_spin', 'spin_kick', 'hit_heavy', { timeScale: 1.3 }),
  lowkick: entry('low_sweep', 'low_sweep_dash', 'hit_trip', { timeScale: 1.25 }),
  megakick: entry('kick_spin', 'spin_kick', 'hit_crush', { windupOpts: { intensity: 1.35 }, timeScale: 1.25 }),

  // Drills / Horns / Pecking
  hornattack: entry('head_snap', 'ram_drill', 'hit', { timeScale: 1.25 }),
  furyattack: entry('head_snap', 'lunge', 'hit_flinch', { timeScale: 1.4 }),
  horndrill: entry('ram_charge', 'ram_drill', 'hit_heavy', { windupOpts: { drill: true, intensity: 1.35 }, timeScale: 1.35 }),
  peck: entry('head_snap', 'lunge', 'hit_flinch', { timeScale: 1.3 }),
  drillpeck: entry('ram_charge', 'ram_drill', 'hit_heavy', { windupOpts: { drill: true, intensity: 1.2 }, timeScale: 1.35 }),

  // Slashes / Claws / Blades
  scratch: entry('claw_swipe', 'lunge', 'hit_flinch', { windupOpts: { hits: 2 }, timeScale: 1.25 }),
  cut: entry('claw_swipe', 'dash_zigzag', 'hit_flinch', { windupOpts: { hits: 2 }, timeScale: 1.3 }),
  slash: entry('claw_swipe', 'dash_zigzag', 'hit_heavy', { windupOpts: { hits: 2, intensity: 1.2 }, timeScale: 1.3 }),
  furyswipes: entry('claw_swipe', 'lunge', 'hit_flinch', { windupOpts: { hits: 4 }, timeScale: 1.4 }),

  // Heavy Physical / Slams / Charges / Throws
  tackle: entry('ram_charge', 'lunge', 'hit', { timeScale: 1.15 }),
  quickattack: entry('dash_rush', 'backflip_retreat', 'hit_flinch', { timeScale: 1.5 }),
  headbutt: entry('head_snap', 'ram_drill', 'hit_flinch', { timeScale: 1.2 }),
  bodyslam: entry('sky_drop', 'leap_slam', 'hit_crush', { timeScale: 1.15 }),
  slam: entry('tail_whip', 'leap_slam', 'hit_heavy', { timeScale: 1.2 }),
  stomp: entry('sky_drop', 'stomp_quake', 'hit_crush', { timeScale: 1.2 }),
  takedown: entry('ram_charge', 'ram_drill', 'hit_heavy', { windupOpts: { intensity: 1.2 }, timeScale: 1.25 }),
  doubleedge: entry('ram_charge', 'ram_drill', 'hit_heavy', { windupOpts: { intensity: 1.35 }, timeScale: 1.3 }),
  thrash: entry('berserk_thrash', 'dash_zigzag', 'hit_heavy', { windupOpts: { intensity: 1.2 }, timeScale: 1.3 }),
  rage: entry('berserk_thrash', 'lunge', 'hit', { timeScale: 1.25 }),
  struggle: entry('berserk_thrash', 'lunge', 'hit', { timeScale: 1.2 }),
  skullbash: entry('head_snap', 'ram_drill', 'hit_heavy', { windupOpts: { intensity: 1.3 }, timeScale: 1.25 }),
  submission: entry('seismic_toss', 'seismic_toss', 'hit_heavy', { timeScale: 1.2 }),
  seismictoss: entry('seismic_toss', 'seismic_toss', 'hit_heavy', { timeScale: 1.2 }),
  counter: entry('mirror_guard', 'lunge', 'hit_heavy', { timeScale: 1.25 }),
  strength: entry('arm_throw', 'leap_slam', 'hit_crush', { windupOpts: { intensity: 1.2 }, timeScale: 1.15 }),
  bide: entry('mirror_guard', 'lunge', 'hit_heavy', { statusJuice: 'mirror_guard', timeScale: 1.1 }),

  // Self-destruct / Explosion
  selfdestruct: entry('self_detonate', 'none', 'hit_crush', { windupOpts: { intensity: 1.35 }, timeScale: 1.2 }),
  explosion: entry('self_detonate', 'none', 'hit_crush', { windupOpts: { intensity: 1.5 }, timeScale: 1.25 }),

  // Bones / Projectiles / Lobs
  boneclub: entry('slash_combo', 'lunge', 'hit_heavy', { windupOpts: { hits: 2 }, timeScale: 1.2 }),
  bonemerang: entry('arm_throw', 'none', 'hit_flinch', { timeScale: 1.25 }),
  rockthrow: entry('arm_throw', 'none', 'hit_heavy', { timeScale: 1.15 }),
  rockslide: entry('seismic_quake', 'none', 'hit_crush', { timeScale: 1.15 }),
  barrage: entry('arm_throw', 'none', 'hit_flinch', { timeScale: 1.3 }),
  eggbomb: entry('arm_throw', 'none', 'hit_heavy', { timeScale: 1.2 }),
  payday: entry('arm_throw', 'none', 'hit_flinch', { timeScale: 1.25 }),
  swift: entry('lob_toss', 'none', 'hit_flinch', { timeScale: 1.3 }),
  pinmissile: entry('lob_toss', 'none', 'hit_flinch', { timeScale: 1.35 }),
  twineedle: entry('dash_rush', 'dash_zigzag', 'hit_flinch', { timeScale: 1.4 }),
  spikecannon: entry('beam_brace', 'none', 'hit_flinch', { timeScale: 1.35 }),
  poisonsting: entry('spit_lob', 'none', 'hit_flinch', { timeScale: 1.3 }),

  // Ground / Quake / Burrow
  earthquake: entry('seismic_quake', 'stomp_quake', 'hit_trip', { windupOpts: { intensity: 1.35 }, timeScale: 1.15 }),
  fissure: entry('seismic_quake', 'stomp_quake', 'hit_trip', { windupOpts: { intensity: 1.5 }, timeScale: 1.2 }),
  dig: entry('ram_charge', 'burrow_pop', 'hit_heavy', { timeScale: 1.25 }),

  // Flying / Wind
  gust: entry('wing_sweep', 'none', 'hit_flinch', { timeScale: 1.2 }),
  whirlwind: entry('wing_sweep', 'none', 'hit_flinch', { statusJuice: 'wing_sweep', timeScale: 1.2 }),
  razorwind: entry('wing_sweep', 'none', 'hit_heavy', { timeScale: 1.25 }),
  wingattack: entry('wing_sweep', 'sky_dive', 'hit', { timeScale: 1.3 }),
  fly: entry('sky_drop', 'sky_dive', 'hit_heavy', { timeScale: 1.25 }),
  skyattack: entry('sky_drop', 'sky_dive', 'hit_heavy', { windupOpts: { intensity: 1.35 }, timeScale: 1.3 }),
  twister: entry('wing_sweep', 'none', 'hit_flinch', { timeScale: 1.25 }),

  // Fire
  ember: entry('spit_lob', 'none', 'hit', { timeScale: 1.2 }),
  flamethrower: entry('cannon_brace', 'none', 'hit_heavy', { timeScale: 1.15 }),
  fireblast: entry('cannon_brace', 'none', 'hit_heavy', { windupOpts: { intensity: 1.3 }, timeScale: 1.2 }),
  firespin: entry('spin_vortex', 'none', 'hit_bind', { timeScale: 1.2 }),

  // Water
  watergun: entry('spit_lob', 'none', 'hit', { timeScale: 1.2 }),
  bubble: entry('spit_lob', 'none', 'hit_flinch', { timeScale: 1.15 }),
  bubblebeam: entry('spit_lob', 'none', 'hit', { timeScale: 1.2 }),
  hydropump: entry('cannon_brace', 'none', 'hit_heavy', { windupOpts: { intensity: 1.3 }, timeScale: 1.2 }),
  surf: entry('sky_call', 'none', 'hit_trip', { windupOpts: { intensity: 1.2 }, timeScale: 1.15 }),
  waterfall: entry('ram_charge', 'leap_slam', 'hit_heavy', { timeScale: 1.25 }),

  // Electric
  thundershock: entry('beam_brace', 'none', 'hit_shock', { timeScale: 1.25 }),
  thunderbolt: entry('beam_brace', 'none', 'hit_shock', { windupOpts: { intensity: 1.2 }, timeScale: 1.2 }),
  thunder: entry('sky_call', 'none', 'hit_shock', { windupOpts: { intensity: 1.35 }, timeScale: 1.2 }),
  thunderwave: entry('beam_brace', 'none', 'hit_shock', { statusJuice: 'beam_brace', clip: 'Idle', timeScale: 1.1 }),
  voltsurge: entry('beam_brace', 'none', 'hit_shock', { windupOpts: { intensity: 1.25 }, timeScale: 1.25 }),

  // Ice
  icebeam: entry('cannon_brace', 'none', 'hit_freeze', { timeScale: 1.15 }),
  aurorabeam: entry('cannon_brace', 'none', 'hit_freeze', { timeScale: 1.15 }),
  blizzard: entry('sky_call', 'none', 'hit_freeze', { windupOpts: { intensity: 1.3 }, timeScale: 1.2 }),

  // Grass
  vinewhip: entry('claw_swipe', 'none', 'hit_flinch', { windupOpts: { hits: 2 }, timeScale: 1.25 }),
  lotuswhip: entry('claw_swipe', 'none', 'hit_bind', { windupOpts: { hits: 2 }, timeScale: 1.25 }),
  razorleaf: entry('lob_toss', 'none', 'hit_flinch', { timeScale: 1.25 }),
  petaldance: entry('sing_sway', 'dash_zigzag', 'hit_heavy', { timeScale: 1.3 }),
  solarbeam: entry('cannon_brace', 'none', 'hit_heavy', { windupOpts: { intensity: 1.35 }, timeScale: 1.2 }),
  absorb: entry('drain_siphon', 'none', 'hit_flinch', { timeScale: 1.1 }),
  megadrain: entry('drain_siphon', 'none', 'hit_flinch', { windupOpts: { intensity: 1.2 }, timeScale: 1.15 }),
  gigadrain: entry('drain_siphon', 'none', 'hit_flinch', { windupOpts: { intensity: 1.3 }, timeScale: 1.15 }),

  // Psychic / Ghost / Dragon / Beams
  confusion: entry('psychic_levitate', 'none', 'hit_psychic', { timeScale: 1.1 }),
  psybeam: entry('cannon_brace', 'none', 'hit_psychic', { timeScale: 1.15 }),
  psychic: entry('psychic_levitate', 'none', 'hit_psychic', { windupOpts: { intensity: 1.3 }, timeScale: 1.15 }),
  psywave: entry('psychic_levitate', 'none', 'hit_psychic', { timeScale: 1.15 }),
  dreameater: entry('drain_siphon', 'none', 'hit_psychic', { timeScale: 1.15 }),
  nightshade: entry('psychic_levitate', 'none', 'hit_psychic', { timeScale: 1.15 }),
  shadowball: entry('lob_toss', 'none', 'hit_psychic', { timeScale: 1.2 }),
  lick: entry('chomp_lunge', 'chomp', 'hit_flinch', { timeScale: 1.25 }),
  hyperbeam: entry('cannon_brace', 'none', 'hit_crush', { windupOpts: { intensity: 1.45 }, timeScale: 1.2 }),
  sonicboom: entry('cannon_brace', 'none', 'hit_flinch', { timeScale: 1.25 }),
  dragonrage: entry('cannon_brace', 'none', 'hit_heavy', { timeScale: 1.25 }),
  dragonbreath: entry('cannon_brace', 'none', 'hit_heavy', { timeScale: 1.2 }),
  dracopulse: entry('cannon_brace', 'none', 'hit_heavy', { windupOpts: { intensity: 1.25 }, timeScale: 1.2 }),
  outrage: entry('berserk_thrash', 'dash_zigzag', 'hit_heavy', { windupOpts: { intensity: 1.3 }, timeScale: 1.35 }),
  triattack: entry('cannon_brace', 'none', 'hit_heavy', { timeScale: 1.2 }),

  // Poison / Binding
  acid: entry('spit_lob', 'none', 'hit_flinch', { timeScale: 1.2 }),
  sludge: entry('spit_lob', 'none', 'hit_heavy', { timeScale: 1.15 }),
  sludgebomb: entry('spit_lob', 'none', 'hit_heavy', { windupOpts: { intensity: 1.2 }, timeScale: 1.2 }),
  smog: entry('spit_lob', 'none', 'hit_flinch', { timeScale: 1.1 }),
  leechlife: entry('drain_siphon', 'chomp', 'hit_flinch', { timeScale: 1.2 }),
  wrap: entry('claw_swipe', 'lunge', 'hit_bind', { windupOpts: { hits: 2 }, timeScale: 1.15 }),
  bind: entry('claw_swipe', 'lunge', 'hit_bind', { windupOpts: { hits: 2 }, timeScale: 1.15 }),
  constrict: entry('claw_swipe', 'lunge', 'hit_bind', { windupOpts: { hits: 2 }, timeScale: 1.15 }),

  // Status / Stat / Flair
  swordsdance: entry('spin_vortex', 'none', 'hit', { statusJuice: 'spin_vortex', clip: 'Idle', timeScale: 1.25 }),
  harden: entry('fortify_tuck', 'none', 'hit', { statusJuice: 'fortify_tuck', clip: 'Idle', timeScale: 1.1 }),
  withdraw: entry('shell_tuck', 'none', 'hit', { statusJuice: 'shell_tuck', clip: 'Idle', timeScale: 1.1 }),
  defensecurl: entry('shell_tuck', 'none', 'hit', { statusJuice: 'shell_tuck', clip: 'Idle', timeScale: 1.1 }),
  acidarmor: entry('acid_melt', 'none', 'hit', { statusJuice: 'acid_melt', clip: 'Idle', timeScale: 1.1 }),
  minimize: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true, shrink: true }, clip: 'Idle', timeScale: 1.15 }),
  barrier: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0 }),
  reflect: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0 }),
  lightscreen: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0 }),
  amnesia: entry('sing_sway', 'none', 'hit_daze', { statusJuice: 'sing_sway', clip: 'Idle', timeScale: 1.0 }),
  meditate: entry('psychic_levitate', 'none', 'hit', { statusJuice: 'psychic_levitate', clip: 'Idle', timeScale: 1.0 }),
  agility: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { juke: true }, clip: 'Walk', timeScale: 1.35 }),
  doubleteam: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { juke: true }, clip: 'Walk', timeScale: 1.4 }),
  growth: entry('growth_swell', 'none', 'hit', { statusJuice: 'growth_swell', clip: 'Idle', timeScale: 1.1 }),
  sharpen: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.15 }),
  focusenergy: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.15 }),
  recover: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.0 }),
  softboiled: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.0 }),
  rest: entry('sleep_rest', 'none', 'hit', { statusJuice: 'sleep_rest', clip: 'Idle', timeScale: 0.9 }),
  splash: entry('splash_flop', 'none', 'hit', { statusJuice: 'splash_flop', clip: 'Idle', timeScale: 1.2 }),
  growl: entry('roar_shout', 'none', 'hit_flinch', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.1 }),
  tailwhip: entry('tail_whip', 'none', 'hit_flinch', { statusJuice: 'tail_whip', clip: 'Idle', timeScale: 1.15 }),
  leer: entry('ear_glare', 'none', 'hit_flinch', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1 }),
  screech: entry('roar_shout', 'none', 'hit_flinch', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.25 }),
  sing: entry('sing_sway', 'none', 'hit_daze', { statusJuice: 'sing_sway', clip: 'Idle', timeScale: 1.0 }),
  lovelykiss: entry('sing_sway', 'none', 'hit_daze', { statusJuice: 'sing_sway', clip: 'Idle', timeScale: 1.1 }),
  supersonic: entry('roar_shout', 'none', 'hit_daze', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.2 }),
  glare: entry('ear_glare', 'none', 'hit_shock', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1 }),
  hypnosis: entry('ear_glare', 'none', 'hit_daze', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.05 }),
  confuseray: entry('ear_glare', 'none', 'hit_daze', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1 }),
  disable: entry('ear_glare', 'none', 'hit_psychic', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1 }),
  teleport: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', clip: 'Idle', timeScale: 1.2 }),
  transform: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true }, clip: 'Idle', timeScale: 1.1 }),
  conversion: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true }, clip: 'Idle', timeScale: 1.1 }),
  metronome: entry('metronome_wag', 'none', 'hit', { statusJuice: 'metronome_wag', clip: 'Idle', timeScale: 1.2 }),
  mimic: entry('metronome_wag', 'none', 'hit', { statusJuice: 'metronome_wag', clip: 'Idle', timeScale: 1.1 }),
  mirrormove: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.15 }),
  substitute: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.1 }),
  mist: entry('sky_call', 'none', 'hit_freeze', { statusJuice: 'sky_call', clip: 'Idle', timeScale: 1.0 }),
  haze: entry('sky_call', 'none', 'hit_freeze', { statusJuice: 'sky_call', clip: 'Idle', timeScale: 1.05 }),
  flash: entry('ear_glare', 'none', 'hit_flinch', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.15 }),
  roar: entry('roar_shout', 'none', 'hit_flinch', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.2 }),
  stringshot: entry('low_sweep', 'none', 'hit_bind', { statusJuice: 'low_sweep', clip: 'Idle', timeScale: 1.1 }),
  sandattack: entry('low_sweep', 'none', 'hit_flinch', { statusJuice: 'low_sweep', clip: 'Idle', timeScale: 1.15 }),
  smokescreen: entry('spit_lob', 'none', 'hit_flinch', { statusJuice: 'spit_lob', clip: 'Idle', timeScale: 1.15 }),
  leechseed: entry('spit_lob', 'none', 'hit_bind', { statusJuice: 'spit_lob', clip: 'Idle', timeScale: 1.1 }),
  poisonpowder: entry('spin_vortex', 'none', 'hit_flinch', { statusJuice: 'spin_vortex', clip: 'Idle', timeScale: 1.1 }),
  sleeppowder: entry('spin_vortex', 'none', 'hit_daze', { statusJuice: 'spin_vortex', clip: 'Idle', timeScale: 1.05 }),
  stunspore: entry('spin_vortex', 'none', 'hit_shock', { statusJuice: 'spin_vortex', clip: 'Idle', timeScale: 1.1 }),
  spore: entry('spin_vortex', 'none', 'hit_daze', { statusJuice: 'spin_vortex', clip: 'Idle', timeScale: 1.05 }),
  poisongas: entry('spit_lob', 'none', 'hit_flinch', { statusJuice: 'spit_lob', clip: 'Idle', timeScale: 1.05 }),
  toxic: entry('lob_toss', 'none', 'hit_flinch', { statusJuice: 'lob_toss', clip: 'Idle', timeScale: 1.1 }),
};

/**
 * Resolve bespoke body-motion choreography and hit reaction for any Gen 1 or custom move.
 */
export function getSkillChoreography(move) {
  const idKey = normalizeIdKey(move);
  const nameKey = normalizeSkillKey(move);
  const explicit = EXPLICIT_SKILLS[idKey] || EXPLICIT_SKILLS[nameKey];
  if (explicit) {
    return {
      windupJuice: explicit.windupJuice,
      windupOpts: { ...explicit.windupOpts },
      travelStyle: explicit.travelStyle,
      hitJuice: explicit.hitJuice,
      statusJuice: explicit.statusJuice,
      statusOpts: { ...explicit.statusOpts },
      clip: explicit.clip,
      timeScale: explicit.timeScale,
    };
  }

  const m = typeof move === 'object' && move ? move : {};
  const mType = String(m.type || m.vfx || 'Normal');
  const cat = String(m.category || (m.power ? 'physical' : 'status'));
  const power = Number(m.power) || 0;

  // Smart status fallback
  if (cat === 'status' || power <= 0) {
    if (m.selfHeal) {
      return entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.0 });
    }
    if (m.statBoost) {
      const hasDef = Boolean(m.statBoost.def || m.statBoost.spDef);
      return entry(
        hasDef ? 'spin_vortex' : 'power_up',
        'none',
        'hit',
        {
          statusJuice: hasDef ? 'spin_vortex' : 'power_up',
          statusOpts: hasDef ? { tuck: true } : {},
          clip: 'Idle',
          timeScale: 1.1,
        }
      );
    }
    if (m.targetStatDrop) {
      return entry('taunt_wiggle', 'none', 'hit_flinch', { statusJuice: 'taunt_wiggle', clip: 'Idle', timeScale: 1.1 });
    }
    if (m.statusEffect === 'paralyze') {
      return entry('beam_brace', 'none', 'hit_shock', { statusJuice: 'beam_brace', clip: 'Idle', timeScale: 1.1 });
    }
    if (m.statusEffect === 'sleep' || m.confuseChance) {
      return entry('psychic_levitate', 'none', 'hit_psychic', { statusJuice: 'psychic_levitate', clip: 'Idle', timeScale: 1.05 });
    }
    return entry('lob_toss', 'none', 'hit_flinch', { statusJuice: 'lob_toss', clip: 'Idle', timeScale: 1.1 });
  }

  // Smart attacking fallbacks
  if (m.drain) {
    return entry('drain_siphon', 'none', 'hit_flinch', { timeScale: 1.15 });
  }
  if (m.multiHit) {
    return entry('slash_combo', 'lunge', 'hit_flinch', { windupOpts: { hits: 3 }, timeScale: 1.35 });
  }

  if (cat === 'physical') {
    if (mType === 'Flying') {
      return entry('sky_call', 'sky_dive', 'hit_heavy', { timeScale: 1.25 });
    }
    if (mType === 'Ground' || mType === 'Rock') {
      return entry('seismic_quake', 'stomp_quake', 'hit_heavy', { timeScale: 1.2 });
    }
    if (power >= 95) {
      return entry('heavy_slam', 'leap_slam', 'hit_heavy', { timeScale: 1.2 });
    }
    return entry('dash_rush', 'lunge', 'hit', { timeScale: 1.2 });
  }

  if (mType === 'Electric') {
    return entry('beam_brace', 'none', 'hit_shock', { timeScale: 1.2 });
  }
  if (mType === 'Ice') {
    return entry('beam_brace', 'none', 'hit_freeze', { timeScale: 1.15 });
  }
  if (mType === 'Psychic' || mType === 'Ghost') {
    return entry('psychic_levitate', 'none', 'hit_psychic', { timeScale: 1.15 });
  }
  return entry('beam_brace', 'none', power >= 90 ? 'hit_heavy' : 'hit', { timeScale: 1.15 });
}

function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function nextFrame(cb) {
  if (typeof requestAnimationFrame === 'function') {
    return requestAnimationFrame(cb);
  }
  return setTimeout(() => cb(nowMs()), 16);
}

const TRAVEL_DURATIONS = {
  none: { forward: 0, return: 0 },
  lunge: { forward: 120, return: 135 },
  leap_slam: { forward: 210, return: 185 },
  dash_zigzag: { forward: 165, return: 130 },
  ram_drill: { forward: 160, return: 150 },
  spin_kick: { forward: 185, return: 160 },
  seismic_toss: { forward: 260, return: 190 },
  chomp: { forward: 135, return: 135 },
  burrow_pop: { forward: 240, return: 190 },
  sky_dive: { forward: 230, return: 180 },
  stomp_quake: { forward: 195, return: 165 },
  low_sweep_dash: { forward: 145, return: 135 },
  backflip_retreat: { forward: 125, return: 195 },
};

const TRAVEL_REACH = {
  lunge: 0.46,
  leap_slam: 0.56,
  dash_zigzag: 0.52,
  ram_drill: 0.54,
  spin_kick: 0.52,
  seismic_toss: 0.58,
  chomp: 0.55,
  burrow_pop: 0.58,
  sky_dive: 0.54,
  stomp_quake: 0.48,
  low_sweep_dash: 0.54,
  backflip_retreat: 0.50,
};

/**
 * Smoothly interpolate attacker (and defender for seismic_toss) world root trajectory.
 */
export function animateSkillTrajectory(
  atkModel,
  defModel,
  atkBasePos,
  defBasePos,
  travelStyle = 'lunge',
  phase = 'forward',
  animOff = false
) {
  if (!atkModel?.root || !atkBasePos || !defBasePos || travelStyle === 'none') {
    if (atkModel?.root && atkBasePos && phase === 'return') {
      atkModel.root.position.copy(atkBasePos);
    }
    if (defModel?.root && defBasePos && phase === 'return') {
      defModel.root.position.copy(defBasePos);
    }
    return Promise.resolve();
  }

  const styleCfg = TRAVEL_DURATIONS[travelStyle] || TRAVEL_DURATIONS.lunge;
  const durationMs = animOff ? 40 : (phase === 'forward' ? styleCfg.forward : styleCfg.return);
  const reach = TRAVEL_REACH[travelStyle] ?? 0.46;

  const atkBase = atkBasePos.clone();
  const defBase = defBasePos.clone();
  const forwardTarget = new THREE.Vector3().lerpVectors(atkBase, defBase, reach);
  const startPos = atkModel.root.position.clone();
  const endPos = phase === 'forward' ? forwardTarget : atkBase.clone();

  const dir = new THREE.Vector3().subVectors(defBase, atkBase);
  dir.y = 0;
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
  dir.normalize();
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);

  return new Promise((resolve) => {
    const startTime = nowMs();

    const step = (ts) => {
      if (!atkModel?.root) {
        resolve();
        return;
      }
      const elapsed = Math.max(0, (typeof ts === 'number' ? ts : nowMs()) - startTime);
      const t = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const easeOut = 1 - Math.pow(1 - t, 2);
      const easeInOut = t * t * (3 - 2 * t);

      if (travelStyle === 'lunge') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.18 : 0.08);
      } else if (travelStyle === 'leap_slam') {
        const u = phase === 'forward' ? easeInOut : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.78 : 0.24);
      } else if (travelStyle === 'dash_zigzag') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        const zig = phase === 'forward' ? Math.sin(t * Math.PI * 3) * 0.42 * Math.sin(t * Math.PI) : 0;
        atkModel.root.position.addScaledVector(perp, zig);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.12;
      } else if (travelStyle === 'ram_drill') {
        const u = phase === 'forward' ? t * t : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.06;
      } else if (travelStyle === 'spin_kick') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.addScaledVector(perp, Math.sin(t * Math.PI) * (phase === 'forward' ? 0.26 : -0.12));
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.48 : 0.16);
      } else if (travelStyle === 'chomp') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.24 : 0.10);
      } else if (travelStyle === 'burrow_pop') {
        if (phase === 'forward') {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          let dy = 0;
          if (t < 0.30) {
            dy = -0.65 * Math.sin((t / 0.30) * (Math.PI * 0.5));
          } else if (t < 0.72) {
            dy = -0.65;
          } else {
            const p = (t - 0.72) / 0.28;
            dy = -0.65 * (1 - p) + Math.sin(p * Math.PI) * 0.25;
          }
          atkModel.root.position.y = atkBase.y + dy;
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = atkBase.y - Math.sin(t * Math.PI) * 0.48;
        }
      } else if (travelStyle === 'sky_dive') {
        const u = phase === 'forward' ? easeInOut : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        const arc = phase === 'forward' ? 1.05 * Math.sin(Math.pow(t, 0.7) * Math.PI) : 0.42 * Math.sin(t * Math.PI);
        atkModel.root.position.y = atkBase.y + arc;
      } else if (travelStyle === 'stomp_quake') {
        const u = phase === 'forward' ? easeInOut : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        const hop = phase === 'forward' ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.62 : Math.sin(t * Math.PI) * 0.20;
        atkModel.root.position.y = atkBase.y + hop;
      } else if (travelStyle === 'low_sweep_dash') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.addScaledVector(perp, phase === 'forward' ? Math.sin(t * Math.PI) * 0.22 : 0);
        atkModel.root.position.y = atkBase.y - Math.sin(t * Math.PI) * (phase === 'forward' ? 0.06 : 0.0);
      } else if (travelStyle === 'backflip_retreat') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.16 : 0.56);
      } else if (travelStyle === 'seismic_toss') {
        if (phase === 'forward') {
          if (t < 0.36) {
            const p = t / 0.36;
            atkModel.root.position.lerpVectors(startPos, endPos, 1 - Math.pow(1 - p, 2));
            atkModel.root.position.y = atkBase.y + Math.sin(p * Math.PI) * 0.14;
          } else {
            const p = (t - 0.36) / 0.64;
            const lift = Math.sin(p * Math.PI) * 0.88;
            atkModel.root.position.copy(endPos);
            atkModel.root.position.y = atkBase.y + lift;
            if (defModel?.root) {
              defModel.root.position.copy(defBase);
              defModel.root.position.y = defBase.y + lift;
            }
          }
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.24;
          if (defModel?.root) {
            defModel.root.position.copy(defBase);
          }
        }
      }

      if (t < 1) {
        nextFrame(step);
      } else {
        if (phase === 'return') {
          atkModel.root.position.copy(atkBase);
          if (travelStyle === 'seismic_toss' && defModel?.root) {
            defModel.root.position.copy(defBase);
          }
        } else {
          atkModel.root.position.copy(endPos);
          if (travelStyle === 'seismic_toss' && defModel?.root) {
            defModel.root.position.copy(defBase);
          }
        }
        resolve();
      }
    };

    nextFrame(step);
  });
}
