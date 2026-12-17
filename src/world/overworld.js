import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';
import {
  KANTO_ENCOUNTER_ZONES,
  getEncounterZoneById,
  rollPokeredEncounter,
} from '../data/kantoEncounters.js';
import {
  WORLD_BOUNDS,
  HM_REQUIREMENTS,
  KANTO_TOWNS,
  KANTO_BRIDGES,
  KANTO_SEA_ROUTES,
  KANTO_ROADS,
  KANTO_LEDGES,
  KANTO_CUT_BUSHES,
  KANTO_WORLD_GATES,
  KANTO_DOORS,
  KANTO_LANDMARKS,
} from '../data/kantoMapData.js';
import * as trainersMod from '../data/trainers.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../engine/audio.js';

const {
  NPCS = {},
  TRAINERS = {},
  ITEM_ORBS = [],
  HIDDEN_ITEMS = [],
  ROUTE_SIGNS = [],
  STATIC_ENCOUNTERS = [],
  STORY_NPCS = [],
} = trainersMod;

export const ZONES = KANTO_ENCOUNTER_ZONES;
export { WORLD_BOUNDS };
export const DOORS = KANTO_DOORS;
export const LEDGES = KANTO_LEDGES;

const SEA_Y = -0.55;
const HARBOR_PIER = {
  id: 'pier_ss_anne',
  points: [[35, 28.2], [35, 33.4]],
  halfWidth: 1.75,
  deckY: 0.35,
};

export function getDoorExitPosition(doorOrRoomId) {
  const door =
    KANTO_DOORS.find((d) => d.doorId === doorOrRoomId) ||
    KANTO_DOORS.find((d) => d.roomId === doorOrRoomId);
  if (door) {
    return { x: door.exitX, z: door.exitZ, yaw: door.exitYaw ?? 0 };
  }
  return { x: -77, z: 50, yaw: Math.PI };
}

const FALLBACK_STATICS = [
  { id: 'static_snorlax_r16', aliasId: 'static_snorlax', speciesId: 'snorlaxjoe', name: 'Snorlajoe', level: 30, x: -32, z: -35, zone: 'Route 16 · Cycling Road Gate' },
  { id: 'static_snorlax_r12', speciesId: 'snorlaxjoe', name: 'Snorlajoe', level: 30, x: 91, z: 26, zone: 'Route 12 · Silence Bridge' },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function mergeGeoParts(parts) {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < parts.length; i++) {
    if (normalized[i] !== parts[i]) normalized[i].dispose();
    parts[i].dispose();
  }
  return merged;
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
  for (let ri = 0; ri < KANTO_ROADS.length; ri++) {
    const r = KANTO_ROADS[ri];
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i];
      const [bx, bz] = r.points[i + 1];
      const d = distToSegment(x, z, ax, az, bx, bz) - r.width;
      if (d < minD) minD = d;
    }
  }
  return minD;
}

function getBridgeAt(x, z) {
  for (let bi = 0; bi < KANTO_BRIDGES.length; bi++) {
    const b = KANTO_BRIDGES[bi];
    for (let i = 0; i < b.points.length - 1; i++) {
      const [ax, az] = b.points[i];
      const [bx, bz] = b.points[i + 1];
      if (distToSegment(x, z, ax, az, bx, bz) <= b.halfWidth) {
        return b;
      }
    }
  }
  return null;
}

function getHarborPierAt(x, z) {
  for (let i = 0; i < HARBOR_PIER.points.length - 1; i++) {
    const [ax, az] = HARBOR_PIER.points[i];
    const [bx, bz] = HARBOR_PIER.points[i + 1];
    if (distToSegment(x, z, ax, az, bx, bz) <= HARBOR_PIER.halfWidth) {
      return HARBOR_PIER;
    }
  }
  return null;
}

function computeSeaMask(x, z) {
  // Southern Kanto Sea (south of z = 83; sandy beach at Fuchsia launch z = 83)
  let sea = smoothstep(82.5, 88.0, z);

  // Western Bay (Route 21 sea corridor between Pallet south beach z=60 and Cinnabar beach z=94, plus west of Cycling Road)
  const r21Sea =
    smoothstep(-93, -88, x) *
    (1 - smoothstep(-66, -61, x)) *
    smoothstep(61.0, 66.0, z) *
    (1 - smoothstep(86, 92, z));
  const westBay =
    smoothstep(-65, -59, x) *
    (1 - smoothstep(-51, -46, x)) *
    smoothstep(24, 30, z) *
    (1 - smoothstep(78, 84, z));
  sea = Math.max(sea, r21Sea, westBay);

  // Vermilion Harbor / Bay (keep shore z <= 29.5 dry for pier approach)
  const vermilionBay =
    smoothstep(22, 27, x) *
    (1 - smoothstep(61, 66, x)) *
    smoothstep(29.5, 34.5, z) *
    (1 - smoothstep(66, 72, z));
  sea = Math.max(sea, vermilionBay);

  // Eastern Coastal Sea (east of Fuchsia/Silence Bridge)
  const eastSea = smoothstep(83, 89, x) * smoothstep(28, 34, z);
  const southEastBay = smoothstep(46, 54, x) * smoothstep(78, 85, z);
  sea = Math.max(sea, eastSea, southEastBay);

  // Cerulean River separating Cerulean Cave Isle from Route 4/Cerulean City (spanned by Nugget Bridge at x=35)
  // Sandy launch beaches at (33, -84) and (24, -90)
  const ceruleanMoat =
    smoothstep(10, 14, x) *
    (1 - smoothstep(36, 39, x)) *
    smoothstep(-96, -92, z) *
    (1 - smoothstep(-85.5, -83.2, z));
  sea = Math.max(sea, ceruleanMoat * 0.96);

  // Route 10 River channel between Route 9/10 mainland (~x=94) and Power Plant Isle (~x=105), z in [-58..-44]
  const route10River =
    smoothstep(93.8, 95.8, x) *
    (1 - smoothstep(112, 115.5, x)) *
    smoothstep(-59.5, -57.0, z) *
    (1 - smoothstep(-44.5, -42.0, z));
  sea = Math.max(sea, route10River * 0.96);

  // Land islands & sandy launch shores rising out of the sea
  const cinnabarDist = Math.hypot(x + 77, z - 105);
  const cinnabarIsland = 1 - smoothstep(12.6, 16.2, cinnabarDist);

  const seafoamDist = Math.hypot(x + 38, z - 105);
  const seafoamIsland = 1 - smoothstep(9.8, 13.0, seafoamDist);

  const silenceDist = Math.hypot(x - 77, z - 56);
  const silenceIsland = 1 - smoothstep(8.8, 12.0, silenceDist);

  const ceruleanCaveDist = Math.hypot(x - 21, z + 93);
  const ceruleanCaveIsland = 1 - smoothstep(4.2, 6.4, ceruleanCaveDist);

  const powerPlantDist = Math.hypot(x - 106.5, z + 50.5);
  const powerPlantIsle = 1 - smoothstep(4.2, 6.5, powerPlantDist);

  // Protect Rock Tunnel South cave bank around (95.5, -47.5)
  const rockTunnelBank = 1 - smoothstep(3.2, 5.2, Math.hypot(x - 95.5, z + 47.5));

  // Keep Cycling Road land strip dry along its southern curve near (-21, 77)
  const cyclingLand =
    smoothstep(-47, -42, x) *
    (1 - smoothstep(-14, -10, x)) *
    smoothstep(70, 74, z) *
    (1 - smoothstep(80, 84, z));

  const landProtect = Math.max(
    cinnabarIsland,
    seafoamIsland,
    silenceIsland,
    ceruleanCaveIsland,
    powerPlantIsle,
    rockTunnelBank,
    cyclingLand
  );
  return clamp01(sea * (1 - landProtect));
}

export function getTerrainHeight(x, z) {
  const seaMask = computeSeaMask(x, z);

  // Flat city pads
  let cityFlat = 0;
  for (let i = 0; i < KANTO_TOWNS.length; i++) {
    const tc = KANTO_TOWNS[i];
    const d = Math.hypot(x - tc.x, z - tc.z);
    if (d < tc.r + 3) {
      cityFlat = Math.max(cityFlat, 1 - smoothstep(tc.r * 0.65, tc.r + 3, d));
    }
  }

  // Indigo Plateau & Victory Road highland climb (x < -92, z < 4)
  const indigoFactor = (1 - smoothstep(-95, -88, x)) * smoothstep(2, -72, z);
  const indigoClimb = indigoFactor * 2.6;

  // Mt. Moon / Route 3 / Rock Tunnel highland ripples
  const mtMoon = Math.max(0, 1 - Math.hypot(x + 21, z + 77) / 14) * 0.85;
  const rockTunnel = Math.max(0, 1 - Math.hypot(x - 91, z + 56) / 13) * 0.75;

  // Northern & Side Mountain Rim (only on land borders, never in southern ocean)
  const northRim = Math.max(0, -106 - z) * 0.34;
  const westRim = z < 45 ? Math.max(0, -112 - x) * 0.32 : 0;
  const eastRim = z < 32 ? Math.max(0, x - 112) * 0.32 : 0;

  // Gentle rolling landscape waves
  const waves =
    (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.18 +
      Math.sin((x - z) * 0.045) * 0.12) *
    (1 - cityFlat * 0.9) *
    (1 - seaMask);

  let h = 0.34 + indigoClimb + mtMoon + rockTunnel + northRim + westRim + eastRim + waves;

  // Smooth roads
  const roadDist = minRoadDistance(x, z);
  if (roadDist < 1.2 && seaMask < 0.35) {
    const roadFlatten = clamp01(1 - (roadDist + 0.2) / 1.4);
    const targetRoadH = 0.26 + indigoClimb * 0.92 + mtMoon * 0.7 + rockTunnel * 0.7;
    h = THREE.MathUtils.lerp(h, targetRoadH, roadFlatten * 0.72);
  }

  if (cityFlat > 0) {
    const cityH = x < -92 && z < -60 ? 2.8 : 0.24;
    h = THREE.MathUtils.lerp(h, cityH, cityFlat * 0.88);
  }

  // Dip underwater in ocean/bay regions
  if (seaMask > 0) {
    h = THREE.MathUtils.lerp(h, -1.25, seaMask);
  }

  return h;
}

function getEffectiveGroundHeight(x, z, surfActive = false) {
  const terrainY = getTerrainHeight(x, z);
  const deck = getBridgeAt(x, z) || getHarborPierAt(x, z);
  if (deck) {
    return Math.max(terrainY, deck.deckY);
  }
  if (surfActive && terrainY < SEA_Y + 0.08) {
    return Math.max(terrainY, SEA_Y + 0.08);
  }
  return terrainY;
}

function canWalkAt(x, z, surfActive = false) {
  if (surfActive) return true;
  if (getBridgeAt(x, z) || getHarborPierAt(x, z)) return true;
  return getTerrainHeight(x, z) >= -0.22;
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
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.78, 0.78, 0.78);
  sprite.renderOrder = 999;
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
    this.storyEntities = [];
    this.storyFlags = new Set();
    this.trainerEntities = [];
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
    this.doors = KANTO_DOORS.map((d) => ({ ...d }));
    this.legendaryEntity = null;
    this.legendaryRing = null;

    this.trainer = null;
    this.trainerPos = new THREE.Vector3(-77, 0, 50);
    this.trainerYaw = Math.PI; // facing North toward Pallet Town & Route 1
    this.cameraYaw = 0;
    this.cameraDist = 21.5;
    this.cameraPitch = 1.04;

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

    this._frameCount = 0;
    this._camDesiredPos = new THREE.Vector3();
    this._scratchDummy = new THREE.Object3D();
    this._scratchMat4 = new THREE.Matrix4();
    this._archGeos = new Map();
    this._archMats = new Map();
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
    const {
      roughness = 0.82,
      metalness = 0.0,
      flatShading = false,
      emissive = 0x000000,
      emissiveIntensity = 0.0,
      transparent = false,
      opacity = 1.0,
    } = opts;
    const key = `std:${color}:${roughness}:${metalness}:${flatShading ? 1 : 0}:${emissive}:${emissiveIntensity}:${transparent ? 1 : 0}:${opacity}`;
    return this._cachedMat(
      key,
      () =>
        new THREE.MeshStandardMaterial({
          color,
          roughness,
          metalness,
          flatShading,
          emissive,
          emissiveIntensity,
          transparent,
          opacity,
        })
    );
  }

  async init() {
    this._buildTerrain();
    this._buildWater();
    this._buildSeaBridges();
    this._buildLedges();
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
    this._bindInput();
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      this.keys.clear();
      this.draggingOrbit = false;
      this._ledgeJump = null;
      this._clearTrainerApproach();
    } else if (this.trainer) {
      this._snapCamera();
    }
  }

  _snapCamera() {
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
    if (this.active) {
      this._snapCamera();
    }
  }

  resetToShrine() {
    // Respawn safely in front of Viridian Joe-Center
    this.setTrainerPosition(-84, 11.5, 0);
    this.encounterCooldown = 2.5;
    this.stepAccum = 0;
    this.grassStepAccum = 0;
    this._clearTrainerApproach();
    this._ledgeJump = null;
  }

  fastTravelTo(x, z, yaw = Math.PI) {
    this.keys.clear();
    this.draggingOrbit = false;
    this._clearTrainerApproach();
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
    if (this.rivalName) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    if (!tr.title) return name;
    return `${tr.title} ${name}`;
  }

  setBikeActive(active) {
    this.bikeActive = Boolean(active);
    if (this.bikeActive && this.surfActive) {
      this.surfActive = false;
      this._surfEnteredWater = false;
      if (this.surfboardMesh) this.surfboardMesh.visible = false;
      if (this.surfRippleMesh) this.surfRippleMesh.visible = false;
    }
  }

  setSurfActive(active) {
    const next = Boolean(active);
    this.surfActive = next;
    if (next) {
      this.bikeActive = false;
      const curTerrainY = getTerrainHeight(this.trainerPos.x, this.trainerPos.z);
      if (curTerrainY < -0.18 && !getBridgeAt(this.trainerPos.x, this.trainerPos.z)) {
        this._surfEnteredWater = true;
      } else {
        this._surfEnteredWater = false;
        // Nudge onto adjacent water along facing direction if launching from shoreline
        const fx = Math.sin(this.trainerYaw);
        const fz = Math.cos(this.trainerYaw);
        for (const dist of [1.1, 1.8, 2.5, 3.2]) {
          const wx = this.trainerPos.x + fx * dist;
          const wz = this.trainerPos.z + fz * dist;
          if (getTerrainHeight(wx, wz) < -0.22 && !getBridgeAt(wx, wz)) {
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
  }

  _isWorldGateBlocked(gate) {
    if (!gate) return false;
    const cond = gate.flagOrCondition;
    if (!cond) return false;
    if (cond === 'hasStarter') return !this.hasStarter;
    if (cond === 'badges>=8') return this.badges.size < 8;
    if (cond === 'hallOfFame') return !this.hallOfFame;
    if (cond.endsWith('_badge')) return !this.badges.has(cond);
    return !this.storyFlags.has(cond);
  }

  _refreshWorldGates() {
    for (const g of this.worldGateEntities) {
      const blocked = this._isWorldGateBlocked(g.data);
      g.blocked = blocked;
      if (g.group) g.group.visible = blocked;
    }
  }

  markCutBushCleared(id) {
    if (!id) return;
    this.cutBushesCleared.add(id);
    const found = this.cutBushEntities.find((b) => b.id === id);
    if (found) {
      found.cleared = true;
      if (found.mesh) found.mesh.visible = false;
      const gy = getEffectiveGroundHeight(found.x, found.z);
      this.vfx?.spawnBurst(new THREE.Vector3(found.x, gy + 0.65, found.z), 'Grass', 26, 4.2, 0.55);
      audio.playSlash?.() ?? audio.playHit?.() ?? audio.playSelect?.();
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  syncWorldState({
    defeatedTrainers,
    collectedOrbs,
    hiddenItemsFound,
    defeatedStatics,
    storyFlags,
    omnijoeDefeated,
    playerName,
    rivalName,
    repelSteps,
    leadLevel,
    party,
    hasStarter,
    badges,
    keyItems,
    cutBushesCleared,
    surfActive,
    bikeActive,
    hallOfFame,
  } = {}) {
    if (typeof hasStarter === 'boolean') {
      this.hasStarter = hasStarter;
    }
    if (typeof hallOfFame === 'boolean') {
      this.hallOfFame = hallOfFame;
    }
    if (badges) {
      this.badges = badges instanceof Set ? new Set(badges) : new Set(badges);
    }
    if (keyItems) {
      this.keyItems = keyItems instanceof Set ? new Set(keyItems) : new Set(keyItems);
    }
    if (cutBushesCleared) {
      this.cutBushesCleared =
        cutBushesCleared instanceof Set
          ? new Set(cutBushesCleared)
          : new Set(cutBushesCleared);
      for (const b of this.cutBushEntities) {
        b.cleared = this.cutBushesCleared.has(b.id);
        if (b.mesh) b.mesh.visible = !b.cleared;
      }
    }
    if (typeof bikeActive === 'boolean') {
      this.setBikeActive(bikeActive);
    }
    if (typeof surfActive === 'boolean') {
      this.setSurfActive(surfActive);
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
    if (defeatedStatics) {
      const set = defeatedStatics instanceof Set ? defeatedStatics : new Set(defeatedStatics);
      this.defeatedStatics = new Set(set);
      for (const s of this.staticEntities) {
        const isDef = set.has(s.id) || Boolean(s.aliasId && set.has(s.aliasId));
        s.defeated = isDef;
        s.inst.root.visible = !isDef;
      }
      if (this.legendaryRing) {
        this.legendaryRing.visible = !set.has('static_mewtwo');
      }
    }
    if (storyFlags) {
      const set = storyFlags instanceof Set ? storyFlags : new Set(storyFlags);
      this.storyFlags = new Set(set);
      for (const st of this.storyEntities) {
        const done = Boolean(st.storyFlag && set.has(st.storyFlag));
        st.collected = done;
        if (st.isPedestal && st.inst?.root) {
          st.inst.root.visible = !done;
        }
      }
    }
    this._refreshWorldGates();
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
    if (typeof omnijoeDefeated === 'boolean') {
      if (omnijoeDefeated) {
        this.markStaticDefeated('static_mewtwo');
      } else if (!defeatedStatics) {
        this.defeatedStatics.delete('static_mewtwo');
        const m2 = this.staticEntities.find((s) => s.id === 'static_mewtwo');
        if (m2) {
          m2.defeated = false;
          m2.inst.root.visible = true;
        }
        if (this.legendaryRing) this.legendaryRing.visible = true;
      }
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

  markStaticDefeated(staticId) {
    if (!staticId) return;
    this.defeatedStatics.add(staticId);
    const found = this.staticEntities.find(
      (s) => s.id === staticId || s.aliasId === staticId
    );
    if (found) {
      found.defeated = true;
      found.inst.root.visible = false;
      this.defeatedStatics.add(found.id);
      if (found.aliasId) this.defeatedStatics.add(found.aliasId);
    }
    if (staticId === 'static_mewtwo') {
      if (this.legendaryEntity) this.legendaryEntity.defeated = true;
      if (this.legendaryRing) this.legendaryRing.visible = false;
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  }

  markLegendaryDefeated() {
    this.markStaticDefeated('static_mewtwo');
  }

  _getHiddenItems() {
    return Array.isArray(HIDDEN_ITEMS) && HIDDEN_ITEMS.length > 0
      ? HIDDEN_ITEMS
      : Array.isArray(trainersMod.HIDDEN_ITEMS)
      ? trainersMod.HIDDEN_ITEMS
      : [];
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

    const itemY = getEffectiveGroundHeight(hx, hz) + 0.45;
    this.vfx?.spawnBurst(new THREE.Vector3(hx, itemY, hz), 'Catch', 34, 4.8, 1.15);
    if (nearestDist > 10 && nearestDist > 1e-3) {
      const ux = dx / nearestDist;
      const uz = dz / nearestDist;
      const px = this.trainerPos.x + ux * 2.4;
      const pz = this.trainerPos.z + uz * 2.4;
      this.vfx?.spawnBurst(
        new THREE.Vector3(px, getEffectiveGroundHeight(px, pz) + 0.85, pz),
        'Electric',
        16,
        3.2,
        0.7
      );
    }

    return { found: true, distance, direction, item: nearest };
  }

  markWildDefeated(wildRef) {
    if (!wildRef) return;
    wildRef.alive = false;
    wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
  }

  _buildTerrain() {
    const size = 244;
    const segs = 160;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cMeadow = new THREE.Color('#5cb85c');
    const cMeadowAlt = new THREE.Color('#449d44');
    const cForest = new THREE.Color('#2f7a3e');
    const cCityPlaza = new THREE.Color('#cfc6b0');
    const cRoad = new THREE.Color('#dec89a');
    const cRoadRock = new THREE.Color('#b6b1a6');
    const cRock = new THREE.Color('#8c7a6b');
    const cVolcano = new THREE.Color('#9c4432');
    const cSand = new THREE.Color('#e8d5a3');
    const cFrost = new THREE.Color('#dce8f5');
    const cMystic = new THREE.Color('#8f7ac7');
    const cGrassMeadow = new THREE.Color('#2c7a38');
    const cGrassForest = new THREE.Color('#1f612d');
    const cGrassRock = new THREE.Color('#826846');
    const cGrassCave = new THREE.Color('#5b5470');
    const cGrassEmber = new THREE.Color('#a6542d');
    const cGrassFrost = new THREE.Color('#6f49b5');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const n = 0.5 + 0.5 * Math.sin(x * 0.16) * Math.cos(z * 0.16);
      tmp.copy(cMeadow).lerp(cMeadowAlt, n * 0.65);

      // Viridian Forest deep green
      const vfMix = 1 - smoothstep(10, 18, Math.hypot(x + 77, z + 38));
      if (vfMix > 0) tmp.lerp(cForest, vfMix * 0.72);

      // Northern mountains / Mt. Moon / Rock Tunnel / Route 3 & 9 rocky tones
      const rockMix = Math.max(
        smoothstep(-62, -88, z) * (1 - smoothstep(10, 48, x)) * 0.65,
        1 - smoothstep(8, 16, Math.hypot(x + 21, z + 77)),
        1 - smoothstep(8, 16, Math.hypot(x - 91, z + 56)),
        smoothstep(-102, -114, z)
      );
      if (rockMix > 0) tmp.lerp(cRock, clamp01(rockMix) * 0.75);

      // Indigo Plateau royal slate/stone
      const indigoMix = (1 - smoothstep(-94, -86, x)) * smoothstep(0, -68, z);
      if (indigoMix > 0) tmp.lerp(cRoadRock, indigoMix * 0.78);

      // Cinnabar volcanic stone
      const cinnabarMix = 1 - smoothstep(7, 14, Math.hypot(x + 77, z - 105));
      if (cinnabarMix > 0) tmp.lerp(cVolcano, cinnabarMix * 0.55);

      // Seafoam icy snow
      const seafoamMix = 1 - smoothstep(5, 11, Math.hypot(x + 38, z - 105));
      if (seafoamMix > 0) tmp.lerp(cFrost, seafoamMix * 0.85);

      // Lavender & Cerulean Cave mystic tint
      const mysticMix = Math.max(
        1 - smoothstep(7, 14, Math.hypot(x - 91, z + 30)),
        1 - smoothstep(6, 12, Math.hypot(x - 21, z + 92))
      );
      if (mysticMix > 0) tmp.lerp(cMystic, mysticMix * 0.48);

      // City Plazas
      for (let ti = 0; ti < KANTO_TOWNS.length; ti++) {
        const tc = KANTO_TOWNS[ti];
        const td = Math.hypot(x - tc.x, z - tc.z);
        if (td < tc.r) {
          tmp.lerp(cCityPlaza, clamp01(1 - td / tc.r) * 0.75);
        }
      }

      // Roads
      const rd = minRoadDistance(x, z);
      if (rd < 0.75 && y >= -0.2) {
        const roadMix = clamp01(1 - (rd + 0.1) / 0.85);
        tmp.lerp(rockMix > 0.45 || indigoMix > 0.45 ? cRoadRock : cRoad, roadMix * 0.8);
      }

      // Sandy beaches near coastal sea transitions
      const seaMask = computeSeaMask(x, z);
      if (seaMask > 0.04 && seaMask < 0.58) {
        const sandMix = 1 - Math.abs(seaMask - 0.3) / 0.3;
        tmp.lerp(cSand, clamp01(sandMix) * 0.88);
      }

      // Wild encounter tall-grass patches (matching explicit grassPatches when present)
      for (let zi = 0; zi < ZONES.length; zi++) {
        const zone = ZONES[zi];
        if (zone.isWater) continue;
        const zCol =
          zone.biome === 'forest'
            ? cGrassForest
            : zone.biome === 'rock'
            ? cGrassRock
            : zone.biome === 'cave'
            ? cGrassCave
            : zone.biome === 'ember'
            ? cGrassEmber
            : zone.biome === 'frost'
            ? cGrassFrost
            : cGrassMeadow;
        const patches = zone.grassPatches;
        if (Array.isArray(patches) && patches.length > 0) {
          for (let pi = 0; pi < patches.length; pi++) {
            const p = patches[pi];
            const dx = Math.abs(x - p.x) / Math.max(0.5, p.hw + 0.6);
            const dz = Math.abs(z - p.z) / Math.max(0.5, p.hd + 0.6);
            const boxD = Math.max(dx, dz);
            if (boxD < 1.0) {
              tmp.lerp(zCol, 0.62 * (1 - boxD * 0.4));
            }
          }
        } else {
          const dz = Math.hypot(x - zone.center.x, z - zone.center.z);
          if (dz < zone.radius) {
            tmp.lerp(zCol, 0.58 * (1 - dz / zone.radius));
          }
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

  _buildWater() {
    const geo = new THREE.PlaneGeometry(250, 250, 16, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.84,
    });
    this.pondMesh = new THREE.Mesh(geo, mat);
    this.pondMesh.position.set(0, SEA_Y, 0);
    this.pondMesh.receiveShadow = this.graphicsQuality === 'high';
    this.group.add(this.pondMesh);
  }

  _buildSeaBridges() {
    const deckMat = this._stdMat(0xa16207, { roughness: 0.86, flatShading: true });
    const plankAltMat = this._stdMat(0x92400e, { roughness: 0.88, flatShading: true });
    const cleatMat = this._stdMat(0x78350f, { roughness: 0.9, flatShading: true });
    const railMat = this._stdMat(0x713f12, { roughness: 0.88, flatShading: true });
    const pilingMat = this._stdMat(0x5c3721, { roughness: 0.92, flatShading: true });
    const capMat = this._stdMat(0x451a03, { roughness: 0.82, flatShading: true });
    const lanternFrameMat = this._stdMat(0x1e293b, { roughness: 0.65, metalness: 0.25 });
    const lanternGlowMat = this._stdMat(0xfef08a, {
      roughness: 0.25,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.82,
    });

    const postGeo = this._cachedGeo('bridge:post', () => new THREE.CylinderGeometry(0.095, 0.115, 0.94, 6));
    const postCapGeo = this._cachedGeo('bridge:postCap', () => {
      const g = new THREE.ConeGeometry(0.145, 0.1, 4);
      g.rotateY(Math.PI * 0.25);
      return g;
    });
    const pilingGeo = this._cachedGeo('bridge:piling', () => new THREE.CylinderGeometry(0.15, 0.22, 1.55, 7));
    const lanternRoofGeo = this._cachedGeo('bridge:lanternRoof', () => {
      const g = new THREE.ConeGeometry(0.16, 0.11, 4);
      g.rotateY(Math.PI * 0.25);
      return g;
    });

    for (const bridge of KANTO_BRIDGES) {
      const w = bridge.halfWidth * 2;
      const spanW = w - 0.18;
      const braceSpan = spanW - 0.08;
      const braceLen = Math.hypot(braceSpan, 0.62);
      const braceAngle = Math.atan2(0.62, braceSpan);
      const braceGeo = this._cachedGeo(`bridge:brace:${braceLen.toFixed(2)}`, () =>
        new THREE.BoxGeometry(braceLen, 0.085, 0.085)
      );
      const tieGeo = this._boxGeo(braceSpan + 0.1, 0.11, 0.13);

      for (let i = 0; i < bridge.points.length - 1; i++) {
        const [ax, az] = bridge.points[i];
        const [bx, bz] = bridge.points[i + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;

        const cx = (ax + bx) * 0.5;
        const cz = (az + bz) * 0.5;
        const yaw = Math.atan2(dx, dz);

        const segGrp = new THREE.Group();
        segGrp.position.set(cx, bridge.deckY, cz);
        segGrp.rotation.y = yaw;

        // Structural under-deck base & side timber stringers (top surface stays at y = 0)
        const deckBase = new THREE.Mesh(this._boxGeo(w - 0.12, 0.18, len + 0.9), cleatMat);
        deckBase.position.y = -0.11;
        deckBase.castShadow = true;
        deckBase.receiveShadow = true;
        segGrp.add(deckBase);

        // Cross-plank wooden deck striping & cleats
        const plankCount = Math.max(2, Math.floor((len + 0.6) / 0.65));
        const plankStep = (len + 0.6) / plankCount;
        const plankGeo = this._boxGeo(spanW, 0.024, Math.min(0.54, plankStep * 0.86));
        const cleatStripGeo = this._boxGeo(spanW - 0.08, 0.02, 0.06);
        for (let k = 0; k < plankCount; k++) {
          const pz = -(len + 0.6) * 0.5 + (k + 0.5) * plankStep;
          const plank = new THREE.Mesh(plankGeo, k % 2 === 0 ? deckMat : plankAltMat);
          plank.position.set(0, -0.012, pz);
          plank.receiveShadow = true;
          segGrp.add(plank);
          if (k % 3 === 0) {
            const cleat = new THREE.Mesh(cleatStripGeo, cleatMat);
            cleat.position.set(0, -0.008, pz + plankStep * 0.45);
            cleat.receiveShadow = true;
            segGrp.add(cleat);
          }
        }

        for (const side of [-1, 1]) {
          const rx = side * (bridge.halfWidth - 0.07);

          const stringer = new THREE.Mesh(this._boxGeo(0.22, 0.26, len + 0.88), railMat);
          stringer.position.set(side * (bridge.halfWidth - 0.08), -0.15, 0);
          stringer.castShadow = true;
          stringer.receiveShadow = true;
          segGrp.add(stringer);

          const curb = new THREE.Mesh(this._boxGeo(0.14, 0.14, len + 0.52), railMat);
          curb.position.set(rx, 0.07, 0);
          curb.castShadow = true;
          segGrp.add(curb);

          const midRail = new THREE.Mesh(this._boxGeo(0.09, 0.07, len + 0.46), deckMat);
          midRail.position.set(rx, 0.42, 0);
          midRail.castShadow = true;
          segGrp.add(midRail);

          const topRail = new THREE.Mesh(this._boxGeo(0.14, 0.1, len + 0.46), railMat);
          topRail.position.set(rx, 0.78, 0);
          topRail.castShadow = true;
          segGrp.add(topRail);
        }

        const postCount = Math.max(2, Math.floor(len / 5.5));
        const midPostIdx = Math.floor(postCount / 2);
        for (let pi = 0; pi <= postCount; pi++) {
          const pz = -len * 0.5 + (pi / postCount) * len;
          const hasLantern = pi === 0 || pi === postCount || (postCount >= 4 && pi === midPostIdx);

          for (const side of [-1, 1]) {
            const rx = side * (bridge.halfWidth - 0.07);

            const post = new THREE.Mesh(postGeo, railMat);
            post.position.set(rx, 0.41, pz);
            post.castShadow = true;
            segGrp.add(post);

            const collar = new THREE.Mesh(this._boxGeo(0.24, 0.06, 0.24), capMat);
            collar.position.set(rx, 0.88, pz);
            segGrp.add(collar);

            if (hasLantern) {
              const lBase = new THREE.Mesh(this._boxGeo(0.18, 0.04, 0.18), lanternFrameMat);
              lBase.position.set(rx, 0.93, pz);
              segGrp.add(lBase);

              const lGlass = new THREE.Mesh(this._boxGeo(0.14, 0.17, 0.14), lanternGlowMat);
              lGlass.position.set(rx, 1.035, pz);
              segGrp.add(lGlass);

              const lRoof = new THREE.Mesh(lanternRoofGeo, lanternFrameMat);
              lRoof.position.set(rx, 1.165, pz);
              segGrp.add(lRoof);
            } else {
              const cap = new THREE.Mesh(postCapGeo, capMat);
              cap.position.set(rx, 0.96, pz);
              segGrp.add(cap);
            }

            // Tapered pier piling extending deep into the water
            const piling = new THREE.Mesh(pilingGeo, pilingMat);
            piling.position.set(side * (bridge.halfWidth - 0.12), -0.92, pz);
            segGrp.add(piling);
          }

          // Under-deck horizontal tie beam & X cross-braces at each pier bent
          const tie = new THREE.Mesh(tieGeo, pilingMat);
          tie.position.set(0, -0.52, pz);
          segGrp.add(tie);

          for (const dir of [-1, 1]) {
            const brace = new THREE.Mesh(braceGeo, capMat);
            brace.position.set(0, -0.58, pz);
            brace.rotation.z = dir * braceAngle;
            segGrp.add(brace);
          }
        }

        this.group.add(segGrp);
      }
    }
  }

  _buildLedges() {
    const buttressGeo = this._cachedGeo('ledge:buttress', () => {
      const g = new THREE.CylinderGeometry(0.15, 0.25, 0.36, 5);
      g.scale(1.0, 1.0, 0.65);
      return g;
    });

    for (const ledge of KANTO_LEDGES) {
      const grp = new THREE.Group();
      const baseY = getTerrainHeight(ledge.x, ledge.z);
      const isRock = ledge.z < -40 || ledge.x < -88;

      const baseColor = isRock ? 0x334155 : 0x3d2314;
      const bodyColor = isRock ? 0x475569 : 0x6b3e24;
      const strataColor = isRock ? 0x64748b : 0x7c4a2d;
      const lipColor = isRock ? 0x94a3b8 : 0x5c8a3a;
      const trimColor = isRock ? 0xcbd5e1 : 0x84cc16;

      const baseMat = this._stdMat(baseColor, { roughness: 0.96, flatShading: true });
      const bodyMat = this._stdMat(bodyColor, { roughness: 0.93, flatShading: true });
      const strataMat = this._stdMat(strataColor, { roughness: 0.9, flatShading: true });
      const lipMat = this._stdMat(lipColor, { roughness: 0.86, flatShading: true });
      const trimMat = this._stdMat(trimColor, { roughness: 0.82, flatShading: true });

      const w = ledge.halfWidth * 2;

      // Stepped stratified cliff base
      const step1 = new THREE.Mesh(this._boxGeo(w + 0.24, 0.14, 0.94), baseMat);
      step1.position.set(0, 0.07, 0.04);
      step1.castShadow = true;
      step1.receiveShadow = true;
      grp.add(step1);

      const step2 = new THREE.Mesh(this._boxGeo(w + 0.1, 0.18, 0.78), bodyMat);
      step2.position.set(0, 0.22, 0.0);
      step2.castShadow = true;
      step2.receiveShadow = true;
      grp.add(step2);

      const step3 = new THREE.Mesh(this._boxGeo(w + 0.02, 0.14, 0.7), strataMat);
      step3.position.set(0, 0.36, -0.02);
      step3.castShadow = true;
      step3.receiveShadow = true;
      grp.add(step3);

      // Boulder/earth buttress ribs along the south-facing cliff face
      const ribCount = Math.max(4, Math.round(w / 0.95));
      for (let ri = 0; ri < ribCount; ri++) {
        const t = ribCount === 1 ? 0.5 : ri / (ribCount - 1);
        const rx = -w * 0.44 + t * (w * 0.88);
        const rib = new THREE.Mesh(buttressGeo, ri % 2 === 0 ? bodyMat : baseMat);
        const s = 0.86 + ((ri * 37) % 10) * 0.026;
        rib.position.set(rx, 0.2, 0.38);
        rib.scale.set(s, 0.92 + (ri % 3) * 0.08, s);
        rib.castShadow = true;
        rib.receiveShadow = true;
        grp.add(rib);
      }

      // Overhanging beveled turf/stone top lip
      const bevelUnder = new THREE.Mesh(this._boxGeo(w + 0.16, 0.07, 0.86), strataMat);
      bevelUnder.position.set(0, 0.43, 0.06);
      bevelUnder.castShadow = true;
      grp.add(bevelUnder);

      const capMesh = new THREE.Mesh(this._boxGeo(w + 0.24, 0.09, 0.92), lipMat);
      capMesh.position.set(0, 0.495, 0.08);
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      grp.add(capMesh);

      // Subtle directional jump-lip trim & south edge notches
      const jumpTrim = new THREE.Mesh(this._boxGeo(w + 0.18, 0.04, 0.08), trimMat);
      jumpTrim.position.set(0, 0.46, 0.51);
      grp.add(jumpTrim);

      const notchGeo = this._boxGeo(0.24, 0.035, 0.08);
      const notchCount = 3;
      for (let ni = 0; ni < notchCount; ni++) {
        const nx = (ni - 1) * (w * 0.3);
        const notch = new THREE.Mesh(notchGeo, trimMat);
        notch.position.set(nx, 0.49, 0.53);
        grp.add(notch);
      }

      grp.position.set(ledge.x, baseY - 0.06, ledge.z);
      grp.rotation.y = Math.atan2(ledge.dirX || 0, ledge.dirZ ?? 1);
      this.group.add(grp);
    }
  }

  _buildCaveEntrance(lm) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(lm.x, lm.z) - 0.06;
    grp.position.set(lm.x, baseY, lm.z);

    const isIce = lm.id.includes('seafoam');
    const isCrystal = lm.id.includes('cerulean_cave');
    const isEarth = lm.id.includes('diglett');

    const rockDarkMat = this._stdMat(
      isIce ? 0x475569 : isCrystal ? 0x3b0764 : isEarth ? 0x5c3721 : 0x334155,
      { roughness: 0.94, flatShading: true }
    );
    const rockMidMat = this._stdMat(
      isIce ? 0x94a3b8 : isCrystal ? 0x6d28d9 : isEarth ? 0x854d0e : 0x57534e,
      { roughness: 0.9, flatShading: true }
    );
    const rockTopMat = this._stdMat(
      isIce ? 0xe0f2fe : isCrystal ? 0xa855f7 : isEarth ? 0xa16207 : 0x78716c,
      { roughness: 0.86, flatShading: true }
    );
    const voidMat = this._stdMat(0x090d16, { roughness: 0.98 });
    const torchMat = this._stdMat(0xfef08a, {
      emissive: isIce ? 0x38bdf8 : isCrystal ? 0xc084fc : 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const postMat = this._stdMat(0x451a03, { roughness: 0.88, flatShading: true });

    // Layered craggy rock mound
    const base = new THREE.Mesh(this._boxGeo(4.3, 1.35, 3.2), rockDarkMat);
    base.position.y = 0.675;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const mid = new THREE.Mesh(this._boxGeo(3.6, 1.15, 2.7), rockMidMat);
    mid.position.set(0, 1.82, -0.1);
    mid.castShadow = true;
    mid.receiveShadow = true;
    grp.add(mid);

    const peak = new THREE.Mesh(this._boxGeo(2.3, 0.72, 1.9), rockTopMat);
    peak.position.set(0, 2.68, -0.15);
    peak.castShadow = true;
    grp.add(peak);

    // Flanking stone buttresses
    for (const sx of [-1, 1]) {
      const boulder = new THREE.Mesh(this._boxGeo(1.05, 1.9, 2.9), rockMidMat);
      boulder.position.set(sx * 1.48, 0.95, 0.14);
      boulder.castShadow = true;
      grp.add(boulder);

      const post = new THREE.Mesh(this._boxGeo(0.16, 1.2, 0.16), postMat);
      post.position.set(sx * 1.15, 0.6, 1.66);
      grp.add(post);

      const lantern = new THREE.Mesh(this._boxGeo(0.22, 0.22, 0.22), torchMat);
      lantern.position.set(sx * 1.15, 1.26, 1.66);
      grp.add(lantern);
    }

    // Arched dark cavern portal facing +Z
    const archLint = new THREE.Mesh(this._boxGeo(2.15, 0.38, 0.52), rockDarkMat);
    archLint.position.set(0, 1.72, 1.45);
    grp.add(archLint);

    const caveVoid = new THREE.Mesh(this._boxGeo(1.62, 1.56, 0.42), voidMat);
    caveVoid.position.set(0, 0.78, 1.44);
    grp.add(caveVoid);

    this.group.add(grp);
    this.obstacles.push({ x: lm.x, z: lm.z, hw: 2.05, hd: 1.6 });
  }

  _buildUndergroundPortal(lm) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(lm.x, lm.z) - 0.04;
    grp.position.set(lm.x, baseY, lm.z);

    const brickMat = this._stdMat(0xb91c1c, { roughness: 0.86, flatShading: true });
    const trimMat = this._stdMat(0x94a3b8, { roughness: 0.82, flatShading: true });
    const roofMat = this._stdMat(0x166534, { roughness: 0.74, flatShading: true });
    const stepMat = this._stdMat(0x475569, { roughness: 0.9, flatShading: true });
    const darkMat = this._stdMat(0x0f172a, { roughness: 0.95 });
    const signGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.25,
    });

    const plinth = new THREE.Mesh(this._boxGeo(3.5, 0.22, 3.0), trimMat);
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const walls = new THREE.Mesh(this._boxGeo(3.2, 2.0, 2.7), brickMat);
    walls.position.y = 1.22;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const roof = new THREE.Mesh(this._boxGeo(3.65, 0.36, 3.15), roofMat);
    roof.position.y = 2.38;
    roof.castShadow = true;
    grp.add(roof);

    const headerSign = new THREE.Mesh(this._boxGeo(1.6, 0.3, 0.12), signGlow);
    headerSign.position.set(0, 2.05, 1.38);
    grp.add(headerSign);

    const recess = new THREE.Mesh(this._boxGeo(1.26, 1.5, 0.22), darkMat);
    recess.position.set(0, 0.95, 1.32);
    grp.add(recess);

    // Descending stairwell steps
    for (let si = 0; si < 3; si++) {
      const st = new THREE.Mesh(this._boxGeo(1.16, 0.12, 0.26), stepMat);
      st.position.set(0, 0.22 - si * 0.05, 1.52 - si * 0.16);
      grp.add(st);
    }

    this.group.add(grp);
    this.obstacles.push({ x: lm.x, z: lm.z, hw: 1.7, hd: 1.5 });
  }

  _buildSSAnneShip(x, z) {
    // 1. Wooden Vermilion Harbor Pier extending from shoreline z=28.2 to z=33.6
    const pierDeckMat = this._stdMat(0xa16207, { roughness: 0.86, flatShading: true });
    const pierRailMat = this._stdMat(0x78350f, { roughness: 0.88, flatShading: true });
    const pilingMat = this._stdMat(0x5c3721, { roughness: 0.92, flatShading: true });

    const pierGrp = new THREE.Group();
    pierGrp.position.set(x, HARBOR_PIER.deckY, 30.8);

    const pierDeck = new THREE.Mesh(this._boxGeo(3.5, 0.18, 5.4), pierDeckMat);
    pierDeck.position.y = -0.09;
    pierDeck.receiveShadow = true;
    pierDeck.castShadow = true;
    pierGrp.add(pierDeck);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(this._boxGeo(0.14, 0.12, 5.2), pierRailMat);
      rail.position.set(side * 1.62, 0.68, 0);
      pierGrp.add(rail);
      for (const pz of [-2.3, -0.8, 0.8, 2.3]) {
        const post = new THREE.Mesh(this._boxGeo(0.16, 0.78, 0.16), pierRailMat);
        post.position.set(side * 1.62, 0.36, pz);
        pierGrp.add(post);
        const piling = new THREE.Mesh(
          this._cachedGeo('ssanne:piling', () => new THREE.CylinderGeometry(0.15, 0.2, 1.5, 7)),
          pilingMat
        );
        piling.position.set(side * 1.55, -0.85, pz);
        pierGrp.add(piling);
      }
    }
    this.group.add(pierGrp);

    // 2. Stylized 3D S.S. Anne Cruise Ship moored at (x, z + 1.5)
    const shipGrp = new THREE.Group();
    shipGrp.position.set(x, SEA_Y + 0.15, z + 1.5);

    const hullNavy = this._stdMat(0x1e3a8a, { roughness: 0.72, flatShading: true });
    const hullRed = this._stdMat(0xb91c1c, { roughness: 0.76, flatShading: true });
    const cabinWhite = this._stdMat(0xf8fafc, { roughness: 0.68, flatShading: true });
    const deckWood = this._stdMat(0xd97706, { roughness: 0.84, flatShading: true });
    const stackYellow = this._stdMat(0xfacc15, { roughness: 0.5 });
    const darkTrim = this._stdMat(0x0f172a, { roughness: 0.6 });
    const portholeGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    // Lower crimson waterline hull + upper navy hull
    const lowerHull = new THREE.Mesh(this._boxGeo(12.2, 0.85, 3.8), hullRed);
    lowerHull.position.y = 0.25;
    lowerHull.castShadow = true;
    shipGrp.add(lowerHull);

    const upperHull = new THREE.Mesh(this._boxGeo(12.6, 1.25, 4.1), hullNavy);
    upperHull.position.y = 1.28;
    upperHull.castShadow = true;
    upperHull.receiveShadow = true;
    shipGrp.add(upperHull);

    // Bow & stern tapered prows
    for (const sx of [-1, 1]) {
      const prow = new THREE.Mesh(this._boxGeo(1.7, 1.85, 2.7), hullNavy);
      prow.position.set(sx * 6.8, 1.05, 0);
      prow.castShadow = true;
      shipGrp.add(prow);
    }

    // Promenade wood deck & 2-tier white cabins
    const promDeck = new THREE.Mesh(this._boxGeo(12.2, 0.14, 4.0), deckWood);
    promDeck.position.y = 1.96;
    promDeck.receiveShadow = true;
    shipGrp.add(promDeck);

    const cabin1 = new THREE.Mesh(this._boxGeo(8.8, 1.35, 3.1), cabinWhite);
    cabin1.position.y = 2.68;
    cabin1.castShadow = true;
    shipGrp.add(cabin1);

    const cabin2 = new THREE.Mesh(this._boxGeo(5.8, 1.05, 2.4), cabinWhite);
    cabin2.position.y = 3.88;
    cabin2.castShadow = true;
    shipGrp.add(cabin2);

    const bridge = new THREE.Mesh(this._boxGeo(2.4, 0.85, 2.7), hullNavy);
    bridge.position.set(-1.6, 4.75, 0);
    bridge.castShadow = true;
    shipGrp.add(bridge);

    // Twin iconic S.S. Anne smokestacks
    const stackGeo = this._cachedGeo('ssanne:stack', () => new THREE.CylinderGeometry(0.42, 0.48, 1.65, 10));
    const bandGeo = this._cachedGeo('ssanne:stackBand', () => new THREE.CylinderGeometry(0.45, 0.46, 0.36, 10));
    for (const fx of [0.8, 2.4]) {
      const stack = new THREE.Mesh(stackGeo, hullRed);
      stack.position.set(fx, 5.1, 0);
      stack.castShadow = true;
      shipGrp.add(stack);

      const band = new THREE.Mesh(bandGeo, stackYellow);
      band.position.set(fx, 5.3, 0);
      shipGrp.add(band);

      const rim = new THREE.Mesh(bandGeo, darkTrim);
      rim.position.set(fx, 5.76, 0);
      shipGrp.add(rim);
    }

    // Glowing portholes along hull facing pier (-Z) and bay (+Z)
    for (const sz of [-2.06, 2.06]) {
      for (let pi = -4; pi <= 4; pi++) {
        const port = new THREE.Mesh(this._boxGeo(0.36, 0.32, 0.08), portholeGlow);
        port.position.set(pi * 1.15, 1.38, sz);
        shipGrp.add(port);
      }
    }

    // Boarding gangplank connecting pier (z=33.4) to ship
    const gangplank = new THREE.Mesh(this._boxGeo(1.3, 0.12, 2.1), deckWood);
    gangplank.position.set(0, 1.18, -2.55);
    gangplank.rotation.x = 0.38;
    shipGrp.add(gangplank);

    this.group.add(shipGrp);
    this.obstacles.push({ x, z: z + 1.5, hw: 6.2, hd: 2.0 });
  }

  _buildCutBushes() {
    const trunkMat = this._stdMat(0x451a03, { roughness: 0.92, flatShading: true });
    const bushDarkMat = this._stdMat(0x14532d, { roughness: 0.85, flatShading: true });
    const bushMidMat = this._stdMat(0x166534, { roughness: 0.82, flatShading: true });
    const thornMat = this._stdMat(0x84cc16, {
      roughness: 0.7,
      emissive: 0x3f6212,
      emissiveIntensity: 0.25,
      flatShading: true,
    });
    const postMat = this._stdMat(0x3f6212, { roughness: 0.9, flatShading: true });

    const crownGeo = this._cachedGeo('cutbush:crown', () => new THREE.DodecahedronGeometry(0.68, 0));
    const thornGeo = this._cachedGeo('cutbush:thorn', () => new THREE.ConeGeometry(0.11, 0.38, 4));
    const trunkGeo = this._cachedGeo('cutbush:trunk', () => new THREE.CylinderGeometry(0.18, 0.24, 0.55, 6));

    // Flankers framing narrow Cut corridors so players must use HM01 Cut
    const flankers = [
      { id: 'cut_vermilion_gym', offsets: [[0, -2.1], [0, 2.1]] },
      { id: 'cut_route_9', offsets: [[0, -2.1], [0, 2.1]] },
      { id: 'cut_celadon_gym', offsets: [[0, -2.1], [0, 2.1]] },
      { id: 'cut_route_16_fly', offsets: [[-2.1, 0], [2.1, 0]] },
      { id: 'cut_route_2_east', offsets: [[0, -2.1], [0, 2.1]] },
    ];

    for (const b of KANTO_CUT_BUSHES) {
      const grp = new THREE.Group();
      const baseY = getEffectiveGroundHeight(b.x, b.z);
      grp.position.set(b.x, baseY, b.z);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.275;
      trunk.castShadow = true;
      grp.add(trunk);

      const mainCrown = new THREE.Mesh(crownGeo, bushDarkMat);
      mainCrown.position.y = 0.85;
      mainCrown.scale.set(1.18, 0.96, 1.18);
      mainCrown.castShadow = true;
      mainCrown.receiveShadow = true;
      grp.add(mainCrown);

      const upperCrown = new THREE.Mesh(crownGeo, bushMidMat);
      upperCrown.position.set(0.1, 1.18, -0.05);
      upperCrown.scale.set(0.75, 0.72, 0.75);
      upperCrown.castShadow = true;
      grp.add(upperCrown);

      // Stylized thorns jutting outward
      for (let ti = 0; ti < 6; ti++) {
        const ang = (ti / 6) * Math.PI * 2;
        const thorn = new THREE.Mesh(thornGeo, thornMat);
        thorn.position.set(Math.cos(ang) * 0.65, 0.86, Math.sin(ang) * 0.65);
        thorn.rotation.z = -Math.cos(ang) * 0.95;
        thorn.rotation.x = Math.sin(ang) * 0.95;
        grp.add(thorn);
      }

      const cleared = this.cutBushesCleared.has(b.id);
      grp.visible = !cleared;
      this.group.add(grp);

      const ent = {
        id: b.id,
        data: b,
        x: b.x,
        z: b.z,
        mesh: grp,
        cleared,
      };
      this.cutBushEntities.push(ent);
      this.obstacles.push({
        x: b.x,
        z: b.z,
        radius: 1.0,
        isActive: () => !this.cutBushesCleared.has(b.id),
      });

      const flankCfg = flankers.find((f) => f.id === b.id);
      if (flankCfg) {
        for (const [ox, oz] of flankCfg.offsets) {
          const fx = b.x + ox;
          const fz = b.z + oz;
          const fy = getEffectiveGroundHeight(fx, fz);
          const hedge = new THREE.Mesh(this._boxGeo(1.1, 1.35, 1.1), postMat);
          hedge.position.set(fx, fy + 0.675, fz);
          hedge.castShadow = true;
          hedge.receiveShadow = true;
          this.group.add(hedge);
          this.obstacles.push({ x: fx, z: fz, radius: 0.72 });
        }
      }
    }
  }

  async _buildWorldGates() {
    const postMat = this._stdMat(0xdc2626, { roughness: 0.72, flatShading: true });
    const barMat = this._stdMat(0xfef2f2, { roughness: 0.65, flatShading: true });
    const capMat = this._stdMat(0xfacc15, {
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });

    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (const gate of KANTO_WORLD_GATES) {
      if (gate.id === 'gate_pallet_north') continue; // Uses dedicated !hasStarter barrier

      const grp = new THREE.Group();
      const gy = getEffectiveGroundHeight(gate.x, gate.z);
      grp.position.set(gate.x, gy, gate.z);

      const isEastWestRoad =
        gate.id === 'gate_pewter_east' ||
        gate.id === 'gate_saffron_w' ||
        gate.id === 'gate_saffron_e' ||
        gate.id === 'gate_cerulean_cave';
      const rotY = isEastWestRoad ? Math.PI * 0.5 : 0;

      const barrierGrp = new THREE.Group();
      barrierGrp.rotation.y = rotY;
      for (const sx of [-1.45, 1.45]) {
        const post = new THREE.Mesh(this._boxGeo(0.24, 1.15, 0.24), postMat);
        post.position.set(sx, 0.575, 0);
        post.castShadow = true;
        barrierGrp.add(post);

        const cap = new THREE.Mesh(this._boxGeo(0.3, 0.14, 0.3), capMat);
        cap.position.set(sx, 1.2, 0);
        barrierGrp.add(cap);
      }
      const crossBar = new THREE.Mesh(this._boxGeo(3.0, 0.16, 0.12), barMat);
      crossBar.position.set(0, 0.85, 0);
      crossBar.castShadow = true;
      barrierGrp.add(crossBar);
      grp.add(barrierGrp);

      // Spawn a checkpoint Guard NPC when no STORY_NPC already stands right beside this gate
      const hasNearbyStoryGuard = storyList.some(
        (sn) => !sn.interiorId && Math.hypot((sn.x ?? 0) - gate.x, (sn.z ?? 0) - gate.z) < 1.8
      );
      let guardInst = null;
      if (!hasNearbyStoryGuard) {
        guardInst = await instantiateModel('/models/npcs/trainer_scout.glb', {
          targetHeight: 1.58,
          fallbackColor: 0x3b82f6,
        });
        guardInst.root.position.set(0, 0, 0.45);
        guardInst.root.rotation.y = rotY;
        guardInst.play('Idle');
        grp.add(guardInst.root);
      }

      const blocked = this._isWorldGateBlocked(gate);
      grp.visible = blocked;
      this.group.add(grp);

      this.worldGateEntities.push({
        id: gate.id,
        data: gate,
        x: gate.x,
        z: gate.z,
        group: grp,
        guardInst,
        blocked,
      });

      const gateColRadius =
        gate.id === 'gate_cerulean_cave' ? 1.55 : Math.max(2.1, (gate.radius || 2.6) * 0.82);
      this.obstacles.push({
        x: gate.x,
        z: gate.z,
        radius: gateColRadius,
        isActive: () => this._isWorldGateBlocked(gate),
      });
    }
  }

  async _populateBuildingsAndLandmarks() {
    const gymColors = {
      pewter_gym: { roof: 0x78716c, trim: 0xd6d3d1 },
      cerulean_gym: { roof: 0x0284c7, trim: 0xbae6fd },
      vermilion_gym: { roof: 0xeab308, trim: 0x1e293b },
      celadon_gym: { roof: 0x16a34a, trim: 0xbbf7d0 },
      fuchsia_gym: { roof: 0x7e22ce, trim: 0xe9d5ff },
      saffron_gym: { roof: 0xdb2777, trim: 0xfbcfe8 },
      cinnabar_gym: { roof: 0xdc2626, trim: 0xfde047 },
      viridian_gym: { roof: 0xb45309, trim: 0xfef08a },
    };

    const houseColors = {
      pallet_house: { wall: 0xf8fafc, roof: 0xdc2626, box: false },
      pallet_rival: { wall: 0xfef3c7, roof: 0x2563eb, box: true },
      route2_aide_house: { wall: 0xf1f5f9, roof: 0x0284c7, box: true },
      bills_cottage: { wall: 0xfefce8, roof: 0x0d9488, box: true },
      route5_daycare: { wall: 0xfff1f2, roof: 0xe11d48, box: true },
      vermilion_fan_club: { wall: 0xfef3c7, roof: 0xd97706, box: true },
      celadon_mansion: { wall: 0xf1f5f9, roof: 0x0f766e, wallHeight: 3.35, width: 4.4, box: true },
      route16_fly_house: { wall: 0xf8fafc, roof: 0x7c3aed, box: true },
      fuji_house: { wall: 0xf5f3ff, roof: 0x6d28d9, box: true },
      warden_house: { wall: 0xfef9c3, roof: 0x65a30d, box: true },
      safari_secret_house: { wall: 0xecfdf5, roof: 0x15803d, box: true },
    };

    for (const lm of KANTO_LANDMARKS) {
      if (lm.kind === 'center') {
        const inst = await instantiateModel('/models/props/joecenter.glb', {
          targetHeight: 4.7,
          fallbackColor: 0xf43f5e,
        });
        inst.root.position.set(lm.x, getTerrainHeight(lm.x, lm.z) - 0.04, lm.z);
        this.group.add(inst.root);
        this.props.push(inst);
        this.obstacles.push({ x: lm.x, z: lm.z, hw: 2.25, hd: 1.7 });
      } else if (lm.kind === 'mart') {
        const inst = await instantiateModel('/models/props/joemart.glb', {
          targetHeight: lm.id === 'celadon_dept' ? 5.2 : 4.5,
          fallbackColor: 0x3b82f6,
        });
        inst.root.position.set(lm.x, getTerrainHeight(lm.x, lm.z) - 0.04, lm.z);
        this.group.add(inst.root);
        this.props.push(inst);
        this.obstacles.push({ x: lm.x, z: lm.z, hw: 2.25, hd: 1.7 });
      } else if (lm.kind === 'gym') {
        const g = gymColors[lm.id] || { roof: 0x0284c7, trim: 0xbae6fd };
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 4.3,
          depth: 3.6,
          wallHeight: 2.6,
          roofHeight: 1.5,
          wallColor: 0xf1f5f9,
          roofColor: g.roof,
          trimColor: g.trim,
          doorColor: 0x1e293b,
          style: 'gym',
          obstacleRadius: 2.15,
        });
      } else if (lm.kind === 'house') {
        const hc = houseColors[lm.id] || { wall: 0xf8fafc, roof: 0xdc2626, box: true };
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: hc.width || 4.0,
          depth: 3.5,
          wallHeight: hc.wallHeight || 2.35,
          roofHeight: 1.5,
          wallColor: hc.wall,
          roofColor: hc.roof,
          trimColor: 0x1e293b,
          doorColor: 0x7c2d12,
          style: 'house',
          obstacleRadius: 2.1,
          boxCollider: hc.box ? { hw: (hc.width || 4.0) * 0.5, hd: 1.68 } : null,
        });
      } else if (lm.kind === 'lab') {
        if (lm.id === 'prof_lab') {
          const inst = await instantiateModel('/models/props/lab_building.glb', {
            targetHeight: 5.0,
            fallbackColor: 0xe2e8f0,
          });
          inst.root.position.set(lm.x, getTerrainHeight(lm.x, lm.z) - 0.04, lm.z);
          this.group.add(inst.root);
          this.props.push(inst);
          this.obstacles.push({ x: lm.x, z: lm.z, radius: 2.45 });
        } else if (lm.id === 'silph_co') {
          this._buildStylizedBuilding({
            x: lm.x,
            z: lm.z,
            width: 5.0,
            depth: 3.6,
            wallHeight: 5.4,
            roofHeight: 1.4,
            wallColor: 0xe2e8f0,
            roofColor: 0x0284c7,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'hq',
            boxCollider: { hw: 2.5, hd: 1.8 },
          });
        } else if (lm.id === 'pokemon_mansion') {
          this._buildStylizedBuilding({
            x: lm.x,
            z: lm.z,
            width: 4.6,
            depth: 3.6,
            wallHeight: 2.9,
            roofHeight: 1.4,
            wallColor: 0x9ca3af,
            roofColor: 0x7f1d1d,
            trimColor: 0x451a03,
            doorColor: 0x292524,
            style: 'mansion',
            boxCollider: { hw: 2.3, hd: 1.8 },
          });
        } else if (lm.id === 'power_plant') {
          this._buildStylizedBuilding({
            x: lm.x,
            z: lm.z,
            width: 4.5,
            depth: 3.4,
            wallHeight: 3.2,
            roofHeight: 1.2,
            wallColor: 0x94a3b8,
            roofColor: 0xeab308,
            trimColor: 0x1e293b,
            doorColor: 0x0f172a,
            hasNeonBand: true,
            style: 'hq',
            boxCollider: { hw: 2.25, hd: 1.65 },
          });
        } else {
          // cinnabar_lab
          this._buildStylizedBuilding({
            x: lm.x,
            z: lm.z,
            width: 4.2,
            depth: 3.4,
            wallHeight: 2.55,
            roofHeight: 1.2,
            wallColor: 0xe0f2fe,
            roofColor: 0x0369a1,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'house',
            boxCollider: { hw: 2.1, hd: 1.65 },
          });
        }
      } else if (lm.kind === 'museum') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 4.6,
          depth: 3.4,
          wallHeight: 2.8,
          roofHeight: 1.4,
          wallColor: 0xe7e5e4,
          roofColor: 0x57534e,
          trimColor: 0x292524,
          doorColor: 0x44403c,
          style: 'mansion',
          boxCollider: { hw: 2.3, hd: 1.65 },
        });
      } else if (lm.kind === 'shop') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 3.8,
          depth: 3.3,
          wallHeight: 2.45,
          roofHeight: 1.2,
          wallColor: 0xf8fafc,
          roofColor: 0x0ea5e9,
          trimColor: 0xef4444,
          doorColor: 0x1e293b,
          hasNeonBand: true,
          style: 'arcade',
          boxCollider: { hw: 1.9, hd: 1.6 },
        });
      } else if (lm.kind === 'corner') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 3.8,
          depth: 3.4,
          wallHeight: 2.55,
          roofHeight: 1.35,
          wallColor: 0xfff1f2,
          roofColor: 0xb91c1c,
          trimColor: 0xfacc15,
          doorColor: 0x312e81,
          hasNeonBand: true,
          style: 'arcade',
          obstacleRadius: 2.15,
        });
      } else if (lm.kind === 'dojo') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 4.1,
          depth: 3.4,
          wallHeight: 2.45,
          roofHeight: 1.45,
          wallColor: 0xfef3c7,
          roofColor: 0x991b1b,
          trimColor: 0x451a03,
          doorColor: 0x7c2d12,
          style: 'house',
          boxCollider: { hw: 2.05, hd: 1.65 },
        });
      } else if (lm.kind === 'tower') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 4.2,
          depth: 4.0,
          wallHeight: 4.8,
          roofHeight: 2.0,
          wallColor: 0xede9fe,
          roofColor: 0x6d28d9,
          trimColor: 0x3b0764,
          doorColor: 0x4c1d95,
          style: 'tower',
          boxCollider: { hw: 2.1, hd: 2.0 },
        });
      } else if (lm.kind === 'summit') {
        this._buildStylizedBuilding({
          x: lm.x,
          z: lm.z,
          width: 5.8,
          depth: 4.2,
          wallHeight: 3.5,
          roofHeight: 2.1,
          wallColor: 0xe2e8f0,
          roofColor: 0x4f46e5,
          trimColor: 0xfacc15,
          doorColor: 0x1e1b4b,
          hasNeonBand: true,
          style: 'league',
          obstacleRadius: 2.65,
        });
      } else if (lm.kind === 'cave') {
        this._buildCaveEntrance(lm);
      } else if (lm.kind === 'underground') {
        this._buildUndergroundPortal(lm);
      } else if (lm.kind === 'ship') {
        this._buildSSAnneShip(lm.x, lm.z);
      }
    }

    // Red Welcome Door Mats
    this._buildDoorMats();

    // Landmark Gates (Indigo Plateau Gate & Safari Zone Gate)
    const gates = [
      { x: -105, z: -74, h: 5.4, col: 0xa855f7 },
      { x: 7, z: 66, h: 5.0, col: 0x22c55e },
    ];
    for (const g of gates) {
      const gate = await instantiateModel('/models/props/gym_gate.glb', {
        targetHeight: g.h,
        fallbackColor: g.col,
      });
      gate.root.position.set(g.x, getTerrainHeight(g.x, g.z) - 0.05, g.z);
      this.group.add(gate.root);
      this.props.push(gate);
      this.obstacles.push({ x: g.x - 2.3, z: g.z, radius: 0.72 });
      this.obstacles.push({ x: g.x + 2.3, z: g.z, radius: 0.72 });
    }

    // 8. Route Signs
    const signList =
      Array.isArray(ROUTE_SIGNS) && ROUTE_SIGNS.length > 0
        ? ROUTE_SIGNS
        : [
            { id: 'sign_pallet', title: 'Pallet Town', x: -73.5, z: 42.5, rotY: 0, lines: ['PALLET TOWN: Shades of your journey await!'] },
            { id: 'sign_viridian', title: 'Viridian City', x: -73.5, z: 14.5, rotY: 0, lines: ['VIRIDIAN CITY: The Eternally Green Paradise.'] },
            { id: 'sign_pewter', title: 'Pewter City', x: -73.5, z: -56.5, rotY: 0, lines: ['PEWTER CITY: A Stone Gray City! Pewter Gym ahead.'] },
            { id: 'sign_cerulean', title: 'Cerulean City', x: 31.5, z: -70.5, rotY: 0, lines: ['CERULEAN CITY: A Mysterious, Blue Aura Surrounds It!'] },
            { id: 'sign_indigo', title: 'Indigo Plateau', x: -101.5, z: -71.5, rotY: 0, lines: ['INDIGO PLATEAU: The Ultimate Goal of Trainers!'] },
          ];
    for (const s of signList) {
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const rotY =
        typeof s.rotY === 'number'
          ? s.rotY
          : s.yaw !== undefined
          ? parseFacingYaw(s.yaw)
          : 0;
      const sign = await instantiateModel('/models/props/route_sign.glb', {
        targetHeight: 1.45,
        fallbackColor: 0xa16207,
      });
      sign.root.position.set(x, getEffectiveGroundHeight(x, z) - 0.03, z);
      sign.root.rotation.y = rotY;
      this.group.add(sign.root);
      this.props.push(sign);
      this.obstacles.push({ x, z, radius: 0.45 });
      this.signEntities.push({ data: s, inst: sign, x, z });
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

  _addDetailedWindow(
    grp,
    {
      x,
      y,
      z,
      rotY = 0,
      w = 0.76,
      h = 0.72,
      frameMat,
      glassMat,
      sillMat,
      shutterMat = null,
      awningMat = null,
      hasFlowerBox = false,
      isArched = false,
    }
  ) {
    const winGrp = new THREE.Group();
    winGrp.position.set(x, y, z);
    winGrp.rotation.y = rotY;

    const frame = new THREE.Mesh(this._boxGeo(w + 0.14, h + 0.14, 0.07), frameMat);
    winGrp.add(frame);

    const sill = new THREE.Mesh(this._boxGeo(w + 0.24, 0.065, 0.14), sillMat);
    sill.position.set(0, -(h * 0.5 + 0.055), 0.03);
    winGrp.add(sill);

    const glass = new THREE.Mesh(this._boxGeo(w, h, 0.04), glassMat);
    glass.position.set(0, 0, 0.02);
    winGrp.add(glass);

    // Muntins (crossbars)
    const vBar = new THREE.Mesh(this._boxGeo(0.042, h + 0.02, 0.06), frameMat);
    vBar.position.set(0, 0, 0.025);
    winGrp.add(vBar);

    const hBar = new THREE.Mesh(this._boxGeo(w + 0.02, 0.042, 0.06), frameMat);
    hBar.position.set(0, h * 0.06, 0.025);
    winGrp.add(hBar);

    if (isArched) {
      const r = w * 0.5;
      const archFrameGeo = this._cachedGeo(`archFrame:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r + 0.07, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.065, bevelEnabled: false });
      });
      const archGlassGeo = this._cachedGeo(`archGlass:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r - 0.01, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false });
      });
      const archFrame = new THREE.Mesh(archFrameGeo, frameMat);
      archFrame.position.set(0, h * 0.5, -0.025);
      winGrp.add(archFrame);

      const archGlass = new THREE.Mesh(archGlassGeo, glassMat);
      archGlass.position.set(0, h * 0.5, 0.005);
      winGrp.add(archGlass);
    }

    if (shutterMat) {
      const shutterGeo = this._boxGeo(0.22, h + 0.06, 0.05);
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(shutterGeo, shutterMat);
        sh.position.set(side * (w * 0.5 + 0.19), 0, 0.02);
        winGrp.add(sh);
      }
    }

    if (awningMat) {
      const awning = new THREE.Mesh(this._boxGeo(w + 0.22, 0.1, 0.24), awningMat);
      awning.position.set(0, h * 0.5 + 0.1, 0.1);
      awning.rotation.x = 0.28;
      winGrp.add(awning);
    }

    if (hasFlowerBox) {
      const boxWood = this._stdMat(0x78350f, { roughness: 0.85, flatShading: true });
      const boxFoliage = this._stdMat(0x16a34a, { roughness: 0.85, flatShading: true });
      const planter = new THREE.Mesh(this._boxGeo(w + 0.12, 0.13, 0.18), boxWood);
      planter.position.set(0, -(h * 0.5 + 0.14), 0.08);
      winGrp.add(planter);

      const leafBed = new THREE.Mesh(this._boxGeo(w + 0.04, 0.07, 0.13), boxFoliage);
      leafBed.position.set(0, -(h * 0.5 + 0.07), 0.085);
      winGrp.add(leafBed);

      const bloomCols = [0xf43f5e, 0xfacc15, 0x38bdf8];
      const bloomGeo = this._boxGeo(0.09, 0.08, 0.09);
      for (let bi = 0; bi < 3; bi++) {
        const bloom = new THREE.Mesh(
          bloomGeo,
          this._stdMat(bloomCols[bi], { roughness: 0.65, flatShading: true })
        );
        bloom.position.set((bi - 1) * (w * 0.28), -(h * 0.5 + 0.02), 0.09);
        winGrp.add(bloom);
      }
    }

    grp.add(winGrp);
  }

  _addBuildingDoorway(
    grp,
    { depth, plinthHeight, trimMat, doorMat, stoneMat, glassMat, brassMat, style }
  ) {
    const frontZ = depth * 0.5;
    const isDouble =
      style === 'gym' || style === 'league' || style === 'hq' || style === 'mansion';
    const doorW = isDouble ? 1.04 : 0.9;
    const frameW = doorW + 0.28;

    // Outer recessed doorway surround
    const lintel = new THREE.Mesh(this._boxGeo(frameW + 0.08, 0.13, 0.14), trimMat);
    lintel.position.set(0, plinthHeight + 1.56, frontZ + 0.03);
    grp.add(lintel);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.12, 1.56, 0.13), trimMat);
      jamb.position.set(side * (doorW * 0.5 + 0.07), plinthHeight + 0.78, frontZ + 0.03);
      grp.add(jamb);
    }

    // Recessed backing
    const recess = new THREE.Mesh(this._boxGeo(doorW + 0.04, 1.48, 0.05), trimMat);
    recess.position.set(0, plinthHeight + 0.74, frontZ + 0.005);
    grp.add(recess);

    // Door panel
    const doorPanel = new THREE.Mesh(this._boxGeo(doorW, 1.24, 0.07), doorMat);
    doorPanel.position.set(0, plinthHeight + 0.63, frontZ + 0.02);
    grp.add(doorPanel);

    // Kickplate
    const kick = new THREE.Mesh(this._boxGeo(doorW - 0.04, 0.1, 0.08), brassMat);
    kick.position.set(0, plinthHeight + 0.06, frontZ + 0.022);
    grp.add(kick);

    // Transom bar & softly lit transom glass above door
    const tBar = new THREE.Mesh(this._boxGeo(doorW + 0.02, 0.05, 0.09), trimMat);
    tBar.position.set(0, plinthHeight + 1.27, frontZ + 0.025);
    grp.add(tBar);

    const transom = new THREE.Mesh(this._boxGeo(doorW - 0.06, 0.18, 0.06), glassMat);
    transom.position.set(0, plinthHeight + 1.39, frontZ + 0.02);
    grp.add(transom);

    if (isDouble) {
      const seam = new THREE.Mesh(this._boxGeo(0.04, 1.2, 0.085), trimMat);
      seam.position.set(0, plinthHeight + 0.63, frontZ + 0.025);
      grp.add(seam);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(this._boxGeo(0.045, 0.16, 0.05), brassMat);
        handle.position.set(side * 0.09, plinthHeight + 0.64, frontZ + 0.06);
        grp.add(handle);
      }
    } else {
      const insetPanel = new THREE.Mesh(this._boxGeo(doorW - 0.24, 0.42, 0.08), trimMat);
      insetPanel.position.set(0, plinthHeight + 0.36, frontZ + 0.022);
      grp.add(insetPanel);
      const upperWindow = new THREE.Mesh(this._boxGeo(doorW - 0.28, 0.34, 0.08), glassMat);
      upperWindow.position.set(0, plinthHeight + 0.92, frontZ + 0.022);
      grp.add(upperWindow);
      const handle = new THREE.Mesh(this._boxGeo(0.05, 0.13, 0.05), brassMat);
      handle.position.set(0.32, plinthHeight + 0.62, frontZ + 0.06);
      grp.add(handle);
    }

    // Protective entrance porch/canopy (ground columns kept <= depth * 0.5 + 0.44)
    if (style === 'house') {
      const porchRoof = new THREE.Mesh(this._boxGeo(1.54, 0.1, 0.44), trimMat);
      porchRoof.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      porchRoof.rotation.x = 0.22;
      porchRoof.castShadow = true;
      grp.add(porchRoof);

      const postGeo = this._cachedGeo('bldg:porchPost', () => new THREE.CylinderGeometry(0.042, 0.048, 1.66, 6));
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(side * 0.64, plinthHeight + 0.83, frontZ + 0.36);
        post.castShadow = true;
        grp.add(post);
      }
    } else if (style === 'mansion') {
      const pedGeo = this._cachedGeo('bldg:mansionPed', () => {
        const s = new THREE.Shape();
        s.moveTo(-0.92, 0);
        s.lineTo(0, 0.42);
        s.lineTo(0.92, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false });
        g.translate(0, 0, -0.21);
        return g;
      });
      const entablature = new THREE.Mesh(this._boxGeo(1.8, 0.14, 0.44), stoneMat);
      entablature.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      grp.add(entablature);

      const pediment = new THREE.Mesh(pedGeo, trimMat);
      pediment.position.set(0, plinthHeight + 1.79, frontZ + 0.22);
      grp.add(pediment);

      const colGeo = this._cachedGeo('bldg:mansionCol', () => new THREE.CylinderGeometry(0.075, 0.088, 1.66, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(side * 0.72, plinthHeight + 0.83, frontZ + 0.33);
        col.castShadow = true;
        grp.add(col);
      }
    } else if (style === 'hq') {
      const canopy = new THREE.Mesh(this._boxGeo(2.14, 0.1, 0.48), trimMat);
      canopy.position.set(0, plinthHeight + 1.78, frontZ + 0.24);
      canopy.castShadow = true;
      grp.add(canopy);
      const trimGlow = new THREE.Mesh(
        this._boxGeo(2.16, 0.045, 0.04),
        this._stdMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.85, roughness: 0.25 })
      );
      trimGlow.position.set(0, plinthHeight + 1.78, frontZ + 0.49);
      grp.add(trimGlow);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(this._boxGeo(0.07, 1.74, 0.07), trimMat);
        strut.position.set(side * 0.88, plinthHeight + 0.87, frontZ + 0.37);
        grp.add(strut);
      }
    } else if (style === 'tower') {
      const eaveMat = this._stdMat(0x4c1d95, { roughness: 0.78, flatShading: true });
      const canopy = new THREE.Mesh(this._boxGeo(1.66, 0.11, 0.44), eaveMat);
      canopy.position.set(0, plinthHeight + 1.72, frontZ + 0.22);
      canopy.rotation.x = 0.18;
      grp.add(canopy);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(this._boxGeo(0.1, 1.68, 0.1), trimMat);
        pillar.position.set(side * 0.68, plinthHeight + 0.84, frontZ + 0.32);
        grp.add(pillar);
      }
    }
  }

  _addGableRoof(
    grp,
    { width, depth, roofY, roofHeight, roofMat, trimMat, roofColor, hasChimney = false, hasCresting = false }
  ) {
    const halfW = width * 0.5 + 0.3;
    const roofDepth = depth + 0.52;
    const roofKey = `bldg:gable:${halfW.toFixed(2)}:${roofHeight.toFixed(2)}:${roofDepth.toFixed(2)}`;
    const roofGeo = this._cachedGeo(roofKey, () => {
      const s = new THREE.Shape();
      s.moveTo(-halfW, 0);
      s.lineTo(0, roofHeight);
      s.lineTo(halfW, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: roofDepth, bevelEnabled: false });
      g.translate(0, 0, -roofDepth * 0.5);
      return g;
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = roofY;
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Eave soffit & ridge beam
    const eave = new THREE.Mesh(this._boxGeo(width + 0.46, 0.12, depth + 0.42), trimMat);
    eave.position.y = roofY - 0.04;
    grp.add(eave);

    const ridge = new THREE.Mesh(this._boxGeo(0.18, 0.13, roofDepth + 0.08), trimMat);
    ridge.position.y = roofY + roofHeight + 0.02;
    grp.add(ridge);

    // Front & back bargeboards + roof shingle ribs
    const slopeLen = Math.hypot(halfW, roofHeight);
    const slopeAngle = Math.atan2(roofHeight, halfW);
    const bargeGeo = this._boxGeo(slopeLen + 0.08, 0.1, 0.08);
    const ribGeo = this._boxGeo(0.06, 0.05, roofDepth - 0.04);
    const ribMat = this._stdMat(roofColor, { roughness: 0.85, flatShading: true });

    for (const side of [-1, 1]) {
      for (const ez of [-roofDepth * 0.5, roofDepth * 0.5]) {
        const barge = new THREE.Mesh(bargeGeo, trimMat);
        barge.position.set(side * halfW * 0.5, roofY + roofHeight * 0.5 + 0.02, ez);
        barge.rotation.z = -side * slopeAngle;
        grp.add(barge);
      }
      for (const frac of [0.28, 0.56, 0.82]) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(side * halfW * (1 - frac), roofY + roofHeight * frac + 0.02, 0);
        rib.rotation.z = -side * slopeAngle;
        grp.add(rib);
      }
    }

    if (hasChimney) {
      const brickMat = this._stdMat(0x991b1b, { roughness: 0.9, flatShading: true });
      const capStoneMat = this._stdMat(0xcbd5e1, { roughness: 0.82, flatShading: true });
      const chH = Math.max(0.95, roofHeight * 0.72);
      const cx = width * 0.28;
      const cz = -depth * 0.18;
      const chY = roofY + roofHeight * 0.45 + chH * 0.5;
      const chimney = new THREE.Mesh(this._boxGeo(0.42, chH, 0.42), brickMat);
      chimney.position.set(cx, chY, cz);
      chimney.castShadow = true;
      grp.add(chimney);

      const cap = new THREE.Mesh(this._boxGeo(0.54, 0.1, 0.54), capStoneMat);
      cap.position.set(cx, chY + chH * 0.5 + 0.04, cz);
      grp.add(cap);
    }

    if (hasCresting) {
      const ironMat = this._stdMat(0x1e293b, { roughness: 0.55, metalness: 0.45 });
      const rail = new THREE.Mesh(this._boxGeo(0.05, 0.04, roofDepth - 0.3), ironMat);
      rail.position.y = roofY + roofHeight + 0.18;
      grp.add(rail);
      const spikeGeo = this._boxGeo(0.045, 0.18, 0.045);
      const count = 6;
      for (let i = 0; i < count; i++) {
        const sz = -(roofDepth * 0.38) + (i / (count - 1)) * (roofDepth * 0.76);
        const spike = new THREE.Mesh(spikeGeo, ironMat);
        spike.position.set(0, roofY + roofHeight + 0.16, sz);
        grp.add(spike);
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
    style = 'house',
    obstacleRadius = 2.15,
    boxCollider = null,
  }) {
    const grp = new THREE.Group();
    const baseY = getTerrainHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    const plinthHeight = style === 'league' ? 0.34 : 0.26;
    const footMat = this._stdMat(style === 'mansion' ? 0x334155 : 0x64748b, { roughness: 0.94, flatShading: true });
    const plinthColor = style === 'league' ? 0xe2e8f0 : style === 'mansion' ? 0x475569 : 0x94a3b8;
    const plinthMat = this._stdMat(plinthColor, { roughness: 0.88, flatShading: true });
    const wallMat = this._stdMat(wallColor, { roughness: 0.84, flatShading: true });
    const roofMat = this._stdMat(roofColor, { roughness: 0.7, flatShading: true });
    const trimMat = this._stdMat(trimColor, { roughness: 0.72, flatShading: true });
    const doorMat = this._stdMat(doorColor, { roughness: 0.65 });
    const brassMat = this._stdMat(0xfbbf24, { roughness: 0.28, metalness: 0.72 });
    const sillMat = this._stdMat(style === 'league' ? 0xf8fafc : 0xcbd5e1, { roughness: 0.85, flatShading: true });
    const glassMat = this._stdMat(
      style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
      {
        color: style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
        emissive: style === 'tower' ? 0xd97706 : style === 'arcade' ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: style === 'tower' || style === 'arcade' ? 0.55 : 0.26,
        roughness: 0.22,
        metalness: style === 'hq' ? 0.35 : 0.05,
      }
    );

    // 1. Stepped stone foundation plinth & front threshold steps (max Z <= depth * 0.5 + 0.44)
    const footing = new THREE.Mesh(this._boxGeo(width + 0.34, 0.11, depth + 0.34), footMat);
    footing.position.y = 0.055;
    footing.receiveShadow = true;
    grp.add(footing);

    const plinthBody = new THREE.Mesh(
      this._boxGeo(width + 0.22, plinthHeight - 0.11, depth + 0.22),
      plinthMat
    );
    plinthBody.position.y = 0.11 + (plinthHeight - 0.11) * 0.5;
    plinthBody.receiveShadow = true;
    grp.add(plinthBody);

    const baseMolding = new THREE.Mesh(this._boxGeo(width + 0.26, 0.05, depth + 0.26), footMat);
    baseMolding.position.y = plinthHeight;
    grp.add(baseMolding);

    const stepW = style === 'league' ? width * 0.72 : 1.44;
    const stepLow = new THREE.Mesh(this._boxGeo(stepW, 0.1, 0.36), footMat);
    stepLow.position.set(0, 0.05, depth * 0.5 + 0.22);
    stepLow.receiveShadow = true;
    grp.add(stepLow);

    const stepTop = new THREE.Mesh(this._boxGeo(stepW - 0.2, 0.08, 0.22), plinthMat);
    stepTop.position.set(0, plinthHeight - 0.04, depth * 0.5 + 0.11);
    stepTop.receiveShadow = true;
    grp.add(stepTop);

    const frontZ = depth * 0.5;

    // 2. Pagoda Tower has a dedicated 3-tier narrowing silhouette
    if (style === 'tower') {
      const tiers = [
        { scale: 1.0, h: wallHeight * 0.39, y0: plinthHeight },
        { scale: 0.78, h: wallHeight * 0.33, y0: plinthHeight + wallHeight * 0.39 + 0.24 },
        { scale: 0.56, h: wallHeight * 0.28, y0: plinthHeight + wallHeight * 0.72 + 0.46 },
      ];
      const darkVioletMat = this._stdMat(0x3b0764, { roughness: 0.76, flatShading: true });
      const lanternGlow = this._stdMat(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });

      tiers.forEach((t, ti) => {
        const tw = width * t.scale;
        const td = depth * t.scale;
        const body = new THREE.Mesh(this._boxGeo(tw, t.h, td), wallMat);
        body.position.y = t.y0 + t.h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        grp.add(body);

        // Dark-violet corner pillars on all 4 corners of each tier
        const pilGeo = this._boxGeo(0.2, t.h + 0.04, 0.2);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const pil = new THREE.Mesh(pilGeo, darkVioletMat);
            pil.position.set(sx * (tw * 0.5 - 0.02), t.y0 + t.h * 0.5, sz * (td * 0.5 - 0.02));
            grp.add(pil);
          }
        }

        // Upturned pagoda eave tier
        const eaveY = t.y0 + t.h;
        const eaveLower = new THREE.Mesh(this._boxGeo(tw + 0.72, 0.1, td + 0.72), darkVioletMat);
        eaveLower.position.y = eaveY + 0.03;
        eaveLower.castShadow = true;
        grp.add(eaveLower);

        const skirtH = ti === 2 ? roofHeight * 0.68 : 0.36;
        const skirtGeo = this._cachedGeo(`tower:skirt:${ti}`, () => {
          const g = new THREE.ConeGeometry((Math.max(tw, td) + 0.78) * 0.68, skirtH, 4);
          g.rotateY(Math.PI * 0.25);
          return g;
        });
        const skirt = new THREE.Mesh(skirtGeo, roofMat);
        skirt.position.y = eaveY + 0.08 + skirtH * 0.5;
        skirt.castShadow = true;
        grp.add(skirt);

        // Upturned corner eave tips
        const tipGeo = this._boxGeo(0.26, 0.08, 0.26);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const tip = new THREE.Mesh(tipGeo, darkVioletMat);
            tip.position.set(sx * (tw * 0.5 + 0.38), eaveY + 0.1, sz * (td * 0.5 + 0.38));
            tip.rotation.z = -sx * 0.32;
            tip.rotation.x = sz * 0.32;
            grp.add(tip);
          }
        }

        // Spirit-lantern windows on front & sides
        if (ti > 0) {
          this._addDetailedWindow(grp, {
            x: 0,
            y: t.y0 + t.h * 0.52,
            z: td * 0.5 + 0.01,
            w: 0.68 * t.scale + 0.18,
            h: 0.66,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        } else {
          for (const sx of [-1, 1]) {
            this._addDetailedWindow(grp, {
              x: sx * (tw * 0.32),
              y: t.y0 + t.h * 0.56,
              z: td * 0.5 + 0.01,
              w: 0.64,
              h: 0.66,
              frameMat: darkVioletMat,
              glassMat,
              sillMat: darkVioletMat,
            });
            // Hanging corner spirit lanterns under tier 1 eaves
            const lnt = new THREE.Mesh(this._boxGeo(0.16, 0.22, 0.16), lanternGlow);
            lnt.position.set(sx * (tw * 0.5 + 0.24), eaveY - 0.14, td * 0.5 + 0.24);
            grp.add(lnt);
          }
        }
        for (const sx of [-1, 1]) {
          this._addDetailedWindow(grp, {
            x: sx * (tw * 0.5 + 0.01),
            y: t.y0 + t.h * 0.52,
            z: 0,
            rotY: sx * Math.PI * 0.5,
            w: 0.68 * t.scale + 0.16,
            h: 0.64,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        }
      });

      // Golden spire finial crowning the top tier
      const topTier = tiers[2];
      const topRoofPeakY = topTier.y0 + topTier.h + 0.08 + roofHeight * 0.68;
      const spireBase = new THREE.Mesh(this._boxGeo(0.42, 0.16, 0.42), brassMat);
      spireBase.position.y = topRoofPeakY + 0.04;
      grp.add(spireBase);

      const spireGeo = this._cachedGeo('tower:spire', () => new THREE.CylinderGeometry(0.035, 0.11, 1.05, 8));
      const spire = new THREE.Mesh(spireGeo, brassMat);
      spire.position.y = topRoofPeakY + 0.56;
      grp.add(spire);

      const orbGeo = this._cachedGeo('tower:orb', () => new THREE.SphereGeometry(0.13, 10, 8));
      const orb = new THREE.Mesh(orbGeo, brassMat);
      orb.position.y = topRoofPeakY + 1.1;
      grp.add(orb);

      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat: darkVioletMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
      });

      this.group.add(grp);
      if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
        this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
      } else {
        this.obstacles.push({ x, z, radius: obstacleRadius });
      }
      return;
    }

    // 3. Standard & Monument Main Walls + Corner Pilasters / Quoins + Mid-Wall Trim
    const walls = new THREE.Mesh(this._boxGeo(width, wallHeight, depth), wallMat);
    walls.position.y = plinthHeight + wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const pilasterMat = style === 'mansion' ? footMat : style === 'hq' ? trimMat : style === 'league' ? sillMat : trimMat;
    if (style === 'mansion') {
      const quoinGeo = this._boxGeo(0.24, 0.22, 0.24);
      const qCount = Math.max(4, Math.floor(wallHeight / 0.44));
      for (let qi = 0; qi < qCount; qi++) {
        const qy = plinthHeight + 0.16 + qi * (wallHeight / qCount);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const quoin = new THREE.Mesh(quoinGeo, qi % 2 === 0 ? footMat : plinthMat);
            quoin.position.set(sx * (width * 0.5 - 0.02), qy, sz * (depth * 0.5 - 0.02));
            grp.add(quoin);
          }
        }
      }
    } else {
      const pilGeo = this._boxGeo(0.2, wallHeight, 0.2);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pil = new THREE.Mesh(pilGeo, pilasterMat);
          pil.position.set(sx * (width * 0.5 - 0.02), plinthHeight + wallHeight * 0.5, sz * (depth * 0.5 - 0.02));
          grp.add(pil);
        }
      }
    }

    if (wallHeight >= 2.8) {
      const midBand = new THREE.Mesh(this._boxGeo(width + 0.12, 0.09, depth + 0.12), pilasterMat);
      midBand.position.y = plinthHeight + wallHeight * 0.52;
      grp.add(midBand);
    }

    // 4. Recessed Doorway
    this._addBuildingDoorway(grp, {
      depth,
      plinthHeight,
      trimMat,
      doorMat,
      stoneMat: plinthMat,
      glassMat,
      brassMat,
      style,
    });

    // 5. Multi-pane Mullioned Windows on BOTH front & side walls
    const shutterMat =
      style === 'house'
        ? roofMat
        : style === 'mansion'
        ? this._stdMat(0x292524, { roughness: 0.85, flatShading: true })
        : null;
    const awningMat = style === 'arcade' ? roofMat : null;

    if (style === 'hq') {
      // Modern horizontal curtain-wall glass bands wrapping front & sides + vertical steel mullions
      const floorBands = [0.42, 0.62, 0.80];
      for (const frac of floorBands) {
        const by = plinthHeight + wallHeight * frac;
        const band = new THREE.Mesh(this._boxGeo(width + 0.04, 0.62, depth + 0.04), glassMat);
        band.position.y = by;
        grp.add(band);
        const ledge = new THREE.Mesh(this._boxGeo(width + 0.14, 0.07, depth + 0.14), trimMat);
        ledge.position.y = by - 0.34;
        grp.add(ledge);
      }
      for (const mx of [-width * 0.25, 0, width * 0.25]) {
        const mullion = new THREE.Mesh(
          this._boxGeo(0.11, wallHeight * 0.62, depth + 0.08),
          trimMat
        );
        mullion.position.set(mx, plinthHeight + wallHeight * 0.64, 0);
        grp.add(mullion);
      }
      for (const wx of [-width * 0.32, width * 0.32]) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + 1.05,
          z: frontZ + 0.01,
          w: 0.92,
          h: 1.05,
          frameMat: trimMat,
          glassMat,
          sillMat: trimMat,
        });
      }
    } else if (style === 'gym') {
      // Front upper windows + clerestory side windows
      for (const wx of [-width * 0.33, width * 0.33]) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + wallHeight * 0.68,
          z: frontZ + 0.01,
          w: 0.72,
          h: 0.62,
          frameMat: trimMat,
          glassMat,
          sillMat,
        });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-depth * 0.22, depth * 0.22]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + wallHeight * 0.74,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.92,
            h: 0.44,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }
    } else {
      const frontWinY =
        style === 'mansion'
          ? plinthHeight + wallHeight * 0.46
          : style === 'league'
          ? plinthHeight + wallHeight * 0.48
          : plinthHeight + wallHeight * 0.56;
      const winH = style === 'mansion' || style === 'league' ? 1.02 : style === 'arcade' ? 0.94 : 0.72;
      const winW = style === 'arcade' ? 0.86 : 0.72;
      const frontWinX = style === 'league' ? [-width * 0.38, width * 0.38] : [-width * 0.31, width * 0.31];

      for (const wx of frontWinX) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: frontWinY,
          z: frontZ + 0.01,
          w: winW,
          h: winH,
          frameMat: trimMat,
          glassMat,
          sillMat,
          shutterMat,
          awningMat,
          hasFlowerBox: style === 'house',
          isArched: style === 'mansion',
        });
      }

      if (style === 'mansion' || style === 'league') {
        for (const wx of frontWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: plinthHeight + wallHeight * 0.78,
            z: frontZ + 0.01,
            w: 0.64,
            h: 0.54,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }

      // Side windows on left & right walls
      const sideZs = width >= 4.4 ? [-depth * 0.23, depth * 0.23] : [0];
      for (const sx of [-1, 1]) {
        for (const sz of sideZs) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: frontWinY,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.74,
            h: winH * 0.9,
            frameMat: trimMat,
            glassMat,
            sillMat,
            shutterMat,
            awningMat,
            isArched: style === 'mansion',
          });
        }
      }
    }

    // 6. Roof & Style-Specific Architectural Silhouettes
    const roofY = plinthHeight + wallHeight;

    if (style === 'house') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: true,
      });
    } else if (style === 'mansion') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: false,
        hasCresting: true,
      });
      // Twin stone chimneys
      for (const sx of [-1, 1]) {
        const ch = new THREE.Mesh(this._boxGeo(0.42, roofHeight * 0.85, 0.42), footMat);
        ch.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56, -depth * 0.16);
        ch.castShadow = true;
        grp.add(ch);
        const cap = new THREE.Mesh(this._boxGeo(0.54, 0.11, 0.54), plinthMat);
        cap.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56 + roofHeight * 0.43, -depth * 0.16);
        grp.add(cap);
      }
    } else if (style === 'gym') {
      // Grand colonnaded entrance pillars flanking the door
      const colGeo = this._cachedGeo('gym:col', () => new THREE.CylinderGeometry(0.11, 0.13, 1.72, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(side * 0.78, plinthHeight + 0.86, frontZ + 0.3);
        col.castShadow = true;
        grp.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.32, 0.1, 0.32), trimMat);
        cap.position.set(side * 0.78, plinthHeight + 1.72, frontZ + 0.3);
        grp.add(cap);
      }
      const entab = new THREE.Mesh(this._boxGeo(1.94, 0.16, 0.52), roofMat);
      entab.position.set(0, plinthHeight + 1.84, frontZ + 0.24);
      entab.castShadow = true;
      grp.add(entab);

      // Type-colored roof cornice & stepped parapet + hipped arena roof
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.18, depth + 0.44), roofMat);
      cornice.position.y = roofY + 0.04;
      cornice.castShadow = true;
      grp.add(cornice);

      const parapet = new THREE.Mesh(this._boxGeo(width + 0.18, 0.36, depth + 0.18), trimMat);
      parapet.position.y = roofY + 0.28;
      grp.add(parapet);

      const monitor = new THREE.Mesh(this._boxGeo(width * 0.76, roofHeight * 0.62, depth * 0.74), roofMat);
      monitor.position.y = roofY + 0.46 + roofHeight * 0.31;
      monitor.castShadow = true;
      grp.add(monitor);

      // Glowing geometric Gym crest medallion above entrance
      const crestRim = new THREE.Mesh(this._boxGeo(0.64, 0.64, 0.1), trimMat);
      crestRim.position.set(0, roofY + 0.16, frontZ + 0.22);
      crestRim.rotation.z = Math.PI * 0.25;
      grp.add(crestRim);

      const crestGlow = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.13),
        this._stdMat(roofColor, { emissive: roofColor, emissiveIntensity: 0.9, roughness: 0.2 })
      );
      crestGlow.position.set(0, roofY + 0.16, frontZ + 0.23);
      crestGlow.rotation.z = Math.PI * 0.25;
      grp.add(crestGlow);

      // Hanging type-colored banners on front facade
      for (const side of [-1, 1]) {
        const bx = side * (width * 0.36);
        const rod = new THREE.Mesh(this._boxGeo(0.44, 0.05, 0.06), trimMat);
        rod.position.set(bx, plinthHeight + 1.48, frontZ + 0.06);
        grp.add(rod);
        const banner = new THREE.Mesh(this._boxGeo(0.32, 0.86, 0.04), roofMat);
        banner.position.set(bx, plinthHeight + 1.02, frontZ + 0.06);
        grp.add(banner);
        const tip = new THREE.Mesh(this._boxGeo(0.22, 0.22, 0.045), brassMat);
        tip.position.set(bx, plinthHeight + 0.59, frontZ + 0.06);
        tip.rotation.z = Math.PI * 0.25;
        grp.add(tip);
      }
    } else if (style === 'arcade') {
      // Retro neon entertainment hall: marquee canopy + multi-color neon bands + rooftop crown sign
      const neonGold = this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonCyan = this._stdMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonPink = this._stdMat(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.9, roughness: 0.25 });

      const marquee = new THREE.Mesh(this._boxGeo(2.05, 0.26, 0.52), roofMat);
      marquee.position.set(0, plinthHeight + 1.76, frontZ + 0.24);
      marquee.castShadow = true;
      grp.add(marquee);
      const marqueeRim = new THREE.Mesh(this._boxGeo(2.12, 0.07, 0.56), neonGold);
      marqueeRim.position.set(0, plinthHeight + 1.88, frontZ + 0.24);
      grp.add(marqueeRim);

      // Multi-color neon trim bands around upper frieze
      const band1 = new THREE.Mesh(this._boxGeo(width + 0.16, 0.14, depth + 0.16), neonPink);
      band1.position.y = roofY - 0.18;
      grp.add(band1);
      const band2 = new THREE.Mesh(this._boxGeo(width + 0.2, 0.1, depth + 0.2), neonCyan);
      band2.position.y = roofY - 0.02;
      grp.add(band2);

      // Stepped parapet + illuminated rooftop crown sign
      const parapet = new THREE.Mesh(this._boxGeo(width + 0.3, 0.26, depth + 0.3), roofMat);
      parapet.position.y = roofY + 0.13;
      grp.add(parapet);

      const crownSign = new THREE.Mesh(this._boxGeo(2.4, 0.72, 0.22), trimMat);
      crownSign.position.set(0, roofY + 0.62, frontZ * 0.62);
      grp.add(crownSign);
      const crownFace = new THREE.Mesh(this._boxGeo(2.14, 0.5, 0.25), neonPink);
      crownFace.position.set(0, roofY + 0.62, frontZ * 0.62);
      grp.add(crownFace);
      const crownStar = new THREE.Mesh(this._boxGeo(0.36, 0.36, 0.28), neonGold);
      crownStar.position.set(0, roofY + 0.62, frontZ * 0.62);
      crownStar.rotation.z = Math.PI * 0.25;
      grp.add(crownStar);
    } else if (style === 'hq') {
      // Corporate skyscraper crown + glowing blue neon band + rooftop helipad + twin comm spires
      const neonBlue = this._stdMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.22 });
      const padMat = this._stdMat(0x334155, { roughness: 0.85, flatShading: true });
      const steelMat = this._stdMat(0x475569, { roughness: 0.4, metalness: 0.65 });

      const neonBand = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonBlue);
      neonBand.position.y = roofY - 0.18;
      grp.add(neonBand);

      const crown = new THREE.Mesh(this._boxGeo(width + 0.28, 0.28, depth + 0.28), trimMat);
      crown.position.y = roofY + 0.14;
      grp.add(crown);

      const roofDeck = new THREE.Mesh(this._boxGeo(width * 0.92, 0.14, depth * 0.92), roofMat);
      roofDeck.position.y = roofY + 0.32;
      grp.add(roofDeck);

      // Helipad
      const heliGeo = this._cachedGeo('hq:helipad', () => new THREE.CylinderGeometry(1.05, 1.05, 0.08, 16));
      const heli = new THREE.Mesh(heliGeo, padMat);
      heli.position.set(-0.55, roofY + 0.42, 0);
      grp.add(heli);
      const hMarkMat = this._stdMat(0xfef08a, { roughness: 0.6 });
      for (const hx of [-0.82, -0.28]) {
        const bar = new THREE.Mesh(this._boxGeo(0.11, 0.09, 0.72), hMarkMat);
        bar.position.set(hx, roofY + 0.43, 0);
        grp.add(bar);
      }
      const hCross = new THREE.Mesh(this._boxGeo(0.54, 0.09, 0.12), hMarkMat);
      hCross.position.set(-0.55, roofY + 0.43, 0);
      grp.add(hCross);

      // Twin communication spires
      const spireGeo = this._cachedGeo('hq:spire', () => new THREE.CylinderGeometry(0.035, 0.09, 1.35, 6));
      const tipMat = this._stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.95, roughness: 0.2 });
      const tipGeo = this._cachedGeo('hq:spireTip', () => new THREE.SphereGeometry(0.08, 8, 6));
      for (const sz of [-0.65, 0.65]) {
        const spire = new THREE.Mesh(spireGeo, steelMat);
        spire.position.set(width * 0.3, roofY + 0.4 + 0.675, sz);
        grp.add(spire);
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(width * 0.3, roofY + 0.4 + 1.38, sz);
        grp.add(tip);
      }
    } else if (style === 'league') {
      // Grand Pokemon League palace: 4 fluted front marble columns, golden pediment, domed pavilion & royal banners
      const colGeo = this._cachedGeo('league:col', () => new THREE.CylinderGeometry(0.12, 0.145, 2.35, 8));
      for (const cx of [-1.68, -0.78, 0.78, 1.68]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(cx, plinthHeight + 1.18, frontZ + 0.28);
        col.castShadow = true;
        grp.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.34, 0.1, 0.34), brassMat);
        cap.position.set(cx, plinthHeight + 2.36, frontZ + 0.28);
        grp.add(cap);
      }

      const porticoBeam = new THREE.Mesh(this._boxGeo(width * 0.78, 0.2, 0.56), sillMat);
      porticoBeam.position.set(0, plinthHeight + 2.48, frontZ + 0.26);
      grp.add(porticoBeam);

      const pedW = width * 0.4;
      const pedGeo = this._cachedGeo('league:pediment', () => {
        const s = new THREE.Shape();
        s.moveTo(-pedW, 0);
        s.lineTo(0, 0.88);
        s.lineTo(pedW, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.48, bevelEnabled: false });
        g.translate(0, 0, -0.24);
        return g;
      });
      const pediment = new THREE.Mesh(pedGeo, roofMat);
      pediment.position.set(0, plinthHeight + 2.58, frontZ + 0.26);
      pediment.castShadow = true;
      grp.add(pediment);

      const goldRim = new THREE.Mesh(this._boxGeo(width * 0.82, 0.08, 0.58), brassMat);
      goldRim.position.set(0, plinthHeight + 2.58, frontZ + 0.26);
      grp.add(goldRim);

      // Glowing champion crest in the pediment
      const crest = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.14),
        this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.2 })
      );
      crest.position.set(0, plinthHeight + 2.95, frontZ + 0.5);
      crest.rotation.z = Math.PI * 0.25;
      grp.add(crest);

      // Royal banners flanking facade
      const bannerMat = this._stdMat(0xb91c1c, { roughness: 0.72 });
      for (const bx of [-width * 0.22, width * 0.22]) {
        const banner = new THREE.Mesh(this._boxGeo(0.34, 1.35, 0.05), bannerMat);
        banner.position.set(bx, plinthHeight + 1.5, frontZ + 0.05);
        grp.add(banner);
        const trim = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.06), brassMat);
        trim.position.set(bx, plinthHeight + 0.82, frontZ + 0.055);
        grp.add(trim);
      }

      // Vaulted/domed central roof pavilion with golden finial
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.2, depth + 0.44), brassMat);
      cornice.position.y = roofY + 0.06;
      grp.add(cornice);

      const drumGeo = this._cachedGeo('league:drum', () => new THREE.CylinderGeometry(1.55, 1.7, 0.58, 12));
      const drum = new THREE.Mesh(drumGeo, sillMat);
      drum.position.y = roofY + 0.42;
      drum.castShadow = true;
      grp.add(drum);

      const domeGeo = this._cachedGeo(
        'league:dome',
        () => new THREE.SphereGeometry(1.55, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const dome = new THREE.Mesh(domeGeo, roofMat);
      dome.position.y = roofY + 0.7;
      dome.castShadow = true;
      grp.add(dome);

      const finialPole = new THREE.Mesh(
        this._cachedGeo('league:finialPole', () => new THREE.CylinderGeometry(0.05, 0.09, 0.58, 8)),
        brassMat
      );
      finialPole.position.y = roofY + 2.38;
      grp.add(finialPole);
      const finialOrb = new THREE.Mesh(
        this._cachedGeo('league:finialOrb', () => new THREE.SphereGeometry(0.16, 10, 8)),
        brassMat
      );
      finialOrb.position.y = roofY + 2.7;
      grp.add(finialOrb);
    }

    if (hasNeonBand && style !== 'arcade' && style !== 'hq' && style !== 'league') {
      const neonMat = this._stdMat(0xfacc15, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonMat);
      band.position.y = roofY - 0.28;
      grp.add(band);
    }

    this.group.add(grp);
    if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
      this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
    } else {
      this.obstacles.push({ x, z, radius: obstacleRadius });
    }
  }

  _buildDoorMats() {
    const stonePadMat = this._stdMat(0x94a3b8, { roughness: 0.92, flatShading: true });
    const borderMat = this._stdMat(0xfef2f2, { roughness: 0.85 });
    const trimMat = this._stdMat(0x991b1b, { roughness: 0.82 });
    const matFill = this._stdMat(0xdc2626, {
      roughness: 0.78,
      emissive: 0x991b1b,
      emissiveIntensity: 0.24,
    });
    const accentMat = this._stdMat(0xfef3c7, { roughness: 0.7 });

    const padGeo = this._boxGeo(1.58, 0.036, 1.04);
    const outerGeo = this._boxGeo(1.42, 0.038, 0.9);
    const trimGeo = this._boxGeo(1.28, 0.044, 0.76);
    const innerGeo = this._boxGeo(1.16, 0.048, 0.64);
    const cornerGeo = this._boxGeo(0.11, 0.052, 0.11);
    const stripeGeo = this._boxGeo(0.86, 0.052, 0.045);
    const arrowBarGeo = this._boxGeo(0.18, 0.054, 0.055);
    const arrowTipGeo = this._boxGeo(0.12, 0.054, 0.12);

    for (const d of this.doors) {
      const y = getEffectiveGroundHeight(d.x, d.z) + 0.04;
      const matGrp = new THREE.Group();
      matGrp.position.set(d.x, y, d.z);

      const stonePad = new THREE.Mesh(padGeo, stonePadMat);
      stonePad.position.y = -0.018;
      stonePad.receiveShadow = true;
      matGrp.add(stonePad);

      const outer = new THREE.Mesh(outerGeo, borderMat);
      outer.position.y = 0.003;
      outer.receiveShadow = true;
      matGrp.add(outer);

      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = 0.008;
      trim.receiveShadow = true;
      matGrp.add(trim);

      const inner = new THREE.Mesh(innerGeo, matFill);
      inner.position.y = 0.013;
      inner.receiveShadow = true;
      matGrp.add(inner);

      for (const cx of [-0.52, 0.52]) {
        for (const cz of [-0.26, 0.26]) {
          const corner = new THREE.Mesh(cornerGeo, accentMat);
          corner.position.set(cx, 0.015, cz);
          matGrp.add(corner);
        }
      }

      for (const sz of [-0.24, 0.24]) {
        const stripe = new THREE.Mesh(stripeGeo, borderMat);
        stripe.position.set(0, 0.015, sz);
        matGrp.add(stripe);
      }

      const arrowShaft = new THREE.Mesh(arrowBarGeo, accentMat);
      arrowShaft.position.set(0, 0.016, 0.05);
      arrowShaft.rotation.y = Math.PI * 0.5;
      matGrp.add(arrowShaft);

      const arrowHead = new THREE.Mesh(arrowTipGeo, accentMat);
      arrowHead.position.set(0, 0.016, -0.06);
      arrowHead.rotation.y = Math.PI * 0.25;
      matGrp.add(arrowHead);

      this.group.add(matGrp);
    }
  }

  _isClearForProp(x, z, minRoadClear = 2.6) {
    if (getTerrainHeight(x, z) < 0.02) return false;
    if (getBridgeAt(x, z) || getHarborPierAt(x, z)) return false;
    if (minRoadDistance(x, z) < minRoadClear) return false;

    for (const tc of KANTO_TOWNS) {
      if (Math.hypot(x - tc.x, z - tc.z) < tc.r * 0.88) return false;
    }
    for (const lm of KANTO_LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < 5.5) return false;
    }
    for (const d of this.doors) {
      if (Math.hypot(x - d.x, z - d.z) < 3.6) return false;
      if (Math.hypot(x - d.exitX, z - d.exitZ) < 3.2) return false;
    }
    for (const b of KANTO_CUT_BUSHES) {
      if (Math.hypot(x - b.x, z - b.z) < 3.2) return false;
    }
    for (const g of KANTO_WORLD_GATES) {
      if (Math.hypot(x - g.x, z - g.z) < (g.radius || 2.8) + 1.4) return false;
    }
    for (const zObj of ZONES) {
      if (zObj.isWater) continue;
      if (Array.isArray(zObj.grassPatches) && zObj.grassPatches.length > 0) {
        for (const p of zObj.grassPatches) {
          if (Math.abs(x - p.x) < p.hw + 1.2 && Math.abs(z - p.z) < p.hd + 1.2) {
            return false;
          }
        }
      } else if (Math.hypot(x - zObj.center.x, z - zObj.center.z) < zObj.radius + 1.1) {
        return false;
      }
    }
    for (const ledge of KANTO_LEDGES) {
      const fx = ledge.dirX || 0;
      const fz = ledge.dirZ ?? 1;
      const tx = fz;
      const tz = -fx;
      const alongT = Math.abs((x - ledge.x) * tx + (z - ledge.z) * tz);
      const alongF = Math.abs((x - ledge.x) * fx + (z - ledge.z) * fz);
      if (alongT < ledge.halfWidth + 1.8 && alongF < 2.8) {
        return false;
      }
    }
    const statics =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;
    for (const st of statics) {
      if (st?.interiorId) continue;
      if (Math.hypot(x - st.x, z - st.z) < 4.0) return false;
    }
    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];
    for (const sn of storyList) {
      if (sn?.interiorId) continue;
      const sx = sn?.x ?? sn?.pos?.x;
      const sz = sn?.z ?? sn?.pos?.z;
      if (typeof sx === 'number' && typeof sz === 'number' && Math.hypot(x - sx, z - sz) < 3.0) {
        return false;
      }
    }
    const trainerList = Array.isArray(TRAINERS) ? TRAINERS : Object.values(TRAINERS || {});
    for (const tr of trainerList) {
      if (tr?.interiorId) continue;
      const tx = tr?.x ?? tr?.pos?.x;
      const tz = tr?.z ?? tr?.pos?.z;
      if (typeof tx === 'number' && typeof tz === 'number' && Math.hypot(x - tx, z - tz) < 2.4) {
        return false;
      }
    }
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (const o of orbList) {
      const ox = o?.x ?? o?.pos?.x;
      const oz = o?.z ?? o?.pos?.z;
      if (typeof ox === 'number' && typeof oz === 'number' && Math.hypot(x - ox, z - oz) < 2.2) {
        return false;
      }
    }
    const signList = Array.isArray(ROUTE_SIGNS) ? ROUTE_SIGNS : [];
    for (const s of signList) {
      const sx = s?.x ?? s?.pos?.x;
      const sz = s?.z ?? s?.pos?.z;
      if (typeof sx === 'number' && typeof sz === 'number' && Math.hypot(x - sx, z - sz) < 2.2) {
        return false;
      }
    }
    return true;
  }

  _buildPalletTownDetails() {
    // Authentic pokered Pallet Town: crisp white wooden perimeter/lawn fences & bright flower patches
    // Kept clear of Player's House door (-83, 47.8), Prof. Joe's Lab door (-71, 57.6), and all roads.
    const fenceSegments = [];
    const addFenceRunX = (xs, z) => {
      for (const x of xs) fenceSegments.push({ x, z, rotY: 0 });
    };
    const addFenceRunZ = (x, zs) => {
      for (const z of zs) fenceSegments.push({ x, z, rotY: Math.PI * 0.5 });
    };

    // North border flanking Route 1 exit (gap at x = -77)
    addFenceRunX([-87.2, -84.8, -82.4, -80.2, -73.8, -71.6, -69.2, -66.8], 40.2);
    // South border flanking Route 21 bridge & Lab road (gap at x = -77)
    addFenceRunX([-87.2, -84.8, -82.4, -80.2, -73.8, -71.4, -69.0, -66.6], 60.4);
    // West & East Pallet Town perimeter borders
    addFenceRunZ(-88.8, [42.0, 44.5, 47.0, 49.5, 52.0, 54.5, 57.0, 59.0]);
    addFenceRunZ(-65.2, [42.0, 44.5, 47.0, 49.5, 52.0, 54.5, 57.0, 59.0]);
    // Iconic Pallet Town interior white wooden fence south of Player's House
    addFenceRunX([-84.4, -82.4], 52.8);

    const whiteWoodMat = this._stdMat(0xf8fafc, { roughness: 0.72, flatShading: true });
    const postGeo = this._cachedGeo('pallet:fencePost', () => {
      const shaft = new THREE.BoxGeometry(0.18, 0.86, 0.18);
      shaft.translate(0, 0.43, 0);
      const collar = new THREE.BoxGeometry(0.22, 0.05, 0.22);
      collar.translate(0, 0.885, 0);
      const cap = new THREE.ConeGeometry(0.15, 0.14, 4);
      cap.rotateY(Math.PI * 0.25);
      cap.translate(0, 0.98, 0);
      return mergeGeoParts([shaft, collar, cap]);
    });
    const railGeo = this._boxGeo(2.16, 0.11, 0.08);
    const picketGeo = this._cachedGeo('pallet:fencePicket', () => {
      const slat = new THREE.BoxGeometry(0.12, 0.68, 0.05);
      slat.translate(0, 0.42, 0);
      const tip = new THREE.ConeGeometry(0.082, 0.12, 4);
      tip.rotateY(Math.PI * 0.25);
      tip.scale(1.0, 1.0, 0.45);
      tip.translate(0, 0.82, 0);
      return mergeGeoParts([slat, tip]);
    });

    const picketOffsets = [-0.64, -0.32, 0, 0.32, 0.64];
    const postInst = new THREE.InstancedMesh(postGeo, whiteWoodMat, fenceSegments.length * 2);
    const railInst = new THREE.InstancedMesh(railGeo, whiteWoodMat, fenceSegments.length * 2);
    const picketInst = new THREE.InstancedMesh(
      picketGeo,
      whiteWoodMat,
      fenceSegments.length * picketOffsets.length
    );
    postInst.castShadow = this.graphicsQuality === 'high';
    postInst.receiveShadow = true;
    railInst.castShadow = this.graphicsQuality === 'high';
    railInst.receiveShadow = true;
    picketInst.castShadow = this.graphicsQuality === 'high';
    picketInst.receiveShadow = true;
    postInst.userData.defaultCastShadow = true;
    railInst.userData.defaultCastShadow = true;
    picketInst.userData.defaultCastShadow = true;

    const dummy = new THREE.Object3D();
    let postIdx = 0;
    let railIdx = 0;
    let picketIdx = 0;
    for (const seg of fenceSegments) {
      const baseY = getTerrainHeight(seg.x, seg.z) - 0.03;
      const cosR = Math.cos(seg.rotY);
      const sinR = Math.sin(seg.rotY);

      for (const endOff of [-0.96, 0.96]) {
        dummy.position.set(seg.x + cosR * endOff, baseY, seg.z - sinR * endOff);
        dummy.rotation.set(0, seg.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(postIdx++, dummy.matrix);
      }
      for (const railY of [0.28, 0.68]) {
        dummy.position.set(seg.x, baseY + railY, seg.z);
        dummy.rotation.set(0, seg.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        railInst.setMatrixAt(railIdx++, dummy.matrix);
      }
      for (const pOff of picketOffsets) {
        dummy.position.set(seg.x + cosR * pOff, baseY, seg.z - sinR * pOff);
        dummy.rotation.set(0, seg.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        picketInst.setMatrixAt(picketIdx++, dummy.matrix);
      }

      this.obstacles.push({ x: seg.x, z: seg.z, radius: 0.56 });
    }
    postInst.instanceMatrix.needsUpdate = true;
    railInst.instanceMatrix.needsUpdate = true;
    picketInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, railInst, picketInst);
    this.instancedBatches.push(postInst, railInst, picketInst);

    // Small bright Pallet Town flower patches (walkable, non-blocking)
    const flowerSpots = [
      // West Pallet lawn (south of interior white fence)
      { x: -84.8, z: 55.2, c: 0xef4444 },
      { x: -83.7, z: 55.2, c: 0xfacc15 },
      { x: -82.6, z: 55.2, c: 0x38bdf8 },
      { x: -84.8, z: 56.3, c: 0xf472b6 },
      { x: -83.7, z: 56.3, c: 0xef4444 },
      { x: -82.6, z: 56.3, c: 0xfacc15 },
      // East Pallet lawn (east of Lab, south of road)
      { x: -67.6, z: 51.0, c: 0xfacc15 },
      { x: -66.6, z: 51.0, c: 0xef4444 },
      { x: -67.6, z: 52.1, c: 0x38bdf8 },
      { x: -66.6, z: 52.1, c: 0xf472b6 },
      { x: -67.6, z: 53.2, c: 0xef4444 },
      { x: -66.6, z: 53.2, c: 0xfacc15 },
      // Cozy doorstep lawn accents clear of doors (-83, 47.8) & (-71, 57.6)
      { x: -86.2, z: 47.3, c: 0xf472b6 },
      { x: -86.2, z: 48.1, c: 0xfacc15 },
      { x: -67.6, z: 47.3, c: 0x38bdf8 },
      { x: -67.6, z: 48.1, c: 0xef4444 },
    ];

    const leafGeo = this._cachedGeo('pallet:flowerLeaf', () => {
      const parts = [];
      for (let li = 0; li < 6; li++) {
        const ang = (li / 6) * Math.PI * 2;
        const blade = new THREE.ConeGeometry(0.085, 0.28, 4);
        blade.rotateX(Math.PI * 0.42);
        blade.scale(1.0, 0.45, 1.0);
        blade.translate(0, 0.045, 0.14);
        blade.rotateY(ang);
        parts.push(blade);
      }
      return mergeGeoParts(parts);
    });
    const leafMat = this._stdMat(0x22c55e, { roughness: 0.86, flatShading: true });

    const blossomCenters = [
      { x: 0, y: 0.18, z: 0, s: 1.05 },
      { x: -0.12, y: 0.125, z: 0.09, s: 0.78 },
      { x: 0.12, y: 0.135, z: -0.08, s: 0.82 },
    ];

    const petalGeo = this._cachedGeo('pallet:flowerPetals', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        for (let pi = 0; pi < 5; pi++) {
          const ang = (pi / 5) * Math.PI * 2;
          const petal = new THREE.SphereGeometry(0.052 * bc.s, 6, 5);
          petal.scale(1.05, 0.55, 1.38);
          petal.translate(0, 0, 0.072 * bc.s);
          petal.rotateX(-0.18);
          petal.rotateY(ang);
          petal.translate(bc.x, bc.y, bc.z);
          parts.push(petal);
        }
      }
      return mergeGeoParts(parts);
    });
    const petalMat = this._stdMat(0xffffff, { roughness: 0.62, flatShading: true });

    const stamenGeo = this._cachedGeo('pallet:flowerStamen', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        const dome = new THREE.SphereGeometry(0.042 * bc.s, 6, 5);
        dome.scale(1.0, 0.75, 1.0);
        dome.translate(bc.x, bc.y + 0.015, bc.z);
        parts.push(dome);
      }
      return mergeGeoParts(parts);
    });
    const stamenMat = this._stdMat(0xfbbf24, {
      roughness: 0.45,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.25,
    });

    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, flowerSpots.length);
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, flowerSpots.length);
    const stamenInst = new THREE.InstancedMesh(stamenGeo, stamenMat, flowerSpots.length);
    leafInst.receiveShadow = true;
    const tmpCol = new THREE.Color();

    flowerSpots.forEach((fl, i) => {
      const fy = getTerrainHeight(fl.x, fl.z) - 0.01;
      dummy.position.set(fl.x, fy, fl.z);
      dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
      petalInst.setMatrixAt(i, dummy.matrix);
      stamenInst.setMatrixAt(i, dummy.matrix);
      petalInst.setColorAt(i, tmpCol.setHex(fl.c));
    });
    leafInst.instanceMatrix.needsUpdate = true;
    petalInst.instanceMatrix.needsUpdate = true;
    stamenInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    this.group.add(leafInst, petalInst, stamenInst);
    this.instancedBatches.push(leafInst, petalInst, stamenInst);
  }

  async _populateInstancedProps() {
    // 1. Tall Grass placed strictly inside each land zone's grassPatches
    const grassPlacements = [];
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      if (zone.isWater) continue;
      const patches = zone.grassPatches;
      if (Array.isArray(patches) && patches.length > 0) {
        for (let pi = 0; pi < patches.length; pi++) {
          const p = patches[pi];
          const cols = Math.max(2, Math.round((p.hw * 2) / 1.45));
          const rows = Math.max(2, Math.round((p.hd * 2) / 1.45));
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const u = ((c + 0.5) / cols) * 2 - 1;
              const v = ((r + 0.5) / rows) * 2 - 1;
              const jx = Math.sin((zi + 1) * 3.1 + c * 1.7 + r * 2.3 + pi) * 0.22;
              const jz = Math.cos((zi + 2) * 2.7 + c * 2.1 + r * 1.3 + pi) * 0.22;
              const gx = THREE.MathUtils.clamp(
                p.x + u * Math.max(0.2, p.hw - 0.35) + jx,
                p.x - p.hw + 0.2,
                p.x + p.hw - 0.2
              );
              const gz = THREE.MathUtils.clamp(
                p.z + v * Math.max(0.2, p.hd - 0.35) + jz,
                p.z - p.hd + 0.2,
                p.z + p.hd - 0.2
              );
              if (getTerrainHeight(gx, gz) < -0.15) continue;
              grassPlacements.push({
                x: gx,
                y: getEffectiveGroundHeight(gx, gz) - 0.04,
                z: gz,
                rotY: ((c * 1.9 + r * 2.7 + zi) % (Math.PI * 2)),
                scale: 0.9 + ((c + r) % 3) * 0.1,
              });
            }
          }
        }
      } else {
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + ((zi + i) % 3) * 0.42;
          const dist = (0.24 + ((i * 31 + zi * 17) % 100) / 145) * (zone.radius - 1.1);
          const gx = zone.center.x + Math.cos(ang) * dist;
          const gz = zone.center.z + Math.sin(ang) * dist;
          if (getTerrainHeight(gx, gz) < -0.15) continue;
          grassPlacements.push({
            x: gx,
            y: getEffectiveGroundHeight(gx, gz) - 0.04,
            z: gz,
            rotY: ang * 1.6,
            scale: 0.92 + (i % 3) * 0.12,
          });
        }
      }
    }
    await this._addInstancedProp('/models/props/tall_grass.glb', grassPlacements, {
      targetHeight: 0.85,
      castShadow: false,
      fallbackColor: 0x16a34a,
      isGrass: true,
    });

    // 2. Oak & Pine Trees across Kanto mainland, Viridian Forest, Routes 1-8, Safari Zone (~200 instances)
    const oakPlacements = [];
    const pinePlacements = [];
    for (let i = 0; i < 360; i++) {
      // Deterministic golden-angle spread across Kanto [-110..110]
      const t = i / 360;
      const x = -110 + ((i * 73) % 220);
      const z = -98 + Math.floor((t * 195 + ((i * 29) % 37)) % 195);
      if (z < -68 && x > -90 && x < 20) continue; // Rocky Mt. Moon region uses boulders/snow pines
      if (!this._isClearForProp(x, z, 2.7)) continue;

      const inViridianForest = Math.hypot(x + 77, z + 38) < 18;
      const isNorth = z < -45;
      const p = {
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: (x * 0.37 + z * 0.51) % (Math.PI * 2),
        scale: 0.88 + (i % 4) * 0.11,
      };
      if (inViridianForest || isNorth || i % 3 === 0) {
        if (pinePlacements.length < 95) pinePlacements.push(p);
      } else if (oakPlacements.length < 115) {
        oakPlacements.push(p);
      }
      if (oakPlacements.length >= 115 && pinePlacements.length >= 95) break;
    }

    await this._addInstancedProp('/models/props/tree_oak.glb', oakPlacements, {
      targetHeight: 4.3,
      fallbackColor: 0x22c55e,
      obstacleRadius: 1.0,
    });
    await this._addInstancedProp('/models/props/tree_pine.glb', pinePlacements, {
      targetHeight: 4.8,
      fallbackColor: 0x15803d,
      obstacleRadius: 0.95,
    });

    // 3. Mountain Boulders along Mt. Moon, Route 3, Route 9, Rock Tunnel, Victory Road, Cinnabar (~60 instances)
    const rockPlacements = [];
    const rockHubs = [
      [-49, -63], [-21, -77], [7, -77], [77, -77], [91, -56], [103, -49], [-105, -38], [-105, -62], [-77, 105],
    ];
    for (let hi = 0; hi < rockHubs.length; hi++) {
      const [hx, hz] = rockHubs[hi];
      for (let k = 0; k < 8; k++) {
        const ang = k * 0.82 + hi * 1.1;
        const rad = 8.5 + (k % 3) * 4.2;
        const rx = hx + Math.cos(ang) * rad;
        const rz = hz + Math.sin(ang) * rad;
        if (!this._isClearForProp(rx, rz, 2.4)) continue;
        rockPlacements.push({
          x: rx,
          y: getTerrainHeight(rx, rz) - 0.05,
          z: rz,
          rotY: ang * 1.3,
          scale: 0.85 + (k % 3) * 0.22,
        });
      }
    }
    await this._addInstancedProp('/models/props/rock_prop.glb', rockPlacements, {
      targetHeight: 1.5,
      fallbackColor: 0x78716c,
      obstacleRadius: 0.85,
    });

    // 4. Snow Pines on Northern Mountain Rim & Seafoam Islands (~32 instances)
    const snowPinePlacements = [];
    for (let i = 0; i < 48; i++) {
      const x = -112 + ((i * 19) % 224);
      const z = i < 40 ? -102 - (i % 4) * 3.5 : 102 + (i % 3) * 3.5;
      if (i >= 40 && Math.hypot(x + 38, z - 105) > 10) continue;
      if (!this._isClearForProp(x, z, 2.6)) continue;
      snowPinePlacements.push({
        x,
        y: getTerrainHeight(x, z) - 0.06,
        z,
        rotY: i * 0.7,
        scale: 0.88 + (i % 3) * 0.14,
      });
    }
    await this._addInstancedProp('/models/props/pine_snow.glb', snowPinePlacements, {
      targetHeight: 4.5,
      fallbackColor: 0xcbd5e1,
      obstacleRadius: 0.95,
    });

    // 5. Mystic Crystal Pillars around Cerulean Cave, Power Plant, Lavender Tower, Indigo Plateau (~20 instances)
    const crystalHubs = [
      [21, -92], [103, -49], [95, -35], [-105, -80],
    ];
    const crystalPlacements = [];
    for (let hi = 0; hi < crystalHubs.length; hi++) {
      const [cx, cz] = crystalHubs[hi];
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + hi * 0.5;
        const rad = 5.5 + (k % 2) * 3.2;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        if (!this._isClearForProp(x, z, 2.3)) continue;
        crystalPlacements.push({
          x,
          y: getTerrainHeight(x, z) - 0.05,
          z,
          rotY: ang,
          scale: 0.9 + (k % 3) * 0.14,
        });
      }
    }
    await this._addInstancedProp('/models/props/crystal_pillar.glb', crystalPlacements, {
      targetHeight: 2.6,
      fallbackColor: 0xa855f7,
      obstacleRadius: 0.7,
    });

    // 6. Ember Cacti / Dry Scrub along Cycling Road, Route 11 & Cinnabar (~24 instances)
    const cactusPlacements = [];
    const scrubHubs = [[63, 21], [-42, 14], [-77, 105]];
    for (let hi = 0; hi < scrubHubs.length; hi++) {
      const [sx, sz] = scrubHubs[hi];
      for (let k = 0; k < 10; k++) {
        const ang = k * 0.68 + hi;
        const rad = 8.5 + (k % 3) * 3.2;
        const x = sx + Math.cos(ang) * rad;
        const z = sz + Math.sin(ang) * rad;
        if (!this._isClearForProp(x, z, 2.5)) continue;
        cactusPlacements.push({
          x,
          y: getTerrainHeight(x, z) - 0.05,
          z,
          rotY: ang,
          scale: 0.85 + (k % 3) * 0.14,
        });
      }
    }
    await this._addInstancedProp('/models/props/cactus_ember.glb', cactusPlacements, {
      targetHeight: 2.3,
      fallbackColor: 0xea580c,
      obstacleRadius: 0.65,
    });
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainerPos.set(-77, getEffectiveGroundHeight(-77, 50), 50);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');

    // Glowing Surfboard + water-ripple ring attached to player (visible only when surfActive)
    const boardGrp = new THREE.Group();
    const boardMat = this._stdMat(0x06b6d4, {
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    });
    const stripeMat = this._stdMat(0xf8fafc, {
      roughness: 0.35,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.35,
    });
    const boardGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.09, 14);
    boardGeo.scale(0.95, 1.0, 2.25);
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.y = 0.05;
    boardGrp.add(boardMesh);

    const stripeMesh = new THREE.Mesh(this._boxGeo(0.16, 0.1, 1.5), stripeMat);
    stripeMesh.position.y = 0.06;
    boardGrp.add(stripeMesh);

    boardGrp.visible = this.surfActive;
    this.surfboardMesh = boardGrp;
    this.trainer.root.add(boardGrp);

    const rippleGeo = new THREE.RingGeometry(0.66, 0.94, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.68,
    });
    this.surfRippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
    this.surfRippleMesh.position.y = 0.03;
    this.surfRippleMesh.visible = this.surfActive;
    this.trainer.root.add(this.surfRippleMesh);

    this.group.add(this.trainer.root);
  }

  async _spawnNpcsAndTrainers() {
    const npcList = Array.isArray(NPCS) ? NPCS : Object.values(NPCS || {});
    for (const npc of npcList) {
      if (npc?.interiorId) continue;
      const x = npc.x ?? npc.pos?.x ?? 0;
      const z = npc.z ?? npc.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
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
      const y = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(tr.yaw ?? tr.facing ?? 0);
      const inst = await instantiateModel(tr.modelUrl || '/models/npcs/trainer_scout.glb', {
        targetHeight: 1.62,
        fallbackColor: 0xf43f5e,
      });
      inst.root.position.set(x, y, z);
      inst.root.rotation.y = yaw;
      inst.play('Idle');
      this.group.add(inst.root);
      const obstacleRef = { x, z, radius: 0.62 };
      this.obstacles.push(obstacleRef);

      const alertSprite = createAlertSprite();
      alertSprite.position.set(0, 2.15, 0);
      inst.root.add(alertSprite);

      const isBoss = Boolean(tr.badge || tr.badgeId || tr.isGymLeader || tr.isChampion);
      const sightRange =
        typeof tr.sightRange === 'number' ? tr.sightRange : isBoss ? 0 : 7.0;

      this.trainerEntities.push({
        data: tr,
        inst,
        alertSprite,
        alertTimer: 0,
        obstacleRef,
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

  async _spawnStoryNpcs() {
    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (let i = 0; i < storyList.length; i++) {
      const s = storyList[i];
      if (!s || s.interiorId) continue;
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const groundY = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(s.yaw ?? s.facing ?? 0);
      const isPedestal = !s.modelUrl;
      const modelUrl = s.modelUrl
        ? s.modelUrl
        : s.id === 'celadon_eevee'
        ? '/models/joeball.glb'
        : '/models/props/item_orb.glb';

      const inst = await instantiateModel(modelUrl, {
        targetHeight: isPedestal ? 0.58 : 1.6,
        fallbackColor: isPedestal ? 0xfacc15 : 0x38bdf8,
      });

      const baseY = isPedestal ? groundY + 0.1 : groundY;
      inst.root.position.set(x, baseY, z);
      inst.root.rotation.y = yaw;
      if (!isPedestal) {
        inst.play('Idle');
      }

      const collected = Boolean(s.storyFlag && this.storyFlags.has(s.storyFlag));
      if (isPedestal) {
        inst.root.visible = !collected;
      }

      this.group.add(inst.root);

      const entity = {
        data: s,
        kind: 'story_npc',
        storyFlag: s.storyFlag || null,
        isPedestal,
        collected,
        inst,
        x,
        baseY,
        z,
        yaw,
        phase: i * 0.85,
      };
      this.storyEntities.push(entity);
      this.obstacles.push({
        x,
        z,
        radius: 0.58,
        isActive: () => !(entity.isPedestal && entity.collected),
      });
    }
  }

  _faceEntityTowardPlayer(ent) {
    if (!ent || !ent.inst?.root || ent.isPedestal) return;
    const dx = this.trainerPos.x - ent.x;
    const dz = this.trainerPos.z - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    ent.inst.root.rotation.y = yaw;
  }

  async _spawnItemOrbs() {
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (let i = 0; i < orbList.length; i++) {
      const orb = orbList[i];
      const x = orb.x ?? orb.pos?.x ?? 0;
      const z = orb.z ?? orb.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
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
    // Spawn 1 wandering animated wild Copollamon inside a tall grass patch per land zone
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      if (zone.isWater) continue;
      const spId =
        zone.pool?.find((id) => Boolean(SPECIES[id])) ||
        zone.slots?.find((s) => Boolean(SPECIES[s.speciesId]))?.speciesId;
      if (!spId) continue;
      const patches = zone.grassPatches;
      if (Array.isArray(patches) && patches.length > 0) {
        const homePatch = patches[zi % patches.length];
        await this._createWildInstance(zone, spId, homePatch.x, homePatch.z, homePatch);
      } else {
        const dx = zi % 2 === 0 ? 1.4 : -1.4;
        const dz = zi % 3 === 0 ? -1.2 : 1.2;
        await this._createWildInstance(zone, spId, zone.center.x + dx, zone.center.z + dz, null);
      }
    }
  }

  async _createWildInstance(zone, speciesId, x, z, homePatch = null) {
    const spec = SPECIES[speciesId];
    const inst = await instantiateModel(spec.modelUrl, {
      targetHeight: spec.targetHeight || 1.0,
    });
    const y = getEffectiveGroundHeight(x, z);
    inst.root.position.set(x, y, z);
    inst.play('Idle');
    this.group.add(inst.root);

    const minLvl = zone.levelRange?.[0] ?? 3;
    const maxLvl = zone.levelRange?.[1] ?? minLvl;
    const level = minLvl + Math.floor(Math.random() * (maxLvl - minLvl + 1));

    const wild = {
      zone,
      homePatch,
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

  async _spawnStaticEncounters() {
    const staticsList =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;

    const postMat = this._stdMat(0x78350f, { roughness: 0.9, flatShading: true });
    const railMat = this._stdMat(0x92400e, { roughness: 0.86, flatShading: true });

    for (const stat of staticsList) {
      if (stat.interiorId) continue; // Dungeon statics live inside their interiors!
      const spec = SPECIES[stat.speciesId];
      const groundY = getEffectiveGroundHeight(stat.x, stat.z);
      const isFloating = stat.isMewtwo || stat.speciesId === 'articunojoe' || stat.speciesId === 'zapdosjoe' || stat.speciesId === 'moltresjoe';
      const baseY = groundY + (stat.isMewtwo ? 0.95 : isFloating ? 0.45 : 0.02);

      const inst = await instantiateModel(
        spec?.modelUrl || `/models/creatures/${stat.speciesId}.glb`,
        {
          targetHeight: spec?.targetHeight || (stat.isMewtwo ? 1.72 : stat.speciesId === 'snorlaxjoe' ? 1.85 : 1.35),
          fallbackColor: stat.isMewtwo ? 0xfef08a : 0x38bdf8,
        }
      );
      inst.root.position.set(stat.x, baseY, stat.z);
      inst.play('Idle');
      this.group.add(inst.root);

      const isDefeated =
        this.defeatedStatics.has(stat.id) ||
        Boolean(stat.aliasId && this.defeatedStatics.has(stat.aliasId));

      const entity = {
        data: stat,
        id: stat.id,
        aliasId: stat.aliasId || null,
        speciesId: stat.speciesId,
        level: stat.level,
        isMewtwo: Boolean(stat.isMewtwo),
        isFloating,
        inst,
        x: stat.x,
        baseY,
        z: stat.z,
        defeated: isDefeated,
      };
      entity.inst.root.visible = !entity.defeated;
      this.staticEntities.push(entity);

      if (stat.isMewtwo) {
        const legGeo = new THREE.RingGeometry(2.1, 2.5, 36);
        legGeo.rotateX(-Math.PI / 2);
        const legMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        this.legendaryRing = new THREE.Mesh(legGeo, legMat);
        this.legendaryRing.position.set(stat.x, groundY + 0.1, stat.z);
        this.legendaryRing.visible = !entity.defeated;
        this.group.add(this.legendaryRing);
        this.legendaryEntity = entity;
      }
    }

    // Flanking wooden/rock fence posts near Snorlax blockers (-32, -35) and (91, 26)
    const snorlaxFlankPosts = [
      // Route 16 Cycling Road entrance flanking posts (north/south of (-32, -35))
      { x: -32.0, z: -37.6 },
      { x: -32.0, z: -39.4 },
      { x: -32.0, z: -32.4 },
      { x: -32.0, z: -30.6 },
      // Route 12 Silence Bridge entrance flanking posts (east/west of (91, 26))
      { x: 88.2, z: 25.5 },
      { x: 86.4, z: 25.5 },
      { x: 93.8, z: 25.5 },
      { x: 95.6, z: 25.5 },
    ];
    for (const fp of snorlaxFlankPosts) {
      const fy = getEffectiveGroundHeight(fp.x, fp.z);
      const post = new THREE.Mesh(this._boxGeo(0.56, 1.05, 0.56), postMat);
      post.position.set(fp.x, fy + 0.525, fp.z);
      post.castShadow = true;
      post.receiveShadow = true;
      this.group.add(post);

      const cap = new THREE.Mesh(this._boxGeo(0.66, 0.14, 0.66), railMat);
      cap.position.set(fp.x, fy + 1.08, fp.z);
      this.group.add(cap);

      this.obstacles.push({ x: fp.x, z: fp.z, radius: 0.72 });
    }
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      if (code === 'Space') e.preventDefault();
      this.keys.add(code);
      if (
        !e.repeat &&
        (code === 'KeyF' || code === 'Space' || code === 'Enter' || code === 'KeyZ') &&
        this.currentPrompt &&
        !this._trainerAlertPending
      ) {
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
      promptKind === 'slots'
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

  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this._guardCooldown = Math.max(0, this._guardCooldown - dt);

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
      const moveSpeed = this.bikeActive ? 11.6 : sprinting ? 9.6 : 6.2;

      const camFwdX = -Math.sin(this.cameraYaw);
      const camFwdZ = -Math.cos(this.cameraYaw);
      const camRightX = Math.cos(this.cameraYaw);
      const camRightZ = -Math.sin(this.cameraYaw);

      let mx = camFwdX * forward + camRightX * strafe;
      let mz = camFwdZ * forward + camRightZ * strafe;
      const len = Math.hypot(mx, mz);

      const curPx = this.trainerPos.x;
      const curPz = this.trainerPos.z;
      const onCyclingRoad =
        !this.surfActive &&
        curPx >= -46 &&
        curPx <= -16 &&
        curPz >= -32 &&
        curPz <= 72 &&
        Boolean(getBridgeAt(curPx, curPz)?.id === 'bridge_cycling' || minRoadDistance(curPx, curPz) < 2.2);
      const cyclingDriftZ = onCyclingRoad && forward <= 0 ? 2.2 * dt : 0;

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
          const clampedT = THREE.MathUtils.clamp(
            curT,
            -hopLedge.halfWidth + 0.45,
            hopLedge.halfWidth - 0.45
          );
          const rawLandX = hopLedge.x + tx * clampedT + fx * 1.45;
          const rawLandZ = hopLedge.z + tz * clampedT + fz * 1.45;
          const landTarget = this._resolveCollisions(
            rawLandX,
            rawLandZ,
            0.52,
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
            duration: 0.42,
          };
          this.trainerYaw = Math.atan2(fx, fz);
          this.trainer.play('Run', { timeScale: 1.15 });
          audio.playLedgeHop?.();
        } else {
          let targetX = nx;
          let targetZ = nz;
          let guardTriggered = false;

          // Guard barrier before starter: keep player in Pallet Town and block Route 1 north exit
          if (!this.hasStarter) {
            if (nz < 40 && Math.abs(nx + 77) < 16) {
              targetZ = 40.2;
              guardTriggered = true;
            }
            if (nx < -89 || nx > -65 || nz > 59.5 || nz < 40) {
              targetX = THREE.MathUtils.clamp(nx, -89.0, -65.0);
              targetZ = THREE.MathUtils.clamp(nz, 40.2, 59.5);
              if (nz < 40) guardTriggered = true;
            }
          }

          if (!this.surfActive) {
            this._facingWater =
              getTerrainHeight(targetX, targetZ) < -0.22 &&
              !getBridgeAt(targetX, targetZ) &&
              !getHarborPierAt(targetX, targetZ);
          } else {
            this._facingWater = false;
          }

          const resolved = this._resolveCollisions(targetX, targetZ, 0.52);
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

          if (this.surfActive) {
            const curTerrainH = getTerrainHeight(this.trainerPos.x, this.trainerPos.z);
            const onDeck = Boolean(
              getBridgeAt(this.trainerPos.x, this.trainerPos.z) ||
              getHarborPierAt(this.trainerPos.x, this.trainerPos.z)
            );
            if (curTerrainH < -0.18 && !onDeck) {
              this._surfEnteredWater = true;
            }
            if (this._surfEnteredWater && curTerrainH >= -0.05 && !onDeck) {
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

          this.trainer.play(this.bikeActive || sprinting ? 'Run' : 'Walk', {
            timeScale: this.bikeActive ? 1.25 : sprinting ? 1.15 : 1.0,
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

          if (movedDist > 0) {
            this.stepAccum += movedDist;
            while (this.stepAccum >= 1.8) {
              this.stepAccum -= 1.8;
              this.callbacks.onPlayerStep?.();
            }
          }

          const inWater =
            this.surfActive &&
            getTerrainHeight(this.trainerPos.x, this.trainerPos.z) < -0.18 &&
            !getBridgeAt(this.trainerPos.x, this.trainerPos.z) &&
            !getHarborPierAt(this.trainerPos.x, this.trainerPos.z);

          let encounterZone = null;
          if (inWater) {
            const isCeruleanRiver =
              this.trainerPos.x > 5 &&
              this.trainerPos.x < 50 &&
              this.trainerPos.z < -78;
            encounterZone = isCeruleanRiver
              ? getEncounterZoneById('cerulean_river') ||
                getEncounterZoneById('route_19_21_water')
              : getEncounterZoneById('route_19_21_water');
          } else {
            encounterZone = this._getGrassPatchAt(this.trainerPos.x, this.trainerPos.z)?.zone || null;
          }

          if (encounterZone && movedDist > 0 && this.repelSteps > 0) {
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
      } else {
        this.trainer.play('Idle');
      }
    } else {
      this.trainer.play('Idle');
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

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

    if (this.legendaryRing && this.legendaryRing.visible) {
      const pulse = 1 + Math.sin(elapsed * 2.8) * 0.08;
      this.legendaryRing.scale.set(pulse, pulse, 1);
    }

    // Check building Door Mats
    if (this.doorCooldown <= 0 && !this._trainerAlertPending) {
      for (const d of this.doors) {
        if (d.doorId === 'cerulean_cave' && !this.hallOfFame) continue;
        if (Math.hypot(px - d.x, pz - d.z) < 0.85) {
          this.doorCooldown = 0.85;
          this.keys.clear();
          this.callbacks.onEnterInterior?.(d);
          return;
        }
      }
    }

    // Update NPCs, Story NPCs & Trainers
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
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (st.isPedestal && st.collected) continue;
      const dx = st.x - px;
      const dz = st.z - pz;
      const distSq = dx * dx + dz * dz;
      if (st.isPedestal) {
        if (distSq <= cullSq) {
          st.inst.root.position.y = st.baseY + Math.sin(elapsed * 2.8 + st.phase) * 0.08;
          st.inst.root.rotation.y = elapsed * 1.2 + st.phase;
        }
      } else if (distSq <= cullSq) {
        st.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        st.inst.update(dt * 4);
      }
    }
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!g.blocked || !g.guardInst) continue;
      const dx = g.x - px;
      const dz = g.z - pz;
      if (dx * dx + dz * dz <= cullSq) {
        g.guardInst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        g.guardInst.update(dt * 4);
      }
    }
    this._checkTrainerSight(dt, elapsed, px, pz, cullSq);

    // Animate collectible item orbs
    for (const o of this.orbEntities) {
      if (o.collected) continue;
      const odx = o.x - px;
      const odz = o.z - pz;
      if (odx * odx + odz * odz <= cullSq) {
        o.inst.root.position.y = o.baseY + Math.sin(elapsed * 3.0 + o.phase) * 0.12;
        o.inst.root.rotation.y = elapsed * 1.4 + o.phase;
      }
    }

    // Animate Static Copollamons (Snorlax, Articuno, Zapdos, Moltres, Mewtwo)
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (s.defeated) continue;
      const sdx = s.x - px;
      const sdz = s.z - pz;
      if (sdx * sdx + sdz * sdz <= cullSq) {
        if (s.isFloating) {
          s.inst.root.position.y = s.baseY + Math.sin(elapsed * 2.2 + i) * 0.18;
          s.inst.root.rotation.y = Math.sin(elapsed * 0.6 + i) * 0.35;
        }
        s.inst.update(dt);
      } else if (((this._frameCount + i) & 3) === 0) {
        s.inst.update(dt * 4);
      }
    }

    this._updateInteractionPrompt();

    const activeZone = this._getZoneAt(px, pz);
    const zoneLabel = this._computeZoneLabel(activeZone);
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures
    let nearestWildLabel = null;
    let nearestDist = 999;

    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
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
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        }
        continue;
      }

      const wdx = w.pos.x - px;
      const wdz = w.pos.z - pz;
      const dSq = wdx * wdx + wdz * wdz;

      if (dSq <= cullSq) {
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
            w.inst.root.position.copy(w.pos);
            w.inst.root.rotation.y = Math.atan2(dx, dz);
            w.inst.play('Walk');
          }
        } else {
          w.waitTimer -= dt;
          w.inst.play('Idle');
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
        if (
          dTrainer < 1.35 &&
          this.encounterCooldown <= 0 &&
          !this._trainerAlertPending &&
          this._isInGrassPatch(px, pz)
        ) {
          this.encounterCooldown = 3.0;
          this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
          return;
        }
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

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
  }

  _clearTrainerApproach() {
    if (this._trainerApproach?.trainerEntity) {
      const t = this._trainerApproach.trainerEntity;
      t.alertSprite.visible = false;
      t.alertTimer = 0;
      t.inst.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  }

  _checkTrainerSight(dt, elapsed, px, pz, cullSq) {
    if (this._trainerApproach) {
      const ap = this._trainerApproach;
      const t = ap.trainerEntity;
      if (!t || t.defeated) {
        this._clearTrainerApproach();
        return;
      }

      const dx = px - t.x;
      const dz = pz - t.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        t.alertSprite.visible = true;
        t.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        t.inst.update(dt);
        if (ap.timer <= 0) {
          ap.phase = dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
        return;
      }

      if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        t.alertSprite.visible = true;
        t.alertSprite.position.y = 2.15;
        const stopDist = 1.8;
        if (dist > stopDist + 0.05 && ap.walkTimer < 2.2) {
          const walkSpeed = 4.6;
          const step = Math.min(dist - stopDist, walkSpeed * dt);
          const ux = dx / dist;
          const uz = dz / dist;
          t.x += ux * step;
          t.z += uz * step;
          t.y = getEffectiveGroundHeight(t.x, t.z);
          t.yaw = Math.atan2(dx, dz);
          t.inst.root.position.set(t.x, t.y, t.z);
          t.inst.root.rotation.y = t.yaw;
          t.inst.play('Walk');
          t.inst.update(dt);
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
          t.inst.root.rotation.y = t.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        t.alertSprite.visible = false;
        t.alertTimer = 0;
        t.inst.play('Idle');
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

      if (t.alertTimer > 0 && !this._trainerApproach) {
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
          if (dot > 0.72 && this._hasLineOfSight(t.x, t.z, px, pz, t.obstacleRef)) {
            this._triggerTrainerSightAlert(t);
            return;
          }
        }
      }
    }
  }

  _hasLineOfSight(ax, az, bx, bz, ignoreObstacle = null) {
    const dx = bx - ax;
    const dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq < 1e-4) return true;

    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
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
    return true;
  }

  _triggerTrainerSightAlert(t) {
    this._trainerAlertPending = true;
    this.keys.clear();
    this.trainer?.play('Idle');

    const dx = this.trainerPos.x - t.x;
    const dz = this.trainerPos.z - t.z;
    if (dx * dx + dz * dz > 1e-4) {
      t.yaw = Math.atan2(dx, dz);
      t.inst.root.rotation.y = t.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    t.alertSprite.position.set(0, 2.15, 0);
    t.alertSprite.visible = true;
    t.alertTimer = 3.0;
    t.inst.play('Idle');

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
      timer: 0.52,
      walkTimer: 0,
    };
  }

  _updateInteractionPrompt() {
    let best = null;
    let bestDist = 3.4;

    // 1. Friendly NPCs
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

    // 1b. Story NPCs & Gift Pedestals
    for (const st of this.storyEntities) {
      if (st.isPedestal && st.collected) continue;
      if (st.inst?.root && !st.inst.root.visible) continue;
      const d = Math.hypot(this.trainerPos.x - st.x, this.trainerPos.z - st.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          kind: 'story_npc',
          id: st.data.id,
          label: st.data.label || `Talk to ${st.data.name || 'NPC'}`,
          storyNpc: st.data,
        };
      }
    }

    // 2. Trainers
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

    // 3b. Hidden Items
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

    // 3c. Route Signs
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

    // 3d. Building Door Mats
    for (const d of this.doors) {
      const dist = Math.hypot(this.trainerPos.x - d.x, this.trainerPos.z - d.z);
      if (dist < Math.min(bestDist, 2.1)) {
        bestDist = dist;
        const doorLabel = String(d.label || d.doorId)
          .replace(/\{PLAYER\}/gi, this.playerName || 'JOE')
          .replace(/\{RIVAL\}/gi, this.rivalName || 'EVIL JOE');
        best = {
          kind: 'door',
          id: d.doorId,
          label: `Enter ${doorLabel}`,
          door: d,
        };
      }
    }

    // 4. Static Copollamons (Snorlax blockers)
    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const d = Math.hypot(this.trainerPos.x - stat.x, this.trainerPos.z - stat.z);
      const maxRange = stat.isMewtwo ? 4.0 : stat.speciesId === 'snorlaxjoe' ? 3.8 : 3.4;
      if (d < maxRange && d < bestDist + 0.6) {
        bestDist = d;
        const spName = stat.data?.name || SPECIES[stat.speciesId]?.name || stat.speciesId;
        best = {
          kind: stat.isMewtwo ? 'legendary' : 'static_encounter',
          id: stat.id,
          staticId: stat.id,
          speciesId: stat.speciesId,
          level: stat.level,
          label: stat.isMewtwo
            ? `Challenge Legendary Lv.${stat.level} ${spName}!`
            : `Challenge Lv.${stat.level} ${spName}!`,
        };
      }
    }

    // 5. Cuttable Bushes (KANTO_CUT_BUSHES)
    for (const b of this.cutBushEntities) {
      if (b.cleared || this.cutBushesCleared.has(b.id)) continue;
      const d = Math.hypot(this.trainerPos.x - b.x, this.trainerPos.z - b.z);
      if (d < Math.min(bestDist, 2.8)) {
        bestDist = d;
        const canCut =
          this.keyItems.has('hm01_cut') &&
          this.badges.has(HM_REQUIREMENTS.hm01_cut || 'cascade_badge');
        best = {
          kind: 'cut_bush',
          id: b.id,
          bush: b.data,
          canCut,
          label: canCut
            ? 'Cut Bush (HM01 Cut)'
            : 'Thorny Tree (Needs HM01 Cut + Cascade Badge)',
        };
      }
    }

    // 6. Active World Progression Gates (KANTO_WORLD_GATES)
    for (const g of this.worldGateEntities) {
      if (!this._isWorldGateBlocked(g.data)) continue;
      const d = Math.hypot(this.trainerPos.x - g.x, this.trainerPos.z - g.z);
      const gatePromptRange = Math.max(3.2, (g.data.radius || 2.6) + 1.0);
      if (d < gatePromptRange && d < bestDist + 0.5) {
        bestDist = d;
        best = {
          kind: 'world_gate',
          id: g.id,
          gate: g.data,
          label: `Talk to ${g.data.blockedSpeaker || g.data.name || 'Guard'}`,
        };
      }
    }

    // 7. Water Edge (Surf & Fishing prompt when facing deep water)
    if (!best && !this.surfActive) {
      const fx = Math.sin(this.trainerYaw);
      const fz = Math.cos(this.trainerYaw);
      let facingWater = this._facingWater;
      if (!facingWater) {
        for (const probeDist of [0.9, 1.45, 2.0]) {
          const wx = this.trainerPos.x + fx * probeDist;
          const wz = this.trainerPos.z + fz * probeDist;
          if (
            getTerrainHeight(wx, wz) < -0.22 &&
            !getBridgeAt(wx, wz) &&
            !getHarborPierAt(wx, wz)
          ) {
            facingWater = true;
            break;
          }
        }
      }
      if (facingWater) {
        const canSurf =
          this.keyItems.has('hm03_surf') &&
          this.badges.has(HM_REQUIREMENTS.hm03_surf || 'soul_badge');
        const rodId = this.keyItems.has('super_rod')
          ? 'super_rod'
          : this.keyItems.has('good_rod')
          ? 'good_rod'
          : this.keyItems.has('old_rod')
          ? 'old_rod'
          : null;
        const canFish = Boolean(rodId);
        best = {
          kind: 'water_edge',
          id: 'surf_water',
          label: canSurf ? 'Use HM03 Surf' : 'Deep Water (Needs HM03 Surf + Soul Badge)',
          canSurf,
          canFish,
          rodId,
        };
      }
    }

    const nearHeal = best?.kind === 'heal';
    if (nearHeal !== this.nearShrine) {
      this.nearShrine = nearHeal;
      this.callbacks.onShrineProximity?.(nearHeal);
    }

    const nextKey = best
      ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}:${best.canSurf ? 1 : 0}:${best.canCut ? 1 : 0}`
      : '';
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

    if (x < -94 && z < -66) return 'Indigo Plateau';
    for (let i = 0; i < KANTO_TOWNS.length; i++) {
      const t = KANTO_TOWNS[i];
      if (Math.hypot(x - t.x, z - t.z) < t.r + 2.5) {
        return t.name;
      }
    }

    if (Math.hypot(x - 105, z + 50) < 8.5) return 'Power Plant';
    if (Math.hypot(x - 7, z - 58) < 13) return 'Safari Zone';
    if (x >= 24 && x <= 46 && z >= 26 && z <= 42) return 'Vermilion Harbor';
    if (x < -94 && z >= -66 && z < 0) return 'Route 23 · Victory Road';
    if (x < -86 && z >= 0 && z < 20) return 'Route 22';
    if (x >= -88 && x <= -66 && z >= 18 && z < 41) return 'Route 1';
    if (x >= -88 && x <= -62 && z >= -26 && z < -4) return 'Route 2';
    if (x >= -88 && x <= -66 && z >= -52 && z < -26) return 'Viridian Forest';
    if (x >= -64 && x < -34 && z >= -72 && z < -50) return 'Route 3';
    if (x >= -34 && x < -6 && z >= -86 && z < -66) return 'Mt. Moon';
    if (x >= -6 && x < 22 && z >= -86 && z < -66) return 'Route 4';
    if (x >= 12 && x <= 30 && z < -84) return 'Cerulean Cave';
    if (x >= 24 && x <= 46 && z < -86) return 'Route 24 · Nugget Bridge';
    if (x > 46 && z < -86) return 'Route 25 · Sea Cottage';
    if (x >= 46 && x < 84 && z < -64) return 'Route 9';
    if (x >= 82 && z >= -70 && z < -43) return 'Route 10 · Rock Tunnel';
    if (x >= 24 && x <= 46 && z >= -66 && z < -46) return 'Route 5';
    if (x >= 24 && x <= 46 && z >= -22 && z < 10) return 'Route 6';
    if (x >= 4 && x <= 24 && z >= -46 && z < -24) return 'Route 7';
    if (x >= 46 && x < 82 && z >= -46 && z < -24) return 'Route 8';
    if (x >= 46 && x < 86 && z >= 10 && z < 32) return 'Route 11';
    if (x >= 42 && z >= 24 && z <= 86) return 'Route 12-15 · Silence Bridge';
    if (x >= -56 && x <= -16 && z >= -46 && z <= 84) return 'Route 16-18 · Cycling Road';
    if (x >= -64 && x <= 20 && z > 82) return 'Route 19-20 · Seafoam Islands';
    if (x <= -64 && z >= 60 && z <= 94) return 'Route 21 · Sea Route';

    return 'Kanto Region';
  }

  _getGrassPatchAt(x, z) {
    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      if (zone.isWater) continue;
      const patches = zone.grassPatches;
      if (Array.isArray(patches) && patches.length > 0) {
        for (let pi = 0; pi < patches.length; pi++) {
          const p = patches[pi];
          if (Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hd) {
            return { zone, patch: p };
          }
        }
      } else if (Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
        return { zone, patch: null };
      }
    }
    return null;
  }

  _isInGrassPatch(x, z) {
    return Boolean(this._getGrassPatchAt(x, z));
  }

  _getZoneAt(x, z) {
    const grassHit = this._getGrassPatchAt(x, z);
    if (grassHit) return grassHit.zone;
    for (const zone of ZONES) {
      if (zone.isWater) {
        if (this.surfActive && Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
          return zone;
        }
        continue;
      }
      if (Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
        return zone;
      }
    }
    return null;
  }

  _checkLedgeHop(px, pz, nx, nz, mx, mz) {
    for (const ledge of KANTO_LEDGES) {
      const fx = ledge.dirX || 0;
      const fz = ledge.dirZ ?? 1;
      const tx = fz;
      const tz = -fx;

      const moveDot = mx * fx + mz * fz;
      if (moveDot <= 0.25) continue;

      const nextAlongT = (nx - ledge.x) * tx + (nz - ledge.z) * tz;
      if (Math.abs(nextAlongT) > ledge.halfWidth + 0.1) continue;

      const prevAlongF = (px - ledge.x) * fx + (pz - ledge.z) * fz;
      const nextAlongF = (nx - ledge.x) * fx + (nz - ledge.z) * fz;
      const approachBoundary = -(ledge.thickness + 0.56);
      if (prevAlongF < -0.05 && prevAlongF >= -1.35 && nextAlongF >= approachBoundary) {
        return ledge;
      }
    }
    return null;
  }

  _resolveCollisions(x, z, playerRad, ignoreLedges = false) {
    let rx = Math.max(WORLD_BOUNDS.minX + 1.5, Math.min(WORLD_BOUNDS.maxX - 1.5, x));
    let rz = Math.max(WORLD_BOUNDS.minZ + 1.5, Math.min(WORLD_BOUNDS.maxZ - 1.5, z));

    if (!ignoreLedges) {
      for (const ledge of KANTO_LEDGES) {
        const fx = ledge.dirX || 0;
        const fz = ledge.dirZ ?? 1;
        const tx = fz;
        const tz = -fx;
        const alongT = (rx - ledge.x) * tx + (rz - ledge.z) * tz;
        if (Math.abs(alongT) <= ledge.halfWidth + playerRad * 0.55) {
          const alongF = (rx - ledge.x) * fx + (rz - ledge.z) * fz;
          const minFDist = ledge.thickness + playerRad;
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

    for (const obs of this.obstacles) {
      if (obs.isActive && !obs.isActive()) continue;
      if (typeof obs.hw === 'number' && typeof obs.hd === 'number') {
        const expandW = obs.hw + playerRad;
        const expandD = obs.hd + playerRad;
        const dx = rx - obs.x;
        const dz = rz - obs.z;
        if (Math.abs(dx) < expandW && Math.abs(dz) < expandD) {
          const overlapX = expandW - Math.abs(dx);
          const overlapZ = expandD - Math.abs(dz);
          if (overlapX < overlapZ) {
            rx = obs.x + (dx >= 0 ? expandW : -expandW);
          } else {
            rz = obs.z + (dz >= 0 ? expandD : -expandD);
          }
        }
        continue;
      }
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + playerRad;
      if (d < minD && d > 1e-4) {
        rx = obs.x + (dx / d) * minD;
        rz = obs.z + (dz / d) * minD;
      }
    }

    for (const stat of this.staticEntities) {
      if (stat.defeated) continue;
      const dx = rx - stat.x;
      const dz = rz - stat.z;
      const d = Math.hypot(dx, dz);
      const statRad = stat.speciesId === 'snorlaxjoe' ? 1.9 : 0.85;
      const minD = statRad + playerRad;
      if (d < minD && d > 1e-4) {
        rx = stat.x + (dx / d) * minD;
        rz = stat.z + (dz / d) * minD;
      }
    }

    // Prevent walking into deep sea outside bridges/land unless surfing
    if (!canWalkAt(rx, rz, this.surfActive)) {
      if (canWalkAt(rx, this.trainerPos.z, this.surfActive)) {
        rz = this.trainerPos.z;
      } else if (canWalkAt(this.trainerPos.x, rz, this.surfActive)) {
        rx = this.trainerPos.x;
      } else {
        rx = this.trainerPos.x;
        rz = this.trainerPos.z;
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
      surfActive: this.surfActive,
      bikeActive: this.bikeActive,
      zones: ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
        isWater: Boolean(z.isWater),
        grassPatches: z.grassPatches || [],
      })),
      landmarks: KANTO_LANDMARKS,
      roads: KANTO_ROADS,
      bridges: KANTO_BRIDGES,
      seaRoutes: KANTO_SEA_ROUTES,
      cutBushes: this.cutBushEntities
        .filter((b) => !b.cleared && !this.cutBushesCleared.has(b.id))
        .map((b) => ({ id: b.id, x: b.x, z: b.z })),
      worldGates: this.worldGateEntities
        .filter((g) => this._isWorldGateBlocked(g.data))
        .map((g) => ({ id: g.id, x: g.x, z: g.z })),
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
      statics: this.staticEntities
        .filter((s) => !s.defeated)
        .map((s) => ({ id: s.id, x: s.x, z: s.z, isMewtwo: s.isMewtwo })),
      storyNpcs: this.storyEntities
        .filter((st) => !(st.isPedestal && st.collected))
        .map((st) => ({
          id: st.data?.id,
          x: st.x,
          z: st.z,
          isPedestal: st.isPedestal,
          collected: st.collected,
        })),
    };
  }
}
