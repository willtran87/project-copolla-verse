// Fangs / bite / lick and pincers / claws / blades / chops / constrict.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  clamp01,
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  triggerPulse,
  buildJawAssembly,
  makeFlatRingMesh,
  getClawGeo,
  getDropGeo,
  getCrossGeo,
  getPalmGeo,
  getHornGeo,
} from './shared.js';

// =============================================================================
// 1. FANGS / BITE / LICK (5)
// =============================================================================

export function handleBite(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const mat = ctx.flatMat(0xf8fafc, { roughness: 0.38 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(geos.fang, mat);
      f.position.set(s * 0.22, 0.12, 0.28);
      f.rotation.x = Math.PI * 0.65;
      root.add(f);
    }
    ctx.add(root, 0.18 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t) * 0.95)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const mat = ctx.flatMat(0xf8fafc, { roughness: 0.35 });
    const jawMat = ctx.flatMat(0x991b1b, { roughness: 0.78 });
    const { root, upper, lower } = buildJawAssembly(THREE, geos, jawMat, mat, [
      [-0.22, 1.0],
      [0.22, 1.0],
    ]);
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const dur = (animOff ? 0.08 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      const open = Math.sin(t * Math.PI) * 0.45;
      upper.rotation.x = -open;
      lower.rotation.x = open;
      root.scale.setScalar(0.72);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const fangMat = ctx.flatMat(0xf8fafc, { roughness: 0.32 });
    const jawMat = ctx.flatMat(0x991b1b, { roughness: 0.8 });
    const { root, upper, lower } = buildJawAssembly(THREE, geos, jawMat, fangMat, [
      [-0.26, 1.18],
      [-0.1, 0.78],
      [0.1, 0.78],
      [0.26, 1.18],
    ]);
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const flashMat = ctx.flatMat(0xfef3c7, { roughness: 0.55, transparent: true, opacity: 0.85, dynamicOpacity: true });
    const ring = new THREE.Mesh(geos.ringHex, flashMat);
    ring.position.z = 0.2;
    root.add(ring);
    ctx.add(
      root,
      0.36 * durScale,
      (t) => {
        const snap = t < 0.35 ? 1 - t / 0.35 : 0;
        upper.position.y = 0.24 * snap + 0.08;
        lower.position.y = -0.24 * snap - 0.08;
        upper.rotation.x = -0.72 * snap;
        lower.rotation.x = 0.72 * snap;
        ring.scale.setScalar(0.45 + t * 1.1);
        flashMat.opacity = 0.85 * (1 - t);
        root.scale.setScalar(fadeOut(t, 0.74));
      },
      [flashMat]
    );
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleCrunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const darkMat = ctx.flatMat(0x334155, { roughness: 0.72 });
    const tuskMat = ctx.flatMat(0xe2e8f0, { roughness: 0.35 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(getHornGeo(geos), tuskMat);
      h.position.set(s * 0.35, -0.05, 0.2);
      h.rotation.z = -s * 0.35;
      h.scale.setScalar(1.1);
      const p = new THREE.Mesh(geos.jawPlate, darkMat);
      p.position.set(s * 0.24, 0.14, 0.1);
      p.scale.set(0.55, 1.0, 0.8);
      root.add(h, p);
    }
    ctx.add(root, 0.22 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t) * 1.05)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const jawMat = ctx.flatMat(0x334155, { roughness: 0.72 });
    const toothMat = ctx.flatMat(0xf1f5f9, { roughness: 0.3 });
    const { root, upper, lower } = buildJawAssembly(THREE, geos, jawMat, toothMat, [
      [-0.3, 1.3],
      [-0.12, 1.0],
      [0.12, 1.0],
      [0.3, 1.3],
    ]);
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      const chomp = Math.abs(Math.sin(t * Math.PI * 2)) * 0.52;
      upper.rotation.x = -chomp;
      lower.rotation.x = chomp;
      root.scale.setScalar(0.95);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const jawMat = ctx.flatMat(0x334155, { roughness: 0.76 });
    const darkToothMat = ctx.flatMat(0xf8fafc, { roughness: 0.28 });
    const molarMat = ctx.flatMat(0x64748b, { roughness: 0.55 });
    const { root, upper, lower } = buildJawAssembly(THREE, geos, jawMat, darkToothMat, [
      [-0.32, 1.38],
      [-0.18, 1.02],
      [0, 0.92],
      [0.18, 1.02],
      [0.32, 1.38],
    ]);
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    // Extra heavy side-serrations
    for (const s of [-1, 1]) {
      const tusk = new THREE.Mesh(getClawGeo(geos), molarMat);
      tusk.position.set(s * 0.36, 0.05, 0.14);
      tusk.rotation.z = s * 0.35;
      tusk.scale.set(0.85, 1.1, 0.85);
      upper.add(tusk);
    }
    const shards = [];
    const sn = animOff ? 4 : 6;
    for (let i = 0; i < sn; i++) {
      const sh = new THREE.Mesh(geos.octa, i % 2 === 0 ? darkToothMat : molarMat);
      const a = (i / sn) * Math.PI * 2;
      sh.userData = { a };
      root.add(sh);
      shards.push(sh);
    }
    const shockMat = ctx.flatMat(0x475569, { roughness: 0.75, side: THREE.DoubleSide, transparent: true, opacity: 0.8, dynamicOpacity: true });
    const ring = makeFlatRingMesh(THREE, geos, shockMat);
    ring.position.set(0, toG.y - toC.y + 0.06, 0);
    root.add(ring);

    ctx.add(
      root,
      0.44 * durScale,
      (t) => {
        // Double crunch snap!
        const snap = t < 0.28 ? 1 - t / 0.28 : t < 0.48 ? (t - 0.28) / 0.2 : t < 0.68 ? 1 - (t - 0.48) / 0.2 : 0;
        upper.position.y = 0.28 * snap + 0.08;
        lower.position.y = -0.28 * snap - 0.08;
        upper.rotation.x = -0.78 * snap;
        lower.rotation.x = 0.78 * snap;
        for (const sh of shards) {
          const r = 0.25 + t * 0.95;
          sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(t * Math.PI) * 0.42, Math.sin(sh.userData.a) * r);
          sh.rotation.set(t * 8, t * 6, 0);
          sh.scale.setScalar(Math.max(0.01, 0.2 * (1 - t * 0.7)));
        }
        ring.scale.setScalar(0.55 + t * 1.6);
        shockMat.opacity = 0.8 * (1 - t);
        root.scale.setScalar(1.22 * fadeOut(t, 0.76));
      },
      [shockMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.28, 0.28 * durScale);
    triggerPulse(ctx, -2.8, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleHyperfang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const ivoryMat = ctx.flatMat(0xfef3c7, { roughness: 0.3, emissive: 0xfde047, emissiveIntensity: 0.12 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const s of [-0.15, 0.15]) {
      const ch = new THREE.Mesh(geos.box, ivoryMat);
      ch.position.set(s, 0.16, 0.32);
      ch.scale.set(0.16, 0.44, 0.12);
      root.add(ch);
    }
    ctx.add(root, 0.2 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t) * 1.15)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const ivoryMat = ctx.flatMat(0xfef3c7, { roughness: 0.3, emissive: 0xfacc15, emissiveIntensity: 0.12 });
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    for (const s of [-0.16, 0.16]) {
      const incisor = new THREE.Mesh(geos.box, ivoryMat);
      incisor.position.set(s, 0, 0.18);
      incisor.scale.set(0.18, 0.56, 0.14);
      root.add(incisor);
    }
    const wake = new THREE.Mesh(geos.chevron, goldMat);
    wake.rotation.x = Math.PI * 0.5;
    wake.position.z = -0.22;
    wake.scale.setScalar(1.3);
    root.add(wake);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      wake.scale.setScalar(1.1 + Math.sin(t * Math.PI) * 0.4);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ivoryMat = ctx.flatMat(0xfef9c3, { roughness: 0.28, emissive: 0xfde047, emissiveIntensity: 0.12 });
    const gumMat = ctx.flatMat(0xb91c1c, { roughness: 0.72 });
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const upper = new THREE.Group();
    const lower = new THREE.Group();
    for (const s of [-0.16, 0.16]) {
      const topTooth = new THREE.Mesh(geos.box, ivoryMat);
      topTooth.position.set(s, -0.18, 0.22);
      topTooth.scale.set(0.2, 0.52, 0.14);
      const topTip = new THREE.Mesh(geos.fang, ivoryMat);
      topTip.position.set(s, -0.44, 0.22);
      topTip.rotation.x = Math.PI;
      topTip.scale.set(1.1, 0.65, 0.8);
      upper.add(topTooth, topTip);

      const botTooth = new THREE.Mesh(geos.box, ivoryMat);
      botTooth.position.set(s, 0.14, 0.22);
      botTooth.scale.set(0.18, 0.36, 0.12);
      lower.add(botTooth);
    }
    const bar = new THREE.Mesh(geos.jawPlate, gumMat);
    bar.position.set(0, 0.12, 0.2);
    upper.add(bar);

    const burst = new THREE.Mesh(geos.star12, goldMat);
    burst.position.z = 0.28;
    const slashL = new THREE.Mesh(geos.crescent, goldMat);
    slashL.position.set(-0.22, 0, 0.24);
    slashL.rotation.z = Math.PI * 0.5;
    const slashR = new THREE.Mesh(geos.crescent, goldMat);
    slashR.position.set(0.22, 0, 0.24);
    slashR.rotation.z = -Math.PI * 0.5;
    root.add(upper, lower, burst, slashL, slashR);

    ctx.add(root, 0.4 * durScale, (t) => {
      const slam = t < 0.3 ? 1 - t / 0.3 : 0;
      upper.position.y = 0.48 * slam + 0.18;
      lower.position.y = -0.36 * slam - 0.16;
      const post = clamp01((t - 0.22) / 0.78);
      burst.rotation.z = post * 3.5;
      burst.scale.setScalar(Math.max(0.01, Math.sin(post * Math.PI) * 1.4));
      slashL.scale.setScalar(Math.max(0.01, (0.6 + post * 0.7) * fadeOut(t, 0.72)));
      slashR.scale.setScalar(Math.max(0.01, (0.6 + post * 0.7) * fadeOut(t, 0.72)));
      root.scale.setScalar(1.18 * fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.26, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSuperfang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.28, metalness: 0.55 });
    const crimMat = ctx.flatMat(0xef4444, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(getClawGeo(geos), s > 0 ? silverMat : crimMat);
      blade.rotation.z = s * 0.78;
      blade.scale.set(0.65, 1.5, 0.4);
      root.add(blade);
    }
    ctx.add(root, 0.2 * durScale, (t) => {
      root.rotation.z = t * 2.5;
      root.scale.setScalar(Math.max(0.01, popEnv(t) * 1.1));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.28, metalness: 0.6 });
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const l = new THREE.Mesh(geos.crescent, silverMat);
    const r = new THREE.Mesh(geos.crescent, crimMat);
    l.scale.set(0.95, 0.95, 0.7);
    r.rotation.y = Math.PI;
    r.scale.set(0.95, 0.95, 0.7);
    root.add(l, r);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      const scissor = Math.sin(t * Math.PI * 2) * 0.45;
      l.rotation.z = scissor;
      r.rotation.z = -scissor;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.26, metalness: 0.65 });
    const crimMat = ctx.flatMat(0xef4444, { roughness: 0.48, emissive: 0xdc2626, emissiveIntensity: 0.12 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const leftScythe = new THREE.Group();
    const rightScythe = new THREE.Group();
    const bladeL = new THREE.Mesh(geos.crescent, silverMat);
    bladeL.scale.set(1.25, 1.35, 0.55);
    const tipL = new THREE.Mesh(geos.fang, crimMat);
    tipL.position.set(0.15, 0.58, 0);
    tipL.rotation.z = -0.8;
    leftScythe.add(bladeL, tipL);

    const bladeR = new THREE.Mesh(geos.crescent, silverMat);
    bladeR.rotation.y = Math.PI;
    bladeR.scale.set(1.25, 1.35, 0.55);
    const tipR = new THREE.Mesh(geos.fang, crimMat);
    tipR.position.set(-0.15, -0.58, 0);
    tipR.rotation.z = Math.PI - 0.8;
    rightScythe.add(bladeR, tipR);

    // Halving X-flash bar
    const barA = new THREE.Mesh(getCrossGeo(geos), crimMat);
    barA.rotation.z = Math.PI * 0.25;
    barA.scale.set(0.14, 1.65, 0.14);
    const barB = new THREE.Mesh(getCrossGeo(geos), silverMat);
    barB.rotation.z = -Math.PI * 0.25;
    barB.scale.set(0.14, 1.65, 0.14);

    const ringMat = ctx.flatMat(0xfca5a5, { roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.85, dynamicOpacity: true });
    const ring = new THREE.Mesh(geos.ringHex, ringMat);
    root.add(leftScythe, rightScythe, barA, barB, ring);

    ctx.add(
      root,
      0.4 * durScale,
      (t) => {
        const snip = Math.min(1, t / 0.36);
        leftScythe.position.x = -0.52 + snip * 0.62;
        rightScythe.position.x = 0.52 - snip * 0.62;
        leftScythe.rotation.z = 0.5 - snip * 0.85;
        rightScythe.rotation.z = -0.5 + snip * 0.85;
        const xPop = Math.sin(clamp01((t - 0.18) / 0.65) * Math.PI);
        barA.scale.set(0.14, Math.max(0.01, 1.8 * xPop), 0.14);
        barB.scale.set(0.14, Math.max(0.01, 1.8 * xPop), 0.14);
        ring.scale.setScalar(0.4 + t * 1.45);
        ringMat.opacity = 0.85 * (1 - t);
        root.scale.setScalar(fadeOut(t, 0.76));
      },
      [ringMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.25, 0.25 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleLick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const coil = new THREE.Mesh(geos.torusCoil, pinkMat);
    coil.scale.setScalar(0.45);
    root.add(coil);
    ctx.add(root, 0.16 * durScale, (t) => {
      coil.rotation.z = t * 5;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.58 });
    const tipMat = ctx.flatMat(0xfb7185, { roughness: 0.52 });
    const root = new THREE.Group();
    const segs = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(geos.icosa, i === 5 ? tipMat : pinkMat);
      m.scale.setScalar(0.24 - i * 0.018);
      root.add(m);
      segs.push(m);
    }
    const dur = (animOff ? 0.08 : 0.17) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (let i = 0; i < segs.length; i++) {
        const u = clamp01(t * 1.15 - i * 0.08);
        tmp.lerpVectors(fromC, toC, u);
        tmp.y += Math.sin(u * Math.PI * 2 + i * 0.5) * 0.16;
        segs[i].position.copy(tmp);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.56 });
    const tipMat = ctx.flatMat(0xf9a8d4, { roughness: 0.5 });
    const zapMat = ctx.flatMat(0xfacc15, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const segs = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(geos.icosa, i === 5 ? tipMat : pinkMat);
      s.scale.set(0.28, 0.16, 0.28);
      root.add(s);
      segs.push(s);
    }
    const zaps = [];
    for (let i = 0; i < (animOff ? 2 : 4); i++) {
      const z = new THREE.Mesh(i % 2 === 0 ? geos.zigzag : geos.bolt, zapMat);
      z.userData = { a: (i / (animOff ? 2 : 4)) * Math.PI * 2 };
      z.scale.setScalar(0.45);
      root.add(z);
      zaps.push(z);
    }
    ctx.add(root, 0.38 * durScale, (t) => {
      for (let i = 0; i < segs.length; i++) {
        const f = i / 5;
        const curl = Math.sin(t * Math.PI) * 1.15;
        segs[i].position.set(Math.sin(f * 1.6 + t * 5) * 0.12, f * curl * 0.65 - 0.18, (f - 0.6) * 0.55);
      }
      for (const z of zaps) {
        const a = z.userData.a + t * 9;
        z.position.set(Math.cos(a) * 0.52, Math.sin(t * 14 + a) * 0.25, Math.sin(a) * 0.52);
        z.rotation.z = t * 12;
        z.scale.setScalar(Math.max(0.01, popEnv(t) * 0.48));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    return { handled: true };
  }
  return null;
}

// =============================================================================
// 2. PINCERS / CLAWS / BLADES / CHOPS / CONSTRICT (14)
// =============================================================================

export function handleVicegrip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const steelMat = ctx.flatMat(0xcbd5e1, { roughness: 0.34, metalness: 0.6 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const jaw = new THREE.Mesh(geos.jawPlate, steelMat);
      jaw.position.set(s * 0.38, 0, 0.2);
      jaw.rotation.z = Math.PI * 0.5;
      jaw.scale.set(0.7, 0.8, 0.7);
      root.add(jaw);
    }
    ctx.add(root, 0.18 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const steelMat = ctx.flatMat(0x94a3b8, { roughness: 0.34, metalness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const l = new THREE.Mesh(geos.crescent, steelMat);
    const r = new THREE.Mesh(geos.crescent, steelMat);
    l.rotation.x = Math.PI * 0.5;
    r.rotation.x = Math.PI * 0.5;
    r.rotation.z = Math.PI;
    root.add(l, r);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      l.position.x = -0.25 * (1 - t * 0.4);
      r.position.x = 0.25 * (1 - t * 0.4);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const steelMat = ctx.flatMat(0xd1d5db, { roughness: 0.32, metalness: 0.65 });
    const gearMat = ctx.flatMat(0x475569, { roughness: 0.5, metalness: 0.5 });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const leftJaw = new THREE.Group();
    const rightJaw = new THREE.Group();
    const armL = new THREE.Mesh(geos.jawPlate, steelMat);
    armL.rotation.z = Math.PI * 0.5;
    const armR = new THREE.Mesh(geos.jawPlate, steelMat);
    armR.rotation.z = Math.PI * 0.5;
    leftJaw.add(armL);
    rightJaw.add(armR);
    for (const y of [-0.22, 0, 0.22]) {
      const tL = new THREE.Mesh(getClawGeo(geos), gearMat);
      tL.position.set(0.14, y, 0.12);
      tL.rotation.z = -Math.PI * 0.5;
      tL.scale.setScalar(0.55);
      leftJaw.add(tL);

      const tR = new THREE.Mesh(getClawGeo(geos), gearMat);
      tR.position.set(-0.14, y, 0.12);
      tR.rotation.z = Math.PI * 0.5;
      tR.scale.setScalar(0.55);
      rightJaw.add(tR);
    }
    const gear = new THREE.Mesh(geos.ringHex, gearMat);
    gear.position.z = -0.15;
    const sparks = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const sp = new THREE.Mesh(geos.octa, sparkMat);
      sp.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(sp);
      sparks.push(sp);
    }
    root.add(leftJaw, rightJaw, gear);
    ctx.add(root, 0.4 * durScale, (t) => {
      const close = Math.min(1, t / 0.34);
      const gap = (1 - close) * 0.65;
      leftJaw.position.x = -0.28 - gap;
      rightJaw.position.x = 0.28 + gap;
      gear.rotation.z = t * 5;
      gear.scale.setScalar(0.6 + t * 0.7);
      for (const sp of sparks) {
        const post = clamp01((t - 0.3) / 0.7);
        const r = 0.2 + post * 0.85;
        sp.visible = t >= 0.28;
        sp.position.set(Math.cos(sp.userData.a) * r, Math.sin(sp.userData.a) * r, 0.15);
        sp.scale.setScalar(Math.max(0.01, 0.18 * (1 - post * 0.8)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.07 : 0.22, 0.25 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleClamp(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const shellMat = ctx.flatMat(0x2563eb, { roughness: 0.45, transparent: true, opacity: 0.4, depthWrite: false });
    const pearlMat = ctx.flatMat(0xbae6fd, { roughness: 0.35 });
    const root = new THREE.Group();
    const top = new THREE.Mesh(geos.shellDome, shellMat);
    const bot = new THREE.Mesh(geos.shellDome, shellMat);
    bot.rotation.x = Math.PI;
    const pearl = new THREE.Mesh(geos.icosa, pearlMat);
    pearl.scale.setScalar(0.35);
    root.add(top, bot, pearl);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.rotation.y = t * 8;
      root.scale.setScalar(0.65);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const shellMat = ctx.flatMat(0x1d4ed8, { roughness: 0.45, side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthWrite: false });
    const rimMat = ctx.flatMat(0x38bdf8, { roughness: 0.4 });
    const dropMat = ctx.flatMat(0xbae6fd, { roughness: 0.38 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const upperShell = new THREE.Mesh(geos.shellDome, shellMat);
    upperShell.scale.set(1.1, 0.85, 1.1);
    const lowerShell = new THREE.Mesh(geos.shellDome, shellMat);
    lowerShell.rotation.x = Math.PI;
    lowerShell.scale.set(1.1, 0.85, 1.1);
    const ring = new THREE.Mesh(geos.ringHex, rimMat);
    ring.rotation.x = Math.PI * 0.5;

    const drops = [];
    const dn = animOff ? 4 : 7;
    for (let i = 0; i < dn; i++) {
      const d = new THREE.Mesh(getDropGeo(geos), dropMat);
      d.userData = { a: (i / dn) * Math.PI * 2 };
      root.add(d);
      drops.push(d);
    }
    root.add(upperShell, lowerShell, ring);
    ctx.add(root, 0.44 * durScale, (t) => {
      const open = t < 0.34 ? 1 - t / 0.34 : 0;
      upperShell.rotation.x = -0.68 * open;
      lowerShell.rotation.x = Math.PI + 0.68 * open;
      upperShell.position.y = 0.25 * open;
      lowerShell.position.y = -0.25 * open;
      ring.scale.setScalar(0.5 + t * 1.35);
      for (const d of drops) {
        const post = clamp01((t - 0.3) / 0.7);
        const r = 0.3 + post * 1.05;
        d.visible = t >= 0.28;
        d.position.set(Math.cos(d.userData.a) * r, Math.sin(post * Math.PI) * 0.55 - 0.1, Math.sin(d.userData.a) * r);
        d.scale.setScalar(Math.max(0.01, 0.28 * (1 - post * 0.7)));
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.07 : 0.22, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleGuillotine(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dir = safeDir(fromC, toC, new THREE.Vector3());
    const ironMat = ctx.flatMat(0x334155, { roughness: 0.55, metalness: 0.5 });
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    const blade = new THREE.Mesh(getClawGeo(geos), ironMat);
    blade.scale.set(1.2, 1.6, 0.4);
    const glint = new THREE.Mesh(geos.star, crimMat);
    glint.position.y = 0.6;
    root.add(blade, glint);
    ctx.add(root, 0.22 * durScale, (t) => {
      blade.position.y = t * 0.55;
      glint.rotation.z = t * 6;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const steelMat = ctx.flatMat(0xe2e8f0, { roughness: 0.25, metalness: 0.75 });
    const root = new THREE.Group();
    const blade = new THREE.Mesh(geos.crescent, steelMat);
    blade.scale.set(1.3, 1.3, 0.7);
    root.add(blade);
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.1;
      blade.rotation.z = -t * 5;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ironMat = ctx.flatMat(0x334155, { roughness: 0.55, metalness: 0.55 });
    const bladeMat = ctx.flatMat(0xf1f5f9, { roughness: 0.22, metalness: 0.8 });
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.55, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toG);

    // Twin iron frame pillars + crossbar
    for (const sx of [-0.62, 0.62]) {
      const post = new THREE.Mesh(geos.cyl, ironMat);
      post.position.set(sx, 1.05, 0);
      post.scale.set(1.2, 2.1, 1.2);
      root.add(post);
    }
    const topBar = new THREE.Mesh(geos.box, ironMat);
    topBar.position.set(0, 2.12, 0);
    topBar.scale.set(1.48, 0.16, 0.18);
    root.add(topBar);

    const bladeGroup = new THREE.Group();
    const bladeBody = new THREE.Mesh(geos.box, bladeMat);
    bladeBody.scale.set(1.06, 0.62, 0.1);
    const edge = new THREE.Mesh(getClawGeo(geos), bladeMat);
    edge.position.set(0, -0.31, 0);
    edge.rotation.x = Math.PI;
    edge.rotation.z = 0.22;
    edge.scale.set(1.85, 0.85, 0.3);
    bladeGroup.add(bladeBody, edge);
    root.add(bladeGroup);

    const slashRing = makeFlatRingMesh(THREE, geos, crimMat);
    slashRing.position.y = 0.08;
    root.add(slashRing);

    ctx.add(root, 0.46 * durScale, (t) => {
      const drop = Math.min(1, t / 0.26);
      bladeGroup.position.y = 1.95 - drop * 1.48;
      const post = clamp01((t - 0.22) / 0.78);
      slashRing.scale.setScalar(0.35 + post * 1.85);
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.1 : 0.36, 0.32 * durScale);
    triggerPulse(ctx, -4.4, 0.32 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleCrabhammer(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.46 });
    const root = new THREE.Group();
    root.position.copy(fromC).add(new THREE.Vector3(0, 0.65, 0));
    const claw = new THREE.Mesh(geos.icosa, redMat);
    claw.scale.set(0.7, 0.5, 0.8);
    root.add(claw);
    ctx.add(root, 0.2 * durScale, (t) => {
      root.position.y = fromC.y + 0.45 + t * 0.65;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.45 });
    const pinMat = ctx.flatMat(0xfef3c7, { roughness: 0.4 });
    const root = new THREE.Group();
    const body = new THREE.Mesh(geos.icosa, redMat);
    body.scale.set(0.65, 0.5, 0.75);
    const tip = new THREE.Mesh(geos.coneUnit, pinMat);
    tip.position.z = 0.32;
    tip.rotation.x = Math.PI * 0.45;
    root.add(body, tip);
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.15;
      root.rotation.x = t * 3;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const shellMat = ctx.flatMat(0xdc2626, { roughness: 0.45 });
    const pinMat = ctx.flatMat(0xfef3c7, { roughness: 0.4 });
    const waterMat = ctx.flatMat(0x0ea5e9, { roughness: 0.36 });
    const foamMat = ctx.flatMat(0xbae6fd, { roughness: 0.55, side: THREE.DoubleSide });

    const root = new THREE.Group();
    root.position.copy(toG);
    const claw = new THREE.Group();
    const body = new THREE.Mesh(geos.icosa, shellMat);
    body.scale.set(0.82, 0.58, 0.92);
    const tipA = new THREE.Mesh(geos.coneUnit, pinMat);
    tipA.position.set(-0.2, 0.16, 0.38);
    tipA.rotation.x = Math.PI * 0.42;
    tipA.scale.set(0.78, 0.74, 0.78);
    const tipB = new THREE.Mesh(geos.coneUnit, pinMat);
    tipB.position.set(0.2, 0.16, 0.38);
    tipB.rotation.x = Math.PI * 0.42;
    tipB.scale.set(0.68, 0.64, 0.68);
    claw.add(body, tipA, tipB);
    root.add(claw);

    const ring = makeFlatRingMesh(THREE, geos, foamMat);
    ring.position.y = 0.06;
    root.add(ring);

    const splashes = [];
    const sn = animOff ? 4 : 7;
    for (let i = 0; i < sn; i++) {
      const sp = new THREE.Mesh(getDropGeo(geos), i % 2 === 0 ? waterMat : foamMat);
      const a = (i / sn) * Math.PI * 2;
      sp.userData = { dx: Math.cos(a) * 1.25, dz: Math.sin(a) * 1.25 };
      sp.scale.setScalar(0.28);
      root.add(sp);
      splashes.push(sp);
    }
    ctx.add(root, 0.48 * durScale, (t) => {
      const drop = Math.min(1, t / 0.28);
      claw.position.y = (1 - drop) * 1.9 + 0.32;
      claw.rotation.x = (1 - drop) * -0.95 + 0.15;
      const post = clamp01((t - 0.24) / 0.76);
      ring.scale.setScalar(0.35 + post * 1.75);
      for (const sp of splashes) {
        sp.visible = t >= 0.24;
        sp.position.set(sp.userData.dx * post, Math.sin(post * Math.PI) * 0.75, sp.userData.dz * post);
        sp.rotation.y = post * 6;
      }
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.28, 0.3 * durScale);
    triggerPulse(ctx, -3.5, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleScratch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const mat = ctx.flatMat(0xf8fafc, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    for (let i = -1; i <= 1; i++) {
      const cl = new THREE.Mesh(getClawGeo(geos), mat);
      cl.position.set(i * 0.16, 0, 0.1);
      cl.rotation.x = Math.PI * 0.48;
      cl.scale.setScalar(0.7);
      root.add(cl);
    }
    const dur = (animOff ? 0.07 : 0.16) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const mainMat = ctx.flatMat(0xf8fafc, { roughness: 0.42 });
    const subMat = ctx.flatMat(0xcbd5e1, { roughness: 0.52 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const blades = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const arc = new THREE.Mesh(geos.crescent, i === 1 ? mainMat : subMat);
      arc.rotation.z = 0.65;
      const tip = new THREE.Mesh(getClawGeo(geos), mainMat);
      tip.position.set(0.32, -0.45, 0.06);
      tip.rotation.z = -2.2;
      tip.scale.setScalar(0.65);
      g.add(arc, tip);
      g.position.set((i - 1) * 0.2, (i - 1) * -0.1, 0.16);
      g.userData = { delay: i * 0.05 };
      root.add(g);
      blades.push(g);
    }
    ctx.add(root, 0.34 * durScale, (t) => {
      for (const b of blades) {
        const lt = segProg(t, b.userData.delay, 0.68);
        b.visible = t >= b.userData.delay;
        b.scale.setScalar(Math.max(0.01, (0.55 + lt * 0.68) * fadeOut(lt, 0.68)));
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.15, 0.2 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleSlash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const crimMat = ctx.flatMat(0xef4444, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const blade = new THREE.Mesh(geos.swordBlade, crimMat);
    blade.rotation.z = 0.85;
    blade.scale.set(1.2, 1.35, 1.2);
    root.add(blade);
    ctx.add(root, 0.18 * durScale, (t) => {
      blade.rotation.z = 0.9 - t * 0.4;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const whiteMat = ctx.flatMat(0xf8fafc, { roughness: 0.32 });
    const crimMat = ctx.flatMat(0xef4444, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const arc = new THREE.Mesh(geos.crescent, whiteMat);
    arc.rotation.z = -0.7;
    const edge = new THREE.Mesh(geos.crescent, crimMat);
    edge.rotation.z = -0.7;
    edge.position.z = -0.05;
    edge.scale.setScalar(1.18);
    root.add(arc, edge);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const whiteMat = ctx.flatMat(0xf8fafc, { roughness: 0.32 });
    const crimMat = ctx.flatMat(0xef4444, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const cleave = new THREE.Mesh(geos.crescent, whiteMat);
    cleave.rotation.z = 0.72;
    cleave.scale.setScalar(1.42);
    const trail = new THREE.Mesh(geos.crescent, crimMat);
    trail.rotation.z = 0.72;
    trail.position.z = -0.06;
    trail.scale.setScalar(1.62);
    const cutLine = new THREE.Mesh(geos.swordBlade, crimMat);
    cutLine.rotation.z = -0.82;
    cutLine.scale.set(0.55, 2.2, 0.55);

    const sparks = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const sp = new THREE.Mesh(geos.octa, i % 2 === 0 ? crimMat : whiteMat);
      sp.userData = { t0: (i - 2) * 0.25 };
      root.add(sp);
      sparks.push(sp);
    }
    root.add(cleave, trail, cutLine);
    ctx.add(root, 0.36 * durScale, (t) => {
      const s = 0.75 + t * 0.65;
      cleave.scale.setScalar(Math.max(0.01, s * 1.38 * fadeOut(t, 0.72)));
      trail.scale.setScalar(Math.max(0.01, s * 1.56 * fadeOut(t, 0.72)));
      cutLine.scale.set(0.55, Math.max(0.01, 2.2 * popEnv(t)), 0.55);
      for (const sp of sparks) {
        const d = sp.userData.t0;
        sp.position.set(d * (0.4 + t * 1.2), -d * (0.4 + t * 1.2), 0.15);
        sp.scale.setScalar(Math.max(0.01, 0.2 * (1 - t * 0.75)));
      }
    });
    triggerShake(ctx, animOff ? 0.06 : 0.22, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleCut(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const mat = ctx.flatMat(0x99f6e4, { roughness: 0.35 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const sw = new THREE.Mesh(geos.swordBlade, mat);
      sw.rotation.x = Math.PI * 0.5;
      sw.rotation.z = s * 0.45;
      root.add(sw);
    }
    const dur = (animOff ? 0.07 : 0.17) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const steelMat = ctx.flatMat(0xe2e8f0, { roughness: 0.26, metalness: 0.68 });
    const mintMat = ctx.flatMat(0x2dd4bf, { roughness: 0.45 });
    const edgeLineMat = ctx.lineMat(0xf8fafc, 0.9);
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const bladeH = new THREE.Mesh(geos.crescent, steelMat);
    bladeH.rotation.x = Math.PI * 0.46;
    bladeH.rotation.z = 0.08;
    bladeH.scale.setScalar(1.22);

    const bladeV = new THREE.Mesh(geos.crescent, mintMat);
    bladeV.rotation.y = Math.PI * 0.46;
    bladeV.rotation.z = -0.15;
    bladeV.scale.setScalar(1.18);

    const wireRing = new THREE.LineSegments(geos.ringEdge, edgeLineMat);
    wireRing.scale.setScalar(1.1);
    root.add(bladeH, bladeV, wireRing);

    ctx.add(
      root,
      0.34 * durScale,
      (t) => {
        const lt1 = segProg(t, 0, 0.72);
        const lt2 = segProg(t, 0.12, 0.72);
        bladeH.scale.setScalar(Math.max(0.01, (0.65 + lt1 * 0.68) * fadeOut(lt1, 0.72)));
        bladeV.visible = t >= 0.12;
        bladeV.scale.setScalar(Math.max(0.01, (0.65 + lt2 * 0.68) * fadeOut(lt2, 0.72)));
        wireRing.rotation.z = t * 4;
        wireRing.scale.setScalar(0.5 + t * 1.15);
      },
      [edgeLineMat]
    );
    triggerShake(ctx, animOff ? 0.05 : 0.17, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleFuryswipes(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const pinkMat = ctx.flatMat(0xfda4af, { roughness: 0.48 });
    const root = new THREE.Group();
    const dur = (animOff ? 0.09 : 0.23) * durScale;
    const ch = new THREE.Mesh(geos.chevron, pinkMat);
    ch.rotation.x = Math.PI * 0.5;
    root.add(ch);
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.x += Math.sin(t * Math.PI * 4) * 0.32;
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const clawMat = ctx.flatMat(0xf8fafc, { roughness: 0.38 });
    const frenzyMat = ctx.flatMat(0xfb7185, { roughness: 0.52 });
    const sparkMat = ctx.flatMat(0xfbbf24, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const swipes = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const cr = new THREE.Mesh(geos.crescent, i % 2 === 0 ? clawMat : frenzyMat);
      const cl = new THREE.Mesh(getClawGeo(geos), clawMat);
      cl.position.set(0.28, -0.35, 0.05);
      cl.rotation.z = -2.1;
      cl.scale.setScalar(0.55);
      const sp = new THREE.Mesh(geos.star, sparkMat);
      sp.position.z = 0.1;
      sp.scale.setScalar(0.45);
      grp.add(cr, cl, sp);
      grp.rotation.z = (i % 2 === 0 ? 0.72 : -0.72) + (i - 2) * 0.16;
      grp.position.set((i - 2) * 0.14, (i % 2 === 0 ? 0.16 : -0.16), 0.16);
      grp.userData = { delay: i * 0.1 };
      root.add(grp);
      swipes.push(grp);
    }
    ctx.add(root, 0.46 * durScale, (t) => {
      for (const s of swipes) {
        const lt = segProg(t, s.userData.delay, 0.42);
        s.visible = t >= s.userData.delay && lt < 0.98;
        s.scale.setScalar(Math.max(0.01, (0.5 + lt * 0.75) * fadeOut(lt, 0.65)));
      }
    });
    triggerShake(ctx, animOff ? 0.06 : 0.19, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleKaratechop(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const chopMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85).add(new THREE.Vector3(0, 0.4, 0));
    const hand = new THREE.Mesh(getPalmGeo(geos), chopMat);
    hand.scale.set(0.24, 0.75, 0.45);
    root.add(hand);
    ctx.add(root, 0.18 * durScale, (t) => {
      hand.position.y = t * 0.35;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const chopMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const edgeMat = ctx.flatMat(0xfef08a, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const blade = new THREE.Mesh(getPalmGeo(geos), chopMat);
    blade.scale.set(0.2, 0.72, 0.52);
    const edge = new THREE.Mesh(geos.crescent, edgeMat);
    edge.rotation.y = Math.PI * 0.5;
    root.add(blade, edge);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => root.position.lerpVectors(fromC, toC, t));
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const chopMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
    const goldMat = ctx.flatMat(0xfef08a, { roughness: 0.52, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const hand = new THREE.Mesh(getPalmGeo(geos), chopMat);
    hand.scale.set(0.22, 0.84, 0.54);
    const splitPlane = new THREE.Mesh(geos.shieldPlate, goldMat);
    splitPlane.rotation.z = Math.PI * 0.5;
    splitPlane.scale.set(1.3, 0.7, 1.3);
    const chevrons = [];
    for (const s of [-1, 1]) {
      const ch = new THREE.Mesh(geos.chevron, goldMat);
      ch.userData = { s };
      ch.rotation.z = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(ch);
      chevrons.push(ch);
    }
    root.add(hand, splitPlane);
    ctx.add(root, 0.36 * durScale, (t) => {
      const chop = Math.min(1, t / 0.32);
      hand.position.y = (1 - chop) * 0.92;
      hand.rotation.x = -0.65 + chop * 1.15;
      splitPlane.scale.setScalar(Math.max(0.01, (0.4 + t * 1.1) * fadeOut(t, 0.72)));
      for (const ch of chevrons) {
        ch.position.x = ch.userData.s * (0.25 + t * 0.82);
        ch.scale.setScalar(Math.max(0.01, 0.75 * (1 - t * 0.65)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleDoubleslap(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const pinkMat = ctx.flatMat(0xfda4af, { roughness: 0.62 });
    const root = new THREE.Group();
    const palm = new THREE.Mesh(getPalmGeo(geos), pinkMat);
    palm.scale.set(0.55, 0.55, 0.22);
    root.add(palm);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.x += Math.sin(t * Math.PI * 2) * 0.32;
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const palmMat = ctx.flatMat(0xfecdd3, { roughness: 0.65 });
    const starMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const palm = new THREE.Mesh(getPalmGeo(geos), palmMat);
    palm.scale.set(0.56, 0.52, 0.2);
    const starL = new THREE.Mesh(geos.star, starMat);
    starL.position.set(-0.36, 0.12, 0.15);
    const starR = new THREE.Mesh(geos.star, starMat);
    starR.position.set(0.36, -0.08, 0.15);
    root.add(palm, starL, starR);

    ctx.add(root, 0.42 * durScale, (t) => {
      palm.position.x = Math.sin(t * Math.PI * 3.5) * 0.48;
      palm.rotation.y = Math.cos(t * Math.PI * 3.5) * 0.65;
      starL.scale.setScalar(Math.max(0.01, Math.abs(Math.sin(t * Math.PI * 3)) * 0.85));
      starR.scale.setScalar(Math.max(0.01, Math.abs(Math.cos(t * Math.PI * 3)) * 0.85));
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.15, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

export function handlePound(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const tanMat = ctx.flatMat(0xfde68a, { roughness: 0.7 });
    const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const head = new THREE.Mesh(geos.fistSlab, tanMat);
    head.scale.set(0.85, 0.75, 0.85);
    const collar = new THREE.Mesh(geos.drillRib, bronzeMat);
    collar.position.y = -0.25;
    collar.rotation.x = Math.PI * 0.5;
    root.add(head, collar);
    ctx.add(root, 0.16 * durScale, (t) => {
      root.rotation.x = -0.5 + t * 0.4;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const tanMat = ctx.flatMat(0xfde68a, { roughness: 0.7 });
    const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.65 });
    const root = new THREE.Group();
    const head = new THREE.Mesh(geos.fistSlab, tanMat);
    head.scale.set(0.9, 0.78, 0.9);
    const shaft = new THREE.Mesh(geos.cyl, bronzeMat);
    shaft.position.y = -0.38;
    shaft.scale.set(1.1, 0.7, 1.1);
    const collar = new THREE.Mesh(geos.drillRib, bronzeMat);
    collar.position.y = -0.18;
    collar.rotation.x = Math.PI * 0.5;
    root.add(head, shaft, collar);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 0.48;
      root.rotation.x = t * 5.2;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const malletMat = ctx.flatMat(0xfef3c7, { roughness: 0.7 });
    const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.62 });
    const ringMat = ctx.flatMat(0xfbbf24, { roughness: 0.65, side: THREE.DoubleSide, transparent: true, opacity: 0.8, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const mallet = new THREE.Group();
    const head = new THREE.Mesh(geos.fistSlab, malletMat);
    head.scale.set(1.25, 0.96, 1.25);
    const shaft = new THREE.Mesh(geos.cyl, bronzeMat);
    shaft.position.y = -0.45;
    shaft.scale.set(1.2, 0.75, 1.2);
    const collar = new THREE.Mesh(geos.drillRib, bronzeMat);
    collar.position.y = -0.22;
    collar.rotation.x = Math.PI * 0.5;
    mallet.add(head, shaft, collar);

    const ring = new THREE.Mesh(geos.ringHex, ringMat);
    const chips = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const ch = new THREE.Mesh(geos.octa, i % 2 === 0 ? bronzeMat : malletMat);
      ch.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(ch);
      chips.push(ch);
    }
    root.add(mallet, ring);
    ctx.add(
      root,
      0.34 * durScale,
      (t) => {
        const thump = Math.min(1, t / 0.34);
        mallet.position.y = (1 - thump) * 0.82;
        const squash = t > 0.3 && t < 0.65 ? 1 + Math.sin(((t - 0.3) / 0.35) * Math.PI) * 0.25 : 1;
        head.scale.set(1.25 * squash, 0.96 / squash, 1.25 * squash);
        ring.scale.setScalar(0.45 + t * 1.3);
        ringMat.opacity = 0.8 * (1 - t);
        for (const ch of chips) {
          const r = 0.22 + t * 0.8;
          ch.position.set(Math.cos(ch.userData.a) * r, Math.sin(t * Math.PI) * 0.35, Math.sin(ch.userData.a) * r);
          ch.scale.setScalar(Math.max(0.01, 0.2 * (1 - t * 0.7)));
        }
        root.scale.setScalar(fadeOut(t, 0.74));
      },
      [ringMat]
    );
    triggerShake(ctx, animOff ? 0.05 : 0.17, 0.2 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleWrap(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const tanMat = ctx.flatMat(0xf5deb3, { roughness: 0.8 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const coil = new THREE.Mesh(geos.torusCoil, tanMat);
    coil.scale.setScalar(0.48);
    root.add(coil);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      coil.rotation.z = t * 10;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ribbonMat = ctx.flatMat(0xf5deb3, { roughness: 0.8 });
    const bandMat = ctx.flatMat(0xd97706, { roughness: 0.76 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const coils = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? ribbonMat : bandMat);
      c.rotation.x = Math.PI * 0.5 + (i - 1) * 0.12;
      c.position.y = 0.25 + i * 0.34;
      c.scale.setScalar(1.05 - i * 0.08);
      root.add(c);
      coils.push(c);
    }
    ctx.add(root, 0.46 * durScale, (t) => {
      const squeeze = 1 - Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.22;
      for (let i = 0; i < coils.length; i++) {
        coils[i].rotation.z = t * (i % 2 === 0 ? 8 : -8);
        coils[i].scale.setScalar(Math.max(0.01, (1.08 - i * 0.08) * squeeze * fadeOut(t, 0.76)));
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.14, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleBind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const ironMat = ctx.flatMat(0x78716c, { roughness: 0.55, metalness: 0.45 });
    const root = new THREE.Group();
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(geos.lockShackle, ironMat);
      sh.rotation.y = s * 0.5;
      root.add(sh);
    }
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      root.rotation.z = t * 6;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ironMat = ctx.flatMat(0x57534e, { roughness: 0.52, metalness: 0.5 });
    const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    const clampL = new THREE.Mesh(geos.lockShackle, ironMat);
    clampL.rotation.z = Math.PI * 0.5;
    clampL.scale.setScalar(1.65);
    const clampR = new THREE.Mesh(geos.lockShackle, ironMat);
    clampR.rotation.z = -Math.PI * 0.5;
    clampR.scale.setScalar(1.65);
    const band = new THREE.Mesh(geos.torusCoil, bronzeMat);
    band.rotation.x = Math.PI * 0.5;
    band.scale.setScalar(1.1);
    root.add(clampL, clampR, band);
    ctx.add(root, 0.46 * durScale, (t) => {
      const snap = Math.min(1, t / 0.35);
      const sep = (1 - snap) * 0.55;
      clampL.position.x = -0.15 - sep;
      clampR.position.x = 0.15 + sep;
      const pulse = 1 - Math.abs(Math.sin(t * Math.PI * 2)) * 0.16;
      band.scale.setScalar(Math.max(0.01, 1.12 * pulse * fadeOut(t, 0.76)));
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.17, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

export function handleConstrict(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const vioMat = ctx.flatMat(0x7c3aed, { roughness: 0.65 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const tentacle = new THREE.Mesh(geos.coneUnit, vioMat);
    tentacle.rotation.x = Math.PI * 0.5;
    tentacle.scale.set(0.8, 1.4, 0.8);
    root.add(tentacle);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      tentacle.rotation.z = t * 8;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const vioMat = ctx.flatMat(0x7c3aed, { roughness: 0.68 });
    const tealMat = ctx.flatMat(0x0d9488, { roughness: 0.62 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? vioMat : tealMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.y = 0.2 + i * 0.26;
      r.scale.setScalar(1.05 - i * 0.12);
      root.add(r);
      rings.push(r);
    }
    const tip = new THREE.Mesh(geos.coneUnit, vioMat);
    tip.position.set(0.45, 1.15, 0);
    tip.rotation.z = -0.5;
    tip.scale.set(0.5, 0.75, 0.5);
    root.add(tip);
    ctx.add(root, 0.48 * durScale, (t) => {
      const pulse = 1 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.2;
      for (let i = 0; i < rings.length; i++) {
        rings[i].rotation.z = t * (i % 2 === 0 ? 7 : -7);
        rings[i].scale.setScalar(Math.max(0.01, (1.05 - i * 0.12) * pulse * fadeOut(t, 0.76)));
      }
      tip.rotation.z = -0.5 + Math.sin(t * 10) * 0.25;
      root.scale.setScalar(fadeOut(t, 0.76));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.15, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}
