// Rock / ground / flying.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  clamp01,
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  triggerPulse,
  makeFlatRingMesh,
  getBoulderGeo,
  getFeatherGeo,
} from './shared.js';

// =============================================================================
// 7. ROCK / GROUND / FLYING (11)
// =============================================================================

export function handleRockthrow(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRockslide(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleEarthquake(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleFissure(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDig(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleGust(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleWhirlwind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRazorwind(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleWingattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSkyattack(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleFly(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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
