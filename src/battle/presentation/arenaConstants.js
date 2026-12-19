// Arena layout constants, scratch vectors and camera/impact tables used by the presenter.
import * as THREE from 'three';
import { VFX_COLORS } from '../../engine/vfx.js';

if (VFX_COLORS) {
  if (!VFX_COLORS.Bug) VFX_COLORS.Bug = [0x84cc16, 0xd9f99d];
  if (!VFX_COLORS.Fighting) VFX_COLORS.Fighting = [0xdc2626, 0xfca5a5];
}

export const ARENA_ORIGIN = new THREE.Vector3(0, 80, 0);

export const PLAYER_POS = new THREE.Vector3(-1.9, 80.02, 2.0);

export const WILD_POS = new THREE.Vector3(2.0, 80.02, -2.0);

export const TRAINER_NPC_POS = new THREE.Vector3(3.25, 80.02, -3.45);

export const _tmpVecA = new THREE.Vector3();

export const _tmpVecB = new THREE.Vector3();

/** Orient `obj` around Y so its glTF front (+Z, from Blender -Y) faces `toPos`. */
export function faceTargetYaw(obj, fromPos, toPos) {
  if (!obj || !fromPos || !toPos) return;
  const dx = toPos.x - fromPos.x;
  const dz = toPos.z - fromPos.z;
  if (dx * dx + dz * dz < 1e-8) return;
  obj.rotation.set(0, Math.atan2(dx, dz), 0);
}

export const BIOME_ARENA_COLORS = {
  meadow: {
    ground: 0xa7d996, playerPad: 0x76c473, wildPad: 0x76c473, padTrim: 0xfef9c3, sky: 0xdbeafe,
    zenith: 0x2d6cdf, mid: 0x67b3ef, horizon: 0xaad6f5, mote: 0xfef08a, rim: 0xa3e635,
    fogColor: 0xaad6f5, fogDensity: 0.011, fillSky: 0xdbeafe, fillGround: 0x3b6e38, fillInt: 0.82,
    keyColor: 0xfff1d6, keyInt: 1.18,
  },
  forest: {
    ground: 0x6ba368, playerPad: 0x4f8a4b, wildPad: 0x4f8a4b, padTrim: 0xd9f99d, sky: 0xbfe3c0,
    zenith: 0x1e4d3b, mid: 0x3b8a64, horizon: 0x8cc7a1, mote: 0xbef264, rim: 0x4ade80,
    fogColor: 0x6ca882, fogDensity: 0.015, fillSky: 0xbfe3c0, fillGround: 0x274e2b, fillInt: 0.74,
    keyColor: 0xecfccb, keyInt: 1.05,
  },
  lab: {
    ground: 0xe2e8f0, playerPad: 0xcbd5e1, wildPad: 0xcbd5e1, padTrim: 0x94a3b8, sky: 0xf1f5f9,
    zenith: 0x475569, mid: 0x7b8ea3, horizon: 0xb8c4d1, mote: 0x7dd3fc, rim: 0x38bdf8,
    fogColor: 0xc8d2de, fogDensity: 0.008, fillSky: 0xe2e8f0, fillGround: 0x475569, fillInt: 0.86,
    keyColor: 0xf8fafc, keyInt: 1.08,
  },
  ember: {
    ground: 0xf3c6a5, playerPad: 0xe09f7d, wildPad: 0xe09f7d, padTrim: 0xfef3c7, sky: 0xffedd5,
    zenith: 0x3b1208, mid: 0x8c2f14, horizon: 0xcc6b24, mote: 0xfb923c, rim: 0xf97316,
    fogColor: 0x6b2814, fogDensity: 0.016, fillSky: 0xfed7aa, fillGround: 0x3b1810, fillInt: 0.70,
    keyColor: 0xffedd5, keyInt: 1.12,
  },
  rock: {
    ground: 0xb8a389, playerPad: 0x9c866c, wildPad: 0x9c866c, padTrim: 0xfef3c7, sky: 0xe7e5e4,
    zenith: 0x4a433d, mid: 0x85715c, horizon: 0xbfad93, mote: 0xfcd34d, rim: 0xf59e0b,
    fogColor: 0xb5a38e, fogDensity: 0.013, fillSky: 0xfef3c7, fillGround: 0x57483a, fillInt: 0.78,
    keyColor: 0xfff0d4, keyInt: 1.14,
  },
  cave: {
    ground: 0x78716c, playerPad: 0x57534e, wildPad: 0x57534e, padTrim: 0xd6d3d1, sky: 0x44403c,
    zenith: 0x0f1420, mid: 0x1e2436, horizon: 0x33394d, mote: 0x818cf8, rim: 0x6366f1,
    fogColor: 0x1e2436, fogDensity: 0.022, fillSky: 0x818cf8, fillGround: 0x1c1917, fillInt: 0.68,
    keyColor: 0xe0e7ff, keyInt: 0.96,
  },
  water: {
    ground: 0x7dd3fc, playerPad: 0x38bdf8, wildPad: 0x38bdf8, padTrim: 0xe0f2fe, sky: 0xbae6fd,
    zenith: 0x075985, mid: 0x2299d4, horizon: 0x82c7eb, mote: 0x67e8f9, rim: 0x0ea5e9,
    fogColor: 0x7fc4e8, fogDensity: 0.012, fillSky: 0xe0f2fe, fillGround: 0x0c4a6e, fillInt: 0.84,
    keyColor: 0xf8fafc, keyInt: 1.16,
  },
  frost: {
    ground: 0xdce8f5, playerPad: 0xb6d6f2, wildPad: 0xb6d6f2, padTrim: 0xffffff, sky: 0xe0f2fe,
    zenith: 0x355c85, mid: 0x6da1cc, horizon: 0xaecae0, mote: 0xa5f3fc, rim: 0x67e8f9,
    fogColor: 0xaecae0, fogDensity: 0.013, fillSky: 0xe0f2fe, fillGround: 0x3b5978, fillInt: 0.84,
    keyColor: 0xf0f9ff, keyInt: 1.10,
  },
  summit: {
    ground: 0xe5def7, playerPad: 0xcbc0eb, wildPad: 0xcbc0eb, padTrim: 0xfef08a, sky: 0xede9fe,
    zenith: 0x1c1642, mid: 0x43207d, horizon: 0x6e3aa8, mote: 0xe9d5ff, rim: 0xc084fc,
    fogColor: 0x45277a, fogDensity: 0.013, fillSky: 0xe9d5ff, fillGround: 0x2e1065, fillInt: 0.80,
    keyColor: 0xfef3c7, keyInt: 1.15,
  },
  gym: {
    ground: 0xcbd5e1, playerPad: 0x94a3b8, wildPad: 0x94a3b8, padTrim: 0xf8fafc, sky: 0xe2e8f0,
    zenith: 0x1c2738, mid: 0x425269, horizon: 0x8396ab, mote: 0x60a5fa, rim: 0x38bdf8,
    fogColor: 0x607085, fogDensity: 0.011, fillSky: 0xdbeafe, fillGround: 0x334155, fillInt: 0.82,
    keyColor: 0xf8fafc, keyInt: 1.12,
  },
};

export const ULTIMATE_WINDUP_CAM_MOVES = new Set([
  'hyperbeam',
  'solarbeam',
  'fireblast',
  'hydropump',
  'thunder',
  'blizzard',
  'explosion',
  'selfdestruct',
  'skyattack',
  'fissure',
  'guillotine',
  'horndrill',
  'seismictoss',
]);

export const HEAVY_IMPACT_CAM_MOVES = new Set([
  'earthquake',
  'fissure',
  'bodyslam',
  'stomp',
  'surf',
  'hyperbeam',
  'explosion',
  'megapunch',
  'megakick',
  'crabhammer',
]);

export const DIRECT_PHYSICAL_HIT_JUICES = new Set([
  'hit',
  'hit_heavy',
  'hit_flinch',
  'hit_crush',
  'hit_slash_reel',
  'hit_bite_recoil',
  'hit_pierce_jolt',
]);
