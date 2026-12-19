// Standalone dry-run for src/world/wallDetailBuilder.js (node scripts/wallDetailBuilderDryRun.mjs)
import * as THREE from 'three';
import { decorateArchitecturalWalls, WALL_DETAIL_PROFILES } from '../src/world/wallDetailBuilder.js';

const T = { VOID: 0, FLOOR: 1, WALL: 2, PATH: 3, DOOR: 9, STAIR_UP: 6, STAIR_DOWN: 7, PROP: 17, COUNTER: 22, TABLE: 23, SHELF: 24, HIDDEN_STAIRS: 29 };
const S = 1.25;
const W = 12;
const H = 10;
const theme = (profile) => ({
  profile,
  wallColor: 0xc9bfa8, wallDeepColor: '#6d6454', trimColor: 0xe2d8c0, baseboardColor: 0x7a6a50,
  wainscotColor: '#a89878', corniceColor: 0xe9e0c8, accentColor: 0xb85c40, bannerColor: 0x3a78c0, secondaryColor: 0x4a6a98,
});

function grid() {
  const tiles = new Uint8Array(W * H).fill(T.FLOOR);
  for (let y = 0; y < 4; y++) for (let x = 0; x < W; x++) tiles[y * W + x] = T.WALL; // thick north wall
  for (let x = 0; x < W; x++) tiles[(H - 1) * W + x] = T.WALL;
  for (let y = 0; y < H; y++) { tiles[y * W] = T.WALL; tiles[y * W + W - 1] = T.WALL; }
  tiles[3 * W + 2] = T.DOOR; // door in wall row
  tiles[3 * W + 10] = T.STAIR_UP;
  tiles[4 * W + 6] = T.SHELF; // shelf in front of wall tile (6,3)
  tiles[6 * W + 5] = T.WALL; // pillar stub
  return tiles;
}

let fails = 0;
const rows = [];
const near = (a, b) => Math.abs(a - b) < 1e-6;
for (const profile of [...WALL_DETAIL_PROFILES, 'unknown_profile']) {
  for (const roomId of profile === 'gate' ? ['route11_gate', 'route11_gate_2f'] : ['test_room']) {
    const tiles = grid();
    const halfW = (W * S) / 2;
    const halfD = (H * S) / 2;
    const grp = new THREE.Group();
    const warps = [{ x: 8, y: 4 }];
    const bgEvents = [{ x: 4, y: 3 }];
    const res = decorateArchitecturalWalls(grp, {
      roomId, spec: { w: W, h: H }, tiles, tileSize: S, halfW, halfD, theme: theme(profile), warps, bgEvents, tileIds: T,
    });
    const errs = [];
    let nan = 0;
    let inst = 0;
    let wallMeshes = 0;
    grp.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) errs.push('non-instanced mesh'); });
    for (const m of res.meshes) {
      wallMeshes++;
      inst += m.count;
      if (m.material.emissive.getHex() !== 0 || !m.material.flatShading || m.material.roughness < 0.78 || m.material.roughness > 0.9 || m.material.metalness < 0.04 || m.material.metalness > 0.22) errs.push('material');
      for (let i = 0; i < m.count * 16; i++) if (!Number.isFinite(m.instanceMatrix.array[i])) nan++;
      const pa = m.geometry.attributes.position.array;
      for (let i = 0; i < pa.length; i++) if (!Number.isFinite(pa[i])) nan++;
      if (!m.geometry.attributes.color) errs.push('no colors');
      // blocked tiles: (2,3) door, (10,3) stair, (4,3) bg, (6,3) shelf-front, (8,4)->warp front tile (8,3)
      if (m.name !== 'wallDetail_cutawayTops') {
        const e = m.instanceMatrix.array;
        for (let i = 0; i < m.count; i++) {
          const x = e[i * 16 + 12];
          const z = e[i * 16 + 14];
          const isRow3Face = near(z, (3 + 0.5) * S - halfD + S * 0.501);
          if (!isRow3Face) continue;
          const isPil = m.name.includes('pilasters');
          const half = isPil ? 0.09 : 0.45;
          for (const bt of [1, 3, 4, 6, 8, 9]) {
            const c = (bt + 0.5) * S - halfW;
            const ov = Math.min(x + half, c + S / 2) - Math.max(x - half, c - S / 2);
            if (ov > 1e-3) errs.push('decor overlaps blocked tile ' + bt + ' in ' + m.name);
          }
        }
      }
    }    if (wallMeshes > 14) errs.push(`too many meshes ${wallMeshes}`);
    if (res.stats.meshes !== wallMeshes) errs.push('stats mismatch');
    if (nan) errs.push(`NaN ${nan}`);
    if (!inst) errs.push('no instances');
    if (errs.length) fails++;
    rows.push(`${profile.padEnd(12)} ${roomId.padEnd(16)} meshes=${String(wallMeshes).padStart(2)} inst=${String(inst).padStart(3)} nan=${nan} ${errs.length ? 'FAIL ' + [...new Set(errs)].join(',') : 'ok'}`);
  }
}
// vermilion_dock skip + empty safety
const g2 = new THREE.Group();
const r2 = decorateArchitecturalWalls(g2, { roomId: 'vermilion_dock', spec: { w: W, h: H }, tiles: grid(), halfW: 7.5, halfD: 6.25, theme: theme('ship'), tileIds: T });
if (!r2.stats.skipped || g2.children.length) { fails++; rows.push('vermilion_dock skip FAIL'); } else rows.push('vermilion_dock skip ok');
console.log(rows.join('\n'));
console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);

