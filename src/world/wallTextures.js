import * as THREE from 'three';

/**
 * Procedural wall textures + room theme configs for architectural interiors / dungeons.
 *
 * - Flat-shaded low-poly matte look: no photoreal noise, no emissive glow.
 * - Textures are very light, low-contrast luminance patterns (#e8e8e8..#ffffff) so that
 *   material.color tints them naturally. Memoized per styleKey.
 * - Safe in Node / SSR: when `document` is missing, textures are null and materials
 *   are still created (untextured), so dry-runs never crash.
 *
 * Cavern sculpted cliffs and Forest trees are NOT handled here (getWallThemeConfig
 * returns `textureStyle: null` + `skip: true` for those tilesets).
 */

export const WALL_TEXTURE_STYLES = Object.freeze([
  'plaster',
  'wood_beadboard',
  'stone_courses',
  'brick_tunnel',
  'steel_panels',
  'tile_grid',
  'shoji_lattice',
  'deco_flutes',
]);

export const WALL_PROFILES = Object.freeze([
  'house', 'lab', 'museum', 'center', 'mart', 'gym', 'dojo', 'league', 'ship', 'corner',
  'diner', 'hotel', 'silph', 'hideout', 'power_plant', 'tower', 'mansion', 'underground',
  'gate', 'cable',
]);

/* ------------------------------------------------------------------ */
/* Procedural textures                                                 */
/* ------------------------------------------------------------------ */

const _texCache = new Map();
const _matCache = new Map();

function rngFor(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gray(v) {
  const c = Math.max(0, Math.min(255, Math.round(v)));
  const h = c.toString(16).padStart(2, '0');
  return `#${h}${h}${h}`;
}

function canvasOrNull(size) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    return { canvas, ctx };
  } catch (_e) {
    return null;
  }
}

// Running-bond blocks: every row offset by half a block on alternate rows (seamless wrap).
function drawRunningBond(ctx, S, rows, cols, { base, mortar, varLo, varHi, seed, mortarW }) {
  const rng = rngFor(seed);
  ctx.fillStyle = gray(mortar);
  ctx.fillRect(0, 0, S, S);
  const rh = S / rows;
  const cw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? cw * 0.5 : 0;
    for (let c = -1; c < cols; c++) {
      const v = base + varLo + rng() * (varHi - varLo);
      ctx.fillStyle = gray(v);
      const x = c * cw + off + mortarW * 0.5;
      const y = r * rh + mortarW * 0.5;
      const w = cw - mortarW;
      const h = rh - mortarW;
      ctx.fillRect(x, y, w, h);
      if (x + w > S) ctx.fillRect(x - S, y, w, h);
    }
  }
}

const PATTERN_BUILDERS = {
  plaster(ctx, S) {
    ctx.fillStyle = gray(250);
    ctx.fillRect(0, 0, S, S);
    const rng = rngFor(1103);
    // Large faint stucco panels (flat, no noise).
    const n = 4;
    const step = S / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = gray(244 + rng() * 8);
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
    // Soft block-course joints.
    ctx.fillStyle = gray(228);
    for (let r = 0; r < n; r++) ctx.fillRect(0, r * step, S, 2);
    for (let r = 0; r < n; r++) {
      const off = r % 2 ? step * 0.5 : 0;
      for (let c = 0; c < n; c++) ctx.fillRect(c * step + off, r * step, 1.5, step);
    }
  },

  wood_beadboard(ctx, S) {
    const planks = 8;
    const pw = S / planks;
    const rng = rngFor(2207);
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = gray(238 + rng() * 14);
      ctx.fillRect(i * pw, 0, pw, S);
      // faint grain line
      ctx.fillStyle = gray(232);
      ctx.fillRect(i * pw + pw * 0.5, 0, 1, S);
      // seam groove (dark + highlight edge)
      ctx.fillStyle = gray(206);
      ctx.fillRect(i * pw, 0, 2.5, S);
      ctx.fillStyle = gray(255);
      ctx.fillRect(i * pw + 2.5, 0, 1, S);
    }
  },

  stone_courses(ctx, S) {
    drawRunningBond(ctx, S, 4, 2, { base: 244, mortar: 208, varLo: -8, varHi: 8, seed: 3301, mortarW: 4 });
  },

  brick_tunnel(ctx, S) {
    drawRunningBond(ctx, S, 8, 4, { base: 240, mortar: 214, varLo: -10, varHi: 10, seed: 4409, mortarW: 3 });
  },

  steel_panels(ctx, S) {
    ctx.fillStyle = gray(246);
    ctx.fillRect(0, 0, S, S);
    const n = 2;
    const step = S / n;
    const rng = rngFor(5501);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = gray(240 + rng() * 10);
        ctx.fillRect(c * step + 3, r * step + 3, step - 6, step - 6);
      }
    }
    // Panel seams
    ctx.fillStyle = gray(200);
    for (let i = 0; i < n; i++) {
      ctx.fillRect(0, i * step - 1.5, S, 3);
      ctx.fillRect(i * step - 1.5, 0, 3, S);
      ctx.fillRect(0, S - 1.5, S, 1.5);
    }
    // Faint rivet pips near panel corners
    const pip = 3;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x0 = c * step;
        const y0 = r * step;
        const pts = [[10, 10], [step - 10, 10], [10, step - 10], [step - 10, step - 10]];
        for (const [px, py] of pts) {
          ctx.fillStyle = gray(222);
          ctx.beginPath();
          ctx.arc(x0 + px, y0 + py, pip, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = gray(255);
          ctx.beginPath();
          ctx.arc(x0 + px - 0.8, y0 + py - 0.8, pip * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  },

  tile_grid(ctx, S) {
    const n = 4;
    const step = S / n;
    ctx.fillStyle = gray(214);
    ctx.fillRect(0, 0, S, S);
    const rng = rngFor(6607);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = gray(246 + rng() * 9);
        ctx.fillRect(c * step + 1.5, r * step + 1.5, step - 3, step - 3);
        // subtle top-left bevel highlight
        ctx.fillStyle = gray(255);
        ctx.fillRect(c * step + 1.5, r * step + 1.5, step - 3, 1.5);
      }
    }
  },

  shoji_lattice(ctx, S) {
    // Muted paper panels
    ctx.fillStyle = gray(250);
    ctx.fillRect(0, 0, S, S);
    const cols = 2;
    const rows = 2;
    const cw = S / cols;
    const rh = S / rows;
    const rng = rngFor(7703);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = gray(246 + rng() * 6);
        ctx.fillRect(c * cw, r * rh, cw, rh);
        // inner mullions (thin)
        ctx.fillStyle = gray(222);
        ctx.fillRect(c * cw + cw / 2 - 1, r * rh, 2, rh);
        ctx.fillRect(c * cw, r * rh + rh / 2 - 1, cw, 2);
      }
    }
    // Wood lattice frame (darker, still low contrast)
    ctx.fillStyle = gray(196);
    for (let c = 0; c < cols; c++) ctx.fillRect(c * cw - 2.5, 0, 5, S);
    for (let r = 0; r < rows; r++) ctx.fillRect(0, r * rh - 2.5, S, 5);
    ctx.fillRect(S - 2.5, 0, 2.5, S);
    ctx.fillRect(0, S - 2.5, S, 2.5);
  },

  deco_flutes(ctx, S) {
    const flutes = 8;
    const fw = S / flutes;
    for (let i = 0; i < flutes; i++) {
      // each flute: shadow edge -> face -> highlight edge (flat steps, no gradient noise)
      ctx.fillStyle = gray(232);
      ctx.fillRect(i * fw, 0, fw * 0.28, S);
      ctx.fillStyle = gray(248);
      ctx.fillRect(i * fw + fw * 0.28, 0, fw * 0.44, S);
      ctx.fillStyle = gray(255);
      ctx.fillRect(i * fw + fw * 0.72, 0, fw * 0.28, S);
    }
    ctx.fillStyle = gray(214);
    for (let i = 0; i < flutes; i++) ctx.fillRect(i * fw, 0, 1.5, S);
  },
};

const TEXTURE_SIZE = { steel_panels: 256, shoji_lattice: 256, stone_courses: 256 };

/** Memoized per styleKey. Returns null in Node / SSR. */
export function getWallTexture(styleKey) {
  const key = PATTERN_BUILDERS[styleKey] ? styleKey : 'plaster';
  if (_texCache.has(key)) return _texCache.get(key);
  const S = TEXTURE_SIZE[key] || 128;
  const cv = canvasOrNull(S);
  let tex = null;
  if (cv) {
    PATTERN_BUILDERS[key](cv.ctx, S);
    tex = new THREE.CanvasTexture(cv.canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.name = `wall_${key}`;
    tex.needsUpdate = true;
  }
  _texCache.set(key, tex);
  return tex;
}

/**
 * Cached matte flat-shaded MeshLambertMaterial with the procedural pattern.
 * opts: { repeat: number | [x, y] (default 1), side } (legacy bump/roughness/metalness ignored)
 */
export function getWallSurfaceMaterial(styleKey, baseColorHex = 0xffffff, opts = {}) {
  const style = PATTERN_BUILDERS[styleKey] ? styleKey : 'plaster';
  const rep = Array.isArray(opts.repeat) ? opts.repeat : [opts.repeat ?? 1, opts.repeat ?? 1];
  const side = opts.side ?? THREE.FrontSide;
  const key = `${style}|${baseColorHex}|${rep[0]}x${rep[1]}|${side}`;
  let mat = _matCache.get(key);
  if (mat) return mat;

  let tex = getWallTexture(style);
  if (tex && (rep[0] !== 1 || rep[1] !== 1)) {
    tex = tex.clone(); // shares canvas image, own repeat
    tex.repeat.set(rep[0], rep[1]);
    tex.needsUpdate = true;
  }
  mat = new THREE.MeshLambertMaterial({
    color: baseColorHex,
    map: tex || null,
    flatShading: true,
    side,
  });
  mat.name = `wall_${style}`;
  _matCache.set(key, mat);
  return mat;
}

/* ------------------------------------------------------------------ */
/* Theme config                                                        */
/* ------------------------------------------------------------------ */

function theme(textureStyle, c) {
  return Object.freeze({
    textureStyle,
    wallColor: c[0],
    wallDeepColor: c[1],
    trimColor: c[2],
    baseboardColor: c[3],
    wainscotColor: c[4],
    corniceColor: c[5],
    accentColor: c[6],
    bannerColor: c[7],
    secondaryColor: c[8],
  });
}

// [wall, wallDeep, trim, baseboard, wainscot, cornice, accent, banner, secondary]
const PROFILE_THEMES = {
  house:       theme('wood_beadboard', [0xf8f1e2, 0x3b2f26, 0xb08d6c, 0x6d4c33, 0xb08d6c, 0x5c402b, 0x2563eb, 0xb91c1c, 0xd97706]),
  lab:         theme('tile_grid',      [0xeaf0f4, 0x334155, 0xcbd5e1, 0x64748b, 0xa5b4c4, 0x475569, 0x0ea5e9, 0x0369a1, 0x22c55e]),
  museum:      theme('stone_courses',  [0xe2d9c6, 0x3f3a30, 0xcfc3a8, 0x8a7a5c, 0xb9aa8a, 0x6b5d44, 0x92400e, 0x7f1d1d, 0xb45309]),
  center:      theme('plaster',        [0xfdf2f4, 0x47232c, 0xf4b6c2, 0xcf2e4e, 0xf4728c, 0xb91c3c, 0xe11d48, 0xe11d48, 0x38bdf8]),
  mart:        theme('tile_grid',      [0xe6eef8, 0x1e3a5f, 0xbfd3ea, 0x2563eb, 0x7ea8dd, 0x1d4ed8, 0x3b82f6, 0x2563eb, 0xf97316]),
  gym:         theme('tile_grid',      [0xd9dde3, 0x2f3540, 0xb6bcc6, 0x4b5563, 0x8f98a6, 0x374151, 0xf59e0b, 0x475569, 0x94a3b8]),
  dojo:        theme('shoji_lattice',  [0xf3e9d2, 0x3a2a1c, 0xc8a46a, 0x7c4a21, 0xb98a55, 0x5a3515, 0xb91c1c, 0x7f1d1d, 0xd4a373]),
  league:      theme('deco_flutes',    [0xdfdbea, 0x2b2745, 0xc7b87a, 0x4c4575, 0x8d84b8, 0x3d3763, 0xd4a017, 0x6d28d9, 0xe5e7eb]),
  ship:        theme('wood_beadboard', [0xe7dcc8, 0x2f3a4a, 0xb89a68, 0x7a4f27, 0xa87a4a, 0x5e3a1c, 0x0e7490, 0x1e3a8a, 0xb91c1c]),
  corner:      theme('deco_flutes',    [0xf3e3ee, 0x3b1f3a, 0xe0b4d1, 0x9d174d, 0xd07aa8, 0x7e1d4f, 0xeab308, 0xbe185d, 0x38bdf8]),
  diner:       theme('tile_grid',      [0xf6ecdc, 0x4a2b22, 0xe9c9a0, 0xb91c1c, 0xe8b88a, 0x8b3a2a, 0xdc2626, 0xb91c1c, 0x0f766e]),
  hotel:       theme('deco_flutes',    [0xf0e6d2, 0x3a2a24, 0xd9b979, 0x8b5a2b, 0xc89b6e, 0x6b4423, 0xb45309, 0x9f1239, 0xd4a017]),
  silph:       theme('steel_panels',   [0xdfe6ee, 0x2e3a4d, 0xb8c4d3, 0x4f6178, 0x8fa0b6, 0x3c4a60, 0x2563eb, 0x1e40af, 0x94a3b8]),
  hideout:     theme('steel_panels',   [0x6b6f7a, 0x2b2d36, 0x8a8f9c, 0x3f424d, 0x555966, 0x383b45, 0xb91c1c, 0x7f1d1d, 0x9ca3af]),
  power_plant: theme('steel_panels',   [0x4b5b73, 0x2c3645, 0x64748b, 0x1e293b, 0x3b4a61, 0x334155, 0xeab308, 0xca8a04, 0xb45309]),
  tower:       theme('stone_courses',  [0x8d86a6, 0x2a2540, 0xa59fbd, 0x3f3a5c, 0x6f6890, 0x4a4468, 0xc4b5fd, 0x5b21b6, 0xe5e7eb]),
  mansion:     theme('brick_tunnel',   [0xb5967c, 0x3a2a22, 0xc9ac92, 0x5a3e2d, 0x946f55, 0x6b4a36, 0xd97706, 0x7c2d12, 0x94a3b8]),
  underground: theme('brick_tunnel',   [0x9a9aa4, 0x2c2e38, 0xb4b4be, 0x4b4d5a, 0x70727f, 0x3d3f4c, 0xf59e0b, 0x475569, 0x64748b]),
  gate:        theme('plaster',        [0xe9e4d6, 0x3a3a38, 0xcdc6b2, 0x6b6558, 0xb0a890, 0x55503f, 0x0ea5e9, 0x1d4ed8, 0xd97706]),
  cable:       theme('tile_grid',      [0xe0ecee, 0x20384a, 0xb5cfd6, 0x0e7490, 0x7fb4c1, 0x155e75, 0x06b6d4, 0x0e7490, 0xf97316]),
};

// Per-gym overrides: banner + accent are type-themed; wall tints are subtle.
const GYM_THEMES = {
  pewter_gym:    { textureStyle: 'stone_courses', wallColor: 0xd6d1c8, wallDeepColor: 0x35302a, trimColor: 0xb3aca0, baseboardColor: 0x57534e, wainscotColor: 0x8c8479, corniceColor: 0x44403c, accentColor: 0xa8a29e, bannerColor: 0x64748b, secondaryColor: 0x92400e },
  cerulean_gym:  { textureStyle: 'tile_grid',     wallColor: 0xd8eef5, wallDeepColor: 0x143a52, trimColor: 0xa9d6e6, baseboardColor: 0x0e7490, wainscotColor: 0x67b7d4, corniceColor: 0x155e75, accentColor: 0x38bdf8, bannerColor: 0x0891b2, secondaryColor: 0xf9a8d4 },
  vermilion_gym: { textureStyle: 'steel_panels', wallColor: 0xe6e0cc, wallDeepColor: 0x3a3320, trimColor: 0xc9bf9a, baseboardColor: 0x57503a, wainscotColor: 0xb09a52, corniceColor: 0x4a432c, accentColor: 0xeab308, bannerColor: 0xb45309, secondaryColor: 0x475569 },
  celadon_gym:   { textureStyle: 'plaster',      wallColor: 0xe0ead6, wallDeepColor: 0x2c3b2a, trimColor: 0xb7ceaa, baseboardColor: 0x4d6a45, wainscotColor: 0x8aab7c, corniceColor: 0x3d5638, accentColor: 0x86a873, bannerColor: 0x6b8f5e, secondaryColor: 0xf9a8d4 },
  fuchsia_gym:   { textureStyle: 'shoji_lattice',wallColor: 0xeadcea, wallDeepColor: 0x35203a, trimColor: 0xcaa6cb, baseboardColor: 0x6b2d6b, wainscotColor: 0xa874a8, corniceColor: 0x562355, accentColor: 0xc77dba, bannerColor: 0x7e3a78, secondaryColor: 0xa3e635 },
  saffron_gym:   { textureStyle: 'tile_grid',    wallColor: 0xe4dcf2, wallDeepColor: 0x2a2048, trimColor: 0xc3b4e2, baseboardColor: 0x5b3fa0, wainscotColor: 0x9a86d0, corniceColor: 0x44307a, accentColor: 0xa78bfa, bannerColor: 0x6d28d9, secondaryColor: 0xfbbf24 },
  cinnabar_gym:  { textureStyle: 'brick_tunnel', wallColor: 0xe8d3cc, wallDeepColor: 0x3a1c1c, trimColor: 0xcfa49a, baseboardColor: 0x7f1d1d, wainscotColor: 0xb4695f, corniceColor: 0x5f1717, accentColor: 0xdc2626, bannerColor: 0x9f1239, secondaryColor: 0xf97316 },
  viridian_gym:  { textureStyle: 'deco_flutes',  wallColor: 0xd8e6dc, wallDeepColor: 0x14302a, trimColor: 0xa9c8b4, baseboardColor: 0x065f46, wainscotColor: 0x4f9a7c, corniceColor: 0x064e3b, accentColor: 0xd4a017, bannerColor: 0x047857, secondaryColor: 0x78716c },
};

// Anchored: FOREST_GATE (Viridian Forest gatehouses) is an architectural interior, not forest trees.
const SKIP_TILESETS = /^(CAVE|CAVERN|FOREST|OVERWORLD|PLATEAU)$/;

const ROOM_RULES = [
  [/^(pewter|cerulean|vermilion|celadon|fuchsia|saffron|cinnabar|viridian)_gym$/, 'gym'],
  [/dojo/, 'dojo'],
  [/^(indigo_|lances_room|brunos_room|agathas_room|lorelei|champions_room|hall_of_fame)/, 'league'],
  [/power_plant/, 'power_plant'],
  [/pokemon_tower/, 'tower'],
  [/rocket_hideout/, 'hideout'],
  [/^pokemon_mansion|^mansion_/, 'mansion'],
  [/^silph_co/, 'silph'],
  [/^ss_anne/, 'ship'],
  [/underground/, 'underground'],
  [/(^|_)gate(_|$)|^route\d+_gate/, 'gate'],
  [/cable_club|trade_center|colosseum/, 'cable'],
  [/joe_corner|prize/, 'corner'],
  [/diner|restaurant|cafe/, 'diner'],
  [/hotel|celadon_dept_roof/, 'hotel'],
  [/museum/, 'museum'],
  [/(^|_)lab(_|$)|cinnabar_lab/, 'lab'],
  [/joe_center|pokecenter/, 'center'],
  [/joe_mart|celadon_dept|(^|_)mart/, 'mart'],
];

const COMPLEX_MAP = {
  silph_co: 'silph', rocket_hideout: 'hideout', power_plant: 'power_plant',
  pokemon_tower: 'tower', pokemon_mansion: 'mansion', celadon_mansion: 'house',
  celadon_dept: 'mart', cinnabar_lab: 'lab', pewter_museum: 'museum',
  indigo_league: 'league', fighting_dojo: 'dojo', ss_anne: 'ship',
  joe_corner: 'corner', joe_corner_prize_room: 'corner', joe_center: 'center',
  joe_mart: 'mart', prof_lab: 'lab', reds_house: 'house', rival_house: 'house',
  bike_shop: 'mart', vermilion_fan_club: 'house',
};

const TILESET_MAP = {
  HOUSE: 'house', REDS_HOUSE_1: 'house', REDS_HOUSE_2: 'house', INTERIOR: 'house',
  POKECENTER: 'center', MART: 'mart', LOBBY: 'hotel', GYM: 'gym', DOJO: 'dojo',
  FACILITY: 'silph', CEMETERY: 'tower', MUSEUM: 'museum', MANSION: 'mansion',
  LAB: 'lab', CLUB: 'corner', SHIP: 'ship', SHIP_PORT: 'ship', GATE: 'gate',
  UNDERGROUND: 'underground', TUNNEL: 'underground', CABLE_CLUB: 'cable',
  HIDEOUT: 'hideout', POWER_PLANT: 'power_plant', TOWER: 'tower', LEAGUE: 'league',
  DINER: 'diner', HOTEL: 'hotel',
};

/** Resolve the fixture profile for a room: roomId rules > complex > tileset > 'house'. */
export function resolveWallProfile(roomId, tileset, complex) {
  const id = String(roomId || '').toLowerCase();
  const cx = String(complex || '').toLowerCase();
  const ts = String(tileset || '').toUpperCase();
  if (WALL_PROFILES.includes(id)) return id;
  for (const [re, profile] of ROOM_RULES) if (re.test(id)) return profile;
  if (cx && COMPLEX_MAP[cx]) return COMPLEX_MAP[cx];
  if (cx) for (const [re, profile] of ROOM_RULES) if (re.test(cx)) return profile;
  if (ts && TILESET_MAP[ts]) return TILESET_MAP[ts];
  return 'house';
}

/**
 * Full theme config for a room.
 * -> { textureStyle, profile, wallColor, wallDeepColor, trimColor, baseboardColor,
 *      wainscotColor, corniceColor, accentColor, bannerColor, secondaryColor }
 * Cavern / Forest tilesets get `textureStyle: null, skip: true` (left untouched).
 */
export function getWallThemeConfig(roomId, tileset, complex) {
  const ts = String(tileset || '').toUpperCase();
  const id = String(roomId || '').toLowerCase();
  const profile = resolveWallProfile(id, ts, complex);
  const base = PROFILE_THEMES[profile];
  const gym = profile === 'gym' ? GYM_THEMES[id] || GYM_THEMES[String(complex || '').toLowerCase()] : null;
  const out = { profile, ...base, ...(gym || {}) };
  if (SKIP_TILESETS.test(ts) && !WALL_PROFILES.includes(id)) {
    out.textureStyle = null;
    out.skip = true;
  }
  return out;
}

/** Convenience: material for a room's theme wall (null for skipped tilesets). */
export function getWallMaterialForRoom(roomId, tileset, complex, opts = {}) {
  const cfg = getWallThemeConfig(roomId, tileset, complex);
  if (!cfg.textureStyle) return null;
  return getWallSurfaceMaterial(cfg.textureStyle, cfg.wallColor, opts);
}
