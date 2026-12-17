import {
  WORLD_BOUNDS,
  KANTO_MAINLAND_POLY,
  KANTO_ISLANDS,
  KANTO_TOWNS,
  KANTO_BRIDGES,
  KANTO_ROADS,
  KANTO_SEA_ROUTES,
} from '../data/kantoMapData.js';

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
    const minX = bounds?.minX ?? WORLD_BOUNDS.minX;
    const maxX = bounds?.maxX ?? WORLD_BOUNDS.maxX;
    const minZ = bounds?.minZ ?? WORLD_BOUNDS.minZ;
    const maxZ = bounds?.maxZ ?? WORLD_BOUNDS.maxZ;
    const cx = pad + ((x - minX) / (maxX - minX)) * span;
    const cy = pad + ((z - minZ) / (maxZ - minZ)) * span;
    return [cx, cy];
  }

  _toRadius(r, bounds) {
    const pad = 6;
    const span = this.size - pad * 2;
    const minX = bounds?.minX ?? WORLD_BOUNDS.minX;
    const maxX = bounds?.maxX ?? WORLD_BOUNDS.maxX;
    return Math.max(2.5, (r / (maxX - minX)) * span);
  }

  _zoneBiomeColor(biome, alpha = 0.62) {
    if (biome === 'ember') return `rgba(234, 88, 12, ${alpha})`;
    if (biome === 'frost') return `rgba(139, 92, 246, ${alpha})`;
    if (biome === 'cave') return `rgba(99, 102, 241, ${alpha * 0.9})`;
    if (biome === 'rock') return `rgba(161, 98, 7, ${alpha * 0.9})`;
    if (biome === 'water') return `rgba(56, 189, 248, ${alpha})`;
    return `rgba(21, 128, 61, ${alpha})`;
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

    // Clip interior regional biomes & river channels to mainland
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

    // Cerulean River & Cerulean Cave moat
    const [ccx, ccy] = this._toCanvas(21, -93, bounds);
    const [crx, cry] = this._toCanvas(33, -84, bounds);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, this._toRadius(5.5, bounds));
    ctx.beginPath();
    ctx.moveTo(crx, cry);
    ctx.lineTo(ccx, ccy);
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(ccx, ccy, this._toRadius(11.5, bounds), 0, Math.PI * 2);
    ctx.fill();

    // Power Plant River channel & moat (Route 10)
    const [ppx, ppy] = this._toCanvas(105, -50, bounds);
    const [r10x, r10y] = this._toCanvas(93, -58, bounds);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = Math.max(3, this._toRadius(5.2, bounds));
    ctx.beginPath();
    ctx.moveTo(r10x, r10y);
    ctx.lineTo(ppx, ppy);
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(ppx, ppy, this._toRadius(10.5, bounds), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 3. Kanto Islands (Cinnabar, Seafoam, Silence Peninsula, Cerulean Cave Isle, Power Plant Isle)
    for (const isl of KANTO_ISLANDS) {
      const [cx, cy] = this._toCanvas(isl.x, isl.z, bounds);
      const r = this._toRadius(isl.radius, bounds);
      ctx.fillStyle = isl.color || '#489b4c';
      ctx.strokeStyle = '#e7d7a7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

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

    // 4. Surf Sea Routes (dashed cyan corridors — Routes 19-21, Cerulean River, Route 10 River)
    const seaRoutes =
      Array.isArray(state.seaRoutes) && state.seaRoutes.length ? state.seaRoutes : KANTO_SEA_ROUTES;
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([3.5, 2.5]);
    for (const sr of seaRoutes) {
      if (!sr.points || sr.points.length < 2) continue;
      ctx.beginPath();
      sr.points.forEach(([sx, sz], i) => {
        const [px, py] = this._toCanvas(sx, sz, bounds);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.restore();

    // 5. Authentic Kanto Land Roads
    const roads = Array.isArray(state.roads) && state.roads.length ? state.roads : KANTO_ROADS;
    ctx.strokeStyle = '#dec89a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    for (const road of roads) {
      if (!road.points || road.points.length < 2) continue;
      ctx.beginPath();
      road.points.forEach(([rx, rz], i) => {
        const [px, py] = this._toCanvas(rx, rz, bounds);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // 6. Genuine Wooden Bridges & Boardwalks
    const bridges =
      Array.isArray(state.bridges) && state.bridges.length ? state.bridges : KANTO_BRIDGES;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const bridge of bridges) {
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

    // 7. Kanto Town Squares
    ctx.fillStyle = '#e5dcc5';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 0.9;
    for (const town of KANTO_TOWNS) {
      const [tx, ty] = this._toCanvas(town.x, town.z, bounds);
      const side = Math.max(4.5, this._toRadius(town.r || 10.5, bounds) * 1.05);
      ctx.fillRect(tx - side * 0.5, ty - side * 0.5, side, side);
      ctx.strokeRect(tx - side * 0.5, ty - side * 0.5, side, side);
    }

    // 8. Tall Grass & Wild Encounter Zones (including explicit grassPatches)
    if (Array.isArray(state.zones)) {
      for (const z of state.zones) {
        const patches = Array.isArray(z.grassPatches) ? z.grassPatches : [];
        if (patches.length > 0) {
          ctx.fillStyle = this._zoneBiomeColor(z.biome, 0.72);
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 0.6;
          for (const p of patches) {
            const [x0, y0] = this._toCanvas(p.x - p.hw, p.z - p.hd, bounds);
            const [x1, y1] = this._toCanvas(p.x + p.hw, p.z + p.hd, bounds);
            const pw = Math.max(3, x1 - x0);
            const ph = Math.max(3, y1 - y0);
            ctx.fillRect(x0, y0, pw, ph);
            ctx.strokeRect(x0, y0, pw, ph);
          }
        } else if (typeof z.x === 'number' && typeof z.z === 'number') {
          const [zx, zy] = this._toCanvas(z.x, z.z, bounds);
          const zr = Math.max(3.6, this._toRadius(z.radius || 6, bounds));
          ctx.fillStyle = this._zoneBiomeColor(z.biome, 0.54);
          ctx.beginPath();
          ctx.arc(zx, zy, zr, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.24)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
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
    const bounds = state.worldBounds || WORLD_BOUNDS;

    const staticKey = `${S}:${bounds.minX},${bounds.maxX},${bounds.minZ},${bounds.maxZ}:${state.roads?.length || 0}:${state.bridges?.length || 0}:${state.seaRoutes?.length || 0}:${state.zones?.length || 0}`;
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

    // Cut Bushes (uncut HM01 Cut obstacles)
    if (Array.isArray(state.cutBushes)) {
      for (const bush of state.cutBushes) {
        if (bush?.cut || bush?.cleared) continue;
        if (typeof bush?.x !== 'number' || typeof bush?.z !== 'number') continue;
        const [bx, by] = this._toCanvas(bush.x, bush.z, bounds);
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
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
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.0;
        ctx.fillRect(gx - 2.6, gy - 1.4, 5.2, 2.8);
        ctx.strokeRect(gx - 2.6, gy - 1.4, 5.2, 2.8);
      }
    }

    // Dungeon Portals
    if (Array.isArray(state.dungeonPortals)) {
      for (const dp of state.dungeonPortals) {
        if (typeof dp?.x !== 'number' || typeof dp?.z !== 'number') continue;
        const [dx, dy] = this._toCanvas(dp.x, dp.z, bounds);
        ctx.fillStyle = '#7c3aed';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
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
        } else if (lm.kind === 'lab' || lm.kind === 'museum') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx - 3.5, ly - 3, 7, 6);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 0.9;
          ctx.strokeRect(lx - 3.5, ly - 3, 7, 6);
        } else if (lm.kind === 'house' || lm.kind === 'shop' || lm.kind === 'corner') {
          ctx.fillStyle = lm.kind === 'corner' ? '#f43f5e' : lm.kind === 'shop' ? '#14b8a6' : '#fb923c';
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
        } else if (lm.kind === 'cave' || lm.kind === 'underground') {
          ctx.fillStyle = '#57534e';
          ctx.strokeStyle = '#e7e5e4';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(lx, ly, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (lm.kind === 'ship') {
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.0;
          ctx.fillRect(lx - 3.5, ly - 2.2, 7, 4.4);
          ctx.strokeRect(lx - 3.5, ly - 2.2, 7, 4.4);
        } else if (lm.kind === 'gym' || lm.kind === 'dojo') {
          ctx.fillStyle = lm.kind === 'dojo' ? '#fb923c' : '#facc15';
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
