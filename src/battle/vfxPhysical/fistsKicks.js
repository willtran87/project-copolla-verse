// Fists and kicks.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  triggerPulse,
  buildLowPolyFist,
  addPunchStarburst,
  buildBoot,
  makeFlatRingMesh,
  getFootGeo,
  getBoulderGeo,
  getReticleGeo,
} from './shared.js';

// =============================================================================
// 3. FISTS (7)
// =============================================================================

export function handleMegapunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.5, side: THREE.DoubleSide });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.72);
    ctx.faceDir(root, dir);
    const ring = new THREE.Mesh(geos.ringHex, goldMat);
    const sparks = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.octa, creamMat);
      sp.userData = { a: (i / 4) * Math.PI * 2 };
      sp.scale.setScalar(0.14);
      root.add(sp);
      sparks.push(sp);
    }
    root.add(ring);
    ctx.add(root, 0.18 * durScale, (t) => {
      ring.scale.setScalar(0.82 - t * 0.42);
      ring.rotation.z = t * 6;
      for (const sp of sparks) {
        const r = 0.52 * (1 - t * 0.55);
        sp.position.set(Math.cos(sp.userData.a + t * 5) * r, Math.sin(sp.userData.a + t * 5) * r, 0);
      }
      root.scale.setScalar(Math.max(0.01, popEnv(t) * 0.8));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const goldMat = ctx.flatMat(0xfbbf24, { roughness: 0.52 });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.56 });
    const wakeMat = ctx.flatMat(0xfef08a, { roughness: 0.5, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const fist = buildLowPolyFist(THREE, geos, goldMat, creamMat, goldMat);
    const coneWake = new THREE.Mesh(geos.coneUnit, wakeMat);
    coneWake.rotation.x = -Math.PI * 0.5;
    coneWake.position.z = -0.36;
    coneWake.scale.set(0.65, 0.85, 0.65);
    root.add(fist, coneWake);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      fist.rotation.z = t * 4;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const goldMat = ctx.flatMat(0xfbbf24, { roughness: 0.5, side: THREE.DoubleSide });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.55 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.72, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const chevs = [];
    const cn = animOff ? 4 : 6;
    for (let i = 0; i < cn; i++) {
      const ch = new THREE.Mesh(geos.chevron, i % 2 === 0 ? creamMat : goldMat);
      const a = (i / cn) * Math.PI * 2;
      ch.userData = { a };
      ch.rotation.z = a - Math.PI * 0.5;
      root.add(ch);
      chevs.push(ch);
    }
    const { burst, shards } = addPunchStarburst(THREE, geos, root, creamMat, goldMat, animOff ? 4 : 6);
    const ring = new THREE.Mesh(geos.ringHex, dustMat);
    ring.rotation.x = 0.25;
    root.add(ring);
    ctx.add(
      root,
      0.38 * durScale,
      (t) => {
        burst.rotation.z = t * 7;
        burst.scale.setScalar(Math.max(0.01, 1.05 * popEnv(t)));
        for (const sh of shards) {
          const r = 0.22 + t * 0.95;
          sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.14);
          sh.scale.setScalar(Math.max(0.01, 0.18 * (1 - t * 0.65)));
        }
        for (const ch of chevs) {
          const r = 0.25 + t * 0.78;
          ch.position.set(Math.cos(ch.userData.a) * r, Math.sin(ch.userData.a) * r, 0.12);
          ch.scale.setScalar(Math.max(0.01, 0.65 * (1 - t * 0.55)));
        }
        ring.scale.setScalar(0.45 + t * 0.7);
        dustMat.opacity = 0.72 * (1 - t);
        root.scale.setScalar(fadeOut(t, 0.74));
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.26, 0.26 * durScale);
    triggerPulse(ctx, -2.5, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleFirepunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const fireMat = ctx.flatMat(0xea580c, { roughness: 0.58, side: THREE.DoubleSide });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.72);
    ctx.faceDir(root, dir);
    const ring = new THREE.Mesh(geos.ringHex, fireMat);
    const sparks = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.octa, goldMat);
      sp.userData = { a: (i / 4) * Math.PI * 2 };
      sp.scale.setScalar(0.13);
      root.add(sp);
      sparks.push(sp);
    }
    root.add(ring);
    ctx.add(root, 0.18 * durScale, (t) => {
      ring.scale.setScalar(0.75 - t * 0.35);
      for (const sp of sparks) {
        const r = 0.48 * (1 - t * 0.5);
        sp.position.set(Math.cos(sp.userData.a + t * 5) * r, Math.sin(sp.userData.a + t * 5) * r, 0);
      }
      root.scale.setScalar(Math.max(0.01, popEnv(t) * 0.75));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.55 });
    const amberMat = ctx.flatMat(0xf97316, { roughness: 0.52 });
    const wakeMat = ctx.flatMat(0xf97316, { roughness: 0.52, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const fist = buildLowPolyFist(THREE, geos, crimMat, amberMat, crimMat);
    const coneWake = new THREE.Mesh(geos.coneUnit, wakeMat);
    coneWake.rotation.x = -Math.PI * 0.5;
    coneWake.position.z = -0.34;
    coneWake.scale.set(0.62, 0.8, 0.62);
    const tail = new THREE.Mesh(geos.flameTongue, amberMat);
    tail.rotation.x = -Math.PI * 0.5;
    tail.position.z = -0.45;
    tail.scale.setScalar(0.65);
    root.add(fist, coneWake, tail);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      fist.rotation.z = t * 4;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const crimMat = ctx.flatMat(0xcc4622, { roughness: 0.6, side: THREE.DoubleSide });
    const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const ring = new THREE.Mesh(geos.ringHex, crimMat);
    ring.rotation.x = 0.25;
    const flames = [];
    const fn = animOff ? 4 : 6;
    for (let i = 0; i < fn; i++) {
      const fl = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? orangeMat : goldMat);
      const a = (i / fn) * Math.PI * 2;
      fl.userData = { a };
      fl.rotation.z = a - Math.PI * 0.5;
      fl.scale.setScalar(0.65);
      root.add(fl);
      flames.push(fl);
    }
    const { burst, shards } = addPunchStarburst(THREE, geos, root, goldMat, orangeMat, animOff ? 4 : 5);
    root.add(ring);
    ctx.add(root, 0.36 * durScale, (t) => {
      burst.rotation.z = t * 6;
      burst.scale.setScalar(Math.max(0.01, 0.92 * popEnv(t)));
      ring.scale.setScalar(0.45 + t * 0.65);
      for (const sh of shards) {
        const r = 0.22 + t * 0.88;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.14);
        sh.scale.setScalar(Math.max(0.01, 0.18 * (1 - t * 0.65)));
      }
      for (const fl of flames) {
        const r = 0.24 + t * 0.62;
        fl.position.set(Math.cos(fl.userData.a) * r, Math.sin(fl.userData.a) * r, 0.12);
        fl.scale.setScalar(Math.max(0.01, 0.65 * popEnv(t)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.21, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleIcepunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const iceMat = ctx.flatMat(0x22d3ee, { roughness: 0.35, side: THREE.DoubleSide });
    const frostMat = ctx.flatMat(0xbae6fd, { roughness: 0.4 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.72);
    ctx.faceDir(root, dir);
    const ring = new THREE.Mesh(geos.ringHex, iceMat);
    const sp = new THREE.Mesh(geos.octa, frostMat);
    sp.scale.setScalar(0.18);
    root.add(ring, sp);
    ctx.add(root, 0.18 * durScale, (t) => {
      ring.scale.setScalar(0.76 - t * 0.36);
      sp.rotation.z = t * 6;
      root.scale.setScalar(Math.max(0.01, popEnv(t) * 0.75));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const cyanMat = ctx.flatMat(0x06b6d4, { roughness: 0.35 });
    const frostMat = ctx.flatMat(0xe0f2fe, { roughness: 0.4 });
    const wakeMat = ctx.flatMat(0xbae6fd, { roughness: 0.4, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const fist = buildLowPolyFist(THREE, geos, cyanMat, frostMat, cyanMat);
    const coneWake = new THREE.Mesh(geos.coneUnit, wakeMat);
    coneWake.rotation.x = -Math.PI * 0.5;
    coneWake.position.z = -0.34;
    coneWake.scale.set(0.62, 0.8, 0.62);
    const shard = new THREE.Mesh(geos.spire, frostMat);
    shard.rotation.x = Math.PI * 0.5;
    shard.position.z = 0.22;
    shard.scale.setScalar(0.45);
    root.add(fist, coneWake, shard);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      fist.rotation.z = -t * 3.5;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.35, side: THREE.DoubleSide });
    const frostMat = ctx.flatMat(0xbae6fd, { roughness: 0.38 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const ring = new THREE.Mesh(geos.ringHex, cyanMat);
    ring.rotation.x = 0.25;
    const { burst, shards } = addPunchStarburst(THREE, geos, root, frostMat, cyanMat, animOff ? 3 : 5);
    const flakes = [];
    const fn = animOff ? 4 : 6;
    for (let i = 0; i < fn; i++) {
      const fl = new THREE.Mesh(i % 2 === 0 ? (geos.snowflake || geos.star) : geos.spire, frostMat);
      fl.userData = { a: (i / fn) * Math.PI * 2 };
      root.add(fl);
      flakes.push(fl);
    }
    root.add(ring);
    ctx.add(root, 0.38 * durScale, (t) => {
      burst.rotation.z = -t * 6;
      burst.scale.setScalar(Math.max(0.01, 0.9 * popEnv(t)));
      ring.scale.setScalar(0.45 + t * 0.65);
      for (const sh of shards) {
        const r = 0.22 + t * 0.88;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.14);
        sh.scale.setScalar(Math.max(0.01, 0.16 * (1 - t * 0.65)));
      }
      for (const fl of flakes) {
        const r = 0.26 + t * 0.82;
        fl.position.set(Math.cos(fl.userData.a) * r, Math.sin(fl.userData.a) * r, 0.12);
        fl.rotation.z = t * 6;
        fl.scale.setScalar(Math.max(0.01, 0.36 * (1 - t * 0.65)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleThunderpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const boltMat = ctx.flatMat(0xfacc15, { roughness: 0.45, side: THREE.DoubleSide });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.72);
    ctx.faceDir(root, dir);
    const ring = new THREE.Mesh(geos.ringHex, boltMat);
    const sparks = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(geos.octa, sparkMat);
      b.userData = { a: (i / 3) * Math.PI * 2 };
      b.scale.setScalar(0.14);
      root.add(b);
      sparks.push(b);
    }
    root.add(ring);
    ctx.add(root, 0.17 * durScale, (t) => {
      ring.scale.setScalar(0.75 - t * 0.35);
      for (const sp of sparks) {
        const r = 0.45 * (1 - t * 0.5);
        sp.position.set(Math.cos(sp.userData.a + t * 8) * r, Math.sin(sp.userData.a + t * 8) * r, 0);
      }
      root.scale.setScalar(Math.max(0.01, popEnv(t) * 0.75));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const yelMat = ctx.flatMat(0xeab308, { roughness: 0.48 });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.45 });
    const wakeMat = ctx.flatMat(0xfef08a, { roughness: 0.45, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const fist = buildLowPolyFist(THREE, geos, yelMat, sparkMat, yelMat);
    const coneWake = new THREE.Mesh(geos.coneUnit, wakeMat);
    coneWake.rotation.x = -Math.PI * 0.5;
    coneWake.position.z = -0.34;
    coneWake.scale.set(0.62, 0.8, 0.62);
    const bolt = new THREE.Mesh(geos.bolt, sparkMat);
    bolt.rotation.x = Math.PI * 0.5;
    bolt.position.z = -0.45;
    bolt.scale.setScalar(0.65);
    root.add(fist, coneWake, bolt);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      fist.rotation.z = t * 5;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const yelMat = ctx.flatMat(0xeab308, { roughness: 0.48, side: THREE.DoubleSide });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const ring = new THREE.Mesh(geos.ringHex, yelMat);
    ring.rotation.x = 0.25;
    const { burst, shards } = addPunchStarburst(THREE, geos, root, sparkMat, yelMat, animOff ? 4 : 6);
    const bolts = [];
    const bn = animOff ? 4 : 6;
    for (let i = 0; i < bn; i++) {
      const b = new THREE.Mesh(i % 2 === 0 ? geos.bolt : geos.zigzag, sparkMat);
      const a = (i / bn) * Math.PI * 2;
      b.userData = { a };
      b.rotation.z = a;
      root.add(b);
      bolts.push(b);
    }
    root.add(ring);
    ctx.add(root, 0.36 * durScale, (t) => {
      burst.rotation.z = t * 9;
      burst.scale.setScalar(Math.max(0.01, 0.92 * popEnv(t)));
      ring.scale.setScalar(0.45 + t * 0.65);
      for (const sh of shards) {
        const r = 0.22 + t * 0.92;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.14);
        sh.scale.setScalar(Math.max(0.01, 0.18 * (1 - t * 0.65)));
      }
      for (const b of bolts) {
        const a = b.userData.a + t * 5;
        b.position.set(Math.cos(a) * (0.26 + t * 0.52), Math.sin(a) * (0.26 + t * 0.52), 0.12);
        b.scale.setScalar(Math.max(0.01, 0.52 * popEnv(t)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.21, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleDizzypunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.56 });
    const goldMat = ctx.flatMat(0xfef08a, { roughness: 0.52 });
    const wakeMat = ctx.flatMat(0xf472b6, { roughness: 0.56, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    const fist = buildLowPolyFist(THREE, geos, pinkMat, goldMat, pinkMat);
    const coneWake = new THREE.Mesh(geos.coneUnit, wakeMat);
    coneWake.rotation.x = -Math.PI * 0.5;
    coneWake.position.z = -0.34;
    coneWake.scale.set(0.62, 0.8, 0.62);
    root.add(fist, coneWake);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.x += Math.cos(t * Math.PI * 3) * 0.24;
      root.position.y += Math.sin(t * Math.PI * 3) * 0.2;
      ctx.faceDir(root, dir);
      fist.rotation.z = t * 14;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.56, side: THREE.DoubleSide });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
    const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const ring = new THREE.Mesh(geos.ringHex, pinkMat);
    ring.rotation.x = 0.25;
    const { burst, shards } = addPunchStarburst(THREE, geos, root, goldMat, cyanMat, animOff ? 3 : 5);
    const orbiters = [];
    const on = animOff ? 3 : 5;
    for (let i = 0; i < on; i++) {
      const m = new THREE.Mesh(i === 0 ? geos.questionMark : geos.star, i % 2 === 0 ? goldMat : cyanMat);
      m.userData = { a: (i / on) * Math.PI * 2 };
      root.add(m);
      orbiters.push(m);
    }
    root.add(ring);
    ctx.add(root, 0.42 * durScale, (t) => {
      burst.rotation.z = -t * 7;
      burst.scale.setScalar(Math.max(0.01, 0.88 * popEnv(t)));
      ring.scale.setScalar(0.45 + t * 0.65);
      for (const sh of shards) {
        const r = 0.22 + t * 0.85;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.14);
        sh.scale.setScalar(Math.max(0.01, 0.16 * (1 - t * 0.65)));
      }
      for (const o of orbiters) {
        const a = o.userData.a + t * 10;
        o.position.set(Math.cos(a) * 0.56, 0.52 + Math.sin(t * 10 + a) * 0.1, Math.sin(a) * 0.56);
        o.rotation.y = a;
        o.scale.setScalar(Math.max(0.01, 0.52 * popEnv(t)));
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.18, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleCometpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.4 });
    const skyMat = ctx.flatMat(0x38bdf8, { roughness: 0.5 });
    const wakeMat = ctx.flatMat(0x7dd3fc, { roughness: 0.45, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const f = buildLowPolyFist(THREE, geos, silverMat, skyMat, skyMat);
      f.scale.setScalar(0.82);
      const wake = new THREE.Mesh(geos.coneUnit, wakeMat);
      wake.rotation.x = -Math.PI * 0.5;
      wake.position.z = -0.3;
      wake.scale.set(0.5, 0.7, 0.5);
      grp.add(f, wake);
      grp.position.set((i - 1) * 0.26, (i % 2) * 0.16, -i * 0.24);
      root.add(grp);
    }
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.42 });
    const skyMat = ctx.flatMat(0x7dd3fc, { roughness: 0.48, side: THREE.DoubleSide });
    const starMat = ctx.flatMat(0xfef08a, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const { burst, shards } = addPunchStarburst(THREE, geos, root, starMat, skyMat, animOff ? 3 : 5);
    const comets = [];
    const n = animOff ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const st = new THREE.Mesh(geos.star, starMat);
      st.scale.setScalar(0.68);
      const rg = new THREE.Mesh(geos.ringHex, skyMat);
      rg.scale.setScalar(0.55);
      grp.add(st, rg);
      grp.userData = {
        ox: ((i % 2) * 2 - 1) * 0.28,
        oy: (i < 2 ? 1 : -1) * 0.22,
        delay: i * 0.11,
      };
      root.add(grp);
      comets.push(grp);
    }
    ctx.add(root, 0.44 * durScale, (t) => {
      burst.rotation.z = t * 8;
      burst.scale.setScalar(Math.max(0.01, 0.9 * popEnv(t)));
      for (const sh of shards) {
        const r = 0.24 + t * 0.9;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.16);
        sh.scale.setScalar(Math.max(0.01, 0.16 * (1 - t * 0.65)));
      }
      for (const c of comets) {
        const lt = segProg(t, c.userData.delay, 0.46);
        c.visible = t >= c.userData.delay && lt < 0.98;
        c.position.set(c.userData.ox, c.userData.oy, 0.14);
        c.rotation.z = lt * 8;
        c.scale.setScalar(Math.max(0.01, popEnv(lt) * 1.1));
      }
    });
    triggerShake(ctx, animOff ? 0.06 : 0.18, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleMachpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.35 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.72);
    ctx.faceDir(root, dir);
    const ret = new THREE.Mesh(getReticleGeo(geos), cyanMat);
    const sp = new THREE.Mesh(geos.octa, cyanMat);
    sp.scale.setScalar(0.14);
    root.add(ret, sp);
    ctx.add(root, 0.16 * durScale, (t) => {
      ret.scale.setScalar(Math.max(0.01, 0.85 - t * 0.45));
      ret.rotation.z = t * 6;
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.3 });
    const whiteMat = ctx.flatMat(0xf0f9ff, { roughness: 0.35 });
    const wakeMat = ctx.flatMat(0xbae6fd, { roughness: 0.35, transparent: true, opacity: 0.36, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const fist = buildLowPolyFist(THREE, geos, cyanMat, whiteMat, cyanMat);
    const cone = new THREE.Mesh(geos.coneUnit, wakeMat);
    cone.rotation.x = -Math.PI * 0.5;
    cone.position.z = -0.34;
    cone.scale.set(0.66, 0.95, 0.66);
    root.add(fist, cone);
    const dur = (animOff ? 0.055 : 0.115) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const cyanMat = ctx.flatMat(0x06b6d4, { roughness: 0.34 });
    const whiteMat = ctx.flatMat(0xe0f2fe, { roughness: 0.35, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const ret = new THREE.Mesh(getReticleGeo(geos), cyanMat);
    ret.position.z = 0.15;
    const ring = new THREE.Mesh(geos.ringHex, whiteMat);
    ring.rotation.x = 0.25;
    const { burst, shards } = addPunchStarburst(THREE, geos, root, whiteMat, cyanMat, animOff ? 3 : 5);
    root.add(ret, ring);

    ctx.add(root, 0.3 * durScale, (t) => {
      burst.rotation.z = t * 12;
      burst.scale.setScalar(Math.max(0.01, 0.95 * popEnv(t)));
      for (const sh of shards) {
        const r = 0.22 + t * 1.05;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.16);
        sh.scale.setScalar(Math.max(0.01, 0.16 * (1 - t * 0.7)));
      }
      ring.scale.setScalar(0.45 + t * 0.7);
      ret.scale.setScalar(0.45 + t * 0.65);
      ret.rotation.z = t * 10;
      root.scale.setScalar(fadeOut(t, 0.72));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.18 * durScale);
    return { handled: true };
  }
  return null;
}

// =============================================================================
// 4. KICKS (7)
// =============================================================================

export function handleMegakick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const boot = buildBoot(THREE, geos, orangeMat, orangeMat, 1.1);
    boot.position.z = -0.35;
    root.add(boot);
    ctx.add(root, 0.2 * durScale, (t) => {
      boot.rotation.x = -0.4 + t * 0.3;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const soleMat = ctx.flatMat(0xf97316, { roughness: 0.6 });
    const treadMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const boot = buildBoot(THREE, geos, soleMat, treadMat, 1.25);
    boot.rotation.x = 0.45;
    root.add(boot);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const soleMat = ctx.flatMat(0xf97316, { roughness: 0.62 });
    const treadMat = ctx.flatMat(0xfef3c7, { roughness: 0.68 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const megaBoot = buildBoot(THREE, geos, soleMat, treadMat, 1.48);
    megaBoot.rotation.x = 0.45;
    const stamp = new THREE.Mesh(getFootGeo(geos), treadMat);
    stamp.position.z = 0.28;
    stamp.scale.set(1.4, 1.4, 0.55);
    const wedges = [];
    const wn = animOff ? 4 : 6;
    for (let i = 0; i < wn; i++) {
      const a = (i / wn) * Math.PI * 2;
      const w = new THREE.Mesh(geos.chevron, i % 2 === 0 ? soleMat : treadMat);
      w.userData = { a };
      w.rotation.z = a - Math.PI * 0.5;
      root.add(w);
      wedges.push(w);
    }
    root.add(megaBoot, stamp);
    ctx.add(root, 0.42 * durScale, (t) => {
      megaBoot.position.z = (1 - t) * -0.4;
      stamp.scale.setScalar(0.8 + t * 0.85);
      for (const w of wedges) {
        const r = 0.35 + t * 0.88;
        w.position.set(Math.cos(w.userData.a) * r, Math.sin(w.userData.a) * r, 0.16);
        w.scale.setScalar(Math.max(0.01, (1 - t * 0.55) * 0.95));
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.28, 0.28 * durScale);
    triggerPulse(ctx, -2.5, 0.25 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleHighjumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.6, side: THREE.DoubleSide });
    const ring = makeFlatRingMesh(THREE, geos, redMat);
    ring.position.copy(fromG).add(new THREE.Vector3(0, 0.06, 0));
    ctx.add(ring, 0.2 * durScale, (t) => ring.scale.setScalar(0.5 + t * 1.3));
    return { handled: true };
  }
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.62 });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const root = new THREE.Group();
    const boot = buildBoot(THREE, geos, redMat, creamMat, 1.15);
    boot.rotation.x = 0.9;
    root.add(boot);
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.55;
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const bootMat = ctx.flatMat(0xdc2626, { roughness: 0.62 });
    const soleMat = ctx.flatMat(0xfef3c7, { roughness: 0.68 });
    const trailMat = ctx.flatMat(0xfbbf24, { roughness: 0.68, transparent: true, opacity: 0.78, dynamicOpacity: true, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const boot = buildBoot(THREE, geos, bootMat, soleMat, 1.3);
    boot.rotation.x = 1.05;
    const plume = new THREE.Mesh(geos.coneUnit, trailMat);
    plume.rotation.x = Math.PI;
    plume.scale.set(0.95, 2.2, 0.95);
    const stampRing = makeFlatRingMesh(THREE, geos, trailMat);
    stampRing.position.y = -0.35;
    root.add(boot, plume, stampRing);
    ctx.add(
      root,
      0.42 * durScale,
      (t) => {
        const drop = 1.9 * Math.max(0, 1 - t * 2.1);
        boot.position.y = drop;
        plume.position.y = drop + 0.6;
        stampRing.scale.setScalar(0.4 + t * 1.75);
        trailMat.opacity = 0.78 * (1 - t);
        root.scale.setScalar(fadeOut(t, 0.75));
      },
      [trailMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.27, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleHijumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.52 });
    const crimMat = ctx.flatMat(0xb91c1c, { roughness: 0.58 });
    const root = new THREE.Group();
    const boot = buildBoot(THREE, geos, crimMat, goldMat, 1.15);
    const coil = new THREE.Mesh(geos.torusCoil, goldMat);
    coil.rotation.x = Math.PI * 0.5;
    root.add(boot, coil);
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.65;
      root.rotation.y = t * 10;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const crimMat = ctx.flatMat(0xb91c1c, { roughness: 0.58 });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.52, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const boot = buildBoot(THREE, geos, crimMat, goldMat, 1.32);
    boot.rotation.x = 1.25;
    const cleave = new THREE.Mesh(geos.crescent, goldMat);
    cleave.rotation.y = Math.PI * 0.5;
    cleave.scale.setScalar(1.35);
    const topRing = makeFlatRingMesh(THREE, geos, goldMat);
    topRing.position.y = 0.9;
    const botRing = new THREE.Mesh(getFootGeo(geos), goldMat);
    botRing.position.y = -0.35;
    botRing.scale.set(1.5, 0.3, 1.5);
    root.add(boot, cleave, topRing, botRing);
    ctx.add(root, 0.42 * durScale, (t) => {
      const drop = 1.95 * Math.max(0, 1 - t * 2.2);
      boot.position.y = drop;
      boot.rotation.y = (1 - Math.min(1, t * 2)) * 4;
      topRing.scale.setScalar(Math.max(0.01, (1.2 - t * 0.9)));
      botRing.scale.set(1.1 + t * 0.8, 0.3, 1.1 + t * 0.8);
      cleave.scale.setScalar(Math.max(0.01, 1.35 * popEnv(t)));
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.27, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleJumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const amberMat = ctx.flatMat(0xf59e0b, { roughness: 0.62 });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.68 });
    const root = new THREE.Group();
    const boot = buildBoot(THREE, geos, amberMat, creamMat, 0.95);
    root.add(boot);
    const dur = (animOff ? 0.07 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 0.85;
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const amberMat = ctx.flatMat(0xf59e0b, { roughness: 0.64 });
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.7, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const boot = buildBoot(THREE, geos, amberMat, creamMat, 1.05);
    boot.rotation.set(0.75, 0, -0.35);
    const arc = new THREE.Mesh(geos.crescent, creamMat);
    arc.rotation.z = -0.35;
    const stamp = new THREE.Mesh(getFootGeo(geos), creamMat);
    stamp.position.z = 0.22;
    stamp.scale.set(0.95, 0.95, 0.35);
    root.add(boot, arc, stamp);
    ctx.add(root, 0.36 * durScale, (t) => {
      const drop = 0.95 * Math.max(0, 1 - t * 2.2);
      boot.position.y = drop;
      arc.scale.setScalar(0.7 + t * 0.65);
      stamp.scale.setScalar(Math.max(0.01, (0.6 + t * 0.7) * fadeOut(t, 0.72)));
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.18, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleRollingkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const fireMat = ctx.flatMat(0xf97316, { roughness: 0.58 });
    const yelMat = ctx.flatMat(0xfef08a, { roughness: 0.6 });
    const root = new THREE.Group();
    const ring = new THREE.Mesh(geos.torusCoil, fireMat);
    ring.rotation.x = Math.PI * 0.5;
    const arc = new THREE.Mesh(geos.crescent, yelMat);
    arc.rotation.x = Math.PI * 0.5;
    root.add(ring, arc);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.rotation.y = t * 14;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const fireMat = ctx.flatMat(0xf97316, { roughness: 0.6 });
    const bootMat = ctx.flatMat(0xef4444, { roughness: 0.68 });
    const soleMat = ctx.flatMat(0xfef08a, { roughness: 0.68, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const vortex = new THREE.Mesh(geos.torusCoil, fireMat);
    vortex.rotation.x = Math.PI * 0.5;
    vortex.scale.setScalar(0.95);
    const arc = new THREE.Mesh(geos.crescent, soleMat);
    arc.rotation.x = Math.PI * 0.5;
    arc.scale.setScalar(1.08);
    const boot = buildBoot(THREE, geos, bootMat, soleMat, 0.96);
    boot.position.set(0.55, 0, 0);
    root.add(vortex, arc, boot);
    ctx.add(root, 0.4 * durScale, (t) => {
      root.rotation.y = t * 14;
      arc.rotation.z = t * Math.PI * 4;
      vortex.scale.setScalar(0.75 + Math.sin(t * Math.PI) * 0.35);
      root.scale.setScalar(fadeOut(t, 0.72));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.19, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleLowkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromG, toG, new THREE.Vector3());
  if (phase === 'travel') {
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88 });
    const chev = new THREE.Mesh(geos.chevron, dustMat);
    chev.rotation.x = -Math.PI * 0.5;
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(chev, dur, (t) => {
      chev.position.lerpVectors(fromG, toG, t);
      chev.position.y += 0.14;
      ctx.faceDir(chev, dir);
      chev.rotateX(-Math.PI * 0.5);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const bootMat = ctx.flatMat(0xd97706, { roughness: 0.72 });
    const soleMat = ctx.flatMat(0xfef3c7, { roughness: 0.78, side: THREE.DoubleSide });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.9, transparent: true, opacity: 0.76, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.14, 0));
    ctx.faceDir(root, dir);

    const sweep = new THREE.Mesh(geos.crescent, soleMat);
    sweep.rotation.x = Math.PI * 0.5;
    sweep.scale.setScalar(1.18);
    const boot = buildBoot(THREE, geos, bootMat, soleMat, 0.88);
    boot.position.set(0.45, 0.08, 0.12);
    const puffs = [];
    const pn = animOff ? 3 : 5;
    for (let i = 0; i < pn; i++) {
      const p = new THREE.Mesh(getBoulderGeo(geos), dustMat);
      p.userData = { a: (i / pn) * Math.PI * 2 };
      root.add(p);
      puffs.push(p);
    }
    root.add(sweep, boot);
    ctx.add(
      root,
      0.38 * durScale,
      (t) => {
        sweep.rotation.z = -1.3 + t * 2.7;
        boot.position.x = 0.52 - t * 1.04;
        boot.rotation.y = -0.8 + t * 1.6;
        for (const p of puffs) {
          const r = 0.25 + t * 0.72;
          p.position.set(Math.cos(p.userData.a) * r, 0.08 + Math.sin(t * Math.PI) * 0.22, Math.sin(p.userData.a) * r);
          p.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.6)));
        }
        dustMat.opacity = 0.76 * (1 - t);
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.05 : 0.15, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleDoublekick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const yelMat = ctx.flatMat(0xfacc15, { roughness: 0.6 });
    const root = new THREE.Group();
    for (const sx of [-0.22, 0.22]) {
      const ch = new THREE.Mesh(geos.chevron, yelMat);
      ch.position.x = sx;
      ch.rotation.x = Math.PI * 0.5;
      root.add(ch);
    }
    const dur = (animOff ? 0.07 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const bootMat = ctx.flatMat(0xfacc15, { roughness: 0.66 });
    const soleMat = ctx.flatMat(0xfef9c3, { roughness: 0.7, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const leftBoot = buildBoot(THREE, geos, bootMat, soleMat, 0.9);
    leftBoot.position.set(-0.42, 0.2, 0.05);
    leftBoot.rotation.z = -0.35;
    const rightBoot = buildBoot(THREE, geos, bootMat, soleMat, 0.9);
    rightBoot.position.set(0.42, -0.1, 0.05);
    rightBoot.rotation.z = 0.35;
    const arcL = new THREE.Mesh(geos.crescent, soleMat);
    arcL.position.set(-0.3, 0.2, 0.22);
    arcL.rotation.z = -0.4;
    const arcR = new THREE.Mesh(geos.crescent, soleMat);
    arcR.position.set(0.3, -0.1, 0.22);
    arcR.rotation.z = 0.4;
    const stamp = new THREE.Mesh(getFootGeo(geos), soleMat);
    stamp.scale.set(0.85, 0.85, 0.3);
    root.add(leftBoot, rightBoot, arcL, arcR, stamp);
    ctx.add(root, 0.42 * durScale, (t) => {
      const p1 = popEnv(Math.min(1, t * 1.65));
      const p2 = popEnv(segProg(t, 0.35, 0.6));
      leftBoot.scale.setScalar(Math.max(0.01, p1 * 0.95));
      arcL.scale.setScalar(Math.max(0.01, p1 * 0.9));
      rightBoot.scale.setScalar(Math.max(0.01, p2 * 0.95));
      arcR.scale.setScalar(Math.max(0.01, p2 * 0.9));
      stamp.scale.setScalar(Math.max(0.01, (p1 + p2) * 0.65));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.16, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}
