/**
 * Overworld: Player movement: bike/surf state, tile solidity, spatial grids, ledge hops, collision resolution.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import {
  TILE_SIZE,
  WORLD_BOUNDS,
  TILE_CODES,
  POKERED_LEDGES,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
  isSolidPokeredTile,
} from '../../data/pokeredWorldGrid.js';
import { SEA_Y, getEffectiveGroundHeight, isCutTreeCleared, canWalkAt } from './shared.js';
import { ROD_VISUAL_PALETTES } from '../../engine/playerProps.js';

export { ROD_VISUAL_PALETTES };

export const movementMethods = {
  setBikeActive(active) {
    this.bikeActive = Boolean(active);
    if (this.bikeActive) {
      if (this._fishingState) {
        this.stopFishingVisual?.();
      }
      if (this.surfActive) {
        this.surfActive = false;
        this._surfEnteredWater = false;
        if (this.surfboardMesh) this.surfboardMesh.visible = false;
        if (this.surfRippleMesh) this.surfRippleMesh.visible = false;
      }
    }
    if (this.bikeMesh) {
      this.bikeMesh.visible = this.bikeActive && !this.surfActive && !this._fishingState;
    }
    if (this.trainer && !this._fishingState) {
      const idleClip =
        this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle';
      this.trainer.play(idleClip, { fade: 0.14 });
    }
  },

  setSurfActive(active) {
    const next = Boolean(active);
    this.surfActive = next;
    if (next) {
      this.bikeActive = false;
      if (this.bikeMesh) this.bikeMesh.visible = false;
      const curTile = worldToTile(this.trainerPos.x, this.trainerPos.z);
      if (getPokeredTile(curTile.tx, curTile.tz) === TILE_CODES.WATER) {
        this._surfEnteredWater = true;
      } else {
        this._surfEnteredWater = false;
        // Nudge onto adjacent water along facing direction if launching from shoreline
        const fx = Math.sin(this.trainerYaw);
        const fz = Math.cos(this.trainerYaw);
        // March forward in small steps; abort at the first solid non-water tile
        // (fence, tree, cut tree, ledge, building) so Surf can't hop through obstacles.
        for (let dist = 0.35; dist <= 3.2 + 1e-6; dist += 0.35) {
          const wx = this.trainerPos.x + fx * dist;
          const wz = this.trainerPos.z + fz * dist;
          const wt = worldToTile(wx, wz);
          if (wt.tx === curTile.tx && wt.tz === curTile.tz) continue;
          const code = getPokeredTile(wt.tx, wt.tz);
          if (code !== TILE_CODES.WATER && this._isTileSolid(wt.tx, wt.tz)) break;
          if (code === TILE_CODES.WATER) {
            this.trainerPos.x = wx;
            this.trainerPos.z = wz;
            this._surfEnteredWater = true;
            this.vfx?.spawnBurst(
              new THREE.Vector3(wx, SEA_Y + 0.35, wz),
              'Water',
              18,
              3.5,
              0.55
            );
            break;
          }
        }
      }
    } else {
      this._surfEnteredWater = false;
    }

    if (this.surfboardMesh) this.surfboardMesh.visible = this.surfActive;
    if (this.surfRippleMesh) this.surfRippleMesh.visible = this.surfActive;
    if (this.bikeMesh) {
      this.bikeMesh.visible = this.bikeActive && !this.surfActive && !this._fishingState;
    }

    this.trainerPos.y = getEffectiveGroundHeight(
      this.trainerPos.x,
      this.trainerPos.z,
      this.surfActive
    );
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  },

  _findFishingTarget() {
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    const fx = Math.sin(this.trainerYaw);
    const fz = Math.cos(this.trainerYaw);

    // 1. Scan straight ahead along Joe's current facing vector
    for (let dist = 1.6; dist <= 3.6 + 1e-6; dist += 0.4) {
      const wx = px + fx * dist;
      const wz = pz + fz * dist;
      const wt = worldToTile(wx, wz);
      if (getPokeredTile(wt.tx, wt.tz) === TILE_CODES.WATER) {
        const targetDist = Math.max(2.2, Math.min(2.8, dist + 0.4));
        return {
          x: px + fx * targetDist,
          z: pz + fz * targetDist,
          yaw: this.trainerYaw,
        };
      }
    }

    // 2. Scan 8 radial directions for nearest water tile and turn Joe to face it
    for (let dist = 1.2; dist <= 3.6 + 1e-6; dist += 0.4) {
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const dx = Math.sin(ang);
        const dz = Math.cos(ang);
        const wx = px + dx * dist;
        const wz = pz + dz * dist;
        const wt = worldToTile(wx, wz);
        if (getPokeredTile(wt.tx, wt.tz) === TILE_CODES.WATER) {
          const targetDist = Math.max(2.2, Math.min(2.8, dist + 0.4));
          return {
            x: px + dx * targetDist,
            z: pz + dz * targetDist,
            yaw: Math.atan2(dx, dz),
          };
        }
      }
    }

    // 3. Fallback (e.g. surfing or zone-name fallback): cast straight ahead
    return {
      x: px + fx * 2.4,
      z: pz + fz * 2.4,
      yaw: this.trainerYaw,
    };
  },

  startFishingVisual(rodId = 'old_rod') {
    if (this.bikeActive && !this.surfActive) {
      this.setBikeActive(false);
    }

    const palette = ROD_VISUAL_PALETTES[rodId] || ROD_VISUAL_PALETTES.old_rod;
    if (this._fishingRodPoleMat) this._fishingRodPoleMat.color.setHex(palette.pole);
    if (this._fishingRodAccentMat) this._fishingRodAccentMat.color.setHex(palette.accent);

    const target = this._findFishingTarget();
    this.trainerYaw = target.yaw;
    if (this.trainer?.root) {
      this.trainer.root.rotation.y = this.trainerYaw;
    }

    const waterY = SEA_Y + 0.04;
    this._fishingState = {
      phase: 'cast',
      rodId,
      elapsed: 0,
      phaseElapsed: 0,
      bobberTarget: new THREE.Vector3(target.x, waterY, target.z),
      bobberPos: new THREE.Vector3(target.x, waterY, target.z),
      splashFired: false,
      biteSplashAccum: 0,
    };

    if (this.bikeMesh) this.bikeMesh.visible = false;
    if (this.fishingRodGroup) this.fishingRodGroup.visible = true;
    if (this.fishingWaterGroup) this.fishingWaterGroup.visible = true;
    if (this._fishingRipple) this._fishingRipple.visible = false;
    if (this._fishingBobber) {
      this._fishingBobber.visible = true;
      this._fishingBobber.position.copy(this._fishingState.bobberPos);
      this._fishingBobber.rotation.set(0, 0, 0);
    }

    if (this.trainer) {
      if (this.trainer.clips?.includes?.('FishCast')) {
        this.trainer.play('FishCast', {
          loop: THREE.LoopOnce,
          clampWhenFinished: true,
          fade: 0.1,
        });
      } else {
        this.trainer.play('Idle');
      }
    }
  },

  setFishingPhase(phase) {
    const st = this._fishingState;
    if (!st) return;
    st.phase = phase;
    st.phaseElapsed = 0;

    if (phase === 'wait') {
      if (this.trainer?.clips?.includes?.('FishHold')) {
        this.trainer.play('FishHold', { fade: 0.16 });
      }
      if (this._fishingRipple) this._fishingRipple.visible = true;
    } else if (phase === 'bite') {
      st.biteSplashAccum = 0;
      if (this.trainer?.clips?.includes?.('FishBite')) {
        this.trainer.play('FishBite', { fade: 0.08 });
      }
      if (this._fishingRipple) this._fishingRipple.visible = true;
      this.vfx?.spawnBurst(
        new THREE.Vector3(st.bobberTarget.x, st.bobberTarget.y + 0.18, st.bobberTarget.z),
        'Water',
        16,
        3.0,
        0.5
      );
    }
  },

  stopFishingVisual() {
    this._fishingState = null;
    if (this.fishingRodGroup) this.fishingRodGroup.visible = false;
    if (this.fishingWaterGroup) this.fishingWaterGroup.visible = false;
    if (this.bikeMesh) {
      this.bikeMesh.visible = this.bikeActive && !this.surfActive;
    }
    if (this.trainer) {
      const idleClip =
        this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle';
      this.trainer.play(idleClip, { fade: 0.14 });
    }
  },

  _isOnCyclingRoad(x, z) {
    const { tx, tz } = worldToTile(x, z);
    const mapInfo = getPokeredMapAt(tx, tz);
    const key = mapInfo?.key;
    if (key === 'Route17') return true;
    const code = getPokeredTile(tx, tz);
    if (code === TILE_CODES.BRIDGE && (key === 'Route16' || key === 'Route18')) return true;
    if (key === 'Route16' && tx < 127) return true;
    if (key === 'Route18' && tx < 127) return true;
    return false;
  },

  _isTileSolid(tx, tz, ignoreLedges = false) {
    const code = getPokeredTile(tx, tz);
    if (
      ignoreLedges &&
      (code === TILE_CODES.LEDGE_DOWN ||
        code === TILE_CODES.LEDGE_LEFT ||
        code === TILE_CODES.LEDGE_RIGHT)
    ) {
      return false;
    }
    if (code === TILE_CODES.CUT_TREE) {
      return !isCutTreeCleared(tx, tz, this.cutBushesCleared);
    }
    return isSolidPokeredTile(tx, tz, { canSurf: this.surfActive, canCut: false });
  },

  _nextSpatialStamp() {
    this._spatialStamp = (this._spatialStamp + 1) >>> 0;
    if (this._spatialStamp === 0) {
      if (this._obstacleSeen) this._obstacleSeen.fill(0);
      if (this._ledgeSeen) this._ledgeSeen.fill(0);
      this._spatialStamp = 1;
    }
    return this._spatialStamp;
  },

  _insertRectToGrid(grid, idx, minX, maxX, minZ, maxZ) {
    const cs = this._spatialCellSize;
    const cMinX = Math.floor(minX / cs);
    const cMaxX = Math.floor(maxX / cs);
    const cMinZ = Math.floor(minZ / cs);
    const cMaxZ = Math.floor(maxZ / cs);
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = (cx + 1024) * 2048 + (cz + 1024);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(idx);
      }
    }
  },

  _removeRectFromGrid(grid, idx, minX, maxX, minZ, maxZ) {
    const cs = this._spatialCellSize;
    const cMinX = Math.floor(minX / cs);
    const cMaxX = Math.floor(maxX / cs);
    const cMinZ = Math.floor(minZ / cs);
    const cMaxZ = Math.floor(maxZ / cs);
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const key = (cx + 1024) * 2048 + (cz + 1024);
        const bucket = grid.get(key);
        if (!bucket) continue;
        const pos = bucket.indexOf(idx);
        if (pos !== -1) {
          bucket[pos] = bucket[bucket.length - 1];
          bucket.pop();
        }
      }
    }
  },

  _ensureLedgeGrid() {
    if (this._ledgeGrid) return this._ledgeGrid;
    const grid = new Map();
    for (let i = 0; i < POKERED_LEDGES.length; i++) {
      const ledge = POKERED_LEDGES[i];
      const fx = ledge.dirX || 0;
      const fz = ledge.dirZ ?? 1;
      const th = (ledge.thickness || 0.45) + 1.0;
      const hw = ledge.halfWidth + 0.5;
      const hx = Math.abs(fz) * hw + Math.abs(fx) * th;
      const hz = Math.abs(fx) * hw + Math.abs(fz) * th;
      this._insertRectToGrid(grid, i, ledge.x - hx, ledge.x + hx, ledge.z - hz, ledge.z + hz);
    }
    this._ledgeGrid = grid;
    this._ledgeSeen = new Uint32Array(POKERED_LEDGES.length);
    return grid;
  },

  _ensureObstacleGrid() {
    if (!this._obstacleGrid || this._obstacleGridCount !== this.obstacles.length) {
      const grid = new Map();
      const dynamic = [];
      const len = this.obstacles.length;
      for (let i = 0; i < len; i++) {
        const obs = this.obstacles[i];
        if (!obs) continue;
        const hasBox = typeof obs.hw === 'number' && typeof obs.hd === 'number';
        const hx = hasBox ? obs.hw : obs.radius || 0.5;
        const hz = hasBox ? obs.hd : obs.radius || 0.5;
        this._insertRectToGrid(grid, i, obs.x - hx, obs.x + hx, obs.z - hz, obs.z + hz);
        if (obs.dynamic) {
          obs._gx = obs.x;
          obs._gz = obs.z;
          dynamic.push(i);
        }
      }
      this._obstacleGrid = grid;
      this._obstacleGridCount = len;
      this._obstacleSeen = new Uint32Array(len);
      this._dynamicObstacles = dynamic;
      return grid;
    }

    const dyn = this._dynamicObstacles;
    for (let i = 0; i < dyn.length; i++) {
      const idx = dyn[i];
      const obs = this.obstacles[idx];
      if (!obs || (obs.x === obs._gx && obs.z === obs._gz)) continue;
      const hasBox = typeof obs.hw === 'number' && typeof obs.hd === 'number';
      const hx = hasBox ? obs.hw : obs.radius || 0.5;
      const hz = hasBox ? obs.hd : obs.radius || 0.5;
      this._removeRectFromGrid(
        this._obstacleGrid,
        idx,
        obs._gx - hx,
        obs._gx + hx,
        obs._gz - hz,
        obs._gz + hz
      );
      this._insertRectToGrid(
        this._obstacleGrid,
        idx,
        obs.x - hx,
        obs.x + hx,
        obs.z - hz,
        obs.z + hz
      );
      obs._gx = obs.x;
      obs._gz = obs.z;
    }
    return this._obstacleGrid;
  },

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    const ledgeGrid = this._ensureLedgeGrid();
    const ledgeSeen = this._ledgeSeen;
    const stamp = this._nextSpatialStamp();
    const cs = this._spatialCellSize;
    const cx = Math.floor(nx / cs);
    const cz = Math.floor(nz / cs);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = ledgeGrid.get((cx + dx + 1024) * 2048 + (cz + dz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const li = bucket[bi];
          if (ledgeSeen[li] === stamp) continue;
          ledgeSeen[li] = stamp;

          const ledge = POKERED_LEDGES[li];
          const fx = ledge.dirX || 0;
          const fz = ledge.dirZ ?? 1;
          const tx = fz;
          const tz = -fx;

          const moveDot = mx * fx + mz * fz;
          if (moveDot <= 0.25) continue;

          const nextAlongT = (nx - ledge.x) * tx + (nz - ledge.z) * tz;
          if (Math.abs(nextAlongT) > ledge.halfWidth + 0.15) continue;

          const prevAlongF = (px - ledge.x) * fx + (pz - ledge.z) * fz;
          const nextAlongF = (nx - ledge.x) * fx + (nz - ledge.z) * fz;
          if (
            prevAlongF >= -1.35 &&
            prevAlongF <= -0.5 &&
            nextAlongF >= -1.15 &&
            nextAlongF <= 0.1
          ) {
            return ledge;
          }
        }
      }
    }
    return null;
  },

  _resolveCollisions(x, z, playerRad = 0.36, ignoreLedges = false) {
    let rx = Math.max(WORLD_BOUNDS.minX + playerRad, Math.min(WORLD_BOUNDS.maxX - playerRad, x));
    let rz = Math.max(WORLD_BOUNDS.minZ + playerRad, Math.min(WORLD_BOUNDS.maxZ - playerRad, z));

    // Fast 3x3 neighborhood tile-AABB push-out (2 passes prevent inner-corner wedging)
    const half = TILE_SIZE * 0.5;
    const expand = half + playerRad;
    for (let pass = 0; pass < 2; pass++) {
      const centerTx = Math.floor(rx / TILE_SIZE + 170);
      const centerTz = Math.floor(rz / TILE_SIZE + 180);
      for (let dtz = -1; dtz <= 1; dtz++) {
        for (let dtx = -1; dtx <= 1; dtx++) {
          const ntx = centerTx + dtx;
          const ntz = centerTz + dtz;
          if (!this._isTileSolid(ntx, ntz, ignoreLedges)) continue;
          const tcx = (ntx + 0.5 - 170) * TILE_SIZE;
          const tcz = (ntz + 0.5 - 180) * TILE_SIZE;
          const dx = rx - tcx;
          const dz = rz - tcz;
          if (Math.abs(dx) < expand && Math.abs(dz) < expand) {
            const overlapX = expand - Math.abs(dx);
            const overlapZ = expand - Math.abs(dz);
            if (overlapX < overlapZ) {
              rx = tcx + (dx >= 0 ? expand : -expand);
            } else {
              rz = tcz + (dz >= 0 ? expand : -expand);
            }
          }
        }
      }
    }

    const cs = this._spatialCellSize;
    if (!ignoreLedges) {
      const ledgeGrid = this._ensureLedgeGrid();
      const ledgeSeen = this._ledgeSeen;
      const lStamp = this._nextSpatialStamp();
      const lcx = Math.floor(rx / cs);
      const lcz = Math.floor(rz / cs);

      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const bucket = ledgeGrid.get((lcx + dx + 1024) * 2048 + (lcz + dz + 1024));
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const li = bucket[bi];
            if (ledgeSeen[li] === lStamp) continue;
            ledgeSeen[li] = lStamp;

            const ledge = POKERED_LEDGES[li];
            const fx = ledge.dirX || 0;
            const fz = ledge.dirZ ?? 1;
            const tx = fz;
            const tz = -fx;
            const alongT = (rx - ledge.x) * tx + (rz - ledge.z) * tz;
            if (Math.abs(alongT) <= ledge.halfWidth + playerRad * 0.5) {
              const alongF = (rx - ledge.x) * fx + (rz - ledge.z) * fz;
              const minFDist = (ledge.thickness || 0.45) + playerRad;
              if (Math.abs(alongF) < minFDist) {
                const prevAlongF =
                  (this.trainerPos.x - ledge.x) * fx + (this.trainerPos.z - ledge.z) * fz;
                const targetAlongF = prevAlongF >= 0 ? minFDist : -minFDist;
                const deltaF = targetAlongF - alongF;
                rx += fx * deltaF;
                rz += fz * deltaF;
              }
            }
          }
        }
      }
    }

    const obsGrid = this._ensureObstacleGrid();
    const obsSeen = this._obstacleSeen;
    const oStamp = this._nextSpatialStamp();
    const ocx = Math.floor(rx / cs);
    const ocz = Math.floor(rz / cs);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = obsGrid.get((ocx + dx + 1024) * 2048 + (ocz + dz + 1024));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const oi = bucket[bi];
          if (obsSeen[oi] === oStamp) continue;
          obsSeen[oi] = oStamp;

          const obs = this.obstacles[oi];
          if (!obs || (obs.isActive && !obs.isActive())) continue;
          if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
            const expandW = obs.hw + playerRad;
            const expandD = obs.hd + playerRad;
            const odx = rx - obs.x;
            const odz = rz - obs.z;
            if (Math.abs(odx) < expandW && Math.abs(odz) < expandD) {
              const overlapX = expandW - Math.abs(odx);
              const overlapZ = expandD - Math.abs(odz);
              if (overlapX < overlapZ) {
                rx = obs.x + (odx >= 0 ? expandW : -expandW);
              } else {
                rz = obs.z + (odz >= 0 ? expandD : -expandD);
              }
            }
            continue;
          }
          const odx = rx - obs.x;
          const odz = rz - obs.z;
          const d = Math.hypot(odx, odz);
          const minD = obs.radius + playerRad;
          if (d < minD && d > 1e-4) {
            rx = obs.x + (odx / d) * minD;
            rz = obs.z + (odz / d) * minD;
          }
        }
      }
    }

    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const dx = rx - stat.x;
      const dz = rz - stat.z;
      const d = Math.hypot(dx, dz);
      const statRad = stat.speciesId === 'snorlaxjoe' ? 1.5 : 0.75;
      const minD = statRad + playerRad;
      if (d < minD && d > 1e-4) {
        rx = stat.x + (dx / d) * minD;
        rz = stat.z + (dz / d) * minD;
      }
    }

    // Prevent stepping onto non-walkable tiles
    if (!canWalkAt(rx, rz, this.surfActive, this.cutBushesCleared)) {
      if (canWalkAt(rx, this.trainerPos.z, this.surfActive, this.cutBushesCleared)) {
        rz = this.trainerPos.z;
      } else if (canWalkAt(this.trainerPos.x, rz, this.surfActive, this.cutBushesCleared)) {
        rx = this.trainerPos.x;
      } else {
        rx = this.trainerPos.x;
        rz = this.trainerPos.z;
      }
    }

    this._resolvedPos.x = rx;
    this._resolvedPos.z = rz;
    return this._resolvedPos;
  },
};
