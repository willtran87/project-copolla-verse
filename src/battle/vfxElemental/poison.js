// Poison and smoke.
// Moved verbatim out of ../vfxElemental.js; dispatched via the HANDLERS table in ../vfxElemental.js.
import {
  safeDir,
  posScalar,
  spawnGroundRing,
  windupOrigin,
  spawnMuzzleBurst,
  spawnConvergeWindup,
  spawnBurst,
} from './shared.js';

// ============================================================================
// 6. POISON & SMOKE (8): acid, sludge, sludgebomb, smog, poisongas, toxic, smokescreen, acidarmor
// ============================================================================

export function playAcid(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const acidMat = ctx.flatMat(0x84cc16, { roughness: 0.45 });
  const fizzMat = ctx.flatMat(0xd9f99d, { roughness: 0.55 });
  if (phase === 'windup') {
    spawnBurst(ctx, fromC, geos.drop || geos.icosa, [0x84cc16, 0xd9f99d], 4, 0.45, 0.4, 0.2 * durScale, 0.22, 5);
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const drops = [];
    const n = animOff ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(geos.drop || geos.icosa, i % 2 === 0 ? acidMat : fizzMat);
      d.userData = { delay: i * 0.04, sx: ((i % 3) - 1) * 0.22, sy: (Math.floor(i / 3) - 0.5) * 0.16 };
      root.add(d);
      drops.push(d);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const d of drops) {
          const lt = Math.min(1, Math.max(0, (t - d.userData.delay) / 0.72));
          d.position.lerpVectors(fromC, toC, lt);
          d.position.x += d.userData.sx * Math.sin(lt * Math.PI);
          d.position.y += d.userData.sy + Math.sin(lt * Math.PI) * 0.45;
          d.rotation.set(lt * 7, lt * 6, 0);
          d.scale.setScalar(posScalar(0.28 * Math.sin(lt * Math.PI)));
          d.visible = t >= d.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.06, 0));
    const pools = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(geos.shieldPlate, acidMat);
      const a = (i / 3) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
      root.add(p);
      pools.push(p);
    }
    const bubbles = [];
    const bCount = animOff ? 4 : 6;
    for (let i = 0; i < bCount; i++) {
      const b = new THREE.Mesh(geos.icosa, fizzMat);
      const a = (i / bCount) * Math.PI * 2;
      b.userData = { x: Math.cos(a) * 0.45, z: Math.sin(a) * 0.45, ph: i / bCount };
      root.add(b);
      bubbles.push(b);
    }
    ctx.add(
      root,
      0.42 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const p of pools) p.scale.set(1.1 + t * 0.4, posScalar(0.55 * pop), 1.1 + t * 0.4);
        for (const b of bubbles) {
          const lt = (t * 2 + b.userData.ph) % 1;
          b.position.set(b.userData.x, 0.08 + lt * 0.48, b.userData.z);
          b.scale.setScalar(posScalar(0.18 * Math.sin(lt * Math.PI)));
        }
      },
      []
    );
    spawnGroundRing(ctx, toG, 0x84cc16, 0.34, 0.68, 0.42 * durScale, 1.45);
    return { handled: true };
  }
  return null;
}

export function playSludge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const sludgeMat = ctx.flatMat(0x7e22ce, { roughness: 0.62 });
  const mireMat = ctx.flatMat(0x6b21a8, { roughness: 0.72 });
  if (phase === 'windup') {
    const clump = new THREE.Mesh(geos.icosa, sludgeMat);
    clump.position.copy(windupOrigin(THREE, fromC, safeDir(THREE, fromC, toC), 0.75));
    ctx.add(
      clump,
      0.22 * durScale,
      (t) => {
        clump.rotation.set(t * 5, t * 7, 0);
        clump.scale.setScalar(posScalar(0.55 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const globs = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Mesh(geos.icosa, i % 2 === 0 ? sludgeMat : mireMat);
      g.userData = { sx: ((i % 3) - 1) * 0.25, sz: (Math.floor(i / 3) - 0.5) * 0.25 };
      g.scale.setScalar(0.32);
      root.add(g);
      globs.push(g);
    }
    const dur = 0.36 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const g of globs) {
          g.position.lerpVectors(fromC, toC, t);
          g.position.x += g.userData.sx * Math.sin(t * Math.PI);
          g.position.y += Math.sin(t * Math.PI) * 0.45;
          g.rotation.x = t * 7;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.06, 0));
    const splats = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geos.icosa, i % 2 === 0 ? sludgeMat : mireMat);
      const a = (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      root.add(s);
      splats.push(s);
    }
    ctx.add(
      root,
      0.42 * durScale,
      (t) => {
        for (const s of splats) {
          s.scale.set(posScalar(0.45 * (0.65 + t * 0.65)), posScalar(0.14 * (1 - t * 0.45)), posScalar(0.45 * (0.65 + t * 0.65)));
        }
      },
      []
    );
    spawnBurst(ctx, toC, geos.drop || geos.octa, [0x9333ea, 0x581c87], 4, 0.85, 0.55, 0.36 * durScale, 0.25, 6);
    return { handled: true };
  }
  return null;
}

export function playSludgebomb(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const purpMat = ctx.flatMat(0x7e22ce, { roughness: 0.58 });
  const toxicMat = ctx.flatMat(0xa3e635, { roughness: 0.65 });
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.icosa, 0x7e22ce, 0xa3e635, 0.2 * durScale, 4, 0.48, 0.24);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xa3e635, 0x7e22ce, 0.22 * durScale, 0.65);
    const root = new THREE.Group();
    const bomb = new THREE.Group();
    const core = new THREE.Mesh(geos.icosa, purpMat);
    core.scale.setScalar(0.8);
    bomb.add(core);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(geos.coneUnit, toxicMat);
      const a = (i / 8) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.34, (i % 2 === 0 ? 0.16 : -0.16), Math.sin(a) * 0.34);
      sp.rotation.z = -Math.cos(a) * 1.1;
      sp.rotation.x = Math.sin(a) * 1.1;
      sp.scale.set(0.42, 0.54, 0.42);
      bomb.add(sp);
    }
    root.add(bomb);
    const trail = [];
    for (let i = 0; i < 4; i++) {
      const dr = new THREE.Mesh(geos.drop || geos.octa, i % 2 === 0 ? toxicMat : purpMat);
      dr.userData = { delay: i * 0.06, off: (i % 2 === 0 ? 1 : -1) * 0.16 };
      root.add(dr);
      trail.push(dr);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        bomb.position.lerpVectors(fromC, toC, t);
        bomb.position.y += Math.sin(t * Math.PI) * 0.85;
        bomb.rotation.set(t * 6, t * 8, 0);
        for (const dr of trail) {
          const lt = Math.min(1, Math.max(0, (t - dr.userData.delay) / 0.72));
          dr.position.lerpVectors(fromC, toC, lt);
          dr.position.y += Math.sin(lt * Math.PI) * 0.75;
          dr.position.x += dr.userData.off;
          dr.scale.setScalar(posScalar(0.24 * Math.sin(lt * Math.PI)));
          dr.visible = t >= dr.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG).add(new THREE.Vector3(0, 0.07, 0));
    const puddle = new THREE.Mesh(geos.shieldPlate, purpMat);
    const ring = new THREE.Mesh(geos.torusCoil, toxicMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.08;
    root.add(puddle, ring);
    const blobs = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(geos.icosa, i % 2 === 0 ? purpMat : toxicMat);
      const a = (i / n) * Math.PI * 2;
      b.userData = { a, r: 0.48 + (i % 3) * 0.24 };
      root.add(b);
      blobs.push(b);
    }
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        puddle.scale.set(1.55 + t * 0.55, posScalar(0.65 * pop), 1.55 + t * 0.55);
        ring.scale.setScalar(posScalar(0.55 + t * 1.35));
        for (const b of blobs) {
          b.position.set(Math.cos(b.userData.a) * b.userData.r * (0.3 + t), Math.sin(t * Math.PI) * 0.85, Math.sin(b.userData.a) * b.userData.r * (0.3 + t));
          b.scale.setScalar(posScalar(0.34 * (1 - t * 0.55)));
        }
      },
      []
    );
    return { handled: true };
  }
  return null;
}

export function playSmog(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const sootMat = ctx.flatMat(0x5b21b6, { roughness: 0.92 });
  const charMat = ctx.flatMat(0x475569, { roughness: 0.92 });
  const ashMat = ctx.flatMat(0xf97316, { roughness: 0.82 });
  if (phase === 'windup') {
    spawnBurst(ctx, windupOrigin(THREE, fromC, safeDir(THREE, fromC, toC), 0.65), geos.icosa, [0x5b21b6, 0x475569], 4, 0.45, 0.4, 0.22 * durScale, 0.24, 4);
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'status' || phase === 'impact') {
    const root = new THREE.Group();
    const puffs = [];
    const n = animOff ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? sootMat : charMat);
      const a = (i / n) * Math.PI * 2;
      p.userData = { a, h: (i % 3) * 0.24 };
      root.add(p);
      puffs.push(p);
    }
    const flecks = [];
    const fCount = animOff ? 4 : 8;
    for (let i = 0; i < fCount; i++) {
      const f = new THREE.Mesh(geos.octa, ashMat);
      const a = (i / fCount) * Math.PI * 2 + 0.3;
      f.userData = { a, h: (i % 4) * 0.2 };
      root.add(f);
      flecks.push(f);
    }
    const dur = 0.48 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        if (phase === 'travel') root.position.lerpVectors(fromC, toC, t);
        else root.position.copy(toC);
        const pop = Math.sin(t * Math.PI);
        for (const p of puffs) {
          const a = p.userData.a + t * 3.2;
          const r = 0.35 + t * 0.58;
          p.position.set(Math.cos(a) * r, -0.2 + p.userData.h + t * 0.45, Math.sin(a) * r);
          p.rotation.y = a;
          p.scale.setScalar(posScalar(0.42 * pop));
        }
        for (const f of flecks) {
          const a = f.userData.a - t * 6;
          f.position.set(Math.cos(a) * (0.28 + t * 0.45), -0.1 + f.userData.h + t * 0.65, Math.sin(a) * (0.28 + t * 0.45));
          f.rotation.set(t * 9, t * 7, 0);
          f.scale.setScalar(posScalar(0.14 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playPoisongas(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const canMat = ctx.flatMat(0x6b21a8, { roughness: 0.52 });
  const gasMatA = ctx.flatMat(0x9333ea, { roughness: 0.88, dynamicOpacity: true, transparent: true, opacity: 0.65, depthWrite: false });
  const gasMatB = ctx.flatMat(0xc084fc, { roughness: 0.88, dynamicOpacity: true, transparent: true, opacity: 0.56, depthWrite: false });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.75));
    ctx.faceDir(root, dir);
    for (const sx of [-0.36, 0.36]) {
      const can = new THREE.Mesh(geos.cyl, canMat);
      can.position.set(sx, 0.1, 0);
      can.scale.set(2.2, 0.42, 2.2);
      root.add(can);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.75 + Math.sin(t * Math.PI) * 0.4));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    const cans = [];
    for (const sx of [-0.45, 0.45]) {
      const can = new THREE.Mesh(geos.cyl, canMat);
      can.position.set(fromC.x + sx, fromC.y + 0.15, fromC.z);
      can.scale.set(2.0, 0.42, 2.0);
      root.add(can);
      cans.push(can);
    }
    const clouds = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(geos.icosa, i % 2 === 0 ? gasMatA : gasMatB);
      const a = (i / n) * Math.PI * 2;
      c.userData = { a, h: (i % 3) * 0.24 };
      root.add(c);
      clouds.push(c);
    }
    const ring = new THREE.Mesh(geos.torusCoil, canMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.copy(toC);
    root.add(ring);
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        gasMatA.opacity = 0.65 * pop;
        gasMatB.opacity = 0.56 * pop;
        for (const can of cans) can.scale.setScalar(posScalar(t < 0.45 ? 1 - t : 0.01));
        for (const c of clouds) {
          const a = c.userData.a + t * 3.5;
          const r = 0.35 + t * 0.62;
          c.position.set(toC.x + Math.cos(a) * r, toC.y - 0.15 + c.userData.h + t * 0.42, toC.z + Math.sin(a) * r);
          c.rotation.y = a;
          c.scale.setScalar(posScalar(0.42 * pop));
        }
        ring.scale.setScalar(posScalar(0.5 + t * 1.1));
      },
      [gasMatA, gasMatB]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playToxic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const skullMat = ctx.flatMat(0x6b21a8, { roughness: 0.55 });
  const boneMat = ctx.flatMat(0xe2e8f0, { roughness: 0.65 });
  const acidMat = ctx.flatMat(0xa3e635, { roughness: 0.52, emissive: 0x65a30d, emissiveIntensity: 0.14 });
  if (phase === 'windup') {
    spawnGroundRing(ctx, toG, 0xa3e635, 0.35, 0.68, 0.2 * durScale, 1.3);
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const emblem = new THREE.Group();
    emblem.position.y = 0.95;
    const skull = new THREE.Mesh(geos.skullDome || geos.icosa, skullMat);
    skull.scale.setScalar(0.75);
    const boneA = new THREE.Mesh(geos.crossBar || geos.box, boneMat);
    boneA.position.set(0, -0.32, 0);
    boneA.rotation.z = 0.65;
    boneA.scale.set(0.95, 0.16, 0.16);
    const boneB = new THREE.Mesh(geos.crossBar || geos.box, boneMat);
    boneB.position.set(0, -0.32, 0);
    boneB.rotation.z = -0.65;
    boneB.scale.set(0.95, 0.16, 0.16);
    emblem.add(skull, boneA, boneB);
    root.add(emblem);

    const rings = [];
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(geos.torusCoil, acidMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.y = 0.22 + i * 0.52;
      root.add(r);
      rings.push(r);
    }
    const drops = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(geos.drop || geos.octa, acidMat);
      const a = (i / n) * Math.PI * 2;
      d.userData = { a };
      root.add(d);
      drops.push(d);
    }
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        emblem.position.y = 0.65 + t * 0.72;
        emblem.rotation.y = t * 4;
        emblem.scale.setScalar(posScalar(1.05 * pop));
        for (let i = 0; i < rings.length; i++) {
          rings[i].rotation.z = t * 7 * (i === 0 ? 1 : -1);
          rings[i].scale.setScalar(posScalar((1.2 - i * 0.22) * pop));
        }
        for (const d of drops) {
          const a = d.userData.a + t * 5;
          d.position.set(Math.cos(a) * 0.72, 0.2 + t * 1.1, Math.sin(a) * 0.72);
          d.scale.setScalar(posScalar(0.24 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  if (phase === 'impact') {
    spawnGroundRing(ctx, toG, 0xa3e635, 0.4, 0.85, 0.36 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

export function playSmokescreen(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const darkMat = ctx.flatMat(0x475569, { roughness: 0.92 });
  const slateMat = ctx.flatMat(0x64748b, { roughness: 0.92 });
  if (phase === 'windup') {
    const pellet = new THREE.Mesh(geos.octa, darkMat);
    pellet.position.copy(windupOrigin(THREE, fromC, safeDir(THREE, fromC, toC), 0.75));
    ctx.add(
      pellet,
      0.22 * durScale,
      (t) => {
        pellet.rotation.set(t * 10, t * 12, 0);
        pellet.scale.setScalar(posScalar(0.32 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const clouds = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(geos.icosa, i % 2 === 0 ? darkMat : slateMat);
      const a = (i / n) * Math.PI * 2;
      c.userData = { a, r: 0.32 + (i % 3) * 0.2, y0: ((i % 3) - 1) * 0.26 };
      root.add(c);
      clouds.push(c);
    }
    const swirls = [];
    for (let i = 0; i < 2; i++) {
      const s = new THREE.Mesh(geos.tornadoRing, i === 0 ? darkMat : slateMat);
      s.position.y = -0.1 + i * 0.32;
      root.add(s);
      swirls.push(s);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const c of clouds) {
          const a = c.userData.a + t * 2.8;
          c.position.set(Math.cos(a) * (c.userData.r + t * 0.45), c.userData.y0 + t * 0.35, Math.sin(a) * (c.userData.r + t * 0.45));
          c.rotation.y = a;
          c.scale.setScalar(posScalar(0.46 * pop));
        }
        for (let i = 0; i < swirls.length; i++) {
          swirls[i].rotation.y = t * (i === 0 ? 5 : -6);
          swirls[i].scale.setScalar(posScalar(1.15 * pop));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 850) } : { handled: true };
  }
  return null;
}

export function playAcidarmor(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase !== 'status' && phase !== 'windup') return null;
  const gelMat = ctx.flatMat(0xa855f7, { roughness: 0.22, dynamicOpacity: true, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const slimeMat = ctx.flatMat(0x9333ea, { roughness: 0.32 });
  const root = new THREE.Group();
  root.position.copy(fromC);
  const dome = new THREE.Mesh(geos.shellDome, gelMat);
  dome.position.y = -0.18;
  root.add(dome);
  const drips = [];
  const n = animOff ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const d = new THREE.Mesh(geos.drop || geos.octa, slimeMat);
    const a = (i / n) * Math.PI * 2;
    d.userData = { a, y0: 0.55 - (i % 2) * 0.16 };
    root.add(d);
    drips.push(d);
  }
  const puddles = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(geos.shieldPlate, slimeMat);
    const a = (i / 4) * Math.PI * 2 + 0.3;
    p.position.set(Math.cos(a) * 0.58, fromG.y - fromC.y + 0.06, Math.sin(a) * 0.58);
    root.add(p);
    puddles.push(p);
  }
  ctx.add(
    root,
    0.54 * durScale,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      gelMat.opacity = 0.42 * pop;
      dome.scale.set(1.25 + Math.sin(t * 14) * 0.12, posScalar(1.65 - t * 0.48), 1.25 + Math.cos(t * 14) * 0.12);
      for (const d of drips) {
        d.position.set(Math.cos(d.userData.a) * 0.72, d.userData.y0 - t * 0.92, Math.sin(d.userData.a) * 0.72);
        d.scale.setScalar(posScalar(0.24 * pop));
      }
      for (const p of puddles) {
        p.scale.set(posScalar(0.65 + t * 0.55), posScalar(0.45 * pop), posScalar(0.65 + t * 0.55));
      }
    },
    [gelMat]
  );
  return { handled: true };
}
