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
    const minX = bounds?.minX ?? -98;
    const maxX = bounds?.maxX ?? 98;
    const minZ = bounds?.minZ ?? -98;
    const maxZ = bounds?.maxZ ?? 98;
    const cx = pad + ((x - minX) / (maxX - minX)) * span;
    const cy = pad + ((z - minZ) / (maxZ - minZ)) * span;
    return [cx, cy];
  }

  _buildStaticLayer(state, bounds) {
    if (!this.staticCtx) return;
    const ctx = this.staticCtx;
    const S = this.size;

    ctx.clearRect(0, 0, S, S);

    // Base Meadow background
    ctx.fillStyle = '#3b7d3e';
    ctx.fillRect(0, 0, S, S);

    // Biome regions
    const [, zNorthEdge] = this._toCanvas(0, -32, bounds);
    const [xWestEdge] = this._toCanvas(-16, 0, bounds);
    const [xEastEdge] = this._toCanvas(16, 0, bounds);
    const [, zSouthVillage] = this._toCanvas(0, 12, bounds);

    // Route 1: Verdant Meadow (West)
    ctx.fillStyle = '#4c994a';
    ctx.fillRect(0, zNorthEdge * 0.85, xWestEdge, S);

    // Route 2: Ember Badlands (East)
    ctx.fillStyle = '#a85132';
    ctx.fillRect(xEastEdge, zNorthEdge * 0.85, S - xEastEdge, S);

    // Route 3: Frost & Mystic Pass (North)
    const frostGrad = ctx.createLinearGradient(0, 0, 0, zNorthEdge);
    frostGrad.addColorStop(0, '#c4b5fd');
    frostGrad.addColorStop(0.5, '#93c5fd');
    frostGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = frostGrad;
    ctx.fillRect(0, 0, S, zNorthEdge);

    // Copolla Village Plaza
    ctx.fillStyle = '#65b359';
    ctx.fillRect(xWestEdge, zNorthEdge, xEastEdge - xWestEdge, zSouthVillage - zNorthEdge);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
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

    // Roads
    if (Array.isArray(state.roads)) {
      ctx.strokeStyle = '#d8c296';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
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

    // Pond on Route 1
    if (state.pond) {
      const [px, py] = this._toCanvas(state.pond.x, state.pond.z, bounds);
      const pr = Math.max(4, (state.pond.radius / (bounds.maxX - bounds.minX)) * S);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.15, pr * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Tall Grass Wild Zones
    if (Array.isArray(state.zones)) {
      for (const z of state.zones) {
        const [zx, zy] = this._toCanvas(z.x, z.z, bounds);
        const zr = Math.max(4.5, (z.radius / (bounds.maxX - bounds.minX)) * S);
        ctx.fillStyle =
          z.biome === 'ember'
            ? 'rgba(234, 88, 12, 0.45)'
            : z.biome === 'frost'
            ? 'rgba(139, 92, 246, 0.45)'
            : 'rgba(22, 101, 52, 0.55)';
        ctx.beginPath();
        ctx.arc(zx, zy, zr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 0.8;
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
    const bounds = state.worldBounds || { minX: -98, maxX: 98, minZ: -98, maxZ: 98 };

    const staticKey = `${S}:${bounds.minX},${bounds.maxX},${bounds.minZ},${bounds.maxZ}:${state.roads?.length || 0}:${state.zones?.length || 0}:${state.pond ? 1 : 0}`;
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
        ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Landmarks
    if (Array.isArray(state.landmarks)) {
      for (const lm of state.landmarks) {
        const [lx, ly] = this._toCanvas(lm.x, lm.z, bounds);
        if (lm.kind === 'center') {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(lx - 4, ly - 4, 8, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(lx - 1, ly - 2.8, 2, 5.6);
          ctx.fillRect(lx - 2.8, ly - 1, 5.6, 2);
        } else if (lm.kind === 'mart') {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(lx - 4, ly - 4, 8, 8);
          ctx.fillStyle = '#bfdbfe';
          ctx.fillRect(lx - 2, ly - 2, 4, 4);
        } else if (lm.kind === 'lab') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(lx - 4.5, ly - 4, 9, 8);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1;
          ctx.strokeRect(lx - 4.5, ly - 4, 9, 8);
        } else if (lm.kind === 'gym') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#713f12';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 5.5);
          ctx.lineTo(lx + 4.5, ly);
          ctx.lineTo(lx, ly + 5.5);
          ctx.lineTo(lx - 4.5, ly);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (lm.kind === 'summit') {
          ctx.fillStyle = '#f472b6';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Trainers
    if (Array.isArray(state.trainers)) {
      for (const tr of state.trainers) {
        if (tr.defeated) continue;
        const [tx, ty] = this._toCanvas(tr.x, tr.z, bounds);
        ctx.fillStyle = tr.isBoss ? '#f59e0b' : '#f43f5e';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx, ty, tr.isBoss ? 3.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player directional triangle
    if (state.player) {
      const [px, py] = this._toCanvas(state.player.x, state.player.z, bounds);
      const yaw = state.player.yaw ?? Math.PI;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI - yaw);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -6.2);
      ctx.lineTo(4.4, 4.2);
      ctx.lineTo(0, 2.2);
      ctx.lineTo(-4.4, 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // North badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.fillRect(S * 0.5 - 7, 3, 14, 11);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', S * 0.5, 8.5);

    ctx.restore();
  }
}
