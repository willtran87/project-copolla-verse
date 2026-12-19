/**
 * InteriorManager methods — Per-frame update: player movement, tile rules (spin/stop tiles, warp pads), step counters
 * (encounters, poison, Safari), entity animation, interaction prompt, and room collision resolution.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import { SPECIES } from '../../data/creatures.js';
import {
  getDungeonEncounterZone,
  getEncounterZoneById,
  rollPokeredEncounter,
} from '../../data/kantoEncounters.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';
import { hmGateLabel } from '../../data/hmGates.js';
import { tileToLocal, localToTile } from '../dungeonBuilder.js';
import {
  formatTrainerName,
  TRAINERS,
  STAGE_Y,
  PLAYER_RADIUS,
  SPIN_TILE_DIRS,
  ENTITY_ANIM_CULL_DIST_SQ,
  DUNGEON_PLAYER_RADIUS,
} from './shared.js';

export const updateMethods = {
  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.warpCooldown = Math.max(0, this.warpCooldown - dt);
    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this._spinCooldown = Math.max(0, this._spinCooldown - dt);
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;

    this._frameCount = (this._frameCount + 1) | 0;
    if (this.cutscene?.isActive) {
      this.cutscene.update(dt, elapsed);
      if (this.trainer?.root) {
        this.trainer.root.position.y = STAGE_Y;
        this.trainerPos.copy(this.trainer.root.position);
        this.trainerYaw = this.trainer.root.rotation.y;
      }
      for (const ent of room.entities) {
        if (ent.inst?.root?.visible) {
          ent.inst.update(dt);
        }
      }
      this._pulseRoomGlow(room, elapsed);
      this._wasCutsceneActive = true;
      const camTarget = this.cutscene.cameraTarget || this.trainerPos;
      this._camDesiredPos.set(
        camTarget.x,
        camTarget.y + 15.0,
        camTarget.z + 9.2
      );
      this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 8));
      this.camera.lookAt(
        camTarget.x,
        camTarget.y + 0.5,
        camTarget.z - 0.2
      );
      return;
    }

    if (this._trainerApproach && this._trainerApproach.room?.id === room.id) {
      const ap = this._trainerApproach;
      const ent = ap.ent;
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      const dx = lx - ent.x;
      const dz = lz - ent.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        if (ent.alertSprite) {
          ent.alertSprite.visible = true;
          ent.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        }
        ent.inst?.update(dt);
        if (ap.timer <= 0) {
          ap.phase = ap.approachToPlayer && dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
      } else if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        if (ent.alertSprite) {
          ent.alertSprite.visible = true;
          ent.alertSprite.position.y = 2.15;
        }
        const stopDist = 1.8;
        const walkSpeed = 4.2;
        const step = Math.min(dist - stopDist, walkSpeed * dt);
        const nextX = ent.x + (dx / dist) * step;
        const nextZ = ent.z + (dz / dist) * step;
        if (
          dist > stopDist + 0.05 &&
          ap.walkTimer < 2.0 &&
          !this._isIndoorTrainerWalkBlocked(room, ent, nextX, nextZ)
        ) {
          ent.x = nextX;
          ent.z = nextZ;
          ent.yaw = Math.atan2(dx, dz);
          if (ent.inst?.root) {
            ent.inst.root.position.set(ent.x, ent.y ?? 0, ent.z);
            ent.inst.root.rotation.y = ent.yaw;
          }
          ent.inst?.play('Walk');
          ent.inst?.update(dt);
          if (ent.obstacleRef) {
            ent.obstacleRef.x = ent.x;
            ent.obstacleRef.z = ent.z;
          }
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        } else {
          ap.phase = 'finish';
        }
      }

      if (ap.phase === 'finish') {
        if (dist > 1e-4) {
          ent.yaw = Math.atan2(dx, dz);
          if (ent.inst?.root) ent.inst.root.rotation.y = ent.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        if (ent.alertSprite) ent.alertSprite.visible = false;
        ent.alertTimer = 0;
        ent.inst?.play('Idle');
        this._trainerApproach = null;
        this._trainerAlertPending = false;
        this.encounterCooldown = 2.0;
        this._dispatchTrainerChallenge(ent);
        return;
      }
    }

    // Spin-tile sliding state (Viridian Gym & Rocket Hideout)
    let movedDist = 0;
    if (this._spinSlide && !this._trainerAlertPending) {
      const slide = this._spinSlide;
      const targetWorldX = room.offsetX + slide.targetX;
      const targetWorldZ = slide.targetZ;
      const sdx = targetWorldX - this.trainerPos.x;
      const sdz = targetWorldZ - this.trainerPos.z;
      const rem = Math.hypot(sdx, sdz);
      const defaultSpinSpeed = (59.73 / 8) * (room.tileGrid?.tileSize || 1.25);
      const stepDist = (slide.speed || defaultSpinSpeed) * dt;
      if (rem <= stepDist + 0.04) {
        this.trainerPos.set(targetWorldX, STAGE_Y, targetWorldZ);
        this._spinSlide = null;
        this._spinCooldown = 0.28;
        this.trainer.play('Idle');
      } else {
        const nx = this.trainerPos.x + (sdx / rem) * stepDist;
        const nz = this.trainerPos.z + (sdz / rem) * stepDist;
        const resolved = this._resolveRoomCollisions(room, nx, nz);
        const actual = Math.hypot(resolved.x - this.trainerPos.x, resolved.z - this.trainerPos.z);
        this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);
        this.trainerYaw += dt * 18.0;
        this.trainer.play('Run', { timeScale: 1.25 });
        if (actual < stepDist * 0.2) {
          this._spinSlide = null;
          this._spinCooldown = 0.28;
        }
      }
    } else {
      // Player movement (fixed North = -Z)
      let forward = 0;
      let strafe = 0;
      if (!this._trainerAlertPending) {
        if (input.isHeld('up')) forward += 1;
        if (input.isHeld('down')) forward -= 1;
        if (input.isHeld('left')) strafe -= 1;
        if (input.isHeld('right')) strafe += 1;
      }

      const sprinting = input.isHeld('run');
      const tileSize = room.tileGrid?.tileSize || 1.25;
      const baseWalkSpeed = (59.73 / 16) * tileSize;
      const moveSpeed = sprinting ? baseWalkSpeed * 1.5 : baseWalkSpeed;

      const mx = strafe;
      const mz = -forward;
      const len = Math.hypot(mx, mz);

      if (len > 0.01 && !this._trainerAlertPending) {
        const ux = mx / len;
        const uz = mz / len;
        const nx = this.trainerPos.x + ux * moveSpeed * dt;
        const nz = this.trainerPos.z + uz * moveSpeed * dt;

        const resolved = this._resolveRoomCollisions(room, nx, nz);
        const intendedDist = Math.hypot(nx - this.trainerPos.x, nz - this.trainerPos.z);
        movedDist = Math.hypot(resolved.x - this.trainerPos.x, resolved.z - this.trainerPos.z);
        const blockedDist = Math.hypot(resolved.x - nx, resolved.z - nz);
        if (intendedDist > 0.001 && blockedDist > intendedDist * 0.55 && movedDist < intendedDist * 0.35) {
          audio.playBump?.();
        }
        this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);

        const targetYaw = Math.atan2(ux, uz);
        let diff = targetYaw - this.trainerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.trainerYaw += diff * Math.min(1, dt * 20);

        this.trainer.play(sprinting ? 'Run' : 'Walk', {
          timeScale: sprinting ? 1.15 : 1.0,
        });
      } else {
        this.trainer.play('Idle');
      }

      // Check Spin Tile trigger when walking on floor arrow tiles
      if (!this._trainerAlertPending && this._spinCooldown <= 0) {
        const lx = this.trainerPos.x - room.offsetX;
        const lz = this.trainerPos.z;
        if (room.tileGrid) {
          const grid = room.tileGrid;
          const { tx, ty } = localToTile(grid, lx, lz);
          if (tx >= 0 && ty >= 0 && tx < grid.w && ty < grid.h) {
            const tileVal = grid.tiles[ty * grid.w + tx];
            const dir = SPIN_TILE_DIRS[tileVal];
            if (dir) {
              const [dx, dy] = dir;
              let cx = tx;
              let cy = ty;
              for (let step = 0; step < 30; step++) {
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) break;
                const nt = grid.tiles[ny * grid.w + nx];
                if (this._isDungeonTileSolid(nt, room)) break;
                cx = nx;
                cy = ny;
                if (
                  nt === DUNGEON_TILES.SPIN_STOP ||
                  nt === DUNGEON_TILES.SPIN_UP ||
                  nt === DUNGEON_TILES.SPIN_DOWN ||
                  nt === DUNGEON_TILES.SPIN_LEFT ||
                  nt === DUNGEON_TILES.SPIN_RIGHT
                ) {
                  break;
                }
              }
              if (cx !== tx || cy !== ty) {
                const dest = tileToLocal(grid, cx, cy);
                const spinSpeed = (59.73 / 8) * (grid.tileSize || 1.25);
                input.releaseAll();
                this._spinSlide = { targetX: dest.x, targetZ: dest.z, speed: spinSpeed };
                audio.playStairs?.() ?? audio.playSelect?.();
              }
            }
          }
        } else if (Array.isArray(room.spinTiles) && room.spinTiles.length > 0) {
          for (const st of room.spinTiles) {
            if (Math.hypot(lx - st.x, lz - st.z) < (st.radius || 0.62)) {
              input.releaseAll();
              const spinSpeed = (59.73 / 8) * (room.tileGrid?.tileSize || 1.25);
              this._spinSlide = {
                targetX: st.destX,
                targetZ: st.destZ,
                speed: st.speed || spinSpeed,
              };
              audio.playStairs?.() ?? audio.playSelect?.();
              break;
            }
          }
        }
      }

      // Check Pokemon Tower 5F Purified Heal Pad
      if (room.tileGrid && room.id === 'pokemon_tower_5f') {
        const lx = this.trainerPos.x - room.offsetX;
        const lz = this.trainerPos.z;
        const { tx, ty } = localToTile(room.tileGrid, lx, lz);
        const onHeal =
          tx >= 0 &&
          ty >= 0 &&
          tx < room.tileGrid.w &&
          ty < room.tileGrid.h &&
          room.tileGrid.tiles[ty * room.tileGrid.w + tx] === DUNGEON_TILES.HEAL_PAD;
        if (onHeal && !this._healPadActive) {
          this._healPadActive = true;
          this.vfx?.spawnBurst?.(
            this._scratchVec3.set(this.trainerPos.x, this.trainerPos.y + 0.9, this.trainerPos.z),
            'Psychic',
            16,
            2.4,
            0.5
          );
          this.callbacks.onInteract?.({ kind: 'heal_pad', id: 'pokemon_tower_heal_pad' });
        } else if (!onHeal) {
          this._healPadActive = false;
        }
      }
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    // Update animated entities inside active room
    // (distance-culled: far-away entities in large dungeons skip animation CPU)
    {
      const alwaysAnimate = Boolean(this._trainerApproach);
      const plx = this.trainerPos.x - room.offsetX;
      const plz = this.trainerPos.z;
      const ents = room.entities;
      for (let i = 0; i < ents.length; i++) {
        const ent = ents[i];
        if (!ent.inst?.root?.visible) continue;
        if (!alwaysAnimate) {
          const ex = ent.x - plx;
          const ez = ent.z - plz;
          if (ex * ex + ez * ez > ENTITY_ANIM_CULL_DIST_SQ) continue;
        }
        ent.inst.update(dt);
      }
    }

    // Gentle pulse on glowing healing machine / neon / balls / teleporters
    this._pulseRoomGlow(room, elapsed);

    // Keep dynamic barriers/visuals synced (dirty-flag + cheap state fingerprint + slow safety tick)
    if (this._wasCutsceneActive) {
      this._wasCutsceneActive = false;
      this._dynamicVisualsDirty = true;
    }
    if ((this._frameCount & 7) === 0) {
      const sig = this._computeDynamicSig();
      if (sig !== this._dynSig) {
        this._dynSig = sig;
        this._dynamicVisualsDirty = true;
      }
    }
    if ((this._frameCount & 31) === 0) this._dynamicVisualsDirty = true;
    if (this._dynamicVisualsDirty) this._refreshDynamicVisuals();

    // Poison 4-step (~5.0m) & Safari Zone 1-step (~1.25m) distance ticks
    if (movedDist > 0 && !this._spinSlide) {
      this._poisonStepAccum += movedDist;
      while (this._poisonStepAccum >= 5.0) {
        this._poisonStepAccum -= 5.0;
        this.callbacks.onPoisonStep?.();
        if (!this.active) return;
      }
      if (
        room.id === 'safari_zone_center' ||
        room.id === 'safari_zone_east' ||
        room.id === 'safari_zone_north' ||
        room.id === 'safari_zone_west'
      ) {
        this._safariStepAccum += movedDist;
        while (this._safariStepAccum >= 1.25) {
          this._safariStepAccum -= 1.25;
          this.callbacks.onSafariStep?.();
          if (!this.active) return;
        }
      } else {
        this._safariStepAccum = 0;
      }
    }

    // Dungeon wild encounters while walking
    if (
      room.isDungeon &&
      movedDist > 0 &&
      this.warpCooldown <= 0 &&
      this.encounterCooldown <= 0 &&
      !this._trainerAlertPending &&
      !this._spinSlide
    ) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      const onWarpPad = room.warps.some((w) => Math.hypot(lx - w.x, lz - w.z) < 1.35);
      let grassPermitted = true;
      if (room.tileGrid?.hasWildGrassOnly) {
        const { tx, ty } = localToTile(room.tileGrid, lx, lz);
        grassPermitted =
          tx >= 0 &&
          ty >= 0 &&
          tx < room.tileGrid.w &&
          ty < room.tileGrid.h &&
          room.tileGrid.tiles[ty * room.tileGrid.w + tx] === DUNGEON_TILES.TALL_GRASS;
      }
      if (!onWarpPad && grassPermitted) {
        this.stepAccum += movedDist;
        if (this.stepAccum >= 4.8) {
          this.stepAccum = 0;
          const zone = getDungeonEncounterZone(room.id) || getEncounterZoneById(room.id);
          // Zones with encounterRate 0 / no slots (e.g. Tower 1F-2F) never spawn wild battles.
          if (zone && zone.encounterRate !== 0 && zone.slots?.length) {
            const rateProb = Math.min(0.75, Math.max(0.18, ((zone.encounterRate ?? 15) / 256) * 4.2));
            if (Math.random() < rateProb) {
              const rolled = rollPokeredEncounter(zone);
              let spId = rolled?.speciesId;
              let lvl = rolled?.level;
              if (!spId || !SPECIES[spId]) {
                const validPool = (zone.pool || []).filter((id) => Boolean(SPECIES[id]));
                if (validPool.length > 0) {
                  spId = validPool[Math.floor(Math.random() * validPool.length)];
                  const minL = zone.levelRange?.[0] ?? 5;
                  const maxL = zone.levelRange?.[1] ?? minL;
                  lvl = minL + Math.floor(Math.random() * (maxL - minL + 1));
                }
              }
              if (spId && SPECIES[spId]) {
                const blockedByRepel = this.state.repelSteps > 0 && lvl < (this.state.leadLevel || 1);
                if (!blockedByRepel) {
                  this.encounterCooldown = 3.2;
                  this.callbacks.onTriggerEncounter?.(spId, lvl, null, zone);
                  return;
                }
              }
            }
          }
        }
      }
    }

    // Check indoor trainer eye-contact sight (with LOS wall check!)
    if (this.warpCooldown <= 0 && this.encounterCooldown <= 0 && !this._trainerAlertPending && !this._spinSlide) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      for (const ent of room.entities) {
        if (ent.kind !== 'trainer' || ent.defeated || this._isEntityRemoved(ent) || !(ent.sightRange > 0)) continue;
        const dx = lx - ent.x;
        const dz = lz - ent.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= ent.sightRange * ent.sightRange && distSq > 0.49) {
          const d = Math.sqrt(distSq);
          const fx = Math.sin(ent.yaw || 0);
          const fz = Math.cos(ent.yaw || 0);
          const dot = (dx * fx + dz * fz) / d;
          if (dot > 0.72 && this._hasLineOfSight(room, ent.x, ent.z, lx, lz)) {
            this._startIndoorTrainerAlert(room, ent, { approachToPlayer: true });
            return;
          }
        }
      }
    }

    // Clear spawn warp anti-bounce lock once player steps away from arrival warp
    if (this._spawnWarpLock) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      if (Math.hypot(lx - this._spawnWarpLock.x, lz - this._spawnWarpLock.z) > 0.65) {
        this._spawnWarpLock = null;
      }
    }

    // Check stair / teleporter / exit warps
    if (this.warpCooldown <= 0 && !this._trainerAlertPending && !this._spinSlide) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      for (const w of room.warps) {
        if (w.checkActive && !w.checkActive()) continue;
        if (
          this._spawnWarpLock &&
          Math.hypot(w.x - this._spawnWarpLock.x, w.z - this._spawnWarpLock.z) < 0.75
        ) {
          continue;
        }
        if (Math.hypot(lx - w.x, lz - w.z) < (w.radius || 0.78)) {
          if (w.requiresBadges && this.state.badgeCount < w.requiresBadges) {
            input.releaseAll();
            this.warpCooldown = 0.7;
            this.trainerPos.z = Math.max(lz, w.z + 1.15);
            this.trainer.root.position.copy(this.trainerPos);
            this.trainer.play('Idle');
            audio.playBump?.();
            this.callbacks.onInteract?.({
              kind: 'npc',
              id: 'indigo_badge_gate',
              npc: {
                id: 'indigo_badge_gate',
                name: 'Indigo League Gatekeeper',
                dialogue: [
                  `Halt! You need all ${w.requiresBadges} Copolla Gym Badges to challenge the Elite Four! (Current: ${this.state.badgeCount}/8)`,
                ],
              },
            });
            return;
          }

          input.releaseAll();
          this.warpCooldown = 0.75;

          if (w.teleporterTo) {
            const destX = room.offsetX + w.teleporterTo.x;
            const destZ = w.teleporterTo.z;
            const resolved = this._resolveRoomCollisions(room, destX, destZ);
            this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);
            if (typeof w.teleporterTo.yaw === 'number') {
              this.trainerYaw = w.teleporterTo.yaw;
            }
            this.trainer.root.position.copy(this.trainerPos);
            this.trainer.root.rotation.y = this.trainerYaw;
            this.trainer.play('Idle');
            audio.playStairs?.() ?? audio.playSelect?.();
            this.vfx?.spawnBurst?.(
              this._scratchVec3.set(this.trainerPos.x, this.trainerPos.y + 1.0, this.trainerPos.z),
              'Psychic',
              20,
              3.0,
              0.55
            );
            this._snapCamera();
            this._promptKey = '';
            this._updateInteractionPrompt();
            return;
          }

          if (
            (room.id === 'rocket_hideout_elevator' && this._elevatorOrigin.rocket_hideout) ||
            (room.id === 'silph_co_elevator' && this._elevatorOrigin.silph_co) ||
            (room.id === 'celadon_dept_elevator' && this._elevatorOrigin.celadon_dept)
          ) {
            const orig =
              room.id === 'rocket_hideout_elevator'
                ? this._elevatorOrigin.rocket_hideout
                : room.id === 'silph_co_elevator'
                ? this._elevatorOrigin.silph_co
                : this._elevatorOrigin.celadon_dept;
            this.callbacks.onRequestWarp?.({
              toRoom: orig.roomId,
              spawnKey: orig.spawnKey || 'default',
            });
            return;
          }

          if (w.exitToOverworld) {
            if (room.id === 'prof_lab') {
              if (!this.state.hasStarter && this.state.storyFlags.has('oak_lab_escort_done')) {
                this.trainerPos.z = Math.min(lz, w.z - 1.25);
                this.trainer.root.position.copy(this.trainerPos);
                this.trainer.play('Idle');
                this.callbacks.onLabNeedStarter?.();
                return;
              }
              if (this.state.hasStarter && !this.state.labRivalDone) {
                this.trainerPos.z = Math.min(lz, w.z - 1.25);
                this.trainer.root.position.copy(this.trainerPos);
                this.trainer.play('Idle');
                this.callbacks.onLabRivalChallenge?.();
                return;
              }
            }
            if (!this.state.storyFlags.has('saffron_unlocked')) {
              const saffronBlock =
                (room.id === 'route5_gate' && w.exitToOverworld === 'route5_gate_s' && 'north') ||
                (room.id === 'route6_gate' && w.exitToOverworld === 'route6_gate_n' && 'south') ||
                (room.id === 'route7_gate' && w.exitToOverworld === 'route7_gate_e' && 'west') ||
                (room.id === 'route8_gate' && w.exitToOverworld === 'route8_gate_w' && 'east') ||
                null;
              if (saffronBlock) {
                if (saffronBlock === 'north') this.trainerPos.z = Math.min(lz, w.z - 1.25);
                else if (saffronBlock === 'south') this.trainerPos.z = Math.max(lz, w.z + 1.25);
                else if (saffronBlock === 'west') this.trainerPos.x = room.offsetX + Math.min(lx, w.x - 1.25);
                else if (saffronBlock === 'east') this.trainerPos.x = room.offsetX + Math.max(lx, w.x + 1.25);
                this.trainer.root.position.copy(this.trainerPos);
                this.trainer.play('Idle');
                audio.playBump?.();
                this.callbacks.onInteract?.({
                  kind: 'npc',
                  id: 'saffron_thirsty_guard',
                  npc: {
                    id: 'saffron_thirsty_guard',
                    name: 'Saffron Gate Guard',
                    dialogue: [
                      "I'm on guard duty and awfully thirsty... If only I had Fresh Water, Soda Pop, or Lemonade!",
                      '(Grab a drink from Celadon Dept. Store rooftop vending machine, or take the Underground Path!)',
                    ],
                  },
                });
                return;
              }
            }
            if (
              !this._hasKeyItem('bicycle') &&
              ((room.id === 'route16_gate_1f' && w.exitToOverworld === 'route16_gate_1f_w') ||
                (room.id === 'route18_gate_1f' && w.exitToOverworld === 'route18_gate_1f_w'))
            ) {
              this.trainerPos.x = room.offsetX + Math.max(lx, w.x + 1.25);
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.play('Idle');
              audio.playBump?.();
              this.callbacks.onInteract?.({
                kind: 'npc',
                id: 'cycling_road_gate_guard',
                npc: {
                  id: 'cycling_road_gate_guard',
                  name: 'Cycling Road Guard',
                  dialogue: [
                    'Whoa there! Only trainers riding a Bicycle may enter Cycling Road!',
                    '(Redeem your Bike Voucher from the Vermilion Fan Club at Miracle Cycle in Cerulean City!)',
                  ],
                },
              });
              return;
            }
            const hubWarp = this._resolveParityHubExitWarp(room.id, w.exitToOverworld);
            if (hubWarp && this.callbacks.onRequestWarp) {
              this.callbacks.onRequestWarp(hubWarp);
              return;
            }
            const isSharedRoom = room.id === 'joe_center' || room.id === 'joe_mart';
            const exitDoorId = isSharedRoom
              ? this.currentReturnDoorId || w.exitToOverworld
              : w.exitToOverworld;
            this._hubEntered.delete(room.id);
            this.callbacks.onExitToOverworld?.(exitDoorId);
            return;
          }

          if (w.warpTo) {
            if (room.id === 'safari_zone_gate' && w.warpTo === 'safari_zone_center' && !this.state.safariActive) {
              this.trainerPos.z = Math.max(lz, w.z + 1.25);
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.play('Idle');
              audio.playBump?.();
              this.callbacks.onInteract?.({
                kind: 'safari_entry',
                id: 'safari_zone_gate_guard',
                npc: { name: 'Safari Zone Receptionist' },
              });
              return;
            }
            if (
              room.id === 'vermilion_dock' &&
              w.warpTo === 'ss_anne' &&
              (this.state.storyFlags.has('ss_anne_departed') || !this._hasKeyItem('ss_ticket'))
            ) {
              this.trainerPos.z = Math.min(lz, w.z - 1.25);
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.play('Idle');
              audio.playBump?.();
              this.callbacks.onInteract?.({
                kind: 'npc',
                id: 'vermilion_dock_guard',
                npc: {
                  id: 'vermilion_dock_guard',
                  name: this.state.storyFlags.has('ss_anne_departed') ? 'S.S. Anne Pier' : 'S.S. Anne Ticket Guard',
                  dialogue: this.state.storyFlags.has('ss_anne_departed')
                    ? ['The S.S. ANNE has already set sail! It will return next year.']
                    : [
                        'Hold on! You need an S.S. TICKET to board the S.S. Anne!',
                        "Visit Bill Joe at Route 25's Sea Cottage north of Cerulean City!",
                      ],
                },
              });
              return;
            }
            let nextRoom = w.warpTo;
            let nextSpawn = w.spawnKey || 'default';
            if (room.id === 'rocket_hideout_elevator' && this._elevatorOrigin.rocket_hideout) {
              nextRoom = this._elevatorOrigin.rocket_hideout.roomId;
              nextSpawn = this._elevatorOrigin.rocket_hideout.spawnKey || 'default';
            } else if (room.id === 'silph_co_elevator' && this._elevatorOrigin.silph_co) {
              nextRoom = this._elevatorOrigin.silph_co.roomId;
              nextSpawn = this._elevatorOrigin.silph_co.spawnKey || 'default';
            } else if (room.id === 'celadon_dept_elevator' && this._elevatorOrigin.celadon_dept) {
              nextRoom = this._elevatorOrigin.celadon_dept.roomId;
              nextSpawn = this._elevatorOrigin.celadon_dept.spawnKey || 'default';
            }
            this.callbacks.onRequestWarp?.({ toRoom: nextRoom, spawnKey: nextSpawn });
            return;
          }
        }
      }
    }

    {
      const pdx = this.trainerPos.x - this._promptLastX;
      const pdz = this.trainerPos.z - this._promptLastZ;
      let pdyaw = this.trainerYaw - this._promptLastYaw;
      if (pdyaw < 0) pdyaw = -pdyaw;
      const settled =
        this._promptLastRoomId === this.activeRoomId &&
        pdx * pdx + pdz * pdz < 0.04 * 0.04 &&
        pdyaw < 0.04;
      if (!settled || (this._frameCount & 3) === 0) {
        this._promptLastX = this.trainerPos.x;
        this._promptLastZ = this.trainerPos.z;
        this._promptLastYaw = this.trainerYaw;
        this._promptLastRoomId = this.activeRoomId;
        this._updateInteractionPrompt();
      }
    }

    // Smooth fixed overhead Pokémon camera framed cleanly for small & large rooms
    const camTarget = this._getFramedCameraTarget(room, this.trainerPos);
    this._camDesiredPos.set(
      camTarget.x,
      camTarget.y + 15.0,
      camTarget.z + 9.2
    );
    this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 10));
    this.camera.lookAt(
      camTarget.x,
      camTarget.y + 0.5,
      camTarget.z - 0.2
    );
  },

  /** Pulse emissive glow only on the active room's glow meshes (cached per room). */
  _pulseRoomGlow(room, elapsed) {
    const all = this._glowMeshes;
    if (room._glowMeshesSrcLen !== all.length || !room._glowMeshes) {
      const list = [];
      for (let i = 0; i < all.length; i++) {
        if (all[i].roomId === room.id) list.push(all[i].mesh);
      }
      room._glowMeshes = list;
      room._glowMeshesSrcLen = all.length;
    }
    const list = room._glowMeshes;
    for (let i = 0; i < list.length; i++) {
      const m = list[i].material;
      if (m) m.emissiveIntensity = 0.55 + Math.sin(elapsed * 3.0 + i) * 0.25;
    }
  },

  _updateInteractionPrompt() {
    if (this.cutscene?.isActive) {
      if (this.currentPrompt || this._promptKey) {
        this._promptKey = '';
        this.currentPrompt = null;
        this.callbacks.onInteractionPrompt?.(null);
      }
      return;
    }
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;

    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const safePlayer = (this.state.playerName || 'JOE').toUpperCase();

    let best = null;
    let bestDist = 2.8;
    let bestScore = 2.8;
    const faceX = Math.sin(this.trainerYaw || 0);
    const faceZ = Math.cos(this.trainerYaw || 0);

    for (const ent of room.entities) {
      if (this._isEntityRemoved(ent)) continue;
      if (ent.inst?.root && !ent.inst.root.visible) continue;
      if (ent.checkVisible && !ent.checkVisible()) continue;
      if (ent.kind === 'starter_ball' && this.state.hasStarter) continue;

      const maxR = ent.interactRadius || bestDist;
      const dx = ent.x - lx;
      const dz = ent.z - lz;
      const d = Math.hypot(dx, dz);
      let effDist = d;
      if (ent.kind === 'starter_ball' && d > 0.001) {
        const dot = (dx * faceX + dz * faceZ) / d;
        effDist = d - dot * 0.55;
      }
      if (d < Math.min(bestDist, maxR) && effDist < bestScore) {
        bestScore = effDist;

        if (ent.kind === 'starter_ball') {
          const spLabel = ent.speciesLabel || ent.speciesId;
          best = {
            kind: 'starter_ball',
            id: ent.id,
            speciesId: ent.speciesId,
            label: `Inspect ${spLabel} Joeball`,
          };
        } else if (ent.kind === 'rival_lab_npc') {
          if (this.state.hasStarter && !this.state.labRivalDone) {
            const rivalTrainer = TRAINERS.rival_lab || {
              id: 'rival_lab',
              name: '{RIVAL}',
              title: 'Rival',
              interiorId: 'prof_lab',
              usesRivalStarter: true,
              party: [{ speciesId: 'aquajoe', level: 5 }],
            };
            const rivalTitle = formatTrainerName(rivalTrainer, this.state.rivalName);
            best = {
              kind: 'lab_rival_trigger',
              id: 'rival_lab',
              label: `Battle ${rivalTitle}`,
              trainer: rivalTrainer,
            };
          } else {
            const rivalName = this.state.rivalName || 'EVIL JOE';
            const escortDone = this.state.storyFlags.has('oak_lab_escort_done');
            best = {
              kind: 'npc',
              id: 'rival_lab_wait',
              label: `Talk to ${rivalName}`,
              npc: {
                id: 'rival_lab_wait',
                name: rivalName,
                dialogue: [
                  escortDone
                    ? `${rivalName}: Heh! Gramps said to let you pick first, {PLAYER}. Go grab a Joeball off the table!`
                    : `${rivalName}: Yo {PLAYER}! Gramps isn't around right now! Go check near the tall grass north of town.`,
                ],
              },
            };
          }
        } else if (ent.kind === 'trainer' && ent.trainer) {
          const titleName = formatTrainerName(ent.trainer, this.state.rivalName);
          const defeated = this.state.defeatedTrainers.has(ent.trainer.id);
          best = {
            kind: 'trainer',
            id: ent.trainer.id,
            label: defeated ? `Talk to ${titleName}` : `Challenge ${titleName}`,
            trainer: ent.trainer,
            defeated,
          };
        } else if (ent.kind === 'legendary' || ent.kind === 'static_encounter') {
          if (this.state.defeatedStatics.has(ent.staticId)) continue;
          best = {
            kind: ent.kind,
            id: ent.id,
            staticId: ent.staticId,
            speciesId: ent.speciesId,
            level: ent.level,
            zone: ent.zone,
            isMewtwo: Boolean(ent.isMewtwo),
            name: ent.name,
            label: ent.label || `Challenge ${ent.name} (Lv.${ent.level})`,
          };
        } else if (ent.kind === 'cut_bush') {
          const hasCutHm = this._hasKeyItem('hm01_cut');
          const hasCutBadge = this._hasBadge('cascade_badge');
          const canCut = hasCutHm && hasCutBadge;
          best = {
            kind: 'cut_bush',
            id: ent.id,
            bushId: ent.id,
            canCut,
            label: hmGateLabel('cut', hasCutHm, hasCutBadge),
          };
        } else if (ent.kind === 'strength_boulder') {
          const hasStrengthHm = this._hasKeyItem('hm04_strength');
          const hasStrengthBadge = this._hasBadge('rainbow_badge');
          const canPush = hasStrengthHm && hasStrengthBadge;
          best = {
            kind: 'strength_boulder',
            id: ent.id,
            boulderId: ent.id,
            canPush,
            label: hmGateLabel('strength', hasStrengthHm, hasStrengthBadge),
          };
        } else if (ent.kind === 'quiz_machine') {
          const solved = this.isCinnabarChamberOpen(ent.quizIndex);
          best = {
            kind: 'quiz_machine',
            id: ent.id,
            quizIndex: ent.quizIndex,
            question: ent.question,
            choices: ent.choices,
            correctIndex: ent.correctIndex,
            trainerId: ent.trainerId,
            solved,
            label: solved
              ? `Quiz Machine #${ent.quizIndex + 1} (Solved)`
              : `Answer Quiz Machine #${ent.quizIndex + 1}`,
          };
        } else if (ent.kind === 'trash_can') {
          best = {
            kind: 'trash_can',
            id: ent.id,
            canIndex: ent.canIndex,
            label: this._vermilionSolved ? 'Inspect Trash Can (Unlocked)' : 'Search Trash Can',
          };
        } else if (ent.kind === 'rocket_poster') {
          const opened = this.isRocketPosterOpened();
          best = {
            kind: 'rocket_poster',
            id: ent.id,
            opened,
            label: opened ? 'Inspect Secret Poster Switch' : 'Inspect WANTED: GIOVANNI JOE Poster',
          };
        } else if (ent.kind === 'tower_marowak') {
          const hasScope = this._hasKeyItem('silph_scope');
          best = {
            kind: 'tower_marowak',
            id: ent.id,
            hasSilphScope: hasScope,
            label: hasScope ? 'Use Silph Scope on Restless Ghost' : 'Unidentified Ghost (Needs Silph Scope)',
          };
        } else if (ent.kind === 'card_key_door') {
          const hasCardKey = this._hasKeyItem('card_key') || this._silphCardKeyTaken;
          best = {
            kind: 'card_key_door',
            id: ent.id,
            hasCardKey,
            label: hasCardKey ? 'Unlock Door (Card Key)' : 'Locked Door (Needs Card Key)',
          };
        } else if (ent.kind === 'dojo_pedestal') {
          const beatenMaster = this.state.defeatedTrainers.has('karate_master');
          const alreadyTaken = this.state.storyFlags.has('dojo_disciple_taken');
          if (alreadyTaken) {
            best = {
              kind: 'npc',
              id: ent.id,
              label: `Inspect ${ent.speciesLabel} Pedestal`,
              npc: {
                id: ent.id,
                name: 'Fighting Dojo Pedestal',
                dialogue: ['You have already chosen your Fighting Dojo disciple!'],
              },
            };
          } else if (beatenMaster) {
            best = {
              kind: 'story_npc',
              id: ent.id,
              label: `Take ${ent.speciesLabel} (Lv.30)`,
              storyNpc: ent.storyNpc,
              npc: ent.storyNpc,
            };
          } else {
            best = {
              kind: 'npc',
              id: ent.id,
              label: `Inspect ${ent.speciesLabel} Joeball`,
              npc: {
                id: ent.id,
                name: 'Fighting Dojo Pedestal',
                dialogue: [
                  `Defeat Blackbelt Koichi Joe first to claim ${ent.speciesLabel}!`,
                ],
              },
            };
          }
        } else if (ent.kind === 'gym_statue') {
          best = {
            kind: 'gym_statue',
            id: ent.id,
            gymId: ent.gymId,
            badgeId: ent.badgeId || null,
            leaderName: ent.leaderName,
            gymTitle: ent.gymTitle,
            lines: ent.lines,
            label: ent.label || 'Read Gym Statue',
          };
        } else if (ent.kind === 'gym_guide') {
          best = {
            kind: 'gym_guide',
            id: ent.id,
            gymId: ent.gymId,
            guide: ent.guide || null,
            label: ent.label || 'Talk to Gym Guide Joe',
          };
        } else {
          const rawLabel = ent.label || `Talk to ${ent.npc?.name || 'NPC'}`;
          const storyNpc = ent.storyNpc || (ent.kind === 'story_npc' ? ent.npc || null : null);
          const requiresItemId = ent.requiresItemId ?? storyNpc?.requiresItemId ?? ent.npc?.requiresItemId ?? null;
          best = {
            kind: ent.kind,
            id: ent.id,
            label: rawLabel
              .replace(/\{PLAYER\}/gi, safePlayer)
              .replace(/\{RIVAL\}/gi, (this.state.rivalName || 'EVIL JOE').toUpperCase()),
            npc: ent.npc || null,
            storyNpc,
            ...(ent.tab !== undefined ? { tab: ent.tab } : {}),
            ...(ent.shopId !== undefined ? { shopId: ent.shopId } : {}),
            ...(ent.trade !== undefined ? { trade: ent.trade } : {}),
            ...(requiresItemId ? { requiresItemId } : {}),
          };
        }
      }
    }

    // Interior hidden items (Itemfinder spots) when no entity is closer
    {
      const hiddenLim = Math.min(bestDist, 1.65);
      for (const h of this._getInteriorHiddenItems(room)) {
        if (this._isInteriorHiddenItemFound(h)) continue;
        const d = Math.hypot(lx - h.x, lz - h.z);
        if (d < hiddenLim) {
          bestDist = d;
          best = {
            kind: 'hidden_item',
            id: h.id,
            itemId: h.itemId,
            qty: h.qty,
            itemName: h.itemName,
            label: 'Pick up Hidden Item',
            interior: true,
            roomId: room.id,
            item: h,
            hiddenItem: h,
          };
          break;
        }
      }
    }

    const nextKey = best
      ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}:${best.canCut ? 1 : 0}:${best.canPush ? 1 : 0}:${best.solved ? 1 : 0}:${best.tab || ''}:${best.shopId || ''}`
      : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  },

  _resolveRoomCollisions(room, wx, wz) {
    const r = room.tileGrid ? DUNGEON_PLAYER_RADIUS : PLAYER_RADIUS;
    const edgePad = room.tileGrid ? 0.04 : 0.12;
    let lx = THREE.MathUtils.clamp(
      wx - room.offsetX,
      -room.halfW + r + edgePad,
      room.halfW - r - edgePad
    );
    let lz = THREE.MathUtils.clamp(
      wz,
      -room.halfD + r + (room.tileGrid ? 0.04 : 0.18),
      room.halfD - r - (room.tileGrid ? 0.04 : 0.08)
    );

    // Tile-grid O(1) pushout against 3x3 neighborhood of solid pokered dungeon tiles
    if (room.tileGrid) {
      const grid = room.tileGrid;
      const S = grid.tileSize;
      const halfT = S * 0.5;
      const { tx, ty } = localToTile(grid, lx, lz);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = tx + ox;
          const cy = ty + oy;
          let solid = false;
          if (cx < 0 || cy < 0 || cx >= grid.w || cy >= grid.h) {
            solid = true;
          } else {
            solid = this._isDungeonTileSolid(grid.tiles[cy * grid.w + cx], room);
          }
          if (!solid) continue;
          const bx = (cx + 0.5) * S - grid.halfW;
          const bz = (cy + 0.5) * S - grid.halfD;
          const closestX = THREE.MathUtils.clamp(lx, bx - halfT, bx + halfT);
          const closestZ = THREE.MathUtils.clamp(lz, bz - halfT, bz + halfT);
          const dx = lx - closestX;
          const dz = lz - closestZ;
          const distSq = dx * dx + dz * dz;
          if (distSq < r * r) {
            const d = Math.sqrt(distSq);
            if (d > 1e-5) {
              lx += (dx / d) * (r - d);
              lz += (dz / d) * (r - d);
            } else {
              const penX = halfT + r - Math.abs(lx - bx);
              const penZ = halfT + r - Math.abs(lz - bz);
              if (penX < penZ) lx = bx + (lx >= bx ? halfT + r : -(halfT + r));
              else lz = bz + (lz >= bz ? halfT + r : -(halfT + r));
            }
          }
        }
      }
    }

    // AABB box obstacles (furniture, counters, tables, shelves, dynamic barriers)
    for (const box of room.boxes) {
      if (box.checkActive && !box.checkActive()) continue;
      if (box.checkVisible && !box.checkVisible()) continue;
      const expandW = box.hw + r;
      const expandD = box.hd + r;
      const dx = lx - box.x;
      const dz = lz - box.z;
      if (Math.abs(dx) < expandW && Math.abs(dz) < expandD) {
        const overlapX = expandW - Math.abs(dx);
        const overlapZ = expandD - Math.abs(dz);
        if (overlapX < overlapZ) {
          lx = box.x + (dx >= 0 ? expandW : -expandW);
        } else {
          lz = box.z + (dz >= 0 ? expandD : -expandD);
        }
      }
    }

    // Circular obstacles (NPCs, pillars, statues, bushes, boulders)
    for (const c of room.circles) {
      if (c.checkVisible && !c.checkVisible()) continue;
      if (c.checkActive && !c.checkActive()) continue;
      const dx = lx - c.x;
      const dz = lz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.radius + r;
      if (d < minD && d > 1e-4) {
        lx = c.x + (dx / d) * minD;
        lz = c.z + (dz / d) * minD;
      }
    }

    lx = THREE.MathUtils.clamp(
      lx,
      -room.halfW + r + edgePad,
      room.halfW - r - edgePad
    );
    lz = THREE.MathUtils.clamp(
      lz,
      -room.halfD + r + (room.tileGrid ? 0.04 : 0.18),
      room.halfD - r - (room.tileGrid ? 0.04 : 0.08)
    );

    return { x: room.offsetX + lx, z: lz };
  },
};
