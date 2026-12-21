import * as THREE from 'three';
import {
  POKERED_W,
  POKERED_H,
  TILE_CODES,
  tileToWorld,
  worldToTile,
  getPokeredTile,
} from '../data/pokeredWorldGrid.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { createCoherentMaterialFactory } from './townArchitecture.js';
import { CutsceneRunner } from './cutsceneRunner.js';
import {
  ACTIVE_DOORS,
  ACTIVE_LANDMARKS,
  getDoorExitPosition,
  getEffectiveGroundHeight,
} from './overworld/shared.js';
import { worldStateMethods } from './overworld/worldState.js';
import { cutscenesMethods } from './overworld/cutscenes.js';
import { encountersMethods } from './overworld/encounters.js';
import { visibilityMethods } from './overworld/visibility.js';
import { debugHooksMethods } from './overworld/debugHooks.js';
import { terrainMethods } from './overworld/terrain.js';
import { setPiecesMethods } from './overworld/setPieces.js';
import { landmarksMethods } from './overworld/landmarks.js';
import { buildingPartsMethods } from './overworld/buildingParts.js';
import { stylizedBuildingMethods } from './overworld/stylizedBuilding.js';
import { propsMethods } from './overworld/props.js';
import { entitiesMethods } from './overworld/entities.js';
import { updateMethods } from './overworld/update.js';
import { trainerSightMethods } from './overworld/trainerSight.js';
import { interactionMethods } from './overworld/interaction.js';
import { movementMethods } from './overworld/movement.js';
import { installMethods } from './overworld/installMethods.js';

// Public module surface (unchanged): constants/helpers now live in ./overworld/shared.js.
export { ZONES, WORLD_BOUNDS, DOORS, LEDGES, getDoorExitPosition, getTerrainHeight, canWalkAt } from './overworld/shared.js';

/**
 * The Kanto overworld. Constructor, lifecycle and the small public API live here; the rest of the
 * methods live in ./overworld/*.js as plain method objects installed onto the prototype below.
 */
export class Overworld {
  constructor(scene, camera, vfx, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks || {};

    this.group = new THREE.Group();
    this.group.name = 'OverworldGroup';
    this.scene.add(this.group);

    this.obstacles = [];
    this.instancedBatches = [];
    this.staticChunkObjects = [];
    this.props = [];
    this.wildCreatures = [];
    this.npcEntities = [];
    this.storyEntities = [];
    this.storyFlags = new Set();
    this.trainerEntities = [];
    this.defeatedTrainers = new Set();
    this.ssAnneGroup = null;
    this.ssAnneObstacle = null;
    this.cutscene = new CutsceneRunner({
      scene,
      vfx,
      audio,
      getGroundY: (x, z) => getEffectiveGroundHeight(x, z),
    });
    this.orbEntities = [];
    this.signEntities = [];
    this.staticEntities = [];
    this.cutBushEntities = [];
    this.worldGateEntities = [];
    this.defeatedStatics = new Set();
    this.badges = new Set();
    this.keyItems = new Set();
    this.cutBushesCleared = new Set();
    this.hallOfFame = false;
    this.surfActive = false;
    this.bikeActive = false;
    this._surfEnteredWater = false;
    this._facingWater = false;
    this.surfboardMesh = null;
    this.surfRippleMesh = null;
    this.bikeMesh = null;
    this._bikeFrontWheel = null;
    this._bikeRearWheel = null;
    this._bikeCrank = null;
    this.fishingRodGroup = null;
    this._fishingRodTip = null;
    this._fishingRodPoleMat = null;
    this._fishingRodAccentMat = null;
    this.fishingWaterGroup = null;
    this._fishingBobber = null;
    this._fishingRipple = null;
    this._fishingLine = null;
    this._fishingState = null;
    this.doors = ACTIVE_DOORS.map((d) => ({ ...d }));
    this.landmarks = ACTIVE_LANDMARKS.map((l) => ({ ...l }));
    this.legendaryEntity = null;
    this.legendaryRing = null;

    const spawnPos = getDoorExitPosition('house_1f');
    this.trainer = null;
    this.trainerPos = new THREE.Vector3(spawnPos.x, 0, spawnPos.z);
    this.trainerYaw = Math.PI; // facing North toward Pallet Town & Route 1
    this.cameraYaw = 0;
    this.cameraDist = 21.5;
    this.cameraPitch = 1.04;
    this._inspectTopDown = null;

    this.draggingOrbit = false;
    this.lastPointerX = 0;
    this.stepAccum = 0;
    this.poisonStepAccum = 0;
    this.grassStepAccum = 0;
    this.repelStepAccum = 0;
    this.repelSteps = 0;
    this.leadLevel = 1;
    this.encounterCooldown = 0;
    this.doorCooldown = 0;
    this._guardCooldown = 0;
    this._pewterGuideCooldown = 0;
    this._cyclingWarnCooldown = 0;
    this.hasStarter = true;
    this.nearShrine = false;
    this.currentZoneName = 'Pallet Town';
    this.currentPrompt = null;
    this._promptKey = '';
    this._trainerAlertPending = false;
    this._trainerApproach = null;
    this._ledgeJump = null;
    this.hiddenItemsFound = new Set();

    this.pondMesh = null;
    this.active = false;
    this._boundListeners = false;

    this.playerName = 'JOE';
    this.rivalName = 'EVIL JOE';
    this.graphicsQuality = 'high';
    this.animCullRadius = 42;
    this.grassSwayEnabled = true;
    this.grassBatches = [];
    this._grassSwayUniforms = {
      uGrassTime: { value: 0 },
      uGrassSwayAmp: { value: 1.0 },
    };
    this._cachedMinimapZones = null;
    this._spatialCellSize = 8;
    this._obstacleGrid = null;
    this._obstacleGridCount = -1;
    this._obstacleSeen = null;
    this._dynamicObstacles = [];
    this._ledgeGrid = null;
    this._ledgeSeen = null;
    this._spatialStamp = 0;

    this._frameCount = 0;
    // Pre-filtered active-nearby entity lists (rebuilt by _rebuildNearbyLists)
    this._nearbyDirty = true;
    this._nearbyDoors = [];
    this._nearbyNpcs = [];
    this._nearbyStory = [];
    this._nearbyGates = [];
    this._nearbyOrbs = [];
    this._nearbyStatic = [];
    this._nearbyWild = [];
    this._nearbyTrainers = [];
    this._deadWild = [];
    this._nearbyLenSig = '';
    this._promptLastX = NaN;
    this._promptLastZ = NaN;
    this._promptLastYaw = NaN;
    this._promptLastZone = null;
    this._lastCullX = Infinity;
    this._lastCullZ = Infinity;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchVec3 = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
    this._resolvedPos = { x: 0, z: 0 };
    this._lastZoneTx = NaN;
    this._lastZoneTz = NaN;
    this._lastZoneLabel = 'Pallet Town';
    this._archGeos = new Map();
    this._archMats = new Map();
    this._animatedPennants = [];
    this._joeNeonMarqueeMats = [];
    this._joeSkyCloud = null;
  }

  _cachedGeo(key, factory) {
    let geo = this._archGeos.get(key);
    if (!geo) {
      geo = factory();
      this._archGeos.set(key, geo);
    }
    return geo;
  }

  _boxGeo(w, h, d) {
    const kw = w.toFixed(3);
    const kh = h.toFixed(3);
    const kd = d.toFixed(3);
    return this._cachedGeo(`box:${kw}:${kh}:${kd}`, () => new THREE.BoxGeometry(w, h, d));
  }

  _cachedMat(key, factory) {
    let mat = this._archMats.get(key);
    if (!mat) {
      mat = factory();
      this._archMats.set(key, mat);
    }
    return mat;
  }

  _stdMat(color, opts = {}) {
    if (!this._stdMatFn) {
      this._stdMatFn = createCoherentMaterialFactory(this._cachedMat.bind(this));
    }
    return this._stdMatFn(color, opts);
  }

  _initTileSets() {
    this.functionalDoorSet = new Set();
    for (const d of this.doors) {
      const tiles =
        Array.isArray(d.pairTiles) && d.pairTiles.length > 0
          ? d.pairTiles
          : (() => {
              const { tx, tz } = worldToTile(d.x, d.z);
              return [[tx, tz]];
            })();
      let minTx = Infinity;
      let maxTx = -Infinity;
      let minTz = Infinity;
      let maxTz = -Infinity;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [tx, tz] of tiles) {
        this.functionalDoorSet.add(`${tx},${tz}`);
        if (tx < minTx) minTx = tx;
        if (tx > maxTx) maxTx = tx;
        if (tz < minTz) minTz = tz;
        if (tz > maxTz) maxTz = tz;
        const p = tileToWorld(tx, tz);
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      if (Array.isArray(d.pairTiles) && d.pairTiles.length > 0) {
        d._cx = (minX + maxX) * 0.5;
        d._cz = (minZ + maxZ) * 0.5;
        d._hw = (maxX - minX) * 0.5;
        d._hd = (maxZ - minZ) * 0.5;
        d._spanX = maxTx - minTx + 1;
        d._spanZ = maxTz - minTz + 1;
      } else {
        d._cx = d.x;
        d._cz = d.z;
        d._hw = 0;
        d._hd = 0;
        d._spanX = 1;
        d._spanZ = 1;
      }
    }
    this.excludeCliffSet = new Set();
    for (const lm of this.landmarks) {
      if (lm.kind !== 'cave' && lm.id !== 'lavender_tower') continue;
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      const refX = door ? door.x : lm.x;
      const refZ = door ? door.z : lm.z;
      const { tx: dtx, tz: dtz } = worldToTile(refX, refZ);
      for (let tx = dtx - 1; tx <= dtx + 1; tx++) {
        const tz = dtz - 1;
        if (
          tx >= 0 &&
          tx < POKERED_W &&
          tz >= 0 &&
          tz < POKERED_H &&
          getPokeredTile(tx, tz) === TILE_CODES.CLIFF
        ) {
          this.excludeCliffSet.add(`${tx},${tz}`);
        }
      }
    }
  }

  async init() {
    this._initTileSets();
    this._buildTerrain();
    this._buildWater();
    this._buildSeaBridges();
    this._buildLedges();
    this._buildBoundaryWalls();
    this._buildGateArches();
    await this._populateBuildingsAndLandmarks();
    this._buildPalletTownDetails();
    this._buildCutBushes();
    await this._buildWorldGates();
    await this._populateInstancedProps();
    await this._spawnPlayer();
    await this._spawnNpcsAndTrainers();
    await this._spawnStoryNpcs();
    await this._spawnItemOrbs();
    await this._spawnWildCreatures();
    await this._spawnStaticEncounters();
    await this._preloadNearbyEntityModels(85);
    this._bindInput();
    this._installInspectHook();
    this._updateVisibilityCulling(true);
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      input.releaseAll();
      this.draggingOrbit = false;
      if (this._ledgeJump) {
        // Land the hop instead of freezing the player mid-air over the ledge tile.
        const j = this._ledgeJump;
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
      }
      this._clearTrainerApproach();
      this.stopFishingVisual?.();
      this.cutscene?.cancel?.();
    } else if (this.trainer) {
      this._restoreApproachedTrainers();
      this._updateVisibilityCulling(true);
      this._snapCamera();
    }
  }

  _snapCamera() {
    if (this._inspectTopDown) {
      const h = this._inspectTopDown.height || 60;
      this.camera.position.set(
        this.trainerPos.x,
        this.trainerPos.y + h,
        this.trainerPos.z + 0.01
      );
      this.camera.lookAt(this.trainerPos.x, this.trainerPos.y, this.trainerPos.z);
      return;
    }
    this.cameraYaw = 0;
    const camOffX =
      Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffZ =
      Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.5;
    this.camera.position.set(
      this.trainerPos.x + camOffX,
      this.trainerPos.y + camOffY,
      this.trainerPos.z + camOffZ
    );
    this.camera.lookAt(
      this.trainerPos.x,
      this.trainerPos.y + 1.15,
      this.trainerPos.z
    );
  }

  getGroundY(x, z, surfActive = false) {
    return getEffectiveGroundHeight(x, z, surfActive);
  }

  getDoorExitPosition(doorOrRoomId) {
    return getDoorExitPosition(doorOrRoomId);
  }

  setTrainerPosition(x, z, yaw = Math.PI) {
    const y = getEffectiveGroundHeight(x, z, this.surfActive);
    this.trainerPos.set(x, y, z);
    this.trainerYaw = yaw;
    this.doorCooldown = 0.85;
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }
    this._lastCullX = Infinity;
    this._lastCullZ = Infinity;
    this._updateVisibilityCulling(true);
    if (this.active) {
      this._snapCamera();
    }
  }

  resetToShrine() {
    // Respawn safely in front of Viridian Joe-Center (or Pallet House fallback)
    const viridianDoor =
      this.doors.find((d) => d.doorId === 'joe_center') ||
      this.doors.find((d) => d.roomId === 'joe_center');
    const respawn = viridianDoor
      ? { x: viridianDoor.exitX, z: viridianDoor.exitZ, yaw: viridianDoor.exitYaw ?? 0 }
      : getDoorExitPosition('house_1f');
    this.setTrainerPosition(respawn.x, respawn.z, respawn.yaw);
    this.encounterCooldown = 2.5;
    this.stepAccum = 0;
    this.poisonStepAccum = 0;
    this.grassStepAccum = 0;
    this._clearTrainerApproach();
    this._ledgeJump = null;
  }

  fastTravelTo(x, z, yaw = Math.PI) {
    input.releaseAll();
    this.draggingOrbit = false;
    this._clearTrainerApproach();
    this._ledgeJump = null;
    this.stepAccum = 0;
    this.poisonStepAccum = 0;
    this.grassStepAccum = 0;
    this.encounterCooldown = 2.0;

    if (this.vfx && this.active) {
      this.vfx.spawnBurst(
        this.trainerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        'Flying',
        22,
        4.2,
        0.6
      );
    }

    const resolved = this._resolveCollisions(x, z, 0.36);
    this.setTrainerPosition(resolved.x, resolved.z, yaw);

    this._snapCamera();

    if (this.vfx) {
      this.vfx.spawnBurst(
        this.trainerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        'Evolve',
        28,
        4.6,
        0.75
      );
    }
    audio.playSelect?.();

    const activeZone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
    const zoneLabel = this._computeZoneLabel(activeZone);
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this.callbacks.onInteractionPrompt?.(null);
    this._updateInteractionPrompt();
  }

  setNames({ playerName, rivalName } = {}) {
    if (typeof playerName === 'string' && playerName.trim()) {
      this.playerName = playerName.trim();
    }
    if (typeof rivalName === 'string' && rivalName.trim()) {
      this.rivalName = rivalName.trim();
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this.callbacks.onInteractionPrompt?.(null);
    this._updateInteractionPrompt();
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  /**
   * World-layer key handler. Called by main.js's world handler (via the input router) only when
   * no overlay layer is open and no scripted sequence is running.
   */
  handleKey(e, ctx) {
    if (!this.active || ctx.type !== 'keydown') return;
    if (ctx.code === 'Space') e.preventDefault?.();
    if (ctx.repeat || !ctx.is('confirm')) return;
    if (this.currentPrompt && !this._trainerAlertPending && !this.cutscene?.isActive) {
      this.interact();
    }
  }

  interact() {
    if (!this.currentPrompt || this._trainerAlertPending || this.cutscene?.isActive) return;
    if (this._ledgeJump) return;
    input.releaseAll();
    if (this.currentPrompt.kind === 'door' && this.currentPrompt.door) {
      this.doorCooldown = 0.85;
      this.callbacks.onEnterInterior?.(this.currentPrompt.door);
      return;
    }

    const promptKind = this.currentPrompt.kind;
    const promptId = this.currentPrompt.id;
    if (promptKind === 'story_npc') {
      const ent = this.storyEntities.find((s) => s.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    } else if (promptKind === 'trainer') {
      const ent = this.trainerEntities.find((t) => t.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    } else if (
      promptKind === 'npc' ||
      promptKind === 'heal' ||
      promptKind === 'shop' ||
      promptKind === 'trade' ||
      promptKind === 'daycare' ||
      promptKind === 'slots' ||
      promptKind === 'old_man_tutorial'
    ) {
      const ent = this.npcEntities.find((n) => n.data?.id === promptId);
      if (ent) this._faceEntityTowardPlayer(ent);
    }

    if (this.callbacks.onInteract) {
      this.callbacks.onInteract(this.currentPrompt);
    } else if (this.currentPrompt.kind === 'heal') {
      this.callbacks.onHealAtShrine?.();
    }
  }
}

installMethods(Overworld, [
  worldStateMethods,
  cutscenesMethods,
  encountersMethods,
  visibilityMethods,
  debugHooksMethods,
  terrainMethods,
  setPiecesMethods,
  landmarksMethods,
  buildingPartsMethods,
  stylizedBuildingMethods,
  propsMethods,
  entitiesMethods,
  updateMethods,
  trainerSightMethods,
  interactionMethods,
  movementMethods,
]);
