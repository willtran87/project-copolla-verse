import {
  WORLD_BOUNDS,
  KANTO_TOWNS,
  KANTO_WORLD_GATES,
} from '../data/kantoMapData.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_CODES,
  POKERED_GRID,
  POKERED_MAP_RECTS,
  WORLD_BOUNDS as POKERED_WORLD_BOUNDS,
} from '../data/pokeredWorldGrid.js';

const WORLD_GATE_BY_ID = new Map((KANTO_WORLD_GATES || []).map((g) => [g.id, g]));
const KANTO_TOWN_IDS = new Set((KANTO_TOWNS || []).map((t) => t.id));

const EFFECTIVE_WORLD_BOUNDS =
  WORLD_BOUNDS && WORLD_BOUNDS.maxX >= 200 ? WORLD_BOUNDS : POKERED_WORLD_BOUNDS;

// RGB palette for each TILE_CODES value in POKERED_GRID
const TILE_RGB_PALETTE = (() => {
  const palette = new Array(32);
  const hex = (str) => {
    const n = parseInt(str.slice(1), 16);
    return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
  };

  palette.fill(hex('#0b3c61'));
  palette[TILE_CODES.VOID] = hex('#0b3c61');
  palette[TILE_CODES.WATER] = hex('#0ea5e9');
  palette[TILE_CODES.GROUND] = hex('#4ea952');
  palette[TILE_CODES.PATH] = hex('#e6d29e');
  palette[TILE_CODES.DOOR] = hex('#e6d29e');
  palette[TILE_CODES.GATE_PASS] = hex('#e6d29e');
  palette[TILE_CODES.TALL_GRASS] = hex('#15803d');
  palette[TILE_CODES.TREE] = hex('#14532d');
  palette[TILE_CODES.CLIFF] = hex('#64748b');
  palette[TILE_CODES.FENCE] = hex('#a16207');
  palette[TILE_CODES.BUILDING] = hex('#334155');
  palette[TILE_CODES.LEDGE_DOWN] = hex('#78350f');
  palette[TILE_CODES.LEDGE_LEFT] = hex('#78350f');
  palette[TILE_CODES.LEDGE_RIGHT] = hex('#78350f');
  palette[TILE_CODES.CUT_TREE] = hex('#22c55e');
  palette[TILE_CODES.FLOWER] = hex('#facc15');
  palette[TILE_CODES.BRIDGE] = hex('#d97706');
  return palette;
})();

let cachedPokeredGridCanvas = undefined;

/**
 * Build (and cache) an offscreen 340 x 360 canvas painted directly from POKERED_GRID.
 * Returns null in headless environments without a 2D canvas context.
 */
export function getPokeredGridCanvas() {
  if (cachedPokeredGridCanvas !== undefined) return cachedPokeredGridCanvas;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    cachedPokeredGridCanvas = null;
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = POKERED_W;
    canvas.height = POKERED_H;
    const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!ctx || typeof ctx.createImageData !== 'function') {
      cachedPokeredGridCanvas = null;
      return null;
    }

    const imgData = ctx.createImageData(POKERED_W, POKERED_H);
    const data = imgData.data;
    const total = POKERED_W * POKERED_H;
    const fallback = TILE_RGB_PALETTE[0];
    for (let i = 0; i < total; i++) {
      const rgb = TILE_RGB_PALETTE[POKERED_GRID[i]] || fallback;
      const p = i * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    cachedPokeredGridCanvas = canvas;
    return canvas;
  } catch {
    cachedPokeredGridCanvas = null;
    return null;
  }
}

export class MinimapRenderer {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.size = 164;
    this.dpr = 1;
    this.staticCanvas = null;
    this.staticCtx = null;
    this._staticKey = '';
    this._lastDrawTime = 0;
    this._lastSig = '';
    this._staticLandmarks = null;
    this._staticLandmarkCount = 0;

    if (this.canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.dpr = dpr;
      const cssW = this.canvas.width || 164;
      const cssH = this.canvas.height || 164;
      this.size = Math.min(cssW, cssH);
      this.canvas.width = cssW * dpr;
      this.canvas.height = cssH * dpr;
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      if (this.ctx) {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      if (typeof document !== 'undefined') {
        this.staticCanvas = document.createElement('canvas');
        this.staticCanvas.width = this.canvas.width;
        this.staticCanvas.height = this.canvas.height;
        this.staticCtx = this.staticCanvas.getContext('2d');
        if (this.staticCtx) {
          this.staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    }
  }

  _resolveBounds(bounds) {
    if (bounds && bounds.maxX >= 200) return bounds;
    return EFFECTIVE_WORLD_BOUNDS;
  }

  _toCanvas(x, z, bounds) {
    const b = this._resolveBounds(bounds);
    const pad = 6;
    const span = this.size - pad * 2;
    const cx = pad + ((x - b.minX) / (b.maxX - b.minX)) * span;
    const cy = pad + ((z - b.minZ) / (b.maxZ - b.minZ)) * span;
    return [cx, cy];
  }

  _buildStaticLayer(state, bounds) {
    if (!this.staticCtx) return;
    const ctx = this.staticCtx;
    const S = this.size;
    const b = this._resolveBounds(bounds);

    ctx.clearRect(0, 0, S, S);

    // 1. Deep Kanto ocean blue base outside map edges
    ctx.fillStyle = '#0b3c61';
    ctx.fillRect(0, 0, S, S);

    // 2. Crisp nearest-neighbor 340 x 360 pokeredWorldGrid pixel layer
    const gridCanvas = getPokeredGridCanvas();
    if (gridCanvas) {
      const [x0, y0] = this._toCanvas(POKERED_WORLD_BOUNDS.minX, POKERED_WORLD_BOUNDS.minZ, b);
      const [x1, y1] = this._toCanvas(POKERED_WORLD_BOUNDS.maxX, POKERED_WORLD_BOUNDS.maxZ, b);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(gridCanvas, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
    }

    // 3. Subtle framing around Kanto towns/cities from POKERED_MAP_RECTS
    const pad = 6;
    const span = S - pad * 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.lineWidth = 0.75;
    for (const rect of POKERED_MAP_RECTS) {
      if (!KANTO_TOWN_IDS.has(rect.id)) continue;
      const rx = pad + (rect.tx / POKERED_W) * span;
      const ry = pad + (rect.tz / POKERED_H) * span;
      const rw = (rect.w / POKERED_W) * span;
      const rh = (rect.h / POKERED_H) * span;
      ctx.strokeRect(rx, ry, rw, rh);
    }
    ctx.restore();

    // 4. Subtle coordinate gridlines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g++) {
      const p = (S / 4) * g;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, S);
      ctx.moveTo(0, p);
      ctx.lineTo(S, p);
      ctx.stroke();
    }

    // 5. Static landmarks / town boxes (never change frame-to-frame)
    this._staticLandmarks = state?.landmarks || null;
    this._staticLandmarkCount = Array.isArray(this._staticLandmarks) ? this._staticLandmarks.length : 0;
    if (this._staticLandmarkCount > 0) {
      for (const lm of this._staticLandmarks) {
        if (typeof lm?.x !== 'number' || typeof lm?.z !== 'number') continue;
        this._drawLandmark(ctx, lm, b);
      }
    }
  }

  _drawLandmark(ctx, lm, bounds) {
    const [lx, ly] = this._toCanvas(lm.x, lm.z, bounds);
    if (lm.kind === 'center') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(lx - 2.6, ly - 2.6, 5.2, 5.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx - 0.7, ly - 1.8, 1.4, 3.6);
      ctx.fillRect(lx - 1.8, ly - 0.7, 3.6, 1.4);
    } else if (lm.kind === 'mart') {
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(lx - 2.5, ly - 2.5, 5.0, 5.0);
      ctx.fillStyle = '#bfdbfe';
      ctx.fillRect(lx - 1.2, ly - 1.2, 2.4, 2.4);
    } else if (lm.kind === 'lab' || lm.kind === 'museum') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(lx - 3.0, ly - 2.5, 6.0, 5.0);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(lx - 3.0, ly - 2.5, 6.0, 5.0);
    } else if (lm.kind === 'house' || lm.kind === 'shop' || lm.kind === 'corner') {
      ctx.fillStyle = lm.kind === 'corner' ? '#f43f5e' : lm.kind === 'shop' ? '#14b8a6' : '#fb923c';
      ctx.fillRect(lx - 2.1, ly - 2.1, 4.2, 4.2);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(lx - 2.1, ly - 2.1, 4.2, 4.2);
    } else if (lm.kind === 'tower') {
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(lx - 2.6, ly - 3.0, 5.2, 6.0);
      ctx.strokeStyle = '#ddd6fe';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(lx - 2.6, ly - 3.0, 5.2, 6.0);
    } else if (lm.kind === 'cave' || lm.kind === 'underground') {
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (lm.kind === 'ship') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 0.9;
      ctx.fillRect(lx - 3.0, ly - 2.0, 6.0, 4.0);
      ctx.strokeRect(lx - 3.0, ly - 2.0, 6.0, 4.0);
    } else if (lm.kind === 'gym' || lm.kind === 'dojo') {
      ctx.fillStyle = lm.kind === 'dojo' ? '#fb923c' : '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 3.6);
      ctx.lineTo(lx + 3.0, ly);
      ctx.lineTo(lx, ly + 3.6);
      ctx.lineTo(lx - 3.0, ly);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (lm.kind === 'summit') {
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }


  shouldRender(force = false) {
    if (!this.ctx) return false;
    if (force || this._lastDrawTime === 0) return true;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return now - this._lastDrawTime >= 80;
  }

  /** Force the next render() to repaint (e.g. after the canvas was hidden/resized externally). */
  invalidate() {
    this._lastSig = '';
  }

  // Cheap signature of everything render() draws on top of the static layer.
  // Player is quantized to 1/8 px and ~1 degree so sub-pixel jitter does not repaint.
  _dirtySignature(state, bounds) {
    const p = state.player;
    let sig = `${this.canvas ? this.canvas.width : 0}|${this.size}`;
    if (p && typeof p.x === 'number' && typeof p.z === 'number') {
      const [px, py] = this._toCanvas(p.x, p.z, bounds);
      const yaw = Number.isFinite(p.yaw) ? p.yaw : Math.PI;
      sig += `|${Math.round(px * 8)},${Math.round(py * 8)},${Math.round(yaw * 50)}`;
    }
    const arrs = [
      state.cutBushes,
      state.worldGates,
      state.dungeonPortals,
      state.orbs,
      state.statics,
      state.storyNpcs,
      state.trainers,
    ];
    for (let a = 0; a < arrs.length; a++) {
      const arr = arrs[a];
      if (!Array.isArray(arr)) {
        sig += '|-';
        continue;
      }
      let h = 0;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e) continue;
        h += (e.x || 0) * 1.7 + (e.z || 0) * 2.3;
        if (e.cut || e.cleared || e.open || e.unlocked || e.collected || e.defeated) h += 1013.5;
      }
      sig += `|${arr.length}:${h.toFixed(2)}`;
    }
    return sig;
  }

  render(state, force = false) {
    if (!this.ctx || !state) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && this._lastDrawTime > 0 && now - this._lastDrawTime < 80) {
      return;
    }
    this._lastDrawTime = now;

    const ctx = this.ctx;
    const S = this.size;
    const bounds = this._resolveBounds(state.worldBounds);

    const staticKey = `${S}:${bounds.minX},${bounds.maxX},${bounds.minZ},${bounds.maxZ}`;
    const landmarksChanged =
      state.landmarks !== this._staticLandmarks ||
      (Array.isArray(state.landmarks) ? state.landmarks.length : 0) !== this._staticLandmarkCount;
    const staticDirty = Boolean(this.staticCanvas) && (this._staticKey !== staticKey || landmarksChanged);
    if (staticDirty) {
      this._staticKey = staticKey;
      this._buildStaticLayer(state, bounds);
    }

    // Stationary frame: identical player pose + entity sets + canvas size -> nothing to repaint.
    const sig = this._dirtySignature(state, bounds);
    if (!staticDirty && sig === this._lastSig) return;
    this._lastSig = sig;

    ctx.clearRect(0, 0, S, S);

    ctx.save();
    // Rounded square radar clip
    const r = 14;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(S - r, 0);
    ctx.quadraticCurveTo(S, 0, S, r);
    ctx.lineTo(S, S - r);
    ctx.quadraticCurveTo(S, S, S - r, S);
    ctx.lineTo(r, S);
    ctx.quadraticCurveTo(0, S, 0, S - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.clip();

    if (this.staticCanvas) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.staticCanvas, 0, 0, S, S);
      ctx.restore();
    }

    // Cut Bushes (uncut HM01 Cut obstacles)
    if (Array.isArray(state.cutBushes)) {
      for (const bush of state.cutBushes) {
        if (bush?.cut || bush?.cleared) continue;
        if (typeof bush?.x !== 'number' || typeof bush?.z !== 'number') continue;
        const [bx, by] = this._toCanvas(bush.x, bush.z, bounds);
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(bx, by, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Active World Progression Gates
    if (Array.isArray(state.worldGates)) {
      for (const gate of state.worldGates) {
        if (gate?.open || gate?.cleared || gate?.unlocked) continue;
        if (typeof gate?.x !== 'number' || typeof gate?.z !== 'number') continue;
        const [gx, gy] = this._toCanvas(gate.x, gate.z, bounds);
        const orientation = gate.orientation || WORLD_GATE_BY_ID.get(gate.id)?.orientation;
        const gw = orientation === 'ew' ? 2.6 : 4.8;
        const gh = orientation === 'ew' ? 4.8 : 2.6;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 0.9;
        ctx.fillRect(gx - gw * 0.5, gy - gh * 0.5, gw, gh);
        ctx.strokeRect(gx - gw * 0.5, gy - gh * 0.5, gw, gh);
      }
    }

    // Dungeon Portals
    if (Array.isArray(state.dungeonPortals)) {
      for (const dp of state.dungeonPortals) {
        if (typeof dp?.x !== 'number' || typeof dp?.z !== 'number') continue;
        const [dx, dy] = this._toCanvas(dp.x, dp.z, bounds);
        ctx.fillStyle = '#7c3aed';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Item Orbs
    if (Array.isArray(state.orbs)) {
      for (const orb of state.orbs) {
        const [ox, oy] = this._toCanvas(orb.x, orb.z, bounds);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(ox, oy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Static Encounters (Snorlax, Bird Trio, Mewtwo)
    if (Array.isArray(state.statics)) {
      for (const st of state.statics) {
        const [sx, sy] = this._toCanvas(st.x, st.z, bounds);
        ctx.fillStyle = st.isMewtwo ? '#f472b6' : '#38bdf8';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(sx, sy, st.isMewtwo ? 3.2 : 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Story NPCs & Uncollected Gift Pedestals
    if (Array.isArray(state.storyNpcs)) {
      for (const sn of state.storyNpcs) {
        if (sn.isPedestal && sn.collected) continue;
        if (typeof sn?.x !== 'number' || typeof sn?.z !== 'number') continue;
        const [sx, sy] = this._toCanvas(sn.x, sn.z, bounds);
        ctx.fillStyle = sn.isPedestal ? '#fde047' : '#22d3ee';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Trainers
    if (Array.isArray(state.trainers)) {
      for (const tr of state.trainers) {
        if (tr.defeated) continue;
        const [tx, ty] = this._toCanvas(tr.x, tr.z, bounds);
        ctx.fillStyle = tr.isBoss ? '#f59e0b' : '#f43f5e';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(tx, ty, tr.isBoss ? 2.7 : 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player directional triangle (North = -Z up)
    if (state.player && typeof state.player.x === 'number' && typeof state.player.z === 'number') {
      const [px, py] = this._toCanvas(state.player.x, state.player.z, bounds);
      const yaw = Number.isFinite(state.player.yaw) ? state.player.yaw : Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(Math.PI - yaw);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -6.0);
      ctx.lineTo(4.2, 4.0);
      ctx.lineTo(0, 2.0);
      ctx.lineTo(-4.2, 4.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // North badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(S * 0.5 - 7, 3, 14, 11);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', S * 0.5, 8.5);

    ctx.restore();
  }
}
