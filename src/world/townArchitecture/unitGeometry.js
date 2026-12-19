/** Unit-sized reusable town geometries (urn, hipped roof, window frame, chamfered pillar) (split from ../townArchitecture.js) */
import * as THREE from 'three';

function createUnitUrnGeo(mergeGeoParts) {
  const base = new THREE.CylinderGeometry(0.18, 0.24, 0.14, 8);
  base.translate(0, 0.07, 0);
  const stem = new THREE.CylinderGeometry(0.10, 0.15, 0.16, 8);
  stem.translate(0, 0.22, 0);
  const bowl = new THREE.CylinderGeometry(0.26, 0.14, 0.22, 8);
  bowl.translate(0, 0.41, 0);
  const rim = new THREE.CylinderGeometry(0.29, 0.27, 0.06, 8);
  rim.translate(0, 0.55, 0);
  return mergeGeoParts([base, stem, bowl, rim]);
}

/**
 * Creates a unit 1x1x1 tapered hipped roof prism centered at XZ with y in [0..1].
 * Includes position, normal, and uv attributes with outward CCW triangle winding.
 */
function createUnitHippedRoofGeo(ridgeRatioX = 0.28, ridgeRatioZ = 0.04) {
  const bx = 0.5;
  const bz = 0.5;
  const rx = ridgeRatioX;
  const rz = ridgeRatioZ;

  // Bottom corners (y = 0)
  const b0 = [-bx, 0, bz];
  const b1 = [bx, 0, bz];
  const b2 = [bx, 0, -bz];
  const b3 = [-bx, 0, -bz];

  // Top ridge corners (y = 1)
  const t0 = [-rx, 1, rz];
  const t1 = [rx, 1, rz];
  const t2 = [rx, 1, -rz];
  const t3 = [-rx, 1, -rz];

  const positions = [];
  const uvs = [];

  const pushTri = (a, b, c, ua, ub, uc) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  const pushQuad = (a, b, c, d) => {
    pushTri(a, b, c, [0, 0], [1, 0], [1, 1]);
    pushTri(a, c, d, [0, 0], [1, 1], [0, 1]);
  };

  // 4 pitched slopes + top ridge cap + bottom
  pushQuad(b0, b1, t1, t0); // Front (+Z)
  pushQuad(b1, b2, t2, t1); // Right (+X)
  pushQuad(b2, b3, t3, t2); // Back (-Z)
  pushQuad(b3, b0, t0, t3); // Left (-X)
  pushQuad(t0, t1, t2, t3); // Top ridge (+Y)
  pushQuad(b0, b3, b2, b1); // Bottom (-Y)

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a unit 1x1x1 recessed hollow window frame with a central vertical mullion,
 * centered at XZ with y in [0..1].
 */
function createUnitWindowFrameGeo(mergeGeoParts) {
  const barT = 0.11;
  const sillH = 0.12;
  const mullionW = 0.06;

  const topBar = new THREE.BoxGeometry(1, barT, 1);
  topBar.translate(0, 1 - barT * 0.5, 0);

  const bottomSill = new THREE.BoxGeometry(1.1, sillH, 1.35);
  bottomSill.translate(0, sillH * 0.5, 0.12);

  const leftJamb = new THREE.BoxGeometry(barT, 1 - barT - sillH, 1);
  leftJamb.translate(-0.5 + barT * 0.5, sillH + (1 - barT - sillH) * 0.5, 0);

  const rightJamb = new THREE.BoxGeometry(barT, 1 - barT - sillH, 1);
  rightJamb.translate(0.5 - barT * 0.5, sillH + (1 - barT - sillH) * 0.5, 0);

  const vMullion = new THREE.BoxGeometry(mullionW, 1 - barT - sillH, 0.38);
  vMullion.translate(0, sillH + (1 - barT - sillH) * 0.5, 0.18);

  const hMullion = new THREE.BoxGeometry(1 - barT * 2, mullionW, 0.38);
  hMullion.translate(0, sillH + (1 - barT - sillH) * 0.55, 0.18);

  return mergeGeoParts([topBar, bottomSill, leftJamb, rightJamb, vMullion, hMullion]);
}

/**
 * Creates a unit 1x1x1 chamfered pillar prism centered at XZ with y in [0..1].
 */
function createUnitChamferPillarGeo(chamfer = 0.16) {
  const c = chamfer;
  const shape = new THREE.Shape();
  shape.moveTo(-0.5 + c, -0.5);
  shape.lineTo(0.5 - c, -0.5);
  shape.lineTo(0.5, -0.5 + c);
  shape.lineTo(0.5, 0.5 - c);
  shape.lineTo(0.5 - c, 0.5);
  shape.lineTo(-0.5 + c, 0.5);
  shape.lineTo(-0.5, 0.5 - c);
  shape.lineTo(-0.5, -0.5 + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false });
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

export { createUnitUrnGeo, createUnitHippedRoofGeo, createUnitWindowFrameGeo, createUnitChamferPillarGeo };
