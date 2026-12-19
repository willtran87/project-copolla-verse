/**
 * VFX: palettes, pool capacities, axis constants, shared scratch objects and small helpers.
 * Split out of ../vfx.js (which re-exports VFX_COLORS); behaviour unchanged.
 */
import * as THREE from 'three';

/**
 * 3-stop elemental & special VFX palettes: [primaryHex, secondaryHex, coreHex]
 */
export const VFX_COLORS = {
  Normal: [0xf8fafc, 0xcbd5e1, 0xffffff],
  Fire: [0xff551a, 0xffb703, 0xfff3c4],
  Water: [0x0ea5e9, 0x38bdf8, 0xe0f2fe],
  Grass: [0x22c55e, 0xa3e635, 0xecfccb],
  Electric: [0xfacc15, 0xfef08a, 0xffffff],
  Rock: [0x78716c, 0xf59e0b, 0xfde68a],
  Ground: [0xb45309, 0xfbbf24, 0xfef3c7],
  Flying: [0x60a5fa, 0xe0e7ff, 0xffffff],
  Ice: [0x22d3ee, 0x67e8f9, 0xecfeff],
  Ghost: [0x9333ea, 0xc084fc, 0xf3e8ff],
  Psychic: [0xec4899, 0xf472b6, 0xfce7f3],
  Poison: [0xa855f7, 0x84cc16, 0xf3e8ff],
  Dragon: [0x4f46e5, 0xf59e0b, 0xe0e7ff],
  Bug: [0x84cc16, 0xd9f99d, 0xf7fee7],
  Fighting: [0xdc2626, 0xf97316, 0xfee2e2],
  Catch: [0xfbbf24, 0xfef08a, 0xffffff],
  Heal: [0x4ade80, 0xf472b6, 0xffffff],
  Status: [0xc084fc, 0xfde047, 0xfaf5ff],
  Evolve: [0x38bdf8, 0xfef08a, 0xffffff],
};

const GLOW_CAPACITY = 640;
const SPARK_CAPACITY = 520;
const SMOKE_CAPACITY = 220;
const SHARD_CAPACITY = 220;
const LIGHT_POOL_SIZE = 3;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpVecD = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpDummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _tmpColorB = new THREE.Color();

function toVec3(v, out = new THREE.Vector3()) {
  if (!v) return out.set(0, 0, 0);
  return out.set(v.x || 0, v.y || 0, v.z || 0);
}

function toColor(val, fallbackHex = 0xffffff, out = new THREE.Color()) {
  if (val instanceof THREE.Color) return out.copy(val);
  if (typeof val === 'number') return out.setHex(val);
  if (typeof val === 'string') return out.set(val);
  return out.setHex(fallbackHex);
}

function resolvePalette(style = 'Normal', colors = null) {
  if (Array.isArray(colors) && colors.length > 0) {
    const c0 = colors[0];
    const c1 = colors[1] ?? c0;
    const c2 = colors[2] ?? 0xffffff;
    return [c0, c1, c2];
  }
  const pal = VFX_COLORS[style] || VFX_COLORS.Normal;
  return [pal[0] ?? 0xffffff, pal[1] ?? pal[0] ?? 0xcbd5e1, pal[2] ?? 0xffffff];
}

function defaultGravityForStyle(style) {
  if (style === 'Rock' || style === 'Ground') return 7.5;
  if (style === 'Heal' || style === 'Evolve' || style === 'Ghost' || style === 'Psychic') return -1.3;
  if (style === 'Ice') return 1.8;
  return 2.6;
}

export {
  _tmpColor,
  _tmpColorB,
  _tmpDummy,
  _tmpQuat,
  _tmpVecA,
  _tmpVecB,
  _tmpVecC,
  _tmpVecD,
  defaultGravityForStyle,
  GLOW_CAPACITY,
  resolvePalette,
  SHARD_CAPACITY,
  SMOKE_CAPACITY,
  SPARK_CAPACITY,
  toColor,
  toVec3,
  X_AXIS,
  Y_AXIS,
  Z_AXIS,
};
