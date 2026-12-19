// Dragon and heavy beams.
// Moved verbatim out of ../vfxElemental.js; dispatched via the HANDLERS table in ../vfxElemental.js.
import {
  safeDir,
  safeDist,
  posScalar,
  spawnGroundRing,
  windupOrigin,
  spawnMuzzleBurst,
  spawnBurst,
} from './shared.js';

// ============================================================================
// 8. DRAGON & HEAVY BEAMS (8)
// ============================================================================

export function playHyperbeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const coreMat = ctx.flatMat(0xfef08a, { roughness: 0.52, emissive: 0xf59e0b, emissiveIntensity: 0.15 });
  const beamMat = ctx.flatMat(0xf59e0b, { roughness: 0.62, emissive: 0xd97706, emissiveIntensity: 0.15 });
  const jacketMat = ctx.flatMat(0xdc2626, { roughness: 0.68, transparent: true, opacity: 0.3, depthWrite: false });
  const ringMat = ctx.flatMat(0xfef3c7, { roughness: 0.58, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.9));
    ctx.faceDir(root, dir);
    const reticle = new THREE.Mesh(geos.reticleRing || geos.ringHex, ringMat);
    root.add(reticle);
    const prisms = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.pyramid, i % 2 === 0 ? beamMat : coreMat);
      p.userData = { a: (i / 6) * Math.PI * 2 };
      root.add(p);
      prisms.push(p);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        reticle.rotation.z = t * 8;
        reticle.scale.setScalar(posScalar(0.85 - t * 0.42));
        const r = 0.65 * (1 - t * 0.78);
        for (const p of prisms) {
          const a = p.userData.a + t * 9;
          p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
          p.rotation.set(t * 7, t * 9, a);
          p.scale.setScalar(posScalar(0.24 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0xf59e0b, 0.38, 0.78, 0.22 * durScale, 1.3);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);

    // Sleek faceted muzzle star-burst right at fromC
    const muzzle = new THREE.Group();
    muzzle.position.z = 0.16;
    const mStar12 = new THREE.Mesh(geos.star12, coreMat);
    const mStar5 = new THREE.Mesh(geos.star, beamMat);
    mStar5.position.z = 0.08;
    muzzle.add(mStar12, mStar5);
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? coreMat : beamMat);
      const a = (i / 6) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.1);
      f.rotation.z = a - Math.PI * 0.5;
      f.rotation.x = 0.5;
      f.scale.setScalar(0.42);
      muzzle.add(f);
    }
    root.add(muzzle);

    // Sleek golden-amber core + translucent crimson outer sheath
    const core = new THREE.Mesh(geos.cyl, coreMat);
    core.rotation.x = Math.PI * 0.5;
    core.position.z = dist * 0.5;
    const jacket = new THREE.Mesh(geos.cyl, jacketMat);
    jacket.rotation.x = Math.PI * 0.5;
    jacket.position.z = dist * 0.5;
    root.add(core, jacket);

    // Twisting faceted helical ribbon prisms spiraling tightly around the golden core
    const ribbons = [];
    const hCount = animOff ? 6 : 10;
    for (let i = 0; i < hCount; i++) {
      const p = new THREE.Mesh(i % 2 === 0 ? geos.pyramid : geos.spire, i % 3 === 0 ? coreMat : beamMat);
      p.userData = { ph: i / hCount, a: (i / hCount) * Math.PI * 4, strand: i % 2 === 0 ? 1 : -1 };
      root.add(p);
      ribbons.push(p);
    }

    const rings = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(geos.ringHex, ringMat);
      r.position.z = ((i + 0.5) / n) * dist;
      root.add(r);
      rings.push(r);
    }
    const dur = 0.46 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        muzzle.rotation.z = t * 14;
        muzzle.scale.setScalar(posScalar(0.72 * pulse));
        core.scale.set(posScalar(2.6 * pulse), dist, posScalar(2.6 * pulse));
        jacket.scale.set(posScalar(3.6 * pulse), dist, posScalar(3.6 * pulse));
        for (const p of ribbons) {
          const zFrac = (p.userData.ph + t * 1.45) % 1;
          const a = p.userData.a + t * 14 * p.userData.strand;
          const rad = 0.26 * pulse;
          p.position.set(Math.cos(a) * rad, Math.sin(a) * rad, zFrac * dist);
          p.rotation.set(t * 9, t * 11, a);
          p.scale.setScalar(posScalar(0.26 * pulse));
        }
        for (let i = 0; i < rings.length; i++) {
          rings[i].scale.setScalar(posScalar((0.52 + (i % 3) * 0.13) * pulse));
          rings[i].rotation.z = t * 10 * (i % 2 === 0 ? 1 : -1);
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const diamond = new THREE.Mesh(geos.octa, coreMat);
    diamond.position.y = 0.78;
    const shock = new THREE.Mesh(geos.torusCoil, beamMat);
    shock.rotation.x = Math.PI * 0.5;
    shock.position.y = 0.25;
    root.add(diamond, shock);
    const shards = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(i % 2 === 0 ? geos.spire : geos.pyramid, i % 3 === 0 ? coreMat : i % 3 === 1 ? beamMat : ringMat);
      const a = (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7);
      s.rotation.z = -Math.cos(a) * 0.48;
      s.rotation.x = Math.sin(a) * 0.48;
      root.add(s);
      shards.push(s);
    }
    ctx.add(
      root,
      0.5 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        diamond.rotation.y = t * 10;
        diamond.scale.setScalar(posScalar(1.45 * pop));
        shock.scale.setScalar(posScalar(0.55 + t * 1.65));
        shock.position.y = 0.18 + t * 0.55;
        for (const s of shards) s.scale.set(posScalar(1.0 * pop), posScalar(1.55 * pop), posScalar(1.0 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xf59e0b, 0.5, 1.05, 0.5 * durScale, 1.95);
    spawnGroundRing(ctx, toG, 0xdc2626, 0.35, 0.72, 0.5 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playSonicboom(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const ringMat = ctx.flatMat(0xbae6fd, { roughness: 0.48, side: THREE.DoubleSide });
  const coneMat = ctx.flatMat(0x38bdf8, { roughness: 0.55, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const snap = new THREE.Mesh(geos.reticleRing || geos.ringHex, ringMat);
    snap.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(snap, dir);
    ctx.add(
      snap,
      0.2 * durScale,
      (t) => {
        snap.scale.setScalar(posScalar(0.88 - t * 0.48));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const waves = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const cone = new THREE.Mesh(geos.tornadoRing, coneMat);
      cone.rotation.x = -Math.PI * 0.5;
      const ring = new THREE.Mesh(geos.ringHex, ringMat);
      const edge = new THREE.Mesh(geos.ringEdge, ringMat);
      grp.add(cone, ring, edge);
      grp.userData = { delay: i * 0.05 };
      ctx.faceDir(grp, dir);
      root.add(grp);
      waves.push(grp);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const w of waves) {
          const lt = Math.min(1, Math.max(0, (t - w.userData.delay) / 0.74));
          w.position.lerpVectors(fromC, toC, lt);
          const sc = (0.48 + lt * 1.15) * (lt > 0.8 ? (1 - lt) / 0.2 : 1);
          w.scale.setScalar(posScalar(sc));
          w.visible = t >= w.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.chevron, [0xbae6fd, 0x38bdf8], animOff ? 4 : 6, 1.15, 0.72, 0.34 * durScale, 0.55, 10);
    spawnGroundRing(ctx, toG, 0x38bdf8, 0.4, 0.84, 0.34 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playTriattack(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const fireMat = ctx.flatMat(0xef4444, { roughness: 0.68 });
  const iceMat = ctx.flatMat(0x22d3ee, { roughness: 0.42 });
  const boltMat = ctx.flatMat(0xfacc15, { roughness: 0.6 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    const items = [
      new THREE.Mesh(geos.flameTongue, fireMat),
      new THREE.Mesh(geos.snowflake || geos.star, iceMat),
      new THREE.Mesh(geos.bolt, boltMat),
    ];
    items.forEach((m, i) => {
      m.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(m);
    });
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const m of items) {
          const a = m.userData.a + t * 11;
          m.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.46, 0);
          m.rotation.z = t * 8;
          m.scale.setScalar(posScalar(0.55 * pop));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const mats = [fireMat, iceMat, boltMat];
    const triad = [];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const pyr = new THREE.Mesh(geos.pyramid, mats[i]);
      pyr.scale.setScalar(0.45);
      const spark = new THREE.Mesh(geos.octa, mats[(i + 1) % 3]);
      spark.position.y = -0.25;
      spark.scale.setScalar(0.18);
      grp.add(pyr, spark);
      grp.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(grp);
      triad.push(grp);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        const rad = 0.58 * (1 - t * 0.72);
        for (const p of triad) {
          const a = p.userData.a + t * 13;
          p.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
          p.rotation.set(t * 9, t * 11, a);
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const mats = [fireMat, iceMat, boltMat];
    const bursts = mats.map((m, i) => {
      const s = new THREE.Mesh(geos.star, m);
      s.rotation.y = (i / 3) * Math.PI;
      root.add(s);
      return s;
    });
    ctx.add(
      root,
      0.4 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        bursts.forEach((b, i) => {
          b.rotation.z = t * 9 * (i % 2 === 0 ? 1 : -1);
          b.scale.setScalar(posScalar((1.15 + i * 0.18) * pop));
        });
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xfacc15, 0.35, 0.7, 0.4 * durScale, 1.55);
    return { handled: true };
  }
  return null;
}

export function playDragonrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const indigoMat = ctx.flatMat(0x4338ca, { roughness: 0.65 });
  const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.62 });
  const flameMat = ctx.flatMat(0xea580c, { roughness: 0.72 });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85)).add(new THREE.Vector3(0, 0.25, 0));
    ctx.faceDir(root, dir);
    for (const s of [-0.36, 0.36]) {
      const horn = new THREE.Mesh(geos.dragonHorn || geos.fang, indigoMat);
      horn.position.set(s, 0.32, 0);
      horn.rotation.z = s > 0 ? -0.35 : 0.35;
      horn.scale.setScalar(1.25);
      root.add(horn);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.58 + Math.sin(t * Math.PI) * 0.46));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xf59e0b, 0x4338ca, 0.24 * durScale, 0.78);
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const crest = new THREE.Group();
    for (const s of [-0.32, 0.32]) {
      const h = new THREE.Mesh(geos.dragonHorn || geos.fang, goldMat);
      h.position.set(s, 0.2, 0.15);
      h.rotation.z = s > 0 ? -0.35 : 0.35;
      crest.add(h);
    }
    root.add(crest);
    const stream = [];
    const n = animOff ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 3 === 0 ? geos.torusCoil : geos.flameTongue, i % 3 === 0 ? indigoMat : i % 3 === 1 ? flameMat : goldMat);
      m.userData = { delay: i * 0.028, rad: (i % 3) * 0.12, a: i * 1.3 };
      root.add(m);
      stream.push(m);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        crest.position.set(0, 0, Math.min(1, t * 1.15) * dist);
        for (const s of stream) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.7));
          s.position.set(Math.cos(s.userData.a + lt * 10) * s.userData.rad, Math.sin(s.userData.a + lt * 10) * s.userData.rad, lt * dist);
          s.rotation.z = lt * 11;
          s.scale.setScalar(posScalar(0.9 * Math.sin(lt * Math.PI)));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toG, geos.flameTongue, [0x4338ca, 0xf59e0b, 0xea580c], animOff ? 5 : 8, 1.2, 1.0, 0.42 * durScale, 1.0, 6);
    spawnGroundRing(ctx, toG, 0x4338ca, 0.4, 0.85, 0.42 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playDragonbreath(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const tealMat = ctx.flatMat(0x14b8a6, { roughness: 0.65 });
  const vioMat = ctx.flatMat(0x8b5cf6, { roughness: 0.68 });
  if (phase === 'windup') {
    const sac = new THREE.Mesh(geos.icosa, tealMat);
    sac.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.add(
      sac,
      0.22 * durScale,
      (t) => {
        sac.scale.setScalar(posScalar(0.35 + Math.sin(t * Math.PI) * 0.35));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const sparks = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? geos.flameTongue : geos.octa, i % 2 === 0 ? tealMat : vioMat);
      m.userData = {
        delay: i * 0.032,
        spreadX: ((i % 5) - 2) * 0.24,
        spreadY: ((i % 3) - 1) * 0.16,
      };
      ctx.faceDir(m, dir);
      root.add(m);
      sparks.push(m);
    }
    const dur = 0.4 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const s of sparks) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.72));
          s.position.lerpVectors(fromC, toC, lt);
          s.position.x += s.userData.spreadX * lt;
          s.position.y += s.userData.spreadY * lt + Math.sin(lt * Math.PI) * 0.15;
          s.rotation.z = lt * 8;
          s.scale.setScalar(posScalar((0.4 + lt * 0.65) * Math.sin(lt * Math.PI)));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.zigzag, [0x14b8a6, 0x8b5cf6], animOff ? 4 : 6, 0.95, 0.65, 0.36 * durScale, 0.45, 11);
    return { handled: true };
  }
  return null;
}

export function playDracopulse(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const vioMat = ctx.flatMat(0x7c3aed, { roughness: 0.58 });
  const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.52 });
  if (phase === 'windup') {
    // Dragon-head silhouette aura
    const head = new THREE.Group();
    head.position.copy(windupOrigin(THREE, fromC, dir, 0.9));
    ctx.faceDir(head, dir);
    const snout = new THREE.Mesh(geos.jawPlate, vioMat);
    const hornL = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
    hornL.position.set(-0.34, 0.25, -0.1);
    hornL.rotation.z = 0.38;
    const hornR = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
    hornR.position.set(0.34, 0.25, -0.1);
    hornR.rotation.z = -0.38;
    head.add(snout, hornL, hornR);
    ctx.add(
      head,
      0.22 * durScale,
      (t) => {
        head.scale.setScalar(posScalar(0.75 + Math.sin(t * Math.PI) * 0.4));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const spheres = [];
    const n = animOff ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(geos.icosa, vioMat);
      core.scale.setScalar(0.55);
      const halo = new THREE.Mesh(geos.ringHex, cyanMat);
      ctx.faceDir(halo, dir);
      const finL = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
      finL.position.set(-0.28, 0.2, -0.1);
      finL.rotation.z = 0.4;
      const finR = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
      finR.position.set(0.28, 0.2, -0.1);
      finR.rotation.z = -0.4;
      grp.add(core, halo, finL, finR);
      grp.userData = { delay: i * 0.09, halo };
      root.add(grp);
      spheres.push(grp);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const s of spheres) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.72));
          s.position.lerpVectors(fromC, toC, lt);
          s.userData.halo.rotation.z = lt * 12;
          s.scale.setScalar(posScalar(0.85 + Math.sin(lt * Math.PI) * 0.35));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ring = new THREE.Mesh(geos.torusCoil, cyanMat);
    ring.position.copy(toC);
    ring.rotation.x = Math.PI * 0.5;
    ctx.add(
      ring,
      0.38 * durScale,
      (t) => {
        ring.scale.setScalar(posScalar(0.42 + t * 0.66));
        ring.rotation.z = t * 9;
      },
      []
    );
    spawnBurst(ctx, toC, geos.spire, [0x7c3aed, 0x22d3ee], animOff ? 4 : 6, 1.15, 0.85, 0.38 * durScale, 0.75, 8);
    spawnGroundRing(ctx, toG, 0x7c3aed, 0.4, 0.84, 0.38 * durScale, 1.7);
    return { handled: true };
  }
  return null;
}

export function playOutrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.65 });
  const furyMat = ctx.flatMat(0x7e22ce, { roughness: 0.68 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (const s of [-0.4, 0.4]) {
      const horn = new THREE.Mesh(geos.dragonHorn || geos.fang, crimMat);
      horn.position.set(s, 0.38, 0);
      horn.rotation.z = s > 0 ? -0.45 : 0.45;
      root.add(horn);
    }
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? crimMat : furyMat);
      const a = (i / 4) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      root.add(f);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.rotation.y = t * 10;
        root.scale.setScalar(posScalar(0.68 + Math.sin(t * Math.PI) * 0.42));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const claws = [];
    for (let i = 0; i < 4; i++) {
      const cl = new THREE.Mesh(geos.clawTri || geos.swordBlade, i % 2 === 0 ? crimMat : furyMat);
      cl.userData = { a: (i / 4) * Math.PI * 2 };
      root.add(cl);
      claws.push(cl);
    }
    const aura = new THREE.Mesh(geos.flameTongue, crimMat);
    aura.scale.setScalar(1.3);
    root.add(aura);
    const dur = 0.32 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        aura.rotation.y = t * 14;
        for (const cl of claws) {
          const a = cl.userData.a + t * 16;
          cl.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.35, Math.sin(a) * 0.52);
          cl.rotation.set(a, t * 12, 0.5);
          cl.scale.setScalar(posScalar(1.15 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const pillars = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.spire, i % 2 === 0 ? crimMat : furyMat);
      const a = (i / n) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
      root.add(p);
      pillars.push(p);
    }
    for (let i = 0; i < 4; i++) {
      const cl = new THREE.Mesh(geos.clawTri || geos.swordBlade, i % 2 === 0 ? crimMat : furyMat);
      cl.position.set((i - 1.5) * 0.28, 0.85, 0.25);
      cl.rotation.z = i % 2 === 0 ? 0.65 : -0.65;
      root.add(cl);
    }
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const p of pillars) p.scale.set(posScalar(0.95 * pop), posScalar(1.55 * pop), posScalar(0.95 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xdc2626, 0.45, 0.92, 0.46 * durScale, 1.85);
    return { handled: true };
  }
  return null;
}

export function playTwister(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const windMatA = ctx.flatMat(0x475569, { roughness: 0.78, side: THREE.DoubleSide });
  const windMatB = ctx.flatMat(0x6366f1, { roughness: 0.74, side: THREE.DoubleSide });
  const debrisMat = ctx.flatMat(0x64748b, { roughness: 0.88 });
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.78 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(geos.crescent, i === 0 ? windMatA : windMatB);
      c.rotation.x = Math.PI * 0.5;
      c.rotation.z = i * Math.PI;
      root.add(c);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.rotation.y = t * 14;
        root.scale.setScalar(posScalar(0.85 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'impact') {
    const root = new THREE.Group();
    const cycA = new THREE.Group();
    const cycB = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const rA = new THREE.Mesh(geos.tornadoRing, windMatA);
      rA.position.y = 0.28 + i * 0.38;
      rA.scale.setScalar(0.55 + i * 0.22);
      cycA.add(rA);
      const rB = new THREE.Mesh(geos.tornadoRing, windMatB);
      rB.position.y = 0.35 + i * 0.38;
      rB.scale.setScalar(0.48 + i * 0.22);
      cycB.add(rB);
    }
    root.add(cycA, cycB);
    const debris = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(i % 2 === 0 ? geos.leaf : (geos.boulder || geos.octa), i % 2 === 0 ? leafMat : debrisMat);
      d.userData = { a: (i / n) * Math.PI * 2, h: (i % 4) * 0.28 };
      root.add(d);
      debris.push(d);
    }
    const dur = 0.44 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        if (phase === 'travel') root.position.lerpVectors(fromG, toG, t);
        else root.position.copy(toG);
        const pop = Math.sin(t * Math.PI);
        cycA.position.set(Math.cos(t * 10) * 0.28, 0, Math.sin(t * 10) * 0.28);
        cycB.position.set(-cycA.position.x, 0, -cycA.position.z);
        cycA.rotation.y = t * 14;
        cycB.rotation.y = -t * 16;
        cycA.scale.setScalar(posScalar(pop));
        cycB.scale.setScalar(posScalar(pop));
        for (const d of debris) {
          const a = d.userData.a + t * 12;
          const r = 0.55 + t * 0.35;
          d.position.set(Math.cos(a) * r, 0.2 + d.userData.h + t * 0.85, Math.sin(a) * r);
          d.rotation.set(t * 9, a * 2, t * 7);
          d.scale.setScalar(posScalar((d.geometry === geos.leaf ? 0.72 : 0.28) * pop));
        }
      },
      []
    );
    if (phase === 'impact') spawnGroundRing(ctx, toG, 0x6366f1, 0.42, 0.88, 0.44 * durScale, 1.85);
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}
