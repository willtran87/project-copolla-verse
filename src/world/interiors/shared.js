/**
 * Module-level constants and cached geometry/texture/sprite helpers shared by InteriorManager
 * (src/world/interiors.js) and its method modules in this folder.
 */
import * as THREE from 'three';
import * as trainersMod from '../../data/trainers.js';
import { POKERED_INTERIOR_TRAINERS } from '../../data/pokeredInteriorExtras.js';
import { DUNGEON_TILES } from '../../data/pokeredDungeonData.js';

export const {
  NPCS = {},
  TRAINERS: BASE_TRAINERS = {},
  GYM_GUIDES = {},
  STORY_NPCS = [],
  STATIC_ENCOUNTERS = [],
  formatTrainerName = (tr) => (typeof tr === 'string' ? tr : tr?.name || 'Trainer'),
} = trainersMod;

export const TRAINERS = {
  ...BASE_TRAINERS,
  ...POKERED_INTERIOR_TRAINERS,
};

export const STAGE_Y = 210;
export const ROOM_SPACING_X = 96;
export const PLAYER_RADIUS = 0.44;
// Hoisted spin-tile direction table (avoids per-frame object + array allocation).
export const SPIN_TILE_DIRS = {
  [DUNGEON_TILES.SPIN_UP]: [0, -1],
  [DUNGEON_TILES.SPIN_DOWN]: [0, 1],
  [DUNGEON_TILES.SPIN_LEFT]: [-1, 0],
  [DUNGEON_TILES.SPIN_RIGHT]: [1, 0],
};
// Entities farther than this from the player skip animation updates in big dungeons.
export const ENTITY_ANIM_CULL_DIST_SQ = 28 * 28;
export const DUNGEON_PLAYER_RADIUS = 0.36;

export const _boxGeoCache = new Map();
export function getBoxGeo(w, h, d) {
  const key = `${w}_${h}_${d}`;
  let geo = _boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    _boxGeoCache.set(key, geo);
  }
  return geo;
}

export const _floorGeoCache = new Map();
export function getFloorBoxGeo(w, h, d, repX, repZ) {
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

export const _cylGeoCache = new Map();
export function getCylGeo(rt, rb, h, segs = 12) {
  const key = `${rt}_${rb}_${h}_${segs}`;
  let geo = _cylGeoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, segs);
    _cylGeoCache.set(key, geo);
  }
  return geo;
}

export const _sphereGeoCache = new Map();
export function getSphereGeo(r, wSegs = 10, hSegs = 8) {
  const key = `${r}_${wSegs}_${hSegs}`;
  let geo = _sphereGeoCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(r, wSegs, hSegs);
    _sphereGeoCache.set(key, geo);
  }
  return geo;
}

export const _proceduralTexCache = new Map();

export function getMemoizedProceduralTexture(key, buildCanvas, configureTex) {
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

export let _alertSpriteMat = null;
export function createAlertSprite() {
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
