/** Procedural interior wall and floor textures (obsidian slate, checkered, wood, forest, packed dirt, cave, industrial) (split from ../interiorStyles.js) */
import * as THREE from 'three';
import { makeSeededRng, drawWrapped, roundedRectPath, getMemoizedProceduralTexture } from './materials.js';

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
