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

function buildGridChunkGeometry({
  width,
  depth,
  segX,
  segZ,
  vyGrid,
  ix0,
  ix1,
  iz0,
  iz1,
  computeTriShade = null,
  shouldEmitQuad = null,
}) {
  const cols = segX + 1;
  const segW = width / segX;
  const segH = depth / segZ;
  const halfW = width * 0.5;
  const halfH = depth * 0.5;

  const cellX = ix1 - ix0;
  const cellZ = iz1 - iz0;
  let quadCount = cellX * cellZ;
  if (shouldEmitQuad) {
    quadCount = 0;
    for (let gz = iz0; gz < iz1; gz++) {
      for (let gx = ix0; gx < ix1; gx++) {
        if (shouldEmitQuad(gx, gz)) quadCount++;
      }
    }
  }
  const vertCount = quadCount * 6;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = computeTriShade ? new Float32Array(vertCount * 3) : null;

  let pOff = 0;
  let uOff = 0;
  let cOff = 0;

  const writeTri = (gx0, gz0, gx1, gz1, gx2, gz2) => {
    const x0 = gx0 * segW - halfW;
    const z0 = gz0 * segH - halfH;
    const y0 = vyGrid[gz0 * cols + gx0];

    const x1 = gx1 * segW - halfW;
    const z1 = gz1 * segH - halfH;
    const y1 = vyGrid[gz1 * cols + gx1];

    const x2 = gx2 * segW - halfW;
    const z2 = gz2 * segH - halfH;
    const y2 = vyGrid[gz2 * cols + gx2];

    positions[pOff] = x0;
    positions[pOff + 1] = y0;
    positions[pOff + 2] = z0;
    positions[pOff + 3] = x1;
    positions[pOff + 4] = y1;
    positions[pOff + 5] = z1;
    positions[pOff + 6] = x2;
    positions[pOff + 7] = y2;
    positions[pOff + 8] = z2;
    pOff += 9;

    uvs[uOff] = gx0 / segX;
    uvs[uOff + 1] = 1 - gz0 / segZ;
    uvs[uOff + 2] = gx1 / segX;
    uvs[uOff + 3] = 1 - gz1 / segZ;
    uvs[uOff + 4] = gx2 / segX;
    uvs[uOff + 5] = 1 - gz2 / segZ;
    uOff += 6;

    if (colors) {
      const shade = computeTriShade((x0 + x1 + x2) / 3, (z0 + z1 + z2) / 3);
      for (let v = 0; v < 9; v++) {
        colors[cOff + v] = shade;
      }
      cOff += 9;
    }
  };

  for (let gz = iz0; gz < iz1; gz++) {
    for (let gx = ix0; gx < ix1; gx++) {
      if (shouldEmitQuad && !shouldEmitQuad(gx, gz)) continue;
      writeTri(gx, gz, gx, gz + 1, gx + 1, gz);
      writeTri(gx, gz + 1, gx + 1, gz + 1, gx + 1, gz);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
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

// Shared classification of coastal ocean VOID vs inland woodland VOID and small enclosed inland ponds.
// Keeps legitimate coastal waters (Vermilion Harbor, Route 12/13/19/20/21, Cinnabar Sea,
// Cerulean River, Route 24/25 Sea) intact while restoring lush continental ground around inland routes.
function computeOceanVoidMask({ POKERED_W, POKERED_H, TILE_CODES, getPokeredTile }) {
  const count = POKERED_W * POKERED_H;
  const oceanVoid = new Uint8Array(count);
  const vis = new Uint8Array(count);
  const queueX = [];
  const queueZ = [];

  const isOceanAllowed = (x, z) => {
    if (z >= 296) return true;                        // Southern sea (south of Fuchsia/Route 15/18)
    if (x <= 49 && z >= 188) return true;             // Western sea (south of Route 22, west of Pallet/Route 21/Cinnabar)
    if (x >= 50 && x <= 109 && z >= 248) return true; // Pallet south shore / Route 21 / west of Cycling Road
    if (x >= 220 && z >= 210) return true;            // Vermilion Harbor bay & Route 12/13/14 ocean
    if (x >= 325 && z >= 134) return true;            // East bay (Route 12 coast)
    if (x >= 245 && z <= 43) return true;             // Northeast cape sea (Route 24/25)
    return false;
  };

  const pushSeed = (x, z) => {
    if (x < 0 || x >= POKERED_W || z < 0 || z >= POKERED_H) return;
    const i = z * POKERED_W + x;
    if (vis[i] || !isOceanAllowed(x, z)) return;
    const c = getPokeredTile(x, z);
    if (c !== TILE_CODES.VOID && c !== TILE_CODES.WATER) return;
    vis[i] = 1;
    if (c === TILE_CODES.VOID) oceanVoid[i] = 1;
    queueX.push(x);
    queueZ.push(z);
  };

  for (let x = 0; x < POKERED_W; x++) {
    pushSeed(x, POKERED_H - 1);
    pushSeed(x, 0);
  }
  for (let z = 0; z < POKERED_H; z++) {
    pushSeed(0, z);
    pushSeed(POKERED_W - 1, z);
  }
  // Seed Vermilion Harbor bay and western Route 20/21 open sea explicitly
  pushSeed(235, 220);
  pushSeed(80, 300);

  const dxs = [1, -1, 0, 0];
  const dzs = [0, 0, 1, -1];
  let head = 0;
  while (head < queueX.length) {
    const cx = queueX[head];
    const cz = queueZ[head];
    head++;
    for (let k = 0; k < 4; k++) {
      const nx = cx + dxs[k];
      const nz = cz + dzs[k];
      if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
      const ni = nz * POKERED_W + nx;
      if (vis[ni] || !isOceanAllowed(nx, nz)) continue;
      const nc = getPokeredTile(nx, nz);
      if (nc === TILE_CODES.VOID || nc === TILE_CODES.WATER) {
        vis[ni] = 1;
        if (nc === TILE_CODES.VOID) oceanVoid[ni] = 1;
        queueX.push(nx);
        queueZ.push(nz);
      }
    }
  }

  // Detect small enclosed inland WATER basins (Celadon central pond, Fuchsia Safari Zoo pens,
  // Viridian pond, Route 6/22/25 ponds) distinct from coastal oceans & large rivers.
  const inlandPondWater = new Uint8Array(count);
  const wVis = new Uint8Array(count);
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const startIdx = tz * POKERED_W + tx;
      if (wVis[startIdx] || getPokeredTile(tx, tz) !== TILE_CODES.WATER) continue;
      const comp = [];
      const qx = [tx];
      const qz = [tz];
      wVis[startIdx] = 1;
      let touchesBorder = false;
      let touchesOceanVoid = false;
      let touchesCoastalBand = false;
      let qh = 0;
      while (qh < qx.length) {
        const cx = qx[qh];
        const cz = qz[qh];
        qh++;
        const ci = cz * POKERED_W + cx;
        comp.push(ci);
        if (cx === 0 || cx === POKERED_W - 1 || cz === 0 || cz === POKERED_H - 1) {
          touchesBorder = true;
        }
        // Keep coastal fishing pools along Route 12/19/20/21 sandy rather than stone-curbed
        if ((cx >= 320 && cz >= 134) || cz >= 306 || (cx <= 69 && cz >= 250)) {
          touchesCoastalBand = true;
        }
        for (let k = 0; k < 4; k++) {
          const nx = cx + dxs[k];
          const nz = cz + dzs[k];
          if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
          const nt = getPokeredTile(nx, nz);
          const ni = nz * POKERED_W + nx;
          if (nt === TILE_CODES.VOID && oceanVoid[ni]) touchesOceanVoid = true;
          if (!wVis[ni] && nt === TILE_CODES.WATER) {
            wVis[ni] = 1;
            qx.push(nx);
            qz.push(nz);
          }
        }
      }
      if (comp.length <= 64 && !touchesBorder && !touchesOceanVoid && !touchesCoastalBand) {
        for (let k = 0; k < comp.length; k++) inlandPondWater[comp[k]] = 1;
      }
    }
  }

  return { oceanVoid, inlandPondWater };
}

export function buildPokeredTerrainMesh({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  getPokeredTile,
  getPokeredMapAt,
  getTerrainHeight,
  TOWN_MAP_KEYS,
  HIGHLAND_MAP_KEYS,
  roads = [],
  worldToTile = null,
  hash2D,
  functionalDoorSet = null,
}) {
  const worldW = POKERED_W * TILE_SIZE; // 476
  const worldH = POKERED_H * TILE_SIZE; // 504
  const segX = 220;
  const segZ = 232;
  const chunksX = 6;
  const chunksZ = 6;

  const cols = segX + 1;
  const segW = worldW / segX;
  const segH = worldH / segZ;
  const halfW = worldW * 0.5;
  const halfH = worldH * 0.5;
  const vyGrid = new Float32Array(cols * (segZ + 1));

  const { oceanVoid, inlandPondWater } = computeOceanVoidMask({
    POKERED_W,
    POKERED_H,
    TILE_CODES,
    getPokeredTile,
  });

  // Raise inland VOID vertices smoothly to continental forest height (visual mesh only;
  // never alters pokeredWorldGrid or collision heights) so inland routes don't float over an abyss.
  const inlandBlendAt = (tx, tz) => {
    let sum = 0;
    let total = 0;
    for (let dz = -1; dz <= 1; dz++) {
      const nz = tz + dz;
      if (nz < 0 || nz >= POKERED_H) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = tx + dx;
        if (nx < 0 || nx >= POKERED_W) continue;
        const idx = nz * POKERED_W + nx;
        const c = getPokeredTile(nx, nz);
        if (c === TILE_CODES.VOID && !oceanVoid[idx]) sum += 1;
        total += 1;
      }
    }
    return total > 0 ? sum / total : 0;
  };

  for (let gz = 0; gz <= segZ; gz++) {
    const vz = gz * segH - halfH;
    const tz = Math.max(0, Math.min(POKERED_H - 1, Math.floor((vz + halfH) / TILE_SIZE)));
    for (let gx = 0; gx <= segX; gx++) {
      const vx = gx * segW - halfW;
      let vy = getTerrainHeight(vx, vz);

      const tx = Math.max(0, Math.min(POKERED_W - 1, Math.floor((vx + halfW) / TILE_SIZE)));
      const idx = tz * POKERED_W + tx;
      const code = getPokeredTile(tx, tz);
      const mapInfo = getPokeredMapAt ? getPokeredMapAt(tx, tz) : null;
      const mapKey = mapInfo?.key || '';
      const isTown = TOWN_MAP_KEYS?.has ? TOWN_MAP_KEYS.has(mapKey) : Array.isArray(TOWN_MAP_KEYS) ? TOWN_MAP_KEYS.includes(mapKey) : false;

      if (code === TILE_CODES.VOID && !oceanVoid[idx]) {
        const ridge = 0.24 + (hash2D(gx, gz, 77) - 0.5) * 0.14;
        const w = inlandBlendAt(tx, tz);
        vy = Math.max(vy, ridge * w + (1 - w) * 0.24);
        if (vy < 0.16 && w > 0.5) vy = 0.18 + hash2D(gx, gz, 79) * 0.12;
      } else if (code !== TILE_CODES.WATER && code !== TILE_CODES.VOID) {
        // Gentle edge support where route borders meet inland VOID so drop-off doesn't expose void
        if (vy < 0.18) {
          const w = inlandBlendAt(tx, tz);
          if (w > 0.15) vy = Math.max(vy, 0.22);
        }
        // Subtle organic faceted jitter <= 0.04 ONLY on non-town GROUND
        if (code === TILE_CODES.GROUND && !isTown) {
          const jitter = (hash2D(gx, gz, 41) - 0.5) * 0.068; // [-0.034, +0.034]
          vy += jitter;
        }
      }
      vyGrid[gz * cols + gx] = vy;
    }
  }

  // Visual-only path & pier promotion (never modifies pokeredWorldGrid collision data)
  const visualCode = new Uint8Array(POKERED_W * POKERED_H);
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      visualCode[tz * POKERED_W + tx] = getPokeredTile(tx, tz);
    }
  }
  for (let tz = 1; tz < POKERED_H - 1; tz++) {
    for (let tx = 1; tx < POKERED_W - 1; tx++) {
      const idx = tz * POKERED_W + tx;
      const c = visualCode[idx];
      const n = getPokeredTile(tx, tz - 1);
      const s = getPokeredTile(tx, tz + 1);
      if (
        (c === TILE_CODES.FENCE && (n === TILE_CODES.DOOR || n === TILE_CODES.BRIDGE) && s === TILE_CODES.BRIDGE) ||
        (c === TILE_CODES.DOOR && n === TILE_CODES.BRIDGE && s === TILE_CODES.FENCE)
      ) {
        visualCode[idx] = TILE_CODES.BRIDGE;
      }
    }
  }

  const promotePath = (tx, tz) => {
    if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) return;
    const idx = tz * POKERED_W + tx;
    if (visualCode[idx] === TILE_CODES.GROUND) {
      visualCode[idx] = TILE_CODES.PATH;
    }
  };

  const paintRect = (x0, z0, x1, z1) => {
    for (let tz = z0; tz <= z1; tz++) {
      for (let tx = x0; tx <= x1; tx++) {
        promotePath(tx, tz);
      }
    }
  };

  const paintPolyline = (tilePts, radius = 0.85) => {
    if (!Array.isArray(tilePts) || tilePts.length < 2) return;
    const rCeil = Math.ceil(radius) + 1;
    const r2 = radius * radius;
    for (let i = 0; i < tilePts.length - 1; i++) {
      const [ax, az] = tilePts[i];
      const [bx, bz] = tilePts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      const minX = Math.max(0, Math.floor(Math.min(ax, bx) - rCeil));
      const maxX = Math.min(POKERED_W - 1, Math.ceil(Math.max(ax, bx) + rCeil));
      const minZ = Math.max(0, Math.floor(Math.min(az, bz) - rCeil));
      const maxZ = Math.min(POKERED_H - 1, Math.ceil(Math.max(az, bz) + rCeil));
      for (let tz = minZ; tz <= maxZ; tz++) {
        for (let tx = minX; tx <= maxX; tx++) {
          const t = len2 > 1e-6 ? Math.max(0, Math.min(1, ((tx - ax) * dx + (tz - az) * dz) / len2)) : 0;
          const px = ax + t * dx;
          const pz = az + t * dz;
          const dist2 = (tx - px) * (tx - px) + (tz - pz) * (tz - pz);
          if (dist2 <= r2) {
            promotePath(tx, tz);
          }
        }
      }
    }
  };

  // Every functional town door opens onto a clean stone threshold tile
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const code = visualCode[tz * POKERED_W + tx];
      const isFunctionalDoor = functionalDoorSet
        ? functionalDoorSet.has(`${tx},${tz}`)
        : code === TILE_CODES.DOOR;
      if (isFunctionalDoor) {
        const key = getPokeredMapAt ? getPokeredMapAt(tx, tz)?.key || '' : '';
        const isTown = TOWN_MAP_KEYS?.has
          ? TOWN_MAP_KEYS.has(key)
          : Array.isArray(TOWN_MAP_KEYS)
          ? TOWN_MAP_KEYS.includes(key)
          : false;
        if (isTown) {
          promotePath(tx, tz + 1);
          if (tz > 0 && visualCode[(tz - 1) * POKERED_W + tx] === TILE_CODES.GROUND) {
            promotePath(tx, tz - 1);
          }
        }
      }
    }
  }

  // Pallet Town walkways linking Red's House, Blue's House, Oak's Lab, North Exit & South Shore
  paintRect(52, 240, 64, 241);
  paintRect(59, 236, 61, 240);
  paintRect(56, 241, 57, 246);
  paintRect(53, 246, 63, 246);
  paintRect(53, 247, 55, 247);

  // Route 1 scenic packed-dirt trail threading natural openings around tall grass & ledges
  paintPolyline(
    [
      [60, 231],
      [57, 229],
      [57, 224],
      [66, 224],
      [66, 218],
      [59, 218],
      [59, 216],
      [55, 216],
      [55, 212],
      [62, 210],
      [62, 208],
      [66, 208],
      [66, 201],
      [60, 201],
      [60, 193],
    ],
    0.85
  );
  paintPolyline(
    [
      [60, 201],
      [55, 201],
      [55, 208],
      [62, 208],
    ],
    0.85
  );

  // Route polylines on other non-town routes (promote open GROUND only)
  if (Array.isArray(roads) && worldToTile) {
    for (const road of roads) {
      if (!road || road.id === 'road_pallet_route1' || !Array.isArray(road.points)) continue;
      const pts = road.points.map((p) => {
        const { tx, tz } = worldToTile(p.x, p.z);
        return [tx, tz];
      });
      paintPolyline(pts, 0.8);
    }
  }

  // Build RGBA DataTexture encoding exact pokeredWorldGrid + visual path masks
  const tileBytes = new Uint8Array(POKERED_W * POKERED_H * 4);
  for (let tz = 0; tz < POKERED_H; tz++) {
    for (let tx = 0; tx < POKERED_W; tx++) {
      const code = visualCode[tz * POKERED_W + tx];
      const mapInfo = getPokeredMapAt ? getPokeredMapAt(tx, tz) : null;
      const key = mapInfo?.key || '';

      const isTown = TOWN_MAP_KEYS?.has ? TOWN_MAP_KEYS.has(key) : Array.isArray(TOWN_MAP_KEYS) ? TOWN_MAP_KEYS.includes(key) : false;
      const isHighland = HIGHLAND_MAP_KEYS?.has ? HIGHLAND_MAP_KEYS.has(key) : Array.isArray(HIGHLAND_MAP_KEYS) ? HIGHLAND_MAP_KEYS.includes(key) : false;
      const isCinnabar = key === 'CinnabarIsland';
      const isForest = key === 'ViridianForest' || key === 'Route2';
      const isIndigo = key === 'IndigoPlateau';

      const idx = tz * POKERED_W + tx;
      let nearWaterSand = false;
      let bit128 = false;
      if (code === TILE_CODES.VOID) {
        // bit 128 on VOID => inland woodland Kanto continent ground (0 => coastal ocean)
        bit128 = oceanVoid[idx] === 0;
      } else if (code === TILE_CODES.WATER) {
        // bit 128 on WATER => small enclosed inland pond basin
        bit128 = inlandPondWater[idx] === 1;
      } else if (code === TILE_CODES.GROUND) {
        let touchesPond = false;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < 4; d++) {
          const nx = tx + dirs[d][0];
          const nz = tz + dirs[d][1];
          if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
          if (getPokeredTile(nx, nz) === TILE_CODES.WATER) {
            if (inlandPondWater[nz * POKERED_W + nx]) touchesPond = true;
            else nearWaterSand = true;
          }
        }
        if (touchesPond && !nearWaterSand) bit128 = true;
      }

      const hasFunctionalDoor = functionalDoorSet
        ? functionalDoorSet.has(`${tx},${tz}`)
        : code === TILE_CODES.DOOR;

      const mask =
        (isTown ? 1 : 0) |
        (isHighland ? 2 : 0) |
        (isCinnabar ? 4 : 0) |
        (isForest ? 8 : 0) |
        (nearWaterSand ? 16 : 0) |
        (isIndigo ? 32 : 0) |
        (hasFunctionalDoor ? 64 : 0) |
        (bit128 ? 128 : 0);

      const byteIdx = (tz * POKERED_W + tx) * 4;
      tileBytes[byteIdx] = code & 255;
      tileBytes[byteIdx + 1] = mask & 255;
      tileBytes[byteIdx + 2] = Math.min(255, Math.max(0, Math.floor(hash2D(tx, tz, 19) * 255)));
      tileBytes[byteIdx + 3] = 255;
    }
  }

  const tileDataTex = new THREE.DataTexture(
    tileBytes,
    POKERED_W,
    POKERED_H,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  tileDataTex.colorSpace = THREE.NoColorSpace;
  tileDataTex.minFilter = THREE.NearestFilter;
  tileDataTex.magFilter = THREE.NearestFilter;
  tileDataTex.wrapS = THREE.ClampToEdgeWrapping;
  tileDataTex.wrapT = THREE.ClampToEdgeWrapping;
  tileDataTex.flipY = false;
  tileDataTex.generateMipmaps = false;
  tileDataTex.needsUpdate = true;

  const {
    grassTex,
    dirtTex,
    flagstoneTex,
    rockPathTex,
    turfTex,
    sandTex,
  } = getSharedTerrainTextures();

  const mat = new THREE.MeshLambertMaterial({
    flatShading: true,
  });
  mat.customProgramCacheKey = () => 'pokered-tile-terrain-v5';

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTileData: { value: tileDataTex },
      uGrassTex: { value: grassTex },
      uDirtTex: { value: dirtTex },
      uFlagstoneTex: { value: flagstoneTex },
      uRockPathTex: { value: rockPathTex },
      uTurfTex: { value: turfTex },
      uSandTex: { value: sandTex },
      uWorldW: { value: worldW },
      uWorldH: { value: worldH },
      uTileSize: { value: TILE_SIZE },
      uGridW: { value: POKERED_W },
      uGridH: { value: POKERED_H },
    });

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWorldXZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vWorldXZ = position.xz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWorldXZ;
uniform sampler2D uTileData;
uniform sampler2D uGrassTex;
uniform sampler2D uDirtTex;
uniform sampler2D uFlagstoneTex;
uniform sampler2D uRockPathTex;
uniform sampler2D uTurfTex;
uniform sampler2D uSandTex;
uniform float uWorldW;
uniform float uWorldH;
uniform float uTileSize;
uniform float uGridW;
uniform float uGridH;

const float TC_VOID = ${TILE_CODES.VOID}.0;
const float TC_GROUND = ${TILE_CODES.GROUND}.0;
const float TC_PATH = ${TILE_CODES.PATH}.0;
const float TC_TALL_GRASS = ${TILE_CODES.TALL_GRASS}.0;
const float TC_WATER = ${TILE_CODES.WATER}.0;
const float TC_TREE = ${TILE_CODES.TREE}.0;
const float TC_CLIFF = ${TILE_CODES.CLIFF}.0;
const float TC_FENCE = ${TILE_CODES.FENCE}.0;
const float TC_BUILDING = ${TILE_CODES.BUILDING}.0;
const float TC_LEDGE_DOWN = ${TILE_CODES.LEDGE_DOWN}.0;
const float TC_LEDGE_LEFT = ${TILE_CODES.LEDGE_LEFT}.0;
const float TC_LEDGE_RIGHT = ${TILE_CODES.LEDGE_RIGHT}.0;
const float TC_CUT_TREE = ${TILE_CODES.CUT_TREE}.0;
const float TC_DOOR = ${TILE_CODES.DOOR}.0;
const float TC_FLOWER = ${TILE_CODES.FLOWER}.0;
const float TC_BRIDGE = ${TILE_CODES.BRIDGE}.0;
const float TC_GATE_PASS = ${TILE_CODES.GATE_PASS}.0;

vec3 pokeredSrgbToLin(vec3 c) {
  vec3 low = c / 12.92;
  vec3 high = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), c));
}

vec4 pokeredSampleTile(vec2 ti) {
  vec2 gridSize = vec2(uGridW, uGridH);
  vec2 clamped = clamp(ti, vec2(0.0), gridSize - 1.0);
  return texture2D(uTileData, (clamped + 0.5) / gridSize);
}

float pokeredTileCode(vec4 s) {
  return floor(s.r * 255.0 + 0.5);
}

float pokeredMaskBit(vec4 s, float divPow2) {
  float mask = floor(s.g * 255.0 + 0.5) + 0.01;
  return floor(mod(mask / divPow2, 2.0));
}

bool pokeredIsPathLike(float c) {
  return c == TC_PATH || c == TC_DOOR || c == TC_GATE_PASS;
}

bool pokeredIsGrassSide(float c) {
  return c == TC_GROUND || c == TC_FENCE || c == TC_FLOWER || c == TC_CUT_TREE;
}

bool pokeredIsCurbSide(float c) {
  return c == TC_GROUND || c == TC_FENCE || c == TC_FLOWER || c == TC_TALL_GRASS ||
         c == TC_CUT_TREE || c == TC_LEDGE_DOWN || c == TC_LEDGE_LEFT || c == TC_LEDGE_RIGHT ||
         c == TC_WATER;
}

bool pokeredIsStructure(float c) {
  return c == TC_BUILDING || c == TC_CLIFF || c == TC_TREE || c == TC_FENCE;
}

vec3 pokeredComputeGrassCol(
  vec2 ti,
  vec2 uvOrg,
  float tileRand,
  float isTown,
  float isIndigo,
  float isHighland,
  float isForest,
  float isCinnabar,
  bool hasSand,
  vec3 preSandCol
) {
  vec3 grassTexCol = texture2D(uGrassTex, uvOrg).rgb;
  float checker = mod(ti.x + ti.y, 2.0);
  vec3 grassCol = grassTexCol * (0.975 + 0.05 * tileRand);
  if (isIndigo > 0.5) {
    grassCol = mix(grassCol, pokeredSrgbToLin(vec3(0.54, 0.59, 0.52)), 0.52) * (checker > 0.5 ? 1.018 : 0.982);
  } else if (isHighland > 0.5) {
    grassCol = mix(grassCol, pokeredSrgbToLin(vec3(0.56, 0.62, 0.47)), 0.42) * (checker > 0.5 ? 1.018 : 0.982);
  } else if (isForest > 0.5) {
    grassCol *= vec3(0.84, 0.93, 0.82) * (checker > 0.5 ? 1.018 : 0.982);
  } else if (isCinnabar > 0.5) {
    vec3 sandCol = hasSand ? preSandCol : texture2D(uSandTex, uvOrg).rgb;
    grassCol = mix(grassCol, sandCol * 0.92, 0.22);
  } else if (isTown > 0.5) {
    // Crisp manicured city lawn with subtle mowed turf striping
    grassCol = mix(grassCol, pokeredSrgbToLin(vec3(0.43, 0.80, 0.33)), 0.34);
    grassCol *= (checker > 0.5 ? 1.05 : 0.95);
  } else {
    // Natural walkable route meadow grass (warmer sage-meadow contrast vs town lawns & tall grass)
    grassCol *= vec3(0.90, 0.94, 0.81) * (checker > 0.5 ? 1.018 : 0.982);
  }
  return grassCol;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 tileCoord = (vWorldXZ + vec2(uWorldW * 0.5, uWorldH * 0.5)) / uTileSize;
  vec2 ti = clamp(floor(tileCoord), vec2(0.0), vec2(uGridW - 1.0, uGridH - 1.0));
  vec2 tf = fract(tileCoord);

  vec4 sC = pokeredSampleTile(ti);
  vec4 sN = pokeredSampleTile(ti + vec2(0.0, -1.0));
  vec4 sS = pokeredSampleTile(ti + vec2(0.0, 1.0));
  vec4 sW = pokeredSampleTile(ti + vec2(-1.0, 0.0));
  vec4 sE = pokeredSampleTile(ti + vec2(1.0, 0.0));

  float code = pokeredTileCode(sC);
  float cN = pokeredTileCode(sN);
  float cS = pokeredTileCode(sS);
  float cW = pokeredTileCode(sW);
  float cE = pokeredTileCode(sE);

  float isTown = pokeredMaskBit(sC, 1.0);
  float isHighland = pokeredMaskBit(sC, 2.0);
  float isCinnabar = pokeredMaskBit(sC, 4.0);
  float isForest = pokeredMaskBit(sC, 8.0);
  float nearWaterSand = pokeredMaskBit(sC, 16.0);
  float isIndigo = pokeredMaskBit(sC, 32.0);
  float hasFunctionalDoor = pokeredMaskBit(sC, 64.0);
  float specialBit = pokeredMaskBit(sC, 128.0);
  float tileRand = sC.b;

  vec2 uvOrg = tileCoord * 0.5;
  vec2 uvTile = tileCoord;
  vec3 col = vec3(0.0);

  // Edge distances inside [0..1) tile: N(y=0), S(y=1), W(x=0), E(x=1)
  float dN = tf.y;
  float dS = 1.0 - tf.y;
  float dW = tf.x;
  float dE = 1.0 - tf.x;

  if (code == TC_VOID) {
    if (specialBit > 0.5) {
      // Inland Kanto continent woodland ground (no ocean sea behind inland routes)
      vec3 turfTexCol = texture2D(uTurfTex, uvOrg * 0.72).rgb;
      vec3 deepWood = pokeredSrgbToLin(vec3(0.075, 0.215, 0.105));
      vec3 midWood = pokeredSrgbToLin(vec3(0.118, 0.305, 0.145));
      float dapple = clamp((turfTexCol.g - 0.10) * 2.5, 0.0, 1.0);
      float macro = 0.5 + 0.5 * sin(tileCoord.x * 0.35 + cos(tileCoord.y * 0.29) * 1.4);
      col = mix(deepWood, midWood, clamp(dapple * 0.58 + macro * 0.38, 0.0, 1.0));
      col *= (0.94 + 0.11 * tileRand);
    } else {
      col = pokeredSrgbToLin(vec3(0.03, 0.21, 0.40));
    }
  } else if (code == TC_WATER) {
    if (specialBit > 0.5) {
      // Enclosed inland town/zoo park pond basin: clear emerald-teal bed with dark mossy stone rim
      vec3 pondShallow = pokeredSrgbToLin(vec3(0.13, 0.52, 0.58));
      vec3 pondDeep = pokeredSrgbToLin(vec3(0.06, 0.32, 0.40));
      float edgeDist = 1.0;
      if (cN != TC_WATER) edgeDist = min(edgeDist, dN);
      if (cS != TC_WATER) edgeDist = min(edgeDist, dS);
      if (cW != TC_WATER) edgeDist = min(edgeDist, dW);
      if (cE != TC_WATER) edgeDist = min(edgeDist, dE);
      col = mix(pondDeep, pondShallow, smoothstep(0.0, 0.55, 1.0 - edgeDist));
      if (edgeDist < 0.12) {
        vec3 rimStone = pokeredSrgbToLin(vec3(0.32, 0.36, 0.34));
        col = mix(rimStone, col, smoothstep(0.03, 0.12, edgeDist));
      }
    } else {
      bool nLand = (cN != TC_WATER && cN != TC_VOID) || (cS != TC_WATER && cS != TC_VOID) ||
                   (cW != TC_WATER && cW != TC_VOID) || (cE != TC_WATER && cE != TC_VOID);
      vec3 shallowBed = pokeredSrgbToLin(vec3(0.14, 0.50, 0.68));
      vec3 deepBed = pokeredSrgbToLin(vec3(0.03, 0.21, 0.40));
      if (nLand) {
        vec3 sandTexCol = texture2D(uSandTex, uvOrg).rgb;
        col = mix(shallowBed, sandTexCol * 0.68, 0.24);
      } else {
        col = deepBed;
      }
    }
  } else if (code == TC_BRIDGE) {
    float plank = smoothstep(0.0, 0.08, fract(tf.y * 4.0)) * smoothstep(1.0, 0.92, fract(tf.y * 4.0));
    col = mix(pokeredSrgbToLin(vec3(0.38, 0.22, 0.09)), pokeredSrgbToLin(vec3(0.56, 0.35, 0.15)), plank);
  } else if (code == TC_TREE) {
    vec3 turfTexCol = texture2D(uTurfTex, uvOrg).rgb;
    vec3 mossCol = pokeredSrgbToLin(vec3(33.0 / 255.0, 82.0 / 255.0, 43.0 / 255.0));
    vec3 deepMoss = pokeredSrgbToLin(vec3(23.0 / 255.0, 62.0 / 255.0, 31.0 / 255.0));
    float dapple = clamp((turfTexCol.g - 0.12) * 2.4, 0.0, 1.0);
    col = mix(deepMoss, mossCol, 0.45 + 0.55 * dapple) * (0.95 + 0.1 * tileRand);
  } else if (code == TC_CLIFF) {
    vec3 rockTexCol = texture2D(uRockPathTex, uvOrg).rgb;
    vec3 slateCol = pokeredSrgbToLin(vec3(71.0 / 255.0, 85.0 / 255.0, 105.0 / 255.0));
    float rockLum = dot(rockTexCol, vec3(0.333));
    col = slateCol * (0.82 + 0.38 * rockLum) * (0.95 + 0.1 * tileRand);
    float cliffWet = 0.0;
    if (cN == TC_WATER) cliffWet = max(cliffWet, 1.0 - smoothstep(0.0, 0.26, dN));
    if (cS == TC_WATER) cliffWet = max(cliffWet, 1.0 - smoothstep(0.0, 0.26, dS));
    if (cW == TC_WATER) cliffWet = max(cliffWet, 1.0 - smoothstep(0.0, 0.26, dW));
    if (cE == TC_WATER) cliffWet = max(cliffWet, 1.0 - smoothstep(0.0, 0.26, dE));
    col *= mix(1.0, 0.68, cliffWet);
  } else if (code == TC_BUILDING) {
    vec3 foundCol = pokeredSrgbToLin(vec3(86.0 / 255.0, 98.0 / 255.0, 112.0 / 255.0));
    vec3 trimCol = pokeredSrgbToLin(vec3(66.0 / 255.0, 76.0 / 255.0, 88.0 / 255.0));
    float minEdge = min(min(dN, dS), min(dW, dE));
    col = mix(trimCol, foundCol, smoothstep(0.04, 0.11, minEdge));
  } else if (code == TC_TALL_GRASS) {
    // Deep lush dappled emerald turf with 5-tuft contact shadows & crisp contoured border ring
    vec3 turfTexCol = texture2D(uTurfTex, uvOrg).rgb;
    col = turfTexCol * (0.82 + 0.09 * tileRand);
    float tuftDist = min(
      length(tf - vec2(0.50, 0.50)),
      min(
        min(length(tf - vec2(0.28, 0.31)), length(tf - vec2(0.70, 0.33))),
        min(length(tf - vec2(0.33, 0.70)), length(tf - vec2(0.71, 0.67)))
      )
    );
    float tuftAO = 1.0 - smoothstep(0.06, 0.23, tuftDist);
    col *= mix(1.0, 0.68, tuftAO);

    vec3 edgeDark = pokeredSrgbToLin(vec3(0.04, 0.18, 0.07));
    vec3 edgeLight = pokeredSrgbToLin(vec3(0.26, 0.64, 0.28));

    float rim = 0.0;
    float innerRim = 0.0;

    if (cN != TC_TALL_GRASS && cN != TC_TREE && cN != TC_CLIFF && cN != TC_BUILDING) {
      float w = 0.115 + 0.025 * sin(tf.x * 25.1327 + sN.b * 6.283) + 0.012 * cos(tf.x * 50.265);
      rim = max(rim, 1.0 - smoothstep(w * 0.55 - 0.012, w * 0.55 + 0.01, dN));
      innerRim = max(innerRim, 1.0 - smoothstep(w - 0.012, w + 0.01, dN));
    }
    if (cS != TC_TALL_GRASS && cS != TC_TREE && cS != TC_CLIFF && cS != TC_BUILDING) {
      float w = 0.115 + 0.025 * sin(tf.x * 25.1327 + sS.b * 6.283) + 0.012 * cos(tf.x * 50.265);
      rim = max(rim, 1.0 - smoothstep(w * 0.55 - 0.012, w * 0.55 + 0.01, dS));
      innerRim = max(innerRim, 1.0 - smoothstep(w - 0.012, w + 0.01, dS));
    }
    if (cW != TC_TALL_GRASS && cW != TC_TREE && cW != TC_CLIFF && cW != TC_BUILDING) {
      float w = 0.115 + 0.025 * sin(tf.y * 25.1327 + sW.b * 6.283) + 0.012 * cos(tf.y * 50.265);
      rim = max(rim, 1.0 - smoothstep(w * 0.55 - 0.012, w * 0.55 + 0.01, dW));
      innerRim = max(innerRim, 1.0 - smoothstep(w - 0.012, w + 0.01, dW));
    }
    if (cE != TC_TALL_GRASS && cE != TC_TREE && cE != TC_CLIFF && cE != TC_BUILDING) {
      float w = 0.115 + 0.025 * sin(tf.y * 25.1327 + sE.b * 6.283) + 0.012 * cos(tf.y * 50.265);
      rim = max(rim, 1.0 - smoothstep(w * 0.55 - 0.012, w * 0.55 + 0.01, dE));
      innerRim = max(innerRim, 1.0 - smoothstep(w - 0.012, w + 0.01, dE));
    }

    col = mix(col, edgeLight, innerRim * 0.74);
    col = mix(col, edgeDark, rim * 0.96);
  } else if (pokeredIsPathLike(code)) {
    bool townStone = (isTown > 0.5 || code == TC_GATE_PASS);
    bool highlandStone = (!townStone && isHighland > 0.5);

    if (townStone) {
      vec3 flagTexCol = texture2D(uFlagstoneTex, uvTile).rgb;
      col = flagTexCol * (0.98 + 0.04 * tileRand);

      // Clean stone curb border where town PATH/DOOR/GATE_PASS borders grass/fence/etc.
      float minCurbD = 1.0;
      float jointCoord = 0.0;
      if (pokeredIsCurbSide(cN) && dN < minCurbD) { minCurbD = dN; jointCoord = tf.x; }
      if (pokeredIsCurbSide(cS) && dS < minCurbD) { minCurbD = dS; jointCoord = tf.x; }
      if (pokeredIsCurbSide(cW) && dW < minCurbD) { minCurbD = dW; jointCoord = tf.y; }
      if (pokeredIsCurbSide(cE) && dE < minCurbD) { minCurbD = dE; jointCoord = tf.y; }

      if (minCurbD < 0.14) {
        vec3 curbTop = pokeredSrgbToLin(vec3(0.92, 0.89, 0.83));
        vec3 curbOuter = pokeredSrgbToLin(vec3(0.34, 0.31, 0.27));
        vec3 curbGrout = pokeredSrgbToLin(vec3(0.68, 0.64, 0.56));
        float joint = 1.0 - smoothstep(0.0, 0.035, abs(fract(jointCoord * 2.0) - 0.5));
        vec3 curbTone = mix(curbTop, curbGrout, joint * 0.72);

        if (minCurbD < 0.032) {
          col = curbOuter;
        } else if (minCurbD < 0.112) {
          col = curbTone;
        } else {
          col = mix(curbGrout, col, smoothstep(0.112, 0.14, minCurbD));
        }
      }
    } else if (highlandStone) {
      vec3 rockTexCol = texture2D(uRockPathTex, uvOrg).rgb;
      col = rockTexCol * (0.97 + 0.06 * tileRand);
    } else {
      vec3 dirtTexCol = texture2D(uDirtTex, uvOrg).rgb;
      col = dirtTexCol * vec3(1.03, 0.99, 0.93) * (0.98 + 0.04 * tileRand);
    }

    // Recessed threshold doormat ONLY on functional DOOR tiles
    if (code == TC_DOOR && hasFunctionalDoor > 0.5) {
      vec3 matCol = pokeredSrgbToLin(vec3(0.79, 0.61, 0.41));
      vec3 matTrim = pokeredSrgbToLin(vec3(0.56, 0.40, 0.25));
      float dx = abs(tf.x - 0.5);
      float dz = abs(tf.y - 0.5);
      float boxDist = max(dx * 1.15, dz * 1.45);
      if (boxDist < 0.36) {
        col = boxDist > 0.29 ? matTrim : matCol;
      }
    }

    // Scalloped grass-tuft interlock where dirt/rock trail borders GROUND
    if (!townStone) {
      float grassOverlap = 0.0;
      float trailShadow = 0.0;

      if (pokeredIsGrassSide(cN) && pokeredMaskBit(sN, 16.0) < 0.5) {
        float w = 0.075 + 0.045 * sin(tf.x * 18.8495 + sN.b * 6.283) + 0.022 * cos(tf.x * 37.699 + tileRand * 6.283);
        grassOverlap = max(grassOverlap, 1.0 - smoothstep(w - 0.015, w + 0.008, dN));
        trailShadow = max(trailShadow, 1.0 - smoothstep(w + 0.004, w + 0.062, dN));
      }
      if (pokeredIsGrassSide(cS) && pokeredMaskBit(sS, 16.0) < 0.5) {
        float w = 0.075 + 0.045 * sin(tf.x * 18.8495 + sS.b * 6.283) + 0.022 * cos(tf.x * 37.699 + tileRand * 6.283);
        grassOverlap = max(grassOverlap, 1.0 - smoothstep(w - 0.015, w + 0.008, dS));
        trailShadow = max(trailShadow, 1.0 - smoothstep(w + 0.004, w + 0.062, dS));
      }
      if (pokeredIsGrassSide(cW) && pokeredMaskBit(sW, 16.0) < 0.5) {
        float w = 0.075 + 0.045 * sin(tf.y * 18.8495 + sW.b * 6.283) + 0.022 * cos(tf.y * 37.699 + tileRand * 6.283);
        grassOverlap = max(grassOverlap, 1.0 - smoothstep(w - 0.015, w + 0.008, dW));
        trailShadow = max(trailShadow, 1.0 - smoothstep(w + 0.004, w + 0.062, dW));
      }
      if (pokeredIsGrassSide(cE) && pokeredMaskBit(sE, 16.0) < 0.5) {
        float w = 0.075 + 0.045 * sin(tf.y * 18.8495 + sE.b * 6.283) + 0.022 * cos(tf.y * 37.699 + tileRand * 6.283);
        grassOverlap = max(grassOverlap, 1.0 - smoothstep(w - 0.015, w + 0.008, dE));
        trailShadow = max(trailShadow, 1.0 - smoothstep(w + 0.004, w + 0.062, dE));
      }

      col *= mix(1.0, 0.68, trailShadow * (1.0 - grassOverlap));
      if (grassOverlap > 0.001) {
        vec3 grassCol = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, false, vec3(0.0));
        col = mix(col, grassCol * 0.94, grassOverlap);
      }
    }
  } else if (code == TC_LEDGE_DOWN || code == TC_LEDGE_LEFT || code == TC_LEDGE_RIGHT) {
    if (isHighland > 0.5) {
      vec3 rockTexCol = texture2D(uRockPathTex, uvOrg).rgb;
      col = mix(pokeredSrgbToLin(vec3(0.22, 0.27, 0.35)), rockTexCol * 0.72, 0.45);
    } else {
      vec3 grassCol = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, false, vec3(0.0));
      col = mix(pokeredSrgbToLin(vec3(0.36, 0.21, 0.11)), grassCol * 0.76, 0.32);
    }
  } else if (code == TC_FLOWER) {
    vec2 p1 = vec2(0.30, 0.34);
    vec2 p2 = vec2(0.70, 0.68);
    float dFl = min(length(tf - p1), length(tf - p2));
    if (dFl < 0.11) {
      float fPick = mod(ti.x + ti.y, 3.0);
      vec3 petal = fPick < 0.5 ? pokeredSrgbToLin(vec3(0.95, 0.30, 0.30))
                 : fPick < 1.5 ? pokeredSrgbToLin(vec3(0.98, 0.82, 0.22))
                               : pokeredSrgbToLin(vec3(0.42, 0.68, 0.98));
      col = dFl < 0.045 ? pokeredSrgbToLin(vec3(1.0, 0.95, 0.55)) : petal;
    } else {
      col = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, false, vec3(0.0)) * 0.98;
    }
  } else if (code == TC_CUT_TREE) {
    vec3 grassCol = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, false, vec3(0.0));
    float rCut = length(tf - vec2(0.5));
    col = mix(grassCol * 0.78, grassCol, smoothstep(0.24, 0.44, rCut));
  } else {
    // GROUND or FENCE
    if (code == TC_GROUND && nearWaterSand > 0.5) {
      vec3 sandTexCol = texture2D(uSandTex, uvOrg).rgb;
      vec3 beachCol = sandTexCol * (0.98 + 0.04 * tileRand);
      // Wet sand rim along water edge
      float wetEdge = 0.0;
      if (cN == TC_WATER) wetEdge = max(wetEdge, 1.0 - smoothstep(0.0, 0.24, dN));
      if (cS == TC_WATER) wetEdge = max(wetEdge, 1.0 - smoothstep(0.0, 0.24, dS));
      if (cW == TC_WATER) wetEdge = max(wetEdge, 1.0 - smoothstep(0.0, 0.24, dW));
      if (cE == TC_WATER) wetEdge = max(wetEdge, 1.0 - smoothstep(0.0, 0.24, dE));
      beachCol = mix(beachCol, pokeredSrgbToLin(vec3(0.74, 0.62, 0.41)), wetEdge * 0.46);

      // Gentle scalloped grass blend toward inland non-sand GROUND
      float inlandBlend = 0.0;
      if (cN == TC_GROUND && pokeredMaskBit(sN, 16.0) < 0.5) {
        float w = 0.14 + 0.04 * sin(tf.x * 18.85 + sN.b * 6.28);
        inlandBlend = max(inlandBlend, 1.0 - smoothstep(w - 0.03, w + 0.04, dN));
      }
      if (cS == TC_GROUND && pokeredMaskBit(sS, 16.0) < 0.5) {
        float w = 0.14 + 0.04 * sin(tf.x * 18.85 + sS.b * 6.28);
        inlandBlend = max(inlandBlend, 1.0 - smoothstep(w - 0.03, w + 0.04, dS));
      }
      if (cW == TC_GROUND && pokeredMaskBit(sW, 16.0) < 0.5) {
        float w = 0.14 + 0.04 * sin(tf.y * 18.85 + sW.b * 6.28);
        inlandBlend = max(inlandBlend, 1.0 - smoothstep(w - 0.03, w + 0.04, dW));
      }
      if (cE == TC_GROUND && pokeredMaskBit(sE, 16.0) < 0.5) {
        float w = 0.14 + 0.04 * sin(tf.y * 18.85 + sE.b * 6.28);
        inlandBlend = max(inlandBlend, 1.0 - smoothstep(w - 0.03, w + 0.04, dE));
      }
      if (inlandBlend > 0.001) {
        vec3 grassCol = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, true, sandTexCol);
        col = mix(beachCol, grassCol, inlandBlend * 0.85);
      } else {
        col = beachCol;
      }
    } else {
      col = pokeredComputeGrassCol(ti, uvOrg, tileRand, isTown, isIndigo, isHighland, isForest, isCinnabar, false, vec3(0.0));
      if (code == TC_FENCE && isTown > 0.5) {
        col *= 1.02;
      }
      // Cohesive grassy/park stone curb perimeter around small enclosed inland town/zoo ponds
      if (code == TC_GROUND && specialBit > 0.5) {
        float pondEdge = 1.0;
        float jointCoord = 0.0;
        if (cN == TC_WATER && dN < pondEdge) { pondEdge = dN; jointCoord = tf.x; }
        if (cS == TC_WATER && dS < pondEdge) { pondEdge = dS; jointCoord = tf.x; }
        if (cW == TC_WATER && dW < pondEdge) { pondEdge = dW; jointCoord = tf.y; }
        if (cE == TC_WATER && dE < pondEdge) { pondEdge = dE; jointCoord = tf.y; }
        if (pondEdge < 0.24) {
          float joint = 1.0 - smoothstep(0.0, 0.04, abs(fract(jointCoord * 2.0) - 0.5));
          vec3 curbOuter = pokeredSrgbToLin(vec3(0.36, 0.39, 0.35));
          vec3 curbStone = mix(
            pokeredSrgbToLin(vec3(0.76, 0.78, 0.73)),
            pokeredSrgbToLin(vec3(0.55, 0.57, 0.52)),
            joint * 0.65
          );
          vec3 grassEdgeAO = col * 0.76;
          if (pondEdge < 0.045) {
            col = curbOuter;
          } else if (pondEdge < 0.165) {
            col = curbStone;
          } else {
            col = mix(grassEdgeAO, col, smoothstep(0.165, 0.24, pondEdge));
          }
        }
      }
    }
    // Crisp curb shadow where town lawn borders flagstone PATH
    if (isTown > 0.5 && (code == TC_GROUND || code == TC_FENCE || code == TC_FLOWER)) {
      float curbAO = 0.0;
      if (pokeredIsPathLike(cN)) curbAO = max(curbAO, 1.0 - smoothstep(0.0, 0.12, dN));
      if (pokeredIsPathLike(cS)) curbAO = max(curbAO, 1.0 - smoothstep(0.0, 0.12, dS));
      if (pokeredIsPathLike(cW)) curbAO = max(curbAO, 1.0 - smoothstep(0.0, 0.12, dW));
      if (pokeredIsPathLike(cE)) curbAO = max(curbAO, 1.0 - smoothstep(0.0, 0.12, dE));
      col *= mix(1.0, 0.78, curbAO);
    }
  }

  // Subtle grounded contact AO on walkable tiles next to BUILDING, CLIFF, TREE, FENCE
  if (code == TC_GROUND || pokeredIsPathLike(code) || code == TC_FLOWER || code == TC_BRIDGE) {
    float ao = 0.0;
    if (pokeredIsStructure(cN)) ao = max(ao, 1.0 - smoothstep(0.0, 0.18, dN));
    if (pokeredIsStructure(cS)) ao = max(ao, 1.0 - smoothstep(0.0, 0.18, dS));
    if (pokeredIsStructure(cW)) ao = max(ao, 1.0 - smoothstep(0.0, 0.18, dW));
    if (pokeredIsStructure(cE)) ao = max(ao, 1.0 - smoothstep(0.0, 0.18, dE));
    col *= mix(1.0, 0.84, ao);
  }

  diffuseColor.rgb = col;
}`
      );
  };

  const group = new THREE.Group();
  group.name = 'PokeredTerrainChunks';

  for (let cz = 0; cz < chunksZ; cz++) {
    const iz0 = Math.floor((cz * segZ) / chunksZ);
    const iz1 = Math.floor(((cz + 1) * segZ) / chunksZ);
    for (let cx = 0; cx < chunksX; cx++) {
      const ix0 = Math.floor((cx * segX) / chunksX);
      const ix1 = Math.floor(((cx + 1) * segX) / chunksX);
      const chunkGeo = buildGridChunkGeometry({
        width: worldW,
        depth: worldH,
        segX,
        segZ,
        vyGrid,
        ix0,
        ix1,
        iz0,
        iz1,
      });
      const chunkMesh = new THREE.Mesh(chunkGeo, mat);
      chunkMesh.name = `PokeredTerrainChunk_${cx}_${cz}`;
      chunkMesh.receiveShadow = true;
      chunkMesh.castShadow = false;
      chunkMesh.frustumCulled = true;
      chunkMesh.updateMatrix();
      chunkMesh.matrixAutoUpdate = false;
      group.add(chunkMesh);
    }
  }

  group.updateMatrix();
  group.matrixAutoUpdate = false;
  // Only per-mesh textures are caller-disposable; the shared procedural
  // textures (tex.userData.shared) live in a module-level cache and are reused.
  group.userData.terrainTextures = [tileDataTex];
  return group;
}

export function buildPokeredWaterMesh({
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  SEA_Y,
  getPokeredTile,
  worldToTile,
  hash2D,
  receiveShadow = false,
}) {
  const worldW = POKERED_W * TILE_SIZE;
  const worldH = POKERED_H * TILE_SIZE;
  const width = 520;
  const depth = 540;
  const segX = 78;
  const segZ = 80;
  const chunksX = 6;
  const chunksZ = 6;

  const cols = segX + 1;
  const vyGrid = new Float32Array(cols * (segZ + 1));
  for (let gz = 0; gz <= segZ; gz++) {
    for (let gx = 0; gx <= segX; gx++) {
      vyGrid[gz * cols + gx] = (hash2D(gx, gz, 25) - 0.5) * 0.055;
    }
  }

  const { oceanVoid } = computeOceanVoidMask({
    POKERED_W,
    POKERED_H,
    TILE_CODES,
    getPokeredTile,
  });
  const isWaterOrOceanVoid = (tx, tz) => {
    const c = getPokeredTile(tx, tz);
    if (c === TILE_CODES.WATER) return true;
    if (c !== TILE_CODES.VOID) return false;
    if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) return true;
    return oceanVoid[tz * POKERED_W + tx] === 1;
  };

  // Compute exact Euclidean distance fields (in tiles) across POKERED_W x POKERED_H
  const count = POKERED_W * POKERED_H;
  const computeDistFieldSq = (isSeed) => {
    const distSq = new Float32Array(count);
    const seedX = new Int16Array(count);
    const seedZ = new Int16Array(count);
    distSq.fill(1e9);
    seedX.fill(-1);
    seedZ.fill(-1);

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        if (isSeed(tx, tz)) {
          const i = tz * POKERED_W + tx;
          distSq[i] = 0;
          seedX[i] = tx;
          seedZ[i] = tz;
        }
      }
    }

    const relax = (tx, tz, nx, nz) => {
      if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) return;
      const ni = nz * POKERED_W + nx;
      const sx = seedX[ni];
      if (sx < 0) return;
      const sz = seedZ[ni];
      const d2 = (tx - sx) * (tx - sx) + (tz - sz) * (tz - sz);
      const i = tz * POKERED_W + tx;
      if (d2 < distSq[i]) {
        distSq[i] = d2;
        seedX[i] = sx;
        seedZ[i] = sz;
      }
    };

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        relax(tx, tz, tx - 1, tz);
        relax(tx, tz, tx, tz - 1);
        relax(tx, tz, tx - 1, tz - 1);
        relax(tx, tz, tx + 1, tz - 1);
      }
    }
    for (let tz = POKERED_H - 1; tz >= 0; tz--) {
      for (let tx = POKERED_W - 1; tx >= 0; tx--) {
        relax(tx, tz, tx + 1, tz);
        relax(tx, tz, tx, tz + 1);
        relax(tx, tz, tx + 1, tz + 1);
        relax(tx, tz, tx - 1, tz + 1);
      }
    }
    return distSq;
  };

  const distToLandSq = computeDistFieldSq((tx, tz) => !isWaterOrOceanVoid(tx, tz));
  const distToWaterSq = computeDistFieldSq((tx, tz) => isWaterOrOceanVoid(tx, tz));

  const distBytes = new Uint8Array(count * 4);
  const distToWaterBytes = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const d = Math.sqrt(distToLandSq[i]);
    const enc = Math.min(255, Math.max(0, Math.round(d * 16)));
    const b = i * 4;
    distBytes[b] = enc;
    distBytes[b + 1] = enc;
    distBytes[b + 2] = enc;
    distBytes[b + 3] = 255;

    const dw = Math.sqrt(distToWaterSq[i]);
    distToWaterBytes[i] = Math.min(255, Math.max(0, Math.round(dw * 16)));
  }

  const waterDistTex = new THREE.DataTexture(
    distBytes,
    POKERED_W,
    POKERED_H,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  waterDistTex.colorSpace = THREE.NoColorSpace;
  waterDistTex.minFilter = THREE.LinearFilter;
  waterDistTex.magFilter = THREE.LinearFilter;
  waterDistTex.wrapS = THREE.ClampToEdgeWrapping;
  waterDistTex.wrapT = THREE.ClampToEdgeWrapping;
  waterDistTex.flipY = false;
  waterDistTex.generateMipmaps = false;
  waterDistTex.needsUpdate = true;

  const computeTriShade = (cx, cz) => {
    const { tx, tz } = worldToTile(cx, cz);
    const f1 = hash2D(tx, tz, 29);
    const f2 = hash2D(Math.round(cx * 2), Math.round(cz * 2), 31);
    return 0.94 + (f1 * 0.55 + f2 * 0.45) * 0.12;
  };

  const mat = new THREE.MeshPhongMaterial({
    vertexColors: true,
    specular: 0xe0f2fe,
    shininess: 46,
    flatShading: true,
    transparent: true,
    opacity: 0.94,
  });
  mat.customProgramCacheKey = () => 'pokered-coastal-water-v2';

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uWaterDist: { value: waterDistTex },
      uWorldW: { value: worldW },
      uWorldH: { value: worldH },
      uTileSize: { value: TILE_SIZE },
      uGridW: { value: POKERED_W },
      uGridH: { value: POKERED_H },
    });

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWaterWorldXZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vWaterWorldXZ = position.xz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vWaterWorldXZ;
uniform sampler2D uWaterDist;
uniform float uWorldW;
uniform float uWorldH;
uniform float uTileSize;
uniform float uGridW;
uniform float uGridH;

vec3 waterSrgbToLin(vec3 c) {
  vec3 low = c / 12.92;
  vec3 high = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), c));
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 tileCoord = (vWaterWorldXZ + vec2(uWorldW * 0.5, uWorldH * 0.5)) / uTileSize;
  vec2 gridSize = vec2(uGridW, uGridH);
  vec2 clampedTC = clamp(tileCoord, vec2(0.5), gridSize - 0.5);
  float outDist = length(tileCoord - clampedTC);
  float d = texture2D(uWaterDist, clampedTC / gridSize).r * (255.0 / 16.0) + outDist;
  if (d < 0.25) discard;

  // Stylized coastal scallop ripple on seafoam edge
  float ripple = 0.11 * sin(tileCoord.x * 2.8 + tileCoord.y * 2.1)
               + 0.06 * cos(tileCoord.x * 5.2 - tileCoord.y * 4.7);
  float dr = d + ripple;

  vec3 cFoam = waterSrgbToLin(vec3(221.0 / 255.0, 246.0 / 255.0, 255.0 / 255.0)); // #ddf6ff
  vec3 cShallow = waterSrgbToLin(vec3(56.0 / 255.0, 189.0 / 255.0, 248.0 / 255.0)); // #38bdf8
  vec3 cMid = waterSrgbToLin(vec3(14.0 / 255.0, 165.0 / 255.0, 233.0 / 255.0)); // #0ea5e9
  vec3 cDeep = waterSrgbToLin(vec3(3.0 / 255.0, 105.0 / 255.0, 161.0 / 255.0)); // #0369a1

  // Depth gradient: shallow -> mid -> deep
  vec3 waterCol = mix(cShallow, cMid, smoothstep(1.45, 3.6, d));
  waterCol = mix(waterCol, cDeep, smoothstep(3.6, 7.8, d));

  // Crisp #ddf6ff coastal seafoam right along the wet-sand waterline + delicate outer ripple
  float shoreContact = smoothstep(0.62, 0.76, dr) * (1.0 - smoothstep(0.95, 1.15, dr));
  float outerRipple = smoothstep(1.20, 1.30, dr) * (1.0 - smoothstep(1.36, 1.50, dr)) * 0.48;
  float foamMask = clamp(shoreContact + outerRipple, 0.0, 1.0);

  waterCol = mix(waterCol, cFoam, foamMask);

  diffuseColor.rgb *= waterCol;
  float shoreFade = smoothstep(0.55, 0.74, d);
  float baseAlpha = mix(0.68, 0.97, smoothstep(0.85, 3.6, d));
  diffuseColor.a = max(baseAlpha, foamMask * 0.94) * shoreFade;
}`
      );
  };

  const group = new THREE.Group();
  group.name = 'PokeredWaterChunks';
  group.position.set(0, SEA_Y, 0);

  const segW = width / segX;
  const segH = depth / segZ;
  const halfW = width * 0.5;
  const halfH = depth * 0.5;

  const sampleWaterDistByte = (gx, gz) => {
    const wx = gx * segW - halfW;
    const wz = gz * segH - halfH;
    const tx = Math.floor((wx + worldW * 0.5) / TILE_SIZE);
    const tz = Math.floor((wz + worldH * 0.5) / TILE_SIZE);
    if (tx < 0 || tx >= POKERED_W || tz < 0 || tz >= POKERED_H) return 0;
    return distToWaterBytes[tz * POKERED_W + tx];
  };

  // Skip dry-inland water quads whose 4 corners and center are all >= 2.0 tiles (distBytes >= 32)
  // from any water/oceanVoid tile, preserving a full 2-tile coastal skirt beneath shoreline slopes.
  const shouldEmitWaterQuad = (ix, iz) =>
    sampleWaterDistByte(ix, iz) < 32 ||
    sampleWaterDistByte(ix + 1, iz) < 32 ||
    sampleWaterDistByte(ix, iz + 1) < 32 ||
    sampleWaterDistByte(ix + 1, iz + 1) < 32 ||
    sampleWaterDistByte(ix + 0.5, iz + 0.5) < 32;

  for (let cz = 0; cz < chunksZ; cz++) {
    const iz0 = Math.floor((cz * segZ) / chunksZ);
    const iz1 = Math.floor(((cz + 1) * segZ) / chunksZ);
    const zMin = iz0 * segH - halfH;
    const zMax = iz1 * segH - halfH;
    const tz0 = Math.floor((zMin + worldH * 0.5) / TILE_SIZE) - 2;
    const tz1 = Math.floor((zMax + worldH * 0.5) / TILE_SIZE) + 2;

    for (let cx = 0; cx < chunksX; cx++) {
      const ix0 = Math.floor((cx * segX) / chunksX);
      const ix1 = Math.floor(((cx + 1) * segX) / chunksX);
      const xMin = ix0 * segW - halfW;
      const xMax = ix1 * segW - halfW;
      const tx0 = Math.floor((xMin + worldW * 0.5) / TILE_SIZE) - 2;
      const tx1 = Math.floor((xMax + worldW * 0.5) / TILE_SIZE) + 2;

      let hasWater = false;
      for (let tz = tz0; tz <= tz1 && !hasWater; tz++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          if (isWaterOrOceanVoid(tx, tz)) {
            hasWater = true;
            break;
          }
        }
      }
      if (!hasWater) continue;

      const chunkGeo = buildGridChunkGeometry({
        width,
        depth,
        segX,
        segZ,
        vyGrid,
        ix0,
        ix1,
        iz0,
        iz1,
        computeTriShade,
        shouldEmitQuad: shouldEmitWaterQuad,
      });
      if (chunkGeo.getAttribute('position').count === 0) {
        chunkGeo.dispose();
        continue;
      }
      const chunkMesh = new THREE.Mesh(chunkGeo, mat);
      chunkMesh.name = `PokeredWaterChunk_${cx}_${cz}`;
      chunkMesh.receiveShadow = Boolean(receiveShadow);
      chunkMesh.castShadow = false;
      chunkMesh.frustumCulled = true;
      chunkMesh.updateMatrix();
      chunkMesh.matrixAutoUpdate = false;
      group.add(chunkMesh);
    }
  }

  group.userData.waterTextures = [waterDistTex];
  return group;
}
