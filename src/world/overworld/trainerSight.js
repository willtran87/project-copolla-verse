/**
 * Overworld: Trainer sight lines, line-of-sight checks, alert and approach walk.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import { TILE_CODES, worldToTile, getPokeredTile, isSolidPokeredTile } from '../../data/pokeredWorldGrid.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { distToSegment, getEffectiveGroundHeight, isCutTreeCleared } from './shared.js';

export const trainerSightMethods = {
  _clearTrainerApproach() {
    if (this._trainerApproach?.trainerEntity) {
      const t = this._trainerApproach.trainerEntity;
      if (t.alertSprite) t.alertSprite.visible = false;
      t.alertTimer = 0;
      t.inst?.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  },

  _checkTrainerSight(dt, elapsed, px, pz, cullSq) {
    if (this._trainerApproach) {
      const ap = this._trainerApproach;
      const t = ap.trainerEntity;
      if (!t || t.defeated || this._isTrainerRemoved(t)) {
        this._clearTrainerApproach();
        return;
      }

      const dx = px - t.x;
      const dz = pz - t.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        if (t.alertSprite) {
          t.alertSprite.visible = true;
          t.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        }
        t.inst?.update(dt);
        if (ap.timer <= 0) {
          ap.phase = dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
        return;
      }

      if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        if (t.alertSprite) {
          t.alertSprite.visible = true;
          t.alertSprite.position.y = 2.15;
        }
        const stopDist = 1.8;
        if (dist > stopDist + 0.05 && ap.walkTimer < 2.2) {
          const walkSpeed = 4.6;
          const step = Math.min(dist - stopDist, walkSpeed * dt);
          const ux = dx / dist;
          const uz = dz / dist;
          const nx = t.x + ux * step;
          const nz = t.z + uz * step;
          if (this._isTrainerWalkBlocked(t, nx, nz)) {
            // Can't walk through fences/trees/water: challenge from here.
            ap.phase = 'finish';
            return;
          }
          t.x = nx;
          t.z = nz;
          t.y = getEffectiveGroundHeight(t.x, t.z);
          t.yaw = Math.atan2(dx, dz);
          if (t.inst?.root) {
            t.inst.root.position.set(t.x, t.y, t.z);
            t.inst.root.rotation.y = t.yaw;
          }
          t.inst?.play('Walk');
          t.inst?.update(dt);
          if (t.obstacleRef) {
            t.obstacleRef.x = t.x;
            t.obstacleRef.z = t.z;
          }
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
          return;
        }
        ap.phase = 'finish';
      }

      if (ap.phase === 'finish') {
        if (dist > 1e-4) {
          t.yaw = Math.atan2(dx, dz);
          if (t.inst?.root) t.inst.root.rotation.y = t.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        if (t.alertSprite) t.alertSprite.visible = false;
        t.alertTimer = 0;
        t.inst?.play('Idle');
        const challenged = t.data;
        this._trainerApproach = null;
        this._trainerAlertPending = false;
        this.encounterCooldown = 2.5;
        if (typeof this.callbacks.onTrainerChallenge === 'function') {
          this.callbacks.onTrainerChallenge(challenged);
        } else {
          this.callbacks.onTriggerTrainerBattle?.(challenged);
        }
        return;
      }
    }

    for (let i = 0; i < this._nearbyTrainers.length; i++) {
      const t = this._nearbyTrainers[i];
      if (this._isTrainerRemoved(t)) continue;
      const dx = px - t.x;
      const dz = pz - t.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq || t.alertTimer > 0) {
        t.inst?.update(dt);
      }

      if (t.alertTimer > 0 && !this._trainerApproach) {
        t.alertTimer -= dt;
        if (t.alertTimer <= 0 && t.alertSprite) t.alertSprite.visible = false;
      }

      if (
        !t.defeated &&
        t.sightRange > 0 &&
        this.encounterCooldown <= 0 &&
        !this._trainerAlertPending
      ) {
        if (distSq <= t.sightRange * t.sightRange && distSq > 0.49) {
          const d = Math.sqrt(distSq);
          const fx = Math.sin(t.yaw);
          const fz = Math.cos(t.yaw);
          const dot = (dx * fx + dz * fz) / d;
          if (dot > 0.72 && this._hasLineOfSight(t.x, t.z, px, pz, t.obstacleRef)) {
            this._triggerTrainerSightAlert(t);
            return;
          }
        }
      }
    }
  },

  /** True if an approaching trainer stepping to (nx, nz) would enter a tile it can't walk on. */
  _isTrainerWalkBlocked(t, nx, nz) {
    const cur = worldToTile(t.x, t.z);
    const next = worldToTile(nx, nz);
    if (cur.tx === next.tx && cur.tz === next.tz) return false;
    const code = getPokeredTile(next.tx, next.tz);
    if (code === TILE_CODES.CUT_TREE) return !isCutTreeCleared(next.tx, next.tz, this.cutBushesCleared);
    const onWater = getPokeredTile(cur.tx, cur.tz) === TILE_CODES.WATER;
    return isSolidPokeredTile(next.tx, next.tz, { canSurf: onWater, canCut: false });
  },

  _hasLineOfSight(ax, az, bx, bz, ignoreObstacle = null) {
    const dx = bx - ax;
    const dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq < 1e-4) return true;

    const dist = Math.sqrt(segLenSq);
    const steps = Math.max(2, Math.ceil(dist / 0.55));
    // Water between two land points means the target is across a channel the trainer can't cross.
    const aT = worldToTile(ax, az);
    const bT = worldToTile(bx, bz);
    const waterBlocks =
      getPokeredTile(aT.tx, aT.tz) !== TILE_CODES.WATER && getPokeredTile(bT.tx, bT.tz) !== TILE_CODES.WATER;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = ax + dx * t;
      const sz = az + dz * t;
      const { tx, tz } = worldToTile(sx, sz);
      const code = getPokeredTile(tx, tz);
      if (
        code === TILE_CODES.TREE ||
        code === TILE_CODES.CLIFF ||
        code === TILE_CODES.BUILDING ||
        code === TILE_CODES.FENCE ||
        (waterBlocks && code === TILE_CODES.WATER) ||
        (code === TILE_CODES.CUT_TREE && !isCutTreeCleared(tx, tz, this.cutBushesCleared))
      ) {
        return false;
      }
    }

    const obsGrid = this._ensureObstacleGrid();
    const obsSeen = this._obstacleSeen;
    const stamp = this._nextSpatialStamp();
    const cs = this._spatialCellSize;
    const minCx = Math.floor((Math.min(ax, bx) - 1) / cs);
    const maxCx = Math.floor((Math.max(ax, bx) + 1) / cs);
    const minCz = Math.floor((Math.min(az, bz) - 1) / cs);
    const maxCz = Math.floor((Math.max(az, bz) + 1) / cs);

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = obsGrid.get((cx + 1024) * 2048 + (cz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const oi = bucket[bi];
          if (obsSeen[oi] === stamp) continue;
          obsSeen[oi] = stamp;

          const obs = this.obstacles[oi];
          if (!obs || obs === ignoreObstacle) continue;
          if (obs.isActive && !obs.isActive()) continue;
          if (Math.hypot(obs.x - ax, obs.z - az) < 0.72) continue;

          if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
            const minX = obs.x - obs.hw;
            const maxX = obs.x + obs.hw;
            const minZ = obs.z - obs.hd;
            const maxZ = obs.z + obs.hd;
            let tmin = 0;
            let tmax = 1;

            if (Math.abs(dx) < 1e-8) {
              if (ax < minX || ax > maxX) continue;
            } else {
              const invDx = 1 / dx;
              let t1 = (minX - ax) * invDx;
              let t2 = (maxX - ax) * invDx;
              if (t1 > t2) [t1, t2] = [t2, t1];
              tmin = Math.max(tmin, t1);
              tmax = Math.min(tmax, t2);
              if (tmin > tmax) continue;
            }

            if (Math.abs(dz) < 1e-8) {
              if (az < minZ || az > maxZ) continue;
            } else {
              const invDz = 1 / dz;
              let t1 = (minZ - az) * invDz;
              let t2 = (maxZ - az) * invDz;
              if (t1 > t2) [t1, t2] = [t2, t1];
              tmin = Math.max(tmin, t1);
              tmax = Math.min(tmax, t2);
              if (tmin > tmax) continue;
            }

            return false;
          }

          const r = obs.radius || 0;
          if (r < 0.4) continue;
          const d = distToSegment(obs.x, obs.z, ax, az, bx, bz);
          if (d < r * 0.92) {
            return false;
          }
        }
      }
    }
    return true;
  },

  _triggerTrainerSightAlert(t) {
    this._trainerAlertPending = true;
    input.releaseAll();
    this.trainer?.play('Idle');
    if (!t.inst) this._ensureEntityModel(t);

    // Record the post (position AND original facing) before turning towards the player, like the
    // indoor alert, so a trainer that returns to its post faces its original direction again.
    if (!t._approachHome) t._approachHome = { x: t.x, z: t.z, yaw: t.yaw };

    const dx = this.trainerPos.x - t.x;
    const dz = this.trainerPos.z - t.z;
    if (dx * dx + dz * dz > 1e-4) {
      t.yaw = Math.atan2(dx, dz);
      if (t.inst?.root) t.inst.root.rotation.y = t.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    if (t.alertSprite) {
      t.alertSprite.position.set(0, 2.15, 0);
      t.alertSprite.visible = true;
    }
    t.alertTimer = 3.0;
    t.inst?.play('Idle');

    if (typeof this.callbacks.onTrainerSpotted === 'function') {
      this.callbacks.onTrainerSpotted(t.data);
    } else {
      audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playEncounter?.();
    }

    const displayName = this._formatTrainerName(t.data);
    this.callbacks.onInteractionPrompt?.({
      kind: 'alert',
      id: t.data.id,
      label: `! ${displayName} spotted you!`,
    });

    this._trainerApproach = {
      trainerEntity: t,
      phase: 'alert',
      timer: 1.0,
      walkTimer: 0,
    };
  },
};
