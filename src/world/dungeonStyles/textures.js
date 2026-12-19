/** Procedural canvas textures for dungeon biomes (forest, cavern, ship, facility, water, carpets) (split from ../dungeonStyles.js) */
import { makeSeededRng, drawWrapped, roundedRectPath, hexToCss, createProceduralTex } from './core.js';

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

export { texForestTurf, texForestDirtTrail, texCavernStone, texCavernPath, texShipPlanks, texArchitecturalTile, texPaneledWall, texRippledWater, texExitMat, texRoyalCarpet, texShipCarpetRunner };
