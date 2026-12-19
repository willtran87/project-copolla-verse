// Grass, spores and drains.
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
// 5. GRASS & SPORES & DRAINS (15)
// ============================================================================

export function playVinewhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const vineMat = ctx.flatMat(0x16a34a, { roughness: 0.82 });
  const tipMat = ctx.flatMat(0xa3e635, { roughness: 0.76 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const coil = new THREE.Mesh(geos.torusCoil, vineMat);
    coil.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.add(
      coil,
      0.22 * durScale,
      (t) => {
        coil.rotation.set(t * 9, t * 6, 0);
        coil.scale.setScalar(posScalar(0.75 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const len = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xa3e635, 0x16a34a, 0.22 * durScale, 0.56);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const segs = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const seg = new THREE.Mesh(i === n - 1 ? geos.coneUnit : geos.cyl, i === n - 1 ? tipMat : vineMat);
      seg.rotation.x = Math.PI * 0.5;
      if (i === n - 1) seg.scale.set(0.68, 0.9, 0.68);
      else seg.scale.set(0.84 - i * 0.045, (len / n) * 1.18, 0.84 - i * 0.045);
      grp.add(seg);
      if (i > 0 && i < n - 1 && i % 2 === 1) {
        const barb = new THREE.Mesh(geos.leaf, tipMat);
        barb.position.set(i % 4 === 1 ? 0.16 : -0.16, 0, 0);
        barb.rotation.z = i % 4 === 1 ? -0.7 : 0.7;
        barb.scale.setScalar(0.64);
        grp.add(barb);
      }
      grp.position.z = ((i + 0.5) / n) * len;
      root.add(grp);
      segs.push(grp);
    }
    const dur = 0.26 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const snap = Math.sin(t * Math.PI);
        for (let i = 0; i < segs.length; i++) {
          const ph = i * 0.65 - t * 16;
          segs[i].position.x = Math.sin(ph) * 0.26 * snap * (i / n);
          segs[i].position.y = Math.cos(ph) * 0.16 * snap * (i / n);
        }
        const grow = Math.min(1, t / 0.34);
        const fade = t > 0.75 ? Math.max(0.01, (1 - t) / 0.25) : 1;
        root.scale.set(1, 1, posScalar(grow * fade));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const slash = new THREE.Mesh(geos.crescent, tipMat);
    slash.position.copy(toC);
    ctx.add(
      slash,
      0.26 * durScale,
      (t) => {
        slash.rotation.set(0.4, t * 7, -0.5);
        slash.scale.setScalar(posScalar(0.85 * Math.sin(t * Math.PI)));
      },
      []
    );
    spawnBurst(ctx, toC, geos.leaf, [0x22c55e, 0xa3e635], 4, 0.85, 0.55, 0.28 * durScale, 0.65, 10);
    return { handled: true };
  }
  return null;
}

export function playLotuswhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const jadeMat = ctx.flatMat(0x10b981, { roughness: 0.76 });
  const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.72 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.leaf, i % 2 === 0 ? pinkMat : jadeMat);
      const a = (i / 6) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      p.rotation.y = -a;
      p.rotation.x = 0.7;
      root.add(p);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.rotation.y = t * 7;
        root.scale.setScalar(posScalar(0.75 + Math.sin(t * Math.PI) * 0.55));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const len = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const strands = [[], []];
    const n = 6;
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < n; i++) {
        const grp = new THREE.Group();
        const cyl = new THREE.Mesh(geos.cyl, jadeMat);
        cyl.rotation.x = Math.PI * 0.5;
        cyl.scale.set(0.58 - i * 0.05, (len / n) * 1.12, 0.58 - i * 0.05);
        const blossom = new THREE.Mesh(geos.leaf, pinkMat);
        blossom.position.y = 0.12;
        blossom.scale.setScalar(0.72);
        grp.add(cyl, blossom);
        grp.position.z = ((i + 0.5) / n) * len;
        root.add(grp);
        strands[s].push(grp);
      }
    }
    const dur = 0.28 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const snap = Math.sin(t * Math.PI);
        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? 1 : -1;
          for (let i = 0; i < n; i++) {
            const ph = i * 0.8 + t * 14;
            strands[s][i].position.x = sign * Math.cos(ph) * 0.28 * snap * (i / n);
            strands[s][i].position.y = sign * Math.sin(ph) * 0.2 * snap * (i / n);
          }
        }
        const grow = Math.min(1, t / 0.36);
        const fade = t > 0.74 ? Math.max(0.01, (1 - t) / 0.26) : 1;
        root.scale.set(1, 1, posScalar(grow * fade));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.leaf, [0xf472b6, 0x10b981, 0xfce7f3], animOff ? 4 : 6, 1.05, 0.75, 0.36 * durScale, 0.88, 9);
    spawnGroundRing(ctx, toG, 0x10b981, 0.34, 0.68, 0.36 * durScale, 1.5);
    return { handled: true };
  }
  return null;
}

export function playRazorleaf(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.72 });
  const edgeMat = ctx.flatMat(0xa3e635, { roughness: 0.65 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (let i = 0; i < 4; i++) {
      const lf = new THREE.Mesh(geos.leaf, i % 2 === 0 ? leafMat : edgeMat);
      const a = (i / 4 - 0.375) * Math.PI * 0.7;
      lf.position.set(Math.cos(a) * 0.62, 0.25 + Math.sin(a) * 0.35, 0);
      lf.rotation.z = a;
      root.add(lf);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.65 + Math.sin(t * Math.PI) * 0.55));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xa3e635, 0x22c55e, 0.22 * durScale, 0.65);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const leaves = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.leaf, i % 2 === 0 ? leafMat : edgeMat);
      m.userData = { delay: i * 0.036, spread: (i - (n - 1) * 0.5) * 0.18, sy: (i % 2 === 0 ? 1 : -1) * 0.14 };
      m.scale.setScalar(1.0);
      root.add(m);
      leaves.push(m);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const lf of leaves) {
          const lt = Math.min(1, Math.max(0, (t - lf.userData.delay) / 0.72));
          lf.position.set(lf.userData.spread * Math.sin(lt * Math.PI), lf.userData.sy * Math.sin(lt * Math.PI) + Math.sin(lt * Math.PI) * 0.28, lt * dist);
          lf.rotation.y = lt * 18;
          lf.rotation.x = 0.85;
          lf.visible = t >= lf.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.crescent, [0x4ade80, 0xa3e635], 4, 0.8, 0.58, 0.3 * durScale, 0.56, 10);
    spawnBurst(ctx, toC, geos.leaf, [0x22c55e, 0xa3e635], animOff ? 4 : 8, 1.15, 0.72, 0.32 * durScale, 0.78, 12);
    return { handled: true };
  }
  return null;
}

export function playPetaldance(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.75 });
  const creamMat = ctx.flatMat(0xfce7f3, { roughness: 0.8 });
  const mats = [pinkMat, creamMat];
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    const petals = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.leaf, mats[i % 2]);
      p.userData = { a: (i / 6) * Math.PI * 2 };
      root.add(p);
      petals.push(p);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        for (const p of petals) {
          const a = p.userData.a + t * 9;
          p.position.set(Math.cos(a) * 0.54, t * 0.45, Math.sin(a) * 0.54);
          p.rotation.y = -a;
          p.scale.setScalar(posScalar(0.72 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'impact') {
    const root = new THREE.Group();
    const petals = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.leaf, mats[i % 2]);
      p.userData = { a: (i / n) * Math.PI * 2, h: (i % 4) * 0.22 };
      root.add(p);
      petals.push(p);
    }
    const dur = 0.46 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        if (phase === 'travel') root.position.lerpVectors(fromC, toC, t);
        else root.position.copy(toC);
        for (const p of petals) {
          const a = p.userData.a + t * 10;
          const r = 0.45 + 0.48 * Math.sin(t * Math.PI);
          p.position.set(Math.cos(a) * r, -0.25 + p.userData.h + t * 0.75, Math.sin(a) * r);
          p.rotation.set(0.6, a * 2, t * 7);
          p.scale.setScalar(posScalar(0.82 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    if (phase === 'impact') spawnGroundRing(ctx, toG, 0xf472b6, 0.4, 0.8, 0.46 * durScale, 1.6);
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playSolarbeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const sunMat = ctx.flatMat(0xfacc15, { roughness: 0.62, emissive: 0xca8a04, emissiveIntensity: 0.15 });
  const outerSunMat = ctx.flatMat(0x4ade80, { roughness: 0.52, transparent: true, opacity: 0.32, depthWrite: false });
  const rayMat = ctx.flatMat(0xfef08a, { roughness: 0.72 });
  const beamMat = ctx.flatMat(0xa3e635, { roughness: 0.58, emissive: 0x22c55e, emissiveIntensity: 0.15 });
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.55 });
  if (phase === 'charge') {
    const disc = new THREE.Group();
    disc.position.copy(fromC).add(new THREE.Vector3(0, 1.65, 0));
    const core = new THREE.Mesh(geos.icosa, sunMat);
    core.scale.setScalar(0.54);
    const halo = new THREE.Mesh(geos.ringHex, outerSunMat);
    halo.scale.setScalar(0.85);
    disc.add(core, halo);
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(geos.leaf, leafMat);
      const a = (i / 6) * Math.PI * 2;
      r.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0);
      r.rotation.z = a + Math.PI * 0.5;
      r.scale.setScalar(0.36);
      disc.add(r);
    }
    ctx.add(
      disc,
      0.56 * durScale,
      (t) => {
        disc.rotation.z = t * 3.5;
        disc.scale.setScalar(posScalar(0.55 + 0.45 * Math.sin(t * Math.PI)));
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0x4ade80, 0.42, 0.88, 0.54 * durScale, 1.4);
    return { handled: true };
  }
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.octa, 0xfef08a, 0x4ade80, 0.22 * durScale, 4, 0.54, 0.2);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfef08a, 0x4ade80, 0.2 * durScale, 0.56);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const coreBeam = new THREE.Mesh(geos.cyl, beamMat);
    coreBeam.rotation.x = Math.PI * 0.5;
    const outerBeam = new THREE.Mesh(geos.cyl, outerSunMat);
    outerBeam.rotation.x = Math.PI * 0.5;
    root.add(coreBeam, outerBeam);
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(geos.ringHex, rayMat);
      r.position.z = ((i + 0.5) / 4 - 0.5) * dist;
      r.userData = { baseScale: 0.48 + i * 0.08 };
      root.add(r);
      rings.push(r);
    }
    const motes = [];
    const mCount = animOff ? 6 : 10;
    for (let i = 0; i < mCount; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? geos.leaf : geos.octa, i % 2 === 0 ? leafMat : rayMat);
      m.userData = { ph: i / mCount, a: (i / mCount) * Math.PI * 2, rad: 0.2 + (i % 3) * 0.07 };
      root.add(m);
      motes.push(m);
    }
    const dur = 0.42 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const w = Math.sin(t * Math.PI);
        coreBeam.scale.set(posScalar(2.1 * w), dist, posScalar(2.1 * w));
        outerBeam.scale.set(posScalar(3.1 * w), dist, posScalar(3.1 * w));
        for (let i = 0; i < rings.length; i++) {
          rings[i].rotation.z = t * 9 * (i % 2 === 0 ? 1 : -1);
          rings[i].scale.setScalar(posScalar(rings[i].userData.baseScale * w));
        }
        for (const m of motes) {
          const z = ((m.userData.ph + t * 1.8) % 1 - 0.5) * dist;
          const a = m.userData.a + t * 10;
          m.position.set(Math.cos(a) * m.userData.rad * w, Math.sin(a) * m.userData.rad * w, z);
          m.rotation.set(Math.PI * 0.5, a, t * 7);
          m.scale.setScalar(posScalar(0.22 * w));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.spire, [0xfef08a, 0x4ade80, 0xeab308], animOff ? 6 : 10, 1.4, 1.15, 0.46 * durScale, 0.95, 6);
    spawnGroundRing(ctx, toG, 0xfacc15, 0.45, 0.96, 0.46 * durScale, 1.85);
    return { handled: true };
  }
  return null;
}

export function playAbsorb(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const mat = ctx.flatMat(0x86efac, { roughness: 0.72 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const ring = new THREE.Mesh(geos.ringHex, mat);
    ring.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(ring, dir);
    ctx.add(
      ring,
      0.22 * durScale,
      (t) => {
        ring.scale.setScalar(posScalar(0.65 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0x86efac, 0x22c55e, 0.2 * durScale, 0.48);
    const root = new THREE.Group();
    const pings = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(geos.octa, mat);
      p.userData = { delay: i * 0.05 };
      root.add(p);
      pings.push(p);
    }
    const dur = 0.24 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const p of pings) {
          const lt = Math.min(1, Math.max(0, (t - p.userData.delay) / 0.72));
          p.position.lerpVectors(fromC, toC, lt);
          p.rotation.y = lt * 8;
          p.scale.setScalar(posScalar(0.24 * Math.sin(lt * Math.PI)));
          p.visible = t >= p.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    const drops = [];
    for (let i = 0; i < 8; i++) {
      const d = new THREE.Mesh(geos.drop || geos.octa, mat);
      d.userData = { delay: i * 0.045, arc: (i - 3.5) * 0.14 };
      root.add(d);
      drops.push(d);
    }
    ctx.add(
      root,
      0.42 * durScale,
      (t) => {
        for (const d of drops) {
          const lt = Math.min(1, Math.max(0, (t - d.userData.delay) / 0.74));
          d.position.lerpVectors(toC, fromC, lt);
          d.position.y += Math.sin(lt * Math.PI) * 0.48;
          d.position.x += d.userData.arc * Math.sin(lt * Math.PI);
          d.rotation.y = lt * 7;
          d.scale.setScalar(posScalar(0.28 * Math.sin(lt * Math.PI)));
          d.visible = t >= d.userData.delay;
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0x4ade80, 0.25, 0.48, 0.4 * durScale, 1.25);
    return { handled: true };
  }
  return null;
}

export function playMegadrain(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const emMat = ctx.flatMat(0x22c55e, { roughness: 0.65 });
  const jadeMat = ctx.flatMat(0x10b981, { roughness: 0.58 });
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, dir, geos.octa, 0x22c55e, 0xa7f3d0, 0.22 * durScale, 3, 0.52, 0.26);
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xa7f3d0, 0x22c55e, 0.24 * durScale, 0.62);
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const sA = new THREE.Mesh(geos.cyl, emMat);
    const sB = new THREE.Mesh(geos.cyl, jadeMat);
    sA.rotation.x = Math.PI * 0.5;
    sB.rotation.x = Math.PI * 0.5;
    root.add(sA, sB);
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const p = Math.sin(t * Math.PI);
        root.rotation.z = t * 12;
        sA.position.set(Math.cos(t * 10) * 0.14, Math.sin(t * 10) * 0.14, 0);
        sB.position.set(-sA.position.x, -sA.position.y, 0);
        sA.scale.set(posScalar(1.0 * p), dist, posScalar(1.0 * p));
        sB.scale.set(posScalar(1.0 * p), dist, posScalar(1.0 * p));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    const n = animOff ? 6 : 10;
    const orbs = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? geos.octa : (geos.drop || geos.octa), i % 2 === 0 ? emMat : jadeMat);
      m.userData = { delay: i * 0.036, a: (i / n) * Math.PI * 2 };
      root.add(m);
      orbs.push(m);
    }
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        for (const o of orbs) {
          const lt = Math.min(1, Math.max(0, (t - o.userData.delay) / 0.72));
          o.position.lerpVectors(toC, fromC, lt);
          const r = 0.38 * Math.sin(lt * Math.PI);
          o.position.x += Math.cos(o.userData.a + lt * 10) * r;
          o.position.y += Math.sin(o.userData.a + lt * 10) * r + Math.sin(lt * Math.PI) * 0.28;
          o.rotation.y = lt * 9;
          o.scale.setScalar(posScalar(0.32 * Math.sin(lt * Math.PI)));
          o.visible = t >= o.userData.delay;
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0x22c55e, 0.32, 0.64, 0.44 * durScale, 1.45);
    return { handled: true };
  }
  return null;
}

export function playGigadrain(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const emMat = ctx.flatMat(0x16a34a, { roughness: 0.58 });
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.62, emissive: 0xca8a04, emissiveIntensity: 0.14 });
  if (phase === 'windup') {
    const vortex = new THREE.Mesh(geos.tornadoRing, emMat);
    vortex.position.copy(fromG).add(new THREE.Vector3(0, 0.52, 0));
    ctx.add(
      vortex,
      0.2 * durScale,
      (t) => {
        vortex.rotation.y = -t * 14;
        vortex.scale.setScalar(posScalar(0.6 + Math.sin(t * Math.PI) * 0.42));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, safeDir(THREE, fromC, toC), 0xfacc15, 0x16a34a, 0.2 * durScale, 0.56);
    const root = new THREE.Group();
    root.position.copy(toG);
    const funnel = new THREE.Mesh(geos.tornadoRing, emMat);
    funnel.position.y = 0.62;
    const collar = new THREE.Mesh(geos.ringHex, goldMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 0.92;
    root.add(funnel, collar);
    const dur = 0.36 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        funnel.rotation.y = -t * 14;
        funnel.scale.setScalar(posScalar(1.02 * pop));
        collar.rotation.z = t * 10;
        collar.scale.setScalar(posScalar(0.92 * pop));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    const n = animOff ? 8 : 14;
    const orbs = [];
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(i % 2 === 0 ? geos.icosa : geos.octa, i % 3 === 0 ? goldMat : emMat);
      o.userData = { delay: i * 0.028, a: (i / n) * Math.PI * 2, rad: 0.48 + (i % 3) * 0.14 };
      root.add(o);
      orbs.push(o);
    }
    ctx.add(
      root,
      0.52 * durScale,
      (t) => {
        for (const o of orbs) {
          const lt = Math.min(1, Math.max(0, (t - o.userData.delay) / 0.72));
          o.position.lerpVectors(toC, fromC, lt);
          const a = o.userData.a + lt * 13;
          const r = o.userData.rad * Math.sin(lt * Math.PI);
          o.position.x += Math.cos(a) * r;
          o.position.y += Math.sin(a) * r + Math.sin(lt * Math.PI) * 0.38;
          o.rotation.set(lt * 8, lt * 10, 0);
          o.scale.setScalar(posScalar(0.38 * Math.sin(lt * Math.PI)));
          o.visible = t >= o.userData.delay;
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0xfacc15, 0.36, 0.78, 0.5 * durScale, 1.65);
    spawnGroundRing(ctx, fromG, 0x22c55e, 0.24, 0.52, 0.5 * durScale, 1.4);
    return { handled: true };
  }
  return null;
}

export function playLeechlife(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const redMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
  const darkMat = ctx.flatMat(0x9f1239, { roughness: 0.72 });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (const s of [-0.18, 0.18]) {
      const f = new THREE.Mesh(geos.fang, redMat);
      f.position.set(s, 0.12, 0);
      f.rotation.x = Math.PI * 0.5;
      root.add(f);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.85 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dart = new THREE.Group();
    const fang = new THREE.Mesh(geos.fang, redMat);
    fang.rotation.x = Math.PI * 0.5;
    fang.scale.setScalar(1.35);
    const tail = new THREE.Mesh(geos.needle, darkMat);
    tail.position.z = -0.25;
    dart.add(fang, tail);
    ctx.faceDir(dart, dir);
    const dur = 0.26 * durScale;
    ctx.add(
      dart,
      dur,
      (t) => {
        dart.position.lerpVectors(fromC, toC, t);
        dart.rotation.z = t * 10;
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    const n = animOff ? 4 : 6;
    const drops = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? (geos.drop || geos.octa) : geos.fang, i % 2 === 0 ? redMat : darkMat);
      m.userData = { delay: i * 0.055, off: (i - (n - 1) * 0.5) * 0.18 };
      root.add(m);
      drops.push(m);
    }
    ctx.add(
      root,
      0.44 * durScale,
      (t) => {
        for (const d of drops) {
          const lt = Math.min(1, Math.max(0, (t - d.userData.delay) / 0.72));
          d.position.lerpVectors(toC, fromC, lt);
          d.position.y += Math.sin(lt * Math.PI) * 0.44;
          d.position.x += d.userData.off * Math.sin(lt * Math.PI);
          d.rotation.set(lt * 7, lt * 9, 0);
          d.scale.setScalar(posScalar(0.34 * Math.sin(lt * Math.PI)));
          d.visible = t >= d.userData.delay;
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0xdc2626, 0.28, 0.56, 0.42 * durScale, 1.35);
    return { handled: true };
  }
  return null;
}

export function playLeechseed(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const seedMat = ctx.flatMat(0x65a30d, { roughness: 0.8 });
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.76 });
  if (phase === 'windup') {
    const pod = new THREE.Mesh(geos.eggGeo, seedMat);
    pod.position.copy(windupOrigin(THREE, fromC, safeDir(THREE, fromC, toC), 0.75));
    ctx.add(
      pod,
      0.22 * durScale,
      (t) => {
        pod.scale.setScalar(posScalar(0.65 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, safeDir(THREE, fromC, toC), 0x84cc16, 0x22c55e, 0.22 * durScale, 0.5);
    const root = new THREE.Group();
    const seed = new THREE.Mesh(geos.eggGeo, seedMat);
    seed.scale.setScalar(0.58);
    root.add(seed);
    const flecks = [];
    for (let i = 0; i < 4; i++) {
      const fl = new THREE.Mesh(geos.leaf, leafMat);
      fl.userData = { delay: i * 0.04, sx: (i % 2 === 0 ? 1 : -1) * 0.16 };
      root.add(fl);
      flecks.push(fl);
    }
    const sprouts = [];
    for (let i = 0; i < 8; i++) {
      const grp = new THREE.Group();
      const lf = new THREE.Mesh(geos.leaf, leafMat);
      const fang = new THREE.Mesh(geos.fang, seedMat);
      fang.position.y = -0.1;
      grp.add(lf, fang);
      const a = (i / 8) * Math.PI * 2;
      grp.position.set(toG.x + Math.cos(a) * 0.58, toG.y + 0.3, toG.z + Math.sin(a) * 0.58);
      grp.rotation.y = -a;
      grp.rotation.x = 0.55;
      root.add(grp);
      sprouts.push(grp);
    }
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const flyT = Math.min(1, t / 0.44);
        seed.position.lerpVectors(fromC, toC, flyT);
        seed.position.y += Math.sin(flyT * Math.PI) * 0.78;
        seed.rotation.set(flyT * 8, flyT * 6, 0);
        seed.visible = t < 0.48;
        for (const fl of flecks) {
          const lt = Math.min(1, Math.max(0, (flyT - fl.userData.delay) / 0.8));
          fl.position.lerpVectors(fromC, toC, lt);
          fl.position.y += Math.sin(lt * Math.PI) * 0.65;
          fl.position.x += fl.userData.sx;
          fl.rotation.y = lt * 12;
          fl.scale.setScalar(posScalar(0.45 * Math.sin(lt * Math.PI)));
          fl.visible = t < 0.48 && flyT >= fl.userData.delay;
        }
        const sproutT = Math.max(0, (t - 0.4) / 0.6);
        for (const s of sprouts) {
          s.visible = t >= 0.4;
          s.scale.setScalar(posScalar(Math.sin(sproutT * Math.PI) * 1.25));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

export function playSleeppowder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dustMat = ctx.flatMat(0x38bdf8, { roughness: 0.85 });
  const dreamMat = ctx.flatMat(0x818cf8, { roughness: 0.72 });
  if (phase === 'windup') {
    spawnBurst(ctx, fromC, geos.icosa, [0x38bdf8, 0xbae6fd], 4, 0.5, 0.45, 0.2 * durScale, 0.2, 5);
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const motes = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geos.icosa, dustMat);
      const a = (i / n) * Math.PI * 2;
      m.userData = { x: Math.cos(a) * (0.35 + (i % 3) * 0.16), z: Math.sin(a) * (0.35 + (i % 3) * 0.16), y0: 0.9 + (i % 3) * 0.2 };
      root.add(m);
      motes.push(m);
    }
    const zOrbs = [];
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(geos.octa, dreamMat);
      const a = (i / 4) * Math.PI * 2 + 0.4;
      o.userData = { x: Math.cos(a) * 0.48, z: Math.sin(a) * 0.48, y0: 0.45 + i * 0.18 };
      root.add(o);
      zOrbs.push(o);
    }
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const m of motes) {
          m.position.set(m.userData.x + Math.sin(t * 6 + m.userData.y0) * 0.12, m.userData.y0 - t * 1.15, m.userData.z);
          m.rotation.y = t * 5;
          m.scale.setScalar(posScalar(0.18 * pop));
        }
        for (const z of zOrbs) {
          z.position.set(z.userData.x, z.userData.y0 + Math.sin(t * 5) * 0.18, z.userData.z);
          z.rotation.set(t * 4, t * 6, 0);
          z.scale.setScalar(posScalar(0.24 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

export function playPoisonpowder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const purpMat = ctx.flatMat(0x9333ea, { roughness: 0.82 });
  const venomMat = ctx.flatMat(0xa3e635, { roughness: 0.65 });
  if (phase === 'windup') {
    spawnBurst(ctx, fromC, geos.icosa, [0x9333ea, 0xc084fc], 4, 0.5, 0.45, 0.2 * durScale, 0.22, 5);
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const puffs = [];
    const drops = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, purpMat);
      const a = (i / n) * Math.PI * 2;
      p.userData = { x: Math.cos(a) * (0.38 + (i % 3) * 0.16), z: Math.sin(a) * (0.38 + (i % 3) * 0.16), y0: 0.88 + (i % 3) * 0.18 };
      root.add(p);
      puffs.push(p);
    }
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(geos.drop || geos.octa, venomMat);
      const a = (i / 6) * Math.PI * 2 + 0.25;
      d.userData = { x: Math.cos(a) * 0.42, z: Math.sin(a) * 0.42, y0: 1.05 + (i % 2) * 0.22 };
      root.add(d);
      drops.push(d);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const p of puffs) {
          p.position.set(p.userData.x, p.userData.y0 - t * 0.95, p.userData.z);
          p.rotation.y = t * 5;
          p.scale.setScalar(posScalar(0.22 * pop));
        }
        for (const d of drops) {
          d.position.set(d.userData.x, d.userData.y0 - t * 1.35, d.userData.z);
          d.scale.setScalar(posScalar(0.22 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

export function playStunspore(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.72 });
  const amberMat = ctx.flatMat(0xf59e0b, { roughness: 0.75 });
  if (phase === 'windup') {
    spawnBurst(ctx, fromC, geos.star, [0xfacc15], 4, 0.48, 0.42, 0.2 * durScale, 0.35, 8);
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const burrs = [];
    const spikes = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const burr = new THREE.Mesh(geos.star, goldMat);
      const core = new THREE.Mesh(geos.icosa, amberMat);
      core.scale.setScalar(0.25);
      grp.add(burr, core);
      const a = (i / n) * Math.PI * 2;
      grp.userData = { x: Math.cos(a) * 0.52, z: Math.sin(a) * 0.52, y0: 0.78 + (i % 2) * 0.24 };
      root.add(grp);
      burrs.push(grp);

      const sp = new THREE.Mesh(i % 2 === 0 ? geos.needle : geos.zigzag, goldMat);
      sp.userData = { a };
      sp.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
      sp.rotation.y = -a;
      root.add(sp);
      spikes.push(sp);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const b of burrs) {
          b.position.set(b.userData.x, b.userData.y0 - t * 1.05, b.userData.z);
          b.rotation.set(t * 7, t * 9, 0);
          b.scale.setScalar(posScalar(0.55 * pop));
        }
        for (let i = 0; i < spikes.length; i++) {
          spikes[i].rotation.z = Math.sin(t * 32 + i) * 0.45;
          spikes[i].scale.setScalar(posScalar(0.55 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

export function playSpore(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const capMat = ctx.flatMat(0xdc2626, { roughness: 0.72 });
  const spotMat = ctx.flatMat(0xfef3c7, { roughness: 0.8 });
  const goldMat = ctx.flatMat(0xfef08a, { roughness: 0.65, emissive: 0xca8a04, emissiveIntensity: 0.14 });
  const limeMat = ctx.flatMat(0xa3e635, { roughness: 0.68 });
  if (phase === 'windup') {
    const stem = new THREE.Mesh(geos.cyl, spotMat);
    stem.position.copy(fromG).add(new THREE.Vector3(0, 0.35, 0));
    ctx.add(
      stem,
      0.22 * durScale,
      (t) => {
        stem.scale.set(2.2, posScalar(0.75 * Math.sin(t * Math.PI)), 2.2);
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, safeDir(THREE, fromC, toC), 0xfef08a, 0xa3e635, 0.2 * durScale, 0.52);
    const root = new THREE.Group();
    root.position.copy(toG);
    const umbrella = new THREE.Group();
    umbrella.position.y = 1.35;
    const cap = new THREE.Mesh(geos.mushroomCap || geos.shellDome, capMat);
    cap.scale.setScalar(1.3);
    const stalk = new THREE.Mesh(geos.cyl, spotMat);
    stalk.position.y = -0.28;
    stalk.scale.set(2.2, 0.52, 2.2);
    umbrella.add(cap, stalk);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spot = new THREE.Mesh(geos.icosa, spotMat);
      spot.position.set(Math.cos(a) * 0.44, 0.24, Math.sin(a) * 0.44);
      spot.scale.setScalar(0.18);
      umbrella.add(spot);
    }
    root.add(umbrella);

    const spores = [];
    const n = animOff ? 9 : 16;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geos.octa, i % 3 === 0 ? limeMat : goldMat);
      const a = (i / n) * Math.PI * 2;
      s.userData = { a, r: 0.32 + (i % 3) * 0.24, y0: 1.25 - (i % 3) * 0.1 };
      root.add(s);
      spores.push(s);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        umbrella.rotation.y = t * 3.5;
        umbrella.scale.setScalar(posScalar(0.98 * pop));
        for (const s of spores) {
          const a = s.userData.a + t * 5;
          s.position.set(Math.cos(a) * (s.userData.r + t * 0.25), s.userData.y0 - t * 1.15, Math.sin(a) * (s.userData.r + t * 0.25));
          s.rotation.y = t * 8;
          s.scale.setScalar(posScalar(0.22 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

export function playGrowth(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.72 });
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.65 });
  const root = new THREE.Group();
  root.position.copy(fromG);
  const fronds = [];
  const n = animOff ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const lf = new THREE.Mesh(geos.leaf, leafMat);
    const a = (i / n) * Math.PI * 2;
    lf.position.set(Math.cos(a) * 0.52, 0.22, Math.sin(a) * 0.52);
    lf.rotation.y = -a;
    lf.rotation.x = 0.45;
    root.add(lf);
    fronds.push(lf);
  }
  const shoots = [];
  for (const s of [-0.36, 0.36]) {
    const sh = new THREE.Mesh(geos.coneUnit, leafMat);
    sh.position.set(s, 0.1, 0);
    root.add(sh);
    shoots.push(sh);
  }
  const arrows = [];
  for (let i = 0; i < 3; i++) {
    const ch = new THREE.Mesh(geos.chevron, goldMat);
    ch.position.set((i - 1) * 0.42, 0.5, i === 1 ? 0.35 : -0.2);
    root.add(ch);
    arrows.push(ch);
  }
  ctx.add(
    root,
    0.52 * durScale,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      const rise = Math.min(1, t / 0.55);
      for (const f of fronds) f.scale.setScalar(posScalar(1.25 * pop));
      for (const s of shoots) s.scale.set(0.65 * pop, posScalar(1.45 * rise * pop), 0.65 * pop);
      for (let i = 0; i < arrows.length; i++) {
        arrows[i].position.y = 0.45 + t * 1.15 + i * 0.1;
        arrows[i].scale.setScalar(posScalar(0.65 * pop));
      }
    },
    []
  );
  spawnGroundRing(ctx, fromG, 0x22c55e, 0.35, 0.72, 0.52 * durScale, 1.45);
  return { handled: true };
}
