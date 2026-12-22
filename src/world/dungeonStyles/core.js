/** Dungeon material/texture/geometry caches, canvas helpers and geometry merge utilities (split from ../dungeonStyles.js) */
import * as THREE from 'three';
import { ensureIndexedGeometry } from '../../engine/mergeStaticMeshes.js';

const _stdMatCache = new Map();
const _texCache = new Map();
const _geoCache = new Map();

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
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

function hexToCss(hex) {
  return '#' + (hex >>> 0).toString(16).padStart(6, '0');
}

function createProceduralTex(key, drawFn, fallbackHex = 0x808080) {
  let tex = _texCache.get(key);
  if (tex) return tex;

  if (typeof document === 'undefined') {
    const r = (fallbackHex >> 16) & 255;
    const g = (fallbackHex >> 8) & 255;
    const b = fallbackHex & 255;
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    tex = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    _texCache.set(key, tex);
    return tex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _texCache.set(key, tex);
  return tex;
}

/**
 * Cached MeshLambertMaterial helper matching terrainRenderer.js & interiorStyles.js.
 * roughness/metalness args are accepted for API compat; they only drive the flatShading default.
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
  const vertexColors = Boolean(opts.vertexColors);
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
    vertexColors ? 1 : 0,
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
      vertexColors,
      ...(map ? { map } : {}),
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
    roughness: opts.roughness ?? 0.22,
    metalness: opts.metalness ?? 0.14,
    flatShading: opts.flatShading ?? false,
    emissive,
    emissiveIntensity,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1.0,
    side: opts.side ?? THREE.FrontSide,
    map: opts.map ?? null,
    vertexColors: opts.vertexColors ?? false,
  });
}

export function sharedDungeonGeo(key, factory) {
  let g = _geoCache.get(key);
  if (!g) {
    g = factory();
    _geoCache.set(key, g);
  }
  return g;
}

/**
 * Merges static sub-parts into one indexed BufferGeometry with optional per-part vertex colors.
 */
export function mergePartGeometries(parts) {
  const prepared = [];
  let totalVerts = 0;
  let totalIndices = 0;
  let hasColors = false;

  for (const part of parts) {
    const src = ensureIndexedGeometry(part.geo);
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3(...(part.pos || [0, 0, 0]));
    const e = new THREE.Euler(...(part.rot || [0, 0, 0]));
    const q = new THREE.Quaternion().setFromEuler(e);
    const sc = new THREE.Vector3(...(part.scale || [1, 1, 1]));
    m.compose(p, q, sc);
    src.applyMatrix4(m);
    if (!src.attributes.normal) src.computeVertexNormals();
    const count = src.attributes.position.count;
    const idxCount = src.index ? src.index.count : count;
    totalVerts += count;
    totalIndices += idxCount;
    if (part.color !== undefined || part.topColor !== undefined) hasColors = true;
    prepared.push({ src, count, idxCount, color: part.color, topColor: part.topColor });
  }

  const posArr = new Float32Array(totalVerts * 3);
  const nrmArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const colArr = hasColors ? new Float32Array(totalVerts * 3) : null;
  const IndexArray = totalVerts > 65535 ? Uint32Array : Uint16Array;
  const idxArr = new IndexArray(totalIndices);
  const cBase = new THREE.Color();
  const cTop = new THREE.Color();
  const cMix = new THREE.Color();

  let off = 0;
  let idxOff = 0;
  for (const { src, count, idxCount, color, topColor } of prepared) {
    const pAttr = src.attributes.position;
    const nAttr = src.attributes.normal;
    const uAttr = src.attributes.uv;
    const sIdx = src.index;

    let minY = Infinity;
    let maxY = -Infinity;
    if (topColor !== undefined) {
      for (let i = 0; i < count; i++) {
        const y = pAttr.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const spanY = Math.max(1e-4, maxY - minY);
    cBase.setHex(color ?? 0xffffff);
    if (topColor !== undefined) cTop.setHex(topColor);

    for (let i = 0; i < count; i++) {
      const vi = off + i;
      posArr[vi * 3] = pAttr.getX(i);
      posArr[vi * 3 + 1] = pAttr.getY(i);
      posArr[vi * 3 + 2] = pAttr.getZ(i);
      nrmArr[vi * 3] = nAttr.getX(i);
      nrmArr[vi * 3 + 1] = nAttr.getY(i);
      nrmArr[vi * 3 + 2] = nAttr.getZ(i);
      if (uAttr) {
        uvArr[vi * 2] = uAttr.getX(i);
        uvArr[vi * 2 + 1] = uAttr.getY(i);
      }
      if (colArr) {
        if (topColor !== undefined) {
          const t = Math.max(0, Math.min(1, (pAttr.getY(i) - minY) / spanY));
          cMix.copy(cBase).lerp(cTop, t);
          colArr[vi * 3] = cMix.r;
          colArr[vi * 3 + 1] = cMix.g;
          colArr[vi * 3 + 2] = cMix.b;
        } else {
          colArr[vi * 3] = cBase.r;
          colArr[vi * 3 + 1] = cBase.g;
          colArr[vi * 3 + 2] = cBase.b;
        }
      }
    }
    if (sIdx) {
      for (let i = 0; i < idxCount; i++) {
        idxArr[idxOff + i] = off + sIdx.getX(i);
      }
    } else {
      for (let i = 0; i < idxCount; i++) {
        idxArr[idxOff + i] = off + i;
      }
    }
    off += count;
    idxOff += idxCount;
    src.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  if (colArr) out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  out.setIndex(new THREE.BufferAttribute(idxArr, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export { makeSeededRng, drawWrapped, roundedRectPath, hexToCss, createProceduralTex };
