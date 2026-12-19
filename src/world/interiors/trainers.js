/**
 * InteriorManager methods — Indoor trainers and NPC entities: spawning trainers/story NPCs, line of sight, alert + approach,
 * challenge dispatch, restoring approached trainers, and departure bookkeeping.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import { instantiateModel } from '../../engine/assetLoader.js';
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { INTERIOR_TILES } from '../../data/pokeredInteriorData.js';
import { localToTile } from '../dungeonBuilder.js';
import { NPCS, STORY_NPCS, formatTrainerName, TRAINERS, createAlertSprite } from './shared.js';

export const trainerMethods = {
  _faceEntityTowardPlayer(ent) {
    if (!ent || !ent.inst?.root) return;
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;
    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const dx = lx - ent.x;
    const dz = lz - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    ent.inst.root.rotation.y = yaw;
  },

  _clearTrainerApproach() {
    if (this._trainerApproach?.ent) {
      const ent = this._trainerApproach.ent;
      if (ent.alertSprite) ent.alertSprite.visible = false;
      ent.alertTimer = 0;
      ent.inst?.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  },

  _dispatchTrainerChallenge(ent) {
    if (!ent || !ent.trainer) return;
    const tr = ent.trainer;
    if (typeof this.callbacks.onTrainerChallenge === 'function') {
      this.callbacks.onTrainerChallenge(tr);
    } else if (typeof this.callbacks.onInteract === 'function') {
      this.callbacks.onInteract({
        kind: 'trainer',
        id: tr.id,
        label: `Challenge ${formatTrainerName(tr, this.state.rivalName)}`,
        trainer: tr,
        defeated: false,
      });
    } else {
      this.callbacks.onTriggerTrainerBattle?.(tr);
    }
  },

  _startIndoorTrainerAlert(room, ent, { approachToPlayer = true } = {}) {
    if (!room || !ent || !ent.trainer) return;
    this._trainerAlertPending = true;
    input.releaseAll();
    this.trainer?.play('Idle');
    if (!ent._approachHome) ent._approachHome = { x: ent.x, z: ent.z, yaw: ent.yaw ?? 0 };

    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const dx = lx - ent.x;
    const dz = lz - ent.z;
    if (dx * dx + dz * dz > 1e-4) {
      ent.yaw = Math.atan2(dx, dz);
      if (ent.inst?.root) ent.inst.root.rotation.y = ent.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    if (ent.alertSprite) {
      ent.alertSprite.position.set(0, 2.15, 0);
      ent.alertSprite.visible = true;
    }
    ent.alertTimer = 3.0;
    ent.inst?.play('Idle');

    if (typeof this.callbacks.onTrainerSpotted === 'function') {
      this.callbacks.onTrainerSpotted(ent.trainer);
    } else {
      audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playEncounter?.();
    }

    const displayName = formatTrainerName(ent.trainer, this.state.rivalName);
    this.callbacks.onInteractionPrompt?.({
      kind: 'alert',
      id: ent.trainer.id,
      label: `! ${displayName} spotted you!`,
    });

    this._trainerApproach = {
      room,
      ent,
      phase: 'alert',
      timer: 1.0,
      walkTimer: 0,
      approachToPlayer,
    };
  },

  /** True if an approaching indoor trainer stepping to (nx, nz) would enter a solid tile or water. */
  _isIndoorTrainerWalkBlocked(room, ent, nx, nz) {
    const grid = room?.tileGrid;
    if (!grid) return false;
    const cur = localToTile(grid, ent.x, ent.z);
    const next = localToTile(grid, nx, nz);
    if (cur.tx === next.tx && cur.ty === next.ty) return false;
    if (next.tx < 0 || next.ty < 0 || next.tx >= grid.w || next.ty >= grid.h) return true;
    const t = grid.tiles[next.ty * grid.w + next.tx];
    return t === INTERIOR_TILES.WATER || this._isDungeonTileSolid(t, room);
  },

  /** Put undefeated trainers that walked up to the player back on their post (after whiteout/flee). */
  _restoreApproachedTrainers() {
    for (const room of this.rooms.values()) {
      for (const ent of room.entities || []) {
        const home = ent._approachHome;
        if (!home) continue;
        ent._approachHome = null;
        if (ent.trainer && this.state.defeatedTrainers.has(ent.trainer.id)) continue;
        ent.x = home.x;
        ent.z = home.z;
        ent.yaw = home.yaw;
        if (ent.inst?.root) {
          ent.inst.root.position.set(ent.x, ent.y ?? 0, ent.z);
          ent.inst.root.rotation.y = ent.yaw;
        }
        if (ent.obstacleRef) {
          ent.obstacleRef.x = ent.x;
          ent.obstacleRef.z = ent.z;
        }
      }
    }
  },

  _hasLineOfSight(room, ax, az, bx, bz) {
    if (!room) return true;
    if (room.tileGrid) {
      const grid = room.tileGrid;
      const dist = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.ceil(dist / (grid.tileSize * 0.45)));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        const { tx, ty } = localToTile(grid, px, pz);
        if (tx < 0 || ty < 0 || tx >= grid.w || ty >= grid.h) return false;
        if (this._isDungeonTileSolid(grid.tiles[ty * grid.w + tx], room)) return false;
      }
    }
    if (!Array.isArray(room.boxes)) return true;
    const dx = bx - ax;
    const dz = bz - az;
    for (const box of room.boxes) {
      if (box.checkActive && !box.checkActive()) continue;
      if (box.checkVisible && !box.checkVisible()) continue;
      const minX = box.x - box.hw;
      const maxX = box.x + box.hw;
      const minZ = box.z - box.hd;
      const maxZ = box.z + box.hd;

      let tmin = 0.02;
      let tmax = 0.98;
      if (Math.abs(dx) < 1e-8) {
        if (ax < minX || ax > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - ax) * inv;
        let t2 = (maxX - ax) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dz) < 1e-8) {
        if (az < minZ || az > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - az) * inv;
        let t2 = (maxZ - az) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin <= tmax) return false;
    }
    return true;
  },

  _addStoryNpc(
    room,
    {
      id,
      name,
      modelUrl,
      x,
      z,
      yaw = 0,
      interactRadius = 2.5,
      label,
      storyFlag,
      giftItemId,
      giftQty,
      giftKeyItemId,
      giftSpeciesId,
      giftLevel,
      requiresKeyItemId,
      requiresItemId,
      requiresPokedexCaught,
      dialogue,
      dialogueSuccess,
      dialogueDone,
    }
  ) {
    const npcData = {
      id,
      name,
      role: 'story',
      modelUrl,
      ...(storyFlag ? { storyFlag } : {}),
      ...(giftItemId ? { giftItemId, giftQty: giftQty ?? 1 } : {}),
      ...(giftKeyItemId ? { giftKeyItemId } : {}),
      ...(giftSpeciesId ? { giftSpeciesId, giftLevel: giftLevel ?? 15 } : {}),
      ...(requiresKeyItemId ? { requiresKeyItemId } : {}),
      ...(requiresItemId ? { requiresItemId } : {}),
      ...(requiresPokedexCaught ? { requiresPokedexCaught } : {}),
      ...(dialogue ? { dialogue } : {}),
      ...(dialogueSuccess ? { dialogueSuccess } : {}),
      ...(dialogueDone ? { dialogueDone } : {}),
    };
    const ent = this._addNpcEntity(room, {
      id,
      kind: 'story_npc',
      npc: npcData,
      x,
      z,
      yaw,
      label: label || `Talk to ${name}`,
      interactRadius,
    });
    ent.storyNpc = npcData;
    return ent;
  },

  _populateRoomTrainers(room, fallbackCoords = {}) {
    const existingIds = new Set(room.entities.map((e) => e.id));
    const roomTrainers = Object.values(TRAINERS).filter(
      (t) => t && t.interiorId === room.id && !existingIds.has(t.id)
    );
    for (const t of roomTrainers) {
      const pos = t.interiorPos || fallbackCoords[t.id] || { x: 0, z: 0, yaw: 0 };
      this._addTrainerEntity(room, t, {
        x: pos.x,
        z: pos.z,
        yaw: pos.yaw ?? 0,
        interactRadius: pos.interactRadius ?? 2.5,
      });
    }
  },

  _addNpcEntity(room, { id, kind, npc, x, z, yaw = 0, label, interactRadius = 2.6, collide = true, gymId = null, guide = null, checkVisible = null, tab = undefined, shopId = undefined, trade = undefined, requiresItemId = undefined, targetHeight = 1.6 }) {
    let obstacleRef = null;
    if (collide) {
      obstacleRef = { x, z, radius: 0.52, ...(checkVisible ? { checkVisible } : {}) };
      room.circles.push(obstacleRef);
    }
    const ent = {
      id,
      kind,
      npc,
      inst: null,
      x,
      z,
      yaw,
      interactRadius,
      label,
      gymId,
      guide,
      obstacleRef,
      checkVisible,
      ...(tab !== undefined ? { tab } : {}),
      ...(shopId !== undefined ? { shopId } : {}),
      ...(trade !== undefined ? { trade } : {}),
      ...(requiresItemId !== undefined ? { requiresItemId } : {}),
    };
    room.entities.push(ent);

    const p = instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
      targetHeight,
      fallbackColor: 0x38bdf8,
    }).then((inst) => {
      ent.inst = inst;
      inst.root.position.set(ent.x, 0, ent.z);
      inst.root.rotation.y = ent.yaw ?? 0;
      inst.play('Idle');
      if (ent.checkVisible) {
        inst.root.visible = Boolean(ent.checkVisible());
      }
      room.group.add(inst.root);
    });
    room._pendingModels?.push(p);

    return ent;
  },

  _addTrainerEntity(room, trainer, { x, z, y = 0, yaw = 0, interactRadius = 2.6 }) {
    const alertSprite = createAlertSprite();
    alertSprite.position.set(0, 2.15, 0);

    const obstacleRef = { x, z, radius: 0.54 };
    room.circles.push(obstacleRef);
    const ent = {
      id: trainer.id,
      kind: 'trainer',
      trainer,
      inst: null,
      alertSprite,
      alertTimer: 0,
      obstacleRef,
      x,
      z,
      y,
      yaw,
      sightRange: typeof trainer.sightRange === 'number' ? trainer.sightRange : 0,
      interactRadius,
      defeated: this.state.defeatedTrainers.has(trainer.id),
      departing: false,
      departed: false,
    };
    obstacleRef.checkVisible = () => !this._isEntityRemoved(ent);
    room.entities.push(ent);

    const p = instantiateModel(trainer.modelUrl || '/models/npcs/trainer_scout.glb', {
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    }).then((inst) => {
      ent.inst = inst;
      inst.root.position.set(ent.x, ent.y ?? 0, ent.z);
      inst.root.rotation.y = ent.yaw ?? 0;
      inst.play('Idle');
      inst.root.add(alertSprite);
      inst.root.visible = !this._isEntityRemoved(ent);
      room.group.add(inst.root);
    });
    room._pendingModels?.push(p);

    return ent;
  },

  _addTrainerById(room, trainerId, opts, fallback = {}) {
    const trainer = TRAINERS[trainerId] || {
      id: trainerId,
      name: fallback.name || trainerId,
      title: fallback.title || 'Trainer',
      interiorId: room.id,
      modelUrl: fallback.modelUrl || '/models/npcs/trainer_scout.glb',
      party: fallback.party || [],
      dialogueBefore: fallback.dialogueBefore || ['Let us battle!'],
      dialogueAfter: fallback.dialogueAfter || ['Well fought!'],
    };
    return this._addTrainerEntity(room, trainer, opts);
  },

  _getStoryNpcData(id, fallback = {}) {
    return (
      NPCS[id] ||
      STORY_NPCS.find((s) => s && s.id === id) ||
      { id, ...fallback }
    );
  },

  // ---------- Story Cutscene & Departure Wrappers ----------

  markTrainerDeparting(id) {
    if (!id) return;
    this._dynamicVisualsDirty = true;
    if (id === 'rival_lab') {
      this._rivalLabDeparting = true;
      if (this._rivalLabEntity?.inst?.root) {
        this._rivalLabEntity.inst.root.visible = true;
      }
    }
    for (const room of this.rooms.values()) {
      for (const ent of room.entities) {
        if (ent.id === id || ent.trainer?.id === id) {
          ent.departing = true;
          ent.departed = false;
          if (ent.inst?.root) {
            ent.inst.root.visible = true;
          }
        }
      }
    }
  },
};
