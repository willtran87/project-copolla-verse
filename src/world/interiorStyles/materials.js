/** Interior material/texture/geometry caches, seeded canvas helpers and standard/emissive/glass material factories (split from ../interiorStyles.js) */
import * as THREE from 'three';

const _stdMatCache = new Map();
const _proceduralTexCache = new Map();
const _geoCache = new Map();

function getCachedGeo(key, factory) {
  let geo = _geoCache.get(key);
  if (!geo) {
    geo = factory();
    _geoCache.set(key, geo);
  }
  return geo;
}

function getBoxGeo(w, h, d) {
  return getCachedGeo(`box:${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
}

function getCylGeo(rt, rb, h, segs = 12) {
  return getCachedGeo(`cyl:${rt}_${rb}_${h}_${segs}`, () => new THREE.CylinderGeometry(rt, rb, h, segs));
}

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function localHash2D(ix, iz, seed = 0) {
  const h = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function drawWrapped(size, fn) {
  for (let ox = -size; ox <= size; ox += size) {
    for (let oy = -size; oy <= size; oy += size) {
      fn(ox, oy);
    }
  }
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getMemoizedProceduralTexture(key, buildCanvas, configureTex) {
  let tex = _proceduralTexCache.get(key);
  if (!tex) {
    const canvas = buildCanvas();
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    if (configureTex) configureTex(tex);
    tex.needsUpdate = true;
    _proceduralTexCache.set(key, tex);
  }
  return tex;
}

/**
 * Cached MeshLambertMaterial factory (roughness/metalness args only drive the flatShading default).
 * Supports `(color, roughness, metalness, opts)` or `(color, opts)`.
 */
export function getStdMat(color, roughnessOrOpts = 0.78, metalness = 0.04, extraOpts = {}) {
  const isObj = typeof roughnessOrOpts === 'object' && roughnessOrOpts !== null;
  const opts = isObj ? roughnessOrOpts : extraOpts;
  const roughness = isObj ? (opts.roughness ?? 0.78) : (roughnessOrOpts ?? 0.78);
  const metal = isObj ? (opts.metalness ?? 0.04) : (opts.metalness ?? metalness ?? 0.04);
  const flatShading = opts.flatShading ?? (roughness >= 0.72 && metal <= 0.12);
  const emissive = opts.emissive ?? 0x000000;
  const emissiveIntensity = opts.emissiveIntensity ?? 0.0;
  const transparent = Boolean(opts.transparent);
  const opacity = opts.opacity ?? 1.0;
  const side = opts.side ?? THREE.FrontSide;
  const map = opts.map ?? null;
  const emissiveMap = opts.emissiveMap ?? null;
  const polygonOffset = Boolean(opts.polygonOffset);
  const polygonOffsetFactor = opts.polygonOffsetFactor ?? 0;
  const polygonOffsetUnits = opts.polygonOffsetUnits ?? 0;

  const key = [
    color,
    flatShading ? 1 : 0,
    emissive,
    Number(emissiveIntensity).toFixed(3),
    transparent ? 1 : 0,
    Number(opacity).toFixed(3),
    side,
    map ? map.uuid : 'nomap',
    emissiveMap ? emissiveMap.uuid : 'noemap',
    polygonOffset ? `${polygonOffsetFactor}:${polygonOffsetUnits}` : 'nopoff',
  ].join('|');

  let mat = _stdMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      flatShading,
      emissive,
      emissiveIntensity,
      transparent,
      opacity,
      side,
      ...(map ? { map } : {}),
      ...(emissiveMap ? { emissiveMap } : {}),
      ...(polygonOffset
        ? { polygonOffset: true, polygonOffsetFactor, polygonOffsetUnits }
        : {}),
    });
    _stdMatCache.set(key, mat);
  }
  return mat;
}

export function getEmissiveMat(color, emissive = color, emissiveIntensity = 0.6, opts = {}) {
  return getStdMat(color, {
    roughness: opts.roughness ?? 0.2,
    metalness: opts.metalness ?? 0.15,
    flatShading: opts.flatShading ?? false,
    emissive,
    emissiveIntensity,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
  });
}

export function getGlassMat(color, emissive = 0x000000, emissiveIntensity = 0.25, opts = {}) {
  return getStdMat(color, {
    roughness: opts.roughness ?? 0.2,
    metalness: opts.metalness ?? 0.15,
    flatShading: false,
    emissive,
    emissiveIntensity,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
  });
}

export function buildWallAndFloorMats(floorColor, wallColor, trimColor, opts = {}) {
  const wallTex = opts.wallTex ?? null;
  return {
    floorMat: getStdMat(floorColor, { flatShading: true }),
    wallMat: getStdMat(wallTex ? 0xffffff : wallColor, {
      roughness: opts.wallRoughness ?? 0.82,
      metalness: opts.wallMetalness ?? 0.02,
      flatShading: opts.wallFlatShading ?? true,
      ...(wallTex ? { map: wallTex } : {}),
    }),
    trimMat: getStdMat(trimColor, {
      roughness: opts.trimRoughness ?? 0.74,
      metalness: opts.trimMetalness ?? 0.04,
      flatShading: opts.trimFlatShading ?? true,
    }),
  };
}

export { getCachedGeo, getBoxGeo, getCylGeo, makeSeededRng, localHash2D, drawWrapped, roundedRectPath, getMemoizedProceduralTexture };
