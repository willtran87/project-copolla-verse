/** Joe statues, Mt. Rush Joe and totems, vending machines, pennants and sky cloud (split from ../envStructures.js) */
import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../../engine/mergeStaticMeshes.js';
import { getJoeMedallionMaterial, getJoePlaqueMaterial, getJoeColaFrontMaterial, getJoeTotemFaceMaterial, getJoePennantMaterial } from './joeMaterials.js';

/**
 * Builds sculpted low-poly Joe monument statues (tiered stone/bronze pedestal + faceted
 * Joe bust + framed relief medallion compositing setting-specific NPC Joe portraits).
 */
export function buildJoeStatues({
  placements = [],
  getEffectiveGroundHeight,
  boxGeo,
  cachedGeo,
  stdMat,
  registerStaticGroup,
  obstacles = null,
}) {
  if (typeof document === 'undefined' || !placements.length) return;
  const stoneDark = stdMat(0x475569, { flatShading: true, roughness: 0.88 });
  const stoneMid = stdMat(0x94a3b8, { flatShading: true, roughness: 0.82 });
  const stoneLight = stdMat(0xe2e8f0, { flatShading: true, roughness: 0.78 });
  const bronzeMat = stdMat(0xb45309, { flatShading: true, roughness: 0.36, metalness: 0.58 });
  const goldMat = stdMat(0xfacc15, { flatShading: true, roughness: 0.28, metalness: 0.65 });
  const medalGeo = cachedGeo('joe:statue:medal', () => new THREE.CircleGeometry(0.32, 16));
  const headGeo = cachedGeo('joe:statue:head', () => new THREE.DodecahedronGeometry(0.28, 0));
  const plaqueGeo = cachedGeo('joe:statue:plaque', () => new THREE.PlaneGeometry(0.74, 0.19));

  for (const p of placements) {
    const medalMat = getJoeMedallionMaterial('bronze', p.portraitKey || 'prof_joe');
    const scale = p.scale || 1.0;
    const baseY = (p.y != null ? p.y : getEffectiveGroundHeight(p.x, p.z)) - 0.03;
    const grp = new THREE.Group();
    grp.position.set(p.x, baseY, p.z);
    if (p.rotY) grp.rotation.y = p.rotY;
    grp.scale.setScalar(scale);

    // Tiered stone pedestal
    const step1 = new THREE.Mesh(boxGeo(1.18, 0.18, 1.18), stoneDark);
    step1.position.y = 0.09;
    step1.receiveShadow = true;
    grp.add(step1);

    const step2 = new THREE.Mesh(boxGeo(0.92, 0.16, 0.92), stoneMid);
    step2.position.y = 0.26;
    step2.receiveShadow = true;
    grp.add(step2);

    const plinth = new THREE.Mesh(boxGeo(0.72, 0.86, 0.72), stoneLight);
    plinth.position.y = 0.77;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    grp.add(plinth);

    const cap = new THREE.Mesh(boxGeo(0.86, 0.12, 0.86), goldMat);
    cap.position.y = 1.26;
    cap.castShadow = true;
    grp.add(cap);

    // Sculpted bronze faceted Joe bust
    const shoulders = new THREE.Mesh(boxGeo(0.68, 0.34, 0.42), bronzeMat);
    shoulders.position.y = 1.49;
    shoulders.castShadow = true;
    grp.add(shoulders);

    const neck = new THREE.Mesh(boxGeo(0.22, 0.14, 0.22), bronzeMat);
    neck.position.y = 1.72;
    grp.add(neck);

    const head = new THREE.Mesh(headGeo, bronzeMat);
    head.position.set(0, 1.98, 0.02);
    head.scale.set(0.96, 1.08, 0.96);
    head.castShadow = true;
    grp.add(head);

    // Iconic sculpted cap & brim
    const capCrown = new THREE.Mesh(boxGeo(0.46, 0.16, 0.46), goldMat);
    capCrown.position.set(0, 2.2, 0.0);
    grp.add(capCrown);

    const capBrim = new THREE.Mesh(boxGeo(0.44, 0.06, 0.24), goldMat);
    capBrim.position.set(0, 2.13, 0.26);
    grp.add(capBrim);

    // Framed Joe portrait medallion on front (and back) of the pedestal
    const medalRim = new THREE.Mesh(boxGeo(0.68, 0.68, 0.05), goldMat);
    medalRim.position.set(0, 0.82, 0.365);
    medalRim.rotation.z = Math.PI * 0.25;
    grp.add(medalRim);

    const medalFront = new THREE.Mesh(medalGeo, medalMat);
    medalFront.position.set(0, 0.82, 0.4);
    grp.add(medalFront);

    const medalBack = new THREE.Mesh(medalGeo, medalMat);
    medalBack.position.set(0, 0.82, -0.375);
    medalBack.rotation.y = Math.PI;
    grp.add(medalBack);

    // Bronze label plaque at pedestal base
    const plaqueMat = getJoePlaqueMaterial(p.label || 'JOE MONUMENT');
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, 0.34, 0.475);
    grp.add(plaque);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, p.x, p.z, 5);
    if (obstacles && p.collide !== false) {
      obstacles.push({ x: p.x, z: p.z, radius: 0.56 * scale });
    }
  }
}

/**
 * Builds cliffside carved "Mt. Rush-Joe" granite reliefs and carved stone "J" totems
 * flanking Victory Road / Indigo League entrances.
 */
export function buildMtRushJoeAndTotems({
  rushPlacements = [],
  totemPlacements = [],
  getEffectiveGroundHeight,
  boxGeo,
  cachedGeo,
  stdMat,
  registerStaticGroup,
}) {
  if (typeof document === 'undefined') return;
  const graniteDark = stdMat(0x475569, { flatShading: true, roughness: 0.92 });
  const graniteMid = stdMat(0x64748b, { flatShading: true, roughness: 0.9 });
  const graniteLight = stdMat(0x94a3b8, { flatShading: true, roughness: 0.86 });
  const goldMat = stdMat(0xfacc15, { flatShading: true, roughness: 0.35, metalness: 0.55 });
  const stoneMedalMat = getJoeMedallionMaterial('stone');
  const headGeo = cachedGeo('joe:rush:head', () => new THREE.DodecahedronGeometry(0.68, 0));
  const medalGeo = cachedGeo('joe:rush:medal', () => new THREE.CircleGeometry(0.54, 16));
  const plaqueGeo = cachedGeo('joe:rush:plaque', () => new THREE.PlaneGeometry(2.8, 0.5));

  for (const r of rushPlacements) {
    const stoneMedalMat = getJoeMedallionMaterial('stone', r.portraitKey || 'prof_joe');
    const scale = r.scale || 1.0;
    const baseY = r.y != null ? r.y : getEffectiveGroundHeight(r.x, r.z);
    const grp = new THREE.Group();
    grp.position.set(r.x, baseY, r.z);
    if (r.rotY) grp.rotation.y = r.rotY;
    grp.scale.setScalar(scale);

    // Wide carved cliff slab backing
    const cliffSlab = new THREE.Mesh(boxGeo(5.6, 2.9, 1.5), graniteDark);
    cliffSlab.position.set(0, 1.45, -0.5);
    cliffSlab.castShadow = true;
    cliffSlab.receiveShadow = true;
    grp.add(cliffSlab);

    // Three monumental carved Joe faces (Mt. Rush-Joe!)
    const offsets = [
      { x: -1.65, y: 1.55, z: 0.12, yaw: -0.22, s: 0.82 },
      { x: 0.0, y: 1.82, z: 0.34, yaw: 0.0, s: 1.05 },
      { x: 1.65, y: 1.52, z: 0.12, yaw: 0.22, s: 0.82 },
    ];
    for (const o of offsets) {
      const bust = new THREE.Group();
      bust.position.set(o.x, o.y, o.z);
      bust.rotation.y = o.yaw;
      bust.scale.setScalar(o.s);

      const crag = new THREE.Mesh(headGeo, graniteMid);
      crag.scale.set(1.05, 1.18, 0.85);
      crag.castShadow = true;
      bust.add(crag);

      const brow = new THREE.Mesh(boxGeo(0.95, 0.18, 0.38), graniteLight);
      brow.position.set(0, 0.22, 0.44);
      bust.add(brow);

      const nose = new THREE.Mesh(boxGeo(0.22, 0.36, 0.36), graniteLight);
      nose.position.set(0, -0.02, 0.56);
      bust.add(nose);

      const chin = new THREE.Mesh(boxGeo(0.56, 0.24, 0.3), graniteLight);
      chin.position.set(0, -0.44, 0.4);
      bust.add(chin);

      const visor = new THREE.Mesh(boxGeo(0.96, 0.14, 0.52), graniteDark);
      visor.position.set(0, 0.52, 0.34);
      bust.add(visor);

      grp.add(bust);
    }

    // Center subtle carved stone portrait relief medallion
    const medal = new THREE.Mesh(medalGeo, stoneMedalMat);
    medal.position.set(0, 1.72, 1.02);
    grp.add(medal);

    // Subtle carved bronze ridge plaque
    const plaque = new THREE.Mesh(
      plaqueGeo,
      getJoePlaqueMaterial(r.label || 'MT. RUSH-JOE', '#334155', '#facc15', '#fef9c3')
    );
    plaque.position.set(0, 0.42, 0.32);
    grp.add(plaque);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh || obj.isGroup) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });

    registerStaticGroup(grp, r.x, r.z, 10);
  }

  // Carved stone "J" totems flanking Victory Road / Indigo League entrances
  const totemFaceMat = getJoeTotemFaceMaterial();
  const totemFaceGeo = cachedGeo('joe:totem:face', () => new THREE.PlaneGeometry(0.56, 1.18));
  for (const t of totemPlacements) {
    const baseY = (t.y != null ? t.y : getEffectiveGroundHeight(t.x, t.z)) - 0.04;
    const grp = new THREE.Group();
    grp.position.set(t.x, baseY, t.z);
    if (t.rotY) grp.rotation.y = t.rotY;

    const base = new THREE.Mesh(boxGeo(0.86, 0.24, 0.86), graniteDark);
    base.position.y = 0.12;
    grp.add(base);

    const shaft = new THREE.Mesh(boxGeo(0.64, 1.56, 0.64), graniteMid);
    shaft.position.y = 1.02;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    grp.add(shaft);

    const cap = new THREE.Mesh(boxGeo(0.82, 0.18, 0.82), goldMat);
    cap.position.y = 1.88;
    grp.add(cap);

    const finial = new THREE.Mesh(boxGeo(0.28, 0.28, 0.28), goldMat);
    finial.position.y = 2.12;
    finial.rotation.z = Math.PI * 0.25;
    finial.rotation.y = Math.PI * 0.25;
    grp.add(finial);

    for (const side of [1, -1]) {
      const f = new THREE.Mesh(totemFaceGeo, totemFaceMat);
      f.position.set(0, 1.04, side * 0.33);
      if (side < 0) f.rotation.y = Math.PI;
      grp.add(f);
    }

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, t.x, t.z, 5);
  }
}

/**
 * Places branded low-poly "JOE-COLA" vending machines cleanly off walkable paths.
 */
export function buildJoeVendingMachines({
  placements = [],
  getEffectiveGroundHeight,
  boxGeo,
  stdMat,
  registerStaticGroup,
  obstacles = null,
}) {
  if (typeof document === 'undefined' || !placements.length) return;
  const redMat = stdMat(0xdc2626, { flatShading: true, roughness: 0.42, metalness: 0.2 });
  const darkMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.65, metalness: 0.35 });
  const frontMat = getJoeColaFrontMaterial();
  const frontGeo = new THREE.PlaneGeometry(0.76, 1.38);

  for (const v of placements) {
    const baseY = getEffectiveGroundHeight(v.x, v.z) - 0.02;
    const grp = new THREE.Group();
    grp.position.set(v.x, baseY, v.z);
    if (v.rotY) grp.rotation.y = v.rotY;

    const foot = new THREE.Mesh(boxGeo(0.84, 0.08, 0.62), darkMat);
    foot.position.y = 0.04;
    grp.add(foot);

    const body = new THREE.Mesh(boxGeo(0.82, 1.44, 0.56), redMat);
    body.position.y = 0.8;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const front = new THREE.Mesh(frontGeo, frontMat);
    front.position.set(0, 0.8, 0.29);
    grp.add(front);

    mergeStaticGroupMeshes(grp);
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    grp.updateMatrix();
    grp.matrixAutoUpdate = false;

    registerStaticGroup(grp, v.x, v.z, 4);
    if (obstacles && v.collide !== false) {
      obstacles.push({ x: v.x, z: v.z, radius: 0.42 });
    }
  }
}

/**
 * Creates a pole-mounted fluttering "J" pennant returning `{ grp, pivot, phase }`
 * for lightweight zero-allocation animation in `Overworld.update`.
 */
export function createJoePennant({
  x,
  y,
  z,
  color = 0xdc2626,
  accentColor = 0xfacc15,
  height = 2.6,
  phase = 0,
  boxGeo,
  cachedGeo,
  stdMat,
}) {
  if (typeof document === 'undefined') return null;
  const grp = new THREE.Group();
  grp.position.set(x, y, z);

  const poleMat = stdMat(0x475569, { roughness: 0.4, metalness: 0.6 });
  const goldMat = stdMat(0xfacc15, { roughness: 0.28, metalness: 0.68 });
  const poleGeo = cachedGeo('joe:pennant:pole', () => new THREE.CylinderGeometry(0.035, 0.048, 1.0, 6));
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.scale.set(1, height, 1);
  pole.position.y = height * 0.5;
  pole.castShadow = true;
  grp.add(pole);

  const finial = new THREE.Mesh(boxGeo(0.11, 0.11, 0.11), goldMat);
  finial.position.y = height + 0.05;
  finial.rotation.y = Math.PI * 0.25;
  grp.add(finial);

  const pivot = new THREE.Group();
  pivot.position.set(0.03, height - 0.24, 0);

  const flagGeo = cachedGeo('joe:pennant:flag', () => {
    const g = new THREE.PlaneGeometry(0.84, 0.42);
    g.translate(0.42, 0, 0);
    return g;
  });
  const flag = new THREE.Mesh(flagGeo, getJoePennantMaterial(color, accentColor));
  pivot.add(flag);
  grp.add(pivot);

  return { grp, pivot, phase };
}

/**
 * Builds a subtle low-poly Joe-shaped cloud high in the overworld sky that drifts slowly.
 */
export function buildJoeSkyCloud({ x = -60, y = 44, z = -40, scale = 1.0, stdMat, group }) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);

  const cloudMat = stdMat(0xf8fafc, {
    flatShading: true,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });
  const capCloudMat = stdMat(0xe2e8f0, {
    flatShading: true,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.68,
  });

  // Soft puffy silhouette evoking a friendly capped Joe profile in the clouds
  const puffs = [
    { px: 0, py: 0, pz: 0, sx: 6.2, sy: 2.2, sz: 4.4, mat: cloudMat },        // Main head puff
    { px: -4.2, py: -0.6, pz: 0.4, sx: 3.4, sy: 1.8, sz: 3.2, mat: cloudMat }, // Left cheek puff
    { px: 4.2, py: -0.6, pz: 0.3, sx: 3.2, sy: 1.8, sz: 3.0, mat: cloudMat },  // Right cheek puff
    { px: 0.4, py: 1.8, pz: -0.4, sx: 4.8, sy: 1.4, sz: 3.4, mat: capCloudMat }, // Cap crown puff
    { px: 4.6, py: 1.35, pz: 0.1, sx: 3.6, sy: 0.72, sz: 2.2, mat: capCloudMat }, // Iconic cap brim!
    { px: -1.8, py: -1.4, pz: 1.2, sx: 2.8, sy: 1.0, sz: 2.0, mat: cloudMat }, // Chin/collar trail
    { px: 2.0, py: -1.4, pz: 1.0, sx: 2.8, sy: 1.0, sz: 2.0, mat: cloudMat },
  ];
  const puffGeo = new THREE.DodecahedronGeometry(1.0, 0);
  for (const pf of puffs) {
    const m = new THREE.Mesh(puffGeo, pf.mat);
    m.position.set(pf.px, pf.py, pf.pz);
    m.scale.set(pf.sx, pf.sy, pf.sz);
    grp.add(m);
  }
  mergeStaticGroupMeshes(grp);
  grp.traverse((obj) => {
    if (obj.isMesh) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    }
  });
  group.add(grp);
  return { grp, baseY: y, minX: -290, maxX: 290, speed: 1.9, z };
}
