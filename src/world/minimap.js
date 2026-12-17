const DEFAULT_BOUNDS = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };

const KANTO_MAINLAND_POLY = [
  [-116, -112],
  [-90, -112],
  [-65, -108],
  [20, -108],
  [65, -112],
  [114, -106],
  [114, 28],
  [96, 32],
  [82, 32],
  [68, 28],
  [48, 26],
  [23, 28],
  [20, 52],
  [20, 68],
  [44, 72],
  [54, 83],
  [-28, 84],
  [-48, 76],
  [-50, 24],
  [-54, 20],
  [-65, 42],
  [-64, 62],
  [-90, 62],
  [-95, 40],
  [-96, 16],
  [-115, 16],
];

const KANTO_TOWN_MARKERS = [
  { x: -77, z: 49, w: 12, h: 10 },  // Pallet Town
  { x: -77, z: 7, w: 13, h: 11 },   // Viridian City
  { x: -77, z: -63, w: 13, h: 11 }, // Pewter City
  { x: 35, z: -77, w: 13, h: 10 },  // Cerulean City
  { x: 35, z: -35, w: 14, h: 12 },  // Saffron City
  { x: 35, z: 21, w: 13, h: 10 },   // Vermilion City
  { x: -7, z: -35, w: 15, h: 12 },  // Celadon City
  { x: 91, z: -35, w: 10, h: 10 },  // Lavender Town
  { x: 7, z: 77, w: 13, h: 10 },    // Fuchsia City
  { x: -77, z: 105, w: 14, h: 10 }, // Cinnabar Island
  { x: -105, z: -77, w: 12, h: 12 },// Indigo Plateau
];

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

    if (this.canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

  _toCanvas(x, z, bounds) {
    const pad = 6;
    const span = this.size - pad * 2;
    const minX = bounds?.minX ?? DEFAULT_BOUNDS.minX;
    const maxX = bounds?.maxX ?? DEFAULT_BOUNDS.maxX;
    const minZ = bounds?.minZ ?? DEFAULT_BOUNDS.minZ;
    const maxZ = bounds?.maxZ ?? DEFAULT_BOUNDS.maxZ;
    const cx = pad + ((x - minX) / (maxX - minX)) * span;
    const cy = pad + ((z - minZ) / (maxZ - minZ)) * span;
    return [cx, cy];
  }

  _toRadius(r, bounds) {
    const pad = 6;
    const span = this.size - pad * 2;
    const minX = bounds?.minX ?? DEFAULT_BOUNDS.minX;
    const maxX = bounds?.maxX ?? DEFAULT_BOUNDS.maxX;
    return Math.max(2.5, (r / (maxX - minX)) * span);
  }

  _buildStaticLayer(state, bounds) {
    if (!this.staticCtx) return;
    const ctx = this.staticCtx;
    const S = this.size;

    ctx.clearRect(0, 0, S, S);

    // 1. Coastal Kanto Ocean base
    const seaGrad = ctx.createLinearGradient(0, 0, 0, S);
    seaGrad.addColorStop(0, '#1e4e79');
    seaGrad.addColorStop(0.55, '#0e6ca8');
    seaGrad.addColorStop(1, '#0c4a78');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, S, S);

    // 2. Kanto Mainland landmass (green heartland)
    ctx.save();
    ctx.fillStyle = '#489b4c';
    ctx.strokeStyle = '#e7d7a7';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    KANTO_MAINLAND_POLY.forEach(([mx, mz], idx) => {
      const [px, py] = this._toCanvas(mx, mz, bounds);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Clip interior regional biomes to mainland
    ctx.clip();

    // Northern Mountain Rim & Mt. Moon / Rock Tunnel highlands
    const [, zMtnEdge] = this._toCanvas(0, -68, bounds);
    const mtnGrad = ctx.createLinearGradient(0, 0, 0, zMtnEdge);
    mtnGrad.addColorStop(0, '#64748b');
    mtnGrad.addColorStop(0.55, '#78716c');
    mtnGrad.addColorStop(1, 'rgba(120, 113, 108, 0)');
    ctx.fillStyle = mtnGrad;
    ctx.fillRect(0, 0, S, zMtnEdge);

    // Indigo Plateau / Victory Road alpine strip (west)
    const [xIndigo] = this._toCanvas(-92, 0, bounds);
    const [, zIndigoBot] = this._toCanvas(0, 12, bounds);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.72)';
    ctx.fillRect(0, 0, xIndigo, zIndigoBot);

    // Viridian Forest deep emerald
    const [vfx, vfy] = this._toCanvas(-77, -38, bounds);
    const vfr = this._toRadius(14, bounds);
    ctx.fillStyle = 'rgba(21, 128, 61, 0.65)';
    ctx.beginPath();
    ctx.arc(vfx, vfy, vfr, 0, Math.PI * 2);
    ctx.fill();

    // Safari Zone lush heartland reserve
    const [sfx, sfy] = this._toCanvas(7, 58, bounds);
    const sfr = this._toRadius(14, bounds);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.45)';
    ctx.beginPath();
    ctx.arc(sfx, sfy, sfr, 0, Math.PI * 2);
    ctx.fill();

    // Cerulean Cave moat & island highlight
    const [ccx, ccy] = this._toCanvas(21, -92, bounds);
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(ccx, ccy, this._toRadius(11.5, bounds), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d5e8c';
    ctx.beginPath();
    ctx.arc(ccx, ccy, this._toRadius(8.2, bounds), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 3. Southern & Eastern Kanto Islands
    const drawIsland = (ix, iz, rad, fill, stroke = '#e7d7a7') => {
      const [cx, cy] = this._toCanvas(ix, iz, bounds);
      const r = this._toRadius(rad, bounds);
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawIsland(-77, 105, 14.0, '#7c3f34'); // Cinnabar Island (volcanic)
    drawIsland(-38, 105, 11.0, '#cbd5e1'); // Seafoam Islands (icy)
    drawIsland(77, 56, 10.5, '#489b4c');   // Silence Bridge Peninsula

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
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

    // 4. Roads
    if (Array.isArray(state.roads)) {
      ctx.strokeStyle = '#dec89a';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.8;
      for (const road of state.roads) {
        if (!road.points || road.points.length < 2) continue;
        ctx.beginPath();
        road.points.forEach(([rx, rz], i) => {
          const [px, py] = this._toCanvas(rx, rz, bounds);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    }

    // 5. Coastal Boardwalks & Sea Bridges
    if (Array.isArray(state.bridges)) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const bridge of state.bridges) {
        if (!bridge.points || bridge.points.length < 2) continue;
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        bridge.points.forEach(([bx, bz], i) => {
          const [px, py] = this._toCanvas(bx, bz, bounds);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }

    // 6. Kanto Town Squares
    ctx.fillStyle = '#e5dcc5';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 0.8;
    for (const tm of KANTO_TOWN_MARKERS) {
      const [tx, ty] = this._toCanvas(tm.x, tm.z, bounds);
      const tw = Math.max(4, this._toRadius(tm.w * 0.5, bounds) * 2);
      const th = Math.max(4, this._toRadius(tm.h * 0.5, bounds) * 2);
      ctx.fillRect(tx - tw * 0.5, ty - th * 0.5, tw, th);
      ctx.strokeRect(tx - tw * 0.5, ty - th * 0.5, tw, th);
    }

    // 7. Tall Grass Wild Zones (22 Kanto zones)
    if (Array.isArray(state.zones)) {
      for (const z of state.zones) {
        const [zx, zy] = this._toCanvas(z.x, z.z, bounds);
        const zr = Math.max(3.6, this._toRadius(z.radius, bounds));
        ctx.fillStyle =
          z.biome === 'ember'
            ? 'rgba(234, 88, 12, 0.5)'
            : z.biome === 'frost'
            ? 'rgba(139, 92, 246, 0.5)'
            : z.biome === 'cave'
            ? 'rgba(99, 102, 241, 0.45)'
            : z.biome === 'rock'
            ? 'rgba(161, 98, 7, 0.48)'
            : z.biome === 'water'
            ? 'rgba(56, 189, 248, 0.5)'
            : 'rgba(21, 128, 61, 0.62)';
        ctx.beginPath();
        ctx.arc(zx, zy, zr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.24)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
  }

  render(state, force = false) {
    if (!this.ctx || !state) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && this._lastDrawTime > 0 && now - this._lastDrawTime < 55) {
      return;
    }
    this._lastDrawTime = now;

    const ctx = this.ctx;
    const S = this.size;
    const bounds = state.worldBounds || DEFAULT_BOUNDS;

    const staticKey = `${S}:${bounds.minX},${bounds.maxX},${bounds.minZ},${bounds.maxZ}:${state.roads?.length || 0}:${state.bridges?.length || 0}:${state.zones?.length || 0}`;
    if (this.staticCanvas && this._staticKey !== staticKey) {
      this._staticKey = staticKey;
      this._buildStaticLayer(state, bounds);
    }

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
      ctx.drawImage(this.staticCanvas, 0, 0, S, S);
    }

    // Item Orbs
    if (Array.isArray(state.orbs)) {
      for (const orb of state.orbs) {
        const [ox, oy] = this._toCanvas(orb.x, orb.z, bounds);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Static Encounters (Snorlax, Bird Trio, Mewtwo)
    if (Array.isArray(state.statics)) {
      for (const st of state.statics) {
        const [sx, sy] = this._toCanvas(st.x, st.z, bounds);
        ctx.fillStyle = st.isMewtwo ? '#f472b6' : '#38bdf8';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, st.isMewtwo ? 3.5 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Landmarks
    if (Array.isArray(state.landmarks)) {
      for (const lm of state.landmarks) {
        if (typeof lm?.x !== 'number' || typeof lm?.z !== 'number') continue;
        const [lx, ly] = this._toCanvas(lm.x, lm.z, bounds);
        if (lm.kind === 'center') {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(lx - 3, ly - 3, 6, 6);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(lx - 0.8, ly - 2.1, 1.6, 4.2);
          ctx.fillRect(lx - 2.1, ly - 0.8, 4.2, 1.6);
        } else if (lm.kind === 'mart') {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(lx - 3, ly - 3, 6, 6);
          ctx.fillStyle = '#bfdbfe';
          ctx.fillRect(lx - 1.5, ly - 1.5, 3, 3);
        } else if (lm.kind === 'lab') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx - 3.5, ly - 3, 7, 6);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(lx - 3.5, ly - 3, 7, 6);
        } else if (lm.kind === 'house') {
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(lx - 2.4, ly - 2.4, 4.8, 4.8);
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(lx - 2.4, ly - 2.4, 4.8, 4.8);
        } else if (lm.kind === 'tower') {
          ctx.fillStyle = '#7c3aed';
          ctx.fillRect(lx - 3, ly - 3.5, 6, 7);
          ctx.strokeStyle = '#ddd6fe';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(lx - 3, ly - 3.5, 6, 7);
        } else if (lm.kind === 'gym') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#713f12';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 4.2);
          ctx.lineTo(lx + 3.4, ly);
          ctx.lineTo(lx, ly + 4.2);
          ctx.lineTo(lx - 3.4, ly);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (lm.kind === 'summit') {
          ctx.fillStyle = '#a855f7';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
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
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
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
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(tx, ty, tr.isBoss ? 3.0 : 2.2, 0, Math.PI * 2);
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
