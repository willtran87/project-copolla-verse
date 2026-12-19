// Psychic, ghost and utility.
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
// 7. PSYCHIC & GHOST & UTILITY (15)
// ============================================================================

export function playConfusion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const magMat = ctx.flatMat(0xec4899, { roughness: 0.58, side: THREE.DoubleSide });
  const lilacMat = ctx.flatMat(0xd8b4fe, { roughness: 0.62, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const ret = new THREE.Mesh(geos.reticleRing || geos.ringHex, magMat);
    ret.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(ret, dir);
    ctx.add(
      ret,
      0.22 * durScale,
      (t) => {
        ret.rotation.z = t * 8;
        ret.scale.setScalar(posScalar(0.85 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xec4899, 0xd8b4fe, 0.2 * durScale, 0.55);
    const root = new THREE.Group();
    const ripples = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? (geos.reticleRing || geos.ringHex) : geos.ringHex, i % 2 === 0 ? magMat : lilacMat);
      ctx.faceDir(r, dir);
      r.userData = { delay: i * 0.055 };
      root.add(r);
      ripples.push(r);
    }
    const motes = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geos.octa, i % 2 === 0 ? magMat : lilacMat);
      m.userData = { a: (i / 4) * Math.PI * 2, delay: i * 0.05 };
      root.add(m);
      motes.push(m);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const r of ripples) {
          const lt = Math.min(1, Math.max(0, (t - r.userData.delay) / 0.76));
          r.position.lerpVectors(fromC, toC, lt);
          r.rotation.x += 0.08;
          r.rotation.z = lt * 9;
          r.scale.setScalar(posScalar((0.58 + lt * 0.58) * Math.sin(lt * Math.PI)));
          r.visible = t >= r.userData.delay;
        }
        for (const m of motes) {
          const lt = Math.min(1, Math.max(0, (t - m.userData.delay) / 0.74));
          m.position.lerpVectors(fromC, toC, lt);
          m.position.y += Math.sin(m.userData.a + lt * 9) * 0.28;
          m.position.x += Math.cos(m.userData.a + lt * 9) * 0.28;
          m.scale.setScalar(posScalar(0.22 * Math.sin(lt * Math.PI)));
          m.visible = t >= m.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const hA = new THREE.Mesh(geos.ringEdge, magMat);
    const hB = new THREE.Mesh(geos.ringEdge, lilacMat);
    hA.rotation.x = 0.55;
    hB.rotation.x = -0.55;
    root.add(hA, hB);
    ctx.add(
      root,
      0.32 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        hA.rotation.y = t * 9;
        hB.rotation.y = -t * 9;
        root.scale.setScalar(posScalar(1.15 * pop));
      },
      []
    );
    return { handled: true };
  }
  return null;
}

export function playPsybeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const cols = [0xec4899, 0x38bdf8, 0xfacc15, 0xa855f7];
  if (phase === 'windup') {
    const mat = ctx.flatMat(0xec4899, { roughness: 0.5 });
    const prism = new THREE.Mesh(geos.octa, mat);
    prism.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.add(
      prism,
      0.2 * durScale,
      (t) => {
        prism.rotation.set(t * 10, t * 12, 0);
        prism.scale.setScalar(posScalar(0.36 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xfacc15, 0xec4899, 0.2 * durScale, 0.54);
    const mats = cols.map((c) => ctx.flatMat(c, { roughness: 0.55, side: THREE.DoubleSide }));
    const sheathMat = ctx.flatMat(0xec4899, { roughness: 0.45, transparent: true, opacity: 0.34, depthWrite: false });
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const shaft = new THREE.Mesh(geos.cyl, mats[3]);
    shaft.rotation.x = Math.PI * 0.5;
    const sheath = new THREE.Mesh(geos.cyl, sheathMat);
    sheath.rotation.x = Math.PI * 0.5;
    root.add(shaft, sheath);
    const rings = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? geos.torusCoil : geos.ringHex, mats[i % mats.length]);
      r.position.z = ((i + 0.5) / n - 0.5) * dist;
      root.add(r);
      rings.push(r);
    }
    const shards = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const s = new THREE.Mesh(geos.octa, mats[i % mats.length]);
      s.userData = { ph: i / 6, a: i * 1.4 };
      root.add(s);
      shards.push(s);
    }
    const dur = 0.36 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const p = Math.sin(t * Math.PI);
        shaft.scale.set(posScalar(1.65 * p), dist, posScalar(1.65 * p));
        sheath.scale.set(posScalar(2.55 * p), dist, posScalar(2.55 * p));
        for (let i = 0; i < rings.length; i++) {
          rings[i].position.x = Math.cos(t * 14 + i) * 0.12;
          rings[i].position.y = Math.sin(t * 14 + i) * 0.12;
          rings[i].rotation.z = t * 12 * (i % 2 === 0 ? 1 : -1);
          rings[i].scale.setScalar(posScalar(0.48 * p));
        }
        for (const s of shards) {
          const z = ((s.userData.ph + t * 1.6) % 1 - 0.5) * dist;
          const a = s.userData.a + t * 12;
          s.position.set(Math.cos(a) * 0.24 * p, Math.sin(a) * 0.24 * p, z);
          s.scale.setScalar(posScalar(0.18 * p));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.octa, cols, animOff ? 4 : 6, 1.05, 0.72, 0.34 * durScale, 0.25, 11);
    spawnGroundRing(ctx, toG, 0xec4899, 0.32, 0.65, 0.34 * durScale, 1.45);
    return { handled: true };
  }
  return null;
}

export function playPsychic(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const matA = ctx.flatMat(0xec4899, { roughness: 0.55, side: THREE.DoubleSide });
  const matB = ctx.flatMat(0x38bdf8, { roughness: 0.55, side: THREE.DoubleSide });
  const matC = ctx.flatMat(0xa855f7, { roughness: 0.55, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(geos.reticleRing || geos.ringHex, i === 0 ? matA : matC);
      r.rotation.x = Math.PI * 0.5;
      r.position.y = i * 0.32;
      root.add(r);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.rotation.y = t * 9;
        root.scale.setScalar(posScalar(0.76 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, safeDir(THREE, fromC, toC), 0xec4899, 0x38bdf8, 0.2 * durScale, 0.54);
    const root = new THREE.Group();
    root.position.copy(toC);
    const tilts = [
      [0.45, 0.2, 0],
      [-0.5, 0, 0.45],
      [0.15, -0.55, -0.35],
      [0.72, 0.4, -0.25],
    ];
    const rings = tilts.map((rot, i) => {
      const r = new THREE.Mesh(geos.torusCoil, i === 0 ? matA : i === 1 ? matB : matC);
      r.rotation.set(rot[0], rot[1], rot[2]);
      root.add(r);
      return r;
    });
    const cageA = new THREE.Mesh(geos.ringEdge, matB);
    cageA.rotation.x = Math.PI * 0.5;
    const cageB = new THREE.Mesh(geos.ringEdge, matA);
    cageB.rotation.z = Math.PI * 0.35;
    root.add(cageA, cageB);
    const prisms = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.octa, i % 2 === 0 ? matA : matB);
      p.userData = { a: (i / 6) * Math.PI * 2 };
      root.add(p);
      prisms.push(p);
    }
    const dur = 0.44 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        rings.forEach((r, i) => {
          r.rotation.x += (i % 2 === 0 ? 1 : -1) * 0.14;
          r.rotation.y += (i === 1 ? -1 : 1) * 0.18;
          r.scale.setScalar(posScalar((0.62 + i * 0.12) * pulse));
        });
        cageA.rotation.z = -t * 10;
        cageB.rotation.y = t * 10;
        cageA.scale.setScalar(posScalar(0.96 * pulse));
        cageB.scale.setScalar(posScalar(0.86 * pulse));
        for (const p of prisms) {
          const a = p.userData.a + t * 8;
          p.position.set(Math.cos(a) * 0.72, Math.sin(a * 2) * 0.25, Math.sin(a) * 0.72);
          p.rotation.y = a * 2;
          p.scale.setScalar(posScalar(0.22 * pulse));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const crush = new THREE.Mesh(geos.ringHex, matA);
    crush.position.copy(toC);
    crush.rotation.x = Math.PI * 0.5;
    ctx.add(
      crush,
      0.34 * durScale,
      (t) => {
        crush.scale.setScalar(posScalar(1.02 * (1 - t * 0.85)));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xa855f7, 0.4, 0.88, 0.36 * durScale, 1.75);
    return { handled: true };
  }
  return null;
}

export function playPsywave(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const matA = ctx.flatMat(0xd946ef, { roughness: 0.62, side: THREE.DoubleSide });
  const matB = ctx.flatMat(0x8b5cf6, { roughness: 0.62, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const z = new THREE.Mesh(geos.zigzag, matA);
    z.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(z, dir);
    ctx.add(
      z,
      0.22 * durScale,
      (t) => {
        z.rotation.z = t * 12;
        z.scale.setScalar(posScalar(0.65 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const discs = [];
    const n = animOff ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const plate = new THREE.Mesh(geos.shieldPlate, i % 2 === 0 ? matA : matB);
      plate.rotation.x = Math.PI * 0.5;
      const ring = new THREE.Mesh(geos.ringHex, i % 2 === 0 ? matB : matA);
      grp.add(plate, ring);
      ctx.faceDir(grp, dir);
      grp.userData = { delay: i * 0.05, amp: 0.32 + (i % 3) * 0.14, freq: 8 + i * 2 };
      root.add(grp);
      discs.push(grp);
    }
    const dur = 0.4 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const d of discs) {
          const lt = Math.min(1, Math.max(0, (t - d.userData.delay) / 0.72));
          d.position.lerpVectors(fromC, toC, lt);
          d.position.x += Math.sin(lt * d.userData.freq) * d.userData.amp;
          d.position.y += Math.cos(lt * d.userData.freq * 0.7) * d.userData.amp * 0.55;
          d.scale.setScalar(posScalar(0.68 * Math.sin(lt * Math.PI)));
          d.visible = t >= d.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.crescent, [0xd946ef, 0x8b5cf6], animOff ? 3 : 5, 1.05, 0.72, 0.34 * durScale, 0.58, 9);
    return { handled: true };
  }
  return null;
}

export function playHypnosis(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const brassMat = ctx.flatMat(0xfbbf24, { roughness: 0.38, metalness: 0.45 });
  const faceMat = ctx.flatMat(0xfef9c3, { roughness: 0.65 });
  const purpMat = ctx.flatMat(0xc084fc, { roughness: 0.65, side: THREE.DoubleSide });
  const tealMat = ctx.flatMat(0x2dd4bf, { roughness: 0.65, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const watch = new THREE.Mesh(geos.watchDisc, brassMat);
    watch.position.copy(fromC).add(new THREE.Vector3(0, 0.55, 0));
    watch.rotation.x = Math.PI * 0.5;
    ctx.add(
      watch,
      0.22 * durScale,
      (t) => {
        watch.rotation.z = Math.sin(t * Math.PI * 3) * 0.5;
        watch.scale.setScalar(posScalar(Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    const watchPivot = new THREE.Group();
    watchPivot.position.copy(fromC).add(new THREE.Vector3(0, 0.95, 0)).addScaledVector(dir, 0.55);
    ctx.faceDir(watchPivot, dir);
    const chain = new THREE.Mesh(geos.cyl, brassMat);
    chain.position.y = -0.3;
    chain.scale.set(0.28, 0.58, 0.28);
    const watch = new THREE.Mesh(geos.watchDisc, brassMat);
    watch.rotation.x = Math.PI * 0.5;
    watch.position.y = -0.62;
    const dial = new THREE.Mesh(geos.watchDisc, faceMat);
    dial.rotation.x = Math.PI * 0.5;
    dial.scale.set(0.75, 1.25, 0.75);
    dial.position.y = -0.62;
    watchPivot.add(chain, watch, dial);
    root.add(watchPivot);

    const discs = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? geos.torusCoil : geos.ringHex, i % 2 === 0 ? purpMat : tealMat);
      r.userData = { delay: i * 0.07 };
      ctx.faceDir(r, dir);
      root.add(r);
      discs.push(r);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        watchPivot.rotation.z = Math.sin(t * Math.PI * 4) * 0.65;
        watchPivot.scale.setScalar(posScalar(t > 0.78 ? (1 - t) / 0.22 : 1));
        for (let i = 0; i < discs.length; i++) {
          const lt = Math.min(1, Math.max(0, (t - discs[i].userData.delay) / 0.76));
          discs[i].position.lerpVectors(fromC, toC, lt);
          discs[i].rotation.z = t * (i % 2 === 0 ? 8 : -8);
          discs[i].scale.setScalar(posScalar((0.36 + lt * 0.95) * (lt > 0.8 ? (1 - lt) / 0.2 : 1)));
          discs[i].visible = t >= discs[i].userData.delay;
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playNightshade(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const shadowMat = ctx.flatMat(0x312e81, { roughness: 0.86 });
  const cloakMat = ctx.flatMat(0x4338ca, { roughness: 0.84 });
  const eyeMat = ctx.flatMat(0xdc2626, { roughness: 0.62 });
  const clawMat = ctx.flatMat(0x7e22ce, { roughness: 0.68 });
  if (phase === 'windup') {
    spawnGroundRing(ctx, toG, 0x4338ca, 0.42, 0.88, 0.2 * durScale, 1.4);
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const spectre = new THREE.Group();
    const torso = new THREE.Mesh(geos.spire, shadowMat);
    torso.scale.set(2.8, 1.95, 2.8);
    const cowl = new THREE.Mesh(geos.icosa, cloakMat);
    cowl.position.set(0, 1.48, 0.05);
    cowl.scale.set(0.95, 0.85, 0.9);
    spectre.add(torso, cowl);
    for (const s of [-0.42, 0.42]) {
      const shoulder = new THREE.Mesh(geos.coneUnit, cloakMat);
      shoulder.position.set(s * 1.4, 1.15, 0);
      shoulder.rotation.z = s > 0 ? -0.55 : 0.55;
      shoulder.scale.set(0.9, 1.15, 0.9);
      const horn = new THREE.Mesh(geos.dragonHorn || geos.fang, shadowMat);
      horn.position.set(s * 0.75, 1.72, 0);
      horn.rotation.z = s > 0 ? -0.4 : 0.4;
      spectre.add(shoulder, horn);
    }
    for (const s of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(geos.chevron, eyeMat);
      eye.position.set(s, 1.48, 0.36);
      eye.rotation.z = s > 0 ? -0.35 : 0.35;
      eye.scale.set(0.28, 0.18, 0.25);
      spectre.add(eye);
    }
    const claws = [];
    for (let i = -2; i <= 2; i++) {
      const cl = new THREE.Mesh(geos.clawTri || geos.swordBlade, clawMat);
      cl.position.set(i * 0.22, 0.95, 0.48);
      cl.rotation.set(0.7, 0, -0.45);
      cl.scale.set(1.25, 1.4, 1.25);
      root.add(cl);
      claws.push(cl);
    }
    const wisps = [];
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? clawMat : cloakMat);
      w.userData = { a: (i / 4) * Math.PI * 2 };
      root.add(w);
      wisps.push(w);
    }
    root.add(spectre);
    const dur = 0.48 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        spectre.scale.set(0.85 + pop * 0.35, posScalar(pop * 1.15), 0.85 + pop * 0.35);
        spectre.rotation.y = (t - 0.5) * 0.55;
        const slashT = Math.max(0, t - 0.25) / 0.75;
        for (const cl of claws) {
          cl.position.x += (slashT - 0.5) * 0.04;
          cl.position.y = 1.15 - slashT * 0.55;
          cl.scale.setScalar(posScalar(Math.sin(slashT * Math.PI) * 1.3));
        }
        for (const w of wisps) {
          const a = w.userData.a + t * 7;
          w.position.set(Math.cos(a) * 0.75, 0.5 + t * 0.75, Math.sin(a) * 0.75);
          w.scale.setScalar(posScalar(0.75 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 750) } : { handled: true };
  }
  return null;
}

export function playDreameater(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const cloudMat = ctx.flatMat(0x7e22ce, { roughness: 0.82, dynamicOpacity: true, transparent: true, opacity: 0.56, depthWrite: false });
  const jawMat = ctx.flatMat(0x5b21b6, { roughness: 0.72 });
  const fangMat = ctx.flatMat(0xfef3c7, { roughness: 0.5 });
  const spiritMat = ctx.flatMat(0xd8b4fe, { roughness: 0.65 });
  if (phase === 'windup') {
    const cloud = new THREE.Mesh(geos.icosa, spiritMat);
    cloud.position.copy(toC).add(new THREE.Vector3(0, 0.55, 0));
    ctx.add(
      cloud,
      0.22 * durScale,
      (t) => {
        cloud.scale.setScalar(posScalar(0.62 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'impact') {
    const root = new THREE.Group();
    const cloudGrp = new THREE.Group();
    cloudGrp.position.copy(toC).add(new THREE.Vector3(0, 0.42, 0));
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.icosa, cloudMat);
      c.position.set((i - 1) * 0.34, i === 1 ? 0.14 : 0, 0);
      c.scale.setScalar(0.55);
      cloudGrp.add(c);
    }
    const upperJaw = new THREE.Mesh(geos.jawPlate, jawMat);
    const lowerJaw = new THREE.Mesh(geos.jawPlate, jawMat);
    for (const x of [-0.22, 0, 0.22]) {
      const uf = new THREE.Mesh(geos.fang, fangMat);
      uf.position.set(x, -0.14, 0.15);
      uf.rotation.x = Math.PI;
      upperJaw.add(uf);
      const lf = new THREE.Mesh(geos.fang, fangMat);
      lf.position.set(x, 0.14, 0.15);
      lowerJaw.add(lf);
    }
    cloudGrp.add(upperJaw, lowerJaw);
    root.add(cloudGrp);

    const spirits = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(geos.octa, spiritMat);
      o.userData = { delay: 0.15 + i * 0.055, off: (i - (n - 1) * 0.5) * 0.2 };
      root.add(o);
      spirits.push(o);
    }
    const dur = 0.52 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        cloudMat.opacity = 0.56 * pop;
        const snap = Math.abs(Math.sin(t * Math.PI * 3));
        upperJaw.position.y = 0.18 + snap * 0.22;
        lowerJaw.position.y = -0.18 - snap * 0.22;
        cloudGrp.scale.setScalar(posScalar(pop * 1.1));
        for (const o of spirits) {
          const lt = Math.min(1, Math.max(0, (t - o.userData.delay) / 0.72));
          o.position.lerpVectors(toC, fromC, lt);
          o.position.y += Math.sin(lt * Math.PI) * 0.54 + o.userData.off * 0.35;
          o.rotation.set(lt * 7, lt * 9, 0);
          o.scale.setScalar(posScalar(0.28 * Math.sin(lt * Math.PI)));
          o.visible = t >= o.userData.delay;
        }
      },
      [cloudMat]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playConfuseray(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const cols = [0xfef08a, 0xe879f9, 0x38bdf8];
  const mats = cols.map((c) => ctx.flatMat(c, { roughness: 0.58 }));
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(geos.octa, mats[i]);
      const a = (i / 3) * Math.PI * 2;
      o.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
      o.scale.setScalar(0.24);
      root.add(o);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.rotation.z = t * 12;
        root.scale.setScalar(posScalar(Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    const wisps = [];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(geos.octa, mats[i]);
      core.scale.setScalar(0.32);
      const tail = new THREE.Mesh(geos.flameTongue, mats[(i + 1) % 3]);
      tail.position.y = 0.22;
      tail.scale.setScalar(0.65);
      const ribbon = new THREE.Mesh(geos.zigzag, mats[(i + 2) % 3]);
      ribbon.scale.setScalar(0.55);
      grp.userData = { a: (i / 3) * Math.PI * 2, ribbon };
      grp.add(core, tail, ribbon);
      root.add(grp);
      wisps.push(grp);
    }
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, Math.min(1, t * 1.25));
        const rad = 0.74 * (1 - t * 0.68);
        for (const w of wisps) {
          const a = w.userData.a + t * 12;
          w.position.set(Math.cos(a) * rad, Math.sin(a * 2) * 0.28, Math.sin(a) * rad);
          w.rotation.y = a;
          w.userData.ribbon.rotation.z = t * 10;
        }
        if (t > 0.8) root.scale.setScalar(posScalar((1 - t) / 0.2));
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playShadowball(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const darkMat = ctx.flatMat(0x312e81, { roughness: 0.82 });
  const vioMat = ctx.flatMat(0x5b21b6, { roughness: 0.72, transparent: true, opacity: 0.42, depthWrite: false });
  const ringMat = ctx.flatMat(0xa855f7, { roughness: 0.65, side: THREE.DoubleSide });
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.octa, 0x312e81, 0x9333ea, 0.2 * durScale, 4, 0.54, 0.24);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xa855f7, 0x312e81, 0.22 * durScale, 0.72);
    const root = new THREE.Group();
    const ball = new THREE.Group();
    const core = new THREE.Mesh(geos.icosa, darkMat);
    core.scale.setScalar(0.7);
    const aura = new THREE.Mesh(geos.octa, vioMat);
    aura.scale.setScalar(0.98);
    ball.add(core, aura);
    const crescents = [];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(geos.crescent, i % 2 === 0 ? ringMat : darkMat);
      c.userData = { a: (i / 4) * Math.PI * 2 };
      c.scale.setScalar(0.58);
      ball.add(c);
      crescents.push(c);
    }
    root.add(ball);
    const wisps = [];
    const wCount = animOff ? 3 : 6;
    for (let i = 0; i < wCount; i++) {
      const w = new THREE.Mesh(geos.octa, i % 2 === 0 ? ringMat : darkMat);
      w.userData = { delay: i * 0.045, off: (i % 2 === 0 ? 1 : -1) * 0.18 };
      root.add(w);
      wisps.push(w);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        ball.position.lerpVectors(fromC, toC, t);
        core.rotation.y = t * 9;
        aura.rotation.x = -t * 11;
        for (const c of crescents) {
          const a = c.userData.a + t * 12;
          c.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0);
          c.rotation.z = a;
        }
        for (const w of wisps) {
          const lt = Math.min(1, Math.max(0, (t - w.userData.delay) / 0.72));
          w.position.lerpVectors(fromC, toC, lt);
          w.position.y += Math.sin(lt * Math.PI) * 0.24;
          w.position.x += w.userData.off * Math.sin(lt * Math.PI * 2);
          w.scale.setScalar(posScalar(0.24 * Math.sin(lt * Math.PI)));
          w.visible = t >= w.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.octa, [0x312e81, 0x7e22ce, 0xa855f7], animOff ? 6 : 10, 1.25, 0.9, 0.38 * durScale, 0.3, 10);
    spawnGroundRing(ctx, toG, 0x5b21b6, 0.35, 0.72, 0.38 * durScale, 1.55);
    return { handled: true };
  }
  return null;
}

export function playMeditate(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.56 });
  const lotusMat = ctx.flatMat(0xf472b6, { roughness: 0.65 });
  const crownMat = ctx.flatMat(0x38bdf8, { roughness: 0.58, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromC);
  const ring = new THREE.Mesh(geos.ringHex, goldMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.scale.setScalar(0.85);
  const crown = new THREE.Mesh(geos.reticleRing || geos.ringHex, crownMat);
  crown.rotation.x = Math.PI * 0.5;
  crown.position.y = 0.75;
  crown.scale.setScalar(0.85);
  root.add(ring, crown);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(geos.leaf, i % 2 === 0 ? lotusMat : goldMat);
    const a = (i / 6) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72);
    p.rotation.y = -a;
    p.rotation.x = 0.65;
    p.scale.setScalar(1.05);
    root.add(p);
  }
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      root.rotation.y = t * 4.5;
      root.position.y = fromC.y + Math.sin(t * Math.PI) * 0.26;
      crown.position.y = 0.65 + t * 0.42;
      crown.rotation.z = -t * 6;
      root.scale.setScalar(posScalar(Math.sin(t * Math.PI) * 0.92));
    },
    []
  );
  return { handled: true };
}

export function playAmnesia(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const qMat = ctx.flatMat(0xc084fc, { roughness: 0.6 });
  const dotMat = ctx.flatMat(0xfef08a, { roughness: 0.6 });
  const ringMat = ctx.flatMat(0xe9d5ff, { roughness: 0.7, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromC).add(new THREE.Vector3(0, 0.68, 0));
  const q = new THREE.Mesh(geos.questionMark, qMat);
  q.scale.setScalar(1.35);
  const dot = new THREE.Mesh(geos.octa, dotMat);
  dot.position.set(0, -0.42, 0);
  dot.scale.setScalar(0.18);
  const wipeA = new THREE.Mesh(geos.ringHex, ringMat);
  wipeA.rotation.x = Math.PI * 0.5;
  const wipeB = new THREE.Mesh(geos.ringHex, ringMat);
  wipeB.rotation.x = Math.PI * 0.5;
  root.add(q, dot, wipeA, wipeB);
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      root.position.y = fromC.y + 0.68 + pop * 0.3;
      q.rotation.y = t * Math.PI * 3;
      dot.rotation.y = -t * Math.PI * 4;
      wipeA.position.y = -0.35 + t * 0.9;
      wipeB.position.y = -0.15 + t * 0.9;
      wipeA.scale.setScalar(posScalar((0.55 + t * 0.35) * pop));
      wipeB.scale.setScalar(posScalar((0.42 + t * 0.32) * pop));
      root.scale.setScalar(posScalar(pop));
    },
    []
  );
  return { handled: true };
}

export function playBarrier(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const domeMat = ctx.flatMat(0xf472b6, { roughness: 0.28, dynamicOpacity: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
  const plateMat = ctx.flatMat(0xec4899, { roughness: 0.34, dynamicOpacity: true, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide });
  const edgeMat = ctx.flatMat(0xfce7f3, { roughness: 0.45 });
  const root = new THREE.Group();
  root.position.copy(fromC);
  const dome = new THREE.Mesh(geos.shellDome, domeMat);
  dome.position.y = -0.2;
  dome.scale.set(1.25, 1.45, 1.25);
  const cage = new THREE.Mesh(geos.ringEdge, edgeMat);
  cage.rotation.x = Math.PI * 0.5;
  cage.scale.setScalar(1.38);
  root.add(dome, cage);
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.Mesh(geos.shieldPlate, plateMat);
    const a = (i / 3) * Math.PI * 2;
    pl.position.set(Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85);
    pl.rotation.x = Math.PI * 0.5;
    pl.rotation.z = a;
    root.add(pl);
  }
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      domeMat.opacity = 0.4 * pop;
      plateMat.opacity = 0.44 * pop;
      root.rotation.y = t * 2.5;
      root.scale.setScalar(posScalar(0.75 + pop * 0.42));
    },
    [domeMat, plateMat]
  );
  return { handled: true };
}

export function playReflect(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const dir = safeDir(THREE, fromC, toC);
  const panelMat = ctx.flatMat(0xf59e0b, { roughness: 0.28, dynamicOpacity: true, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide });
  const trimMat = ctx.flatMat(0xfef08a, { roughness: 0.42, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromG).addScaledVector(dir, 0.88);
  ctx.faceDir(root, dir);
  const panels = [];
  for (let i = -1; i <= 1; i++) {
    const p = new THREE.Mesh(geos.shieldPlate, panelMat);
    p.rotation.x = Math.PI * 0.5;
    p.rotation.z = i * 0.34;
    p.position.set(i * 0.68, 0.68, Math.abs(i) * -0.18);
    const trim = new THREE.Mesh(geos.ringEdge, trimMat);
    trim.rotation.x = Math.PI * 0.5;
    trim.scale.setScalar(0.7);
    p.add(trim);
    root.add(p);
    panels.push(p);
  }
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      const rise = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
      const fade = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
      panelMat.opacity = 0.44 * fade;
      for (const p of panels) {
        p.position.y = 0.68 * rise;
        p.scale.set(posScalar(1.05 * fade), posScalar(fade), posScalar(1.45 * rise * fade));
      }
    },
    [panelMat]
  );
  return { handled: true };
}

export function playLightscreen(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const dir = safeDir(THREE, fromC, toC);
  const panelMat = ctx.flatMat(0x38bdf8, { roughness: 0.28, dynamicOpacity: true, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const strutMat = ctx.flatMat(0xe0f2fe, { roughness: 0.44 });
  const root = new THREE.Group();
  root.position.copy(fromG).addScaledVector(dir, 0.92);
  ctx.faceDir(root, dir);
  const panels = [];
  for (let i = -2; i <= 2; i++) {
    const p = new THREE.Mesh(geos.shieldPlate, panelMat);
    p.rotation.x = Math.PI * 0.5;
    p.position.set(i * 0.42, 0.65 + (Math.abs(i) % 2) * 0.14, Math.abs(i) * -0.1);
    const bar = new THREE.Mesh(geos.crossBar || geos.box, strutMat);
    bar.scale.set(0.55, 0.08, 0.08);
    p.add(bar);
    root.add(p);
    panels.push(p);
  }
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      const rise = Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5);
      const fade = t > 0.78 ? Math.max(0.01, (1 - t) / 0.22) : 1;
      panelMat.opacity = 0.42 * fade;
      for (const p of panels) {
        p.scale.set(posScalar(0.85 * fade), posScalar(fade), posScalar(1.35 * rise * fade));
      }
    },
    [panelMat]
  );
  return { handled: true };
}

export function playTeleport(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.42, side: THREE.DoubleSide });
  const vioMat = ctx.flatMat(0xc084fc, { roughness: 0.42, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromG);
  const gates = [];
  const n = animOff ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const grp = new THREE.Group();
    const ring = new THREE.Mesh(geos.ringHex, i % 2 === 0 ? cyanMat : vioMat);
    ring.rotation.x = Math.PI * 0.5;
    const edge = new THREE.Mesh(geos.ringEdge, i % 2 === 0 ? vioMat : cyanMat);
    edge.rotation.x = Math.PI * 0.5;
    grp.add(ring, edge);
    grp.userData = { y0: 0.14 + i * 0.24 };
    root.add(grp);
    gates.push(grp);
  }
  const prism = new THREE.Mesh(geos.pyramid, cyanMat);
  prism.position.y = 0.85;
  root.add(prism);
  ctx.add(
    root,
    0.5 * durScale,
    (t) => {
      for (let i = 0; i < gates.length; i++) {
        gates[i].position.y = gates[i].userData.y0 + t * 1.15;
        gates[i].scale.setScalar(posScalar(1.25 - t * 1.05));
        gates[i].rotation.y = t * (i % 2 === 0 ? 10 : -10);
      }
      prism.rotation.y = t * 12;
      prism.scale.setScalar(posScalar(1.1 - t * 1.05));
    },
    []
  );
  return { handled: true };
}
