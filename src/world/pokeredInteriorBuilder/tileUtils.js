/**
 * pokeredInteriorBuilder submodule: tile size/coords, alert sprite, tile-grid queries (walkability, stairs, facing) and instanced-layer helper.
 * Split verbatim out of pokeredInteriorBuilder.js (pure refactor); import the public API from ../pokeredInteriorBuilder.js.
 */
import * as THREE from 'three';
import { sharedDungeonGeo } from '../dungeonStyles.js';
import { INTERIOR_TILES } from '../../data/pokeredInteriorData.js';

export const INTERIOR_TILE_SIZE = 1.25;
const S = INTERIOR_TILE_SIZE;

let _intAlertMat = null;
function createAlertSprite() {
  if (typeof document === 'undefined') return null;
  if (!_intAlertMat) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(48, 48, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 48, 50);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    _intAlertMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  }
  const sp = new THREE.Sprite(_intAlertMat);
  sp.scale.set(0.78, 0.78, 0.78);
  sp.renderOrder = 999;
  sp.visible = false;
  return sp;
}

function hash2D(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function interiorTileToLocal(spec, tx, ty) {
  const halfW = spec.w * S * 0.5;
  const halfD = spec.h * S * 0.5;
  return {
    x: (tx + 0.5) * S - halfW,
    z: (ty + 0.5) * S - halfD,
  };
}

function tileAt(tiles, w, h, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return INTERIOR_TILES.VOID;
  return tiles[ty * w + tx];
}

function isWallOrVoid(t) {
  return t === INTERIOR_TILES.VOID || t === INTERIOR_TILES.WALL;
}

function isSolidFixture(t) {
  return (
    t === INTERIOR_TILES.VOID ||
    t === INTERIOR_TILES.WALL ||
    t === INTERIOR_TILES.PROP ||
    t === INTERIOR_TILES.WATER ||
    t === INTERIOR_TILES.COUNTER ||
    t === INTERIOR_TILES.TABLE ||
    t === INTERIOR_TILES.SHELF ||
    t === INTERIOR_TILES.INVISIBLE_WALL ||
    t === INTERIOR_TILES.TRASH_CAN ||
    t === INTERIOR_TILES.CUT_BUSH ||
    t === INTERIOR_TILES.QUIZ_GATE ||
    t === INTERIOR_TILES.GATE_A ||
    t === INTERIOR_TILES.CARD_DOOR
  );
}

function isWalkableBase(t) {
  return !isSolidFixture(t);
}

function isPlainOpenFloor(t) {
  return t === INTERIOR_TILES.FLOOR || t === INTERIOR_TILES.PATH;
}

function dirStrToYaw(dir) {
  if (dir === 'UP') return Math.PI;
  if (dir === 'LEFT') return -Math.PI * 0.5;
  if (dir === 'RIGHT') return Math.PI * 0.5;
  return 0;
}

function sharedGeo(key, factory) {
  return sharedDungeonGeo(`int_${key}`, factory);
}

function buildInstancedLayer(parent, geo, mat, transforms, colors = null, { castShadow = false, receiveShadow = true } = {}) {
  if (!transforms.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const c = new THREE.Color();

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    p.set(t.x, t.y, t.z);
    e.set(t.rx || 0, t.ry || 0, t.rz || 0);
    q.setFromEuler(e);
    sc.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    if (colors) {
      c.setHex(colors[i]);
      mesh.setColorAt(i, c);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (colors && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function pickOpenAdjacentYaw(tiles, w, h, tx, ty, fallbackYaw = 0) {
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  for (const [dx, dy, yaw] of dirs) {
    if (isWalkableBase(tileAt(tiles, w, h, tx + dx, ty + dy))) return yaw;
  }
  return fallbackYaw;
}

function findNearestWalkable(tiles, w, h, tx, ty, maxR = 2) {
  if (isWalkableBase(tileAt(tiles, w, h, tx, ty))) return { x: tx, y: ty };
  for (let r = 1; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (isWalkableBase(tileAt(tiles, w, h, nx, ny))) return { x: nx, y: ny };
      }
    }
  }
  return { x: tx, y: ty };
}

function findPushDestination(tiles, w, h, tx, ty) {
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (isWalkableBase(tileAt(tiles, w, h, nx, ny))) return { x: nx, y: ny };
  }
  return { x: tx, y: ty + 1 };
}

function getStairTarget(spec, tx, ty, tiles) {
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  let bestYaw = 0;
  let bestScore = -1;
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy, yaw] = dirs[i];
    const nt = tileAt(tiles, spec.w, spec.h, tx + dx, ty + dy);
    if (!isWalkableBase(nt) || nt === INTERIOR_TILES.STAIR_UP || nt === INTERIOR_TILES.STAIR_DOWN) continue;
    const opp = tileAt(tiles, spec.w, spec.h, tx - dx, ty - dy);
    const oppClosed = isWallOrVoid(opp) || opp === INTERIOR_TILES.PROP ? 10 : 0;
    const score = oppClosed + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
}

function getPropFacingYaw(tiles, w, h, tx, ty, fallbackYaw = 0) {
  const dirs = [
    [0, 1, 0],
    [1, 0, Math.PI * 0.5],
    [-1, 0, -Math.PI * 0.5],
    [0, -1, Math.PI],
  ];
  let bestYaw = fallbackYaw;
  let bestScore = -1;
  for (let i = 0; i < dirs.length; i++) {
    const [dx, dy, yaw] = dirs[i];
    const nt = tileAt(tiles, w, h, tx + dx, ty + dy);
    if (!isWalkableBase(nt)) continue;
    const opp = tileAt(tiles, w, h, tx - dx, ty - dy);
    const oppSolid = isWallOrVoid(opp) || opp === INTERIOR_TILES.PROP ? 10 : 0;
    const openBonus = isPlainOpenFloor(nt) ? 4 : 0;
    const score = oppSolid + openBonus + (dirs.length - i);
    if (score > bestScore) {
      bestScore = score;
      bestYaw = yaw;
    }
  }
  return bestYaw;
}

function resolvePortalFacing(tiles, w, h, tx, ty) {
  const nT = tileAt(tiles, w, h, tx, ty - 1);
  const sT = tileAt(tiles, w, h, tx, ty + 1);
  const wT = tileAt(tiles, w, h, tx - 1, ty);
  const eT = tileAt(tiles, w, h, tx + 1, ty);
  if (ty === 0 && isPlainOpenFloor(sT)) return [0, 1];
  if (ty === h - 1 && isPlainOpenFloor(nT)) return [0, -1];
  if (tx === 0 && isPlainOpenFloor(eT)) return [1, 0];
  if (tx === w - 1 && isPlainOpenFloor(wT)) return [-1, 0];
  if ((ty === 0 || isWallOrVoid(nT)) && !isWallOrVoid(sT)) return [0, 1];
  if ((ty === h - 1 || isWallOrVoid(sT)) && !isWallOrVoid(nT)) return [0, -1];
  if ((tx === 0 || isWallOrVoid(wT)) && !isWallOrVoid(eT)) return [1, 0];
  if ((tx === w - 1 || isWallOrVoid(eT)) && !isWallOrVoid(wT)) return [-1, 0];
  if (ty === 0) return [0, 1];
  if (ty === h - 1) return [0, -1];
  if (tx === 0) return [1, 0];
  if (tx === w - 1) return [-1, 0];
  return [0, 1];
}

export {
  S, createAlertSprite, tileAt, isWallOrVoid, isWalkableBase, dirStrToYaw, sharedGeo,
  buildInstancedLayer, pickOpenAdjacentYaw, findNearestWalkable, findPushDestination,
  getStairTarget, getPropFacingYaw, resolvePortalFacing,
};
