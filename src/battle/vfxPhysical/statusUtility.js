// Physical / normal status, sound, heal and utility.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  makeFlatRingMesh,
  getBoulderGeo,
  getDropGeo,
  getCrossGeo,
  getSkullGeo,
  getReticleGeo,
} from './shared.js';

// =============================================================================
// 8. PHYSICAL / NORMAL STATUS & SOUND / HEAL / UTILITY (32)
// =============================================================================

export function handleSwordsdance(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleTailwhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSandattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleStringshot(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDoubleteam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSplash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSharpen(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleFocusenergy(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleAgility(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleMinimize(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSubstitute(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleMetronome(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleMimic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleMirrormove(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleTransform(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleConversion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleGrowl(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRoar(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleScreech(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSupersonic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleLeer(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleGlare(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSing(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleLovelykiss(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDisable(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleHarden(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleWithdraw(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDefensecurl(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRecover(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSoftboiled(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRest(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleFlash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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
