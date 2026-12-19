/**
 * InteriorManager: lifecycle, public API, state sync, room enter/exit, interact(), elevator picker,
 * and tile solidity rules. Method groups live in ./interiors/*.js and are installed on the prototype
 * at the bottom of this file. scripts/validate-data.mjs and scripts/verify-reachability.mjs extract
 * rules from the source text of this file plus ./interiors/** — keep those patterns textually intact.
 */
import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { POKERED_DUNGEONS } from '../data/pokeredDungeonData.js';
import { POKERED_INTERIORS, INTERIOR_TILES } from '../data/pokeredInteriorData.js';
import { POKERED_PARITY_MAPS } from '../data/pokeredParityData.js';
import { tileToLocal } from './dungeonBuilder.js';
import { CutsceneRunner } from './cutsceneRunner.js';
import { playChampionOakEntrance } from './interiorCutscenes.js';
import { TRAINERS, STAGE_Y, ROOM_SPACING_X } from './interiors/shared.js';
import { puzzleMethods } from './interiors/puzzles.js';
import { trainerMethods } from './interiors/trainers.js';
import { updateMethods } from './interiors/update.js';
import { roomShellMethods } from './interiors/roomShell.js';
import { furnitureMethods } from './interiors/furniture.js';
import { roomRegistryMethods } from './interiors/roomRegistry.js';
import { roomDecorMethods } from './interiors/roomDecor.js';
import { townRoomBuilderMethods } from './interiors/buildTownRooms.js';
import { gymBuilderMethods } from './interiors/buildGyms.js';
import { dungeonBuilderMethods } from './interiors/buildDungeons.js';
import { houseBuilderMethods } from './interiors/buildHouses.js';
import { cutsceneMethods } from './interiors/cutsceneGlue.js';

export class InteriorManager {
  constructor(scene, camera, vfx, callbacks = {}) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.audio = audio;
    this.callbacks = callbacks || {};
    this.cutscene = new CutsceneRunner({ scene, vfx, audio, getGroundY: () => 0 });

    this.group = new THREE.Group();
    this.group.name = 'InteriorsGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this._stageY = STAGE_Y;
    this._roomSpacingX = ROOM_SPACING_X;
    this.rooms = new Map();
    this.active = false;
    this.activeRoomId = 'bedroom_2f';
    this.currentReturnDoorId = null;

    this.trainer = null;
    this.trainerPos = new THREE.Vector3(0, STAGE_Y, 0);
    this.trainerYaw = 0;

    this.warpCooldown = 0;
    this.encounterCooldown = 0;
    this.stepAccum = 0;
    this._poisonStepAccum = 0;
    this._safariStepAccum = 0;
    this._spinSlide = null;
    this._spinCooldown = 0;
    this._spawnWarpLock = null;
    this._healPadActive = false;
    this._elevatorOrigin = {
      rocket_hideout: { roomId: 'rocket_hideout', spawnKey: 'warp_2' },
      silph_co: { roomId: 'silph_co', spawnKey: 'warp_3' },
      celadon_dept: { roomId: 'celadon_dept', spawnKey: 'warp_5' },
    };
    this._elevatorModalEl = null;
    this._elevatorClose = null;
    this._trainerAlertPending = false;
    this._hubEntered = new Set();
    this._trainerApproach = null;
    this.currentPrompt = null;
    this._promptKey = '';
    this._boundListeners = false;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchVec3 = new THREE.Vector3();

    this.state = {
      hasStarter: false,
      starterId: null,
      rivalStarterId: null,
      labRivalDone: false,
      defeatedTrainers: new Set(),
      badges: new Set(),
      badgeCount: 0,
      storyFlags: new Set(),
      keyItems: new Set(),
      defeatedStatics: new Set(),
      cutBushesCleared: new Set(),
      pushedBoulders: new Set(),
      hallOfFame: false,
      repelSteps: 0,
      leadLevel: 1,
      playerName: 'JOE',
      rivalName: 'EVIL JOE',
    };

    // Room-specific dynamic references & puzzle states
    this._starterBalls = [];
    this._rivalLabEntity = null;
    this._rivalBallPicked = false;
    this._rivalLabDeparting = false;
    this._labOakArriving = false;
    this._mtMoonFossilSceneActive = false;
    this._billTransforming = false;
    this._billHumanRevealed = false;
    this._marowakAscending = false;
    this._glowMeshes = [];
    this._vermilionSwitch1 = 0;
    this._vermilionSwitch2 = 1;
    this._vermilionStep = 0;
    this._vermilionSolved = false;
    this._cinnabarSolvedQuizzes = new Set();
    this._rocketPosterOpened = false;
    this._marowakCalmed = false;
    this._silphCardKeyTaken = false;
    this._silphCardDoorOpen = false;
    this._mansionSwitchState = false;
    this._dynamicSyncCallbacks = [];
    this._dynamicVisualsDirty = true;
    this._dynSig = 0;
    this._frameCount = 0;
    this._wasCutsceneActive = false;
    this._promptLastX = NaN;
    this._promptLastZ = NaN;
    this._promptLastYaw = NaN;
    this._promptLastRoomId = null;
    this._roomRegistry = this._createRoomRegistry();
  }

  async init() {
    await this._spawnPlayer();
    const initialIds = ['bedroom_2f', 'house_1f', 'prof_lab'];
    const pending = [];
    for (const id of initialIds) {
      const room = this.ensureRoomBuilt(id);
      if (room?._pendingModels?.length) {
        pending.push(...room._pendingModels);
      }
    }
    if (pending.length > 0) {
      await Promise.allSettled(pending);
    }
    this._bindInput();
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');
    this.group.add(this.trainer.root);
  }

  setActive(isActive) {
    this.active = Boolean(isActive);
    this.group.visible = this.active;
    if (!this.active) {
      this.cutscene?.cancel?.();
      input.releaseAll();
      this._spinSlide = null;
      this.currentPrompt = null;
      this._promptKey = '';
      this._clearTrainerApproach();
      this._closeElevatorPicker();
    } else {
      this._restoreApproachedTrainers();
      this.encounterCooldown = Math.max(this.encounterCooldown, 0.35);
      for (const [id, room] of this.rooms.entries()) {
        room.group.visible = id === this.activeRoomId;
      }
      this._snapCamera();
      this._updateInteractionPrompt();
    }
  }

  _toSet(val) {
    if (val instanceof Set) return new Set(val);
    if (Array.isArray(val)) return new Set(val);
    return new Set();
  }

  _hasKeyItem(id) {
    if (!id) return false;
    if (this.state.keyItems.has(id) || this.state.storyFlags.has(id)) return true;
    if (id === 'silph_scope' && this.state.storyFlags.has('got_silph_scope')) return true;
    if (id === 'card_key' && (this._silphCardKeyTaken || this.state.storyFlags.has('silph_card_key_taken'))) return true;
    return false;
  }

  _hasBadge(id) {
    return Boolean(id && this.state.badges.has(id));
  }

  _isEntityRemoved(ent) {
    if (!ent) return false;
    if (ent.departed) return true;
    if (ent.kind === 'trainer' && ent.trainer) {
      if (ent.defeated && ent.trainer.despawnsOnDefeat && !ent.departing) {
        return true;
      }
      if (
        ent.trainer.clearedByTrainer &&
        this.state.defeatedTrainers.has(ent.trainer.clearedByTrainer)
      ) {
        return true;
      }
      if (
        ent.trainer.clearedByFlag &&
        this.state.storyFlags.has(ent.trainer.clearedByFlag)
      ) {
        return true;
      }
    }
    return false;
  }

  syncState({
    hasStarter,
    starterId,
    rivalStarterId,
    labRivalDone,
    defeatedTrainers,
    badges,
    badgeCount,
    storyFlags,
    keyItems,
    defeatedStatics,
    cutBushesCleared,
    pushedBoulders,
    hallOfFame,
    repelSteps,
    leadLevel,
    playerName,
    rivalName,
  } = {}) {
    if (typeof hasStarter === 'boolean') this.state.hasStarter = hasStarter;
    if (starterId !== undefined) this.state.starterId = starterId;
    if (rivalStarterId !== undefined) this.state.rivalStarterId = rivalStarterId;
    if (typeof labRivalDone === 'boolean') this.state.labRivalDone = labRivalDone;
    if (defeatedTrainers) {
      this.state.defeatedTrainers = this._toSet(defeatedTrainers);
    }
    if (badges !== undefined) {
      this.state.badges = this._toSet(badges);
    }
    if (typeof badgeCount === 'number' && Number.isFinite(badgeCount)) {
      this.state.badgeCount = Math.max(0, Math.floor(badgeCount));
    } else if (badges !== undefined) {
      this.state.badgeCount = this.state.badges.size;
    }
    if (storyFlags !== undefined) {
      this.state.storyFlags = this._toSet(storyFlags);
    }
    if (keyItems !== undefined) {
      this.state.keyItems = this._toSet(keyItems);
    }
    if (defeatedStatics !== undefined) {
      this.state.defeatedStatics = this._toSet(defeatedStatics);
    }
    if (cutBushesCleared !== undefined) {
      this.state.cutBushesCleared = this._toSet(cutBushesCleared);
    }
    if (pushedBoulders !== undefined) {
      this.state.pushedBoulders = this._toSet(pushedBoulders);
    }
    if (typeof hallOfFame === 'boolean') {
      this.state.hallOfFame = hallOfFame;
    }
    if (typeof repelSteps === 'number' && Number.isFinite(repelSteps)) {
      this.state.repelSteps = Math.max(0, Math.floor(repelSteps));
    }
    if (typeof leadLevel === 'number' && Number.isFinite(leadLevel)) {
      this.state.leadLevel = Math.max(1, Math.floor(leadLevel));
    }
    if (typeof playerName === 'string' && playerName.trim()) {
      this.state.playerName = playerName.trim();
    }
    if (typeof rivalName === 'string' && rivalName.trim()) {
      this.state.rivalName = rivalName.trim();
    }

    if (this.state.storyFlags.has('vermilion_gym_solved') || this.state.badges.has('thunder_badge')) {
      this._vermilionSolved = true;
    }
    if (this.state.storyFlags.has('rocket_poster_opened') || this.state.defeatedTrainers.has('hideout_giovanni')) {
      this._rocketPosterOpened = true;
    }
    if (this.state.storyFlags.has('marowak_calmed') || this.state.storyFlags.has('fuji_saved')) {
      this._marowakCalmed = true;
    }
    if (this.state.keyItems.has('card_key') || this.state.storyFlags.has('silph_card_key_taken')) {
      this._silphCardKeyTaken = true;
    }
    if (this.state.storyFlags.has('silph_card_door_open') || this.state.storyFlags.has('silph_saved')) {
      this._silphCardDoorOpen = true;
    }
    if (storyFlags !== undefined) {
      const mansionOn = this.state.storyFlags.has('mansion_switch_on');
      if (mansionOn !== Boolean(this._mansionSwitchState)) {
        this._mansionSwitchState = mansionOn;
        this._dynamicVisualsDirty = true;
      }
    }

    if (!this.state.hasStarter && !this.state.labRivalDone && !this.cutscene?.isActive) {
      this._rivalBallPicked = false;
      this._rivalLabDeparting = false;
      if (this._rivalLabEntity) {
        if (this._rivalLabEntity.homeX === undefined) {
          this._rivalLabEntity.homeX = this._rivalLabEntity.x;
          this._rivalLabEntity.homeZ = this._rivalLabEntity.z;
          this._rivalLabEntity.homeYaw = this._rivalLabEntity.yaw ?? 0;
        }
        const hx = this._rivalLabEntity.homeX;
        const hz = this._rivalLabEntity.homeZ;
        const hyaw = this._rivalLabEntity.homeYaw;
        this._rivalLabEntity.x = hx;
        this._rivalLabEntity.z = hz;
        this._rivalLabEntity.yaw = hyaw;
        this._rivalLabEntity.inst?.root?.position?.set(hx, 0, hz);
        if (this._rivalLabEntity.inst?.root) {
          this._rivalLabEntity.inst.root.rotation.y = hyaw;
        }
        if (this._rivalLabEntity.obstacleRef) {
          this._rivalLabEntity.obstacleRef.x = hx;
          this._rivalLabEntity.obstacleRef.z = hz;
        }
      }
    }

    if (!this.state.storyFlags.has('bill_helped') && !this._billTransforming && !this.cutscene?.isActive) {
      this._billHumanRevealed = false;
    }

    // Update starter Joeballs on Prof. Joe's lab table
    for (const b of this._starterBalls) {
      if (!b.inst?.root) continue;
      if (!this.state.hasStarter) {
        b.inst.root.visible = true;
      } else if (b.speciesId === this.state.starterId) {
        b.inst.root.visible = false;
      } else if (b.speciesId === this.state.rivalStarterId) {
        b.inst.root.visible = !this.state.labRivalDone && !this._rivalBallPicked;
      } else {
        b.inst.root.visible = true;
      }
    }

    // Update Rival presence in Prof. Joe's Lab
    if (this._rivalLabEntity?.inst?.root) {
      this._rivalLabEntity.inst.root.visible =
        !this.state.labRivalDone || Boolean(this._rivalLabDeparting);
    }

    // Update defeated state for indoor trainers & statics, plus dynamic props
    const resetUndefeated = defeatedTrainers !== undefined;
    for (const room of this.rooms.values()) {
      this._syncRoomEntities(room, resetUndefeated);
    }

    this._refreshDynamicVisuals();

    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  _syncRoomEntities(room, resetUndefeated = false) {
    if (!room) return;
    for (const ent of room.entities) {
      if (ent.kind === 'trainer' && ent.trainer) {
        ent.defeated = this.state.defeatedTrainers.has(ent.trainer.id);
        if (resetUndefeated && !ent.defeated && !ent.departing) {
          const cleared =
            (ent.trainer.clearedByTrainer &&
              this.state.defeatedTrainers.has(ent.trainer.clearedByTrainer)) ||
            (ent.trainer.clearedByFlag &&
              this.state.storyFlags.has(ent.trainer.clearedByFlag));
          if (!cleared) {
            ent.departed = false;
          }
        }
        if (ent.inst?.root) {
          ent.inst.root.visible = !this._isEntityRemoved(ent);
        }
      } else if (ent.checkVisible && ent.inst?.root && ent.kind !== 'rival_lab_npc') {
        ent.inst.root.visible = Boolean(ent.checkVisible());
      } else if ((ent.kind === 'legendary' || ent.kind === 'static_encounter') && ent.staticId) {
        ent.defeated = this.state.defeatedStatics.has(ent.staticId);
        if (ent.inst?.root) ent.inst.root.visible = !ent.defeated;
        if (ent.mesh) ent.mesh.visible = !ent.defeated;
        if (ent.ring) ent.ring.visible = !ent.defeated;
      } else if (ent.kind === 'cut_bush') {
        const cleared = this.state.cutBushesCleared.has(ent.id) || this.state.storyFlags.has(`cut_${ent.id}`);
        if (ent.mesh) ent.mesh.visible = !cleared;
      } else if (ent.kind === 'strength_boulder') {
        const pushed = this.state.pushedBoulders.has(ent.id) || this.state.storyFlags.has(`pushed_${ent.id}`);
        if (ent.mesh) {
          const tx = pushed && ent.pushedX !== undefined ? ent.pushedX : ent.origX;
          const tz = pushed && ent.pushedZ !== undefined ? ent.pushedZ : ent.origZ;
          const ty = pushed && ent.pushedY !== undefined ? ent.pushedY : ent.origY;
          ent.mesh.position.set(tx, ty, tz);
          ent.x = tx;
          ent.z = tz;
          if (ent.obstacleRef) {
            ent.obstacleRef.x = tx;
            ent.obstacleRef.z = tz;
          }
        }
      } else if (ent.kind === 'card_key_pickup') {
        const taken = this._hasKeyItem('card_key') || this._silphCardKeyTaken || this.state.storyFlags.has('silph_saved');
        if (ent.mesh) ent.mesh.visible = !taken;
      } else if (ent.kind === 'tower_marowak') {
        const calmed = this.isTowerMarowakCalmed();
        if (ent.mesh) ent.mesh.visible = !calmed;
      } else if (ent.id === 'celadon_eevee') {
        const taken = this.state.storyFlags.has('celadon_eevee_taken');
        if (ent.mesh) ent.mesh.visible = !taken;
      } else if (ent.id === 'mtmoon_moon_stone') {
        const taken = this.state.storyFlags.has('mtmoon_moon_stone_taken');
        if (ent.mesh) ent.mesh.visible = !taken;
      } else if (ent.id === 'safari_gold_teeth') {
        const taken = this.state.storyFlags.has('got_gold_teeth') || this._hasKeyItem('gold_teeth');
        if (ent.mesh) ent.mesh.visible = !taken;
      } else if (ent.kind === 'story_npc' && ent.mesh && ent.storyNpc?.storyFlag) {
        ent.mesh.visible = !this.state.storyFlags.has(ent.storyNpc.storyFlag);
      }
    }
    if (room.mtMoonHelixMesh || room.mtMoonDomeMesh) {
      const fossilsTaken =
        this.state.storyFlags.has('mtmoon_fossil_taken') && !this._mtMoonFossilSceneActive;
      if (room.mtMoonHelixMesh) room.mtMoonHelixMesh.visible = !fossilsTaken;
      if (room.mtMoonDomeMesh) room.mtMoonDomeMesh.visible = !fossilsTaken;
    }
  }

  /** Cheap fingerprint of state that drives dynamic visuals (catches external mutations). */
  _computeDynamicSig() {
    const s = this.state;
    let h = s.storyFlags.size;
    h = h * 31 + s.defeatedTrainers.size;
    h = h * 31 + s.keyItems.size;
    h = h * 31 + s.badges.size;
    h = h * 31 + s.defeatedStatics.size;
    h = h * 31 + s.cutBushesCleared.size;
    h = h * 31 + s.pushedBoulders.size;
    h = h * 31 + (s.labRivalDone ? 1 : 0);
    h = h * 31 + (s.hasStarter ? 1 : 0);
    h = h * 31 + (this._rivalLabDeparting ? 1 : 0);
    h = h * 31 + (this._mtMoonFossilSceneActive ? 1 : 0);
    h = h * 31 + (this._vermilionStep | 0);
    h = h * 31 + (this._rivalBallPicked ? 1 : 0);
    h = h * 31 + (this._silphCardKeyTaken ? 1 : 0);
    h = h * 31 + (this._silphCardDoorOpen ? 1 : 0);
    h = h * 31 + (this._mansionSwitchState ? 1 : 0);
    h = h * 31 + (this._rocketPosterOpened ? 1 : 0);
    h = h * 31 + (this._marowakCalmed ? 1 : 0);
    return h % 2147483647;
  }

  _refreshDynamicVisuals() {
    this._dynamicVisualsDirty = false;
    for (const fn of this._dynamicSyncCallbacks) {
      fn();
    }
    if (this._rivalLabEntity?.inst?.root) {
      this._rivalLabEntity.inst.root.visible =
        !this.state.labRivalDone || Boolean(this._rivalLabDeparting);
    }
    for (const room of this.rooms.values()) {
      for (const ent of room.entities) {
        if (ent.kind === 'trainer' && ent.inst?.root) {
          ent.inst.root.visible = !this._isEntityRemoved(ent);
        } else if (ent.checkVisible && ent.inst?.root && ent.kind !== 'rival_lab_npc') {
          ent.inst.root.visible = Boolean(ent.checkVisible());
        }
      }
    }
  }

  getActiveRoomMeta() {
    const room = this.rooms.get(this.activeRoomId);
    return {
      roomId: this.activeRoomId,
      isDungeon: Boolean(room?.isDungeon),
      isDarkCave: Boolean(room?.isDarkCave),
      dungeonEntranceDoorId: this.currentReturnDoorId || this.activeRoomId,
    };
  }

  /**
   * Set/clear a story flag locally AND report it to the host so it lands in the
   * persisted game state (syncState() replaces the local Set with the host's copy,
   * so flags only stored here would be dropped on the next sync/save).
   */
  _setStoryFlag(flag, on = true) {
    if (!flag) return;
    if (on) this.state.storyFlags.add(flag);
    else this.state.storyFlags.delete(flag);
    this.callbacks.onStoryFlag?.(flag, Boolean(on));
  }

  toggleMansionSwitch() {
    this._mansionSwitchState = !this._mansionSwitchState;
    this._setStoryFlag('mansion_switch_on', this._mansionSwitchState);
    this._refreshDynamicVisuals();
    audio.playSelect?.();
    return this._mansionSwitchState;
  }

  getRoom(roomId = this.activeRoomId) {
    return this.ensureRoomBuilt(roomId);
  }

  async waitForRoomModels(roomId = this.activeRoomId) {
    const room = this.ensureRoomBuilt(roomId);
    if (room?._pendingModels?.length) {
      await Promise.allSettled(room._pendingModels);
    }
    return room;
  }

  getRoomLabel(roomId = this.activeRoomId) {
    const room = this.rooms.get(roomId) || this.ensureRoomBuilt(roomId);
    if (!room) return 'INDOORS';
    const safePlayer = (this.state.playerName || 'JOE').toUpperCase();
    const safeRival = (this.state.rivalName || 'EVIL JOE').toUpperCase();
    return room.labelTemplate
      .replace(/\{PLAYER\}/gi, safePlayer)
      .replace(/\{RIVAL\}/gi, safeRival);
  }

  getDefaultSpawn(roomId = this.activeRoomId) {
    const room = this.rooms.get(roomId) || this.ensureRoomBuilt(roomId);
    if (!room) return { x: 0, z: 0, yaw: 0 };
    const sp = room.spawns.default || { x: 0, z: 0, yaw: 0 };
    return {
      x: room.offsetX + sp.x,
      z: sp.z,
      yaw: sp.yaw ?? 0,
    };
  }

  getExitReturnDoorId() {
    return this.currentReturnDoorId || this.activeRoomId;
  }

  enterRoom(roomId, spawnKeyOrPos = 'default', returnDoorId = null) {
    // Redirect multi-entrance overworld doors to exact canonical dungeon floors
    if (roomId === 'mt_moon' && returnDoorId === 'mt_moon_east') {
      roomId = 'mt_moon_b1f';
      spawnKeyOrPos = 'mt_moon_east';
    } else if (roomId === 'victory_road' && returnDoorId === 'victory_road_n') {
      roomId = 'victory_road_2f';
      spawnKeyOrPos = 'victory_road_n';
    }

    const prevRoomId = this.activeRoomId;
    if (roomId === 'rocket_hideout_elevator' && prevRoomId && prevRoomId !== 'rocket_hideout_elevator') {
      const src = POKERED_DUNGEONS[prevRoomId];
      const ew = src?.warps?.find((w) => w.isElevatorTrigger);
      if (ew) this._elevatorOrigin.rocket_hideout = { roomId: prevRoomId, spawnKey: `warp_${ew.idx}` };
    } else if (roomId === 'silph_co_elevator' && prevRoomId && prevRoomId !== 'silph_co_elevator') {
      const src = POKERED_DUNGEONS[prevRoomId];
      const ew = src?.warps?.find((w) => w.isElevatorTrigger);
      if (ew) this._elevatorOrigin.silph_co = { roomId: prevRoomId, spawnKey: `warp_${ew.idx}` };
    } else if (roomId === 'celadon_dept_elevator' && prevRoomId && prevRoomId !== 'celadon_dept_elevator') {
      const src = POKERED_INTERIORS[prevRoomId];
      const ew = src?.warps?.find((w) => w.isElevatorTrigger);
      if (ew) this._elevatorOrigin.celadon_dept = { roomId: prevRoomId, spawnKey: `warp_${ew.idx}` };
    }

    const room = this.ensureRoomBuilt(roomId);
    if (!room) {
      console.warn(`[InteriorManager] Unknown roomId: ${roomId}`);
      return {
        roomId: this.activeRoomId,
        label: this.getRoomLabel(),
        returnDoorId: this.getExitReturnDoorId(),
      };
    }

    if (prevRoomId !== roomId) {
      this.cutscene?.cancel?.();
    }
    this.activeRoomId = roomId;

    if (returnDoorId) {
      this.currentReturnDoorId = returnDoorId;
    } else if (spawnKeyOrPos === 'keep' && prevRoomId === roomId && this.currentReturnDoorId) {
      // Preserve existing returnDoorId when resuming the same interior
    } else if (!POKERED_DUNGEONS[roomId] && !POKERED_INTERIORS[roomId] && !POKERED_PARITY_MAPS[roomId]) {
      this.currentReturnDoorId = roomId;
    }

    this._updateParityHubTracking(roomId, prevRoomId, returnDoorId, spawnKeyOrPos);

    if (roomId === 'vermilion_gym' && !this._vermilionSolved && spawnKeyOrPos !== 'keep') {
      this._initVermilionTrashPuzzle();
    }

    for (const [id, r] of this.rooms.entries()) {
      r.group.visible = id === roomId;
    }

    input.releaseAll();
    this._clearTrainerApproach();
    this._spinSlide = null;
    this._spinCooldown = 0.25;
    this._spawnWarpLock = null;
    this._healPadActive = false;
    this.stepAccum = 0;
    this._poisonStepAccum = 0;
    this._safariStepAccum = 0;
    this.warpCooldown = 0.45;
    this.encounterCooldown = 0.65;

    let targetX;
    let targetZ;
    let targetYaw;

    if (spawnKeyOrPos === 'keep' && prevRoomId === roomId) {
      targetX = this.trainerPos.x;
      targetZ = this.trainerPos.z;
      targetYaw = this.trainerYaw;
    } else if (spawnKeyOrPos && typeof spawnKeyOrPos === 'object') {
      if (Number.isFinite(spawnKeyOrPos.tx) && Number.isFinite(spawnKeyOrPos.ty) && room.tileGrid) {
        const pt = tileToLocal(room.tileGrid, spawnKeyOrPos.tx, spawnKeyOrPos.ty);
        targetX = room.offsetX + pt.x;
        targetZ = pt.z;
      } else {
        const rawX = Number(spawnKeyOrPos.x);
        const rawZ = Number(spawnKeyOrPos.z);
        const isWorldCoord =
          Number.isFinite(rawX) &&
          Math.abs(rawX - room.offsetX) <= room.halfW + 1.0;
        targetX = Number.isFinite(rawX)
          ? isWorldCoord
            ? rawX
            : room.offsetX + rawX
          : room.offsetX + (room.spawns.default?.x || 0);
        targetZ = Number.isFinite(rawZ) ? rawZ : room.spawns.default?.z || 0;
      }
      targetYaw = Number.isFinite(Number(spawnKeyOrPos.yaw))
        ? Number(spawnKeyOrPos.yaw)
        : room.spawns.default?.yaw ?? Math.PI;
    } else {
      const requestedKey = typeof spawnKeyOrPos === 'string' ? spawnKeyOrPos : 'default';
      const doorSpawnKey =
        requestedKey === 'default' && returnDoorId && room.spawns[returnDoorId]
          ? returnDoorId
          : requestedKey;
      const sp = room.spawns[doorSpawnKey] || room.spawns.default || { x: 0, z: 0, yaw: Math.PI };
      targetX = room.offsetX + sp.x;
      targetZ = sp.z;
      targetYaw = sp.yaw ?? Math.PI;
    }

    const resolved = this._resolveRoomCollisions(room, targetX, targetZ);
    this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);
    this.trainerYaw = targetYaw;
    if (room.tileGrid && spawnKeyOrPos !== 'keep') {
      const lx = resolved.x - room.offsetX;
      const lz = resolved.z;
      const onWarp = room.warps.find((w) => Math.hypot(lx - w.x, lz - w.z) < (w.radius || 0.55) + 0.15);
      if (onWarp) {
        this._spawnWarpLock = { x: onWarp.x, z: onWarp.z };
      }
    }

    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }

    this._refreshDynamicVisuals();
    this._snapCamera();
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();

    const label = this.getRoomLabel(roomId);
    this.callbacks.onZoneChange?.(label);
    return {
      roomId,
      label,
      returnDoorId: this.currentReturnDoorId,
      theme: room.theme,
      tileset: room.tileGrid?.tileset || null,
      complex: room.tileGrid?.complex || null,
      isDungeon: Boolean(room.isDungeon),
      isDarkCave: Boolean(room.isDarkCave),
    };
  }

  /** Kept for API compatibility: keys now arrive through the input router (see handleKey). */
  _bindInput() {
    this._boundListeners = true;
  }

  /**
   * World-layer key handler. Called by main.js's world handler (via the input router) only when
   * no overlay layer is open and no scripted sequence is running.
   */
  handleKey(e, ctx) {
    if (!this.active || ctx.type !== 'keydown' || ctx.repeat) return;
    if (ctx.code === 'Space') e.preventDefault?.();
    if (this.isModalOpen || !ctx.is('confirm')) return;
    if (this.currentPrompt && !this._trainerAlertPending && !this.cutscene?.isActive) {
      this.interact();
    }
  }

  interact() {
    if (!this.active || !this.currentPrompt || this._trainerAlertPending || this.cutscene?.isActive) return;
    if (this.isModalOpen) return;
    input.releaseAll();

    const room = this.rooms.get(this.activeRoomId);
    let matchedEnt = null;
    if (room) {
      const promptId = this.currentPrompt.id;
      matchedEnt = room.entities.find(
        (e) => e.id === promptId || e.trainer?.id === promptId
      );
      if (matchedEnt && matchedEnt.inst?.root && matchedEnt.kind !== 'starter_ball') {
        this._faceEntityTowardPlayer(matchedEnt);
      }
    }

    if (
      this.currentPrompt.kind === 'trainer' &&
      !this.currentPrompt.defeated &&
      matchedEnt?.trainer
    ) {
      const req = matchedEnt.trainer.requiresBadges;
      const hasBadges =
        !req ||
        (typeof this.state.badgeCount === 'number' && this.state.badgeCount >= req);
      if (hasBadges) {
        this._startIndoorTrainerAlert(room, matchedEnt, { approachToPlayer: false });
        return;
      }
    }

    if (this.currentPrompt.kind === 'lab_rival_trigger') {
      if (this.callbacks.onLabRivalChallenge) {
        this.callbacks.onLabRivalChallenge();
      } else if (this.callbacks.onInteract) {
        this.callbacks.onInteract({
          kind: 'trainer',
          id: 'rival_lab',
          trainer: this.currentPrompt.trainer || TRAINERS.rival_lab || null,
          defeated: false,
        });
      }
      return;
    }

    if (this.currentPrompt.kind === 'trash_can' && matchedEnt) {
      const res = this.solveTrashCan(matchedEnt.canIndex);
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'trash_can',
        canIndex: matchedEnt.canIndex,
        result: res,
        npc: { id: matchedEnt.id, name: 'Trash Can', dialogue: [res.message] },
      });
      return;
    }

    if (this.currentPrompt.kind === 'rocket_poster' && matchedEnt) {
      const gruntDefeated = this.state.defeatedTrainers.has('corner_poster_grunt');
      if (gruntDefeated) {
        this.openRocketPoster();
      }
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'rocket_poster',
        opened: gruntDefeated,
        npc: {
          id: matchedEnt.id,
          name: 'WANTED: GIOVANNI JOE Poster',
          dialogue: [
            "It's a glossy Team Joe-Rocket WANTED poster: 'GIOVANNI JOE — REWARD: J₽ 999,999!'",
            "Hey! There's a switch behind the poster! Let's push it!",
            'Click! A hidden staircase down to the Team Joe-Rocket Hideout opened!',
          ],
        },
      });
      return;
    }

    if (this.currentPrompt.kind === 'mansion_switch' && matchedEnt) {
      const active = this.toggleMansionSwitch();
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'mansion_switch',
        active,
        npc: {
          id: matchedEnt.id,
          name: 'Mewtwojoe Statue Switch',
          dialogue: [
            `Click! You pressed the secret statue switch! Mansion security shutters ${active ? 'shifted open' : 'reset'}!`,
          ],
        },
      });
      return;
    }

    if (this.currentPrompt.kind === 'tower_marowak' && matchedEnt) {
      const hasScope = this._hasKeyItem('silph_scope');
      if (hasScope) {
        this.calmTowerMarowak();
      }
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'tower_marowak',
        hasSilphScope: hasScope,
        npc: {
          id: 'tower_marowak',
          name: 'Restless Spirit',
          dialogue: hasScope
            ? [
                "The Silph Scope unveiled the Ghost as Marowakjoe's restless spirit!",
                'Its sorrowful soul was calmed and ascended peacefully, clearing the way to Mr. Fuji Joe!',
              ]
            : [
                'GHOST: Begone... Intruders...',
                '(You need the SILPH SCOPE from Celadon Rocket Hideout to reveal this spirit!)',
              ],
        },
      });
      return;
    }

    if (this.currentPrompt.kind === 'card_key_pickup' && matchedEnt) {
      this.pickupSilphCardKey();
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'card_key_pickup',
        giftKeyItemId: 'card_key',
        npc: {
          id: 'silph_card_key',
          name: 'Silph Card Key',
          dialogue: [
            '{PLAYER} found the Silph Co. CARD KEY! It unlocks the executive boardroom door!',
          ],
        },
      });
      return;
    }

    if (this.currentPrompt.kind === 'card_key_door' && matchedEnt) {
      const hasCardKey = this._hasKeyItem('card_key') || this._silphCardKeyTaken;
      if (hasCardKey) {
        this.openSilphCardDoor();
      }
      this._promptKey = '';
      this._updateInteractionPrompt();
      this.callbacks.onInteract?.({
        ...this.currentPrompt,
        kind: 'card_key_door',
        hasCardKey,
        npc: {
          id: 'silph_card_door',
          name: 'Silph Security Door',
          dialogue: hasCardKey
            ? ['BEEP! Used the CARD KEY to unlock the boardroom door!']
            : ['It is locked with a CARD KEY! Search the West Wing of Silph Co. HQ!'],
        },
      });
      return;
    }

    if (this.currentPrompt.kind === 'elevator_panel' && matchedEnt) {
      const complex = matchedEnt.complex || 'silph_co';
      if (complex === 'rocket_hideout' && !this._hasKeyItem('lift_key')) {
        audio.playBump?.() ?? audio.playDialog?.();
        this.callbacks.onInteract?.({
          kind: 'npc',
          id: 'elevator_locked',
          npc: {
            id: 'elevator_locked',
            name: 'Hideout Elevator',
            dialogue: ["It's locked! You need Team Rocket's LIFT KEY to operate this elevator!"],
          },
        });
        return;
      }
      this._openElevatorPicker(complex);
      return;
    }

    if (this.callbacks.onInteract) {
      this.callbacks.onInteract(this.currentPrompt);
    } else if (this.currentPrompt.kind === 'trainer' && !this.currentPrompt.defeated) {
      this.callbacks.onTriggerTrainerBattle?.(this.currentPrompt.trainer);
    }
  }

  /** True while an interior-owned modal (elevator floor picker) is on screen. */
  get isModalOpen() {
    return Boolean(this._elevatorModalEl);
  }

  _closeElevatorPicker() {
    if (this._elevatorClose) {
      this._elevatorClose();
    } else if (this._elevatorModalEl) {
      this._elevatorModalEl.remove();
      this._elevatorModalEl = null;
    }
  }

  _openElevatorPicker(complex) {
    this._closeElevatorPicker();
    input.releaseAll();
    const floors =
      complex === 'rocket_hideout'
        ? [
            { label: 'B1F', roomId: 'rocket_hideout' },
            { label: 'B2F', roomId: 'rocket_hideout_b2f' },
            { label: 'B4F', roomId: 'rocket_hideout_b4f' },
          ]
        : complex === 'celadon_dept'
        ? [
            { label: '1F', roomId: 'celadon_dept' },
            { label: '2F', roomId: 'celadon_dept_2f' },
            { label: '3F', roomId: 'celadon_dept_3f' },
            { label: '4F', roomId: 'celadon_dept_4f' },
            { label: '5F', roomId: 'celadon_dept_5f' },
          ]
        : [
            { label: '1F', roomId: 'silph_co' },
            { label: '2F', roomId: 'silph_co_2f' },
            { label: '3F', roomId: 'silph_co_3f' },
            { label: '4F', roomId: 'silph_co_4f' },
            { label: '5F', roomId: 'silph_co_5f' },
            { label: '6F', roomId: 'silph_co_6f' },
            { label: '7F', roomId: 'silph_co_7f' },
            { label: '8F', roomId: 'silph_co_8f' },
            { label: '9F', roomId: 'silph_co_9f' },
            { label: '10F', roomId: 'silph_co_10f' },
            { label: '11F', roomId: 'silph_co_11f' },
          ];

    const overlay = document.createElement('div');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;';
    const card = document.createElement('div');
    card.style.cssText =
      'background:#0f172a;border:2px solid #94a3b8;border-radius:10px;padding:16px;min-width:220px;max-width:280px;color:#f8fafc;box-shadow:0 16px 40px rgba(0,0,0,0.45);';
    const title = document.createElement('div');
    title.textContent =
      complex === 'rocket_hideout'
        ? 'Hideout Elevator'
        : complex === 'celadon_dept'
        ? 'Dept. Store Elevator'
        : 'Silph Co. Elevator';
    title.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:10px;text-align:center;';
    card.appendChild(title);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;';

    let popLayer = null;
    const close = () => {
      popLayer?.();
      popLayer = null;
      overlay.remove();
      if (this._elevatorModalEl === overlay) this._elevatorModalEl = null;
      if (this._elevatorClose === close) this._elevatorClose = null;
    };
    const choose = (fl) => {
      const spec = POKERED_DUNGEONS[fl.roomId] || POKERED_INTERIORS[fl.roomId];
      const ew = spec?.warps?.find((w) => w.isElevatorTrigger);
      const spawnKey = ew ? `warp_${ew.idx}` : 'default';
      this._elevatorOrigin[complex] = { roomId: fl.roomId, spawnKey };
      audio.playStairs?.() ?? audio.playSelect?.();
      close();
      this.callbacks.onRequestWarp?.({ toRoom: fl.roomId, spawnKey });
    };

    const currentOrigin = this._elevatorOrigin[complex]?.roomId;
    for (const fl of floors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCur = fl.roomId === currentOrigin;
      btn.textContent = fl.label;
      btn.style.cssText = `padding:8px 6px;border-radius:6px;border:1px solid ${
        isCur ? '#38bdf8' : '#475569'
      };background:${isCur ? '#1e3a8a' : '#1e293b'};color:#f8fafc;font-weight:600;cursor:pointer;`;
      btn.addEventListener('click', () => choose(fl));
      grid.appendChild(btn);
    }
    card.appendChild(grid);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Cancel (Esc)';
    cancelBtn.style.cssText =
      'margin-top:10px;width:100%;padding:7px;border-radius:6px;border:1px solid #475569;background:#334155;color:#e2e8f0;cursor:pointer;';
    cancelBtn.addEventListener('click', close);
    card.appendChild(cancelBtn);

    const floorBtns = Array.from(grid.querySelectorAll('button'));
    const focusables = [...floorBtns, cancelBtn];
    const onKey = (e, ctx) => {
      // Routed through the input router: this layer is on top while the picker is open, so the
      // key belongs to the picker only.
      const handled = ctx.isAny('cancel', 'confirm', 'up', 'down', 'left', 'right');
      if (!handled) return;
      e.preventDefault();
      if (ctx.is('cancel')) {
        close();
        return;
      }
      let idx = focusables.indexOf(document.activeElement);
      if (idx < 0) idx = 0;
      if (ctx.is('confirm')) {
        focusables[idx]?.click();
        return;
      }
      const cols = 3;
      let next = idx;
      if (ctx.is('left')) next = idx - 1;
      else if (ctx.is('right')) next = idx + 1;
      else if (ctx.is('up')) next = idx >= floorBtns.length ? floorBtns.length - 1 : idx - cols;
      else if (ctx.is('down')) next = idx + cols >= floorBtns.length ? floorBtns.length : idx + cols;
      next = Math.max(0, Math.min(focusables.length - 1, next));
      focusables[next]?.focus();
    };
    popLayer = input.pushLayer('elevatorPicker', onKey, { isActive: () => overlay.isConnected });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    overlay.appendChild(card);
    document.body.appendChild(overlay);
    this._elevatorModalEl = overlay;
    this._elevatorClose = close;
    const startIdx = Math.max(0, floors.findIndex((fl) => fl.roomId === currentOrigin));
    floorBtns[startIdx]?.focus();
  }

  _isDungeonTileSolid(t, room = null) {
    if (
      t === INTERIOR_TILES.VOID ||
      t === INTERIOR_TILES.WALL ||
      t === INTERIOR_TILES.PROP ||
      t === INTERIOR_TILES.COUNTER ||
      t === INTERIOR_TILES.TABLE ||
      t === INTERIOR_TILES.SHELF ||
      t === INTERIOR_TILES.INVISIBLE_WALL ||
      t === INTERIOR_TILES.TRASH_CAN
    ) {
      return true;
    }
    // CUT_BUSH (26), QUIZ_GATE (28), and HIDDEN_STAIRS (29) are not solid in tileGrid:
    // CUT_BUSH & QUIZ_GATE use dynamic _addCutBush / _addLaserBarrier colliders; HIDDEN_STAIRS is walkable.
    if (t === INTERIOR_TILES.WATER) {
      return !(this._hasKeyItem('hm03_surf') && this._hasBadge('soul_badge'));
    }
    if (t === INTERIOR_TILES.GATE_A) {
      return room?.id === 'vermilion_gym' ? !this._vermilionSolved : !this._mansionSwitchState;
    }
    if (t === INTERIOR_TILES.GATE_B) return Boolean(this._mansionSwitchState);
    if (t === INTERIOR_TILES.CARD_DOOR) {
      return !(this._silphCardDoorOpen || this.state.storyFlags.has('silph_card_door_open'));
    }
    return false;
  }

  _resolveParityHubExitWarp(roomId, exitToOverworld) {
    if (!this._hubEntered.has(roomId)) return null;
    if (roomId === 'ss_anne' && (exitToOverworld === 'ss_anne' || exitToOverworld === 'vermilion_dock')) {
      return { toRoom: 'vermilion_dock', spawnKey: 'warp_1' };
    }
    if (roomId === 'viridian_forest') {
      if (exitToOverworld === 'viridian_forest_s') return { toRoom: 'viridian_forest_south_gate', spawnKey: 'warp_0' };
      if (exitToOverworld === 'viridian_forest_n') return { toRoom: 'viridian_forest_north_gate', spawnKey: 'warp_2' };
    }
    if (roomId === 'digletts_cave') {
      if (exitToOverworld === 'digletts_cave') return { toRoom: 'digletts_cave_route2', spawnKey: 'warp_2' };
      if (exitToOverworld === 'digletts_cave_s') return { toRoom: 'digletts_cave_route11', spawnKey: 'warp_2' };
    }
    if (roomId === 'underground_5_6') {
      if (exitToOverworld === 'underground_5_6_n') return { toRoom: 'underground_path_route5', spawnKey: 'warp_2' };
      if (exitToOverworld === 'underground_5_6_s') return { toRoom: 'underground_path_route6', spawnKey: 'warp_2' };
    }
    if (roomId === 'underground_7_8') {
      if (exitToOverworld === 'underground_7_8_w') return { toRoom: 'underground_path_route7', spawnKey: 'warp_2' };
      if (exitToOverworld === 'underground_7_8_e') return { toRoom: 'underground_path_route8', spawnKey: 'warp_2' };
    }
    if (roomId === 'safari_secret_house' && exitToOverworld === 'safari_secret_house') {
      return { toRoom: 'safari_zone_west', spawnKey: 'warp_6' };
    }
    return null;
  }

  ensureRoomBuilt(roomId) {
    if (!roomId) return null;
    if (this.rooms.has(roomId)) {
      return this.rooms.get(roomId);
    }
    const reg = this._roomRegistry?.get(roomId);
    if (!reg) return null;
    reg.build(reg.idx);
    const room = this.rooms.get(roomId) || null;
    if (room) {
      this._syncRoomEntities(room);
      this._refreshDynamicVisuals();
      this._freezeStaticRoomMeshes(room);
    }
    return room;
  }

  async _buildAllRooms() {
    const pending = [];
    for (const id of this._roomRegistry.keys()) {
      const room = this.ensureRoomBuilt(id);
      if (room?._pendingModels?.length) {
        pending.push(...room._pendingModels);
      }
    }
    if (pending.length > 0) {
      await Promise.allSettled(pending);
    }
  }

  playChampionOakEntrance(opts) {
    return playChampionOakEntrance(this, opts);
  }
}

// Method groups live in ./interiors/*.js as plain objects; install them as non-enumerable
// prototype methods so they behave exactly like methods declared in the class body.
for (const methods of [
  puzzleMethods,
  trainerMethods,
  updateMethods,
  roomShellMethods,
  furnitureMethods,
  roomRegistryMethods,
  roomDecorMethods,
  townRoomBuilderMethods,
  gymBuilderMethods,
  dungeonBuilderMethods,
  houseBuilderMethods,
  cutsceneMethods,
]) {
  for (const [key, desc] of Object.entries(Object.getOwnPropertyDescriptors(methods))) {
    if (Object.prototype.hasOwnProperty.call(InteriorManager.prototype, key)) {
      throw new Error(`InteriorManager: duplicate method '${key}'`);
    }
    Object.defineProperty(InteriorManager.prototype, key, { ...desc, enumerable: false });
  }
}
