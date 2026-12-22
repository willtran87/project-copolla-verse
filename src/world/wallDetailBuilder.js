/**
 * wallDetailBuilder.js
 * --------------------
 * Architectural wall-detail decorator shared by dungeonBuilder / pokeredInteriorBuilder /
 * pokeredParityBuilder.
 *
 *   decorateArchitecturalWalls(grp, { roomId, spec, tiles, tileSize, halfW, halfD, theme,
 *                                     warps, bgEvents, tileIds, wallHeight, topY })
 *
 * 100% batched: every layer is one THREE.InstancedMesh (≈6–9 meshes per room, no per-tile
 * Mesh).  Fixture geometries are merged parts with baked absolute vertex colours and are cached
 * module-wide per (kind, palette) so reloading a room never re-allocates them.
 * Materials are flat-shaded matte PBR with zero emissive.
 *
 * Conventions (match dungeonBuilder.js): tile centre = ((tx+.5)*S-halfW, (ty+.5)*S-halfD),
 * the camera-facing ("south") wall face is the +Z side of the tile and is visible when the tile
 * at (tx, ty+1) is not WALL/VOID.  Wall boxes are S*1.002 wide so the face plane sits at
 * wz + S*0.501; baseboard/wainscot/cornice are already flush-or-proud by 0.015–0.03m.
 */
import * as THREE from 'three';

const DEFAULT_S = 1.25;
const FACE_K = 0.501; // face plane = wz + S * FACE_K
const PIL_W = 0.18; // pilaster footprint width
const PIL_D = 0.075; // pilaster capital/plinth protrusion (shaft = 0.06)

/* ------------------------------------------------------------------ colours */
const _colCache = new Map();
function C(hex) {
  let c = _colCache.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    _colCache.set(hex, c);
  }
  return c;
}
function toColor(v, fb) {
  const c = new THREE.Color();
  try {
    if (v === undefined || v === null) c.set(fb);
    else c.set(v);
  } catch (_) {
    c.set(fb);
  }
  return c;
}
const sh = (c, f) => c.clone().multiplyScalar(f);
const lf = (c, t) => c.clone().lerp(C(0xffffff), t);
const mix = (a, b, t) => a.clone().lerp(b, t);

const K = {
  SKY: 0x8cc4e6,
  SKY_HI: 0xb9e0f2,
  FROST: 0xdcebf2,
  OCEAN: 0x2f7fb0,
  SILPH_GLASS: 0x3d78b6,
  BRASS: 0xb08d3c,
  GOLD: 0xb99a45,
  CREAM: 0xe9dfc3,
  PAPER: 0xe7dcc0,
  CRIMSON: 0x982a38,
  INDIGO: 0x2f3a78,
  COPPER: 0xa8693a,
  STEEL: 0x8b96a1,
  STEEL_DK: 0x4d5762,
  ALU: 0xc2cad0,
  HAZ_Y: 0xd5b02a,
  HAZ_K: 0x25262a,
  RED: 0xc13a3a,
  WHITE: 0xf0eee6,
  WOOD: 0x5b3e27,
  WOOD_DK: 0x3a281a,
  BOARD: 0x24402f,
  AMBER: 0xd29438,
  WARM: 0xe5b560,
  BRICK: 0x8a4a3a,
  BLACK: 0x1d1d22,
  GREEN_SIGN: 0x2d6a46,
  GRASS: 0x6c9a5c,
};

function makePalette(theme) {
  const t = theme || {};
  const wall = toColor(t.wallColor, 0xb9b2a4);
  const deep = toColor(t.wallDeepColor, sh(wall, 0.62).getHex());
  const trim = toColor(t.trimColor, 0xd8cfb8);
  const base = toColor(t.baseboardColor, sh(trim, 0.7).getHex());
  const wains = toColor(t.wainscotColor, sh(wall, 0.85).getHex());
  const cornice = toColor(t.corniceColor, lf(trim, 0.08).getHex());
  const accent = toColor(t.accentColor, 0xb65a44);
  const banner = toColor(t.bannerColor, accent.getHex());
  const second = toColor(t.secondaryColor, 0x4a6a98);
  const dark = sh(trim, 0.32);
  const sig = [wall, deep, trim, base, wains, cornice, accent, banner, second].map((c) => c.getHexString()).join('');
  return { wall, deep, trim, base, wains, cornice, accent, banner, second, dark, sig };
}

/* ------------------------------------------------------- merged part builder */
function makeBuilder() {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);

  function push(geo, x, y, z, color, rx = 0, ry = 0, rz = 0) {
    const g = geo;
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    m.compose(v.set(x, y, z), q, one);
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const baseVertex = pos.length / 3;
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const vCount = p.length / 3;
    for (let i = 0; i < p.length; i++) {
      pos.push(p[i]);
      nor.push(n[i]);
    }
    for (let i = 0; i < vCount; i++) col.push(color.r, color.g, color.b);
    if (g.index) {
      const ix = g.index.array;
      for (let i = 0; i < ix.length; i++) idx.push(baseVertex + ix[i]);
    } else {
      for (let i = 0; i < vCount; i++) idx.push(baseVertex + i);
    }
    g.dispose();
  }

  const api = {
    /** axis-aligned box centred (cx,cy), size w×h, spanning z0..z1 (z=0 is the wall face). rz = roll. */
    box(cx, cy, w, h, z0, z1, color, rz = 0) {
      push(new THREE.BoxGeometry(w, h, Math.max(0.002, z1 - z0)), cx, cy, (z0 + z1) / 2, color, 0, 0, rz);
    },
    /** cylinder / cone / octagon with axis along Z (wall normal). */
    cylZ(cx, cy, r, z0, z1, seg, color, thetaStart = Math.PI / seg) {
      push(
        new THREE.CylinderGeometry(r, r, Math.max(0.002, z1 - z0), seg, 1, false, thetaStart),
        cx,
        cy,
        (z0 + z1) / 2,
        color,
        Math.PI / 2
      );
    },
    /** horizontal pipe along X from x0..x1. */
    cylX(x0, x1, cy, z, r, seg, color) {
      push(new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg), (x0 + x1) / 2, cy, z, color, 0, 0, Math.PI / 2);
    },
    /** vertical cylinder / cone (rt may be 0) from y0..y1. */
    cylY(cx, z, rt, rb, y0, y1, seg, color) {
      push(new THREE.CylinderGeometry(rt, rb, Math.max(0.002, y1 - y0), seg), cx, (y0 + y1) / 2, z, color);
    },
    /** extruded THREE.Shape in the XY plane, spanning z0..z1. */
    shape(shp, cx, cy, z0, z1, color) {
      const g = new THREE.ExtrudeGeometry(shp, {
        depth: Math.max(0.002, z1 - z0),
        bevelEnabled: false,
        curveSegments: 6,
      });
      push(g, cx, cy, z0, color);
    },
    frame(cx, cy, W, H, t, z0, z1, color) {
      api.box(cx, cy + H / 2 - t / 2, W, t, z0, z1, color);
      api.box(cx, cy - H / 2 + t / 2, W, t, z0, z1, color);
      api.box(cx - W / 2 + t / 2, cy, t, H - 2 * t, z0, z1, color);
      api.box(cx + W / 2 - t / 2, cy, t, H - 2 * t, z0, z1, color);
    },
    finish() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      g.userData.sharedWallDetail = true;
      return g;
    },
  };
  return api;
}

function traceArch(t, w, h) {
  const r = w / 2;
  t.moveTo(-r, 0);
  t.lineTo(r, 0);
  t.lineTo(r, h - r);
  t.absarc(0, h - r, r, 0, Math.PI, false);
  t.lineTo(-r, 0);
  return t;
}
function traceGothic(t, w, h) {
  const r = w / 2;
  t.moveTo(-r, 0);
  t.lineTo(r, 0);
  t.lineTo(r, h * 0.55);
  t.quadraticCurveTo(r, h * 0.86, 0, h);
  t.quadraticCurveTo(-r, h * 0.86, -r, h * 0.55);
  t.lineTo(-r, 0);
  return t;
}
function archFrameShape(trace, w, h, t) {
  const s = trace(new THREE.Shape(), w, h);
  // inner hole floats 0.6t above the base so it never touches the outer outline
  const inner = trace(new THREE.Path(), w - 2 * t, h - 1.6 * t);
  const pts = inner.getPoints(8).map((p) => new THREE.Vector2(p.x, p.y + 0.6 * t));
  s.holes.push(new THREE.Path(pts));
  return s;
}
function bevelPoly(w, h, c) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + c, -y);
  s.lineTo(x - c, -y);
  s.lineTo(x, -y + c);
  s.lineTo(x, y - c);
  s.lineTo(x - c, y);
  s.lineTo(-x + c, y);
  s.lineTo(-x, y - c);
  s.lineTo(-x, -y + c);
  s.closePath();
  return s;
}
function triShape(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/* ------------------------------------------------------------ structure parts */
function buildPilaster(P, style) {
  const b = makeBuilder();
  const top = style.top;
  const w = style.w;
  const d = style.d; // shaft depth
  const shaftW = w * 0.78;
  const flutes = style.flutes;
  const plinthC = style.plinth;
  const shaftC = style.shaft;
  const capC = style.cap;
  // plinth
  b.box(0, 0.13, w * 1.1, 0.26, -0.012, PIL_D * 0.98, plinthC);
  b.box(0, 0.285, w * 1.0, 0.04, -0.012, PIL_D * 0.88, sh(plinthC, 1.08));
  // shaft: recessed core + chamfer-stepped ridges (fluting)
  const y0 = 0.305;
  const y1 = top - 0.1;
  b.box(0, (y0 + y1) / 2, shaftW, y1 - y0, -0.012, d * 0.6, sh(shaftC, 0.86));
  const pitch = shaftW / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = -shaftW / 2 + (i + 0.5) * pitch;
    b.box(x, (y0 + y1) / 2, pitch * 0.56, y1 - y0, 0, d, shaftC);
    b.box(x, (y0 + y1) / 2, pitch * 0.3, y1 - y0, 0, d * 1.0 + 0.004, lf(shaftC, 0.07));
  }
  if (style.bands) {
    for (const yb of style.bands) b.box(0, yb, w * 0.98, 0.04, -0.012, d + 0.012, style.bandC || capC);
  }
  // capital
  b.box(0, top - 0.07, w * 1.04, 0.06, -0.012, PIL_D * 0.95, capC);
  b.box(0, top - 0.02, w * 1.2, 0.04, -0.012, PIL_D * 1.04, sh(capC, 1.06));
  if (style.volutes) {
    b.box(-w * 0.5, top - 0.085, 0.045, 0.045, 0, PIL_D, sh(capC, 0.9), Math.PI / 4);
    b.box(w * 0.5, top - 0.085, 0.045, 0.045, 0, PIL_D, sh(capC, 0.9), Math.PI / 4);
  }
  return b.finish();
}

function buildPanelFrame(P, yBot, yTop, withBand) {
  const b = makeBuilder();
  const w = 0.86;
  const h = yTop - yBot;
  const cy = (yBot + yTop) / 2;
  const field = sh(P.wall, 0.9);
  const mold = lf(P.trim, 0.04);
  b.box(0, cy, w - 0.1, h - 0.1, -0.012, 0.007, field); // recessed-looking field
  b.frame(0, cy, w, h, 0.05, -0.012, 0.024, mold); // outer moulding
  b.frame(0, cy, w - 0.14, h - 0.14, 0.022, -0.012, 0.016, sh(mold, 0.82)); // inner bead
  if (withBand) b.box(0, yBot + 0.03, w, 0.03, -0.012, 0.028, sh(mold, 0.9));
  return b.finish();
}

/* --------------------------------------------------------------- fixture kits */
function windowUnit(b, cx, cy, w, h, o) {
  const t = o.t ?? 0.055;
  b.box(cx, cy, w, h, -0.012, 0.012, o.pane);
  if (o.paneLow) b.box(cx, cy - h * 0.32, w, h * 0.36, -0.012, 0.016, o.paneLow);
  b.frame(cx, cy, w + 2 * t, h + 2 * t, t, -0.012, 0.045, o.frame);
  const mc = o.mcols ?? 1;
  const mr = o.mrows ?? 1;
  const mull = o.mull || o.frame;
  for (let i = 1; i <= mc; i++) b.box(cx - w / 2 + (w * i) / (mc + 1), cy, 0.026, h, 0, 0.034, mull);
  for (let i = 1; i <= mr; i++) b.box(cx, cy - h / 2 + (h * i) / (mr + 1), w, 0.026, 0, 0.034, mull);
  b.box(cx, cy - h / 2 - t - 0.02, w + 2 * t + 0.12, 0.04, -0.012, 0.1, o.sill || o.frame);
}
function curtains(b, cx, cy, w, h, color, rod) {
  b.box(cx - w / 2 + 0.065, cy + 0.01, 0.12, h - 0.02, 0.018, 0.062, color);
  b.box(cx + w / 2 - 0.065, cy + 0.01, 0.12, h - 0.02, 0.018, 0.062, color);
  b.box(cx, cy + h / 2 + 0.012, w + 0.16, 0.026, 0.018, 0.075, rod);
}

function fxWindowHouse(b, P, o = {}) {
  windowUnit(b, 0, 1.36, 0.56, 0.5, {
    frame: sh(P.trim, 0.82),
    pane: C(o.pane ?? K.SKY),
    paneLow: mix(C(K.SKY), C(K.GRASS), 0.35),
    mcols: 1,
    mrows: 1,
    sill: P.cornice,
  });
  curtains(b, 0, 1.36, 0.56, 0.5, o.curtain || P.accent, P.dark);
}
function fxPoster(b, P) {
  b.frame(0, 1.38, 0.62, 0.74, 0.05, -0.012, 0.04, sh(P.trim, 0.75));
  b.box(0, 1.38, 0.52, 0.64, -0.012, 0.016, C(K.PAPER));
  b.box(-0.1, 1.5, 0.22, 0.14, 0.016, 0.024, P.second);
  b.box(0.12, 1.34, 0.18, 0.28, 0.016, 0.024, P.accent);
  b.box(-0.08, 1.2, 0.3, 0.07, 0.016, 0.024, sh(C(K.GRASS), 0.9));
  b.box(0.0, 1.07, 0.34, 0.03, 0.016, 0.024, P.dark);
}
function fxClock(b, P) {
  b.cylZ(0, 1.42, 0.25, -0.012, 0.05, 12, sh(P.trim, 0.72));
  b.cylZ(0, 1.42, 0.2, 0.05, 0.062, 12, C(K.CREAM));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    b.box(Math.sin(a) * 0.165, 1.42 + Math.cos(a) * 0.165, 0.025, 0.025, 0.062, 0.072, P.dark);
  }
  b.box(0, 1.47, 0.02, 0.1, 0.062, 0.078, P.dark);
  b.box(0.035, 1.42, 0.075, 0.02, 0.062, 0.082, P.dark, 0.5);
}

function fxWindowDiner(b, P) {
  windowUnit(b, 0, 1.34, 0.56, 0.46, {
    frame: sh(C(K.WOOD), 1.05),
    pane: C(K.WARM),
    mcols: 2,
    mrows: 0,
    sill: sh(C(K.WOOD), 1.2),
  });
  // awning
  for (let i = 0; i < 6; i++) {
    b.box(-0.3 + i * 0.12 + 0.06, 1.7, 0.12, 0.12, 0.0, 0.12, i % 2 ? C(K.WHITE) : P.accent);
  }
  b.box(0, 1.62, 0.72, 0.03, 0.0, 0.12, sh(P.accent, 0.8));
}
function fxMenuBoard(b, P) {
  b.frame(0, 1.36, 0.8, 0.52, 0.045, -0.012, 0.045, C(K.WOOD));
  b.box(0, 1.36, 0.72, 0.44, -0.012, 0.02, C(K.BOARD));
  b.box(0, 1.55, 0.44, 0.06, 0.02, 0.028, P.accent);
  for (let i = 0; i < 4; i++) {
    b.box(-0.12, 1.43 - i * 0.075, 0.3 - (i % 2) * 0.06, 0.028, 0.02, 0.028, C(K.CREAM));
    b.box(0.22, 1.43 - i * 0.075, 0.1, 0.028, 0.02, 0.028, C(K.WARM));
  }
  b.box(0, 1.08, 0.5, 0.03, -0.01, 0.08, C(K.WOOD_DK));
}

function fxClerestory(b, P) {
  windowUnit(b, 0, 1.6, 0.76, 0.26, {
    frame: C(K.WHITE),
    pane: C(K.FROST),
    mcols: 3,
    mrows: 0,
    t: 0.045,
    sill: sh(C(K.WHITE), 0.9),
  });
}
function fxCrossPlaque(b, P) {
  b.frame(0, 1.3, 0.56, 0.56, 0.04, -0.012, 0.04, P.accent);
  b.box(0, 1.3, 0.48, 0.48, -0.012, 0.022, C(K.WHITE));
  b.box(0, 1.3, 0.14, 0.38, 0.022, 0.034, C(K.RED));
  b.box(0, 1.3, 0.38, 0.14, 0.022, 0.034, C(K.RED));
}
function fxPromoPlaque(b, P) {
  b.box(0, 1.34, 0.88, 0.36, -0.012, 0.03, sh(P.second, 0.9));
  b.box(0, 1.5, 0.88, 0.07, 0.03, 0.04, C(K.RED));
  for (let i = 0; i < 7; i++) b.box(-0.36 + i * 0.12, 1.5, 0.06, 0.07, 0.04, 0.046, C(K.WHITE));
  b.box(-0.18, 1.28, 0.36, 0.045, 0.03, 0.04, C(K.WHITE));
  b.box(-0.24, 1.2, 0.24, 0.035, 0.03, 0.04, lf(P.second, 0.55));
  b.box(0.28, 1.26, 0.18, 0.18, 0.03, 0.044, P.accent, Math.PI / 4);
}

function fxChalkboard(b, P) {
  b.frame(0, 1.38, 0.88, 0.58, 0.05, -0.012, 0.04, sh(C(K.WOOD), 1.1));
  b.box(0, 1.38, 0.78, 0.48, -0.012, 0.018, C(K.BOARD));
  const w = [0.5, 0.34, 0.42, 0.2];
  for (let i = 0; i < 4; i++) b.box(-0.38 + w[i] / 2 + 0.06, 1.52 - i * 0.09, w[i], 0.03, 0.018, 0.024, C(K.WHITE));
  b.box(0.26, 1.34, 0.18, 0.18, 0.018, 0.024, lf(P.accent, 0.3), Math.PI / 4);
  b.box(0, 1.07, 0.84, 0.035, -0.01, 0.075, sh(C(K.WOOD), 0.9));
  b.box(-0.2, 1.1, 0.08, 0.02, 0.03, 0.06, C(K.WHITE));
}
function fxLabWindows(b, P) {
  for (const x of [-0.24, 0.24]) {
    windowUnit(b, x, 1.42, 0.2, 0.6, {
      frame: C(K.ALU),
      pane: C(K.SKY_HI),
      mcols: 0,
      mrows: 2,
      t: 0.04,
      sill: C(K.ALU),
    });
  }
}

function fxArchRecess(b, P) {
  const w = 0.62;
  const h = 0.7;
  const yb = 1.04;
  b.shape(archFrameShape(traceArch, w + 0.12, h + 0.06, 0.06), 0, yb - 0.02, -0.012, 0.05, sh(P.trim, 0.92));
  b.shape(traceArch(new THREE.Shape(), w, h), 0, yb, -0.012, 0.014, sh(P.deep, 0.78));
  b.box(0, yb - 0.04, w + 0.22, 0.06, -0.012, 0.075, P.cornice);
  b.box(0, yb + 0.12, 0.2, 0.16, 0.014, 0.05, sh(P.deep, 1.0)); // plinth for exhibit shadow-box
}
function fxPlaque(b, P) {
  b.frame(0, 1.3, 0.54, 0.34, 0.04, -0.012, 0.032, C(K.BRASS));
  b.box(0, 1.3, 0.46, 0.26, -0.012, 0.022, sh(P.deep, 0.8));
  for (let i = 0; i < 3; i++) b.box(-0.03 + (i % 2) * 0.02, 1.38 - i * 0.07, 0.3 - i * 0.06, 0.024, 0.022, 0.03, C(K.CREAM));
}
function fxSconce(b, P) {
  b.box(0, 1.36, 0.1, 0.18, -0.012, 0.03, C(K.GOLD));
  b.box(0, 1.34, 0.04, 0.04, 0.0, 0.14, C(K.GOLD));
  b.cylY(0, 0.15, 0.1, 0.05, 1.36, 1.5, 8, C(K.GOLD));
  b.cylY(0, 0.15, 0.03, 0.045, 1.5, 1.62, 6, C(K.AMBER));
  b.box(0, 1.2, 0.14, 0.06, 0.0, 0.05, sh(C(K.GOLD), 0.8), Math.PI / 4);
}

function fxGymBanner(b, P) {
  const bc = P.banner;
  const trim = C(K.GOLD);
  b.cylX(-0.36, 0.36, 1.72, 0.06, 0.022, 6, trim);
  b.cylY(-0.38, 0.06, 0.03, 0.03, 1.69, 1.75, 6, trim);
  b.cylY(0.38, 0.06, 0.03, 0.03, 1.69, 1.75, 6, trim);
  const s = triShape([
    [-0.22, 0],
    [0, 0.1],
    [0.22, 0],
    [0.22, 0.86],
    [-0.22, 0.86],
  ]);
  b.shape(s, 0, 0.84, -0.01, 0.03, bc);
  b.box(-0.2, 1.3, 0.03, 0.76, 0.03, 0.04, trim);
  b.box(0.2, 1.3, 0.03, 0.76, 0.03, 0.04, trim);
  b.box(0, 1.66, 0.43, 0.03, 0.03, 0.04, trim);
  b.box(0, 1.28, 0.2, 0.2, 0.03, 0.044, lf(bc, 0.45), Math.PI / 4);
  b.box(0, 1.28, 0.1, 0.1, 0.044, 0.05, sh(bc, 0.6), Math.PI / 4);
  b.box(0, 1.0, 0.22, 0.03, 0.03, 0.04, trim);
}
function fxAccentFrame(b, P) {
  b.frame(0, 1.32, 0.8, 0.9, 0.03, -0.012, 0.024, sh(P.accent, 0.95));
  b.frame(0, 1.32, 0.7, 0.8, 0.014, -0.012, 0.018, lf(P.accent, 0.25));
}

function fxShoji(b, P) {
  const wd = C(K.WOOD_DK);
  b.box(0, 1.36, 0.8, 0.84, -0.012, 0.014, C(K.PAPER));
  b.frame(0, 1.36, 0.88, 0.92, 0.05, -0.012, 0.05, wd);
  for (let i = 1; i < 4; i++) b.box(-0.4 + (0.8 * i) / 4, 1.36, 0.022, 0.84, 0, 0.034, wd);
  for (let i = 1; i < 5; i++) b.box(0, 0.94 + (0.84 * i) / 5, 0.8, 0.022, 0, 0.034, wd);
}
function fxScroll(b, P) {
  const wd = C(K.WOOD_DK);
  b.box(0, 1.4, 0.3, 0.86, -0.012, 0.02, C(K.CREAM));
  b.box(0, 1.84 - 0.0, 0.38, 0.04, -0.012, 0.045, wd);
  b.box(0, 0.98, 0.38, 0.05, -0.012, 0.05, wd);
  b.box(0, 1.6, 0.12, 0.2, 0.02, 0.026, C(K.BLACK));
  b.box(0.02, 1.34, 0.16, 0.04, 0.02, 0.026, C(K.BLACK), 0.3);
  b.box(-0.02, 1.2, 0.04, 0.2, 0.02, 0.026, C(K.BLACK));
  b.box(0.0, 1.06, 0.07, 0.07, 0.02, 0.03, P.accent);
}

function fxTapestry(b, P, color) {
  const gold = C(K.GOLD);
  b.cylX(-0.3, 0.3, 1.78, 0.06, 0.022, 6, gold);
  b.cylY(-0.32, 0.06, 0.028, 0.028, 1.74, 1.82, 6, gold);
  b.cylY(0.32, 0.06, 0.028, 0.028, 1.74, 1.82, 6, gold);
  b.box(0, 1.4, 0.5, 0.72, -0.012, 0.028, color);
  b.box(0, 1.4, 0.38, 0.6, 0.028, 0.034, sh(color, 0.78));
  b.box(0, 1.42, 0.18, 0.18, 0.034, 0.042, gold, Math.PI / 4);
  b.box(-0.23, 1.4, 0.03, 0.72, 0.028, 0.038, gold);
  b.box(0.23, 1.4, 0.03, 0.72, 0.028, 0.038, gold);
  for (let i = 0; i < 3; i++) {
    b.shape(triShape([[-0.083, 0], [0.083, 0], [0, -0.12]]), -0.166 + i * 0.166, 1.04, -0.012, 0.028, color);
  }
}
function fxNiche(b, P) {
  b.shape(archFrameShape(traceArch, 0.58, 0.9, 0.06), 0, 1.0, -0.012, 0.055, sh(P.trim, 1.0));
  b.shape(traceArch(new THREE.Shape(), 0.46, 0.82), 0, 1.0, -0.012, 0.012, sh(P.deep, 0.65));
  b.box(0, 1.06, 0.26, 0.12, 0.012, 0.05, sh(P.trim, 0.86));
  b.cylY(0, 0.035, 0.05, 0.06, 1.12, 1.4, 8, lf(P.trim, 0.1));
  b.cylY(0, 0.035, 0.07, 0.05, 1.4, 1.46, 8, sh(P.trim, 0.9));
}

function fxPorthole(b, P) {
  const brass = C(K.BRASS);
  b.cylZ(0, 1.38, 0.29, -0.012, 0.05, 8, brass);
  b.cylZ(0, 1.38, 0.21, 0.05, 0.062, 8, C(K.OCEAN));
  b.cylZ(0, 1.38, 0.23, 0.05, 0.056, 8, sh(brass, 0.7));
  b.box(0, 1.38, 0.4, 0.025, 0.062, 0.07, lf(C(K.OCEAN), 0.45));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.cylZ(Math.sin(a) * 0.26, 1.38 + Math.cos(a) * 0.26, 0.018, 0.05, 0.075, 6, sh(brass, 0.65));
  }
}
function fxLifeRing(b, P) {
  const cy = 1.34;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.box(Math.sin(a) * 0.23, cy + Math.cos(a) * 0.23, 0.17, 0.11, 0.0, 0.055, i % 2 ? C(K.WHITE) : C(K.RED), -a);
  }
  b.box(0, cy + 0.38, 0.05, 0.1, -0.012, 0.04, C(K.STEEL_DK));
  b.box(0, cy + 0.32, 0.34, 0.02, 0.0, 0.03, sh(C(K.WHITE), 0.85));
}

function fxDecoFlutes(b, P) {
  const cols = [P.trim, P.accent, P.second, P.accent, P.trim];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.17;
    const hgt = 0.5 + (i === 2 ? 0.1 : i % 2 ? 0 : 0.05); // stays below the 1.72 marquee band
    b.box(x, 1.0 + hgt / 2 + 0.02, 0.1, hgt, -0.012, 0.035 + (i === 2 ? 0.01 : 0), cols[i]);
    b.box(x, 1.0 + hgt + 0.04, 0.13, 0.03, -0.012, 0.05, sh(P.cornice, 0.9));
  }
  b.box(0, 1.01, 0.88, 0.04, -0.012, 0.055, sh(P.cornice, 0.85));
}
function fxMarquee(b, P) {
  b.box(0, 1.38, 0.86, 0.4, -0.012, 0.035, sh(P.deep, 0.55));
  b.frame(0, 1.38, 0.86, 0.4, 0.04, -0.012, 0.055, C(K.GOLD));
  for (let i = 0; i < 6; i++) {
    b.box(-0.3 + i * 0.12, 1.38, 0.09, 0.2, 0.035, 0.05, i % 2 ? P.accent : P.second);
    b.box(-0.3 + i * 0.12, 1.38, 0.04, 0.2, 0.05, 0.056, lf(i % 2 ? P.accent : P.second, 0.35));
  }
}
function bandMarquee(b, P) {
  b.box(0, 1.8, 1.25, 0.13, -0.012, 0.026, sh(P.deep, 0.6));
  for (let i = 0; i < 5; i++) {
    b.box(-0.5 + i * 0.25, 1.8, 0.16, 0.06, 0.026, 0.04, i % 2 ? P.second : P.accent);
  }
  b.box(0, 1.875, 1.25, 0.02, -0.012, 0.038, C(K.GOLD));
  b.box(0, 1.725, 1.25, 0.02, -0.012, 0.038, C(K.GOLD));
}

function fxSilphBay(b, P) {
  windowUnit(b, 0, 1.38, 0.78, 0.62, {
    frame: C(K.ALU),
    pane: C(K.SILPH_GLASS),
    paneLow: sh(C(K.SILPH_GLASS), 0.82),
    mcols: 2,
    mrows: 0,
    t: 0.045,
    mull: sh(C(K.ALU), 0.92),
    sill: sh(C(K.ALU), 0.85),
  });
}
function fxVent(b, P, metal = C(K.STEEL)) {
  b.frame(0, 1.32, 0.54, 0.42, 0.04, -0.012, 0.04, metal);
  b.box(0, 1.32, 0.46, 0.34, -0.012, 0.01, sh(metal, 0.35));
  for (let i = 0; i < 5; i++) b.box(0, 1.2 + i * 0.065, 0.46, 0.03, 0.01, 0.05, sh(metal, 0.92), -0.35);
}
function fxSilphPlaque(b, P) {
  b.box(0, 1.3, 0.56, 0.26, -0.012, 0.03, sh(C(K.SILPH_GLASS), 0.8));
  b.frame(0, 1.3, 0.56, 0.26, 0.03, -0.012, 0.038, C(K.ALU));
  b.box(-0.17, 1.3, 0.1, 0.1, 0.03, 0.04, C(K.WHITE));
  for (let i = 0; i < 3; i++) b.box(0.06, 1.36 - i * 0.055, 0.26 - i * 0.05, 0.026, 0.03, 0.04, C(K.WHITE));
}

function fxConduit(b, P) {
  const cu = C(K.COPPER);
  b.cylX(-0.55, 0.55, 1.2, 0.04, 0.04, 8, cu);
  b.cylX(-0.55, 0.55, 1.34, 0.04, 0.04, 8, sh(cu, 0.86));
  b.cylX(-0.55, 0.55, 1.48, 0.036, 0.036, 8, C(K.STEEL));
  for (const x of [-0.4, 0, 0.4]) b.box(x, 1.34, 0.06, 0.4, -0.012, 0.08, C(K.STEEL_DK));
  b.cylY(0.5, 0.04, 0.045, 0.045, 0.98, 1.6, 8, sh(cu, 0.94));
}
function fxBreaker(b, P, hazard) {
  b.box(0, 1.34, 0.52, 0.66, -0.012, 0.06, C(K.STEEL));
  b.box(0, 1.34, 0.44, 0.58, 0.06, 0.072, sh(C(K.STEEL), 0.8));
  b.box(0, 1.52, 0.38, 0.1, 0.072, 0.08, hazard ? C(K.HAZ_Y) : sh(P.accent, 0.8));
  for (let i = 0; i < 4; i++) {
    b.box(-0.12 + i * 0.08, 1.34, 0.045, 0.14, 0.072, 0.09, i % 2 ? C(K.RED) : C(K.STEEL_DK));
    b.box(-0.12 + i * 0.08, 1.2, 0.03, 0.03, 0.072, 0.086, C(K.WHITE));
  }
  b.box(0.16, 1.1, 0.05, 0.05, 0.072, 0.085, C(K.HAZ_Y));
}
function fxRBanner(b, P) {
  const red = C(K.CRIMSON);
  b.cylX(-0.26, 0.26, 1.72, 0.05, 0.02, 6, C(K.STEEL_DK));
  b.shape(triShape([[-0.22, 0], [0, 0.08], [0.22, 0], [0.22, 0.84], [-0.22, 0.84]]), 0, 0.88, -0.012, 0.028, red);
  const w = C(K.WHITE);
  b.box(-0.07, 1.3, 0.07, 0.4, 0.028, 0.04, w);
  b.box(0.02, 1.47, 0.18, 0.07, 0.028, 0.04, w);
  b.box(0.02, 1.32, 0.18, 0.07, 0.028, 0.04, w);
  b.box(0.1, 1.4, 0.07, 0.15, 0.028, 0.04, w);
  b.box(0.06, 1.15, 0.07, 0.2, 0.028, 0.04, w, 0.5);
}
function bandPipe(b, P) {
  b.cylX(-0.625, 0.625, 1.8, 0.04, 0.045, 8, C(K.STEEL));
  b.box(0, 1.8, 0.07, 0.14, -0.012, 0.075, C(K.STEEL_DK));
  b.box(-0.45, 1.8, 0.06, 0.14, -0.012, 0.075, C(K.STEEL_DK));
  b.box(0.45, 1.8, 0.06, 0.14, -0.012, 0.075, C(K.STEEL_DK));
}
function bandHazard(b, P) {
  b.box(0, 1.8, 1.25, 0.12, -0.012, 0.024, C(K.HAZ_K));
  for (let i = 0; i < 5; i++) {
    const c = -0.5 + i * 0.25;
    b.shape(triShape([[-0.09, -0.06], [-0.01, -0.06], [0.09, 0.06], [0.01, 0.06]]), c, 1.8, 0.024, 0.032, C(K.HAZ_Y));
  }
}

function fxGothicNiche(b, P) {
  b.shape(archFrameShape(traceGothic, 0.56, 0.9, 0.06), 0, 1.0, -0.012, 0.055, sh(P.trim, 0.82));
  b.shape(traceGothic(new THREE.Shape(), 0.44, 0.8), 0, 1.0, -0.012, 0.012, sh(P.deep, 0.55));
  b.box(0, 1.52, 0.04, 0.2, 0.012, 0.03, sh(P.trim, 0.7));
}
function fxCandle(b, P) {
  const iron = C(K.STEEL_DK);
  b.box(0, 1.34, 0.08, 0.3, -0.012, 0.03, iron);
  b.box(0, 1.22, 0.04, 0.04, 0.0, 0.14, iron);
  b.box(0, 1.2, 0.2, 0.04, 0.05, 0.14, iron);
  b.box(0, 1.46, 0.2, 0.04, 0.05, 0.14, iron, 0);
  b.cylY(0, 0.14, 0.04, 0.04, 1.2, 1.42, 6, C(K.CREAM));
  b.cylY(0, 0.14, 0.0, 0.028, 1.42, 1.52, 6, mix(C(K.AMBER), P.wall, 0.15));
  b.cylY(0, 0.14, 0.07, 0.04, 1.18, 1.22, 8, iron);
}

function fxMasonry(b, P) {
  const cols = [sh(P.wall, 0.78), sh(P.wall, 1.12), sh(P.deep, 1.1), sh(P.wall, 0.64)];
  const blocks = [
    [-0.25, 1.1, 0.3, 0.2, 0.03],
    [0.12, 1.12, 0.34, 0.22, 0.045],
    [-0.1, 1.32, 0.4, 0.2, 0.025],
    [0.28, 1.34, 0.22, 0.2, 0.04],
    [-0.3, 1.54, 0.26, 0.2, 0.05],
    [0.04, 1.56, 0.32, 0.2, 0.03],
    [0.3, 1.58, 0.2, 0.18, 0.05],
  ];
  blocks.forEach(([x, y, w, h, z], i) => b.box(x, y, w - 0.02, h - 0.02, -0.012, z, cols[i % 4], (i % 3 - 1) * 0.04));
}
function fxRuinedArch(b, P) {
  const st = sh(P.trim, 0.72);
  b.box(-0.27, 1.22, 0.1, 0.62, -0.012, 0.05, st);
  b.box(0.27, 1.0, 0.1, 0.18, -0.012, 0.05, st);
  b.box(0.22, 1.26, 0.07, 0.07, -0.012, 0.045, sh(st, 0.8), 0.6);
  b.box(-0.2, 1.62, 0.2, 0.09, -0.012, 0.05, st, -0.55);
  b.box(-0.06, 1.7, 0.16, 0.09, -0.012, 0.05, sh(st, 1.1), -0.1);
  b.box(0.0, 1.0, 0.7, 0.05, -0.012, 0.07, sh(st, 0.85));
  b.box(0.12, 1.06, 0.12, 0.08, 0.0, 0.1, sh(st, 0.65), 0.4);
}
function fxHanging(b, P) {
  const red = sh(C(K.CRIMSON), 0.8);
  b.cylX(-0.3, 0.3, 1.8, 0.05, 0.02, 6, sh(C(K.WOOD), 0.9));
  b.box(0, 1.5, 0.5, 0.58, -0.012, 0.026, red);
  b.box(0.12, 1.5, 0.12, 0.5, 0.026, 0.03, sh(red, 0.7));
  const tri = [
    [-0.25, 0.4, 0.16],
    [-0.1, 0.34, 0.2],
    [0.07, 0.42, 0.12],
    [0.2, 0.3, 0.2],
  ];
  for (const [x, l, w] of tri) {
    b.shape(triShape([[-w / 2, 0], [w / 2, 0], [0, -l * 0.5]]), x, 1.22, -0.012, 0.026, red);
  }
}

function fxGrate(b, P) {
  b.frame(0, 1.2, 0.62, 0.42, 0.05, -0.012, 0.04, C(K.STEEL));
  b.box(0, 1.2, 0.5, 0.3, -0.012, 0.01, sh(C(K.BLACK), 1.4));
  for (let i = 0; i < 5; i++) b.box(-0.2 + i * 0.1, 1.2, 0.03, 0.32, 0.0, 0.03, C(K.STEEL_DK));
  b.box(0, 1.2, 0.5, 0.03, 0.0, 0.032, C(K.STEEL_DK));
}
function fxPipes(b, P) {
  const cu = sh(C(K.COPPER), 0.9);
  for (const x of [-0.14, 0.14]) {
    b.cylY(x, 0.045, 0.04, 0.04, 0.3, 1.9, 8, x < 0 ? cu : C(K.STEEL));
    for (const y of [0.98, 1.42, 1.8]) b.box(x, y, 0.1, 0.06, -0.012, 0.07, C(K.STEEL_DK));
  }
  b.box(0, 1.4, 0.4, 0.05, 0.0, 0.07, C(K.STEEL_DK));
}

function fxPanorama(b, P) {
  windowUnit(b, 0, 1.4, 0.8, 0.6, {
    frame: sh(C(K.STEEL_DK), 1.0),
    pane: C(K.SKY),
    paneLow: mix(C(K.GRASS), C(K.SKY), 0.15),
    mcols: 3,
    mrows: 0,
    t: 0.05,
    mull: sh(C(K.STEEL_DK), 1.1),
    sill: C(K.STEEL),
  });
  b.box(-0.2, 1.62, 0.26, 0.07, 0.012, 0.02, lf(C(K.SKY), 0.7));
  b.box(0.15, 1.56, 0.2, 0.06, 0.012, 0.02, lf(C(K.SKY), 0.7));
}
function fxRouteSign(b, P) {
  b.cylX(-0.34, 0.34, 1.7, 0.03, 0.015, 6, C(K.STEEL_DK));
  b.frame(0, 1.34, 0.86, 0.5, 0.045, -0.012, 0.045, sh(C(K.WOOD), 1.0));
  b.box(0, 1.34, 0.78, 0.42, -0.012, 0.02, C(K.GREEN_SIGN));
  b.box(-0.18, 1.44, 0.3, 0.05, 0.02, 0.028, C(K.WHITE));
  b.box(-0.18, 1.32, 0.24, 0.04, 0.02, 0.028, C(K.WHITE));
  b.box(-0.2, 1.22, 0.28, 0.04, 0.02, 0.028, lf(C(K.GREEN_SIGN), 0.5));
  b.box(0.26, 1.34, 0.2, 0.06, 0.02, 0.03, C(K.WHITE));
  b.shape(triShape([[0, 0.1], [0.12, 0], [0, -0.1]]), 0.36, 1.34, 0.02, 0.03, C(K.WHITE));
}

function fxAngledPanel(b, P) {
  b.shape(bevelPoly(0.84, 0.72, 0.16), 0, 1.36, -0.012, 0.03, sh(P.trim, 0.9));
  b.shape(bevelPoly(0.68, 0.56, 0.12), 0, 1.36, 0.03, 0.04, P.wall);
  b.shape(triShape([[-0.34, -0.28], [0.22, -0.28], [0.34, -0.16], [-0.34, 0.08]]), 0, 1.36, 0.04, 0.05, C(K.RED));
  b.shape(triShape([[-0.34, 0.12], [0.34, -0.12], [0.34, 0.16], [0.22, 0.28], [-0.22, 0.28], [-0.34, 0.16]]), 0, 1.36, 0.04, 0.05, sh(C(K.INDIGO), 1.3));
}
function bandCable(b, P) {
  b.box(0, 1.84, 1.25, 0.055, -0.012, 0.03, C(K.RED));
  b.box(0, 1.77, 1.25, 0.055, -0.012, 0.03, mix(C(K.INDIGO), C(K.SKY), 0.25));
  b.box(0, 1.805, 1.25, 0.012, -0.012, 0.034, C(K.WHITE));
}

/* ------------------------------------------------------------ profile table */
const mk = (name, fn) => ({ name, fn });
const classic = (P, o = {}) => ({
  w: PIL_W,
  d: 0.06,
  flutes: 3,
  plinth: sh(P.base, 1.0),
  shaft: lf(P.trim, 0.02),
  cap: P.cornice,
  ...o,
});

function resolveProfile(profile, roomId) {
  const rid = String(roomId || '');
  switch (profile) {
    case 'house':
      return {
        kinds: [mk('win', (b, P) => fxWindowHouse(b, P)), mk('poster', fxPoster), mk('clock', fxClock)],
        seq: [0, 1, 0, 2],
      };
    case 'hotel':
      return {
        kinds: [
          mk('winH', (b, P) => fxWindowHouse(b, P, { curtain: P.second, pane: 0xa4d2ea })),
          mk('poster', fxPoster),
          mk('clock', fxClock),
        ],
        seq: [0, 1, 0, 2],
      };
    case 'diner':
      return { kinds: [mk('winD', fxWindowDiner), mk('menu', fxMenuBoard)], seq: [0, 1] };
    case 'center':
      return { kinds: [mk('clere', fxClerestory), mk('cross', fxCrossPlaque)], seq: [0, 1] };
    case 'mart':
      return { kinds: [mk('clere', fxClerestory), mk('promo', fxPromoPlaque)], seq: [0, 1] };
    case 'lab':
      return { kinds: [mk('chalk', fxChalkboard), mk('labwin', fxLabWindows)], seq: [0, 1] };
    case 'museum':
      return {
        kinds: [mk('arch', fxArchRecess), mk('plaque', fxPlaque), mk('sconce', fxSconce)],
        seq: [0, 1, 0, 2],
      };
    case 'gym':
      return { kinds: [mk('banner', fxGymBanner), mk('accframe', fxAccentFrame)], seq: [0, 1, 0] };
    case 'dojo':
      return { kinds: [mk('shoji', fxShoji), mk('scroll', fxScroll)], seq: [0, 1] };
    case 'league':
      return {
        kinds: [
          mk('tapC', (b, P) => fxTapestry(b, P, sh(C(K.CRIMSON), 1.0))),
          mk('tapI', (b, P) => fxTapestry(b, P, C(K.INDIGO))),
          mk('niche', fxNiche),
        ],
        seq: [0, 2, 1, 2],
        pil: (P) => classic(P, { w: 0.24, d: 0.075, flutes: 5, shaft: lf(P.trim, 0.18), cap: lf(P.cornice, 0.12), plinth: lf(P.base, 0.1), volutes: true }),
      };
    case 'ship':
      return { kinds: [mk('porthole', fxPorthole), mk('ring', fxLifeRing)], seq: [0, 0, 1] };
    case 'corner':
      return {
        kinds: [mk('flutes', fxDecoFlutes), mk('marquee', fxMarquee)],
        seq: [0, 1],
        band: mk('bandMq', bandMarquee),
        pil: (P) => classic(P, { flutes: 2, shaft: P.accent, cap: C(K.GOLD), bands: [0.62, 1.4] , bandC: C(K.GOLD)}),
      };
    case 'silph':
      return {
        kinds: [mk('bay', fxSilphBay), mk('vent', (b, P) => fxVent(b, P, C(K.ALU))), mk('splaque', fxSilphPlaque)],
        seq: [0, 0, 1, 0, 2],
        pil: (P) => classic(P, { flutes: 1, d: 0.05, shaft: C(K.ALU), cap: sh(C(K.ALU), 0.9), plinth: sh(C(K.ALU), 0.75) }),
      };
    case 'hideout':
      return {
        kinds: [mk('conduit', fxConduit), mk('ventH', (b, P) => fxVent(b, P, C(K.STEEL))), mk('breakerH', (b, P) => fxBreaker(b, P, false)), mk('rbanner', fxRBanner)],
        seq: [3, 0, 1, 2, 3],
        band: mk('bandPipe', bandPipe),
        pil: (P) => classic(P, { flutes: 2, shaft: sh(C(K.STEEL), 0.8), cap: sh(C(K.STEEL_DK), 1.1), plinth: sh(C(K.STEEL_DK), 0.9) }),
      };
    case 'power_plant':
      return {
        kinds: [mk('conduitP', fxConduit), mk('ventP', (b, P) => fxVent(b, P, C(K.STEEL))), mk('breakerP', (b, P) => fxBreaker(b, P, true))],
        seq: [2, 0, 1],
        band: mk('bandHaz', bandHazard),
        pil: (P) => classic(P, { flutes: 2, shaft: C(K.HAZ_Y), cap: C(K.HAZ_K), plinth: C(K.HAZ_K) }),
      };
    case 'tower':
      return { kinds: [mk('gniche', fxGothicNiche), mk('candle', fxCandle)], seq: [0, 1, 0] };
    case 'mansion':
      return { kinds: [mk('mason', fxMasonry), mk('ruin', fxRuinedArch), mk('hang', fxHanging)], seq: [0, 2, 1, 0] };
    case 'underground':
      return {
        kinds: [mk('grate', fxGrate), mk('pipes', fxPipes)],
        seq: [0, 1],
        pil: (P) =>
          classic(P, { w: 0.22, d: 0.07, flutes: 2, shaft: C(K.BRICK), cap: sh(C(K.BRICK), 0.75), plinth: sh(C(K.BRICK), 0.6), bands: [0.62, 1.0, 1.38, 1.72], bandC: sh(C(K.BRICK), 0.7) }),
      };
    case 'gate':
      return rid.includes('_2f')
        ? { kinds: [mk('panorama', fxPanorama)], seq: [0] }
        : { kinds: [mk('route', fxRouteSign)], seq: [0] };
    case 'cable':
      return {
        kinds: [mk('angled', fxAngledPanel)],
        seq: [0],
        band: mk('bandCable', bandCable),
        pil: (P) => classic(P, { flutes: 2, shaft: mix(P.trim, C(K.WHITE), 0.3), cap: C(K.RED), plinth: sh(C(K.INDIGO), 1.4) }),
      };
    default:
      return { kinds: [], seq: [] };
  }
}

export const WALL_DETAIL_PROFILES = [
  'house', 'hotel', 'diner', 'center', 'mart', 'lab', 'museum', 'gym', 'dojo', 'league',
  'ship', 'corner', 'silph', 'hideout', 'power_plant', 'tower', 'mansion', 'underground', 'gate', 'cable',
];

/* ------------------------------------------------------------ caches / layers */
const _geoCache = new Map();
function cachedGeo(key, factory) {
  let g = _geoCache.get(key);
  if (!g) {
    g = factory();
    _geoCache.set(key, g);
  }
  return g;
}
let _matte = null;
function matteMaterial() {
  if (!_matte) {
    _matte = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      vertexColors: true,
      flatShading: true,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    _matte.name = 'wallDetailMatte';
    _matte.userData.sharedWallDetail = true;
  }
  return _matte;
}
function unitBoxGeo(color) {
  const key = `plate|${color.getHexString()}`;
  return cachedGeo(key, () => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // slight top-face lift so the recessed plate reads against the rim
      const top = g.attributes.normal.getY(i) > 0.5;
      const c = top ? color : sh(color, 0.8);
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.userData.sharedWallDetail = true;
    return g;
  });
}

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function buildLayer(parent, name, geo, xforms, stats) {
  if (!xforms.length) return null;
  const mesh = new THREE.InstancedMesh(geo, matteMaterial(), xforms.length);
  mesh.name = `wallDetail_${name}`;
  let n = 0;
  for (const t of xforms) {
    _e.set(0, t.ry || 0, 0);
    _q.setFromEuler(_e);
    _p.set(t.x, t.y || 0, t.z);
    _s.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    _m4.compose(_p, _q, _s);
    const el = _m4.elements;
    let ok = true;
    for (let i = 0; i < 16; i++) if (!Number.isFinite(el[i])) ok = false;
    if (!ok) continue;
    mesh.setMatrixAt(n++, _m4);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.wallDetail = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  stats.layers[name] = n;
  stats.instances += n;
  stats.meshes += 1;
  return mesh;
}

/* ------------------------------------------------------------------ main API */
export function decorateArchitecturalWalls(
  grp,
  {
    roomId = '',
    spec,
    tiles,
    tileSize = DEFAULT_S,
    halfW,
    halfD,
    theme,
    warps = [],
    bgEvents = [],
    tileIds = {},
    wallHeight = 2.47,
    topY = 2.04,
    wallTopY,
    doorAsPortal = true,
    includeCutawayTops = true,
  } = {}
) {
  const stats = { roomId, profile: theme?.profile || '', meshes: 0, instances: 0, layers: {}, skipped: false };
  const result = { group: null, meshes: [], stats };
  if (!grp || !tiles || !tileIds) return result;
  if (roomId === 'vermilion_dock') {
    stats.skipped = true;
    return result;
  }

  const S = tileSize || DEFAULT_S;
  const w = spec?.w ?? 0;
  const h = spec?.h ?? 0;
  if (!(w > 0 && h > 0)) return result;
  const hW = Number.isFinite(halfW) ? halfW : (w * S) / 2;
  const hD = Number.isFinite(halfD) ? halfD : (h * S) / 2;
  const WALL = tileIds.WALL;
  const VOID = tileIds.VOID;
  const topPlateY = Number.isFinite(wallTopY) ? wallTopY : topY + 0.12;
  const pilTop = Math.min(topY, Math.max(1.6, wallHeight - 0.4));

  const P = makePalette(theme);
  const profile = String(theme?.profile || '');
  const prof = resolveProfile(profile, roomId);

  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= w || ty >= h ? VOID : tiles[ty * w + tx]);
  const isWall = (t) => WALL !== undefined && t === WALL;
  const isWallOrVoid = (t) => t === VOID || isWall(t);
  const portalIds = [
    ...(doorAsPortal ? [tileIds.DOOR] : []),
    tileIds.STAIR_UP,
    tileIds.STAIR_DOWN,
    tileIds.HIDDEN_STAIRS,
  ].filter((v) => v !== undefined);
  const isPortalTile = (t) => portalIds.includes(t);
  const solidFloorLike = (t) => {
    // true when neighbour is plain walkable-looking floor (used for side ribs)
    if (isWallOrVoid(t) || isPortalTile(t)) return false;
    for (const k of ['SHELF', 'PROP', 'COUNTER', 'TABLE', 'WATER', 'CARD_DOOR', 'GATE_A', 'GATE_B', 'QUIZ_GATE', 'INVISIBLE_WALL', 'TRASH_CAN', 'CUT_BUSH', 'WARP_PAD']) {
      if (tileIds[k] !== undefined && t === tileIds[k]) return false;
    }
    return true;
  };

  // ---- warps → tile set (+ world-space list)
  const warpTiles = new Set();
  const warpWorld = [];
  for (const wp of warps || []) {
    if (!wp) continue;
    if (Number.isFinite(wp.z) && Number.isFinite(wp.x)) {
      warpWorld.push(wp);
      warpTiles.add(`${Math.floor((wp.x + hW) / S)},${Math.floor((wp.z + hD) / S)}`);
    } else if (Number.isFinite(wp.tx) && Number.isFinite(wp.ty)) {
      warpTiles.add(`${wp.tx},${wp.ty}`);
    } else if (Number.isFinite(wp.x) && Number.isFinite(wp.y)) {
      warpTiles.add(`${wp.x},${wp.y}`);
    }
  }
  const bgTiles = new Set();
  for (const bg of bgEvents || []) {
    if (bg && Number.isFinite(bg.x) && Number.isFinite(bg.y)) bgTiles.add(`${bg.x},${bg.y}`);
  }
  const wx = (tx) => (tx + 0.5) * S - hW;
  const wz = (ty) => (ty + 0.5) * S - hD;
  const isPortal = (tx, ty) => isPortalTile(tileAt(tx, ty)) || warpTiles.has(`${tx},${ty}`);

  const shelfId = tileIds.SHELF;
  const blockedFace = (tx, ty) => {
    if (bgTiles.has(`${tx},${ty}`) || warpTiles.has(`${tx},${ty}`)) return true;
    const zc = wz(ty);
    const xc = wx(tx);
    for (const wp of warpWorld) if (Math.hypot(xc - wp.x, zc - wp.z) < 0.9) return true;
    if (isPortal(tx - 1, ty) || isPortal(tx + 1, ty) || isPortal(tx, ty + 1)) return true;
    if (shelfId !== undefined && tileAt(tx, ty + 1) === shelfId) return true;
    return false;
  };

  // ---- gather south-facing runs & deep tiles
  const faceTile = (tx, ty) => isWall(tileAt(tx, ty)) && !isWallOrVoid(tileAt(tx, ty + 1));
  const pilaster = [];
  const sideRibs = [];
  const panels = [];
  const bands = [];
  const fixtures = prof.kinds.map(() => []);
  const plates = [];
  const FACE = S * FACE_K;
  const hasBand = !!prof.band;
  let fxCounter = 0;

  const slotFixture = (i, len) => i % 3 === 1 || (len % 3 === 1 && i === len - 1);

  for (let ty = 0; ty < h; ty++) {
    let tx = 0;
    while (tx < w) {
      if (!faceTile(tx, ty)) {
        tx++;
        continue;
      }
      const start = tx;
      while (tx < w && faceTile(tx, ty)) tx++;
      const len = tx - start;
      const blocked = [];
      for (let i = 0; i < len; i++) blocked.push(blockedFace(start + i, ty));
      const z = wz(ty) + FACE;
      // pilasters at run ends and every 3 tiles
      for (let i = 0; i <= len; i++) {
        if (!(i === 0 || i === len || i % 3 === 0)) continue;
        const bl = (i > 0 && blocked[i - 1]) || (i < len && blocked[i]);
        if (bl) continue;
        let x;
        if (i === 0) x = wx(start) - S / 2 + PIL_W / 2;
        else if (i === len) x = wx(start + len - 1) + S / 2 - PIL_W / 2;
        else x = wx(start + i) - S / 2;
        pilaster.push({ x, y: 0, z, ry: 0 });
      }
      // fixtures / panels / bands
      for (let i = 0; i < len; i++) {
        if (blocked[i]) continue;
        const x = wx(start + i);
        if (hasBand) bands.push({ x, y: 0, z });
        if (prof.kinds.length && slotFixture(i, len)) {
          const k = prof.seq[fxCounter++ % prof.seq.length];
          fixtures[k].push({ x, y: 0, z });
        } else {
          panels.push({ x, y: 0, z });
        }
      }
    }
  }

  // side ribs on exposed E/W faces (vertical runs, every 3rd tile)
  for (const side of [1, -1]) {
    for (let tx = 0; tx < w; tx++) {
      let ty = 0;
      const ok = (x, y) => isWall(tileAt(x, y)) && solidFloorLike(tileAt(x + side, y)) && !isPortal(x + side, y);
      while (ty < h) {
        if (!ok(tx, ty)) {
          ty++;
          continue;
        }
        const start = ty;
        while (ty < h && ok(tx, ty)) ty++;
        const len = ty - start;
        for (let i = 0; i < len; i++) {
          if (!slotFixture(i, len)) continue;
          sideRibs.push({
            x: wx(tx) + side * FACE,
            y: 0,
            z: wz(start + i),
            ry: side * (Math.PI / 2),
          });
        }
      }
    }
  }

  // uniform cut-away top plates for deep wall tiles (callers that render a unified wallTopCap pass includeCutawayTops: false)
  if (includeCutawayTops) {
    const isDeep = (tx, ty) => {
      if (!isWall(tileAt(tx, ty))) return false;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (!isWallOrVoid(tileAt(tx + ox, ty + oy))) return false;
      return true;
    };
    const deepGrid = new Uint8Array(w * h);
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) if (isDeep(tx, ty)) deepGrid[ty * w + tx] = 1;
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) {
        if (!deepGrid[ty * w + tx]) continue;
        plates.push({
          x: wx(tx),
          y: topPlateY,
          z: wz(ty),
          sx: S * 1.006,
          sy: 0.024,
          sz: S * 1.006,
        });
      }
    }
  }

  // ---- build layers
  const group = new THREE.Group();
  group.name = 'wallDetails';
  const meshes = [];
  const add = (m) => {
    if (m) meshes.push(m);
  };

  const pilStyle = prof.pil ? prof.pil(P) : classic(P);
  pilStyle.top = pilTop;
  const pilKey = `pil|${profile}|${P.sig}|${pilTop.toFixed(2)}`;
  const allPil = pilaster.concat(sideRibs);
  if (allPil.length) {
    const g = cachedGeo(pilKey, () => buildPilaster(P, pilStyle));
    stats.pilasters = pilaster.length;
    stats.sideRibs = sideRibs.length;
    add(buildLayer(group, 'pilasters', g, allPil, stats));
  }
  if (panels.length) {
    const yTop = hasBand ? 1.7 : 1.88;
    const g = cachedGeo(`panel|${hasBand ? 'b' : 'n'}|${P.sig}`, () => buildPanelFrame(P, 1.02, yTop, false));
    add(buildLayer(group, 'panels', g, panels, stats));
  }
  prof.kinds.forEach((kind, k) => {
    if (!fixtures[k].length) return;
    const g = cachedGeo(`fx|${profile}|${kind.name}|${P.sig}`, () => {
      const b = makeBuilder();
      kind.fn(b, P);
      return b.finish();
    });
    add(buildLayer(group, `fx_${kind.name}`, g, fixtures[k], stats));
  });
  if (prof.band && bands.length) {
    const g = cachedGeo(`band|${prof.band.name}|${P.sig}`, () => {
      const b = makeBuilder();
      prof.band.fn(b, P);
      return b.finish();
    });
    add(buildLayer(group, `band_${prof.band.name}`, g, bands, stats));
  }
  if (plates.length) {
    const g = unitBoxGeo(P.deep);
    add(buildLayer(group, 'cutawayTops', g, plates, stats));
  }

  if (meshes.length) grp.add(group);
  result.group = meshes.length ? group : null;
  result.meshes = meshes;
  return result;
}

export default decorateArchitecturalWalls;
