/**
 * Asset loader: juice kinds (durations) and the per-kind whole-body motion applied by a model
 * instance's update(). Split out of ../assetLoader.js; behaviour unchanged.
 */
import { phaseHold } from './poseMath.js';

export const JUICE_DURATIONS = {
  attack: 0.52,
  hit: 0.46,
  victory: 0.85,
  sendout: 0.38,
  beam_brace: 0.62,
  cannon_brace: 0.64,
  sky_call: 0.65,
  dash_rush: 0.48,
  heavy_slam: 0.58,
  seismic_quake: 0.64,
  ram_charge: 0.56,
  slash_combo: 0.56,
  claw_swipe: 0.56,
  punch_flurry: 0.58,
  kick_spin: 0.54,
  kick_strike: 0.52,
  chomp_lunge: 0.48,
  head_snap: 0.50,
  tail_whip: 0.56,
  wing_sweep: 0.60,
  metronome_wag: 0.72,
  sleep_rest: 0.72,
  fortify_tuck: 0.60,
  roar_shout: 0.58,
  spin_vortex: 0.62,
  lob_toss: 0.50,
  psychic_levitate: 0.66,
  self_detonate: 0.60,
  power_up: 0.56,
  splash_flop: 0.64,
  taunt_wiggle: 0.54,
  drain_siphon: 0.62,
  seismic_toss: 0.68,
  growth_swell: 0.62,
  acid_melt: 0.68,
  shell_tuck: 0.62,
  mirror_guard: 0.60,
  low_sweep: 0.54,
  sky_drop: 0.64,
  spit_lob: 0.54,
  arm_throw: 0.56,
  ear_glare: 0.58,
  sing_sway: 0.68,
  berserk_thrash: 0.64,
  warp_stretch: 0.56,
  dream_cower: 0.66,
  web_spit: 0.60,
  kiss_blow: 0.62,
  shadow_clone: 0.56,
  dig_drill: 0.64,
  beam_recoil_blast: 0.66,
  breath_sweep: 0.64,
  electric_surge: 0.58,
  thunder_summon: 0.66,
  whip_snap: 0.54,
  coil_constrict: 0.64,
  pincer_clamp: 0.56,
  uppercut_drive: 0.58,
  chop_cleave: 0.54,
  slap_combo: 0.56,
  horn_skew: 0.54,
  dive_tuck: 0.58,
  boulder_heave: 0.64,
  bone_boomerang: 0.58,
  claw_x_slash: 0.56,
  bubble_puff: 0.58,
  sludge_heave: 0.60,
  spore_shake: 0.62,
  petal_pirouette: 0.66,
  psychic_pulse: 0.62,
  shadow_loom: 0.66,
  dragon_roar: 0.64,
  shell_fortress: 0.62,
  heal_bloom: 0.66,
  taunt_pose: 0.58,
  hit_heavy: 0.54,
  hit_shock: 0.48,
  hit_psychic: 0.54,
  hit_freeze: 0.52,
  hit_flinch: 0.40,
  hit_trip: 0.56,
  hit_daze: 0.64,
  hit_crush: 0.56,
  hit_bind: 0.58,
  hit_burn_flail: 0.56,
  hit_splash_stagger: 0.54,
  hit_gust_blown: 0.56,
  hit_poison_hunch: 0.58,
  hit_sleep_nod: 0.68,
  hit_drain_wilt: 0.62,
  hit_slash_reel: 0.48,
  hit_launch_up: 0.60,
  hit_cower_glare: 0.54,
  hit_bite_recoil: 0.50,
  hit_pierce_jolt: 0.50,
  hit_confuse_spin: 0.64,
};

/**
 * Whole-body offsets for the active juice kind at progress `u` (envelope `env`, intensity `inten`).
 * Moved verbatim (re-indented) out of instantiateModel()'s update(): reads the running scale /
 * position / rotation offsets from `xf`, applies the kind's motion and writes them back.
 */
function applyJuiceMotion(juiceKind, juiceOpts, u, env, inten, xf) {
  let { sx, sy, sz, px, py, pz, rx, ry, rz } = xf;

  if (juiceKind === 'attack') {
    if (u < 0.22) {
      const windup = Math.sin((u / 0.22) * Math.PI);
      pz -= 0.16 * windup;
      rx -= 0.12 * windup;
      sy *= 1 - 0.10 * windup;
      sx *= 1 + 0.05 * windup;
      sz *= 1 + 0.05 * windup;
    } else if (u <= 0.65) {
      const lungeEnv = Math.sin(((u - 0.22) / 0.43) * Math.PI);
      pz += 0.72 * lungeEnv;
      py += 0.14 * lungeEnv;
      rx += 0.24 * lungeEnv;
      sy *= 1 + 0.12 * lungeEnv;
      sx *= 1 - 0.06 * lungeEnv;
      sz *= 1 - 0.06 * lungeEnv;
    } else {
      const settle = Math.sin(((u - 0.65) / 0.35) * Math.PI) * 0.3;
      py += 0.05 * settle;
      rx -= 0.05 * settle;
    }
  } else if (juiceKind === 'hit') {
    pz -= 0.42 * env;
    rx -= 0.28 * env;
    px += Math.sin(u * Math.PI * 6) * 0.12 * (1 - u);
    py += 0.11 * env;
    sy *= 1 - 0.18 * env;
    sx *= 1 + 0.13 * env;
    sz *= 1 + 0.13 * env;
  } else if (juiceKind === 'victory') {
    const decay = 1 - u * 0.35;
    const hop = Math.abs(Math.sin(u * Math.PI * 2));
    const stretch = Math.sin(u * Math.PI * 4) * decay;
    py += 0.26 * hop * decay;
    ry += 0.22 * Math.sin(u * Math.PI * 2) * decay;
    sy *= 1 + 0.09 * stretch;
    sx *= 1 - 0.045 * stretch;
    sz *= 1 - 0.045 * stretch;
  } else if (juiceKind === 'sendout') {
    const hop = Math.sin(u * Math.PI) * (1 - u * 0.5);
    const spring = Math.sin(u * Math.PI * 2) * (1 - u);
    py += 0.18 * hop;
    sy *= 1 + 0.18 * spring;
    sx *= 1 - 0.09 * spring;
    sz *= 1 - 0.09 * spring;
  } else if (juiceKind === 'beam_brace' || juiceKind === 'cannon_brace') {
    if (u < 0.24) {
      const w = Math.sin((u / 0.24) * Math.PI);
      pz -= 0.14 * w * inten;
      rx -= 0.10 * w * inten;
      sy *= 1 - 0.08 * w * inten;
      sx *= 1 + 0.04 * w * inten;
      sz *= 1 + 0.04 * w * inten;
    } else if (u < 0.80) {
      const hold = Math.sin(((u - 0.24) / 0.56) * Math.PI);
      const hum = Math.sin(u * Math.PI * 18);
      pz -= (0.20 + 0.03 * hum) * hold * inten;
      rx -= 0.15 * hold * inten;
      px += Math.sin(u * Math.PI * 22) * 0.03 * hold * inten;
      sy *= 1 + 0.04 * hum * hold;
    } else {
      const settle = Math.sin(((u - 0.80) / 0.20) * Math.PI) * 0.25;
      rx += 0.05 * settle;
    }
  } else if (juiceKind === 'sky_call') {
    py += 0.44 * env * inten;
    rx -= 0.34 * env * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.22 * env * inten;
    sy *= 1 + 0.12 * env * inten;
    sx *= 1 - 0.05 * env * inten;
    sz *= 1 - 0.05 * env * inten;
  } else if (juiceKind === 'dash_rush') {
    if (u < 0.18) {
      const w = Math.sin((u / 0.18) * Math.PI);
      pz -= 0.15 * w * inten;
      sy *= 1 - 0.14 * w * inten;
      sx *= 1 + 0.07 * w * inten;
      sz *= 1 + 0.07 * w * inten;
    } else {
      const d = Math.sin(((u - 0.18) / 0.82) * Math.PI);
      const zig = Math.sin(u * Math.PI * 3);
      pz += 0.68 * d * inten;
      px += zig * 0.18 * d * inten;
      rx += 0.26 * d * inten;
      rz -= zig * 0.22 * d * inten;
      sz *= 1 + 0.10 * d;
    }
  } else if (juiceKind === 'heavy_slam') {
    if (u < 0.44) {
      const p = u / 0.44;
      py += 0.68 * Math.sin(p * Math.PI * 0.85) * inten;
      rx -= 0.26 * Math.sin(p * Math.PI) * inten;
      pz += 0.24 * p * inten;
    } else {
      const slam = phaseHold(u, 0.44, 1.0);
      pz += (0.24 + 0.50 * slam) * inten;
      rx += 0.38 * slam * inten;
      sy *= 1 - 0.26 * slam * inten;
      sx *= 1 + 0.24 * slam * inten;
      sz *= 1 + 0.24 * slam * inten;
    }
  } else if (juiceKind === 'seismic_quake') {
    if (u < 0.42) {
      const hop = Math.sin((u / 0.42) * Math.PI * 0.9);
      py += 0.68 * hop * inten;
      sy *= 1 + 0.14 * hop;
      sx *= 1 - 0.07 * hop;
      sz *= 1 - 0.07 * hop;
    } else {
      const p = (u - 0.42) / 0.58;
      const slam = phaseHold(u, 0.42, 0.92);
      const rumble = Math.sin(p * Math.PI * 16) * 0.11 * (1 - p);
      py += 0.06 * Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * inten;
      px += rumble * inten;
      sy *= 1 - 0.26 * slam * inten;
      sx *= 1 + 0.24 * slam * inten;
      sz *= 1 + 0.24 * slam * inten;
    }
  } else if (juiceKind === 'ram_charge') {
    if (u < 0.24) {
      const w = Math.sin((u / 0.24) * Math.PI);
      pz -= 0.22 * w * inten;
      rx -= 0.16 * w * inten;
      sy *= 1 - 0.10 * w;
    } else {
      const p = (u - 0.24) / 0.76;
      const ch = Math.sin(p * Math.PI);
      pz += 0.75 * ch * inten;
      rx += 0.34 * ch * inten;
      if (juiceOpts.drill) {
        rz += p * Math.PI * 6 * inten;
      }
    }
  } else if (juiceKind === 'slash_combo' || juiceKind === 'claw_swipe') {
    const hits = Math.max(2, Math.min(5, Number(juiceOpts.hits) || 2));
    pz += 0.45 * env * inten;
    rx += 0.18 * env * inten;
    ry += Math.sin(u * Math.PI * hits * 2) * 0.52 * env * inten;
    rz += Math.cos(u * Math.PI * hits * 2) * 0.18 * env * inten;
  } else if (juiceKind === 'punch_flurry') {
    const hits = Math.max(1, Math.min(5, Number(juiceOpts.hits) || 3));
    if (hits === 1) {
      if (u < 0.26) {
        const w = Math.sin((u / 0.26) * Math.PI);
        ry -= 0.72 * w * inten;
        pz -= 0.22 * w * inten;
      } else {
        const p = phaseHold(u, 0.26, 1.0);
        ry += 0.88 * p * inten;
        pz += 0.78 * p * inten;
        rx += 0.26 * p * inten;
      }
    } else {
      const jab = Math.sin(u * Math.PI * hits * 2);
      pz += (0.48 + 0.22 * Math.abs(Math.sin(u * Math.PI * hits))) * env * inten;
      ry += jab * 0.64 * env * inten;
      px += jab * 0.14 * env * inten;
      rx += 0.18 * env * inten;
    }
  } else if (juiceKind === 'kick_spin') {
    py += 0.52 * env * inten;
    pz += 0.56 * env * inten;
    ry += Math.PI * 2 * u;
    rz += 0.28 * env * inten;
  } else if (juiceKind === 'kick_strike') {
    py += 0.20 * env * inten;
    pz += 0.48 * env * inten;
    rx -= 0.14 * env * inten;
  } else if (juiceKind === 'chomp_lunge' || juiceKind === 'head_snap') {
    if (u < 0.22) {
      const w = Math.sin((u / 0.22) * Math.PI);
      rx -= 0.28 * w * inten;
      pz -= 0.18 * w * inten;
      sy *= 1 + 0.12 * w * inten;
    } else {
      const snap = phaseHold(u, 0.22, 1.0);
      pz += 0.76 * snap * inten;
      rx += 0.38 * snap * inten;
      sy *= 1 - 0.16 * snap * inten;
      sz *= 1 + 0.14 * snap * inten;
    }
  } else if (juiceKind === 'spin_vortex') {
    if (juiceOpts.tuck) {
      sy *= 1 - 0.22 * env * inten;
      sx *= 1 + 0.12 * env * inten;
      sz *= 1 + 0.12 * env * inten;
      ry += u * Math.PI * 6;
    } else {
      py += 0.26 * env * inten;
      ry += u * Math.PI * 4;
      sy *= 1 + 0.08 * env;
      sx *= 1 - 0.06 * env;
      sz *= 1 - 0.06 * env;
    }
  } else if (juiceKind === 'lob_toss') {
    if (u < 0.35) {
      const w = Math.sin((u / 0.35) * Math.PI);
      rx -= 0.24 * w * inten;
      pz -= 0.12 * w * inten;
    } else {
      const snap = Math.sin(((u - 0.35) / 0.65) * Math.PI);
      rx += 0.30 * snap * inten;
      pz += 0.24 * snap * inten;
      py += 0.08 * snap * inten;
    }
  } else if (juiceKind === 'psychic_levitate') {
    const pulse = Math.sin(u * Math.PI * 6) * env;
    py += 0.44 * env * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.28 * env * inten;
    rz += Math.sin(u * Math.PI * 2) * 0.16 * env * inten;
    sx *= 1 + 0.06 * pulse;
    sy *= 1 + 0.06 * pulse;
    sz *= 1 + 0.06 * pulse;
  } else if (juiceKind === 'self_detonate') {
    if (u < 0.48) {
      const p = u / 0.48;
      const swell = 1 + 0.28 * p * inten;
      sx *= swell;
      sy *= swell;
      sz *= swell;
      px += Math.sin(u * 60) * 0.04 * p * inten;
    } else {
      const burst = Math.sin(((u - 0.48) / 0.52) * Math.PI);
      const rec = 1 - 0.22 * burst;
      sx *= rec;
      sy *= rec;
      sz *= rec;
      py += 0.25 * burst * inten;
    }
  } else if (juiceKind === 'power_up') {
    if (juiceOpts.shrink) {
      const sc = Math.max(0.55, 1 - 0.32 * env * inten);
      sx *= sc;
      sy *= sc;
      sz *= sc;
    } else {
      py += 0.16 * env * inten;
      ry += Math.sin(u * Math.PI * 2) * 0.15 * env * inten;
      sy *= 1 + 0.22 * env * inten;
      sx *= 1 - 0.08 * env * inten;
      sz *= 1 - 0.08 * env * inten;
    }
  } else if (juiceKind === 'splash_flop') {
    const hop3 = Math.abs(Math.sin(u * Math.PI * 3));
    py += 0.38 * hop3 * inten;
    rz += Math.sin(u * Math.PI * 6) * 0.52 * inten;
    rx += Math.cos(u * Math.PI * 3) * 0.26 * inten;
    sy *= 1 + 0.16 * (hop3 - 0.4);
  } else if (juiceKind === 'taunt_wiggle' || juiceKind === 'roar_shout') {
    const wig = Math.sin(u * Math.PI * 4);
    ry += wig * 0.34 * env * inten;
    rz += wig * 0.22 * env * inten;
    py += Math.abs(wig) * 0.08 * env * inten;
  } else if (juiceKind === 'tail_whip') {
    const wag = Math.sin(u * Math.PI * 4);
    ry += wag * 0.48 * env * inten;
    pz += 0.22 * env * inten;
    py += 0.08 * env;
  } else if (juiceKind === 'wing_sweep') {
    const fl = Math.sin(u * Math.PI * 3);
    py += (0.24 + 0.08 * fl) * env * inten;
    rx -= 0.16 * env * inten;
    pz -= 0.10 * env * inten;
  } else if (juiceKind === 'metronome_wag') {
    const wag = Math.sin(u * Math.PI * 6);
    rz += wag * 0.22 * env * inten;
    ry += wag * 0.16 * env * inten;
    py += Math.abs(wag) * 0.08 * env;
  } else if (juiceKind === 'sleep_rest') {
    const breath = Math.sin(u * Math.PI * 2);
    sy *= 1 + 0.08 * breath;
    sx *= 1 - 0.04 * breath;
    sz *= 1 - 0.04 * breath;
    py -= 0.04 * env;
  } else if (juiceKind === 'fortify_tuck') {
    sy *= 1 - 0.18 * env * inten;
    sx *= 1 + 0.10 * env * inten;
    sz *= 1 + 0.10 * env * inten;
    py -= 0.03 * env;
  } else if (juiceKind === 'growth_swell') {
    sy *= 1 + 0.32 * env * inten;
    sx *= 1 + 0.16 * env * inten;
    sz *= 1 + 0.16 * env * inten;
    py += 0.08 * env * inten;
  } else if (juiceKind === 'acid_melt') {
    const wob = Math.sin(u * Math.PI * 6) * env;
    sy *= 1 - 0.56 * env * inten;
    sx *= 1 + 0.46 * env * inten;
    sz *= 1 + 0.46 * env * inten;
    py -= 0.06 * env;
    rz += wob * 0.18 * inten;
    rx += Math.cos(u * Math.PI * 4) * 0.12 * env;
  } else if (juiceKind === 'shell_tuck') {
    sy *= 1 - 0.32 * env * inten;
    sx *= 1 + 0.14 * env * inten;
    sz *= 1 + 0.14 * env * inten;
    py -= 0.04 * env;
    ry += u * Math.PI * 4;
  } else if (juiceKind === 'mirror_guard') {
    sy *= 1 - 0.14 * env * inten;
    sx *= 1 + 0.08 * env * inten;
    sz *= 1 + 0.08 * env * inten;
    pz -= 0.12 * env * inten;
    rx += 0.10 * env;
  } else if (juiceKind === 'low_sweep') {
    sy *= 1 - 0.22 * env * inten;
    sx *= 1 + 0.10 * env;
    sz *= 1 + 0.10 * env;
    rx += 0.30 * env * inten;
    pz += 0.38 * env * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.42 * env * inten;
  } else if (juiceKind === 'sky_drop') {
    const smoothU = u * u * (3 - 2 * u);
    py += 0.55 * env * inten;
    pz += 0.32 * env * inten;
    rx += Math.PI * 2 * smoothU;
  } else if (juiceKind === 'spit_lob') {
    if (u < 0.34) {
      const w = Math.sin((u / 0.34) * Math.PI);
      sx *= 1 + 0.22 * w * inten;
      sz *= 1 + 0.22 * w * inten;
      pz -= 0.16 * w * inten;
      rx -= 0.18 * w * inten;
    } else {
      const snap = Math.sin(((u - 0.34) / 0.66) * Math.PI);
      pz += 0.36 * snap * inten;
      rx += 0.30 * snap * inten;
      sx *= 1 - 0.10 * snap;
      sz *= 1 - 0.10 * snap;
    }
  } else if (juiceKind === 'arm_throw') {
    if (u < 0.36) {
      const w = Math.sin((u / 0.36) * Math.PI);
      ry -= 0.55 * w * inten;
      pz -= 0.14 * w * inten;
    } else {
      const heave = Math.sin(((u - 0.36) / 0.64) * Math.PI);
      ry += 0.58 * heave * inten;
      pz += 0.32 * heave * inten;
      rx += 0.18 * heave * inten;
    }
  } else if (juiceKind === 'ear_glare') {
    rx += 0.26 * env * inten;
    pz += 0.18 * env * inten;
    px += Math.sin(u * Math.PI * 28) * 0.025 * env * inten;
  } else if (juiceKind === 'sing_sway') {
    const sw = Math.sin(u * Math.PI * 4) * env;
    rz += sw * 0.28 * inten;
    ry += sw * 0.24 * inten;
    py += Math.abs(sw) * 0.18 * inten;
  } else if (juiceKind === 'berserk_thrash') {
    const fl = Math.sin(u * Math.PI * 8) * env;
    const stomp = Math.abs(Math.sin(u * Math.PI * 4)) * env;
    py += 0.18 * stomp * inten;
    px += Math.sin(u * Math.PI * 6) * 0.12 * env * inten;
    ry += fl * 0.34 * inten;
    rz += Math.sin(u * Math.PI * 6) * 0.20 * env * inten;
  } else if (juiceKind === 'dream_cower') {
    rx += 0.24 * env * inten;
    pz += 0.16 * env * inten;
    py += 0.18 * env * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.14 * env * inten;
  } else if (juiceKind === 'web_spit') {
    const beat4 = Math.sin(u * Math.PI * 8) * env;
    const pulse4 = Math.abs(Math.sin(u * Math.PI * 4)) * env;
    pz += 0.14 * pulse4 * inten;
    rx += 0.12 * beat4 * inten;
    sy *= 1 - 0.08 * beat4;
  } else if (juiceKind === 'kiss_blow') {
    const sw = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
    py += 0.22 * sw * inten;
    pz += 0.22 * sw * inten;
    rx += 0.20 * sw * inten;
    rz += (u < 0.38 ? -0.14 : 0.18) * env * inten;
  } else if (juiceKind === 'shadow_clone') {
    const s = Math.sin(u * Math.PI * 6);
    const dart = Math.sign(s) * Math.pow(Math.abs(s), 0.55) * env;
    px += dart * 0.48 * inten;
    rz -= dart * 0.34 * inten;
    ry += dart * 0.24 * inten;
    py += Math.abs(dart) * 0.10 * inten;
    sx *= 1 - 0.14 * env;
    sz *= 1 + 0.14 * env;
  } else if (juiceKind === 'dig_drill') {
    if (u < 0.68) {
      const d = Math.sin((u / 0.68) * Math.PI);
      rx += 0.75 * d * inten;
      ry += (u / 0.68) * Math.PI * 8;
      py -= 0.24 * d * inten;
    } else {
      const pop = Math.sin(((u - 0.68) / 0.32) * Math.PI);
      py += 0.28 * pop * inten;
      rx -= 0.28 * pop * inten;
    }
  } else if (juiceKind === 'warp_stretch') {
    if (juiceOpts.juke) {
      const jk = Math.sin(u * Math.PI * 6) * env;
      px += jk * 0.42 * inten;
      rz -= jk * 0.24 * inten;
      sx *= 1 - 0.12 * env;
      sz *= 1 + 0.12 * env;
    } else if (juiceOpts.morph) {
      const mp = Math.sin(u * Math.PI * 6) * env;
      const baseSc = juiceOpts.shrink ? 1 - 0.28 * env : 1.0;
      sx *= baseSc * (1 + 0.26 * mp);
      sy *= baseSc * (1 - 0.20 * mp);
      sz *= baseSc * (1 + 0.26 * mp);
      ry += u * Math.PI * 2;
    } else {
      sy *= 1 + 0.55 * env * inten;
      sx *= Math.max(0.45, 1 - 0.42 * env * inten);
      sz *= Math.max(0.45, 1 - 0.42 * env * inten);
      py += 0.28 * env * inten;
      ry += u * Math.PI * 2;
    }
  } else if (juiceKind === 'hit_trip') {
    py += 0.24 * env * inten;
    pz -= 0.34 * env * inten;
    rx -= 0.72 * env * inten;
    rz += 0.48 * env * inten;
  } else if (juiceKind === 'hit_daze') {
    const wob = Math.sin(u * Math.PI * 3) * env;
    const tilt = Math.cos(u * Math.PI * 3) * env;
    ry += wob * 0.38 * inten;
    rz += tilt * 0.24 * inten;
    px += wob * 0.14 * inten;
  } else if (juiceKind === 'hit_crush') {
    sy *= Math.max(0.48, 1 - 0.44 * env * inten);
    sx *= 1 + 0.36 * env * inten;
    sz *= 1 + 0.36 * env * inten;
    py -= 0.04 * env;
  } else if (juiceKind === 'hit_bind') {
    const wig = Math.sin(u * Math.PI * 14) * env;
    sx *= 1 - 0.20 * env * inten;
    sz *= 1 - 0.20 * env * inten;
    sy *= 1 + 0.12 * env * inten;
    px += wig * 0.06 * inten;
    rz += Math.sin(u * Math.PI * 12) * 0.14 * env * inten;
  } else if (juiceKind === 'drain_siphon') {
    const pulse = Math.sin(u * Math.PI * 6) * env;
    pz += 0.18 * env * inten;
    rx += 0.14 * env * inten;
    py += 0.10 * env * inten;
    sy *= 1 + 0.10 * pulse;
  } else if (juiceKind === 'seismic_toss') {
    if (u < 0.28) {
      const w = Math.sin((u / 0.28) * Math.PI);
      pz += 0.40 * w * inten;
      sy *= 1 - 0.14 * w;
    } else if (u < 0.74) {
      const p = (u - 0.28) / 0.46;
      const arc = Math.sin(p * Math.PI);
      py += 0.44 * arc * inten;
      ry += p * Math.PI * 2;
    } else {
      const slam = Math.sin(((u - 0.74) / 0.26) * Math.PI);
      rx += 0.26 * slam * inten;
      sy *= 1 - 0.12 * slam;
    }
  } else if (juiceKind === 'hit_heavy') {
    pz -= 0.62 * env * inten;
    rx -= 0.40 * env * inten;
    py += 0.16 * env * inten;
    px += Math.sin(u * Math.PI * 5) * 0.16 * (1 - u) * inten;
    sy *= 1 - 0.24 * env * inten;
    sx *= 1 + 0.18 * env * inten;
    sz *= 1 + 0.18 * env * inten;
  } else if (juiceKind === 'hit_shock') {
    const decay = 1 - u;
    px += Math.sin(u * Math.PI * 22) * 0.10 * decay * inten;
    rz += Math.sin(u * Math.PI * 24) * 0.16 * decay * inten;
    pz -= 0.24 * env * inten;
    sy *= 1 + 0.08 * Math.sin(u * Math.PI * 16) * decay;
  } else if (juiceKind === 'hit_psychic') {
    py += 0.26 * env * inten;
    pz -= 0.28 * env * inten;
    rz += Math.sin(u * Math.PI * 3) * 0.24 * env * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.28 * env * inten;
  } else if (juiceKind === 'hit_freeze') {
    const decay = 1 - u;
    rx -= 0.16 * env * inten;
    pz -= 0.20 * env * inten;
    px += Math.sin(u * Math.PI * 26) * 0.045 * decay * inten;
    sy *= 1 - 0.05 * env;
  } else if (juiceKind === 'hit_flinch') {
    pz -= 0.22 * env * inten;
    ry += 0.26 * env * inten;
    rx += 0.12 * env * inten;
    sy *= 1 - 0.16 * env * inten;
    sx *= 1 + 0.08 * env * inten;
    sz *= 1 + 0.08 * env * inten;
  } else if (juiceKind === 'beam_recoil_blast') {
    if (u < 0.20) {
      const brace = Math.sin((u / 0.20) * Math.PI);
      pz += 0.18 * brace * inten;
      sy *= 1 - 0.16 * brace;
      sx *= 1 + 0.12 * brace;
      sz *= 1 + 0.12 * brace;
    } else {
      const rec = phaseHold(u, 0.20, 1.0);
      pz -= 0.44 * rec * inten;
      rx -= 0.26 * rec * inten;
      py += 0.12 * rec;
      px += Math.sin(u * Math.PI * 24) * 0.04 * rec * inten;
      sx *= 1 + 0.14 * rec;
      sy *= 1 - 0.12 * rec;
      sz *= 1 - 0.10 * rec;
    }
  } else if (juiceKind === 'breath_sweep') {
    if (u < 0.20) {
      const inh = Math.sin((u / 0.20) * Math.PI);
      pz -= 0.18 * inh * inten;
      rx -= 0.18 * inh * inten;
      sx *= 1 + 0.14 * inh;
      sy *= 1 + 0.10 * inh;
      sz *= 1 + 0.14 * inh;
    } else {
      const p = (u - 0.20) / 0.80;
      const exh = phaseHold(u, 0.20, 1.0);
      const sweep = Math.sin(p * Math.PI * 2 - Math.PI * 0.5) * exh;
      pz += 0.30 * exh * inten;
      rx += 0.24 * exh * inten;
      ry += sweep * 0.46 * inten;
      rz -= sweep * 0.14 * inten;
    }
  } else if (juiceKind === 'electric_surge') {
    if (u < 0.40) {
      const ch = Math.sin((u / 0.40) * Math.PI * 0.85);
      sy *= 1 - 0.18 * ch * inten;
      sx *= 1 + 0.12 * ch * inten;
      sz *= 1 + 0.12 * ch * inten;
      px += Math.sin(u * Math.PI * 30) * 0.04 * ch * inten;
      py -= 0.04 * ch;
    } else {
      const rel = phaseHold(u, 0.40, 1.0);
      pz += 0.34 * rel * inten;
      py += 0.16 * rel * inten;
      rx -= 0.12 * rel * inten;
      px += Math.sin(u * Math.PI * 28) * 0.055 * rel * inten;
      sy *= 1 + 0.16 * rel * inten;
      sx *= 1 - 0.07 * rel;
      sz *= 1 - 0.07 * rel;
    }
  } else if (juiceKind === 'thunder_summon') {
    if (u < 0.62) {
      const rise = phaseHold(u, 0.0, 0.62);
      py += 0.46 * rise * inten;
      rx -= 0.30 * rise * inten;
      sy *= 1 + 0.14 * rise * inten;
      sx *= 1 - 0.06 * rise;
      sz *= 1 - 0.06 * rise;
    } else {
      const p = (u - 0.62) / 0.38;
      const slam = phaseHold(u, 0.62, 1.0);
      py += 0.10 * (1 - p) * inten;
      pz += 0.26 * slam * inten;
      rx += 0.28 * slam * inten;
      sy *= 1 - 0.22 * slam * inten;
      sx *= 1 + 0.14 * slam * inten;
      sz *= 1 + 0.14 * slam * inten;
    }
  } else if (juiceKind === 'whip_snap') {
    const hits = Math.max(1, Math.min(4, Number(juiceOpts.hits) || 2));
    const snap = Math.sin(u * Math.PI * hits * 2) * env;
    pz += 0.40 * env * inten;
    ry += snap * 0.56 * inten;
    rz -= snap * 0.22 * inten;
    rx += 0.18 * env * inten;
    px += snap * 0.14 * inten;
  } else if (juiceKind === 'coil_constrict') {
    const sq = Math.sin(u * Math.PI * 6) * env;
    sy *= 1 - (0.18 * env + 0.08 * sq) * inten;
    sx *= 1 + (0.12 * env - 0.06 * sq) * inten;
    sz *= 1 + (0.12 * env - 0.06 * sq) * inten;
    pz += 0.22 * env * inten;
    ry += Math.sin(u * Math.PI * 4) * 0.24 * env * inten;
  } else if (juiceKind === 'pincer_clamp') {
    const hits = Math.max(1, Math.min(3, Number(juiceOpts.hits) || 1));
    const c = (u * hits) % 1;
    const open = c < 0.42 ? Math.sin((c / 0.42) * Math.PI) : 0;
    const clamp = c >= 0.42 ? Math.sin(((c - 0.42) / 0.58) * Math.PI) : 0;
    pz += (-0.14 * open + 0.46 * clamp) * inten;
    rx += (-0.12 * open + 0.24 * clamp) * inten;
    sx *= 1 + (0.14 * open - 0.14 * clamp) * inten;
    sz *= 1 + 0.12 * clamp * inten;
  } else if (juiceKind === 'uppercut_drive') {
    if (u < 0.26) {
      const coil = Math.sin((u / 0.26) * Math.PI);
      py -= 0.08 * coil * inten;
      pz -= 0.22 * coil * inten;
      ry -= 0.72 * coil * inten;
      sy *= 1 - 0.24 * coil * inten;
      sx *= 1 + 0.14 * coil;
      sz *= 1 + 0.14 * coil;
    } else {
      const drive = phaseHold(u, 0.26, 1.0);
      py += 0.58 * drive * inten;
      pz += 0.72 * drive * inten;
      ry += 0.88 * drive * inten;
      rx -= 0.22 * drive * inten;
      sy *= 1 + 0.26 * drive * inten;
      sx *= 1 - 0.11 * drive;
      sz *= 1 - 0.11 * drive;
    }
  } else if (juiceKind === 'chop_cleave') {
    if (u < 0.46) {
      const lift = Math.sin(Math.min(1, u / 0.34) * Math.PI * 0.5);
      py += 0.16 * lift * inten;
      rx -= 0.16 * lift * inten;
      sy *= 1 + 0.12 * lift * inten;
    } else {
      const cleave = Math.sin(((u - 0.46) / 0.54) * Math.PI);
      pz += 0.46 * cleave * inten;
      rx += 0.36 * cleave * inten;
      ry += 0.22 * cleave * inten;
      sy *= 1 - 0.16 * cleave * inten;
      sx *= 1 + 0.09 * cleave;
      sz *= 1 + 0.09 * cleave;
    }
  } else if (juiceKind === 'slap_combo') {
    const hits = Math.max(2, Math.min(5, Number(juiceOpts.hits) || 3));
    const sw = Math.sin(u * Math.PI * hits * 2) * env;
    const snap = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
    pz += 0.38 * env * inten;
    ry += snap * 0.42 * inten;
    px += snap * 0.12 * inten;
    rz -= snap * 0.15 * inten;
    rx += 0.14 * env * inten;
  } else if (juiceKind === 'horn_skew') {
    if (u < 0.20) {
      const cock = Math.sin((u / 0.20) * Math.PI);
      pz -= 0.22 * cock * inten;
      sy *= 1 - 0.14 * cock;
    } else {
      const p = (u - 0.20) / 0.80;
      const thrust = phaseHold(u, 0.20, 1.0);
      pz += 0.78 * thrust * inten;
      rx += 0.40 * thrust * inten;
      rz += (juiceOpts.drill ? p * Math.PI * 6 : Math.sin(p * Math.PI * 2) * 0.50 * thrust) * inten;
      sz *= 1 + 0.16 * thrust;
    }
  } else if (juiceKind === 'dive_tuck') {
    if (u < 0.30) {
      const flare = Math.sin((u / 0.30) * Math.PI);
      py += 0.34 * flare * inten;
      rx -= 0.24 * flare * inten;
    } else {
      const p = (u - 0.30) / 0.70;
      const dive = Math.sin(p * Math.PI);
      pz += 0.74 * dive * inten;
      py += 0.22 * (1 - p) * inten;
      rx += 0.56 * dive * inten;
      sz *= 1 + 0.16 * dive;
      sx *= 1 - 0.10 * dive;
      sy *= 1 - 0.10 * dive;
    }
  } else if (juiceKind === 'boulder_heave') {
    if (u < 0.34) {
      const reach = Math.sin((u / 0.34) * Math.PI * 0.85);
      sy *= 1 - 0.22 * reach * inten;
      sx *= 1 + 0.14 * reach;
      sz *= 1 + 0.14 * reach;
      rx += 0.28 * reach * inten;
    } else if (u < 0.62) {
      const lift = Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.85);
      py += 0.12 * lift * inten;
      rx -= 0.18 * lift * inten;
      px += Math.sin(u * Math.PI * 28) * 0.03 * lift;
      sy *= 1 + 0.12 * lift * inten;
    } else {
      const heave = Math.sin(((u - 0.62) / 0.38) * Math.PI);
      pz += 0.44 * heave * inten;
      rx += 0.28 * heave * inten;
      py += 0.08 * heave;
    }
  } else if (juiceKind === 'bone_boomerang') {
    if (u < 0.36) {
      const wind = Math.sin((u / 0.36) * Math.PI);
      ry -= 0.62 * wind * inten;
      pz -= 0.14 * wind * inten;
      rz += 0.14 * wind;
    } else {
      const p = (u - 0.36) / 0.64;
      const snap = Math.sin(p * Math.PI);
      const smoothP = p * p * (3 - 2 * p);
      ry += Math.PI * 2 * smoothP * inten;
      pz += 0.32 * snap * inten;
      rx += 0.16 * snap * inten;
    }
  } else if (juiceKind === 'claw_x_slash') {
    const hits = Math.max(1, Math.min(4, Number(juiceOpts.hits) || 1));
    const c = (u * hits) % 1;
    const cross = c < 0.30 ? Math.sin((c / 0.30) * Math.PI) : 0;
    const rip = phaseHold(c, 0.30, 1.0);
    pz += (-0.16 * cross + 0.58 * rip) * inten;
    sx *= 1 + (-0.14 * cross + 0.18 * rip) * inten;
    rx += (0.14 * cross + 0.20 * rip) * inten;
    ry += Math.sin(u * Math.PI * hits * 2) * 0.34 * env * inten;
  } else if (juiceKind === 'bubble_puff') {
    if (u < 0.30) {
      const puff = Math.sin((u / 0.30) * Math.PI);
      sx *= 1 + 0.34 * puff * inten;
      sz *= 1 + 0.34 * puff * inten;
      sy *= 1 + 0.14 * puff;
      pz -= 0.14 * puff * inten;
    } else {
      const p = (u - 0.30) / 0.70;
      const spit = Math.abs(Math.sin(p * Math.PI * 3));
      const bob = Math.sin(p * Math.PI * 6);
      pz += 0.32 * spit * inten;
      rx += 0.24 * bob * inten;
      sx *= 1 + 0.14 * spit;
      sz *= 1 + 0.14 * spit;
      py += 0.09 * spit;
    }
  } else if (juiceKind === 'sludge_heave') {
    const hunch = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
    const retch = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
    const wob = Math.sin(u * Math.PI * 8) * env;
    sy *= 1 - 0.20 * hunch * inten + 0.06 * wob;
    sx *= 1 + 0.16 * hunch * inten;
    sz *= 1 + 0.16 * hunch * inten;
    pz += (-0.12 * hunch + 0.30 * retch) * inten;
    rx += (0.18 * hunch + 0.28 * retch) * inten;
    rz += wob * 0.16 * inten;
  } else if (juiceKind === 'spore_shake') {
    const sh = Math.sin(u * Math.PI * 10) * env;
    const hop = Math.abs(Math.sin(u * Math.PI * 3)) * env;
    py += 0.30 * hop * inten;
    rz += sh * 0.30 * inten;
    ry += sh * 0.28 * inten;
    px += sh * 0.10 * inten;
    sy *= 1 + 0.14 * (hop - 0.3);
  } else if (juiceKind === 'petal_pirouette') {
    const bob = Math.abs(Math.sin(u * Math.PI * 3)) * env;
    ry += Math.PI * 2 * u * inten;
    py += (0.36 * env + 0.10 * bob) * inten;
    rz += 0.26 * env * inten;
    rx += Math.sin(u * Math.PI * 2) * 0.16 * env;
  } else if (juiceKind === 'psychic_pulse') {
    const gather = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
    const push = phaseHold(u, 0.34, 1.0);
    py += 0.44 * env * inten;
    rx += (-0.22 * gather + 0.24 * push) * inten;
    pz += 0.36 * push * inten;
    sy *= 1 + (0.12 * gather + 0.10 * push) * inten;
    sx *= 1 + 0.10 * push;
    sz *= 1 + 0.10 * push;
  } else if (juiceKind === 'shadow_loom') {
    const sway = Math.sin(u * Math.PI * 3) * env;
    sy *= 1 + 0.24 * env * inten;
    sx *= 1 - 0.10 * env;
    sz *= 1 - 0.10 * env;
    py += 0.44 * env * inten;
    rz += sway * 0.22 * inten;
    ry += sway * 0.28 * inten;
    rx += 0.12 * env;
  } else if (juiceKind === 'dragon_roar') {
    if (u < 0.30) {
      const rear = Math.sin((u / 0.30) * Math.PI);
      rx -= 0.22 * rear * inten;
      pz -= 0.14 * rear * inten;
      py += 0.10 * rear;
    } else {
      const roar = Math.sin(((u - 0.30) / 0.70) * Math.PI);
      const tremor = Math.sin(u * Math.PI * 26) * 0.04 * roar;
      rx += 0.24 * roar * inten;
      pz += 0.30 * roar * inten;
      px += tremor * inten;
      sx *= 1 + 0.12 * roar;
      sy *= 1 + 0.10 * roar;
      sz *= 1 + 0.12 * roar;
    }
  } else if (juiceKind === 'shell_fortress') {
    sy *= 1 - 0.28 * env * inten;
    sx *= 1 + 0.16 * env * inten;
    sz *= 1 + 0.16 * env * inten;
    py -= 0.04 * env;
    ry += (juiceOpts.tuck ? u * Math.PI * 4 : Math.sin(u * Math.PI * 2) * 0.25) * env;
  } else if (juiceKind === 'heal_bloom') {
    const pulse = Math.sin(u * Math.PI * 4) * env;
    py += (0.22 * env + 0.05 * pulse) * inten;
    sx *= 1 + (0.08 * env + 0.06 * pulse) * inten;
    sy *= 1 + (0.12 * env + 0.06 * pulse) * inten;
    sz *= 1 + (0.08 * env + 0.06 * pulse) * inten;
    ry += Math.sin(u * Math.PI * 2) * 0.16 * env;
  } else if (juiceKind === 'taunt_pose') {
    const sway = Math.sin(u * Math.PI * 4) * env;
    rx += 0.22 * env * inten;
    pz += 0.20 * env * inten;
    ry += sway * 0.42 * inten;
    rz += sway * 0.32 * inten;
    py += Math.abs(sway) * 0.12 * inten;
  } else if (juiceKind === 'hit_burn_flail') {
    const fl = Math.sin(u * Math.PI * 10) * env;
    const hop = Math.abs(Math.sin(u * Math.PI * 4)) * env;
    py += 0.24 * hop * inten;
    pz -= 0.26 * env * inten;
    px += fl * 0.14 * inten;
    ry += fl * 0.30 * inten;
    rz += fl * 0.20 * inten;
  } else if (juiceKind === 'hit_splash_stagger') {
    if (u < 0.45) {
      const push = Math.sin((u / 0.45) * Math.PI);
      pz -= 0.48 * push * inten;
      rx -= 0.30 * push * inten;
      sy *= 1 - 0.16 * push;
      sx *= 1 + 0.12 * push;
      sz *= 1 + 0.12 * push;
    } else {
      const sh = Math.sin(((u - 0.45) / 0.55) * Math.PI * 6) * (1 - u);
      pz -= 0.18 * (1 - u) * inten;
      rz += sh * 0.28 * inten;
      ry += sh * 0.26 * inten;
    }
  } else if (juiceKind === 'hit_gust_blown') {
    const flut = Math.sin(u * Math.PI * 14) * env;
    pz -= 0.52 * env * inten;
    rx -= 0.42 * env * inten;
    py += 0.10 * env * inten;
    px += flut * 0.07 * inten;
    rz += flut * 0.10 * inten;
  } else if (juiceKind === 'hit_poison_hunch') {
    const shud = Math.sin(u * Math.PI * 16) * env;
    sy *= 1 - 0.16 * env * inten;
    sx *= 1 + 0.10 * env;
    sz *= 1 + 0.10 * env;
    rx += 0.18 * env * inten;
    px += shud * 0.05 * inten;
    rz += shud * 0.12 * inten;
    pz -= 0.18 * env * inten;
  } else if (juiceKind === 'hit_sleep_nod') {
    const sway = Math.sin(u * Math.PI * 3) * env;
    rx += 0.14 * env * inten;
    rz += sway * 0.24 * inten;
    ry += sway * 0.18 * inten;
    py -= 0.04 * env * inten;
    sy *= 1 - 0.10 * env * inten;
    sx *= 1 + 0.07 * env;
    sz *= 1 + 0.07 * env;
  } else if (juiceKind === 'hit_drain_wilt') {
    const trem = Math.sin(u * Math.PI * 18) * env;
    sy *= Math.max(0.72, 1 - 0.22 * env * inten);
    sx *= 1 + 0.08 * env;
    sz *= 1 + 0.08 * env;
    py -= 0.05 * env * inten;
    rx += 0.16 * env * inten;
    px += trem * 0.03 * inten;
  } else if (juiceKind === 'hit_slash_reel') {
    pz -= 0.38 * env * inten;
    px -= 0.18 * env * inten;
    rx -= 0.22 * env * inten;
    ry += 0.46 * env * inten;
    rz -= 0.32 * env * inten;
    py += 0.08 * env;
  } else if (juiceKind === 'hit_launch_up') {
    if (u < 0.72) {
      const p = u / 0.72;
      const arc = Math.sin(p * Math.PI);
      py += 0.58 * arc * inten;
      pz -= 0.44 * arc * inten;
      rx -= Math.PI * 1.35 * p * inten;
      rz += Math.sin(p * Math.PI * 2) * 0.24 * arc;
    } else {
      const p = (u - 0.72) / 0.28;
      const land = Math.sin(p * Math.PI);
      pz -= 0.14 * (1 - p) * inten;
      sy *= 1 - 0.22 * land * inten;
      sx *= 1 + 0.14 * land;
      sz *= 1 + 0.14 * land;
    }
  } else if (juiceKind === 'hit_cower_glare') {
    const shuf = Math.sin(u * Math.PI * 6) * env;
    pz -= 0.28 * env * inten;
    px += shuf * 0.10 * inten;
    sy *= 1 - 0.18 * env * inten;
    sx *= 1 + 0.10 * env;
    sz *= 1 + 0.10 * env;
    rx += 0.14 * env;
  } else if (juiceKind === 'hit_bite_recoil') {
    const jerk = Math.sin(u * Math.PI * 4) * env;
    pz -= 0.32 * env * inten;
    px += (0.24 * env + jerk * 0.12) * inten;
    rz += (0.34 * env - jerk * 0.16) * inten;
    ry -= 0.36 * env * inten;
    py += 0.14 * env * inten;
  } else if (juiceKind === 'hit_pierce_jolt') {
    const jolt = Math.pow(Math.abs(Math.sin(u * Math.PI * 3)), 0.5) * env;
    pz -= 0.36 * jolt * inten;
    rx -= 0.28 * jolt * inten;
    py += 0.08 * jolt * inten;
    sy *= 1 - 0.14 * jolt;
    sx *= 1 + 0.08 * jolt;
    sz *= 1 + 0.08 * jolt;
  } else if (juiceKind === 'hit_confuse_spin') {
    const wob = Math.sin(u * Math.PI * 4) * env;
    const tilt = Math.cos(u * Math.PI * 3) * env;
    const turn = Math.sin(u * Math.PI) * 1.15 * inten;
    ry += turn + wob * 0.25 * inten;
    rz += tilt * 0.28 * inten;
    px += wob * 0.18 * inten;
    pz -= 0.18 * env * inten;
    py += Math.abs(wob) * 0.08 * inten;
  }
  xf.sx = sx;
  xf.sy = sy;
  xf.sz = sz;
  xf.px = px;
  xf.py = py;
  xf.pz = pz;
  xf.rx = rx;
  xf.ry = ry;
  xf.rz = rz;
}

export { applyJuiceMotion };
