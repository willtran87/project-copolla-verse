// Bespoke low-poly flat-shaded 3D VFX for all 110 Physical & Normal/Status/Utility moves.
// Every move key has its own distinct sculpted assembly, color palette, and multi-phase motion.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const popEnv = (t) => Math.sin(clamp01(t) * Math.PI);
const fadeOut = (t, start = 0.74) => (t > start ? Math.max(0.01, (1 - t) / (1 - start)) : 1);
const segProg = (t, delay, span = 0.55) => clamp01((t - delay) / span);

function safeDir(from, to, out) {
  out.subVectors(to, from);
  if (out.lengthSq() < 1e-5) out.set(0, 0, 1);
  else out.normalize();
  return out;
}

function triggerShake(ctx, amp, dur) {
  if (ctx.shake) ctx.shake(amp, dur);
  else ctx.ctrl?._shake?.(amp, dur);
}

function triggerPulse(ctx, fovDelta, dur) {
  if (ctx.cameraPulse) ctx.cameraPulse(fovDelta, dur);
  else ctx.ctrl?._cameraPulse?.(fovDelta, dur);
}

function buildLowPolyFist(THREE, geos, fistMat, knuckleMat, cuffMat = null) {
  const g = new THREE.Group();
  // Sleek compact beveled low-poly gauntlet (~0.58x bulk), knuckles cleanly at +Z
  const core = new THREE.Mesh(geos.fistSlab, fistMat);
  core.position.z = 0.1;
  core.scale.set(0.56, 0.5, 0.54);
  g.add(core);

  const bridge = new THREE.Mesh(getPalmGeo(geos), fistMat);
  bridge.position.set(0, 0.01, 0.16);
  bridge.scale.set(0.34, 0.25, 0.22);
  g.add(bridge);

  for (let i = 0; i < 4; i++) {
    const k = new THREE.Mesh(geos.octa, knuckleMat);
    const center = i === 1 || i === 2;
    k.position.set(-0.11 + i * 0.072, center ? 0.04 : 0.02, center ? 0.28 : 0.25);
    k.rotation.x = 0.25;
    k.scale.set(center ? 0.13 : 0.11, center ? 0.15 : 0.13, center ? 0.14 : 0.12);
    g.add(k);
  }
  const crest = new THREE.Mesh(getPalmGeo(geos), knuckleMat);
  crest.position.set(0, 0.08, 0.18);
  crest.scale.set(0.28, 0.07, 0.09);
  g.add(crest);

  const thumb = new THREE.Mesh(geos.coneUnit, knuckleMat);
  thumb.position.set(-0.19, 0.03, 0.11);
  thumb.rotation.set(Math.PI * 0.36, 0, 0.52);
  thumb.scale.set(0.3, 0.24, 0.3);
  g.add(thumb);

  const collar = new THREE.Mesh(geos.drillRib, knuckleMat);
  collar.position.z = -0.09;
  collar.scale.setScalar(0.68);
  g.add(collar);

  const forearm = new THREE.Mesh(geos.coneUnit, cuffMat || fistMat);
  forearm.rotation.x = -Math.PI * 0.5;
  forearm.position.z = -0.1;
  forearm.scale.set(0.48, 0.52, 0.48);
  g.add(forearm);
  return g;
}

function addPunchStarburst(THREE, geos, root, starMat, shardMat, shardCount = 5) {
  const burst = new THREE.Mesh(geos.star12, starMat);
  burst.position.z = 0.24;
  burst.scale.setScalar(0.95);
  root.add(burst);
  const shards = [];
  for (let i = 0; i < shardCount; i++) {
    const sh = new THREE.Mesh(geos.octa, i % 2 === 0 ? shardMat : starMat);
    sh.userData = { a: (i / shardCount) * Math.PI * 2 };
    root.add(sh);
    shards.push(sh);
  }
  return { burst, shards };
}

function buildBoot(THREE, geos, bodyMat, soleMat, scale = 1.0) {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(geos.bootWedge, soleMat);
  sole.scale.set(1.06, 0.42, 1.12);
  sole.position.set(0, -0.09, 0.04);
  const upper = new THREE.Mesh(geos.bootWedge, bodyMat);
  upper.position.set(0, 0.04, 0);
  const cuff = new THREE.Mesh(geos.cyl, bodyMat);
  cuff.scale.set(1.9, 0.34, 1.9);
  cuff.position.set(0, 0.24, -0.14);
  g.add(sole, upper, cuff);
  g.scale.setScalar(scale);
  return g;
}

function buildBoneMesh(THREE, geos, mat, capMat = mat) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(geos.cyl, mat);
  shaft.rotation.z = Math.PI * 0.5;
  shaft.scale.set(0.95, 0.68, 0.95);
  g.add(shaft);
  for (const x of [-0.34, 0.34]) {
    for (const y of [-0.075, 0.075]) {
      const knob = new THREE.Mesh(geos.icosa, capMat);
      knob.position.set(x, y, 0);
      knob.scale.setScalar(0.16);
      g.add(knob);
    }
  }
  return g;
}

function buildJawAssembly(THREE, geos, jawMat, fangMat, teethPositions) {
  const root = new THREE.Group();
  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const upPlate = new THREE.Mesh(geos.jawPlate, jawMat);
  upPlate.position.set(0, 0.08, 0.12);
  const lowPlate = new THREE.Mesh(geos.jawPlate, jawMat);
  lowPlate.position.set(0, -0.08, 0.12);
  upper.add(upPlate);
  lower.add(lowPlate);

  for (const [x, sc] of teethPositions) {
    const uf = new THREE.Mesh(geos.fang, fangMat);
    uf.position.set(x, 0.02, 0.24);
    uf.rotation.x = Math.PI;
    uf.scale.setScalar(sc);
    upper.add(uf);

    const lf = new THREE.Mesh(geos.fang, fangMat);
    lf.position.set(x, -0.02, 0.24);
    lf.scale.setScalar(sc * 0.94);
    lower.add(lf);
  }
  root.add(upper, lower);
  return { root, upper, lower };
}

function makeFlatRingMesh(THREE, geos, mat) {
  const r = new THREE.Mesh(geos.ringHex, mat);
  r.rotation.x = -Math.PI * 0.5;
  return r;
}

function getFootGeo(geos) {
  return geos.footStamp || geos.bootWedge;
}
function getClawGeo(geos) {
  return geos.clawTri || geos.fang;
}
function getBoulderGeo(geos) {
  return geos.boulder || geos.fistSlab;
}
function getDropGeo(geos) {
  return geos.drop || geos.octa;
}
function getCrossGeo(geos) {
  return geos.crossBar || geos.box;
}
function getSkullGeo(geos) {
  return geos.skullDome || geos.icosa;
}
function getFeatherGeo(geos) {
  return geos.feather || geos.leaf;
}
function getReticleGeo(geos) {
  return geos.reticleRing || geos.ringHex;
}
function getPalmGeo(geos) {
  return geos.palmSlab || geos.box;
}
function getHornGeo(geos) {
  return geos.dragonHorn || geos.fang;
}

// =============================================================================
// 1. FANGS / BITE / LICK (5)
// =============================================================================

function handleBite(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleCrunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleHyperfang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSuperfang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleLick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleVicegrip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleClamp(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleGuillotine(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleCrabhammer(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleScratch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSlash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleCut(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleFuryswipes(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleKaratechop(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleDoubleslap(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handlePound(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleWrap(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleBind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleConstrict(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// =============================================================================
// 3. FISTS (7)
// =============================================================================

function handleMegapunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleFirepunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleIcepunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleThunderpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleDizzypunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleCometpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleMachpunch(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleMegakick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleHighjumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleHijumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleJumpkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleRollingkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleLowkick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleDoublekick(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// =============================================================================
// 5. DRILLS / HORNS / BEAKS / NEEDLES (9)
// =============================================================================

function handleHorndrill(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const steelMat = ctx.flatMat(0xf8fafc, { roughness: 0.3, metalness: 0.55 });
    const ribMat = ctx.flatMat(0x64748b, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    const drill = new THREE.Mesh(geos.drillCone, steelMat);
    drill.scale.setScalar(1.2);
    const ring = new THREE.Mesh(geos.ringHex, ribMat);
    root.add(drill, ring);
    ctx.add(root, 0.22 * durScale, (t) => {
      drill.rotation.z = t * 24;
      ring.scale.setScalar(0.6 + popEnv(t) * 0.8);
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const hornMat = ctx.flatMat(0xf8fafc, { roughness: 0.3, metalness: 0.5 });
    const ribMat = ctx.flatMat(0x94a3b8, { roughness: 0.45 });
    const root = new THREE.Group();
    const spin = new THREE.Group();
    const cone = new THREE.Mesh(geos.drillCone, hornMat);
    cone.scale.setScalar(1.25);
    spin.add(cone);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(geos.drillRib, ribMat);
      rib.position.z = -0.3 + i * 0.2;
      rib.scale.setScalar(1.1 - i * 0.22);
      rib.rotation.x = 0.24;
      spin.add(rib);
    }
    root.add(spin);
    const dur = (animOff ? 0.09 : 0.25) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      spin.rotation.z = t * Math.PI * 14;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const hornMat = ctx.flatMat(0xf8fafc, { roughness: 0.3, metalness: 0.5 });
    const ribMat = ctx.flatMat(0x64748b, { roughness: 0.45 });
    const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.5 });
    const root = new THREE.Group();
    const start = toC.clone().addScaledVector(dir, -1.15);
    root.position.copy(start);
    ctx.faceDir(root, dir);

    const spin = new THREE.Group();
    const cone = new THREE.Mesh(geos.drillCone, hornMat);
    cone.scale.setScalar(1.32);
    spin.add(cone);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(geos.drillRib, ribMat);
      rib.position.z = -0.3 + i * 0.2;
      rib.scale.setScalar(1.12 - i * 0.22);
      rib.rotation.x = 0.24;
      spin.add(rib);
    }
    const sparks = [];
    for (let i = 0; i < (animOff ? 4 : 6); i++) {
      const sp = new THREE.Mesh(geos.octa, sparkMat);
      sp.userData = { a: (i / (animOff ? 4 : 6)) * Math.PI * 2 };
      root.add(sp);
      sparks.push(sp);
    }
    root.add(spin);
    ctx.add(root, 0.44 * durScale, (t) => {
      root.position.lerpVectors(start, toC, Math.min(1, t / 0.42));
      spin.rotation.z = t * Math.PI * 12;
      for (const sp of sparks) {
        const r = 0.25 + t * 0.9;
        sp.position.set(Math.cos(sp.userData.a + t * 6) * r, Math.sin(sp.userData.a + t * 6) * r, 0.2);
        sp.scale.setScalar(Math.max(0.01, 0.2 * (1 - t * 0.7)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.08 : 0.3, 0.28 * durScale);
    triggerPulse(ctx, -3.5, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

function handleDrillpeck(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const beakMat = ctx.flatMat(0xf59e0b, { roughness: 0.4 });
    const featherMat = ctx.flatMat(0xf8fafc, { roughness: 0.7 });
    const root = new THREE.Group();
    const spin = new THREE.Group();
    const cone = new THREE.Mesh(geos.drillCone, beakMat);
    spin.add(cone);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), featherMat);
      const a = (i / 3) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.3);
      f.rotation.z = a;
      spin.add(f);
    }
    root.add(spin);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      spin.rotation.z = t * Math.PI * 10;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const beakMat = ctx.flatMat(0xfbbf24, { roughness: 0.42 });
    const ribMat = ctx.flatMat(0xe2e8f0, { roughness: 0.48 });
    const featherMat = ctx.flatMat(0xf0f9ff, { roughness: 0.65 });
    const root = new THREE.Group();
    const start = toC.clone().addScaledVector(dir, -1.0);
    root.position.copy(start);
    ctx.faceDir(root, dir);

    const spin = new THREE.Group();
    const cone = new THREE.Mesh(geos.drillCone, beakMat);
    spin.add(cone);
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(geos.drillRib, ribMat);
      rib.position.z = -0.22 + i * 0.2;
      rib.scale.setScalar(1.0 - i * 0.25);
      spin.add(rib);
    }
    const feathers = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), featherMat);
      f.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(f);
      feathers.push(f);
    }
    root.add(spin);
    ctx.add(root, 0.4 * durScale, (t) => {
      root.position.lerpVectors(start, toC, Math.min(1, t / 0.42));
      spin.rotation.z = t * Math.PI * 10;
      for (const f of feathers) {
        const a = f.userData.a + t * 4;
        const r = 0.28 + t * 0.72;
        f.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.15);
        f.rotation.z = a + t * 5;
        f.scale.setScalar(Math.max(0.01, 0.85 * (1 - t * 0.65)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.19, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handleHornattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const hornMat = ctx.flatMat(0xf5f1e6, { roughness: 0.4 });
    const root = new THREE.Group();
    const h = new THREE.Mesh(getHornGeo(geos), hornMat);
    h.rotation.x = Math.PI * 0.5;
    h.scale.setScalar(1.35);
    root.add(h);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const hornMat = ctx.flatMat(0xf8fafc, { roughness: 0.36 });
    const baseMat = ctx.flatMat(0x94a3b8, { roughness: 0.5 });
    const starMat = ctx.flatMat(0xfef3c7, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const horn = new THREE.Mesh(getHornGeo(geos), hornMat);
    horn.rotation.x = Math.PI * 0.5;
    horn.scale.setScalar(1.45);
    const collar = new THREE.Mesh(geos.drillRib, baseMat);
    collar.position.z = -0.25;
    const star = new THREE.Mesh(geos.star, starMat);
    star.position.z = 0.18;
    root.add(horn, collar, star);
    ctx.add(root, 0.34 * durScale, (t) => {
      const thrust = Math.min(1, t / 0.32);
      horn.position.z = -0.65 + thrust * 0.82;
      collar.position.z = horn.position.z - 0.15;
      star.scale.setScalar(Math.max(0.01, popEnv(t) * 1.15));
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.16, 0.2 * durScale);
    return { handled: true };
  }
  return null;
}

function handlePeck(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const beakMat = ctx.flatMat(0xfbbf24, { roughness: 0.42 });
    const root = new THREE.Mesh(geos.drillCone, beakMat);
    root.scale.set(0.65, 0.65, 0.85);
    const dur = (animOff ? 0.06 : 0.15) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const beakMat = ctx.flatMat(0xfbbf24, { roughness: 0.42 });
    const featherMat = ctx.flatMat(0xfef3c7, { roughness: 0.68 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const beak = new THREE.Mesh(geos.drillCone, beakMat);
    beak.scale.set(0.7, 0.7, 0.92);
    const ring = new THREE.Mesh(geos.ringHex, featherMat);
    ring.position.z = 0.12;
    root.add(beak, ring);
    ctx.add(root, 0.28 * durScale, (t) => {
      beak.position.z = -0.5 + Math.sin(t * Math.PI) * 0.68;
      ring.scale.setScalar(Math.max(0.01, (0.3 + t * 0.85) * fadeOut(t, 0.7)));
    });
    return { handled: true };
  }
  return null;
}

function handleFuryattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const ivoryMat = ctx.flatMat(0xf5f1e6, { roughness: 0.45 });
    const root = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const n = new THREE.Mesh(geos.drillCone, ivoryMat);
      n.position.set((i - 1) * 0.2, (i % 2) * 0.15, -i * 0.15);
      n.scale.set(0.45, 0.45, 0.65);
      root.add(n);
    }
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const hornMat = ctx.flatMat(0xf5f1e6, { roughness: 0.42 });
    const sparkMat = ctx.flatMat(0xfb923c, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const jabs = [];
    const jn = animOff ? 3 : 5;
    for (let i = 0; i < jn; i++) {
      const grp = new THREE.Group();
      const j = new THREE.Mesh(geos.drillCone, hornMat);
      j.scale.set(0.55, 0.55, 0.78);
      const st = new THREE.Mesh(geos.star, sparkMat);
      st.position.z = 0.28;
      st.scale.setScalar(0.42);
      grp.add(j, st);
      grp.position.set(((i % 3) - 1) * 0.24, (i % 2 === 0 ? 1 : -1) * 0.16, 0);
      grp.rotation.set(((i % 2) - 0.5) * 0.25, ((i % 3) - 1) * 0.2, 0);
      grp.userData = { delay: i * 0.11 };
      root.add(grp);
      jabs.push(grp);
    }
    ctx.add(root, 0.44 * durScale, (t) => {
      for (const grp of jabs) {
        const lt = segProg(t, grp.userData.delay, 0.42);
        grp.visible = t >= grp.userData.delay && lt < 0.98;
        grp.children[0].position.z = -0.58 + Math.sin(lt * Math.PI) * 0.65;
        grp.children[1].scale.setScalar(Math.max(0.01, popEnv(lt) * 0.45));
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.16, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handlePinmissile(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const limeMat = ctx.flatMat(0xd9f99d, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (let i = 0; i < 5; i++) {
      const n = new THREE.Mesh(geos.needle, limeMat);
      const a = ((i - 2) / 4) * 0.9;
      n.position.set(Math.sin(a) * 0.45, Math.cos(a) * 0.25, -0.15);
      n.scale.setScalar(1.1);
      root.add(n);
    }
    ctx.add(root, 0.18 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const pinMat = ctx.flatMat(0xf8fafc, { roughness: 0.35 });
    const tipMat = ctx.flatMat(0xa3e635, { roughness: 0.45 });
    const root = new THREE.Group();
    const pins = [];
    const pn = animOff ? 3 : 5;
    for (let i = 0; i < pn; i++) {
      const p = new THREE.Mesh(geos.needle, i % 2 === 0 ? pinMat : tipMat);
      p.scale.setScalar(1.3);
      p.userData = { ox: ((i % 3) - 1) * 0.24, oy: (i < 2 ? 0.18 : -0.14), delay: i * 0.08 };
      root.add(p);
      pins.push(p);
    }
    const dur = (animOff ? 0.09 : 0.24) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const p of pins) {
        const lt = segProg(t, p.userData.delay, 0.7);
        p.visible = t >= p.userData.delay;
        tmp.lerpVectors(fromC, toC, lt);
        p.position.set(tmp.x + p.userData.ox * (1 - lt * 0.4), tmp.y + p.userData.oy + Math.sin(lt * Math.PI) * 0.22, tmp.z);
        ctx.faceDir(p, dir);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const pinMat = ctx.flatMat(0xf8fafc, { roughness: 0.35 });
    const limeMat = ctx.flatMat(0xa3e635, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const pins = [];
    const pn = animOff ? 3 : 5;
    for (let i = 0; i < pn; i++) {
      const p = new THREE.Mesh(geos.needle, i % 2 === 0 ? pinMat : limeMat);
      const a = (i / pn) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0);
      p.rotation.set(Math.sin(a) * 0.35, -Math.cos(a) * 0.35, 0);
      p.scale.setScalar(1.35);
      root.add(p);
      pins.push(p);
    }
    const burst = new THREE.Mesh(geos.ringHex, limeMat);
    root.add(burst);
    ctx.add(root, 0.34 * durScale, (t) => {
      burst.scale.setScalar(0.35 + t * 1.15);
      root.scale.setScalar(fadeOut(t, 0.72));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.14, 0.2 * durScale);
    return { handled: true };
  }
  return null;
}

function handleTwineedle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const ivoryMat = ctx.flatMat(0xf8fafc, { roughness: 0.34 });
    const purpMat = ctx.flatMat(0x9333ea, { roughness: 0.48 });
    const root = new THREE.Group();
    for (const s of [-0.22, 0.22]) {
      const lance = new THREE.Group();
      const body = new THREE.Mesh(geos.needle, ivoryMat);
      body.scale.set(1.5, 1.5, 1.8);
      const tip = new THREE.Mesh(geos.needle, purpMat);
      tip.position.z = 0.22;
      tip.scale.setScalar(1.1);
      lance.add(body, tip);
      lance.position.x = s;
      root.add(lance);
    }
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ivoryMat = ctx.flatMat(0xf8fafc, { roughness: 0.34 });
    const purpMat = ctx.flatMat(0xa855f7, { roughness: 0.48 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const lances = [];
    for (const [idx, sx] of [
      [0, -0.24],
      [1, 0.24],
    ]) {
      const g = new THREE.Group();
      const n = new THREE.Mesh(geos.needle, ivoryMat);
      n.scale.set(1.6, 1.6, 1.9);
      const drop = new THREE.Mesh(getDropGeo(geos), purpMat);
      drop.position.set(0, 0.14, 0.25);
      drop.scale.setScalar(0.24);
      g.add(n, drop);
      g.position.x = sx;
      g.userData = { delay: idx * 0.22 };
      root.add(g);
      lances.push(g);
    }
    ctx.add(root, 0.38 * durScale, (t) => {
      for (const l of lances) {
        const lt = segProg(t, l.userData.delay, 0.65);
        l.visible = t >= l.userData.delay;
        l.position.z = -0.6 + Math.min(1, lt / 0.45) * 0.78;
        l.scale.setScalar(Math.max(0.01, fadeOut(lt, 0.7)));
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.15, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

function handleSpikecannon(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const pearlMat = ctx.flatMat(0xe0f2fe, { roughness: 0.45 });
    const coil = new THREE.Mesh(geos.torusCoil, pearlMat);
    coil.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(coil, dir);
    ctx.add(coil, 0.18 * durScale, (t) => {
      coil.rotation.z = t * 6;
      coil.scale.setScalar(Math.max(0.01, popEnv(t) * 0.85));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const boneMat = ctx.flatMat(0xfef3c7, { roughness: 0.45 });
    const root = new THREE.Group();
    const spikes = [];
    const sn = animOff ? 3 : 6;
    for (let i = 0; i < sn; i++) {
      const s = new THREE.Mesh(geos.needle, boneMat);
      s.scale.set(1.5, 1.5, 1.7);
      s.userData = { delay: i * 0.08, oy: ((i % 2) - 0.5) * 0.16 };
      root.add(s);
      spikes.push(s);
    }
    const dur = (animOff ? 0.09 : 0.24) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const s of spikes) {
        const lt = segProg(t, s.userData.delay, 0.55);
        s.visible = t >= s.userData.delay && lt < 0.99;
        tmp.lerpVectors(fromC, toC, lt);
        s.position.set(tmp.x, tmp.y + s.userData.oy, tmp.z);
        ctx.faceDir(s, dir);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const boneMat = ctx.flatMat(0xfef3c7, { roughness: 0.45 });
    const chipMat = ctx.flatMat(0x94a3b8, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    const hits = [];
    const hn = animOff ? 3 : 5;
    for (let i = 0; i < hn; i++) {
      const grp = new THREE.Group();
      const sp = new THREE.Mesh(geos.needle, boneMat);
      sp.scale.set(1.4, 1.4, 1.7);
      const rg = new THREE.Mesh(geos.ringHex, chipMat);
      rg.position.z = 0.15;
      rg.scale.setScalar(0.5);
      grp.add(sp, rg);
      grp.position.set(((i % 3) - 1) * 0.22, ((i % 2) - 0.5) * 0.24, 0);
      grp.userData = { delay: i * 0.11 };
      root.add(grp);
      hits.push(grp);
    }
    ctx.add(root, 0.42 * durScale, (t) => {
      for (const h of hits) {
        const lt = segProg(t, h.userData.delay, 0.45);
        h.visible = t >= h.userData.delay && lt < 0.98;
        h.children[1].scale.setScalar(0.35 + lt * 0.75);
        h.scale.setScalar(Math.max(0.01, fadeOut(lt, 0.65)));
      }
    });
    triggerShake(ctx, animOff ? 0.05 : 0.16, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handlePoisonsting(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const purpMat = ctx.flatMat(0x9333ea, { roughness: 0.48 });
    const root = new THREE.Group();
    const sting = new THREE.Mesh(geos.needle, purpMat);
    sting.scale.setScalar(1.4);
    const d1 = new THREE.Mesh(getDropGeo(geos), purpMat);
    d1.position.z = -0.3;
    d1.scale.setScalar(0.2);
    root.add(sting, d1);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const purpMat = ctx.flatMat(0x9333ea, { roughness: 0.5 });
    const limeMat = ctx.flatMat(0xa855f7, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const sting = new THREE.Mesh(geos.needle, purpMat);
    sting.scale.setScalar(1.55);
    const drops = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const d = new THREE.Mesh(getDropGeo(geos), i % 2 === 0 ? purpMat : limeMat);
      d.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(d);
      drops.push(d);
    }
    const ring = new THREE.Mesh(geos.ringHex, limeMat);
    root.add(sting, ring);
    ctx.add(root, 0.34 * durScale, (t) => {
      sting.position.z = -0.45 + Math.min(1, t / 0.35) * 0.6;
      ring.scale.setScalar(0.3 + t * 0.9);
      for (const d of drops) {
        const r = 0.2 + t * 0.72;
        d.position.set(Math.cos(d.userData.a) * r, Math.sin(d.userData.a) * r - t * 0.25, 0.14);
        d.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.7)));
      }
      root.scale.setScalar(fadeOut(t, 0.72));
    });
    return { handled: true };
  }
  return null;
}

// =============================================================================
// 6. SLAMS / KINETIC / THROWS / BONES / EXPLOSIONS (25)
// =============================================================================

function handleTackle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.7 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.75);
    ctx.faceDir(root, dir);
    const wedge = new THREE.Mesh(geos.chevron, creamMat);
    wedge.rotation.x = Math.PI * 0.5;
    const puff = new THREE.Mesh(geos.octa, dustMat);
    puff.position.set(0, -0.35, -0.35);
    puff.scale.setScalar(0.32);
    root.add(wedge, puff);
    ctx.add(root, 0.16 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const amberMat = ctx.flatMat(0xfbbf24, { roughness: 0.62 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.85 });
    const root = new THREE.Group();
    const shield = new THREE.Mesh(geos.shieldPlate, creamMat);
    shield.rotation.x = Math.PI * 0.5;
    shield.position.z = 0.12;
    shield.scale.set(1.15, 1.0, 1.15);
    const wedge = new THREE.Mesh(geos.chevron, amberMat);
    wedge.rotation.x = Math.PI * 0.5;
    wedge.scale.setScalar(1.45);
    for (const sx of [-0.42, 0.42]) {
      const rib = new THREE.Mesh(getFeatherGeo(geos), creamMat);
      rib.position.set(sx, 0, -0.22);
      rib.rotation.y = sx > 0 ? -0.45 : 0.45;
      root.add(rib);
    }
    const puff = new THREE.Mesh(geos.octa, dustMat);
    puff.position.z = -0.42;
    puff.scale.setScalar(0.32);
    root.add(shield, wedge, puff);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const creamMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
    const amberMat = ctx.flatMat(0xfacc15, { roughness: 0.62 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88, side: THREE.DoubleSide, transparent: true, opacity: 0.78, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const star = new THREE.Mesh(geos.star, creamMat);
    star.scale.setScalar(1.3);
    const ring = new THREE.Mesh(geos.ringHex, dustMat);
    const streaks = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const ch = new THREE.Mesh(i % 2 === 0 ? geos.chevron : geos.octa, i % 2 === 0 ? amberMat : creamMat);
      const a = (i / (animOff ? 3 : 6)) * Math.PI * 2;
      ch.userData = { a };
      ch.rotation.z = a - Math.PI * 0.5;
      root.add(ch);
      streaks.push(ch);
    }
    root.add(star, ring);
    ctx.add(
      root,
      0.34 * durScale,
      (t) => {
        star.rotation.z = t * 5;
        star.scale.setScalar(Math.max(0.01, 1.3 * popEnv(t)));
        ring.scale.setScalar(0.4 + t * 1.45);
        dustMat.opacity = 0.78 * (1 - t);
        for (const ch of streaks) {
          const r = 0.24 + t * 0.82;
          ch.position.set(Math.cos(ch.userData.a) * r, Math.sin(ch.userData.a) * r, 0.08);
          ch.scale.setScalar(Math.max(0.01, 0.64 * (1 - t * 0.65)));
        }
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.05 : 0.16, 0.2 * durScale);
    return { handled: true };
  }
  return null;
}

function handleTakedown(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const steelMat = ctx.flatMat(0x94a3b8, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const sx of [-0.36, 0.36]) {
      const sh = new THREE.Mesh(geos.shieldPlate, steelMat);
      sh.position.x = sx;
      sh.rotation.z = Math.PI * 0.5;
      root.add(sh);
    }
    ctx.add(root, 0.18 * durScale, (t) => root.scale.setScalar(Math.max(0.01, popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const steelMat = ctx.flatMat(0xf8fafc, { roughness: 0.45 });
    const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.65 });
    const root = new THREE.Group();
    for (const sx of [-0.32, 0.32]) {
      const plate = new THREE.Mesh(geos.box, steelMat);
      plate.position.x = sx;
      plate.scale.set(0.32, 0.58, 0.46);
      root.add(plate);
    }
    const skid = new THREE.Mesh(getBoulderGeo(geos), bronzeMat);
    skid.position.set(0, -0.35, -0.3);
    skid.scale.setScalar(0.35);
    root.add(skid);
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const armorMat = ctx.flatMat(0xf8fafc, { roughness: 0.48 });
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.88 });
    const amberMat = ctx.flatMat(0xf59e0b, { roughness: 0.6 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    for (const sx of [-0.32, 0.32]) {
      const blk = new THREE.Mesh(geos.box, armorMat);
      blk.position.set(sx, 0.05, 0);
      blk.scale.set(0.36, 0.62, 0.5);
      root.add(blk);
    }
    const boulders = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const b = new THREE.Mesh(getBoulderGeo(geos), rockMat);
      b.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(b);
      boulders.push(b);
    }
    const chev = new THREE.Mesh(geos.chevron, amberMat);
    chev.position.z = 0.22;
    chev.scale.setScalar(1.35);
    root.add(chev);
    ctx.add(root, 0.4 * durScale, (t) => {
      chev.scale.setScalar(Math.max(0.01, 1.35 * popEnv(t)));
      for (const b of boulders) {
        const r = 0.28 + t * 0.92;
        b.position.set(Math.cos(b.userData.a) * r, -0.45 + Math.sin(t * Math.PI) * 0.32, Math.sin(b.userData.a) * r);
        b.rotation.set(t * 7, t * 5, 0);
        b.scale.setScalar(Math.max(0.01, 0.3 * (1 - t * 0.6)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.22, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handleDoubleedge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const rubyMat = ctx.flatMat(0xdc2626, { roughness: 0.5 });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.45 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(root, dir);
    for (const sx of [-0.28, 0.28]) {
      const h = new THREE.Mesh(getHornGeo(geos), goldMat);
      h.position.x = sx;
      h.rotation.x = Math.PI * 0.45;
      root.add(h);
    }
    const ring = new THREE.Mesh(geos.ringHex, rubyMat);
    root.add(ring);
    ctx.add(root, 0.2 * durScale, (t) => {
      ring.scale.setScalar(1.3 - t * 0.6);
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const rubyMat = ctx.flatMat(0xdc2626, { roughness: 0.52 });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.45 });
    const root = new THREE.Group();
    const ram = new THREE.Mesh(geos.coneUnit, rubyMat);
    ram.rotation.x = Math.PI * 0.5;
    ram.scale.set(1.5, 1.8, 1.5);
    root.add(ram);
    for (const sx of [-0.3, 0.3]) {
      const horn = new THREE.Mesh(getHornGeo(geos), goldMat);
      horn.position.set(sx, 0.1, 0.2);
      horn.rotation.x = Math.PI * 0.45;
      horn.scale.setScalar(1.25);
      root.add(horn);
    }
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const rubyMat = ctx.flatMat(0xdc2626, { roughness: 0.54 });
    const goldMat = ctx.flatMat(0xfbbf24, { roughness: 0.48, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const spear = new THREE.Mesh(geos.coneUnit, rubyMat);
    spear.rotation.x = Math.PI * 0.5;
    spear.scale.set(1.7, 2.0, 1.7);
    for (const sx of [-0.32, 0.32]) {
      const horn = new THREE.Mesh(getHornGeo(geos), goldMat);
      horn.position.set(sx, 0.12, 0.25);
      horn.rotation.x = Math.PI * 0.45;
      horn.scale.setScalar(1.3);
      root.add(horn);
    }
    const recoilA = new THREE.Mesh(geos.ringHex, rubyMat);
    const recoilB = new THREE.Mesh(geos.ringHex, goldMat);
    recoilB.position.z = -0.35;
    root.add(spear, recoilA, recoilB);
    ctx.add(root, 0.42 * durScale, (t) => {
      const f = fadeOut(t, 0.74);
      spear.scale.setScalar(1.5 * f);
      recoilA.scale.setScalar(0.45 + t * 1.55);
      recoilB.scale.setScalar(0.25 + t * 1.25);
      root.scale.setScalar(f);
    });
    triggerShake(ctx, animOff ? 0.08 : 0.26, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

function handleSlam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const tanMat = ctx.flatMat(0xf8fafc, { roughness: 0.65 });
    const club = new THREE.Group();
    const shaft = new THREE.Mesh(geos.cyl, tanMat);
    shaft.scale.set(1.4, 0.9, 1.4);
    const head = new THREE.Mesh(geos.fistSlab, tanMat);
    head.position.y = 0.55;
    club.add(shaft, head);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(club, dur, (t) => {
      club.position.lerpVectors(fromC, toC, t);
      club.position.y += Math.sin(t * Math.PI) * 0.95;
      club.rotation.x = t * 4;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const clubMat = ctx.flatMat(0xf8fafc, { roughness: 0.65 });
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.6 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.88, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const malletPivot = new THREE.Group();
    const shaft = new THREE.Mesh(geos.cyl, clubMat);
    shaft.position.y = 0.48;
    shaft.scale.set(1.4, 1.0, 1.4);
    const head = new THREE.Mesh(geos.fistSlab, goldMat);
    head.position.y = 0.98;
    head.scale.set(1.45, 1.15, 1.45);
    malletPivot.add(shaft, head);

    const arc = new THREE.Mesh(geos.crescent, clubMat);
    arc.scale.setScalar(1.68);
    const ring = makeFlatRingMesh(THREE, geos, dustMat);
    ring.position.y = -0.4;
    root.add(malletPivot, arc, ring);
    ctx.add(root, 0.4 * durScale, (t) => {
      const swing = Math.min(1, t / 0.34);
      malletPivot.rotation.x = -1.2 + swing * 2.2;
      arc.rotation.z = -0.9 + t * 1.9;
      ring.scale.setScalar(0.45 + t * 1.45);
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.07 : 0.22, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handleStrength(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const root = new THREE.Group();
    root.position.copy(fromC).add(new THREE.Vector3(0, 0.95, 0));
    const b = new THREE.Mesh(getBoulderGeo(geos), rockMat);
    b.scale.setScalar(1.55);
    root.add(b);
    ctx.add(root, 0.21 * durScale, (t) => {
      root.position.y = fromC.y + 0.55 + t * 0.65;
      root.rotation.y = t * 2;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const b = new THREE.Mesh(getBoulderGeo(geos), rockMat);
    b.scale.setScalar(1.7);
    const dur = (animOff ? 0.1 : 0.25) * durScale;
    ctx.add(b, dur, (t) => {
      b.position.lerpVectors(fromC, toC, t);
      b.position.y += 0.5 + Math.sin(t * Math.PI) * 1.35;
      b.rotation.set(t * 4, t * 5, t * 3);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.92 });
    const dustMat = ctx.flatMat(0xd6d3d1, { roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.78, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);
    const boulder = new THREE.Mesh(getBoulderGeo(geos), rockMat);
    boulder.scale.set(1.9, 1.6, 1.75);
    const shards = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geos.octa, i % 2 === 0 ? rockMat : dustMat);
      s.userData = { a: (i / n) * Math.PI * 2 };
      root.add(s);
      shards.push(s);
    }
    const ring = makeFlatRingMesh(THREE, geos, dustMat);
    ring.position.y = 0.06;
    root.add(boulder, ring);
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const drop = t < 0.32 ? 1.6 * (1 - t / 0.32) : 0;
        const bounce = t >= 0.32 ? Math.abs(Math.sin((t - 0.32) * Math.PI * 1.5)) * 0.28 : 0;
        boulder.position.y = 0.54 + drop + bounce;
        boulder.rotation.set(t * 2.4, t * 3.1, 0);
        boulder.scale.setScalar(1.7 * fadeOut(t, 0.76));
        for (const s of shards) {
          const st = segProg(t, 0.26, 0.74);
          const r = 0.35 + st * 0.98;
          s.position.set(Math.cos(s.userData.a) * r, 0.1 + Math.sin(st * Math.PI) * 0.48, Math.sin(s.userData.a) * r);
          s.scale.setScalar(Math.max(0.01, 0.28 * (1 - st * 0.75)));
        }
        ring.scale.setScalar(0.5 + t * 1.7);
        dustMat.opacity = 0.78 * (1 - t);
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.08 : 0.26, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

function handleStruggle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xef4444, { roughness: 0.65 });
    const st = new THREE.Mesh(geos.star, redMat);
    const dur = (animOff ? 0.08 : 0.19) * durScale;
    ctx.add(st, dur, (t) => {
      st.position.lerpVectors(fromC, toC, t);
      st.position.x += Math.sin(t * 24) * 0.28;
      st.position.y += Math.cos(t * 20) * 0.2;
      st.rotation.z = t * 18;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const redMat = ctx.flatMat(0xef4444, { roughness: 0.68 });
    const slateMat = ctx.flatMat(0x94a3b8, { roughness: 0.72 });
    const edgeMat = ctx.lineMat(0xfca5a5, 0.9);
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const stars = [];
    const sn = animOff ? 3 : 5;
    for (let i = 0; i < sn; i++) {
      const s = new THREE.Mesh(geos.star, i % 2 === 0 ? redMat : slateMat);
      s.userData = { a: (i / sn) * Math.PI * 2 };
      root.add(s);
      stars.push(s);
    }
    const crackRing = new THREE.LineSegments(geos.ringEdge, edgeMat);
    crackRing.scale.setScalar(1.2);
    root.add(crackRing);
    ctx.add(
      root,
      0.38 * durScale,
      (t) => {
        crackRing.rotation.z = -t * 10;
        crackRing.scale.setScalar(0.6 + t * 1.15);
        for (const s of stars) {
          const a = s.userData.a + t * 12;
          const r = 0.25 + Math.sin(t * Math.PI) * 0.68;
          s.position.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(t * 16 + a) * 0.2);
          s.rotation.z = t * 16;
          s.scale.setScalar(Math.max(0.01, 0.68 * popEnv(t)));
        }
      },
      [edgeMat]
    );
    triggerShake(ctx, animOff ? 0.05 : 0.17, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

function handleThrash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dir = safeDir(fromC, toC, new THREE.Vector3());
    const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.6 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, 0.85);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.spire, orangeMat);
      const a = (i / 4) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
      sp.rotation.z = -a;
      root.add(sp);
    }
    ctx.add(root, 0.18 * durScale, (t) => {
      root.rotation.y = t * 14;
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
    const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.6 });
    const root = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(geos.chevron, i % 2 === 0 ? crimMat : orangeMat);
      const a = (i / 4) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      sp.rotation.y = -a;
      root.add(sp);
    }
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.rotation.y = t * 18;
      root.position.x += Math.sin(t * 22) * 0.22;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
    const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.62 });
    const debrisMat = ctx.flatMat(0xd6d3d1, { roughness: 0.85 });
    const root = new THREE.Group();
    root.position.copy(toC);

    const spikes = [];
    const sn = animOff ? 4 : 7;
    for (let i = 0; i < sn; i++) {
      const sp = new THREE.Mesh(i % 2 === 0 ? geos.spire : getClawGeo(geos), i % 2 === 0 ? crimMat : orangeMat);
      sp.userData = { a: (i / sn) * Math.PI * 2, tilt: (i % 3) * 0.4 - 0.4 };
      root.add(sp);
      spikes.push(sp);
    }
    const debris = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const d = new THREE.Mesh(geos.octa, debrisMat);
      d.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(d);
      debris.push(d);
    }
    ctx.add(root, 0.42 * durScale, (t) => {
      for (const sp of spikes) {
        const a = sp.userData.a + t * 14;
        const r = 0.35 + Math.sin(t * Math.PI) * 0.55;
        sp.position.set(Math.cos(a) * r, Math.sin(t * 16 + a) * 0.35, Math.sin(a) * r);
        sp.rotation.set(sp.userData.tilt, -a, Math.PI * 0.35);
        sp.scale.setScalar(Math.max(0.01, 0.9 * popEnv(t)));
      }
      for (const d of debris) {
        const r = 0.3 + t * 0.95;
        d.position.set(Math.cos(d.userData.a) * r, -0.42 + Math.sin(t * Math.PI) * 0.32, Math.sin(d.userData.a) * r);
        d.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.65)));
      }
    });
    triggerShake(ctx, animOff ? 0.07 : 0.24, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

function handleRage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
    const root = new THREE.Group();
    root.position.copy(fromC).add(new THREE.Vector3(0.32, 0.72, 0));
    for (let i = 0; i < 4; i++) {
      const ch = new THREE.Mesh(geos.chevron, redMat);
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      ch.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
      ch.rotation.z = a + Math.PI * 0.5;
      ch.scale.setScalar(0.5);
      root.add(ch);
    }
    ctx.add(root, 0.2 * durScale, (t) => root.scale.setScalar(Math.max(0.01, 0.75 + Math.sin(t * Math.PI * 3) * 0.35)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.6 });
    const bolt = new THREE.Mesh(geos.chevron, redMat);
    bolt.rotation.x = Math.PI * 0.5;
    bolt.scale.setScalar(1.3);
    const dur = (animOff ? 0.07 : 0.19) * durScale;
    ctx.add(bolt, dur, (t) => {
      bolt.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(bolt, dir);
      bolt.rotateX(Math.PI * 0.5);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
    const crimMat = ctx.flatMat(0x991b1b, { roughness: 0.65, side: THREE.DoubleSide, transparent: true, opacity: 0.8, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);

    const angerCross = new THREE.Group();
    angerCross.position.set(0.32, 0.72, 0);
    for (let i = 0; i < 4; i++) {
      const ch = new THREE.Mesh(geos.chevron, redMat);
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      ch.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0);
      ch.rotation.z = a + Math.PI * 0.5;
      ch.scale.setScalar(0.58);
      angerCross.add(ch);
    }
    const wave = makeFlatRingMesh(THREE, geos, crimMat);
    wave.position.y = toG.y - toC.y + 0.08;
    root.add(angerCross, wave);
    ctx.add(
      root,
      0.4 * durScale,
      (t) => {
        angerCross.scale.setScalar(Math.max(0.01, (0.75 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.48) * fadeOut(t, 0.76)));
        angerCross.position.y = 0.65 + t * 0.32;
        wave.scale.setScalar(0.4 + t * 1.65);
        crimMat.opacity = 0.8 * (1 - t);
      },
      [crimMat]
    );
    triggerShake(ctx, animOff ? 0.07 : 0.22, 0.24 * durScale);
    return { handled: true };
  }
  return null;
}

function handleBide(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'charge' || phase === 'status') {
    const armorMat = ctx.flatMat(0x475569, { roughness: 0.45, metalness: 0.5, transparent: true, opacity: 0.36, depthWrite: false });
    const seamMat = ctx.lineMat(0xef4444, 0.9);
    const shardMat = ctx.flatMat(0xdc2626, { roughness: 0.55 });
    const root = new THREE.Group();
    root.position.copy(fromC);

    const cube = new THREE.Mesh(geos.box, armorMat);
    cube.scale.setScalar(1.05);
    const seam = new THREE.LineSegments(geos.ringEdge, seamMat);
    seam.scale.setScalar(1.35);
    const counters = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.octa, shardMat);
      c.userData = { a: (i / 3) * Math.PI * 2 };
      c.scale.setScalar(0.28);
      root.add(c);
      counters.push(c);
    }
    root.add(cube, seam);
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        cube.rotation.set(t * 2, t * 4, 0);
        cube.scale.setScalar(1.0 + Math.sin(t * Math.PI * 4) * 0.14);
        seam.rotation.z = -t * 6;
        for (const c of counters) {
          const a = c.userData.a + t * 7;
          const r = 0.85 * (1 - t * 0.35);
          c.position.set(Math.cos(a) * r, Math.sin(t * 10 + a) * 0.25, Math.sin(a) * r);
          c.rotation.y = a;
        }
      },
      [seamMat]
    );
    return phase === 'status' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  if (phase === 'windup') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.55 });
    const ring = new THREE.Mesh(geos.ringHex, redMat);
    ring.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(ring, dir);
    ctx.add(ring, 0.18 * durScale, (t) => ring.scale.setScalar(0.4 + t * 1.4));
    return { handled: true };
  }
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.55 });
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.55 });
    const root = new THREE.Group();
    const spear = new THREE.Mesh(geos.spire, redMat);
    spear.rotation.x = Math.PI * 0.5;
    spear.scale.set(1.8, 1.8, 1.8);
    const core = new THREE.Mesh(geos.box, goldMat);
    core.scale.setScalar(0.42);
    root.add(spear, core);
    const dur = (animOff ? 0.08 : 0.2) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      core.rotation.z = t * 10;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.58 });
    const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.58, side: THREE.DoubleSide });
    const cubeMat = ctx.flatMat(0x475569, { roughness: 0.5 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const spear = new THREE.Mesh(geos.spire, redMat);
    spear.rotation.x = Math.PI * 0.5;
    spear.scale.set(2.2, 2.0, 2.2);
    const ring = new THREE.Mesh(geos.ringHex, goldMat);
    const shards = [];
    for (let i = 0; i < (animOff ? 4 : 6); i++) {
      const sh = new THREE.Mesh(geos.box, i % 2 === 0 ? cubeMat : redMat);
      sh.userData = { a: (i / (animOff ? 4 : 6)) * Math.PI * 2 };
      root.add(sh);
      shards.push(sh);
    }
    root.add(spear, ring);
    ctx.add(root, 0.44 * durScale, (t) => {
      spear.position.z = -0.85 + Math.min(1, t * 1.8) * 1.15;
      spear.scale.setScalar(1.65 * fadeOut(t, 0.74));
      ring.scale.setScalar(0.45 + t * 1.75);
      for (const sh of shards) {
        const r = 0.25 + t * 1.05;
        sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(sh.userData.a) * r, 0.1);
        sh.rotation.set(t * 9, t * 7, 0);
        sh.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.7)));
      }
    });
    triggerShake(ctx, animOff ? 0.08 : 0.29, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

function handleCounter(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'windup') {
    const rubyMat = ctx.flatMat(0xdc2626, { roughness: 0.45, transparent: true, opacity: 0.42, depthWrite: false });
    const py = new THREE.Mesh(geos.pyramid, rubyMat);
    py.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(py, dir);
    py.rotateX(Math.PI * 0.5);
    ctx.add(py, 0.18 * durScale, (t) => py.scale.setScalar(Math.max(0.01, popEnv(t) * 1.2)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.52 });
    const goldMat = ctx.flatMat(0xfbbf24, { roughness: 0.42, metalness: 0.4 });
    const fist = buildLowPolyFist(THREE, geos, redMat, goldMat, goldMat);
    fist.scale.setScalar(1.3);
    const dur = (animOff ? 0.07 : 0.18) * durScale;
    ctx.add(fist, dur, (t) => {
      fist.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(fist, dir);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const redMat = ctx.flatMat(0xdc2626, { roughness: 0.54 });
    const goldMat = ctx.flatMat(0xfbbf24, { roughness: 0.44, metalness: 0.4, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const mirrorPy = new THREE.Mesh(geos.pyramid, redMat);
    mirrorPy.rotation.x = Math.PI * 0.5;
    mirrorPy.position.z = -0.5;
    mirrorPy.scale.setScalar(1.15);
    const shield = new THREE.Mesh(geos.shieldPlate, goldMat);
    shield.rotation.x = Math.PI * 0.5;
    shield.position.z = -0.38;
    shield.scale.setScalar(1.35);
    const fist = buildLowPolyFist(THREE, geos, redMat, goldMat, goldMat);
    fist.scale.setScalar(1.38);
    const arm = new THREE.Mesh(geos.cyl, goldMat);
    arm.rotation.x = Math.PI * 0.5;
    arm.scale.set(2.1, 0.7, 2.1);
    arm.position.z = -0.4;
    fist.add(arm);
    const ring = new THREE.Mesh(geos.ringHex, redMat);
    root.add(mirrorPy, shield, fist, ring);
    ctx.add(root, 0.42 * durScale, (t) => {
      const punch = Math.sin(Math.min(1, t * 1.65) * Math.PI * 0.5);
      fist.position.z = -0.45 + punch * 0.85;
      shield.scale.setScalar(1.25 * fadeOut(t, 0.76));
      mirrorPy.scale.setScalar(1.15 * fadeOut(t, 0.76));
      ring.scale.setScalar(0.55 + t * 1.45);
    });
    triggerShake(ctx, animOff ? 0.08 : 0.25, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

function handleSubmission(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSeismictoss(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleStomp(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleBodyslam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleHeadbutt(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSkullbash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleQuickattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleBoneclub(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleBonemerang(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handlePayday(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleBarrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleEggbomb(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSwift(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleExplosion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function handleSelfdestruct(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// =============================================================================
// 7. ROCK / GROUND / FLYING (11)
// =============================================================================

function handleRockthrow(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const b = new THREE.Mesh(getBoulderGeo(geos), rockMat);
    b.position.copy(fromC).add(new THREE.Vector3(0, 0.52, 0));
    ctx.add(b, 0.18 * durScale, (t) => b.scale.setScalar(Math.max(0.01, popEnv(t) * 0.85)));
    return { handled: true };
  }
  if (phase === 'travel') {
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.92 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const cragMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const root = new THREE.Group();
    const b = new THREE.Mesh(getBoulderGeo(geos), rockMat);
    b.scale.setScalar(0.96);
    const crag = new THREE.Mesh(geos.pyramid, cragMat);
    crag.position.set(0.14, 0.18, 0.1);
    crag.rotation.z = -0.5;
    crag.scale.setScalar(0.42);
    const chip = new THREE.Mesh(geos.octa, umberMat);
    chip.position.set(-0.14, -0.06, -0.1);
    chip.scale.setScalar(0.2);
    root.add(b, crag, chip);
    const dur = (animOff ? 0.1 : 0.24) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      root.position.y += Math.sin(t * Math.PI) * 1.1;
      root.rotation.set(t * 7, t * 5, 0);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const rockMat = ctx.flatMat(0x57534e, { roughness: 0.92 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const lightMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const dustMat = ctx.flatMat(0x78716c, { roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.72, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toC);
    const ring = makeFlatRingMesh(THREE, geos, dustMat);
    ring.position.y = toG.y - toC.y + 0.05;
    root.add(ring);
    const chunks = [];
    const mats = [rockMat, umberMat, lightMat];
    for (let i = 0; i < (animOff ? 4 : 7); i++) {
      const ch = new THREE.Mesh(geos.octa, mats[i % mats.length]);
      ch.userData = { a: (i / (animOff ? 4 : 7)) * Math.PI * 2, h: 0.35 + (i % 2) * 0.22 };
      root.add(ch);
      chunks.push(ch);
    }
    ctx.add(
      root,
      0.38 * durScale,
      (t) => {
        ring.scale.setScalar(0.45 + t * 1.35);
        dustMat.opacity = 0.72 * (1 - t);
        for (const ch of chunks) {
          const r = 0.16 + t * 0.95;
          ch.position.set(Math.cos(ch.userData.a) * r, Math.sin(t * Math.PI) * ch.userData.h - 0.12, Math.sin(ch.userData.a) * r);
          ch.rotation.set(t * 9, t * 6, 0);
          ch.scale.setScalar(Math.max(0.01, 0.22 * (1 - t * 0.7)));
        }
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.06 : 0.2, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

function handleRockslide(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const dustMat = ctx.flatMat(0xa8a29e, { roughness: 0.88, side: THREE.DoubleSide });
    const ring = makeFlatRingMesh(THREE, geos, dustMat);
    ring.position.copy(toG).add(new THREE.Vector3(0, 0.06, 0));
    ctx.add(ring, 0.2 * durScale, (t) => ring.scale.setScalar(0.5 + t * 1.25));
    return { handled: true };
  }
  if (phase === 'travel') {
    const rockMat = ctx.flatMat(0x57534e, { roughness: 0.9 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const dustMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const root = new THREE.Group();
    root.position.copy(toC).add(new THREE.Vector3(0, 1.85, 0));
    const portal = new THREE.Mesh(geos.torusCoil, dustMat);
    portal.rotation.x = Math.PI * 0.5;
    portal.scale.setScalar(1.02);
    const falling = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(i === 1 ? geos.spire : getBoulderGeo(geos), i === 1 ? umberMat : rockMat);
      f.position.set((i - 1) * 0.42, 0, (i % 2) * 0.22);
      f.scale.setScalar(0.68);
      root.add(f);
      falling.push(f);
    }
    root.add(portal);
    const dur = (animOff ? 0.09 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      portal.rotation.z = t * 8;
      portal.scale.setScalar(0.55 + popEnv(t) * 0.52);
      for (const f of falling) {
        f.position.y = -t * 1.25;
        f.rotation.set(t * 6, t * 5, 0);
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const graniteMat = ctx.flatMat(0x57534e, { roughness: 0.92 });
    const slateMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const ochreMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const dustMat = ctx.flatMat(0xa8a29e, { roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.75, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);

    const rocks = [];
    const mats = [graniteMat, slateMat, umberMat, ochreMat];
    const rn = animOff ? 4 : 7;
    for (let i = 0; i < rn; i++) {
      const geo = i % 3 === 0 ? geos.spire : i % 3 === 1 ? geos.pyramid : getBoulderGeo(geos);
      const r = new THREE.Mesh(geo, mats[i % mats.length]);
      const a = (i / rn) * Math.PI * 2;
      const baseScale = 0.66 + (i % 3) * 0.14;
      r.userData = { ox: Math.cos(a) * 0.6, oz: Math.sin(a) * 0.6, delay: i * 0.055, s: baseScale, isSpire: i % 3 === 0 };
      r.scale.setScalar(baseScale);
      root.add(r);
      rocks.push(r);
    }
    const chips = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const ch = new THREE.Mesh(geos.octa, mats[(i + 1) % mats.length]);
      ch.userData = { a: (i / (animOff ? 3 : 6)) * Math.PI * 2 + 0.3 };
      root.add(ch);
      chips.push(ch);
    }
    const dust = makeFlatRingMesh(THREE, geos, dustMat);
    dust.position.y = 0.05;
    root.add(dust);
    ctx.add(
      root,
      0.5 * durScale,
      (t) => {
        for (const r of rocks) {
          const lt = segProg(t, r.userData.delay, 0.65);
          r.visible = t >= r.userData.delay;
          const drop = lt < 0.55 ? 2.1 * (1 - lt / 0.55) : Math.abs(Math.sin((lt - 0.55) * Math.PI * 2)) * 0.2;
          const restY = r.userData.isSpire ? 0 : 0.18;
          r.position.set(r.userData.ox, restY + drop, r.userData.oz);
          if (!r.userData.isSpire) r.rotation.set(lt * 4.5, lt * 3.8, 0);
          r.scale.setScalar(Math.max(0.01, r.userData.s * fadeOut(lt, 0.78)));
        }
        for (const ch of chips) {
          const cr = 0.25 + t * 1.15;
          ch.position.set(Math.cos(ch.userData.a) * cr, Math.sin(t * Math.PI) * 0.55 + 0.06, Math.sin(ch.userData.a) * cr);
          ch.rotation.set(t * 9, t * 7, 0);
          ch.scale.setScalar(Math.max(0.01, 0.18 * (1 - t * 0.7)));
        }
        dust.scale.setScalar(0.45 + t * 1.75);
        dustMat.opacity = 0.75 * (1 - t);
      },
      [dustMat]
    );
    triggerShake(ctx, animOff ? 0.09 : 0.28, 0.34 * durScale);
    return { handled: true };
  }
  return null;
}

function handleEarthquake(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'windup') {
    const earthMat = ctx.flatMat(0x92400e, { roughness: 0.9, side: THREE.DoubleSide });
    const rockMat = ctx.flatMat(0x78716c, { roughness: 0.92 });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const ring = makeFlatRingMesh(THREE, geos, earthMat);
    ring.position.y = 0.05;
    root.add(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const crag = new THREE.Mesh(geos.spire, rockMat);
      crag.position.set(Math.cos(a) * 0.64, 0, Math.sin(a) * 0.64);
      crag.scale.set(0.62, 0.68, 0.62);
      root.add(crag);
    }
    ctx.add(root, 0.2 * durScale, (t) => {
      ring.scale.setScalar(0.5 + t * 1.45);
      root.scale.setScalar(Math.max(0.01, popEnv(t)));
    });
    triggerShake(ctx, animOff ? 0.06 : 0.14, 0.2 * durScale);
    return { handled: true };
  }
  if (phase === 'travel') {
    const rockA = ctx.flatMat(0x92400e, { roughness: 0.92 });
    const rockB = ctx.flatMat(0x57534e, { roughness: 0.9 });
    const dir = safeDir(fromG, toG, new THREE.Vector3());
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const root = new THREE.Group();
    const cols = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const col = new THREE.Mesh(geos.spire, i % 2 === 0 ? rockA : rockB);
      col.position.y = 0;
      col.scale.set(0.68, 0.78, 0.68);
      const bld = new THREE.Mesh(getBoulderGeo(geos), rockB);
      bld.position.set(0, 0.12, 0);
      bld.scale.setScalar(0.54);
      g.add(col, bld);
      g.userData = { i, side: (i % 2 === 0 ? 1 : -1) * 0.42 };
      root.add(g);
      cols.push(g);
    }
    const dur = (animOff ? 0.09 : 0.24) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const c of cols) {
        const u = clamp01(t * 1.25 - c.userData.i * 0.11);
        tmp.lerpVectors(fromG, toG, u);
        c.position.set(tmp.x + right.x * c.userData.side, tmp.y, tmp.z + right.z * c.userData.side);
        c.rotation.z = c.userData.side * 0.32;
        c.scale.setScalar(Math.max(0.01, popEnv(u)));
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const graniteMat = ctx.flatMat(0x57534e, { roughness: 0.92 });
    const slateMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const ochreMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const ringMat = ctx.flatMat(0x92400e, { roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.78, dynamicOpacity: true });
    const root = new THREE.Group();
    root.position.copy(toG);

    // Sleek jagged rock spires (0.55–1.05m tall), grounded cleanly at y = 0
    const mats = [graniteMat, slateMat, umberMat, ochreMat];
    const cols = [];
    const pn = animOff ? 5 : 8;
    for (let i = 0; i < pn; i++) {
      const a = (i / pn) * Math.PI * 2;
      const col = new THREE.Mesh(geos.spire, mats[i % mats.length]);
      const hScale = 0.62 + (i % 3) * 0.21;
      const rScale = 0.72 + (i % 2) * 0.16;
      col.position.set(Math.cos(a) * (0.68 + (i % 2) * 0.26), 0, Math.sin(a) * (0.68 + (i % 2) * 0.26));
      col.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
      col.userData = { hScale, rScale };
      root.add(col);
      cols.push(col);
    }
    // Grounded base rock crags along the perimeter
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const bld = new THREE.Mesh(getBoulderGeo(geos), mats[(i + 2) % mats.length]);
      bld.position.set(Math.cos(a) * 0.56, 0.14, Math.sin(a) * 0.56);
      bld.scale.setScalar(0.62);
      root.add(bld);
    }

    // Crisp fractured ground-rift zigzag cracks + flying angular rock chips
    for (let i = 0; i < 3; i++) {
      const z = new THREE.Mesh(geos.zigzag, graniteMat);
      z.rotation.set(-Math.PI * 0.5, 0, (i / 3) * Math.PI);
      z.position.y = 0.04;
      z.scale.setScalar(1.65);
      root.add(z);
    }
    const shards = [];
    for (let i = 0; i < (animOff ? 4 : 7); i++) {
      const sh = new THREE.Mesh(geos.octa, mats[(i + 1) % mats.length]);
      sh.userData = { a: (i / (animOff ? 4 : 7)) * Math.PI * 2, h: 0.5 + (i % 2) * 0.25 };
      root.add(sh);
      shards.push(sh);
    }
    const ring = makeFlatRingMesh(THREE, geos, ringMat);
    ring.position.y = 0.05;
    root.add(ring);
    ctx.add(
      root,
      0.5 * durScale,
      (t) => {
        const erupt = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * fadeOut(t, 0.74);
        const yMul = Math.max(0.05, erupt);
        for (const c of cols) {
          c.scale.set(c.userData.rScale * fadeOut(t, 0.78), c.userData.hScale * yMul, c.userData.rScale * fadeOut(t, 0.78));
        }
        for (const sh of shards) {
          const r = 0.3 + t * 1.2;
          sh.position.set(Math.cos(sh.userData.a) * r, Math.sin(t * Math.PI) * sh.userData.h + 0.08, Math.sin(sh.userData.a) * r);
          sh.rotation.set(t * 9, t * 6, 0);
          sh.scale.setScalar(Math.max(0.01, 0.2 * (1 - t * 0.7)));
        }
        ring.scale.setScalar(0.55 + t * 2.15);
        ringMat.opacity = 0.78 * (1 - t);
      },
      [ringMat]
    );
    triggerShake(ctx, animOff ? 0.1 : 0.32, 0.34 * durScale);
    triggerPulse(ctx, -3.4, 0.3 * durScale);
    return { handled: true };
  }
  return null;
}

function handleFissure(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromG, toG, new THREE.Vector3());
  if (phase === 'windup') {
    const faultMat = ctx.flatMat(0x92400e, { roughness: 0.88 });
    const zig = new THREE.Mesh(geos.zigzag, faultMat);
    zig.position.copy(fromG).add(new THREE.Vector3(0, 0.06, 0));
    zig.rotation.x = -Math.PI * 0.5;
    ctx.add(zig, 0.2 * durScale, (t) => zig.scale.setScalar(Math.max(0.01, 1.2 * popEnv(t))));
    return { handled: true };
  }
  if (phase === 'travel') {
    const darkMat = ctx.flatMat(0x57534e, { roughness: 0.9 });
    const fault = new THREE.Mesh(geos.zigzag, darkMat);
    fault.rotation.x = -Math.PI * 0.5;
    fault.scale.setScalar(1.45);
    const dur = (animOff ? 0.1 : 0.24) * durScale;
    ctx.add(fault, dur, (t) => {
      fault.position.lerpVectors(fromG, toG, t);
      fault.position.y += 0.05;
      ctx.faceDir(fault, dir);
      fault.rotateX(-Math.PI * 0.5);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const graniteMat = ctx.flatMat(0x57534e, { roughness: 0.92 });
    const slateMat = ctx.flatMat(0x78716c, { roughness: 0.9 });
    const umberMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const ochreMat = ctx.flatMat(0xa8a29e, { roughness: 0.88 });
    const mats = [graniteMat, slateMat, umberMat, ochreMat];
    const root = new THREE.Group();
    root.position.copy(toG);
    ctx.faceDir(root, dir);

    // Crisp jagged floor fissure along fault line
    const chasm = new THREE.Mesh(geos.zigzag, graniteMat);
    chasm.position.y = 0.04;
    chasm.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.5);
    chasm.scale.set(2.05, 1.35, 1.2);

    // Sculpted parting canyon rock ridges grounded at y = 0
    const leftRocks = [];
    const rightRocks = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(i === 1 ? getBoulderGeo(geos) : geos.pyramid, mats[i % mats.length]);
      l.position.set(-0.3, 0.14, (i - 1) * 0.55);
      l.rotation.z = 0.3;
      l.scale.set(0.58, 0.68, 0.58);
      root.add(l);
      leftRocks.push(l);

      const r = new THREE.Mesh(i === 1 ? getBoulderGeo(geos) : geos.pyramid, mats[(i + 1) % mats.length]);
      r.position.set(0.3, 0.14, (i - 1) * 0.55);
      r.rotation.z = -0.3;
      r.scale.set(0.58, 0.68, 0.58);
      root.add(r);
      rightRocks.push(r);
    }

    // Sleek jagged rock spires (0.55–1.05m tall) grounded cleanly at y = 0
    const spires = [];
    const sn = animOff ? 4 : 6;
    for (let i = 0; i < sn; i++) {
      const sp = new THREE.Mesh(geos.spire, mats[(i + 2) % mats.length]);
      sp.position.set(((i % 2) - 0.5) * 0.2, 0, (i - (sn - 1) * 0.5) * 0.32);
      sp.rotation.z = ((i % 2) - 0.5) * 0.18;
      sp.userData = { hScale: 0.6 + (i % 3) * 0.2, rScale: 0.68 + (i % 2) * 0.14 };
      root.add(sp);
      spires.push(sp);
    }

    // Flying angular rock chips
    const chips = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const ch = new THREE.Mesh(geos.octa, mats[(i + 1) % mats.length]);
      ch.userData = { side: i % 2 === 0 ? -1 : 1, z: (i - 2.5) * 0.28, h: 0.45 + (i % 2) * 0.25 };
      root.add(ch);
      chips.push(ch);
    }
    root.add(chasm);
    ctx.add(root, 0.5 * durScale, (t) => {
      const split = Math.min(1, t / 0.35);
      const env = fadeOut(t, 0.78);
      chasm.scale.y = 0.6 + split * 1.1;
      for (const l of leftRocks) l.position.x = -0.22 - split * 0.42;
      for (const r of rightRocks) r.position.x = 0.22 + split * 0.42;
      const yMul = Math.max(0.05, popEnv(t) * env);
      for (const sp of spires) {
        sp.scale.set(sp.userData.rScale * env, sp.userData.hScale * yMul, sp.userData.rScale * env);
      }
      for (const ch of chips) {
        ch.position.set(ch.userData.side * (0.18 + t * 0.85), Math.sin(t * Math.PI) * ch.userData.h + 0.08, ch.userData.z);
        ch.rotation.set(t * 9, t * 7, 0);
        ch.scale.setScalar(Math.max(0.01, 0.19 * (1 - t * 0.7)));
      }
      root.scale.setScalar(env);
    });
    triggerShake(ctx, animOff ? 0.12 : 0.38, 0.38 * durScale);
    triggerPulse(ctx, -4.8, 0.34 * durScale);
    return { handled: true };
  }
  return null;
}

function handleDig(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'charge' || phase === 'impact') {
    const dirtMat = ctx.flatMat(0x78350f, { roughness: 0.92 });
    const clodMat = ctx.flatMat(0xb45309, { roughness: 0.9 });
    const root = new THREE.Group();
    root.position.copy(phase === 'charge' ? fromG : toG);

    const mound = new THREE.Mesh(geos.coneUnit, dirtMat);
    mound.scale.set(1.5, 0.85, 1.5);
    const rim = new THREE.Mesh(geos.torusCoil, dirtMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.08;
    const clods = [];
    const cn = animOff ? 4 : 7;
    for (let i = 0; i < cn; i++) {
      const c = new THREE.Mesh(getBoulderGeo(geos), i % 2 === 0 ? clodMat : dirtMat);
      c.userData = { a: (i / cn) * Math.PI * 2, h: 0.65 + (i % 3) * 0.2 };
      root.add(c);
      clods.push(c);
    }
    root.add(mound, rim);
    ctx.add(root, 0.5 * durScale, (t) => {
      mound.scale.set(1.4, Math.max(0.05, 0.95 * popEnv(t)), 1.4);
      rim.scale.setScalar(0.85 + t * 0.45);
      for (const c of clods) {
        const a = c.userData.a + t * 4;
        const r = 0.3 + t * 0.88;
        c.position.set(Math.cos(a) * r, 0.14 + Math.sin(t * Math.PI) * c.userData.h, Math.sin(a) * r);
        c.rotation.set(t * 9, t * 7, 0);
        c.scale.setScalar(Math.max(0.01, 0.32 * (1 - t * 0.5)));
      }
      root.scale.setScalar(fadeOut(t, 0.78));
    });
    if (phase === 'impact') triggerShake(ctx, animOff ? 0.06 : 0.21, 0.26 * durScale);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dirtMat = ctx.flatMat(0x92400e, { roughness: 0.9 });
    const root = new THREE.Group();
    const mounds = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(getBoulderGeo(geos), dirtMat);
      m.userData = { i };
      root.add(m);
      mounds.push(m);
    }
    const dur = (animOff ? 0.09 : 0.24) * durScale;
    const tmp = new THREE.Vector3();
    ctx.add(root, dur, (t) => {
      for (const m of mounds) {
        const u = clamp01(t * 1.15 - m.userData.i * 0.15);
        tmp.lerpVectors(fromG, toG, u);
        m.position.set(tmp.x, tmp.y + 0.14 + Math.sin(u * Math.PI) * 0.2, tmp.z);
        m.scale.setScalar(Math.max(0.01, 0.45 * popEnv(u)));
      }
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  return null;
}

function handleGust(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const skyMat = ctx.flatMat(0xe0f2fe, { roughness: 0.72, side: THREE.DoubleSide });
    const featherMat = ctx.flatMat(0xbae6fd, { roughness: 0.75 });
    const root = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(geos.crescent, skyMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.set(0, (i - 1) * 0.24, -i * 0.22);
      root.add(r);
    }
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), featherMat);
      f.position.set((i - 1) * 0.3, (i % 2) * 0.2, -0.2);
      root.add(f);
    }
    const dur = (animOff ? 0.08 : 0.22) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      root.rotation.z = t * 5;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const skyMat = ctx.flatMat(0xbae6fd, { roughness: 0.72, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    const feathers = [];
    for (let i = 0; i < (animOff ? 4 : 6); i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), skyMat);
      f.userData = { a: (i / (animOff ? 4 : 6)) * Math.PI * 2 };
      root.add(f);
      feathers.push(f);
    }
    const arc = new THREE.Mesh(geos.crescent, skyMat);
    arc.rotation.x = Math.PI * 0.5;
    root.add(arc);
    ctx.add(root, 0.38 * durScale, (t) => {
      arc.rotation.z = t * 9;
      arc.scale.setScalar(0.7 + t * 0.9);
      for (const f of feathers) {
        const a = f.userData.a + t * 7;
        const r = 0.25 + t * 0.9;
        f.position.set(Math.cos(a) * r, (t - 0.3) * 0.65, Math.sin(a) * r);
        f.rotation.set(t * 5, a, t * 4);
        f.scale.setScalar(Math.max(0.01, 0.9 * (1 - t * 0.6)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    return { handled: true };
  }
  return null;
}

function handleWhirlwind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'travel' || phase === 'impact' || phase === 'status') {
    const windMat = ctx.flatMat(0xe0f2fe, { roughness: 0.75, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false });
    const leafMat = ctx.flatMat(0xbae6fd, { roughness: 0.8 });
    const root = new THREE.Group();
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(geos.tornadoRing, windMat);
      r.position.y = 0.25 + i * 0.38;
      const sc = 0.48 + i * 0.28;
      r.scale.set(sc, 1.0, sc);
      root.add(r);
      rings.push(r);
    }
    const debris = [];
    const dn = animOff ? 3 : 6;
    for (let i = 0; i < dn; i++) {
      const d = new THREE.Mesh(i % 2 === 0 ? getFeatherGeo(geos) : geos.leaf, leafMat);
      d.userData = { a: (i / dn) * Math.PI * 2, y: 0.32 + i * 0.22 };
      root.add(d);
      debris.push(d);
    }
    const sweeps = phase === 'travel' || phase === 'status';
    const dur = (phase === 'status' ? 0.56 : 0.46) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromG, toG, sweeps ? t : 1);
      for (let i = 0; i < rings.length; i++) {
        rings[i].rotation.y = t * (10 + i * 2);
        rings[i].position.x = Math.sin(t * 12 + i) * 0.08;
      }
      for (const d of debris) {
        const a = d.userData.a + t * 14;
        d.position.set(Math.cos(a) * 0.75, d.userData.y + Math.sin(t * 10 + a) * 0.14, Math.sin(a) * 0.75);
        d.rotation.set(t * 6, a, t * 4);
      }
      root.scale.setScalar(1.2 * fadeOut(t, 0.75));
    });
    return phase === 'travel' || phase === 'status' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

function handleRazorwind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'charge' || phase === 'windup') {
    const bladeMat = ctx.flatMat(0xbae6fd, { roughness: 0.55, transparent: true, opacity: 0.8 });
    const root = new THREE.Group();
    root.position.copy(fromC).addScaledVector(dir, phase === 'windup' ? 0.85 : 0.4);
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(geos.crescent, bladeMat);
      b.position.x = s * 0.56;
      if (s < 0) b.rotation.y = Math.PI;
      b.scale.setScalar(0.72);
      root.add(b);
    }
    ctx.add(root, (phase === 'charge' ? 0.45 : 0.2) * durScale, (t) => (root.rotation.y = t * 8));
    return { handled: true };
  }
  if (phase === 'travel') {
    const bladeMat = ctx.flatMat(0xe0f2fe, { roughness: 0.48 });
    const root = new THREE.Group();
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(geos.crescent, bladeMat);
      b.position.x = s * 0.22;
      b.rotation.z = s * 0.45;
      b.rotation.x = Math.PI * 0.42;
      if (s < 0) b.rotation.y = Math.PI;
      b.scale.setScalar(0.9);
      root.add(b);
    }
    const dur = (animOff ? 0.08 : 0.21) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      root.rotation.z = t * 6;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const bladeMat = ctx.flatMat(0xf0f9ff, { roughness: 0.42 });
    const lineMat = ctx.lineMat(0x38bdf8, 0.9);
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(geos.crescent, bladeMat);
      c.rotation.z = s * 0.75;
      c.scale.setScalar(1.3);
      root.add(c);
    }
    const edge = new THREE.LineSegments(geos.ringEdge, lineMat);
    root.add(edge);
    ctx.add(
      root,
      0.34 * durScale,
      (t) => {
        edge.scale.setScalar(0.5 + t * 1.4);
        edge.rotation.z = t * 8;
        root.scale.setScalar(fadeOut(t, 0.72));
      },
      [lineMat]
    );
    triggerShake(ctx, animOff ? 0.06 : 0.18, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

function handleWingattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'travel') {
    const wingMat = ctx.flatMat(0xf8fafc, { roughness: 0.65, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const wL = new THREE.Mesh(geos.wingBlade, wingMat);
    wL.rotation.y = Math.PI;
    const wR = new THREE.Mesh(geos.wingBlade, wingMat);
    root.add(wL, wR);
    const dur = (animOff ? 0.07 : 0.19) * durScale;
    ctx.add(root, dur, (t) => {
      root.position.lerpVectors(fromC, toC, t);
      ctx.faceDir(root, dir);
      const flap = Math.sin(t * Math.PI * 3) * 0.4;
      wL.rotation.z = flap;
      wR.rotation.z = flap;
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const wingMat = ctx.flatMat(0xf8fafc, { roughness: 0.65, side: THREE.DoubleSide });
    const skyMat = ctx.flatMat(0xbae6fd, { roughness: 0.68 });
    const root = new THREE.Group();
    root.position.copy(toC);
    ctx.faceDir(root, dir);

    const wL = new THREE.Mesh(geos.wingBlade, wingMat);
    wL.rotation.y = Math.PI;
    wL.scale.setScalar(1.25);
    const wR = new THREE.Mesh(geos.wingBlade, wingMat);
    wR.scale.setScalar(1.25);
    const feathers = [];
    for (let i = 0; i < (animOff ? 3 : 6); i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), skyMat);
      f.userData = { a: (i / (animOff ? 3 : 6)) * Math.PI * 2 };
      root.add(f);
      feathers.push(f);
    }
    root.add(wL, wR);
    ctx.add(root, 0.36 * durScale, (t) => {
      const clap = Math.sin(t * Math.PI * 2) * 0.55;
      wL.rotation.y = Math.PI - clap;
      wR.rotation.y = clap;
      for (const f of feathers) {
        const r = 0.3 + t * 0.85;
        f.position.set(Math.cos(f.userData.a) * r, Math.sin(f.userData.a) * r, 0.15);
        f.rotation.z = t * 6;
        f.scale.setScalar(Math.max(0.01, 0.8 * (1 - t * 0.65)));
      }
      root.scale.setScalar(fadeOut(t, 0.74));
    });
    triggerShake(ctx, animOff ? 0.05 : 0.17, 0.22 * durScale);
    return { handled: true };
  }
  return null;
}

function handleSkyattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  if (phase === 'charge' || phase === 'travel') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.52, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
    const azureMat = ctx.flatMat(0x38bdf8, { roughness: 0.5, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    const crestMat = ctx.flatMat(0xfef3c7, { roughness: 0.58 });
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);

    const beakCone = new THREE.Mesh(geos.drillCone, crestMat);
    beakCone.scale.set(1.45, 1.45, 1.75);
    beakCone.position.z = 0.28;
    const wingL = new THREE.Mesh(geos.wingBlade, goldMat);
    wingL.rotation.set(0.18, Math.PI, 0.15);
    wingL.scale.set(1.35, 1.25, 1.2);
    const wingR = new THREE.Mesh(geos.wingBlade, goldMat);
    wingR.rotation.set(0.18, 0, 0.15);
    wingR.scale.set(1.35, 1.25, 1.2);
    const innerL = new THREE.Mesh(geos.wingBlade, azureMat);
    innerL.rotation.set(0.1, Math.PI, 0.25);
    innerL.scale.set(0.95, 0.95, 1.1);
    const innerR = new THREE.Mesh(geos.wingBlade, azureMat);
    innerR.rotation.set(0.1, 0, 0.25);
    innerR.scale.set(0.95, 0.95, 1.1);
    const ring = new THREE.Mesh(geos.ringHex, azureMat);
    ring.position.z = -0.2;
    root.add(beakCone, wingL, wingR, innerL, innerR, ring);

    const dur = (phase === 'charge' ? 0.56 : animOff ? 0.12 : 0.32) * durScale;
    ctx.add(root, dur, (t) => {
      if (phase === 'travel') root.position.lerpVectors(fromC, toC, t);
      const flap = Math.sin(t * Math.PI * (phase === 'charge' ? 4 : 6)) * 0.42;
      wingL.rotation.z = 0.15 + flap;
      wingR.rotation.z = 0.15 + flap;
      innerL.rotation.z = 0.25 + flap * 0.85;
      innerR.rotation.z = 0.25 + flap * 0.85;
      ring.rotation.z = t * 10;
      root.scale.setScalar(Math.max(0.01, (0.72 + popEnv(t) * 0.55) * fadeOut(t, 0.8)));
    });
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  if (phase === 'windup') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.48 });
    const star = new THREE.Mesh(geos.star12, goldMat);
    star.position.copy(fromC).addScaledVector(dir, 0.85);
    ctx.faceDir(star, dir);
    ctx.add(star, 0.2 * durScale, (t) => {
      star.rotation.z = t * 8;
      star.scale.setScalar(Math.max(0.01, 1.3 * popEnv(t)));
    });
    return { handled: true };
  }
  if (phase === 'impact') {
    const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.5, side: THREE.DoubleSide });
    const azureMat = ctx.flatMat(0x38bdf8, { roughness: 0.5, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(toC);
    const star = new THREE.Mesh(geos.star12, goldMat);
    const ring = makeFlatRingMesh(THREE, geos, azureMat);
    ring.position.y = toG.y - toC.y + 0.08;
    const feathers = [];
    for (let i = 0; i < (animOff ? 4 : 8); i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), i % 2 === 0 ? goldMat : azureMat);
      f.userData = { a: (i / (animOff ? 4 : 8)) * Math.PI * 2 };
      root.add(f);
      feathers.push(f);
    }
    root.add(star, ring);
    ctx.add(root, 0.46 * durScale, (t) => {
      star.rotation.z = t * 7;
      star.scale.setScalar(Math.max(0.01, 1.65 * popEnv(t)));
      ring.scale.setScalar(0.5 + t * 2.1);
      for (const f of feathers) {
        const a = f.userData.a + t * 4;
        const r = 0.35 + t * 1.15;
        f.position.set(Math.cos(a) * r, Math.sin(t * Math.PI) * 0.55, Math.sin(a) * r);
        f.rotation.set(t * 5, a, t * 4);
        f.scale.setScalar(Math.max(0.01, 0.95 * (1 - t * 0.6)));
      }
    });
    triggerShake(ctx, animOff ? 0.09 : 0.3, 0.32 * durScale);
    triggerPulse(ctx, -3.5, 0.28 * durScale);
    return { handled: true };
  }
  return null;
}

function handleFly(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase === 'charge') {
    const windMat = ctx.flatMat(0xe0f2fe, { roughness: 0.72, side: THREE.DoubleSide });
    const root = new THREE.Group();
    root.position.copy(fromG);
    const ring = makeFlatRingMesh(THREE, geos, windMat);
    const feathers = [];
    for (let i = 0; i < (animOff ? 3 : 5); i++) {
      const f = new THREE.Mesh(getFeatherGeo(geos), windMat);
      f.userData = { a: (i / (animOff ? 3 : 5)) * Math.PI * 2 };
      root.add(f);
      feathers.push(f);
    }
    root.add(ring);
    ctx.add(root, 0.52 * durScale, (t) => {
      ring.position.y = t * 1.85;
      ring.scale.setScalar(0.8 + t * 1.1);
      for (const f of feathers) {
        const a = f.userData.a + t * 8;
        f.position.set(Math.cos(a) * 0.65, t * 1.9, Math.sin(a) * 0.65);
        f.rotation.y = a;
      }
    });
    return { handled: true };
  }
  if (phase === 'travel') {
    const skyMat = ctx.flatMat(0xbae6fd, { roughness: 0.65, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const streak = new THREE.Mesh(geos.coneUnit, skyMat);
    streak.rotation.x = Math.PI;
    streak.scale.set(0.85, 1.85, 0.85);
    const dur = (animOff ? 0.1 : 0.25) * durScale;
    const highPos = toC.clone().add(new THREE.Vector3(0, 2.8, 0));
    ctx.add(streak, dur, (t) => {
      streak.position.lerpVectors(highPos, toC, t);
    });
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const skyMat = ctx.flatMat(0x7dd3fc, { roughness: 0.68, side: THREE.DoubleSide });
    const whiteMat = ctx.flatMat(0xf0f9ff, { roughness: 0.7 });
    const root = new THREE.Group();
    root.position.copy(toG);
    const ring = makeFlatRingMesh(THREE, geos, skyMat);
    ring.position.y = 0.08;
    const chevs = [];
    for (let i = 0; i < (animOff ? 4 : 6); i++) {
      const ch = new THREE.Mesh(geos.chevron, i % 2 === 0 ? whiteMat : skyMat);
      const a = (i / (animOff ? 4 : 6)) * Math.PI * 2;
      ch.userData = { a };
      ch.rotation.x = -Math.PI * 0.5;
      ch.rotation.z = -a;
      root.add(ch);
      chevs.push(ch);
    }
    root.add(ring);
    ctx.add(root, 0.4 * durScale, (t) => {
      ring.scale.setScalar(0.5 + t * 1.9);
      for (const ch of chevs) {
        const r = 0.35 + t * 1.05;
        ch.position.set(Math.cos(ch.userData.a) * r, 0.15 + Math.sin(t * Math.PI) * 0.25, Math.sin(ch.userData.a) * r);
        ch.scale.setScalar(Math.max(0.01, 0.9 * (1 - t * 0.6)));
      }
    });
    triggerShake(ctx, animOff ? 0.07 : 0.24, 0.26 * durScale);
    return { handled: true };
  }
  return null;
}

// =============================================================================
// 8. PHYSICAL / NORMAL STATUS & SOUND / HEAL / UTILITY (32)
// =============================================================================

function handleSwordsdance(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const bladeMat = ctx.flatMat(0xf1f5f9, { roughness: 0.26, metalness: 0.75 });
  const hiltMat = ctx.flatMat(0xf59e0b, { roughness: 0.4, metalness: 0.55 });
  const pommelMat = ctx.flatMat(0xdc2626, { roughness: 0.35 });
  const slashMat = ctx.flatMat(0xbae6fd, { roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.36, depthWrite: false, dynamicOpacity: true });
  const glintMat = ctx.flatMat(0xfef08a, { roughness: 0.28, emissive: 0xfef08a, emissiveIntensity: 0.14 });
  const ringMat = ctx.flatMat(0xfef08a, { roughness: 0.48, side: THREE.DoubleSide, transparent: true, opacity: 0.72, dynamicOpacity: true });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const swords = [];
  const glints = [];
  const count = animOff ? 4 : 6;
  for (let i = 0; i < count; i++) {
    const sw = new THREE.Group();
    const blade = new THREE.Mesh(geos.swordBlade, bladeMat);
    const guard = new THREE.Mesh(geos.swordGuard, hiltMat);
    guard.scale.set(1.12, 1.05, 1.12);
    const grip = new THREE.Mesh(geos.cyl, hiltMat);
    grip.position.y = -0.11;
    grip.scale.set(0.38, 0.22, 0.38);
    const pommel = new THREE.Mesh(geos.octa, pommelMat);
    pommel.position.y = -0.23;
    pommel.scale.setScalar(0.11);
    sw.add(blade, guard, grip, pommel);
    sw.userData = { a: (i / count) * Math.PI * 2 };
    root.add(sw);
    swords.push(sw);

    const g = new THREE.Mesh(geos.octa, glintMat);
    g.scale.set(0.09, 0.16, 0.09);
    g.userData = { a: (i / count) * Math.PI * 2 + 0.35 };
    root.add(g);
    glints.push(g);
  }
  const slashRibbon = new THREE.Mesh(geos.crescent, slashMat);
  slashRibbon.rotation.x = Math.PI * 0.5;
  slashRibbon.position.y = 1.18;
  slashRibbon.scale.set(1.42, 0.28, 1.42);
  const ring = makeFlatRingMesh(THREE, geos, ringMat);
  ring.position.y = 0.08;
  root.add(slashRibbon, ring);

  const dur = 0.54 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      const rise = Math.sin(t * Math.PI) * 0.58;
      const env = fadeOut(t, 0.78);
      ring.scale.setScalar(1.22 + t * 0.45);
      ringMat.opacity = 0.72 * (1 - t);
      slashRibbon.rotation.z = t * 14;
      slashRibbon.position.y = 1.02 + rise * 0.7;
      slashRibbon.scale.set(1.42 * env, 0.28 * env, 1.42 * env);
      slashMat.opacity = 0.36 * env;
      for (const sw of swords) {
        const a = sw.userData.a + t * Math.PI * 3.4;
        const r = 1.22 * (1 - 0.08 * Math.sin(t * Math.PI));
        sw.position.set(Math.cos(a) * r, 0.96 + rise, Math.sin(a) * r);
        sw.rotation.y = -a;
        sw.rotation.z = 0.24 * Math.sin(t * Math.PI * 2);
        sw.scale.setScalar(Math.max(0.01, 1.05 * env));
      }
      for (let i = 0; i < glints.length; i++) {
        const g = glints[i];
        const a = g.userData.a + t * Math.PI * 4.2;
        const r = 1.28;
        g.position.set(Math.cos(a) * r, 1.08 + rise + Math.sin(t * 16 + i) * 0.14, Math.sin(a) * r);
        g.rotation.y = t * 10;
        const pulse = Math.max(0.01, (0.65 + 0.55 * Math.sin(t * Math.PI * 6 + i)) * env);
        g.scale.set(0.09 * pulse, 0.16 * pulse, 0.09 * pulse);
      }
    },
    [slashMat, ringMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleTailwhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const ribbonMat = ctx.flatMat(0xfef08a, { roughness: 0.62, side: THREE.DoubleSide });
  const starMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
  const heartMat = ctx.flatMat(0xf472b6, { roughness: 0.55 });
  const root = new THREE.Group();
  root.position.copy(fromC).add(new THREE.Vector3(0, 0.15, 0));

  const arcA = new THREE.Mesh(geos.crescent, ribbonMat);
  arcA.rotation.x = Math.PI * 0.5;
  arcA.position.x = 0.34;
  arcA.scale.setScalar(1.25);
  const arcB = new THREE.Mesh(geos.crescent, ribbonMat);
  arcB.rotation.x = Math.PI * 0.5;
  arcB.rotation.z = Math.PI;
  arcB.position.x = -0.34;
  arcB.scale.setScalar(1.25);
  const charms = [];
  const n = animOff ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(i % 2 === 0 ? geos.star : geos.heart, i % 2 === 0 ? starMat : heartMat);
    s.userData = { a: (i / n) * Math.PI * 2 };
    root.add(s);
    charms.push(s);
  }
  root.add(arcA, arcB);
  const dur = 0.48 * durScale;
  ctx.add(root, dur, (t) => {
    const wag = Math.sin(t * Math.PI * 5) * 0.52;
    arcA.rotation.z = wag;
    arcB.rotation.z = Math.PI + wag;
    for (const s of charms) {
      const a = s.userData.a + t * 7;
      s.position.set(Math.cos(a) * 1.15, 0.2 + Math.sin(t * 10 + a) * 0.28, Math.sin(a) * 1.15);
      s.scale.setScalar(Math.max(0.01, 0.68 * popEnv(t)));
    }
    root.scale.setScalar(fadeOut(t, 0.76));
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSandattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const sandA = ctx.flatMat(0xd97706, { roughness: 0.92 });
  const sandB = ctx.flatMat(0xfde68a, { roughness: 0.9 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const right = new THREE.Vector3(-dir.z, 0, dir.x);
  const gust = new THREE.Mesh(geos.chevron, sandB);
  gust.rotation.x = Math.PI * 0.5;
  gust.scale.setScalar(1.35);
  root.add(gust);
  const grains = [];
  const n = animOff ? 6 : 12;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Mesh(i % 3 === 0 ? getBoulderGeo(geos) : geos.octa, i % 2 === 0 ? sandA : sandB);
    g.userData = { spread: ((i / (n - 1)) - 0.5) * 1.25, h: 0.42 + (i % 3) * 0.18 };
    root.add(g);
    grains.push(g);
  }
  const dur = 0.48 * durScale;
  const tmp = new THREE.Vector3();
  ctx.add(root, dur, (t) => {
    gust.position.lerpVectors(fromG, toC, t);
    gust.position.y += 0.18;
    ctx.faceDir(gust, dir);
    gust.rotateX(Math.PI * 0.5);
    gust.scale.setScalar(Math.max(0.01, 1.35 * popEnv(t)));
    for (const g of grains) {
      tmp.lerpVectors(fromG, toC, t);
      g.position.set(
        tmp.x + right.x * g.userData.spread * t,
        tmp.y + Math.sin(t * Math.PI) * g.userData.h,
        tmp.z + right.z * g.userData.spread * t
      );
      g.rotation.set(t * 9, t * 7, 0);
      g.scale.setScalar(Math.max(0.01, 0.24 * (1 - t * 0.55)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleStringshot(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const silkMat = ctx.flatMat(0xf8fafc, { roughness: 0.75 });
  const webLineMat = ctx.lineMat(0xf8fafc, 0.85);
  const root = new THREE.Group();

  const strands = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(geos.cyl, silkMat);
    s.userData = { ox: (i - 1.5) * 0.16, oy: (i % 2 === 0 ? 1 : -1) * 0.12 };
    root.add(s);
    strands.push(s);
  }
  const coils = [];
  for (let i = 0; i < (animOff ? 2 : 3); i++) {
    const c = new THREE.Mesh(geos.torusCoil, silkMat);
    c.position.copy(toG).add(new THREE.Vector3(0, 0.28 + i * 0.28, 0));
    c.rotation.x = Math.PI * 0.5;
    root.add(c);
    coils.push(c);
  }
  const ringWire = new THREE.LineSegments(geos.ringEdge, webLineMat);
  ringWire.position.copy(toC);
  root.add(ringWire);

  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const dist = Math.max(0.5, fromC.distanceTo(toC));
  const dur = 0.52 * durScale;
  const tmp = new THREE.Vector3();
  ctx.add(
    root,
    dur,
    (t) => {
      const shoot = Math.min(1, t / 0.42);
      for (const s of strands) {
        tmp.lerpVectors(fromC, toC, shoot * 0.5);
        s.position.set(tmp.x + s.userData.ox, tmp.y + s.userData.oy, tmp.z);
        ctx.faceDir(s, dir);
        s.rotateX(Math.PI * 0.5);
        s.scale.set(0.32, Math.max(0.05, dist * shoot), 0.32);
      }
      const wrap = segProg(t, 0.34, 0.66);
      for (let i = 0; i < coils.length; i++) {
        coils[i].visible = t >= 0.34;
        coils[i].rotation.z = wrap * (i % 2 === 0 ? 7 : -7);
        coils[i].scale.setScalar(Math.max(0.01, (1.15 - wrap * 0.25) * fadeOut(t, 0.78)));
      }
      ringWire.rotation.z = t * 6;
      ringWire.scale.setScalar(Math.max(0.01, popEnv(t) * 1.25));
    },
    [webLineMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleDoubleteam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const holoMat = ctx.flatMat(0x38bdf8, { roughness: 0.42, transparent: true, opacity: 0.62, dynamicOpacity: true });
  const coreMat = ctx.flatMat(0xe0f2fe, { roughness: 0.45 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const phantoms = [];
  const pn = animOff ? 3 : 5;
  for (let i = 0; i < pn; i++) {
    const p = new THREE.Group();
    const body = new THREE.Mesh(geos.icosa, holoMat);
    body.position.y = 0.55;
    body.scale.set(0.45, 0.72, 0.45);
    const head = new THREE.Mesh(geos.octa, coreMat);
    head.position.y = 1.05;
    head.scale.setScalar(0.28);
    p.add(body, head);
    p.userData = { a: (i / pn) * Math.PI * 2 };
    root.add(p);
    phantoms.push(p);
  }
  const dur = 0.54 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      const r = Math.sin(t * Math.PI) * 1.36;
      for (const p of phantoms) {
        const a = p.userData.a + t * Math.PI * 3.5;
        p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        p.rotation.y = -a;
      }
      holoMat.opacity = 0.62 * popEnv(t);
    },
    [holoMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSplash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const dropMat = ctx.flatMat(0x38bdf8, { roughness: 0.35 });
  const ringMat = ctx.flatMat(0xbae6fd, { roughness: 0.45, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const ring = makeFlatRingMesh(THREE, geos, ringMat);
  ring.position.y = 0.05;
  const drops = [];
  const dn = animOff ? 4 : 6;
  for (let i = 0; i < dn; i++) {
    const d = new THREE.Mesh(getDropGeo(geos), dropMat);
    d.userData = { a: (i / dn) * Math.PI * 2 };
    root.add(d);
    drops.push(d);
  }
  root.add(ring);
  const dur = 0.46 * durScale;
  ctx.add(root, dur, (t) => {
    ring.scale.setScalar(0.35 + t * 1.25);
    for (const d of drops) {
      const r = 0.25 + t * 0.72;
      d.position.set(Math.cos(d.userData.a) * r, Math.sin(t * Math.PI) * 0.62, Math.sin(d.userData.a) * r);
      d.scale.setScalar(Math.max(0.01, 0.22 * (1 - t * 0.65)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSharpen(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.32 });
  const silverMat = ctx.flatMat(0xf8fafc, { roughness: 0.28, metalness: 0.55 });
  const wireMat = ctx.lineMat(0xe0f2fe, 0.9);
  const root = new THREE.Group();
  root.position.copy(fromG);

  const facets = [];
  const fn = animOff ? 4 : 6;
  for (let i = 0; i < fn; i++) {
    const p = new THREE.Mesh(i % 2 === 0 ? geos.pyramid : geos.octa, i % 2 === 0 ? cyanMat : silverMat);
    p.userData = { a: (i / fn) * Math.PI * 2 };
    p.scale.setScalar(0.38);
    root.add(p);
    facets.push(p);
  }
  const cage = new THREE.LineSegments(geos.ringEdge, wireMat);
  cage.position.y = 1.0;
  cage.scale.setScalar(1.65);
  root.add(cage);
  const dur = 0.5 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      cage.rotation.y = t * 6;
      cage.scale.setScalar(1.72 - t * 0.42);
      for (const f of facets) {
        const a = f.userData.a + t * 5;
        const r = 1.36 - t * 0.14;
        f.position.set(Math.cos(a) * r, 0.72 + Math.sin(t * Math.PI) * 0.55, Math.sin(a) * r);
        f.rotation.set(t * 7, a, 0);
        f.scale.setScalar(Math.max(0.01, 0.4 * popEnv(t)));
      }
    },
    [wireMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleFocusenergy(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const fireMat = ctx.flatMat(0xf97316, { roughness: 0.52 });
  const redMat = ctx.flatMat(0xef4444, { roughness: 0.55 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const ret = new THREE.Mesh(getReticleGeo(geos), redMat);
  ret.position.y = 1.05;
  ret.rotation.x = Math.PI * 0.5;
  const chevrons = [];
  const cn = animOff ? 4 : 6;
  for (let i = 0; i < cn; i++) {
    const ch = new THREE.Mesh(geos.chevron, i % 2 === 0 ? fireMat : redMat);
    ch.userData = { a: (i / cn) * Math.PI * 2 };
    root.add(ch);
    chevrons.push(ch);
  }
  root.add(ret);
  const dur = 0.5 * durScale;
  ctx.add(root, dur, (t) => {
    ret.rotation.z = t * 9;
    ret.scale.setScalar(Math.max(0.01, 1.85 - t * 0.55));
    for (const ch of chevrons) {
      const a = ch.userData.a + t * 4;
      const r = 1.32 - t * 0.1;
      ch.position.set(Math.cos(a) * r, 0.55 + t * 0.98, Math.sin(a) * r);
      ch.scale.setScalar(Math.max(0.01, 0.62 * popEnv(t)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleAgility(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const skyMat = ctx.flatMat(0x38bdf8, { roughness: 0.4 });
  const whiteMat = ctx.flatMat(0xe0f2fe, { roughness: 0.45, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const streaks = [];
  const sn = animOff ? 3 : 5;
  for (let i = 0; i < sn; i++) {
    const s = new THREE.Mesh(geos.chevron, i % 2 === 0 ? skyMat : whiteMat);
    s.userData = { a: (i / sn) * Math.PI * 2, y: 0.65 + (i % 3) * 0.34 };
    s.rotation.x = Math.PI * 0.5;
    root.add(s);
    streaks.push(s);
  }
  const ring = makeFlatRingMesh(THREE, geos, whiteMat);
  ring.position.y = 0.12;
  root.add(ring);
  const dur = 0.46 * durScale;
  ctx.add(root, dur, (t) => {
    ring.scale.setScalar(1.15 + t * 0.95);
    ring.rotation.z = t * 14;
    for (const s of streaks) {
      const a = s.userData.a + t * 16;
      s.position.set(Math.cos(a) * 1.32, s.userData.y, Math.sin(a) * 1.32);
      s.rotation.z = -a;
      s.scale.setScalar(Math.max(0.01, 0.78 * popEnv(t)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleMinimize(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const vioMat = ctx.flatMat(0xc084fc, { roughness: 0.48, side: THREE.DoubleSide });
  const ivoryMat = ctx.flatMat(0xf8fafc, { roughness: 0.5 });
  const wireMat = ctx.lineMat(0xd8b4fe, 0.9);
  const root = new THREE.Group();
  root.position.copy(fromC);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(geos.ringHex, i % 2 === 0 ? vioMat : ivoryMat);
    r.rotation.x = Math.PI * 0.5;
    r.position.y = (i - 1) * 0.28;
    root.add(r);
    rings.push(r);
  }
  const wire = new THREE.LineSegments(geos.ringEdge, wireMat);
  wire.rotation.x = Math.PI * 0.5;
  root.add(wire);
  const dur = 0.48 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      const shrink = Math.max(0.08, 1.45 - t * 1.32);
      for (let i = 0; i < rings.length; i++) {
        rings[i].scale.setScalar(shrink);
        rings[i].position.y = (i - 1) * 0.3 * (1 - t * 0.75);
      }
      wire.scale.setScalar(shrink * 1.1);
      wire.rotation.z = t * 9;
    },
    [wireMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSubstitute(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const greenMat = ctx.flatMat(0x22c55e, { roughness: 0.8 });
  const bellyMat = ctx.flatMat(0xfef3c7, { roughness: 0.82 });
  const eyeMat = ctx.flatMat(0x334155, { roughness: 0.82 });
  const puffMat = ctx.flatMat(0xe2e8f0, { roughness: 0.9 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const doll = new THREE.Group();
  const body = new THREE.Mesh(geos.icosa, greenMat);
  body.position.y = 0.42;
  body.scale.set(0.72, 0.82, 0.65);
  const belly = new THREE.Mesh(geos.shieldPlate, bellyMat);
  belly.position.set(0, 0.42, 0.28);
  belly.rotation.x = Math.PI * 0.5;
  belly.scale.set(0.55, 0.8, 0.65);
  const head = new THREE.Mesh(geos.icosa, greenMat);
  head.position.y = 0.92;
  head.scale.set(0.62, 0.54, 0.58);
  const snout = new THREE.Mesh(geos.icosa, greenMat);
  snout.position.set(0, 0.88, 0.26);
  snout.scale.set(0.32, 0.24, 0.34);
  const tail = new THREE.Mesh(geos.coneUnit, greenMat);
  tail.position.set(0, 0.25, -0.35);
  tail.rotation.x = -0.95;
  tail.scale.setScalar(0.55);
  doll.add(body, belly, head, snout, tail);

  for (const s of [-0.18, 0.18]) {
    const ear = new THREE.Mesh(geos.coneUnit, greenMat);
    ear.position.set(s * 0.95, 1.18, 0.02);
    ear.rotation.z = s > 0 ? -0.38 : 0.38;
    ear.scale.set(0.35, 0.42, 0.35);
    const eye = new THREE.Mesh(geos.octa, eyeMat);
    eye.position.set(s * 0.72, 0.98, 0.25);
    eye.scale.setScalar(0.08);
    const arm = new THREE.Mesh(geos.icosa, greenMat);
    arm.position.set(s * 1.9, 0.5, 0.06);
    arm.scale.set(0.24, 0.18, 0.18);
    const foot = new THREE.Mesh(geos.icosa, greenMat);
    foot.position.set(s * 1.25, 0.1, 0.12);
    foot.scale.set(0.26, 0.14, 0.32);
    doll.add(ear, eye, arm, foot);
  }
  root.add(doll);

  const puffs = [];
  const pn = animOff ? 4 : 6;
  for (let i = 0; i < pn; i++) {
    const p = new THREE.Mesh(geos.icosa, puffMat);
    p.userData = { a: (i / pn) * Math.PI * 2 };
    root.add(p);
    puffs.push(p);
  }
  const dur = 0.58 * durScale;
  ctx.add(root, dur, (t) => {
    doll.scale.setScalar(Math.max(0.01, popEnv(t) * 1.12));
    doll.rotation.y = t * 2.5;
    for (const p of puffs) {
      const r = 0.25 + t * 0.78;
      p.position.set(Math.cos(p.userData.a) * r, 0.2 + popEnv(t) * 0.25, Math.sin(p.userData.a) * r);
      p.scale.setScalar(Math.max(0.01, 0.32 * (1 - t * 0.65)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleMetronome(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const woodMat = ctx.flatMat(0x92400e, { roughness: 0.78 });
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.32, metalness: 0.65 });
  const faceMat = ctx.flatMat(0xfef3c7, { roughness: 0.65 });
  const root = new THREE.Group();
  root.position.copy(fromC).add(new THREE.Vector3(0, 0.52, 0));

  const pyramid = new THREE.Mesh(geos.pyramid, woodMat);
  pyramid.position.y = 0.42;
  const plate = new THREE.Mesh(geos.box, faceMat);
  plate.position.set(0, 0.36, 0.18);
  plate.scale.set(0.24, 0.56, 0.04);

  const armPivot = new THREE.Group();
  armPivot.position.set(0, 0.14, 0.22);
  const needle = new THREE.Mesh(geos.cyl, goldMat);
  needle.position.y = 0.32;
  needle.scale.set(0.32, 0.62, 0.32);
  const weight = new THREE.Mesh(geos.watchDisc, goldMat);
  weight.position.y = 0.46;
  weight.rotation.x = Math.PI * 0.5;
  weight.scale.setScalar(0.35);
  armPivot.add(needle, weight);

  const starL = new THREE.Mesh(geos.star, goldMat);
  starL.position.set(-0.48, 0.62, 0.12);
  const starR = new THREE.Mesh(geos.star, goldMat);
  starR.position.set(0.48, 0.62, 0.12);
  root.add(pyramid, plate, armPivot, starL, starR);

  const dur = 0.54 * durScale;
  ctx.add(root, dur, (t) => {
    armPivot.rotation.z = Math.sin(t * Math.PI * 4) * 0.68;
    starL.scale.setScalar(Math.max(0.01, Math.max(0, Math.sin(t * Math.PI * 4)) * 0.72));
    starR.scale.setScalar(Math.max(0.01, Math.max(0, -Math.sin(t * Math.PI * 4)) * 0.72));
    root.scale.setScalar(fadeOut(t, 0.78));
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleMimic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const goldMat = ctx.flatMat(0xfef08a, { roughness: 0.35, metalness: 0.4, transparent: true, opacity: 0.8 });
  const ringMat = ctx.flatMat(0xfbbf24, { roughness: 0.45, side: THREE.DoubleSide });
  const root = new THREE.Group();
  const prism = new THREE.Mesh(geos.icosa, goldMat);
  const qm = new THREE.Mesh(geos.questionMark, ringMat);
  qm.position.y = 0.48;
  qm.scale.setScalar(0.55);
  const ring = new THREE.Mesh(geos.ringHex, ringMat);
  root.add(prism, qm, ring);
  const dur = 0.52 * durScale;
  ctx.add(root, dur, (t) => {
    root.position.lerpVectors(toC, fromC, t);
    root.position.y += popEnv(t) * 0.48;
    prism.rotation.y = t * 8;
    ring.rotation.x = t * 6;
    root.scale.setScalar(Math.max(0.01, popEnv(t) * 1.05));
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleMirrormove(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const glassMat = ctx.flatMat(0xe0f2fe, { roughness: 0.22, metalness: 0.55, transparent: true, opacity: 0.78 });
  const beamMat = ctx.flatMat(0xf472b6, { roughness: 0.4 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const dist = Math.max(0.5, fromC.distanceTo(toC));
  const shield = new THREE.Mesh(geos.shieldPlate, glassMat);
  shield.position.copy(fromC);
  ctx.faceDir(shield, dir);
  shield.rotateX(Math.PI * 0.5);
  shield.scale.setScalar(1.45);
  const beam = new THREE.Mesh(geos.cyl, beamMat);
  beam.position.copy(fromC).lerp(toC, 0.5);
  ctx.faceDir(beam, dir);
  beam.rotateX(Math.PI * 0.5);
  beam.scale.set(0.9, dist, 0.9);
  root.add(shield, beam);
  const dur = 0.52 * durScale;
  ctx.add(root, dur, (t) => {
    const p = Math.max(0.01, popEnv(t));
    shield.scale.setScalar(1.45 * p);
    beam.scale.set(0.95 * p, dist, 0.95 * p);
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleTransform(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.55 });
  const lavMat = ctx.flatMat(0xd8b4fe, { roughness: 0.55 });
  const root = new THREE.Group();
  root.position.copy(fromC);
  const cubes = [];
  const n = animOff ? 5 : 8;
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(geos.box, i % 2 === 0 ? pinkMat : lavMat);
    c.userData = { a: (i / n) * Math.PI * 2, y0: -0.42 + (i % 4) * 0.28 };
    root.add(c);
    cubes.push(c);
  }
  const dur = 0.54 * durScale;
  ctx.add(root, dur, (t) => {
    const r = 1.28 * popEnv(t);
    for (const c of cubes) {
      const a = c.userData.a + t * 9;
      c.position.set(Math.cos(a) * r, c.userData.y0 + 0.25 + t * 0.45, Math.sin(a) * r);
      c.rotation.set(t * 7, a, t * 5);
      c.scale.setScalar(Math.max(0.01, 0.28 * popEnv(t)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleConversion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.4 });
  const magMat = ctx.flatMat(0xe879f9, { roughness: 0.4 });
  const root = new THREE.Group();
  root.position.copy(fromC);
  const polys = [];
  const n = animOff ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(i % 2 === 0 ? geos.octa : geos.shieldPlate, i % 2 === 0 ? cyanMat : magMat);
    p.userData = { a: (i / n) * Math.PI * 2 };
    root.add(p);
    polys.push(p);
  }
  const dur = 0.52 * durScale;
  ctx.add(root, dur, (t) => {
    for (const p of polys) {
      const a = p.userData.a + t * 8;
      p.position.set(Math.cos(a) * 1.3, 0.1 + Math.sin(t * 10 + a) * 0.32, Math.sin(a) * 1.3);
      p.rotation.set(t * 6, a, t * 8);
      p.scale.setScalar(Math.max(0.01, 0.4 * popEnv(t)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleGrowl(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const amberMat = ctx.flatMat(0xfde68a, { roughness: 0.65, side: THREE.DoubleSide, transparent: true, opacity: 0.85, dynamicOpacity: true });
  const noteMat = ctx.flatMat(0xfbbf24, { roughness: 0.6 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(geos.ringHex, amberMat);
    r.userData = { delay: i * 0.14 };
    root.add(r);
    rings.push(r);
  }
  const note = new THREE.Mesh(geos.note, noteMat);
  root.add(note);
  const dur = 0.48 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      for (const r of rings) {
        const lt = segProg(t, r.userData.delay, 0.68);
        r.visible = t >= r.userData.delay;
        r.position.lerpVectors(fromC, toC, lt);
        ctx.faceDir(r, dir);
        r.scale.setScalar(0.35 + lt * 0.95);
      }
      note.position.lerpVectors(fromC, toC, t);
      note.position.y += 0.35 + Math.sin(t * Math.PI * 2) * 0.14;
      amberMat.opacity = 0.85 * (1 - t);
    },
    [amberMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleRoar(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.58, side: THREE.DoubleSide, transparent: true, opacity: 0.85, dynamicOpacity: true });
  const orangeMat = ctx.flatMat(0xf97316, { roughness: 0.55, side: THREE.DoubleSide });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const cones = [];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(geos.tornadoRing, i % 2 === 0 ? crimMat : orangeMat);
    c.userData = { delay: i * 0.09 };
    root.add(c);
    cones.push(c);
  }
  const dur = 0.52 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      for (const c of cones) {
        const lt = segProg(t, c.userData.delay, 0.72);
        c.visible = t >= c.userData.delay;
        c.position.lerpVectors(fromC, toC, lt);
        ctx.faceDir(c, dir);
        c.rotateX(Math.PI * 0.5);
        c.scale.setScalar(0.45 + lt * 1.65);
      }
      crimMat.opacity = 0.85 * (1 - t);
    },
    [crimMat]
  );
  triggerShake(ctx, animOff ? 0.06 : 0.18, 0.24 * durScale);
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleScreech(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const limeMat = ctx.flatMat(0xa3e635, { roughness: 0.45 });
  const wireMat = ctx.lineMat(0xf8fafc, 0.9);
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const waves = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const z = new THREE.Mesh(geos.zigzag, limeMat);
    const w = new THREE.LineSegments(geos.ringEdge, wireMat);
    g.add(z, w);
    g.userData = { delay: i * 0.1 };
    root.add(g);
    waves.push(g);
  }
  const dur = 0.48 * durScale;
  ctx.add(
    root,
    dur,
    (t) => {
      for (const w of waves) {
        const lt = segProg(t, w.userData.delay, 0.68);
        w.visible = t >= w.userData.delay;
        w.position.lerpVectors(fromC, toC, lt);
        ctx.faceDir(w, dir);
        w.rotation.z = lt * 12;
        w.scale.setScalar(0.45 + lt * 1.15);
      }
    },
    [wireMat]
  );
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSupersonic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.4 });
  const purpMat = ctx.flatMat(0xa855f7, { roughness: 0.45 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const rings = [];
  const rn = animOff ? 3 : 5;
  for (let i = 0; i < rn; i++) {
    const r = new THREE.Mesh(getReticleGeo(geos), i % 2 === 0 ? cyanMat : purpMat);
    r.userData = { delay: i * 0.08, phase: i * 0.7 };
    root.add(r);
    rings.push(r);
  }
  const dur = 0.5 * durScale;
  const tmp = new THREE.Vector3();
  ctx.add(root, dur, (t) => {
    for (const r of rings) {
      const lt = segProg(t, r.userData.delay, 0.7);
      r.visible = t >= r.userData.delay;
      tmp.lerpVectors(fromC, toC, lt);
      r.position.set(tmp.x + Math.sin(lt * Math.PI * 3 + r.userData.phase) * 0.24, tmp.y, tmp.z);
      ctx.faceDir(r, dir);
      r.rotation.z = lt * 10;
      r.scale.setScalar(0.35 + lt * 0.85);
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleLeer(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const eyeMat = ctx.flatMat(0xef4444, { roughness: 0.48 });
  const browMat = ctx.flatMat(0x334155, { roughness: 0.82 });
  const beamMat = ctx.flatMat(0xf97316, { roughness: 0.55 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());
  const dist = Math.max(0.5, fromC.distanceTo(toC));
  const eyesAnchor = fromC.clone().addScaledVector(dir, 0.55).add(new THREE.Vector3(0, 0.28, 0));

  const eyePair = new THREE.Group();
  eyePair.position.copy(eyesAnchor);
  ctx.faceDir(eyePair, dir);
  for (const s of [-0.22, 0.22]) {
    const eye = new THREE.Mesh(geos.octa, eyeMat);
    eye.position.set(s, 0, 0);
    eye.scale.set(0.16, 0.12, 0.08);
    const brow = new THREE.Mesh(geos.box, browMat);
    brow.position.set(s, 0.12, 0.02);
    brow.rotation.z = s > 0 ? 0.35 : -0.35;
    brow.scale.set(0.24, 0.06, 0.06);
    eyePair.add(eye, brow);
  }
  const beams = [];
  for (const s of [-0.2, 0.2]) {
    const b = new THREE.Mesh(geos.cyl, beamMat);
    b.position.copy(fromC.clone().lerp(toC, 0.5)).add(new THREE.Vector3(s, 0.12, 0));
    ctx.faceDir(b, dir);
    b.rotateX(Math.PI * 0.5);
    b.scale.set(0.4, dist, 0.4);
    root.add(b);
    beams.push(b);
  }
  const lockRing = new THREE.Mesh(getReticleGeo(geos), eyeMat);
  lockRing.position.copy(toC);
  ctx.faceDir(lockRing, dir);
  root.add(eyePair, lockRing);
  const dur = 0.46 * durScale;
  ctx.add(root, dur, (t) => {
    const pop = Math.max(0.01, popEnv(t));
    eyePair.scale.setScalar(1.25 * pop);
    lockRing.rotation.z = t * 9;
    lockRing.scale.setScalar(Math.max(0.01, (1.45 - t * 0.55) * pop));
    for (const b of beams) b.scale.set(0.42 * pop, dist, 0.42 * pop);
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleGlare(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const skullMat = ctx.flatMat(0x581c87, { roughness: 0.65 });
  const eyeMat = ctx.flatMat(0xfacc15, { roughness: 0.42 });
  const stunMat = ctx.flatMat(0xfef08a, { roughness: 0.48 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());

  const hood = new THREE.Group();
  hood.position.copy(fromC).add(new THREE.Vector3(0, 0.35, 0));
  ctx.faceDir(hood, dir);
  const skull = new THREE.Mesh(getSkullGeo(geos), skullMat);
  skull.scale.set(0.85, 0.95, 0.7);
  hood.add(skull);
  for (const s of [-0.18, 0.18]) {
    const e = new THREE.Mesh(geos.octa, eyeMat);
    e.position.set(s, 0.05, 0.32);
    e.scale.set(0.14, 0.1, 0.08);
    hood.add(e);
  }
  const stunRing = new THREE.Mesh(getReticleGeo(geos), stunMat);
  stunRing.position.copy(toC);
  const zig = new THREE.Mesh(geos.zigzag, eyeMat);
  zig.position.copy(toC);
  root.add(hood, stunRing, zig);

  const dur = 0.5 * durScale;
  ctx.add(root, dur, (t) => {
    const pop = Math.max(0.01, popEnv(t));
    hood.scale.setScalar(pop);
    stunRing.rotation.z = t * 10;
    stunRing.scale.setScalar(0.5 + pop * 0.95);
    zig.rotation.z = t * 14;
    zig.scale.setScalar(0.75 * pop);
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSing(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const pinkMat = ctx.flatMat(0xf472b6, { roughness: 0.55 });
  const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.52 });
  const goldMat = ctx.flatMat(0xfde047, { roughness: 0.52 });
  const root = new THREE.Group();

  const notes = [];
  const nn = animOff ? 4 : 6;
  for (let i = 0; i < nn; i++) {
    const m = new THREE.Mesh(i % 2 === 0 ? geos.note : geos.doubleNote, i % 3 === 0 ? pinkMat : i % 3 === 1 ? cyanMat : goldMat);
    m.userData = { delay: i * 0.09, oy: ((i % 3) - 1) * 0.24 };
    root.add(m);
    notes.push(m);
  }
  const dur = 0.58 * durScale;
  const tmp = new THREE.Vector3();
  ctx.add(root, dur, (t) => {
    for (const n of notes) {
      const lt = segProg(t, n.userData.delay, 0.72);
      n.visible = t >= n.userData.delay;
      tmp.lerpVectors(fromC, toC, lt);
      n.position.set(tmp.x, tmp.y + n.userData.oy + Math.sin(lt * Math.PI * 3) * 0.24, tmp.z);
      n.rotation.y = lt * 4;
      n.scale.setScalar(Math.max(0.01, 0.85 * popEnv(lt)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleLovelykiss(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const lipMat = ctx.flatMat(0xfb7185, { roughness: 0.45 });
  const heartMat = ctx.flatMat(0xf43f5e, { roughness: 0.52 });
  const root = new THREE.Group();
  const dir = safeDir(fromC, toC, new THREE.Vector3());

  const lips = new THREE.Mesh(geos.lips, lipMat);
  const hearts = [];
  const hn = animOff ? 3 : 5;
  for (let i = 0; i < hn; i++) {
    const h = new THREE.Mesh(geos.heart, heartMat);
    h.userData = { a: (i / hn) * Math.PI * 2 };
    root.add(h);
    hearts.push(h);
  }
  root.add(lips);
  const dur = 0.54 * durScale;
  ctx.add(root, dur, (t) => {
    const travel = Math.min(1, t / 0.52);
    lips.position.lerpVectors(fromC, toC, travel);
    ctx.faceDir(lips, dir);
    lips.scale.setScalar(Math.max(0.01, (0.85 + Math.sin(travel * Math.PI) * 0.45) * fadeOut(t, 0.78)));
    const post = segProg(t, 0.45, 0.55);
    for (const h of hearts) {
      h.visible = t >= 0.45;
      const r = 0.22 + post * 0.75;
      h.position.set(toC.x + Math.cos(h.userData.a) * r, toC.y + post * 0.75, toC.z + Math.sin(h.userData.a) * r);
      h.scale.setScalar(Math.max(0.01, 0.75 * popEnv(post)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleDisable(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const steelMat = ctx.flatMat(0x94a3b8, { roughness: 0.35, metalness: 0.65 });
  const darkMat = ctx.flatMat(0x334155, { roughness: 0.82 });
  const redMat = ctx.flatMat(0xef4444, { roughness: 0.65 });
  const root = new THREE.Group();
  root.position.copy(toC);

  const padlock = new THREE.Group();
  const body = new THREE.Mesh(geos.box, steelMat);
  body.scale.set(0.54, 0.48, 0.22);
  const keyhole = new THREE.Mesh(geos.octa, darkMat);
  keyhole.position.set(0, -0.02, 0.12);
  keyhole.scale.set(0.12, 0.18, 0.08);
  const shackle = new THREE.Mesh(geos.lockShackle, steelMat);
  shackle.position.y = 0.22;
  padlock.add(body, keyhole, shackle);

  const barA = new THREE.Mesh(getCrossGeo(geos), redMat);
  barA.rotation.z = Math.PI * 0.25;
  barA.scale.set(0.14, 1.35, 0.14);
  const barB = new THREE.Mesh(getCrossGeo(geos), redMat);
  barB.rotation.z = -Math.PI * 0.25;
  barB.scale.set(0.14, 1.35, 0.14);
  root.add(padlock, barA, barB);

  const dur = 0.52 * durScale;
  ctx.add(root, dur, (t) => {
    const clamp = Math.min(1, t / 0.38);
    shackle.position.y = 0.22 + (1 - clamp) * 0.24;
    padlock.scale.setScalar(Math.max(0.01, (0.85 + Math.sin(t * Math.PI) * 0.35) * fadeOut(t, 0.78)));
    const xPop = Math.max(0.01, popEnv(segProg(t, 0.25, 0.75)));
    barA.scale.set(0.14, 1.35 * xPop, 0.14);
    barB.scale.set(0.14, 1.35 * xPop, 0.14);
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleHarden(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const chromeMat = ctx.flatMat(0xcbd5e1, { roughness: 0.28, metalness: 0.65 });
  const slateMat = ctx.flatMat(0x64748b, { roughness: 0.45, metalness: 0.5 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const plates = [];
  const pn = animOff ? 4 : 6;
  for (let i = 0; i < pn; i++) {
    const p = new THREE.Mesh(i % 2 === 0 ? geos.shieldPlate : geos.pyramid, i % 2 === 0 ? chromeMat : slateMat);
    p.userData = { a: (i / pn) * Math.PI * 2 };
    root.add(p);
    plates.push(p);
  }
  const dur = 0.5 * durScale;
  ctx.add(root, dur, (t) => {
    const lock = Math.min(1, t / 0.45);
    const r = 1.38 - lock * 0.14;
    for (const p of plates) {
      const a = p.userData.a + t * 2.5;
      p.position.set(Math.cos(a) * r, 0.85 + Math.sin(t * Math.PI) * 0.25, Math.sin(a) * r);
      p.lookAt(root.position.x, root.position.y + 0.85, root.position.z);
      p.rotateX(Math.PI * 0.5);
      p.scale.setScalar(Math.max(0.01, 0.88 * fadeOut(t, 0.78)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleWithdraw(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const shellMat = ctx.flatMat(0x0d9488, { roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.38, depthWrite: false });
  const rimMat = ctx.flatMat(0xfef3c7, { roughness: 0.65, side: THREE.DoubleSide });
  const frameMat = ctx.flatMat(0x2dd4bf, { roughness: 0.5 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const dome = new THREE.Mesh(geos.shellDome, shellMat);
  dome.scale.set(1.65, 1.45, 1.65);
  const rim = makeFlatRingMesh(THREE, geos, rimMat);
  rim.position.y = 0.08;
  const frame = new THREE.Mesh(geos.torusCoil, frameMat);
  frame.rotation.x = Math.PI * 0.5;
  frame.position.y = 0.62;
  frame.scale.setScalar(1.08);
  root.add(dome, rim, frame);
  const dur = 0.5 * durScale;
  ctx.add(root, dur, (t) => {
    const drop = Math.min(1, t / 0.35);
    dome.position.y = (1 - drop) * 0.85;
    dome.scale.setScalar(Math.max(0.01, 1.42 * fadeOut(t, 0.76)));
    frame.rotation.z = t * 5;
    frame.scale.setScalar(Math.max(0.01, 1.08 * fadeOut(t, 0.76)));
    rim.scale.setScalar(1.05 + t * 0.65);
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleDefensecurl(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const bronzeMat = ctx.flatMat(0xd97706, { roughness: 0.62 });
  const sandMat = ctx.flatMat(0xfde68a, { roughness: 0.68 });
  const root = new THREE.Group();
  root.position.copy(fromG).add(new THREE.Vector3(0, 0.82, 0));

  const bands = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(geos.torusCoil, i % 2 === 0 ? bronzeMat : sandMat);
    b.rotation.set(i * 0.9, i * 1.1, 0);
    root.add(b);
    bands.push(b);
  }
  const dur = 0.48 * durScale;
  ctx.add(root, dur, (t) => {
    const tighten = 1.12 - Math.min(1, t / 0.45) * 0.16;
    for (let i = 0; i < bands.length; i++) {
      bands[i].rotation.z = t * (8 + i * 2);
      bands[i].scale.setScalar(Math.max(0.01, tighten * fadeOut(t, 0.76)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleRecover(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const emeraldMat = ctx.flatMat(0x22c55e, { roughness: 0.45 });
  const whiteMat = ctx.flatMat(0xf0fdf4, { roughness: 0.48 });
  const root = new THREE.Group();
  root.position.copy(fromG);

  const crosses = [];
  const cn = animOff ? 3 : 5;
  for (let i = 0; i < cn; i++) {
    const grp = new THREE.Group();
    const h = new THREE.Mesh(getCrossGeo(geos), i % 2 === 0 ? emeraldMat : whiteMat);
    h.scale.set(0.32, 0.09, 0.09);
    const v = new THREE.Mesh(getCrossGeo(geos), i % 2 === 0 ? emeraldMat : whiteMat);
    v.scale.set(0.09, 0.32, 0.09);
    grp.add(h, v);
    grp.userData = { a: (i / cn) * Math.PI * 2, delay: i * 0.08 };
    root.add(grp);
    crosses.push(grp);
  }
  const dur = 0.56 * durScale;
  ctx.add(root, dur, (t) => {
    for (const c of crosses) {
      const lt = segProg(t, c.userData.delay, 0.8);
      const a = c.userData.a + lt * 4;
      c.visible = t >= c.userData.delay;
      c.position.set(Math.cos(a) * 0.65, 0.15 + lt * 1.45, Math.sin(a) * 0.65);
      c.rotation.y = lt * 6;
      c.scale.setScalar(Math.max(0.01, popEnv(lt)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleSoftboiled(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const shellMat = ctx.flatMat(0xfef9c3, { roughness: 0.65, side: THREE.DoubleSide });
  const yolkMat = ctx.flatMat(0xfacc15, { roughness: 0.5 });
  const heartMat = ctx.flatMat(0xf472b6, { roughness: 0.55 });
  const root = new THREE.Group();
  root.position.copy(fromC).add(new THREE.Vector3(0, 0.48, 0));

  const top = new THREE.Mesh(geos.eggHalfTop || geos.shellDome, shellMat);
  const bot = new THREE.Mesh(geos.eggHalfBot || geos.shellDome, shellMat);
  if (!geos.eggHalfBot) bot.rotation.x = Math.PI;
  const yolk = new THREE.Mesh(geos.icosa, yolkMat);
  yolk.scale.setScalar(0.36);
  const hearts = [];
  for (let i = 0; i < (animOff ? 2 : 4); i++) {
    const h = new THREE.Mesh(geos.heart, heartMat);
    h.userData = { a: (i / (animOff ? 2 : 4)) * Math.PI * 2 };
    root.add(h);
    hearts.push(h);
  }
  root.add(top, bot, yolk);
  const dur = 0.56 * durScale;
  ctx.add(root, dur, (t) => {
    const crack = segProg(t, 0.2, 0.65);
    top.position.y = 0.08 + crack * 0.45;
    top.rotation.z = crack * 0.35;
    bot.position.y = -0.08 - crack * 0.25;
    yolk.scale.setScalar(Math.max(0.01, 0.38 * popEnv(t)));
    for (const h of hearts) {
      const a = h.userData.a + t * 3;
      h.position.set(Math.cos(a) * (0.25 + crack * 0.55), 0.15 + crack * 0.72, Math.sin(a) * (0.25 + crack * 0.55));
      h.scale.setScalar(Math.max(0.01, 0.65 * popEnv(crack)));
    }
    root.scale.setScalar(fadeOut(t, 0.78));
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleRest(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const zMat = ctx.flatMat(0xbae6fd, { roughness: 0.62 });
  const pillowMat = ctx.flatMat(0xa5b4fc, { roughness: 0.75 });
  const root = new THREE.Group();
  root.position.copy(fromC);

  const ring = new THREE.Mesh(geos.torusCoil, pillowMat);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = -0.45;
  const zs = [];
  const zn = animOff ? 2 : 4;
  for (let i = 0; i < zn; i++) {
    const zGrp = new THREE.Group();
    const topBar = new THREE.Mesh(geos.box, zMat);
    topBar.position.y = 0.12;
    topBar.scale.set(0.24, 0.06, 0.06);
    const diag = new THREE.Mesh(geos.box, zMat);
    diag.rotation.z = 0.75;
    diag.scale.set(0.3, 0.06, 0.06);
    const botBar = new THREE.Mesh(geos.box, zMat);
    botBar.position.y = -0.12;
    botBar.scale.set(0.24, 0.06, 0.06);
    zGrp.add(topBar, diag, botBar);
    zGrp.userData = { delay: i * 0.14, ox: (i % 2 === 0 ? 1 : -1) * 0.22 };
    root.add(zGrp);
    zs.push(zGrp);
  }
  root.add(ring);
  const dur = 0.56 * durScale;
  ctx.add(root, dur, (t) => {
    ring.scale.setScalar(Math.max(0.01, 0.85 * popEnv(t)));
    for (const z of zs) {
      const lt = segProg(t, z.userData.delay, 0.75);
      z.visible = t >= z.userData.delay;
      z.position.set(z.userData.ox + Math.sin(lt * Math.PI * 2) * 0.14, 0.2 + lt * 1.15, 0);
      z.scale.setScalar(Math.max(0.01, (0.65 + lt * 0.45) * popEnv(lt)));
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

function handleFlash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const { THREE, geos } = ctx;
  if (phase !== 'status') return null;
  const goldMat = ctx.flatMat(0xfde047, { roughness: 0.45 });
  const creamMat = ctx.flatMat(0xfef9c3, { roughness: 0.5 });
  const root = new THREE.Group();
  root.position.copy(fromC).lerp(toC, 0.5);

  const star12 = new THREE.Mesh(geos.star12, goldMat);
  const core = new THREE.Mesh(geos.octa, creamMat);
  const rays = [];
  const rn = animOff ? 4 : 8;
  for (let i = 0; i < rn; i++) {
    const ray = new THREE.Mesh(geos.spire, i % 2 === 0 ? creamMat : goldMat);
    const a = (i / rn) * Math.PI * 2;
    ray.userData = { a };
    ray.rotation.z = a - Math.PI * 0.5;
    root.add(ray);
    rays.push(ray);
  }
  root.add(star12, core);
  const dur = 0.46 * durScale;
  ctx.add(root, dur, (t) => {
    const pop = Math.max(0.01, popEnv(t));
    star12.rotation.z = t * 5;
    star12.scale.setScalar(pop * 1.65);
    core.rotation.y = t * 8;
    core.scale.setScalar(pop * 0.72);
    for (const r of rays) {
      r.position.set(Math.cos(r.userData.a) * (0.25 + t * 0.65), Math.sin(r.userData.a) * (0.25 + t * 0.65), 0);
      r.scale.setScalar(pop * 0.85);
    }
  });
  return { handled: true, travelMs: Math.round(dur * 1000) };
}

// =============================================================================
// DISPATCH TABLE (110 MOVES)
// =============================================================================

const HANDLERS = {
  // 1. Fangs/Bite/Lick (5)
  bite: handleBite,
  crunch: handleCrunch,
  hyperfang: handleHyperfang,
  superfang: handleSuperfang,
  lick: handleLick,

  // 2. Pincers/Claws/Blades/Chops/Constrict (14)
  vicegrip: handleVicegrip,
  clamp: handleClamp,
  guillotine: handleGuillotine,
  crabhammer: handleCrabhammer,
  scratch: handleScratch,
  slash: handleSlash,
  cut: handleCut,
  furyswipes: handleFuryswipes,
  karatechop: handleKaratechop,
  doubleslap: handleDoubleslap,
  pound: handlePound,
  wrap: handleWrap,
  bind: handleBind,
  constrict: handleConstrict,

  // 3. Fists (7)
  megapunch: handleMegapunch,
  firepunch: handleFirepunch,
  icepunch: handleIcepunch,
  thunderpunch: handleThunderpunch,
  dizzypunch: handleDizzypunch,
  cometpunch: handleCometpunch,
  machpunch: handleMachpunch,

  // 4. Kicks (7)
  megakick: handleMegakick,
  highjumpkick: handleHighjumpkick,
  hijumpkick: handleHijumpkick,
  jumpkick: handleJumpkick,
  rollingkick: handleRollingkick,
  lowkick: handleLowkick,
  doublekick: handleDoublekick,

  // 5. Drills/Horns/Beaks/Needles (9)
  horndrill: handleHorndrill,
  drillpeck: handleDrillpeck,
  hornattack: handleHornattack,
  peck: handlePeck,
  furyattack: handleFuryattack,
  pinmissile: handlePinmissile,
  twineedle: handleTwineedle,
  spikecannon: handleSpikecannon,
  poisonsting: handlePoisonsting,

  // 6. Slams/Kinetic/Throws/Bones/Explosions (25)
  tackle: handleTackle,
  takedown: handleTakedown,
  doubleedge: handleDoubleedge,
  slam: handleSlam,
  strength: handleStrength,
  struggle: handleStruggle,
  thrash: handleThrash,
  rage: handleRage,
  bide: handleBide,
  counter: handleCounter,
  submission: handleSubmission,
  seismictoss: handleSeismictoss,
  stomp: handleStomp,
  bodyslam: handleBodyslam,
  headbutt: handleHeadbutt,
  skullbash: handleSkullbash,
  quickattack: handleQuickattack,
  boneclub: handleBoneclub,
  bonemerang: handleBonemerang,
  payday: handlePayday,
  barrage: handleBarrage,
  eggbomb: handleEggbomb,
  swift: handleSwift,
  explosion: handleExplosion,
  selfdestruct: handleSelfdestruct,

  // 7. Rock/Ground/Flying (11)
  rockthrow: handleRockthrow,
  rockslide: handleRockslide,
  earthquake: handleEarthquake,
  fissure: handleFissure,
  dig: handleDig,
  gust: handleGust,
  whirlwind: handleWhirlwind,
  razorwind: handleRazorwind,
  wingattack: handleWingattack,
  skyattack: handleSkyattack,
  fly: handleFly,

  // 8. Physical/Normal Status & Sound/Heal/Utility (32)
  swordsdance: handleSwordsdance,
  tailwhip: handleTailwhip,
  sandattack: handleSandattack,
  stringshot: handleStringshot,
  doubleteam: handleDoubleteam,
  splash: handleSplash,
  sharpen: handleSharpen,
  focusenergy: handleFocusenergy,
  agility: handleAgility,
  minimize: handleMinimize,
  substitute: handleSubstitute,
  metronome: handleMetronome,
  mimic: handleMimic,
  mirrormove: handleMirrormove,
  transform: handleTransform,
  conversion: handleConversion,
  growl: handleGrowl,
  roar: handleRoar,
  screech: handleScreech,
  supersonic: handleSupersonic,
  leer: handleLeer,
  glare: handleGlare,
  sing: handleSing,
  lovelykiss: handleLovelykiss,
  disable: handleDisable,
  harden: handleHarden,
  withdraw: handleWithdraw,
  defensecurl: handleDefensecurl,
  recover: handleRecover,
  softboiled: handleSoftboiled,
  rest: handleRest,
  flash: handleFlash,
};

export const PHYSICAL_KEYS = new Set(Object.keys(HANDLERS));

export function playPhysicalVfx(ctx, phase, key, fromG, fromC, toG, toC, durScale, animOff, opts = {}) {
  const fn = HANDLERS[key];
  if (!fn) return null;
  return fn(ctx, phase, fromG, fromC, toG, toC, durScale, animOff, opts);
}
