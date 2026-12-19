// Battle PRESENTATION: The presenter seam the rules call during a move: opaque positions for VFX,
// clips, poses, choreography lookups and travel.
// Installed on BattleScene.prototype.
import * as THREE from 'three';
import { SPECIES } from '../../data/creatures.js';
import { audio } from '../../engine/audio.js';
import { animateSkillTrajectory, getSkillChoreography } from '../skillChoreography.js';
import {
  ARENA_ORIGIN,
  PLAYER_POS,
  WILD_POS,
  _tmpVecA,
  _tmpVecB,
  faceTargetYaw,
  DIRECT_PHYSICAL_HIT_JUICES,
} from './arenaConstants.js';

export const fxSeamMethods = {
  /** skipIntro: the foe's cry and send-out burst without any text pacing. */
  _playInstantWildSendOut() {
    const animOff = this.options?.battleAnims === false;
    audio.playCry?.(this.wildCreature.speciesId);
    const isLegendary =
      this.mode === 'legendary' || Boolean(SPECIES[this.wildCreature.speciesId]?.isLegendary);
    this.battleVfx?.playSendOut(
      _tmpVecA.set(WILD_POS.x, WILD_POS.y + 0.7, WILD_POS.z),
      this.wildCreature.type,
      { isLegendary, animOff }
    );
  },

  /** Arena base position of a side. */
  _sideBasePos(isPlayerSide) {
    return isPlayerSide ? PLAYER_POS : WILD_POS;
  },

  /** Shared scratch position: a side's base position raised by `yOffset`. */
  _sideFxPos(isPlayerSide, yOffset) {
    const base = isPlayerSide ? PLAYER_POS : WILD_POS;
    return _tmpVecA.set(base.x, base.y + yOffset, base.z);
  },

  /** Shared scratch position: a model's current position raised by `yOffset` (slot 1 = 2nd scratch). */
  _modelFxPos(model, yOffset, slot = 0) {
    const v = slot === 1 ? _tmpVecB : _tmpVecA;
    v.copy(model.root.position);
    v.y += yOffset;
    return v;
  },

  /** Impact point on the defender for this attack. */
  _attackTargetPos(defModel) {
    const toPos = this._moveToPos.copy(defModel.root.position);
    toPos.y += 0.75;
    return toPos;
  },

  _playClipOnce(model, clip, opts = {}) {
    model?.play?.(clip, { loop: THREE.LoopOnce, ...opts });
  },

  /** Generic flinch clip (confusion self-hit, disobedience). */
  _playHitClip(model) {
    model?.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
  },

  /** The move's cast clip from its choreography. */
  _playCastClip(model, choreo) {
    model?.play?.(choreo.clip, { loop: THREE.LoopOnce, clampWhenFinished: false, timeScale: choreo.timeScale });
  },

  /** Raise (Fly), sink (Dig) or ground a model. Returns false when there is no model. */
  _setModelElevation(model, pose) {
    if (!model?.root) return false;
    const dy = pose === 'fly' ? 1.15 : pose === 'dig' ? -0.55 : 0.02;
    model.root.position.y = ARENA_ORIGIN.y + dy;
    return true;
  },

  /** Undo a locked-move pose (Fly/Dig): visible and back on the ground. */
  _resetModelPose(model) {
    if (model?.root) {
      model.root.visible = true;
      model.root.position.y = ARENA_ORIGIN.y + 0.02;
    }
  },

  /** Clip/juice/anchor choreography for a move. */
  _choreoFor(move) {
    return getSkillChoreography(move);
  },

  /** VFX archetype + style of a move (drives the matching sound effects). */
  _classifyMoveVfx(move) {
    return (
      this.battleVfx?.classifyMove?.(move) || {
        archetype: 'heavy_strike',
        style: move.type || 'Normal',
      }
    );
  },

  _animateAttackTravel(atkModel, defModel, atkBasePos, defBasePos, travelStyle, phase, animOff) {
    return animateSkillTrajectory(atkModel, defModel, atkBasePos, defBasePos, travelStyle, phase, animOff);
  },

  /** Return attacker (and defender) to their pads after an attack, facing each other. */
  async _restoreAttackPositions(atkModel, defModel, atkBasePos, defBasePos, travelStyle, animOff) {
    if (travelStyle !== 'none') {
      await animateSkillTrajectory(atkModel, defModel, atkBasePos, defBasePos, travelStyle, 'return', animOff);
    }
    if (atkModel?.root && atkBasePos) {
      atkModel.root.position.copy(atkBasePos);
      faceTargetYaw(atkModel.root, atkBasePos, defBasePos);
    }
    if (defModel?.root && defBasePos) {
      defModel.root.position.copy(defBasePos);
      faceTargetYaw(defModel.root, defBasePos, atkBasePos);
    }
  },

  /** Play defender hit reaction without letting the generic Hit clip fight specialized hit juices. */
  _playDefHitReaction(defModel, hitJuice, allowHitClip = true) {
    if (!defModel) return;
    const resolved = hitJuice || 'hit';
    const useHitClip = allowHitClip && DIRECT_PHYSICAL_HIT_JUICES.has(resolved);
    if (useHitClip) {
      defModel.play?.('Hit', { loop: THREE.LoopOnce, clampWhenFinished: false });
    } else {
      defModel.play?.('Idle', { keepJuice: true });
    }
    defModel.triggerJuice?.(resolved);
  },

  /** Resolve live world-space spawn origin from attacker's anatomical anchor bone, keeping contact spawns ahead of root. */
  _resolveMoveFromPos(atkModel, anchorKind = 'mouth', atkBasePos = null, toPos = null, minForward = 0) {
    const resolvedAnchor = anchorKind || 'mouth';
    const rawPos = atkModel?.getAnchorWorldPos?.(resolvedAnchor, toPos);
    const pos = this._moveFromPos;
    if (!rawPos || !Number.isFinite(rawPos.x) || !Number.isFinite(rawPos.y) || !Number.isFinite(rawPos.z)) {
      const base = atkModel?.root?.position || atkBasePos || PLAYER_POS;
      pos.copy(base);
      pos.y += resolvedAnchor === 'ground' ? 0.02 : 0.75;
    } else {
      pos.copy(rawPos);
    }

    if (minForward > 0 && toPos) {
      const rootPos = atkModel?.root?.position || atkBasePos;
      if (rootPos) {
        const horiz = _tmpVecA.set(toPos.x - rootPos.x, 0, toPos.z - rootPos.z);
        const horizLen = horiz.length();
        if (horizLen > 1e-4) {
          horiz.divideScalar(horizLen);
          const proj = (pos.x - rootPos.x) * horiz.x + (pos.z - rootPos.z) * horiz.z;
          if (proj < minForward) {
            const push = minForward - proj;
            pos.x += horiz.x * push;
            pos.z += horiz.z * push;
          }
        }
      }
    }
    return pos;
  },

  _isContactMove(move) {
    if (!move || move.category !== 'physical') return false;
    const key = `${move.id || ''} ${move.name || ''} ${move.vfx || ''}`;
    return !/rock|throw|beam|stone|slide|quake|fissure|explode|selfdestruct|explosion|barrage|seed|pin|spike|egg|sand|mud|sludge|bone/i.test(
      key
    );
  },
};
