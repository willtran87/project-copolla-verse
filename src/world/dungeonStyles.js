import * as THREE from 'three';
import { buildFacetedRockGeo } from './interiorStyles.js';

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

export { buildFacetedRockGeo };

export function sharedDungeonGeo(key, factory) {
  let g = _geoCache.get(key);
  if (!g) {
    g = factory();
    _geoCache.set(key, g);
  }
  return g;
}

/**
 * Merges static non-indexed sub-parts into one BufferGeometry with optional per-part vertex colors.
 */
export function mergePartGeometries(parts) {
  const prepared = [];
  let totalVerts = 0;
  let hasColors = false;

  for (const part of parts) {
    const src = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3(...(part.pos || [0, 0, 0]));
    const e = new THREE.Euler(...(part.rot || [0, 0, 0]));
    const q = new THREE.Quaternion().setFromEuler(e);
    const sc = new THREE.Vector3(...(part.scale || [1, 1, 1]));
    m.compose(p, q, sc);
    src.applyMatrix4(m);
    if (!src.attributes.normal) src.computeVertexNormals();
    const count = src.attributes.position.count;
    totalVerts += count;
    if (part.color !== undefined || part.topColor !== undefined) hasColors = true;
    prepared.push({ src, count, color: part.color, topColor: part.topColor });
  }

  const posArr = new Float32Array(totalVerts * 3);
  const nrmArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const colArr = hasColors ? new Float32Array(totalVerts * 3) : null;
  const cBase = new THREE.Color();
  const cTop = new THREE.Color();
  const cMix = new THREE.Color();

  let off = 0;
  for (const { src, count, color, topColor } of prepared) {
    const pAttr = src.attributes.position;
    const nAttr = src.attributes.normal;
    const uAttr = src.attributes.uv;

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
    off += count;
    src.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  if (colArr) out.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// ============================================================================
// Procedural Seamless CanvasTextures (all 8 tilesets + 10 complex sub-palettes)
// ============================================================================

function texForestTurf() {
  return createProceduralTex('dungeon:forest_turf', (ctx, size) => {
    const rng = makeSeededRng(101);
    ctx.fillStyle = '#2d6a32';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 64; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 14 + rng() * 22;
      const ry = 10 + rng() * 16;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(52, 138, 60, 0.44)' : 'rgba(25, 79, 36, 0.44)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    for (let i = 0; i < 88; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 4 + rng() * 4.5;
      const light = rng() > 0.4;
      drawWrapped(size, (ox, oy) => {
        const px = x + ox;
        const py = y + oy;
        ctx.strokeStyle = light ? '#55b85c' : '#1b5126';
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 2.2, py - h * 0.85);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 0.3, py - h);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 2.4, py - h * 0.78);
        ctx.stroke();
      });
    }
  }, 0x2d6a32);
}

function texForestDirtTrail() {
  return createProceduralTex('dungeon:forest_dirt', (ctx, size) => {
    const rng = makeSeededRng(202);
    ctx.fillStyle = '#c8a56a';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 56; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 14 + rng() * 24;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(224, 194, 136, 0.45)' : 'rgba(176, 140, 84, 0.38)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, r, r * 0.72, 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    for (let i = 0; i < 140; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 1.2 + rng() * 2.2;
      const ry = 0.8 + rng() * 1.4;
      const rot = rng() * Math.PI;
      const dark = rng() > 0.42;
      drawWrapped(size, (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.fillStyle = dark ? '#9a7844' : '#b79258';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  }, 0xc8a56a);
}

function texCavernStone(variant, cfg) {
  return createProceduralTex(`dungeon:cavern_floor:${variant}`, (ctx, size) => {
    const rng = makeSeededRng(404 + variant.length * 41);
    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 64; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 11 + rng() * 16;
      const ry = 8 + rng() * 12;
      const rot = rng() * Math.PI;
      const col = cfg.chips[Math.floor(rng() * cfg.chips.length)];
      drawWrapped(size, (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-rx, -ry * 0.4);
        ctx.lineTo(0, -ry);
        ctx.lineTo(rx, -ry * 0.2);
        ctx.lineTo(rx * 0.7, ry);
        ctx.lineTo(-rx * 0.6, ry * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cfg.stroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      });
    }

    for (let i = 0; i < 96; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.45 ? cfg.specks[0] : cfg.specks[1];
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 2.2, 2.2);
      });
    }
  }, parseInt(cfg.base.slice(1), 16));
}

function texCavernPath(variant, cfg) {
  return createProceduralTex(`dungeon:cavern_path:${variant}`, (ctx, size) => {
    const rng = makeSeededRng(606 + variant.length * 29);
    ctx.fillStyle = cfg.grout;
    ctx.fillRect(0, 0, size, size);

    const rows = 2;
    const cols = 2;
    const cw = size / cols;
    const ch = size / rows;
    const gap = 6;
    for (let r = 0; r < rows; r++) {
      const offX = r % 2 === 1 ? cw * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const sx = c * cw + offX + gap * 0.5;
        const sy = r * ch + gap * 0.5;
        const sw = cw - gap;
        const sh = ch - gap;
        ctx.fillStyle = cfg.slabs[(r * 3 + c + 4) % cfg.slabs.length];
        roundedRectPath(ctx, sx, sy, sw, sh, 9);
        ctx.fill();

        ctx.strokeStyle = cfg.hi;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + sh - 8);
        ctx.lineTo(sx + 8, sy + 8);
        ctx.lineTo(sx + sw - 8, sy + 8);
        ctx.stroke();

        ctx.strokeStyle = cfg.lo;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(sx + sw - 6, sy + 10);
        ctx.lineTo(sx + sw - 6, sy + sh - 6);
        ctx.lineTo(sx + 10, sy + sh - 6);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 60; i++) {
      const px = rng() * size;
      const py = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(px + ox, py + oy, 2, 2);
      });
    }
  }, parseInt(cfg.slabs[0].slice(1), 16));
}

function texShipPlanks(key, plankA, plankB, seam, trimStripe = null) {
  return createProceduralTex(`dungeon:ship:${key}`, (ctx, size) => {
    const rng = makeSeededRng(505 + key.length * 13);
    const rows = 8;
    const rowH = size / rows;

    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      const offset = (r % 2) * 64 + ((r % 3) * 16);
      for (let seg = -1; seg <= 2; seg++) {
        const x0 = seg * 128 + offset;
        ctx.fillStyle = (r + seg) % 2 === 0 ? plankA : plankB;
        ctx.fillRect(x0, y0, 128, rowH);

        ctx.fillStyle = 'rgba(255, 245, 224, 0.16)';
        ctx.fillRect(x0 + 2, y0 + 2, 124, 2);

        ctx.fillStyle = 'rgba(72, 34, 10, 0.12)';
        for (let g = 0; g < 3; g++) {
          const gy = y0 + 7 + g * 8 + (rng() - 0.5) * 2;
          const gx = x0 + 8 + rng() * 32;
          ctx.fillRect(gx, gy, 36 + rng() * 48, 1.3);
        }

        ctx.fillStyle = seam;
        ctx.fillRect(x0, y0, 2, rowH);
      }
      ctx.fillStyle = seam;
      ctx.fillRect(0, y0, size, 2);
    }

    if (trimStripe) {
      ctx.strokeStyle = trimStripe;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, size - 8, size - 8);
    }
  }, parseInt(plankA.slice(1), 16));
}

function texArchitecturalTile(key, cfg) {
  return createProceduralTex(`dungeon:arch_floor:${key}`, (ctx, size) => {
    const rng = makeSeededRng(808 + key.length * 19);
    ctx.fillStyle = cfg.grout;
    ctx.fillRect(0, 0, size, size);

    const cells = cfg.cells || 4;
    const step = size / cells;
    const gap = cfg.gap ?? 4;

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const sx = c * step + gap * 0.5;
        const sy = r * step + gap * 0.5;
        const sw = step - gap;
        const sh = step - gap;
        ctx.fillStyle = cfg.shades[(r + c) % cfg.shades.length];
        roundedRectPath(ctx, sx, sy, sw, sh, cfg.radius ?? 4);
        ctx.fill();

        ctx.strokeStyle = cfg.hi;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx + 4, sy + sh - 4);
        ctx.lineTo(sx + 4, sy + 4);
        ctx.lineTo(sx + sw - 4, sy + 4);
        ctx.stroke();

        ctx.strokeStyle = cfg.lo;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx + sw - 3, sy + 5);
        ctx.lineTo(sx + sw - 3, sy + sh - 3);
        ctx.lineTo(sx + 5, sy + sh - 3);
        ctx.stroke();

        if (cfg.rivet) {
          ctx.fillStyle = cfg.rivet;
          for (const [rx, ry] of [
            [sx + 7, sy + 7],
            [sx + sw - 7, sy + 7],
            [sx + 7, sy + sh - 7],
            [sx + sw - 7, sy + sh - 7],
          ]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    if (cfg.cracked) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const cx = rng() * size;
        const cy = rng() * size;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (rng() - 0.5) * 34, cy + (rng() - 0.5) * 34);
        ctx.lineTo(cx + (rng() - 0.5) * 44, cy + (rng() - 0.5) * 44);
        ctx.stroke();
      }
    }

    if (cfg.borderAccent) {
      ctx.strokeStyle = cfg.borderAccent;
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, size - 6, size - 6);
    }

    for (let i = 0; i < 70; i++) {
      const px = rng() * size;
      const py = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.10)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(px + ox, py + oy, 2, 2);
      });
    }
  }, parseInt(cfg.shades[0].slice(1), 16));
}

function texPaneledWall(key, baseHex, panelHex, seamHex, cracked = false) {
  return createProceduralTex(`dungeon:wall_panel:${key}`, (ctx, size) => {
    const rng = makeSeededRng(919 + key.length * 17);
    ctx.fillStyle = hexToCss(baseHex);
    ctx.fillRect(0, 0, size, size);

    // Subtle vertical architectural stiles & recessed panels
    const cols = 2;
    const cw = size / cols;
    for (let c = 0; c < cols; c++) {
      const sx = c * cw + 12;
      const sw = cw - 24;
      ctx.fillStyle = hexToCss(panelHex);
      roundedRectPath(ctx, sx, 22, sw, size - 44, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 2, 24, sw - 4, size - 48);
      ctx.strokeStyle = hexToCss(seamHex);
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, 22, sw, size - 44);
    }

    if (cracked) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const x = 20 + rng() * (size - 40);
        const y = 20 + rng() * (size - 40);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 40, y + 24 + rng() * 20);
        ctx.stroke();
      }
    }
  }, baseHex);
}

function texRippledWater(key, baseHex, foamHex) {
  return createProceduralTex(`dungeon:water:${key}`, (ctx, size) => {
    const rng = makeSeededRng(311 + key.length * 11);
    ctx.fillStyle = hexToCss(baseHex);
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 36; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 18 + rng() * 28;
      const ry = 6 + rng() * 10;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.strokeStyle = hexToCss(foamHex);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let r = 0; r < 6; r++) {
      const y = r * (size / 6) + 18;
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = y + oy + Math.sin((x / size) * Math.PI * 4 + r) * 5;
          if (x === 0) ctx.moveTo(x + ox, wy);
          else ctx.lineTo(x + ox, wy);
        }
        ctx.stroke();
      });
    }
  }, baseHex);
}

function texExitMat() {
  return createProceduralTex('dungeon:exit_mat', (ctx, size) => {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 14, size - 28, size - 28);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, size - 64, size - 64);
  }, 0xb91c1c);
}

function texRoyalCarpet() {
  return createProceduralTex('dungeon:royal_carpet', (ctx, size) => {
    const rng = makeSeededRng(733);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(220, 38, 38, 0.24)' : 'rgba(127, 29, 29, 0.22)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 3, 2);
      });
    }
  }, 0xb91c1c);
}

function texShipCarpetRunner() {
  return createProceduralTex('dungeon:ship_carpet_runner', (ctx, size) => {
    const rng = makeSeededRng(747);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(239, 68, 68, 0.20)' : 'rgba(127, 29, 29, 0.22)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 3, 2);
      });
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, size - 12, size - 12);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, size - 28, size - 28);
  }, 0xb91c1c);
}

// ============================================================================
// Palette & Sub-Palette Definitions (8 Tilesets + 10 Complex Sub-Palettes)
// ============================================================================

const CAVERN_SUB_STYLES = {
  seafoam_islands: {
    floorVariant: 'seafoam_ice',
    floorCfg: {
      base: '#9fd7f5',
      chips: ['#bce6fc', '#dff4ff', '#8bc7ea'],
      stroke: 'rgba(14, 116, 144, 0.34)',
      specks: ['#ffffff', '#38bdf8'],
    },
    pathCfg: {
      grout: '#64a3c7',
      slabs: ['#e0f4ff', '#d0ecfc', '#eef9ff', '#c5e7fa'],
      hi: '#ffffff',
      lo: '#7dd3fc',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xeef9ff,
    wall: 0x4b7494,
    wallCap: 0x2f4d66,
    wallDeep: 0x1e3447,
    curb: 0x1c3547,
    accent: 0x7dd3fc,
    accentEmissive: 0x0284c7,
    water: 0x0284c7,
    waterFoam: 0xbae6fd,
    propA: 0x6497b1,
    propB: 0xbae6fd,
    stair: 0xcbeafe,
    skirt: 0x0b1f2e,
    biomeFeature: 'frost_crystal',
  },
  cerulean_cave: {
    floorVariant: 'cerulean_slate',
    floorCfg: {
      base: '#3b325c',
      chips: ['#4a3f75', '#30274d', '#584b8a'],
      stroke: 'rgba(15, 10, 38, 0.46)',
      specks: ['#c4b5fd', '#1e1b4b'],
    },
    pathCfg: {
      grout: '#241c42',
      slabs: ['#7666b3', '#6a5aa6', '#8170bf', '#605299'],
      hi: '#c4b5fd',
      lo: '#3730a3',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf1ebff,
    wall: 0x46356b,
    wallCap: 0x2c2047,
    wallDeep: 0x181029,
    curb: 0x1f1636,
    accent: 0xc4b5fd,
    accentEmissive: 0x7c3aed,
    water: 0x25579e,
    waterFoam: 0xc4b5fd,
    propA: 0x564485,
    propB: 0xc4b5fd,
    stair: 0xa795d4,
    skirt: 0x0d0919,
    biomeFeature: 'amethyst_crystal',
  },
  mt_moon: {
    floorVariant: 'mt_moon_slate',
    floorCfg: {
      base: '#717b8c',
      chips: ['#838fa3', '#606a7a', '#909cb0'],
      stroke: 'rgba(30, 41, 59, 0.36)',
      specks: ['#cbd5e1', '#334155'],
    },
    pathCfg: {
      grout: '#475569',
      slabs: ['#a5b0c2', '#97a3b6', '#b1bccd', '#8e9bad'],
      hi: '#e2e8f0',
      lo: '#64748b',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf3f5f8,
    wall: 0x525e70,
    wallCap: 0x36404f,
    wallDeep: 0x222936,
    curb: 0x27303d,
    accent: 0xbfdbfe,
    accentEmissive: 0x3b82f6,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x64748b,
    propB: 0x93c5fd,
    stair: 0xb0bac9,
    skirt: 0x121822,
    biomeFeature: 'moonstone_crystal',
  },
  victory_road: {
    floorVariant: 'victory_sandstone',
    floorCfg: {
      base: '#8a7661',
      chips: ['#9c8770', '#786552', '#ab957d'],
      stroke: 'rgba(41, 29, 18, 0.38)',
      specks: ['#d6c3ac', '#452b16'],
    },
    pathCfg: {
      grout: '#594838',
      slabs: ['#b89f82', '#ab9275', '#c4aa8c', '#a3896d'],
      hi: '#e7d5be',
      lo: '#786149',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xfaf2e8,
    wall: 0x695542,
    wallCap: 0x47382b,
    wallDeep: 0x2b2118,
    curb: 0x362a1f,
    accent: 0xf59e0b,
    accentEmissive: 0xd97706,
    water: 0x1d5f94,
    waterFoam: 0x93c5fd,
    propA: 0x806a54,
    propB: 0xf59e0b,
    stair: 0xc2aa8e,
    skirt: 0x1a130e,
    biomeFeature: 'sandstone_brazier',
  },
  rock_tunnel: {
    floorVariant: 'rock_tunnel_slate',
    floorCfg: {
      base: '#3e4654',
      chips: ['#4c5566', '#333a47', '#586275'],
      stroke: 'rgba(15, 23, 42, 0.48)',
      specks: ['#94a3b8', '#1e293b'],
    },
    pathCfg: {
      grout: '#1f2630',
      slabs: ['#667285', '#5a6578', '#707d91', '#515c6e'],
      hi: '#94a3b8',
      lo: '#334155',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf0f4f8,
    wall: 0x2e3540,
    wallCap: 0x1c2129,
    wallDeep: 0x11151c,
    curb: 0x181c24,
    accent: 0x64748b,
    accentEmissive: null,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x475569,
    propB: 0x64748b,
    stair: 0x8995a8,
    skirt: 0x0b0e14,
    biomeFeature: 'slate_spire',
  },
  digletts_cave: {
    floorVariant: 'digletts_earth',
    floorCfg: {
      base: '#7e4e2d',
      chips: ['#8f5a35', '#6b4022', '#9e653d'],
      stroke: 'rgba(46, 20, 4, 0.40)',
      specks: ['#c98f61', '#3b1c07'],
    },
    pathCfg: {
      grout: '#523017',
      slabs: ['#b37c4d', '#a66f42', '#bf8758', '#99653a'],
      hi: '#deb083',
      lo: '#6e4322',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf8eee4,
    wall: 0x5c361c,
    wallCap: 0x3d2210,
    wallDeep: 0x261409,
    curb: 0x2e190c,
    accent: 0xb45309,
    accentEmissive: null,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x734424,
    propB: 0x92400e,
    stair: 0xb58156,
    skirt: 0x170d06,
    biomeFeature: 'earth_root',
  },
};

const FACILITY_SUB_STYLES = {
  power_plant: {
    floorCfg: {
      grout: '#4b5360',
      shades: ['#737c8a', '#6a7380', '#7c8594', '#6f7885'],
      hi: '#9da7b5',
      lo: '#505966',
      rivet: '#eab308',
    },
    pathCfg: {
      grout: '#5c6675',
      shades: ['#b0b9c6', '#a5aebc', '#bac2ce', '#a9b2bf'],
      hi: '#dfe6ef',
      lo: '#717b8a',
      rivet: '#facc15',
      borderAccent: '#f59e0b',
    },
    wall: 0x2d3746,
    wallPanel: 0x384457,
    wallDeep: 0x17202e,
    baseboard: 0x18202b,
    wainscot: 0xf59e0b,
    cornice: 0x94a3b8,
    curb: 0x1e293b,
    propA: 0x64748b,
    propB: 0xf59e0b,
    stair: 0xd1d5db,
    skirt: 0x0b101b,
  },
  rocket_hideout: {
    floorCfg: {
      grout: '#454f61',
      shades: ['#6d788c', '#636e82', '#768296', '#687387'],
      hi: '#98a5ba',
      lo: '#4a5568',
      rivet: '#dc2626',
    },
    pathCfg: {
      grout: '#5d687d',
      shades: ['#a5b0c4', '#9aa6ba', '#afbacc', '#9faab8'],
      hi: '#d6deeb',
      lo: '#6f7c91',
      borderAccent: '#dc2626',
    },
    wall: 0x283142,
    wallPanel: 0x323d52,
    wallDeep: 0x141923,
    baseboard: 0x171d29,
    wainscot: 0xdc2626,
    cornice: 0x94a3b8,
    curb: 0x18181b,
    propA: 0x475569,
    propB: 0xef4444,
    stair: 0xcbd5e1,
    skirt: 0x090d16,
  },
  silph_co: {
    floorCfg: {
      grout: '#5c6b7f',
      shades: ['#b0bfd1', '#a6b6c9', '#b8c7d9', '#9fb0c4'],
      hi: '#d8e2ed',
      lo: '#7f90a6',
      rivet: '#38bdf8',
    },
    pathCfg: {
      grout: '#475569',
      shades: ['#e4ecf5', '#d9e3ee', '#edf3f9', '#d2dde9'],
      hi: '#ffffff',
      lo: '#94a3b8',
      borderAccent: '#06b6d4',
    },
    wall: 0x4b5c73,
    wallPanel: 0x5c708a,
    wallDeep: 0x283445,
    baseboard: 0x1e293b,
    wainscot: 0x22d3ee,
    cornice: 0x94a3b8,
    curb: 0x334155,
    propA: 0x475569,
    propB: 0x22d3ee,
    stair: 0xe2e8f0,
    skirt: 0x111827,
  },
  pokemon_mansion: {
    floorCfg: {
      grout: '#44403c',
      shades: ['#a8a29e', '#78716c', '#9c958f', '#6e6762'],
      hi: '#d6d3d1',
      lo: '#57534e',
      cracked: true,
    },
    pathCfg: {
      grout: '#57534e',
      shades: ['#d6d3d1', '#c7c2be', '#dedad6', '#bfb9b4'],
      hi: '#f5f5f4',
      lo: '#78716c',
      cracked: true,
    },
    wall: 0x5c4b4b,
    wallPanel: 0x6b5656,
    wallDeep: 0x302626,
    baseboard: 0x2e1f1b,
    wainscot: 0x78350f,
    cornice: 0x9c958f,
    curb: 0x292524,
    propA: 0x78716c,
    propB: 0x78350f,
    stair: 0xc2b8ae,
    skirt: 0x1c1917,
    crackedWall: true,
  },
};

const _styleCache = new Map();

export function getDungeonStyle(spec, roomId) {
  const tileset = spec?.tileset || 'CAVERN';
  const complex = spec?.complex || roomId;
  const cacheKey = `${tileset}|${complex}`;
  const cached = _styleCache.get(cacheKey);
  if (cached) return cached;

  let style;

  if (tileset === 'FOREST') {
    const floorTex = texForestTurf();
    const pathTex = texForestDirtTrail();
    const waterTex = texRippledWater('forest', 0x1d6fb8, 0x93c5fd);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf1faee,
        wallCap: 0x143318,
        treeTrunk: 0x5c3416,
        treeLeafA: 0x166534,
        treeLeafB: 0x15803d,
        treeLeafC: 0x22c55e,
        treeOakA: 0x14532d,
        treeOakB: 0x166534,
        treeOakC: 0x15803d,
        curb: 0x7c5d32,
        water: 0xffffff,
        propA: 0x6b4423,
        propB: 0x78716c,
        stair: 0xa17d54,
        skirt: 0x0e1f10,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.9, metalness: 0.02, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.92, metalness: 0.02, flatShading: true, map: pathTex }),
        pathCurb: getStdMat(0x826334, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.25, metalness: 0.14, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(0x6b4f2a, { roughness: 0.88, flatShading: true }),
        forestBed: getStdMat(0x133818, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.88, flatShading: true, map: pathTex }),
      },
    };
  } else if (tileset === 'CAVERN') {
    const sub = CAVERN_SUB_STYLES[complex] || CAVERN_SUB_STYLES.mt_moon;
    const floorTex = texCavernStone(sub.floorVariant, sub.floorCfg);
    const pathTex = texCavernPath(sub.floorVariant, sub.pathCfg);
    const wallTex = texPaneledWall(sub.floorVariant, sub.wall, sub.wallCap, sub.curb, false);
    const waterTex = texRippledWater(sub.floorVariant, sub.water, sub.waterFoam);
    style = {
      key: cacheKey,
      tileset,
      complex,
      biomeFeature: sub.biomeFeature,
      pal: {
        floorTintA: sub.floorTintA,
        floorTintB: sub.floorTintB,
        wall: sub.wall,
        wallCap: sub.wallCap,
        wallDeep: sub.wallDeep,
        curb: sub.curb,
        accent: sub.accent,
        accentEmissive: sub.accentEmissive,
        water: sub.water,
        propA: sub.propA,
        propB: sub.propB,
        stair: sub.stair,
        skirt: sub.skirt,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.03, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.03, flatShading: true, map: pathTex }),
        pathCurb: getStdMat(sub.curb, { roughness: 0.9, metalness: 0.03, flatShading: true }),
        wall: getStdMat(0xffffff, { roughness: 0.9, metalness: 0.03, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(sub.wallDeep, { roughness: 0.95, metalness: 0.02, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.22, metalness: 0.16, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(sub.curb, { roughness: 0.88, metalness: 0.04, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
      },
    };
  } else if (tileset === 'SHIP') {
    const floorTex = texShipPlanks('ship_deck_v2', '#d2a06c', '#c7935e', '#8c5a2b');
    const pathTex = texShipCarpetRunner();
    const wallTex = texPaneledWall('ship_v2', 0x5b321b, 0x6b3c22, 0x3a1e0e, false);
    const waterTex = texRippledWater('ship', 0x0369a1, 0xbae6fd);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xfbf6f0,
        wall: 0x5b321b,
        wallCap: 0xd97706,
        wallDeep: 0x2b170b,
        baseboard: 0xf5ebd6,
        wainscot: 0xeab308,
        cornice: 0xd97706,
        curb: 0x5b321b,
        water: 0x0369a1,
        propA: 0x854d27,
        propB: 0xcbd5e1,
        stair: 0xd9a773,
        skirt: 0x1a100a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.72, metalness: 0.04, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.86, metalness: 0.02, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.04, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x2b170b, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0xf5ebd6, { roughness: 0.76, metalness: 0.04, flatShading: true }),
        wainscot: getStdMat(0xeab308, { roughness: 0.36, metalness: 0.44, flatShading: true }),
        cornice: getStdMat(0xd97706, { roughness: 0.34, metalness: 0.48, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.22, metalness: 0.16, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(0x523018, { roughness: 0.82, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'UNDERGROUND') {
    const floorTex = texArchitecturalTile('ug_floor', {
      grout: '#475569',
      shades: ['#94a3b8', '#8996a8', '#9aa8ba', '#818fa1'],
      hi: '#cbd5e1',
      lo: '#64748b',
      rivet: '#334155',
    });
    const pathTex = texArchitecturalTile('ug_path', {
      grout: '#334155',
      shades: ['#cbd5e1', '#bfcadd', '#d4dde8', '#b7c3d4'],
      hi: '#f1f5f9',
      lo: '#64748b',
      borderAccent: '#64748b',
    });
    const wallTex = texPaneledWall('ug', 0x3b495e, 0x47566e, 0x1e293b, false);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f6f9,
        wall: 0x3b495e,
        wallCap: 0x64748b,
        wallDeep: 0x111827,
        baseboard: 0x1e293b,
        wainscot: 0x94a3b8,
        cornice: 0x64748b,
        curb: 0x1e293b,
        propA: 0x475569,
        propB: 0x64748b,
        stair: 0xcbd5e1,
        skirt: 0x0f172a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.12, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.14, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.1, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x111827, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0x1e293b, { roughness: 0.65, metalness: 0.25, flatShading: true }),
        wainscot: getStdMat(0x94a3b8, { roughness: 0.55, metalness: 0.22, flatShading: true }),
        cornice: getStdMat(0x64748b, { roughness: 0.65, metalness: 0.22, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'CEMETERY') {
    const floorTex = texArchitecturalTile('cem_floor_v2', {
      grout: '#504666',
      shades: ['#7e7396', '#746a8c', '#867b9e', '#6f6587'],
      hi: '#a79cbe',
      lo: '#53496b',
      cracked: true,
    });
    const pathTex = texArchitecturalTile('cem_path_v2', {
      grout: '#6f6487',
      shades: ['#b8aed0', '#ada3c4', '#c2b8da', '#a69cbd'],
      hi: '#e6dff5',
      lo: '#7e7396',
      borderAccent: '#a78bfa',
    });
    const wallTex = texPaneledWall('cem_v2', 0x362a4d, 0x43355e, 0x201733, true);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf7f4fc,
        wall: 0x362a4d,
        wallCap: 0xb0a6c6,
        wallDeep: 0x161021,
        baseboard: 0x221936,
        wainscot: 0x8b7da3,
        cornice: 0xb0a6c6,
        curb: 0x241c33,
        propA: 0x8d82a3,
        propB: 0x4c4063,
        stair: 0xc2b6db,
        skirt: 0x120d1c,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.86, metalness: 0.03, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.04, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.03, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x161021, { roughness: 0.94, flatShading: true }),
        baseboard: getStdMat(0x221936, { roughness: 0.88, flatShading: true }),
        wainscot: getStdMat(0x8b7da3, { roughness: 0.72, flatShading: true }),
        cornice: getStdMat(0xb0a6c6, { roughness: 0.78, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'LOBBY') {
    const isRocket = complex === 'rocket_hideout';
    const floorTex = texArchitecturalTile(`lobby_v2_${complex}`, {
      grout: isRocket ? '#454f61' : '#64748b',
      shades: isRocket ? ['#6d788c', '#636e82', '#768296', '#687387'] : ['#b6c4d6', '#acbbcf', '#c0cde0', '#a3b3c7'],
      hi: isRocket ? '#98a5ba' : '#e2e8f0',
      lo: isRocket ? '#4a5568' : '#7f90a6',
      borderAccent: isRocket ? '#dc2626' : '#06b6d4',
    });
    const pathTex = isRocket
      ? texArchitecturalTile('lobby_rkt_path_v2', {
          grout: '#5d687d',
          shades: ['#a5b0c4', '#9aa6ba', '#afbacc', '#9faab8'],
          hi: '#d6deeb',
          lo: '#6f7c91',
          borderAccent: '#dc2626',
        })
      : texArchitecturalTile('lobby_silph_path_v2', {
          grout: '#475569',
          shades: ['#e4ecf5', '#d9e3ee', '#edf3f9', '#d2dde9'],
          hi: '#ffffff',
          lo: '#94a3b8',
          borderAccent: '#06b6d4',
        });
    const wallTex = texPaneledWall(
      `lobby_v2_${complex}`,
      isRocket ? 0x283142 : 0x4b5c73,
      isRocket ? 0x323d52 : 0x5f7491,
      0x171d29,
      false
    );
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f7fa,
        wall: isRocket ? 0x283142 : 0x4b5c73,
        wallCap: 0x94a3b8,
        wallDeep: 0x161d29,
        baseboard: 0x171d29,
        wainscot: isRocket ? 0xdc2626 : 0x22d3ee,
        cornice: 0x94a3b8,
        curb: 0x1e293b,
        propA: 0x64748b,
        propB: isRocket ? 0xef4444 : 0x22d3ee,
        stair: 0xe2e8f0,
        skirt: 0x0f172a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.65, metalness: 0.14, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.62, metalness: 0.16, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.12, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x161d29, { roughness: 0.9, flatShading: true }),
        baseboard: getStdMat(0x171d29, { roughness: 0.55, metalness: 0.25, flatShading: true }),
        wainscot: getStdMat(isRocket ? 0xdc2626 : 0x22d3ee, { roughness: 0.4, metalness: 0.2, flatShading: true }),
        cornice: getStdMat(0x94a3b8, { roughness: 0.52, metalness: 0.28, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'INTERIOR') {
    const floorTex = texArchitecturalTile('interior_exec', {
      grout: '#9c8c78',
      shades: ['#e8e3d9', '#ded8cc', '#eeeae1', '#d6cfc2'],
      hi: '#faf7f2',
      lo: '#b8ae9c',
    });
    const pathTex = texArchitecturalTile('interior_runner', {
      grout: '#7f1d1d',
      shades: ['#b91c1c', '#a81919', '#c42121', '#9e1717'],
      hi: '#ef4444',
      lo: '#7f1d1d',
      borderAccent: '#facc15',
    });
    const wallTex = texPaneledWall('interior', 0x5d6470, 0x6f7785, 0x3f454f, false);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf7f5f0,
        wall: 0x5d6470,
        wallCap: 0x94a3b8,
        wallDeep: 0x272b33,
        baseboard: 0x78350f,
        wainscot: 0xb45309,
        cornice: 0x94a3b8,
        curb: 0x3f454f,
        propA: 0x92400e,
        propB: 0x475569,
        stair: 0xc27834,
        skirt: 0x1c1d24,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.76, metalness: 0.04, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.02, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.8, metalness: 0.04, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x272b33, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0x78350f, { roughness: 0.78, flatShading: true }),
        wainscot: getStdMat(0xb45309, { roughness: 0.72, flatShading: true }),
        cornice: getStdMat(0x94a3b8, { roughness: 0.62, metalness: 0.16, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else {
    // FACILITY (power_plant, rocket_hideout, silph_co, pokemon_mansion)
    const sub = FACILITY_SUB_STYLES[complex] || FACILITY_SUB_STYLES.silph_co;
    const floorTex = texArchitecturalTile(`fac_fl_v2_${complex}`, sub.floorCfg);
    const pathTex = texArchitecturalTile(`fac_pt_v2_${complex}`, sub.pathCfg);
    const wallTex = texPaneledWall(`fac_v2_${complex}`, sub.wall, sub.wallPanel, sub.baseboard, Boolean(sub.crackedWall));
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f6f8,
        wall: sub.wall,
        wallCap: sub.cornice,
        wallDeep: sub.wallDeep,
        baseboard: sub.baseboard,
        wainscot: sub.wainscot,
        cornice: sub.cornice,
        curb: sub.curb,
        propA: sub.propA,
        propB: sub.propB,
        stair: sub.stair,
        skirt: sub.skirt,
      },
      mats: {
        floor: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.88 : 0.72,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.16,
          flatShading: true,
          map: floorTex,
        }),
        path: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.85 : 0.68,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.18,
          flatShading: true,
          map: pathTex,
        }),
        wall: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.88 : 0.76,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.14,
          flatShading: true,
          map: wallTex,
        }),
        wallDeep: getStdMat(sub.wallDeep, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(sub.baseboard, { roughness: 0.65, metalness: 0.2, flatShading: true }),
        wainscot: getStdMat(sub.wainscot, { roughness: 0.48, metalness: 0.22, flatShading: true }),
        cornice: getStdMat(sub.cornice, {
          roughness: complex === 'pokemon_mansion' ? 0.76 : 0.52,
          metalness: complex === 'pokemon_mansion' ? 0.06 : 0.28,
          flatShading: true,
        }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  }

  _styleCache.set(cacheKey, style);
  return style;
}

// ============================================================================
// Stylized Shared Low-Poly Geometries (Grass Tufts, Trees, Props, Crystals)
// ============================================================================

export function getTallGrassTuftGeo(S) {
  return sharedDungeonGeo(`tallGrassTuft_${S}`, () => {
    const bladeBase = new THREE.ConeGeometry(0.085, 0.42, 4);
    bladeBase.translate(0, 0.21, 0);
    const parts = [];
    const offsets = [
      [0, 0, 0, 0.08, 0, 0.06, 1.05],
      [-0.28, -0.24, 0.22, 0.4, -0.18, 0.95],
      [0.28, -0.22, -0.2, 1.1, 0.2, 0.92],
      [-0.24, 0.26, -0.18, 2.3, 0.22, 1.0],
      [0.26, 0.24, 0.16, 3.8, -0.2, 0.9],
      [-0.04, -0.32, 0.24, 4.9, 0.05, 0.85],
      [0.06, 0.30, -0.22, 5.6, -0.08, 0.88],
    ];
    for (const [ox, oz, rx, ry, rz, sy] of offsets) {
      parts.push({
        geo: bladeBase,
        pos: [ox * S * 0.82, 0.018, oz * S * 0.82],
        rot: [rx, ry, rz],
        scale: [1, sy, 1],
        color: 0x15803d,
        topColor: 0x4ade80,
      });
    }
    const merged = mergePartGeometries(parts);
    bladeBase.dispose();
    return merged;
  });
}

export function getPineCrownGeo() {
  return sharedDungeonGeo('pineCrown3Tier', () => {
    const c1 = new THREE.ConeGeometry(0.70, 0.92, 7);
    const c2 = new THREE.ConeGeometry(0.56, 0.84, 7);
    const c3 = new THREE.ConeGeometry(0.40, 0.72, 7);
    const merged = mergePartGeometries([
      { geo: c1, pos: [0, 1.08, 0], color: 0x14532d, topColor: 0x166534 },
      { geo: c2, pos: [0, 1.62, 0], rot: [0, 0.4, 0], color: 0x166534, topColor: 0x15803d },
      { geo: c3, pos: [0, 2.12, 0], rot: [0, 0.8, 0], color: 0x15803d, topColor: 0x22c55e },
    ]);
    c1.dispose();
    c2.dispose();
    c3.dispose();
    return merged;
  });
}

export function getOakCrownGeo() {
  return sharedDungeonGeo('oakCrown3Cluster', () => {
    const d1 = new THREE.DodecahedronGeometry(0.68, 0);
    const d2 = new THREE.DodecahedronGeometry(0.52, 0);
    const d3 = new THREE.DodecahedronGeometry(0.42, 0);
    const merged = mergePartGeometries([
      { geo: d1, pos: [0, 1.18, 0], color: 0x14532d, topColor: 0x166534 },
      { geo: d2, pos: [-0.16, 1.56, 0.1], rot: [0, 0.8, 0], color: 0x166534, topColor: 0x15803d },
      { geo: d3, pos: [0.14, 1.78, -0.08], rot: [0, 1.6, 0], color: 0x15803d, topColor: 0x22c55e },
    ]);
    d1.dispose();
    d2.dispose();
    d3.dispose();
    return merged;
  });
}

export function getCrystalClusterGeo() {
  return sharedDungeonGeo('crystalCluster', () => {
    const shard = new THREE.ConeGeometry(0.14, 0.62, 5);
    shard.translate(0, 0.31, 0);
    const merged = mergePartGeometries([
      { geo: shard, pos: [0, 0, 0], rot: [0.1, 0, -0.08], scale: [1.1, 1.15, 1.1] },
      { geo: shard, pos: [0.14, 0, 0.08], rot: [0.35, 1.2, 0.28], scale: [0.8, 0.78, 0.8] },
      { geo: shard, pos: [-0.13, 0, -0.06], rot: [-0.28, 2.4, -0.32], scale: [0.72, 0.7, 0.72] },
    ]);
    shard.dispose();
    return merged;
  });
}

export function getPropGeometries(style) {
  const { tileset, complex } = style;

  if (tileset === 'CEMETERY') {
    const tombGeo = sharedDungeonGeo('prop_tombstone', () => {
      const base = new THREE.BoxGeometry(0.74, 0.2, 0.68);
      const slab = new THREE.BoxGeometry(0.56, 0.76, 0.26);
      const cap = new THREE.CylinderGeometry(0.28, 0.28, 0.26, 6);
      cap.rotateX(Math.PI * 0.5);
      const crest = new THREE.BoxGeometry(0.28, 0.08, 0.06);
      const crestV = new THREE.BoxGeometry(0.08, 0.32, 0.06);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.1, 0], color: 0x4c4063 },
        { geo: slab, pos: [0, 0.58, -0.06], color: 0x8d82a3 },
        { geo: cap, pos: [0, 0.96, -0.06], color: 0xa599bd },
        { geo: crest, pos: [0, 0.68, 0.08], color: 0xc4b5fd },
        { geo: crestV, pos: [0, 0.64, 0.08], color: 0xc4b5fd },
      ]);
      base.dispose();
      slab.dispose();
      cap.dispose();
      crest.dispose();
      crestV.dispose();
      return merged;
    });
    const urnGeo = sharedDungeonGeo('prop_urn', () => {
      const ped = new THREE.BoxGeometry(0.64, 0.36, 0.64);
      const body = new THREE.CylinderGeometry(0.24, 0.16, 0.42, 7);
      const rim = new THREE.CylinderGeometry(0.26, 0.22, 0.1, 7);
      const merged = mergePartGeometries([
        { geo: ped, pos: [0, 0.18, 0], color: 0x4c4063 },
        { geo: body, pos: [0, 0.57, 0], color: 0x9d91b5 },
        { geo: rim, pos: [0, 0.83, 0], color: 0xc4b5fd },
      ]);
      ped.dispose();
      body.dispose();
      rim.dispose();
      return merged;
    });
    return { primaryGeo: tombGeo, secondaryGeo: urnGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  if (tileset === 'SHIP') {
    const crateGeo = sharedDungeonGeo('prop_ship_crate', () => {
      const box = new THREE.BoxGeometry(0.76, 0.72, 0.76);
      const bandTop = new THREE.BoxGeometry(0.82, 0.1, 0.82);
      const bandBot = new THREE.BoxGeometry(0.82, 0.1, 0.82);
      const cross = new THREE.BoxGeometry(0.8, 0.54, 0.14);
      const merged = mergePartGeometries([
        { geo: box, pos: [0, 0.36, 0], color: 0x9a5b2c },
        { geo: bandTop, pos: [0, 0.66, 0], color: 0x5c3416 },
        { geo: bandBot, pos: [0, 0.06, 0], color: 0x5c3416 },
        { geo: cross, pos: [0, 0.36, 0], color: 0x472814 },
      ]);
      box.dispose();
      bandTop.dispose();
      bandBot.dispose();
      cross.dispose();
      return merged;
    });
    const tableGeo = sharedDungeonGeo('prop_ship_table', () => {
      const top = new THREE.BoxGeometry(0.92, 0.1, 0.78);
      const leg = new THREE.BoxGeometry(0.12, 0.58, 0.12);
      const cloth = new THREE.BoxGeometry(0.68, 0.03, 0.52);
      const merged = mergePartGeometries([
        { geo: top, pos: [0, 0.62, 0], color: 0xb46936 },
        { geo: leg, pos: [-0.34, 0.29, -0.26], color: 0x5c3416 },
        { geo: leg, pos: [0.34, 0.29, -0.26], color: 0x5c3416 },
        { geo: leg, pos: [-0.34, 0.29, 0.26], color: 0x5c3416 },
        { geo: leg, pos: [0.34, 0.29, 0.26], color: 0x5c3416 },
        { geo: cloth, pos: [0, 0.68, 0], color: 0xfef3c7 },
      ]);
      top.dispose();
      leg.dispose();
      cloth.dispose();
      return merged;
    });
    return { primaryGeo: crateGeo, secondaryGeo: tableGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  if (tileset === 'FACILITY' || tileset === 'LOBBY' || tileset === 'INTERIOR' || tileset === 'UNDERGROUND') {
    if (complex === 'pokemon_mansion') {
      const pillarGeo = sharedDungeonGeo('prop_mansion_pillar', () => {
        const plinth = new THREE.BoxGeometry(0.84, 0.22, 0.84);
        const col = new THREE.CylinderGeometry(0.28, 0.32, 0.86, 8);
        const cap = new THREE.BoxGeometry(0.78, 0.16, 0.78);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.11, 0], color: 0x57534e },
          { geo: col, pos: [0, 0.65, 0], color: 0x9c958f },
          { geo: cap, pos: [0, 1.14, 0], color: 0x78716c },
        ]);
        plinth.dispose();
        col.dispose();
        cap.dispose();
        return merged;
      });
      const bookcaseGeo = sharedDungeonGeo('prop_mansion_case', () => {
        const body = new THREE.BoxGeometry(0.92, 1.12, 0.64);
        const shelf = new THREE.BoxGeometry(0.84, 0.14, 0.56);
        const merged = mergePartGeometries([
          { geo: body, pos: [0, 0.56, 0], color: 0x5c2d0c },
          { geo: shelf, pos: [0, 0.42, 0.08], color: 0x991b1b },
          { geo: shelf, pos: [0, 0.78, 0.08], color: 0xb45309 },
        ]);
        body.dispose();
        shelf.dispose();
        return merged;
      });
      return { primaryGeo: pillarGeo, secondaryGeo: bookcaseGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
    }

    if (complex === 'power_plant') {
      // Solid brushed-steel industrial transformer / generator housing with dark louvered vents (no glowing topper)
      const transformerGeo = sharedDungeonGeo('prop_power_transformer_v2', () => {
        const base = new THREE.BoxGeometry(1.06, 0.20, 1.02);
        const body = new THREE.BoxGeometry(0.92, 0.70, 0.86);
        const cap = new THREE.BoxGeometry(0.98, 0.10, 0.92);
        const vent = new THREE.BoxGeometry(0.72, 0.09, 0.06);
        const fin = new THREE.BoxGeometry(0.08, 0.56, 0.92);
        const merged = mergePartGeometries([
          { geo: base, pos: [0, 0.10, 0], color: 0x1e293b },
          { geo: body, pos: [0, 0.55, 0], color: 0x64748b },
          { geo: cap, pos: [0, 0.95, 0], color: 0x94a3b8 },
          { geo: vent, pos: [0, 0.38, 0.42], color: 0x0f172a },
          { geo: vent, pos: [0, 0.55, 0.42], color: 0x0f172a },
          { geo: vent, pos: [0, 0.72, 0.42], color: 0x0f172a },
          { geo: fin, pos: [-0.46, 0.56, 0], color: 0x334155 },
          { geo: fin, pos: [0.46, 0.56, 0], color: 0x334155 },
        ]);
        base.dispose();
        body.dispose();
        cap.dispose();
        vent.dispose();
        fin.dispose();
        return merged;
      });
      // Sparse generator node with glowing amber coil topper
      const coilNodeGeo = sharedDungeonGeo('prop_power_coil_node_v2', () => {
        const base = new THREE.BoxGeometry(1.06, 0.20, 1.02);
        const body = new THREE.BoxGeometry(0.88, 0.72, 0.84);
        const cap = new THREE.BoxGeometry(0.94, 0.10, 0.88);
        const vent = new THREE.BoxGeometry(0.68, 0.10, 0.06);
        const collar = new THREE.CylinderGeometry(0.28, 0.32, 0.12, 8);
        const merged = mergePartGeometries([
          { geo: base, pos: [0, 0.10, 0], color: 0x1e293b },
          { geo: body, pos: [0, 0.56, 0], color: 0x475569 },
          { geo: cap, pos: [0, 0.96, 0], color: 0x94a3b8 },
          { geo: vent, pos: [0, 0.44, 0.41], color: 0x0f172a },
          { geo: vent, pos: [0, 0.64, 0.41], color: 0x0f172a },
          { geo: collar, pos: [0, 1.06, 0], color: 0xd97706 },
        ]);
        base.dispose();
        body.dispose();
        cap.dispose();
        vent.dispose();
        collar.dispose();
        return merged;
      });
      // Clean perimeter conduit wall panel (no bulbs)
      const conduitWallGeo = sharedDungeonGeo('prop_power_conduit_wall_v2', () => {
        const plinth = new THREE.BoxGeometry(1.22, 0.18, 0.94);
        const panel = new THREE.BoxGeometry(1.22, 0.56, 0.78);
        const topRail = new THREE.BoxGeometry(1.24, 0.08, 0.86);
        const pipe = new THREE.BoxGeometry(1.23, 0.08, 0.10);
        const merged = mergePartGeometries([
          { geo: plinth, pos: [0, 0.09, -0.04], color: 0x1e293b },
          { geo: panel, pos: [0, 0.46, -0.06], color: 0x475569 },
          { geo: topRail, pos: [0, 0.78, -0.05], color: 0x94a3b8 },
          { geo: pipe, pos: [0, 0.36, 0.35], color: 0xb45309 },
          { geo: pipe, pos: [0, 0.58, 0.35], color: 0x64748b },
        ]);
        plinth.dispose();
        panel.dispose();
        topRail.dispose();
        pipe.dispose();
        return merged;
      });
      const coilGlowGeo = sharedDungeonGeo('prop_power_coil_glow_v2', () => {
        const coil = new THREE.CylinderGeometry(0.20, 0.22, 0.26, 8);
        coil.translate(0, 1.24, 0);
        return coil;
      });
      return {
        primaryGeo: coilNodeGeo,
        secondaryGeo: transformerGeo,
        wallCabinetGeo: conduitWallGeo,
        dividerGeo: null,
        emissiveGeo: coilGlowGeo,
        emissiveColor: 0xf59e0b,
        primaryMatOpts: { vertexColors: true },
      };
    }

    const isRocket = complex === 'rocket_hideout';
    // Sleek wall-hugging architectural cabinetry / credenza (fuses cleanly along wall runs, zero screens)
    const wallCabinetGeo = sharedDungeonGeo(`prop_wall_cabinet_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.23, 0.14, 0.88);
      const body = new THREE.BoxGeometry(1.23, 0.56, 0.80);
      const top = new THREE.BoxGeometry(1.24, 0.08, 0.88);
      const door = new THREE.BoxGeometry(0.50, 0.42, 0.05);
      const trim = new THREE.BoxGeometry(1.23, 0.06, 0.06);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.07, -0.06], color: 0x171d29 },
        { geo: body, pos: [0, 0.42, -0.08], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.74, -0.06], color: isRocket ? 0x64748b : 0xcbd5e1 },
        { geo: door, pos: [-0.30, 0.40, 0.32], color: isRocket ? 0x334155 : 0x64748b },
        { geo: door, pos: [0.30, 0.40, 0.32], color: isRocket ? 0x334155 : 0x64748b },
        { geo: trim, pos: [0, 0.65, 0.33], color: isRocket ? 0xdc2626 : 0x22d3ee },
      ]);
      base.dispose();
      body.dispose();
      top.dispose();
      door.dispose();
      trim.dispose();
      return merged;
    });
    // Sleek open-facing desk counter (no monitor)
    const deskCounterGeo = sharedDungeonGeo(`prop_desk_counter_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.16, 0.64, 0.80);
      const top = new THREE.BoxGeometry(1.22, 0.09, 0.88);
      const trim = new THREE.BoxGeometry(1.18, 0.07, 0.05);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.32, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.685, 0], color: isRocket ? 0x94a3b8 : 0xe2e8f0 },
        { geo: trim, pos: [0, 0.58, 0.40], color: isRocket ? 0xdc2626 : 0x06b6d4 },
      ]);
      base.dispose();
      top.dispose();
      trim.dispose();
      return merged;
    });
    // Frosted glass office divider panel
    const dividerGeo = sharedDungeonGeo(`prop_glass_divider_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const sill = new THREE.BoxGeometry(1.22, 0.34, 0.24);
      const post = new THREE.BoxGeometry(0.08, 0.86, 0.16);
      const topBar = new THREE.BoxGeometry(1.22, 0.07, 0.16);
      const pane = new THREE.BoxGeometry(1.06, 0.74, 0.06);
      const merged = mergePartGeometries([
        { geo: sill, pos: [0, 0.17, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: post, pos: [-0.57, 0.76, 0], color: isRocket ? 0x64748b : 0x94a3b8 },
        { geo: post, pos: [0.57, 0.76, 0], color: isRocket ? 0x64748b : 0x94a3b8 },
        { geo: topBar, pos: [0, 1.18, 0], color: isRocket ? 0x94a3b8 : 0xcbd5e1 },
        { geo: pane, pos: [0, 0.74, 0], color: isRocket ? 0x64748b : 0xbae6fd },
      ]);
      sill.dispose();
      post.dispose();
      topBar.dispose();
      pane.dispose();
      return merged;
    });
    // Sparse workdesk with terminal monitor
    const consoleGeo = sharedDungeonGeo(`prop_console_v2_${isRocket ? 'rkt' : 'silph'}`, () => {
      const base = new THREE.BoxGeometry(1.14, 0.64, 0.80);
      const top = new THREE.BoxGeometry(1.20, 0.09, 0.88);
      const trim = new THREE.BoxGeometry(1.16, 0.07, 0.05);
      const tower = new THREE.BoxGeometry(0.76, 0.46, 0.34);
      const merged = mergePartGeometries([
        { geo: base, pos: [0, 0.32, 0], color: isRocket ? 0x283142 : 0x475569 },
        { geo: top, pos: [0, 0.685, 0], color: isRocket ? 0x94a3b8 : 0xe2e8f0 },
        { geo: trim, pos: [0, 0.58, 0.40], color: isRocket ? 0xdc2626 : 0x06b6d4 },
        { geo: tower, pos: [0, 0.96, -0.14], color: isRocket ? 0x334155 : 0x64748b },
      ]);
      base.dispose();
      top.dispose();
      trim.dispose();
      tower.dispose();
      return merged;
    });
    const screenGeo = sharedDungeonGeo('prop_console_screen_v2', () => {
      const g = new THREE.BoxGeometry(0.56, 0.28, 0.06);
      g.translate(0, 0.97, 0.04);
      return g;
    });
    return {
      primaryGeo: consoleGeo,
      secondaryGeo: deskCounterGeo,
      wallCabinetGeo,
      dividerGeo,
      emissiveGeo: screenGeo,
      emissiveColor: isRocket ? 0xef4444 : 0x22d3ee,
      primaryMatOpts: { vertexColors: true },
      dividerMatOpts: { vertexColors: true, roughness: 0.26, metalness: 0.14, transparent: true, opacity: 0.88 },
    };
  }

  if (tileset === 'FOREST') {
    const stumpGeo = sharedDungeonGeo('prop_forest_stump', () => {
      const trunk = new THREE.CylinderGeometry(0.28, 0.38, 0.48, 7);
      const ring = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 7);
      const merged = mergePartGeometries([
        { geo: trunk, pos: [0, 0.24, 0], color: 0x5c3416 },
        { geo: ring, pos: [0, 0.49, 0], color: 0xd9be83 },
      ]);
      trunk.dispose();
      ring.dispose();
      return merged;
    });
    const boulderGeo = sharedDungeonGeo('prop_forest_boulder', () => {
      const r1 = buildFacetedRockGeo(0.28, 0.48, 0.62, 7, 2, 0.16, 0.06, 51);
      const r2 = buildFacetedRockGeo(0.16, 0.28, 0.36, 6, 1, 0.15, 0.04, 73);
      return mergePartGeometries([
        { geo: r1, pos: [-0.04, 0, 0.02], color: 0x57534e, topColor: 0x87827d },
        { geo: r2, pos: [0.22, 0, -0.14], color: 0x44403c, topColor: 0x78716c },
      ]);
    });
    return { primaryGeo: stumpGeo, secondaryGeo: boulderGeo, emissiveGeo: null, emissiveColor: 0, primaryMatOpts: { vertexColors: true } };
  }

  // CAVERN (boulders + stalagmites)
  const boulderGeo = sharedDungeonGeo(`prop_cavern_boulder_${complex}`, () => {
    const r1 = buildFacetedRockGeo(0.30, 0.50, 0.66, 7, 2, 0.16, 0.07, 17);
    const r2 = buildFacetedRockGeo(0.18, 0.32, 0.42, 6, 1, 0.18, 0.05, 41);
    const merged = mergePartGeometries([
      { geo: r1, pos: [-0.06, 0, 0.04], color: style.pal.propA },
      { geo: r2, pos: [0.22, 0, -0.14], color: style.pal.wallCap },
    ]);
    return merged;
  });
  const stalagmiteGeo = sharedDungeonGeo(`prop_cavern_stalagmite_${complex}`, () => {
    const s1 = buildFacetedRockGeo(0.10, 0.42, 1.05, 6, 2, 0.18, 0.06, 29);
    const s2 = buildFacetedRockGeo(0.08, 0.26, 0.65, 5, 1, 0.16, 0.05, 61);
    const merged = mergePartGeometries([
      { geo: s1, pos: [0, 0, 0], color: style.pal.propA },
      { geo: s2, pos: [0.2, 0, 0.15], color: style.pal.propB },
    ]);
    return merged;
  });
  return {
    primaryGeo: boulderGeo,
    secondaryGeo: stalagmiteGeo,
    emissiveGeo: null,
    emissiveColor: 0,
    primaryMatOpts: { vertexColors: true },
  };
}

/**
 * Low-poly "Diary of Dr. Joe" crimson leather journal prop with gold crest & parchment pages.
 */
export function createDiaryOfDrJoeProp({ withPedestal = true } = {}) {
  const grp = new THREE.Group();
  const woodMat = getStdMat(0x5c2d0c, { roughness: 0.78, flatShading: true });
  const leatherMat = getStdMat(0x991b1b, { roughness: 0.65, flatShading: true });
  const pageMat = getStdMat(0xfef3c7, { roughness: 0.82, flatShading: true });
  const goldMat = getStdMat(0xfacc15, { roughness: 0.36, metalness: 0.5, flatShading: true });

  const bookY = withPedestal ? 0.52 : 0.05;
  if (withPedestal) {
    const base = new THREE.Mesh(
      sharedDungeonGeo('diaryPedBase', () => new THREE.BoxGeometry(0.62, 0.09, 0.52)),
      woodMat
    );
    base.position.y = 0.045;
    grp.add(base);

    const post = new THREE.Mesh(
      sharedDungeonGeo('diaryPedPost', () => new THREE.BoxGeometry(0.32, 0.38, 0.28)),
      woodMat
    );
    post.position.y = 0.26;
    grp.add(post);

    const top = new THREE.Mesh(
      sharedDungeonGeo('diaryPedTop', () => new THREE.BoxGeometry(0.58, 0.06, 0.44)),
      woodMat
    );
    top.position.y = 0.47;
    top.rotation.x = 0.22;
    grp.add(top);
  }

  const cover = new THREE.Mesh(
    sharedDungeonGeo('diaryCover', () => new THREE.BoxGeometry(0.46, 0.04, 0.34)),
    leatherMat
  );
  cover.position.set(0, bookY, 0);
  if (withPedestal) cover.rotation.x = 0.22;
  grp.add(cover);

  const pages = new THREE.Mesh(
    sharedDungeonGeo('diaryPages', () => new THREE.BoxGeometry(0.41, 0.05, 0.30)),
    pageMat
  );
  pages.position.set(0, bookY + 0.025, 0);
  if (withPedestal) pages.rotation.x = 0.22;
  grp.add(pages);

  const clasp = new THREE.Mesh(
    sharedDungeonGeo('diaryClasp', () => new THREE.BoxGeometry(0.08, 0.03, 0.06)),
    goldMat
  );
  clasp.position.set(0.16, bookY + 0.045, 0.14);
  grp.add(clasp);

  // Small bookmark ribbon & subtle amber reading glow pip
  const ribbon = new THREE.Mesh(
    sharedDungeonGeo('diaryRibbon', () => new THREE.BoxGeometry(0.035, 0.02, 0.26)),
    getEmissiveMat(0xf59e0b, 0xd97706, 0.45, { roughness: 0.35 })
  );
  ribbon.position.set(-0.04, bookY + 0.052, 0.06);
  if (withPedestal) ribbon.rotation.x = 0.22;
  grp.add(ribbon);

  return grp;
}

export const JOE_GRAVESTONE_EPITAPHS = [
  {
    name: 'Ancient Joe Epitaph',
    dialogue: [
      'Here lies a trainer who forgot to buy Repels in Mt. Moon.',
      '"I only wanted one Zubatjoe... not seventy."',
    ],
  },
  {
    name: 'Haunted Joe Headstone',
    dialogue: [
      'In loving memory of a Magikarpjoe who only ever knew Splash.',
      'May it leap straight to Gyaradosjoe in the sky.',
    ],
  },
  {
    name: 'Weathered Joe Monument',
    dialogue: [
      '"Here rests Old Joe — he challenged Bruno with six Rattatajoes."',
      'Respect the hustle.',
    ],
  },
  {
    name: 'Mossy Joe Tablet',
    dialogue: [
      '"Always save before challenging a Gym Leader. Always."',
      '— Inscribed by a wiser Joe.',
    ],
  },
];
