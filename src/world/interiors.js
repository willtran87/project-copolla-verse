import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  getGlassMat,
  buildWallAndFloorMats,
  createCheckeredFloorTexture,
  createWoodFloorTexture,
  createForestFloorTexture,
  createCaveFloorTexture,
  createIndustrialFloorTexture,
  createObsidianSlateWallTexture,
  getCavePalette,
  buildFacetedRockGeo,
  buildThemeRoomShell,
  createWorldUvBoxGeo,
  createForestTrail,
  buildFacetedForestTree,
  buildFacetedTallGrassPatch,
  buildFacetedStrengthBoulder,
  buildForestGateArchway,
  buildSmashedWallBreach,
  createFramedJoePortrait,
  createJoeTvScreenTexture,
  createJoeOsScreenTexture,
  createJoeFloorCrestMesh,
  buildJoeGuardianBust,
  createJoePlaqueTexture,
  createAncientJoessilDisplay,
  createJoeLumbiaShuttleDisplay,
} from './interiorStyles.js';
import { createDiaryOfDrJoeProp, JOE_GRAVESTONE_EPITAPHS } from './dungeonStyles.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';
import { SPECIES } from '../data/creatures.js';
import { ITEMS, getItemModelUrl } from '../data/items.js';
import { getDungeonEncounterZone, getEncounterZoneById, rollPokeredEncounter } from '../data/kantoEncounters.js';
import * as trainersMod from '../data/trainers.js';
import { POKERED_INTERIOR_TRAINERS } from '../data/pokeredInteriorExtras.js';
// Namespace import so a missing/late `POKERED_INTERIOR_HIDDEN_ITEMS` export never breaks Vite/Node linking.
import * as extraItemsMod from '../data/pokeredExtraItems.js';
import { audio } from '../engine/audio.js';
import { POKERED_DUNGEON_ORDER, POKERED_DUNGEONS, DUNGEON_TILES } from '../data/pokeredDungeonData.js';
import { POKERED_INTERIOR_ORDER, POKERED_INTERIORS, INTERIOR_TILES } from '../data/pokeredInteriorData.js';
import { POKERED_PARITY_ORDER, POKERED_PARITY_MAPS } from '../data/pokeredParityData.js';
import { buildExactPokeredDungeon, tileToLocal, localToTile } from './dungeonBuilder.js';
import { buildExactPokeredInterior } from './pokeredInteriorBuilder.js';
import { buildExactPokeredParityRoom } from './pokeredParityBuilder.js';
import { HERO_URLS, attachRoomGlb } from './interiorHeroProps.js';
import { CutsceneRunner } from './cutsceneRunner.js';
import {
  playLabOakArrival,
  playLabStarterRivalPick,
  playLabRivalApproach,
  playLabRivalExit,
  playLabParcelRivalScene,
  playViridianMartParcelScene,
  playMtMoonFossilTakeScene,
  playIndoorTrainerDeparture,
  playBillTransformation,
  playTowerMarowakAscend,
  playChampionOakEntrance,
} from './interiorCutscenes.js';

const {
  NPCS = {},
  TRAINERS: BASE_TRAINERS = {},
  GYM_GUIDES = {},
  STORY_NPCS = [],
  STATIC_ENCOUNTERS = [],
  formatTrainerName = (tr) => (typeof tr === 'string' ? tr : tr?.name || 'Trainer'),
} = trainersMod;

const TRAINERS = {
  ...BASE_TRAINERS,
  ...POKERED_INTERIOR_TRAINERS,
};

const STAGE_Y = 210;
const ROOM_SPACING_X = 96;
const PLAYER_RADIUS = 0.44;
// Hoisted spin-tile direction table (avoids per-frame object + array allocation).
const SPIN_TILE_DIRS = {
  [DUNGEON_TILES.SPIN_UP]: [0, -1],
  [DUNGEON_TILES.SPIN_DOWN]: [0, 1],
  [DUNGEON_TILES.SPIN_LEFT]: [-1, 0],
  [DUNGEON_TILES.SPIN_RIGHT]: [1, 0],
};
// Entities farther than this from the player skip animation updates in big dungeons.
const ENTITY_ANIM_CULL_DIST_SQ = 28 * 28;
const DUNGEON_PLAYER_RADIUS = 0.36;

const _boxGeoCache = new Map();
function isTextEntryTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
}

function getBoxGeo(w, h, d) {
  const key = `${w}_${h}_${d}`;
  let geo = _boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    _boxGeoCache.set(key, geo);
  }
  return geo;
}

const _floorGeoCache = new Map();
function getFloorBoxGeo(w, h, d, repX, repZ) {
  const key = `${w}_${h}_${d}_${repX}_${repZ}`;
  let geo = _floorGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    if (repX !== 1 || repZ !== 1) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * repX, uv.getY(i) * repZ);
      }
      uv.needsUpdate = true;
    }
    _floorGeoCache.set(key, geo);
  }
  return geo;
}

const _cylGeoCache = new Map();
function getCylGeo(rt, rb, h, segs = 12) {
  const key = `${rt}_${rb}_${h}_${segs}`;
  let geo = _cylGeoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, segs);
    _cylGeoCache.set(key, geo);
  }
  return geo;
}

const _sphereGeoCache = new Map();
function getSphereGeo(r, wSegs = 10, hSegs = 8) {
  const key = `${r}_${wSegs}_${hSegs}`;
  let geo = _sphereGeoCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(r, wSegs, hSegs);
    _sphereGeoCache.set(key, geo);
  }
  return geo;
}

const _proceduralTexCache = new Map();

function getMemoizedProceduralTexture(key, buildCanvas, configureTex) {
  let tex = _proceduralTexCache.get(key);
  if (!tex) {
    const canvas = buildCanvas();
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (configureTex) configureTex(tex);
    _proceduralTexCache.set(key, tex);
  }
  return tex;
}

let _alertSpriteMat = null;
function createAlertSprite() {
  if (!_alertSpriteMat) {
    const tex = getMemoizedProceduralTexture('createAlertSprite', () => {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(48, 48, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 48, 50);
      return canvas;
    });
    _alertSpriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
  }
  const sprite = new THREE.Sprite(_alertSpriteMat);
  sprite.scale.set(0.78, 0.78, 0.78);
  sprite.renderOrder = 999;
  sprite.visible = false;
  return sprite;
}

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

    this.keys = new Set();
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
      this.keys.clear();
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

  // ---------- Puzzle State Helpers ----------

  _initVermilionTrashPuzzle() {
    const cols = 5;
    const rows = 3;
    const total = cols * rows;
    const s1 = Math.floor(Math.random() * total);
    const r = Math.floor(s1 / cols);
    const c = s1 % cols;
    const neighbors = [];
    if (r > 0) neighbors.push((r - 1) * cols + c);
    if (r < rows - 1) neighbors.push((r + 1) * cols + c);
    if (c > 0) neighbors.push(r * cols + (c - 1));
    if (c < cols - 1) neighbors.push(r * cols + (c + 1));
    const s2 = neighbors[Math.floor(Math.random() * neighbors.length)];
    this._vermilionSwitch1 = s1;
    this._vermilionSwitch2 = s2;
    this._vermilionStep = 0;
  }

  solveTrashCan(idx) {
    if (this._vermilionSolved) {
      return {
        status: 'already_solved',
        idx,
        solved: true,
        message: 'The electric barrier is already deactivated!',
      };
    }
    if (this._vermilionStep === 0) {
      if (idx === this._vermilionSwitch1) {
        this._vermilionStep = 1;
        audio.playSelect?.();
        return {
          status: 'first_switch',
          idx,
          solved: false,
          message: "Hey! There is a switch under the trash! Turn it on! The 1st electric lock opened!",
        };
      }
      audio.playBump?.();
      return {
        status: 'empty',
        idx,
        solved: false,
        message: 'Nope! There is only trash here.',
      };
    }

    if (idx === this._vermilionSwitch2) {
      this._vermilionStep = 2;
      this._vermilionSolved = true;
      this._setStoryFlag('vermilion_gym_solved');
      this._refreshDynamicVisuals();
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect?.();
      return {
        status: 'solved',
        idx,
        solved: true,
        message: 'Click! The 2nd electric lock opened! The motorized barrier to Lt. Surge Joe is open!',
      };
    }
    if (idx === this._vermilionSwitch1) {
      return {
        status: 'same_switch',
        idx,
        solved: false,
        message: 'The 1st switch is already active! Check an orthogonally adjacent trash can!',
      };
    }

    this._initVermilionTrashPuzzle();
    audio.playBump?.();
    return {
      status: 'reset',
      idx,
      solved: false,
      message: 'Nope! The electric locks reset! Find the 1st switch again.',
    };
  }

  isCinnabarChamberOpen(idx) {
    const trainerIds = ['cinnabar_quiz_1', 'cinnabar_quiz_2', 'cinnabar_quiz_3'];
    const tid = trainerIds[idx];
    return Boolean(
      this._cinnabarSolvedQuizzes.has(idx) ||
        this.state.storyFlags.has(`cinnabar_quiz_${idx}`) ||
        (tid && this.state.defeatedTrainers.has(tid)) ||
        this.state.badges.has('volcano_badge')
    );
  }

  solveCinnabarQuiz(idx) {
    const num = Number(idx);
    if (!Number.isFinite(num)) return false;
    this._cinnabarSolvedQuizzes.add(num);
    this._setStoryFlag(`cinnabar_quiz_${num}`);
    this._refreshDynamicVisuals();
    audio.playBadge?.() ?? audio.playSelect?.();
    return true;
  }

  markCutBushCleared(bushId) {
    if (!bushId) return;
    this.state.cutBushesCleared.add(bushId);
    this._setStoryFlag(`cut_${bushId}`);
    const room = this.rooms.get(this.activeRoomId);
    for (const r of this.rooms.values()) {
      for (const ent of r.entities) {
        if (ent.kind === 'cut_bush' && ent.id === bushId) {
          if (ent.mesh) ent.mesh.visible = false;
        }
      }
    }
    if (room && this.vfx) {
      const ent = room.entities.find((e) => e.id === bushId);
      if (ent) {
        this.vfx.spawnBurst?.(new THREE.Vector3(room.offsetX + ent.x, STAGE_Y + 0.6, ent.z), 'Grass', 18, 2.5, 0.5);
      }
    }
    audio.playSelect?.();
    this._refreshDynamicVisuals();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  markBoulderPushed(boulderId) {
    if (!boulderId) return;
    this.state.pushedBoulders.add(boulderId);
    this._setStoryFlag(`pushed_${boulderId}`);
    let hostRoomId = null;
    let droppedEnt = null;
    for (const r of this.rooms.values()) {
      for (const ent of r.entities) {
        if (ent.kind === 'strength_boulder' && ent.id === boulderId) {
          hostRoomId = r.id;
          const tx = ent.pushedX !== undefined ? ent.pushedX : ent.origX;
          const tz = ent.pushedZ !== undefined ? ent.pushedZ : ent.origZ;
          const ty = ent.pushedY !== undefined ? ent.pushedY : ent.origY;
          if (ent.mesh) ent.mesh.position.set(tx, ty, tz);
          ent.x = tx;
          ent.z = tz;
          if (ent.obstacleRef) {
            ent.obstacleRef.x = tx;
            ent.obstacleRef.z = tz;
          }
          if (ent.dropsToHole) droppedEnt = ent;
        }
      }
    }
    this._handleBoulderPuzzleFlags(boulderId, hostRoomId, droppedEnt);
    audio.playBump?.();
    this._refreshDynamicVisuals();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  /**
   * Boulder side-effects for Seafoam Islands (hole drops -> B4F current) and
   * Victory Road (pressure switches). Flags:
   *  - `seafoam_boulder_dropped_<boulderId>` (+ `seafoam_b4f_current_stopped` once both B3F boulders fell)
   *  - `victory_road_<1f|2f|3f>_switch`
   */
  _handleBoulderPuzzleFlags(boulderId, hostRoomId, droppedEnt) {
    if (!hostRoomId) return;
    // Read the live Set each time: _setStoryFlag() may trigger a host re-sync that swaps it.
    const has = (f) => this.state.storyFlags.has(f);
    const toast = (msg) => {
      this.callbacks.onToast?.(msg);
      this.callbacks.onPuzzleEvent?.({ roomId: hostRoomId, boulderId, message: msg });
    };

    if (hostRoomId.startsWith('seafoam_islands') && droppedEnt) {
      const dropFlag = `seafoam_boulder_dropped_${boulderId}`;
      if (!has(dropFlag)) {
        this._setStoryFlag(dropFlag);
        if (droppedEnt.mesh) droppedEnt.mesh.visible = false;
        const b3a = has('seafoam_boulder_dropped_seafoam_islands_b3f_boulder_5');
        const b3b = has('seafoam_boulder_dropped_seafoam_islands_b3f_boulder_6');
        if (hostRoomId === 'seafoam_islands_b3f' && b3a && b3b) {
          this._setStoryFlag('seafoam_b4f_current_stopped');
          toast('The boulders plugged the current below — the rushing water on B4F calms down!');
        } else if (hostRoomId === 'seafoam_islands_b3f') {
          toast('SPLASH! The boulder sank into the current below...');
        } else {
          toast('The boulder fell down the hole with a loud THUD!');
        }
      }
    }

    const vrFloor = { victory_road: '1f', victory_road_2f: '2f', victory_road_3f: '3f' }[hostRoomId];
    if (vrFloor) {
      const swFlag = `victory_road_${vrFloor}_switch`;
      if (!has(swFlag)) {
        this._setStoryFlag(swFlag);
        toast('CLICK! The boulder pressed the floor switch — a rock gate rumbles open!');
      }
    }
  }

  isRocketPosterOpened() {
    return Boolean(
      this._rocketPosterOpened ||
        this.state.storyFlags.has('rocket_poster_opened') ||
        this.state.defeatedTrainers.has('hideout_giovanni')
    );
  }

  openRocketPoster() {
    this._rocketPosterOpened = true;
    this._setStoryFlag('rocket_poster_opened');
    this._refreshDynamicVisuals();
    audio.playStairs?.() ?? audio.playSelect?.();
  }

  isTowerMarowakCalmed() {
    return Boolean(
      this._marowakCalmed ||
        this.state.storyFlags.has('marowak_calmed') ||
        this.state.storyFlags.has('fuji_saved')
    );
  }

  calmTowerMarowak() {
    this._marowakCalmed = true;
    this._setStoryFlag('marowak_calmed');
    for (const rid of ['pokemon_tower_6f', 'pokemon_tower']) {
      const tower = this.rooms.get(rid);
      if (tower) {
        const ent = tower.entities.find((e) => e.kind === 'tower_marowak');
        if (ent?.mesh) ent.mesh.visible = Boolean(this._marowakAscending);
      }
    }
    this._refreshDynamicVisuals();
    audio.playHeal?.() ?? audio.playBadge?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  pickupSilphCardKey() {
    this._silphCardKeyTaken = true;
    this.state.keyItems.add('card_key');
    this._setStoryFlag('silph_card_key_taken');
    for (const rid of ['silph_co_5f', 'silph_co']) {
      const silph = this.rooms.get(rid);
      if (silph) {
        const ent = silph.entities.find((e) => e.kind === 'card_key_pickup');
        if (ent?.mesh) ent.mesh.visible = false;
      }
    }
    this._refreshDynamicVisuals();
    audio.playCatchSuccess?.() ?? audio.playSelect?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  openSilphCardDoor() {
    this._silphCardDoorOpen = true;
    this._setStoryFlag('silph_card_door_open');
    this._refreshDynamicVisuals();
    audio.playStairs?.() ?? audio.playSelect?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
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

    this.keys.clear();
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

  _getFramedCameraTarget(room, worldPos) {
    const px = worldPos.x;
    const py = worldPos.y;
    const pz = worldPos.z;
    if (!room) return { x: px, y: py, z: pz };

    const fovRad = THREE.MathUtils.degToRad(Number.isFinite(this.camera?.fov) ? this.camera.fov : 34);
    const aspect = Number.isFinite(this.camera?.aspect) && this.camera.aspect > 0 ? this.camera.aspect : 16 / 9;
    const camDist = 17.28;
    const viewHalfH = camDist * Math.tan(fovRad * 0.5);
    const viewHalfW = viewHalfH * aspect;

    const lx = px - room.offsetX;
    const maxOffX = Math.max(0, room.halfW + 1.2 - viewHalfW);
    let framedLx;
    if (maxOffX <= 0.05) {
      const maxBiasX = Math.min(0.85, room.halfW * 0.22);
      framedLx = THREE.MathUtils.clamp(lx * 0.22, -maxBiasX, maxBiasX);
    } else {
      framedLx = THREE.MathUtils.clamp(lx, -maxOffX, maxOffX);
    }

    const minCamZ = -room.halfD + 5.6;
    const maxCamZ = room.halfD - 4.1;
    let framedLz;
    if (minCamZ >= maxCamZ) {
      const midZ = (minCamZ + maxCamZ) * 0.5;
      const maxBiasZ = Math.min(0.95, room.halfD * 0.25);
      framedLz = THREE.MathUtils.clamp(midZ + (pz - midZ) * 0.25, midZ - maxBiasZ, midZ + maxBiasZ);
    } else {
      framedLz = THREE.MathUtils.clamp(pz, minCamZ, maxCamZ);
    }

    return { x: room.offsetX + framedLx, y: py, z: framedLz };
  }

  _snapCamera() {
    const room = this.rooms.get(this.activeRoomId);
    const target = this._getFramedCameraTarget(room, this.trainerPos);
    this.camera.position.set(target.x, target.y + 15.0, target.z + 9.2);
    this.camera.lookAt(target.x, target.y + 0.5, target.z - 0.2);
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (isTextEntryTarget(e.target)) return;
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
      }
      if (this.isModalOpen || this.callbacks.isInputBlocked?.()) return;
      if (
        (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') &&
        this.currentPrompt &&
        !this._trainerAlertPending &&
        !this.cutscene?.isActive
      ) {
        this.interact();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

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
  }

  _clearTrainerApproach() {
    if (this._trainerApproach?.ent) {
      const ent = this._trainerApproach.ent;
      if (ent.alertSprite) ent.alertSprite.visible = false;
      ent.alertTimer = 0;
      ent.inst?.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  }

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
  }

  _startIndoorTrainerAlert(room, ent, { approachToPlayer = true } = {}) {
    if (!room || !ent || !ent.trainer) return;
    this._trainerAlertPending = true;
    this.keys.clear();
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
  }

  interact() {
    if (!this.active || !this.currentPrompt || this._trainerAlertPending || this.cutscene?.isActive) return;
    if (this.isModalOpen || this.callbacks.isInputBlocked?.()) return;
    this.keys.clear();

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
    this.keys.clear();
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

    const close = () => {
      window.removeEventListener('keydown', onKey, true);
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
    const onKey = (e) => {
      const code = e.code;
      const handled =
        code === 'Escape' ||
        code === 'Enter' ||
        code === 'Space' ||
        code === 'KeyF' ||
        code === 'KeyZ' ||
        code.startsWith('Arrow') ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD';
      if (!handled) return;
      // Capture-phase + stopImmediatePropagation: this keypress belongs to the picker only.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (code === 'Escape') {
        close();
        return;
      }
      if (e.repeat && (code === 'Enter' || code === 'Space' || code === 'KeyF' || code === 'KeyZ')) return;
      let idx = focusables.indexOf(document.activeElement);
      if (idx < 0) idx = 0;
      if (code === 'Enter' || code === 'Space' || code === 'KeyF' || code === 'KeyZ') {
        focusables[idx]?.click();
        return;
      }
      const cols = 3;
      let next = idx;
      if (code === 'ArrowLeft' || code === 'KeyA') next = idx - 1;
      else if (code === 'ArrowRight' || code === 'KeyD') next = idx + 1;
      else if (code === 'ArrowUp' || code === 'KeyW') next = idx >= floorBtns.length ? floorBtns.length - 1 : idx - cols;
      else if (code === 'ArrowDown' || code === 'KeyS') next = idx + cols >= floorBtns.length ? floorBtns.length : idx + cols;
      next = Math.max(0, Math.min(focusables.length - 1, next));
      focusables[next]?.focus();
    };
    window.addEventListener('keydown', onKey, true);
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
  }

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
  }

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
  }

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
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      }

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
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
                this.keys.clear();
                this._spinSlide = { targetX: dest.x, targetZ: dest.z, speed: spinSpeed };
                audio.playStairs?.() ?? audio.playSelect?.();
              }
            }
          }
        } else if (Array.isArray(room.spinTiles) && room.spinTiles.length > 0) {
          for (const st of room.spinTiles) {
            if (Math.hypot(lx - st.x, lz - st.z) < (st.radius || 0.62)) {
              this.keys.clear();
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
            this.keys.clear();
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

          this.keys.clear();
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

          if (w.exitToOverworld) {
            if (room.id === 'prof_lab') {
              if (!this.state.hasStarter) {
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
  }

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
  }

  /** Normalized hidden-item list for an interior room (reads `POKERED_INTERIOR_HIDDEN_ITEMS[roomId]` gracefully). */
  _getInteriorHiddenItems(room = this.rooms.get(this.activeRoomId)) {
    if (!room) return [];
    const table = extraItemsMod.POKERED_INTERIOR_HIDDEN_ITEMS || {};
    const raw = table[room.id];
    const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : [];
    if (!list.length) return [];
    const cache = (room._hiddenItemCache ||= new Map());
    const out = [];
    for (const h of list) {
      if (!h || !h.id) continue;
      let norm = cache.get(h.id);
      if (!norm) {
        let x = Number.isFinite(h.x) ? h.x : null;
        let z = Number.isFinite(h.z) ? h.z : null;
        const tg = room.tileGrid;
        if ((x === null || z === null) && tg && Number.isFinite(h.tx) && Number.isFinite(h.ty)) {
          const ts = tg.tileSize || 1.25;
          x = (h.tx + 0.5) * ts - tg.halfW;
          z = (h.ty + 0.5) * ts - tg.halfD;
        }
        if (x === null || z === null) continue;
        norm = {
          ...h,
          x,
          z,
          qty: h.qty ?? 1,
          itemName: h.itemName || ITEMS[h.itemId]?.name || String(h.itemId || 'item').replace(/_/g, ' ').toUpperCase(),
        };
        cache.set(h.id, norm);
      }
      out.push(norm);
    }
    return out;
  }

  _isInteriorHiddenItemFound(h) {
    const f = this.state.storyFlags;
    return f.has(h.id) || f.has(`interior_hidden_item_${h.id}`);
  }

  /** Call after the player collects an interior hidden item (stores `<id>` + `interior_hidden_item_<id>` story flags). */
  markInteriorHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this._setStoryFlag(hiddenId);
    this._setStoryFlag(`interior_hidden_item_${hiddenId}`);
    this._dynamicVisualsDirty = true;
    this._promptKey = '';
    this.currentPrompt = null;
    if (this.active) this._updateInteractionPrompt();
  }

  /** Itemfinder (joe_finder) helper: nearest uncollected hidden item in the active interior. */
  findNearestInteriorHiddenItem() {
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return null;
    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    let nearest = null;
    let nearestDist = Infinity;
    for (const h of this._getInteriorHiddenItems(room)) {
      if (this._isInteriorHiddenItemFound(h)) continue;
      const d = Math.hypot(h.x - lx, h.z - lz);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = h;
      }
    }
    if (!nearest) return null;
    let dirLabel = 'Right here';
    if (nearestDist > 2.2) {
      const deg = (Math.atan2(nearest.x - lx, -(nearest.z - lz)) * 180) / Math.PI;
      const norm = ((deg % 360) + 360) % 360;
      const dirs = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
      dirLabel = dirs[Math.round(norm / 45) % 8];
    }
    return { item: nearest, dist: Math.round(nearestDist * 10) / 10, dirLabel };
  }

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

    for (const ent of room.entities) {
      if (this._isEntityRemoved(ent)) continue;
      if (ent.inst?.root && !ent.inst.root.visible) continue;
      if (ent.checkVisible && !ent.checkVisible()) continue;
      if (ent.kind === 'starter_ball' && this.state.hasStarter) continue;

      const maxR = ent.interactRadius || bestDist;
      const d = Math.hypot(lx - ent.x, lz - ent.z);
      if (d < Math.min(bestDist, maxR)) {
        bestDist = d;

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
            best = {
              kind: 'npc',
              id: 'rival_lab_wait',
              label: `Talk to ${rivalName}`,
              npc: {
                id: 'rival_lab_wait',
                name: rivalName,
                dialogue: [
                  `${rivalName}: Heh! Gramps said to let you pick first, {PLAYER}. Go grab a Joeball off the table!`,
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
          const canCut = this._hasKeyItem('hm01_cut') && this._hasBadge('cascade_badge');
          best = {
            kind: 'cut_bush',
            id: ent.id,
            bushId: ent.id,
            canCut,
            label: canCut ? 'Cut Thorn Bush (HM01 Cut)' : 'Thorn Bush (Needs HM01 Cut + Cascade Badge)',
          };
        } else if (ent.kind === 'strength_boulder') {
          const canPush = this._hasKeyItem('hm04_strength') && this._hasBadge('rainbow_badge');
          best = {
            kind: 'strength_boulder',
            id: ent.id,
            boulderId: ent.id,
            canPush,
            label: canPush ? 'Push Boulder (HM04 Strength)' : 'Heavy Boulder (Needs HM04 Strength + Rainbow Badge)',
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
  }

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
  }

  // ---------- Room Shell & Furniture Builders ----------

  _addDecor(room, geo, mat, x, y, z, { rotX = 0, rotY = 0, rotZ = 0, castShadow = true, receiveShadow = true } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rotX || rotY || rotZ) {
      mesh.rotation.set(rotX, rotY, rotZ);
    }
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    room.group.add(mesh);
    return mesh;
  }

  _addCylProp(room, x, z, rt, rb, h, color, { segs = 12, collide = false, radius = null, yOffset = 0, emissive = null, roughness = 0.78, metalness = 0.04, flatShading = null, rotX = 0, rotY = 0, rotZ = 0 } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.6, {
            roughness: 0.2,
            metalness: 0.15,
            flatShading: flatShading ?? false,
          })
        : getStdMat(color, roughness, metalness, flatShading !== null ? { flatShading } : {});
    const mesh = this._addDecor(room, getCylGeo(rt, rb, h, segs), mat, x, yOffset + h * 0.5, z, {
      rotX,
      rotY,
      rotZ,
    });
    if (collide) {
      room.circles.push({ x, z, radius: radius ?? Math.max(rt, rb) });
    }
    return mesh;
  }

  _addCavePillar(room, x, z, rt, rb, h, color, { collide = true, radius = null, emissive = null, seed = 17 } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.45, { roughness: 0.24, metalness: 0.12, flatShading: true })
        : getStdMat(color, { roughness: 0.88, metalness: 0.03, flatShading: true });
    const geo = buildFacetedRockGeo(rt, rb, h, 7, 2, 0.16, 0.08, seed);
    const rotY = ((Math.abs(Math.round(x * 13 + z * 29)) % 12) / 12) * Math.PI * 2;
    const mesh = this._addDecor(room, geo, mat, x, 0, z, { rotY });
    if (collide) {
      room.circles.push({ x, z, radius: radius ?? Math.max(rt, rb) });
    }
    return mesh;
  }

  _addCaveRockOutcrop(room, x, z, w, h, d, strataColors = [0x334155, 0x475569, 0x64748b]) {
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    const mats = strataColors.map((c) => getStdMat(c, { roughness: 0.9, metalness: 0.03, flatShading: true }));
    const majorX = w >= d;
    const span = majorX ? w : d;
    const thick = majorX ? d : w;
    const count = Math.max(2, Math.round(span / 1.15));
    const baseGeo = buildFacetedRockGeo(0.56, 0.72, 1.0, 7, 2, 0.14, 0.06, 23);
    const capGeo = buildFacetedRockGeo(0.34, 0.52, 1.0, 6, 1, 0.14, 0.05, 41);

    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const offset = frac * Math.max(0.2, span - thick * 0.7);
      const px = majorX ? x + offset : x;
      const pz = majorX ? z : z + offset;
      const colH = h * (0.85 + ((i * 7 + Math.round(x + z)) % 4) * 0.08);
      const rotY = ((i * 1.1 + x * 0.3) % 6.28);

      const base = new THREE.Mesh(baseGeo, mats[i % mats.length]);
      base.position.set(px, 0, pz);
      base.rotation.y = rotY;
      base.scale.set(thick * 0.86, colH * 0.65, thick * 0.86);
      base.castShadow = true;
      base.receiveShadow = true;
      room.group.add(base);

      const cap = new THREE.Mesh(capGeo, mats[(i + 1) % mats.length]);
      cap.position.set(px, colH * 0.55, pz);
      cap.rotation.y = rotY + 0.8;
      cap.scale.set(thick * 0.78, colH * 0.45, thick * 0.78);
      cap.castShadow = true;
      room.group.add(cap);
    }
  }

  _createRoomShell(
    id,
    index,
    labelTemplate,
    halfW,
    halfD,
    {
      floorTex,
      floorColor,
      wallColor,
      trimColor,
      wallTex = null,
      wallRoughness = null,
      wallMetalness = null,
      wallFlatShading = null,
      trimRoughness = null,
      trimMetalness = null,
      trimFlatShading = null,
      wainscotFillColor = null,
      bevelCapColor = null,
      isDungeon = false,
      isDarkCave = false,
      northExitX = null,
      skipNorthWindows = false,
      northBreachX = null,
      northOpenRanges = [],
      floorCutout = null,
    }
  ) {
    const offsetX = index * ROOM_SPACING_X;
    const grp = new THREE.Group();
    grp.name = `Room_${id}`;
    grp.position.set(offsetX, STAGE_Y, 0);
    grp.visible = false;
    this.group.add(grp);

    const { floorMat, wallMat, trimMat } = buildWallAndFloorMats(
      floorColor || 0xf8fafc,
      wallColor || 0xf1f5f9,
      trimColor || 0x475569,
      {
        wallTex,
        ...(wallRoughness !== null ? { wallRoughness } : {}),
        ...(wallMetalness !== null ? { wallMetalness } : {}),
        ...(wallFlatShading !== null ? { wallFlatShading } : {}),
        ...(trimRoughness !== null ? { trimRoughness } : {}),
        ...(trimMetalness !== null ? { trimMetalness } : {}),
        ...(trimFlatShading !== null ? { trimFlatShading } : {}),
      }
    );
    let floorGeo;
    let floorUvSpec = null;
    if (floorTex) {
      const repX = Math.max(2, Math.round(halfW));
      const repZ = Math.max(2, Math.round(halfD));
      floorMat.map = floorTex;
      floorMat.color.setHex(0xffffff);
      floorGeo = getFloorBoxGeo(halfW * 2, 0.08, halfD * 2, repX, repZ);
      floorUvSpec = { halfW, halfD, repX, repZ };
    } else {
      floorGeo = getBoxGeo(halfW * 2, 0.08, halfD * 2);
    }

    const theme = buildThemeRoomShell(grp, {
      id,
      halfW,
      halfD,
      floorGeo,
      floorMat,
      wallColor,
      wallMat,
      trimMat,
      northExitX,
      skipNorthWindows,
      northBreachX,
      northOpenRanges,
      floorCutout,
      floorUvSpec,
      wainscotFillColor,
      bevelCapColor,
    });

    const room = {
      id,
      index,
      offsetX,
      labelTemplate,
      halfW,
      halfD,
      theme,
      isDungeon: Boolean(isDungeon),
      isDarkCave: Boolean(isDarkCave),
      group: grp,
      boxes: [],
      circles: [],
      entities: [],
      warps: [],
      spinTiles: [],
      stopTiles: [],
      spawns: { default: { x: 0, z: halfD - 1.3, yaw: Math.PI } },
      _pendingModels: [],
      _dynamicObjects: [],
      _floorMat: floorMat,
      _floorUvSpec: floorUvSpec,
      _floorCutout: floorCutout,
    };
    this.rooms.set(id, room);
    return room;
  }

  _addBoxProp(room, x, z, w, h, d, color, { collide = true, emissive = null, yOffset = 0, roughness = 0.78, metalness = 0.04, flatShading = null } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.6, {
            roughness: 0.2,
            metalness: 0.15,
            flatShading: flatShading ?? false,
          })
        : getStdMat(color, roughness, metalness, flatShading !== null ? { flatShading } : {});
    const mesh = new THREE.Mesh(getBoxGeo(w, h, d), mat);
    mesh.position.set(x, yOffset + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    room.group.add(mesh);
    if (collide) {
      room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    }
    return mesh;
  }

  _addRug(room, x, z, w, d, color, borderColor = 0xfef3c7) {
    // Outer woven border
    this._addDecor(
      room,
      getBoxGeo(w + 0.24, 0.018, d + 0.24),
      getStdMat(borderColor, 0.9),
      x,
      0.009,
      z,
      { castShadow: false }
    );

    // Main rug field
    this._addDecor(
      room,
      getBoxGeo(w, 0.026, d),
      getStdMat(color, 0.92),
      x,
      0.013,
      z,
      { castShadow: false }
    );

    // Double-border inner accent frame + corner medallions
    if (w >= 1.2 && d >= 1.2) {
      const borderMat = getStdMat(borderColor, 0.88);
      const inset = 0.16;
      const fw = Math.max(0.4, w - inset * 2);
      const fd = Math.max(0.4, d - inset * 2);
      const yLine = 0.027;
      for (const side of [-1, 1]) {
        this._addDecor(room, getBoxGeo(fw, 0.006, 0.055), borderMat, x, yLine, z + side * (fd * 0.5), { castShadow: false });
        this._addDecor(room, getBoxGeo(0.055, 0.006, fd), borderMat, x + side * (fw * 0.5), yLine, z, { castShadow: false });
      }
      const centerDotMat = getStdMat(color, 0.9);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const mx = x + sx * (fw * 0.5 - 0.08);
          const mz = z + sz * (fd * 0.5 - 0.08);
          this._addDecor(room, getBoxGeo(0.14, 0.008, 0.14), borderMat, mx, 0.028, mz, {
            rotY: Math.PI * 0.25,
            castShadow: false,
          });
          this._addDecor(room, getBoxGeo(0.06, 0.01, 0.06), centerDotMat, mx, 0.029, mz, {
            rotY: Math.PI * 0.25,
            castShadow: false,
          });
        }
      }
    }

    // Delicate edge fringe strips on left and right sides
    const fringeMat = getStdMat(0xf8fafc, 0.92);
    const fringeGeo = getBoxGeo(0.1, 0.01, 0.045);
    const fringeCount = Math.max(3, Math.floor(d / 0.28));
    for (let i = 0; i < fringeCount; i++) {
      const fz = z - d * 0.5 + 0.14 + (i / Math.max(1, fringeCount - 1)) * Math.max(0.1, d - 0.28);
      for (const side of [-1, 1]) {
        this._addDecor(
          room,
          fringeGeo,
          fringeMat,
          x + side * (w * 0.5 + 0.16),
          0.005,
          fz,
          { castShadow: false }
        );
      }
    }
  }

  _addExitOrStairMat(room, x, z, { isStairs = false, stairsUp = false, facing = null, checkVisible = null, ...warpConfig }) {
    const matColor = isStairs ? 0xf59e0b : 0xdc2626;
    const innerBorderColor = isStairs ? 0xb45309 : 0x991b1b;

    // Auto-detect orientation ('north' | 'south' | 'west' | 'east') from proximity to room bounds
    const distN = room.halfD + z;
    const distS = room.halfD - z;
    const distW = room.halfW + x;
    const distE = room.halfW - x;
    let resolvedFacing = facing;
    if (!resolvedFacing) {
      const minX = Math.min(distW, distE);
      const minZ = Math.min(distN, distS);
      if (isStairs && minX <= minZ) {
        resolvedFacing = distW <= distE ? 'west' : 'east';
      } else if (minX < minZ) {
        resolvedFacing = distW <= distE ? 'west' : 'east';
      } else {
        resolvedFacing = distN < distS ? 'north' : 'south';
      }
    }

    // Nudge stairs slightly inward if needed so 6-step run (0.15 * 6 = 0.90m) + flush landing pad fit cleanly inside wall bounds
    let sx = x;
    let sz = z;
    if (isStairs) {
      if (resolvedFacing === 'north' && room.halfD + sz < 1.2) {
        sz = -room.halfD + 1.2;
      } else if (resolvedFacing === 'south' && room.halfD - sz < 1.2) {
        sz = room.halfD - 1.2;
      } else if (resolvedFacing === 'west' && room.halfW + sx < 1.2) {
        sx = -room.halfW + 1.2;
      } else if (resolvedFacing === 'east' && room.halfW - sx < 1.2) {
        sx = room.halfW - 1.2;
      }
    }

    const rotMap = { north: 0, south: Math.PI, west: Math.PI * 0.5, east: -Math.PI * 0.5 };
    const rotY = rotMap[resolvedFacing] ?? 0;
    const distToWall =
      resolvedFacing === 'north'
        ? room.halfD + sz
        : resolvedFacing === 'south'
        ? room.halfD - sz
        : resolvedFacing === 'west'
        ? room.halfW + sx
        : room.halfW - sx;

    // Local rotated group: local -Z always points OUTWARD toward the exit/stair wall
    const rootGrp = new THREE.Group();
    rootGrp.name = isStairs ? `StairGroup_${resolvedFacing}` : `ExitMatGroup_${resolvedFacing}`;
    rootGrp.position.set(sx, 0, sz);
    rootGrp.rotation.y = rotY;
    if (checkVisible) {
      rootGrp.visible = Boolean(checkVisible());
      room._dynamicObjects?.push(rootGrp);
      this._dynamicSyncCallbacks.push(() => {
        rootGrp.visible = Boolean(checkVisible());
      });
    }
    room.group.add(rootGrp);

    const addLocalDecor = (geo, mat, dx, dy, dz, opts = {}) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(dx, dy, dz);
      if (opts.rotX || opts.rotY || opts.rotZ) {
        mesh.rotation.set(opts.rotX || 0, opts.rotY || 0, opts.rotZ || 0);
      }
      mesh.castShadow = opts.castShadow !== false;
      mesh.receiveShadow = opts.receiveShadow !== false;
      rootGrp.add(mesh);
      return mesh;
    };

    const matLocalZ = isStairs
      ? 0.34
      : distToWall < 0.5
      ? distToWall - 0.5
      : distToWall > 0.66
      ? -(distToWall - 0.56)
      : 0;
    const matDepthOuter = isStairs ? 0.54 : 0.92;
    const matDepthInner = isStairs ? 0.42 : 0.76;
    const matDepthFill = isStairs ? 0.3 : 0.62;
    const stripeOff = isStairs ? 0.1 : 0.21;

    // Outer woven border
    addLocalDecor(getBoxGeo(1.46, 0.024, matDepthOuter), getStdMat(0xf8fafc, 0.85, 0.03), 0, 0.012, matLocalZ, {
      castShadow: false,
    });
    // Contrasting inner woven border
    addLocalDecor(getBoxGeo(1.3, 0.03, matDepthInner), getStdMat(innerBorderColor, 0.85, 0.04), 0, 0.015, matLocalZ, {
      castShadow: false,
    });

    const fill = new THREE.Mesh(
      getBoxGeo(1.14, 0.036, matDepthFill),
      getEmissiveMat(matColor, innerBorderColor, 0.28, {
        roughness: 0.78,
        metalness: 0.04,
        flatShading: true,
      })
    );
    fill.position.set(0, 0.018, matLocalZ);
    fill.receiveShadow = true;
    rootGrp.add(fill);

    const stripeMat = getStdMat(0xfef3c7, 0.82, 0.03);
    for (const szOff of [-stripeOff, stripeOff]) {
      addLocalDecor(getBoxGeo(0.78, 0.008, 0.045), stripeMat, 0, 0.038, matLocalZ + szOff, {
        castShadow: false,
      });
    }

    if (isStairs) {
      // Subtle directional chevron on stair approach mat pointing toward the staircase (-Z)
      addLocalDecor(getBoxGeo(0.16, 0.01, 0.045), stripeMat, -0.055, 0.04, matLocalZ - 0.01, {
        rotY: 0.72,
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.16, 0.01, 0.045), stripeMat, 0.055, 0.04, matLocalZ - 0.01, {
        rotY: -0.72,
        castShadow: false,
      });
    }

    if (!isStairs) {
      // Cream/gold directional exit arrow pointing outward (-Z in local space)
      addLocalDecor(getBoxGeo(0.09, 0.012, 0.2), stripeMat, 0, 0.042, matLocalZ + 0.04, {
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.18, 0.012, 0.065), stripeMat, -0.06, 0.042, matLocalZ - 0.08, {
        rotY: 0.72,
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.18, 0.012, 0.065), stripeMat, 0.06, 0.042, matLocalZ - 0.08, {
        rotY: -0.72,
        castShadow: false,
      });

      // Doorway threshold sill placed flush against the perimeter wall/lip (-distToWall)
      const threshZ = -(distToWall - 0.08);
      const stoneSillMat = getStdMat(0x94a3b8, 0.76, 0.06);
      const kickplateMat = getStdMat(0xd97706, 0.45, 0.48);
      addLocalDecor(getBoxGeo(1.78, 0.044, 0.26), stoneSillMat, 0, 0.022, threshZ, { castShadow: false });
      addLocalDecor(getBoxGeo(1.54, 0.016, 0.055), kickplateMat, 0, 0.046, threshZ - 0.04, {
        castShadow: false,
      });

      // Special doorway/breach/gate framing
      if (room.id === 'cerulean_trashed_house' && resolvedFacing === 'north') {
        buildSmashedWallBreach(rootGrp, 0, -distToWall, addLocalDecor);
      } else if (room.id === 'viridian_forest') {
        buildForestGateArchway(rootGrp, 0, 0, 'north', addLocalDecor);
      } else if (resolvedFacing === 'south' && distToWall <= 1.25) {
        // Low-profile cutaway south doorway frame: stepped threshold & flanking jamb bollards
        // so exit doorways read clearly without blocking the camera view into the room.
        const jambMat = getStdMat(0x78350f, 0.78, 0.04);
        const capMat = getStdMat(0xfef3c7, 0.68, 0.08);
        const plinthMat = getStdMat(0x475569, 0.78, 0.08);
        addLocalDecor(getBoxGeo(2.04, 0.055, 0.22), plinthMat, 0, 0.018, threshZ - 0.02, { castShadow: false });
        for (const side of [-1, 1]) {
          const jx = side * 0.92;
          addLocalDecor(getBoxGeo(0.24, 0.14, 0.26), plinthMat, jx, 0.07, threshZ - 0.01);
          addLocalDecor(getBoxGeo(0.18, 0.66, 0.2), jambMat, jx, 0.47, threshZ - 0.01);
          addLocalDecor(getBoxGeo(0.24, 0.08, 0.24), capMat, jx, 0.84, threshZ - 0.01);
        }
      } else if (
        (resolvedFacing === 'north' || resolvedFacing === 'west' || resolvedFacing === 'east') &&
        distToWall <= 1.25
      ) {
        addLocalDecor(getBoxGeo(1.42, 2.08, 0.06), getStdMat(0x0f172a, 0.94, 0.02), 0, 1.04, -distToWall + 0.04, {
          castShadow: false,
        });
        for (const side of [-1, 1]) {
          addLocalDecor(getBoxGeo(0.16, 2.18, 0.14), getStdMat(0x78350f, 0.78, 0.04), side * 0.78, 1.09, -distToWall + 0.07);
        }
        addLocalDecor(getBoxGeo(1.72, 0.18, 0.16), getStdMat(0x78350f, 0.78, 0.04), 0, 2.15, -distToWall + 0.08);
      }
    } else if (stairsUp) {
      // Ascending multi-tread staircase inside local rotated group: 6 steps * 0.15m = 0.90m + flush landing pad
      const isStoneTheme = room.theme === 'cave' || room.theme === 'underground' || room.id === 'indigo_lobby';
      const riserMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.84, 0.04);
      const treadMat = getStdMat(isStoneTheme ? 0x94a3b8 : 0xb45309, 0.74, 0.05);
      const railMat = getStdMat(isStoneTheme ? 0x334155 : 0x5c2d0c, 0.74, 0.06);
      const steps = 6;
      const stepD = 0.15;
      const zStart = -0.02;

      // Flush upper landing pad extending cleanly to wall portal (-distToWall + 0.02)
      const landStart = -0.845;
      const landEnd = !checkVisible && distToWall <= 1.45 && resolvedFacing !== 'south' ? -distToWall + 0.02 : -1.05;
      const landDepth = Math.max(0.2, landStart - landEnd);
      const landZ = (landStart + landEnd) * 0.5;
      addLocalDecor(
        getBoxGeo(1.24, 0.05, landDepth),
        getStdMat(isStoneTheme ? 0x64748b : 0x92400e, 0.82, 0.04),
        0,
        0.955,
        landZ,
        { castShadow: false }
      );
      addLocalDecor(getBoxGeo(1.14, 0.94, landDepth), riserMat, 0, 0.47, landZ);

      for (let s = 0; s < steps; s++) {
        const tH = 0.16 + s * 0.16;
        const stepZ = zStart - s * stepD;
        addLocalDecor(getBoxGeo(1.12, tH, stepD), riserMat, 0, tH * 0.5, stepZ);
        addLocalDecor(getBoxGeo(1.16, 0.045, stepD + 0.025), treadMat, 0, tH + 0.02, stepZ + 0.008);
      }

      const slopeAngle = 0.78;
      const midZ = zStart - ((steps - 1) * stepD) * 0.5;
      const midY = 0.56;
      const spanLen = steps * stepD + 0.14;

      for (const side of [-1, 1]) {
        const rx = side * 0.6;
        addLocalDecor(getBoxGeo(0.08, 0.15, spanLen + 0.1), riserMat, rx, midY - 0.08, midZ, {
          rotX: slopeAngle,
        });
        addLocalDecor(getBoxGeo(0.075, 0.065, spanLen + 0.14), railMat, rx, midY + 0.62, midZ, {
          rotX: slopeAngle,
        });

        const lowY = 0.16;
        const highY = 0.96;
        for (const [nz, ny] of [
          [zStart + 0.08, lowY],
          [zStart - (steps - 1) * stepD - 0.08, highY],
        ]) {
          const postH = 0.68;
          addLocalDecor(getBoxGeo(0.11, postH, 0.11), railMat, rx, ny + postH * 0.5, nz);
          addLocalDecor(getSphereGeo(0.07), treadMat, rx, ny + postH + 0.045, nz);
        }

        for (let b = 1; b <= 4; b++) {
          const frac = b / 5;
          const bz = zStart - frac * ((steps - 1) * stepD);
          const baseTop = 0.16 + frac * 0.8;
          addLocalDecor(getBoxGeo(0.045, 0.6, 0.045), treadMat, rx, baseTop + 0.3, bz);
        }
      }

      // Frame wall-mounted ascending stairwell exits with a recessed dark portal & archway (skip south cutaway edge)
      if (!checkVisible && distToWall <= 1.45 && resolvedFacing !== 'south') {
        const archZ = -distToWall + 0.05;
        const archMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.84, 0.06);
        const capMat = getStdMat(isStoneTheme ? 0x64748b : 0x92400e, 0.78, 0.06);
        addLocalDecor(getBoxGeo(1.26, 2.08, 0.05), getStdMat(0x0f172a, 0.95, 0.02), 0, 1.04, archZ - 0.015, {
          castShadow: false,
        });
        for (const side of [-1, 1]) {
          addLocalDecor(getBoxGeo(0.18, 2.18, 0.12), archMat, side * 0.72, 1.09, archZ + 0.02);
        }
        addLocalDecor(getBoxGeo(1.66, 0.22, 0.15), capMat, 0, 2.18, archZ + 0.03);
      }
    } else {
      // Recessed descending staircase dropping cleanly below floor level (y = 0 -> -1.12)
      const isStoneTheme = room.theme === 'cave' || room.theme === 'underground' || room.id === 'indigo_lobby';
      const riserMat = getStdMat(isStoneTheme ? 0x334155 : 0x6b3210, 0.86, 0.04);
      const treadMat = getStdMat(isStoneTheme ? 0x94a3b8 : 0xc07a38, 0.72, 0.04);
      const nosingMat = getStdMat(isStoneTheme ? 0xcbd5e1 : 0xe9b872, 0.68, 0.04);
      const railMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.74, 0.06);
      const shaftMat = getStdMat(isStoneTheme ? 0x0f172a : 0x261409, 0.92, 0.02);

      const steps = 6;
      const stepD = 0.17;
      const stepRise = 0.16;
      const shaftBottom = -1.16;

      // Sealed lower stairwell shaft enclosure so void never peeks through floor cutout
      addLocalDecor(getBoxGeo(1.24, 0.08, 1.2), shaftMat, 0, shaftBottom, -0.57, { castShadow: false });
      for (const side of [-1, 1]) {
        addLocalDecor(getBoxGeo(0.06, 1.16, 1.2), shaftMat, side * 0.59, -0.58, -0.57, { castShadow: false });
      }
      addLocalDecor(getBoxGeo(1.24, 1.16, 0.06), shaftMat, 0, -0.58, -1.15, { castShadow: false });
      // Upper floor-edge riser face at entrance (y = -0.08..0)
      addLocalDecor(getBoxGeo(1.16, 0.12, 0.03), riserMat, 0, -0.06, -0.005, { castShadow: false });
      // Flush timber threshold nosing right at top entrance
      addLocalDecor(getBoxGeo(1.26, 0.03, 0.08), nosingMat, 0, 0.005, 0.02, { castShadow: false });

      // Descending steps s = 0..5 from topY = -0.16 down to -0.96
      for (let s = 0; s < steps; s++) {
        const topY = -(s + 1) * stepRise;
        const stepZ = -(s + 0.5) * stepD;
        const riserTop = topY - 0.032;
        const riserH = Math.max(0.04, riserTop - shaftBottom);
        addLocalDecor(getBoxGeo(1.14, riserH, stepD), riserMat, 0, shaftBottom + riserH * 0.5, stepZ, {
          castShadow: false,
        });
        addLocalDecor(getBoxGeo(1.14, 0.036, stepD + 0.015), treadMat, 0, topY - 0.018, stepZ + 0.004, {
          castShadow: false,
        });
        addLocalDecor(getBoxGeo(1.14, 0.014, 0.026), nosingMat, 0, topY - 0.002, stepZ + stepD * 0.5 + 0.003, {
          castShadow: false,
        });
      }

      // Finished perimeter floor curbs framing the 3 non-entrance edges of the stairwell opening
      addLocalDecor(getBoxGeo(1.3, 0.07, 0.07), railMat, 0, 0.035, -1.155, { castShadow: false });
      for (const side of [-1, 1]) {
        const rx = side * 0.61;
        addLocalDecor(getBoxGeo(0.07, 0.07, 1.22), railMat, rx, 0.035, -0.58, { castShadow: false });

        // Low waist-high safety balustrade keeping south view of the steps unobstructed
        addLocalDecor(getBoxGeo(0.075, 0.055, 1.18), railMat, rx, 0.5, -0.58);
        for (const pz of [-0.04, -1.14]) {
          addLocalDecor(getBoxGeo(0.095, 0.52, 0.095), railMat, rx, 0.26, pz);
          addLocalDecor(getSphereGeo(0.06), treadMat, rx, 0.555, pz);
        }
        for (let b = 1; b <= 3; b++) {
          const bz = -0.04 - (b / 4) * 1.1;
          addLocalDecor(getBoxGeo(0.042, 0.44, 0.042), treadMat, rx, 0.26, bz);
        }
      }

      // Keep hidden Rocket Hideout stairwell flush with floor until switch is pressed
      if (checkVisible && room._floorCutout && room._floorMat) {
        const c = room._floorCutout;
        const cw = c.x1 - c.x0;
        const cd = c.z1 - c.z0;
        const ccx = (c.x0 + c.x1) * 0.5;
        const ccz = (c.z0 + c.z1) * 0.5;
        const uvSpec = room._floorUvSpec;
        const coverGeo = uvSpec
          ? createWorldUvBoxGeo(cw, 0.08, cd, ccx, ccz, uvSpec.halfW, uvSpec.halfD, uvSpec.repX, uvSpec.repZ)
          : getBoxGeo(cw, 0.08, cd);
        const coverMesh = new THREE.Mesh(coverGeo, room._floorMat);
        coverMesh.name = 'HiddenStairFloorCover';
        coverMesh.position.set(ccx, -0.04, ccz);
        coverMesh.receiveShadow = true;
        coverMesh.visible = !checkVisible();
        room.group.add(coverMesh);
        room._dynamicObjects?.push(coverMesh);
        this._dynamicSyncCallbacks.push(() => {
          coverMesh.visible = !checkVisible();
        });
      }
    }

    room.warps.push({
      x: sx,
      z: sz,
      radius: 0.8,
      ...(checkVisible ? { checkActive: checkVisible } : {}),
      ...warpConfig,
    });
  }

  _addTeleporterPad(room, x, z, teleporterTo, { color = 0xd946ef, radius = 0.58 } = {}) {
    this._addDecor(room, getCylGeo(0.68, 0.72, 0.04, 16), getStdMat(0x1e293b, 0.65, 0.15), x, 0.02, z, {
      castShadow: false,
    });
    const pad = new THREE.Mesh(
      getCylGeo(0.54, 0.54, 0.05, 16),
      getEmissiveMat(color, color, 0.65, { roughness: 0.2, metalness: 0.15 })
    );
    pad.position.set(x, 0.035, z);
    room.group.add(pad);
    this._glowMeshes.push({ roomId: room.id, mesh: pad });
    room.warps.push({ x, z, radius, teleporterTo });
    return pad;
  }

  _addSpinTile(room, x, z, dirX, dirZ, destX, destZ, { color = 0x38bdf8 } = {}) {
    const yaw = Math.atan2(dirX, dirZ);
    const tileGroup = new THREE.Group();
    tileGroup.position.set(x, 0.02, z);
    tileGroup.rotation.y = yaw;
    room.group.add(tileGroup);
    room._dynamicObjects?.push(tileGroup);

    const base = new THREE.Mesh(getBoxGeo(1.05, 0.03, 1.05), getStdMat(0x334155, 0.65, 0.15));
    tileGroup.add(base);

    const arrowMat = getEmissiveMat(color, color, 0.55, { roughness: 0.2, metalness: 0.15 });
    // Chevron pointing along +Z in local tile space (rotated by yaw)
    const shaft = new THREE.Mesh(getBoxGeo(0.18, 0.04, 0.5), arrowMat);
    shaft.position.set(0, 0.015, -0.08);
    tileGroup.add(shaft);
    const head = new THREE.Mesh(getCylGeo(0.02, 0.28, 0.34, 3), arrowMat);
    head.rotation.x = Math.PI * 0.5;
    head.position.set(0, 0.025, 0.22);
    tileGroup.add(head);
    this._glowMeshes.push({ roomId: room.id, mesh: shaft });

    room.spinTiles.push({ x, z, dirX, dirZ, destX, destZ, radius: 0.56, speed: (59.73 / 8) * (room.tileGrid?.tileSize || 1.25) });
  }

  _addStopTile(room, x, z) {
    this._addDecor(room, getBoxGeo(1.05, 0.03, 1.05), getStdMat(0x64748b, 0.72), x, 0.015, z, {
      castShadow: false,
    });
    this._addDecor(room, getCylGeo(0.32, 0.32, 0.04, 12), getStdMat(0xfacc15, 0.6), x, 0.025, z, {
      castShadow: false,
    });
    room.stopTiles.push({ x, z });
  }

  _addCutBush(room, id, x, z) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects?.push(grp);

    const trunk = new THREE.Mesh(getCylGeo(0.16, 0.22, 0.5, 8), getStdMat(0x78350f, 0.85));
    trunk.position.y = 0.25;
    grp.add(trunk);

    const foliageMat = getStdMat(0x166534, 0.74);
    const thornMat = getStdMat(0x4ade80, 0.65);
    const crown = new THREE.Mesh(getSphereGeo(0.56, 10, 8), foliageMat);
    crown.position.y = 0.72;
    crown.castShadow = true;
    grp.add(crown);
    const procBush = [trunk, crown];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const lobe = new THREE.Mesh(getSphereGeo(0.28, 8, 6), thornMat);
      lobe.position.set(Math.cos(a) * 0.34, 0.65, Math.sin(a) * 0.34);
      grp.add(lobe);
      procBush.push(lobe);
    }
    // Real cut_bush.glb replaces the procedural spheres once loaded (visibility still follows the group)
    attachRoomGlb(this, room, grp, HERO_URLS.cutBush, { h: 1.0, hide: procBush, fallbackColor: 0x166534 });

    const isVisible = () =>
      !this.state.cutBushesCleared.has(id) && !this.state.storyFlags.has(`cut_${id}`);
    grp.visible = isVisible();
    this._dynamicSyncCallbacks.push(() => {
      grp.visible = isVisible();
    });

    room.circles.push({ x, z, radius: 0.62, checkVisible: isVisible });
    room.entities.push({
      id,
      kind: 'cut_bush',
      mesh: grp,
      x,
      z,
      interactRadius: 2.0,
      checkVisible: isVisible,
    });
    return grp;
  }

  _addStrengthBoulder(room, id, x, z, pushedX, pushedZ, pushedY = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects?.push(grp);

    const isIceCave = room.id === 'seafoam_islands';
    buildFacetedStrengthBoulder(
      grp,
      isIceCave ? 0x94a3b8 : 0x78716c,
      isIceCave ? 0x64748b : 0x57534e
    );

    // Subtle floor recess marker at pushed destination
    this._addDecor(room, getCylGeo(0.58, 0.58, 0.03, 12), getStdMat(0x1e293b, 0.9), pushedX, 0.015, pushedZ, {
      castShadow: false,
    });

    const isPushed = () =>
      this.state.pushedBoulders.has(id) || this.state.storyFlags.has(`pushed_${id}`);

    const obstacleRef = {
      x,
      z,
      radius: 0.68,
      checkVisible: () => !isPushed() || pushedY >= -0.1,
    };
    room.circles.push(obstacleRef);

    const ent = {
      id,
      kind: 'strength_boulder',
      mesh: grp,
      obstacleRef,
      origX: x,
      origZ: z,
      origY: 0,
      pushedX,
      pushedZ,
      pushedY,
      x,
      z,
      interactRadius: 2.1,
      checkVisible: () => !isPushed(),
    };
    room.entities.push(ent);

    this._dynamicSyncCallbacks.push(() => {
      const p = isPushed();
      const tx = p ? pushedX : x;
      const tz = p ? pushedZ : z;
      const ty = p ? pushedY : 0;
      grp.position.set(tx, ty, tz);
      ent.x = tx;
      ent.z = tz;
      obstacleRef.x = tx;
      obstacleRef.z = tz;
    });
    return ent;
  }

  _addLaserBarrier(room, x, z, w, d, color, checkOpenFn) {
    const beam = new THREE.Mesh(
      getBoxGeo(w, 1.55, d),
      getEmissiveMat(color, color, 0.72, {
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 0.72,
      })
    );
    beam.position.set(x, 0.8, z);
    room.group.add(beam);
    room._dynamicObjects?.push(beam);
    this._glowMeshes.push({ roomId: room.id, mesh: beam });

    const checkActive = () => !checkOpenFn();
    beam.visible = checkActive();
    this._dynamicSyncCallbacks.push(() => {
      beam.visible = checkActive();
    });

    room.boxes.push({
      x,
      z,
      hw: w * 0.5,
      hd: d * 0.5,
      checkActive,
    });
    return beam;
  }

  _populateRoomStatics(room) {
    const statics = (Array.isArray(STATIC_ENCOUNTERS) ? STATIC_ENCOUNTERS : []).filter(
      (s) => s && s.interiorId === room.id
    );
    for (const s of statics) {
      const pos = s.interiorPos || { x: 0, z: -6 };
      const spec = SPECIES[s.speciesId];
      const isMewtwo = Boolean(s.isMewtwo);
      const fallbackColor = isMewtwo
        ? 0xc084fc
        : s.speciesId === 'zapdosjoe'
        ? 0xfacc15
        : s.speciesId === 'moltresjoe'
        ? 0xf97316
        : 0x38bdf8;
      const baseY = isMewtwo ? 0.65 : 0.35;
      const isActive = () => !this.state.defeatedStatics.has(s.id);

      const ringGeo = new THREE.RingGeometry(1.05, 1.35, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        getEmissiveMat(
          isMewtwo ? 0xfacc15 : fallbackColor,
          isMewtwo ? 0xfacc15 : fallbackColor,
          0.85,
          {
            roughness: 0.45,
            metalness: 0.08,
            flatShading: true,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          }
        )
      );
      ring.position.set(pos.x, 0.05, pos.z);
      ring.visible = isActive();
      room.group.add(ring);

      room.circles.push({
        x: pos.x,
        z: pos.z,
        radius: 0.85,
        checkVisible: isActive,
      });

      const ent = {
        id: s.id,
        kind: isMewtwo ? 'legendary' : 'static_encounter',
        staticId: s.id,
        speciesId: s.speciesId,
        level: s.level || 50,
        zone: s.zone || room.labelTemplate,
        isMewtwo,
        name: s.name || spec?.name || s.speciesId,
        inst: null,
        ring,
        x: pos.x,
        z: pos.z,
        interactRadius: 2.6,
        defeated: !isActive(),
        checkVisible: isActive,
        label: `Challenge ${s.name || spec?.name || s.speciesId} (Lv.${s.level || 50})`,
      };
      room.entities.push(ent);

      this._dynamicSyncCallbacks.push(() => {
        const active = isActive();
        if (ent.inst?.root) ent.inst.root.visible = active;
        ring.visible = active;
      });

      const p = instantiateModel(
        spec?.modelUrl || `/models/creatures/${s.speciesId}.glb`,
        {
          targetHeight: spec?.targetHeight || (isMewtwo ? 1.75 : 1.45),
          fallbackColor,
        }
      ).then((inst) => {
        ent.inst = inst;
        inst.root.position.set(ent.x, baseY, ent.z);
        inst.play('Idle');
        inst.root.visible = isActive();
        room.group.add(inst.root);
      });
      room._pendingModels?.push(p);
    }
  }

  _addInteriorItemOrb(
    room,
    { id, x, z, storyFlag, itemId, qty = 1, name, dialogue, color = 0xfacc15 }
  ) {
    const resolvedName = name || ITEMS[itemId]?.name || itemId;
    const itemColorHex = ITEMS[itemId]?.color
      ? Number.parseInt(String(ITEMS[itemId].color).replace('#', ''), 16)
      : null;
    const orbColor = Number.isFinite(itemColorHex) ? itemColorHex : color;
    const isTaken = () => this.state.storyFlags.has(storyFlag);

    const orbGroup = new THREE.Group();
    orbGroup.position.set(x, 0, z);
    orbGroup.visible = !isTaken();
    room.group.add(orbGroup);
    room._dynamicObjects?.push(orbGroup);

    const ring = new THREE.Mesh(
      getCylGeo(0.36, 0.38, 0.04, 16),
      getEmissiveMat(0xffffff, orbColor, 0.45, { roughness: 0.3, metalness: 0.2 })
    );
    ring.position.y = 0.02;
    orbGroup.add(ring);

    const sphere = new THREE.Mesh(
      getSphereGeo(0.24, 12, 10),
      getEmissiveMat(orbColor, orbColor, 0.7, { roughness: 0.18, metalness: 0.25 })
    );
    sphere.position.y = 0.34;
    sphere.castShadow = true;
    orbGroup.add(sphere);
    this._glowMeshes.push({ roomId: room.id, mesh: sphere });
    // Real item_orb.glb on the item-tinted ring (glowing sphere stays as the load-failure fallback)
    orbGroup.userData.itemOrbGlb = true;
    attachRoomGlb(this, room, orbGroup, HERO_URLS.itemOrb, {
      h: 0.46,
      y: 0.08,
      hide: [sphere],
      fallbackColor: orbColor,
    });

    this._dynamicSyncCallbacks.push(() => {
      orbGroup.visible = !isTaken();
    });

    const orbData = {
      id,
      name: resolvedName,
      storyFlag,
      giftItemId: itemId,
      giftQty: qty,
      dialogue: dialogue || [
        `{PLAYER} found ${qty > 1 ? `${qty}× ` : ''}${resolvedName}! Put it in the Bag!`,
      ],
    };
    const ent = {
      id,
      kind: 'story_npc',
      mesh: orbGroup,
      npc: orbData,
      storyNpc: orbData,
      x,
      z,
      interactRadius: 2.0,
      label: `Pick up ${resolvedName}${qty > 1 ? ` ×${qty}` : ''}`,
      checkVisible: () => !isTaken(),
    };
    room.entities.push(ent);
    return ent;
  }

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
  }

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
  }

  _addForestTree(room, x, z, { scale = 1, collide = true, radius = 0.62 } = {}) {
    buildFacetedForestTree(
      room,
      x,
      z,
      { scale, collide, radius },
      (r, geo, mat, dx, dy, dz, opts) => this._addDecor(r, geo, mat, dx, dy, dz, opts)
    );
  }

  _addForestHedge(room, x, z, w, d) {
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    this._addBoxProp(room, x, z, w, 0.36, d, 0x14532d, { collide: false, roughness: 0.88, flatShading: true });
    this._addBoxProp(room, x, z, Math.max(0.4, w - 0.16), 0.72, Math.max(0.4, d - 0.16), 0x166534, {
      collide: false,
      yOffset: 0.36,
      roughness: 0.84,
      flatShading: true,
    });
    const treeCount = Math.max(2, Math.floor(w / 1.65));
    const span = Math.max(0.4, w - 1.2);
    for (let i = 0; i < treeCount; i++) {
      const frac = treeCount === 1 ? 0.5 : i / (treeCount - 1);
      const tx = x - span * 0.5 + frac * span;
      this._addForestTree(room, tx, z, { scale: 0.92 + (i % 2) * 0.12, collide: false });
    }
  }

  _addTallGrassPatch(room, x, z, w, d) {
    buildFacetedTallGrassPatch(room, x, z, w, d, (r, geo, mat, dx, dy, dz, opts) =>
      this._addDecor(r, geo, mat, dx, dy, dz, opts)
    );
  }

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
  }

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
  }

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
  }

  _addComputerProp(room, x, z, screenColor = 0x38bdf8) {
    // Preserve exact workstation collision footprint
    room.boxes.push({ x, z, hw: 1.35 * 0.5, hd: 0.85 * 0.5 });

    const woodDark = getStdMat(0x78350f, 0.75);
    const woodTop = getStdMat(0x92400e, 0.68);
    const metalMat = getStdMat(0x334155, 0.45, 0.55);

    // Tabletop with beveled rim
    this._addDecor(room, getBoxGeo(1.35, 0.06, 0.85), woodTop, x, 0.69, z);
    this._addDecor(room, getBoxGeo(1.39, 0.035, 0.89), woodDark, x, 0.655, z);
    // 4 legs + side & back modesty panels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.075, 0.65, 0.075), woodDark, x + sx * 0.58, 0.325, z + sz * 0.34);
      }
      this._addDecor(room, getBoxGeo(0.04, 0.46, 0.64), woodDark, x + sx * 0.58, 0.42, z);
    }
    this._addDecor(room, getBoxGeo(1.16, 0.42, 0.04), woodDark, x, 0.44, z - 0.34);

    // Keyboard + mouse pad + mouse on desk
    this._addDecor(room, getBoxGeo(0.48, 0.025, 0.18), getStdMat(0xcbd5e1, 0.7), x - 0.14, 0.732, z + 0.22);
    this._addDecor(room, getBoxGeo(0.42, 0.014, 0.12), getStdMat(0x94a3b8, 0.72), x - 0.14, 0.75, z + 0.22, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.22, 0.01, 0.22), getStdMat(0x1e293b, 0.85), x + 0.22, 0.725, z + 0.22, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.065, 0.028, 0.1), getStdMat(0xe2e8f0, 0.6), x + 0.22, 0.742, z + 0.21);

    // Desktop PC tower beside monitor on right side of desk
    const pcX = x + 0.48;
    const pcZ = z - 0.08;
    this._addDecor(room, getBoxGeo(0.22, 0.44, 0.42), getStdMat(0xdbeafe, 0.62), pcX, 0.94, pcZ);
    this._addDecor(room, getBoxGeo(0.18, 0.05, 0.02), metalMat, pcX, 1.07, pcZ + 0.21);
    this._addDecor(room, getBoxGeo(0.18, 0.08, 0.02), getStdMat(0x94a3b8, 0.7), pcX, 0.83, pcZ + 0.21);
    const towerLed = this._addBoxProp(room, pcX + 0.05, pcZ + 0.215, 0.025, 0.025, 0.015, 0x22c55e, {
      collide: false,
      emissive: 0x16a34a,
      yOffset: 0.96,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: towerLed });

    // Contoured CRT monitor housing with angled neck/stand
    const monX = x - 0.14;
    this._addDecor(room, getBoxGeo(0.38, 0.04, 0.3), getStdMat(0xcbd5e1, 0.65), monX, 0.74, z - 0.12);
    this._addDecor(room, getBoxGeo(0.16, 0.08, 0.16), getStdMat(0x94a3b8, 0.65), monX, 0.79, z - 0.12, { rotX: -0.18 });
    this._addDecor(room, getBoxGeo(0.68, 0.5, 0.18), getStdMat(0xe2e8f0, 0.58), monX, 1.05, z - 0.06);
    this._addDecor(room, getBoxGeo(0.5, 0.38, 0.26), getStdMat(0xcbd5e1, 0.62), monX, 1.05, z - 0.24);
    this._addDecor(room, getBoxGeo(0.58, 0.4, 0.03), getStdMat(0x1e293b, 0.55), monX, 1.05, z + 0.025);

    // Glowing bezel-framed "JOE-OS v1.0" terminal screen
    const osTex = createJoeOsScreenTexture(
      typeof screenColor === 'number'
        ? '#' + (screenColor >>> 0).toString(16).padStart(6, '0')
        : '#22d3ee'
    );
    const scr = new THREE.Mesh(
      getBoxGeo(0.51, 0.33, 0.025),
      getStdMat(0xffffff, {
        map: osTex,
        emissive: screenColor,
        emissiveMap: osTex,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        flatShading: false,
      })
    );
    scr.position.set(monX, 0.885 + 0.33 * 0.5, z + 0.04);
    room.group.add(scr);
    this._glowMeshes.push({ roomId: room.id, mesh: scr });

    // Tiny green power LED on monitor bezel
    const monLed = this._addBoxProp(room, monX + 0.22, z + 0.04, 0.028, 0.028, 0.015, 0x22c55e, {
      collide: false,
      emissive: 0x16a34a,
      yOffset: 0.815,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: monLed });
  }

  _addBookshelf(room, x, z, width = 1.6) {
    // Preserve exact bookcase collision footprint
    room.boxes.push({ x, z, hw: width * 0.5, hd: 0.65 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.74);
    const woodDark = getStdMat(0x5c2d0c, 0.78);
    const woodTrim = getStdMat(0x92400e, 0.68);

    // Plinth base & top crown molding
    this._addDecor(room, getBoxGeo(width + 0.06, 0.14, 0.68), woodDark, x, 0.07, z);
    this._addDecor(room, getBoxGeo(width + 0.1, 0.12, 0.72), woodTrim, x, 1.81, z);
    this._addDecor(room, getBoxGeo(width + 0.14, 0.06, 0.76), woodDark, x, 1.9, z);

    // Recessed back panel & left/right side stiles
    this._addDecor(room, getBoxGeo(width - 0.1, 1.64, 0.06), woodDark, x, 0.96, z - 0.26);
    for (const side of [-1, 1]) {
      const sx = x + side * (width * 0.5 - 0.05);
      this._addDecor(room, getBoxGeo(0.1, 1.64, 0.6), woodMain, sx, 0.96, z);
      this._addDecor(room, getBoxGeo(0.06, 1.64, 0.05), woodTrim, sx, 0.96, z + 0.3);
    }

    // 3 shelves + bottom deck & top deck
    const shelfYs = [0.17, 0.67, 1.17, 1.69];
    for (const sy of shelfYs) {
      this._addDecor(room, getBoxGeo(width - 0.16, 0.055, 0.56), woodMain, x, sy, z + 0.01);
    }

    // Varied heights/widths/colors of upright & tilted books across 3 shelves
    const bookColors = [
      0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xf97316,
      0xa855f7, 0x14b8a6, 0xec4899, 0x0ea5e9, 0xe2e8f0,
    ];
    const shelfSpecs = [
      { yBase: 0.2, tiltIdx: 3, maxFill: 0.78 },
      { yBase: 0.7, tiltIdx: 1, maxFill: 0.72 },
      { yBase: 1.2, tiltIdx: 2, maxFill: 0.58 },
    ];
    const innerW = width - 0.28;
    for (let s = 0; s < shelfSpecs.length; s++) {
      const spec = shelfSpecs[s];
      const count = Math.max(4, Math.floor(innerW / 0.16));
      let curX = x - innerW * 0.5 + 0.06;
      for (let i = 0; i < count; i++) {
        if (curX > x - innerW * 0.5 + innerW * spec.maxFill) break;
        const bw = 0.075 + ((i * 7 + s * 3) % 4) * 0.018;
        const bh = 0.27 + ((i * 5 + s * 11) % 5) * 0.032;
        const bd = 0.24 + ((i + s) % 3) * 0.03;
        const col = bookColors[(i * 3 + s * 5) % bookColors.length];
        const tilted = i === spec.tiltIdx;
        const rotZ = tilted ? -0.22 : 0;
        const bx = curX + bw * 0.5 + (tilted ? 0.04 : 0);
        this._addDecor(
          room,
          getBoxGeo(bw, bh, bd),
          getStdMat(col, 0.68),
          bx,
          spec.yBase + bh * 0.5,
          z + 0.11,
          { rotZ }
        );
        curX += bw + (tilted ? 0.07 : 0.015);
      }
      // Small brass bookend holding the shelf row
      this._addDecor(
        room,
        getBoxGeo(0.04, 0.18, 0.18),
        getStdMat(0xeab308, 0.38, 0.65),
        curX + 0.03,
        spec.yBase + 0.09,
        z + 0.12
      );
    }

    // Small decorative potted plant accent on top-right shelf & top cornice
    const plantX = x + innerW * 0.32;
    this._addDecor(room, getCylGeo(0.09, 0.07, 0.12, 8), getStdMat(0xc2410c, 0.78), plantX, 1.26, z + 0.1);
    this._addDecor(room, getSphereGeo(0.11, 8, 6), getStdMat(0x16a34a, 0.72), plantX, 1.37, z + 0.1);
  }

  _addTvProp(room, x, z) {
    // Preserve exact TV stand collision footprint
    room.boxes.push({ x, z, hw: 1.3 * 0.5, hd: 0.7 * 0.5 });

    const cabMat = getStdMat(0x475569, 0.72);
    const cabDark = getStdMat(0x334155, 0.75);
    // Media cabinet with open lower shelf
    this._addDecor(room, getBoxGeo(1.3, 0.06, 0.7), cabDark, x, 0.03, z);
    this._addDecor(room, getBoxGeo(1.3, 0.06, 0.7), cabMat, x, 0.49, z);
    this._addDecor(room, getBoxGeo(1.16, 0.04, 0.62), cabMat, x, 0.26, z);
    this._addDecor(room, getBoxGeo(1.22, 0.44, 0.06), cabDark, x, 0.26, z - 0.31);
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.08, 0.44, 0.68), cabMat, x + side * 0.61, 0.26, z);
    }
    // Small game cartridges stacked in open lower shelf
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.18), getStdMat(0xef4444, 0.65), x - 0.28, 0.305, z + 0.12);
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.18), getStdMat(0x3b82f6, 0.65), x - 0.04, 0.305, z + 0.14);

    // Contoured retro CRT television housing
    const tvBody = getStdMat(0x1e293b, 0.62);
    const tvRear = getStdMat(0x0f172a, 0.7);
    this._addDecor(room, getBoxGeo(0.98, 0.66, 0.26), tvBody, x, 0.85, z - 0.01);
    this._addDecor(room, getBoxGeo(0.72, 0.5, 0.24), tvRear, x, 0.85, z - 0.23);
    // Dark recessed screen bezel
    this._addDecor(room, getBoxGeo(0.72, 0.5, 0.03), tvRear, x - 0.08, 0.85, z + 0.12);

    // Glowing "JOE NEWS LIVE" CRT screen with portrait & ticker
    const tvTex = createJoeTvScreenTexture('news');
    const scr = new THREE.Mesh(
      getBoxGeo(0.64, 0.42, 0.03),
      getStdMat(0xffffff, {
        map: tvTex,
        emissive: 0xffffff,
        emissiveMap: tvTex,
        emissiveIntensity: 0.62,
        roughness: 0.28,
        flatShading: false,
      })
    );
    scr.position.set(x - 0.08, 0.64 + 0.42 * 0.5, z + 0.14);
    room.group.add(scr);
    this._glowMeshes.push({ roomId: room.id, mesh: scr });

    // Side speaker grille slats + rotary channel knobs
    const slatMat = getStdMat(0x475569, 0.7);
    for (let s = 0; s < 4; s++) {
      this._addDecor(room, getBoxGeo(0.14, 0.02, 0.02), slatMat, x + 0.37, 0.64 + s * 0.055, z + 0.125, {
        castShadow: false,
      });
    }
    const knobMat = getStdMat(0xcbd5e1, 0.35, 0.6);
    for (const ky of [0.95, 1.06]) {
      this._addDecor(room, getCylGeo(0.038, 0.038, 0.04, 10), knobMat, x + 0.37, ky, z + 0.13, {
        rotX: Math.PI * 0.5,
      });
    }

    // Twin angled rabbit-ear antennas on top
    const antMat = getStdMat(0x94a3b8, 0.3, 0.75);
    this._addDecor(room, getBoxGeo(0.18, 0.04, 0.14), tvRear, x, 1.2, z - 0.04);
    for (const side of [-1, 1]) {
      this._addDecor(room, getCylGeo(0.012, 0.012, 0.42, 6), antMat, x + side * 0.14, 1.38, z - 0.04, {
        rotZ: -side * 0.46,
      });
      this._addDecor(room, getSphereGeo(0.026, 8, 6), antMat, x + side * 0.23, 1.56, z - 0.04);
    }

    // Detailed retro SNES game console in front
    const cx = x + 0.15;
    const cz = z + 0.55;
    this._addDecor(room, getBoxGeo(0.48, 0.065, 0.36), getStdMat(0xd1d5db, 0.62), cx, 0.032, cz);
    this._addDecor(room, getBoxGeo(0.42, 0.045, 0.3), getStdMat(0x9ca3af, 0.65), cx, 0.085, cz);
    // Cartridge slot + inserted cartridge
    this._addDecor(room, getBoxGeo(0.24, 0.025, 0.065), getStdMat(0x374151, 0.7), cx, 0.112, cz - 0.04);
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.04), getStdMat(0x6366f1, 0.55), cx, 0.132, cz - 0.04);
    // Power & reset switches + two front controller ports
    this._addDecor(room, getBoxGeo(0.06, 0.02, 0.045), getStdMat(0x7c3aed, 0.5), cx - 0.1, 0.115, cz + 0.08);
    this._addDecor(room, getBoxGeo(0.06, 0.02, 0.045), getStdMat(0x8b5cf6, 0.5), cx + 0.1, 0.115, cz + 0.08);
    for (const px of [-0.1, 0.1]) {
      this._addDecor(room, getBoxGeo(0.09, 0.03, 0.02), getStdMat(0x1e293b, 0.7), cx + px, 0.035, cz + 0.185, {
        castShadow: false,
      });
    }
  }

  _addSlotMachineProp(room, x, z, bodyColor) {
    // Preserve exact slot machine collision footprint
    room.boxes.push({ x, z, hw: 0.95 * 0.5, hd: 0.85 * 0.5 });

    const bodyMat = getStdMat(bodyColor, 0.55);
    const darkTrim = getStdMat(0x1e293b, 0.65);
    const metalMat = getStdMat(0x94a3b8, 0.32, 0.72);

    // Stepped base + collar
    this._addDecor(room, getBoxGeo(0.95, 0.54, 0.85), bodyMat, x, 0.27, z);
    this._addDecor(room, getBoxGeo(0.98, 0.07, 0.88), darkTrim, x, 0.56, z);
    // Upper cabinet & angled upper bezel
    this._addDecor(room, getBoxGeo(0.88, 0.84, 0.72), bodyMat, x, 1.0, z - 0.04);
    this._addDecor(room, getBoxGeo(0.84, 0.48, 0.14), darkTrim, x, 1.12, z + 0.29, { rotX: -0.14 });

    // Glowing 3-reel display window with vertical dividers
    const screen = this._addBoxProp(room, x, z + 0.35, 0.7, 0.36, 0.04, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.94,
    });
    screen.rotation.x = -0.14;
    this._glowMeshes.push({ roomId: room.id, mesh: screen });

    for (const dx of [-0.12, 0.12]) {
      this._addDecor(room, getBoxGeo(0.03, 0.38, 0.055), darkTrim, x + dx, 1.12, z + 0.365, {
        rotX: -0.14,
        castShadow: false,
      });
    }
    // Reel symbols
    const symColors = [0xef4444, 0x3b82f6, 0x22c55e];
    for (let r = 0; r < 3; r++) {
      this._addDecor(
        room,
        getBoxGeo(0.12, 0.09, 0.025),
        getStdMat(symColors[r], 0.45),
        x + (r - 1) * 0.22,
        1.12,
        z + 0.375,
        { rotX: -0.14, castShadow: false }
      );
    }

    // Metallic coin payout tray
    this._addDecor(room, getBoxGeo(0.58, 0.13, 0.2), metalMat, x, 0.62, z + 0.42);
    this._addDecor(room, getBoxGeo(0.46, 0.06, 0.12), darkTrim, x, 0.67, z + 0.44);

    // Pull-lever arm on right side with red spherical handle
    this._addDecor(room, getCylGeo(0.06, 0.06, 0.1, 10), metalMat, x + 0.48, 0.98, z + 0.02, {
      rotZ: Math.PI * 0.5,
    });
    this._addDecor(room, getCylGeo(0.024, 0.024, 0.46, 8), metalMat, x + 0.55, 1.2, z + 0.07, {
      rotX: 0.24,
    });
    this._addDecor(room, getSphereGeo(0.085, 10, 8), getStdMat(0xef4444, 0.35), x + 0.55, 1.42, z + 0.13);

    // Illuminated top marquee & glowing jackpot dome beacon
    this._addDecor(room, getBoxGeo(0.84, 0.22, 0.54), darkTrim, x, 1.53, z - 0.02);
    const marquee = this._addBoxProp(room, x, z + 0.25, 0.72, 0.15, 0.03, 0xfde047, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 1.455,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: marquee });

    this._addDecor(room, getCylGeo(0.14, 0.16, 0.08, 12), metalMat, x, 1.68, z - 0.02);
    const dome = new THREE.Mesh(
      getSphereGeo(0.13, 12, 8),
      getEmissiveMat(0xfacc15, 0xeab308, 0.65, { roughness: 0.2, metalness: 0.15 })
    );
    dome.position.set(x, 1.76, z - 0.02);
    room.group.add(dome);
    this._glowMeshes.push({ roomId: room.id, mesh: dome });
  }

  _addGymStatue(room, x, z, gymId, pillarColor, { badgeId = null, leaderName, gymTitle, lines } = {}) {
    // Preserve exact statue collision footprint
    room.boxes.push({ x, z, hw: 0.85 * 0.5, hd: 0.85 * 0.5 });

    const stoneDark = getStdMat(0x475569, 0.82);
    const stoneMid = getStdMat(0x64748b, 0.78);
    const stoneLight = getStdMat(0xcbd5e1, 0.68);
    const pillarMat = getStdMat(pillarColor, 0.65);

    // Stepped octagonal stone plinth
    this._addDecor(room, getCylGeo(0.5, 0.55, 0.18, 8), stoneDark, x, 0.09, z);
    this._addDecor(room, getCylGeo(0.42, 0.46, 0.18, 8), stoneMid, x, 0.27, z);
    this._addDecor(room, getCylGeo(0.44, 0.44, 0.07, 8), stoneLight, x, 0.395, z);

    // Fluted column pedestal with trim collar
    this._addDecor(room, getCylGeo(0.28, 0.3, 0.94, 8), pillarMat, x, 0.9, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      this._addDecor(
        room,
        getBoxGeo(0.055, 0.9, 0.055),
        stoneLight,
        x + Math.cos(a) * 0.26,
        0.9,
        z + Math.sin(a) * 0.26
      );
    }
    this._addDecor(room, getCylGeo(0.36, 0.31, 0.11, 8), stoneLight, x, 1.425, z);

    // Sculpted low-poly Gym Leader Joe guardian bust perched on top
    const gymBustPortraitMap = {
      pewter: 'brock_joe',
      cerulean: 'misty_joe',
      vermilion: 'lt_surge_joe',
      celadon: 'erika_joe',
      fuchsia: 'koga_joe',
      saffron: 'sabrina_joe',
      cinnabar: 'blaine_joe',
      viridian: 'giovanni_joe',
    };
    const bustKey = gymBustPortraitMap[String(gymId || '').replace(/_gym$/i, '').toLowerCase()] || 'prof_joe';
    buildJoeGuardianBust(room.group, x, 1.48, z, pillarMat, {
      stoneMat: stoneLight,
      scale: 0.96,
      portraitKey: bustKey,
    });

    // Framed glowing golden Gym plaque on front
    this._addDecor(room, getBoxGeo(0.42, 0.34, 0.06), getStdMat(0x78350f, 0.55), x, 0.92, z + 0.31);
    const crest = this._addBoxProp(room, x, z + 0.335, 0.32, 0.24, 0.03, 0xfacc15, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.8,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: crest });

    room.entities.push({
      id: `statue_${gymId}`,
      kind: 'gym_statue',
      gymId,
      badgeId,
      leaderName,
      gymTitle,
      lines,
      x,
      z,
      interactRadius: 2.0,
      label: leaderName ? `Read Gym Statue (${leaderName})` : 'Read Gym Statue',
    });
  }

  _addBedProp(room, x, z, blanketColor = 0xef4444) {
    // Preserve exact 1.5 x 2.2 bed collision box
    room.boxes.push({ x, z, hw: 1.5 * 0.5, hd: 2.2 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.74);
    const woodTrim = getStdMat(0x92400e, 0.68);
    // Bed frame base
    this._addDecor(room, getBoxGeo(1.48, 0.28, 2.16), woodMain, x, 0.24, z);
    // Tall slatted headboard (north) & lower footboard (south) with corner posts
    this._addDecor(room, getBoxGeo(1.5, 0.86, 0.12), woodMain, x, 0.48, z - 1.02);
    this._addDecor(room, getBoxGeo(1.54, 0.07, 0.16), woodTrim, x, 0.93, z - 1.02);
    this._addDecor(room, getBoxGeo(1.5, 0.52, 0.1), woodMain, x, 0.29, z + 1.03);
    this._addDecor(room, getBoxGeo(1.54, 0.06, 0.14), woodTrim, x, 0.57, z + 1.03);
    for (const sx of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.11, 1.02, 0.12), woodTrim, x + sx * 0.7, 0.51, z - 1.02);
      this._addDecor(room, getBoxGeo(0.11, 0.64, 0.11), woodTrim, x + sx * 0.7, 0.32, z + 1.03);
    }

    // Mattress, comforter, folded white top sheet & twin pillows
    this._addDecor(room, getBoxGeo(1.34, 0.18, 1.94), getStdMat(0xf8fafc, 0.88), x, 0.46, z);
    this._addDecor(room, getBoxGeo(1.38, 0.12, 1.32), getStdMat(blanketColor, 0.84), x, 0.55, z + 0.3);
    this._addDecor(room, getBoxGeo(1.4, 0.08, 0.22), getStdMat(0xf1f5f9, 0.86), x, 0.59, z - 0.28);
    for (const px of [-0.32, 0.32]) {
      this._addDecor(room, getBoxGeo(0.52, 0.14, 0.38), getStdMat(0xffffff, 0.86), x + px, 0.61, z - 0.7, {
        rotX: 0.14,
      });
    }
  }

  _addPottedPlant(room, x, z, boxSize = 0.72) {
    // Preserve exact pot collision box
    room.boxes.push({ x, z, hw: boxSize * 0.5, hd: boxSize * 0.5 });

    const potMat = getStdMat(0xb45309, 0.76);
    const rimMat = getStdMat(0xc2410c, 0.72);
    this._addDecor(room, getCylGeo(0.36, 0.26, 0.44, 10), potMat, x, 0.22, z);
    this._addDecor(room, getCylGeo(0.4, 0.38, 0.09, 10), rimMat, x, 0.46, z);
    this._addDecor(room, getCylGeo(0.33, 0.33, 0.04, 10), getStdMat(0x3f2e21, 0.92), x, 0.48, z);

    // Layered foliage cluster
    const leafDark = getStdMat(0x15803d, 0.74);
    const leafBright = getStdMat(0x22c55e, 0.7);
    this._addDecor(room, getCylGeo(0.05, 0.07, 0.38, 6), getStdMat(0x78350f, 0.85), x, 0.65, z);
    this._addDecor(room, getSphereGeo(0.34, 10, 8), leafDark, x, 0.82, z);
    this._addDecor(room, getSphereGeo(0.24, 8, 6), leafBright, x, 1.06, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      this._addDecor(
        room,
        getSphereGeo(0.18, 8, 6),
        i % 2 === 0 ? leafBright : leafDark,
        x + Math.cos(a) * 0.24,
        0.74,
        z + Math.sin(a) * 0.24
      );
    }
  }

  _addDiningSet(room, x, z, { hasRunner = true, tableW = 1.9, chairOffset = 1.25 } = {}) {
    // Preserve exact table & 2 chairs collision boxes
    room.boxes.push({ x, z, hw: tableW * 0.5, hd: 1.25 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.72);
    const woodTop = getStdMat(0x92400e, 0.66);
    const chairMat = getStdMat(0xb45309, 0.72);
    const cushionMat = getStdMat(0xfef3c7, 0.85);

    // Table top, beveled rim, apron & 4 legs
    this._addDecor(room, getBoxGeo(tableW, 0.07, 1.25), woodTop, x, 0.685, z);
    this._addDecor(room, getBoxGeo(tableW - 0.08, 0.07, 1.17), woodMain, x, 0.625, z);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.09, 0.62, 0.09), woodMain, x + sx * (tableW * 0.5 - 0.15), 0.31, z + sz * 0.48);
      }
    }

    if (hasRunner) {
      // Woven table runner + ceramic teapot & mug
      this._addDecor(room, getBoxGeo(1.5, 0.015, 0.36), getStdMat(0xfef3c7, 0.88), x, 0.725, z, {
        castShadow: false,
      });
      this._addDecor(room, getCylGeo(0.1, 0.12, 0.16, 10), getStdMat(0xf8fafc, 0.45), x - 0.15, 0.81, z);
      this._addDecor(room, getCylGeo(0.055, 0.05, 0.1, 8), getStdMat(0xef4444, 0.5), x + 0.16, 0.78, z + 0.06);
    }

    // Two detailed dining chairs flanking West & East
    for (const side of [-1, 1]) {
      const cx = x + side * chairOffset;
      room.boxes.push({ x: cx, z, hw: 0.5 * 0.5, hd: 0.65 * 0.5 });
      // Seat & cushion
      this._addDecor(room, getBoxGeo(0.5, 0.07, 0.62), chairMat, cx, 0.44, z);
      this._addDecor(room, getBoxGeo(0.42, 0.05, 0.52), cushionMat, cx, 0.49, z);
      // 4 legs
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.24, 0.24]) {
          this._addDecor(room, getBoxGeo(0.06, 0.42, 0.06), woodMain, cx + lx, 0.21, z + lz);
        }
      }
      // Tall slatted backrest on outer edge
      const bx = cx + side * 0.21;
      this._addDecor(room, getBoxGeo(0.07, 0.54, 0.6), chairMat, bx, 0.74, z);
      this._addDecor(room, getBoxGeo(0.09, 0.08, 0.64), woodMain, bx, 1.01, z);
    }
  }

  // ---------- Build All 111 Exact Kanto Interiors & Dungeons (Lazy Registry) ----------

  _fixEliteFourRoomEntities(room, roomId, spec) {
    if (!room) return;
    if (roomId === 'indigo_league') {
      const movedBosses = new Set(['e4_bruno', 'e4_agatha', 'e4_lance', 'champion_rival']);
      const removedObstacles = new Set();
      room.entities = room.entities.filter((ent) => {
        if (!movedBosses.has(ent.id)) return true;
        if (ent.inst?.root) room.group.remove(ent.inst.root);
        if (ent.obstacleRef) removedObstacles.add(ent.obstacleRef);
        return false;
      });
      if (removedObstacles.size > 0) {
        room.circles = room.circles.filter((c) => !removedObstacles.has(c));
      }
      return;
    }

    const e4BossMap = {
      brunos_room: { id: 'e4_bruno', sprite: 'SPRITE_BRUNO' },
      agathas_room: { id: 'e4_agatha', sprite: 'SPRITE_AGATHA' },
      lances_room: { id: 'e4_lance', sprite: 'SPRITE_LANCE' },
      champions_room: { id: 'champion_rival', sprite: 'SPRITE_BLUE' },
    };
    const cfg = e4BossMap[roomId];
    if (!cfg || !TRAINERS[cfg.id]) return;
    if (room.entities.some((e) => e.id === cfg.id)) return;

    const obj = (spec?.objectEvents || []).find(
      (o) => o.sprite === cfg.sprite || o.trainerClass
    );
    const tx = obj ? obj.x : Math.floor((spec?.w || 10) * 0.5);
    const ty = obj ? obj.y : 2;
    const pt = room.tileGrid ? tileToLocal(room.tileGrid, tx, ty) : { x: 0, z: -2 };
    this._addTrainerById(room, cfg.id, {
      x: pt.x,
      z: pt.z,
      yaw: 0,
      interactRadius: 2.7,
    });
  }

  _applyJoeRoomDecor(room, roomId, spec) {
    if (!room?.group || !spec) return;
    const S = 1.25;
    const halfW = spec.w * S * 0.5;
    const halfD = spec.h * S * 0.5;
    const tg = room.tileGrid;
    const tileAtLocal = (tx, ty) => {
      if (!tg?.tiles || tx < 0 || ty < 0 || tx >= tg.w || ty >= tg.h) return -1;
      return tg.tiles[ty * tg.w + tx];
    };
    const isWall = (tx, ty) => {
      const t = tileAtLocal(tx, ty);
      return t === INTERIOR_TILES.WALL || t === INTERIOR_TILES.VOID;
    };
    const isFloor = (tx, ty) => {
      const t = tileAtLocal(tx, ty);
      return t === INTERIOR_TILES.FLOOR || t === INTERIOR_TILES.PATH;
    };
    const findNorthWallWorld = (preferX = 0, usedXs = []) => {
      if (!tg?.tiles) return null;
      let best = null;
      let bestDist = Infinity;
      for (let ty = 0; ty < Math.min(3, tg.h - 1); ty++) {
        for (let tx = 1; tx < tg.w - 1; tx++) {
          if (tileAtLocal(tx, ty) !== INTERIOR_TILES.WALL) continue;
          if (!isFloor(tx, ty + 1) && tileAtLocal(tx, ty + 1) !== INTERIOR_TILES.COUNTER && tileAtLocal(tx, ty + 1) !== INTERIOR_TILES.TABLE) continue;
          const wx = (tx + 0.5) * S - halfW;
          const wz = (ty + 1) * S - halfD + 0.03;
          if (usedXs.some((ux) => Math.abs(ux - wx) < 1.8)) continue;
          const d = Math.abs(wx - preferX) + ty * 3.0;
          if (d < bestDist) {
            bestDist = d;
            best = { x: wx, z: wz };
          }
        }
      }
      return best;
    };
    const mountPortrait = (variant, preferX, usedXs, { y = 1.48, scale = 0.92 } = {}) => {
      const spot = findNorthWallWorld(preferX, usedXs);
      if (!spot) {
        // Fallback: hover flush near the inner north wall edge
        const fbX = preferX;
        const fbZ = -halfD + S + 0.03;
        if (usedXs.some((ux) => Math.abs(ux - fbX) < 1.8)) return;
        usedXs.push(fbX);
        const p = createFramedJoePortrait(variant, { scale });
        p.position.set(fbX, y, fbZ);
        room.group.add(p);
        return;
      }
      usedXs.push(spot.x);
      const p = createFramedJoePortrait(variant, { scale });
      p.position.set(spot.x, y, spot.z);
      room.group.add(p);
    };
    const addFloorCrest = (x, z, radius = 1.35, variant = 'joeball') => {
      const crest = createJoeFloorCrestMesh(radius, variant);
      crest.position.set(x, 0.015, z);
      room.group.add(crest);
    };
    const addGuardianPedestal = (x, z, colorHex = 0xeab308, scale = 0.85, portraitKey = 'prof_joe') => {
      const stoneMat = getStdMat(0xcbd5e1, { roughness: 0.68, flatShading: true });
      const pedMat = getStdMat(colorHex, { roughness: 0.52, metalness: 0.25, flatShading: true });
      const ped = new THREE.Mesh(getCylGeo(0.28, 0.34, 0.88, 8), pedMat);
      ped.position.set(x, 0.44, z);
      room.group.add(ped);
      buildJoeGuardianBust(room.group, x, 0.88, z, pedMat, { stoneMat, scale, portraitKey });
    };

    const used = [];

    const GYM_PORTRAITS = {
      pewter_gym: 'brock_joe',
      cerulean_gym: 'misty_joe',
      vermilion_gym: 'lt_surge_joe',
      celadon_gym: 'erika_joe',
      fuchsia_gym: 'koga_joe',
      saffron_gym: 'sabrina_joe',
      cinnabar_gym: 'blaine_joe',
      viridian_gym: 'viridian_giovanni',
    };
    const GYM_BUST_KEYS = {
      ...GYM_PORTRAITS,
      viridian_gym: 'giovanni_joe',
    };
    const LEAGUE_PORTRAITS = {
      indigo_lobby: { left: 'indigo_league', right: 'hall_of_fame', bust: 'lance_joe' },
      indigo_league: { left: 'lorelei_joe', right: 'lorelei_joe', bust: 'lorelei_joe' },
      brunos_room: { left: 'bruno_joe', right: 'bruno_joe', bust: 'bruno_joe' },
      agathas_room: { left: 'agatha_joe', right: 'agatha_joe', bust: 'agatha_joe' },
      lances_room: { left: 'lance_joe', right: 'lance_joe', bust: 'lance_joe' },
      champions_room: { left: 'rival_joe', right: 'rival_joe', bust: 'rival_joe' },
      hall_of_fame: { left: 'hall_of_fame', right: 'hall_of_fame', bust: 'prof_joe' },
    };

    if (roomId === 'joe_center') {
      mountPortrait('nurse_joe', -halfW * 0.42, used, { y: 1.5, scale: 0.9 });
      mountPortrait('nurse_joe', halfW * 0.42, used, { y: 1.5, scale: 0.9 });
      addFloorCrest(0, 0.85, 1.35, 'joeball');
    } else if (roomId === 'joe_mart' || roomId === 'celadon_dept') {
      mountPortrait('mart_clerk', -halfW * 0.36, used, { y: 1.5, scale: 0.9 });
      if (spec.w >= 14) mountPortrait('mart_clerk', halfW * 0.36, used, { y: 1.5, scale: 0.9 });
    } else if (roomId === 'prof_lab') {
      mountPortrait('prof_joe', -1.8, used, { y: 1.5, scale: 0.95 });
      if (spec.w >= 14) mountPortrait('prof_joe', 2.4, used, { y: 1.5, scale: 0.95 });
    } else if (roomId === 'cinnabar_lab' || roomId === 'cinnabar_lab_fossil_room') {
      mountPortrait('scientist_joe', -1.8, used, { y: 1.5, scale: 0.95 });
      if (spec.w >= 14) mountPortrait('scientist_joe', 2.4, used, { y: 1.5, scale: 0.95 });
    } else if (roomId === 'house_1f') {
      mountPortrait('mama_joe', -halfW * 0.38, used, { y: 1.5, scale: 0.88 });
    } else if (roomId === 'rival_house') {
      mountPortrait('daisy_joe', -halfW * 0.38, used, { y: 1.5, scale: 0.88 });
    } else if (roomId === 'bills_cottage') {
      mountPortrait('bill_joe', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'fuji_house') {
      mountPortrait('mr_fuji', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'warden_house') {
      mountPortrait('safari_warden', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'fighting_dojo') {
      mountPortrait('blackbelt_joe', -halfW * 0.42, used, { y: 1.5, scale: 0.94 });
      mountPortrait('blackbelt_joe', halfW * 0.42, used, { y: 1.5, scale: 0.94 });
    } else if (roomId === 'vermilion_fan_club') {
      mountPortrait('fan_club_chair', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'joe_corner' || roomId === 'joe_corner_prize_room') {
      mountPortrait('wanted_giovanni', -halfW * 0.48, used, { y: 1.48, scale: 0.92 });
      mountPortrait('wanted_giovanni', halfW * 0.48, used, { y: 1.48, scale: 0.92 });
      if (roomId === 'joe_corner') {
        addFloorCrest(0, 1.2, 1.5, 'rocket_rj');
      }
    } else if (LEAGUE_PORTRAITS[roomId]) {
      const lp = LEAGUE_PORTRAITS[roomId];
      mountPortrait(lp.left, -2.2, used, { y: 1.55, scale: 0.92 });
      mountPortrait(lp.right, 2.2, used, { y: 1.55, scale: 0.92 });
      // Non-colliding guardian Joe busts tucked beside the north wall
      const bz = -halfD + S + 0.55;
      const bx = Math.max(1.8, Math.min(halfW - S - 0.65, 3.2));
      addGuardianPedestal(-bx, bz, 0xeab308, 0.86, lp.bust);
      addGuardianPedestal(bx, bz, 0xeab308, 0.86, lp.bust);
    } else if (roomId.endsWith('_gym')) {
      const leaderPreset = GYM_PORTRAITS[roomId] || 'prof_joe';
      const leaderBustKey = GYM_BUST_KEYS[roomId] || 'prof_joe';
      mountPortrait(leaderPreset, 0, used, { y: 1.55, scale: 0.96 });
      // Place inlaid Joeball "J" crest on the best unobstructed open floor spot (preferring centered south foyer)
      let crestX = 0;
      let crestZ = halfD - S * 2.0;
      let crestR = 1.15;
      if (tg?.tiles) {
        let bestScore = -1e9;
        for (let y = 1; y < tg.h - 1; y += 0.5) {
          for (let x = 1; x < tg.w - 1; x += 0.5) {
            const wx = x * S - halfW;
            const wz = y * S - halfD;
            let minD = 99;
            for (let ty = 0; ty < tg.h; ty++) {
              for (let tx = 0; tx < tg.w; tx++) {
                if (!isFloor(tx, ty)) {
                  const ox = (tx + 0.5) * S - halfW;
                  const oz = (ty + 0.5) * S - halfD;
                  const d = Math.hypot(
                    Math.max(0, Math.abs(wx - ox) - S * 0.5),
                    Math.max(0, Math.abs(wz - oz) - S * 0.5)
                  );
                  if (d < minD) minD = d;
                }
              }
            }
            if (minD < 0.75) continue;
            const score = Math.min(minD, 1.45) * 8 + (y / tg.h) * 3.0 - Math.abs(wx) * 1.1;
            if (score > bestScore) {
              bestScore = score;
              crestX = wx;
              crestZ = wz;
              crestR = Math.min(1.4, Math.max(0.72, minD - 0.1));
            }
          }
        }
      }
      addFloorCrest(crestX, crestZ, crestR, 'joeball');
      // Upgrade any Gym entrance statue entity with a sculpted Gym Leader Joe guardian bust
      const statues = (room.entities || []).filter((e) => e.kind === 'gym_statue' || /statue/i.test(e.id || ''));
      if (statues.length) {
        for (const st of statues) {
          buildJoeGuardianBust(room.group, st.x, 0.96, st.z, getStdMat(0x64748b, 0.65), { scale: 0.82, portraitKey: leaderBustKey });
        }
      } else {
        const bz = -halfD + S + 0.65;
        const bx = Math.max(2.0, Math.min(halfW - S - 0.65, 3.4));
        addGuardianPedestal(-bx, bz, 0x94a3b8, 0.8, leaderBustKey);
        addGuardianPedestal(bx, bz, 0x94a3b8, 0.8, leaderBustKey);
      }
    } else if (roomId === 'pewter_museum' || roomId === 'pewter_museum_2f') {
      mountPortrait('museum_curator', 0, used, { y: 1.55, scale: 0.94 });
      const exhibitZ = -halfD + S + 1.45;
      const exOffset = Math.min(halfW - S - 1.4, roomId === 'pewter_museum_2f' ? 2.6 : 4.2);
      const is2F = roomId === 'pewter_museum_2f';

      const makeExhibit = (ex, title, subtitle, lines, isShuttle) => {
        const vitrineBase = new THREE.Mesh(getBoxGeo(1.15, 0.72, 0.95), getStdMat(0x57534e, 0.78));
        vitrineBase.position.set(ex, 0.36, exhibitZ);
        room.group.add(vitrineBase);
        const rim = new THREE.Mesh(getBoxGeo(1.22, 0.08, 1.02), getStdMat(0xa8a29e, 0.62));
        rim.position.set(ex, 0.74, exhibitZ);
        room.group.add(rim);
        const model = isShuttle ? createJoeLumbiaShuttleDisplay() : createAncientJoessilDisplay();
        model.position.set(ex, 0.78, exhibitZ);
        room.group.add(model);
        const glass = new THREE.Mesh(
          getBoxGeo(1.06, 0.68, 0.86),
          getGlassMat(0xbae6fd, 0x38bdf8, 0.16, { transparent: true, opacity: 0.35 })
        );
        glass.position.set(ex, 1.12, exhibitZ);
        room.group.add(glass);

        const plaqueTex = createJoePlaqueTexture(title, subtitle, lines);
        const plaque = new THREE.Mesh(
          getBoxGeo(0.76, 0.36, 0.04),
          getStdMat(0xffffff, { map: plaqueTex, emissive: 0x332200, emissiveMap: plaqueTex, emissiveIntensity: 0.28, flatShading: false })
        );
        plaque.position.set(ex, 0.56, exhibitZ + 0.5);
        plaque.rotation.x = -0.25;
        room.group.add(plaque);

        room.entities.push({
          id: `${roomId}_${isShuttle ? 'joelumbia' : 'joessil'}_plaque`,
          kind: 'npc',
          x: ex,
          z: exhibitZ + 0.75,
          interactRadius: 2.0,
          label: `Read Plaque: ${title}`,
          npc: {
            id: `${roomId}_${isShuttle ? 'joelumbia' : 'joessil'}_plaque`,
            name: title,
            dialogue: lines,
          },
        });
      };

      if (is2F) {
        makeExhibit(
          exOffset,
          'SPACE SHUTTLE JOE-LUMBIA',
          'ORBITAL EXHIBIT',
          [
            'Space Shuttle Joe-lumbia carried the first Joeball into orbit!',
            'Astronauts confirmed Kanto looks remarkably like Joe from space.',
          ],
          true
        );
      } else {
        makeExhibit(
          -exOffset,
          'ANCIENT JOE-SSIL',
          'PREHISTORIC EXHIBIT',
          [
            'Ancient Joe-ssil: Discovered deep beneath Mt. Moon.',
            "Researchers believe Kanto's 151 creatures evolved Joe's face over 100 million years!",
          ],
          false
        );
        makeExhibit(
          exOffset,
          'SPACE SHUTTLE JOE-LUMBIA',
          'AEROSPACE EXHIBIT',
          [
            'Space Shuttle Joe-lumbia launched Kanto into the Joe-Space Age.',
            "Scientists studied how zero gravity enhances Joe's iconic jawline.",
          ],
          true
        );
      }
    } else if (roomId === 'house_1f' || roomId === 'rival_house') {
      const tvSpot = findNorthWallWorld(0, used);
      if (tvSpot) {
        const tvTex = createJoeTvScreenTexture(roomId === 'rival_house' ? 'standby' : 'news');
        const tvFrame = new THREE.Mesh(getBoxGeo(0.92, 0.62, 0.08), getStdMat(0x1e293b, 0.62));
        tvFrame.position.set(tvSpot.x, 1.48, tvSpot.z + 0.02);
        room.group.add(tvFrame);
        const tvScr = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.50),
          getStdMat(0xffffff, {
            map: tvTex,
            emissive: 0xffffff,
            emissiveMap: tvTex,
            emissiveIntensity: 0.62,
            flatShading: false,
          })
        );
        tvScr.position.set(tvSpot.x, 1.48, tvSpot.z + 0.066);
        room.group.add(tvScr);
        used.push(tvSpot.x);
      }
    }
  }

  _createRoomRegistry() {
    const registry = new Map();
    const register = (id, idx, build) => {
      registry.set(id, { idx, build });
    };

    let nextIdx = 0;
    for (const roomId of POKERED_INTERIOR_ORDER) {
      const spec = POKERED_INTERIORS[roomId];
      if (!spec) continue;
      register(roomId, nextIdx++, (idx) => {
        const room = buildExactPokeredInterior(this, roomId, idx, spec);
        this._fixEliteFourRoomEntities(room, roomId, spec);
        this._applyJoeRoomDecor(room, roomId, spec);
        return room;
      });
    }

    for (const dungeonId of POKERED_DUNGEON_ORDER) {
      const spec = POKERED_DUNGEONS[dungeonId];
      if (!spec) continue;
      register(dungeonId, nextIdx++, (idx) => buildExactPokeredDungeon(this, dungeonId, idx, spec));
    }

    for (const parityId of POKERED_PARITY_ORDER) {
      const spec = POKERED_PARITY_MAPS[parityId];
      if (!spec) continue;
      register(parityId, nextIdx++, (idx) => buildExactPokeredParityRoom(this, parityId, idx, spec));
    }

    return registry;
  }

  _updateParityHubTracking(roomId, prevRoomId, returnDoorId, spawnKeyOrPos) {
    if (roomId === 'vermilion_dock') {
      this._hubEntered.add('ss_anne');
    } else if (roomId === 'ss_anne') {
      const fromDockOrShip =
        prevRoomId === 'vermilion_dock' ||
        returnDoorId === 'vermilion_dock' ||
        (prevRoomId && prevRoomId.startsWith('ss_anne_')) ||
        (prevRoomId === 'ss_anne' && spawnKeyOrPos === 'keep');
      if (!fromDockOrShip) this._hubEntered.delete('ss_anne');
    } else if (roomId === 'viridian_forest_south_gate' || roomId === 'viridian_forest_north_gate') {
      this._hubEntered.add('viridian_forest');
    } else if (roomId === 'viridian_forest') {
      const fromGate =
        prevRoomId === 'viridian_forest_south_gate' ||
        prevRoomId === 'viridian_forest_north_gate' ||
        returnDoorId === 'viridian_forest_south_gate' ||
        returnDoorId === 'viridian_forest_north_gate';
      if (!fromGate && prevRoomId !== 'viridian_forest') this._hubEntered.delete('viridian_forest');
    } else if (roomId === 'digletts_cave_route2' || roomId === 'digletts_cave_route11') {
      this._hubEntered.add('digletts_cave');
    } else if (roomId === 'digletts_cave') {
      const fromHut =
        prevRoomId === 'digletts_cave_route2' ||
        prevRoomId === 'digletts_cave_route11' ||
        returnDoorId === 'digletts_cave_route2' ||
        returnDoorId === 'digletts_cave_route11';
      if (!fromHut && prevRoomId !== 'digletts_cave') this._hubEntered.delete('digletts_cave');
    } else if (roomId === 'underground_path_route5' || roomId === 'underground_path_route6') {
      this._hubEntered.add('underground_5_6');
    } else if (roomId === 'underground_5_6') {
      const fromHut =
        prevRoomId === 'underground_path_route5' ||
        prevRoomId === 'underground_path_route6' ||
        returnDoorId === 'underground_path_route5' ||
        returnDoorId === 'underground_path_route6';
      if (!fromHut && prevRoomId !== 'underground_5_6') this._hubEntered.delete('underground_5_6');
    } else if (roomId === 'underground_path_route7' || roomId === 'underground_path_route8') {
      this._hubEntered.add('underground_7_8');
    } else if (roomId === 'underground_7_8') {
      const fromHut =
        prevRoomId === 'underground_path_route7' ||
        prevRoomId === 'underground_path_route8' ||
        returnDoorId === 'underground_path_route7' ||
        returnDoorId === 'underground_path_route8';
      if (!fromHut && prevRoomId !== 'underground_7_8') this._hubEntered.delete('underground_7_8');
    } else if (roomId && roomId.startsWith('safari_zone_')) {
      this._hubEntered.add('safari_secret_house');
    } else if (roomId === 'safari_secret_house') {
      if (prevRoomId !== 'safari_zone_west' && prevRoomId !== 'safari_secret_house') {
        this._hubEntered.delete('safari_secret_house');
      }
    }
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

  _freezeStaticRoomMeshes(room) {
    if (!room?.group) return;
    const dynamicOrAncestor = new Set();
    const markWithAncestors = (obj) => {
      let cur = obj;
      while (cur) {
        if (dynamicOrAncestor.has(cur)) break;
        dynamicOrAncestor.add(cur);
        if (cur === room.group) break;
        cur = cur.parent;
      }
    };
    const markSubtreeAndAncestors = (obj) => {
      if (!obj) return;
      markWithAncestors(obj);
      obj.traverse((child) => {
        dynamicOrAncestor.add(child);
      });
    };

    dynamicOrAncestor.add(room.group);

    if (Array.isArray(room.entities)) {
      for (const ent of room.entities) {
        if (ent.inst?.root) markSubtreeAndAncestors(ent.inst.root);
        if (ent.mesh) markSubtreeAndAncestors(ent.mesh);
        if (ent.ring) markSubtreeAndAncestors(ent.ring);
        if (ent.alertSprite) markSubtreeAndAncestors(ent.alertSprite);
      }
    }

    for (let i = 0; i < this._glowMeshes.length; i++) {
      const g = this._glowMeshes[i];
      if (g.roomId === room.id && g.mesh) {
        markSubtreeAndAncestors(g.mesh);
      }
    }

    if (room.mtMoonHelixMesh) markSubtreeAndAncestors(room.mtMoonHelixMesh);
    if (room.mtMoonDomeMesh) markSubtreeAndAncestors(room.mtMoonDomeMesh);

    if (Array.isArray(room._dynamicObjects)) {
      for (const obj of room._dynamicObjects) {
        markSubtreeAndAncestors(obj);
      }
    }

    mergeStaticGroupMeshes(room.group, { exclude: dynamicOrAncestor });

    room.group.traverse((obj) => {
      if (dynamicOrAncestor.has(obj)) return;
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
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

  _buildBedroom2F(idx) {
    const room = this._createRoomShell('bedroom_2f', idx, "{PLAYER}'S ROOM 2F", 4.6, 4.0, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfef9ef,
      trimColor: 0xb45309,
      floorCutout: { x0: 3.4, x1: 4.54, z0: -3.18, z1: -2.02 },
    });
    room.spawns = {
      default: { x: 0, z: 0.4, yaw: 0 },
      stairs: { x: 2.2, z: -2.6, yaw: -Math.PI * 0.5 },
    };

    // Center rug
    this._addRug(room, 0, 0.4, 3.2, 2.4, 0xdc2626, 0xfde68a);

    // Detailed Bed in NW corner
    this._addBedProp(room, -3.3, -2.5, 0xef4444);

    // Desk + PC
    this._addComputerProp(room, -1.2, -3.2, 0x38bdf8);
    room.entities.push({
      id: 'bedroom_pc',
      kind: 'bedroom_pc',
      x: -1.2,
      z: -2.75,
      interactRadius: 2.1,
      label: "Check {PLAYER}'s PC",
    });

    // TV + SNES
    this._addTvProp(room, 1.1, -3.2);
    room.entities.push({
      id: 'bedroom_tv',
      kind: 'bedroom_tv',
      x: 1.1,
      z: -2.85,
      interactRadius: 2.1,
      label: 'Check Retro Console & TV',
    });

    // Detailed Potted plant in SW corner
    this._addPottedPlant(room, -3.6, 2.8);

    // Bedside starter Potion orb
    this._addInteriorItemOrb(room, {
      id: 'bedroom_pc_potion',
      x: -2.0,
      z: -1.6,
      storyFlag: 'bedroom_pc_potion',
      itemId: 'potion',
      qty: 1,
      name: 'Potion',
      dialogue: [
        'You found a spare POTION tucked beside your bed! Put it in your Bag!',
      ],
    });

    // Stairs Down to 1F
    this._addExitOrStairMat(room, 3.4, -2.6, {
      isStairs: true,
      stairsUp: false,
      warpTo: 'house_1f',
      spawnKey: 'stairs',
    });
  }

  _buildHouse1F(idx) {
    const room = this._createRoomShell('house_1f', idx, "{PLAYER}'S HOUSE 1F", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfdf6e3,
      trimColor: 0x92400e,
    });
    room.spawns = {
      default: { x: 0, z: 2.4, yaw: Math.PI },
      stairs: { x: 2.4, z: -3.0, yaw: -Math.PI * 0.5 },
    };

    // Living rug + Detailed Dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.8, 0x2563eb, 0xfef3c7);
    this._addDiningSet(room, 0, -0.3, { hasRunner: true });

    // Kitchenette / TV north wall
    this._addBookshelf(room, -3.6, -3.7, 1.7);
    this._addTvProp(room, 0, -3.7);

    // Mama Joe NPC
    this._addNpcEntity(room, {
      id: 'mom',
      kind: 'mom',
      npc: NPCS.mom,
      x: -2.5,
      z: -1.1,
      yaw: 0.45,
      label: 'Talk to Mama Joe (Heal Party)',
      interactRadius: 2.5,
    });

    // Stairs Up to 2F
    this._addExitOrStairMat(room, 3.8, -3.0, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'bedroom_2f',
      spawnKey: 'stairs',
    });

    // South Exit Mat to Copolla Town
    this._addExitOrStairMat(room, 0, 3.74, {
      exitToOverworld: 'house_1f',
    });
  }

  _buildProfLab(idx) {
    const room = this._createRoomShell('prof_lab', idx, "PROF. JOE'S LAB", 6.2, 5.8, {
      floorTex: createCheckeredFloorTexture('#e2e8f0', '#cbd5e1', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: 0, z: 3.6, yaw: Math.PI },
    };

    // Bookshelves & Lab Research PC
    this._addBookshelf(room, -4.4, -5.0, 2.0);
    this._addBookshelf(room, 4.4, -5.0, 2.0);
    this._addComputerProp(room, -4.3, -2.5, 0x22d3ee);
    room.entities.push({
      id: 'lab_pc',
      kind: 'npc',
      x: -4.3,
      z: -1.95,
      interactRadius: 2.2,
      label: 'Inspect Lab Research PC',
      npc: {
        id: 'lab_pc',
        name: 'Lab Research PC',
        dialogue: [
          "There's an e-mail message on Prof. Joe's screen!",
          '"Calling all Copollamon Trainers! The elite Trainers of the Copollamon League await at Indigo Plateau!"',
        ],
      },
    });

    // Flush North-wall diagnostic specimen monitor behind Prof. Joe (non-colliding)
    this._addDecor(room, getBoxGeo(2.1, 1.05, 0.08), getStdMat(0x334155, 0.65), 0, 1.75, -5.72);
    const labOsTex = createJoeOsScreenTexture('#0ea5e9');
    const labDiag = new THREE.Mesh(
      getBoxGeo(1.85, 0.82, 0.03),
      getStdMat(0xffffff, {
        map: labOsTex,
        emissive: 0x0ea5e9,
        emissiveMap: labOsTex,
        emissiveIntensity: 0.68,
        flatShading: false,
      })
    );
    labDiag.position.set(0, 1.34 + 0.82 * 0.5, -5.67);
    room.group.add(labDiag);
    this._glowMeshes.push({ roomId: room.id, mesh: labDiag });

    // Framed "FOUNDER: PROF. JOE" portrait on north wall
    const profPortrait = createFramedJoePortrait('prof_joe', { scale: 0.96 });
    profPortrait.position.set(-2.5, 1.55, -5.72);
    room.group.add(profPortrait);

    // Center lab runner rug
    this._addRug(room, 0, 1.4, 2.6, 5.2, 0x0ea5e9, 0xe0f2fe);

    // Prof. Joe
    this._addNpcEntity(room, {
      id: 'prof_copolla',
      kind: 'professor',
      npc: NPCS.prof_copolla,
      x: 0,
      z: -3.8,
      yaw: 0,
      label: 'Talk to Prof. Joe',
      interactRadius: 2.8,
      checkVisible: () =>
        Boolean(
          this.state.hasStarter ||
            this.state.storyFlags.has('oak_lab_escort_done') ||
            this._labOakArriving
        ),
    });

    // Detailed Starter Table with 3 interactive 3D Joeballs (preserve exact 2.8 x 1.15 collision box)
    room.boxes.push({ x: 2.4, z: -2.0, hw: 2.8 * 0.5, hd: 1.15 * 0.5 });
    const tableBody = getStdMat(0xe2e8f0, 0.62);
    const tableTop = getStdMat(0x475569, 0.58);
    const legMat = getStdMat(0x64748b, 0.45, 0.55);
    this._addDecor(room, getBoxGeo(2.9, 0.08, 1.24), tableTop, 2.4, 0.8, -2.0);
    this._addDecor(room, getBoxGeo(2.74, 0.14, 1.08), tableBody, 2.4, 0.69, -2.0);
    this._addDecor(room, getBoxGeo(2.6, 0.05, 0.62), legMat, 2.4, 0.22, -2.0);
    for (const sx of [-1.24, 1.24]) {
      for (const sz of [-0.46, 0.46]) {
        this._addDecor(room, getBoxGeo(0.1, 0.68, 0.1), legMat, 2.4 + sx, 0.34, -2.0 + sz);
      }
    }
    // Small research clipboard on front corner of starter table
    this._addDecor(room, getBoxGeo(0.24, 0.025, 0.32), getStdMat(0x92400e, 0.72), 1.15, 0.85, -1.62, {
      rotY: 0.22,
    });
    this._addDecor(room, getBoxGeo(0.19, 0.012, 0.24), getStdMat(0xf8fafc, 0.85), 1.15, 0.865, -1.62, {
      rotY: 0.22,
      castShadow: false,
    });

    const starters = [
      { speciesId: 'bulbajoe', speciesLabel: 'Bulbajoe', x: 1.55, z: -2.0, fallback: 0x22c55e },
      { speciesId: 'pyrojoe', speciesLabel: 'Charjoe', x: 2.4, z: -2.0, fallback: 0xef4444 },
      { speciesId: 'aquajoe', speciesLabel: 'Squirtjoe', x: 3.25, z: -2.0, fallback: 0x3b82f6 },
    ];
    for (const s of starters) {
      // Colored specimen cradle ring beneath each starter Joeball
      this._addDecor(room, getCylGeo(0.24, 0.28, 0.04, 14), getStdMat(s.fallback, 0.5), s.x, 0.855, s.z);
      this._addDecor(room, getCylGeo(0.19, 0.19, 0.045, 14), getStdMat(0x1e293b, 0.7), s.x, 0.86, s.z);

      const ballEnt = {
        id: `ball_${s.speciesId}`,
        kind: 'starter_ball',
        speciesId: s.speciesId,
        speciesLabel: s.speciesLabel,
        inst: null,
        x: s.x,
        z: s.z,
        interactRadius: 2.0,
      };
      room.entities.push(ballEnt);
      this._starterBalls.push(ballEnt);

      const pBall = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: s.fallback,
      }).then((ballInst) => {
        ballEnt.inst = ballInst;
        ballInst.root.position.set(s.x, 0.84, s.z);
        if (!this.state.hasStarter) {
          ballInst.root.visible = true;
        } else if (s.speciesId === this.state.starterId) {
          ballInst.root.visible = false;
        } else if (s.speciesId === this.state.rivalStarterId) {
          ballInst.root.visible = !this.state.labRivalDone && !this._rivalBallPicked;
        } else {
          ballInst.root.visible = true;
        }
        room.group.add(ballInst.root);
      });
      room._pendingModels?.push(pBall);
    }

    // Rival in Lab (visible only before labRivalDone)
    const rivalAlertSprite = createAlertSprite();
    rivalAlertSprite.position.set(0, 2.15, 0);

    const rivalObstacleRef = {
      x: -2.2,
      z: 1.4,
      radius: 0.54,
      checkVisible: () => !this.state.labRivalDone,
    };
    room.circles.push(rivalObstacleRef);

    this._rivalLabEntity = {
      id: 'rival_lab',
      kind: 'rival_lab_npc',
      inst: null,
      alertSprite: rivalAlertSprite,
      obstacleRef: rivalObstacleRef,
      x: -2.2,
      z: 1.4,
      yaw: 0.45,
      interactRadius: 2.5,
      checkVisible: () => !this.state.labRivalDone || Boolean(this._rivalLabDeparting),
    };
    room.entities.push(this._rivalLabEntity);

    const pRival = instantiateModel(TRAINERS.rival_lab?.modelUrl || '/models/npcs/rival.glb', {
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    }).then((rivalInst) => {
      const rival = this._rivalLabEntity;
      rival.inst = rivalInst;
      rivalInst.root.position.set(rival.x, 0, rival.z);
      rivalInst.root.rotation.y = rival.yaw;
      rivalInst.play('Idle');
      rivalInst.root.visible = !this.state.labRivalDone || Boolean(this._rivalLabDeparting);
      rivalInst.root.add(rivalAlertSprite);
      room.group.add(rivalInst.root);
    });
    room._pendingModels?.push(pRival);

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 5.14, {
      exitToOverworld: 'prof_lab',
    });

    // Lab Aides studying Joedex & Copollamon evolution
    this._addStoryNpc(room, {
      id: 'lab_aide_1',
      name: "Prof. Joe's Aide",
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -4.2,
      z: 1.2,
      yaw: Math.PI * 0.4,
      dialogue: [
        "I'm one of Prof. Joe's Lab Aides! Once you catch 10 species in your Joedex, visit my colleague in the Route 2 Gatehouse for HM05 Flash!",
      ],
    });
    this._addStoryNpc(room, {
      id: 'lab_aide_2',
      name: 'Lab Researcher Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 4.2,
      z: 1.4,
      yaw: -Math.PI * 0.4,
      dialogue: [
        'Every Copollamon in Copolla wears Prof. Joe’s serene smile! Some species evolve with Evolution Stones or a Joe-Link Cable!',
      ],
    });
  }

  _buildJoeCenter(idx) {
    const room = this._createRoomShell('joe_center', idx, 'COPOLLA JOE-CENTER', 6.2, 5.2, {
      floorTex: createCheckeredFloorTexture('#fff1f2', '#ffe4e6', 10),
      wallColor: 0xfef2f2,
      trimColor: 0xe11d48,
    });
    room.spawns = {
      default: { x: 0, z: 3.1, yaw: Math.PI },
    };

    // Joeball floor emblem rug + inlaid "J" center crest
    this._addRug(room, 0, 0.3, 2.8, 2.8, 0xf43f5e, 0xffffff);
    const centerCrest = createJoeFloorCrestMesh(1.15, 'joeball');
    centerCrest.position.set(0, 0.015, 0.3);
    room.group.add(centerCrest);

    // "EMPLOYEE OF THE MONTH: NURSE JOE" framed portrait
    const nursePortrait = createFramedJoePortrait('nurse_joe', { scale: 0.96 });
    nursePortrait.position.set(2.4, 1.52, -5.12);
    room.group.add(nursePortrait);

    // Detailed Healing Counter (preserve exact 3.6 x 0.95 collision box)
    room.boxes.push({ x: 0, z: -2.7, hw: 3.6 * 0.5, hd: 0.95 * 0.5 });
    const roseMat = getStdMat(0xf43f5e, 0.65);
    const roseTrim = getStdMat(0xe11d48, 0.68);
    const marbleTop = getStdMat(0xffffff, 0.45);
    this._addDecor(room, getBoxGeo(3.6, 0.92, 0.95), roseMat, 0, 0.46, -2.7);
    this._addDecor(room, getBoxGeo(3.72, 0.1, 1.04), marbleTop, 0, 0.95, -2.7);
    // Front paneling & Joeball emblem medallion
    for (const px of [-1.1, 1.1]) {
      this._addDecor(room, getBoxGeo(0.9, 0.56, 0.04), roseTrim, px, 0.46, -2.21);
    }
    this._addDecor(room, getCylGeo(0.24, 0.24, 0.05, 16), marbleTop, 0, 0.48, -2.21, { rotX: Math.PI * 0.5 });
    this._addDecor(room, getCylGeo(0.18, 0.18, 0.06, 16), roseTrim, 0, 0.54, -2.2, { rotX: Math.PI * 0.5 });
    this._addDecor(room, getBoxGeo(0.46, 0.04, 0.07), getStdMat(0x1e293b, 0.7), 0, 0.48, -2.19);
    // Counter intake tray
    this._addDecor(room, getBoxGeo(0.54, 0.03, 0.36), getStdMat(0xe2e8f0, 0.55), 1.05, 1.01, -2.62);

    // Detailed 6-ball Healing Machine (preserve exact 1.3 x 0.75 collision box)
    room.boxes.push({ x: -1.6, z: -4.4, hw: 1.3 * 0.5, hd: 0.75 * 0.5 });
    this._addDecor(room, getBoxGeo(1.36, 0.16, 0.82), getStdMat(0x94a3b8, 0.55), -1.6, 0.08, -4.4);
    this._addDecor(room, getBoxGeo(1.3, 0.98, 0.75), getStdMat(0xe2e8f0, 0.52), -1.6, 0.65, -4.4);
    this._addDecor(room, getBoxGeo(1.34, 0.12, 0.78), roseMat, -1.6, 1.12, -4.4);
    // Front diagnostic display on healing machine
    const healPanel = this._addBoxProp(room, -1.6, -4.01, 0.76, 0.24, 0.03, 0x38bdf8, {
      collide: false,
      emissive: 0x0284c7,
      yOffset: 0.66,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: healPanel });

    // 6 glowing Joeball healing slots & metallic trim collars
    const socketMat = getStdMat(0x475569, 0.42, 0.6);
    for (let i = 0; i < 6; i++) {
      const bx = -1.94 + (i % 3) * 0.34;
      const bz = -4.24 - Math.floor(i / 3) * 0.3;
      this._addDecor(room, getCylGeo(0.11, 0.125, 0.05, 12), socketMat, bx, 1.2, bz);
      const orb = new THREE.Mesh(
        getSphereGeo(0.085, 10, 8),
        getEmissiveMat(0xfef08a, 0xfacc15, 0.65, { roughness: 0.2, metalness: 0.15 })
      );
      orb.position.set(bx, 1.24, bz);
      room.group.add(orb);
      this._glowMeshes.push({ roomId: room.id, mesh: orb });
    }

    // Nurse Joe behind counter
    this._addNpcEntity(room, {
      id: 'nurse_joe',
      kind: 'heal',
      npc: NPCS.nurse_joe,
      x: 0,
      z: -3.7,
      yaw: 0,
      label: 'Heal Party (Nurse Joe)',
      interactRadius: 3.0,
    });

    // PC Terminal beside counter
    this._addComputerProp(room, 3.9, -3.7, 0x38bdf8);
    room.entities.push({
      id: 'pc_terminal',
      kind: 'pc_terminal',
      x: 3.9,
      z: -3.4,
      interactRadius: 2.3,
      label: 'Open Copolla PC Terminal',
    });

    // Trader Joe & Daycare Joe
    this._addNpcEntity(room, {
      id: 'trader_joe',
      kind: 'trade',
      npc: NPCS.trader_joe,
      x: -3.8,
      z: -0.2,
      yaw: Math.PI * 0.5,
      label: 'Trade with Trader Joe',
      interactRadius: 2.4,
    });
    this._addNpcEntity(room, {
      id: 'daycare_host',
      kind: 'daycare',
      npc: NPCS.daycare_host,
      x: 3.8,
      z: 0.4,
      yaw: -Math.PI * 0.5,
      label: 'Visit Joe-Daycare (Daycare Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.54, {
      exitToOverworld: 'joe_center',
    });

    // Joe-Center Visitors
    this._addStoryNpc(room, {
      id: 'joe_center_visitor_1',
      name: 'Lass Mia Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: -3.6,
      z: 2.4,
      yaw: 0.45,
      dialogue: [
        'Joe-Centers heal your entire party completely free of charge—and you can swap extra Copollamons in the PC Box anytime!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'joe_center_visitor_2',
      name: 'Traveler Arthur Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      x: 3.6,
      z: 2.6,
      yaw: -0.45,
      dialogue: [
        'Always heal up before entering dark caverns like Mt. Moon or Rock Tunnel, {PLAYER}!',
      ],
    });
  }

  _buildJoeMart(idx) {
    const room = this._createRoomShell('joe_mart', idx, 'COPOLLA JOE-MART', 5.2, 4.6, {
      floorTex: createCheckeredFloorTexture('#eff6ff', '#dbeafe', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.6, yaw: Math.PI },
    };

    // Detailed L-shaped Mart Counter (preserve exact collision boxes)
    room.boxes.push({ x: -2.2, z: -1.6, hw: 0.85 * 0.5, hd: 2.8 * 0.5 });
    room.boxes.push({ x: -3.5, z: -2.8, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });

    const martBlue = getStdMat(0x2563eb, 0.65);
    const martTrim = getStdMat(0x1d4ed8, 0.68);
    const counterTop = getStdMat(0xf8fafc, 0.48);

    this._addDecor(room, getBoxGeo(0.85, 0.9, 2.8), martBlue, -2.2, 0.45, -1.6);
    this._addDecor(room, getBoxGeo(0.95, 0.08, 2.88), counterTop, -2.2, 0.94, -1.6);
    this._addDecor(room, getBoxGeo(0.04, 0.56, 2.3), martTrim, -1.76, 0.45, -1.6);

    this._addDecor(room, getBoxGeo(2.4, 0.9, 0.85), martBlue, -3.5, 0.45, -2.8);
    this._addDecor(room, getBoxGeo(2.48, 0.08, 0.95), counterTop, -3.5, 0.94, -2.8);
    this._addDecor(room, getBoxGeo(1.6, 0.56, 0.04), martTrim, -3.3, 0.45, -2.36);

    // Cash register & scanner display on counter
    this._addDecor(room, getBoxGeo(0.42, 0.14, 0.36), getStdMat(0x334155, 0.55), -2.2, 1.05, -2.2);
    this._addDecor(room, getBoxGeo(0.32, 0.18, 0.24), getStdMat(0x475569, 0.55), -2.2, 1.18, -2.24);
    const regScreen = this._addBoxProp(room, -2.06, -2.24, 0.03, 0.1, 0.18, 0x4ade80, {
      collide: false,
      emissive: 0x22c55e,
      yOffset: 1.14,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: regScreen });

    // Clerk Joe
    this._addNpcEntity(room, {
      id: 'mart_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk,
      x: -3.4,
      z: -1.5,
      yaw: Math.PI * 0.5,
      label: 'Shop with Clerk Joe',
      interactRadius: 3.0,
    });

    // Detailed Multi-tier Product Shelves (preserve exact 2.4 x 0.85 collision boxes)
    const shelfFrame = getStdMat(0x475569, 0.68);
    const shelfDeck = getStdMat(0xe2e8f0, 0.65);
    const itemColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316];
    for (const [sx, sz] of [
      [1.8, -2.4],
      [2.6, 0.4],
    ]) {
      room.boxes.push({ x: sx, z: sz, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });
      // Kickplate base, vertical center divider & end stiles
      this._addDecor(room, getBoxGeo(2.4, 0.14, 0.85), shelfFrame, sx, 0.07, sz);
      this._addDecor(room, getBoxGeo(2.36, 1.24, 0.08), shelfFrame, sx, 0.76, sz);
      for (const side of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.1, 1.38, 0.82), shelfFrame, sx + side * 1.15, 0.76, sz);
      }
      // 3 shelf levels + top mart header sign
      for (const sy of [0.38, 0.78, 1.18]) {
        this._addDecor(room, getBoxGeo(2.26, 0.05, 0.8), shelfDeck, sx, sy, sz);
      }
      this._addDecor(room, getBoxGeo(2.44, 0.18, 0.2), martBlue, sx, 1.48, sz);

      // Merchandise bottles & boxes along both front & back faces of the shelves
      for (let tier = 0; tier < 2; tier++) {
        const ty = tier === 0 ? 0.5 : 0.9;
        for (let slot = 0; slot < 5; slot++) {
          const ix = sx - 0.82 + slot * 0.41;
          const col = itemColors[(slot + tier * 2) % itemColors.length];
          this._addDecor(room, getBoxGeo(0.24, 0.22, 0.22), getStdMat(col, 0.55), ix, ty, sz + 0.22);
          this._addDecor(room, getCylGeo(0.08, 0.08, 0.22, 8), getStdMat(itemColors[(slot + 3) % itemColors.length], 0.5), ix, ty, sz - 0.22);
        }
      }
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 3.94, {
      exitToOverworld: 'joe_mart',
    });

    // Joe-Mart Patron
    this._addStoryNpc(room, {
      id: 'joe_mart_patron',
      name: 'Shopper Elena Joe',
      modelUrl: '/models/npcs/mama_joe.glb',
      x: -2.6,
      z: 2.2,
      yaw: 0.5,
      dialogue: [
        'Don’t forget to stock up on Antidotes and Escape Ropes before exploring Viridian Forest or Mt. Moon!',
      ],
    });
  }

  _buildJoeCorner(idx) {
    const room = this._createRoomShell('joe_corner', idx, 'CELADON · JOE-CORNER ARCADE', 5.8, 4.8, {
      floorTex: createCheckeredFloorTexture('#991b1b', '#7f1d1d', 10),
      wallColor: 0x3b0764,
      trimColor: 0xfacc15,
      floorCutout: { x0: 4.3, x1: 5.44, z0: -3.18, z1: -2.02 },
    });
    room.spawns = {
      default: { x: 0, z: 2.8, yaw: Math.PI },
      from_hideout: { x: 4.3, z: -0.7, yaw: 0 },
    };

    // Gold runner carpet
    this._addRug(room, 0, 0.3, 4.6, 1.6, 0xb91c1c, 0xfacc15);

    // 4 Colorful 3D Slot Machine cabinets
    const machines = [
      { x: -2.7, z: -2.1, color: 0xef4444 },
      { x: -0.9, z: -2.1, color: 0x3b82f6 },
      { x: 0.9, z: -2.1, color: 0x22c55e },
      { x: 2.7, z: -2.1, color: 0xa855f7 },
    ];
    for (let i = 0; i < machines.length; i++) {
      const m = machines[i];
      this._addSlotMachineProp(room, m.x, m.z, m.color);
      room.entities.push({
        id: `slot_machine_${i}`,
        kind: 'slots',
        x: m.x,
        z: m.z + 0.45,
        interactRadius: 1.9,
        label: 'Play Joe-Corner Slots',
      });
    }

    // Team Joe-Rocket "WANTED: GIOVANNI JOE" Poster on NE North wall concealing secret Hideout stairs
    const secretPoster = createFramedJoePortrait('wanted_giovanni', { scale: 1.02 });
    secretPoster.position.set(4.3, 1.55, -4.74);
    room.group.add(secretPoster);
    const decoyPoster = createFramedJoePortrait('wanted_giovanni', { scale: 0.92 });
    decoyPoster.position.set(-4.3, 1.55, -4.74);
    room.group.add(decoyPoster);
    room.entities.push({
      id: 'rocket_poster',
      kind: 'rocket_poster',
      x: 4.3,
      z: -4.1,
      interactRadius: 2.2,
    });
    this._addTrainerById(room, 'corner_poster_grunt', { x: 4.3, z: -3.95, yaw: 0, interactRadius: 2.3 });

    // Hidden Secret Staircase to Rocket Hideout (revealed once poster switch pressed)
    this._addExitOrStairMat(room, 4.3, -2.6, {
      isStairs: true,
      stairsUp: false,
      warpTo: 'rocket_hideout',
      spawnKey: 'default',
      checkVisible: () => this.isRocketPosterOpened(),
    });

    // Dealer Joe
    this._addNpcEntity(room, {
      id: 'arcade_host',
      kind: 'slots',
      npc: NPCS.arcade_host,
      x: -3.8,
      z: 1.2,
      yaw: Math.PI * 0.5,
      label: 'Play Joe-Corner Slots (Dealer Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.14, {
      exitToOverworld: 'joe_corner',
    });

    // Game Corner Patrons
    this._addStoryNpc(room, {
      id: 'joe_corner_patron_1',
      name: 'Ace Gamer Devon Joe',
      modelUrl: '/models/npcs/cooltrainer_joe.glb',
      x: -1.8,
      z: 1.8,
      yaw: Math.PI,
      dialogue: [
        'Whoa, these 3-reel Slots pay out big! Rumor has it Team Rocket uses a secret poster on the back wall!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'joe_corner_patron_2',
      name: 'Biker Gus Joe',
      modelUrl: '/models/npcs/biker_joe.glb',
      x: 2.4,
      z: 2.0,
      yaw: -Math.PI * 0.75,
      dialogue: [
        'Hey kid, keep an eye on that shady Rocket Grunt by the wall—nobody guards a poster for no reason!',
      ],
    });

    // Free-coin patron story NPCs
    const coinPatrons = [
      {
        id: 'game_corner_coin_patron_1',
        name: 'Lucky Gambler Joe',
        modelUrl: '/models/npcs/gambler_joe.glb',
        x: -3.4,
        z: -0.4,
        yaw: Math.PI * 0.25,
        storyFlag: 'gc_free_coins_1',
        coinAmount: 10,
        dialogue: ['Here, take 10 coins for the slots!'],
      },
      {
        id: 'game_corner_coin_patron_2',
        name: 'High-Roller Beauty Joe',
        modelUrl: '/models/npcs/beauty_joe.glb',
        x: 1.5,
        z: -0.2,
        yaw: -Math.PI * 0.5,
        storyFlag: 'gc_free_coins_2',
        coinAmount: 20,
        dialogue: ["Today's my lucky day! Take 20 coins!"],
      },
      {
        id: 'game_corner_coin_patron_3',
        name: 'Jackpot Gentleman Joe',
        modelUrl: '/models/npcs/gentleman_joe.glb',
        x: 3.8,
        z: 2.8,
        yaw: -Math.PI * 0.75,
        storyFlag: 'gc_free_coins_3',
        coinAmount: 20,
        dialogue: ['I won big! Have 20 spare coins!'],
      },
    ];
    for (const patron of coinPatrons) {
      const ent = this._addStoryNpc(room, {
        id: patron.id,
        name: patron.name,
        modelUrl: patron.modelUrl,
        x: patron.x,
        z: patron.z,
        yaw: patron.yaw,
        storyFlag: patron.storyFlag,
        dialogue: patron.dialogue,
      });
      Object.assign(ent.storyNpc, {
        kindType: 'coin_patron',
        coinAmount: patron.coinAmount,
      });
    }
  }

  _getKantoGymConfigs() {
    return [
      {
        id: 'pewter_gym',
        title: 'PEWTER GYM',
        badgeId: 'boulder_badge',
        jrId: 'pewter_jr',
        leaderId: 'gym_pewter',
        fallbackLeader: 'Brock Joe',
        floorA: '#a8a29e',
        floorB: '#78716c',
        wallColor: 0xf5f5f4,
        trimColor: 0x57534e,
        carpetColor: 0x78716c,
        carpetBorder: 0xd6d3d1,
        podiumColor: 0x44403c,
        statueColor: 0x78716c,
        stageAccent: 0xd97706,
        halfW: 5.8,
        halfD: 7.2,
        propStyle: 'pewter',
      },
      {
        id: 'cerulean_gym',
        title: 'CERULEAN GYM',
        badgeId: 'cascade_badge',
        jrId: 'cerulean_jr',
        leaderId: 'gym_cerulean',
        fallbackLeader: 'Misty Joe',
        floorA: '#bae6fd',
        floorB: '#7dd3fc',
        wallColor: 0xf0f9ff,
        trimColor: 0x0284c7,
        carpetColor: 0x0284c7,
        carpetBorder: 0xe0f2fe,
        podiumColor: 0x0369a1,
        statueColor: 0x0ea5e9,
        stageAccent: 0x38bdf8,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'cerulean',
      },
      {
        id: 'vermilion_gym',
        title: 'VERMILION GYM',
        badgeId: 'thunder_badge',
        jrId: 'vermilion_jr',
        leaderId: 'gym_vermilion',
        fallbackLeader: 'Lt. Surge Joe',
        floorA: '#334155',
        floorB: '#1e293b',
        wallColor: 0x422006,
        trimColor: 0xf59e0b,
        carpetColor: 0xb45309,
        carpetBorder: 0xfacc15,
        podiumColor: 0x78350f,
        statueColor: 0xf59e0b,
        stageAccent: 0xfacc15,
        halfW: 6.2,
        halfD: 7.6,
        propStyle: 'vermilion',
      },
      {
        id: 'celadon_gym',
        title: 'CELADON GYM',
        badgeId: 'rainbow_badge',
        jrId: 'celadon_jr',
        leaderId: 'gym_celadon',
        fallbackLeader: 'Erika Joe',
        floorA: '#86efac',
        floorB: '#4ade80',
        wallColor: 0xf0fdf4,
        trimColor: 0x15803d,
        carpetColor: 0x166534,
        carpetBorder: 0xfef08a,
        podiumColor: 0x14532d,
        statueColor: 0x22c55e,
        stageAccent: 0x4ade80,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'celadon',
      },
      {
        id: 'fuchsia_gym',
        title: 'FUCHSIA GYM',
        badgeId: 'soul_badge',
        jrId: 'fuchsia_jr',
        leaderId: 'gym_fuchsia',
        fallbackLeader: 'Koga Joe',
        floorA: '#e9d5ff',
        floorB: '#d8b4fe',
        wallColor: 0x3b0764,
        trimColor: 0x9333ea,
        carpetColor: 0x6b21a8,
        carpetBorder: 0xf3e8ff,
        podiumColor: 0x581c87,
        statueColor: 0xa855f7,
        stageAccent: 0xc084fc,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'fuchsia',
      },
      {
        id: 'saffron_gym',
        title: 'SAFFRON GYM',
        badgeId: 'marsh_badge',
        jrId: 'saffron_jr',
        leaderId: 'gym_saffron',
        fallbackLeader: 'Sabrina Joe',
        floorA: '#f5d0fe',
        floorB: '#c084fc',
        wallColor: 0x2e1065,
        trimColor: 0xe879f9,
        carpetColor: 0xa21caf,
        carpetBorder: 0xfdf4ff,
        podiumColor: 0x701a75,
        statueColor: 0xd946ef,
        stageAccent: 0xf0abfc,
        halfW: 7.2,
        halfD: 7.2,
        propStyle: 'saffron',
      },
      {
        id: 'cinnabar_gym',
        title: 'CINNABAR GYM',
        badgeId: 'volcano_badge',
        jrId: 'cinnabar_jr',
        leaderId: 'gym_cinnabar',
        fallbackLeader: 'Blaine Joe',
        floorA: '#7f1d1d',
        floorB: '#450a0a',
        wallColor: 0x450a0a,
        trimColor: 0xf97316,
        carpetColor: 0xc2410c,
        carpetBorder: 0xfed7aa,
        podiumColor: 0x9a3412,
        statueColor: 0xef4444,
        stageAccent: 0xf97316,
        halfW: 5.6,
        halfD: 8.4,
        propStyle: 'cinnabar',
      },
      {
        id: 'viridian_gym',
        title: 'VIRIDIAN GYM',
        badgeId: 'earth_badge',
        jrId: 'viridian_jr',
        leaderId: 'gym_viridian',
        fallbackLeader: 'Giovanni Joe',
        floorA: '#d6d3d1',
        floorB: '#a8a29e',
        wallColor: 0x263042,
        trimColor: 0xeab308,
        carpetColor: 0x991b1b,
        carpetBorder: 0xfacc15,
        podiumColor: 0x263042,
        statueColor: 0xeab308,
        stageAccent: 0xeab308,
        halfW: 6.2,
        halfD: 7.8,
        propStyle: 'viridian',
      },
    ];
  }

  _buildKantoGyms(startIdx = 6) {
    const gymConfigs = this._getKantoGymConfigs();
    for (let i = 0; i < gymConfigs.length; i++) {
      this._buildKantoGym(startIdx + i, gymConfigs[i]);
    }
  }

  _populateGymSideProps(room, style) {
    // Legacy helper preserved for compatibility
    const corners = [
      [-4.2, -2.0],
      [4.2, -2.0],
      [-4.2, 2.0],
      [4.2, 2.0],
    ];
    for (const [px, pz] of corners) {
      this._addBoxProp(room, px, pz, 1.1, 1.0, 1.1, 0x64748b);
    }
  }

  _addGymBattleStage(room, x, z, w, d, cfg) {
    const accent = cfg.stageAccent ?? cfg.trimColor ?? 0xfacc15;
    const baseMat = getStdMat(cfg.podiumColor, { roughness: 0.72, metalness: 0.08, flatShading: true });
    const upperColor = new THREE.Color(cfg.podiumColor).lerp(new THREE.Color(0xffffff), 0.14).getHex();
    const upperMat = getStdMat(upperColor, { roughness: 0.68, metalness: 0.08, flatShading: true });
    const trimMat = getStdMat(accent, { roughness: 0.42, metalness: 0.35, flatShading: true });
    const stanchionPostMat = getStdMat(0xd4a017, { roughness: 0.36, metalness: 0.52, flatShading: true });
    const plinthMat = getStdMat(0x1e293b, { roughness: 0.75, metalness: 0.15, flatShading: true });

    // Tier 1 lower battle platform + type-colored perimeter trim strip
    this._addDecor(room, getBoxGeo(w, 0.11, d), baseMat, x, 0.055, z);
    this._addDecor(room, getBoxGeo(w + 0.08, 0.045, d + 0.08), trimMat, x, 0.09, z, { castShadow: false });

    // Tier 2 upper leader dais + type-colored step trim & recessed center emblem pad
    const w2 = Math.max(1.8, w - 0.68);
    const d2 = Math.max(1.3, d - 0.56);
    this._addDecor(room, getBoxGeo(w2, 0.11, d2), upperMat, x, 0.165, z);
    this._addDecor(room, getBoxGeo(w2 + 0.06, 0.032, d2 + 0.06), trimMat, x, 0.198, z, { castShadow: false });
    this._addDecor(room, getBoxGeo(w2 - 0.38, 0.012, d2 - 0.34), trimMat, x, 0.222, z, { castShadow: false });
    this._addDecor(room, getBoxGeo(w2 - 0.52, 0.014, d2 - 0.48), baseMat, x, 0.224, z, { castShadow: false });

    // Four corner stanchions seated on Tier 1 outer corners
    const offX = w * 0.5 - 0.16;
    const offZ = d * 0.5 - 0.16;
    const orbGeo = getSphereGeo(0.066, 8, 6);
    const orbMat = getEmissiveMat(accent, accent, 0.48, { roughness: 0.22, metalness: 0.2 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = x + sx * offX;
        const cz = z + sz * offZ;
        this._addDecor(room, getBoxGeo(0.18, 0.06, 0.18), plinthMat, cx, 0.14, cz);
        this._addDecor(room, getCylGeo(0.038, 0.048, 0.42, 8), stanchionPostMat, cx, 0.38, cz);
        this._addDecor(room, getCylGeo(0.062, 0.052, 0.04, 8), trimMat, cx, 0.59, cz, { castShadow: false });
        const orb = this._addDecor(room, orbGeo, orbMat, cx, 0.65, cz, { castShadow: false });
        this._glowMeshes.push({ roomId: room.id, mesh: orb });
      }
    }
  }

  _addGymCrestBanner(room, x, wallZ, y, cfg, { scale = 1 } = {}) {
    const accent = cfg.stageAccent ?? cfg.statueColor ?? 0xfacc15;
    const frameMat = getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.22, flatShading: true });
    const goldMat = getStdMat(0xeab308, { roughness: 0.38, metalness: 0.48, flatShading: true });
    const clothMat = getStdMat(cfg.carpetColor ?? 0x334155, { roughness: 0.86, metalness: 0.04, flatShading: true });
    const borderMat = getStdMat(cfg.carpetBorder ?? 0xfef3c7, { roughness: 0.78, metalness: 0.08, flatShading: true });
    const crestMat = getEmissiveMat(accent, accent, 0.38, { roughness: 0.25, metalness: 0.28, flatShading: true });

    const s = scale;
    const zBase = wallZ + 0.045;
    // Outer frame + brushed-gold inner molding + banner field
    this._addDecor(room, getBoxGeo(1.54 * s, 1.04 * s, 0.055), frameMat, x, y, zBase, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.42 * s, 0.92 * s, 0.04), goldMat, x, y, zBase + 0.014, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.28 * s, 0.78 * s, 0.03), clothMat, x, y, zBase + 0.025, { castShadow: false });
    // Twin vertical accent trim bands
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.08 * s, 0.74 * s, 0.024), borderMat, x + side * 0.48 * s, y, zBase + 0.034, {
        castShadow: false,
      });
    }
    // Framed geometric Gym Crest medallion
    this._addDecor(room, getCylGeo(0.24 * s, 0.24 * s, 0.028, 8), goldMat, x, y, zBase + 0.038, {
      rotX: Math.PI * 0.5,
      castShadow: false,
    });
    const emblem = this._addDecor(room, getCylGeo(0.16 * s, 0.16 * s, 0.034, 6), crestMat, x, y, zBase + 0.044, {
      rotX: Math.PI * 0.5,
      castShadow: false,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: emblem });
  }

  _addPewterRockMonolith(room, x, z, w, d, seed, { twin = false } = {}) {
    // Preserve exact collision box bounds
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });

    const plinthDark = getStdMat(0x292524, { roughness: 0.88, metalness: 0.04, flatShading: true });
    const plinthMid = getStdMat(0x44403c, { roughness: 0.84, metalness: 0.04, flatShading: true });
    const rockMain = getStdMat(0x78716c, { roughness: 0.9, metalness: 0.03, flatShading: true });
    const rockLight = getStdMat(0xa8a29e, { roughness: 0.86, metalness: 0.04, flatShading: true });
    const amberFossilMat = getEmissiveMat(0xf59e0b, 0xb45309, 0.34, {
      roughness: 0.32,
      metalness: 0.22,
      flatShading: true,
    });

    // Two-step beveled dark-stone plinth
    this._addDecor(room, getBoxGeo(w - 0.04, 0.14, d - 0.04), plinthDark, x, 0.07, z);
    this._addDecor(room, getBoxGeo(w - 0.22, 0.1, d - 0.22), plinthMid, x, 0.19, z);

    const placeMonolithPeak = (mx, mz, radScale, hScale, pkSeed) => {
      const rotY = ((pkSeed % 11) / 11) * Math.PI * 2;
      const bodyGeo = buildFacetedRockGeo(0.4 * radScale, 0.62 * radScale, 1.02 * hScale, 7, 2, 0.16, 0.07, pkSeed);
      const capGeo = buildFacetedRockGeo(0.2 * radScale, 0.41 * radScale, 0.44 * hScale, 6, 1, 0.15, 0.05, pkSeed + 19);
      this._addDecor(room, bodyGeo, rockMain, mx, 0.22, mz, { rotY });
      this._addDecor(room, capGeo, rockLight, mx, 0.22 + 0.92 * hScale, mz, { rotY: rotY + 0.85 });

      // Embedded amber/gold fossil mineral shards
      const crystalGeo = buildFacetedRockGeo(0.04, 0.11 * radScale, 0.32 * hScale, 5, 1, 0.12, 0.04, pkSeed + 37);
      for (let c = 0; c < 3; c++) {
        const ang = rotY + c * 2.1 + 0.35;
        const dist = 0.36 * radScale;
        const cx = mx + Math.cos(ang) * dist;
        const cz = mz + Math.sin(ang) * dist;
        const shard = this._addDecor(room, crystalGeo, amberFossilMat, cx, 0.32 + (c % 2) * 0.28, cz, {
          rotX: Math.sin(ang) * 0.38,
          rotY: ang,
          rotZ: -Math.cos(ang) * 0.38,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: shard });
      }
    };

    if (twin) {
      placeMonolithPeak(x - 0.3, z - 0.06, 0.82, 1.0, seed);
      placeMonolithPeak(x + 0.32, z + 0.08, 0.72, 0.84, seed + 23);
    } else {
      placeMonolithPeak(x, z, 1.0, 1.08, seed);
    }
  }

  _addViridianPaneledDivider(room, x, z, w, h, d, wallTex) {
    // Preserve exact collision box bounds
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });

    const wallMat = getStdMat(wallTex ? 0xffffff : 0x263042, {
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
      ...(wallTex ? { map: wallTex } : {}),
    });
    const plinthMat = getStdMat(0x1b2333, { roughness: 0.78, metalness: 0.14, flatShading: true });
    const bevelSlateMat = getStdMat(0x334155, { roughness: 0.54, metalness: 0.24, flatShading: true });
    const goldMat = getStdMat(0xeab308, { roughness: 0.38, metalness: 0.48, flatShading: true });

    // Dark obsidian-slate core wall
    this._addDecor(room, getBoxGeo(w, h, d), wallMat, x, h * 0.5, z);
    // Recessed dark-slate plinth & wainscot fill band
    this._addDecor(room, getBoxGeo(w + 0.08, 0.18, d + 0.08), plinthMat, x, 0.09, z);
    this._addDecor(room, getBoxGeo(w + 0.02, 0.54, d + 0.02), plinthMat, x, 0.45, z, { castShadow: false });
    // Brushed-gold wainscoting chair rail & corner pilasters
    this._addDecor(room, getBoxGeo(w + 0.07, 0.07, d + 0.07), goldMat, x, 0.74, z);
    const stileCount = Math.max(1, Math.floor(w / 1.5));
    for (let i = 0; i <= stileCount; i++) {
      const sx = w > 1.6 ? x - w * 0.5 + (i / stileCount) * w : x + (i === 0 ? -w * 0.46 : w * 0.46);
      this._addDecor(room, getBoxGeo(0.08, h, d + 0.04), goldMat, sx, h * 0.5, z, { castShadow: false });
    }
    // Bevel slate soffit + brushed-gold crown cornice cap
    this._addDecor(room, getBoxGeo(w + 0.1, 0.1, d + 0.1), bevelSlateMat, x, h - 0.04, z);
    this._addDecor(room, getBoxGeo(w + 0.14, 0.06, d + 0.14), goldMat, x, h + 0.04, z);
  }

  _buildKantoGym(idx, cfg) {
    const halfW = cfg.halfW || 6.0;
    const halfD = cfg.halfD || 7.4;
    const isViridian = cfg.propStyle === 'viridian';
    const viridianWallTex = isViridian ? createObsidianSlateWallTexture() : null;
    const room = this._createRoomShell(cfg.id, idx, cfg.title, halfW, halfD, {
      floorTex: createCheckeredFloorTexture(cfg.floorA, cfg.floorB, 10),
      wallColor: cfg.wallColor,
      trimColor: cfg.trimColor,
      ...(isViridian
        ? {
            wallTex: viridianWallTex,
            wallRoughness: 0.72,
            wallMetalness: 0.12,
            wallFlatShading: true,
            trimRoughness: 0.38,
            trimMetalness: 0.48,
            trimFlatShading: true,
            wainscotFillColor: 0x1b2333,
            bevelCapColor: 0x334155,
          }
        : {}),
    });
    room.spawns = {
      default: { x: 0, z: halfD - 1.9, yaw: Math.PI },
    };

    // Subtle inlaid "J" Joeball center floor crest (flush, non-colliding)
    const gymCrest = createJoeFloorCrestMesh(1.45, 'joeball');
    gymCrest.position.set(0, 0.015, 0.2);
    room.group.add(gymCrest);

    const leaderName = TRAINERS[cfg.leaderId]?.name || cfg.fallbackLeader;
    const guideSource = GYM_GUIDES?.[cfg.id] || trainersMod.GYM_GUIDES?.[cfg.id] || null;
    const guideData = guideSource || {
      gymId: cfg.id,
      name: 'Gym Guide Joe',
      lines: [
        'Yo! Champ in the making!',
        `${leaderName} awaits ahead—check your type advantages before challenging ${cfg.title}!`,
      ],
    };

    const addGymEntranceNpcAndStatue = (statueX, statueZ, guideX, guideZ) => {
      this._addGymStatue(room, statueX, statueZ, cfg.id, cfg.statueColor, {
        badgeId: cfg.badgeId,
        leaderName,
        gymTitle: cfg.title,
        lines: [
          `${cfg.title} · Leader: ${leaderName}`,
          `Certified Trainers: ${leaderName}`,
        ],
      });
      this._addNpcEntity(room, {
        id: `guide_${cfg.id}`,
        kind: 'gym_guide',
        gymId: cfg.id,
        guide: guideData,
        npc: {
          id: `guide_${cfg.id}`,
          name: guideData.name || 'Gym Guide Joe',
          modelUrl: guideData.modelUrl || '/models/npcs/trainer_scout.glb',
          dialogue: guideData.lines || [],
        },
        x: guideX,
        z: guideZ,
        yaw: -0.35,
        label: 'Talk to Gym Guide Joe',
        interactRadius: 2.4,
      });
    };

    if (cfg.propStyle === 'pewter') {
      // Pewter Gym: Faceted rock monoliths + East bypass lane around Jr. Trainer Liam Joe
      this._addRug(room, 0, 0.2, 2.2, 8.6, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -4.8, 3.8, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      const rockSpots = [
        [-4.2, -1.8, 17],
        [4.2, -1.8, 31],
        [-4.2, 1.8, 47],
        [4.2, 1.8, 61],
      ];
      for (const [rx, rz, seed] of rockSpots) {
        this._addPewterRockMonolith(room, rx, rz, 1.4, 1.4, seed);
      }
      // Central west rock divider forcing east bypass lane (x in [0.8, 3.4])
      this._addPewterRockMonolith(room, -2.05, -0.3, 1.5, 1.3, 79, { twin: true });

      addGymEntranceNpcAndStatue(-2.2, 4.7, 2.2, 4.7);
      this._addTrainerById(room, cfg.jrId, { x: -1.6, z: 1.6, yaw: 0.2, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Liam Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -4.8, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Pewter Gym Leader',
        modelUrl: '/models/npcs/brock_joe.glb',
      });
    } else if (cfg.propStyle === 'cerulean') {
      // Cerulean Gym: Solid indoor swimming pool basins + 3.2m central tile bridge
      this._addGymBattleStage(room, 0, -5.0, 3.2, 2.3, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      this._addBoxProp(room, 0, -0.2, 3.0, 0.08, 8.0, 0xe0f2fe, { collide: false });

      for (const sx of [-3.85, 3.85]) {
        this._addBoxProp(room, sx, -0.4, 4.5, 0.22, 7.6, 0x0369a1);
        const water = this._addBoxProp(room, sx, -0.4, 4.15, 0.08, 7.25, 0x38bdf8, {
          collide: false,
          emissive: 0x0284c7,
          yOffset: 0.2,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: water });
        // Crisp pool coping edge & chrome ladder rungs on inner pool rim
        const innerX = sx > 0 ? sx - 2.18 : sx + 2.18;
        this._addDecor(room, getBoxGeo(0.16, 0.08, 7.64), getStdMat(0xe0f2fe, 0.65), innerX, 0.26, -0.4, {
          castShadow: false,
        });
        const ladderZ = -2.2;
        for (const dz of [-0.22, 0.22]) {
          this._addDecor(room, getCylGeo(0.035, 0.035, 0.56, 8), getStdMat(0xe2e8f0, 0.3, 0.72), innerX, 0.42, ladderZ + dz);
        }
        this._addDecor(room, getBoxGeo(0.06, 0.05, 0.48), getStdMat(0xe2e8f0, 0.3, 0.72), innerX, 0.66, ladderZ);
      }

      addGymEntranceNpcAndStatue(-2.6, 5.2, 2.6, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: -0.95, z: 1.8, yaw: 0.35, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Diana Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/lass_joe.glb',
      });
      this._addTrainerById(room, 'cerulean_swimmer_1', { x: 0.95, z: -1.3, yaw: -0.35, interactRadius: 2.4 }, {
        name: 'Swimmer Luis Joe',
        title: 'Swimmer',
        modelUrl: '/models/npcs/swimmer_joe.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Cerulean Gym Leader',
        modelUrl: '/models/npcs/misty_joe.glb',
      });
    } else if (cfg.propStyle === 'vermilion') {
      // Vermilion Gym: 15 Interactive Trash Cans (3x5 grid) + twin-switch electric barrier
      this._addGymBattleStage(room, 0, -5.2, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      for (const sx of [-4.8, 4.8]) {
        this._addBoxProp(room, sx, -5.0, 1.0, 1.7, 1.0, 0x475569);
        const coil = this._addBoxProp(room, sx, -5.0, 1.16, 0.28, 1.16, 0xfacc15, {
          collide: false,
          emissive: 0xf59e0b,
          yOffset: 1.32,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: coil });
      }

      const colsX = [-4.2, -2.1, 0, 2.1, 4.2];
      const rowsZ = [2.8, 0.7, -1.4];
      for (let r = 0; r < rowsZ.length; r++) {
        for (let c = 0; c < colsX.length; c++) {
          const canIdx = r * 5 + c;
          const cx = colsX[c];
          const cz = rowsZ[r];
          this._addCylProp(room, cx, cz, 0.34, 0.3, 0.72, 0x64748b, {
            segs: 12,
            collide: true,
            radius: 0.36,
            metalness: 0.4,
          });
          this._addCylProp(room, cx, cz, 0.38, 0.38, 0.1, 0x94a3b8, {
            segs: 12,
            yOffset: 0.72,
          });
          room.entities.push({
            id: `vermilion_can_${canIdx}`,
            kind: 'trash_can',
            canIndex: canIdx,
            x: cx,
            z: cz,
            interactRadius: 1.75,
          });
        }
      }

      // Electric barrier blocking Lt. Surge Joe until twin switches solved
      this._addLaserBarrier(room, 0, -3.0, 12.4, 0.32, 0xfacc15, () => this._vermilionSolved);

      addGymEntranceNpcAndStatue(-2.4, 5.2, 2.4, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: -4.4, z: 5.0, yaw: 0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Rocker Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.2, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Vermilion Gym Leader',
        modelUrl: '/models/npcs/lt_surge_joe.glb',
      });
    } else if (cfg.propStyle === 'celadon') {
      // Celadon Gym: Greenhouse garden + interior Cuttable bushes blocking inner path
      this._addRug(room, 0, 0.2, 1.8, 9.2, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -5.0, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      // Decorative flower planters in corners
      const bloomColors = [0xf472b6, 0xfacc15, 0xc084fc, 0xfb7185];
      const flowerSpots = [
        [-4.5, 3.2],
        [4.5, 3.2],
        [-4.5, -4.6],
        [4.5, -4.6],
      ];
      flowerSpots.forEach(([fx, fz], i) => {
        this._addBoxProp(room, fx, fz, 1.3, 0.55, 1.3, 0x78350f);
        this._addBoxProp(room, fx, fz, 1.1, 0.72, 1.1, 0x15803d, { collide: false, yOffset: 0.55 });
        this._addBoxProp(room, fx, fz, 0.62, 0.22, 0.62, bloomColors[i % bloomColors.length], {
          collide: false,
          yOffset: 1.27,
        });
      });

      // Two greenhouse hedge walls with Cut bushes gating the central archways
      for (const bz of [1.4, -2.2]) {
        for (const side of [-1, 1]) {
          this._addBoxProp(room, side * 3.65, bz, 5.1, 1.25, 0.85, 0x166534);
          this._addBoxProp(room, side * 3.65, bz, 4.9, 0.28, 0.72, 0x4ade80, {
            collide: false,
            yOffset: 1.25,
          });
        }
      }
      this._addCutBush(room, 'celadon_gym_bush_1', 0, 1.4);
      this._addCutBush(room, 'celadon_gym_bush_2', 0, -2.2);

      addGymEntranceNpcAndStatue(-2.4, 5.0, 2.4, 5.0);
      this._addTrainerById(room, cfg.jrId, { x: -2.0, z: -0.4, yaw: 0.45, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Beauty Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/lass_joe.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Celadon Gym Leader',
        modelUrl: '/models/npcs/erika_joe.glb',
      });
    } else if (cfg.propStyle === 'fuchsia') {
      // Fuchsia Gym: Ninja Invisible Walls Maze with subtle floor-dot markers & 2.0m+ corridors
      this._addGymBattleStage(room, 0, -1.5, 2.6, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      const invisWalls = [
        // South barrier: x in [-6.2, 2.8] at z = 3.2 (east gap [2.8, 6.2] is 3.4m wide)
        { x: -1.7, z: 3.2, w: 9.0, d: 0.28 },
        // East inner wall: z in [-3.8, 3.2] at x = 2.8
        { x: 2.8, z: -0.3, w: 0.28, d: 7.0 },
        // North barrier: x in [-3.0, 2.8] at z = -3.8 (north corridor z in [-7.4, -3.8] is 3.6m)
        { x: -0.1, z: -3.8, w: 5.8, d: 0.28 },
        // West inner wall: z in [-3.8, 1.0] at x = -3.0 (south-west entry gap z in [1.0, 3.2] is 2.2m)
        { x: -3.0, z: -1.4, w: 0.28, d: 4.8 },
      ];
      const dotMat = getStdMat(0xf8fafc, 0.45);
      for (const iw of invisWalls) {
        room.boxes.push({ x: iw.x, z: iw.z, hw: iw.w * 0.5, hd: iw.d * 0.5 });
        const steps = Math.max(3, Math.round(Math.max(iw.w, iw.d) / 1.4));
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps - 0.5;
          const dx = iw.w > iw.d ? iw.x + frac * iw.w : iw.x;
          const dz = iw.d >= iw.w ? iw.z + frac * iw.d : iw.z;
          this._addDecor(room, getCylGeo(0.08, 0.08, 0.02, 8), dotMat, dx, 0.012, dz, {
            castShadow: false,
          });
        }
      }

      addGymEntranceNpcAndStatue(-2.4, 5.2, 2.4, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: 4.5, z: -0.4, yaw: -0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Juggler Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -1.5, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Fuchsia Gym Leader',
        modelUrl: '/models/npcs/koga_joe.glb',
      });
    } else if (cfg.propStyle === 'saffron') {
      // Saffron Gym: 9-chamber teleporter warp pad network
      room.spawns.default = { x: 0, z: 5.2, yaw: Math.PI };

      // 3x3 chamber partition walls at x = ±2.4 and z = ±2.4
      for (const wx of [-2.4, 2.4]) {
        this._addBoxProp(room, wx, 0, 0.24, 2.2, 14.4, 0x4c1d95);
      }
      for (const wz of [-2.4, 2.4]) {
        this._addBoxProp(room, 0, wz, 14.4, 2.2, 0.24, 0x4c1d95);
      }
      this._addGymBattleStage(room, 0, -0.8, 2.6, 1.8, cfg);
      this._addGymCrestBanner(room, 0, -2.28, 1.48, cfg, { scale: 0.85 });

      // Deterministic solvable graph: S -> NW -> SE -> W -> NE -> E -> C (Sabrina), plus return pad C -> S
      // Chamber S (0, 4.8)
      this._addTeleporterPad(room, 0, 3.4, { x: -4.8, z: -3.7, yaw: Math.PI }); // S -> NW
      // Chamber NW (-4.8, -4.8)
      this._addTeleporterPad(room, -5.95, -5.9, { x: 4.8, z: 5.9, yaw: Math.PI }); // NW -> SE
      this._addTeleporterPad(room, -3.65, -5.9, { x: 0, z: 5.0, yaw: Math.PI }, { color: 0x38bdf8 }); // NW -> S
      // Chamber SE (4.8, 4.8)
      this._addTeleporterPad(room, 5.95, 3.7, { x: -4.8, z: 1.1, yaw: Math.PI }); // SE -> W
      this._addTeleporterPad(room, 3.65, 3.7, { x: -4.8, z: -3.7, yaw: Math.PI }); // SE -> NW
      // Chamber W (-4.8, 0)
      this._addTeleporterPad(room, -5.95, -1.1, { x: 4.8, z: -3.7, yaw: Math.PI }); // W -> NE
      this._addTeleporterPad(room, -3.65, -1.1, { x: -4.8, z: 5.9, yaw: Math.PI }); // W -> SW
      // Chamber SW (-4.8, 4.8)
      this._addTeleporterPad(room, -5.95, 3.7, { x: 0, z: -3.7, yaw: Math.PI }); // SW -> N
      this._addTeleporterPad(room, -3.65, 3.7, { x: -4.8, z: 1.1, yaw: Math.PI }); // SW -> W
      // Chamber NE (4.8, -4.8)
      this._addTeleporterPad(room, 5.95, -5.9, { x: 4.8, z: 1.1, yaw: Math.PI }); // NE -> E
      this._addTeleporterPad(room, 3.65, -5.9, { x: 0, z: -3.7, yaw: Math.PI }); // NE -> N
      // Chamber N (0, -4.8)
      this._addTeleporterPad(room, -1.15, -5.9, { x: 4.8, z: 1.1, yaw: Math.PI }); // N -> E
      this._addTeleporterPad(room, 1.15, -5.9, { x: -4.8, z: 5.9, yaw: Math.PI }); // N -> SW
      // Chamber E (4.8, 0)
      this._addTeleporterPad(room, 5.95, -1.1, { x: 0, z: 0.9, yaw: Math.PI }, { color: 0xfacc15 }); // E -> C (Sabrina!)
      this._addTeleporterPad(room, 3.65, -1.1, { x: 4.8, z: -3.7, yaw: Math.PI }); // E -> NE
      // Chamber C (0, 0) - Sabrina's Sanctum + Return pad back to entrance
      this._addTeleporterPad(room, 1.35, 1.4, { x: 0, z: 5.0, yaw: Math.PI }, { color: 0x38bdf8 }); // C -> S

      addGymEntranceNpcAndStatue(-1.55, 5.85, 1.55, 5.85);
      this._addTrainerById(room, cfg.jrId, { x: -4.8, z: -0.1, yaw: 0, interactRadius: 2.3 }, {
        name: 'Jr. Trainer Psychic Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -1.0, y: 0.22, yaw: 0, interactRadius: 2.6 }, {
        name: cfg.fallbackLeader,
        title: 'Saffron Gym Leader',
        modelUrl: '/models/npcs/sabrina_joe.glb',
      });
    } else if (cfg.propStyle === 'cinnabar') {
      // Cinnabar Gym: 4 sequential locked barrier chambers + 3 Quiz Machines
      this._addRug(room, 0, 0.2, 2.2, 13.6, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -6.0, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      const barrierZs = [4.0, 0.4, -3.2];
      const quizDefs = [
        {
          z: 5.2,
          trainerId: 'cinnabar_quiz_1',
          question: 'Quiz #1: How many Copolla Gym Badges are needed to challenge the Indigo League?',
          choices: ['8 Badges', '5 Badges', '10 Badges'],
          correctIndex: 0,
        },
        {
          z: 2.2,
          trainerId: 'cinnabar_quiz_2',
          question: 'Quiz #2: Which three types hit Fire-type Copollamons super-effectively?',
          choices: ['Water, Ground, Rock', 'Grass, Bug, Ice', 'Electric, Normal, Poison'],
          correctIndex: 0,
        },
        {
          z: -1.4,
          trainerId: 'cinnabar_quiz_3',
          question: 'Quiz #3: What status ailment can Blaine Joe’s TM38 Fire Blast inflict?',
          choices: ['Burn', 'Freeze', 'Sleep'],
          correctIndex: 0,
        },
      ];

      for (let i = 0; i < 3; i++) {
        const bz = barrierZs[i];
        // Side partition walls leaving central 2.6m doorway
        this._addBoxProp(room, -3.45, bz, 4.3, 1.8, 0.36, 0x7c2d12);
        this._addBoxProp(room, 3.45, bz, 4.3, 1.8, 0.36, 0x7c2d12);
        this._addLaserBarrier(room, 0, bz, 2.6, 0.28, 0xf97316, () => this.isCinnabarChamberOpen(i));

        // Interactive Quiz Machine pedestal on West side of chamber
        const q = quizDefs[i];
        this._addComputerProp(room, -2.8, q.z, 0xf97316);
        room.entities.push({
          id: `cinnabar_quiz_machine_${i}`,
          kind: 'quiz_machine',
          quizIndex: i,
          question: q.question,
          choices: q.choices,
          correctIndex: q.correctIndex,
          trainerId: q.trainerId,
          x: -2.8,
          z: q.z + 0.35,
          interactRadius: 2.3,
        });
      }

      addGymEntranceNpcAndStatue(-3.2, 6.8, 3.2, 6.8);
      this._addTrainerById(room, 'cinnabar_quiz_1', { x: 2.4, z: 5.2, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, 'cinnabar_quiz_2', { x: 2.4, z: 2.2, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, 'cinnabar_quiz_3', { x: 2.2, z: -1.4, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, cfg.jrId, { x: 4.1, z: -1.4, yaw: -0.5, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Burglar Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -6.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Cinnabar Gym Leader',
        modelUrl: '/models/npcs/blaine_joe.glb',
      });
    } else if (cfg.propStyle === 'viridian') {
      // Viridian Gym: Obsidian-slate & brushed-gold arena + Spin Tile Arrow Floor Maze leading to Giovanni Joe
      this._addGymBattleStage(room, 0, -5.8, 3.8, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      // Subtle arena floor trim borders framing the spin corridors (non-colliding, below spin tiles)
      const arenaGoldMat = getStdMat(0xd4a017, { roughness: 0.42, metalness: 0.4, flatShading: true });
      const arenaCrimsonMat = getStdMat(0x7f1d1d, { roughness: 0.86, metalness: 0.05, flatShading: true });
      for (const sx of [-5.88, 5.88]) {
        this._addDecor(room, getBoxGeo(0.14, 0.01, 14.2), arenaGoldMat, sx, 0.005, 0, { castShadow: false });
      }
      for (const sz of [-7.1, 7.1]) {
        this._addDecor(room, getBoxGeo(11.9, 0.01, 0.14), arenaGoldMat, 0, 0.005, sz, { castShadow: false });
      }
      this._addDecor(room, getBoxGeo(2.2, 0.01, 2.6), arenaCrimsonMat, 0, 0.005, 5.4, { castShadow: false });
      this._addDecor(room, getBoxGeo(2.38, 0.008, 2.78), arenaGoldMat, 0, 0.004, 5.4, { castShadow: false });

      // Partition walls guiding into spin lanes (all spin corridors have clear >= 0.44m player radius margin)
      this._addViridianPaneledDivider(room, 0, 3.6, 5.6, 1.4, 0.6, viridianWallTex);
      this._addViridianPaneledDivider(room, 0, 0.2, 1.4, 1.5, 1.2, viridianWallTex);
      this._addViridianPaneledDivider(room, 0, -3.4, 4.8, 1.4, 0.6, viridianWallTex);

      // Solvable Spin Tile Arrow Maze:
      // West lane: (-4.2, 2.6) North -> (-4.2, -1.4) -> (-2.8, -1.4) East -> (3.4, -1.4) -> (3.4, -2.5) North -> (3.4, -4.6) podium!
      this._addSpinTile(room, -4.2, 2.6, 0, -1, -4.2, -1.4);
      this._addStopTile(room, -4.2, -1.4);
      this._addSpinTile(room, -2.8, -1.4, 1, 0, 3.4, -1.4);
      this._addStopTile(room, 3.4, -1.4);
      this._addSpinTile(room, 3.4, -2.5, 0, -1, 3.4, -4.6);
      this._addStopTile(room, 3.4, -4.6);

      // East decoy loop: (4.4, 2.6) North -> (4.4, 1.4) -> (3.0, 1.4) West -> (-3.4, 1.4) -> (-3.4, 2.3) South -> (-3.4, 4.8)
      this._addSpinTile(room, 4.4, 2.6, 0, -1, 4.4, 1.4);
      this._addStopTile(room, 4.4, 1.4);
      this._addSpinTile(room, 3.0, 1.4, -1, 0, -3.4, 1.4);
      this._addStopTile(room, -3.4, 1.4);
      this._addSpinTile(room, -3.4, 2.3, 0, 1, -3.4, 4.8);
      this._addStopTile(room, -3.4, 4.8);

      // Return lane from North Podium back to South Entrance
      this._addSpinTile(room, -5.0, -4.5, 0, 1, -5.0, 4.8, { color: 0xfacc15 });
      this._addStopTile(room, -5.0, 4.8);

      addGymEntranceNpcAndStatue(-2.1, 6.0, 2.1, 6.0);
      this._addTrainerById(room, cfg.jrId, { x: -2.2, z: -4.8, yaw: 0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Ace Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.8, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Viridian Gym Leader',
        modelUrl: '/models/npcs/giovanni_joe.glb',
      });
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, halfD - 0.66, {
      exitToOverworld: cfg.id,
    });
  }

  _buildIndigoLobby(idx) {
    const room = this._createRoomShell('indigo_lobby', idx, 'INDIGO PLATEAU · LEAGUE LOBBY', 6.0, 5.4, {
      floorTex: createCheckeredFloorTexture('#f8fafc', '#e2e8f0', 10),
      wallColor: 0xf1f5f9,
      trimColor: 0xeab308,
      northExitX: 0,
    });
    room.spawns = {
      default: { x: 0, z: 3.4, yaw: Math.PI },
      from_league: { x: 0, z: -2.7, yaw: 0 },
    };

    // Royal crimson & gold carpet runner
    this._addRug(room, 0, 0.0, 2.4, 7.6, 0x991b1b, 0xfacc15);

    // Healing counter (West) + Nurse Joe
    this._addBoxProp(room, -2.8, -1.8, 2.2, 0.92, 0.85, 0xf43f5e);
    this._addBoxProp(room, -2.8, -1.8, 2.3, 0.08, 0.92, 0xffffff, { collide: false, yOffset: 0.92 });
    this._addNpcEntity(room, {
      id: 'indigo_nurse',
      kind: 'heal',
      npc: NPCS.nurse_joe || { id: 'nurse_joe', name: 'Nurse Joe', modelUrl: '/models/npcs/nurse_joe.glb' },
      x: -2.8,
      z: -2.7,
      yaw: 0,
      label: 'Heal Party (Nurse Joe)',
      interactRadius: 2.8,
    });

    // Mart counter (East) + Clerk Joe
    this._addBoxProp(room, 2.8, -1.8, 2.2, 0.92, 0.85, 0x2563eb);
    this._addBoxProp(room, 2.8, -1.8, 2.3, 0.08, 0.92, 0xf8fafc, { collide: false, yOffset: 0.92 });
    this._addNpcEntity(room, {
      id: 'indigo_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
      x: 2.8,
      z: -2.7,
      yaw: 0,
      label: 'Shop with Clerk Joe',
      interactRadius: 2.8,
    });

    // PC Terminal in NE corner
    this._addComputerProp(room, 4.6, -4.0, 0x38bdf8);
    room.entities.push({
      id: 'indigo_pc',
      kind: 'pc_terminal',
      x: 4.6,
      z: -3.6,
      interactRadius: 2.3,
      label: 'Open Copolla PC Terminal',
    });

    // Decorative League Pillars flanking North League Hall archway + Champion Joe Tapestries
    for (const side of [-1, 1]) {
      this._addCylProp(room, side * 1.4, -4.3, 0.34, 0.38, 2.2, 0xeab308, {
        collide: true,
        radius: 0.42,
        metalness: 0.45,
      });
      buildJoeGuardianBust(room.group, side * 1.4, 2.2, -4.3, getStdMat(0xeab308, 0.4, 0.5), { scale: 0.8, portraitKey: 'lance_joe' });
      const tap = createFramedJoePortrait(side < 0 ? 'indigo_league' : 'hall_of_fame', { scale: 0.92 });
      tap.position.set(side * 3.2, 1.65, -5.32);
      room.group.add(tap);
    }

    // North Warp into Indigo League (gated by badgeCount >= 8)
    this._addExitOrStairMat(room, 0, -4.4, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'indigo_league',
      spawnKey: 'default',
      requiresBadges: 8,
    });

    // South Exit Mat back to Indigo Plateau overworld
    this._addExitOrStairMat(room, 0, 4.74, {
      exitToOverworld: 'indigo_lobby',
    });

    // League Reception Guard
    this._addStoryNpc(room, {
      id: 'indigo_reception_guard',
      name: 'League Reception Guard',
      modelUrl: '/models/npcs/gate_guard.glb',
      x: -2.4,
      z: 1.6,
      yaw: 0.45,
      dialogue: [
        'Welcome to Indigo Plateau, Challenger {PLAYER}! Beyond those golden pillars await the Elite Four and the Indigo Champion.',
        'Heal your team with Nurse Joe and stock up on Full Restores and Revives before stepping through!',
      ],
    });
  }

  _buildIndigoLeague(idx) {
    const room = this._createRoomShell('indigo_league', idx, 'INDIGO PLATEAU · COPOLLAMON LEAGUE', 6.2, 11.5, {
      floorTex: createCheckeredFloorTexture('#f8fafc', '#e2e8f0', 12),
      wallColor: 0xf1f5f9,
      trimColor: 0xeab308,
    });
    room.spawns = {
      default: { x: 0, z: 9.5, yaw: Math.PI },
    };

    // Grand marble & gold royal runner from entrance to Champion podium
    this._addRug(room, 0, 0.2, 3.6, 19.6, 0x991b1b, 0xfacc15);

    // Golden Champion podium & royal throne backdrop at north end
    this._addBoxProp(room, 0, -9.2, 4.4, 0.24, 2.8, 0xd97706, { collide: false });
    this._addBoxProp(room, 0, -9.2, 3.4, 0.12, 2.0, 0xfacc15, { collide: false, yOffset: 0.24 });
    this._addBoxProp(room, 0, -10.8, 2.2, 2.4, 0.65, 0x78350f);
    this._addBoxProp(room, 0, -10.55, 1.6, 1.7, 0.25, 0xfacc15, { collide: false, yOffset: 0.35 });
    this._addDecor(room, getBoxGeo(2.36, 0.18, 0.76), getStdMat(0xeab308, 0.42, 0.55), 0, 2.45, -10.8);
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.28, 0.72, 0.72), getStdMat(0x92400e, 0.68), side * 0.96, 0.66, -10.45);
    }

    // Side marble pillars with glowing golden League braziers & Joe-head guardian busts
    for (const pz of [7.0, 3.5, 0.0, -3.5, -7.0]) {
      for (const side of [-1, 1]) {
        const px = side * 4.6;
        room.boxes.push({ x: px, z: pz, hw: 1.05 * 0.5, hd: 1.05 * 0.5 });
        this._addDecor(room, getBoxGeo(1.16, 0.24, 1.16), getStdMat(0x94a3b8, 0.7), px, 0.12, pz);
        this._addDecor(room, getCylGeo(0.46, 0.52, 2.0, 8), getStdMat(0xcbd5e1, 0.62), px, 1.16, pz);
        this._addDecor(room, getCylGeo(0.62, 0.48, 0.26, 8), getStdMat(0xeab308, 0.38, 0.6), px, 2.24, pz);
        if (pz === 7.0 || pz === -7.0) {
          buildJoeGuardianBust(room.group, px, 2.36, pz, getStdMat(0xeab308, 0.38, 0.55), { scale: 0.92, portraitKey: pz === 7.0 ? 'lorelei_joe' : 'lance_joe' });
        } else {
          const flame = new THREE.Mesh(
            getSphereGeo(0.28, 10, 8),
            getEmissiveMat(0xfef08a, 0xf59e0b, 0.65, { roughness: 0.2, metalness: 0.15 })
          );
          flame.position.set(px, 2.54, pz);
          room.group.add(flame);
          this._glowMeshes.push({ roomId: room.id, mesh: flame });
        }
      }
    }
    for (const side of [-1, 1]) {
      const tap = createFramedJoePortrait(side < 0 ? 'indigo_league' : 'rival_joe', { scale: 1.0 });
      tap.position.set(side * 2.8, 1.85, -11.42);
      room.group.add(tap);
    }

    // Sequential Elite Four chamber partitions & barriers (Lorelei -> Bruno -> Agatha -> Lance -> Champion)
    const chamberGates = [
      { trainerId: 'e4_lorelei', z: 3.75, color: 0x38bdf8 },
      { trainerId: 'e4_bruno', z: 0.25, color: 0xf97316 },
      { trainerId: 'e4_agatha', z: -3.25, color: 0xa855f7 },
      { trainerId: 'e4_lance', z: -6.75, color: 0xef4444 },
    ];
    for (const g of chamberGates) {
      for (const side of [-1, 1]) {
        this._addBoxProp(room, side * 3.9, g.z, 4.6, 1.8, 0.3, 0x94a3b8);
      }
      this._addLaserBarrier(room, 0, g.z, 3.2, 0.28, g.color, () =>
        this.state.defeatedTrainers.has(g.trainerId)
      );
    }

    // 4 Elite Four + Champion Rival arranged south -> north
    const leagueTrainers = [
      { id: 'e4_lorelei', x: 0, z: 5.5, yaw: 0, name: 'Lorelei Joe', modelUrl: '/models/npcs/lorelei_joe.glb' },
      { id: 'e4_bruno', x: 0, z: 2.0, yaw: 0, name: 'Bruno Joe', modelUrl: '/models/npcs/bruno_joe.glb' },
      { id: 'e4_agatha', x: 0, z: -1.5, yaw: 0, name: 'Agatha Joe', modelUrl: '/models/npcs/agatha_joe.glb' },
      { id: 'e4_lance', x: 0, z: -5.0, yaw: 0, name: 'Lance Joe', modelUrl: '/models/npcs/lance_joe.glb' },
      { id: 'champion_rival', x: 0, z: -9.2, yaw: 0, name: 'Champion {RIVAL}', modelUrl: '/models/npcs/rival.glb' },
    ];
    for (const lt of leagueTrainers) {
      this._addTrainerById(
        room,
        lt.id,
        { x: lt.x, z: lt.z, yaw: lt.yaw, interactRadius: 2.6 },
        {
          name: lt.name,
          title: lt.id === 'champion_rival' ? 'Indigo Champion' : 'Elite Four',
          modelUrl: lt.modelUrl,
        }
      );
    }

    // South Exit Mat back to Indigo Lobby
    this._addExitOrStairMat(room, 0, 10.84, {
      warpTo: 'indigo_lobby',
      spawnKey: 'from_league',
    });
  }

  _getStoryNpcData(id, fallback = {}) {
    return (
      NPCS[id] ||
      STORY_NPCS.find((s) => s && s.id === id) ||
      { id, ...fallback }
    );
  }

  _buildRivalHouse(idx) {
    const room = this._createRoomShell('rival_house', idx, "{RIVAL}'S HOUSE", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#d8b48a', '#c8a074', '#8f6036'),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.5, yaw: Math.PI },
    };

    // Parlor rug + wooden dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.6, 0x1d4ed8, 0xfef08a);
    this._addDiningSet(room, 0, -0.3, { hasRunner: false, tableW: 1.95, chairOffset: 1.3 });

    // Kanto Town Map spread on the table + framed wall map on North wall
    this._addBoxProp(room, 0, -0.3, 1.05, 0.04, 0.74, 0xfef3c7, { collide: false, yOffset: 0.72 });
    this._addBoxProp(room, -0.1, -0.34, 0.58, 0.05, 0.42, 0x22c55e, { collide: false, yOffset: 0.73 });
    this._addBoxProp(room, 0.28, -0.18, 0.34, 0.05, 0.28, 0x38bdf8, { collide: false, yOffset: 0.73 });

    this._addBoxProp(room, 0, -4.25, 1.9, 1.15, 0.08, 0x78350f, { collide: false, yOffset: 1.05 });
    this._addBoxProp(room, 0, -4.2, 1.65, 0.92, 0.08, 0x38bdf8, { collide: false, yOffset: 1.16 });
    this._addBoxProp(room, -0.15, -4.17, 0.95, 0.62, 0.08, 0x4ade80, { collide: false, yOffset: 1.32 });

    // Bookshelves & detailed potted plants
    this._addBookshelf(room, -3.3, -3.7, 1.7);
    this._addBookshelf(room, 3.3, -3.7, 1.7);
    for (const px of [-4.0, 4.0]) {
      this._addPottedPlant(room, px, 3.2, 0.7);
    }

    const daisyData = this._getStoryNpcData('daisy_joe', {
      name: 'Daisy Joe',
      role: 'story',
      modelUrl: '/models/npcs/daisy_joe.glb',
      giftKeyItemId: 'town_map',
      storyFlag: 'got_town_map',
    });
    const daisyEnt = this._addNpcEntity(room, {
      id: 'daisy_joe',
      kind: 'story_npc',
      npc: daisyData,
      x: -1.6,
      z: -1.7,
      yaw: 0.3,
      label: daisyData.label || 'Talk to Daisy Joe (Town Map)',
      interactRadius: 2.6,
    });
    daisyEnt.storyNpc = daisyData;

    this._addExitOrStairMat(room, 0, 3.74, {
      exitToOverworld: 'rival_house',
    });
  }

  _buildPokemonTower(idx) {
    const room = this._createRoomShell('pokemon_tower', idx, 'LAVENDER · COPOLLAMON TOWER', 5.8, 7.4, {
      floorTex: createCheckeredFloorTexture('#4c1d95', '#3b0764', 10),
      wallColor: 0x2e1065,
      trimColor: 0xa855f7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.4, yaw: Math.PI },
    };

    // Haunted violet runner carpet
    this._addRug(room, 0, 0.2, 2.2, 9.8, 0x581c87, 0xc084fc);

    // Haunted memorial gravestones & glowing spirit wisps along side aisles + witty Joe epitaphs
    let epIdx = 0;
    for (const pz of [2.6, -0.4, -4.4]) {
      for (const side of [-1, 1]) {
        const px = side * 4.2;
        this._addBoxProp(room, px, pz, 1.1, 0.36, 1.1, 0x475569);
        this._addBoxProp(room, px, pz, 0.65, 1.25, 0.45, 0x64748b, { collide: false, yOffset: 0.36 });
        const wisp = this._addBoxProp(room, px, pz, 0.32, 0.32, 0.32, 0xc084fc, {
          collide: false,
          emissive: 0xa855f7,
          yOffset: 1.75,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: wisp });
        if (epIdx < JOE_GRAVESTONE_EPITAPHS.length) {
          const ep = JOE_GRAVESTONE_EPITAPHS[epIdx++];
          room.entities.push({
            id: `tower_gravestone_${epIdx}`,
            kind: 'npc',
            x: px - side * 0.9,
            z: pz,
            interactRadius: 1.9,
            label: `Read ${ep.name}`,
            npc: { id: `tower_gravestone_${epIdx}`, name: ep.name, dialogue: ep.dialogue },
          });
        }
      }
    }

    // Purification Healing Pad in SW sanctuary corner
    const healPad = this._addBoxProp(room, -3.4, 4.8, 1.6, 0.05, 1.6, 0x38bdf8, {
      collide: false,
      emissive: 0x0ea5e9,
      yOffset: 0.01,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: healPad });
    room.entities.push({
      id: 'tower_purify_pad',
      kind: 'heal',
      x: -3.4,
      z: 4.8,
      interactRadius: 2.0,
      label: 'Step onto Purification Pad (Heal Party)',
      npc: { id: 'tower_purify_pad', name: 'Purification Pad' },
    });

    // Purification Altar at top north end
    this._addBoxProp(room, 0, -5.2, 3.8, 0.24, 2.2, 0x4c1d95, { collide: false });
    const seal = this._addBoxProp(room, 0, -5.2, 1.9, 0.04, 1.2, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.24,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: seal });

    // Channeler Joe & Channeler Hope Joe guarding the aisle
    this._addTrainerById(
      room,
      'tower_channeler',
      { x: -1.6, z: 1.6, yaw: 0.35, interactRadius: 2.5 },
      {
        name: 'Channeler Joe',
        title: 'Channeler',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/channeler_joe.glb',
      }
    );
    this._addTrainerById(
      room,
      'tower_channeler_2',
      { x: 1.6, z: -0.6, yaw: -0.35, interactRadius: 2.5 },
      {
        name: 'Channeler Hope Joe',
        title: 'Channeler',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/channeler_joe.glb',
      }
    );

    // Marowak Ghost Spirit Barrier requiring Silph Scope
    for (const side of [-1, 1]) {
      this._addBoxProp(room, side * 3.7, -3.0, 4.2, 1.8, 0.4, 0x3b0764);
    }
    this._addLaserBarrier(room, 0, -3.0, 3.2, 0.35, 0xa855f7, () => this.isTowerMarowakCalmed());
    const ghostMesh = this._addBoxProp(room, 0, -2.4, 0.72, 1.15, 0.52, 0xc084fc, {
      collide: false,
      emissive: 0x9333ea,
      yOffset: 0.35,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: ghostMesh });
    ghostMesh.visible = !this.isTowerMarowakCalmed() || Boolean(this._marowakAscending);
    this._dynamicSyncCallbacks.push(() => {
      ghostMesh.visible = !this.isTowerMarowakCalmed() || Boolean(this._marowakAscending);
    });
    room.entities.push({
      id: 'tower_marowak',
      kind: 'tower_marowak',
      mesh: ghostMesh,
      x: 0,
      z: -2.4,
      interactRadius: 2.3,
      checkVisible: () => !this.isTowerMarowakCalmed(),
    });

    this._addTrainerById(
      room,
      'tower_rocket',
      { x: 0, z: -3.9, yaw: 0, interactRadius: 2.4 },
      { sightRange: 4.5, encounterMusic: 'meetEvilTrainer', modelUrl: '/models/npcs/rocket_grunt.glb' }
    );

    // Mr. Fuji Joe rescued at the top altar
    const fujiData = this._getStoryNpcData('mr_fuji_joe', {
      name: 'Mr. Fuji Joe',
      role: 'story',
      modelUrl: '/models/npcs/mr_fuji.glb',
      giftKeyItemId: 'poke_flute',
      storyFlag: 'fuji_saved',
    });
    const fujiEnt = this._addNpcEntity(room, {
      id: 'mr_fuji_joe',
      kind: 'story_npc',
      npc: fujiData,
      x: 0,
      z: -5.2,
      yaw: 0,
      label: fujiData.label || 'Rescue Mr. Fuji Joe',
      interactRadius: 2.8,
      collide: true,
      checkVisible: () => !this.state.storyFlags.has('fuji_saved'),
    });
    fujiEnt.storyNpc = fujiData;

    this._addExitOrStairMat(room, 0, 6.6, {
      exitToOverworld: 'pokemon_tower',
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_escape_rope',
      x: 3.2,
      z: 5.2,
      storyFlag: 'tower_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_awakening',
      x: -2.8,
      z: 0.8,
      storyFlag: 'tower_awakening_taken',
      itemId: 'awakening',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_rare_candy',
      x: 2.8,
      z: -1.6,
      storyFlag: 'tower_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_joe_nugget',
      x: -2.6,
      z: -5.6,
      storyFlag: 'tower_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  }

  _buildSilphCo(idx) {
    const room = this._createRoomShell('silph_co', idx, 'SAFFRON · SILPH CO. HQ', 7.0, 9.0, {
      floorTex: createCheckeredFloorTexture('#f1f5f9', '#cbd5e1', 12),
      wallColor: 0xe2e8f0,
      trimColor: 0x0284c7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 7.2, yaw: Math.PI },
    };

    // Corporate royal-blue runner carpet + inlaid "J" floor crest
    this._addRug(room, 0, 2.5, 2.4, 9.2, 0x1d4ed8, 0x93c5fd);
    const silphCrest = createJoeFloorCrestMesh(1.35, 'silph');
    silphCrest.position.set(0, 0.015, 3.2);
    room.group.add(silphCrest);

    // Wing partition walls: West Wing (x < -2.6), Central ([-2.6, 2.6]), East Wing (x > 2.6)
    this._addBoxProp(room, -2.6, 0.2, 0.3, 2.2, 17.6, 0x334155);
    this._addBoxProp(room, 2.6, 0.2, 0.3, 2.2, 17.6, 0x334155);
    // Boardroom horizontal barrier at z = -2.0 with central Card Key Door
    this._addBoxProp(room, -1.9, -2.0, 1.3, 2.2, 0.32, 0x334155);
    this._addBoxProp(room, 1.9, -2.0, 1.3, 2.2, 0.32, 0x334155);

    const isCardDoorOpen = () =>
      Boolean(
        this._silphCardDoorOpen ||
          this.state.storyFlags.has('silph_card_door_open') ||
          this.state.storyFlags.has('silph_saved')
      );
    this._addLaserBarrier(room, 0, -2.0, 2.5, 0.28, 0x6366f1, isCardDoorOpen);
    room.entities.push({
      id: 'silph_card_door',
      kind: 'card_key_door',
      x: 0,
      z: -1.4,
      interactRadius: 2.2,
      checkVisible: () => !isCardDoorOpen(),
    });

    // Teleporter warp pads forming connected wing circuit:
    // Lobby -> West Wing, West Wing -> Lobby, West Wing -> East Wing, East Wing -> West Wing, East Wing -> Central Ante-chamber
    this._addTeleporterPad(room, -1.6, 5.2, { x: -4.8, z: 5.2, yaw: Math.PI }); // Lobby -> West
    this._addTeleporterPad(room, -4.8, 7.2, { x: 1.5, z: 5.2, yaw: Math.PI }, { color: 0x38bdf8 }); // West -> Lobby
    this._addTeleporterPad(room, -4.8, -6.8, { x: 4.8, z: 5.2, yaw: Math.PI }); // West -> East
    this._addTeleporterPad(room, 4.8, 7.2, { x: -4.8, z: -4.8, yaw: Math.PI }, { color: 0x38bdf8 }); // East -> West
    this._addTeleporterPad(room, 4.8, -6.8, { x: 0, z: 0.4, yaw: Math.PI }, { color: 0xfacc15 }); // East -> Central near Card Door

    // Card Key pickup in West Wing
    this._addBoxProp(room, -4.8, -2.2, 1.4, 0.78, 0.85, 0x475569);
    const keyMesh = this._addBoxProp(room, -4.8, -2.2, 0.42, 0.14, 0.28, 0x6366f1, {
      collide: false,
      emissive: 0x4f46e5,
      yOffset: 0.78,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: keyMesh });
    const isCardKeyVisible = () =>
      !this._hasKeyItem('card_key') && !this._silphCardKeyTaken && !this.state.storyFlags.has('silph_saved');
    keyMesh.visible = isCardKeyVisible();
    this._dynamicSyncCallbacks.push(() => {
      keyMesh.visible = isCardKeyVisible();
    });
    room.entities.push({
      id: 'silph_card_key',
      kind: 'card_key_pickup',
      mesh: keyMesh,
      x: -4.8,
      z: -1.8,
      interactRadius: 2.2,
      label: 'Pick up Card Key',
      checkVisible: isCardKeyVisible,
    });

    // Executive boardroom dais
    this._addBoxProp(room, 0, -6.8, 4.2, 0.24, 2.8, 0x1e293b, { collide: false });

    // Team Rocket Grunt Joe (central lobby)
    this._addTrainerById(
      room,
      'silph_rocket',
      { x: 0, z: 2.8, yaw: 0, interactRadius: 2.5 },
      {
        name: 'Team Rocket Grunt Joe',
        title: 'Team Rocket',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/rocket_grunt.glb',
      }
    );

    // Rival in East Wing
    this._addTrainerById(
      room,
      'silph_rival',
      { x: 4.8, z: -0.6, yaw: 0, interactRadius: 2.6 },
      {
        name: '{RIVAL}',
        title: 'Rival',
        sightRange: 0,
        encounterMusic: 'meetRival',
        modelUrl: '/models/npcs/rival.glb',
      }
    );

    // Boss Giovanni Joe in Boardroom
    this._addTrainerById(
      room,
      'silph_giovanni',
      { x: 0, z: -4.6, yaw: 0, interactRadius: 2.6 },
      {
        name: 'Boss Giovanni Joe',
        title: 'Team Rocket Boss',
        sightRange: 0,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/giovanni_joe.glb',
      }
    );

    // Silph Co. President Joe (Master Ball + Lapras)
    const presData = this._getStoryNpcData('silph_president', {
      name: 'Silph President Joe',
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      giftItemId: 'master_joeball',
      giftQty: 1,
      giftSpeciesId: 'frostajoe',
      giftLevel: 15,
      storyFlag: 'silph_saved',
    });
    const presEnt = this._addNpcEntity(room, {
      id: 'silph_president',
      kind: 'story_npc',
      npc: presData,
      x: 0,
      z: -7.2,
      yaw: 0,
      label: presData.label || 'Talk to Silph Co. President Joe',
      interactRadius: 2.8,
    });
    presEnt.storyNpc = presData;

    this._addExitOrStairMat(room, 0, 8.2, {
      exitToOverworld: 'silph_co',
    });

    // Silph Co. Lapras Employee in East Wing
    this._addStoryNpc(room, {
      id: 'silph_lapras_npc',
      name: 'Silph Researcher Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 3.8,
      z: -3.2,
      yaw: -0.3,
      storyFlag: 'silph_lapras_taken',
      giftSpeciesId: 'frostajoe',
      giftLevel: 15,
      label: 'Talk to Silph Researcher (Laprajoe)',
      dialogue: [
        'We kept this gentle Lv.15 LAPRAJOE safe in our Silph Co. lab so Team Rocket wouldn’t steal it!',
        'Please take care of it on your journey, {PLAYER}!',
      ],
      dialogueSuccess: [
        '{PLAYER} received Lv.15 LAPRAJOE from the Silph Co. researcher! It makes a wonderful Surf partner!',
      ],
      dialogueDone: [
        'Take good care of that Laprajoe, {PLAYER}! It loves swimming across Copolla’s sea routes!',
      ],
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'silph_co_hyper_potion',
      x: -3.8,
      z: 2.0,
      storyFlag: 'silph_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_max_repel',
      x: -3.8,
      z: -4.0,
      storyFlag: 'silph_max_repel_taken',
      itemId: 'max_repel',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_rare_candy',
      x: 3.8,
      z: 2.4,
      storyFlag: 'silph_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_ultra_joeball',
      x: -1.5,
      z: -6.6,
      storyFlag: 'silph_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
  }

  _buildPokemonMansion(idx) {
    const room = this._createRoomShell('pokemon_mansion', idx, 'CINNABAR · COPOLLAMON MANSION', 6.2, 7.4, {
      floorTex: createCheckeredFloorTexture('#57534e', '#44403c', 10),
      wallColor: 0x3f3f46,
      trimColor: 0x991b1b,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.4, yaw: Math.PI },
    };

    // Weathered crimson carpet + "Diary of Dr. Joe" journal prop
    this._addRug(room, 0, 0.4, 2.2, 9.2, 0x7f1d1d, 0x78716c);
    const mansionDiary = createDiaryOfDrJoeProp({ withPedestal: true });
    mansionDiary.position.set(2.4, 0, 3.6);
    room.group.add(mansionDiary);
    room.entities.push({
      id: 'mansion_diary_dr_joe',
      kind: 'npc',
      x: 2.4,
      z: 3.6,
      interactRadius: 2.0,
      label: 'Read Diary of Dr. Joe',
      npc: {
        id: 'mansion_diary_dr_joe',
        name: 'Diary of Dr. Joe',
        dialogue: [
          'Diary of Dr. Joe — Feb. 6: We discovered a brand-new Copollamon deep in the jungle.',
          'Feb. 10: We christened it Mewjoe. It already looks suspiciously like Joe.',
        ],
      },
    });

    // Security shutter wall at z = -2.2 with central door controlled by Switch Statues
    this._addBoxProp(room, -3.9, -2.2, 4.6, 1.8, 0.36, 0x44403c);
    this._addBoxProp(room, 3.9, -2.2, 4.6, 1.8, 0.36, 0x44403c);
    this._addLaserBarrier(room, 0, -2.2, 3.2, 0.32, 0xef4444, () => this._mansionSwitchState);
    // Secondary decorative shutter on east side that toggles opposite
    this._addLaserBarrier(room, 4.0, 1.2, 2.4, 0.32, 0xef4444, () => !this._mansionSwitchState);

    // Interactive Mewtwo Statue Switches
    for (const [sid, sx, sz] of [
      ['mansion_switch_1', -3.8, 1.2],
      ['mansion_switch_2', -3.8, -4.8],
    ]) {
      this._addBoxProp(room, sx, sz, 1.0, 1.5, 1.0, 0x78716c);
      const gem = this._addBoxProp(room, sx, sz + 0.52, 0.35, 0.35, 0.08, 0xef4444, {
        collide: false,
        emissive: 0xdc2626,
        yOffset: 0.9,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: gem });
      room.entities.push({
        id: sid,
        kind: 'mansion_switch',
        x: sx,
        z: sz + 0.5,
        interactRadius: 2.2,
        label: 'Press Mewtwojoe Statue Switch',
      });
    }

    // Twin Mewtwo Containment Capsules
    const glassMat = getGlassMat(0x67e8f9, 0x06b6d4, 0.42, {
      transparent: true,
      opacity: 0.65,
    });
    const metalMat = getStdMat(0x334155, 0.65);
    for (const cx of [-2.4, 2.4]) {
      const cz = -4.6;
      this._addDecor(room, getCylGeo(0.8, 0.9, 0.42, 16), metalMat, cx, 0.21, cz);
      const tube = new THREE.Mesh(getCylGeo(0.62, 0.62, 1.8, 16), glassMat);
      tube.position.set(cx, 1.32, cz);
      room.group.add(tube);
      this._addDecor(room, getCylGeo(0.76, 0.8, 0.32, 16), metalMat, cx, 2.38, cz);
      const core = this._addBoxProp(room, cx, cz, 0.4, 0.56, 0.4, 0xa855f7, {
        collide: false,
        emissive: 0x9333ea,
        yOffset: 1.02,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: core });
      room.circles.push({ x: cx, z: cz, radius: 0.9 });
    }

    // Research Pedestal + Mewtwo Diary & Secret Key
    this._addBoxProp(room, 0, -4.8, 1.1, 0.95, 0.95, 0x292524);
    const diaryMesh = this._addBoxProp(room, 0, -4.8, 0.58, 0.14, 0.46, 0xef4444, {
      collide: false,
      emissive: 0xdc2626,
      yOffset: 0.95,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: diaryMesh });

    const journalData = this._getStoryNpcData('mansion_journal', {
      name: 'Copollamon Mansion Diary',
      role: 'story',
      giftKeyItemId: 'secret_key',
      storyFlag: 'has_secret_key',
    });
    room.entities.push({
      id: 'mansion_journal',
      kind: 'story_npc',
      npc: journalData,
      storyNpc: journalData,
      x: 0,
      z: -4.8,
      interactRadius: 2.6,
      label: journalData.label || 'Read Mewtwojoe Diary & Take Secret Key',
    });

    this._addExitOrStairMat(room, 0, 6.6, {
      exitToOverworld: 'pokemon_mansion',
    });

    // Mansion Trainers
    this._addTrainerById(room, 'mansion_burglar_arnie', { x: 3.6, z: 3.4, yaw: -0.5, interactRadius: 2.5 });
    this._addTrainerById(room, 'mansion_scientist_braydon', { x: -1.8, z: -0.4, yaw: 0.25, interactRadius: 2.5 });
    this._addTrainerById(room, 'mansion_burglar_simon', { x: 4.2, z: -3.6, yaw: -0.4, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_escape_rope',
      x: -4.4,
      z: 5.0,
      storyFlag: 'mansion_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_fire_stone',
      x: 4.6,
      z: -0.4,
      storyFlag: 'mansion_fire_stone_taken',
      itemId: 'fire_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_rare_candy',
      x: -4.6,
      z: -0.6,
      storyFlag: 'mansion_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_max_potion',
      x: 0.0,
      z: -6.1,
      storyFlag: 'mansion_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
  }

  // ---------- Remaining Kanto Dungeons & Connectors ----------

  _buildMtMoon(idx) {
    const room = this._createRoomShell('mt_moon', idx, 'MT. MOON CAVERN', 7.4, 7.4, {
      floorTex: createCaveFloorTexture('stone'),
      wallColor: 0x475569,
      trimColor: 0x334155,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: -4.8, z: 4.8, yaw: Math.PI },
      mt_moon: { x: -4.8, z: 4.8, yaw: Math.PI },
      mt_moon_east: { x: 5.2, z: -4.6, yaw: 0 },
    };

    // Winding faceted cave rock outcrops leaving 2.4m+ passages
    const mtStrata = getCavePalette('mt_moon').strata;
    this._addCaveRockOutcrop(room, -1.6, 3.2, 4.4, 1.8, 1.2, mtStrata);
    this._addCaveRockOutcrop(room, 3.4, 1.2, 4.2, 1.8, 1.2, mtStrata);
    this._addCaveRockOutcrop(room, -3.4, -1.6, 4.2, 1.8, 1.2, mtStrata);

    // Ancient Fossil Pedestal
    this._addBoxProp(room, 0.4, -4.8, 1.4, 0.85, 1.0, 0x78716c);
    const createFossilPedestalGroup = (x, z, placeholderColor, itemId) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0.85, z);
      const placeholder = new THREE.Mesh(
        getBoxGeo(0.24, 0.16, 0.24),
        getStdMat(placeholderColor, 0.82, 0.05)
      );
      placeholder.position.y = 0.08;
      placeholder.castShadow = true;
      placeholder.receiveShadow = true;
      grp.add(placeholder);
      room.group.add(grp);

      const url = getItemModelUrl(itemId);
      if (url) {
        instantiateModel(url, { targetHeight: 0.36 })
          .then((inst) => {
            if (!inst) return;
            if (!this.rooms.has(room.id)) {
              inst.dispose?.();
              return;
            }
            if (placeholder.parent === grp) {
              grp.remove(placeholder);
            }
            grp.add(inst.root);
            if (!Array.isArray(room._propInstances)) room._propInstances = [];
            room._propInstances.push(inst);
          })
          .catch(() => {});
      }
      return grp;
    };
    const helixMesh = createFossilPedestalGroup(0.05, -4.8, 0xd6d3d1, 'helix_fossil');
    const domeMesh = createFossilPedestalGroup(0.75, -4.8, 0xa8a29e, 'dome_fossil');
    room.mtMoonHelixMesh = helixMesh;
    room.mtMoonDomeMesh = domeMesh;
    const syncMtMoonFossils = () => {
      const taken = this.state.storyFlags.has('mtmoon_fossil_taken') && !this._mtMoonFossilSceneActive;
      if (helixMesh) helixMesh.visible = !taken;
      if (domeMesh) domeMesh.visible = !taken;
    };
    syncMtMoonFossils();
    this._dynamicSyncCallbacks.push(syncMtMoonFossils);
    const fossilData = this._getStoryNpcData('mtmoon_fossils', {
      name: 'Mt. Moon Fossils',
      kindType: 'fossil_choice',
      storyFlag: 'mtmoon_fossil_taken',
      options: [
        { choice: 'helix', label: 'Helix Fossil (Omanytejoe Lv.15)', speciesId: 'omanytejoe', level: 15 },
        { choice: 'dome', label: 'Dome Fossil (Kabutojoe Lv.15)', speciesId: 'kabutojoe', level: 15 },
      ],
    });
    room.entities.push({
      id: 'mtmoon_fossils',
      kind: 'story_npc',
      npc: fossilData,
      storyNpc: fossilData,
      x: 0.4,
      z: -4.8,
      interactRadius: 2.3,
      label: fossilData.label || 'Inspect Ancient Fossils (Helix / Dome)',
    });

    // Moon Stone orb in NW lunar crater
    const moonOrb = this._addBoxProp(room, -5.4, -4.8, 0.46, 0.46, 0.46, 0x38bdf8, {
      collide: false,
      emissive: 0x0ea5e9,
      yOffset: 0.25,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: moonOrb });
    const moonStoneTaken = () => this.state.storyFlags.has('mtmoon_moon_stone_taken');
    moonOrb.visible = !moonStoneTaken();
    this._dynamicSyncCallbacks.push(() => {
      moonOrb.visible = !moonStoneTaken();
    });
    const moonStoneData = {
      id: 'mtmoon_moon_stone',
      name: 'Moon Stone Deposit',
      storyFlag: 'mtmoon_moon_stone_taken',
      giftItemId: 'moon_stone',
      giftQty: 1,
      dialogue: ['A glowing MOON STONE rested in the Mt. Moon crater! Put it in your Bag!'],
    };
    room.entities.push({
      id: 'mtmoon_moon_stone',
      kind: 'story_npc',
      mesh: moonOrb,
      npc: moonStoneData,
      storyNpc: moonStoneData,
      x: -5.4,
      z: -4.8,
      interactRadius: 2.0,
      label: 'Pick up Moon Stone',
      checkVisible: () => !moonStoneTaken(),
    });

    this._addTrainerById(room, 'mtmoon_rocket', { x: -2.2, z: 0.8, yaw: 0, interactRadius: 2.5 });
    this._addTrainerById(room, 'super_nerd_moon', { x: 0.4, z: -2.4, yaw: 0, interactRadius: 2.5 });

    // West Exit (Route 3) & East Exit (Route 4)
    this._addExitOrStairMat(room, -4.8, 6.5, { exitToOverworld: 'mt_moon' });
    this._addExitOrStairMat(room, 5.2, -6.3, { isStairs: true, stairsUp: true, exitToOverworld: 'mt_moon_east' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_potion',
      x: 4.8,
      z: 5.2,
      storyFlag: 'mtmoon_potion_taken',
      itemId: 'potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_rare_candy',
      x: -5.5,
      z: 0.4,
      storyFlag: 'mtmoon_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_escape_rope',
      x: 5.2,
      z: -1.2,
      storyFlag: 'mtmoon_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_great_joeball',
      x: -2.6,
      z: -5.2,
      storyFlag: 'mtmoon_great_joeball_taken',
      itemId: 'great_joeball',
      qty: 2,
    });
  }

  _buildDiglettsCave(idx) {
    const room = this._createRoomShell('digletts_cave', idx, "DIGLETTJOE'S CAVE", 4.8, 9.0, {
      floorTex: createCaveFloorTexture('earth'),
      wallColor: 0x5c2d0c,
      trimColor: 0x92400e,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: -6.3, yaw: 0 },
      digletts_cave: { x: 0, z: -6.3, yaw: 0 },
      digletts_cave_s: { x: 0, z: 6.3, yaw: Math.PI },
    };

    for (const [rx, rz] of [
      [-2.2, -3.5],
      [2.2, -0.5],
      [-2.2, 2.5],
      [2.2, 4.5],
    ]) {
      this._addCavePillar(room, rx, rz, 0.48, 0.72, 1.48, 0x78350f, { collide: true, radius: 0.72, seed: 31 });
    }

    // North Exit (Route 2) & South Exit (Route 11)
    this._addExitOrStairMat(room, 0, -8.1, { isStairs: true, stairsUp: true, exitToOverworld: 'digletts_cave' });
    this._addExitOrStairMat(room, 0, 8.1, { exitToOverworld: 'digletts_cave_s' });
  }

  _buildUnderground56(idx) {
    const room = this._createRoomShell('underground_5_6', idx, 'UNDERGROUND PATH (R5–R6)', 3.2, 9.0, {
      floorTex: createIndustrialFloorTexture('concrete'),
      wallColor: 0x64748b,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: 0, z: -6.3, yaw: 0 },
      underground_5_6_n: { x: 0, z: -6.3, yaw: 0 },
      underground_5_6_s: { x: 0, z: 6.3, yaw: Math.PI },
    };

    this._addRug(room, 0, 0, 1.6, 13.5, 0x475569, 0xe2e8f0);
    for (const bz of [-4.0, 0, 4.0]) {
      for (const side of [-1, 1]) {
        const lgt = this._addBoxProp(room, side * 3.05, bz, 0.08, 0.25, 1.2, 0xfef08a, {
          collide: false,
          emissive: 0xfacc15,
          yOffset: 2.1,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: lgt });
      }
    }

    this._addExitOrStairMat(room, 0, -8.1, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_5_6_n' });
    this._addExitOrStairMat(room, 0, 8.1, { exitToOverworld: 'underground_5_6_s' });

    this._addInteriorItemOrb(room, {
      id: 'underground_5_6_full_restore',
      x: 1.6,
      z: 0.0,
      storyFlag: 'underground_5_6_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  }

  _buildUnderground78(idx) {
    const room = this._createRoomShell('underground_7_8', idx, 'UNDERGROUND PATH (R7–R8)', 9.0, 3.2, {
      floorTex: createIndustrialFloorTexture('concrete'),
      wallColor: 0x64748b,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: -6.2, z: 0, yaw: Math.PI * 0.5 },
      underground_7_8_w: { x: -6.2, z: 0, yaw: Math.PI * 0.5 },
      underground_7_8_e: { x: 6.2, z: 0, yaw: -Math.PI * 0.5 },
    };

    this._addRug(room, 0, 0, 13.5, 1.6, 0x475569, 0xe2e8f0);
    for (const bx of [-4.0, 0, 4.0]) {
      const lgt = this._addBoxProp(room, bx, -3.05, 1.2, 0.25, 0.08, 0xfef08a, {
        collide: false,
        emissive: 0xfacc15,
        yOffset: 2.1,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: lgt });
    }

    this._addExitOrStairMat(room, -7.8, 0, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_7_8_w' });
    this._addExitOrStairMat(room, 7.8, 0, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_7_8_e' });

    this._addInteriorItemOrb(room, {
      id: 'underground_7_8_joe_nugget',
      x: 0.0,
      z: 1.6,
      storyFlag: 'underground_7_8_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  }

  _buildSSAnne(idx) {
    const room = this._createRoomShell('ss_anne', idx, 'S.S. ANNE · LUXURY LINER', 6.2, 8.4, {
      floorTex: createWoodFloorTexture('#c99660', '#b8824b', '#8c5d30'),
      wallColor: 0xfef9ef,
      trimColor: 0x0284c7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 6.2, yaw: Math.PI },
    };

    this._addRug(room, 0, 0.2, 2.6, 11.4, 0xb91c1c, 0xfacc15);
    // Captain's Cabin partition walls leaving 2.8m doorway
    this._addBoxProp(room, -3.8, -3.6, 4.8, 2.0, 0.35, 0x78350f);
    this._addBoxProp(room, 3.8, -3.6, 4.8, 2.0, 0.35, 0x78350f);
    // Captain's desk & brass nautical rail props
    this._addBoxProp(room, 0, -5.4, 2.4, 0.85, 0.8, 0x78350f);
    for (const sx of [-4.4, 4.4]) {
      this._addDiningSet(room, sx, 2.4, { hasRunner: true, tableW: 1.4, chairOffset: 1.0 });
    }

    this._addTrainerById(room, 'rival_ss_anne', { x: 0, z: 0.6, yaw: 0, sightRange: 4.5, interactRadius: 2.6 });

    const capData = this._getStoryNpcData('ss_anne_captain', {
      name: 'S.S. Anne Captain Joe',
      role: 'story',
      modelUrl: '/models/npcs/captain_joe.glb',
      giftKeyItemId: 'hm01_cut',
      storyFlag: 'got_hm01_cut',
    });
    const capEnt = this._addNpcEntity(room, {
      id: 'ss_anne_captain',
      kind: 'story_npc',
      npc: capData,
      x: 0,
      z: -6.4,
      yaw: 0,
      label: capData.label || 'Help Seasick Captain (HM01 Cut)',
      interactRadius: 2.8,
    });
    capEnt.storyNpc = capData;

    this._addExitOrStairMat(room, 0, 7.5, { exitToOverworld: 'ss_anne' });

    // S.S. Anne Deck & Cabin Trainers
    this._addTrainerById(room, 'ss_anne_sailor_huey', { x: -2.6, z: 4.6, yaw: Math.PI * 0.25, interactRadius: 2.5 });
    this._addTrainerById(room, 'ss_anne_gentleman_thomas', { x: 2.6, z: -1.2, yaw: -Math.PI * 0.35, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_ether',
      x: 4.6,
      z: 5.8,
      storyFlag: 'ss_anne_ether_taken',
      itemId: 'ether',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_rare_candy',
      x: -4.6,
      z: -1.4,
      storyFlag: 'ss_anne_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_max_potion',
      x: 4.5,
      z: -5.8,
      storyFlag: 'ss_anne_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
  }

  _buildRocketHideout(idx) {
    const room = this._createRoomShell('rocket_hideout', idx, 'CELADON · ROCKET HIDEOUT', 6.4, 8.4, {
      floorTex: createIndustrialFloorTexture('hideout'),
      wallColor: 0x1e293b,
      trimColor: 0xef4444,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 4.8, z: 5.4, yaw: Math.PI },
    };

    // Hideout storage partitions + spin-tile warehouse floor + "R-J" floor decals & Wanted Posters
    const rjLobby = createJoeFloorCrestMesh(1.15, 'rocket_rj');
    rjLobby.position.set(0, 0.015, 5.4);
    room.group.add(rjLobby);
    const rjBoss = createJoeFloorCrestMesh(1.3, 'rocket_rj');
    rjBoss.position.set(0, 0.015, -5.6);
    room.group.add(rjBoss);
    for (const px of [-2.8, 2.8]) {
      const rp = createFramedJoePortrait('wanted_giovanni', { scale: 0.96 });
      rp.position.set(px, 1.55, -8.32);
      room.group.add(rp);
    }
    this._addBoxProp(room, 0, 3.6, 5.2, 1.6, 0.45, 0x475569);
    this._addBoxProp(room, -1.8, -0.4, 2.2, 1.6, 1.2, 0x334155);
    this._addBoxProp(room, 0, -4.0, 4.4, 0.2, 2.2, 0x7f1d1d, { collide: false });

    // Spin tile path: East lobby (2.4, 5.4) West -> (-4.4, 5.4) -> (-4.4, 4.0) North -> (-4.4, -2.5) -> (-3.0, -2.5) East -> (2.4, -2.5)
    this._addSpinTile(room, 2.4, 5.4, -1, 0, -4.4, 5.4, { color: 0xef4444 });
    this._addStopTile(room, -4.4, 5.4);
    this._addSpinTile(room, -4.4, 4.0, 0, -1, -4.4, -2.5, { color: 0xef4444 });
    this._addStopTile(room, -4.4, -2.5);
    this._addSpinTile(room, -3.0, -2.5, 1, 0, 2.4, -2.5, { color: 0xef4444 });
    this._addStopTile(room, 2.4, -2.5);
    // Quick return spin tile from command hall back to stairs
    this._addSpinTile(room, 4.8, -4.2, 0, 1, 4.8, 5.4, { color: 0xfacc15 });
    this._addStopTile(room, 4.8, 5.4);

    this._addTrainerById(room, 'hideout_grunt_1', { x: -4.4, z: 0.6, yaw: 0, interactRadius: 2.4 });
    this._addTrainerById(room, 'hideout_grunt_2', { x: 2.4, z: -0.5, yaw: 0, interactRadius: 2.4 });
    this._addTrainerById(room, 'hideout_giovanni', { x: 0, z: -6.2, yaw: 0, interactRadius: 2.8 });

    // Stairs Up back to Celadon Joe-Corner
    this._addExitOrStairMat(room, 4.8, 7.2, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'joe_corner',
      spawnKey: 'from_hideout',
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_escape_rope',
      x: 0.0,
      z: 5.8,
      storyFlag: 'hideout_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_hyper_potion',
      x: -4.8,
      z: 2.2,
      storyFlag: 'hideout_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_rare_candy',
      x: 4.6,
      z: 1.4,
      storyFlag: 'hideout_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_moon_stone',
      x: -4.8,
      z: -5.6,
      storyFlag: 'hideout_moon_stone_taken',
      itemId: 'moon_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_joe_nugget',
      x: 4.8,
      z: -6.4,
      storyFlag: 'hideout_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  }

  _buildRockTunnel(idx) {
    const room = this._createRoomShell('rock_tunnel', idx, 'ROUTE 10 · ROCK TUNNEL', 7.4, 8.4, {
      floorTex: createCaveFloorTexture('dark_stone'),
      wallColor: 0x334155,
      trimColor: 0x475569,
      isDungeon: true,
      isDarkCave: true,
    });
    room.spawns = {
      default: { x: -4.8, z: -5.6, yaw: 0 },
      rock_tunnel_n: { x: -4.8, z: -5.6, yaw: 0 },
      rock_tunnel_s: { x: 4.8, z: 5.6, yaw: Math.PI },
    };

    // Winding faceted mountain rock outcrops
    const rtStrata = getCavePalette('rock_tunnel').strata;
    this._addCaveRockOutcrop(room, -1.5, -3.5, 4.8, 1.9, 1.1, rtStrata);
    this._addCaveRockOutcrop(room, 2.2, 0.2, 4.8, 1.9, 1.1, rtStrata);
    this._addCaveRockOutcrop(room, -2.2, 3.8, 4.8, 1.9, 1.1, rtStrata);

    this._addExitOrStairMat(room, -4.8, -7.4, { isStairs: true, stairsUp: true, exitToOverworld: 'rock_tunnel_n' });
    this._addExitOrStairMat(room, 4.8, 7.4, { exitToOverworld: 'rock_tunnel_s' });

    // Rock Tunnel Trainers
    this._addTrainerById(room, 'rock_tunnel_hiker_allen', { x: 2.4, z: -5.2, yaw: -0.4, interactRadius: 2.5 });
    this._addTrainerById(room, 'rock_tunnel_super_nerd_ashton', { x: -4.2, z: 0.2, yaw: 0.4, interactRadius: 2.5 });
    this._addTrainerById(room, 'rock_tunnel_jr_martha', { x: 2.2, z: 2.4, yaw: 0, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_escape_rope',
      x: 5.4,
      z: -6.0,
      storyFlag: 'rock_tunnel_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_revive',
      x: -5.6,
      z: -1.8,
      storyFlag: 'rock_tunnel_revive_taken',
      itemId: 'revive',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_hyper_potion',
      x: -5.4,
      z: 6.2,
      storyFlag: 'rock_tunnel_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
  }

  _buildPowerPlant(idx) {
    const room = this._createRoomShell('power_plant', idx, 'COPOLLA POWER PLANT', 6.8, 7.6, {
      floorTex: createIndustrialFloorTexture('plant'),
      wallColor: 0x334155,
      trimColor: 0xfacc15,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.6, yaw: Math.PI },
    };

    // Industrial turbine generators
    for (const pz of [2.5, -1.5]) {
      for (const side of [-1, 1]) {
        const px = side * 4.0;
        this._addBoxProp(room, px, pz, 1.6, 1.7, 1.6, 0x475569);
        const coil = this._addBoxProp(room, px, pz, 1.1, 0.35, 1.1, 0xfacc15, {
          collide: false,
          emissive: 0xeab308,
          yOffset: 1.7,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: coil });
      }
    }

    this._populateRoomStatics(room); // Spawns static_zapdos Lv.50
    this._addExitOrStairMat(room, 0, 6.8, { exitToOverworld: 'power_plant' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'power_plant_thunder_stone',
      x: -5.2,
      z: 5.2,
      storyFlag: 'power_plant_thunder_stone_taken',
      itemId: 'thunder_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_rare_candy',
      x: 5.2,
      z: 5.2,
      storyFlag: 'power_plant_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_ultra_joeball',
      x: -4.8,
      z: -5.0,
      storyFlag: 'power_plant_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_full_restore',
      x: 4.8,
      z: -5.0,
      storyFlag: 'power_plant_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  }

  _buildSafariSecretHouse(idx) {
    const room = this._createRoomShell('safari_secret_house', idx, 'SAFARI ZONE · SECRET HOUSE', 5.4, 5.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfefce8,
      trimColor: 0x65a30d,
    });
    room.spawns = {
      default: { x: 0, z: 3.4, yaw: Math.PI },
    };

    this._addRug(room, 0, 0, 3.2, 3.2, 0x4d7c0f, 0xfef08a);
    this._addBookshelf(room, -3.6, -4.4, 1.8);
    this._addPottedPlant(room, 4.0, -4.0);

    // Lost Gold Teeth pickup on lodge side table
    this._addBoxProp(room, -3.4, -1.0, 1.1, 0.72, 0.85, 0x78350f);
    const teethMesh = this._addBoxProp(room, -3.4, -1.0, 0.38, 0.16, 0.28, 0xfacc15, {
      collide: false,
      emissive: 0xeab308,
      yOffset: 0.72,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: teethMesh });
    const hasTeeth = () => this.state.storyFlags.has('got_gold_teeth') || this._hasKeyItem('gold_teeth');
    teethMesh.visible = !hasTeeth();
    this._dynamicSyncCallbacks.push(() => {
      teethMesh.visible = !hasTeeth();
    });
    const teethData = {
      id: 'safari_gold_teeth',
      name: 'Lost Gold Teeth',
      storyFlag: 'got_gold_teeth',
      giftKeyItemId: 'gold_teeth',
      dialogue: [
        'You found the Safari Warden’s GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!',
      ],
    };
    room.entities.push({
      id: 'safari_gold_teeth',
      kind: 'story_npc',
      mesh: teethMesh,
      npc: teethData,
      storyNpc: teethData,
      x: -3.4,
      z: -1.0,
      interactRadius: 2.1,
      label: 'Pick up Gold Teeth',
      checkVisible: () => !hasTeeth(),
    });

    const attData = this._getStoryNpcData('safari_secret_house_attendant', {
      name: 'Secret House Attendant',
      role: 'story',
      modelUrl: '/models/npcs/safari_warden.glb',
      giftKeyItemId: 'hm03_surf',
      storyFlag: 'got_hm03_surf',
    });
    const attEnt = this._addNpcEntity(room, {
      id: 'safari_secret_house_attendant',
      kind: 'story_npc',
      npc: attData,
      x: 0,
      z: -3.5,
      yaw: 0,
      label: attData.label || 'Claim Safari Secret Prize (HM03 Surf)',
      interactRadius: 2.6,
    });
    attEnt.storyNpc = attData;

    this._addExitOrStairMat(room, 0, 4.74, { exitToOverworld: 'safari_secret_house' });
  }

  _buildSeafoamIslands(idx) {
    const room = this._createRoomShell('seafoam_islands', idx, 'SEAFOAM ISLANDS CAVERN', 7.2, 8.0, {
      floorTex: createCaveFloorTexture('ice'),
      wallColor: 0x475569,
      trimColor: 0x94a3b8,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 4.5, z: 5.8, yaw: Math.PI },
      seafoam_islands: { x: 4.5, z: 5.8, yaw: Math.PI },
      seafoam_islands_w: { x: -4.5, z: 5.8, yaw: Math.PI },
    };

    // Frozen faceted glacial pillars & ice rock outcrops leaving 3.2m central bridge gated by twin Strength boulders
    const iceStrata = [0x475569, 0x94a3b8, 0xe0f2fe];
    this._addCaveRockOutcrop(room, -4.4, -1.5, 5.6, 1.8, 0.9, iceStrata);
    this._addCaveRockOutcrop(room, 4.4, -1.5, 5.6, 1.8, 0.9, iceStrata);
    for (const [ix, iz] of [
      [-4.6, 3.0],
      [4.6, 3.0],
      [-4.6, -5.0],
      [4.6, -5.0],
    ]) {
      this._addCavePillar(room, ix, iz, 0.48, 0.8, 1.85, 0x7dd3fc, {
        collide: true,
        radius: 0.8,
        emissive: 0x0284c7,
        seed: 57,
      });
    }

    // Pushable Strength boulders: pushing either sinks it into the ice chasm (-0.35m) clearing the path to Articuno!
    this._addStrengthBoulder(room, 'seafoam_boulder_1', -0.85, -1.5, -0.85, -3.1, -0.45);
    this._addStrengthBoulder(room, 'seafoam_boulder_2', 0.85, -1.5, 0.85, -3.1, -0.45);

    this._populateRoomStatics(room); // Spawns static_articuno Lv.50
    // East Exit (Route 20 East) & West Exit (Route 20 West)
    this._addExitOrStairMat(room, 4.8, 7.2, { exitToOverworld: 'seafoam_islands' });
    this._addExitOrStairMat(room, -4.8, 7.2, { exitToOverworld: 'seafoam_islands_w' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'seafoam_water_stone',
      x: -5.4,
      z: 0.8,
      storyFlag: 'seafoam_water_stone_taken',
      itemId: 'water_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'seafoam_ultra_joeball',
      x: 5.4,
      z: 0.8,
      storyFlag: 'seafoam_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
    this._addInteriorItemOrb(room, {
      id: 'seafoam_full_restore',
      x: 2.8,
      z: -5.8,
      storyFlag: 'seafoam_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  }

  _buildVictoryRoad(idx) {
    const room = this._createRoomShell('victory_road', idx, 'ROUTE 23 · VICTORY ROAD', 7.4, 8.8, {
      floorTex: createCaveFloorTexture('victory'),
      wallColor: 0x475569,
      trimColor: 0xd97706,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: -4.8, z: 6.0, yaw: Math.PI },
      victory_road_s: { x: -4.8, z: 6.0, yaw: Math.PI },
      victory_road_n: { x: 4.8, z: -6.0, yaw: 0 },
    };

    // Faceted cavern rock outcrops
    const vrStrata = getCavePalette('victory_road').strata;
    this._addCaveRockOutcrop(room, 2.0, 3.6, 5.4, 1.8, 1.0, vrStrata);
    this._addCaveRockOutcrop(room, -4.4, -0.8, 5.6, 1.8, 1.0, vrStrata);

    // North Gate barrier at z = -4.2 opened by pushing boulder onto floor pressure switch
    this._addCaveRockOutcrop(room, 1.2, -4.2, 3.8, 1.8, 0.4, vrStrata);
    const isNorthGateOpen = () =>
      Boolean(
        this.state.pushedBoulders.has('victory_boulder_1') ||
          this.state.storyFlags.has('pushed_victory_boulder_1') ||
          this.state.storyFlags.has('victory_road_gate_open')
      );
    this._addLaserBarrier(room, 5.2, -4.2, 4.2, 0.35, 0xf59e0b, isNorthGateOpen);

    // Glowing Floor Pressure Switch at (0, 1.2)
    const switchPad = this._addBoxProp(room, 0, 1.2, 1.2, 0.05, 1.2, 0xfacc15, {
      collide: false,
      emissive: 0xd97706,
      yOffset: 0.01,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: switchPad });
    this._addStrengthBoulder(room, 'victory_boulder_1', -1.8, 1.2, 0, 1.2, 0);

    this._populateRoomStatics(room); // Spawns static_moltres Lv.50 at (0, -6)

    // South Exit (Route 23) & North Exit (Indigo Plateau approach)
    this._addExitOrStairMat(room, -4.8, 7.8, { exitToOverworld: 'victory_road_s' });
    this._addExitOrStairMat(room, 4.8, -7.8, { isStairs: true, stairsUp: true, exitToOverworld: 'victory_road_n' });

    // Victory Road Trainers
    this._addTrainerById(room, 'victory_cooltrainer_naomi', { x: -2.2, z: 4.4, yaw: 0.3, interactRadius: 2.5 });
    this._addTrainerById(room, 'victory_blackbelt_daisuke', { x: 4.6, z: 0.8, yaw: -0.35, interactRadius: 2.5 });
    this._addTrainerById(room, 'victory_cooltrainer_rolando', { x: -3.8, z: -3.2, yaw: 0.4, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'victory_road_rare_candy',
      x: 5.4,
      z: 5.8,
      storyFlag: 'victory_road_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'victory_road_full_restore',
      x: -5.6,
      z: 1.8,
      storyFlag: 'victory_road_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'victory_road_tm05_hyper_beam',
      x: -5.4,
      z: -6.4,
      storyFlag: 'victory_road_tm05_taken',
      itemId: 'tm05_hyper_beam',
      qty: 1,
    });
  }

  _buildCeruleanCave(idx) {
    const room = this._createRoomShell('cerulean_cave', idx, 'CERULEAN CAVE · UNKNOWN DUNGEON', 7.4, 8.4, {
      floorTex: createCaveFloorTexture('crystal'),
      wallColor: 0x3b0764,
      trimColor: 0x6d28d9,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 6.4, yaw: Math.PI },
    };

    // Crystal bridge & glowing faceted violet crystal spires
    this._addRug(room, 0, 0.2, 2.8, 11.5, 0x4338ca, 0xc084fc);
    for (const [cx, cz] of [
      [-4.6, 2.8],
      [4.6, 2.8],
      [-4.6, -2.6],
      [4.6, -2.6],
    ]) {
      this._addCavePillar(room, cx, cz, 0.24, 0.72, 2.15, 0xa855f7, {
        collide: true,
        radius: 0.75,
        emissive: 0x7c3aed,
        seed: 71,
      });
    }

    this._populateRoomStatics(room); // Spawns static_mewtwo Lv.70 (legendary)
    this._addExitOrStairMat(room, 0, 7.6, { exitToOverworld: 'cerulean_cave' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_max_potion',
      x: -5.4,
      z: 5.8,
      storyFlag: 'cerulean_cave_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_ultra_joeball',
      x: 5.4,
      z: 5.8,
      storyFlag: 'cerulean_cave_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 3,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_rare_candy',
      x: -5.4,
      z: 0.0,
      storyFlag: 'cerulean_cave_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_full_restore',
      x: 5.4,
      z: -5.6,
      storyFlag: 'cerulean_cave_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  }

  // ---------- All 13 Town Service Interiors ----------

  _buildPewterMuseum(idx) {
    const room = this._createRoomShell('pewter_museum', idx, 'PEWTER MUSEUM OF SCIENCE', 5.6, 5.2, {
      floorTex: createCheckeredFloorTexture('#f5f5f4', '#e7e5e4', 10),
      wallColor: 0xfafaf9,
      trimColor: 0x78716c,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    // Museum gallery runner rug
    this._addRug(room, 0, 0.2, 2.4, 5.4, 0x991b1b, 0xfef3c7);

    // Exhibit cases: Ancient Joe-ssil (west) & Space Shuttle Joe-lumbia (east) (preserve exact 1.5 x 2.2 collision boxes)
    for (const sx of [-3.4, 3.4]) {
      const isShuttle = sx > 0;
      room.boxes.push({ x: sx, z: -0.4, hw: 1.5 * 0.5, hd: 2.2 * 0.5 });
      this._addDecor(room, getBoxGeo(1.54, 0.14, 2.24), getStdMat(0x57534e, 0.8), sx, 0.07, -0.4);
      this._addDecor(room, getBoxGeo(1.46, 0.72, 2.16), getStdMat(0x78716c, 0.76), sx, 0.5, -0.4);
      this._addDecor(room, getBoxGeo(1.56, 0.09, 2.26), getStdMat(0xa8a29e, 0.68), sx, 0.905, -0.4);
      const model = isShuttle ? createJoeLumbiaShuttleDisplay() : createAncientJoessilDisplay();
      model.position.set(sx, 0.95, -0.4);
      room.group.add(model);
      this._addDecor(
        room,
        getBoxGeo(1.22, 0.66, 1.82),
        getGlassMat(0xbae6fd, 0x38bdf8, 0.16, { transparent: true, opacity: 0.42 }),
        sx,
        1.28,
        -0.4,
        { castShadow: false }
      );
      const title = isShuttle ? 'SPACE SHUTTLE JOE-LUMBIA' : 'ANCIENT JOE-SSIL';
      const lines = isShuttle
        ? [
            'Space Shuttle Joe-lumbia launched the first Joeball into orbit!',
            "Astronauts confirmed Kanto's 151 creatures share Joe's silhouette from space.",
          ]
        : [
            'Ancient Joe-ssil: Unearthed deep within Mt. Moon.',
            "Researchers believe Kanto's 151 creatures evolved Joe's face over 100 million years!",
          ];
      const plaqueTex = createJoePlaqueTexture(
        title,
        isShuttle ? 'AEROSPACE EXHIBIT' : 'PREHISTORIC EXHIBIT',
        lines
      );
      const plaque = new THREE.Mesh(
        getBoxGeo(0.84, 0.4, 0.04),
        getStdMat(0xffffff, { map: plaqueTex, emissive: 0x332200, emissiveMap: plaqueTex, emissiveIntensity: 0.25, flatShading: false })
      );
      plaque.position.set(sx, 0.62, 0.72);
      plaque.rotation.x = -0.22;
      room.group.add(plaque);
      room.entities.push({
        id: isShuttle ? 'museum_joelumbia_plaque' : 'museum_joessil_plaque',
        kind: 'npc',
        x: sx,
        z: 1.0,
        interactRadius: 2.1,
        label: `Read Plaque: ${title}`,
        npc: { id: isShuttle ? 'museum_joelumbia_plaque' : 'museum_joessil_plaque', name: title, dialogue: lines },
      });
    }
    // Curator reception desk (preserve exact 1.6 x 0.9 box)
    room.boxes.push({ x: 0, z: -4.2, hw: 1.6 * 0.5, hd: 0.9 * 0.5 });
    this._addDecor(room, getBoxGeo(1.6, 0.82, 0.9), getStdMat(0x475569, 0.74), 0, 0.41, -4.2);
    this._addDecor(room, getBoxGeo(1.68, 0.08, 0.98), getStdMat(0xe2e8f0, 0.55), 0, 0.86, -4.2);

    const sciData = this._getStoryNpcData('pewter_museum_scientist', {
      name: 'Pewter Museum Scientist',
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      giftKeyItemId: 'old_amber',
      storyFlag: 'got_old_amber',
    });
    const sciEnt = this._addNpcEntity(room, {
      id: 'pewter_museum_scientist',
      kind: 'story_npc',
      npc: sciData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: sciData.label || 'Receive Old Amber from Scientist',
      interactRadius: 2.6,
    });
    sciEnt.storyNpc = sciData;

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'pewter_museum' });

    // Museum Visitors
    this._addStoryNpc(room, {
      id: 'pewter_museum_visitor_1',
      name: 'Bug Catcher Leo Joe',
      modelUrl: '/models/npcs/bug_catcher.glb',
      x: -2.2,
      z: 2.0,
      yaw: 0.45,
      dialogue: [
        'Whoa! That ancient Kabutopsjoe fossil is huge! Someday scientists might even revive Copollamons from Old Amber!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'pewter_museum_visitor_2',
      name: 'Lass Clara Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: 2.2,
      z: 2.0,
      yaw: -0.45,
      dialogue: [
        'Did you see the Space Shuttle display and Moon Stone exhibit? They say Moon Stones fell right onto Mt. Moon!',
      ],
    });
  }

  _buildBikeShop(idx) {
    const room = this._createRoomShell('bike_shop', idx, 'CERULEAN · MIRACLE CYCLE', 5.0, 4.6, {
      floorTex: createCheckeredFloorTexture('#fef2f2', '#fee2e2', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xef4444,
    });
    room.spawns = { default: { x: 0, z: 2.8, yaw: Math.PI } };

    // Showroom floor mat
    this._addRug(room, 0, 0.5, 2.4, 3.4, 0xdc2626, 0xf8fafc);

    // Display bicycles (preserve exact 1.2 x 0.55 collision boxes)
    const wheelMat = getStdMat(0x1e293b, 0.75);
    const chromeMat = getStdMat(0xcbd5e1, 0.3, 0.75);
    const standMat = getStdMat(0x475569, 0.72);
    for (const [bx, bz, col] of [
      [-3.4, -0.6, 0xef4444],
      [-3.4, 1.6, 0x3b82f6],
      [3.4, -0.6, 0x22c55e],
      [3.4, 1.6, 0xfacc15],
    ]) {
      room.boxes.push({ x: bx, z: bz, hw: 1.2 * 0.5, hd: 0.55 * 0.5 });
      const frameMat = getStdMat(col, 0.45, 0.25);
      // Display plinth
      this._addDecor(room, getBoxGeo(1.2, 0.08, 0.55), standMat, bx, 0.04, bz, { castShadow: false });
      // Front & rear wheels
      for (const wx of [-0.38, 0.38]) {
        this._addDecor(room, getCylGeo(0.24, 0.24, 0.06, 12), wheelMat, bx + wx, 0.32, bz, {
          rotX: Math.PI * 0.5,
        });
        this._addDecor(room, getCylGeo(0.14, 0.14, 0.07, 10), chromeMat, bx + wx, 0.32, bz, {
          rotX: Math.PI * 0.5,
          castShadow: false,
        });
      }
      // Diamond bike frame, saddle & handlebars
      this._addDecor(room, getBoxGeo(0.68, 0.07, 0.07), frameMat, bx, 0.54, bz);
      this._addDecor(room, getCylGeo(0.035, 0.035, 0.46, 8), frameMat, bx - 0.16, 0.46, bz, { rotZ: 0.25 });
      this._addDecor(room, getCylGeo(0.035, 0.035, 0.52, 8), frameMat, bx + 0.28, 0.52, bz, { rotZ: -0.22 });
      this._addDecor(room, getBoxGeo(0.18, 0.06, 0.12), wheelMat, bx - 0.22, 0.69, bz);
      this._addDecor(room, getBoxGeo(0.06, 0.05, 0.42), chromeMat, bx + 0.22, 0.78, bz);
    }

    // Bike Shop counter (preserve exact 2.8 x 0.8 box)
    room.boxes.push({ x: 0, z: -2.1, hw: 2.8 * 0.5, hd: 0.8 * 0.5 });
    this._addDecor(room, getBoxGeo(2.8, 0.84, 0.8), getStdMat(0xdc2626, 0.66), 0, 0.42, -2.1);
    this._addDecor(room, getBoxGeo(2.9, 0.08, 0.9), getStdMat(0xf8fafc, 0.48), 0, 0.88, -2.1);
    this._addDecor(room, getBoxGeo(0.42, 0.18, 0.3), getStdMat(0x334155, 0.55), 0.75, 1.01, -2.1);

    const ownerData = this._getStoryNpcData('bike_shop_owner', {
      name: 'Bike Shop Owner Joe',
      role: 'story',
      modelUrl: '/models/npcs/mart_clerk.glb',
      requiresKeyItemId: 'bike_voucher',
      giftKeyItemId: 'bicycle',
      storyFlag: 'got_bicycle',
    });
    const ownerEnt = this._addNpcEntity(room, {
      id: 'bike_shop_owner',
      kind: 'story_npc',
      npc: ownerData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: ownerData.label || 'Redeem Bike Voucher for Bicycle',
      interactRadius: 2.8,
    });
    ownerEnt.storyNpc = ownerData;

    this._addExitOrStairMat(room, 0, 3.94, { exitToOverworld: 'bike_shop' });
  }

  _buildVermilionFanClub(idx) {
    const room = this._createRoomShell('vermilion_fan_club', idx, 'VERMILION · COPOLLAMON FAN CLUB', 5.2, 4.8, {
      floorTex: createWoodFloorTexture('#d8b48a', '#c8a074', '#8f6036'),
      wallColor: 0xfefce8,
      trimColor: 0xeab308,
    });
    room.spawns = { default: { x: 0, z: 3.0, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.4, 3.2, 0xca8a04, 0xfef9c3);
    this._addDiningSet(room, -2.6, 0.4, { hasRunner: true, tableW: 1.4, chairOffset: 1.0 });
    this._addBookshelf(room, 3.2, -4.0, 1.8);
    this._addPottedPlant(room, -3.8, -3.8);

    const chairData = this._getStoryNpcData('vermilion_fan_club_chairman', {
      name: 'Fan Club Chairman Joe',
      role: 'story',
      modelUrl: '/models/npcs/mr_fuji.glb',
      giftKeyItemId: 'bike_voucher',
      storyFlag: 'got_bike_voucher',
    });
    const chairEnt = this._addNpcEntity(room, {
      id: 'vermilion_fan_club_chairman',
      kind: 'story_npc',
      npc: chairData,
      x: 0,
      z: -3.0,
      yaw: 0,
      label: chairData.label || 'Listen to Chairman Joe (Bike Voucher)',
      interactRadius: 2.6,
    });
    chairEnt.storyNpc = chairData;

    this._addExitOrStairMat(room, 0, 4.14, { exitToOverworld: 'vermilion_fan_club' });

    // Fan Club Members
    this._addStoryNpc(room, {
      id: 'vermilion_fan_member_1',
      name: 'Fan Club Member Daisy Joe',
      modelUrl: '/models/npcs/daisy_joe.glb',
      x: 2.8,
      z: 0.4,
      yaw: -Math.PI * 0.4,
      dialogue: [
        'I adore my Clefairyjoe’s calm Joe smile! Even when Chairman Joe goes on for hours about Rapidashjoe, we love listening!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'vermilion_fan_member_2',
      name: 'Super Nerd Oliver Joe',
      modelUrl: '/models/npcs/super_nerd.glb',
      x: -2.6,
      z: -2.2,
      yaw: 0.5,
      dialogue: [
        'Chairman Joe gives out a free Bike Voucher to anyone patient enough to hear his favorite Copollamon story!',
      ],
    });
  }

  _buildFightingDojo(idx) {
    const room = this._createRoomShell('fighting_dojo', idx, 'SAFFRON · FIGHTING DOJO', 5.6, 6.0, {
      floorTex: createWoodFloorTexture('#e7c288', '#d4ad72', '#a1753b'),
      wallColor: 0xfef3c7,
      trimColor: 0x991b1b,
    });
    room.spawns = { default: { x: 0, z: 4.2, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 3.0, 6.8, 0xb91c1c, 0xfde68a);
    this._addBoxProp(room, 0, -4.3, 4.4, 0.2, 2.0, 0x78350f, { collide: false });
    // Framed North Wall Dojo Honor Banner
    this._addDecor(room, getBoxGeo(2.2, 1.05, 0.06), getStdMat(0x78350f, 0.72), 0, 1.85, -5.94, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.9, 0.8, 0.04), getStdMat(0xfef3c7, 0.84), 0, 1.85, -5.91, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.24, 0.58, 0.04), getStdMat(0x991b1b, 0.75), 0, 1.85, -5.89, { castShadow: false });

    this._addTrainerById(room, 'karate_master', { x: 0, z: -1.2, yaw: 0, interactRadius: 2.6 });
    this._addTrainerById(room, 'dojo_blackbelt_1', { x: -2.6, z: 1.4, yaw: 0.4, interactRadius: 2.5 });
    this._addStoryNpc(room, {
      id: 'dojo_disciple_npc',
      name: 'Karate Disciple Kenji Joe',
      modelUrl: '/models/npcs/blackbelt_joe.glb',
      x: 2.6,
      z: 1.4,
      yaw: -0.4,
      dialogue: [
        'This Saffron Fighting Dojo used to be the city’s official Gym until Sabrina Joe’s Psychic Copollamons defeated us!',
        'Beat Master Koichi Joe on the dais and he’ll let you choose either Hitmonleejoe or Hitmonchanjoe!',
      ],
    });

    // Hitmonleejoe & Hitmonchanjoe disciple pedestals
    const disciples = [
      { id: 'dojo_hitmonlee', speciesId: 'hitmonleejoe', speciesLabel: 'Hitmonleejoe', x: -1.6, color: 0xd97706 },
      { id: 'dojo_hitmonchan', speciesId: 'hitmonchanjoe', speciesLabel: 'Hitmonchanjoe', x: 1.6, color: 0xef4444 },
    ];
    for (const d of disciples) {
      this._addBoxProp(room, d.x, -4.2, 0.9, 0.78, 0.9, 0x57534e);
      const taken = () => this.state.storyFlags.has('dojo_disciple_taken');
      const pedestalEnt = {
        id: d.id,
        kind: 'dojo_pedestal',
        speciesId: d.speciesId,
        speciesLabel: d.speciesLabel,
        inst: null,
        x: d.x,
        z: -4.2,
        interactRadius: 2.1,
        storyNpc: {
          id: d.id,
          name: `${d.speciesLabel} Pedestal`,
          storyFlag: 'dojo_disciple_taken',
          giftSpeciesId: d.speciesId,
          giftLevel: 30,
          dialogue: [
            `{PLAYER} chose Lv.30 ${d.speciesLabel} as your Fighting Dojo disciple!`,
          ],
        },
      };
      room.entities.push(pedestalEnt);
      this._dynamicSyncCallbacks.push(() => {
        if (pedestalEnt.inst?.root) pedestalEnt.inst.root.visible = !taken();
      });

      const pBall = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: d.color,
      }).then((ball) => {
        pedestalEnt.inst = ball;
        ball.root.position.set(d.x, 0.8, -4.2);
        ball.root.visible = !taken();
        room.group.add(ball.root);
      });
      room._pendingModels?.push(pBall);
    }

    this._addExitOrStairMat(room, 0, 5.34, { exitToOverworld: 'fighting_dojo' });
  }

  _buildCeladonDept(idx) {
    const room = this._createRoomShell('celadon_dept', idx, 'CELADON DEPT. STORE & ROOFTOP', 6.0, 5.6, {
      floorTex: createCheckeredFloorTexture('#eff6ff', '#dbeafe', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x0ea5e9,
    });
    room.spawns = { default: { x: 0, z: 3.8, yaw: Math.PI } };

    // Aisle runner rug
    this._addRug(room, 0, 1.2, 2.4, 4.6, 0x0284c7, 0xe0f2fe);

    // Shop counter & Clerk Joe (preserve exact 2.4 x 0.85 box)
    room.boxes.push({ x: -3.2, z: -1.8, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(2.4, 0.9, 0.85), getStdMat(0x2563eb, 0.66), -3.2, 0.45, -1.8);
    this._addDecor(room, getBoxGeo(2.5, 0.08, 0.92), getStdMat(0xf8fafc, 0.48), -3.2, 0.94, -1.8);
    this._addDecor(room, getBoxGeo(0.42, 0.18, 0.3), getStdMat(0x334155, 0.55), -2.55, 1.07, -1.8);
    this._addNpcEntity(room, {
      id: 'celadon_dept_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
      x: -3.2,
      z: -2.8,
      yaw: 0,
      label: 'Shop at Celadon Dept. Store',
      interactRadius: 2.8,
    });

    // Display shelves with merchandise (preserve exact 2.2 x 0.85 box)
    room.boxes.push({ x: 2.8, z: 0.6, hw: 2.2 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(2.2, 0.14, 0.85), getStdMat(0x475569, 0.72), 2.8, 0.07, 0.6);
    this._addDecor(room, getBoxGeo(2.14, 1.15, 0.08), getStdMat(0x475569, 0.72), 2.8, 0.7, 0.6);
    for (const sy of [0.42, 0.84, 1.24]) {
      this._addDecor(room, getBoxGeo(2.16, 0.05, 0.8), getStdMat(0xe2e8f0, 0.65), 2.8, sy, 0.6);
    }
    const merchCols = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xa855f7];
    for (let s = 0; s < 5; s++) {
      this._addDecor(room, getBoxGeo(0.24, 0.22, 0.22), getStdMat(merchCols[s], 0.55), 2.0 + s * 0.4, 0.55, 0.8);
      this._addDecor(room, getCylGeo(0.08, 0.08, 0.24, 8), getStdMat(merchCols[(s + 2) % 5], 0.5), 2.0 + s * 0.4, 0.98, 0.8);
    }

    // Rooftop Vending Machine for Fresh Water (preserve exact 1.15 x 0.85 box)
    room.boxes.push({ x: 2.2, z: -4.0, hw: 1.15 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(1.15, 1.85, 0.85), getStdMat(0x0284c7, 0.58), 2.2, 0.925, -4.0);
    this._addDecor(room, getBoxGeo(1.22, 0.14, 0.92), getStdMat(0x0369a1, 0.62), 2.2, 1.88, -4.0);
    this._addDecor(room, getBoxGeo(0.76, 0.24, 0.06), getStdMat(0x0f172a, 0.72), 2.2, 0.34, -3.57);
    const vendScr = this._addBoxProp(room, 2.2, -3.56, 0.82, 0.85, 0.04, 0x7dd3fc, {
      collide: false,
      emissive: 0x38bdf8,
      yOffset: 0.72,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: vendScr });
    const vendData = this._getStoryNpcData('celadon_vending_machine', {
      name: 'Rooftop Vending Machine',
      role: 'story',
      kindType: 'vending_machine',
      storyFlag: 'bought_fresh_water',
      giftKeyItemId: 'fresh_water',
      cost: 200,
    });
    room.entities.push({
      id: 'celadon_vending_machine',
      kind: 'story_npc',
      npc: vendData,
      storyNpc: vendData,
      x: 2.2,
      z: -3.6,
      interactRadius: 2.2,
      label: 'Use Rooftop Vending Machine',
    });

    this._addExitOrStairMat(room, 0, 4.94, { exitToOverworld: 'celadon_dept' });

    // Department Clerk & Rooftop Thirsty Girl
    this._addStoryNpc(room, {
      id: 'celadon_dept_guide',
      name: 'Dept. Store Clerk Joe',
      modelUrl: '/models/npcs/mart_clerk.glb',
      x: -2.6,
      z: 2.2,
      yaw: 0.4,
      dialogue: [
        'Welcome to Celadon Dept. Store! We carry Evolution Stones, Hyper Potions, Ultra Joeballs, and a chilled Fresh Water vending machine on the rooftop!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'celadon_dept_thirsty_girl',
      name: 'Thirsty Rooftop Girl Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: 4.2,
      z: -3.2,
      yaw: -0.5,
      kindType: 'rooftop_thirsty_girl',
      label: 'Talk to Thirsty Rooftop Girl',
      dialogue: [
        'Whew, it’s sunny up here on the rooftop! I’m so thirsty... If you buy a Fresh Water, Soda Pop, or Lemonade from the vending machine, I’ll trade you a rare TM for it!',
      ],
    });
  }

  _buildCeladonMansion(idx) {
    const room = this._createRoomShell('celadon_mansion', idx, 'CELADON CONDOMINIUMS', 5.4, 5.2, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfdf6e3,
      trimColor: 0x16a34a,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.2, 3.0, 0x15803d, 0xfef3c7);
    this._addPottedPlant(room, -3.8, -3.8);
    this._addPottedPlant(room, 3.8, -3.8);

    // Eeveejoe pedestal
    this._addBoxProp(room, 0, -3.4, 1.0, 0.8, 1.0, 0x78350f);
    const eeveeTaken = () => this.state.storyFlags.has('celadon_eevee_taken');
    const eeveeData = this._getStoryNpcData('celadon_eevee', {
      name: 'Celadon Rooftop Gift',
      storyFlag: 'celadon_eevee_taken',
      giftSpeciesId: 'eeveejoe',
      giftLevel: 25,
    });
    const eeveeEnt = {
      id: 'celadon_eevee',
      kind: 'story_npc',
      mesh: null,
      inst: null,
      npc: eeveeData,
      storyNpc: eeveeData,
      x: 0,
      z: -3.4,
      interactRadius: 2.3,
      label: eeveeData.label || 'Inspect Mysterious Joeball (Eeveejoe Lv.25)',
      checkVisible: () => !eeveeTaken(),
    };
    room.entities.push(eeveeEnt);
    this._dynamicSyncCallbacks.push(() => {
      if (eeveeEnt.mesh) eeveeEnt.mesh.visible = !eeveeTaken();
    });

    const pEevee = instantiateModel('/models/joeball.glb', {
      targetHeight: 0.42,
      fallbackColor: 0xd97706,
    }).then((eeveeBall) => {
      eeveeEnt.inst = eeveeBall;
      eeveeEnt.mesh = eeveeBall.root;
      eeveeBall.root.position.set(0, 0.82, -3.4);
      eeveeBall.root.visible = !eeveeTaken();
      room.group.add(eeveeBall.root);
    });
    room._pendingModels?.push(pEevee);

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'celadon_mansion' });

    // Game Freak Director & Tea Lady
    this._addStoryNpc(room, {
      id: 'celadon_game_freak_director',
      name: 'Copollaverse Director Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -3.0,
      z: 0.8,
      yaw: 0.45,
      dialogue: [
        'I’m the Director here at Celadon Condominiums! When you’ve caught all 151 species in your Joedex, come show me your achievement!',
        'Rumors say an unguarded Joeball holding a rare Lv.25 Eeveejoe rests on our rooftop terrace!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'celadon_tea_lady',
      name: 'Celadon Tea Lady Joe',
      modelUrl: '/models/npcs/mama_joe.glb',
      x: 3.0,
      z: 0.8,
      yaw: -0.45,
      storyFlag: 'celadon_tea_gift',
      giftKeyItemId: 'fresh_water',
      label: 'Talk to Celadon Tea Lady',
      dialogue: [
        'Oh, hello dear! I just brewed fresh Celadon herbal tea—and I have an extra bottle of crisp FRESH WATER for your travels!',
        'Those poor Saffron Gate Guards look awfully parched out in the sun!',
      ],
      dialogueSuccess: [
        'Here you go, {PLAYER}—one bottle of FRESH WATER! Share a sip with the thirsty Saffron Gate Guards!',
      ],
      dialogueDone: [
        'Always stay hydrated while exploring Copolla, dear! Saffron’s gates should welcome a kind trainer like you!',
      ],
    });
  }

  _buildRoute16FlyHouse(idx) {
    const room = this._createRoomShell('route16_fly_house', idx, 'ROUTE 16 · SECRET HOUSE', 4.6, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf0f9ff,
      trimColor: 0x0284c7,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 2.8, 2.2, 0x0284c7, 0xe0f2fe);
    this._addBedProp(room, -3.1, -2.6, 0x38bdf8);
    this._addPottedPlant(room, 3.4, -3.2);

    const girlData = this._getStoryNpcData('route16_fly_girl', {
      name: 'Secret House Girl Joe',
      role: 'story',
      modelUrl: '/models/npcs/lass_joe.glb',
      giftKeyItemId: 'hm02_fly',
      storyFlag: 'got_hm02_fly',
    });
    const girlEnt = this._addNpcEntity(room, {
      id: 'route16_fly_girl',
      kind: 'story_npc',
      npc: girlData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: girlData.label || 'Talk to Secret House Girl (HM02 Fly)',
      interactRadius: 2.5,
    });
    girlEnt.storyNpc = girlData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route16_fly_house' });
  }

  _buildRoute2AideHouse(idx) {
    const room = this._createRoomShell('route2_aide_house', idx, 'ROUTE 2 · RESEARCH GATEHOUSE', 4.6, 4.4, {
      floorTex: createCheckeredFloorTexture('#f1f5f9', '#e2e8f0', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xeab308,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 2.2, 2.8, 0xca8a04, 0xfef3c7);
    this._addComputerProp(room, -3.0, -3.2, 0xfacc15);
    this._addBookshelf(room, 3.0, -3.4, 1.6);

    const aideData = this._getStoryNpcData('route2_flash_aide', {
      name: "Prof. Joe's Aide",
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      requiresPokedexCaught: 10,
      giftKeyItemId: 'hm05_flash',
      storyFlag: 'got_hm05_flash',
    });
    const aideEnt = this._addNpcEntity(room, {
      id: 'route2_flash_aide',
      kind: 'story_npc',
      npc: aideData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: aideData.label || "Talk to Prof. Joe's Aide (HM05 Flash)",
      interactRadius: 2.5,
    });
    aideEnt.storyNpc = aideData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route2_aide_house' });
  }

  _buildRoute5Daycare(idx) {
    const room = this._createRoomShell('route5_daycare', idx, 'ROUTE 5 · COPOLLAMON DAYCARE', 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfefce8,
      trimColor: 0x22c55e,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.2, 2.6, 0x16a34a, 0xfef3c7);
    this._addPottedPlant(room, -3.4, -3.2);
    this._addPottedPlant(room, 3.4, -3.2);

    this._addNpcEntity(room, {
      id: 'daycare_host',
      kind: 'daycare',
      npc: NPCS.daycare_host || { id: 'daycare_host', name: 'Daycare Joe', modelUrl: '/models/npcs/mama_joe.glb' },
      x: 0,
      z: -2.2,
      yaw: 0,
      label: 'Visit Joe-Daycare (Daycare Joe)',
      interactRadius: 2.6,
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route5_daycare' });
  }

  _buildWardenHouse(idx) {
    const room = this._createRoomShell('warden_house', idx, "FUCHSIA · WARDEN'S HOUSE", 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfefce8,
      trimColor: 0x92400e,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, -0.2, 3.4, 2.4, 0xb45309, 0xfef3c7);
    this._addDiningSet(room, 0, -0.2, { hasRunner: true, tableW: 1.6, chairOffset: 1.15 });
    this._addBookshelf(room, -3.0, -3.6, 1.6);

    const wardenData = this._getStoryNpcData('safari_warden', {
      name: 'Safari Warden Joe',
      role: 'story',
      modelUrl: '/models/npcs/safari_warden.glb',
      requiresKeyItemId: 'gold_teeth',
      giftKeyItemId: 'hm04_strength',
      storyFlag: 'got_hm04_strength',
    });
    const wardenEnt = this._addNpcEntity(room, {
      id: 'safari_warden',
      kind: 'story_npc',
      npc: wardenData,
      x: 0,
      z: -2.6,
      yaw: 0,
      label: wardenData.label || 'Return Gold Teeth to Safari Warden',
      interactRadius: 2.6,
    });
    wardenEnt.storyNpc = wardenData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'warden_house' });
  }

  _buildCinnabarLab(idx) {
    const room = this._createRoomShell('cinnabar_lab', idx, 'CINNABAR RESEARCH LAB', 5.6, 5.2, {
      floorTex: createCheckeredFloorTexture('#e2e8f0', '#cbd5e1', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xef4444,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    this._addComputerProp(room, -3.6, -3.8, 0x38bdf8);
    this._addComputerProp(room, 3.6, -3.8, 0xf97316);
    const cinnabarPortrait = createFramedJoePortrait('scientist_joe', { scale: 0.96 });
    cinnabarPortrait.position.set(0, 1.55, -5.12);
    room.group.add(cinnabarPortrait);
    // Detailed Lab Workbench (preserve exact 2.4 x 0.8 box)
    room.boxes.push({ x: 0, z: -2.0, hw: 2.4 * 0.5, hd: 0.8 * 0.5 });
    this._addDecor(room, getBoxGeo(2.4, 0.8, 0.8), getStdMat(0x475569, 0.68), 0, 0.4, -2.0);
    this._addDecor(room, getBoxGeo(2.5, 0.08, 0.88), getStdMat(0xe2e8f0, 0.5), 0, 0.84, -2.0);
    this._addDecor(room, getBoxGeo(0.54, 0.04, 0.36), getStdMat(0xfef3c7, 0.72), -0.55, 0.9, -2.0);
    this._addDecor(room, getCylGeo(0.11, 0.14, 0.16, 8), getStdMat(0xd97706, 0.55), 0.55, 0.96, -2.0);

    const fossilSciData = this._getStoryNpcData('cinnabar_fossil_scientist', {
      name: 'Cinnabar Fossil Scientist',
      role: 'story',
      kindType: 'fossil_revive',
      modelUrl: '/models/npcs/scientist_joe.glb',
    });
    const sciEnt = this._addNpcEntity(room, {
      id: 'cinnabar_fossil_scientist',
      kind: 'fossil_revive',
      npc: fossilSciData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: fossilSciData.label || 'Revive Ancient Fossils (Cinnabar Lab)',
      interactRadius: 2.8,
    });
    sciEnt.storyNpc = fossilSciData;

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'cinnabar_lab' });

    // Cinnabar Lab Scientists
    this._addStoryNpc(room, {
      id: 'cinnabar_lab_scientist_1',
      name: 'Lab Geneticist Dr. Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -3.4,
      z: 0.8,
      yaw: 0.5,
      dialogue: [
        'Our Cinnabar Research Lab extracts viable Copollamon DNA from Old Amber, Helix Fossils, and Dome Fossils!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'cinnabar_lab_scientist_2',
      name: 'Researcher Maya Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 3.4,
      z: 0.8,
      yaw: -0.5,
      dialogue: [
        'Dr. Fuji once founded this lab before moving to Lavender Town. Check the ruined Copollamon Mansion next door if Blaine Joe’s Gym is locked!',
      ],
    });
  }

  _buildBillsCottage(idx) {
    const room = this._createRoomShell('bills_cottage', idx, "ROUTE 25 · BILL'S SEA COTTAGE", 5.2, 4.8, {
      floorTex: createCheckeredFloorTexture('#ecfeff', '#cffafe', 10),
      wallColor: 0xf0f9ff,
      trimColor: 0x0ea5e9,
    });
    room.spawns = { default: { x: 0, z: 3.0, yaw: Math.PI } };

    this._addRug(room, 0, 0.6, 3.2, 2.8, 0x0284c7, 0xe0f2fe);

    // Bill's Teleportation Capsules with metallic base rings & top caps
    for (const cx of [-3.0, 3.0]) {
      this._addDecor(room, getCylGeo(0.72, 0.75, 0.16, 14), getStdMat(0x475569, 0.55, 0.35), cx, 0.08, -3.4);
      this._addCylProp(room, cx, -3.4, 0.65, 0.72, 1.9, 0x38bdf8, {
        collide: true,
        radius: 0.75,
        emissive: 0x0284c7,
      });
      this._addDecor(room, getCylGeo(0.76, 0.72, 0.18, 14), getStdMat(0x334155, 0.5, 0.4), cx, 1.95, -3.4);
    }
    this._addComputerProp(room, 0, -4.0, 0x22d3ee);

    const billData = this._getStoryNpcData('bill_joe', {
      name: 'Bill Joe (Joemaniac)',
      role: 'story',
      modelUrl: '/models/npcs/bill_joe.glb',
      giftKeyItemId: 'ss_ticket',
      storyFlag: 'bill_helped',
    });
    const billClefairyData = {
      id: 'bill_clefairy',
      name: 'Bill (Clefairyjoe)',
      role: 'story',
      modelUrl: '/models/creatures/clefairyjoe.glb',
      giftKeyItemId: 'ss_ticket',
      storyFlag: 'bill_helped',
      label: 'Help Bill Joe at Sea Cottage',
      dialogue: [
        "Hey! I'm not a Copollamon—I'm BILL! Push the teleport separation lever on my PC!",
      ],
    };
    const billClefairyEnt = this._addNpcEntity(room, {
      id: 'bill_clefairy',
      kind: 'story_npc',
      npc: billClefairyData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: billClefairyData.label,
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => !this.state.storyFlags.has('bill_helped') && !this._billTransforming,
    });
    billClefairyEnt.storyNpc = billClefairyData;

    const billEnt = this._addNpcEntity(room, {
      id: 'bill_joe',
      kind: 'story_npc',
      npc: billData,
      x: 0,
      z: -2.2,
      yaw: 0,
      label: billData.label || 'Help Bill Joe at Sea Cottage',
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => this.state.storyFlags.has('bill_helped') || Boolean(this._billHumanRevealed),
    });
    billEnt.storyNpc = billData;

    this._addExitOrStairMat(room, 0, 4.14, { exitToOverworld: 'bills_cottage' });
  }

  _buildFujiHouse(idx) {
    const room = this._createRoomShell('fuji_house', idx, "LAVENDER · MR. FUJI'S HOUSE", 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf5f3ff,
      trimColor: 0x7c3aed,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.0, 2.6, 0x6d28d9, 0xfef3c7);
    this._addBedProp(room, -3.2, -2.6, 0xa855f7);
    this._addPottedPlant(room, 3.4, -3.2);

    const volunteerBeforeDialogue = [
      'Mr. Fuji Joe cares for abandoned and orphaned Copollamons here in Lavender Town.',
      'He climbed Copollamon Tower alone to soothe the restless spirits—please rescue him if you have the Silph Scope!',
    ];
    const volunteerAfterDialogue = [
      'Thank you so much for rescuing Mr. Fuji Joe from Copollamon Tower, {PLAYER}!',
      'He is safe and sound right here beside me, caring for all the town’s orphaned Copollamons.',
    ];
    const volunteerEnt = this._addNpcEntity(room, {
      id: 'fuji_house_volunteer',
      kind: 'npc',
      npc: {
        id: 'fuji_house_volunteer',
        name: 'Volunteer Caretaker Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        dialogue: this.state.storyFlags.has('fuji_saved')
          ? volunteerAfterDialogue
          : volunteerBeforeDialogue,
      },
      x: 0,
      z: -2.2,
      yaw: 0,
      label: 'Talk to Volunteer Caretaker Joe',
      interactRadius: 2.5,
    });
    this._dynamicSyncCallbacks.push(() => {
      volunteerEnt.npc.dialogue = this.state.storyFlags.has('fuji_saved')
        ? volunteerAfterDialogue
        : volunteerBeforeDialogue;
    });

    this._addNpcEntity(room, {
      id: 'mr_fuji_home',
      kind: 'npc',
      npc: {
        id: 'mr_fuji_home',
        name: 'Mr. Fuji Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        dialogue: [
          'Thank you again for calming Copollamon Tower’s restless spirits, {PLAYER}!',
          'Please cherish every Copollamon you meet on your journey, and let the Joe-Flute guide your path.',
        ],
      },
      x: -1.6,
      z: -2.2,
      yaw: 0.25,
      label: 'Talk to Mr. Fuji Joe',
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => this.state.storyFlags.has('fuji_saved'),
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'fuji_house' });
  }

  _buildViridianForest(idx) {
    const room = this._createRoomShell('viridian_forest', idx, 'VIRIDIAN FOREST', 9.0, 9.5, {
      floorTex: createForestFloorTexture(),
      wallColor: 0x052e16,
      trimColor: 0x4d7c0f,
      isDungeon: true,
      northOpenRanges: [[-5.7, -3.3]],
    });
    room.spawns = {
      default: { x: -4.5, z: 7.0, yaw: Math.PI },
      viridian_forest_s: { x: -4.5, z: 7.0, yaw: Math.PI },
      viridian_forest_n: { x: -4.5, z: -6.2, yaw: 0 },
    };

    // Clear warm packed-dirt S-curve trail connecting South exit -> East -> Middle West -> North-East -> North exit
    createForestTrail(room, (r, geo, mat, dx, dy, dz, opts) => this._addDecor(r, geo, mat, dx, dy, dz, opts));

    // Dark pine-forest perimeter trees (leaving North exit around x = -4.5 clear)
    for (const pz of [-7.6, -5.8, -4.0, -2.2, -0.4, 1.4, 3.2, 5.0, 6.8]) {
      this._addForestTree(room, -8.3, pz, { scale: 1.05, collide: true, radius: 0.62 });
      this._addForestTree(room, 8.3, pz, { scale: 1.05, collide: true, radius: 0.62 });
    }
    for (const px of [-7.2, -2.0, -0.2, 1.6, 3.4, 5.2, 7.0]) {
      this._addForestTree(room, px, -8.75, { scale: 1.02, collide: true, radius: 0.62 });
    }

    // Iconic winding S-curve tree hedges (x in [-8..8], z in [-8.5..8.5])
    // 1. South-West hedge forces path East toward (5.2, 6.4) then North
    this._addForestHedge(room, -3.0, 4.2, 10.6, 1.3);
    // 2. Middle-East hedge forces path West toward (-5.0, 2.0) then North
    this._addForestHedge(room, 3.0, 0.0, 10.6, 1.3);
    // 3. North-West hedge forces path East toward (5.0, -2.0) then North & West to North exit
    this._addForestHedge(room, -3.0, -4.0, 10.6, 1.3);

    // Tall-grass patches along the walkable S-curve trail (non-colliding)
    this._addTallGrassPatch(room, 0.4, 6.4, 3.6, 1.8);
    this._addTallGrassPatch(room, 5.2, 2.2, 2.2, 2.4);
    this._addTallGrassPatch(room, -1.2, 2.1, 3.2, 1.6);
    this._addTallGrassPatch(room, -5.0, -1.9, 2.4, 2.0);
    this._addTallGrassPatch(room, 5.0, -5.8, 2.4, 1.8);
    this._addTallGrassPatch(room, 0.0, -6.2, 3.2, 1.6);

    // Subtle mossy forest posts flanking entrance & exit clearings
    this._addCylProp(room, -6.8, 7.4, 0.24, 0.28, 0.62, 0x78350f, { collide: true, radius: 0.34 });
    this._addCylProp(room, -6.8, -6.2, 0.24, 0.28, 0.62, 0x78350f, { collide: true, radius: 0.34 });

    // Support any Bug Catcher trainers configured with interiorId: 'viridian_forest'
    this._populateRoomTrainers(room, {
      bug_catcher_vf: { x: 6.1, z: 2.2, yaw: Math.PI },
      vf_bug_2: { x: -1.2, z: 1.35, yaw: Math.PI * 0.5 },
      vf_bug_3: { x: 0.4, z: -5.3, yaw: 0 },
    });

    // Two-way exit mats: South (Route 2 South Gate) & North (Route 2 North Gate)
    this._addExitOrStairMat(room, -4.5, 8.4, { exitToOverworld: 'viridian_forest_s' });
    this._addExitOrStairMat(room, -4.5, -7.8, { exitToOverworld: 'viridian_forest_n' });

    // Floor item orbs matching ViridianForest.asm
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_antidote',
      x: 5.8,
      z: 6.4,
      storyFlag: 'viridian_forest_antidote_taken',
      itemId: 'antidote',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_potion',
      x: -5.6,
      z: 1.9,
      storyFlag: 'viridian_forest_potion_taken',
      itemId: 'potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_joeball',
      x: 6.0,
      z: -2.0,
      storyFlag: 'viridian_forest_joeball_taken',
      itemId: 'joeball',
      qty: 2,
    });
  }

  _buildCeruleanTrashedHouse(idx) {
    const room = this._createRoomShell('cerulean_trashed_house', idx, "CERULEAN · BURGLED HOUSE", 4.6, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf1f5f9,
      trimColor: 0x0284c7,
      northExitX: 0,
      northBreachX: 0,
    });
    room.spawns = {
      default: { x: 0, z: 2.6, yaw: Math.PI },
      cerulean_trashed_house: { x: 0, z: 2.6, yaw: Math.PI },
      cerulean_trashed_back: { x: 0, z: -2.5, yaw: 0 },
    };

    this._addRug(room, 0.35, 0, 2.3, 2.4, 0x0369a1, 0xe0f2fe);
    this._addDiningSet(room, -2.85, 0.2, { hasRunner: false, tableW: 1.4, chairOffset: 0.95 });

    this._addNpcEntity(room, {
      id: 'cerulean_burgled_owner',
      kind: 'npc',
      npc: {
        id: 'cerulean_burgled_owner',
        name: 'Cerulean Homeowner',
        modelUrl: '/models/npcs/prof_copolla.glb',
        dialogue: [
          'A Team Rocket grunt smashed a hole straight through my back wall and stole my Dig TM!',
          'Go right through the backyard exit to reach Route 5 south!',
        ],
      },
      x: 2.4,
      z: -0.6,
      yaw: -Math.PI * 0.5,
      label: 'Talk to Cerulean Homeowner',
      interactRadius: 2.4,
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'cerulean_trashed_house' });
    this._addExitOrStairMat(room, 0, -3.74, { exitToOverworld: 'cerulean_trashed_back' });
  }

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
  }

  playLabOakArrival(opts) {
    return playLabOakArrival(this, opts);
  }

  playLabStarterRivalPick(rivalStarterId, opts) {
    return playLabStarterRivalPick(this, rivalStarterId, opts);
  }

  playLabRivalApproach(opts) {
    return playLabRivalApproach(this, opts);
  }

  playLabRivalExit() {
    return playLabRivalExit(this);
  }

  playLabParcelRivalScene(opts) {
    return playLabParcelRivalScene(this, opts);
  }

  playViridianMartParcelScene(opts) {
    return playViridianMartParcelScene(this, opts);
  }

  playMtMoonFossilTakeScene(chosenChoice, opts) {
    return playMtMoonFossilTakeScene(this, chosenChoice, opts);
  }

  playIndoorTrainerDeparture(trainerId) {
    return playIndoorTrainerDeparture(this, trainerId);
  }

  playBillTransformation(opts) {
    return playBillTransformation(this, opts);
  }

  playTowerMarowakAscend() {
    return playTowerMarowakAscend(this);
  }

  playChampionOakEntrance(opts) {
    return playChampionOakEntrance(this, opts);
  }
}
