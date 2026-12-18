const ELEMENTAL_LIST = [
  // 1. Fire (4)
  'ember',
  'flamethrower',
  'firespin',
  'fireblast',
  // 2. Water (6)
  'watergun',
  'hydropump',
  'bubble',
  'bubblebeam',
  'surf',
  'waterfall',
  // 3. Electric (5)
  'thundershock',
  'thunderbolt',
  'thunder',
  'thunderwave',
  'voltsurge',
  // 4. Ice (5)
  'icebeam',
  'blizzard',
  'aurorabeam',
  'mist',
  'haze',
  // 5. Grass & Spores & Drains (15)
  'vinewhip',
  'lotuswhip',
  'razorleaf',
  'petaldance',
  'solarbeam',
  'absorb',
  'megadrain',
  'gigadrain',
  'leechlife',
  'leechseed',
  'sleeppowder',
  'poisonpowder',
  'stunspore',
  'spore',
  'growth',
  // 6. Poison & Smoke (8)
  'acid',
  'sludge',
  'sludgebomb',
  'smog',
  'poisongas',
  'toxic',
  'smokescreen',
  'acidarmor',
  // 7. Psychic & Ghost & Utility (15)
  'confusion',
  'psybeam',
  'psychic',
  'psywave',
  'hypnosis',
  'nightshade',
  'dreameater',
  'confuseray',
  'shadowball',
  'meditate',
  'amnesia',
  'barrier',
  'reflect',
  'lightscreen',
  'teleport',
  // 8. Dragon & Heavy Beams (8)
  'hyperbeam',
  'sonicboom',
  'triattack',
  'dragonrage',
  'dragonbreath',
  'dracopulse',
  'outrage',
  'twister',
];

export const ELEMENTAL_KEYS = new Set(ELEMENTAL_LIST);

function safeDir(THREE, from, to) {
  const d = new THREE.Vector3().subVectors(to, from);
  if (d.lengthSq() < 1e-6) d.set(0, 0, 1);
  else d.normalize();
  return d;
}

function safeDist(from, to, min = 0.6) {
  return Math.max(min, from.distanceTo(to));
}

function posScalar(v) {
  return Math.max(0.01, v);
}

function spawnGroundRing(ctx, pos, color, rInner, rOuter, dur, maxScale = 1.65, spin = 0) {
  const ring = ctx.makeGroundRing(color, rInner, rOuter);
  ring.position.copy(pos);
  ring.position.y += 0.03;
  ctx.add(
    ring,
    dur,
    (t) => {
      const s = 0.35 + t * maxScale;
      const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1;
      ring.scale.setScalar(posScalar(s * fade));
      if (spin !== 0) ring.rotation.z = t * spin;
    },
    []
  );
}

function windupOrigin(THREE, fromC, dir, dist = 0.65) {
  return new THREE.Vector3().copy(fromC).addScaledVector(dir, dist);
}

function spawnMuzzleBurst(ctx, fromC, dir, colorA, colorB, dur = 0.2, scale = 0.58) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const matA = ctx.flatMat(colorA, { roughness: 0.58 });
  const matB = ctx.flatMat(colorB, { roughness: 0.55, side: THREE.DoubleSide });
  const root = new THREE.Group();
  root.position.copy(fromC);
  ctx.faceDir(root, dir);
  const star = new THREE.Mesh(geos.star, matA);
  star.position.z = 0.1;
  const ring = new THREE.Mesh(geos.ringHex, matB);
  ring.position.z = 0.16;
  const spikes = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? matA : matB);
    const a = (i / 4) * Math.PI * 2 + 0.35;
    sp.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.12);
    sp.rotation.z = a - Math.PI * 0.5;
    sp.rotation.x = 0.42;
    root.add(sp);
    spikes.push(sp);
  }
  root.add(star, ring);
  ctx.add(
    root,
    dur,
    (t) => {
      const pop = Math.sin(t * Math.PI);
      star.rotation.z = t * 12;
      star.scale.setScalar(posScalar(scale * 0.92 * pop));
      ring.rotation.z = -t * 9;
      ring.scale.setScalar(posScalar(scale * (0.55 + t * 0.55) * pop));
      for (const s of spikes) s.scale.setScalar(posScalar(scale * 0.45 * pop));
    },
    []
  );
}

function spawnConvergeWindup(ctx, pos, dir, geo, colorA, colorB, dur, count = 4, radius = 0.54, scale = 0.28) {
  const THREE = ctx.THREE;
  const matA = ctx.flatMat(colorA, { roughness: 0.72 });
  const matB = ctx.flatMat(colorB, { roughness: 0.72 });
  const root = new THREE.Group();
  root.position.copy(windupOrigin(THREE, pos, dir, 0.55));
  ctx.faceDir(root, dir);
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, i % 2 === 0 ? matA : matB);
    m.userData = { a: (i / count) * Math.PI * 2 };
    root.add(m);
    items.push(m);
  }
  ctx.add(
    root,
    dur,
    (t) => {
      const r = radius * (1 - t * 0.82);
      const pop = Math.sin(t * Math.PI);
      for (const m of items) {
        const a = m.userData.a + t * 9;
        m.position.set(Math.cos(a) * r, Math.sin(a) * r, t * 0.26);
        m.rotation.set(t * 6, t * 8, a);
        m.scale.setScalar(posScalar(scale * (0.45 + pop * 0.7)));
      }
    },
    []
  );
}

function spawnBurst(ctx, pos, geo, colors, count, spread, rise, dur, scale = 0.26, spin = 7) {
  const THREE = ctx.THREE;
  const mats = colors.map((c) => ctx.flatMat(c, { roughness: 0.72 }));
  const root = new THREE.Group();
  root.position.copy(pos);
  const shards = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mats[i % mats.length]);
    const a = (i / count) * Math.PI * 2;
    m.userData = {
      dx: Math.cos(a) * spread * (0.75 + (i % 3) * 0.22),
      dz: Math.sin(a) * spread * (0.75 + (i % 3) * 0.22),
      dy: rise * (0.65 + (i % 2) * 0.45),
    };
    root.add(m);
    shards.push(m);
  }
  ctx.add(
    root,
    dur,
    (t) => {
      for (const s of shards) {
        s.position.set(s.userData.dx * t, Math.sin(t * Math.PI) * s.userData.dy, s.userData.dz * t);
        s.rotation.set(t * spin, t * spin * 0.7, t * spin * 0.5);
        s.scale.setScalar(posScalar(scale * (1 - t * 0.72)));
      }
    },
    []
  );
}

// ============================================================================
// 1. FIRE (4): ember, flamethrower, firespin, fireblast
// ============================================================================

function playEmber(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playFlamethrower(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playFirespin(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playFireblast(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playWatergun(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playHydropump(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playBubble(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playBubblebeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSurf(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playWaterfall(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// ============================================================================
// 3. ELECTRIC (5): thundershock, thunderbolt, thunder, thunderwave, voltsurge
// ============================================================================

function playThundershock(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const boltMat = ctx.flatMat(0xfacc15, { roughness: 0.65, emissive: 0xca8a04, emissiveIntensity: 0.14 });
  const sparkMat = ctx.flatMat(0xfef08a, { roughness: 0.55 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.72));
    ctx.faceDir(root, dir);
    const arcs = [];
    for (const s of [-0.48, 0.48]) {
      const z = new THREE.Mesh(geos.zigzag, boltMat);
      z.position.set(s, 0.12, 0);
      z.scale.setScalar(0.42);
      root.add(z);
      arcs.push(z);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        for (let i = 0; i < arcs.length; i++) {
          arcs[i].rotation.z = t * 14 * (i === 0 ? 1 : -1);
          arcs[i].scale.setScalar(posScalar(0.48 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfef08a, 0xfacc15, 0.22 * durScale, 0.56);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const arcs = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const a = new THREE.Mesh(i % 2 === 1 ? geos.bolt : geos.zigzag, i % 2 === 0 ? boltMat : sparkMat);
      a.userData = { sx: (i - (n - 1) * 0.5) * 0.18, sy: (i % 2 === 0 ? 0.15 : -0.14) };
      a.rotation.y = Math.PI * 0.5;
      a.scale.set(dist * 0.94, 0.58, 0.58);
      root.add(a);
      arcs.push(a);
    }
    const dur = 0.26 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (let i = 0; i < arcs.length; i++) {
          const j = Math.sin(t * 48 + i * 2.1) * 0.14;
          arcs[i].position.set(arcs[i].userData.sx + j, arcs[i].userData.sy - j, 0);
          arcs[i].rotation.x = t * 16 * (i % 2 === 0 ? 1 : -1);
          arcs[i].scale.set(dist * 0.94, posScalar(0.6 * pop), posScalar(0.6 * pop));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.zigzag, [0xfacc15, 0xfef08a], animOff ? 4 : 6, 0.85, 0.62, 0.28 * durScale, 0.45, 12);
    spawnGroundRing(ctx, toG, 0xeab308, 0.24, 0.46, 0.28 * durScale, 1.25);
    return { handled: true };
  }
  return null;
}

function playThunderbolt(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const boltMat = ctx.flatMat(0xeab308, { roughness: 0.62, emissive: 0xca8a04, emissiveIntensity: 0.15 });
  const tipMat = ctx.flatMat(0xfef9c3, { roughness: 0.55 });
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.bolt, 0xfacc15, 0xfef9c3, 0.2 * durScale, 3, 0.54, 0.36);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xfef9c3, 0xeab308, 0.24 * durScale, 0.78);
    const root = new THREE.Group();
    // Sky-to-target golden lightning spear (3-blade interlocking core)
    const spear = new THREE.Group();
    spear.position.copy(toC).add(new THREE.Vector3(0, 1.15, 0));
    const boltA = new THREE.Mesh(geos.bolt, boltMat);
    boltA.scale.set(1.1, 1.9, 1.1);
    const boltB = new THREE.Mesh(geos.bolt, tipMat);
    boltB.rotation.y = Math.PI * 0.5;
    boltB.scale.set(0.85, 1.8, 0.85);
    const boltC = new THREE.Mesh(geos.bolt, boltMat);
    boltC.rotation.y = Math.PI * 0.25;
    boltC.scale.set(0.8, 1.7, 0.8);
    const tip = new THREE.Mesh(geos.spire, tipMat);
    tip.position.y = -0.35;
    tip.rotation.x = Math.PI;
    tip.scale.set(1.15, 1.25, 1.15);
    spear.add(boltA, boltB, boltC, tip);
    root.add(spear);

    // 3 bridging zigzag arcs from caster
    const bridges = [];
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(geos.zigzag, i === 1 ? boltMat : tipMat);
      br.position.copy(fromC).lerp(toC, 0.5);
      br.position.y += (i - 1) * 0.16;
      ctx.faceDir(br, dir);
      br.rotateY(Math.PI * 0.5);
      br.scale.set(dist * 0.92, 0.65, 0.65);
      root.add(br);
      bridges.push(br);
    }

    const dur = 0.3 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const drop = Math.min(1, t / 0.35);
        spear.position.y = toC.y + 1.15 + (1 - drop) * 1.4;
        spear.rotation.y = t * 10;
        const fade = t > 0.7 ? Math.max(0.01, (1 - t) / 0.3) : 1;
        spear.scale.setScalar(posScalar(fade));
        const bPop = posScalar(0.65 * Math.sin(t * Math.PI));
        for (let i = 0; i < bridges.length; i++) {
          bridges[i].rotation.x = t * 14 * (i % 2 === 0 ? 1 : -1);
          bridges[i].scale.set(dist * 0.92, bPop, bPop);
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const n = animOff ? 5 : 8;
    const spikes = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(i % 2 === 0 ? geos.bolt : geos.fang, i % 2 === 0 ? boltMat : tipMat);
      const a = (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.68, 0.25, Math.sin(a) * 0.68);
      s.rotation.z = -Math.cos(a) * 0.55;
      s.rotation.x = Math.sin(a) * 0.55;
      root.add(s);
      spikes.push(s);
    }
    ctx.add(
      root,
      0.38 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const s of spikes) s.scale.setScalar(posScalar(0.9 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xeab308, 0.38, 0.85, 0.38 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

function playThunder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const cloudMat = ctx.flatMat(0x475569, { roughness: 0.92 });
  const anvilMat = ctx.flatMat(0x3b4252, { roughness: 0.92 });
  const boltMat = ctx.flatMat(0xfacc15, { roughness: 0.62, emissive: 0xca8a04, emissiveIntensity: 0.16 });
  const flashMat = ctx.flatMat(0xfef9c3, { roughness: 0.55 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const cloud = new THREE.Group();
    cloud.position.copy(windupOrigin(THREE, fromC, dir, 0.55)).add(new THREE.Vector3(0, 1.55, 0));
    for (const [x, y, z, s] of [
      [0, 0.1, 0, 0.72],
      [-0.4, 0, 0.1, 0.52],
      [0.4, 0, -0.1, 0.52],
    ]) {
      const p = new THREE.Mesh(geos.icosa, cloudMat);
      p.position.set(x, y, z);
      p.scale.set(s * 1.25, s * 0.65, s);
      cloud.add(p);
    }
    const z = new THREE.Mesh(geos.zigzag, boltMat);
    z.position.y = -0.35;
    z.scale.setScalar(0.5);
    cloud.add(z);
    ctx.add(
      cloud,
      0.22 * durScale,
      (t) => {
        cloud.scale.setScalar(posScalar(0.5 + Math.sin(t * Math.PI) * 0.45));
        z.rotation.y = t * 14;
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const anvil = new THREE.Group();
    anvil.position.set(0, 2.95, 0);
    const shelf = new THREE.Mesh(geos.box, anvilMat);
    shelf.scale.set(2.35, 0.42, 1.65);
    anvil.add(shelf);
    for (const [cx, cy, cz, cs] of [
      [0, 0.25, 0, 0.98],
      [-0.62, 0.05, 0.18, 0.72],
      [0.62, 0.05, -0.16, 0.72],
      [-0.25, 0.38, -0.22, 0.65],
      [0.28, 0.35, 0.22, 0.65],
    ]) {
      const puff = new THREE.Mesh(geos.icosa, cx === 0 ? anvilMat : cloudMat);
      puff.position.set(cx, cy, cz);
      puff.scale.set(cs * 1.25, cs * 0.68, cs);
      anvil.add(puff);
    }
    root.add(anvil);

    // Giant 7-fork skybolt + crackling zigzags
    const bolts = [];
    const mainBolt = new THREE.Mesh(geos.bolt, boltMat);
    mainBolt.position.set(0, 1.48, 0);
    mainBolt.scale.set(1.4, 2.3, 1.4);
    root.add(mainBolt);
    bolts.push(mainBolt);
    for (let i = 0; i < 6; i++) {
      const fork = new THREE.Mesh(i % 3 === 2 ? geos.zigzag : geos.bolt, i % 2 === 0 ? flashMat : boltMat);
      const a = (i / 6) * Math.PI * 2 + 0.35;
      fork.position.set(Math.cos(a) * 0.48, 1.18 + (i % 2) * 0.25, Math.sin(a) * 0.48);
      fork.rotation.z = -Math.cos(a) * 0.42;
      fork.rotation.x = Math.sin(a) * 0.42;
      fork.scale.set(0.82, 1.55, 0.82);
      root.add(fork);
      bolts.push(fork);
    }

    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const j = Math.sin(t * 50) * 0.04;
        for (let i = 0; i < bolts.length; i++) {
          bolts[i].rotation.y = j * (i % 2 === 0 ? 1.5 : -1.5);
        }
        const fade = t > 0.74 ? Math.max(0.01, (1 - t) / 0.26) : 1;
        root.scale.setScalar(posScalar(fade));
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnGroundRing(ctx, toG, 0xfacc15, 0.55, 1.12, 0.48 * durScale, 1.95);
    spawnGroundRing(ctx, toG, 0x475569, 0.32, 0.7, 0.48 * durScale, 1.65);
    spawnBurst(ctx, toG, geos.boulder || geos.octa, [0x475569, 0xfacc15], animOff ? 5 : 8, 1.45, 0.95, 0.46 * durScale, 0.3, 8);
    return { handled: true };
  }
  return null;
}

function playThunderwave(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const ringMat = ctx.flatMat(0xfacc15, { roughness: 0.62, side: THREE.DoubleSide });
  const arcMat = ctx.flatMat(0xfef08a, { roughness: 0.58 });
  if (phase === 'windup') {
    const halo = new THREE.Mesh(geos.ringHex, ringMat);
    halo.position.copy(fromC);
    halo.rotation.x = Math.PI * 0.5;
    ctx.add(
      halo,
      0.2 * durScale,
      (t) => {
        halo.rotation.z = t * 12;
        halo.scale.setScalar(posScalar(0.5 + Math.sin(t * Math.PI) * 0.75));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'status') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const cageA = new THREE.Mesh(geos.torusCoil, ringMat);
    cageA.rotation.x = Math.PI * 0.42;
    const cageB = new THREE.Mesh(geos.torusCoil, arcMat);
    cageB.rotation.z = Math.PI * 0.42;
    const hexCage = new THREE.Mesh(geos.ringEdge, arcMat);
    hexCage.rotation.x = Math.PI * 0.5;
    root.add(cageA, cageB, hexCage);
    const arcs = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const z = new THREE.Mesh(geos.zigzag, i % 2 === 0 ? ringMat : arcMat);
      const a = (i / n) * Math.PI * 2;
      z.position.set(Math.cos(a) * 0.68, (i % 2 === 0 ? 0.25 : -0.25), Math.sin(a) * 0.68);
      z.rotation.y = -a;
      z.scale.setScalar(0.46);
      root.add(z);
      arcs.push(z);
    }
    const dur = 0.48 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const clamp = Math.sin(t * Math.PI);
        cageA.rotation.y = t * 9;
        cageB.rotation.x = -t * 9;
        hexCage.rotation.z = t * 7;
        const sc = 1.35 - Math.min(1, t * 2) * 0.35;
        cageA.scale.setScalar(posScalar(sc * clamp));
        cageB.scale.setScalar(posScalar(sc * clamp));
        hexCage.scale.setScalar(posScalar(1.25 * clamp));
        for (let i = 0; i < arcs.length; i++) {
          arcs[i].rotation.z = Math.sin(t * 36 + i) * 0.55;
          arcs[i].scale.setScalar(posScalar(0.48 * clamp));
        }
      },
      []
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  if (phase === 'impact') {
    spawnGroundRing(ctx, toG, 0xfacc15, 0.35, 0.72, 0.3 * durScale, 1.45, 8);
    return { handled: true };
  }
  return null;
}

function playVoltsurge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const goldMat = ctx.flatMat(0xfacc15, { roughness: 0.58, emissive: 0xca8a04, emissiveIntensity: 0.14 });
  const cyanMat = ctx.flatMat(0x38bdf8, { roughness: 0.45 });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    const coils = [];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(geos.torusCoil, i === 1 ? cyanMat : goldMat);
      c.position.z = i * 0.24;
      c.scale.setScalar(0.75 - i * 0.12);
      root.add(c);
      coils.push(c);
    }
    const core = new THREE.Mesh(geos.octa, cyanMat);
    core.position.z = 0.24;
    root.add(core);
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        core.rotation.set(t * 10, t * 12, 0);
        core.scale.setScalar(posScalar(0.32 * Math.sin(t * Math.PI)));
        for (let i = 0; i < coils.length; i++) {
          coils[i].rotation.z = t * 12 * (i % 2 === 0 ? 1 : -1);
          coils[i].scale.setScalar(posScalar((0.68 - i * 0.12) * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const trident = new THREE.Group();
    ctx.faceDir(trident, dir);
    const centerBolt = new THREE.Mesh(geos.bolt, goldMat);
    centerBolt.rotation.x = Math.PI * 0.5;
    centerBolt.scale.set(0.85, 1.45, 0.85);
    trident.add(centerBolt);
    for (const sx of [-0.34, 0.34]) {
      const prong = new THREE.Mesh(geos.spire, cyanMat);
      prong.rotation.x = Math.PI * 0.5;
      prong.position.set(sx, 0, -0.1);
      prong.scale.set(0.75, 1.15, 0.75);
      trident.add(prong);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(geos.ringHex, i % 2 === 0 ? cyanMat : goldMat);
      ring.position.z = -0.25 - i * 0.25;
      ring.scale.setScalar(0.65 - i * 0.1);
      trident.add(ring);
    }
    root.add(trident);
    const dur = 0.3 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        trident.position.lerpVectors(fromC, toC, t);
        trident.rotation.z = t * 10;
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.zigzag, [0xfacc15, 0x38bdf8], animOff ? 4 : 6, 1.25, 0.85, 0.38 * durScale, 0.45, 11);
    spawnGroundRing(ctx, toG, 0x38bdf8, 0.42, 0.85, 0.38 * durScale, 1.75);
    spawnGroundRing(ctx, toG, 0xfacc15, 0.25, 0.5, 0.38 * durScale, 1.5);
    return { handled: true };
  }
  return null;
}

// ============================================================================
// 4. ICE (5): icebeam, blizzard, aurorabeam, mist, haze
// ============================================================================

function playIcebeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const iceMat = ctx.flatMat(0x22d3ee, { roughness: 0.28 });
  const jacketMat = ctx.flatMat(0x7dd3fc, { roughness: 0.28, transparent: true, opacity: 0.34, depthWrite: false });
  const tipMat = ctx.flatMat(0xe0f2fe, { roughness: 0.25 });
  if (phase === 'windup') {
    const flake = new THREE.Mesh(geos.snowflake || geos.star, tipMat);
    flake.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(flake, dir);
    ctx.add(
      flake,
      0.2 * durScale,
      (t) => {
        flake.rotation.z = t * 10;
        flake.scale.setScalar(posScalar(0.65 * Math.sin(t * Math.PI)));
      },
      []
    );
    spawnConvergeWindup(ctx, fromC, dir, geos.octa, 0x22d3ee, 0xe0f2fe, 0.2 * durScale, 3, 0.44, 0.16);
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xe0f2fe, 0x22d3ee, 0.2 * durScale, 0.56);
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC).lerp(toC, 0.5);
    ctx.faceDir(root, dir);
    const beam = new THREE.Mesh(geos.cyl, tipMat);
    beam.rotation.x = Math.PI * 0.5;
    const jacket = new THREE.Mesh(geos.cyl, jacketMat);
    jacket.rotation.x = Math.PI * 0.5;
    root.add(beam, jacket);
    const ribs = [];
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? (geos.snowflake || geos.star) : geos.zigzag, i % 2 === 0 ? tipMat : iceMat);
      r.position.z = ((i + 0.5) / n - 0.5) * dist;
      root.add(r);
      ribs.push(r);
    }
    const shards = [];
    const sCount = animOff ? 4 : 6;
    for (let i = 0; i < sCount; i++) {
      const sh = new THREE.Mesh(geos.octa, tipMat);
      sh.userData = { ph: i / sCount, a: i * 1.3 };
      root.add(sh);
      shards.push(sh);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const p = Math.sin(t * Math.PI);
        beam.scale.set(posScalar(1.7 * p), dist, posScalar(1.7 * p));
        jacket.scale.set(posScalar(2.6 * p), dist, posScalar(2.6 * p));
        for (let i = 0; i < ribs.length; i++) {
          ribs[i].rotation.z = t * 9 * (i % 2 === 0 ? 1 : -1);
          ribs[i].scale.setScalar(posScalar(0.48 * p));
        }
        for (const sh of shards) {
          const z = ((sh.userData.ph + t * 1.5) % 1 - 0.5) * dist;
          const a = sh.userData.a + t * 11;
          sh.position.set(Math.cos(a) * 0.24, Math.sin(a) * 0.24, z);
          sh.rotation.set(t * 9, t * 7, 0);
          sh.scale.setScalar(posScalar(0.16 * p));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const spires = [];
    const n = animOff ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Mesh(geos.spire, i % 2 === 0 ? iceMat : tipMat);
      const a = (i / n) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      sp.rotation.z = -Math.cos(a) * 0.24;
      sp.rotation.x = Math.sin(a) * 0.24;
      sp.userData = { h: 0.95 + (i % 3) * 0.24 };
      root.add(sp);
      spires.push(sp);
    }
    ctx.add(
      root,
      0.52 * durScale,
      (t) => {
        const pop = Math.min(1, t / 0.24);
        const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1;
        for (const sp of spires) sp.scale.set(posScalar(fade), posScalar(sp.userData.h * pop * fade), posScalar(fade));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0x22d3ee, 0.35, 0.72, 0.48 * durScale, 1.55);
    return { handled: true };
  }
  return null;
}

function playBlizzard(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const iceMat = ctx.flatMat(0x38bdf8, { roughness: 0.32, side: THREE.DoubleSide });
  const snowMat = ctx.flatMat(0xf0f9ff, { roughness: 0.65 });
  if (phase === 'windup') {
    const gale = new THREE.Mesh(geos.tornadoRing, iceMat);
    gale.position.copy(fromG).add(new THREE.Vector3(0, 0.45, 0));
    ctx.add(
      gale,
      0.2 * durScale,
      (t) => {
        gale.rotation.y = t * 12;
        gale.scale.setScalar(posScalar(0.65 + Math.sin(t * Math.PI) * 0.42));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const dir = safeDir(THREE, fromC, toC);
    const dist = safeDist(fromC, toC);
    spawnMuzzleBurst(ctx, fromC, dir, 0xf0f9ff, 0x38bdf8, 0.26 * durScale, 0.85);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const flakes = [];
    const n = animOff ? 8 : 14;
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(i % 2 === 0 ? (geos.snowflake || geos.star) : geos.octa, i % 2 === 0 ? snowMat : iceMat);
      f.userData = {
        delay: i * 0.025,
        sx: ((i % 3) - 1) * 0.58,
        sy: (Math.floor(i / 3) % 3 - 1) * 0.38,
      };
      root.add(f);
      flakes.push(f);
    }
    const sheets = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(geos.tornadoRing, iceMat);
      s.rotation.x = Math.PI * 0.5;
      s.userData = { frac: i / 4 };
      root.add(s);
      sheets.push(s);
    }
    const dur = 0.42 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const f of flakes) {
          const lt = Math.min(1, Math.max(0, (t - f.userData.delay) / 0.72));
          f.position.set(f.userData.sx * Math.sin(lt * Math.PI * 2), f.userData.sy + Math.cos(lt * Math.PI * 2) * 0.22, lt * dist);
          f.rotation.set(lt * 8, lt * 10, lt * 7);
          f.scale.setScalar(posScalar(0.38 * Math.sin(lt * Math.PI)));
          f.visible = t >= f.userData.delay;
        }
        for (const s of sheets) {
          const lt = (t * 1.35 + s.userData.frac) % 1;
          s.position.set(0, 0, lt * dist);
          s.rotation.z = t * 11;
          s.scale.setScalar(posScalar(0.98 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const n = animOff ? 6 : 10;
    const monoliths = [];
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Mesh(geos.spire, i % 2 === 0 ? iceMat : snowMat);
      const a = (i / n) * Math.PI * 2;
      const r = 0.55 + (i % 2) * 0.28;
      sp.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      sp.rotation.z = -Math.cos(a) * 0.25;
      sp.rotation.x = Math.sin(a) * 0.25;
      sp.userData = { h: 1.1 + (i % 3) * 0.28 };
      root.add(sp);
      monoliths.push(sp);
    }
    ctx.add(
      root,
      0.54 * durScale,
      (t) => {
        const pop = Math.min(1, t / 0.22);
        const fade = t > 0.72 ? Math.max(0.01, (1 - t) / 0.28) : 1;
        for (const m of monoliths) m.scale.set(posScalar(1.1 * fade), posScalar(m.userData.h * pop * fade), posScalar(1.1 * fade));
      },
      []
    );
    spawnBurst(ctx, toC, geos.snowflake || geos.star, [0xf0f9ff, 0x38bdf8], animOff ? 5 : 8, 1.35, 1.0, 0.5 * durScale, 0.34, 9);
    spawnGroundRing(ctx, toG, 0x7dd3fc, 0.45, 0.95, 0.52 * durScale, 1.9);
    return { handled: true };
  }
  return null;
}

function playAurorabeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const cols = [0x67e8f9, 0xa78bfa, 0xf472b6, 0x4ade80];
  const dir = safeDir(THREE, fromC, toC);
  if (phase === 'windup') {
    const mats = cols.slice(0, 3).map((c) => ctx.flatMat(c, { roughness: 0.48 }));
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    const prisms = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(geos.pyramid, mats[i]);
      p.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(p);
      prisms.push(p);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        for (const p of prisms) {
          const a = p.userData.a + t * 8;
          p.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
          p.rotation.y = t * 10;
          p.scale.setScalar(posScalar(0.26 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xf0abfc, 0x22d3ee, 0.2 * durScale, 0.52);
    const mats = cols.map((c) => ctx.flatMat(c, { roughness: 0.55, side: THREE.DoubleSide }));
    const sheathMat = ctx.flatMat(0xa78bfa, { roughness: 0.42, transparent: true, opacity: 0.34, depthWrite: false });
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const spine = new THREE.Mesh(geos.cyl, mats[0]);
    spine.rotation.x = Math.PI * 0.5;
    spine.position.z = dist * 0.5;
    const sheath = new THREE.Mesh(geos.cyl, sheathMat);
    sheath.rotation.x = Math.PI * 0.5;
    sheath.position.z = dist * 0.5;
    root.add(spine, sheath);
    const chevrons = [];
    const n = animOff ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const ch = new THREE.Mesh(i % 2 === 0 ? geos.crescent : geos.chevron, mats[i % mats.length]);
      ch.position.z = ((i + 0.5) / n) * dist;
      ch.rotation.z = i * 0.6;
      root.add(ch);
      chevrons.push(ch);
    }
    const dur = 0.36 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const vis = Math.sin(t * Math.PI);
        spine.scale.set(posScalar(1.35 * vis), dist, posScalar(1.35 * vis));
        sheath.scale.set(posScalar(2.25 * vis), dist, posScalar(2.25 * vis));
        for (let i = 0; i < chevrons.length; i++) {
          chevrons[i].rotation.z = i * 0.6 + t * 6;
          chevrons[i].position.y = Math.sin(t * Math.PI * 3 + i) * 0.14;
          chevrons[i].scale.setScalar(posScalar(0.52 * vis));
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.octa, cols, animOff ? 4 : 8, 1.1, 0.72, 0.36 * durScale, 0.25, 9);
    spawnGroundRing(ctx, toG, 0xa78bfa, 0.32, 0.64, 0.36 * durScale, 1.45);
    return { handled: true };
  }
  return null;
}

function playMist(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    const mat = ctx.flatMat(0xbae6fd, { roughness: 0.7 });
    const f = new THREE.Mesh(geos.snowflake || geos.star, mat);
    f.position.copy(fromC).add(new THREE.Vector3(0, 0.72, 0));
    ctx.add(
      f,
      0.22 * durScale,
      (t) => {
        f.rotation.y = t * 6;
        f.scale.setScalar(posScalar(0.6 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const matA = ctx.flatMat(0xbae6fd, { roughness: 0.88, dynamicOpacity: true, transparent: true, opacity: 0.65, depthWrite: false });
    const matB = ctx.flatMat(0xe0f2fe, { roughness: 0.88, dynamicOpacity: true, transparent: true, opacity: 0.58, depthWrite: false });
    const ringMat = ctx.flatMat(0x7dd3fc, { roughness: 0.65, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const puffs = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? matA : matB);
      const a = (i / n) * Math.PI * 2;
      p.userData = { dx: Math.cos(a) * (0.45 + (i % 3) * 0.2), dz: Math.sin(a) * (0.45 + (i % 3) * 0.2), sc: 0.42 + (i % 2) * 0.16 };
      root.add(p);
      puffs.push(p);
    }
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(geos.ringHex, ringMat);
      r.rotation.x = Math.PI * 0.5;
      r.position.copy(fromG).add(new THREE.Vector3(0, 0.18 + i * 0.34, 0));
      root.add(r);
      rings.push(r);
    }
    const dur = 0.54 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const fade = Math.sin(t * Math.PI);
        matA.opacity = 0.65 * fade;
        matB.opacity = 0.58 * fade;
        for (const p of puffs) {
          p.position.set(fromG.x + p.userData.dx * (0.35 + t), fromG.y + 0.18 + Math.sin(t * Math.PI) * 0.22, fromG.z + p.userData.dz * (0.35 + t));
          p.rotation.y = t * 2.5;
          p.scale.setScalar(posScalar(p.userData.sc * fade));
        }
        for (let i = 0; i < rings.length; i++) {
          rings[i].position.y = fromG.y + 0.18 + i * 0.34 + t * 0.45;
          rings[i].rotation.z = t * 3 * (i % 2 === 0 ? 1 : -1);
          rings[i].scale.setScalar(posScalar((0.8 + i * 0.18) * fade));
        }
      },
      [matA, matB]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

function playHaze(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  if (phase === 'windup') {
    spawnConvergeWindup(ctx, fromC, safeDir(THREE, fromC, toC), geos.octa, 0x64748b, 0x7c3aed, 0.22 * durScale, 4, 0.55, 0.22);
    return { handled: true };
  }
  if (phase === 'status' || phase === 'travel') {
    const matA = ctx.flatMat(0x64748b, { roughness: 0.92, dynamicOpacity: true, transparent: true, opacity: 0.65, depthWrite: false });
    const matB = ctx.flatMat(0x6d28d9, { roughness: 0.9, dynamicOpacity: true, transparent: true, opacity: 0.58, depthWrite: false });
    const bandMat = ctx.flatMat(0x94a3b8, { roughness: 0.85, side: THREE.DoubleSide });
    const root = new THREE.Group();
    const puffs = [];
    const n = animOff ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.icosa, i % 2 === 0 ? matA : matB);
      const base = i < n / 2 ? fromG : toG;
      const a = (i / n) * Math.PI * 2;
      p.userData = { base, dx: Math.cos(a) * (0.48 + (i % 3) * 0.22), dz: Math.sin(a) * (0.48 + (i % 3) * 0.22), sc: 0.44 + (i % 2) * 0.16 };
      root.add(p);
      puffs.push(p);
    }
    const bands = [];
    for (const base of [fromG, toG]) {
      const b = new THREE.Mesh(geos.tornadoRing, bandMat);
      b.position.copy(base).add(new THREE.Vector3(0, 0.55, 0));
      root.add(b);
      bands.push(b);
    }
    const dur = 0.56 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const fade = Math.sin(t * Math.PI);
        matA.opacity = 0.65 * fade;
        matB.opacity = 0.58 * fade;
        for (const p of puffs) {
          p.position.set(p.userData.base.x + p.userData.dx * (0.35 + t), p.userData.base.y + 0.25 + t * 0.42, p.userData.base.z + p.userData.dz * (0.35 + t));
          p.rotation.y = t * 3;
          p.scale.setScalar(posScalar(p.userData.sc * fade));
        }
        for (let i = 0; i < bands.length; i++) {
          bands[i].rotation.y = t * (i === 0 ? 5 : -5);
          bands[i].scale.setScalar(posScalar(1.05 * fade));
        }
      },
      [matA, matB]
    );
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

// ============================================================================
// 5. GRASS & SPORES & DRAINS (15)
// ============================================================================

function playVinewhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playLotuswhip(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playRazorleaf(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playPetaldance(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSolarbeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playAbsorb(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playMegadrain(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playGigadrain(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playLeechlife(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playLeechseed(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playSleeppowder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playPoisonpowder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playStunspore(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSpore(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playGrowth(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// ============================================================================
// 6. POISON & SMOKE (8): acid, sludge, sludgebomb, smog, poisongas, toxic, smokescreen, acidarmor
// ============================================================================

function playAcid(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSludge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSludgebomb(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSmog(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playPoisongas(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playToxic(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playSmokescreen(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playAcidarmor(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// ============================================================================
// 7. PSYCHIC & GHOST & UTILITY (15)
// ============================================================================

function playConfusion(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playPsybeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playPsychic(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playPsywave(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playHypnosis(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playNightshade(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playDreameater(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playConfuseray(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playShadowball(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

function playMeditate(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playAmnesia(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playBarrier(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playReflect(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playLightscreen(ctx, phase, fromG, fromC, toG, toC, durScale) {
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

function playTeleport(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

// ============================================================================
// 8. DRAGON & HEAVY BEAMS (8)
// ============================================================================

function playHyperbeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const coreMat = ctx.flatMat(0xfef08a, { roughness: 0.52, emissive: 0xf59e0b, emissiveIntensity: 0.15 });
  const beamMat = ctx.flatMat(0xf59e0b, { roughness: 0.62, emissive: 0xd97706, emissiveIntensity: 0.15 });
  const jacketMat = ctx.flatMat(0xdc2626, { roughness: 0.68, transparent: true, opacity: 0.3, depthWrite: false });
  const ringMat = ctx.flatMat(0xfef3c7, { roughness: 0.58, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.9));
    ctx.faceDir(root, dir);
    const reticle = new THREE.Mesh(geos.reticleRing || geos.ringHex, ringMat);
    root.add(reticle);
    const prisms = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(geos.pyramid, i % 2 === 0 ? beamMat : coreMat);
      p.userData = { a: (i / 6) * Math.PI * 2 };
      root.add(p);
      prisms.push(p);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        reticle.rotation.z = t * 8;
        reticle.scale.setScalar(posScalar(0.85 - t * 0.42));
        const r = 0.65 * (1 - t * 0.78);
        for (const p of prisms) {
          const a = p.userData.a + t * 9;
          p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
          p.rotation.set(t * 7, t * 9, a);
          p.scale.setScalar(posScalar(0.24 * Math.sin(t * Math.PI)));
        }
      },
      []
    );
    spawnGroundRing(ctx, fromG, 0xf59e0b, 0.38, 0.78, 0.22 * durScale, 1.3);
    return { handled: true };
  }
  if (phase === 'travel') {
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);

    // Sleek faceted muzzle star-burst right at fromC
    const muzzle = new THREE.Group();
    muzzle.position.z = 0.16;
    const mStar12 = new THREE.Mesh(geos.star12, coreMat);
    const mStar5 = new THREE.Mesh(geos.star, beamMat);
    mStar5.position.z = 0.08;
    muzzle.add(mStar12, mStar5);
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(geos.coneUnit, i % 2 === 0 ? coreMat : beamMat);
      const a = (i / 6) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.1);
      f.rotation.z = a - Math.PI * 0.5;
      f.rotation.x = 0.5;
      f.scale.setScalar(0.42);
      muzzle.add(f);
    }
    root.add(muzzle);

    // Sleek golden-amber core + translucent crimson outer sheath
    const core = new THREE.Mesh(geos.cyl, coreMat);
    core.rotation.x = Math.PI * 0.5;
    core.position.z = dist * 0.5;
    const jacket = new THREE.Mesh(geos.cyl, jacketMat);
    jacket.rotation.x = Math.PI * 0.5;
    jacket.position.z = dist * 0.5;
    root.add(core, jacket);

    // Twisting faceted helical ribbon prisms spiraling tightly around the golden core
    const ribbons = [];
    const hCount = animOff ? 6 : 10;
    for (let i = 0; i < hCount; i++) {
      const p = new THREE.Mesh(i % 2 === 0 ? geos.pyramid : geos.spire, i % 3 === 0 ? coreMat : beamMat);
      p.userData = { ph: i / hCount, a: (i / hCount) * Math.PI * 4, strand: i % 2 === 0 ? 1 : -1 };
      root.add(p);
      ribbons.push(p);
    }

    const rings = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(geos.ringHex, ringMat);
      r.position.z = ((i + 0.5) / n) * dist;
      root.add(r);
      rings.push(r);
    }
    const dur = 0.46 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        const pulse = Math.sin(t * Math.PI);
        muzzle.rotation.z = t * 14;
        muzzle.scale.setScalar(posScalar(0.72 * pulse));
        core.scale.set(posScalar(2.6 * pulse), dist, posScalar(2.6 * pulse));
        jacket.scale.set(posScalar(3.6 * pulse), dist, posScalar(3.6 * pulse));
        for (const p of ribbons) {
          const zFrac = (p.userData.ph + t * 1.45) % 1;
          const a = p.userData.a + t * 14 * p.userData.strand;
          const rad = 0.26 * pulse;
          p.position.set(Math.cos(a) * rad, Math.sin(a) * rad, zFrac * dist);
          p.rotation.set(t * 9, t * 11, a);
          p.scale.setScalar(posScalar(0.26 * pulse));
        }
        for (let i = 0; i < rings.length; i++) {
          rings[i].scale.setScalar(posScalar((0.52 + (i % 3) * 0.13) * pulse));
          rings[i].rotation.z = t * 10 * (i % 2 === 0 ? 1 : -1);
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toG);
    const diamond = new THREE.Mesh(geos.octa, coreMat);
    diamond.position.y = 0.78;
    const shock = new THREE.Mesh(geos.torusCoil, beamMat);
    shock.rotation.x = Math.PI * 0.5;
    shock.position.y = 0.25;
    root.add(diamond, shock);
    const shards = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(i % 2 === 0 ? geos.spire : geos.pyramid, i % 3 === 0 ? coreMat : i % 3 === 1 ? beamMat : ringMat);
      const a = (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7);
      s.rotation.z = -Math.cos(a) * 0.48;
      s.rotation.x = Math.sin(a) * 0.48;
      root.add(s);
      shards.push(s);
    }
    ctx.add(
      root,
      0.5 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        diamond.rotation.y = t * 10;
        diamond.scale.setScalar(posScalar(1.45 * pop));
        shock.scale.setScalar(posScalar(0.55 + t * 1.65));
        shock.position.y = 0.18 + t * 0.55;
        for (const s of shards) s.scale.set(posScalar(1.0 * pop), posScalar(1.55 * pop), posScalar(1.0 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xf59e0b, 0.5, 1.05, 0.5 * durScale, 1.95);
    spawnGroundRing(ctx, toG, 0xdc2626, 0.35, 0.72, 0.5 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

function playSonicboom(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const ringMat = ctx.flatMat(0xbae6fd, { roughness: 0.48, side: THREE.DoubleSide });
  const coneMat = ctx.flatMat(0x38bdf8, { roughness: 0.55, side: THREE.DoubleSide });
  if (phase === 'windup') {
    const snap = new THREE.Mesh(geos.reticleRing || geos.ringHex, ringMat);
    snap.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(snap, dir);
    ctx.add(
      snap,
      0.2 * durScale,
      (t) => {
        snap.scale.setScalar(posScalar(0.88 - t * 0.48));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const waves = [];
    const n = animOff ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const cone = new THREE.Mesh(geos.tornadoRing, coneMat);
      cone.rotation.x = -Math.PI * 0.5;
      const ring = new THREE.Mesh(geos.ringHex, ringMat);
      const edge = new THREE.Mesh(geos.ringEdge, ringMat);
      grp.add(cone, ring, edge);
      grp.userData = { delay: i * 0.05 };
      ctx.faceDir(grp, dir);
      root.add(grp);
      waves.push(grp);
    }
    const dur = 0.34 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const w of waves) {
          const lt = Math.min(1, Math.max(0, (t - w.userData.delay) / 0.74));
          w.position.lerpVectors(fromC, toC, lt);
          const sc = (0.48 + lt * 1.15) * (lt > 0.8 ? (1 - lt) / 0.2 : 1);
          w.scale.setScalar(posScalar(sc));
          w.visible = t >= w.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.chevron, [0xbae6fd, 0x38bdf8], animOff ? 4 : 6, 1.15, 0.72, 0.34 * durScale, 0.55, 10);
    spawnGroundRing(ctx, toG, 0x38bdf8, 0.4, 0.84, 0.34 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

function playTriattack(ctx, phase, fromG, fromC, toG, toC, durScale) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const fireMat = ctx.flatMat(0xef4444, { roughness: 0.68 });
  const iceMat = ctx.flatMat(0x22d3ee, { roughness: 0.42 });
  const boltMat = ctx.flatMat(0xfacc15, { roughness: 0.6 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    const items = [
      new THREE.Mesh(geos.flameTongue, fireMat),
      new THREE.Mesh(geos.snowflake || geos.star, iceMat),
      new THREE.Mesh(geos.bolt, boltMat),
    ];
    items.forEach((m, i) => {
      m.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(m);
    });
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const m of items) {
          const a = m.userData.a + t * 11;
          m.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.46, 0);
          m.rotation.z = t * 8;
          m.scale.setScalar(posScalar(0.55 * pop));
        }
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const mats = [fireMat, iceMat, boltMat];
    const triad = [];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      const pyr = new THREE.Mesh(geos.pyramid, mats[i]);
      pyr.scale.setScalar(0.45);
      const spark = new THREE.Mesh(geos.octa, mats[(i + 1) % 3]);
      spark.position.y = -0.25;
      spark.scale.setScalar(0.18);
      grp.add(pyr, spark);
      grp.userData = { a: (i / 3) * Math.PI * 2 };
      root.add(grp);
      triad.push(grp);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        const rad = 0.58 * (1 - t * 0.72);
        for (const p of triad) {
          const a = p.userData.a + t * 13;
          p.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
          p.rotation.set(t * 9, t * 11, a);
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const root = new THREE.Group();
    root.position.copy(toC);
    const mats = [fireMat, iceMat, boltMat];
    const bursts = mats.map((m, i) => {
      const s = new THREE.Mesh(geos.star, m);
      s.rotation.y = (i / 3) * Math.PI;
      root.add(s);
      return s;
    });
    ctx.add(
      root,
      0.4 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        bursts.forEach((b, i) => {
          b.rotation.z = t * 9 * (i % 2 === 0 ? 1 : -1);
          b.scale.setScalar(posScalar((1.15 + i * 0.18) * pop));
        });
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xfacc15, 0.35, 0.7, 0.4 * durScale, 1.55);
    return { handled: true };
  }
  return null;
}

function playDragonrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const indigoMat = ctx.flatMat(0x4338ca, { roughness: 0.65 });
  const goldMat = ctx.flatMat(0xf59e0b, { roughness: 0.62 });
  const flameMat = ctx.flatMat(0xea580c, { roughness: 0.72 });
  if (phase === 'windup') {
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85)).add(new THREE.Vector3(0, 0.25, 0));
    ctx.faceDir(root, dir);
    for (const s of [-0.36, 0.36]) {
      const horn = new THREE.Mesh(geos.dragonHorn || geos.fang, indigoMat);
      horn.position.set(s, 0.32, 0);
      horn.rotation.z = s > 0 ? -0.35 : 0.35;
      horn.scale.setScalar(1.25);
      root.add(horn);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.scale.setScalar(posScalar(0.58 + Math.sin(t * Math.PI) * 0.46));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    spawnMuzzleBurst(ctx, fromC, dir, 0xf59e0b, 0x4338ca, 0.24 * durScale, 0.78);
    const dist = safeDist(fromC, toC);
    const root = new THREE.Group();
    root.position.copy(fromC);
    ctx.faceDir(root, dir);
    const crest = new THREE.Group();
    for (const s of [-0.32, 0.32]) {
      const h = new THREE.Mesh(geos.dragonHorn || geos.fang, goldMat);
      h.position.set(s, 0.2, 0.15);
      h.rotation.z = s > 0 ? -0.35 : 0.35;
      crest.add(h);
    }
    root.add(crest);
    const stream = [];
    const n = animOff ? 7 : 12;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 3 === 0 ? geos.torusCoil : geos.flameTongue, i % 3 === 0 ? indigoMat : i % 3 === 1 ? flameMat : goldMat);
      m.userData = { delay: i * 0.028, rad: (i % 3) * 0.12, a: i * 1.3 };
      root.add(m);
      stream.push(m);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        crest.position.set(0, 0, Math.min(1, t * 1.15) * dist);
        for (const s of stream) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.7));
          s.position.set(Math.cos(s.userData.a + lt * 10) * s.userData.rad, Math.sin(s.userData.a + lt * 10) * s.userData.rad, lt * dist);
          s.rotation.z = lt * 11;
          s.scale.setScalar(posScalar(0.9 * Math.sin(lt * Math.PI)));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toG, geos.flameTongue, [0x4338ca, 0xf59e0b, 0xea580c], animOff ? 5 : 8, 1.2, 1.0, 0.42 * durScale, 1.0, 6);
    spawnGroundRing(ctx, toG, 0x4338ca, 0.4, 0.85, 0.42 * durScale, 1.65);
    return { handled: true };
  }
  return null;
}

function playDragonbreath(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const tealMat = ctx.flatMat(0x14b8a6, { roughness: 0.65 });
  const vioMat = ctx.flatMat(0x8b5cf6, { roughness: 0.68 });
  if (phase === 'windup') {
    const sac = new THREE.Mesh(geos.icosa, tealMat);
    sac.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.add(
      sac,
      0.22 * durScale,
      (t) => {
        sac.scale.setScalar(posScalar(0.35 + Math.sin(t * Math.PI) * 0.35));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const sparks = [];
    const n = animOff ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 === 0 ? geos.flameTongue : geos.octa, i % 2 === 0 ? tealMat : vioMat);
      m.userData = {
        delay: i * 0.032,
        spreadX: ((i % 5) - 2) * 0.24,
        spreadY: ((i % 3) - 1) * 0.16,
      };
      ctx.faceDir(m, dir);
      root.add(m);
      sparks.push(m);
    }
    const dur = 0.4 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const s of sparks) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.72));
          s.position.lerpVectors(fromC, toC, lt);
          s.position.x += s.userData.spreadX * lt;
          s.position.y += s.userData.spreadY * lt + Math.sin(lt * Math.PI) * 0.15;
          s.rotation.z = lt * 8;
          s.scale.setScalar(posScalar((0.4 + lt * 0.65) * Math.sin(lt * Math.PI)));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    spawnBurst(ctx, toC, geos.zigzag, [0x14b8a6, 0x8b5cf6], animOff ? 4 : 6, 0.95, 0.65, 0.36 * durScale, 0.45, 11);
    return { handled: true };
  }
  return null;
}

function playDracopulse(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const dir = safeDir(THREE, fromC, toC);
  const vioMat = ctx.flatMat(0x7c3aed, { roughness: 0.58 });
  const cyanMat = ctx.flatMat(0x22d3ee, { roughness: 0.52 });
  if (phase === 'windup') {
    // Dragon-head silhouette aura
    const head = new THREE.Group();
    head.position.copy(windupOrigin(THREE, fromC, dir, 0.9));
    ctx.faceDir(head, dir);
    const snout = new THREE.Mesh(geos.jawPlate, vioMat);
    const hornL = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
    hornL.position.set(-0.34, 0.25, -0.1);
    hornL.rotation.z = 0.38;
    const hornR = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
    hornR.position.set(0.34, 0.25, -0.1);
    hornR.rotation.z = -0.38;
    head.add(snout, hornL, hornR);
    ctx.add(
      head,
      0.22 * durScale,
      (t) => {
        head.scale.setScalar(posScalar(0.75 + Math.sin(t * Math.PI) * 0.4));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const spheres = [];
    const n = animOff ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(geos.icosa, vioMat);
      core.scale.setScalar(0.55);
      const halo = new THREE.Mesh(geos.ringHex, cyanMat);
      ctx.faceDir(halo, dir);
      const finL = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
      finL.position.set(-0.28, 0.2, -0.1);
      finL.rotation.z = 0.4;
      const finR = new THREE.Mesh(geos.dragonHorn || geos.fang, cyanMat);
      finR.position.set(0.28, 0.2, -0.1);
      finR.rotation.z = -0.4;
      grp.add(core, halo, finL, finR);
      grp.userData = { delay: i * 0.09, halo };
      root.add(grp);
      spheres.push(grp);
    }
    const dur = 0.38 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        for (const s of spheres) {
          const lt = Math.min(1, Math.max(0, (t - s.userData.delay) / 0.72));
          s.position.lerpVectors(fromC, toC, lt);
          s.userData.halo.rotation.z = lt * 12;
          s.scale.setScalar(posScalar(0.85 + Math.sin(lt * Math.PI) * 0.35));
          s.visible = t >= s.userData.delay;
        }
      },
      []
    );
    return { handled: true, travelMs: Math.round(dur * 1000) };
  }
  if (phase === 'impact') {
    const ring = new THREE.Mesh(geos.torusCoil, cyanMat);
    ring.position.copy(toC);
    ring.rotation.x = Math.PI * 0.5;
    ctx.add(
      ring,
      0.38 * durScale,
      (t) => {
        ring.scale.setScalar(posScalar(0.42 + t * 0.66));
        ring.rotation.z = t * 9;
      },
      []
    );
    spawnBurst(ctx, toC, geos.spire, [0x7c3aed, 0x22d3ee], animOff ? 4 : 6, 1.15, 0.85, 0.38 * durScale, 0.75, 8);
    spawnGroundRing(ctx, toG, 0x7c3aed, 0.4, 0.84, 0.38 * durScale, 1.7);
    return { handled: true };
  }
  return null;
}

function playOutrage(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const crimMat = ctx.flatMat(0xdc2626, { roughness: 0.65 });
  const furyMat = ctx.flatMat(0x7e22ce, { roughness: 0.68 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    ctx.faceDir(root, dir);
    for (const s of [-0.4, 0.4]) {
      const horn = new THREE.Mesh(geos.dragonHorn || geos.fang, crimMat);
      horn.position.set(s, 0.38, 0);
      horn.rotation.z = s > 0 ? -0.45 : 0.45;
      root.add(horn);
    }
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(geos.flameTongue, i % 2 === 0 ? crimMat : furyMat);
      const a = (i / 4) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      root.add(f);
    }
    ctx.add(
      root,
      0.2 * durScale,
      (t) => {
        root.rotation.y = t * 10;
        root.scale.setScalar(posScalar(0.68 + Math.sin(t * Math.PI) * 0.42));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel') {
    const root = new THREE.Group();
    const claws = [];
    for (let i = 0; i < 4; i++) {
      const cl = new THREE.Mesh(geos.clawTri || geos.swordBlade, i % 2 === 0 ? crimMat : furyMat);
      cl.userData = { a: (i / 4) * Math.PI * 2 };
      root.add(cl);
      claws.push(cl);
    }
    const aura = new THREE.Mesh(geos.flameTongue, crimMat);
    aura.scale.setScalar(1.3);
    root.add(aura);
    const dur = 0.32 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        root.position.lerpVectors(fromC, toC, t);
        aura.rotation.y = t * 14;
        for (const cl of claws) {
          const a = cl.userData.a + t * 16;
          cl.position.set(Math.cos(a) * 0.52, Math.sin(a) * 0.35, Math.sin(a) * 0.52);
          cl.rotation.set(a, t * 12, 0.5);
          cl.scale.setScalar(posScalar(1.15 * Math.sin(t * Math.PI)));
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
    const n = animOff ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(geos.spire, i % 2 === 0 ? crimMat : furyMat);
      const a = (i / n) * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
      root.add(p);
      pillars.push(p);
    }
    for (let i = 0; i < 4; i++) {
      const cl = new THREE.Mesh(geos.clawTri || geos.swordBlade, i % 2 === 0 ? crimMat : furyMat);
      cl.position.set((i - 1.5) * 0.28, 0.85, 0.25);
      cl.rotation.z = i % 2 === 0 ? 0.65 : -0.65;
      root.add(cl);
    }
    ctx.add(
      root,
      0.46 * durScale,
      (t) => {
        const pop = Math.sin(t * Math.PI);
        for (const p of pillars) p.scale.set(posScalar(0.95 * pop), posScalar(1.55 * pop), posScalar(0.95 * pop));
      },
      []
    );
    spawnGroundRing(ctx, toG, 0xdc2626, 0.45, 0.92, 0.46 * durScale, 1.85);
    return { handled: true };
  }
  return null;
}

function playTwister(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
  const THREE = ctx.THREE;
  const { geos } = ctx;
  const windMatA = ctx.flatMat(0x475569, { roughness: 0.78, side: THREE.DoubleSide });
  const windMatB = ctx.flatMat(0x6366f1, { roughness: 0.74, side: THREE.DoubleSide });
  const debrisMat = ctx.flatMat(0x64748b, { roughness: 0.88 });
  const leafMat = ctx.flatMat(0x22c55e, { roughness: 0.78 });
  if (phase === 'windup') {
    const dir = safeDir(THREE, fromC, toC);
    const root = new THREE.Group();
    root.position.copy(windupOrigin(THREE, fromC, dir, 0.85));
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(geos.crescent, i === 0 ? windMatA : windMatB);
      c.rotation.x = Math.PI * 0.5;
      c.rotation.z = i * Math.PI;
      root.add(c);
    }
    ctx.add(
      root,
      0.22 * durScale,
      (t) => {
        root.rotation.y = t * 14;
        root.scale.setScalar(posScalar(0.85 * Math.sin(t * Math.PI)));
      },
      []
    );
    return { handled: true };
  }
  if (phase === 'travel' || phase === 'impact') {
    const root = new THREE.Group();
    const cycA = new THREE.Group();
    const cycB = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const rA = new THREE.Mesh(geos.tornadoRing, windMatA);
      rA.position.y = 0.28 + i * 0.38;
      rA.scale.setScalar(0.55 + i * 0.22);
      cycA.add(rA);
      const rB = new THREE.Mesh(geos.tornadoRing, windMatB);
      rB.position.y = 0.35 + i * 0.38;
      rB.scale.setScalar(0.48 + i * 0.22);
      cycB.add(rB);
    }
    root.add(cycA, cycB);
    const debris = [];
    const n = animOff ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(i % 2 === 0 ? geos.leaf : (geos.boulder || geos.octa), i % 2 === 0 ? leafMat : debrisMat);
      d.userData = { a: (i / n) * Math.PI * 2, h: (i % 4) * 0.28 };
      root.add(d);
      debris.push(d);
    }
    const dur = 0.44 * durScale;
    ctx.add(
      root,
      dur,
      (t) => {
        if (phase === 'travel') root.position.lerpVectors(fromG, toG, t);
        else root.position.copy(toG);
        const pop = Math.sin(t * Math.PI);
        cycA.position.set(Math.cos(t * 10) * 0.28, 0, Math.sin(t * 10) * 0.28);
        cycB.position.set(-cycA.position.x, 0, -cycA.position.z);
        cycA.rotation.y = t * 14;
        cycB.rotation.y = -t * 16;
        cycA.scale.setScalar(posScalar(pop));
        cycB.scale.setScalar(posScalar(pop));
        for (const d of debris) {
          const a = d.userData.a + t * 12;
          const r = 0.55 + t * 0.35;
          d.position.set(Math.cos(a) * r, 0.2 + d.userData.h + t * 0.85, Math.sin(a) * r);
          d.rotation.set(t * 9, a * 2, t * 7);
          d.scale.setScalar(posScalar((d.geometry === geos.leaf ? 0.72 : 0.28) * pop));
        }
      },
      []
    );
    if (phase === 'impact') spawnGroundRing(ctx, toG, 0x6366f1, 0.42, 0.88, 0.44 * durScale, 1.85);
    return phase === 'travel' ? { handled: true, travelMs: Math.round(dur * 1000) } : { handled: true };
  }
  return null;
}

// ============================================================================
// DISPATCH TABLE (ALL 66 ELEMENTAL MOVES)
// ============================================================================

const HANDLERS = {
  // 1. Fire (4)
  ember: playEmber,
  flamethrower: playFlamethrower,
  firespin: playFirespin,
  fireblast: playFireblast,
  // 2. Water (6)
  watergun: playWatergun,
  hydropump: playHydropump,
  bubble: playBubble,
  bubblebeam: playBubblebeam,
  surf: playSurf,
  waterfall: playWaterfall,
  // 3. Electric (5)
  thundershock: playThundershock,
  thunderbolt: playThunderbolt,
  thunder: playThunder,
  thunderwave: playThunderwave,
  voltsurge: playVoltsurge,
  // 4. Ice (5)
  icebeam: playIcebeam,
  blizzard: playBlizzard,
  aurorabeam: playAurorabeam,
  mist: playMist,
  haze: playHaze,
  // 5. Grass & Spores & Drains (15)
  vinewhip: playVinewhip,
  lotuswhip: playLotuswhip,
  razorleaf: playRazorleaf,
  petaldance: playPetaldance,
  solarbeam: playSolarbeam,
  absorb: playAbsorb,
  megadrain: playMegadrain,
  gigadrain: playGigadrain,
  leechlife: playLeechlife,
  leechseed: playLeechseed,
  sleeppowder: playSleeppowder,
  poisonpowder: playPoisonpowder,
  stunspore: playStunspore,
  spore: playSpore,
  growth: playGrowth,
  // 6. Poison & Smoke (8)
  acid: playAcid,
  sludge: playSludge,
  sludgebomb: playSludgebomb,
  smog: playSmog,
  poisongas: playPoisongas,
  toxic: playToxic,
  smokescreen: playSmokescreen,
  acidarmor: playAcidarmor,
  // 7. Psychic & Ghost & Utility (15)
  confusion: playConfusion,
  psybeam: playPsybeam,
  psychic: playPsychic,
  psywave: playPsywave,
  hypnosis: playHypnosis,
  nightshade: playNightshade,
  dreameater: playDreameater,
  confuseray: playConfuseray,
  shadowball: playShadowball,
  meditate: playMeditate,
  amnesia: playAmnesia,
  barrier: playBarrier,
  reflect: playReflect,
  lightscreen: playLightscreen,
  teleport: playTeleport,
  // 8. Dragon & Heavy Beams (8)
  hyperbeam: playHyperbeam,
  sonicboom: playSonicboom,
  triattack: playTriattack,
  dragonrage: playDragonrage,
  dragonbreath: playDragonbreath,
  dracopulse: playDracopulse,
  outrage: playOutrage,
  twister: playTwister,
};

export function playElementalVfx(ctx, phase, key, fromG, fromC, toG, toC, durScale, animOff, opts = {}) {
  const fn = HANDLERS[key];
  if (!fn) return null;
  void opts;
  return fn(ctx, phase, fromG, fromC, toG, toC, durScale, animOff);
}
