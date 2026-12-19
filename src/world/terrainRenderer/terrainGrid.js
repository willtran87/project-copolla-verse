/** Grid chunk geometry builder and ocean void mask shared by the terrain and water meshes (split from ../terrainRenderer.js) */
import * as THREE from 'three';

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

export { buildGridChunkGeometry, computeOceanVoidMask };
