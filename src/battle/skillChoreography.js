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

export const VALID_ANCHORS = new Set([
  'mouth',
  'cannon',
  'hand',
  'tail',
  'wing',
  'center',
  'ground',
]);

function entry(
  windupJuice,
  travelStyle = 'none',
  hitJuice = 'hit',
  {
    windupOpts = {},
    castJuice = null,
    castOpts = {},
    statusJuice = null,
    statusOpts = {},
    clip = 'Attack',
    timeScale = 1.15,
    anchor = 'mouth',
  } = {}
) {
  return {
    windupJuice,
    windupOpts,
    castJuice: castJuice || null,
    castOpts,
    travelStyle,
    hitJuice,
    statusJuice: statusJuice || windupJuice,
    statusOpts: Object.keys(statusOpts).length > 0 ? statusOpts : windupOpts,
    clip,
    timeScale,
    anchor: VALID_ANCHORS.has(anchor) ? anchor : 'mouth',
  };
}

// Explicit bespoke choreography profiles for all 176 Gen 1 / TM / custom skills
const EXPLICIT_SKILLS = {
  // Biting / Fangs
  bite: entry('head_snap', 'pounce_chomp', 'hit_bite_recoil', { castJuice: 'chomp_lunge', timeScale: 1.25, anchor: 'mouth' }),
  crunch: entry('head_snap', 'pounce_chomp', 'hit_bite_recoil', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'chomp_lunge',
    castOpts: { intensity: 1.25 },
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  hyperfang: entry('ram_charge', 'pounce_chomp', 'hit_bite_recoil', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'chomp_lunge',
    castOpts: { intensity: 1.3 },
    timeScale: 1.3,
    anchor: 'mouth',
  }),
  superfang: entry('head_snap', 'pounce_chomp', 'hit_pierce_jolt', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'chomp_lunge',
    castOpts: { intensity: 1.3 },
    timeScale: 1.25,
    anchor: 'mouth',
  }),
  lick: entry('taunt_pose', 'chomp', 'hit_flinch', { castJuice: 'chomp_lunge', timeScale: 1.25, anchor: 'mouth' }),

  // Clamping / Pincers
  vicegrip: entry('pincer_clamp', 'lunge', 'hit_bind', {
    windupOpts: { hits: 2 },
    castJuice: 'pincer_clamp',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  clamp: entry('shell_fortress', 'pounce_chomp', 'hit_bind', {
    castJuice: 'pincer_clamp',
    timeScale: 1.15,
    anchor: 'hand',
  }),
  guillotine: entry('pincer_clamp', 'leap_slam', 'hit_slash_reel', {
    windupOpts: { intensity: 1.3 },
    castJuice: 'chop_cleave',
    castOpts: { intensity: 1.35 },
    timeScale: 1.3,
    anchor: 'hand',
  }),
  crabhammer: entry('heavy_slam', 'leap_slam', 'hit_crush', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'chop_cleave',
    castOpts: { intensity: 1.3 },
    timeScale: 1.2,
    anchor: 'hand',
  }),

  // Punches & Chops & Slaps
  pound: entry('punch_flurry', 'lunge', 'hit', {
    windupOpts: { hits: 1 },
    castJuice: 'chop_cleave',
    timeScale: 1.15,
    anchor: 'hand',
  }),
  karatechop: entry('power_up', 'taunt_stride', 'hit_slash_reel', {
    castJuice: 'chop_cleave',
    timeScale: 1.25,
    anchor: 'hand',
  }),
  doubleslap: entry('taunt_pose', 'taunt_stride', 'hit_flinch', {
    castJuice: 'slap_combo',
    castOpts: { hits: 3 },
    timeScale: 1.35,
    anchor: 'hand',
  }),
  cometpunch: entry('dash_rush', 'lunge', 'hit_pierce_jolt', {
    castJuice: 'punch_flurry',
    castOpts: { hits: 4 },
    timeScale: 1.4,
    anchor: 'hand',
  }),
  megapunch: entry('fortify_tuck', 'uppercut_leap', 'hit_launch_up', {
    castJuice: 'uppercut_drive',
    castOpts: { intensity: 1.3 },
    timeScale: 1.2,
    anchor: 'hand',
  }),
  firepunch: entry('power_up', 'uppercut_leap', 'hit_burn_flail', {
    castJuice: 'uppercut_drive',
    castOpts: { intensity: 1.2 },
    timeScale: 1.25,
    anchor: 'hand',
  }),
  icepunch: entry('fortify_tuck', 'uppercut_leap', 'hit_freeze', {
    castJuice: 'uppercut_drive',
    castOpts: { intensity: 1.2 },
    timeScale: 1.25,
    anchor: 'hand',
  }),
  thunderpunch: entry('electric_surge', 'uppercut_leap', 'hit_shock', {
    castJuice: 'uppercut_drive',
    castOpts: { intensity: 1.2 },
    timeScale: 1.25,
    anchor: 'hand',
  }),
  dizzypunch: entry('taunt_pose', 'uppercut_leap', 'hit_confuse_spin', {
    castJuice: 'uppercut_drive',
    castOpts: { hits: 2 },
    timeScale: 1.25,
    anchor: 'hand',
  }),
  machpunch: entry('shadow_clone', 'uppercut_leap', 'hit_launch_up', {
    castJuice: 'uppercut_drive',
    castOpts: { intensity: 1.15 },
    timeScale: 1.45,
    anchor: 'hand',
  }),

  // Kicks
  doublekick: entry('dash_rush', 'lunge', 'hit_flinch', {
    castJuice: 'kick_strike',
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'hand',
  }),
  jumpkick: entry('sky_drop', 'spin_kick', 'hit_launch_up', {
    castJuice: 'kick_spin',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'hand',
  }),
  highjumpkick: entry('sky_drop', 'spin_kick', 'hit_launch_up', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'kick_spin',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'hand',
  }),
  hijumpkick: entry('sky_drop', 'spin_kick', 'hit_launch_up', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'kick_spin',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'hand',
  }),
  rollingkick: entry('spin_vortex', 'spin_kick', 'hit_heavy', {
    castJuice: 'kick_spin',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'hand',
  }),
  lowkick: entry('low_sweep', 'low_sweep_dash', 'hit_trip', {
    castJuice: 'low_sweep',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'ground',
  }),
  megakick: entry('power_up', 'spin_kick', 'hit_launch_up', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'kick_spin',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'hand',
  }),

  // Drills / Horns / Pecking
  hornattack: entry('head_snap', 'corkscrew_ram', 'hit_pierce_jolt', {
    castJuice: 'horn_skew',
    timeScale: 1.25,
    anchor: 'mouth',
  }),
  furyattack: entry('web_spit', 'lunge', 'hit_pierce_jolt', {
    castJuice: 'horn_skew',
    timeScale: 1.4,
    anchor: 'mouth',
  }),
  horndrill: entry('ram_charge', 'corkscrew_ram', 'hit_pierce_jolt', {
    windupOpts: { drill: true, intensity: 1.25 },
    castJuice: 'horn_skew',
    castOpts: { drill: true, intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'mouth',
  }),
  peck: entry('head_snap', 'lunge', 'hit_pierce_jolt', {
    castJuice: 'horn_skew',
    timeScale: 1.3,
    anchor: 'mouth',
  }),
  drillpeck: entry('dive_tuck', 'corkscrew_ram', 'hit_pierce_jolt', {
    castJuice: 'horn_skew',
    castOpts: { drill: true, intensity: 1.25 },
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'mouth',
  }),

  // Slashes / Claws / Blades
  scratch: entry('claw_swipe', 'lunge', 'hit_slash_reel', {
    windupOpts: { hits: 2 },
    castJuice: 'claw_swipe',
    castOpts: { hits: 2 },
    timeScale: 1.25,
    anchor: 'hand',
  }),
  cut: entry('claw_swipe', 'taunt_stride', 'hit_slash_reel', {
    windupOpts: { hits: 2 },
    castJuice: 'chop_cleave',
    timeScale: 1.3,
    anchor: 'hand',
  }),
  slash: entry('claw_swipe', 'taunt_stride', 'hit_slash_reel', {
    windupOpts: { hits: 2 },
    castJuice: 'claw_x_slash',
    castOpts: { intensity: 1.25 },
    timeScale: 1.3,
    anchor: 'hand',
  }),
  furyswipes: entry('claw_swipe', 'lunge', 'hit_slash_reel', {
    windupOpts: { hits: 4 },
    castJuice: 'claw_x_slash',
    castOpts: { hits: 4 },
    timeScale: 1.4,
    anchor: 'hand',
  }),

  // Heavy Physical / Slams / Charges / Throws
  tackle: entry('ram_charge', 'lunge', 'hit', { castJuice: 'ram_charge', timeScale: 1.15, anchor: 'center' }),
  quickattack: entry('shadow_clone', 'taunt_stride', 'hit_flinch', {
    castJuice: 'taunt_pose',
    clip: 'Idle',
    timeScale: 1.5,
    anchor: 'center',
  }),
  headbutt: entry('head_snap', 'ram_drill', 'hit_flinch', { castJuice: 'horn_skew', timeScale: 1.2, anchor: 'mouth' }),
  bodyslam: entry('sky_drop', 'leap_slam', 'hit_crush', {
    castJuice: 'heavy_slam',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  slam: entry('tail_whip', 'leap_slam', 'hit_heavy', { castJuice: 'heavy_slam', timeScale: 1.2, anchor: 'tail' }),
  stomp: entry('sky_drop', 'stomp_quake', 'hit_crush', {
    castJuice: 'seismic_quake',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'ground',
  }),
  takedown: entry('ram_charge', 'corkscrew_ram', 'hit_heavy', {
    castJuice: 'horn_skew',
    castOpts: { intensity: 1.2 },
    timeScale: 1.25,
    anchor: 'center',
  }),
  doubleedge: entry('ram_charge', 'corkscrew_ram', 'hit_crush', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'heavy_slam',
    castOpts: { intensity: 1.35 },
    timeScale: 1.3,
    anchor: 'center',
  }),
  thrash: entry('berserk_thrash', 'dash_zigzag', 'hit_heavy', {
    windupOpts: { intensity: 1.15 },
    castJuice: 'berserk_thrash',
    castOpts: { intensity: 1.25 },
    timeScale: 1.3,
    anchor: 'hand',
  }),
  rage: entry('dragon_roar', 'lunge', 'hit_heavy', { castJuice: 'berserk_thrash', timeScale: 1.25, anchor: 'mouth' }),
  struggle: entry('berserk_thrash', 'lunge', 'hit', { castJuice: 'berserk_thrash', timeScale: 1.2, anchor: 'hand' }),
  skullbash: entry('fortify_tuck', 'corkscrew_ram', 'hit_crush', {
    windupOpts: { tuck: true },
    castJuice: 'horn_skew',
    castOpts: { intensity: 1.3 },
    timeScale: 1.25,
    anchor: 'mouth',
  }),
  submission: entry('coil_constrict', 'seismic_toss', 'hit_launch_up', {
    castJuice: 'seismic_toss',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  seismictoss: entry('boulder_heave', 'seismic_toss', 'hit_launch_up', {
    castJuice: 'seismic_toss',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  counter: entry('mirror_guard', 'lunge', 'hit_heavy', {
    castJuice: 'uppercut_drive',
    timeScale: 1.25,
    anchor: 'hand',
  }),
  strength: entry('boulder_heave', 'leap_slam', 'hit_launch_up', {
    castJuice: 'heavy_slam',
    castOpts: { intensity: 1.25 },
    timeScale: 1.15,
    anchor: 'hand',
  }),
  bide: entry('shell_fortress', 'lunge', 'hit_heavy', {
    castJuice: 'heavy_slam',
    castOpts: { intensity: 1.25 },
    statusJuice: 'shell_fortress',
    clip: 'Idle',
    timeScale: 1.1,
    anchor: 'center',
  }),

  // Self-destruct / Explosion
  selfdestruct: entry('self_detonate', 'none', 'hit_launch_up', {
    windupOpts: { intensity: 1.35 },
    castJuice: 'self_detonate',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'center',
  }),
  explosion: entry('self_detonate', 'none', 'hit_launch_up', {
    windupOpts: { intensity: 1.5 },
    castJuice: 'self_detonate',
    castOpts: { intensity: 1.5 },
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'center',
  }),

  // Bones / Projectiles / Lobs
  boneclub: entry('arm_throw', 'lunge', 'hit_heavy', {
    castJuice: 'chop_cleave',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  bonemerang: entry('arm_throw', 'whip_lash', 'hit_pierce_jolt', {
    castJuice: 'bone_boomerang',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'hand',
  }),
  rockthrow: entry('boulder_heave', 'toss_heave', 'hit_heavy', {
    castJuice: 'boulder_heave',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'hand',
  }),
  rockslide: entry('seismic_quake', 'toss_heave', 'hit_crush', {
    castJuice: 'boulder_heave',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'ground',
  }),
  barrage: entry('lob_toss', 'toss_heave', 'hit_flinch', {
    castJuice: 'boulder_heave',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'hand',
  }),
  eggbomb: entry('arm_throw', 'toss_heave', 'hit_burn_flail', {
    castJuice: 'boulder_heave',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  payday: entry('taunt_pose', 'toss_heave', 'hit_flinch', {
    castJuice: 'bone_boomerang',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'hand',
  }),
  swift: entry('lob_toss', 'toss_heave', 'hit_pierce_jolt', {
    castJuice: 'bone_boomerang',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'hand',
  }),
  pinmissile: entry('web_spit', 'recoil_blast', 'hit_pierce_jolt', {
    castJuice: 'web_spit',
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'mouth',
  }),
  twineedle: entry('dash_rush', 'dash_zigzag', 'hit_pierce_jolt', {
    castJuice: 'claw_x_slash',
    timeScale: 1.4,
    anchor: 'hand',
  }),
  spikecannon: entry('fortify_tuck', 'recoil_blast', 'hit_pierce_jolt', {
    castJuice: 'web_spit',
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'cannon',
  }),
  poisonsting: entry('web_spit', 'none', 'hit_poison_hunch', {
    castJuice: 'horn_skew',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'mouth',
  }),

  // Ground / Quake / Burrow
  earthquake: entry('seismic_quake', 'stomp_quake', 'hit_launch_up', {
    windupOpts: { intensity: 1.35 },
    castJuice: 'seismic_quake',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'ground',
  }),
  fissure: entry('dig_drill', 'stomp_quake', 'hit_trip', {
    windupOpts: { intensity: 1.4 },
    castJuice: 'seismic_quake',
    castOpts: { intensity: 1.5 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'ground',
  }),
  dig: entry('dig_drill', 'burrow_pop', 'hit_launch_up', {
    castJuice: 'uppercut_drive',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'ground',
  }),

  // Flying / Wind
  gust: entry('wing_sweep', 'none', 'hit_gust_blown', {
    castJuice: 'wing_sweep',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'wing',
  }),
  whirlwind: entry('wing_sweep', 'none', 'hit_gust_blown', {
    castJuice: 'wing_sweep',
    statusJuice: 'wing_sweep',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'wing',
  }),
  razorwind: entry('wing_sweep', 'none', 'hit_gust_blown', {
    castJuice: 'claw_x_slash',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'wing',
  }),
  wingattack: entry('wing_sweep', 'sky_soar', 'hit_gust_blown', {
    castJuice: 'dive_tuck',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'wing',
  }),
  fly: entry('sky_drop', 'sky_soar', 'hit_heavy', {
    castJuice: 'dive_tuck',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'wing',
  }),
  skyattack: entry('sky_call', 'sky_soar', 'hit_launch_up', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'dive_tuck',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'wing',
  }),
  twister: entry('wing_sweep', 'orbit_dance', 'hit_gust_blown', {
    castJuice: 'spin_vortex',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'wing',
  }),

  // Fire
  ember: entry('spit_lob', 'none', 'hit_burn_flail', {
    castJuice: 'spit_lob',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  flamethrower: entry('cannon_brace', 'beam_step', 'hit_burn_flail', {
    castJuice: 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  }),
  fireblast: entry('cannon_brace', 'recoil_blast', 'hit_burn_flail', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'beam_recoil_blast',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  firespin: entry('spin_vortex', 'orbit_dance', 'hit_burn_flail', {
    castJuice: 'petal_pirouette',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),

  // Water
  watergun: entry('spit_lob', 'beam_step', 'hit_splash_stagger', {
    castJuice: 'bubble_puff',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  bubble: entry('bubble_puff', 'none', 'hit_splash_stagger', {
    castJuice: 'bubble_puff',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  }),
  bubblebeam: entry('bubble_puff', 'beam_step', 'hit_splash_stagger', {
    castJuice: 'bubble_puff',
    castOpts: { intensity: 1.2 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  hydropump: entry('cannon_brace', 'recoil_blast', 'hit_splash_stagger', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'beam_recoil_blast',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  surf: entry('sky_call', 'hover_cast', 'hit_splash_stagger', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'thunder_summon',
    castOpts: { intensity: 1.2 },
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'wing',
  }),
  waterfall: entry('ram_charge', 'leap_slam', 'hit_splash_stagger', {
    castJuice: 'dive_tuck',
    timeScale: 1.25,
    anchor: 'center',
  }),

  // Electric
  thundershock: entry('beam_brace', 'none', 'hit_shock', {
    castJuice: 'electric_surge',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'center',
  }),
  thunderbolt: entry('electric_surge', 'none', 'hit_shock', {
    windupOpts: { intensity: 1.15 },
    castJuice: 'electric_surge',
    castOpts: { intensity: 1.25 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  thunder: entry('sky_call', 'hover_cast', 'hit_shock', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'thunder_summon',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'wing',
  }),
  thunderwave: entry('electric_surge', 'none', 'hit_shock', {
    statusJuice: 'electric_surge',
    clip: 'Idle',
    timeScale: 1.1,
    anchor: 'center',
  }),
  voltsurge: entry('electric_surge', 'beam_step', 'hit_shock', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'beam_recoil_blast',
    castOpts: { intensity: 1.25 },
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'cannon',
  }),

  // Ice
  icebeam: entry('cannon_brace', 'beam_step', 'hit_freeze', {
    castJuice: 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'cannon',
  }),
  aurorabeam: entry('beam_brace', 'beam_step', 'hit_freeze', {
    castJuice: 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  }),
  blizzard: entry('sky_call', 'hover_cast', 'hit_freeze', {
    windupOpts: { intensity: 1.2 },
    castJuice: 'thunder_summon',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'wing',
  }),

  // Grass
  vinewhip: entry('whip_snap', 'whip_lash', 'hit_slash_reel', {
    windupOpts: { hits: 2 },
    castJuice: 'whip_snap',
    castOpts: { hits: 2 },
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'tail',
  }),
  lotuswhip: entry('whip_snap', 'whip_lash', 'hit_bind', {
    windupOpts: { hits: 2 },
    castJuice: 'whip_snap',
    castOpts: { hits: 2 },
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'tail',
  }),
  razorleaf: entry('lob_toss', 'whip_lash', 'hit_slash_reel', {
    castJuice: 'whip_snap',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'hand',
  }),
  petaldance: entry('sing_sway', 'orbit_dance', 'hit_confuse_spin', {
    castJuice: 'petal_pirouette',
    clip: 'Idle',
    timeScale: 1.3,
    anchor: 'center',
  }),
  solarbeam: entry('psychic_levitate', 'recoil_blast', 'hit_heavy', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'beam_recoil_blast',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  absorb: entry('drain_siphon', 'none', 'hit_drain_wilt', {
    castJuice: 'drain_siphon',
    clip: 'Idle',
    timeScale: 1.1,
    anchor: 'center',
  }),
  megadrain: entry('drain_siphon', 'none', 'hit_drain_wilt', {
    windupOpts: { intensity: 1.15 },
    castJuice: 'psychic_pulse',
    castOpts: { intensity: 1.2 },
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  gigadrain: entry('drain_siphon', 'none', 'hit_drain_wilt', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'psychic_pulse',
    castOpts: { intensity: 1.35 },
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),

  // Psychic / Ghost / Dragon / Beams
  confusion: entry('psychic_levitate', 'hover_cast', 'hit_psychic', {
    castJuice: 'psychic_pulse',
    clip: 'Idle',
    timeScale: 1.1,
    anchor: 'center',
  }),
  psybeam: entry('beam_brace', 'beam_step', 'hit_confuse_spin', {
    castJuice: 'psychic_pulse',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  }),
  psychic: entry('psychic_levitate', 'hover_cast', 'hit_psychic', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'psychic_pulse',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  psywave: entry('psychic_levitate', 'hover_cast', 'hit_psychic', {
    castJuice: 'psychic_pulse',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  dreameater: entry('dream_cower', 'hover_cast', 'hit_drain_wilt', {
    castJuice: 'shadow_loom',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  nightshade: entry('dream_cower', 'hover_cast', 'hit_cower_glare', {
    castJuice: 'shadow_loom',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'center',
  }),
  shadowball: entry('shadow_loom', 'toss_heave', 'hit_psychic', {
    castJuice: 'psychic_pulse',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'hand',
  }),
  hyperbeam: entry('cannon_brace', 'recoil_blast', 'hit_crush', {
    windupOpts: { intensity: 1.3 },
    castJuice: 'beam_recoil_blast',
    castOpts: { intensity: 1.45 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'cannon',
  }),
  sonicboom: entry('wing_sweep', 'recoil_blast', 'hit_gust_blown', {
    castJuice: 'beam_recoil_blast',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'mouth',
  }),
  dragonrage: entry('dragon_roar', 'recoil_blast', 'hit_burn_flail', {
    castJuice: 'beam_recoil_blast',
    clip: 'Idle',
    timeScale: 1.25,
    anchor: 'mouth',
  }),
  dragonbreath: entry('dragon_roar', 'beam_step', 'hit_burn_flail', {
    castJuice: 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  dracopulse: entry('dragon_roar', 'beam_step', 'hit_heavy', {
    windupOpts: { intensity: 1.15 },
    castJuice: 'breath_sweep',
    castOpts: { intensity: 1.25 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  outrage: entry('dragon_roar', 'orbit_dance', 'hit_heavy', {
    windupOpts: { intensity: 1.25 },
    castJuice: 'berserk_thrash',
    castOpts: { intensity: 1.3 },
    clip: 'Idle',
    timeScale: 1.35,
    anchor: 'mouth',
  }),
  triattack: entry('beam_brace', 'recoil_blast', 'hit_shock', {
    castJuice: 'beam_recoil_blast',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),

  // Poison / Binding
  acid: entry('spit_lob', 'none', 'hit_poison_hunch', {
    castJuice: 'sludge_heave',
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  sludge: entry('sludge_heave', 'none', 'hit_poison_hunch', {
    castJuice: 'sludge_heave',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  }),
  sludgebomb: entry('sludge_heave', 'toss_heave', 'hit_poison_hunch', {
    castJuice: 'boulder_heave',
    castOpts: { intensity: 1.2 },
    clip: 'Idle',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  smog: entry('sludge_heave', 'none', 'hit_poison_hunch', {
    castJuice: 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.1,
    anchor: 'mouth',
  }),
  leechlife: entry('drain_siphon', 'chomp', 'hit_drain_wilt', {
    castJuice: 'chomp_lunge',
    timeScale: 1.2,
    anchor: 'mouth',
  }),
  wrap: entry('coil_constrict', 'lunge', 'hit_bind', {
    castJuice: 'coil_constrict',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'tail',
  }),
  bind: entry('coil_constrict', 'lunge', 'hit_bind', {
    castJuice: 'coil_constrict',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'tail',
  }),
  constrict: entry('coil_constrict', 'lunge', 'hit_bind', {
    castJuice: 'coil_constrict',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'tail',
  }),

  // Status / Stat / Flair
  swordsdance: entry('spin_vortex', 'none', 'hit', { statusJuice: 'petal_pirouette', clip: 'Idle', timeScale: 1.25, anchor: 'center' }),
  harden: entry('shell_fortress', 'none', 'hit', { statusJuice: 'shell_fortress', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  withdraw: entry('shell_tuck', 'none', 'hit', { statusJuice: 'shell_fortress', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  defensecurl: entry('shell_tuck', 'none', 'hit', { statusJuice: 'shell_tuck', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  acidarmor: entry('acid_melt', 'none', 'hit', { statusJuice: 'acid_melt', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  minimize: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true, shrink: true }, clip: 'Idle', timeScale: 1.15, anchor: 'center' }),
  barrier: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  reflect: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  lightscreen: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  amnesia: entry('sing_sway', 'none', 'hit_confuse_spin', { statusJuice: 'sing_sway', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  meditate: entry('psychic_levitate', 'none', 'hit', { statusJuice: 'psychic_levitate', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  agility: entry('shadow_clone', 'none', 'hit', { statusJuice: 'shadow_clone', clip: 'Idle', timeScale: 1.35, anchor: 'center' }),
  doubleteam: entry('shadow_clone', 'none', 'hit', { statusJuice: 'shadow_clone', clip: 'Idle', timeScale: 1.4, anchor: 'center' }),
  growth: entry('growth_swell', 'none', 'hit', { statusJuice: 'growth_swell', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  sharpen: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.15, anchor: 'center' }),
  focusenergy: entry('power_up', 'none', 'hit', { statusJuice: 'power_up', clip: 'Idle', timeScale: 1.15, anchor: 'center' }),
  recover: entry('heal_bloom', 'none', 'hit', { statusJuice: 'heal_bloom', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  softboiled: entry('heal_bloom', 'none', 'hit', { statusJuice: 'heal_bloom', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  rest: entry('sleep_rest', 'none', 'hit', { statusJuice: 'sleep_rest', clip: 'Idle', timeScale: 0.9, anchor: 'center' }),
  splash: entry('splash_flop', 'none', 'hit', { statusJuice: 'splash_flop', clip: 'Idle', timeScale: 1.2, anchor: 'ground' }),
  growl: entry('roar_shout', 'none', 'hit_cower_glare', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
  tailwhip: entry('taunt_pose', 'none', 'hit_cower_glare', { statusJuice: 'tail_whip', clip: 'Idle', timeScale: 1.15, anchor: 'tail' }),
  leer: entry('ear_glare', 'none', 'hit_cower_glare', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
  screech: entry('dragon_roar', 'none', 'hit_cower_glare', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.25, anchor: 'mouth' }),
  sing: entry('sing_sway', 'none', 'hit_sleep_nod', { statusJuice: 'sing_sway', clip: 'Idle', timeScale: 1.0, anchor: 'mouth' }),
  lovelykiss: entry('kiss_blow', 'none', 'hit_sleep_nod', { statusJuice: 'kiss_blow', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
  supersonic: entry('roar_shout', 'none', 'hit_confuse_spin', { statusJuice: 'roar_shout', clip: 'Idle', timeScale: 1.2, anchor: 'mouth' }),
  glare: entry('ear_glare', 'none', 'hit_cower_glare', { statusJuice: 'ear_glare', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
  hypnosis: entry('dream_cower', 'none', 'hit_sleep_nod', { statusJuice: 'dream_cower', clip: 'Idle', timeScale: 1.05, anchor: 'center' }),
  confuseray: entry('psychic_pulse', 'none', 'hit_confuse_spin', { statusJuice: 'psychic_pulse', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  disable: entry('shadow_loom', 'none', 'hit_cower_glare', { statusJuice: 'shadow_loom', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  teleport: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', clip: 'Idle', timeScale: 1.2, anchor: 'center' }),
  transform: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true }, clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  conversion: entry('warp_stretch', 'none', 'hit', { statusJuice: 'warp_stretch', statusOpts: { morph: true }, clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  metronome: entry('metronome_wag', 'none', 'hit', { statusJuice: 'metronome_wag', clip: 'Idle', timeScale: 1.2, anchor: 'hand' }),
  mimic: entry('taunt_pose', 'none', 'hit', { statusJuice: 'taunt_pose', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  mirrormove: entry('mirror_guard', 'none', 'hit', { statusJuice: 'mirror_guard', clip: 'Idle', timeScale: 1.15, anchor: 'center' }),
  substitute: entry('heal_bloom', 'none', 'hit', { statusJuice: 'heal_bloom', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  mist: entry('sky_call', 'none', 'hit_freeze', { statusJuice: 'sky_call', clip: 'Idle', timeScale: 1.0, anchor: 'center' }),
  haze: entry('sky_call', 'none', 'hit_gust_blown', { statusJuice: 'sky_call', clip: 'Idle', timeScale: 1.05, anchor: 'center' }),
  flash: entry('electric_surge', 'none', 'hit_cower_glare', { statusJuice: 'electric_surge', clip: 'Idle', timeScale: 1.15, anchor: 'center' }),
  roar: entry('dragon_roar', 'none', 'hit_cower_glare', { statusJuice: 'dragon_roar', clip: 'Idle', timeScale: 1.2, anchor: 'mouth' }),
  stringshot: entry('web_spit', 'none', 'hit_bind', { statusJuice: 'web_spit', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
  sandattack: entry('low_sweep', 'none', 'hit_cower_glare', { statusJuice: 'low_sweep', clip: 'Idle', timeScale: 1.15, anchor: 'ground' }),
  smokescreen: entry('sludge_heave', 'none', 'hit_cower_glare', { statusJuice: 'sludge_heave', clip: 'Idle', timeScale: 1.15, anchor: 'mouth' }),
  leechseed: entry('web_spit', 'none', 'hit_drain_wilt', { statusJuice: 'web_spit', clip: 'Idle', timeScale: 1.1, anchor: 'hand' }),
  poisonpowder: entry('spore_shake', 'none', 'hit_poison_hunch', { statusJuice: 'spore_shake', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  sleeppowder: entry('spore_shake', 'none', 'hit_sleep_nod', { statusJuice: 'spore_shake', clip: 'Idle', timeScale: 1.05, anchor: 'center' }),
  stunspore: entry('spore_shake', 'none', 'hit_shock', { statusJuice: 'spore_shake', clip: 'Idle', timeScale: 1.1, anchor: 'center' }),
  spore: entry('spore_shake', 'none', 'hit_sleep_nod', { statusJuice: 'spore_shake', clip: 'Idle', timeScale: 1.05, anchor: 'center' }),
  poisongas: entry('sludge_heave', 'none', 'hit_poison_hunch', { statusJuice: 'sludge_heave', clip: 'Idle', timeScale: 1.05, anchor: 'mouth' }),
  toxic: entry('sludge_heave', 'none', 'hit_poison_hunch', { statusJuice: 'sludge_heave', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' }),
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
      castJuice: explicit.castJuice || null,
      castOpts: { ...(explicit.castOpts || {}) },
      travelStyle: explicit.travelStyle,
      hitJuice: explicit.hitJuice,
      statusJuice: explicit.statusJuice,
      statusOpts: { ...explicit.statusOpts },
      clip: explicit.clip,
      timeScale: explicit.timeScale,
      anchor: explicit.anchor || 'mouth',
    };
  }

  const m = typeof move === 'object' && move ? move : {};
  const mType = String(m.type || m.vfx || 'Normal');
  const cat = String(m.category || (m.power ? 'physical' : 'status'));
  const power = Number(m.power) || 0;

  // Smart status fallback
  if (cat === 'status' || power <= 0) {
    if (m.selfHeal) {
      return entry('heal_bloom', 'none', 'hit', { statusJuice: 'heal_bloom', clip: 'Idle', timeScale: 1.0, anchor: 'center' });
    }
    if (m.statBoost) {
      const hasDef = Boolean(m.statBoost.def || m.statBoost.spDef);
      return entry(
        hasDef ? 'shell_fortress' : 'power_up',
        'none',
        'hit',
        {
          statusJuice: hasDef ? 'shell_fortress' : 'power_up',
          statusOpts: hasDef ? { tuck: true } : {},
          clip: 'Idle',
          timeScale: 1.1,
          anchor: 'center',
        }
      );
    }
    if (m.targetStatDrop) {
      return entry('taunt_pose', 'none', 'hit_cower_glare', { statusJuice: 'taunt_pose', clip: 'Idle', timeScale: 1.1, anchor: 'mouth' });
    }
    if (m.statusEffect === 'paralyze') {
      return entry('electric_surge', 'none', 'hit_shock', { statusJuice: 'electric_surge', clip: 'Idle', timeScale: 1.1, anchor: 'center' });
    }
    if (m.statusEffect === 'sleep' || m.confuseChance) {
      return entry('psychic_levitate', 'none', 'hit_confuse_spin', { statusJuice: 'psychic_pulse', clip: 'Idle', timeScale: 1.05, anchor: 'center' });
    }
    return entry('lob_toss', 'none', 'hit_flinch', { statusJuice: 'lob_toss', clip: 'Idle', timeScale: 1.1, anchor: 'center' });
  }

  // Smart attacking fallbacks
  if (m.drain) {
    return entry('drain_siphon', 'none', 'hit_drain_wilt', { castJuice: 'drain_siphon', clip: 'Idle', timeScale: 1.15, anchor: 'center' });
  }
  if (m.multiHit) {
    return entry('slash_combo', 'lunge', 'hit_slash_reel', {
      windupOpts: { hits: 3 },
      castJuice: 'claw_x_slash',
      castOpts: { hits: 3 },
      timeScale: 1.35,
      anchor: 'hand',
    });
  }

  if (cat === 'physical') {
    if (mType === 'Flying') {
      return entry('sky_call', 'sky_soar', 'hit_gust_blown', { castJuice: 'dive_tuck', clip: 'Idle', timeScale: 1.25, anchor: 'wing' });
    }
    if (mType === 'Ground' || mType === 'Rock') {
      return entry('seismic_quake', 'stomp_quake', 'hit_heavy', { castJuice: 'boulder_heave', clip: 'Idle', timeScale: 1.2, anchor: 'ground' });
    }
    if (/tail/i.test(nameKey) || /tail/i.test(idKey)) {
      return entry('tail_whip', 'lunge', 'hit_heavy', { castJuice: 'heavy_slam', timeScale: 1.2, anchor: 'tail' });
    }
    if (power >= 95) {
      return entry('heavy_slam', 'leap_slam', 'hit_crush', { castJuice: 'heavy_slam', timeScale: 1.2, anchor: 'hand' });
    }
    return entry('dash_rush', 'lunge', 'hit', { castJuice: 'attack', timeScale: 1.2, anchor: 'hand' });
  }

  if (mType === 'Electric') {
    return entry('electric_surge', 'none', 'hit_shock', { castJuice: 'electric_surge', clip: 'Idle', timeScale: 1.2, anchor: 'cannon' });
  }
  if (mType === 'Ice') {
    return entry('beam_brace', 'beam_step', 'hit_freeze', { castJuice: 'breath_sweep', clip: 'Idle', timeScale: 1.15, anchor: 'cannon' });
  }
  if (mType === 'Psychic' || mType === 'Ghost') {
    return entry('psychic_levitate', 'hover_cast', 'hit_psychic', { castJuice: 'psychic_pulse', clip: 'Idle', timeScale: 1.15, anchor: 'center' });
  }
  return entry('beam_brace', power >= 90 ? 'recoil_blast' : 'beam_step', power >= 90 ? 'hit_heavy' : 'hit', {
    castJuice: power >= 90 ? 'beam_recoil_blast' : 'breath_sweep',
    clip: 'Idle',
    timeScale: 1.15,
    anchor: 'mouth',
  });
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
  recoil_blast: { forward: 185, return: 175 },
  beam_step: { forward: 170, return: 160 },
  hover_cast: { forward: 230, return: 190 },
  sky_soar: { forward: 240, return: 195 },
  orbit_dance: { forward: 260, return: 175 },
  whip_lash: { forward: 155, return: 145 },
  uppercut_leap: { forward: 205, return: 175 },
  pounce_chomp: { forward: 175, return: 155 },
  corkscrew_ram: { forward: 180, return: 155 },
  toss_heave: { forward: 195, return: 150 },
  taunt_stride: { forward: 185, return: 165 },
};

const TRAVEL_REACH = {
  lunge: 0.54,
  leap_slam: 0.60,
  dash_zigzag: 0.54,
  ram_drill: 0.56,
  spin_kick: 0.58,
  seismic_toss: 0.60,
  chomp: 0.58,
  burrow_pop: 0.58,
  sky_dive: 0.56,
  stomp_quake: 0.52,
  low_sweep_dash: 0.58,
  backflip_retreat: 0.50,
  recoil_blast: -0.14,
  beam_step: 0.14,
  hover_cast: 0,
  sky_soar: 0.52,
  orbit_dance: 0.24,
  whip_lash: 0.36,
  uppercut_leap: 0.60,
  pounce_chomp: 0.62,
  corkscrew_ram: 0.60,
  toss_heave: 0.20,
  taunt_stride: 0.24,
};

function restoreRootRotation(root, baseRot, clearStored = false) {
  if (!root?.rotation) return;
  if (root._choreoBaseRot) {
    root.rotation.copy(root._choreoBaseRot);
    if (clearStored) delete root._choreoBaseRot;
  } else if (baseRot) {
    root.rotation.copy(baseRot);
    root.rotation.x = 0;
    root.rotation.z = 0;
  } else {
    root.rotation.x = 0;
    root.rotation.z = 0;
  }
}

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
      restoreRootRotation(atkModel.root, null, true);
    }
    if (defModel?.root && defBasePos && phase === 'return') {
      defModel.root.position.copy(defBasePos);
      restoreRootRotation(defModel.root, null, true);
    }
    return Promise.resolve();
  }

  const styleCfg = TRAVEL_DURATIONS[travelStyle] || TRAVEL_DURATIONS.lunge;
  const durationMs = animOff ? 40 : (phase === 'forward' ? styleCfg.forward : styleCfg.return);
  const reach = TRAVEL_REACH[travelStyle] ?? 0.46;

  const atkBase = atkBasePos.clone();
  const defBase = defBasePos.clone();
  const forwardTarget = new THREE.Vector3().lerpVectors(atkBase, defBase, reach);
  if (travelStyle === 'hover_cast') {
    forwardTarget.y = atkBase.y + 0.34;
  }
  const startPos = atkModel.root.position.clone();
  const endPos = phase === 'forward' ? forwardTarget : atkBase.clone();

  if (atkModel.root.rotation) {
    if (phase === 'forward') {
      atkModel.root._choreoBaseRot = atkModel.root.rotation.clone();
      atkModel.root._choreoBaseRot.x = 0;
      atkModel.root._choreoBaseRot.z = 0;
    } else if (!atkModel.root._choreoBaseRot) {
      atkModel.root._choreoBaseRot = atkModel.root.rotation.clone();
      atkModel.root._choreoBaseRot.x = 0;
      atkModel.root._choreoBaseRot.z = 0;
    }
  }
  const baseRot = atkModel.root._choreoBaseRot
    ? atkModel.root._choreoBaseRot.clone()
    : (atkModel.root.rotation ? atkModel.root.rotation.clone() : new THREE.Euler());
  const startRot = atkModel.root.rotation ? atkModel.root.rotation.clone() : baseRot.clone();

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
      } else if (travelStyle === 'recoil_blast') {
        if (phase === 'forward') {
          const kick = 1 - Math.pow(1 - t, 3);
          atkModel.root.position.lerpVectors(startPos, endPos, kick);
          atkModel.root.position.y = atkBase.y - Math.sin(t * Math.PI) * 0.08;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.x = baseRot.x - Math.sin(t * Math.PI) * 0.10;
          }
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.03;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.x = THREE.MathUtils.lerp(startRot.x, baseRot.x, easeInOut);
          }
        }
      } else if (travelStyle === 'beam_step') {
        if (phase === 'forward') {
          const plantT = Math.min(1, t / 0.45);
          const plantEase = 1 - Math.pow(1 - plantT, 2);
          atkModel.root.position.lerpVectors(startPos, endPos, plantEase);
          atkModel.root.position.y = atkBase.y + Math.sin(plantT * Math.PI) * 0.06;
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.05;
        }
      } else if (travelStyle === 'hover_cast') {
        if (phase === 'forward') {
          atkModel.root.position.copy(atkBase);
          atkModel.root.position.y = atkBase.y + easeOut * 0.34 + Math.sin(t * Math.PI * 2) * 0.035 * Math.sin(t * Math.PI);
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = baseRot.z + Math.sin(t * Math.PI * 2) * 0.04 * Math.sin(t * Math.PI);
          }
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = THREE.MathUtils.lerp(startPos.y, atkBase.y, easeInOut);
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = THREE.MathUtils.lerp(startRot.z, baseRot.z, easeInOut);
          }
        }
      } else if (travelStyle === 'sky_soar') {
        const u = phase === 'forward' ? easeInOut : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.addScaledVector(
          perp,
          Math.sin(t * Math.PI) * (phase === 'forward' ? 0.34 : -0.16)
        );
        atkModel.root.position.y =
          phase === 'forward'
            ? atkBase.y + Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.92
            : atkBase.y + Math.sin(t * Math.PI) * 0.38;
        if (atkModel.root.rotation) {
          atkModel.root.rotation.z =
            phase === 'forward'
              ? baseRot.z - Math.sin(t * Math.PI) * 0.28
              : THREE.MathUtils.lerp(startRot.z, baseRot.z, easeOut) + Math.sin(t * Math.PI) * 0.12;
        }
      } else if (travelStyle === 'orbit_dance') {
        const u = easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        if (phase === 'forward') {
          const ang = t * Math.PI * 2;
          const env = Math.sin(t * Math.PI);
          atkModel.root.position.addScaledVector(perp, Math.sin(ang) * 0.42 * env);
          atkModel.root.position.addScaledVector(dir, (1 - Math.cos(ang)) * 0.20 * env);
          atkModel.root.position.y = atkBase.y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.22;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = baseRot.z + Math.sin(ang) * 0.14 * env;
          }
        } else {
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.14;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = THREE.MathUtils.lerp(startRot.z, baseRot.z, easeInOut);
          }
        }
      } else if (travelStyle === 'whip_lash') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        if (phase === 'forward') {
          const snap = Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI);
          atkModel.root.position.addScaledVector(perp, snap * 0.32);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.10;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.y = baseRot.y + snap * 0.22;
          }
        } else {
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.06;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.y = THREE.MathUtils.lerp(startRot.y, baseRot.y, easeInOut);
          }
        }
      } else if (travelStyle === 'uppercut_leap') {
        if (phase === 'forward') {
          if (t < 0.28) {
            const p = t / 0.28;
            atkModel.root.position.lerpVectors(startPos, endPos, 0.30 * p);
            atkModel.root.position.y = atkBase.y - Math.sin(p * Math.PI) * 0.14;
            if (atkModel.root.rotation) {
              atkModel.root.rotation.x = baseRot.x + Math.sin(p * Math.PI) * 0.10;
            }
          } else {
            const p = (t - 0.28) / 0.72;
            const rise = 1 - Math.pow(1 - p, 2);
            atkModel.root.position.lerpVectors(startPos, endPos, 0.30 + 0.70 * rise);
            atkModel.root.position.y = atkBase.y + Math.sin(p * Math.PI) * 0.58;
            if (atkModel.root.rotation) {
              atkModel.root.rotation.x = baseRot.x - Math.sin(p * Math.PI) * 0.16;
            }
          }
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeOut);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.18;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.x = THREE.MathUtils.lerp(startRot.x, baseRot.x, easeOut);
          }
        }
      } else if (travelStyle === 'pounce_chomp') {
        const u = phase === 'forward' ? easeOut : easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y =
          phase === 'forward'
            ? atkBase.y + Math.sin(Math.pow(t, 0.8) * Math.PI) * 0.64
            : atkBase.y + Math.sin(t * Math.PI) * 0.22;
        if (atkModel.root.rotation) {
          atkModel.root.rotation.x =
            phase === 'forward'
              ? baseRot.x + Math.sin(t * Math.PI * 2) * 0.12
              : THREE.MathUtils.lerp(startRot.x, baseRot.x, easeInOut);
        }
      } else if (travelStyle === 'corkscrew_ram') {
        const u = phase === 'forward' ? t * t : easeOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * (phase === 'forward' ? 0.10 : 0.08);
        if (atkModel.root.rotation) {
          if (phase === 'forward') {
            atkModel.root.rotation.z = baseRot.z + t * Math.PI * 4;
            atkModel.root.rotation.x = baseRot.x + Math.sin(t * Math.PI) * 0.14;
          } else {
            atkModel.root.rotation.z = THREE.MathUtils.lerp(startRot.z, baseRot.z, easeOut);
            atkModel.root.rotation.x = THREE.MathUtils.lerp(startRot.x, baseRot.x, easeOut);
          }
        }
      } else if (travelStyle === 'toss_heave') {
        if (phase === 'forward') {
          const backPos = new THREE.Vector3().lerpVectors(atkBase, defBase, -0.12);
          if (t < 0.36) {
            const p = t / 0.36;
            atkModel.root.position.lerpVectors(startPos, backPos, Math.sin(p * Math.PI * 0.5));
            atkModel.root.position.y = atkBase.y - Math.sin(p * Math.PI) * 0.06;
            if (atkModel.root.rotation) {
              atkModel.root.rotation.y = baseRot.y - Math.sin(p * Math.PI * 0.5) * 0.16;
            }
          } else {
            const p = (t - 0.36) / 0.64;
            const heave = 1 - Math.pow(1 - p, 2);
            atkModel.root.position.lerpVectors(backPos, endPos, heave);
            atkModel.root.position.y = atkBase.y + Math.sin(p * Math.PI) * 0.12;
            if (atkModel.root.rotation) {
              atkModel.root.rotation.y = baseRot.y + (-0.16 + 0.30 * heave) * (1 - p);
            }
          }
        } else {
          atkModel.root.position.lerpVectors(startPos, endPos, easeInOut);
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.06;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.y = THREE.MathUtils.lerp(startRot.y, baseRot.y, easeInOut);
          }
        }
      } else if (travelStyle === 'taunt_stride') {
        const u = easeInOut;
        atkModel.root.position.lerpVectors(startPos, endPos, u);
        if (phase === 'forward') {
          const env = Math.sin(t * Math.PI);
          const sway = Math.sin(t * Math.PI * 3) * env;
          atkModel.root.position.addScaledVector(perp, sway * 0.14);
          atkModel.root.position.y = atkBase.y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.08;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = baseRot.z + sway * 0.12;
          }
        } else {
          atkModel.root.position.y = atkBase.y + Math.sin(t * Math.PI) * 0.06;
          if (atkModel.root.rotation) {
            atkModel.root.rotation.z = THREE.MathUtils.lerp(startRot.z, baseRot.z, easeInOut);
          }
        }
      }

      if (t < 1) {
        nextFrame(step);
      } else {
        if (phase === 'return') {
          atkModel.root.position.copy(atkBase);
          restoreRootRotation(atkModel.root, baseRot, true);
          if (travelStyle === 'seismic_toss' && defModel?.root) {
            defModel.root.position.copy(defBase);
            restoreRootRotation(defModel.root, null, true);
          }
        } else {
          atkModel.root.position.copy(endPos);
          restoreRootRotation(atkModel.root, baseRot, false);
          if (travelStyle === 'seismic_toss' && defModel?.root) {
            defModel.root.position.copy(defBase);
            restoreRootRotation(defModel.root, null, false);
          }
        }
        resolve();
      }
    };

    nextFrame(step);
  });
}
