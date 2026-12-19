/**
 * Asset loader: per-instance getAnchorWorldPos (mouth / hand / core VFX anchor resolution).
 * The closure body is moved verbatim out of instantiateModel(); instantiateModel builds one per
 * instance with createGetAnchorWorldPos({ root, findBone }).
 */
import * as THREE from 'three';

const _anchorRootPos = new THREE.Vector3();
const _anchorFwd = new THREE.Vector3();
const _anchorTmpA = new THREE.Vector3();
const _anchorTmpB = new THREE.Vector3();
const _anchorQuat = new THREE.Quaternion();

function createGetAnchorWorldPos({ root, findBone }) {
  const getAnchorWorldPos = (anchorKind = 'mouth', targetPos = null) => {
    root.updateMatrixWorld(true);
    root.getWorldPosition(_anchorRootPos);

    if (targetPos && typeof targetPos.x === 'number' && typeof targetPos.z === 'number') {
      const dx = targetPos.x - _anchorRootPos.x;
      const dz = targetPos.z - _anchorRootPos.z;
      const len = Math.hypot(dx, dz);
      if (len > 1e-5) {
        _anchorFwd.set(dx / len, 0, dz / len);
      } else {
        root.getWorldQuaternion(_anchorQuat);
        _anchorFwd.set(0, 0, 1).applyQuaternion(_anchorQuat);
        _anchorFwd.y = 0;
        if (_anchorFwd.lengthSq() > 1e-8) _anchorFwd.normalize();
        else _anchorFwd.set(0, 0, 1);
      }
    } else {
      root.getWorldQuaternion(_anchorQuat);
      _anchorFwd.set(0, 0, 1).applyQuaternion(_anchorQuat);
      _anchorFwd.y = 0;
      if (_anchorFwd.lengthSq() > 1e-8) _anchorFwd.normalize();
      else _anchorFwd.set(0, 0, 1);
    }

    const kind = String(anchorKind || 'mouth').toLowerCase();
    const out = new THREE.Vector3();

    const resolveCenter = () => {
      const bBody = findBone('Body', 'Mid');
      if (bBody) {
        bBody.getWorldPosition(out);
      } else {
        out.copy(_anchorRootPos);
        out.y += 0.72;
      }
      return out;
    };

    const resolveMouth = () => {
      const bHead = findBone('Head');
      if (bHead) {
        bHead.getWorldPosition(out);
        out.addScaledVector(_anchorFwd, 0.36);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, 0.45);
        out.y += 0.78;
      }
      return out;
    };

    if (kind === 'ground') {
      out.copy(_anchorRootPos);
      out.y += 0.02;
      return out;
    }
    if (kind === 'center') {
      return resolveCenter();
    }
    if (kind === 'tail') {
      const bTail = findBone('Tail2', 'Tail', 'Tail1');
      if (bTail) {
        bTail.getWorldPosition(out);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, -0.42);
        out.y += 0.55;
      }
      return out;
    }
    if (kind === 'wing') {
      const bWingL = findBone('Wing.L', 'WingL');
      const bWingR = findBone('Wing.R', 'WingR');
      if (bWingL && bWingR) {
        bWingL.getWorldPosition(_anchorTmpA);
        bWingR.getWorldPosition(_anchorTmpB);
        out.copy(_anchorTmpA).add(_anchorTmpB).multiplyScalar(0.5);
        return out;
      }
      if (bWingL || bWingR) {
        (bWingL || bWingR).getWorldPosition(out);
        return out;
      }
      return resolveCenter();
    }
    if (kind === 'cannon') {
      const bCanL = findBone('Cannon.L', 'CannonL');
      const bCanR = findBone('Cannon.R', 'CannonR');
      if (bCanL && bCanR) {
        bCanL.getWorldPosition(_anchorTmpA);
        bCanR.getWorldPosition(_anchorTmpB);
        out.copy(_anchorTmpA).add(_anchorTmpB).multiplyScalar(0.5);
        return out;
      }
      if (bCanL || bCanR) {
        (bCanL || bCanR).getWorldPosition(out);
        return out;
      }
      return resolveMouth();
    }
    if (kind === 'hand' || kind === 'fist') {
      const bHand = findBone('Arm.R', 'ArmR', 'Vine.R', 'Fin.R', 'Arm.L', 'ArmL', 'Vine.L', 'Fin.L', 'Head');
      if (bHand) {
        bHand.getWorldPosition(out);
        out.addScaledVector(_anchorFwd, 0.38);
      } else {
        out.copy(_anchorRootPos).addScaledVector(_anchorFwd, 0.48);
        out.y += 0.72;
      }
      return out;
    }
    return resolveMouth();
  };
  return getAnchorWorldPos;
}

export { createGetAnchorWorldPos };
