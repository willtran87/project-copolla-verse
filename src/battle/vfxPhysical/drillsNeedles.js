// Drills / horns / beaks / needles.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  triggerPulse,
  getDropGeo,
  getFeatherGeo,
  getHornGeo,
} from './shared.js';

// =============================================================================
// 5. DRILLS / HORNS / BEAKS / NEEDLES (9)
// =============================================================================

export function handleHorndrill(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDrillpeck(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleHornattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handlePeck(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleFuryattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handlePinmissile(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleTwineedle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSpikecannon(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handlePoisonsting(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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
