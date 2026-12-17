import * as THREE from 'three';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import * as trainersMod from '../data/trainers.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../engine/audio.js';

const { NPCS, TRAINERS, ITEM_ORBS } = trainersMod;

export const WORLD_BOUNDS = { minX: -95, maxX: 95, minZ: -95, maxZ: 95 };

export const LEDGES = [
  {
    id: 'ledge_r1',
    name: 'Route 1 Shortcut Ledge',
    x: -30,
    z: -4.5,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
  {
    id: 'ledge_r2',
    name: 'Route 2 Canyon Ledge',
    x: 34,
    z: -7.5,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
  {
    id: 'ledge_r3',
    name: 'Route 3 Alpine Ledge',
    x: 7,
    z: -37,
    halfWidth: 3.0,
    thickness: 0.45,
    dirX: 0,
    dirZ: 1,
    jumpDist: 2.3,
  },
];

export const ZONES = [
  {
    id: 'meadow_glade',
    name: 'Route 1 · Sunlit Glade',
    biome: 'meadow',
    center: { x: -26, z: 10 },
    radius: 6.8,
    levelRange: [3, 5],
    pool: [
      'bulbajoe',
      'voltajoe',
      'aerojoe',
      'nidojoe',
      'caterpiejoe',
      'weedlejoe',
      'rattatajoe',
      'nidoranjoe',
      'nidoranfjoe',
      'jigglypuffjoe',
      'meowthjoe',
      'eeveejoe',
    ],
  },
  {
    id: 'pondside_reeds',
    name: 'Route 1 · Pondside Reeds',
    biome: 'meadow',
    center: { x: -44, z: 18 },
    radius: 7.2,
    levelRange: [4, 7],
    pool: [
      'aquajoe',
      'bulbajoe',
      'voltajoe',
      'poliwagjoe',
      'magikarpjoe',
      'psyduckjoe',
      'krabbyjoe',
      'goldeenjoe',
      'staryujoe',
      'slowpokejoe',
      'tentacooljoe',
      'horseajoe',
    ],
  },
  {
    id: 'flora_grove',
    name: 'Route 1 · Sprout Grove',
    biome: 'meadow',
    center: { x: -58, z: -4 },
    radius: 7.4,
    levelRange: [6, 9],
    pool: [
      'bulbajoe',
      'aerojoe',
      'psyjoe',
      'florajoe',
      'oddishjoe',
      'bellsproutjoe',
      'butterfreejoe',
      'beedrilljoe',
      'parasjoe',
      'venonatjoe',
      'exeggcutejoe',
      'tangelajoe',
      'scytherjoe',
      'pinsirjoe',
    ],
  },
  {
    id: 'ember_foothills',
    name: 'Route 2 · Ember Foothills',
    biome: 'ember',
    center: { x: 28, z: 8 },
    radius: 7.0,
    levelRange: [5, 8],
    pool: [
      'pyrojoe',
      'bouldajoe',
      'magmajoe',
      'nidojoe',
      'vulpixjoe',
      'growlithejoe',
      'ponytajoe',
      'cubonejoe',
      'sandshrewjoe',
      'diglettjoe',
      'mankeyjoe',
      'ekansjoe',
      'spearowjoe',
      'machopjoe',
    ],
  },
  {
    id: 'volcanic_basin',
    name: 'Route 2 · Volcanic Basin',
    biome: 'ember',
    center: { x: 48, z: 18 },
    radius: 7.4,
    levelRange: [7, 10],
    pool: [
      'magmajoe',
      'bouldajoe',
      'pyrojoe',
      'blazojoe',
      'onixjoe',
      'rhyhornjoe',
      'rhydonjoe',
      'gravelerjoe',
      'koffingjoe',
      'grimerjoe',
      'ninetalesjoe',
      'arcaninejoe',
      'rapidashjoe',
      'marowakjoe',
    ],
  },
  {
    id: 'sparks_ridge',
    name: 'Route 2 · Volt Ridge',
    biome: 'ember',
    center: { x: 62, z: 2 },
    radius: 7.2,
    levelRange: [8, 11],
    pool: [
      'voltajoe',
      'thundajoe',
      'magmajoe',
      'aerojoe',
      'magnemitejoe',
      'magnetonjoe',
      'voltorbjoe',
      'electrodejoe',
      'electabuzzjoe',
      'jolteonjoe',
      'pidgeottojoe',
      'fearowjoe',
      'doduojoe',
      'aerodactyljoe',
    ],
  },
  {
    id: 'frost_pass',
    name: 'Route 3 · Frost Pass',
    biome: 'frost',
    center: { x: -14, z: -40 },
    radius: 7.0,
    levelRange: [10, 13],
    pool: [
      'frostajoe',
      'aquajoe',
      'hydrojoe',
      'galejoe',
      'seeljoe',
      'dewgongjoe',
      'shellderjoe',
      'cloysterjoe',
      'jynxjoe',
      'snorlaxjoe',
      'gyaradosjoe',
      'omanytejoe',
      'poliwhirljoe',
      'vaporeonjoe',
    ],
  },
  {
    id: 'mystic_hollow',
    name: 'Route 3 · Mystic Hollow',
    biome: 'frost',
    center: { x: 15, z: -44 },
    radius: 7.0,
    levelRange: [11, 15],
    pool: [
      'spectrajoe',
      'psyjoe',
      'dracojoe',
      'titanojoe',
      'gastlyjoe',
      'haunterjoe',
      'abrajoe',
      'kadabrajoe',
      'clefairyjoe',
      'dittojoe',
      'drowzeejoe',
      'mrmimejoe',
      'porygonjoe',
      'dratinijoe',
      'dragonairjoe',
      'mewjoe',
    ],
  },
];

const POND = { x: -38, z: 4.5, radius: 6.4 };
const BRIDGE = { x: -38, z: 0, halfW: 3.6, halfD: 1.35, deckY: 0.28 };

const LANDMARKS = [
  { id: 'lab', kind: 'lab', label: "Prof. Joe's Lab", x: 0, z: -21 },
  { id: 'center', kind: 'center', label: 'Joe-Center', x: -11, z: -14.8 },
  { id: 'mart', kind: 'mart', label: 'Joe-Mart', x: 11, z: -14.8 },
  { id: 'house', kind: 'lab', label: "Player's House", x: -6.5, z: -2.5 },
  { id: 'rival_house', kind: 'lab', label: "Rival's House", x: 6.5, z: -2.5 },
  { id: 'corner', kind: 'mart', label: 'Joe-Corner', x: 13.5, z: -5.0 },
  { id: 'gym1', kind: 'gym', label: 'Verdant Gym (Sprout Joe)', x: -58, z: -24 },
  { id: 'gym2', kind: 'gym', label: 'Ember Gym (Lt. Joe)', x: 60, z: -22 },
  { id: 'summit', kind: 'summit', label: 'Apex Summit (Mewtwojoe)', x: 0, z: -86 },
];

export const DOORS = [
  { doorId: 'house_1f', label: "Joe's House", x: -6.5, z: 0.35, exitX: -6.5, exitZ: 1.55 },
  { doorId: 'prof_lab', label: "Prof. Joe's Lab", x: 0, z: -17.5, exitX: 0, exitZ: -16.1 },
  { doorId: 'joe_center', label: 'Joe-Center', x: -11, z: -11.6, exitX: -11, exitZ: -10.3 },
  { doorId: 'joe_mart', label: 'Joe-Mart', x: 11, z: -11.6, exitX: 11, exitZ: -10.3 },
  { doorId: 'joe_corner', label: 'Joe-Corner Arcade', x: 13.5, z: -2.4, exitX: 13.5, exitZ: -1.0 },
  { doorId: 'verdant_gym', label: 'Verdant Gym', x: -58, z: -23.4, exitX: -58, exitZ: -21.2 },
  { doorId: 'ember_gym', label: 'Ember Gym', x: 60, z: -21.4, exitX: 60, exitZ: -19.2 },
];

export function getDoorExitPosition(roomId) {
  const door = DOORS.find((d) => d.doorId === roomId);
  if (door) {
    return { x: door.exitX, z: door.exitZ, yaw: 0 };
  }
  return { x: 0, z: 2, yaw: 0 };
}

const ROADS = [
  // Village plaza & North route to Summit
  { points: [[0, 6], [0, -28], [0, -52], [0, -86]], width: 2.3 },
  // Village cross-streets
  { points: [[-14, -9], [14, -9]], width: 2.0 },
  { points: [[-14, 1.8], [14, 1.8]], width: 1.5 },
  { points: [[-6.5, 1.8], [-6.5, 0.2]], width: 1.2 },
  { points: [[6.5, 1.8], [6.5, 0.2]], width: 1.2 },
  { points: [[13.5, 1.8], [13.5, -2.4]], width: 1.2 },
  // West Route 1 to Sprout Joe's Gym
  { points: [[-14, 0], [-38, 0], [-44, -8], [-58, -18], [-58, -22]], width: 2.2 },
  // East Route 2 to Lt. Joe's Gym
  { points: [[14, 0], [32, 0], [48, -6], [60, -18], [60, -20]], width: 2.2 },
  // Spurs to Route 3 trainers
  { points: [[0, -48], [-12, -52]], width: 1.6 },
  { points: [[0, -52], [14, -56]], width: 1.6 },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp01((wx * vx + wz * vz) / lenSq) : 0;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function minRoadDistance(x, z) {
  let minD = 999;
  for (const r of ROADS) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const d = distToSegment(x, z, ax, az, bx, bz) - r.width;
      if (d < minD) minD = d;
    }
  }
  return minD;
}

export function getTerrainHeight(x, z) {
  // Flat village core
  const inVillage =
    smoothstep(-22, -14, x) *
    (1 - smoothstep(14, 22, x)) *
    smoothstep(-26, -18, z) *
    (1 - smoothstep(6, 14, z));

  // Route 3 alpine climb toward Champion Apex Summit (z < -30)
  const northClimb = smoothstep(-28, -74, z) * 4.8;
  const summitPlateau = Math.max(0, 1 - Math.hypot(x, z + 82) / 14);

  // Route 2 rocky mesas (east x > 22)
  const eastFactor = smoothstep(18, 42, x) * (1 - smoothstep(-32, -20, z) * 0.5);
  const badlandMesa =
    eastFactor * (0.45 + 0.55 * Math.sin(x * 0.14) * Math.cos(z * 0.16));

  // Route 1 pond depression
  const dPond = Math.hypot(x - POND.x, z - POND.z);
  const pondDip = Math.max(0, 1 - dPond / (POND.radius + 1.8)) * 1.45;

  // Gentle rolling meadow waves
  const waves =
    (Math.sin(x * 0.085) * Math.cos(z * 0.085) * 0.35 +
      Math.sin((x - z) * 0.05) * 0.22) *
    (1 - inVillage * 0.88) *
    (1 - summitPlateau * 0.85);

  // Outer world mountain rim beyond playable bounds
  const rimX = Math.max(0, Math.abs(x) - 84) * 0.26;
  const rimZ = Math.max(0, z - 66) * 0.24 + Math.max(0, -90 - z) * 0.28;

  // Keep roads smooth
  const roadDist = minRoadDistance(x, z);
  const roadFlatten = roadDist < 0.8 ? clamp01(1 - (roadDist + 0.4) / 1.2) : 0;

  let h = 0.1 + northClimb + badlandMesa - pondDip + waves + rimX + rimZ;
  if (summitPlateau > 0) {
    h = THREE.MathUtils.lerp(h, 4.9, summitPlateau);
  }
  if (inVillage > 0) {
    h = THREE.MathUtils.lerp(h, 0.12, inVillage * 0.85);
  }
  if (roadFlatten > 0 && z > -76) {
    const targetRoadH = 0.12 + northClimb * 0.96 + eastFactor * 0.22;
    h = THREE.MathUtils.lerp(h, targetRoadH, roadFlatten * 0.65);
  }
  return h;
}

function getEffectiveGroundHeight(x, z) {
  const terrainY = getTerrainHeight(x, z);
  if (
    Math.abs(x - BRIDGE.x) <= BRIDGE.halfW &&
    Math.abs(z - BRIDGE.z) <= BRIDGE.halfD
  ) {
    return Math.max(terrainY, BRIDGE.deckY);
  }
  return terrainY;
}

function parseFacingYaw(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const s = raw.toLowerCase();
    if (s === 'north' || s === 'n') return Math.PI;
    if (s === 'south' || s === 's') return 0;
    if (s === 'east' || s === 'e') return Math.PI * 0.5;
    if (s === 'west' || s === 'w') return -Math.PI * 0.5;
  }
  if (raw && typeof raw === 'object' && typeof raw.x === 'number' && typeof raw.z === 'number') {
    return Math.atan2(raw.x, raw.z);
  }
  return 0;
}

function createAlertSprite() {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.75, 0.75, 0.75);
  sprite.visible = false;
  return sprite;
}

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
    this.props = [];
    this.wildCreatures = [];
    this.npcEntities = [];
    this.trainerEntities = [];
    this.orbEntities = [];
    this.signEntities = [];
    this.doors = DOORS.map((d) => ({ ...d }));
    this.legendaryEntity = null;
    this.legendaryRing = null;

    this.trainer = null;
    this.trainerPos = new THREE.Vector3(0, 0, 2);
    this.trainerYaw = Math.PI; // facing -Z toward Copolla Town
    this.cameraYaw = 0;
    this.cameraDist = 14.2;
    this.cameraPitch = 1.05;

    this.keys = new Set();
    this.draggingOrbit = false;
    this.lastPointerX = 0;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this.repelStepAccum = 0;
    this.repelSteps = 0;
    this.leadLevel = 1;
    this.encounterCooldown = 0;
    this.doorCooldown = 0;
    this._guardCooldown = 0;
    this.hasStarter = true;
    this.nearShrine = false;
    this.currentZoneName = 'Copolla Town';
    this.currentPrompt = null;
    this._promptKey = '';
    this._trainerAlertPending = false;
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

    this._frameCount = 0;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
  }

  async init() {
    this._buildTerrain();
    this._buildPond();
    this._buildLedges();
    await this._populateBuildingsAndLandmarks();
    await this._populateInstancedProps();
    await this._spawnPlayer();
    await this._spawnNpcsAndTrainers();
    await this._spawnItemOrbs();
    await this._spawnWildCreatures();
    await this._spawnLegendaryMewtwojoe();
    this._bindInput();
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      this.keys.clear();
      this.draggingOrbit = false;
      this._ledgeJump = null;
    } else if (this.trainer) {
      this._snapCamera();
    }
  }

  _snapCamera() {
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

  getDoorExitPosition(roomId) {
    return getDoorExitPosition(roomId);
  }

  setTrainerPosition(x, z, yaw = Math.PI) {
    const y = getEffectiveGroundHeight(x, z);
    this.trainerPos.set(x, y, z);
    this.trainerYaw = yaw;
    this.doorCooldown = 0.85;
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }
    if (this.active) {
      this._snapCamera();
    }
  }

  resetToShrine() {
    // Respawn safely in front of Joe-Center
    this.setTrainerPosition(-11, -8.5, Math.PI);
    this.encounterCooldown = 2.5;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this._trainerAlertPending = false;
    this._ledgeJump = null;
  }

  fastTravelTo(x, z, yaw = Math.PI) {
    this.keys.clear();
    this.draggingOrbit = false;
    this._trainerAlertPending = false;
    this._ledgeJump = null;
    this.stepAccum = 0;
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

    const resolved = this._resolveCollisions(x, z, 0.52);
    this.setTrainerPosition(resolved.x, resolved.z, yaw);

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

  applyGraphicsQuality(quality = 'high') {
    const q = quality === 'balanced' ? 'balanced' : 'high';
    this.graphicsQuality = q;
    this.animCullRadius = q === 'balanced' ? 26 : 42;
    this.grassSwayEnabled = q === 'high';

    for (const instMesh of this.instancedBatches) {
      if (instMesh.userData?.defaultCastShadow) {
        instMesh.castShadow = q === 'high';
      }
    }
    if (this.pondMesh) {
      this.pondMesh.receiveShadow = q === 'high';
    }
    if (!this.grassSwayEnabled) {
      this._resetGrassSway();
    }
  }

  _resetGrassSway() {
    for (const batch of this.grassBatches) {
      const { instMesh, placements, bakedLocal } = batch;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        this._scratchDummy.position.set(p.x, p.y, p.z);
        this._scratchDummy.rotation.set(0, p.rotY || 0, 0);
        this._scratchDummy.scale.setScalar(p.scale || 1);
        this._scratchDummy.updateMatrix();
        if (bakedLocal) {
          this._scratchMat4.multiplyMatrices(this._scratchDummy.matrix, bakedLocal);
          instMesh.setMatrixAt(i, this._scratchMat4);
        } else {
          instMesh.setMatrixAt(i, this._scratchDummy.matrix);
        }
      }
      instMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _formatTrainerName(tr) {
    if (!tr) return 'Trainer';
    if (typeof trainersMod.formatTrainerName === 'function') {
      return trainersMod.formatTrainerName(tr, this.rivalName);
    }
    let name = tr.name || 'Trainer';
    if (
      (tr.id === 'rival_1' ||
        tr.id === 'rival_2' ||
        tr.usesRivalStarter ||
        tr.usesRivalEvolvedStarter) &&
      this.rivalName
    ) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    if (!tr.title) return name;
    const titleLower = tr.title.toLowerCase().trim();
    const nameLower = name.toLowerCase().trim();
    const firstWord = nameLower.split(/\s+/)[0];
    if (
      nameLower.startsWith(titleLower) ||
      titleLower.startsWith(nameLower) ||
      (firstWord && (titleLower.endsWith(firstWord) || titleLower.includes(firstWord)))
    ) {
      return name;
    }
    return `${tr.title} ${name}`;
  }

  syncWorldState({
    defeatedTrainers,
    collectedOrbs,
    hiddenItemsFound,
    omnijoeDefeated,
    playerName,
    rivalName,
    repelSteps,
    leadLevel,
    party,
    hasStarter,
  } = {}) {
    if (typeof hasStarter === 'boolean') {
      this.hasStarter = hasStarter;
    }
    if (playerName || rivalName) {
      this.setNames({ playerName, rivalName });
    }
    if (typeof repelSteps === 'number' && Number.isFinite(repelSteps)) {
      this.repelSteps = Math.max(0, Math.floor(repelSteps));
      if (this.repelSteps === 0) this.repelStepAccum = 0;
    }
    if (typeof leadLevel === 'number' && Number.isFinite(leadLevel)) {
      this.leadLevel = Math.max(1, Math.floor(leadLevel));
    } else if (Array.isArray(party) && party.length > 0) {
      const lead = party.find((c) => c && c.hp > 0) || party[0];
      if (lead && typeof lead.level === 'number') {
        this.leadLevel = Math.max(1, Math.floor(lead.level));
      }
    }
    if (defeatedTrainers) {
      const set = defeatedTrainers instanceof Set ? defeatedTrainers : new Set(defeatedTrainers);
      for (const t of this.trainerEntities) {
        t.defeated = set.has(t.data.id);
      }
    }
    if (collectedOrbs) {
      const set = collectedOrbs instanceof Set ? collectedOrbs : new Set(collectedOrbs);
      for (const o of this.orbEntities) {
        o.collected = set.has(o.data.id);
        o.inst.root.visible = !o.collected;
      }
    }
    if (hiddenItemsFound) {
      this.hiddenItemsFound =
        hiddenItemsFound instanceof Set
          ? new Set(hiddenItemsFound)
          : new Set(hiddenItemsFound);
    }
    if (typeof omnijoeDefeated === 'boolean' && this.legendaryEntity) {
      this.legendaryEntity.defeated = omnijoeDefeated;
      this.legendaryEntity.inst.root.visible = !omnijoeDefeated;
      if (this.legendaryRing) this.legendaryRing.visible = !omnijoeDefeated;
    }
  }

  markTrainerDefeated(trainerId) {
    const found = this.trainerEntities.find((t) => t.data.id === trainerId);
    if (found) found.defeated = true;
    this.encounterCooldown = 2.0;
  }

  markOrbCollected(orbId) {
    const found = this.orbEntities.find((o) => o.data.id === orbId);
    if (found) {
      found.collected = true;
      found.inst.root.visible = false;
    }
  }

  markHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this.hiddenItemsFound.add(hiddenId);
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  _getHiddenItems() {
    return Array.isArray(trainersMod.HIDDEN_ITEMS) ? trainersMod.HIDDEN_ITEMS : [];
  }

  scanHiddenItems() {
    const items = this._getHiddenItems().filter((h) => h && !this.hiddenItemsFound.has(h.id));
    if (items.length === 0) {
      return { found: false, distance: null, direction: null, item: null };
    }

    let nearest = null;
    let nearestDist = Infinity;
    for (const h of items) {
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const d = Math.hypot(hx - this.trainerPos.x, hz - this.trainerPos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = h;
      }
    }

    if (!nearest) {
      return { found: false, distance: null, direction: null, item: null };
    }

    const hx = nearest.x ?? nearest.pos?.x ?? 0;
    const hz = nearest.z ?? nearest.pos?.z ?? 0;
    const dx = hx - this.trainerPos.x;
    const dz = hz - this.trainerPos.z;
    const distance = Math.round(nearestDist * 10) / 10;

    let direction = 'Right here';
    if (nearestDist > 2.2) {
      // -Z is North, +Z is South, +X is East, -X is West
      const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const norm = ((deg % 360) + 360) % 360;
      const dirs = [
        'North',
        'Northeast',
        'East',
        'Southeast',
        'South',
        'Southwest',
        'West',
        'Northwest',
      ];
      direction = dirs[Math.round(norm / 45) % 8];
    }

    const itemY = getTerrainHeight(hx, hz) + 0.45;
    this.vfx?.spawnBurst(new THREE.Vector3(hx, itemY, hz), 'Catch', 34, 4.8, 1.15);
    if (nearestDist > 10 && nearestDist > 1e-3) {
      const ux = dx / nearestDist;
      const uz = dz / nearestDist;
      const px = this.trainerPos.x + ux * 2.4;
      const pz = this.trainerPos.z + uz * 2.4;
      this.vfx?.spawnBurst(
        new THREE.Vector3(px, getTerrainHeight(px, pz) + 0.85, pz),
        'Electric',
        16,
        3.2,
        0.7
      );
    }

    return { found: true, distance, direction, item: nearest };
  }

  markLegendaryDefeated() {
    if (this.legendaryEntity) {
      this.legendaryEntity.defeated = true;
      this.legendaryEntity.inst.root.visible = false;
    }
    if (this.legendaryRing) this.legendaryRing.visible = false;
  }

  markWildDefeated(wildRef) {
    if (!wildRef) return;
    wildRef.alive = false;
    wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
  }

  _buildTerrain() {
    const size = 216;
    const segs = 152;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cMeadow = new THREE.Color('#61b855');
    const cMeadowAlt = new THREE.Color('#4aa045');
    const cVillagePlaza = new THREE.Color('#c7bb9e');
    const cRoadMeadow = new THREE.Color('#d9c191');
    const cEmberA = new THREE.Color('#c86b3c');
    const cEmberB = new THREE.Color('#8c3d28');
    const cRoadEmber = new THREE.Color('#a66341');
    const cFrost = new THREE.Color('#e2edf8');
    const cMystic = new THREE.Color('#b69cf0');
    const cSlate = new THREE.Color('#7a8da3');
    const cRoadFrost = new THREE.Color('#cbd5e1');
    const cSand = new THREE.Color('#e2cf9f');
    const cGrassMeadow = new THREE.Color('#2d7a36');
    const cGrassEmber = new THREE.Color('#9a3412');
    const cGrassFrost = new THREE.Color('#7c3aed');
    const tmp = new THREE.Color();
    const biomeColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const n = 0.5 + 0.5 * Math.sin(x * 0.18) * Math.cos(z * 0.18);
      tmp.copy(cMeadow).lerp(cMeadowAlt, n * 0.65);

      // East Route 2 Ember Badlands blend
      const eastMix = smoothstep(14, 28, x) * (1 - smoothstep(-32, -16, z) * 0.65);
      if (eastMix > 0) {
        biomeColor.copy(cEmberA).lerp(cEmberB, n * 0.8);
        tmp.lerp(biomeColor, eastMix);
      }

      // North Route 3 Frost & Mystic Pass blend
      const northMix = smoothstep(-24, -44, z);
      if (northMix > 0) {
        const mysticWave = 0.5 + 0.5 * Math.sin(x * 0.12 + z * 0.1);
        biomeColor.copy(cSlate).lerp(cFrost, smoothstep(-34, -62, z));
        biomeColor.lerp(cMystic, mysticWave * 0.42 * smoothstep(-36, -68, z));
        tmp.lerp(biomeColor, northMix);
      }

      // Village courtyard cobble around buildings
      const inPlaza =
        Math.abs(x) < 15 && z > -22 && z < -6
          ? Math.max(
              0,
              1 -
                Math.min(
                  Math.hypot(x, z + 14) / 8,
                  Math.hypot(x + 11, z + 11) / 5.5,
                  Math.hypot(x - 11, z + 11) / 5.5
                )
            )
          : 0;
      if (inPlaza > 0.15) {
        tmp.lerp(cVillagePlaza, clamp01(inPlaza * 0.85));
      }

      // Roads
      const rd = minRoadDistance(x, z);
      if (rd < 0.75) {
        const roadMix = clamp01(1 - (rd + 0.1) / 0.85);
        const roadCol =
          northMix > 0.5 ? cRoadFrost : eastMix > 0.5 ? cRoadEmber : cRoadMeadow;
        tmp.lerp(roadCol, roadMix * 0.82);
      }

      // Pond shoreline
      const dPond = Math.hypot(x - POND.x, z - POND.z);
      if (dPond < POND.radius + 1.8) {
        tmp.lerp(cSand, 0.86);
      }

      // Wild grass patches
      for (const zone of ZONES) {
        const dz = Math.hypot(x - zone.center.x, z - zone.center.z);
        if (dz < zone.radius) {
          const zCol =
            zone.biome === 'ember'
              ? cGrassEmber
              : zone.biome === 'frost'
              ? cGrassFrost
              : cGrassMeadow;
          tmp.lerp(zCol, 0.62 * (1 - dz / zone.radius));
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildPond() {
    const geo = new THREE.CircleGeometry(POND.radius + 0.5, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.16,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
    });
    this.pondMesh = new THREE.Mesh(geo, mat);
    this.pondMesh.position.set(POND.x, -0.35, POND.z);
    this.pondMesh.receiveShadow = true;
    this.group.add(this.pondMesh);
  }

  _buildLedges() {
    for (const ledge of LEDGES) {
      const grp = new THREE.Group();
      const baseY = getTerrainHeight(ledge.x, ledge.z);
      const isFrost = ledge.z < -28;
      const isEmber = ledge.x > 16 && ledge.z > -28;

      const bodyColor = isFrost ? 0x64748b : isEmber ? 0x9a4829 : 0x7c4a2d;
      const lipColor = isFrost ? 0x94a3b8 : isEmber ? 0xb85c38 : 0x5c3721;
      const cliffColor = isFrost ? 0x334155 : isEmber ? 0x5c2414 : 0x3d2314;

      const w = ledge.halfWidth * 2;
      const bodyGeo = new THREE.BoxGeometry(w, 0.46, 0.72);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor,
        roughness: 0.92,
        flatShading: true,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.set(0, 0.16, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      grp.add(bodyMesh);

      const capGeo = new THREE.BoxGeometry(w + 0.12, 0.14, 0.84);
      const capMat = new THREE.MeshStandardMaterial({
        color: lipColor,
        roughness: 0.88,
        flatShading: true,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.set(0, 0.42, 0.04);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      grp.add(capMesh);

      // Downhill cliff face strip (+Z face) to visually cue one-way jump direction
      const cliffGeo = new THREE.BoxGeometry(w + 0.04, 0.34, 0.12);
      const cliffMat = new THREE.MeshStandardMaterial({
        color: cliffColor,
        roughness: 0.96,
        flatShading: true,
      });
      const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
      cliffMesh.position.set(0, 0.16, 0.38);
      grp.add(cliffMesh);

      grp.position.set(ledge.x, baseY - 0.06, ledge.z);
      this.group.add(grp);
    }
  }

  async _populateBuildingsAndLandmarks() {
    // Copolla Village: Research Lab, Joe-Center, Joe-Mart
    const buildings = [
      {
        url: '/models/props/lab_building.glb',
        x: 0,
        z: -21,
        height: 5.2,
        rotY: 0,
        radius: 2.9,
        fallbackColor: 0xe2e8f0,
      },
      {
        url: '/models/props/joecenter.glb',
        x: -11,
        z: -14.8,
        height: 4.8,
        rotY: 0,
        radius: 2.6,
        fallbackColor: 0xf43f5e,
      },
      {
        url: '/models/props/joemart.glb',
        x: 11,
        z: -14.8,
        height: 4.6,
        rotY: 0,
        radius: 2.4,
        fallbackColor: 0x3b82f6,
      },
    ];

    for (const b of buildings) {
      const inst = await instantiateModel(b.url, {
        targetHeight: b.height,
        fallbackColor: b.fallbackColor,
      });
      inst.root.position.set(b.x, getTerrainHeight(b.x, b.z) - 0.04, b.z);
      inst.root.rotation.y = b.rotY;
      this.group.add(inst.root);
      this.props.push(inst);
      this.obstacles.push({ x: b.x, z: b.z, radius: b.radius });
    }

    // Stylized Pallet-style Town Houses & Joe-Corner Arcade
    this._buildStylizedBuilding({
      x: -6.5,
      z: -2.5,
      width: 4.1,
      depth: 3.6,
      wallHeight: 2.35,
      roofHeight: 1.55,
      wallColor: 0xf8fafc,
      roofColor: 0xdc2626,
      trimColor: 0x1e293b,
      doorColor: 0x7c2d12,
      obstacleRadius: 2.3,
    });
    this._buildStylizedBuilding({
      x: 6.5,
      z: -2.5,
      width: 4.1,
      depth: 3.6,
      wallHeight: 2.35,
      roofHeight: 1.55,
      wallColor: 0xfef3c7,
      roofColor: 0x2563eb,
      trimColor: 0x1e293b,
      doorColor: 0x7c2d12,
      obstacleRadius: 2.3,
    });
    this._buildStylizedBuilding({
      x: 13.5,
      z: -5.0,
      width: 3.7,
      depth: 3.4,
      wallHeight: 2.55,
      roofHeight: 1.35,
      wallColor: 0xfff1f2,
      roofColor: 0xb91c1c,
      trimColor: 0xfacc15,
      doorColor: 0x312e81,
      hasNeonBand: true,
      obstacleRadius: 2.1,
    });

    // Red Welcome Door Mats at every walkable building entrance
    this._buildDoorMats();

    // Wooden Bridge across Route 1 pond edge
    const bridgeInst = await instantiateModel('/models/props/bridge.glb', {
      targetHeight: 1.05,
      fallbackColor: 0x92400e,
    });
    bridgeInst.root.position.set(BRIDGE.x, 0.02, BRIDGE.z);
    // Orient bridge along X-axis (East-West crossing)
    bridgeInst.root.rotation.y = Math.PI * 0.5;
    bridgeInst.root.scale.set(1.25, 1.0, 1.65);
    this.group.add(bridgeInst.root);
    this.props.push(bridgeInst);

    // Gym 1 Gate (-58, -24), Gym 2 Gate (60, -22), Champion Gate (0, -80.5)
    const gates = [
      { x: -58, z: -24, rotY: 0, h: 5.2, col: 0x22c55e },
      { x: 60, z: -22, rotY: 0, h: 5.2, col: 0xf59e0b },
      { x: 0, z: -80.5, rotY: 0, h: 5.6, col: 0xa855f7 },
    ];
    for (const g of gates) {
      const gate = await instantiateModel('/models/props/gym_gate.glb', {
        targetHeight: g.h,
        fallbackColor: g.col,
      });
      gate.root.position.set(g.x, getTerrainHeight(g.x, g.z) - 0.05, g.z);
      gate.root.rotation.y = g.rotY;
      this.group.add(gate.root);
      this.props.push(gate);
      // Only collide with the left/right gate pillars so center arch is walkable
      this.obstacles.push({ x: g.x - 2.3, z: g.z, radius: 0.75 });
      this.obstacles.push({ x: g.x + 2.3, z: g.z, radius: 0.75 });
    }

    // Champion Apex Summit Altar at (0, -86)
    const altar = await instantiateModel('/models/props/summit_altar.glb', {
      targetHeight: 1.75,
      fallbackColor: 0xfef08a,
    });
    const ay = getTerrainHeight(0, -86);
    altar.root.position.set(0, ay - 0.04, -86);
    this.group.add(altar.root);
    this.props.push(altar);
    this.obstacles.push({ x: 0, z: -86, radius: 1.9 });

    // Legendary halo ring around Summit Altar
    const legGeo = new THREE.RingGeometry(2.3, 2.7, 36);
    legGeo.rotateX(-Math.PI / 2);
    const legMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    this.legendaryRing = new THREE.Mesh(legGeo, legMat);
    this.legendaryRing.position.set(0, ay + 0.1, -86);
    this.group.add(this.legendaryRing);

    // Route Signs (from ROUTE_SIGNS with fallback)
    const signList =
      Array.isArray(trainersMod.ROUTE_SIGNS) && trainersMod.ROUTE_SIGNS.length > 0
        ? trainersMod.ROUTE_SIGNS
        : [
            {
              id: 'sign_r1',
              title: 'Route 1 Sign',
              x: -17.5,
              z: -2.6,
              rotY: Math.PI * 0.25,
              lines: ['Route 1 West: Verdant Meadow & Verdant Gym!'],
            },
            {
              id: 'sign_r2',
              title: 'Route 2 Sign',
              x: 17.5,
              z: -2.6,
              rotY: -Math.PI * 0.25,
              lines: ['Route 2 East: Ember Badlands & Ember Volt Gym!'],
            },
            {
              id: 'sign_r3',
              title: 'Route 3 Sign',
              x: 3.2,
              z: -23.5,
              rotY: 0,
              lines: ['Route 3 North: Frost Pass & Champion Apex Summit!'],
            },
          ];
    for (const s of signList) {
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const rotY =
        typeof s.rotY === 'number'
          ? s.rotY
          : s.yaw !== undefined
          ? parseFacingYaw(s.yaw)
          : x < -10
          ? Math.PI * 0.25
          : x > 10
          ? -Math.PI * 0.25
          : 0;
      const sign = await instantiateModel('/models/props/route_sign.glb', {
        targetHeight: 1.45,
        fallbackColor: 0xa16207,
      });
      sign.root.position.set(x, getTerrainHeight(x, z) - 0.03, z);
      sign.root.rotation.y = rotY;
      this.group.add(sign.root);
      this.props.push(sign);
      this.obstacles.push({ x, z, radius: 0.45 });
      this.signEntities.push({
        data: s,
        inst: sign,
        x,
        z,
      });
    }
  }

  async _addInstancedProp(
    url,
    placements,
    { targetHeight = 1.0, castShadow = true, receiveShadow = true, fallbackColor = 0x64748b, obstacleRadius = 0, isGrass = false } = {}
  ) {
    if (!placements || placements.length === 0) return;

    const entry = await preloadModel(url);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    if (entry.isFallback || !entry.gltf) {
      const geo = new THREE.ConeGeometry(targetHeight * 0.3, targetHeight, 6);
      geo.translate(0, targetHeight * 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        color: fallbackColor,
        roughness: 0.85,
        flatShading: true,
      });
      const instMesh = new THREE.InstancedMesh(geo, mat, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);
        if (obstacleRadius > 0) {
          this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
        }
      });
      instMesh.instanceMatrix.needsUpdate = true;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: null });
      }
      return;
    }

    const { gltf, rawBox, rawSize, rawCenter } = entry;
    const rootScene = gltf.scene || gltf.scenes[0];
    rootScene.updateMatrixWorld(true);
    const baseScale = rawSize.y > 1e-4 ? targetHeight / rawSize.y : 1.0;

    const rootInv = new THREE.Matrix4().copy(rootScene.matrixWorld).invert();
    const normMat = new THREE.Matrix4().makeTranslation(
      -rawCenter.x * baseScale,
      -rawBox.min.y * baseScale,
      -rawCenter.z * baseScale
    );
    normMat.multiply(new THREE.Matrix4().makeScale(baseScale, baseScale, baseScale));

    const childMeshes = [];
    rootScene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
        const bakedLocal = new THREE.Matrix4().multiplyMatrices(normMat, localMat);
        childMeshes.push({
          geometry: obj.geometry,
          material: obj.material,
          bakedLocal,
        });
      }
    });

    for (const cm of childMeshes) {
      const instMesh = new THREE.InstancedMesh(cm.geometry, cm.material, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, cm.bakedLocal);
        instMesh.setMatrixAt(i, mat4);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: cm.bakedLocal });
      }
    }

    if (obstacleRadius > 0) {
      for (const p of placements) {
        this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
      }
    }
  }

  _buildStylizedBuilding({
    x,
    z,
    width = 4.0,
    depth = 3.5,
    wallHeight = 2.3,
    roofHeight = 1.5,
    wallColor = 0xf8fafc,
    roofColor = 0xdc2626,
    trimColor = 0x1e293b,
    doorColor = 0x7c2d12,
    hasNeonBand = false,
    obstacleRadius = 2.2,
  }) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    // Stone plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.24, 0.22, depth + 0.24),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true })
    );
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    grp.add(plinth);

    // Main walls
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(width, wallHeight, depth),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85, flatShading: true })
    );
    walls.position.y = 0.22 + wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    // Gabled pitched roof (extruded triangle prism along Z)
    const roofShape = new THREE.Shape();
    const halfW = width * 0.5 + 0.28;
    roofShape.moveTo(-halfW, 0);
    roofShape.lineTo(0, roofHeight);
    roofShape.lineTo(halfW, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: depth + 0.44,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(depth + 0.44) * 0.5);
    const roofMat = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.72,
      flatShading: true,
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.22 + wallHeight;
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Roof trim / eaves band
    const eave = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.36, 0.14, depth + 0.36),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.75, flatShading: true })
    );
    eave.position.y = 0.22 + wallHeight - 0.04;
    grp.add(eave);

    // Front Door (+Z face)
    const frontZ = depth * 0.5 + 0.02;
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 1.56, 0.1),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.7 })
    );
    doorFrame.position.set(0, 0.22 + 0.78, frontZ);
    grp.add(doorFrame);

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.4, 0.12),
      new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.65 })
    );
    doorPanel.position.set(0, 0.22 + 0.72, frontZ + 0.02);
    grp.add(doorPanel);

    // Windows (front left/right + side windows)
    const winFrameMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.7 });
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      roughness: 0.25,
    });
    for (const wx of [-width * 0.3, width * 0.3]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.76, 0.08), winFrameMat);
      wf.position.set(wx, 0.22 + wallHeight * 0.56, frontZ);
      grp.add(wf);
      const wg = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.1), winGlassMat);
      wg.position.set(wx, 0.22 + wallHeight * 0.56, frontZ + 0.01);
      grp.add(wg);
    }

    if (hasNeonBand) {
      const neonMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.24, depth + 0.18), neonMat);
      band.position.y = 0.22 + wallHeight - 0.32;
      grp.add(band);

      const signBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.44, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0xef4444,
          emissiveIntensity: 0.45,
          roughness: 0.4,
        })
      );
      signBox.position.set(0, 0.22 + wallHeight - 0.32, frontZ + 0.08);
      grp.add(signBox);
    }

    this.group.add(grp);
    this.obstacles.push({ x, z, radius: obstacleRadius });
  }

  _buildDoorMats() {
    const borderMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.85 });
    const matFill = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
      roughness: 0.8,
    });
    for (const d of this.doors) {
      const y = getTerrainHeight(d.x, d.z) + 0.04;
      const matGrp = new THREE.Group();
      matGrp.position.set(d.x, y, d.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.92), borderMat);
      base.receiveShadow = true;
      matGrp.add(base);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.68), matFill);
      inner.position.y = 0.01;
      inner.receiveShadow = true;
      matGrp.add(inner);

      this.group.add(matGrp);
    }
  }

  _isClearOfRoadsAndLandmarks(x, z, minClearance = 3.2) {
    if (minRoadDistance(x, z) < minClearance * 0.65) return false;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.radius + 1.8) return false;
    if (Math.abs(x) < 17.5 && z > -25 && z < 9.5) return false; // keep Copolla Town plaza clean
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < 5.5) return false;
    }
    for (const zObj of ZONES) {
      if (Math.hypot(x - zObj.center.x, z - zObj.center.z) < zObj.radius + 1.0) return false;
    }
    for (const ledge of LEDGES) {
      if (
        Math.abs(x - ledge.x) < ledge.halfWidth + 1.6 &&
        Math.abs(z - ledge.z) < 2.6
      ) {
        return false;
      }
    }
    return true;
  }

  async _populateInstancedProps() {
    // 1. Tall grass clusters across all 8 Wild Zones (18 tufts each = 144 instances)
    const grassPlacements = [];
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + ((zi + i) % 3) * 0.35;
        const dist = (0.2 + ((i * 37 + zi * 13) % 100) / 132) * (zone.radius - 1.0);
        const gx = zone.center.x + Math.cos(ang) * dist;
        const gz = zone.center.z + Math.sin(ang) * dist;
        grassPlacements.push({
          x: gx,
          y: getTerrainHeight(gx, gz) - 0.04,
          z: gz,
          rotY: ang * 1.7,
          scale: 0.92 + (i % 3) * 0.12,
        });
      }
    }
    await this._addInstancedProp('/models/props/tall_grass.glb', grassPlacements, {
      targetHeight: 0.85,
      castShadow: false,
      fallbackColor: 0x16a34a,
      isGrass: true,
    });

    // 2. Oak & Pine trees (Village outskirts & Route 1 Meadow)
    const oakPlacements = [];
    const pinePlacements = [];
    for (let i = 0; i < 95; i++) {
      const angle = i * 2.39996;
      const rad = 22 + (i * 0.72);
      const x = Math.cos(angle) * rad - (i % 3 === 0 ? 18 : 0);
      const z = Math.sin(angle) * rad * 0.85 + 8;
      if (x < -86 || x > 14 || z < -28 || z > 66) continue;
      if (!this._isClearOfRoadsAndLandmarks(x, z, 3.0)) continue;
      const p = {
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: (x + z) * 0.4,
        scale: 0.88 + (i % 4) * 0.12,
      };
      if (i % 3 === 0) pinePlacements.push(p);
      else oakPlacements.push(p);
    }
    // Perimeter backdrop trees around South & West
    for (let i = 0; i < 24; i++) {
      const x = -80 + i * 7;
      const z = 44 + (i % 3) * 6;
      if (x > 16) continue;
      oakPlacements.push({ x, y: getTerrainHeight(x, z) - 0.06, z, rotY: i * 0.9, scale: 1.05 });
    }
    await this._addInstancedProp('/models/props/tree_oak.glb', oakPlacements, {
      targetHeight: 4.4,
      fallbackColor: 0x22c55e,
      obstacleRadius: 1.05,
    });
    await this._addInstancedProp('/models/props/tree_pine.glb', pinePlacements, {
      targetHeight: 4.9,
      fallbackColor: 0x15803d,
      obstacleRadius: 1.0,
    });

    // 3. Ember Badlands Cacti (Route 2 East x > 20)
    const cactusPlacements = [];
    for (let i = 0; i < 48; i++) {
      const x = 22 + ((i * 19) % 64);
      const z = -34 + ((i * 29) % 80);
      if (!this._isClearOfRoadsAndLandmarks(x, z, 2.8)) continue;
      cactusPlacements.push({
        x,
        y: getTerrainHeight(x, z) - 0.05,
        z,
        rotY: i * 1.1,
        scale: 0.85 + (i % 4) * 0.14,
      });
    }
    await this._addInstancedProp('/models/props/cactus_ember.glb', cactusPlacements, {
      targetHeight: 2.5,
      fallbackColor: 0xea580c,
      obstacleRadius: 0.65,
    });

    // 4. Snow Pines (Route 3 Frost & Mystic Pass z < -32)
    const snowPinePlacements = [];
    for (let i = 0; i < 42; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (9 + ((i * 11) % 34));
      const z = -32 - ((i * 17) % 58);
      if (!this._isClearOfRoadsAndLandmarks(x, z, 2.8)) continue;
      snowPinePlacements.push({
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: i * 0.7,
        scale: 0.88 + (i % 3) * 0.15,
      });
    }
    await this._addInstancedProp('/models/props/pine_snow.glb', snowPinePlacements, {
      targetHeight: 4.6,
      fallbackColor: 0xcbd5e1,
      obstacleRadius: 1.0,
    });

    // 5. Mystic Crystal Pillars (Route 3 & Apex Summit)
    const crystalCoords = [
      [-8, -46], [9, -48], [-18, -56], [19, -58], [-10, -68], [11, -68],
      [-7, -83], [7, -83], [-5, -89], [5, -89], [-20, -42], [22, -46],
    ];
    const crystalPlacements = crystalCoords.map(([x, z], i) => ({
      x,
      y: getTerrainHeight(x, z) - 0.05,
      z,
      rotY: i * 0.8,
      scale: 0.9 + (i % 3) * 0.14,
    }));
    await this._addInstancedProp('/models/props/crystal_pillar.glb', crystalPlacements, {
      targetHeight: 2.7,
      fallbackColor: 0xa855f7,
      obstacleRadius: 0.7,
    });

    // 6. Boulders across all 3 routes
    const rockCoords = [
      [24, -10], [34, 14], [42, -14], [54, 8], [68, -12], [72, 16],
      [-22, -10], [-30, 22], [-50, 8], [-64, -12], [-48, -24],
      [-16, -34], [16, -34], [-9, -60], [10, -62],
    ];
    const rockPlacements = rockCoords.map(([x, z], i) => ({
      x,
      y: getTerrainHeight(x, z) - 0.05,
      z,
      rotY: i * 1.3,
      scale: 0.85 + (i % 3) * 0.22,
    }));
    await this._addInstancedProp('/models/props/rock_prop.glb', rockPlacements, {
      targetHeight: 1.45,
      fallbackColor: 0x78716c,
      obstacleRadius: 0.85,
    });

    // 7. Village Wooden Fences
    const fencePlacements = [
      // South village border with central gap at x=0
      ...[-13, -10, -7, -4, 4, 7, 10, 13].map((x) => ({
        x,
        y: getTerrainHeight(x, 8) - 0.02,
        z: 8,
        rotY: 0,
        scale: 1,
      })),
      // West village edge (gap around z=0 for Route 1 road)
      ...[-16, -13, -10, -7, 5].map((z) => ({
        x: -16,
        y: getTerrainHeight(-16, z) - 0.02,
        z,
        rotY: Math.PI * 0.5,
        scale: 1,
      })),
      // East village edge (gap around z=0 for Route 2 road & clear of Joe-Corner)
      ...[-16, -13, -10, 5].map((z) => ({
        x: 16.5,
        y: getTerrainHeight(16.5, z) - 0.02,
        z,
        rotY: Math.PI * 0.5,
        scale: 1,
      })),
    ];
    await this._addInstancedProp('/models/props/fence.glb', fencePlacements, {
      targetHeight: 1.05,
      fallbackColor: 0x92400e,
      obstacleRadius: 0.75,
    });
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainerPos.set(0, getEffectiveGroundHeight(0, 2), 2);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');
    this.group.add(this.trainer.root);
  }

  async _spawnNpcsAndTrainers() {
    const npcList = Array.isArray(NPCS) ? NPCS : Object.values(NPCS || {});
    for (const npc of npcList) {
      if (npc?.interiorId) continue;
      const x = npc.x ?? npc.pos?.x ?? 0;
      const z = npc.z ?? npc.pos?.z ?? 0;
      const y = getTerrainHeight(x, z);
      const yaw = parseFacingYaw(npc.yaw ?? npc.facing ?? 0);
      const inst = await instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
        targetHeight: 1.6,
        fallbackColor: 0x38bdf8,
      });
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = yaw;
      inst.play('Idle');
      this.group.add(inst.root);
      this.obstacles.push({ x, z, radius: 0.6 });

      let kind = npc.kind || npc.role || 'npc';
      if (npc.id === 'nurse_joe') kind = 'heal';
      else if (npc.id === 'mart_clerk') kind = 'shop';

      this.npcEntities.push({
        data: npc,
        kind,
        inst,
        x,
        y,
        z,
        yaw,
      });
    }

    const trainerList = Array.isArray(TRAINERS) ? TRAINERS : Object.values(TRAINERS || {});
    for (const tr of trainerList) {
      if (tr?.interiorId) continue;
      const x = tr.x ?? tr.pos?.x ?? 0;
      const z = tr.z ?? tr.pos?.z ?? 0;
      const y = getTerrainHeight(x, z);
      const yaw = parseFacingYaw(tr.yaw ?? tr.facing ?? 0);
      const inst = await instantiateModel(tr.modelUrl || '/models/npcs/trainer_scout.glb', {
        targetHeight: 1.62,
        fallbackColor: 0xf43f5e,
      });
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = yaw;
      inst.play('Idle');
      this.group.add(inst.root);
      this.obstacles.push({ x, z, radius: 0.62 });

      const alertSprite = createAlertSprite();
      alertSprite.position.set(0, 2.15, 0);
      inst.root.add(alertSprite);

      const isBoss = Boolean(tr.badge || tr.isGymLeader || tr.isChampion);
      const sightRange =
        typeof tr.sightRange === 'number' ? tr.sightRange : isBoss ? 0 : 7.0;

      this.trainerEntities.push({
        data: tr,
        inst,
        alertSprite,
        alertTimer: 0,
        x,
        y,
        z,
        yaw,
        sightRange,
        isBoss,
        defeated: false,
      });
    }
  }

  async _spawnItemOrbs() {
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (let i = 0; i < orbList.length; i++) {
      const orb = orbList[i];
      const x = orb.x ?? orb.pos?.x ?? 0;
      const z = orb.z ?? orb.pos?.z ?? 0;
      const y = getTerrainHeight(x, z);
      const inst = await instantiateModel('/models/props/item_orb.glb', {
        targetHeight: 0.58,
        fallbackColor: 0xfacc15,
      });
      inst.root.position.set(x, y + 0.08, z);
      this.group.add(inst.root);
      this.orbEntities.push({
        data: orb,
        inst,
        x,
        baseY: y + 0.08,
        z,
        phase: i * 0.9,
        collected: false,
      });
    }
  }

  async _spawnWildCreatures() {
    // Spawn 16 wandering animated wild Joe-creatures (2 per zone across all 8 zones)
    const offsets = [
      [-1.8, 1.4],
      [2.0, -1.5],
    ];
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      for (let k = 0; k < 2; k++) {
        const spId = zone.pool[(zi + k) % zone.pool.length];
        if (!SPECIES[spId]) continue;
        const [dx, dz] = offsets[k];
        await this._createWildInstance(zone, spId, zone.center.x + dx, zone.center.z + dz);
      }
    }
  }

  async _createWildInstance(zone, speciesId, x, z) {
    const spec = SPECIES[speciesId];
    const inst = await instantiateModel(spec.modelUrl, {
      targetHeight: spec.targetHeight || 1.0,
    });
    const y = getTerrainHeight(x, z);
    inst.root.position.set(x, y, z);
    inst.play('Idle');
    this.group.add(inst.root);

    const level =
      zone.levelRange[0] +
      Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));

    const wild = {
      zone,
      speciesId,
      level,
      inst,
      pos: new THREE.Vector3(x, y, z),
      target: new THREE.Vector3(x, 0, z),
      waitTimer: 1 + Math.random() * 2.5,
      moving: false,
      respawnTimer: 0,
      alive: true,
    };
    this.wildCreatures.push(wild);
    return wild;
  }

  async _spawnLegendaryMewtwojoe() {
    const spec = SPECIES.omnijoe;
    const x = 0;
    const z = -86;
    const baseY = getTerrainHeight(x, z) + 1.25;
    const inst = await instantiateModel(spec?.modelUrl || '/models/creatures/omnijoe.glb', {
      targetHeight: spec?.targetHeight || 1.72,
      fallbackColor: 0xfef08a,
    });
    inst.root.position.set(x, baseY, z);
    inst.play('Idle');
    this.group.add(inst.root);

    this.legendaryEntity = {
      speciesId: 'omnijoe',
      level: 18,
      inst,
      x,
      baseY,
      z,
      defeated: false,
    };
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyF' && this.currentPrompt && !this._trainerAlertPending) {
        this.interact();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  interact() {
    if (!this.currentPrompt || this._trainerAlertPending) return;
    this.keys.clear();
    if (this.currentPrompt.kind === 'door' && this.currentPrompt.door) {
      this.doorCooldown = 0.85;
      this.callbacks.onEnterInterior?.(this.currentPrompt.door);
      return;
    }
    if (this.callbacks.onInteract) {
      this.callbacks.onInteract(this.currentPrompt);
    } else if (this.currentPrompt.kind === 'heal') {
      this.callbacks.onHealAtShrine?.();
    }
  }

  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this._guardCooldown = Math.max(0, this._guardCooldown - dt);

    // Player movement (locked briefly during trainer `!` alert or mid-ledge-hop)
    if (this._ledgeJump) {
      const j = this._ledgeJump;
      j.t += dt / j.duration;
      if (j.t >= 1) {
        this.trainerPos.set(j.endX, j.endY, j.endZ);
        this._ledgeJump = null;
        this.trainer.play('Idle');
        this.vfx?.spawnBurst(
          this.trainerPos.clone().add(new THREE.Vector3(0, 0.25, 0)),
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
        this.trainer.play('Run', { timeScale: 1.1 });
      }
    } else if (!this._trainerAlertPending) {
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const moveSpeed = sprinting ? 10.2 : 6.2;

      const camFwdX = -Math.sin(this.cameraYaw);
      const camFwdZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);

      let mx = camFwdX * forward + camRightX * strafe;
      let mz = camFwdZ * forward + camRightZ * strafe;
      const len = Math.hypot(mx, mz);

      if (len > 0.01) {
        mx /= len;
        mz /= len;

        const nx = this.trainerPos.x + mx * moveSpeed * dt;
        const nz = this.trainerPos.z + mz * moveSpeed * dt;
        const hopLedge = this._checkLedgeHop(
          this.trainerPos.x,
          this.trainerPos.z,
          nx,
          nz,
          mx,
          mz
        );

        if (hopLedge) {
          const clampedX = THREE.MathUtils.clamp(
            this.trainerPos.x,
            hopLedge.x - hopLedge.halfWidth + 0.45,
            hopLedge.x + hopLedge.halfWidth - 0.45
          );
          const landTarget = this._resolveCollisions(
            clampedX,
            hopLedge.z + 1.45,
            0.52,
            true
          );
          this._ledgeJump = {
            startX: this.trainerPos.x,
            startY: this.trainerPos.y,
            startZ: this.trainerPos.z,
            endX: landTarget.x,
            endY: getEffectiveGroundHeight(landTarget.x, landTarget.z),
            endZ: landTarget.z,
            t: 0,
            duration: 0.42,
          };
          this.trainerYaw = Math.atan2(hopLedge.dirX, hopLedge.dirZ);
          this.trainer.play('Run', { timeScale: 1.15 });
          audio.playLedgeHop?.();
        } else {
          let targetX = nx;
          let targetZ = nz;
          let guardTriggered = false;
          if (!this.hasStarter && (nx < -14.0 || nx > 14.0 || nz < -22.0 || nz > 7.5)) {
            targetX = THREE.MathUtils.clamp(nx, -13.4, 13.4);
            targetZ = THREE.MathUtils.clamp(nz, -21.2, 6.8);
            guardTriggered = true;
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.52);
          const movedDist = Math.hypot(
            resolved.x - this.trainerPos.x,
            resolved.z - this.trainerPos.z
          );

          this.trainerPos.x = resolved.x;
          this.trainerPos.z = resolved.z;
          this.trainerPos.y = getEffectiveGroundHeight(this.trainerPos.x, this.trainerPos.z);

          const targetYaw = Math.atan2(mx, mz);
          let diff = targetYaw - this.trainerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.trainerYaw += diff * Math.min(1, dt * 20);

          this.trainer.play(sprinting ? 'Run' : 'Walk', {
            timeScale: sprinting ? 1.15 : 1.0,
          });

          if (guardTriggered) {
            this.keys.clear();
            if (this._guardCooldown <= 0) {
              this._guardCooldown = 1.6;
              this.trainer.root.position.copy(this.trainerPos);
              this.trainer.root.rotation.y = this.trainerYaw;
              this.trainer.play('Idle');
              this.callbacks.onNoStarterBlocked?.();
              return;
            }
          }

          // Cumulative walking distance step tracker (every 1.8m -> Daycare XP + Poison tick)
          if (movedDist > 0) {
            this.stepAccum += movedDist;
            while (this.stepAccum >= 1.8) {
              this.stepAccum -= 1.8;
              this.callbacks.onPlayerStep?.();
            }
          }

          // Tall grass Repel step tracking & random encounter roll
          const zone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
          if (zone && movedDist > 0 && this.repelSteps > 0) {
            this.repelStepAccum += movedDist;
            while (this.repelStepAccum >= 1.8 && this.repelSteps > 0) {
              this.repelStepAccum -= 1.8;
              this.repelSteps = Math.max(0, this.repelSteps - 1);
              this.callbacks.onRepelStep?.(this.repelSteps);
              if (this.repelSteps === 0) {
                this.repelStepAccum = 0;
                this.callbacks.onRepelWoreOff?.();
                break;
              }
            }
          }
          if (zone && this.encounterCooldown <= 0) {
            this.grassStepAccum += movedDist;
            if (this.grassStepAccum > 5.8) {
              this.grassStepAccum = 0;
              if (Math.random() < 0.62) {
                const validPool = zone.pool.filter((id) => Boolean(SPECIES[id]));
                if (validPool.length > 0) {
                  const spId = validPool[Math.floor(Math.random() * validPool.length)];
                  const lvl =
                    zone.levelRange[0] +
                    Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));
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
          } else if (!zone) {
            this.grassStepAccum = Math.max(0, this.grassStepAccum - dt * 1.5);
          }
        }
      } else {
        this.trainer.play('Idle');
      }
    } else {
      this.trainer.play('Idle');
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    this._frameCount = (this._frameCount + 1) | 0;
    const cullRadius = this.animCullRadius;
    const cullSq = cullRadius * cullRadius;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;

    // Gentle tall grass sway within 26m in 'high' graphics mode (zero allocations)
    if (this.grassSwayEnabled && (this._frameCount & 1) === 0 && this.grassBatches.length > 0) {
      for (let bi = 0; bi < this.grassBatches.length; bi++) {
        const batch = this.grassBatches[bi];
        const { instMesh, placements, bakedLocal } = batch;
        let touched = false;
        for (let i = 0; i < placements.length; i++) {
          const p = placements[i];
          const gdx = p.x - px;
          const gdz = p.z - pz;
          if (gdx * gdx + gdz * gdz > 676) continue;
          touched = true;
          const sway = Math.sin(elapsed * 2.5 + p.x * 0.65 + p.z * 0.5) * 0.08;
          this._scratchDummy.position.set(p.x, p.y, p.z);
          this._scratchDummy.rotation.set(sway * 0.5, p.rotY || 0, sway);
          this._scratchDummy.scale.setScalar(p.scale || 1);
          this._scratchDummy.updateMatrix();
          if (bakedLocal) {
            this._scratchMat4.multiplyMatrices(this._scratchDummy.matrix, bakedLocal);
            instMesh.setMatrixAt(i, this._scratchMat4);
          } else {
            instMesh.setMatrixAt(i, this._scratchDummy.matrix);
          }
        }
        if (touched) {
          instMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // Pulse Apex Summit ring
    if (this.legendaryRing && this.legendaryRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 2.8) * 0.08;
      this.legendaryRing.scale.set(pulse, pulse, 1);
    }

    // Check building Door Mats (stepping onto a red welcome mat enters interior)
    if (this.doorCooldown <= 0 && !this._trainerAlertPending) {
      for (const d of this.doors) {
        if (Math.hypot(px - d.x, pz - d.z) < 0.85) {
          this.doorCooldown = 0.85;
          this.keys.clear();
          this.callbacks.onEnterInterior?.(d);
          return;
        }
      }
    }

    // Update NPCs & Trainers (distance-culled AnimationMixer beyond 42m) + Trainer Line-of-Sight Detection
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      if (dx * dx + dz * dz <= cullSq) {
        n.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        n.inst.update(dt * 4);
      }
    }
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      const dx = px - t.x;
      const dz = pz - t.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= cullSq || t.alertTimer > 0) {
        t.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        t.inst.update(dt * 4);
      }

      if (t.alertTimer > 0) {
        t.alertTimer -= dt;
        if (t.alertTimer <= 0) t.alertSprite.visible = false;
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
          if (dot > 0.72) {
            this._triggerTrainerSightAlert(t);
            return;
          }
        }
      }
    }

    // Animate collectible item orbs
    for (const o of this.orbEntities) {
      if (o.collected) continue;
      o.inst.root.position.y = o.baseY + Math.sin(elapsed * 3.0 + o.phase) * 0.12;
      o.inst.root.rotation.y = elapsed * 1.4 + o.phase;
    }

    // Animate floating Legendary Mewtwojoe on Summit Altar (distance-culled)
    if (this.legendaryEntity && !this.legendaryEntity.defeated) {
      const ldx = this.legendaryEntity.x - px;
      const ldz = this.legendaryEntity.z - pz;
      if (ldx * ldx + ldz * ldz <= cullSq) {
        this.legendaryEntity.inst.root.position.y =
          this.legendaryEntity.baseY + Math.sin(elapsed * 2.2) * 0.2;
        this.legendaryEntity.inst.root.rotation.y = Math.sin(elapsed * 0.6) * 0.35;
        this.legendaryEntity.inst.update(dt);
      } else if ((this._frameCount & 3) === 0) {
        this.legendaryEntity.inst.update(dt * 4);
      }
    }

    // Proximity interaction prompt (NPCs, Trainers, Item Orbs, Legendary Mewtwojoe)
    this._updateInteractionPrompt();

    // Update Zone label
    const activeZone = this._getZoneAt(px, pz);
    const zoneLabel = this._computeZoneLabel(activeZone);
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures (distance-culled AnimationMixer beyond 42m)
    let nearestWildLabel = null;
    let nearestDist = 999;

    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        w.respawnTimer -= dt;
        if (w.respawnTimer <= 0) {
          w.alive = true;
          w.pos.set(
            w.zone.center.x + (Math.random() - 0.5) * 3.6,
            0,
            w.zone.center.z + (Math.random() - 0.5) * 3.6
          );
          w.pos.y = getTerrainHeight(w.pos.x, w.pos.z);
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        }
        continue;
      }

      if (w.moving) {
        const dx = w.target.x - w.pos.x;
        const dz = w.target.z - w.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          w.moving = false;
          w.waitTimer = 1.6 + Math.random() * 2.8;
          w.inst.play('Idle');
        } else {
          const spd = 1.65;
          w.pos.x += (dx / d) * spd * dt;
          w.pos.z += (dz / d) * spd * dt;
          w.pos.y = getTerrainHeight(w.pos.x, w.pos.z);
          w.inst.root.position.copy(w.pos);
          w.inst.root.rotation.y = Math.atan2(dx, dz);
          w.inst.play('Walk');
        }
      } else {
        w.waitTimer -= dt;
        w.inst.play('Idle');
        if (w.waitTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * (w.zone.radius - 1.4);
          w.target.set(
            w.zone.center.x + Math.cos(ang) * r,
            0,
            w.zone.center.z + Math.sin(ang) * r
          );
          w.moving = true;
        }
      }

      const wdx = w.pos.x - px;
      const wdz = w.pos.z - pz;
      const dSq = wdx * wdx + wdz * wdz;
      if (dSq <= cullSq) {
        w.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        w.inst.update(dt * 4);
      }

      if (dSq < 33.64) {
        const dTrainer = Math.sqrt(dSq);
        if (dTrainer < 5.8 && dTrainer < nearestDist) {
          nearestDist = dTrainer;
          const spName = SPECIES[w.speciesId]?.name || w.speciesId;
          nearestWildLabel = `Wild ${spName} (Lv.${w.level})`;
        }
        if (dTrainer < 1.35 && this.encounterCooldown <= 0 && !this._trainerAlertPending) {
          this.encounterCooldown = 3.0;
          this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
          return;
        }
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

    // Smooth third-person follow camera (reusing scratch Vector3)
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
    this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 8.5));
    this.camera.lookAt(
      px,
      this.trainerPos.y + 1.15,
      pz
    );
  }

  _triggerTrainerSightAlert(t) {
    this._trainerAlertPending = true;
    this.keys.clear();
    t.alertSprite.visible = true;
    t.alertTimer = 1.2;
    t.inst.root.rotation.y = Math.atan2(this.trainerPos.x - t.x, this.trainerPos.z - t.z);
    t.inst.play('Challenge', { loop: THREE.LoopOnce });
    audio.playAlert?.();
    if (!audio.playAlert) audio.playEncounter?.();

    const displayName = this._formatTrainerName(t.data);
    this.callbacks.onInteractionPrompt?.({
      kind: 'alert',
      id: t.data.id,
      label: `! ${displayName} spotted you!`,
    });

    setTimeout(() => {
      this._trainerAlertPending = false;
      this.encounterCooldown = 2.5;
      t.alertSprite.visible = false;
      t.inst.play('Idle');
      this.callbacks.onTriggerTrainerBattle?.(t.data);
    }, 650);
  }

  _updateInteractionPrompt() {
    let best = null;
    let bestDist = 3.4;

    // 1. Heal / Shop / Friendly NPCs
    for (const n of this.npcEntities) {
      const d = Math.hypot(this.trainerPos.x - n.x, this.trainerPos.z - n.z);
      if (d < bestDist) {
        bestDist = d;
        const label =
          n.kind === 'heal'
            ? 'Heal Party & Open PC Box (Joe-Center)'
            : n.kind === 'shop'
            ? 'Shop at Joe-Mart'
            : n.kind === 'trade'
            ? `Trade with ${n.data.name || 'Trader Joe'}`
            : n.kind === 'daycare'
            ? `Visit Joe-Daycare (${n.data.name || 'Daycare Joe'})`
            : n.kind === 'slots'
            ? `Play Joe-Corner Slots (${n.data.name || 'Dealer Joe'})`
            : `Talk to ${n.data.name || 'NPC'}`;
        best = {
          kind: n.kind,
          id: n.data.id,
          label,
          npc: n.data,
        };
      }
    }

    // 2. Trainers / Gym Leaders / Champion
    for (const t of this.trainerEntities) {
      const d = Math.hypot(this.trainerPos.x - t.x, this.trainerPos.z - t.z);
      if (d < bestDist) {
        bestDist = d;
        const titleName = this._formatTrainerName(t.data);
        best = {
          kind: 'trainer',
          id: t.data.id,
          label: t.defeated ? `Talk to ${titleName}` : `Challenge ${titleName}`,
          trainer: t.data,
          defeated: t.defeated,
        };
      }
    }

    // 3. Collectible Item Orbs
    for (const o of this.orbEntities) {
      if (o.collected) continue;
      const d = Math.hypot(this.trainerPos.x - o.x, this.trainerPos.z - o.z);
      if (d < Math.min(bestDist, 2.7)) {
        bestDist = d;
        const itemName = ITEMS?.[o.data.itemId]?.name || o.data.itemId;
        const qty = o.data.qty ?? o.data.quantity ?? 1;
        best = {
          kind: 'item',
          id: o.data.id,
          label: `Pick up ${qty > 1 ? `${qty}x ` : ''}${itemName}`,
          orb: o.data,
        };
      }
    }

    // 3b. Hidden Items (invisible until within 2.2m or scanned with Joe-Finder)
    for (const h of this._getHiddenItems()) {
      if (!h || this.hiddenItemsFound.has(h.id)) continue;
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const d = Math.hypot(this.trainerPos.x - hx, this.trainerPos.z - hz);
      if (d < Math.min(bestDist, 2.2)) {
        bestDist = d;
        best = {
          kind: 'hidden_item',
          id: h.id,
          label: 'Pick up Hidden Item',
          item: h,
          hiddenItem: h,
        };
      }
    }

    // 3c. Readable Route Signs
    for (const s of this.signEntities) {
      const d = Math.hypot(this.trainerPos.x - s.x, this.trainerPos.z - s.z);
      if (d < Math.min(bestDist, 2.8)) {
        bestDist = d;
        best = {
          kind: 'sign',
          id: s.data.id || `sign_${Math.round(s.x)}_${Math.round(s.z)}`,
          label: 'Read Sign',
          sign: s.data,
        };
      }
    }

    // 3d. Building Door Mats (press F near door to enter)
    for (const d of this.doors) {
      const dist = Math.hypot(this.trainerPos.x - d.x, this.trainerPos.z - d.z);
      if (dist < Math.min(bestDist, 2.1)) {
        bestDist = dist;
        best = {
          kind: 'door',
          id: d.doorId,
          label: `Enter ${d.label}`,
          door: d,
        };
      }
    }

    // 4. Legendary Mewtwojoe on Apex Summit Altar
    if (this.legendaryEntity && !this.legendaryEntity.defeated) {
      const d = Math.hypot(
        this.trainerPos.x - this.legendaryEntity.x,
        this.trainerPos.z - this.legendaryEntity.z
      );
      if (d < 4.0) {
        best = {
          kind: 'legendary',
          id: 'omnijoe',
          label: 'Challenge Legendary Lv.18 Mewtwojoe!',
          speciesId: 'omnijoe',
          level: 18,
        };
      }
    }

    const nearHeal = best?.kind === 'heal';
    if (nearHeal !== this.nearShrine) {
      this.nearShrine = nearHeal;
      this.callbacks.onShrineProximity?.(nearHeal);
    }

    const nextKey = best ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}` : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  }

  _computeZoneLabel(activeZone) {
    if (activeZone) return activeZone.name;
    const x = this.trainerPos.x;
    const z = this.trainerPos.z;
    if (z < -72) return 'Champion Apex Summit';
    if (z < -30) return 'Route 3 · Frost & Mystic Pass';
    if (x < -16) return 'Route 1 · Verdant Meadow';
    if (x > 16) return 'Route 2 · Ember Badlands';
    if (Math.hypot(x + 11, z + 11) < 5) return 'Copolla Joe-Center';
    if (Math.hypot(x - 11, z + 11) < 5) return 'Copolla Joe-Mart';
    return 'Copolla Town';
  }

  _getZoneAt(x, z) {
    for (const zone of ZONES) {
      if (Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
        return zone;
      }
    }
    return null;
  }

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    if (mz <= 0.25) return null;
    for (const ledge of LEDGES) {
      if (Math.abs(nx - ledge.x) > ledge.halfWidth + 0.1) continue;
      const approachBoundary = ledge.z - (ledge.thickness + 0.56);
      if (pz < ledge.z - 0.05 && pz >= ledge.z - 1.35 && nz >= approachBoundary) {
        return ledge;
      }
    }
    return null;
  }

  _resolveCollisions(x, z, playerRad, ignoreLedges = false) {
    let rx = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, x));
    let rz = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, z));

    const onBridgeCorridor =
      Math.abs(rx - BRIDGE.x) <= BRIDGE.halfW + 0.6 &&
      Math.abs(rz - BRIDGE.z) <= BRIDGE.halfD - 0.15;

    if (onBridgeCorridor && Math.abs(rx - BRIDGE.x) <= BRIDGE.halfW - 0.15) {
      // Keep player safely inside wooden bridge rails when crossing water
      rz = Math.max(
        BRIDGE.z - (BRIDGE.halfD - 0.35),
        Math.min(BRIDGE.z + (BRIDGE.halfD - 0.35), rz)
      );
    } else {
      // Keep out of deep pond water
      const pdx = rx - POND.x;
      const pdz = rz - POND.z;
      const pd = Math.hypot(pdx, pdz);
      const minPond = POND.radius + playerRad - 0.5;
      if (pd < minPond && pd > 1e-4) {
        rx = POND.x + (pdx / pd) * minPond;
        rz = POND.z + (pdz / pd) * minPond;
      }
    }

    if (!ignoreLedges) {
      for (const ledge of LEDGES) {
        if (Math.abs(rx - ledge.x) <= ledge.halfWidth + playerRad * 0.55) {
          const minZDist = ledge.thickness + playerRad;
          if (Math.abs(rz - ledge.z) < minZDist) {
            rz =
              this.trainerPos.z >= ledge.z
                ? ledge.z + minZDist
                : ledge.z - minZDist;
          }
        }
      }
    }

    for (const obs of this.obstacles) {
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + playerRad;
      if (d < minD && d > 1e-4) {
        rx = obs.x + (dx / d) * minD;
        rz = obs.z + (dz / d) * minD;
      }
    }
    return { x: rx, z: rz };
  }

  getMinimapState() {
    return {
      worldBounds: WORLD_BOUNDS,
      player: {
        x: this.trainerPos.x,
        z: this.trainerPos.z,
        yaw: this.trainerYaw,
      },
      zones: ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
      })),
      landmarks: LANDMARKS,
      roads: ROADS,
      pond: POND,
      trainers: this.trainerEntities.map((t) => ({
        id: t.data.id,
        name: t.data.name,
        x: t.x,
        z: t.z,
        isBoss: t.isBoss,
        defeated: t.defeated,
      })),
      orbs: this.orbEntities
        .filter((o) => !o.collected)
        .map((o) => ({ id: o.data.id, x: o.x, z: o.z })),
    };
  }
}
