// Fire and water.
// Moved verbatim out of ../vfxElemental.js; dispatched via the HANDLERS table in ../vfxElemental.js.
import {
  safeDir,
  safeDist,
  posScalar,
  spawnGroundRing,
  windupOrigin,
  spawnMuzzleBurst,
  spawnConvergeWindup,
  spawnBurst,
} from './shared.js';

// ============================================================================
// 1. FIRE (4): ember, flamethrower, firespin, fireblast
// ============================================================================

export function playEmber(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.octa, 0xf97316, 0xfacc15, 0.19 * durScale, 3, 0.44, 0.22);
    spawnGroundRing(ctx, fromG, 0xea580c, 0.22, 0.38, 0.19 * durScale, 0.85);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfacc15, 0xf97316, 0.19 * durScale, 0.48);
    const matCoal = ctx.flatMat(0xdc2626, { roughness: 0.85 });
    const matFlame = ctx.flatMat(0xf59e0b, { roughness: 0.78 });
    const matSmoke = ctx.flatMat(0x64748b, { roughness: 0.9 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const count = animOff ? 3 : 6;
    const coals = [];
    for (let i = 0; i < count; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(geos.octa, i % 2 === 0 ? matCoal : matFlame);
      core.scale.setScalar(0.28);
      const tail = new THREE.Mesh(geos.flameTongue, matFlame);
      tail.position.set(0, 0.14, -0.14);
      tail.scale.set(0.45, 0.56, 0.45);
      const puff = new THREE.Mesh(geos.icosa, matSmoke);
      puff.position.set(0, 0.22, -0.22);
      puff.scale.setScalar(0.14);
      grp.add(core, tail, puff);
      grp.userData = { delay: i * 0.055, side: ((i % 3) - 1) * 0.26, puff };
      root.add(grp);
      coals.push(grp);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const c of coals) {
          const lt = Math.min(1, Math.max(0, (t - c.userData.delay) / 0.74));
          c.position.set(c.userData.side * Math.sin(lt * Math.PI), Math.sin(lt * Math.PI) * 0.65, lt * dist);
          c.rotation.set(lt * 9, lt * 7, 0);
          c.userData.puff.scale.setScalar(posScalar(0.18 * (1 - lt * 0.6)));
          c.visible = t >= c.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.octa, [0xf97316, 0xfacc15, 0x64748b], animOff ? 5 : 8, 0.95, 0.7, 0.34 * durScale, 0.26, 9);
    spawnGroundRing(ctx, toG, 0xea580c, 0.28, 0.55, 0.34 * durScale, 1.35);
    return { handled: true };
  }
  return null;
}

export function playFlamethrower(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, dir, geos.flameTongue, 0xef4444, 0xfacc15, 0.2 * durScale, animOff ? 3 : 4, 0.48, 0.34);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfacc15, 0xea580c, 0.2 * durScale, 0.54);
    const matOut = ctx.flatMat(0xdc2626, { roughness: 0.84 });
    const matMid = ctx.flatMat(0xf97316, { roughness: 0.8 });
    const matIn = ctx.flatMat(0xfacc15, { roughness: 0.74, emissive: 0xd97706, emissiveIntensity: 0.14 });
    const coneMat = ctx.flatMat(0xf59e0b, { roughness: 0.72, transparent: true, opacity: 0.34, depthWrite: false });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);

    // Delicate translucent inner amber stream cone tapering from mouth to target
    const streamCone = new THREE.Mesh(geos.coneUnit, coneMat);
    streamCone.rotation.x = -Math.PI * 0.5;
    streamCone.position.z = dist * 0.18;
    root.add(streamCone);

    // 16 slender overlapping flameTongue / tapered coneUnit flame wisps
    const flames = [];
    const n = animOff ? 10 : 16;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(
        i % 3 === 0 ? geos.coneUnit : geos.flameTongue,
        i % 3 === 0 ? matOut : i % 3 === 1 ? matMid : matIn
      );
      m.rotation.x = Math.PI * 0.5;
      m.userData = {
        phase: i / n,
        angle: i * 1.65,
        spin: i % 2 === 0 ? 8 : -8,
      };
      root.add(m);
      flames.push(m);
    }

    // Crisp small spiraling diamond embers (octa scale 0.09-0.15)
    const coals = [];
    const cCount = animOff ? 5 : 10;
    for (let i = 0; i < cCount; i++) {
      const c = new THREE.Mesh(geos.octa, i % 2 === 0 ? matIn : matOut);
      c.userData = { phase: i / cCount, angle: i * 1.9 + 0.5, sz: 0.09 + (i % 3) * 0.03 };
      root.add(c);
      coals.push(c);
    }

    const dur = 0.44 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const env = Math.sin(t * Math.PI);
        const reach = Math.min(1, t / 0.28);
        streamCone.scale.set(posScalar(1.45 * env), dist * reach * 1.12, posScalar(1.45 * env));
        streamCone.position.z = dist * reach * 0.5;
        for (const f of flames) {
          const zFrac = ((f.userData.phase + t * 1.95) % 1) * reach;
          const sw = f.userData.angle + t * 12;
          const rad = 0.06 + zFrac * 0.34;
          f.position.set(Math.cos(sw) * rad, Math.sin(sw) * rad * 0.85, zFrac * dist);
          f.rotation.z = t * f.userData.spin;
          const w = (0.36 + zFrac * 0.38) * env;
          f.scale.set(posScalar(w * 0.82), posScalar(w * 1.45), posScalar(w * 0.82));
        }
        for (const c of coals) {
          const zFrac = ((c.userData.phase + t * 2.15) % 1) * reach;
          const sw = c.userData.angle - t * 14;
          const rad = 0.1 + zFrac * 0.42;
          c.position.set(Math.cos(sw) * rad, Math.sin(sw) * rad, zFrac * dist);
          c.rotation.set(t * 10, t * 12, 0);
          c.scale.setScalar(posScalar(c.userData.sz * env));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const matOut = ctx.flatMat(0xdc2626, { roughness: 0.84 });
    const matMid = ctx.flatMat(0xf97316, { roughness: 0.8 });
    const matIn = ctx.flatMat(0xfacc15, { roughness: 0.76 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const crown = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(i % 2 === 0 ? geos.flameTongue : geos.coneUnit, i % 3 === 0 ? matOut : i % 3 === 1 ? matMid : matIn);
      const a = (i / n) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.56, 0.36, Math.sin(a) * 0.56);
      f.rotation.z = -Math.cos(a) * 0.42;
      f.rotation.x = Math.sin(a) * 0.42;
      root.add(f);
      crown.push(f);
    }
    const core = new THREE.Mesh(geos.icosa, matIn);
    core.position.y = 0.62;
    root.add(core);
    ctx.add(
      root,
      0.44 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        core.rotation.y = t * 7;
        core.scale.setScalar(posScalar(0.95 * pop));
        for (const f of crown) f.scale.set(posScalar(1.05 * pop), posScalar(1.5 * pop), posScalar(1.05 * pop));
      },
      []
    );
    spawnBurst(ctx, toC, geos.octa, [0xfacc15, 0xf97316], animOff ? 4 : 7, 1.15, 0.95, 0.42 * durScale, 0.24, 10);
    spawnGroundRing(ctx, toG, 0xea580c, 0.4, 0.85, 0.44 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playFirespin(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    const mat = ctx.flatMat(0xf97316, { roughness: 0.8, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const ribbons = [];
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(geos.crescent, mat);
      c.rotation.x = Math.PI * 0.5;
      c.rotation.z = i * Math.PI;
      root.add(c);
      ribbons.push(c);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.rotation.y = t * 14;
        root.scale.setScalar(posScalar(0.65 + Math.sin(t * Math.PI) * 0.45));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const matA = ctx.flatMat(0xdc2626, { roughness: 0.86, side: THREE.DoubleSide });
    const matB = ctx.flatMat(0xf97316, { roughness: 0.82, side: THREE.DoubleSide });
    const matC = ctx.flatMat(0xfacc15, { roughness: 0.78 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const tiers = [];
    for (let i = 0; i < 3; i++) {
      const tMesh = new THREE.Mesh(geos.tornadoRing, i === 0 ? matA : i === 1 ? matB : matC);
      tMesh.position.y = 0.28 + i * 0.44;
      tMesh.scale.setScalar(0.85 + i * 0.22);
      root.add(tMesh);
      tiers.push(tMesh);
    }
    const blades = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? matA : matB);
      f.userData = { a: (i / n) * Math.PI * 2, h: (i % 3) * 0.34 };
      root.add(f);
      blades.push(f);
    }
    const dur = 0.42 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (let i = 0; i < tiers.length; i++) {
          tiers[i].rotation.y = t * (i % 2 === 0 ? 11 : -13);
          tiers[i].scale.setScalar(posScalar((0.8 + i * 0.24) * pop));
        }
        for (const b of blades) {
          const a = b.userData.a + t * 12;
          const r = 0.58 + 0.32 * Math.sin(t * Math.PI);
          b.position.set(Math.cos(a) * r, 0.2 + b.userData.h + t * 0.55, Math.sin(a) * r);
          b.rotation.y = -a;
          b.scale.setScalar(posScalar(0.9 * pop));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const matOut = ctx.flatMat(0xdc2626, { roughness: 0.85 });
    const matRing = ctx.flatMat(0xf59e0b, { roughness: 0.78 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const pillars = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.flameTongue, matOut);
      const a = (i / n) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.72, 0.5, Math.sin(a) * 0.72);
      p.rotation.z = Math.cos(a) * 0.28;
      p.rotation.x = -Math.sin(a) * 0.28;
      root.add(p);
      pillars.push(p);
    }
    const r1 = new THREE.Mesh(geos.torusCoil, matRing);
    r1.rotation.x = Math.PI * 0.5;
    r1.position.y = 0.55;
    const r2 = new THREE.Mesh(geos.torusCoil, matOut);
    r2.rotation.x = Math.PI * 0.5;
    r2.position.y = 1.05;
    root.add(r1, r2);
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        root.rotation.y = t * 7;
        for (const p of pillars) p.scale.setScalar(posScalar(1.05 * pop));
        r1.scale.setScalar(posScalar(0.98 * pop));
        r2.scale.setScalar(posScalar(0.78 * pop));
      },
      []
    );
    return { handled: true };
  }
  return null;
}

export function playFireblast(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const outMat = ctx.flatMat(0xb91c1c, { roughness: 0.86 });
  const midMat = ctx.flatMat(0xea580c, { roughness: 0.84 });
  const inMat = ctx.flatMat(0xfacc15, { roughness: 0.78, emissive: 0xd97706, emissiveIntensity: 0.15 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.58));
    ctx.faceDir(root, dir);
    const star = new THREE.Mesh(geos.star, inMat);
    const prongs = [];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? outMat : midMat);
      f.userData = { a: (i / 5) * Math.PI * 2 };
      root.add(f);
      prongs.push(f);
    }
    root.add(star);
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        star.rotation.z = t * 5;
        star.scale.setScalar(posScalar(0.55 + t * 0.45));
        const r = 0.68 * (1 - t * 0.65);
        for (const p of prongs) {
          p.position.set(Math.cos(p.userData.a) * r, Math.sin(p.userData.a) * r, 0);
          p.rotation.z = p.userData.a - Math.PI * 0.5;
          p.scale.setScalar(posScalar(0.55 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0xea580c, 0.3, 0.58, 0.22 * durScale, 1.15);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfacc15, 0xdc2626, 0.22 * durScale, 0.64);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const proj = new THREE.Group();
    const sOut = new THREE.Mesh(geos.star, outMat);
    const sMid = new THREE.Mesh(geos.star, midMat);
    sMid.scale.set(0.78, 0.78, 1.2);
    const sIn = new THREE.Mesh(geos.star, inMat);
    sIn.scale.set(0.48, 0.48, 1.5);
    proj.add(sOut, sMid, sIn);
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? outMat : midMat);
      const a = (i / 6) * Math.PI * 2;
      fin.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.2);
      fin.rotation.z = a - Math.PI * 0.5;
      fin.scale.setScalar(0.68);
      proj.add(fin);
    }
    root.add(proj);
    const trail = [];
    const tCount = animOff ? 4 : 6;
    for (let i = 0; i < tCount; i++) {
      const sp = new THREE.Mesh(geos.octa, i % 2 === 0 ? inMat : midMat);
      sp.userData = { a: (i / tCount) * Math.PI * 2, delay: i * 0.045 };
      root.add(sp);
      trail.push(sp);
    }
    const dur = 0.4 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        proj.position.set(0, Math.sin(t * Math.PI) * 0.32, t * dist);
        proj.rotation.z = t * Math.PI * 3.5;
        proj.scale.setScalar(posScalar((0.88 + t * 0.92) * 1.25));
        for (const sp of trail) {
          const lt = Math.min(1, Math.max(0, (t - sp.userData.delay) / 0.7));
          sp.position.set(Math.cos(sp.userData.a + lt * 8) * 0.32, Math.sin(sp.userData.a + lt * 8) * 0.32, lt * dist);
          sp.scale.setScalar(posScalar(0.24 * Math.sin(lt * Math.PI)));
          sp.visible = t >= sp.userData.delay;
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
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const grp = new THREE.Group();
      const cone = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? outMat : midMat);
      const tongue = new THREE.Mesh(geos.flameTongue, inMat);
      tongue.position.y = 0.65;
      grp.add(cone, tongue);
      grp.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
      root.add(grp);
      pillars.push(grp);
    }
    const centerStar = new THREE.Mesh(geos.star, inMat);
    centerStar.position.y = 0.85;
    root.add(centerStar);
    ctx.add(
      root,
      0.54 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const p of pillars) p.scale.set(posScalar(0.95 * pop), posScalar(1.6 * pop), posScalar(0.95 * pop));
        centerStar.rotation.z = t * 5;
        centerStar.scale.setScalar(posScalar(2.1 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xdc2626, 0.45, 0.95, 0.54 * durScale, 1.85);
    spawnBurst(ctx, toC, geos.octa, [0xfacc15, 0xea580c], animOff ? 4 : 8, 1.45, 1.15, 0.5 * durScale, 0.25, 9);
    return { handled: true };
  }
  return null;
}

// ============================================================================
// 2. WATER (6): watergun, hydropump, bubble, bubblebeam, surf, waterfall
// ============================================================================

export function playWatergun(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  if (phase === 'windup') {
    const matA = ctx.flatMat(0x0ea5e9, { roughness: 0.35 });
    const matB = ctx.flatMat(0xe0f2fe, { roughness: 0.45, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.55));
    ctx.faceDir(root, dir);
    const orb = new THREE.Mesh(geos.icosa, matA);
    const collar = new THREE.Mesh(geos.ringHex, matB);
    root.add(orb, collar);
    ctx.add(
      root,
      0.18 * durScale,
      (t) => {
        orb.scale.setScalar(posScalar(0.18 + Math.sin(t * Math.PI) * 0.28));
        collar.rotation.z = t * 10;
        collar.scale.setScalar(posScalar(0.65 - t * 0.35));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xe0f2fe, 0x0ea5e9, 0.19 * durScale, 0.52);
    const jetMat = ctx.flatMat(0x0ea5e9, { roughness: 0.32 });
    const sheathMat = ctx.flatMat(0x7dd3fc, { roughness: 0.3, transparent: true, opacity: 0.34, depthWrite: false });
    const tipMat = ctx.flatMat(0x38bdf8, { roughness: 0.35 });
    const ringMat = ctx.flatMat(0xe0f2fe, { roughness: 0.45, side: THREE.DoubleSide });
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const shaft = new THREE.Mesh(geos.cyl, jetMat);
    shaft.rotation.x = Math.PI * 0.5;
    const sheath = new THREE.Mesh(geos.cyl, sheathMat);
    sheath.rotation.x = Math.PI * 0.5;
    const tip = new THREE.Mesh(geos.drillCone, tipMat);
    tip.position.z = dist * 0.44;
    tip.scale.setScalar(0.58);
    root.add(shaft, sheath, tip);
    const collars = [];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(geos.ringHex, ringMat);
      c.position.z = ((i + 0.5) / 4 - 0.5) * dist;
      root.add(c);
      collars.push(c);
    }
    const streamDrops = [];
    const dCount = animOff ? 4 : 8;
    for (let i = 0; i < dCount; i++) {
      const d = new THREE.Mesh(geos.drop || geos.octa, i % 2 === 0 ? ringMat : tipMat);
      d.userData = { ph: i / dCount, a: i * 1.4 };
      root.add(d);
      streamDrops.push(d);
    }
    const dur = 0.28 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        shaft.scale.set(posScalar(1.6 * pulse), dist, posScalar(1.6 * pulse));
        sheath.scale.set(posScalar(2.4 * pulse), dist, posScalar(2.4 * pulse));
        shaft.rotation.y = t * 8;
        tip.scale.setScalar(posScalar(0.62 * pulse));
        for (let i = 0; i < collars.length; i++) {
          collars[i].rotation.z = t * 9 * (i % 2 === 0 ? 1 : -1);
          collars[i].scale.setScalar(posScalar(0.46 * pulse));
        }
        for (const d of streamDrops) {
          const z = ((d.userData.ph + t * 1.7) % 1 - 0.5) * dist;
          const a = d.userData.a + t * 11;
          d.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, z);
          d.scale.setScalar(posScalar(0.16 * pulse));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.drop || geos.octa, [0x38bdf8, 0xe0f2fe], animOff ? 6 : 10, 1.2, 0.78, 0.36 * durScale, 0.28, 7);
    spawnGroundRing(ctx, toG, 0x0ea5e9, 0.32, 0.62, 0.36 * durScale, 1.45);
    return { handled: true };
  }
  return null;
}

export function playHydropump(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  if (phase === 'windup') {
    const barrelMat = ctx.flatMat(0x0369a1, { roughness: 0.42 });
    const coilMat = ctx.flatMat(0xbae6fd, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.55));
    ctx.faceDir(root, dir);
    for (const s of [-0.34, 0.34]) {
      const b = new THREE.Mesh(geos.cyl, barrelMat);
      b.rotation.x = Math.PI * 0.5;
      b.position.set(s, 0.1, 0);
      b.scale.set(1.4, 0.48, 1.4);
      const r = new THREE.Mesh(geos.torusCoil, coilMat);
      r.position.set(s, 0.1, 0.18);
      r.scale.setScalar(0.36);
      root.add(b, r);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.62 + Math.sin(t * Math.PI) * 0.45));
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0x0284c7, 0.32, 0.62, 0.2 * durScale, 1.15);
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xe0f2fe, 0x0284c7, 0.2 * durScale, 0.62);
    const jetMat = ctx.flatMat(0x0ea5e9, { roughness: 0.32 });
    const deepMat = ctx.flatMat(0x0284c7, { roughness: 0.4 });
    const mistMat = ctx.flatMat(0x7dd3fc, { roughness: 0.3, transparent: true, opacity: 0.34, depthWrite: false });
    const ringMat = ctx.flatMat(0xe0f2fe, { roughness: 0.46, side: THREE.DoubleSide });
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const helix = new THREE.Group();
    const jetA = new THREE.Mesh(geos.cyl, jetMat);
    const jetB = new THREE.Mesh(geos.cyl, deepMat);
    const mistSheath = new THREE.Mesh(geos.cyl, mistMat);
    jetA.rotation.x = Math.PI * 0.5;
    jetB.rotation.x = Math.PI * 0.5;
    mistSheath.rotation.x = Math.PI * 0.5;
    helix.add(jetA, jetB);
    root.add(helix, mistSheath);
    const collars = [];
    const cCount = animOff ? 4 : 6;
    for (let i = 0; i < cCount; i++) {
      const c = new THREE.Mesh(geos.torusCoil, ringMat);
      c.position.z = ((i + 0.5) / cCount - 0.5) * dist;
      root.add(c);
      collars.push(c);
    }
    const spray = [];
    const sCount = animOff ? 6 : 10;
    for (let i = 0; i < sCount; i++) {
      const d = new THREE.Mesh(geos.drop || geos.octa, i % 2 === 0 ? ringMat : jetMat);
      d.userData = { ph: i / sCount, a: i * 1.2, sz: 0.14 + (i % 3) * 0.03 };
      root.add(d);
      spray.push(d);
    }
    const dur = 0.42 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        helix.rotation.z = t * 15;
        jetA.position.set(Math.cos(t * 10) * 0.12, Math.sin(t * 10) * 0.12, 0);
        jetB.position.set(-jetA.position.x, -jetA.position.y, 0);
        jetA.scale.set(posScalar(1.8 * pulse), dist, posScalar(1.8 * pulse));
        jetB.scale.set(posScalar(1.65 * pulse), dist, posScalar(1.65 * pulse));
        mistSheath.scale.set(posScalar(2.8 * pulse), dist, posScalar(2.8 * pulse));
        for (let i = 0; i < collars.length; i++) {
          const shift = ((t * 1.45 + i / cCount) % 1) - 0.5;
          collars[i].position.z = shift * dist;
          collars[i].rotation.z = t * 11 * (i % 2 === 0 ? 1 : -1);
          collars[i].scale.setScalar(posScalar((0.45 + (i % 2) * 0.16) * pulse));
        }
        for (const d of spray) {
          const z = ((d.userData.ph + t * 1.9) % 1 - 0.5) * dist;
          const a = d.userData.a + t * 12;
          d.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, z);
          d.scale.setScalar(posScalar(d.userData.sz * pulse));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const foamMat = ctx.flatMat(0xbae6fd, { roughness: 0.5 });
    const waveMat = ctx.flatMat(0x0ea5e9, { roughness: 0.42 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const crown = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geos.spire, i % 2 === 0 ? waveMat : foamMat);
      const a = (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.68, 0.05, Math.sin(a) * 0.68);
      s.rotation.z = -Math.cos(a) * 0.48;
      s.rotation.x = Math.sin(a) * 0.48;
      root.add(s);
      crown.push(s);
    }
    const ring = new THREE.Mesh(geos.torusCoil, foamMat);
    ring.rotation.x = Math.PI * 0.5;
    root.add(ring);
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const p = Math.sin(t * Math.PI);
        ring.scale.setScalar(posScalar(0.42 + t * 0.64));
        ring.position.y = 0.14 + t * 0.65;
        for (const s of crown) s.scale.set(0.88, posScalar(0.35 + p * 1.5), 0.88);
      },
      []
    );
    spawnBurst(ctx, toC, geos.drop || geos.octa, [0x38bdf8, 0xe0f2fe], animOff ? 5 : 9, 1.4, 1.1, 0.44 * durScale, 0.32, 6);
    spawnGroundRing(ctx, toG, 0x0284c7, 0.45, 0.92, 0.46 * durScale, 1.85);
    return { handled: true };
  }
  return null;
}

export function playBubble(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    const mat = ctx.flatMat(0x7dd3fc, { roughness: 0.25, dynamicOpacity: true, transparent: true, opacity: 0.78 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    const orbs = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(geos.icosa, mat);
      b.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(b);
      orbs.push(b);
    }
    ctx.add(
      root,
      0.19 * durScale,
      (t) => {
        mat.opacity = 0.78 * Math.sin(t * Math.PI);
        for (const o of orbs) {
          const a = o.userData.a + t * 5;
          o.position.set(Math.cos(a) * 0.42, t * 0.45, Math.sin(a) * 0.42);
          o.scale.setScalar(posScalar(0.18 + t * 0.14));
        }
      },
      [mat]
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xbae6fd, 0x38bdf8, 0.18 * durScale, 0.46);
    const m1 = ctx.flatMat(0x38bdf8, { roughness: 0.24 });
    const m2 = ctx.flatMat(0x67e8f9, { roughness: 0.24 });
    const m3 = ctx.flatMat(0xe0f2fe, { roughness: 0.28 });
    const mats = [m1, m2, m3];
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const n = animOff ? 5 : 8;
    const bubbles = [];
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(geos.icosa, mats[i % mats.length]);
      b.userData = { delay: i * 0.042, sy: ((i % 3) - 1) * 0.22, sx: (i % 2 === 0 ? 1 : -1) * 0.24, sc: 0.26 + (i % 3) * 0.07 };
      root.add(b);
      bubbles.push(b);
    }
    const dur = 0.36 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const b of bubbles) {
          const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.72));
          b.position.set(b.userData.sx * Math.sin(lt * Math.PI), b.userData.sy + Math.sin(lt * Math.PI * 2) * 0.22, lt * dist);
          b.rotation.set(lt * 4, lt * 5, 0);
          b.scale.setScalar(posScalar(b.userData.sc * (0.75 + Math.sin(lt * Math.PI) * 0.55)));
          b.visible = t >= b.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.octa, [0xe0f2fe, 0x67e8f9, 0x38bdf8], animOff ? 6 : 10, 1.0, 0.7, 0.32 * durScale, 0.22, 8);
    spawnGroundRing(ctx, toG, 0x7dd3fc, 0.28, 0.5, 0.32 * durScale, 1.3);
    return { handled: true };
  }
  return null;
}

export function playBubblebeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, dir, geos.icosa, 0x0ea5e9, 0xe0f2fe, 0.2 * durScale, 4, 0.48, 0.2);
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xe0f2fe, 0x38bdf8, 0.2 * durScale, 0.52);
    const beamMat = ctx.flatMat(0x0284c7, { roughness: 0.38, transparent: true, opacity: 0.42, depthWrite: false });
    const bubMatA = ctx.flatMat(0x38bdf8, { roughness: 0.25 });
    const bubMatB = ctx.flatMat(0xbae6fd, { roughness: 0.28 });
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const guide = new THREE.Mesh(geos.cyl, beamMat);
    guide.position.z = dist * 0.5;
    guide.rotation.x = Math.PI * 0.5;
    guide.scale.set(0.75, dist, 0.75);
    root.add(guide);
    const n = animOff ? 6 : 12;
    const train = [];
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const b = new THREE.Mesh(geos.icosa, i % 2 === 0 ? bubMatA : bubMatB);
      const highlight = new THREE.Mesh(geos.octa, bubMatB);
      highlight.position.set(0.12, 0.14, 0.1);
      highlight.scale.setScalar(0.28);
      grp.add(b, highlight);
      grp.userData = { delay: i * 0.028, offY: ((i % 3) - 1) * 0.1, offX: (i % 2 === 0 ? 1 : -1) * 0.08, sc: 0.28 + (i % 2) * 0.08 };
      root.add(grp);
      train.push(grp);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        guide.scale.set(posScalar(0.85 * Math.sin(t * Math.PI)), dist, posScalar(0.85 * Math.sin(t * Math.PI)));
        for (const b of train) {
          const lt = Math.min(1, Math.max(0, (t - b.userData.delay) / 0.68));
          b.position.set(b.userData.offX * Math.sin(lt * Math.PI * 3), b.userData.offY * Math.sin(lt * Math.PI * 3), lt * dist);
          b.rotation.z = lt * 8;
          b.scale.setScalar(posScalar(b.userData.sc * (0.85 + Math.sin(lt * Math.PI) * 0.42)));
          b.visible = t >= b.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ringMat = ctx.flatMat(0xbae6fd, { roughness: 0.38 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const ring = new THREE.Mesh(geos.torusCoil, ringMat);
    ctx.faceDir(ring, dir);
    root.add(ring);
    ctx.add(
      root,
      0.36 * durScale,
      (t) => {
        ring.scale.setScalar(posScalar(0.42 + t * 0.62));
        ring.rotation.z = t * 8;
      },
      []
    );
    spawnBurst(ctx, toC, geos.drop || geos.octa, [0x38bdf8, 0xe0f2fe], animOff ? 6 : 12, 1.4, 0.85, 0.36 * durScale, 0.26, 8);
    spawnGroundRing(ctx, toG, 0x38bdf8, 0.38, 0.72, 0.36 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playSurf(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromG, toG);
  if (phase === 'windup') {
    spawnGroundRing(ctx, fromG, 0x0284c7, 0.35, 0.72, 0.2 * durScale, 1.3);
    spawnBurst(ctx, fromG, geos.drop || geos.icosa, [0xe0f2fe, 0x38bdf8], animOff ? 3 : 5, 0.75, 0.55, 0.2 * durScale, 0.2, 4);
    return { handled: true };
  }
  if (phase === 'travel') {
    const waveMat = ctx.flatMat(0x0f766e, { roughness: 0.38, transparent: true, opacity: 0.78 });
    const crestMat = ctx.flatMat(0x38bdf8, { roughness: 0.36, transparent: true, opacity: 0.78 });
    const foamMat = ctx.flatMat(0xe0f2fe, { roughness: 0.65, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(fromG);
    ctx.faceDir(root, dir);
    for (const [sx, sz, sc] of [
      [-0.45, -0.08, 0.95],
      [0.45, 0.04, 1.05],
    ]) {
      const w = new THREE.Mesh(geos.wave, sx < 0 ? waveMat : crestMat);
      w.rotation.y = Math.PI * 0.5;
      w.position.set(sx, 0.5, sz);
      w.scale.setScalar(sc);
      root.add(w);
    }
    const sprays = animOff ? 4 : 6;
    for (let i = 0; i < sprays; i++) {
      const frac = i / Math.max(1, sprays - 1) - 0.5;
      const ch = new THREE.Mesh(geos.chevron, foamMat);
      ch.position.set(frac * 1.65, 0.98 + (i % 2) * 0.14, 0.22);
      ch.rotation.set(0.75, frac * 0.4, frac * -0.35);
      ch.scale.set(0.55, 0.45, 0.55);
      root.add(ch);
    }
    for (const sx of [-0.95, 0.95]) {
      const fin = new THREE.Mesh(geos.crescent, crestMat);
      fin.position.set(sx, 0.44, 0.1);
      fin.rotation.y = sx > 0 ? -0.5 : 0.5;
      fin.scale.setScalar(0.56);
      root.add(fin);
    }
    for (let i = 0; i < (animOff ? 4 : 8); i++) {
      const dr = new THREE.Mesh(geos.drop || geos.octa, i % 2 === 0 ? foamMat : crestMat);
      dr.position.set(((i % 4) - 1.5) * 0.48, 0.28 + (i % 2) * 0.28, 0.56);
      dr.scale.setScalar(0.18 + (i % 2) * 0.04);
      root.add(dr);
    }
    const dur = 0.42 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromG, toG, t);
        const s = 0.68 + 0.62 * Math.sin(t * Math.PI * 0.85);
        root.scale.set(posScalar(s), posScalar(s), posScalar(s));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.icosa, [0xe0f2fe, 0x38bdf8, 0x0284c7], animOff ? 5 : 9, 1.5, 0.95, 0.44 * durScale, 0.32, 6);
    spawnGroundRing(ctx, toG, 0x0ea5e9, 0.5, 1.05, 0.44 * durScale, 1.9);
    return { handled: true };
  }
  return null;
}

export function playWaterfall(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    const mat = ctx.flatMat(0x38bdf8, { roughness: 0.4, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const swirl = new THREE.Mesh(geos.tornadoRing, mat);
    swirl.position.y = 0.5;
    const arrow = new THREE.Mesh(geos.chevron, mat);
    arrow.position.y = 1.05;
    root.add(swirl, arrow);
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        swirl.rotation.y = t * 10;
        arrow.position.y = 0.7 + t * 0.75;
        root.scale.setScalar(posScalar(Math.sin(t * Math.PI) * 0.95));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const colMat = ctx.flatMat(0x0284c7, { roughness: 0.36, transparent: true, opacity: 0.78 });
    const jacketMat = ctx.flatMat(0x7dd3fc, { roughness: 0.32, transparent: true, opacity: 0.34, depthWrite: false });
    const foamMat = ctx.flatMat(0xe0f2fe, { roughness: 0.55, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toG);
    const pillar = new THREE.Mesh(geos.cyl, colMat);
    pillar.position.y = 1.35;
    const jacket = new THREE.Mesh(geos.cyl, jacketMat);
    jacket.position.y = 1.35;
    const tiers = [];
    for (let i = 0; i < 3; i++) {
      const sheath = new THREE.Mesh(geos.tornadoRing, i % 2 === 0 ? foamMat : colMat);
      sheath.position.y = 0.85 + i * 0.55;
      sheath.rotation.x = Math.PI;
      root.add(sheath);
      tiers.push(sheath);
    }
    const drops = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(i % 3 === 0 ? geos.chevron : (geos.drop || geos.octa), i % 2 === 0 ? foamMat : colMat);
      const a = (i / n) * Math.PI * 2;
      d.userData = { x: Math.cos(a) * 0.44, z: Math.sin(a) * 0.44, phase: i / n };
      root.add(d);
      drops.push(d);
    }
    root.add(pillar, jacket);
    const dur = 0.4 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const rise = Math.min(1, t / 0.35);
        const slam = t > 0.35 ? (t - 0.35) / 0.65 : 0;
        const w = 1.15 * Math.sin(t * Math.PI);
        pillar.scale.set(posScalar(2.8 * w), 2.5 * rise, posScalar(2.8 * w));
        jacket.scale.set(posScalar(3.9 * w), 2.5 * rise, posScalar(3.9 * w));
        pillar.position.y = 2.5 - slam * 1.4;
        jacket.position.y = pillar.position.y;
        for (let i = 0; i < tiers.length; i++) {
          tiers[i].position.y = 2.5 - slam * 1.85 - i * 0.32;
          tiers[i].rotation.y = t * (i % 2 === 0 ? 9 : -11);
          tiers[i].scale.setScalar(posScalar((0.85 + i * 0.1) * w));
        }
        for (const d of drops) {
          const lt = (t * 1.6 + d.userData.phase) % 1;
          d.position.set(d.userData.x, 2.4 - lt * 2.3, d.userData.z);
          d.scale.setScalar(posScalar(0.22 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.drop || geos.icosa, [0xe0f2fe, 0x0ea5e9], animOff ? 5 : 9, 1.35, 1.1, 0.42 * durScale, 0.3, 6);
    spawnGroundRing(ctx, toG, 0x0284c7, 0.38, 0.78, 0.42 * durScale, 1.85);
    spawnGroundRing(ctx, toG, 0xbae6fd, 0.65, 1.05, 0.42 * durScale, 1.95);
    return { handled: true };
  }
  return null;
}
