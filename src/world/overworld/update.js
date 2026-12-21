/**
 * Overworld: Per-frame update loop (movement input, doors, encounters, cutscene ticking, animation).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { SPECIES } from '../../data/creatures.js';
import {
  TILE_SIZE,
  TILE_CODES,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
  isWalkableTileCode,
} from '../../data/pokeredWorldGrid.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { updateFishingLineGeometry } from '../../engine/playerProps.js';
import {
  getEncounterZoneById,
  getEncounterZoneByMapKey,
  rollPokeredEncounter,
  RED_OVERWORLD_WALK_SPEED,
  RED_OVERWORLD_BIKE_SPEED,
  RED_OVERWORLD_SPRINT_SPEED,
  getEffectiveGroundHeight,
} from './shared.js';

export const updateMethods = {
  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    if (this.cutscene?.isActive) {
      this.cutscene.update(dt, elapsed);
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.update(dt);

      const cpx = this.trainerPos.x;
      const cpz = this.trainerPos.z;
      const cullSq = this.animCullRadius * this.animCullRadius;
      for (let i = 0; i < this.npcEntities.length; i++) {
        const n = this.npcEntities[i];
        if (n.inst?.root?.visible && (n.x - cpx) ** 2 + (n.z - cpz) ** 2 <= cullSq) {
          n.inst.update(dt);
        }
      }
      for (let i = 0; i < this.storyEntities.length; i++) {
        const st = this.storyEntities[i];
        if (!st.inst?.root?.visible || st.isPedestal) continue;
        if ((st.x - cpx) ** 2 + (st.z - cpz) ** 2 <= cullSq) {
          st.inst.update(dt);
        }
      }
      for (let i = 0; i < this.trainerEntities.length; i++) {
        const t = this.trainerEntities[i];
        if (!t.inst?.root?.visible) continue;
        if ((t.x - cpx) ** 2 + (t.z - cpz) ** 2 <= cullSq) {
          t.inst.update(dt);
        }
      }
      for (let i = 0; i < this.staticEntities.length; i++) {
        const s = this.staticEntities[i];
        if (s.defeated || !s.inst?.root?.visible) continue;
        if ((s.x - cpx) ** 2 + (s.z - cpz) ** 2 <= cullSq) {
          s.inst.update(dt);
        }
      }
      for (let i = 0; i < this.wildCreatures.length; i++) {
        const w = this.wildCreatures[i];
        if (!w.alive || !w.inst?.root?.visible) continue;
        if ((w.pos.x - cpx) ** 2 + (w.pos.z - cpz) ** 2 <= cullSq) {
          w.inst.update(dt);
        }
      }

      const target = this.cutscene.cameraTarget || this.trainerPos;
      this.cameraYaw = 0;
      const camOffX =
        Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
      const camOffZ =
        Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
      const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;

      this._camDesiredPos.set(
        target.x + camOffX,
        target.y + camOffY,
        target.z + camOffZ
      );
      this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 8));
      this.camera.lookAt(target.x, target.y + 1.15, target.z);
      return;
    }

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this._guardCooldown = Math.max(0, this._guardCooldown - dt);
    this._pewterGuideCooldown = Math.max(0, this._pewterGuideCooldown - dt);
    this._cyclingWarnCooldown = Math.max(0, this._cyclingWarnCooldown - dt);

    if (this._ledgeJump) {
      const j = this._ledgeJump;
      j.t += dt / j.duration;
      if (j.t >= 1) {
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
        this.trainer.play(
          this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle'
        );
        this.vfx?.spawnBurst(
          this._scratchVec3.copy(this.trainerPos).setY(this.trainerPos.y + 0.25),
          'Normal',
          8,
          2.2,
          0.32
        );
      } else {
        this.trainerPos.x = THREE.MathUtils.lerp(j.startX, j.endX, j.t);
        this.trainerPos.z = THREE.MathUtils.lerp(j.startZ, j.endZ, j.t);
        this.trainerPos.y =
          THREE.MathUtils.lerp(j.startY, j.endY, j.t) + Math.sin(j.t * Math.PI) * 1.15;
        this.trainer.play(
          this.bikeActive && this.trainer.clips?.includes?.('Bike') ? 'Bike' : 'Run',
          { timeScale: 1.1 }
        );
      }
    } else if (!this._trainerAlertPending) {
      let forward = 0;
      let strafe = 0;
      if (input.isHeld('up')) forward += 1;
      if (input.isHeld('down')) forward -= 1;
      if (input.isHeld('left')) strafe -= 1;
      if (input.isHeld('right')) strafe += 1;

      const sprinting = input.isHeld('run');
      const moveSpeed = this.surfActive
        ? RED_OVERWORLD_WALK_SPEED
        : this.bikeActive
          ? RED_OVERWORLD_BIKE_SPEED
          : sprinting
            ? RED_OVERWORLD_SPRINT_SPEED
            : RED_OVERWORLD_WALK_SPEED;

      const camFwdX = -Math.sin(this.cameraYaw);
      const camFwdZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);

      let mx = camFwdX * forward + camRightX * strafe;
      let mz = camFwdZ * forward + camRightZ * strafe;
      const len = Math.hypot(mx, mz);

      const curPx = this.trainerPos.x;
      const curPz = this.trainerPos.z;
      const onCyclingRoad = !this.surfActive && this._isOnCyclingRoad(curPx, curPz);
      const cyclingDriftZ = onCyclingRoad && this.bikeActive && forward <= 0 ? 2.8 * dt : 0;

      if (len > 0.01 || cyclingDriftZ > 0) {
        if (len > 0.01) {
          mx /= len;
          mz /= len;
        } else {
          mx = 0;
          mz = 1;
        }

        const nx =
          len > 0.01
            ? this.trainerPos.x + mx * moveSpeed * dt
            : this.trainerPos.x;
        const nz =
          (len > 0.01
            ? this.trainerPos.z + mz * moveSpeed * dt
            : this.trainerPos.z) + cyclingDriftZ;
        const hopLedge =
          !this.surfActive && len > 0.01
            ? this._checkLedgeHop(
                this.trainerPos.x,
                this.trainerPos.z,
                nx,
                nz,
                mx,
                mz
              )
            : null;

        if (hopLedge) {
          const fx = hopLedge.dirX || 0;
          const fz = hopLedge.dirZ ?? 1;
          const tx = fz;
          const tz = -fx;
          const curT =
            (this.trainerPos.x - hopLedge.x) * tx +
            (this.trainerPos.z - hopLedge.z) * tz;
          const maxSpan = Math.max(0, hopLedge.halfWidth - 0.35);
          const clampedT = THREE.MathUtils.clamp(curT, -maxSpan, maxSpan);
          const landDist = 1.05 * TILE_SIZE;
          const rawLandX = hopLedge.x + tx * clampedT + fx * landDist;
          const rawLandZ = hopLedge.z + tz * clampedT + fz * landDist;
          const landTarget = this._resolveCollisions(
            rawLandX,
            rawLandZ,
            0.36,
            true
          );
          this._ledgeJump = {
            startX: this.trainerPos.x,
            startY: this.trainerPos.y,
            startZ: this.trainerPos.z,
            endX: landTarget.x,
            endY: getEffectiveGroundHeight(landTarget.x, landTarget.z, this.surfActive),
            endZ: landTarget.z,
            t: 0,
            duration: 0.52,
          };
          this.trainerYaw = Math.atan2(fx, fz);
          this.trainer.play(
            this.bikeActive && this.trainer.clips?.includes?.('Bike') ? 'Bike' : 'Run',
            { timeScale: 1.15 }
          );
          audio.playLedgeHop?.();
        } else {
          let targetX = nx;
          let targetZ = nz;
          let guardTriggered = false;

          // Guard barrier before starter: keep player in Pallet Town and block Route 1 north exit
          if (!this.hasStarter) {
            const nt = worldToTile(nx, nz);
            if (nt.tz < 236 || (nt.tz === 236 && nt.tx >= 59 && nt.tx <= 62 && nz < 79.0)) {
              targetZ = Math.max(targetZ, 79.2);
              guardTriggered = true;
            }
          }

          // Pewter City East Exit guide escort: stop player without Boulder Badge from entering Route 3
          if (
            !this.badges.has('boulder_badge') &&
            this._pewterGuideCooldown <= 0 &&
            !this.cutscene?.isActive &&
            mx > 0.05
          ) {
            const pewterGate = this.worldGateEntities.find(
              (g) => g.id === 'gate_pewter_east'
            );
            if (
              pewterGate &&
              Math.abs(nx - pewterGate.x) < 1.65 &&
              Math.abs(nz - pewterGate.z) < 3.6 &&
              nx > pewterGate.x - 1.55
            ) {
              this._pewterGuideCooldown = 2.0;
              input.releaseAll();
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.root.rotation.y = this.trainerYaw;
              this.trainer.play(
                this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle'
              );
              this.callbacks.onPewterGuideBlocked?.();
              return;
            }
          }

          if (!this.surfActive) {
            const tTile = worldToTile(targetX, targetZ);
            this._facingWater = getPokeredTile(tTile.tx, tTile.tz) === TILE_CODES.WATER;
          } else {
            this._facingWater = false;
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.36);

          if (
            !this.surfActive &&
            !this.bikeActive &&
            !this.keyItems.has('bicycle') &&
            this._isOnCyclingRoad(resolved.x, resolved.z)
          ) {
            if (this._cyclingWarnCooldown <= 0) {
              this._cyclingWarnCooldown = 2.5;
              audio.playBump?.();
              this.callbacks.onCyclingRoadBlocked?.();
            }
            if (!onCyclingRoad) {
              resolved.x = curPx;
              resolved.z = curPz;
            }
          }

          const movedDist = Math.hypot(
            resolved.x - this.trainerPos.x,
            resolved.z - this.trainerPos.z
          );
          const intendedDist = Math.hypot(
            nx - this.trainerPos.x,
            nz - this.trainerPos.z
          );
          const blockedDist = Math.hypot(resolved.x - targetX, resolved.z - targetZ);

          if (!guardTriggered && !this._facingWater && intendedDist > 0.001 && blockedDist > intendedDist * 0.55 && movedDist < intendedDist * 0.35) {
            audio.playBump?.();
          }

          this.trainerPos.x = resolved.x;
          this.trainerPos.z = resolved.z;

          if (
            !this.surfActive &&
            !this.bikeActive &&
            this.keyItems.has('bicycle') &&
            this._isOnCyclingRoad(this.trainerPos.x, this.trainerPos.z)
          ) {
            this.setBikeActive(true);
            this.callbacks.onBikeAutoMount?.(true);
          }

          if (this.surfActive) {
            const curT = worldToTile(this.trainerPos.x, this.trainerPos.z);
            const curCode = getPokeredTile(curT.tx, curT.tz);
            if (curCode === TILE_CODES.WATER) {
              this._surfEnteredWater = true;
            } else if (this._surfEnteredWater && isWalkableTileCode(curCode)) {
              this.setSurfActive(false);
              this.callbacks.onSurfStateChange?.(false);
            }
          }

          this.trainerPos.y = getEffectiveGroundHeight(
            this.trainerPos.x,
            this.trainerPos.z,
            this.surfActive
          );

          if (len > 0.01) {
            const targetYaw = Math.atan2(mx, mz);
            let diff = targetYaw - this.trainerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.trainerYaw += diff * Math.min(1, dt * 20);
          }

          if (this.bikeActive && this.trainer.clips?.includes?.('Bike')) {
            this.trainer.play('Bike', { timeScale: 1.15 });
          } else {
            this.trainer.play(this.bikeActive || sprinting ? 'Run' : 'Walk', {
              timeScale: this.bikeActive ? 1.25 : sprinting ? 1.15 : 1.0,
            });
          }

          if (this.bikeActive && movedDist > 0) {
            const wheelAngle = movedDist / 0.25;
            if (this._bikeFrontWheel) this._bikeFrontWheel.rotation.x += wheelAngle;
            if (this._bikeRearWheel) this._bikeRearWheel.rotation.x += wheelAngle;
            if (this._bikeCrank) this._bikeCrank.rotation.x += wheelAngle * 0.85;
          }

          if (guardTriggered) {
            input.releaseAll();
            if (this._guardCooldown <= 0) {
              this._guardCooldown = 1.6;
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.root.rotation.y = this.trainerYaw;
              this.trainer.play(
                this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle'
              );
              this.callbacks.onNoStarterBlocked?.();
              return;
            }
          }

          if (movedDist > 0) {
            this.stepAccum += movedDist;
            while (this.stepAccum >= 1.8) {
              this.stepAccum -= 1.8;
              this.callbacks.onPlayerStep?.();
            }
            this.poisonStepAccum += movedDist;
            while (this.poisonStepAccum >= TILE_SIZE * 4) {
              this.poisonStepAccum -= TILE_SIZE * 4;
              this.callbacks.onPoisonStep?.();
            }
          }

          const curT = worldToTile(this.trainerPos.x, this.trainerPos.z);
          const inWater = this.surfActive && getPokeredTile(curT.tx, curT.tz) === TILE_CODES.WATER;

          let encounterZone = null;
          if (inWater) {
            const curMap = getPokeredMapAt(curT.tx, curT.tz);
            // Same water-table routing as getEncounterZoneByMapKey (Cerulean/Route 24/Route 25 river).
            encounterZone =
              (curMap?.key && getEncounterZoneByMapKey?.(curMap.key, { isWater: true })) ||
              getEncounterZoneById('route_19_21_water');
          } else {
            encounterZone = this._getGrassPatchAt(this.trainerPos.x, this.trainerPos.z)?.zone || null;
          }

          if (movedDist > 0 && this.repelSteps > 0) {
            this.repelStepAccum += movedDist;
            while (this.repelStepAccum >= TILE_SIZE && this.repelSteps > 0) {
              this.repelStepAccum -= TILE_SIZE;
              this.repelSteps = Math.max(0, this.repelSteps - 1);
              this.callbacks.onRepelStep?.(this.repelSteps);
              if (this.repelSteps === 0) {
                this.repelStepAccum = 0;
                this.callbacks.onRepelWoreOff?.();
                break;
              }
            }
          }

          if (encounterZone && this.encounterCooldown <= 0) {
            this.grassStepAccum += movedDist;
            if (this.grassStepAccum > 4.6) {
              this.grassStepAccum = 0;
              const rateProb = Math.min(
                0.85,
                Math.max(0.18, ((encounterZone.encounterRate ?? 20) / 256) * 4.5)
              );
              if (Math.random() < rateProb) {
                const rolled = rollPokeredEncounter(encounterZone);
                let spId = rolled?.speciesId;
                let lvl = rolled?.level;
                if (!spId || !SPECIES[spId]) {
                  const validPool = (encounterZone.pool || []).filter((id) => Boolean(SPECIES[id]));
                  if (validPool.length > 0) {
                    spId = validPool[Math.floor(Math.random() * validPool.length)];
                    const minL = encounterZone.levelRange?.[0] ?? 3;
                    const maxL = encounterZone.levelRange?.[1] ?? minL;
                    lvl = minL + Math.floor(Math.random() * (maxL - minL + 1));
                  }
                }
                if (spId && SPECIES[spId]) {
                  const leadLvl =
                    typeof this.callbacks.getLeadLevel === 'function'
                      ? this.callbacks.getLeadLevel()
                      : this.leadLevel;
                  if (!(this.repelSteps > 0 && lvl < leadLvl)) {
                    this.encounterCooldown = 3.0;
                    this.callbacks.onTriggerEncounter?.(spId, lvl, null);
                    return;
                  }
                }
              }
            }
          } else if (!encounterZone) {
            this.grassStepAccum = Math.max(0, this.grassStepAccum - dt * 1.5);
          }
        }
      } else if (!this._fishingState) {
        this.trainer.play(
          this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle'
        );
      }
    } else if (!this._fishingState) {
      this.trainer.play(
        this.bikeActive && this.trainer.clips?.includes?.('BikeIdle') ? 'BikeIdle' : 'Idle'
      );
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    if (this.bikeMesh) {
      this.bikeMesh.visible = this.bikeActive && !this.surfActive && !this._fishingState;
    }

    if (this._fishingState) {
      this._updateFishingVisual(dt);
    }

    if (this.surfActive) {
      if (this.surfboardMesh) {
        this.surfboardMesh.visible = true;
        this.surfboardMesh.position.y = 0.04 + Math.sin(elapsed * 4.4) * 0.02;
      }
      if (this.surfRippleMesh) {
        this.surfRippleMesh.visible = true;
        const rs = 1.0 + Math.sin(elapsed * 5.2) * 0.14;
        this.surfRippleMesh.scale.set(rs, rs, 1);
      }
    }

    this._frameCount = (this._frameCount + 1) | 0;
    const cullRadius = this.animCullRadius;
    const cullSq = cullRadius * cullRadius;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    this._updateVisibilityCulling(false);
    if (
      this._nearbyDirty ||
      (this._frameCount % 30) === 0 ||
      this._nearbyLenSig !== this._computeNearbyLenSig()
    ) {
      this._rebuildNearbyLists(px, pz);
    }
    const frameCount = this._frameCount;
    const LOD_SQ = 26 * 26;
    this._grassSwayUniforms.uGrassTime.value = elapsed;
    this._grassSwayUniforms.uGrassSwayAmp.value = this.grassSwayEnabled ? 1.0 : 0.0;

    if (this.legendaryRing && this.legendaryRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 2.8) * 0.08;
      this.legendaryRing.scale.set(pulse, pulse, 1);
    }

    // Subtle zero-allocation animations: fluttering "J" pennants, neon marquee pulse, drifting Joe cloud
    if (this._animatedPennants.length > 0) {
      for (let i = 0; i < this._animatedPennants.length; i++) {
        const pen = this._animatedPennants[i];
        pen.pivot.rotation.y = Math.sin(elapsed * 3.8 + pen.phase) * 0.34;
      }
    }
    if (this._joeNeonMarqueeMats.length > 0) {
      const neonGlow = 0.78 + Math.sin(elapsed * 4.2) * 0.28;
      for (let i = 0; i < this._joeNeonMarqueeMats.length; i++) {
        this._joeNeonMarqueeMats[i].emissiveIntensity = neonGlow;
      }
    }
    if (this._joeSkyCloud) {
      const cl = this._joeSkyCloud;
      let cx = cl.grp.position.x + cl.speed * dt;
      if (cx > cl.maxX) cx = cl.minX;
      cl.grp.position.x = cx;
      cl.grp.position.y = cl.baseY + Math.sin(elapsed * 0.25) * 0.9;
    }

    // Check building Door Mats (never mid-ledge-hop)
    if (this.doorCooldown <= 0 && !this._trainerAlertPending && !this._ledgeJump) {
      const nearDoors = this._nearbyDoors;
      for (let i = 0; i < nearDoors.length; i++) {
        const d = nearDoors[i];
        if (d.doorId === 'cerulean_cave' && !this.hallOfFame) continue;
        const dcx = typeof d._cx === 'number' ? d._cx : d.x;
        const dcz = typeof d._cz === 'number' ? d._cz : d.z;
        const dhw = d._hw || 0;
        const dhd = d._hd || 0;
        const nx = Math.max(dcx - dhw, Math.min(dcx + dhw, px));
        const nz = Math.max(dcz - dhd, Math.min(dcz + dhd, pz));
        const ddx = px - nx;
        const ddz = pz - nz;
        if (ddx * ddx + ddz * ddz < 0.7225) {
          this.doorCooldown = 0.85;
          input.releaseAll();
          this.callbacks.onEnterInterior?.(d);
          return;
        }
      }
    }

    // Update NPCs, Story NPCs & Trainers (pre-filtered nearby lists; >26u gets 30 Hz anim LOD)
    const nearNpcs = this._nearbyNpcs;
    for (let i = 0; i < nearNpcs.length; i++) {
      const n = nearNpcs[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq) {
        if (distSq > LOD_SQ) {
          if (((frameCount + i) & 1) === 0) n.inst?.update(dt * 2);
        } else {
          n.inst?.update(dt);
        }
      }
    }
    const nearStory = this._nearbyStory;
    for (let i = 0; i < nearStory.length; i++) {
      const st = nearStory[i];
      if (st.departed || (st.isPedestal && st.collected)) continue;
      const dx = st.x - px;
      const dz = st.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > cullSq) continue;
      const lod = distSq > LOD_SQ;
      if (lod && ((frameCount + i) & 1) !== 0) continue;
      if (st.isPedestal) {
        if (st.inst?.root) {
          st.inst.root.position.y = st.baseY + Math.sin(elapsed * 2.8 + st.phase) * 0.08;
          st.inst.root.rotation.y = elapsed * 1.2 + st.phase;
        }
      } else {
        st.inst?.update(lod ? dt * 2 : dt);
      }
    }
    const nearGates = this._nearbyGates;
    for (let i = 0; i < nearGates.length; i++) {
      const g = nearGates[i];
      if (!g.blocked || !g.guardInst) continue;
      const dx = g.x - px;
      const dz = g.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq) {
        if (distSq > LOD_SQ) {
          if (((frameCount + i) & 1) === 0) g.guardInst.update(dt * 2);
        } else {
          g.guardInst.update(dt);
        }
      }
    }
    this._checkTrainerSight(dt, elapsed, px, pz, cullSq);

    // Animate collectible item orbs
    const nearOrbs = this._nearbyOrbs;
    for (let i = 0; i < nearOrbs.length; i++) {
      const o = nearOrbs[i];
      if (o.collected) continue;
      const odx = o.x - px;
      const odz = o.z - pz;
      if (odx * odx + odz * odz <= cullSq && o.inst?.root) {
        o.inst.root.position.y = o.baseY + Math.sin(elapsed * 3.0 + o.phase) * 0.12;
        o.inst.root.rotation.y += dt * 1.15;
      }
    }

    // Animate Static Copollamons (Snorlax, Articuno, Zapdos, Moltres, Mewtwo)
    const nearStatic = this._nearbyStatic;
    for (let i = 0; i < nearStatic.length; i++) {
      const s = nearStatic[i];
      if (s.defeated) continue;
      const sdx = s.x - px;
      const sdz = s.z - pz;
      const sdSq = sdx * sdx + sdz * sdz;
      if (sdSq <= cullSq) {
        const lod = sdSq > LOD_SQ;
        if (lod && ((frameCount + i) & 1) !== 0) continue;
        if (s.isFloating && s.inst?.root) {
          s.inst.root.position.y = s.baseY + Math.sin(elapsed * 2.2 + s._animIdx) * 0.18;
          s.inst.root.rotation.y = Math.sin(elapsed * 0.6 + s._animIdx) * 0.35;
        }
        s.inst?.update(lod ? dt * 2 : dt);
      }
    }

    {
      const pdx = px - this._promptLastX;
      const pdz = pz - this._promptLastZ;
      let pdyaw = this.trainerYaw - this._promptLastYaw;
      if (pdyaw < 0) pdyaw = -pdyaw;
      const settled =
        this._promptLastZone === this.currentZoneName &&
        pdx * pdx + pdz * pdz < 0.04 * 0.04 &&
        pdyaw < 0.04;
      if (!settled || (frameCount & 3) === 0) {
        this._promptLastX = px;
        this._promptLastZ = pz;
        this._promptLastYaw = this.trainerYaw;
        this._promptLastZone = this.currentZoneName;
        this._updateInteractionPrompt();
      }
    }

    const zTx = Math.floor(px / TILE_SIZE + 170);
    const zTz = Math.floor(pz / TILE_SIZE + 180);
    if (zTx !== this._lastZoneTx || zTz !== this._lastZoneTz) {
      this._lastZoneTx = zTx;
      this._lastZoneTz = zTz;
      this._lastZoneLabel = getPokeredMapAt(zTx, zTz)?.name || 'Copolla Region';
    }
    const zoneLabel = this._lastZoneLabel;
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures (dead ones respawn from _deadWild regardless of distance)
    let nearestWildLabel = null;
    let nearestDist = 999;

    const deadWild = this._deadWild;
    for (let i = deadWild.length - 1; i >= 0; i--) {
      const w = deadWild[i];
      if (w.alive) {
        deadWild[i] = deadWild[deadWild.length - 1];
        deadWild.pop();
        this._nearbyDirty = true;
        continue;
      }
      w.respawnTimer -= dt;
      if (w.respawnTimer <= 0) {
        w.alive = true;
        if (w.homePatch) {
          const p = w.homePatch;
          w.pos.set(
            p.x + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hw - 0.45),
            0,
            p.z + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hd - 0.45)
          );
        } else {
          w.pos.set(
            w.zone.center.x + (Math.random() - 0.5) * 3.6,
            0,
            w.zone.center.z + (Math.random() - 0.5) * 3.6
          );
        }
        w.pos.y = getEffectiveGroundHeight(w.pos.x, w.pos.z);
        if (w.inst?.root) {
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        } else {
          const rdx = w.pos.x - px;
          const rdz = w.pos.z - pz;
          if (this._inspectTopDown || rdx * rdx + rdz * rdz <= 68 * 68) {
            this._ensureEntityModel(w);
          }
        }
        deadWild[i] = deadWild[deadWild.length - 1];
        deadWild.pop();
        this._nearbyDirty = true;
      }
    }

    const nearWild = this._nearbyWild;
    for (let i = 0; i < nearWild.length; i++) {
      const w = nearWild[i];
      if (!w.alive) {
        if (!deadWild.includes(w)) deadWild.push(w);
        continue;
      }

      const wdx = w.pos.x - px;
      const wdz = w.pos.z - pz;
      const dSq = wdx * wdx + wdz * wdz;

      if (dSq <= cullSq && !(dSq > LOD_SQ && ((frameCount + i) & 1) !== 0)) {
        const wdt = dSq > LOD_SQ ? dt * 2 : dt;
        if (w.moving) {
          const dx = w.target.x - w.pos.x;
          const dz = w.target.z - w.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) {
            w.moving = false;
            w.waitTimer = 1.6 + Math.random() * 2.8;
            w.inst?.play('Idle');
          } else {
            const spd = 1.65;
            w.pos.x += (dx / d) * spd * wdt;
            w.pos.z += (dz / d) * spd * wdt;
            if (w.homePatch) {
              w.pos.x = THREE.MathUtils.clamp(
                w.pos.x,
                w.homePatch.x - Math.max(0.25, w.homePatch.hw - 0.35),
                w.homePatch.x + Math.max(0.25, w.homePatch.hw - 0.35)
              );
              w.pos.z = THREE.MathUtils.clamp(
                w.pos.z,
                w.homePatch.z - Math.max(0.25, w.homePatch.hd - 0.35),
                w.homePatch.z + Math.max(0.25, w.homePatch.hd - 0.35)
              );
            }
            w.pos.y = getEffectiveGroundHeight(w.pos.x, w.pos.z);
            if (w.inst?.root) {
              w.inst.root.position.copy(w.pos);
              w.inst.root.rotation.y = Math.atan2(dx, dz);
            }
            w.inst?.play('Walk');
          }
        } else {
          w.waitTimer -= wdt;
          w.inst?.play('Idle');
          if (w.waitTimer <= 0) {
            if (w.homePatch) {
              const p = w.homePatch;
              w.target.set(
                p.x + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hw - 0.4),
                0,
                p.z + (Math.random() - 0.5) * 2 * Math.max(0.3, p.hd - 0.4)
              );
            } else {
              const ang = Math.random() * Math.PI * 2;
              const r = Math.random() * Math.max(1.2, w.zone.radius - 1.5);
              w.target.set(
                w.zone.center.x + Math.cos(ang) * r,
                0,
                w.zone.center.z + Math.sin(ang) * r
              );
            }
            w.moving = true;
          }
        }
        w.inst?.update(wdt);
      }

      if (dSq < 33.64) {
        const dTrainer = Math.sqrt(dSq);
        if (dTrainer < 5.8 && dTrainer < nearestDist) {
          nearestDist = dTrainer;
          const spName = SPECIES[w.speciesId]?.name || w.speciesId;
          nearestWildLabel = `Wild ${spName} (Lv.${w.level})`;
        }
        if (
          dTrainer < 1.35 &&
          this.encounterCooldown <= 0 &&
          !this._trainerAlertPending &&
          !this._ledgeJump &&
          this._isInGrassPatch(px, pz)
        ) {
          // Repel applies to visible wild contacts too (same rule as the grass roll).
          const leadLvl =
            typeof this.callbacks.getLeadLevel === 'function'
              ? this.callbacks.getLeadLevel()
              : this.leadLevel;
          if (!(this.repelSteps > 0 && w.level < leadLvl)) {
            this.encounterCooldown = 3.0;
            this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
            return;
          }
        }
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

    if (this._inspectTopDown) {
      const h = this._inspectTopDown.height || 60;
      this.camera.position.set(px, this.trainerPos.y + h, pz + 0.01);
      this.camera.lookAt(px, this.trainerPos.y, pz);
      return;
    }

    this.cameraYaw = 0;
    const camOffX =
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffZ =
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;

    this._camDesiredPos.set(
      px + camOffX,
      this.trainerPos.y + camOffY,
      pz + camOffZ
    );
    this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 10));
    this.camera.lookAt(
      px,
      this.trainerPos.y + 1.15,
      pz
    );
  },

  _updateFishingVisual(dt) {
    const st = this._fishingState;
    if (!st || !this.fishingWaterGroup || !this._fishingBobber || !this._fishingLine) return;

    st.elapsed += dt;
    st.phaseElapsed += dt;

    if (!this._fishingTipWorld) this._fishingTipWorld = new THREE.Vector3();
    if (this.trainer?.root && this._fishingRodTip) {
      this.trainer.root.updateMatrixWorld(true);
      this._fishingRodTip.getWorldPosition(this._fishingTipWorld);
    } else {
      this._fishingTipWorld.copy(this.trainerPos).add(new THREE.Vector3(0, 1.35, 0));
    }

    const tipPos = this._fishingTipWorld;
    let lineSag = 0.06;

    if (st.phase === 'cast') {
      if (st.phaseElapsed < 0.32) {
        st.bobberPos.set(tipPos.x, tipPos.y - 0.18, tipPos.z);
        this._fishingBobber.rotation.set(0, 0, 0);
        if (this._fishingRipple) this._fishingRipple.visible = false;
        lineSag = 0.02;
      } else if (st.phaseElapsed < 0.68) {
        const u = Math.min(1, (st.phaseElapsed - 0.32) / 0.36);
        const ease = 1 - (1 - u) * (1 - u);
        st.bobberPos.lerpVectors(tipPos, st.bobberTarget, ease);
        st.bobberPos.y += Math.sin(Math.PI * u) * 0.95;
        this._fishingBobber.rotation.set(0.35 * (1 - u), 0, 0);
        if (this._fishingRipple) this._fishingRipple.visible = false;
        lineSag = 0.08 * (1 - u);
      } else {
        st.bobberPos.copy(st.bobberTarget);
        if (!st.splashFired) {
          st.splashFired = true;
          this.vfx?.spawnBurst(
            new THREE.Vector3(st.bobberTarget.x, st.bobberTarget.y + 0.14, st.bobberTarget.z),
            'Water',
            12,
            2.4,
            0.45
          );
        }
        this.setFishingPhase('wait');
        lineSag = 0.18;
      }
    } else if (st.phase === 'wait') {
      const bob = Math.sin(st.elapsed * 3.8) * 0.032;
      st.bobberPos.set(st.bobberTarget.x, st.bobberTarget.y + bob, st.bobberTarget.z);
      this._fishingBobber.rotation.set(
        Math.sin(st.elapsed * 2.1) * 0.1,
        0,
        Math.sin(st.elapsed * 2.6) * 0.14
      );
      if (this._fishingRipple) {
        this._fishingRipple.visible = true;
        const p = (st.elapsed * 0.75) % 1.0;
        const sc = 0.6 + p * 2.2;
        this._fishingRipple.position.set(
          st.bobberTarget.x,
          st.bobberTarget.y - 0.01,
          st.bobberTarget.z
        );
        this._fishingRipple.scale.set(sc, sc, 1);
        this._fishingRipple.material.opacity = (1 - p) * 0.65;
      }
      lineSag = 0.18;
    } else if (st.phase === 'bite') {
      const plunge = -0.09 + Math.sin(st.phaseElapsed * 28.0) * 0.06;
      st.bobberPos.set(st.bobberTarget.x, st.bobberTarget.y + plunge, st.bobberTarget.z);
      this._fishingBobber.rotation.set(
        Math.sin(st.phaseElapsed * 24.0) * 0.35,
        0,
        Math.cos(st.phaseElapsed * 30.0) * 0.42
      );
      if (this._fishingRipple) {
        this._fishingRipple.visible = true;
        const p = (st.phaseElapsed * 2.2) % 1.0;
        const sc = 0.8 + p * 3.2;
        this._fishingRipple.position.set(
          st.bobberTarget.x,
          st.bobberTarget.y - 0.01,
          st.bobberTarget.z
        );
        this._fishingRipple.scale.set(sc, sc, 1);
        this._fishingRipple.material.opacity = (1 - p) * 0.85;
      }
      st.biteSplashAccum += dt;
      if (st.biteSplashAccum >= 0.28) {
        st.biteSplashAccum -= 0.28;
        this.vfx?.spawnBurst(
          new THREE.Vector3(st.bobberTarget.x, st.bobberTarget.y + 0.16, st.bobberTarget.z),
          'Water',
          8,
          2.6,
          0.38
        );
      }
      lineSag = 0.02;
    }

    this._fishingBobber.position.copy(st.bobberPos);
    updateFishingLineGeometry(this._fishingLine, tipPos, st.bobberPos, lineSag);
  },
};
