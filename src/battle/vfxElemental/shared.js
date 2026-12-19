// Shared vector helpers and reusable spawn effects (rings, muzzle bursts, windups).
// Moved verbatim out of ../vfxElemental.js; used by the sibling family modules.

export function safeDir(THREE, from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
  else d.normalize();
  return d;
}

export function safeDist(from, to, min = 0.6) {
  return Math.max(min, from.distanceTo(to));
}

export function posScalar(v) {
  return Math.max(0.01, v);
}

export function spawnGroundRing(ctx, pos, color, rInner, rOuter, dur, maxScale = 1.65, spin = 0) {
  const ring = ctx.makeGroundRing(color, rInner, rOuter);
  ring.position.copy(pos);
  ring.position.y += 0.03;
  ctx.add(
    ring,
    dur,
    (t) => {
      const s = 0.35 + t * maxScale;
      const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1;
      ring.scale.setScalar(posScalar(s * fade));
      if (spin !== 0) ring.rotation.z = t * spin;
    },
    []
  );
}

export function windupOrigin(THREE, fromC, dir, dist = 0.65) {
  return new THREE.Vector3().copy(fromC).addScaledVector(dir, dist);
}

export function spawnMuzzleBurst(ctx, fromC, dir, colorA, colorB, dur = 0.2, scale = 0.58) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const matA = ctx.flatMat(colorA, { roughness: 0.58 });
  const matB = ctx.flatMat(colorB, { roughness: 0.55, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromC);
  ctx.faceDir(root, dir);
  const star = new THREE.Mesh(geos.star, matA);
  star.position.z = 0.1;
  const ring = new THREE.Mesh(geos.ringHex, matB);
  ring.position.z = 0.16;
  const spikes = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? matA : matB);
    const a = (i / 4) * Math.PI * 2 + 0.35;
    sp.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.12);
    sp.rotation.z = a - Math.PI * 0.5;
    sp.rotation.x = 0.42;
    root.add(sp);
    spikes.push(sp);
  }
  root.add(star, ring);
  ctx.add(
    root,
    dur,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      star.rotation.z = t * 12;
      star.scale.setScalar(posScalar(scale * 0.92 * pop));
      ring.rotation.z = -t * 9;
      ring.scale.setScalar(posScalar(scale * (0.55 + t * 0.55) * pop));
      for (const s of spikes) s.scale.setScalar(posScalar(scale * 0.45 * pop));
    },
    []
  );
}

export function spawnConvergeWindup(ctx, pos, dir, geo, colorA, colorB, dur, count = 4, radius = 0.54, scale = 0.28) {
  const THREE = ctx.THREE;
  const matA = ctx.flatMat(colorA, { roughness: 0.72 });
  const matB = ctx.flatMat(colorB, { roughness: 0.72 });
  const root = new THREE.Group();
  root.position.copy(windupOrigin(THREE, pos, dir, 0.55));
  ctx.faceDir(root, dir);
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
    m.userData = { a: (i / count) * Math.PI * 2 };
    root.add(m);
    items.push(m);
  }
  ctx.add(
    root,
    dur,
    (t) => {
      const r = radius * (1 - t * 0.82);
      const pop = Math.sin(t * Math.PI);
      for (const m of items) {
        const a = m.userData.a + t * 9;
        m.position.set(Math.cos(a) * r, Math.sin(a) * r, t * 0.26);
        m.rotation.set(t * 6, t * 8, a);
        m.scale.setScalar(posScalar(scale * (0.45 + pop * 0.7)));
      }
    },
    []
  );
}

export function spawnBurst(ctx, pos, geo, colors, count, spread, rise, dur, scale = 0.26, spin = 7) {
  const THREE = ctx.THREE;
  const mats = colors.map((c) => ctx.flatMat(c, { roughness: 0.72 }));
  const root = new THREE.Group();
  root.position.copy(pos);
  const shards = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mats[i % mats.length]);
    const a = (i / count) * Math.PI * 2;
    m.userData = {
      dx: Math.cos(a) * spread * (0.75 + (i % 3) * 0.22),
      dz: Math.sin(a) * spread * (0.75 + (i % 3) * 0.22),
      dy: rise * (0.65 + (i % 2) * 0.45),
    };
    root.add(m);
    shards.push(m);
  }
  ctx.add(
    root,
    dur,
    (t) => {
      for (const s of shards) {
        s.position.set(s.userData.dx * t, Math.sin(t * Math.PI) * s.userData.dy, s.userData.dz * t);
        s.rotation.set(t * spin, t * spin * 0.7, t * spin * 0.5);
        s.scale.setScalar(posScalar(scale * (1 - t * 0.72)));
      }
    },
    []
  );
}
