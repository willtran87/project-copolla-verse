/** Seamless procedural canvas textures for the pokered terrain mesh (grass, dirt, flagstone, rock path, turf, sand) (split from ../terrainRenderer.js) */
import * as THREE from 'three';

function createSeamlessCanvasTexture(drawFn) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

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

function createGrassTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(101);
    ctx.fillStyle = '#67ba50';
    ctx.fillRect(0, 0, size, size);

    // Soft sunlit meadow patches
    for (let i = 0; i < 64; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 14 + rng() * 24;
      const ry = 10 + rng() * 18;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(110, 194, 85, 0.42)' : 'rgba(96, 179, 76, 0.42)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Crisp stylized 3-blade grass tufts
    for (let i = 0; i < 88; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 4 + rng() * 4.5;
      const light = rng() > 0.4;
      drawWrapped(size, (ox, oy) => {
        const px = x + ox;
        const py = y + oy;
        ctx.strokeStyle = light ? '#7fd364' : '#53a341';
        ctx.lineWidth = 1.35;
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

    // Tiny clover flecks
    for (let i = 0; i < 36; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? '#88dc6c' : '#58a845';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  });
}

function createDirtTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(202);
    ctx.fillStyle = '#d4ac66';
    ctx.fillRect(0, 0, size, size);

    // Richer compacted earth warmth variation
    for (let i = 0; i < 64; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 14 + rng() * 26;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(232, 200, 136, 0.52)' : 'rgba(176, 136, 76, 0.44)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(x + ox, y + oy, r, r * 0.72, 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Crisp pebble grain
    for (let i = 0; i < 165; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 1.1 + rng() * 2.1;
      const ry = 0.8 + rng() * 1.4;
      const rot = rng() * Math.PI;
      const dark = rng() > 0.38;
      drawWrapped(size, (ox, oy) => {
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.fillStyle = dark ? '#9e7840' : '#c49b5d';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (rx > 2.0) {
          ctx.fillStyle = 'rgba(246, 226, 176, 0.62)';
          ctx.beginPath();
          ctx.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.4, ry * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }
  });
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

function createFlagstoneTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(303);
    // Crisp recessed mortar grout
    ctx.fillStyle = '#928a7b';
    ctx.fillRect(0, 0, size, size);

    // 2x2 running-bond town flagstones (aligned per tile)
    const rows = 2;
    const cols = 2;
    const cellW = size / cols;
    const cellH = size / rows;
    const gap = 6;

    const shades = ['#ece7dc', '#f1ede3', '#e4ded0', '#eae4d8'];
    for (let r = 0; r < rows; r++) {
      const offsetX = r % 2 === 1 ? cellW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const sx = c * cellW + offsetX + gap * 0.5;
        const sy = r * cellH + gap * 0.5;
        const sw = cellW - gap;
        const sh = cellH - gap;
        const shade = shades[(r * 3 + ((c + 4) % 4)) % shades.length];

        ctx.fillStyle = shade;
        roundedRectPath(ctx, sx, sy, sw, sh, 8);
        ctx.fill();

        // Crisp top-left highlight & bottom-right bevel
        ctx.strokeStyle = '#faf7f0';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + sh - 8);
        ctx.lineTo(sx + 8, sy + 8);
        ctx.lineTo(sx + sw - 8, sy + 8);
        ctx.stroke();

        ctx.strokeStyle = '#bfb6a4';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(sx + sw - 6, sy + 10);
        ctx.lineTo(sx + sw - 6, sy + sh - 6);
        ctx.lineTo(sx + 10, sy + sh - 6);
        ctx.stroke();
      }
    }

    // Subtle limestone speckles
    for (let i = 0; i < 90; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(146, 138, 123, 0.24)' : 'rgba(255, 253, 248, 0.36)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 2, 2);
      });
    }
  });
}

function createRockPathTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(404);
    ctx.fillStyle = '#bcb6a8';
    ctx.fillRect(0, 0, size, size);

    // Crushed highland slate & gravel chips
    for (let i = 0; i < 72; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 8 + rng() * 14;
      const ry = 6 + rng() * 10;
      const rot = rng() * Math.PI;
      const col = rng() > 0.48 ? '#c8c2b4' : '#aea89b';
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
        ctx.strokeStyle = 'rgba(130, 124, 112, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      });
    }

    // Fine highland grit
    for (let i = 0; i < 120; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.5 ? '#d6d0c4' : '#969083';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 2.2, 2.2);
      });
    }
  });
}

function createTurfTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(505);
    ctx.fillStyle = '#1c5a25';
    ctx.fillRect(0, 0, size, size);

    // Deep dappled emerald foliage pockets
    for (let i = 0; i < 84; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 9 + rng() * 18;
      ctx.fillStyle = rng() > 0.45 ? 'rgba(17, 64, 24, 0.62)' : 'rgba(42, 118, 48, 0.48)';
      drawWrapped(size, (ox, oy) => {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Dense 5-blade tall wild grass tufts
    for (let i = 0; i < 145; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 5.5 + rng() * 6.0;
      const highlight = rng() > 0.38;
      drawWrapped(size, (ox, oy) => {
        const px = x + ox;
        const py = y + oy;
        ctx.strokeStyle = highlight ? '#3aa145' : '#14441b';
        ctx.lineWidth = 1.75;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 3.6, py - h * 0.68);
        ctx.moveTo(px, py);
        ctx.lineTo(px - 1.8, py - h * 0.92);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 0.2, py - h);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 2.0, py - h * 0.88);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 3.8, py - h * 0.64);
        ctx.stroke();
      });
    }
  });
}

function createSandTexture() {
  return createSeamlessCanvasTexture((ctx, size) => {
    const rng = makeSeededRng(606);
    ctx.fillStyle = '#edd9a2';
    ctx.fillRect(0, 0, size, size);

    // Periodic wind-rippled beach sand waves
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 4) {
        const wave = Math.sin((y / size) * Math.PI * 8 + Math.sin((x / size) * Math.PI * 4) * 1.1);
        if (wave > 0.35) {
          ctx.fillStyle = 'rgba(246, 231, 186, 0.42)';
          ctx.fillRect(x, y, 4, 2);
        } else if (wave < -0.45) {
          ctx.fillStyle = 'rgba(222, 198, 138, 0.36)';
          ctx.fillRect(x, y, 4, 2);
        }
      }
    }

    // Fine warm sand & shell grains
    for (let i = 0; i < 110; i++) {
      const x = rng() * size;
      const y = rng() * size;
      ctx.fillStyle = rng() > 0.4 ? 'rgba(214, 188, 128, 0.6)' : 'rgba(252, 243, 214, 0.65)';
      drawWrapped(size, (ox, oy) => {
        ctx.fillRect(x + ox, y + oy, 2, 1.5);
      });
    }
  });
}

// Module-level cache: the 6 procedural 256x256 terrain textures are identical for
// every call, so draw them once and share the GPU textures across meshes.
let sharedTerrainTextures = null;

function getSharedTerrainTextures() {
  if (!sharedTerrainTextures) {
    const textures = {
      grassTex: createGrassTexture(),
      dirtTex: createDirtTexture(),
      flagstoneTex: createFlagstoneTexture(),
      rockPathTex: createRockPathTexture(),
      turfTex: createTurfTexture(),
      sandTex: createSandTexture(),
    };
    for (const tex of Object.values(textures)) tex.userData.shared = true;
    sharedTerrainTextures = textures;
  }
  return sharedTerrainTextures;
}

export { getSharedTerrainTextures };
