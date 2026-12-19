// Throws / stomps / bones / projectiles / explosions.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  triggerPulse,
  buildBoot,
  buildBoneMesh,
  makeFlatRingMesh,
  getFootGeo,
  getBoulderGeo,
  getSkullGeo,
  getReticleGeo,
} from './shared.js';

export function handleSubmission(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.52 });
    const coil = new THREE.Mesh(geos.torusCoil, goldMat);
    const dur = (animOff ? 0.09 : 0.23) * durScale;
    ctx.add(coil, dur, (t) => {
      coil.position.lerpVectors(fromC, toC, t);
      coil.position.y += Math.sin(t * Math.PI) * 0.85;
      coil.rotation.set(t * 8, t * 10, 0);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.52 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88, side: THREE.DoubleSide });
    const starMat = ctx.flatMat(0xfef08a, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);

    const ringLock = new THREE.Mesh(geos.torusCoil, goldMat);
    ringLock.rotation.x = Math.PI * 0.5;
    ringLock.scale.setScalar(1.02);
    const shackle = new THREE.Mesh(geos.lockShackle, goldMat);
    shackle.position.y = 0.25;
    shackle.scale.setScalar(1.32);
    const crater = makeFlatRingMesh(THREE, geos, dustMat);
    crater.position.y = toG.y - toC.y + 0.06;
    const stars = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const s = new THREE.Mesh(geos.star, starMat);
      s.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(s);
      stars.push(s);
    }
    root.add(ringLock, shackle, crater);
    ctx.add(root, 0.46 * durScale, (t) => {
      ringLock.rotation.z = t * 14;
      ringLock.scale.setScalar(Math.max(0.01, (0.85 + popEnv(t) * 0.27) * fadeOut(t, 0.76)));
      shackle.rotation.y = t * 10;
      crater.scale.setScalar(0.5 + t * 1.65);
      for (const s of stars) {
        const a = s.userData.a + t * 12;
        s.position.set(Math.cos(a) * 0.88, Math.sin(t * 14 + a) * 0.35, Math.sin(a) * 0.88);
        s.scale.setScalar(Math.max(0.01, 0.88 * popEnv(t)));
      }
    });
    triggerShake(ctx, animOff ? 0.08 : 0.25, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSeismictoss(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const skyMat = ctx.flatMat(0x38bdf8, { roughness: 0.55, side: THREE.DoubleSide });
    const ring = makeFlatRingMesh(THREE, geos, skyMat);
    ring.position.copy(fromG).add(new THREE.Vector3(0, 0.08, 0));
    ctx.add(ring, 0.2 * durScale, (t) => {
      ring.position.y = fromG.y + 0.08 + t * 1.45;
      ring.scale.setScalar(0.55 + t * 0.75);
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const seaMat = ctx.flatMat(0x0284c7, { roughness: 0.65 });
    const landMat = ctx.flatMat(0x22c55e, { roughness: 0.82 });
    const globe = new THREE.Group();
    const sphere = new THREE.Mesh(geos.icosa, seaMat);
    globe.add(sphere);
    const patch = new THREE.Mesh(geos.icosa, landMat);
    patch.position.set(0.28, 0.2, 0.4);
    patch.scale.setScalar(0.45);
    globe.add(patch);
    const dur = (animOff ? 0.1 : 0.31) * durScale;
    ctx.add(globe, dur, (t) => {
      globe.position.lerpVectors(fromC, toC, t);
      globe.position.y += Math.sin(t * Math.PI) * 1.8;
      globe.rotation.y = t * 8;
      globe.scale.setScalar(0.75 + t * 0.45);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const seaMat = ctx.flatMat(0x0284c7, { roughness: 0.65 });
    const landMat = ctx.flatMat(0x22c55e, { roughness: 0.82 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.9, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.58, 0));

    const globe = new THREE.Mesh(geos.icosa, seaMat);
    globe.scale.setScalar(1.38);
    for (const [cx, cy, cz, cs] of [
      [0.32, 0.25, 0.45, 0.44],
      [-0.42, 0.12, 0.36, 0.4],
      [0.12, -0.36, 0.46, 0.36],
      [-0.18, 0.38, -0.4, 0.42],
    ]) {
      const patch = new THREE.Mesh(geos.icosa, landMat);
      patch.position.set(cx, cy, cz);
      patch.scale.setScalar(cs);
      globe.add(patch);
    }
    const crater = makeFlatRingMesh(THREE, geos, dustMat);
    crater.position.y = -0.5;
    root.add(globe, crater);
    ctx.add(root, 0.56 * durScale, (t) => {
      globe.rotation.y = t * Math.PI * 2.2;
      const pop = t < 0.2 ? t / 0.2 : fadeOut(t, 0.75);
      globe.scale.setScalar(Math.max(0.01, 1.38 * pop));
      crater.scale.setScalar(0.5 + t * 2.1);
    });
    triggerShake(ctx, animOff ? 0.1 : 0.32, 0.35 * durScale);
    triggerPulse(ctx, -4.2, 0.32 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleStomp(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const stoneMat = ctx.flatMat(0x78716c, { roughness: 0.85 });
    const boot = buildBoot(THREE, geos, stoneMat, stoneMat, 1.1);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(boot, dur, (t) => {
      boot.position.lerpVectors(fromC, toC, t);
      boot.position.y += Math.sin(t * Math.PI) * 1.25;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const stampMat = ctx.flatMat(0xd6d3d1, { roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.75, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);

    const foot = new THREE.Mesh(getFootGeo(geos), rockMat);
    foot.scale.set(1.3, 0.8, 1.3);
    const stamp = makeFlatRingMesh(THREE, geos, stampMat);
    stamp.position.y = 0.06;
    const chunks = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(getBoulderGeo(geos), i % 2 === 0 ? rockMat : stampMat);
      m.userData = { a: (i / n) * Math.PI * 2 };
      root.add(m);
      chunks.push(m);
    }
    root.add(foot, stamp);
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const drop = Math.min(1, t / 0.25);
        foot.position.y = (1 - drop) * 1.65 + 0.22;
        const post = segProg(t, 0.2, 0.8);
        stamp.scale.setScalar(0.45 + post * 1.85);
        stampMat.opacity = 0.75 * (1 - post);
        for (const c of chunks) {
          const r = 0.25 + post * 1.1;
          c.visible = t >= 0.2;
          c.position.set(Math.cos(c.userData.a) * r, Math.sin(post * Math.PI) * 0.55, Math.sin(c.userData.a) * r);
          c.rotation.set(post * 6, post * 5, 0);
          c.scale.setScalar(Math.max(0.01, 0.26 * (1 - post * 0.7)));
        }
        root.scale.setScalar(fadeOut(t, 0.78));
      },
      [stampMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.24, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleBodyslam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const amberMat = ctx.flatMat(0xfde68a, { roughness: 0.75 });
    const dome = new THREE.Mesh(geos.icosa, amberMat);
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(dome, dur, (t) => {
      dome.position.lerpVectors(fromC, toC, t);
      dome.position.y += Math.sin(t * Math.PI) * 1.15;
      dome.scale.set(1.0, 0.85, 1.0);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const bellyMat = ctx.flatMat(0xfde68a, { roughness: 0.78, side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.92, side: THREE.DoubleSide, transparent: true, opacity: 0.74, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);

    const belly = new THREE.Mesh(geos.shellDome, bellyMat);
    belly.position.y = 0.08;
    belly.scale.set(1.45, 0.65, 1.45);
    const shockA = makeFlatRingMesh(THREE, geos, dustMat);
    shockA.position.y = 0.05;
    const shockB = makeFlatRingMesh(THREE, geos, dustMat);
    shockB.position.y = 0.08;
    const rubble = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(getBoulderGeo(geos), rockMat);
      m.userData = { a: (i / n) * Math.PI * 2, h: 0.55 + (i % 3) * 0.22 };
      root.add(m);
      rubble.push(m);
    }
    root.add(belly, shockA, shockB);
    ctx.add(
      root,
      0.48 * durScale,
      (t) => {
        belly.scale.set(1.3 + t * 0.4, Math.max(0.1, 0.75 * fadeOut(t, 0.6)), 1.3 + t * 0.4);
        shockA.scale.setScalar(0.5 + t * 2.1);
        shockB.scale.setScalar(0.3 + t * 1.45);
        dustMat.opacity = 0.74 * (1 - t);
        for (const c of rubble) {
          c.position.set(Math.cos(c.userData.a) * 1.2 * t, Math.sin(t * Math.PI) * c.userData.h, Math.sin(c.userData.a) * 1.2 * t);
          c.rotation.set(t * 7, t * 5, 0);
          c.scale.setScalar(Math.max(0.01, 0.28 * fadeOut(t, 0.72)));
        }
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.28, 0.3 * durScale);
    triggerPulse(ctx, -2.5, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleHeadbutt(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const ivoryMat = ctx.flatMat(0xf5f1e6, { roughness: 0.6 });
    const skull = new THREE.Mesh(getSkullGeo(geos), ivoryMat);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(skull, dur, (t) => {
      skull.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(skull, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const skullMat = ctx.flatMat(0xf5f1e6, { roughness: 0.58 });
    const slateMat = ctx.flatMat(0x94a3b8, { roughness: 0.65 });
    const starMat = ctx.flatMat(0xfacc15, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const skull = new THREE.Mesh(getSkullGeo(geos), skullMat);
    skull.scale.setScalar(1.2);
    const ring = new THREE.Mesh(geos.ringHex, slateMat);
    const stars = [];
    for (let i = 0; i < (animOff ? 2 : 4); i++) {
      const s = new THREE.Mesh(geos.star, starMat);
      s.userData = { a: (i / (animOff ? 2 : 4)) * Math.PI * 2 };
      root.add(s);
      stars.push(s);
    }
    root.add(skull, ring);
    ctx.add(root, 0.38 * durScale, (t) => {
      skull.position.z = -0.5 + Math.min(1, t / 0.32) * 0.62;
      ring.scale.setScalar(0.45 + t * 1.35);
      for (const s of stars) {
        const a = s.userData.a + t * 8;
        s.position.set(Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0.18);
        s.scale.setScalar(Math.max(0.01, 0.52 * popEnv(t)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSkullbash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'charge') {
    const steelMat = ctx.flatMat(0x94a3b8, { roughness: 0.45, metalness: 0.5, transparent: true, opacity: 0.4, depthWrite: false });
    const skullMat = ctx.flatMat(0xe2e8f0, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.5);
    const shield = new THREE.Mesh(geos.shieldPlate, steelMat);
    shield.rotation.x = Math.PI * 0.5;
    const helm = new THREE.Mesh(getSkullGeo(geos), skullMat);
    helm.scale.setScalar(1.1);
    root.add(shield, helm);
    ctx.add(root, 0.5 * durScale, (t) => {
      shield.rotation.z = t * 5;
      root.scale.setScalar(0.88 + 0.3 * Math.sin(t * Math.PI));
    });
    return { handled: true };
  }
  if (phase === 'windup') {
    const steelMat = ctx.flatMat(0xe2e8f0, { roughness: 0.35, metalness: 0.55 });
    const ch = new THREE.Mesh(geos.chevron, steelMat);
    ch.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(ch, dir);
    ch.rotateX(Math.PI * 0.5);
    ctx.add(ch, 0.18 * durScale, (t) => ch.scale.setScalar(Math.max(0.01, 1.4 * popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const steelMat = ctx.flatMat(0xe2e8f0, { roughness: 0.35, metalness: 0.6 });
    const shieldMat = ctx.flatMat(0x64748b, { roughness: 0.5 });
    const root = new THREE.Group();
    const skull = new THREE.Mesh(getSkullGeo(geos), steelMat);
    skull.scale.setScalar(1.28);
    const plate = new THREE.Mesh(geos.shieldPlate, shieldMat);
    plate.rotation.x = Math.PI * 0.5;
    plate.position.z = 0.25;
    root.add(skull, plate);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const steelMat = ctx.flatMat(0xe2e8f0, { roughness: 0.32, metalness: 0.6 });
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.88 });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const skull = new THREE.Mesh(getSkullGeo(geos), steelMat);
    skull.scale.setScalar(1.42);
    const shield = new THREE.Mesh(geos.shieldPlate, steelMat);
    shield.rotation.x = Math.PI * 0.5;
    shield.position.z = 0.2;
    const chunks = [];
    for (let i = 0; i < (animOff ? 4 : 7); i++) {
      const c = new THREE.Mesh(i % 2 === 0 ? getBoulderGeo(geos) : geos.octa, i % 2 === 0 ? rockMat : sparkMat);
      c.userData = { a: (i / (animOff ? 4 : 7)) * Math.PI * 2 };
      root.add(c);
      chunks.push(c);
    }
    root.add(skull, shield);
    ctx.add(root, 0.46 * durScale, (t) => {
      skull.position.z = -0.5 + Math.min(1, t / 0.3) * 0.6;
      shield.scale.setScalar(0.65 + t * 1.15);
      for (const c of chunks) {
        const r = 0.3 + t * 1.08;
        c.position.set(Math.cos(c.userData.a) * r, -0.25 + Math.sin(t * Math.PI) * 0.55, Math.sin(c.userData.a) * r);
        c.scale.setScalar(Math.max(0.01, 0.26 * fadeOut(t, 0.72)));
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.28, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleQuickattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const cyanMat = ctx.flatMat(0xbae6fd, { roughness: 0.45, transparent: true, opacity: 0.85, dynamicOpacity: true });
    const whiteMat = ctx.flatMat(0xf8fafc, { roughness: 0.4 });
    const root = new THREE.Group();
    const chev = new THREE.Mesh(geos.chevron, whiteMat);
    chev.rotation.x = Math.PI * 0.5;
    chev.scale.setScalar(1.2);
    const ghost = new THREE.Mesh(geos.octa, cyanMat);
    ghost.position.z = -0.35;
    ghost.scale.setScalar(0.45);
    root.add(chev, ghost);
    const dur = (animOff ? 0.05 : 0.105) * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        ctx.faceDir(root, dir);
        cyanMat.opacity = 0.85 * (1 - t * 0.5);
      },
      [cyanMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const whiteMat = ctx.flatMat(0xf8fafc, { roughness: 0.4 });
    const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const star = new THREE.Mesh(geos.star, whiteMat);
    const ret = new THREE.Mesh(getReticleGeo(geos), cyanMat);
    const needles = [];
    for (let i = 0; i < 3; i++) {
      const n = new THREE.Mesh(geos.needle, cyanMat);
      n.position.set((i - 1) * 0.25, (i % 2 === 0 ? 1 : -1) * 0.18, -0.2);
      n.scale.set(1.2, 1.2, 2.2);
      root.add(n);
      needles.push(n);
    }
    root.add(star, ret);
    ctx.add(root, 0.28 * durScale, (t) => {
      star.rotation.z = t * 8;
      star.scale.setScalar(Math.max(0.01, 1.25 * popEnv(t)));
      ret.scale.setScalar(0.4 + t * 1.4);
      ret.rotation.z = -t * 9;
      for (const n of needles) n.position.z = -0.35 + t * 0.85;
      root.scale.setScalar(fadeOut(t, 0.72));
    });
    return { handled: true };
  }
  return null;
}

export function handleBoneclub(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const boneMat = ctx.flatMat(0xf5f1e6, { roughness: 0.76 });
    const root = buildBoneMesh(THREE, geos, boneMat);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 0.55;
      root.rotation.y = t * Math.PI * 5;
      root.rotation.x = 0.4;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const boneMat = ctx.flatMat(0xf5f1e6, { roughness: 0.78 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    const hitBone = buildBoneMesh(THREE, geos, boneMat);
    hitBone.scale.setScalar(1.22);
    const ring = new THREE.Mesh(geos.ringHex, dustMat);
    root.add(hitBone, ring);
    ctx.add(root, 0.34 * durScale, (t) => {
      hitBone.rotation.z = (t - 0.45) * 2.8;
      hitBone.scale.setScalar(Math.max(0.01, 1.22 * fadeOut(t, 0.68)));
      ring.scale.setScalar(0.35 + t * 1.1);
    });
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleBonemerang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const boneMat = ctx.flatMat(0xf5f1e6, { roughness: 0.75 });
    const capMat = ctx.flatMat(0xe7e5e4, { roughness: 0.8 });
    const root = buildBoneMesh(THREE, geos, boneMat, capMat);
    root.scale.setScalar(1.15);
    const dur = (animOff ? 0.2 : 0.54) * durScale;
    ctx.add(root, dur, (t) => {
      const p = t <= 0.5 ? t * 2 : (1 - t) * 2;
      root.position.lerpVectors(fromC, toC, p);
      root.position.x += Math.sin(t * Math.PI * 2) * 0.48;
      root.position.y += Math.sin(p * Math.PI) * 0.44;
      root.rotation.y = t * Math.PI * 9;
      root.rotation.x = 0.35;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const boneMat = ctx.flatMat(0xf5f1e6, { roughness: 0.75 });
    const arcMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const bone = buildBoneMesh(THREE, geos, boneMat);
    const arc = new THREE.Mesh(geos.crescent, arcMat);
    arc.rotation.x = Math.PI * 0.5;
    root.add(bone, arc);
    ctx.add(root, 0.3 * durScale, (t) => {
      bone.rotation.y = t * 14;
      arc.rotation.z = t * 12;
      root.scale.setScalar(Math.max(0.01, 1.15 * fadeOut(t, 0.65)));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.19, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handlePayday(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.34, metalness: 0.6 });
    const root = new THREE.Group();
    const coins = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.koban, goldMat);
      c.userData = { delay: i * 0.1, oy: (i - 1) * 0.22 };
      root.add(c);
      coins.push(c);
    }
    const dur = (animOff ? 0.09 : 0.23) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const c of coins) {
        const lt = segProg(t, c.userData.delay, 0.78);
        c.visible = t >= c.userData.delay;
        tmp.lerpVectors(fromC, toC, lt);
        c.position.set(tmp.x, tmp.y + c.userData.oy + Math.sin(lt * Math.PI) * 0.45, tmp.z);
        c.rotation.set(lt * 10, lt * 12, 0);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.34, metalness: 0.62 });
    const starMat = ctx.flatMat(0xfef08a, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const coins = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(geos.koban, goldMat);
      c.userData = { a: (i / n) * Math.PI * 2 };
      root.add(c);
      coins.push(c);
    }
    const star = new THREE.Mesh(geos.star, starMat);
    star.position.y = 0.65;
    root.add(star);
    ctx.add(root, 0.46 * durScale, (t) => {
      star.rotation.z = t * 8;
      star.scale.setScalar(Math.max(0.01, popEnv(t)));
      for (const c of coins) {
        const r = 0.25 + t * 0.95;
        const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 0.55;
        c.position.set(Math.cos(c.userData.a) * r, 0.14 + bounce, Math.sin(c.userData.a) * r);
        c.rotation.set(t * 8, t * 10, 0);
        c.scale.setScalar(fadeOut(t, 0.76));
      }
    });
    return { handled: true };
  }
  return null;
}

export function handleBarrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const orbMat = ctx.flatMat(0xfca5a5, { roughness: 0.7 });
    const seedMat = ctx.flatMat(0xfef3c7, { roughness: 0.72 });
    const root = new THREE.Group();
    const balls = [];
    const bn = animOff ? 2 : 4;
    for (let i = 0; i < bn; i++) {
      const b = new THREE.Mesh(geos.icosa, i % 2 === 0 ? orbMat : seedMat);
      b.scale.setScalar(0.35);
      b.userData = { delay: i * 0.14, ox: ((i % 2) - 0.5) * 0.3 };
      root.add(b);
      balls.push(b);
    }
    const dur = (animOff ? 0.1 : 0.25) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const b of balls) {
        const lt = segProg(t, b.userData.delay, 0.56);
        b.visible = t >= b.userData.delay && lt < 0.99;
        tmp.lerpVectors(fromC, toC, lt);
        b.position.set(tmp.x + b.userData.ox, tmp.y + Math.sin(lt * Math.PI) * 0.65, tmp.z);
        b.rotation.set(lt * 8, lt * 6, 0);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const orbMat = ctx.flatMat(0xfca5a5, { roughness: 0.72 });
    const burstMat = ctx.flatMat(0xfbbf24, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const pops = [];
    const pn = animOff ? 2 : 4;
    for (let i = 0; i < pn; i++) {
      const grp = new THREE.Group();
      const s = new THREE.Mesh(geos.star, burstMat);
      const o = new THREE.Mesh(geos.icosa, orbMat);
      o.scale.setScalar(0.36);
      grp.add(s, o);
      grp.position.set(((i % 2) - 0.5) * 0.42, (i < 2 ? 0.22 : -0.18), 0.1);
      grp.userData = { delay: i * 0.13 };
      root.add(grp);
      pops.push(grp);
    }
    ctx.add(root, 0.44 * durScale, (t) => {
      for (const p of pops) {
        const lt = segProg(t, p.userData.delay, 0.45);
        p.visible = t >= p.userData.delay && lt < 0.98;
        p.scale.setScalar(Math.max(0.01, popEnv(lt) * 1.1));
        p.rotation.z = lt * 6;
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.16, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleEggbomb(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel') {
    const eggMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const spotMat = ctx.flatMat(0xfda4af, { roughness: 0.7 });
    const root = new THREE.Group();
    const egg = new THREE.Mesh(geos.eggGeo, eggMat);
    egg.scale.set(1.15, 1.45, 1.15);
    const spot = new THREE.Mesh(geos.octa, spotMat);
    spot.position.set(0.18, 0.08, 0.2);
    spot.scale.setScalar(0.14);
    root.add(egg, spot);
    const dur = (animOff ? 0.1 : 0.25) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.25;
      root.rotation.set(t * 7, t * 5, 0);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const shellMat = ctx.flatMat(0xfef3c7, { roughness: 0.68, side: THREE.DoubleSide });
    const yolkMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const fireMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(toC);

    const topShell = new THREE.Mesh(geos.eggHalfTop || geos.shellDome, shellMat);
    const botShell = new THREE.Mesh(geos.eggHalfBot || geos.shellDome, shellMat);
    if (!geos.eggHalfBot) botShell.rotation.x = Math.PI;
    const core = new THREE.Mesh(geos.icosa, yolkMat);
    const bursts = [];
    for (let i = 0; i < (animOff ? 4 : 6); i++) {
      const b = new THREE.Mesh(geos.octa, i % 2 === 0 ? fireMat : shellMat);
      b.userData = { a: (i / (animOff ? 4 : 6)) * Math.PI * 2 };
      root.add(b);
      bursts.push(b);
    }
    root.add(topShell, botShell, core);
    ctx.add(root, 0.44 * durScale, (t) => {
      topShell.position.set(-t * 0.45, 0.2 + Math.sin(t * Math.PI) * 0.7, 0);
      topShell.rotation.z = t * 5;
      botShell.position.set(t * 0.45, -0.2 - t * 0.35, 0);
      botShell.rotation.z = -t * 4;
      core.scale.setScalar(Math.max(0.01, (0.45 + Math.sin(t * Math.PI) * 1.15) * fadeOut(t, 0.74)));
      for (const b of bursts) {
        const r = 0.3 + t * 0.95;
        b.position.set(Math.cos(b.userData.a) * r, Math.sin(b.userData.a) * r, 0.1);
        b.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.65)));
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.07 : 0.24, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSwift(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dir = safeDir(fromC, toC, new THREE.Vector3());
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(geos.star, goldMat);
      const a = (i / 5) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
      s.scale.setScalar(0.5);
      root.add(s);
    }
    ctx.add(root, 0.18 * durScale, (t) => {
      root.rotation.z = t * 6;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.42 });
    const creamMat = ctx.flatMat(0xfef9c3, { roughness: 0.45 });
    const root = new THREE.Group();
    const stars = [];
    const sn = animOff ? 3 : 5;
    for (let i = 0; i < sn; i++) {
      const s = new THREE.Mesh(geos.star, i % 2 === 0 ? goldMat : creamMat);
      s.userData = { delay: i * 0.07, phase: i * 0.8 };
      root.add(s);
      stars.push(s);
    }
    const dur = (animOff ? 0.09 : 0.22) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const s of stars) {
        const lt = segProg(t, s.userData.delay, 0.72);
        s.visible = t >= s.userData.delay;
        tmp.lerpVectors(fromC, toC, lt);
        s.position.set(tmp.x + Math.sin(lt * Math.PI * 2 + s.userData.phase) * 0.28, tmp.y + Math.cos(lt * Math.PI * 2 + s.userData.phase) * 0.22, tmp.z);
        s.rotation.z = lt * 12;
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.45 });
    const retMat = ctx.flatMat(0xfef08a, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const ret = new THREE.Mesh(getReticleGeo(geos), retMat);
    const stars = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const s = new THREE.Mesh(geos.star, goldMat);
      s.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(s);
      stars.push(s);
    }
    root.add(ret);
    ctx.add(root, 0.34 * durScale, (t) => {
      ret.rotation.z = t * 8;
      ret.scale.setScalar(0.5 + t * 1.2);
      for (const s of stars) {
        const a = s.userData.a + t * 5;
        const r = 0.25 + t * 0.85;
        s.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        s.rotation.z = t * 10;
        s.scale.setScalar(Math.max(0.01, 0.72 * (1 - t * 0.65)));
      }
    });
    return { handled: true };
  }
  return null;
}

export function handleExplosion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dir = safeDir(fromC, toC, new THREE.Vector3());
    const coreMat = ctx.flatMat(0xdc2626, { roughness: 0.55, emissive: 0xdc2626, emissiveIntensity: 0.14 });
    const retMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const core = new THREE.Mesh(geos.icosa, coreMat);
    const ret = new THREE.Mesh(getReticleGeo(geos), retMat);
    root.add(core, ret);
    ctx.add(root, 0.21 * durScale, (t) => {
      core.scale.setScalar(0.65 + Math.sin(t * Math.PI * 5) * 0.35);
      ret.scale.setScalar(Math.max(0.01, 1.12 - t * 0.72));
      ret.rotation.z = t * 10;
    });
    triggerShake(ctx, animOff ? 0.08 : 0.18, 0.22 * durScale);
    return { handled: true };
  }
  if (phase === 'travel') {
    const fireMat = ctx.flatMat(0xf97316, { roughness: 0.55, transparent: true, opacity: 0.82, dynamicOpacity: true });
    const wave = new THREE.Mesh(geos.ringHex, fireMat);
    wave.position.copy(fromC);
    const dur = (animOff ? 0.08 : 0.17) * durScale;
    ctx.add(
      wave,
      dur,
      (t) => {
        wave.position.lerpVectors(fromC, toC, t);
        wave.scale.setScalar(0.6 + t * 2.2);
        fireMat.opacity = 0.82 * (1 - t);
      },
      [fireMat]
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const coreMat = ctx.flatMat(0xf97316, { roughness: 0.55, emissive: 0xea580c, emissiveIntensity: 0.14 });
    const fireMat = ctx.flatMat(0xdc2626, { roughness: 0.6 });
    const smokeMat = ctx.flatMat(0x334155, { roughness: 0.88, transparent: true, opacity: 0.85, dynamicOpacity: true });
    const ringMat = ctx.flatMat(0xfacc15, { roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.85, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);

    const fireball = new THREE.Mesh(geos.icosa, coreMat);
    const cap = new THREE.Mesh(geos.icosa, smokeMat);
    cap.position.y = 0.9;
    const ringA = makeFlatRingMesh(THREE, geos, ringMat);
    ringA.position.y = toG.y - toC.y + 0.08;
    const shrapnel = [];
    const sn = animOff ? 6 : 10;
    for (let i = 0; i < sn; i++) {
      const s = new THREE.Mesh(geos.octa, i % 2 === 0 ? fireMat : coreMat);
      s.userData = { a: (i / sn) * Math.PI * 2, elev: ((i % 3) - 1) * 0.45 };
      root.add(s);
      shrapnel.push(s);
    }
    root.add(fireball, cap, ringA);
    ctx.add(
      root,
      0.56 * durScale,
      (t) => {
        const pop = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
        fireball.scale.setScalar(Math.max(0.01, (0.6 + pop * 2.2) * fadeOut(t, 0.7)));
        cap.position.y = 0.45 + t * 1.45;
        cap.scale.set(1.2 + t * 1.5, 0.8 + t * 0.9, 1.2 + t * 1.5);
        ringA.scale.setScalar(0.5 + t * 2.9);
        smokeMat.opacity = 0.85 * (1 - t);
        ringMat.opacity = 0.85 * (1 - t);
        for (const sh of shrapnel) {
          const r = 0.35 + t * 1.85;
          sh.position.set(Math.cos(sh.userData.a) * r, sh.userData.elev + Math.sin(t * Math.PI) * 0.65, Math.sin(sh.userData.a) * r);
          sh.rotation.set(t * 10, t * 8, 0);
          sh.scale.setScalar(Math.max(0.01, 0.32 * (1 - t * 0.7)));
        }
      },
      [smokeMat, ringMat]
    );
    triggerShake(ctx, animOff ? 0.14 : 0.42, 0.48 * durScale);
    triggerPulse(ctx, -5.0, 0.36 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSelfdestruct(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dir = safeDir(fromC, toC, new THREE.Vector3());
    const whiteMat = ctx.flatMat(0xfef9c3, { roughness: 0.45 });
    const edgeMat = ctx.lineMat(0xf97316, 0.9);
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const shell = new THREE.Mesh(geos.icosa, whiteMat);
    const cage = new THREE.LineSegments(geos.ringEdge, edgeMat);
    root.add(shell, cage);
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        shell.scale.setScalar(0.75 + t * 0.85);
        cage.rotation.z = t * 8;
        cage.scale.setScalar(1.2 - t * 0.45);
      },
      [edgeMat]
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const amberMat = ctx.flatMat(0xfef08a, { roughness: 0.5, side: THREE.DoubleSide });
    const dome = new THREE.Mesh(geos.shellDome, amberMat);
    const dur = (animOff ? 0.07 : 0.16) * durScale;
    ctx.add(dome, dur, (t) => {
      dome.position.lerpVectors(fromC, toC, t);
      dome.scale.setScalar(0.6 + t * 1.4);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const whiteMat = ctx.flatMat(0xfef9c3, { roughness: 0.45, side: THREE.DoubleSide, transparent: true, opacity: 0.42, depthWrite: false, dynamicOpacity: true });
    const amberMat = ctx.flatMat(0xfbbf24, { roughness: 0.55 });
    const sootMat = ctx.flatMat(0x475569, { roughness: 0.88, transparent: true, opacity: 0.8, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);

    const blastDome = new THREE.Mesh(geos.shellDome, whiteMat);
    const torusSmoke = new THREE.Mesh(geos.torusCoil, sootMat);
    torusSmoke.rotation.x = Math.PI * 0.5;
    torusSmoke.position.y = 0.25;
    const spikes = [];
    const sn = animOff ? 5 : 8;
    for (let i = 0; i < sn; i++) {
      const sp = new THREE.Mesh(geos.spire, amberMat);
      const a = (i / sn) * Math.PI * 2;
      sp.userData = { a };
      sp.rotation.z = -Math.PI * 0.35;
      sp.rotation.y = -a;
      root.add(sp);
      spikes.push(sp);
    }
    root.add(blastDome, torusSmoke);
    ctx.add(
      root,
      0.52 * durScale,
      (t) => {
        blastDome.scale.setScalar(0.55 + t * 2.45);
        whiteMat.opacity = 0.42 * (1 - t);
        torusSmoke.scale.setScalar(0.48 + t * 0.65);
        torusSmoke.position.y = 0.2 + t * 0.75;
        sootMat.opacity = 0.8 * (1 - t);
        for (const sp of spikes) {
          const r = 0.25 + t * 1.35;
          sp.position.set(Math.cos(sp.userData.a) * r, 0.25 + t * 0.5, Math.sin(sp.userData.a) * r);
          sp.scale.setScalar(Math.max(0.01, 1.3 * (1 - t * 0.7)));
        }
      },
      [whiteMat, sootMat]
    );
    triggerShake(ctx, animOff ? 0.12 : 0.38, 0.44 * durScale);
    triggerPulse(ctx, -4.6, 0.34 * durScale);
    return { handled: true };
  }
  return null;
}
