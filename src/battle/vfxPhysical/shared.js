// Shared easing helpers, camera triggers and cached low-poly geometry builders.
// Moved verbatim out of ../vfxPhysical.js; used by the sibling family modules.

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const popEnv = (t) => Math.sin(clamp01(t) * Math.PI);
export const fadeOut = (t, start = 0.74) => (t > start ? Math.max(0.01, (1 - t) / (1 - start)) : 1);
export const segProg = (t, delay, span = 0.55) => clamp01((t - delay) / span);

export function safeDir(from, to, out) {
  out.subVectors(to, from);
  if (out.lengthSq() < 1e-5) out.set(0, 0, 1);
  else out.normalize();
  return out;
}

export function triggerShake(ctx, amp, dur) {
  if (ctx.shake) ctx.shake(amp, dur);
  else ctx.ctrl?._shake?.(amp, dur);
}

export function triggerPulse(ctx, fovDelta, dur) {
  if (ctx.cameraPulse) ctx.cameraPulse(fovDelta, dur);
  else ctx.ctrl?._cameraPulse?.(fovDelta, dur);
}

export function buildLowPolyFist(THREE, geos, fistMat, knuckleMat, cuffMat = null) {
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

export function addPunchStarburst(THREE, geos, root, starMat, shardMat, shardCount = 5) {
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

export function buildBoot(THREE, geos, bodyMat, soleMat, scale = 1.0) {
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

export function buildBoneMesh(THREE, geos, mat, capMat = mat) {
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

export function buildJawAssembly(THREE, geos, jawMat, fangMat, teethPositions) {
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

export function makeFlatRingMesh(THREE, geos, mat) {
  const r = new THREE.Mesh(geos.ringHex, mat);
  r.rotation.x = -Math.PI * 0.5;
  return r;
}

export function getFootGeo(geos) {
  return geos.footStamp || geos.bootWedge;
}
export function getClawGeo(geos) {
  return geos.clawTri || geos.fang;
}
export function getBoulderGeo(geos) {
  return geos.boulder || geos.fistSlab;
}
export function getDropGeo(geos) {
  return geos.drop || geos.octa;
}
export function getCrossGeo(geos) {
  return geos.crossBar || geos.box;
}
export function getSkullGeo(geos) {
  return geos.skullDome || geos.icosa;
}
export function getFeatherGeo(geos) {
  return geos.feather || geos.leaf;
}
export function getReticleGeo(geos) {
  return geos.reticleRing || geos.ringHex;
}
export function getPalmGeo(geos) {
  return geos.palmSlab || geos.box;
}
export function getHornGeo(geos) {
  return geos.dragonHorn || geos.fang;
}
