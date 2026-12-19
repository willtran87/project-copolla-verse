// Slams / kinetic body attacks.
// Moved verbatim out of ../vfxPhysical.js; dispatched via the HANDLERS table in ../vfxPhysical.js.
import {
  popEnv,
  fadeOut,
  segProg,
  safeDir,
  triggerShake,
  buildLowPolyFist,
  makeFlatRingMesh,
  getClawGeo,
  getBoulderGeo,
  getFeatherGeo,
  getHornGeo,
} from './shared.js';

// =============================================================================
// 6. SLAMS / KINETIC / THROWS / BONES / EXPLOSIONS (25)
// =============================================================================

export function handleTackle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleTakedown(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleDoubleedge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleSlam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleStrength(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleStruggle(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleThrash(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleRage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleBide(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function handleCounter(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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
