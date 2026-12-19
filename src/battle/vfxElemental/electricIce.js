// Electric and ice.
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
// 3. ELECTRIC (5): thundershock, thunderbolt, thunder, thunderwave, voltsurge
// ============================================================================

export function playThundershock(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playThunderbolt(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playThunder(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playThunderwave(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playVoltsurge(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playIcebeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playBlizzard(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playAurorabeam(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playMist(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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

export function playHaze(ctx, phase, fromG, fromC, toG, toC, durScale, animOff) {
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
