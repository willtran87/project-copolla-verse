/**
 * Asset loader: small bone/pose helpers shared by the procedural juice + skill-pose code.
 * Split out of ../assetLoader.js; behaviour unchanged.
 */
import * as THREE from 'three';

const _skillAxis = new THREE.Vector3();
const _skillQuat = new THREE.Quaternion();

function holdEnv(u) {
  const t = Math.max(0, Math.min(1, u));
  if (t < 0.14) {
    const x = t / 0.14;
    return x * x * (3 - 2 * x);
  }
  if (t <= 0.68) return 1;
  const x = (1 - t) / 0.32;
  return x * x * (3 - 2 * x);
}

function phaseHold(u, start, end) {
  if (u <= start || u >= end) return 0;
  return holdEnv((u - start) / (end - start));
}

function addBoneAxisRot(bone, ax, ay, az, rad) {
  if (!bone || Math.abs(rad) < 1e-5) return;
  _skillAxis.set(ax, ay, az);
  if (bone._restInv) {
    _skillAxis.applyQuaternion(bone._restInv);
  }
  _skillAxis.normalize();
  _skillQuat.setFromAxisAngle(_skillAxis, rad);
  bone.quaternion.multiply(_skillQuat);
}

function addBoneRot(bone, rx, ry, rz) {
  if (!bone) return;
  if (Math.abs(rx) >= 1e-5) addBoneAxisRot(bone, 1, 0, 0, rx);
  if (Math.abs(ry) >= 1e-5) addBoneAxisRot(bone, 0, 1, 0, ry);
  if (Math.abs(rz) >= 1e-5) addBoneAxisRot(bone, 0, 0, 1, rz);
}

function applyBoneScale(bone, multX, multY = multX, multZ = multX) {
  if (!bone || !bone._baseScale) return false;
  const mx = Number.isFinite(multX) ? Math.max(0.05, multX) : 1;
  const my = Number.isFinite(multY) ? Math.max(0.05, multY) : mx;
  const mz = Number.isFinite(multZ) ? Math.max(0.05, multZ) : mx;
  bone.scale.set(
    bone._baseScale.x * mx,
    bone._baseScale.y * my,
    bone._baseScale.z * mz
  );
  bone._juiceScaled = true;
  return true;
}

export { addBoneRot, applyBoneScale, holdEnv, phaseHold };
