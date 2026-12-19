/**
 * VFX: procedural geometry factories. Split out of ../vfx.js; behaviour unchanged.
 */
import * as THREE from 'three';

function createCrossedSparkGeometry() {
  // Crossed twin diamond streak along +Z axis (tail at -0.5, tip at +0.5)
  const w = 0.11;
  const positions = new Float32Array([
    // Plane 1 (XZ)
    0, 0, -0.5,
    w, 0, 0.08,
    0, 0, 0.5,
    -w, 0, 0.08,
    // Plane 2 (YZ)
    0, 0, -0.5,
    0, w, 0.08,
    0, 0, 0.5,
    0, -w, 0.08,
  ]);
  const uvs = new Float32Array([
    0.5, 0.0,
    1.0, 0.58,
    0.5, 1.0,
    0.0, 0.58,

    0.5, 0.0,
    1.0, 0.58,
    0.5, 1.0,
    0.0, 0.58,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCrescentSlashGeometry(radius = 1.0, arcSpan = Math.PI * 1.18, segments = 7) {
  const verts = [];
  const uvs = [];
  const indices = [];
  const halfSpan = arcSpan * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = -halfSpan + t * arcSpan;
    const taper = Math.sin(t * Math.PI);
    const width = 0.34 * Math.pow(taper, 0.72);
    const rOuter = radius * (0.96 + 0.08 * taper);
    const rInner = Math.max(0.08, rOuter - width);

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Outer edge (v = 1)
    verts.push(cosA * rOuter, 0, sinA * rOuter);
    uvs.push(t, 1.0);

    // Inner edge (v = 0)
    verts.push(cosA * rInner, 0, sinA * rInner);
    uvs.push(t, 0.0);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createStarProjectileGeometry(size = 0.22) {
  const shape = new THREE.Shape();
  const points = 5;
  const outerR = size * 1.25;
  const innerR = size * 0.52;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.36,
    bevelEnabled: true,
    bevelThickness: size * 0.14,
    bevelSize: size * 0.1,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

function createLeafProjectileGeometry(size = 0.22) {
  const shape = new THREE.Shape();
  shape.moveTo(0, size * 1.45);
  shape.quadraticCurveTo(size * 0.72, size * 0.2, 0, -size * 1.15);
  shape.quadraticCurveTo(-size * 0.72, size * 0.2, 0, size * 1.45);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.08,
    bevelEnabled: true,
    bevelThickness: size * 0.03,
    bevelSize: size * 0.03,
    bevelSegments: 1,
    curveSegments: 3,
  });
  geo.center();
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

export {
  createCrescentSlashGeometry,
  createCrossedSparkGeometry,
  createLeafProjectileGeometry,
  createStarProjectileGeometry,
};
