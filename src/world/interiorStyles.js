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
 * Cached PBR MeshStandardMaterial factory unified with overworld & Blender GLBs.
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
  const polygonOffset = Boolean(opts.polygonOffset);
  const polygonOffsetFactor = opts.polygonOffsetFactor ?? 0;
  const polygonOffsetUnits = opts.polygonOffsetUnits ?? 0;

  const key = [
    color,
    Number(roughness).toFixed(3),
    Number(metal).toFixed(3),
    flatShading ? 1 : 0,
    emissive,
    Number(emissiveIntensity).toFixed(3),
    transparent ? 1 : 0,
    Number(opacity).toFixed(3),
    side,
    map ? map.uuid : 'nomap',
    polygonOffset ? `${polygonOffsetFactor}:${polygonOffsetUnits}` : 'nopoff',
  ].join('|');

  let mat = _stdMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness: metal,
      flatShading,
      emissive,
      emissiveIntensity,
      transparent,
      opacity,
      side,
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
    floorMat: new THREE.MeshStandardMaterial({
      color: floorColor,
      roughness: 0.86,
      metalness: 0.03,
      flatShading: true,
    }),
    wallMat: getStdMat(wallTex ? 0xffffff : wallColor, {
      roughness: opts.wallRoughness ?? 0.82,
      metalness: opts.wallMetalness ?? 0.02,
      flatShading: opts.wallFlatShading ?? (wallTex ? false : true),
      ...(wallTex ? { map: wallTex } : {}),
    }),
    trimMat: getStdMat(trimColor, {
      roughness: opts.trimRoughness ?? 0.74,
      metalness: opts.trimMetalness ?? 0.04,
      flatShading: opts.trimFlatShading ?? true,
    }),
  };
}

/**
 * Rich obsidian-slate paneled wall texture with beveled ashlar blocks & mortar seams.
 */
export function createObsidianSlateWallTexture(
  baseHex = '#263042',
  panelHex = '#313f56',
  altHex = '#2b374c',
  seamHex = '#18202c'
) {
  return getMemoizedProceduralTexture(
    `createObsidianSlateWallTexture:${baseHex}|${panelHex}|${altHex}|${seamHex}`,
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(909);

      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);

      const cols = 8;
      const rows = 2;
      const cw = size / cols;
      const ch = size / rows;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const sx = c * cw + offset + 2;
          const sy = r * ch + 4;
          const sw = cw - 4;
          const sh = ch - 8;
          ctx.fillStyle = (r + c) % 2 === 0 ? panelHex : altHex;
          roundedRectPath(ctx, sx, sy, sw, sh, 3);
          ctx.fill();

          // Subtle top-left bevel highlight & bottom-right shadow seam
          ctx.strokeStyle = 'rgba(186, 204, 230, 0.18)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx + 3, sy + sh - 3);
          ctx.lineTo(sx + 3, sy + 3);
          ctx.lineTo(sx + sw - 3, sy + 3);
          ctx.stroke();

          ctx.strokeStyle = seamHex;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(sx + sw - 2, sy + 4);
          ctx.lineTo(sx + sw - 2, sy + sh - 2);
          ctx.lineTo(sx + 4, sy + sh - 2);
          ctx.stroke();
        }
      }

      for (let i = 0; i < 72; i++) {
        const px = rng() * size;
        const py = rng() * size;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(226, 232, 240, 0.08)' : 'rgba(15, 23, 42, 0.14)';
        drawWrapped(size, (ox, oy) => {
          ctx.fillRect(px + ox, py + oy, 1.8, 1.8);
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

/**
 * Upgraded checkered mineral/ceramic tile floor texture with grout seams & bevels.
 */
export function createCheckeredFloorTexture(colorA, colorB, cells = 8) {
  return getMemoizedProceduralTexture(
    `createCheckeredFloorTexture:${colorA}|${colorB}|${cells}`,
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(303 + cells);
      const step = size / cells;

      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 0, size, size);

      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const sx = x * step;
          const sy = y * step;
          const base = (x + y) % 2 === 0 ? colorA : colorB;
          ctx.fillStyle = base;
          ctx.fillRect(sx + 1, sy + 1, step - 2, step - 2);

          // Crisp top-left bevel highlight & bottom-right shadow
          ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.fillRect(sx + 1, sy + 1, step - 2, 2);
          ctx.fillRect(sx + 1, sy + 1, 2, step - 2);

          ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
          ctx.fillRect(sx + 1, sy + step - 3, step - 2, 2);
          ctx.fillRect(sx + step - 3, sy + 1, 2, step - 2);
        }
      }

      // Subtle mineral flecks
      for (let i = 0; i < 80; i++) {
        const px = rng() * size;
        const py = rng() * size;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.10)';
        drawWrapped(size, (ox, oy) => {
          ctx.fillRect(px + ox, py + oy, 1.8, 1.8);
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

/**
 * Upgraded staggered hardwood plank floor texture with bevels & grain streaks.
 */
export function createWoodFloorTexture(plankA = '#c99660', plankB = '#b8824b', seam = '#8c5d30') {
  return getMemoizedProceduralTexture(
    `createWoodFloorTexture:${plankA}|${plankB}|${seam}`,
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(505);
      const rows = 8;
      const rowH = size / rows;

      for (let r = 0; r < rows; r++) {
        const y0 = r * rowH;
        const offset = (r % 2) * 64 + ((r % 3) * 16);
        for (let seg = -1; seg <= 2; seg++) {
          const x0 = seg * 128 + offset;
          ctx.fillStyle = (r + seg) % 2 === 0 ? plankA : plankB;
          ctx.fillRect(x0, y0, 128, rowH);

          // Top plank highlight bevel
          ctx.fillStyle = 'rgba(255, 248, 230, 0.16)';
          ctx.fillRect(x0 + 2, y0 + 2, 124, 2);

          // Subtle wood grain lines
          ctx.fillStyle = 'rgba(92, 45, 12, 0.10)';
          for (let g = 0; g < 3; g++) {
            const gy = y0 + 7 + g * 8 + (rng() - 0.5) * 2;
            const gx = x0 + 8 + rng() * 32;
            ctx.fillRect(gx, gy, 36 + rng() * 48, 1.3);
          }

          // Vertical butt seam
          ctx.fillStyle = seam;
          ctx.fillRect(x0, y0, 2, rowH);
        }
        // Horizontal plank seam
        ctx.fillStyle = seam;
        ctx.fillRect(0, y0, size, 2);
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

/**
 * Rich woodland emerald floor texture matching overworld meadow/forest turf.
 */
export function createForestFloorTexture() {
  return getMemoizedProceduralTexture(
    'createForestFloorTexture:v2',
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(707);

      ctx.fillStyle = '#1b6e35';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 64; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rx = 14 + rng() * 22;
        const ry = 10 + rng() * 16;
        ctx.fillStyle = rng() > 0.45 ? 'rgba(34, 139, 64, 0.45)' : 'rgba(20, 83, 45, 0.45)';
        drawWrapped(size, (ox, oy) => {
          ctx.beginPath();
          ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Stylized 3-blade woodland tufts
      for (let i = 0; i < 84; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const h = 4 + rng() * 4;
        const light = rng() > 0.4;
        drawWrapped(size, (ox, oy) => {
          const px = x + ox;
          const py = y + oy;
          ctx.strokeStyle = light ? '#4ade80' : '#166534';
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

      // Fallen forest needles / clover flecks
      for (let i = 0; i < 42; i++) {
        const x = rng() * size;
        const y = rng() * size;
        ctx.fillStyle = rng() > 0.5 ? '#22c55e' : '#14532d';
        drawWrapped(size, (ox, oy) => {
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

/**
 * Warm compacted dirt trail texture matching terrainRenderer.js `createDirtTexture`.
 */
export function createPackedDirtTexture() {
  return getMemoizedProceduralTexture(
    'createPackedDirtTexture:v1',
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(202);

      ctx.fillStyle = '#d9be83';
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 56; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const r = 14 + rng() * 26;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(229, 205, 148, 0.45)' : 'rgba(196, 165, 108, 0.36)';
        drawWrapped(size, (ox, oy) => {
          ctx.beginPath();
          ctx.ellipse(x + ox, y + oy, r, r * 0.72, 0.3, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      for (let i = 0; i < 140; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rx = 1.1 + rng() * 2.1;
        const ry = 0.8 + rng() * 1.4;
        const rot = rng() * Math.PI;
        const dark = rng() > 0.4;
        drawWrapped(size, (ox, oy) => {
          ctx.save();
          ctx.translate(x + ox, y + oy);
          ctx.rotate(rot);
          ctx.fillStyle = dark ? '#b7975c' : '#c9ab72';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

const CAVE_FLOOR_PRESETS = {
  stone: {
    base: '#475569',
    chips: ['#525e70', '#3b4758', '#64748b'],
    stroke: 'rgba(15, 23, 42, 0.36)',
    specks: ['#94a3b8', '#334155'],
  },
  dark_stone: {
    base: '#2b323d',
    chips: ['#374151', '#252b35', '#475569'],
    stroke: 'rgba(15, 23, 42, 0.45)',
    specks: ['#64748b', '#1e293b'],
  },
  victory: {
    base: '#57534e',
    chips: ['#67625c', '#4b4743', '#78716c'],
    stroke: 'rgba(28, 25, 23, 0.38)',
    specks: ['#a8a29e', '#292524'],
  },
  earth: {
    base: '#7c4a26',
    chips: ['#8c5630', '#693d1e', '#9a6239'],
    stroke: 'rgba(69, 26, 3, 0.38)',
    specks: ['#b47b4e', '#451a03'],
  },
  ice: {
    base: '#bae6fd',
    chips: ['#e0f2fe', '#93c5fd', '#cfeafe'],
    stroke: 'rgba(56, 189, 248, 0.38)',
    specks: ['#ffffff', '#7dd3fc'],
  },
  crystal: {
    base: '#2e1065',
    chips: ['#3b0764', '#4c1d95', '#25174f'],
    stroke: 'rgba(168, 85, 247, 0.32)',
    specks: ['#c084fc', '#1e1b4b'],
  },
};

/**
 * Faceted mineral & gravel cavern floor texture matching terrainRenderer.js rock paths.
 */
export function createCaveFloorTexture(variant = 'stone') {
  const preset = CAVE_FLOOR_PRESETS[variant] || CAVE_FLOOR_PRESETS.stone;
  return getMemoizedProceduralTexture(
    `createCaveFloorTexture:${variant}`,
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(404 + variant.length * 37);

      ctx.fillStyle = preset.base;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 68; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rx = 10 + rng() * 16;
        const ry = 7 + rng() * 11;
        const rot = rng() * Math.PI;
        const col = preset.chips[Math.floor(rng() * preset.chips.length)];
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
          ctx.strokeStyle = preset.stroke;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        });
      }

      for (let i = 0; i < 110; i++) {
        const x = rng() * size;
        const y = rng() * size;
        ctx.fillStyle = rng() > 0.45 ? preset.specks[0] : preset.specks[1];
        drawWrapped(size, (ox, oy) => {
          ctx.fillRect(x + ox, y + oy, 2.2, 2.2);
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

const INDUSTRIAL_FLOOR_PRESETS = {
  concrete: {
    grout: '#64748b',
    shades: ['#cbd5e1', '#bfc9d6', '#b6c2d1', '#c4cdd9'],
    hi: '#e2e8f0',
    lo: '#94a3b8',
    rivet: '#475569',
  },
  hideout: {
    grout: '#0f172a',
    shades: ['#334155', '#2a3647', '#1e293b', '#2e3a4c'],
    hi: '#475569',
    lo: '#0f172a',
    rivet: '#64748b',
  },
  plant: {
    grout: '#1e293b',
    shades: ['#475569', '#3f4d61', '#384558', '#425066'],
    hi: '#64748b',
    lo: '#1e293b',
    rivet: '#eab308',
  },
};

/**
 * Chamfered concrete & riveted steel deck plate texture for underground / industrial rooms.
 */
export function createIndustrialFloorTexture(variant = 'concrete') {
  const p = INDUSTRIAL_FLOOR_PRESETS[variant] || INDUSTRIAL_FLOOR_PRESETS.concrete;
  return getMemoizedProceduralTexture(
    `createIndustrialFloorTexture:${variant}`,
    () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const rng = makeSeededRng(808 + variant.length * 19);

      ctx.fillStyle = p.grout;
      ctx.fillRect(0, 0, size, size);

      const cells = 4;
      const step = size / cells;
      const gap = 4;

      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          const sx = c * step + gap * 0.5;
          const sy = r * step + gap * 0.5;
          const sw = step - gap;
          const sh = step - gap;
          ctx.fillStyle = p.shades[(r * 3 + c) % p.shades.length];
          roundedRectPath(ctx, sx, sy, sw, sh, 4);
          ctx.fill();

          ctx.strokeStyle = p.hi;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx + 4, sy + sh - 4);
          ctx.lineTo(sx + 4, sy + 4);
          ctx.lineTo(sx + sw - 4, sy + 4);
          ctx.stroke();

          ctx.strokeStyle = p.lo;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx + sw - 3, sy + 5);
          ctx.lineTo(sx + sw - 3, sy + sh - 3);
          ctx.lineTo(sx + 5, sy + sh - 3);
          ctx.stroke();

          // Corner rivets
          ctx.fillStyle = p.rivet;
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

      for (let i = 0; i < 65; i++) {
        const px = rng() * size;
        const py = rng() * size;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
        drawWrapped(size, (ox, oy) => {
          ctx.fillRect(px + ox, py + oy, 2, 2);
        });
      }
      return canvas;
    },
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
  );
}

const CAVE_ROOMS = new Set([
  'mt_moon',
  'digletts_cave',
  'rock_tunnel',
  'seafoam_islands',
  'victory_road',
  'cerulean_cave',
]);

const UNDERGROUND_ROOMS = new Set([
  'underground_5_6',
  'underground_7_8',
  'rocket_hideout',
  'power_plant',
]);

export function inferInteriorTheme(roomId) {
  if (CAVE_ROOMS.has(roomId)) return 'cave';
  if (roomId === 'viridian_forest') return 'forest';
  if (UNDERGROUND_ROOMS.has(roomId)) return 'underground';
  return 'interior';
}

export function getCavePalette(roomId) {
  switch (roomId) {
    case 'digletts_cave':
      return {
        wallBack: 0x451a03,
        curb: 0x291104,
        strata: [0x5c2d0c, 0x78350f, 0x92400e],
        accent: 0xb45309,
        emissive: null,
      };
    case 'seafoam_islands':
      return {
        wallBack: 0x0c4a6e,
        curb: 0x1e293b,
        strata: [0x475569, 0x94a3b8, 0xe0f2fe],
        accent: 0x7dd3fc,
        emissive: 0x0284c7,
      };
    case 'cerulean_cave':
      return {
        wallBack: 0x1e1b4b,
        curb: 0x171236,
        strata: [0x3b0764, 0x6d28d9, 0xa855f7],
        accent: 0xc084fc,
        emissive: 0x7c3aed,
      };
    case 'rock_tunnel':
      return {
        wallBack: 0x1e293b,
        curb: 0x0f172a,
        strata: [0x334155, 0x475569, 0x64748b],
        accent: 0x64748b,
        emissive: null,
      };
    case 'victory_road':
      return {
        wallBack: 0x334155,
        curb: 0x1e293b,
        strata: [0x334155, 0x475569, 0x64748b],
        accent: 0xd97706,
        emissive: null,
      };
    case 'mt_moon':
    default:
      return {
        wallBack: 0x334155,
        curb: 0x1e293b,
        strata: [0x334155, 0x475569, 0x64748b],
        accent: 0x64748b,
        emissive: null,
      };
  }
}

/**
 * Quantized-vertex perturbed cylinder geometry producing seamless faceted low-poly rocks.
 */
export function buildFacetedRockGeo(rTop, rBot, height, radialSegs = 7, heightSegs = 2, jitterRadial = 0.14, jitterY = 0.08, seed = 11) {
  const key = `rock:${rTop}_${rBot}_${height}_${radialSegs}_${heightSegs}_${jitterRadial}_${jitterY}_${seed}`;
  return getCachedGeo(key, () => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, heightSegs);
    geo.translate(0, height * 0.5, 0);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r < 1e-4) continue;

      const qx = Math.round(vx * 100);
      const qy = Math.round(vy * 100);
      const qz = Math.round(vz * 100);
      const hRad = localHash2D(qx + qy * 7, qz - qy * 5, seed);
      const hVer = localHash2D(qz + qy * 3, qx + qy * 11, seed + 17);

      const scaleR = 1 + (hRad - 0.5) * 2 * jitterRadial;
      const dy = vy > 0.05 && vy < height - 0.05 ? (hVer - 0.5) * 2 * jitterY : 0;
      pos.setXYZ(i, vx * scaleR, vy + dy, vz * scaleR);
    }
    pos.needsUpdate = true;

    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    if (nonIdx !== geo) geo.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

function getDodecaRockGeo(radius = 0.62, seed = 23) {
  return getCachedGeo(`dodecaRock:${radius}_${seed}`, () => {
    const geo = new THREE.DodecahedronGeometry(radius, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const qx = Math.round(vx * 100);
      const qy = Math.round(vy * 100);
      const qz = Math.round(vz * 100);
      const h = localHash2D(qx + qy * 5, qz - qy * 9, seed);
      const s = 0.9 + h * 0.22;
      pos.setXYZ(i, vx * s, vy * (0.88 + h * 0.16), vz * s);
    }
    pos.needsUpdate = true;
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    if (nonIdx !== geo) geo.dispose();
    nonIdx.computeVertexNormals();
    return nonIdx;
  });
}

function addWallMesh(grp, geo, mat, x, y, z, { rotY = 0, castShadow = true, receiveShadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rotY) m.rotation.y = rotY;
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  grp.add(m);
  return m;
}

function buildCaveRoomPerimeter(grp, id, halfW, halfD, wallH, wallThick) {
  const pal = getCavePalette(id);
  const backMat = getStdMat(pal.wallBack, { roughness: 0.92, metalness: 0.02, flatShading: true });
  const curbMat = getStdMat(pal.curb, { roughness: 0.94, metalness: 0.02, flatShading: true });
  const strataMats = pal.strata.map((c) => getStdMat(c, { roughness: 0.88, metalness: 0.03, flatShading: true }));
  const crystalMat = pal.emissive
    ? getEmissiveMat(pal.accent, pal.emissive, 0.35, { roughness: 0.25, metalness: 0.12, flatShading: true })
    : null;

  const baseRockGeo = buildFacetedRockGeo(0.68, 0.84, 1.0, 7, 2, 0.14, 0.06, 13);
  const midRockGeo = buildFacetedRockGeo(0.54, 0.72, 1.0, 6, 2, 0.16, 0.08, 29);
  const capRockGeo = buildFacetedRockGeo(0.36, 0.54, 1.0, 6, 1, 0.15, 0.05, 47);

  // Dark rock backing walls so there are zero void gaps behind rock strata
  addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2.2, wallH * 0.88, wallThick), backMat, 0, wallH * 0.44, -halfD - wallThick * 0.65);
  for (const side of [-1, 1]) {
    addWallMesh(grp, getBoxGeo(wallThick, wallH * 0.88, halfD * 2 + wallThick * 0.6), backMat, side * (halfW + wallThick * 0.65), wallH * 0.44, 0);
  }

  // Dark rock boundary curb framing playable cavern floor
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.32, 0.16, 0.22), curbMat, 0, 0.08, -halfD - 0.08, { castShadow: false });
  for (const side of [-1, 1]) {
    addWallMesh(grp, getBoxGeo(0.22, 0.16, halfD * 2 + 0.16), curbMat, side * (halfW + 0.08), 0.08, 0, { castShadow: false });
  }

  const placeRockColumn = (rx, rz, idx) => {
    const hHash = localHash2D(Math.round(rx * 10), Math.round(rz * 10), 91);
    const totalH = wallH * (0.86 + hHash * 0.28);
    const rot = hHash * Math.PI * 2;
    const sx = 0.88 + localHash2D(idx, 1, 31) * 0.28;
    const sz = 0.86 + localHash2D(idx, 2, 53) * 0.26;

    const mBase = new THREE.Mesh(baseRockGeo, strataMats[0]);
    mBase.position.set(rx, 0, rz);
    mBase.rotation.y = rot;
    mBase.scale.set(sx, totalH * 0.48, sz);
    mBase.castShadow = true;
    mBase.receiveShadow = true;
    grp.add(mBase);

    const mMid = new THREE.Mesh(midRockGeo, strataMats[1 % strataMats.length]);
    mMid.position.set(rx, totalH * 0.42, rz);
    mMid.rotation.y = rot + 0.7;
    mMid.scale.set(sx * 0.96, totalH * 0.42, sz * 0.96);
    mMid.castShadow = true;
    mMid.receiveShadow = true;
    grp.add(mMid);

    const capMat = crystalMat && idx % 3 === 1 ? crystalMat : strataMats[2 % strataMats.length];
    const mCap = new THREE.Mesh(capRockGeo, capMat);
    mCap.position.set(rx, totalH * 0.76, rz);
    mCap.rotation.y = rot + 1.4;
    mCap.scale.set(sx * 0.92, totalH * 0.34, sz * 0.92);
    mCap.castShadow = true;
    grp.add(mCap);
  };

  // North rock strata wall
  const nCols = Math.max(6, Math.ceil((halfW * 2) / 1.25));
  for (let i = 0; i <= nCols; i++) {
    const rx = -halfW - 0.1 + (i / nCols) * (halfW * 2 + 0.2);
    const rz = -halfD - 0.26 - (i % 2) * 0.08;
    placeRockColumn(rx, rz, i);
  }

  // West & East rock strata walls
  const sCols = Math.max(6, Math.ceil((halfD * 2) / 1.28));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= sCols; i++) {
      const rz = -halfD + 0.2 + (i / sCols) * (halfD * 2 - 0.3);
      const rx = side * (halfW + 0.26 + (i % 2) * 0.08);
      placeRockColumn(rx, rz, i + (side > 0 ? 100 : 200));
    }
  }
}

function buildForestRoomPerimeter(grp, halfW, halfD, northOpenRanges = []) {
  const bankMat = getStdMat(0x5c3a1e, { roughness: 0.92, metalness: 0.02, flatShading: true });
  const mossTrimMat = getStdMat(0x14532d, { roughness: 0.88, metalness: 0.02, flatShading: true });
  const foliageA = getStdMat(0x166534, { roughness: 0.84, metalness: 0.02, flatShading: true });
  const foliageB = getStdMat(0x15803d, { roughness: 0.82, metalness: 0.02, flatShading: true });
  const shrubGeo = getDodecaRockGeo(0.82, 37);

  const isInOpenRange = (x) =>
    northOpenRanges.some(([minX, maxX]) => x >= minX && x <= maxX);

  // Mossy earth perimeter berm along North (split around north exit gate), West, East
  for (const side of [-1, 1]) {
    addWallMesh(grp, getBoxGeo(0.6, 0.45, halfD * 2 + 0.6), bankMat, side * (halfW + 0.3), 0.225, 0);
    addWallMesh(grp, getBoxGeo(0.74, 0.2, halfD * 2 + 0.64), mossTrimMat, side * (halfW + 0.3), 0.48, 0);
  }
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.8, 0.45, 0.6), bankMat, 0, 0.225, -halfD - 0.3);
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.88, 0.2, 0.72), mossTrimMat, 0, 0.48, -halfD - 0.3);

  // Faceted woodland hedge backdrop mounds along North, West, East
  const nCount = Math.ceil((halfW * 2) / 1.15);
  for (let i = 0; i <= nCount; i++) {
    const fx = -halfW + (i / nCount) * (halfW * 2);
    if (isInOpenRange(fx)) continue;
    const h = localHash2D(i, 1, 61);
    const m = new THREE.Mesh(shrubGeo, i % 2 === 0 ? foliageA : foliageB);
    m.position.set(fx, 1.05 + h * 0.3, -halfD - 0.32);
    m.rotation.set(0, h * Math.PI, 0);
    m.scale.set(1.05, 1.15 + h * 0.35, 0.95);
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
  }
  const sCount = Math.ceil((halfD * 2) / 1.2);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= sCount; i++) {
      const fz = -halfD + (i / sCount) * (halfD * 2);
      const h = localHash2D(i, side + 5, 79);
      const m = new THREE.Mesh(shrubGeo, i % 2 === 0 ? foliageA : foliageB);
      m.position.set(side * (halfW + 0.32), 1.05 + h * 0.3, fz);
      m.rotation.set(0, h * Math.PI, 0);
      m.scale.set(0.95, 1.15 + h * 0.35, 1.05);
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    }
  }
}

function buildUndergroundRoomPerimeter(grp, id, halfW, halfD, wallH, wallThick, wallMat, trimMat) {
  const steelDark = getStdMat(0x1e293b, { roughness: 0.52, metalness: 0.42, flatShading: true });
  const steelMid = getStdMat(0x475569, { roughness: 0.48, metalness: 0.38, flatShading: true });
  const hazardColor = id === 'rocket_hideout' ? 0xef4444 : id === 'power_plant' ? 0xfacc15 : 0x94a3b8;
  const stripeMat = getStdMat(hazardColor, { roughness: 0.62, metalness: 0.14, flatShading: true });
  const lightHousingMat = getStdMat(0x0f172a, { roughness: 0.45, metalness: 0.45, flatShading: true });
  const lightTubeMat = getEmissiveMat(0xfef9c3, 0xfef08a, 0.58, { roughness: 0.2, metalness: 0.15 });

  // Industrial concrete walls (North, West, East)
  addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2, wallH, wallThick), wallMat, 0, wallH * 0.5, -halfD - wallThick * 0.5);
  addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2, 0.24, wallThick + 0.08), steelDark, 0, 0.12, -halfD - wallThick * 0.5);
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.04, 0.1, 0.04), stripeMat, 0, 0.96, -halfD + 0.015, { castShadow: false });
  addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2 + 0.08, 0.18, wallThick + 0.1), trimMat, 0, wallH - 0.09, -halfD - wallThick * 0.5 + 0.02);

  for (const side of [-1, 1]) {
    addWallMesh(grp, getBoxGeo(wallThick, wallH, halfD * 2), wallMat, side * (halfW + wallThick * 0.5), wallH * 0.5, 0);
    addWallMesh(grp, getBoxGeo(wallThick + 0.08, 0.24, halfD * 2), steelDark, side * (halfW + wallThick * 0.5), 0.12, 0);
    addWallMesh(grp, getBoxGeo(0.04, 0.1, halfD * 2), stripeMat, side * (halfW - 0.015), 0.96, 0, { castShadow: false });
    addWallMesh(grp, getBoxGeo(wallThick + 0.1, 0.18, halfD * 2 + 0.04), trimMat, side * (halfW + wallThick * 0.5 - 0.02), wallH - 0.09, 0);

    // End-cap steel beam at South cutaway ends
    addWallMesh(grp, getBoxGeo(wallThick + 0.06, wallH + 0.06, 0.14), steelDark, side * (halfW + wallThick * 0.5), wallH * 0.5, halfD + 0.02);
  }

  // Stepped steel pilasters + wall-mounted light fixtures along North wall (avoiding center portal on narrow tunnels)
  const nPilasterCount = Math.max(2, Math.floor((halfW * 2) / 2.6));
  for (let i = 0; i <= nPilasterCount; i++) {
    const px = -halfW + (i / nPilasterCount) * (halfW * 2);
    if (id === 'underground_5_6' && Math.abs(px) < 1.1) continue;
    addWallMesh(grp, getBoxGeo(0.24, wallH, 0.18), steelMid, px, wallH * 0.5, -halfD + 0.04);
    addWallMesh(grp, getBoxGeo(0.32, 0.26, 0.24), steelDark, px, 0.13, -halfD + 0.05);
    addWallMesh(grp, getBoxGeo(0.32, 0.16, 0.24), steelDark, px, wallH - 0.08, -halfD + 0.05);
  }

  // Wall-mounted light housings on North wall (excluding center stairwell zone)
  const lightXs = halfW >= 5.5 ? [-halfW * 0.55, 0, halfW * 0.55] : [-halfW * 0.55, halfW * 0.55];
  for (const lx of lightXs) {
    if (id === 'underground_5_6' && Math.abs(lx) < 1.1) continue;
    addWallMesh(grp, getBoxGeo(1.05, 0.24, 0.1), lightHousingMat, lx, 2.18, -halfD + 0.04, { castShadow: false });
    addWallMesh(grp, getBoxGeo(0.88, 0.12, 0.06), lightTubeMat, lx, 2.18, -halfD + 0.08, { castShadow: false });
  }

  // Stepped steel pilasters along West & East walls (avoiding underground_7_8 portal at z=0)
  const sPilasterCount = Math.max(2, Math.floor((halfD * 2) / 2.8));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= sPilasterCount; i++) {
      const pz = -halfD + (i / sPilasterCount) * (halfD * 2);
      if (id === 'underground_7_8' && Math.abs(pz) < 1.1) continue;
      addWallMesh(grp, getBoxGeo(0.18, wallH, 0.24), steelMid, side * (halfW - 0.04), wallH * 0.5, pz);
      addWallMesh(grp, getBoxGeo(0.24, 0.26, 0.32), steelDark, side * (halfW - 0.05), 0.13, pz);
      addWallMesh(grp, getBoxGeo(0.24, 0.16, 0.32), steelDark, side * (halfW - 0.05), wallH - 0.08, pz);
    }
  }
}

function buildInteriorArchitecturalPerimeter(
  grp,
  halfW,
  halfD,
  wallH,
  wallThick,
  wallColor,
  wallMat,
  trimMat,
  {
    northExitX = null,
    skipNorthWindows = false,
    northBreachX = null,
    wainscotFillColor = null,
    bevelCapColor = null,
  } = {}
) {
  const wainscotMat =
    wainscotFillColor !== null
      ? getStdMat(wainscotFillColor, { roughness: 0.68, metalness: 0.14, flatShading: true })
      : null;
  const bevelSoffitMat =
    bevelCapColor !== null
      ? getStdMat(bevelCapColor, { roughness: 0.54, metalness: 0.24, flatShading: true })
      : null;
  const breachRanges = [];
  if (typeof northBreachX === 'number') {
    breachRanges.push([northBreachX - 0.85, northBreachX + 0.85]);
  }
  const exitXs = Array.isArray(northExitX)
    ? northExitX
    : typeof northExitX === 'number'
    ? [northExitX]
    : [];
  if (typeof northBreachX === 'number' && !exitXs.includes(northBreachX)) {
    exitXs.push(northBreachX);
  }

  // North wall (split cleanly around any breach cutout or north doorway exit)
  const sortedExits = [...new Set(exitXs)].sort((a, b) => a - b);
  if (breachRanges.length > 0) {
    const [bx0, bx1] = breachRanges[0];
    const leftMin = -halfW - wallThick;
    const rightMax = halfW + wallThick;
    const lw = Math.max(0.2, bx0 - leftMin);
    const rw = Math.max(0.2, rightMax - bx1);
    const wallZ = -halfD - wallThick * 0.5;
    addWallMesh(grp, getBoxGeo(lw, wallH, wallThick), wallMat, leftMin + lw * 0.5, wallH * 0.5, wallZ);
    addWallMesh(grp, getBoxGeo(rw, wallH, wallThick), wallMat, bx1 + rw * 0.5, wallH * 0.5, wallZ);
    // Header lintel above breach
    const gapW = bx1 - bx0;
    addWallMesh(grp, getBoxGeo(gapW, 0.65, wallThick), wallMat, (bx0 + bx1) * 0.5, wallH - 0.325, wallZ);

    // Split baseboard & chair-rail around breach
    addWallMesh(grp, getBoxGeo(lw, 0.18, wallThick + 0.06), trimMat, leftMin + lw * 0.5, 0.09, wallZ);
    addWallMesh(grp, getBoxGeo(rw, 0.18, wallThick + 0.06), trimMat, bx1 + rw * 0.5, 0.09, wallZ);
    addWallMesh(grp, getBoxGeo(Math.max(0.1, bx0 - (-halfW)), 0.07, 0.045), trimMat, (-halfW + bx0) * 0.5, 0.92, -halfD + 0.015);
    addWallMesh(grp, getBoxGeo(Math.max(0.1, halfW - bx1), 0.07, 0.045), trimMat, (bx1 + halfW) * 0.5, 0.92, -halfD + 0.015);
  } else if (sortedExits.length > 0) {
    const wallZ = -halfD - wallThick * 0.5;
    addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2, wallH, wallThick), wallMat, 0, wallH * 0.5, wallZ);
    // Split interior baseboard & chair-rail cleanly around north doorway frames
    let cursor = -halfW;
    for (const ex of sortedExits) {
      const gx0 = Math.max(-halfW, ex - 0.78);
      const gx1 = Math.min(halfW, ex + 0.78);
      const segW = gx0 - cursor;
      if (segW > 0.1) {
        const cx = (cursor + gx0) * 0.5;
        if (wainscotMat) {
          addWallMesh(grp, getBoxGeo(segW, 0.72, 0.02), wainscotMat, cx, 0.54, -halfD + 0.006, { castShadow: false });
        }
        addWallMesh(grp, getBoxGeo(segW, 0.18, 0.06), trimMat, cx, 0.09, -halfD + 0.02);
        addWallMesh(grp, getBoxGeo(segW, 0.07, 0.045), trimMat, cx, 0.92, -halfD + 0.015);
      }
      cursor = Math.max(cursor, gx1);
    }
    const tailW = halfW - cursor;
    if (tailW > 0.1) {
      const cx = (cursor + halfW) * 0.5;
      if (wainscotMat) {
        addWallMesh(grp, getBoxGeo(tailW, 0.72, 0.02), wainscotMat, cx, 0.54, -halfD + 0.006, { castShadow: false });
      }
      addWallMesh(grp, getBoxGeo(tailW, 0.18, 0.06), trimMat, cx, 0.09, -halfD + 0.02);
      addWallMesh(grp, getBoxGeo(tailW, 0.07, 0.045), trimMat, cx, 0.92, -halfD + 0.015);
    }
  } else {
    addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2, wallH, wallThick), wallMat, 0, wallH * 0.5, -halfD - wallThick * 0.5);
    if (wainscotMat) {
      addWallMesh(grp, getBoxGeo(halfW * 2, 0.72, 0.02), wainscotMat, 0, 0.54, -halfD + 0.006, { castShadow: false });
    }
    addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2, 0.18, wallThick + 0.06), trimMat, 0, 0.09, -halfD - wallThick * 0.5);
    addWallMesh(grp, getBoxGeo(halfW * 2 + 0.04, 0.07, 0.045), trimMat, 0, 0.92, -halfD + 0.015);
  }

  addWallMesh(
    grp,
    getBoxGeo(halfW * 2 + wallThick * 2 + 0.04, 0.12, wallThick + 0.08),
    bevelSoffitMat || trimMat,
    0,
    wallH - 0.06,
    -halfD - wallThick * 0.5 + 0.02
  );
  addWallMesh(grp, getBoxGeo(halfW * 2 + wallThick * 2 + 0.08, 0.06, wallThick + 0.12), trimMat, 0, wallH + 0.03, -halfD - wallThick * 0.5 + 0.02);

  // Wainscot vertical stiles along North wall (skipping doorway/breach)
  const nStileCount = Math.max(3, Math.floor(halfW));
  for (let i = 0; i <= nStileCount; i++) {
    const sx = -halfW + (i / nStileCount) * (halfW * 2);
    if (exitXs.some((ex) => Math.abs(sx - ex) < 0.9)) continue;
    addWallMesh(grp, getBoxGeo(0.08, 0.72, 0.02), trimMat, sx, 0.53, -halfD + 0.008, { castShadow: false });
  }

  // West & East walls
  for (const side of [-1, 1]) {
    addWallMesh(grp, getBoxGeo(wallThick, wallH, halfD * 2), wallMat, side * (halfW + wallThick * 0.5), wallH * 0.5, 0);
    if (wainscotMat) {
      addWallMesh(grp, getBoxGeo(0.02, 0.72, halfD * 2), wainscotMat, side * (halfW - 0.006), 0.54, 0, { castShadow: false });
    }
    addWallMesh(grp, getBoxGeo(wallThick + 0.06, 0.18, halfD * 2), trimMat, side * (halfW + wallThick * 0.5), 0.09, 0);
    addWallMesh(grp, getBoxGeo(0.045, 0.07, halfD * 2), trimMat, side * (halfW - 0.015), 0.92, 0);
    addWallMesh(
      grp,
      getBoxGeo(wallThick + 0.08, 0.12, halfD * 2 + 0.04),
      bevelSoffitMat || trimMat,
      side * (halfW + wallThick * 0.5 - 0.02),
      wallH - 0.06,
      0
    );
    addWallMesh(grp, getBoxGeo(wallThick + 0.12, 0.06, halfD * 2 + 0.08), trimMat, side * (halfW + wallThick * 0.5 - 0.02), wallH + 0.03, 0);

    const sStileCount = Math.max(3, Math.floor(halfD));
    for (let i = 0; i <= sStileCount; i++) {
      const sz = -halfD + (i / sStileCount) * (halfD * 2);
      addWallMesh(grp, getBoxGeo(0.02, 0.72, 0.08), trimMat, side * (halfW - 0.008), 0.53, sz, { castShadow: false });
    }

    const pilasterX = side * (halfW - 0.02);
    const pilasterZ = -halfD + 0.02;
    addWallMesh(grp, getBoxGeo(0.24, wallH, 0.24), trimMat, pilasterX, wallH * 0.5, pilasterZ);
    addWallMesh(grp, getBoxGeo(0.3, 0.22, 0.3), trimMat, pilasterX, 0.11, pilasterZ, { castShadow: false });
    addWallMesh(grp, getBoxGeo(0.3, 0.14, 0.3), trimMat, pilasterX, wallH - 0.07, pilasterZ, { castShadow: false });

    addWallMesh(grp, getBoxGeo(wallThick + 0.04, wallH + 0.06, 0.1), trimMat, side * (halfW + wallThick * 0.5), wallH * 0.5, halfD + 0.02, { castShadow: false });
  }

  // Mullioned North windows (automatically omitted/shifted if overlapping northExitX)
  if (!skipNorthWindows) {
    const wCol = new THREE.Color(wallColor || 0xf1f5f9);
    const isDarkRoom = wCol.r * 0.299 + wCol.g * 0.587 + wCol.b * 0.114 < 0.42;
    const glassMat = getGlassMat(
      isDarkRoom ? 0x6366f1 : 0xbae6fd,
      isDarkRoom ? 0x4338ca : 0x38bdf8,
      isDarkRoom ? 0.34 : 0.24
    );
    for (const side of [-1, 1]) {
      let wx = side * (halfW * 0.5);
      const overlapsExit = exitXs.some((ex) => Math.abs(wx - ex) < 1.35);
      if (overlapsExit) {
        const shifted = side * Math.min(halfW - 1.0, Math.abs(wx) + 1.25);
        if (exitXs.some((ex) => Math.abs(shifted - ex) < 1.35) || Math.abs(shifted) > halfW - 0.85) {
          continue;
        }
        wx = shifted;
      }
      const wy = 2.0;
      const wz = -halfD + 0.015;
      addWallMesh(grp, getBoxGeo(1.36, 0.74, 0.04), trimMat, wx, wy, wz, { castShadow: false });
      addWallMesh(grp, getBoxGeo(1.18, 0.56, 0.025), glassMat, wx, wy, wz + 0.012, { castShadow: false });
      addWallMesh(grp, getBoxGeo(0.04, 0.58, 0.035), trimMat, wx, wy, wz + 0.018, { castShadow: false });
      addWallMesh(grp, getBoxGeo(1.2, 0.04, 0.035), trimMat, wx, wy, wz + 0.018, { castShadow: false });
      addWallMesh(grp, getBoxGeo(1.44, 0.06, 0.08), trimMat, wx, wy - 0.38, wz + 0.02, { castShadow: false });
    }
  }
}

/**
 * Builds an axis-aligned box geometry with top-face UVs aligned to continuous room floor coordinates.
 */
export function createWorldUvBoxGeo(w, h, d, cx, cz, halfW, halfD, repX, repZ) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const spanW = Math.max(1e-4, halfW * 2);
  const spanD = Math.max(1e-4, halfD * 2);
  for (let i = 0; i < pos.count; i++) {
    if (nrm.getY(i) > 0.5) {
      const wx = cx + pos.getX(i);
      const wz = cz + pos.getZ(i);
      const u = ((wx + halfW) / spanW) * repX;
      const v = (1 - (wz + halfD) / spanD) * repZ;
      uv.setXY(i, u, v);
    } else {
      uv.setXY(i, uv.getX(i) * repX * (w / spanW), uv.getY(i) * repZ * (d / spanD));
    }
  }
  return geo;
}

function addSlabWithCutout(grp, bx0, bx1, bz0, bz1, h, yCenter, mat, cutout, uvSpec = null, receiveShadow = false) {
  const cx0 = Math.max(bx0, Math.min(bx1, cutout.x0));
  const cx1 = Math.max(cx0, Math.min(bx1, cutout.x1));
  const cz0 = Math.max(bz0, Math.min(bz1, cutout.z0));
  const cz1 = Math.max(cz0, Math.min(bz1, cutout.z1));

  // Partition into up to 4 non-overlapping slabs around [cx0, cx1] x [cz0, cz1]:
  // West full-depth, East full-depth, North middle-span, South middle-span
  const rects = [
    [bx0, cx0, bz0, bz1],
    [cx1, bx1, bz0, bz1],
    [cx0, cx1, bz0, cz0],
    [cx0, cx1, cz1, bz1],
  ];

  for (const [rx0, rx1, rz0, rz1] of rects) {
    const rw = rx1 - rx0;
    const rd = rz1 - rz0;
    if (rw <= 1e-4 || rd <= 1e-4) continue;
    const rcx = (rx0 + rx1) * 0.5;
    const rcz = (rz0 + rz1) * 0.5;
    const geo = uvSpec
      ? createWorldUvBoxGeo(rw, h, rd, rcx, rcz, uvSpec.halfW, uvSpec.halfD, uvSpec.repX, uvSpec.repZ)
      : getBoxGeo(rw, h, rd);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(rcx, yCenter, rcz);
    mesh.receiveShadow = receiveShadow;
    grp.add(mesh);
  }
}

/**
 * Builds the theme-appropriate perimeter walls, trim, floor, and plinth for a room shell.
 */
export function buildThemeRoomShell(
  grp,
  {
    id,
    halfW,
    halfD,
    floorGeo,
    floorMat,
    wallColor,
    wallMat,
    trimMat,
    northExitX = null,
    skipNorthWindows = false,
    northBreachX = null,
    northOpenRanges = [],
    floorCutout = null,
    floorUvSpec = null,
    wainscotFillColor = null,
    bevelCapColor = null,
  }
) {
  const theme = inferInteriorTheme(id);
  const wallH = 2.8;
  const wallThick = 0.28;

  // Dark void plinth beneath room
  const plinthMat = getStdMat(0x0f172a, 0.95, 0.02);
  if (floorCutout) {
    addSlabWithCutout(
      grp,
      -(halfW + 0.4),
      halfW + 0.4,
      -(halfD + 0.4),
      halfD + 0.4,
      0.4,
      -0.22,
      plinthMat,
      floorCutout
    );
  } else {
    const basePlinth = new THREE.Mesh(
      getBoxGeo(halfW * 2 + 0.8, 0.4, halfD * 2 + 0.8),
      plinthMat
    );
    basePlinth.position.y = -0.22;
    grp.add(basePlinth);
  }

  // Playable Floor
  if (floorCutout) {
    addSlabWithCutout(grp, -halfW, halfW, -halfD, halfD, 0.08, -0.04, floorMat, floorCutout, floorUvSpec, true);
  } else {
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    grp.add(floor);
  }

  if (theme === 'cave') {
    buildCaveRoomPerimeter(grp, id, halfW, halfD, wallH, wallThick);
  } else if (theme === 'forest') {
    buildForestRoomPerimeter(grp, halfW, halfD, northOpenRanges);
  } else if (theme === 'underground') {
    buildUndergroundRoomPerimeter(grp, id, halfW, halfD, wallH, wallThick, wallMat, trimMat);
  } else {
    buildInteriorArchitecturalPerimeter(grp, halfW, halfD, wallH, wallThick, wallColor, wallMat, trimMat, {
      northExitX,
      skipNorthWindows,
      northBreachX,
      wainscotFillColor,
      bevelCapColor,
    });
  }

  // Clean beveled south lip framing the camera-facing floor edge
  const lipColor =
    theme === 'cave'
      ? getCavePalette(id).curb
      : theme === 'forest'
      ? 0x3f2e18
      : theme === 'underground'
      ? 0x1e293b
      : null;
  const southUpperMat = lipColor ? getStdMat(lipColor, 0.88, 0.03) : trimMat;
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.22, 0.06, 0.1), southUpperMat, 0, -0.01, halfD + 0.04, {
    castShadow: false,
  });
  addWallMesh(grp, getBoxGeo(halfW * 2 + 0.36, 0.06, 0.12), getStdMat(0x334155, 0.78, 0.04), 0, -0.045, halfD + 0.12, {
    castShadow: false,
  });

  return theme;
}

/**
 * Lays the unmistakable warm packed-dirt S-curve trail in Viridian Forest connecting:
 * South exit (-4.5, 8.4) -> East (5.2, 6.4) -> Middle West (-5.0, 2.0) -> North-East (5.0, -2.0) -> North exit (-4.5, -7.8)
 */
export function createForestTrail(room, addDecor) {
  const dirtTex = createPackedDirtTexture();
  const dirtMat = getStdMat(0xffffff, {
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
    map: dirtTex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rimMat = getStdMat(0x8c6d3b, {
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: 0,
  });

  const pathW = 1.75;
  const rimExtra = 0.28;

  // Segments along the S-curve waypoints (every turn connects cleanly at shared corner pads)
  const points = [
    [-4.5, 8.4],
    [-4.5, 6.4],
    [5.2, 6.4],
    [5.2, 2.0],
    [-5.0, 2.0],
    [-5.0, -2.0],
    [5.0, -2.0],
    [5.0, -6.1],
    [-4.5, -6.1],
    [-4.5, -7.8],
  ];

  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[i + 1];
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const dx = Math.abs(x1 - x0);
    const dz = Math.abs(z1 - z0);
    const segW = dx > dz ? dx + pathW : pathW;
    const segD = dz > dx ? dz + pathW : pathW;

    addDecor(
      room,
      getBoxGeo(segW + rimExtra, 0.006, segD + rimExtra),
      rimMat,
      cx,
      0.003,
      cz,
      { castShadow: false }
    );
    addDecor(
      room,
      getBoxGeo(segW, 0.01, segD),
      dirtMat,
      cx,
      0.006,
      cz,
      { castShadow: false }
    );
  }
}

/**
 * Faceted low-poly forest conifer or oak matching overworld trees.
 */
export function buildFacetedForestTree(room, x, z, { scale = 1, collide = true, radius = 0.62 } = {}, addDecor) {
  const trunkMat = getStdMat(0x5c2d0c, { roughness: 0.88, metalness: 0.02, flatShading: true });
  const lowMat = getStdMat(0x14532d, { roughness: 0.82, metalness: 0.02, flatShading: true });
  const midMat = getStdMat(0x166534, { roughness: 0.80, metalness: 0.02, flatShading: true });
  const topMat = getStdMat(0x15803d, { roughness: 0.78, metalness: 0.02, flatShading: true });
  const h = localHash2D(Math.round(x * 10), Math.round(z * 10), 43);
  const rotY = h * Math.PI * 2;
  const isOak = Math.floor(h * 10) % 3 === 0;

  addDecor(room, getCylGeo(0.18 * scale, 0.27 * scale, 0.88 * scale, 6), trunkMat, x, 0.44 * scale, z, { rotY });
  if (isOak) {
    addDecor(room, getDodecaRockGeo(0.72 * scale, 19), lowMat, x, 1.18 * scale, z, { rotY });
    addDecor(room, getDodecaRockGeo(0.56 * scale, 29), midMat, x - 0.16 * scale, 1.56 * scale, z + 0.1 * scale, { rotY: rotY + 0.8 });
    addDecor(room, getDodecaRockGeo(0.46 * scale, 41), topMat, x + 0.12 * scale, 1.78 * scale, z - 0.08 * scale, { rotY: rotY + 1.6 });
  } else {
    addDecor(room, getCylGeo(0.36 * scale, 0.80 * scale, 0.96 * scale, 7), lowMat, x, 1.06 * scale, z, { rotY });
    addDecor(room, getCylGeo(0.22 * scale, 0.62 * scale, 0.86 * scale, 7), midMat, x, 1.62 * scale, z, { rotY: rotY + 0.4 });
    addDecor(room, getCylGeo(0.03 * scale, 0.42 * scale, 0.72 * scale, 7), topMat, x, 2.16 * scale, z, { rotY: rotY + 0.8 });
  }

  if (collide) {
    room.circles.push({ x, z, radius });
  }
}

/**
 * Deep emerald turf patch with dark foliage rim & faceted multi-blade grass clusters.
 */
export function buildFacetedTallGrassPatch(room, x, z, w, d, addDecor) {
  addDecor(
    room,
    getBoxGeo(w + 0.18, 0.016, d + 0.18),
    getStdMat(0x0f3f21, { roughness: 0.9, metalness: 0.02, flatShading: true }),
    x,
    0.009,
    z,
    { castShadow: false }
  );
  addDecor(
    room,
    getBoxGeo(w, 0.026, d),
    getStdMat(0x14532d, { roughness: 0.86, metalness: 0.02, flatShading: true }),
    x,
    0.015,
    z,
    { castShadow: false }
  );

  const bladeGeo = getCachedGeo('tallGrassBlade', () => {
    const g = new THREE.ConeGeometry(0.09, 0.42, 4);
    g.translate(0, 0.21, 0);
    return g;
  });
  const bladeMatA = getStdMat(0x16a34a, { roughness: 0.76, metalness: 0.02, flatShading: true });
  const bladeMatB = getStdMat(0x22c55e, { roughness: 0.74, metalness: 0.02, flatShading: true });
  const bladeMatC = getStdMat(0x4ade80, { roughness: 0.72, metalness: 0.02, flatShading: true });

  const cols = Math.max(2, Math.floor(w / 0.58));
  const rows = Math.max(2, Math.floor(d / 0.58));
  for (let r = 0; r < rows; r++) {
    const gz = z - (d - 0.42) * 0.5 + (rows === 1 ? 0.5 : r / (rows - 1)) * Math.max(0.2, d - 0.42);
    for (let c = 0; c < cols; c++) {
      const gx = x - (w - 0.42) * 0.5 + (cols === 1 ? 0.5 : c / (cols - 1)) * Math.max(0.2, w - 0.42);
      const h = localHash2D(r * 7 + c, c * 5 - r, 83);
      const mats = [bladeMatA, bladeMatB, bladeMatC];
      // 3-blade splayed faceted grass tuft
      for (let b = 0; b < 3; b++) {
        const ang = h * Math.PI * 2 + (b * Math.PI * 2) / 3;
        addDecor(
          room,
          bladeGeo,
          mats[(r + c + b) % mats.length],
          gx + Math.cos(ang) * 0.07,
          0.022,
          gz + Math.sin(ang) * 0.07,
          {
            rotX: Math.sin(ang) * 0.24,
            rotY: ang,
            rotZ: -Math.cos(ang) * 0.24,
            castShadow: false,
          }
        );
      }
    }
  }
}

/**
 * Faceted low-poly Strength boulder group (matching overworld boulder style).
 */
export function buildFacetedStrengthBoulder(grp, rockColor = 0x78716c, rimColor = 0x57534e) {
  const rockMat = getStdMat(rockColor, { roughness: 0.88, metalness: 0.03, flatShading: true });
  const rimMat = getStdMat(rimColor, { roughness: 0.9, metalness: 0.03, flatShading: true });

  const mainRock = new THREE.Mesh(getDodecaRockGeo(0.62, 17), rockMat);
  mainRock.position.y = 0.52;
  mainRock.scale.set(1.04, 0.9, 1.04);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  grp.add(mainRock);

  const crag = new THREE.Mesh(getDodecaRockGeo(0.32, 41), rimMat);
  crag.position.set(0.18, 0.8, -0.1);
  crag.rotation.set(0.4, 0.7, 0.2);
  crag.castShadow = true;
  grp.add(crag);
}

/**
 * Rustic wooden forest gate archway framing Viridian Forest North & South exits.
 */
export function buildForestGateArchway(container, x, z, facing = 'north', addMesh) {
  const postMat = getStdMat(0x5c2d0c, { roughness: 0.86, metalness: 0.03, flatShading: true });
  const beamMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });
  const mossMat = getStdMat(0x166534, { roughness: 0.82, metalness: 0.02, flatShading: true });
  const signMat = getStdMat(0xfef3c7, { roughness: 0.76, metalness: 0.02, flatShading: true });

  const archZ = facing === 'north' ? z - 0.56 : z + 0.56;
  const dirSign = facing === 'north' ? 1 : -1;

  // Twin rough-hewn timber posts flanking the trail
  for (const side of [-1, 1]) {
    addMesh(getCylGeo(0.13, 0.16, 2.25, 6), postMat, x + side * 0.94, 1.125, archZ);
    addMesh(getCylGeo(0.18, 0.18, 0.14, 6), beamMat, x + side * 0.94, 0.07, archZ);
    // Angled knee braces
    addMesh(getBoxGeo(0.1, 0.48, 0.1), beamMat, x + side * 0.74, 1.92, archZ, {
      rotZ: side * 0.72,
    });
  }

  // Heavy top timber lintel + pitched roof cap + leafy moss tuft
  addMesh(getBoxGeo(2.34, 0.22, 0.24), beamMat, x, 2.22, archZ);
  addMesh(getBoxGeo(2.5, 0.12, 0.34), postMat, x, 2.38, archZ);
  addMesh(getBoxGeo(0.75, 0.12, 0.22), mossMat, x - 0.55, 2.46, archZ, { castShadow: false });
  addMesh(getBoxGeo(0.55, 0.14, 0.22), mossMat, x + 0.52, 2.46, archZ, { castShadow: false });

  // Trail sign plaque mounted on lintel facing room interior
  addMesh(getBoxGeo(0.92, 0.24, 0.05), signMat, x, 2.22, archZ + dirSign * 0.13, { castShadow: false });
}

/**
 * Smashed Team Rocket wall breach for Cerulean Burgled House North exit.
 */
export function buildSmashedWallBreach(container, x, wallZ, addMesh) {
  const voidMat = getStdMat(0x0f172a, { roughness: 0.95, metalness: 0.02, flatShading: true });
  const outerSkyMat = getEmissiveMat(0x1e293b, 0x0f172a, 0.35, { roughness: 0.85, flatShading: true });
  const plasterMat = getStdMat(0xe2e8f0, { roughness: 0.86, metalness: 0.02, flatShading: true });
  const timberMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });

  // Dark outdoor breach portal recessed in wall opening
  addMesh(getBoxGeo(1.72, 2.18, 0.08), voidMat, x, 1.09, wallZ - 0.14, { castShadow: false });
  addMesh(getBoxGeo(1.5, 1.98, 0.04), outerSkyMat, x, 1.05, wallZ - 0.08, { castShadow: false });

  // Jagged broken timber & plaster edges framing left/right/top of the smash
  const shards = [
    [-0.86, 0.45, 0.18, 0.52, 0.24, 0.15, plasterMat],
    [-0.90, 1.08, 0.22, 0.58, 0.26, -0.22, timberMat],
    [-0.82, 1.65, 0.20, 0.56, 0.22, 0.28, plasterMat],
    [0.86, 0.48, 0.20, 0.54, 0.24, -0.18, timberMat],
    [0.90, 1.12, 0.22, 0.56, 0.26, 0.24, plasterMat],
    [0.80, 1.72, 0.18, 0.52, 0.22, -0.32, timberMat],
    [-0.36, 2.12, 0.52, 0.22, 0.24, 0.18, plasterMat],
    [0.34, 2.14, 0.54, 0.24, 0.24, -0.22, timberMat],
  ];
  for (const [sx, sy, sw, sh, sd, rz, mat] of shards) {
    addMesh(getBoxGeo(sw, sh, sd), mat, x + sx, sy, wallZ - 0.04, { rotZ: rz });
  }

  // Fallen plaster/timber debris flanking the breach threshold
  addMesh(getBoxGeo(0.24, 0.08, 0.22), plasterMat, x - 0.96, 0.04, wallZ + 0.16, { rotY: 0.4 });
  addMesh(getBoxGeo(0.32, 0.06, 0.12), timberMat, x + 0.98, 0.03, wallZ + 0.18, { rotY: -0.5 });
}
