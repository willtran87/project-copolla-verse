/**
 * Renderer, scene, camera, lights, VFX manager and scene atmosphere (fog/background per area).
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import { VfxManager } from '../engine/vfx.js';
import { createAdaptiveQuality } from '../engine/adaptiveQuality.js';
import { IS_TEST_MODE } from '../engine/testMode.js';
import { state } from './state.js';

const canvas = document.getElementById('game-canvas');

export const uiRoot = document.getElementById('ui-root');

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });

canvas?.addEventListener?.('webglcontextlost', (e) => {
  e.preventDefault();
});

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.outputColorSpace = THREE.SRGBColorSpace;

renderer.toneMapping = THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.05;

renderer.shadowMap.enabled = true;

renderer.shadowMap.autoUpdate = false;

renderer.shadowMap.needsUpdate = true;

renderer.shadowMap.type = THREE.PCFShadowMap;

const OVERWORLD_BG_COLOR = 0x8fd3fe;

const OVERWORLD_FOG_COLOR = 0xaadfff;

const OVERWORLD_FOG_DENSITY = 0.0065;

export const scene = new THREE.Scene();

scene.background = new THREE.Color(OVERWORLD_BG_COLOR);

scene.fog = new THREE.FogExp2(OVERWORLD_FOG_COLOR, OVERWORLD_FOG_DENSITY);

export function applyOverworldSceneAtmosphere() {
  if (scene.background?.isColor) {
    scene.background.setHex(OVERWORLD_BG_COLOR);
  } else {
    scene.background = new THREE.Color(OVERWORLD_BG_COLOR);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(OVERWORLD_FOG_COLOR);
    scene.fog.density = OVERWORLD_FOG_DENSITY;
  } else {
    scene.fog = new THREE.FogExp2(OVERWORLD_FOG_COLOR, OVERWORLD_FOG_DENSITY);
  }
}

const SAFARI_OUTDOOR_ROOMS = new Set([
  'safari_zone_center',
  'safari_zone_east',
  'safari_zone_north',
  'safari_zone_west',
]);

const DAYLIGHT_OUTDOOR_ROOMS = new Set([
  'vermilion_dock',
  'ss_anne_bow',
  'celadon_dept_roof',
  'celadon_mansion_roof',
]);

function resolveInteriorAtmosphere(roomInfo) {
  const roomId = String(roomInfo?.roomId || roomInfo?.id || state.locationId || '').toLowerCase();
  const complex = String(roomInfo?.complex || '').toLowerCase();
  const tileset = String(roomInfo?.tileset || '').toUpperCase();
  const theme = String(roomInfo?.theme?.name || roomInfo?.theme || '').toLowerCase();
  const isDarkCave = Boolean(roomInfo?.isDarkCave);

  if (SAFARI_OUTDOOR_ROOMS.has(roomId)) {
    return { bgColor: 0x7ec8e3, fogColor: 0xdbeee8, fogDensity: 0.0042 };
  }
  if (DAYLIGHT_OUTDOOR_ROOMS.has(roomId)) {
    return { bgColor: 0x87cefa, fogColor: 0xd2ecfc, fogDensity: 0.0038 };
  }
  if (complex === 'viridian_forest' || roomId === 'viridian_forest') {
    return { bgColor: 0x132216, fogColor: 0x132216, fogDensity: 0.0085 };
  }
  if (complex === 'seafoam_islands' || roomId.startsWith('seafoam_islands')) {
    return { bgColor: 0x152333, fogColor: 0x152333, fogDensity: 0.009 };
  }
  if (complex === 'pokemon_tower' || roomId.startsWith('pokemon_tower') || tileset === 'CEMETERY') {
    return { bgColor: 0x171422, fogColor: 0x171422, fogDensity: 0.011 };
  }
  if (
    isDarkCave ||
    theme === 'cave' ||
    theme === 'underground' ||
    tileset === 'CAVERN' ||
    tileset === 'UNDERGROUND' ||
    complex === 'rocket_hideout' ||
    complex === 'pokemon_mansion' ||
    roomId.startsWith('rocket_hideout') ||
    roomId.startsWith('pokemon_mansion') ||
    roomId.startsWith('mt_moon') ||
    roomId.startsWith('rock_tunnel') ||
    roomId.startsWith('victory_road') ||
    roomId.startsWith('cerulean_cave') ||
    roomId.startsWith('digletts_cave') ||
    roomId.startsWith('underground_') ||
    roomId === 'power_plant'
  ) {
    return {
      bgColor: 0x090d16,
      fogColor: 0x090d16,
      fogDensity: isDarkCave ? 0.014 : 0.009,
    };
  }
  return { bgColor: 0x10141f, fogColor: 0x10141f, fogDensity: 0.0055 };
}

export function applyInteriorSceneAtmosphere(roomInfo) {
  const { bgColor, fogColor, fogDensity } = resolveInteriorAtmosphere(roomInfo);
  if (scene.background?.isColor) {
    scene.background.setHex(bgColor);
  } else {
    scene.background = new THREE.Color(bgColor);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.setHex(fogColor);
    scene.fog.density = fogDensity;
  } else {
    scene.fog = new THREE.FogExp2(fogColor, fogDensity);
  }
}

export const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 240);

export function setCameraFov(fov) {
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

// Sunlit stylized lighting
const hemi = new THREE.HemisphereLight(0xf2faff, 0x4a7d42, 1.12);

scene.add(hemi);

export const sun = new THREE.DirectionalLight(0xfff4d6, 1.62);

sun.position.set(24, 38, 20);

sun.castShadow = true;

sun.shadow.mapSize.set(2048, 2048);

sun.shadow.camera.near = 2;

sun.shadow.camera.far = 120;

let currentShadowBound = null;

export function getCurrentShadowBound() {
  return currentShadowBound ?? 38;
}

export function setSunShadowBounds(bound) {
  if (currentShadowBound === bound) return;
  currentShadowBound = bound;
  sun.shadow.camera.left = -bound;
  sun.shadow.camera.right = bound;
  sun.shadow.camera.top = bound;
  sun.shadow.camera.bottom = -bound;
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

setSunShadowBounds(38);

sun.shadow.bias = -0.0004;

sun.shadow.normalBias = 0.04;

scene.add(sun);

// Adaptive quality: steps pixel ratio / shadow map / shadows / foliage down when frames run long
// and back up with headroom. Options > Graphics sets auto or a fixed level. Off in test mode so
// e2e runs are deterministic.
let foliageHandler = null;
export const aq = createAdaptiveQuality({
  renderer,
  light: sun,
  enabled: !IS_TEST_MODE,
  // createAdaptiveQuality applies the first level synchronously, while this module is still
  // evaluating; don't reach into G here (import cycle → TDZ crash). prepareWorld registers the
  // overworld handler once the overworld exists.
  onFoliage: (foliage) => foliageHandler?.(foliage),
});
/** Register who applies foliage density changes (the overworld). */
export function setFoliageHandler(fn) {
  foliageHandler = typeof fn === 'function' ? fn : null;
}

export const vfx = new VfxManager(scene);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = aq.getPixelRatio();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
});
