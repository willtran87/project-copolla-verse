/**
 * dungeonBuilder submodule: staircase, portal archway, whirlpool and water-stair landing meshes.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, getEmissiveMat, buildFacetedRockGeo } from '../dungeonStyles.js';
import { S, sharedGeo } from './tileUtils.js';

function buildStaircaseMesh(parentGroup, x, z, isUp, yaw, pal) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const treadMat = getStdMat(pal.stair, { roughness: 0.72, metalness: 0.06, flatShading: true });
  const riserMat = getStdMat(pal.wallCap, { roughness: 0.88, metalness: 0.04, flatShading: true });
  const railMat = getStdMat(pal.curb ?? pal.wallCap, { roughness: 0.82, metalness: 0.08, flatShading: true });
  const shaftMat = getStdMat(0x060911, { roughness: 0.98, metalness: 0.02, flatShading: true });

  const steps = 4;
  const stepD = (S * 0.78) / steps;

  if (isUp) {
    const amberEmissive = getEmissiveMat(0xf59e0b, 0xd97706, 0.5, { roughness: 0.3, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.36 - (i + 0.5) * stepD;
      const h = (i + 1) * 0.16;
      const riser = new THREE.Mesh(
        sharedGeo(`stUpRiser_${i}`, () => new THREE.BoxGeometry(S * 0.76, h, stepD * 0.96)),
        riserMat
      );
      riser.position.set(0, h * 0.5, sz);
      riser.castShadow = false;
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(
        sharedGeo('stUpNosing', () => new THREE.BoxGeometry(S * 0.78, 0.035, stepD * 1.02)),
        treadMat
      );
      nosing.position.set(0, h + 0.004, sz);
      nosing.castShadow = false;
      nosing.receiveShadow = true;
      grp.add(nosing);
    }

    // Side curbs + handrail caps
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        sharedGeo('stUpCurb', () => new THREE.BoxGeometry(0.11, 0.66, S * 0.88)),
        railMat
      );
      curb.position.set(side * (S * 0.43), 0.33, -0.02);
      curb.castShadow = false;
      curb.receiveShadow = true;
      grp.add(curb);

      const post = new THREE.Mesh(
        sharedGeo('stUpPost', () => new THREE.BoxGeometry(0.14, 0.08, 0.14)),
        amberEmissive
      );
      post.position.set(side * (S * 0.43), 0.68, -S * 0.36);
      grp.add(post);
    }

    // Warm amber top landing trim & entry threshold trim
    const topBar = new THREE.Mesh(
      sharedGeo('stAmberTop', () => new THREE.BoxGeometry(S * 0.74, 0.045, 0.12)),
      amberEmissive
    );
    topBar.position.set(0, 0.665, -S * 0.34);
    grp.add(topBar);

    const entryStrip = new THREE.Mesh(
      sharedGeo('stEntryStrip', () => new THREE.BoxGeometry(S * 0.74, 0.024, 0.08)),
      amberEmissive
    );
    entryStrip.position.set(0, 0.012, S * 0.42);
    grp.add(entryStrip);
  } else {
    // Recessed dark stairwell shaft (no floor slab beneath STAIR_DOWN!)
    const shaftFloor = new THREE.Mesh(
      sharedGeo('stDnShaftBot', () => new THREE.BoxGeometry(S * 0.96, 0.06, S * 0.96)),
      shaftMat
    );
    shaftFloor.position.set(0, -0.39, 0);
    grp.add(shaftFloor);

    const shaftBack = new THREE.Mesh(
      sharedGeo('stDnShaftBack', () => new THREE.BoxGeometry(S * 0.96, 0.42, 0.08)),
      shaftMat
    );
    shaftBack.position.set(0, -0.19, -S * 0.45);
    grp.add(shaftBack);

    for (const side of [-1, 1]) {
      const shaftSide = new THREE.Mesh(
        sharedGeo('stDnShaftSide', () => new THREE.BoxGeometry(0.08, 0.42, S * 0.96)),
        shaftMat
      );
      shaftSide.position.set(side * (S * 0.45), -0.19, 0);
      grp.add(shaftSide);
    }

    // Visible descending steps from +Z (approach) down toward -Z
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.34 - (i + 0.5) * stepD;
      const yTop = -0.055 - i * 0.075;
      const stepBody = new THREE.Mesh(
        sharedGeo('stDnStep', () => new THREE.BoxGeometry(S * 0.76, 0.09, stepD * 0.96)),
        riserMat
      );
      stepBody.position.set(0, yTop - 0.045, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(
        sharedGeo('stDnTread', () => new THREE.BoxGeometry(S * 0.76, 0.025, stepD * 0.98)),
        treadMat
      );
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }

    const cyanMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55, { roughness: 0.28, flatShading: true });
    const goldMat = getEmissiveMat(0xfacc15, 0xca8a04, 0.38, { roughness: 0.32, flatShading: true });

    // Low side rails framing the descending pit
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        sharedGeo('stDnCurb', () => new THREE.BoxGeometry(0.10, 0.16, S * 0.92)),
        railMat
      );
      curb.position.set(side * (S * 0.43), 0.08, -0.02);
      curb.castShadow = false;
      curb.receiveShadow = true;
      grp.add(curb);

      const post = new THREE.Mesh(
        sharedGeo('stDnPost', () => new THREE.BoxGeometry(0.13, 0.12, 0.13)),
        goldMat
      );
      post.position.set(side * (S * 0.43), 0.16, S * 0.40);
      grp.add(post);
    }

    // Crisp cyan & gold threshold trim facing the open walkable approach (+Z)
    const cyanBar = new THREE.Mesh(
      sharedGeo('stDnCyanBar', () => new THREE.BoxGeometry(S * 0.72, 0.032, 0.09)),
      cyanMat
    );
    cyanBar.position.set(0, 0.014, S * 0.43);
    grp.add(cyanBar);

    const goldSub = new THREE.Mesh(
      sharedGeo('stDnGoldSub', () => new THREE.BoxGeometry(S * 0.78, 0.018, 0.13)),
      goldMat
    );
    goldSub.position.set(0, 0.006, S * 0.43);
    grp.add(goldSub);
  }
}

function buildPortalArchway(parentGroup, spec, style, roomId, span) {
  const { minX, maxX, minY, maxY, dx, dy, isElevator, isCabinDoor } = span;
  const cx = ((minX + maxX) * 0.5 + 0.5) * S - (spec.w * S) * 0.5;
  const cz = ((minY + maxY) * 0.5 + 0.5) * S - (spec.h * S) * 0.5;
  const spanCount = dx === 0 ? maxX - minX + 1 : maxY - minY + 1;
  const spanW = spanCount * S;

  // Yaw aligns local +Z with the open approach direction (dx, dy)
  let yaw = 0;
  if (dy === 1) yaw = 0;
  else if (dy === -1) yaw = Math.PI;
  else if (dx === 1) yaw = Math.PI * 0.5;
  else if (dx === -1) yaw = -Math.PI * 0.5;

  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const archZ = -S * 0.43;
  const pillarHalfX = Math.max(0.46, spanW * 0.5 - 0.11);
  const { tileset, complex, pal } = style;

  if (tileset === 'FOREST') {
    const postMat = getStdMat(0x5c2d0c, { roughness: 0.86, metalness: 0.03, flatShading: true });
    const beamMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });
    const mossMat = getStdMat(0x166534, { roughness: 0.82, metalness: 0.02, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, metalness: 0.02, flatShading: true });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(sharedGeo('archForestPost', () => new THREE.CylinderGeometry(0.14, 0.18, 2.35, 6)), postMat);
      post.position.set(side * pillarHalfX, 1.175, archZ);
      post.castShadow = true;
      grp.add(post);

      const collar = new THREE.Mesh(sharedGeo('archForestCollar', () => new THREE.CylinderGeometry(0.20, 0.20, 0.16, 6)), beamMat);
      collar.position.set(side * pillarHalfX, 0.08, archZ);
      grp.add(collar);

      const brace = new THREE.Mesh(sharedGeo('archForestBrace', () => new THREE.BoxGeometry(0.11, 0.52, 0.11)), beamMat);
      brace.position.set(side * (pillarHalfX - 0.22), 1.96, archZ);
      brace.rotation.z = side * 0.72;
      grp.add(brace);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.44, 0.24, 0.26), beamMat);
    lintel.position.set(0, 2.28, archZ);
    lintel.castShadow = true;
    grp.add(lintel);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.62, 0.14, 0.36), postMat);
    roofCap.position.set(0, 2.45, archZ);
    grp.add(roofCap);

    for (const mx of [-pillarHalfX * 0.5, pillarHalfX * 0.45]) {
      const moss = new THREE.Mesh(sharedGeo('archForestMoss', () => new THREE.BoxGeometry(0.62, 0.12, 0.24)), mossMat);
      moss.position.set(mx, 2.54, archZ);
      grp.add(moss);
    }

    const plaque = new THREE.Mesh(sharedGeo('archForestSign', () => new THREE.BoxGeometry(0.96, 0.24, 0.06)), signMat);
    plaque.position.set(0, 2.28, archZ + 0.14);
    grp.add(plaque);
    return;
  }

  // Architectural / Cavern / Ship / Cemetery / Facility Portal Archway
  const isCavern = tileset === 'CAVERN';
  const isShip = tileset === 'SHIP';
  const isCemetery = tileset === 'CEMETERY';
  const pillarW = spanCount === 1 ? 0.18 : 0.24;
  const pillarH = 2.24;
  const pillarColor = isCavern ? pal.wall : isShip ? 0x5b321b : pal.baseboard ?? pal.wallCap;
  const trimColor = isShip
    ? 0xd97706
    : isCemetery
    ? 0xa78bfa
    : complex === 'power_plant'
    ? 0xf59e0b
    : complex === 'rocket_hideout'
    ? 0xdc2626
    : complex === 'silph_co'
    ? 0x22d3ee
    : complex === 'pokemon_mansion'
    ? 0x991b1b
    : pal.accent ?? 0xf59e0b;

  const pillarMat = getStdMat(pillarColor, { roughness: isShip ? 0.72 : 0.82, metalness: 0.08, flatShading: true });
  const lintelMat = getStdMat(
    isShip ? 0x3b1f0f : pal.wallCap ?? pal.cornice ?? 0x334155,
    { roughness: 0.78, metalness: 0.1, flatShading: true }
  );
  const trimMat = getStdMat(trimColor, { roughness: isShip ? 0.36 : 0.45, metalness: isShip ? 0.46 : 0.22, flatShading: true });
  const glowColor = isCavern
    ? pal.accent ?? 0xf59e0b
    : isShip
    ? 0xfde047
    : isCemetery
    ? 0xc084fc
    : complex === 'rocket_hideout'
    ? 0xef4444
    : complex === 'silph_co'
    ? 0x22d3ee
    : 0xfacc15;
  const beaconMat = getEmissiveMat(glowColor, glowColor, 0.7, { roughness: 0.25, flatShading: true });
  const portalVoidMat = getStdMat(0x060911, { roughness: 0.96, flatShading: true });
  const totalW = pillarHalfX * 2 + pillarW + 0.16;

  // South-edge cutaway doorway jamb bollards (~0.85m tall) so the 3/4 camera is never blocked
  if (dy === -1) {
    const sillMat = getStdMat(isShip ? 0x94a3b8 : 0x64748b, { roughness: 0.76, metalness: 0.08, flatShading: true });
    const kickMat = getStdMat(isShip ? 0xeab308 : trimColor, { roughness: 0.42, metalness: 0.42, flatShading: true });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.055, 0.24), sillMat);
    sill.position.set(0, 0.025, archZ);
    sill.receiveShadow = true;
    grp.add(sill);

    const kick = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, totalW - 0.32), 0.018, 0.06), kickMat);
    kick.position.set(0, 0.056, archZ - 0.03);
    grp.add(kick);

    const bollardJambMat = isShip
      ? getStdMat(0x6b3a20, { roughness: 0.7, metalness: 0.06, flatShading: true })
      : pillarMat;
    const bollardCapMat = isShip
      ? getStdMat(0xf5ebd6, { roughness: 0.65, metalness: 0.12, flatShading: true })
      : trimMat;

    for (const side of [-1, 1]) {
      const px = side * pillarHalfX;
      const plinth = new THREE.Mesh(
        sharedGeo(`cutPlinth_${pillarW}`, () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.26)),
        lintelMat
      );
      plinth.position.set(px, 0.07, archZ);
      plinth.castShadow = false;
      grp.add(plinth);

      if (isCavern) {
        const cairn = new THREE.Mesh(
          sharedGeo(`cutCavPil_${roomId}`, () => buildFacetedRockGeo(0.14, 0.19, 0.72, 6, 2, 0.12, 0.04, 23)),
          pillarMat
        );
        cairn.position.set(px, 0.12, archZ);
        cairn.castShadow = false;
        grp.add(cairn);
      } else {
        const jamb = new THREE.Mesh(
          sharedGeo(`cutJamb_${pillarW}`, () => new THREE.BoxGeometry(pillarW, 0.66, 0.22)),
          bollardJambMat
        );
        jamb.position.set(px, 0.47, archZ);
        jamb.castShadow = false;
        grp.add(jamb);
      }

      const cap = new THREE.Mesh(
        sharedGeo(`cutCap_${pillarW}`, () => new THREE.BoxGeometry(pillarW + 0.08, 0.08, 0.26)),
        bollardCapMat
      );
      cap.position.set(px, 0.84, archZ);
      cap.castShadow = false;
      grp.add(cap);

      const pip = new THREE.Mesh(
        sharedGeo('cutPip', () => new THREE.BoxGeometry(0.10, 0.10, 0.06)),
        isCabinDoor ? trimMat : beaconMat
      );
      pip.position.set(px, 0.60, archZ + 0.12);
      grp.add(pip);
    }
    return;
  }

  // S.S. Anne framed mahogany cabin door with brass porthole trim (north/west/east walls)
  if (isCabinDoor) {
    const mahoganyMat = getStdMat(0x5b321b, { roughness: 0.72, metalness: 0.06, flatShading: true });
    const leafMat = getStdMat(0x7c3f1d, { roughness: 0.66, metalness: 0.06, flatShading: true });
    const insetMat = getStdMat(0x4a2511, { roughness: 0.76, metalness: 0.04, flatShading: true });
    const brassMat = getStdMat(0xeab308, { roughness: 0.34, metalness: 0.55, flatShading: true });
    const creamMat = getStdMat(0xf5ebd6, { roughness: 0.72, metalness: 0.05, flatShading: true });
    const glassMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.35, { roughness: 0.18, metalness: 0.25 });

    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.045, 0.24), brassMat);
    sill.position.set(0, 0.022, archZ + 0.02);
    grp.add(sill);

    const leafW = Math.max(0.74, pillarHalfX * 2 - 0.12);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, 2.08, 0.09), leafMat);
    leaf.position.set(0, 1.04, archZ - 0.04);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    grp.add(leaf);

    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.16, 0.68, 0.04), insetMat);
    lowerPanel.position.set(0, 0.56, archZ + 0.01);
    grp.add(lowerPanel);

    const leafCount = spanCount >= 2 ? 2 : 1;
    const portholeXs = leafCount === 2 ? [-leafW * 0.24, leafW * 0.24] : [0];
    if (leafCount === 2) {
      const stile = new THREE.Mesh(sharedGeo('cabinCenterStile', () => new THREE.BoxGeometry(0.08, 2.06, 0.12)), mahoganyMat);
      stile.position.set(0, 1.04, archZ - 0.02);
      grp.add(stile);
    }

    for (const px of portholeXs) {
      const ring = new THREE.Mesh(
        sharedGeo('cabinPortholeRing', () => new THREE.TorusGeometry(0.18, 0.038, 8, 16)),
        brassMat
      );
      ring.position.set(px, 1.44, archZ + 0.025);
      grp.add(ring);

      const glass = new THREE.Mesh(
        sharedGeo('cabinPortholeGlass', () => {
          const g = new THREE.CylinderGeometry(0.155, 0.155, 0.04, 12);
          g.rotateX(Math.PI * 0.5);
          return g;
        }),
        glassMat
      );
      glass.position.set(px, 1.44, archZ + 0.015);
      grp.add(glass);

      const plaque = new THREE.Mesh(sharedGeo('cabinPlaque', () => new THREE.BoxGeometry(0.30, 0.075, 0.03)), brassMat);
      plaque.position.set(px, 1.82, archZ + 0.02);
      grp.add(plaque);
    }

    const knob = new THREE.Mesh(sharedGeo('cabinKnob', () => new THREE.SphereGeometry(0.052, 8, 6)), brassMat);
    knob.position.set(leafCount === 2 ? 0.14 : leafW * 0.34, 0.96, archZ + 0.045);
    grp.add(knob);

    for (const side of [-1, 1]) {
      const px = side * pillarHalfX;
      const pil = new THREE.Mesh(sharedGeo(`archPil_${pillarW}`, () => new THREE.BoxGeometry(pillarW, pillarH, 0.26)), mahoganyMat);
      pil.position.set(px, pillarH * 0.5, archZ);
      pil.castShadow = true;
      grp.add(pil);

      const plinth = new THREE.Mesh(sharedGeo('archPlinth', () => new THREE.BoxGeometry(pillarW + 0.08, 0.2, 0.32)), lintelMat);
      plinth.position.set(px, 0.1, archZ);
      grp.add(plinth);

      const cap = new THREE.Mesh(sharedGeo('archCap', () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.32)), brassMat);
      cap.position.set(px, pillarH - 0.07, archZ);
      grp.add(cap);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.24, 0.30), mahoganyMat);
    lintel.position.set(0, pillarH + 0.06, archZ);
    lintel.castShadow = true;
    grp.add(lintel);

    const pediment = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.72, 0.12, 0.33), creamMat);
    pediment.position.set(0, pillarH + 0.22, archZ);
    grp.add(pediment);
    return;
  }

  // Recessed dark threshold backing behind arch
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.7, pillarHalfX * 2 - pillarW * 0.5), pillarH - 0.12, 0.08),
    portalVoidMat
  );
  backPanel.position.set(0, (pillarH - 0.12) * 0.5, archZ - 0.09);
  grp.add(backPanel);

  // Twin side pillars + capitals + glowing sconces
  for (const side of [-1, 1]) {
    const px = side * pillarHalfX;
    const pilGeo = isCavern
      ? sharedGeo(`archCavPil_${roomId}`, () => buildFacetedRockGeo(0.14, 0.19, pillarH, 6, 2, 0.12, 0.04, 19))
      : sharedGeo(`archPil_${pillarW}`, () => new THREE.BoxGeometry(pillarW, pillarH, 0.26));
    const pil = new THREE.Mesh(pilGeo, pillarMat);
    pil.position.set(px, isCavern ? 0 : pillarH * 0.5, archZ);
    pil.castShadow = true;
    grp.add(pil);

    const plinth = new THREE.Mesh(
      sharedGeo('archPlinth', () => new THREE.BoxGeometry(pillarW + 0.08, 0.2, 0.32)),
      lintelMat
    );
    plinth.position.set(px, 0.1, archZ);
    grp.add(plinth);

    const cap = new THREE.Mesh(
      sharedGeo('archCap', () => new THREE.BoxGeometry(pillarW + 0.08, 0.14, 0.32)),
      trimMat
    );
    cap.position.set(px, pillarH - 0.07, archZ);
    grp.add(cap);

    const sconce = new THREE.Mesh(
      sharedGeo('archSconce', () => new THREE.BoxGeometry(0.12, 0.16, 0.10)),
      beaconMat
    );
    sconce.position.set(px, 1.56, archZ + 0.14);
    grp.add(sconce);
  }

  // Heavy top lintel + cornice pediment + glowing indicator/crest
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.26, 0.30), lintelMat);
  lintel.position.set(0, pillarH + 0.06, archZ);
  lintel.castShadow = true;
  grp.add(lintel);

  const pediment = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.68, 0.16, 0.34), trimMat);
  pediment.position.set(0, pillarH + 0.24, archZ);
  grp.add(pediment);

  const signW = isElevator ? Math.min(0.85, totalW * 0.52) : Math.min(1.0, totalW * 0.58);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(signW, 0.12, 0.06), beaconMat);
  beacon.position.set(0, pillarH + 0.06, archZ + 0.16);
  grp.add(beacon);

  if (isElevator) {
    // Elevator steel header & side panel button box
    const panel = new THREE.Mesh(sharedGeo('elevBtnBox', () => new THREE.BoxGeometry(0.12, 0.28, 0.08)), lintelMat);
    panel.position.set(pillarHalfX + 0.06, 1.1, archZ + 0.16);
    grp.add(panel);
  }
}

function buildWaterWhirlpool(parentGroup, x, z, style) {
  const grp = new THREE.Group();
  grp.position.set(x, -0.02, z);
  parentGroup.add(grp);

  const outerMat = getEmissiveMat(0xbae6fd, 0x38bdf8, 0.45, { roughness: 0.25, flatShading: true });
  const midMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.55, { roughness: 0.22, flatShading: true });
  const coreMat = getStdMat(0x082f49, { roughness: 0.3, metalness: 0.2, flatShading: true });

  const outerRing = new THREE.Mesh(
    sharedGeo('whirlOuter', () => new THREE.RingGeometry(0.36, 0.52, 14)),
    outerMat
  );
  outerRing.rotation.x = -Math.PI * 0.5;
  outerRing.position.y = 0.006;
  grp.add(outerRing);

  const midRing = new THREE.Mesh(
    sharedGeo('whirlMid', () => new THREE.RingGeometry(0.18, 0.31, 12)),
    midMat
  );
  midRing.rotation.x = -Math.PI * 0.5;
  midRing.position.y = 0.003;
  grp.add(midRing);

  const core = new THREE.Mesh(
    sharedGeo('whirlCore', () => new THREE.CylinderGeometry(0.17, 0.12, 0.03, 12)),
    coreMat
  );
  core.position.y = -0.006;
  grp.add(core);

  // Swirling foam blades
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const arm = new THREE.Mesh(sharedGeo('whirlArm', () => new THREE.BoxGeometry(0.28, 0.016, 0.07)), outerMat);
    arm.position.set(Math.cos(ang) * 0.27, 0.012, Math.sin(ang) * 0.27);
    arm.rotation.y = -ang + 0.55;
    grp.add(arm);
  }
}

/**
 * Elevated icy-stone pier & stair landing for stair warps placed directly on WATER tiles
 * (e.g., Seafoam Islands B3F/B4F (20,17) and (21,17)). Rises clearly above water top (-0.04)
 * to deck height y=+0.21 with beveled icy-stone curbs, handrails, and fused neighbor edges.
 */
function buildWaterStairLanding(parentGroup, x, z, isUp, yaw, pal, { tx, ty, joinPlusX = false, joinMinusX = false } = {}) {
  const grp = new THREE.Group();
  grp.name = 'WaterStairLanding';
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  grp.userData = {
    isWaterStairLanding: true,
    tx,
    ty,
    isUp,
    deckTopY: 0.21,
    waterTopY: -0.04,
  };
  parentGroup.add(grp);

  const deckY = 0.21;
  const plinthMat = getStdMat(pal.wallDeep ?? 0x1e3447, { roughness: 0.9, metalness: 0.04, flatShading: true });
  const riserMat = getStdMat(pal.wall ?? 0x4b7494, { roughness: 0.84, metalness: 0.05, flatShading: true });
  const deckMat = getStdMat(0xd0ecfc, { roughness: 0.78, metalness: 0.04, flatShading: true });
  const treadMat = getStdMat(0xeef9ff, { roughness: 0.68, metalness: 0.06, flatShading: true });
  const curbMat = getStdMat(0x7dd3fc, { roughness: 0.74, metalness: 0.08, flatShading: true });
  const railMat = getStdMat(pal.wallCap ?? 0x2f4d66, { roughness: 0.76, metalness: 0.12, flatShading: true });
  const shaftMat = getStdMat(0x060b14, { roughness: 0.98, metalness: 0.02, flatShading: true });

  // Solid submerged icy-stone pier foundation from bedrock (-0.42) up to +0.16 (0.20m above water top -0.04)
  const foundationW = S * 1.02;
  const foundation = new THREE.Mesh(
    sharedGeo('wslFoundation', () => new THREE.BoxGeometry(foundationW, 0.58, S * 1.02)),
    plinthMat
  );
  foundation.position.set(0, -0.13, 0);
  foundation.receiveShadow = true;
  grp.add(foundation);

  // Beveled stone waterline collar rising slightly out of the water around open edges
  const waterCollar = new THREE.Mesh(
    sharedGeo('wslWaterCollar', () => new THREE.BoxGeometry(S * 1.04, 0.10, S * 1.04)),
    riserMat
  );
  waterCollar.position.set(0, 0.01, 0);
  waterCollar.receiveShadow = true;
  grp.add(waterCollar);

  // Elevated frosty stone pier deck apron (+0.16..+0.21)
  const deckSlab = new THREE.Mesh(
    sharedGeo('wslDeckSlab', () => new THREE.BoxGeometry(S * 1.02, 0.055, S * 1.04)),
    deckMat
  );
  deckSlab.position.set(0, deckY - 0.0275, 0);
  deckSlab.receiveShadow = true;
  grp.add(deckSlab);

  // Crisp beveled approach apron step dipping toward the open water side (+Z local)
  const frontStep = new THREE.Mesh(
    sharedGeo('wslFrontStep', () => new THREE.BoxGeometry(S * 0.98, 0.08, 0.14)),
    curbMat
  );
  frontStep.position.set(0, 0.09, S * 0.50);
  frontStep.receiveShadow = true;
  grp.add(frontStep);

  // Open side flags (1 = local +X, -1 = local -X)
  const outerSides = [];
  if (!joinPlusX) outerSides.push(1);
  if (!joinMinusX) outerSides.push(-1);

  const steps = 4;
  const stepD = (S * 0.72) / steps;

  if (isUp) {
    // Ascending B4F -> B3F icy-stone staircase rising cleanly above the pier deck (+0.21 -> +0.85)
    const amberEmissive = getEmissiveMat(0xf59e0b, 0xd97706, 0.58, { roughness: 0.28, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.31 - (i + 0.5) * stepD;
      const stepH = (i + 1) * 0.16;
      const riser = new THREE.Mesh(
        sharedGeo(`wslUpRiser_${i}`, () => new THREE.BoxGeometry(S * 0.96, stepH, stepD * 0.96)),
        riserMat
      );
      riser.position.set(0, deckY + stepH * 0.5, sz);
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(
        sharedGeo('wslUpNosing', () => new THREE.BoxGeometry(S * 0.98, 0.04, stepD * 1.04)),
        treadMat
      );
      nosing.position.set(0, deckY + stepH + 0.008, sz);
      nosing.receiveShadow = true;
      grp.add(nosing);
    }

    // Back icy-stone parapet cap behind the top landing (-Z local)
    const backWall = new THREE.Mesh(
      sharedGeo('wslUpBackWall', () => new THREE.BoxGeometry(S * 1.02, 0.78, 0.12)),
      railMat
    );
    backWall.position.set(0, deckY + 0.39, -S * 0.46);
    backWall.receiveShadow = true;
    grp.add(backWall);

    const topBar = new THREE.Mesh(
      sharedGeo('wslAmberTop', () => new THREE.BoxGeometry(S * 0.90, 0.05, 0.12)),
      amberEmissive
    );
    topBar.position.set(0, deckY + 0.67, -S * 0.38);
    grp.add(topBar);

    const entryStrip = new THREE.Mesh(
      sharedGeo('wslUpEntry', () => new THREE.BoxGeometry(S * 0.92, 0.03, 0.09)),
      amberEmissive
    );
    entryStrip.position.set(0, deckY + 0.016, S * 0.43);
    grp.add(entryStrip);

    // Outer beveled icy-stone curbs, handrails & glowing bollard posts (skipped on shared inner seam!)
    for (const side of outerSides) {
      const sx = side * (S * 0.46);
      const curb = new THREE.Mesh(
        sharedGeo('wslUpCurb', () => new THREE.BoxGeometry(0.13, 0.76, S * 0.96)),
        railMat
      );
      curb.position.set(sx, deckY + 0.38, -0.02);
      curb.receiveShadow = true;
      grp.add(curb);

      const trim = new THREE.Mesh(
        sharedGeo('wslUpCurbTrim', () => new THREE.BoxGeometry(0.15, 0.06, S * 0.98)),
        curbMat
      );
      trim.position.set(sx, deckY + 0.77, -0.02);
      grp.add(trim);

      const backPost = new THREE.Mesh(
        sharedGeo('wslPostCap', () => new THREE.BoxGeometry(0.16, 0.12, 0.16)),
        amberEmissive
      );
      backPost.position.set(sx, deckY + 0.84, -S * 0.42);
      grp.add(backPost);

      const frontBollard = new THREE.Mesh(
        sharedGeo('wslFrontBollard', () => new THREE.BoxGeometry(0.14, 0.32, 0.14)),
        railMat
      );
      frontBollard.position.set(sx, deckY + 0.16, S * 0.42);
      grp.add(frontBollard);

      const frontCap = new THREE.Mesh(
        sharedGeo('wslFrontCap', () => new THREE.BoxGeometry(0.16, 0.09, 0.16)),
        amberEmissive
      );
      frontCap.position.set(sx, deckY + 0.35, S * 0.42);
      grp.add(frontCap);
    }
  } else {
    // Descending B3F -> B4F elevated icy-stone pier collar with recessed shaft ABOVE water top (-0.04)
    const cyanMat = getEmissiveMat(0x38bdf8, 0x0284c7, 0.62, { roughness: 0.26, flatShading: true });
    const goldMat = getEmissiveMat(0xfacc15, 0xca8a04, 0.45, { roughness: 0.3, flatShading: true });

    // Raised stairwell rim on top of pier deck so descending pit is unmistakable & never submerged
    const rimTopY = deckY + 0.12;
    const shaftFloor = new THREE.Mesh(
      sharedGeo('wslDnShaftBot', () => new THREE.BoxGeometry(S * 0.98, 0.05, S * 0.86)),
      shaftMat
    );
    shaftFloor.position.set(0, -0.015, -0.06);
    grp.add(shaftFloor);

    const backWall = new THREE.Mesh(
      sharedGeo('wslDnBackWall', () => new THREE.BoxGeometry(S * 1.02, 0.34, 0.14)),
      railMat
    );
    backWall.position.set(0, 0.17, -S * 0.45);
    backWall.receiveShadow = true;
    grp.add(backWall);

    const backCap = new THREE.Mesh(
      sharedGeo('wslDnBackCap', () => new THREE.BoxGeometry(S * 1.02, 0.06, 0.16)),
      curbMat
    );
    backCap.position.set(0, rimTopY + 0.04, -S * 0.45);
    grp.add(backCap);

    // Visible descending icy-stone steps stepping cleanly from deck (+0.21) down to +0.01 (above water -0.04!)
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.30 - (i + 0.5) * stepD;
      const yTop = deckY - 0.02 - i * 0.05;
      const stepBody = new THREE.Mesh(
        sharedGeo('wslDnStep', () => new THREE.BoxGeometry(S * 0.94, 0.06, stepD * 0.96)),
        riserMat
      );
      stepBody.position.set(0, yTop - 0.03, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(
        sharedGeo('wslDnTread', () => new THREE.BoxGeometry(S * 0.94, 0.022, stepD * 1.0)),
        treadMat
      );
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }

    // Crisp cyan & gold pier threshold trim facing the open water approach (+Z local)
    const cyanBar = new THREE.Mesh(
      sharedGeo('wslDnCyanBar', () => new THREE.BoxGeometry(S * 0.90, 0.036, 0.10)),
      cyanMat
    );
    cyanBar.position.set(0, deckY + 0.018, S * 0.44);
    grp.add(cyanBar);

    const goldSub = new THREE.Mesh(
      sharedGeo('wslDnGoldSub', () => new THREE.BoxGeometry(S * 0.96, 0.02, 0.14)),
      goldMat
    );
    goldSub.position.set(0, deckY + 0.008, S * 0.44);
    grp.add(goldSub);

    // Outer beveled icy-stone curbs, handrails & glowing cyan/gold corner bollards
    for (const side of outerSides) {
      const sx = side * (S * 0.46);
      const curb = new THREE.Mesh(
        sharedGeo('wslDnCurb', () => new THREE.BoxGeometry(0.13, 0.36, S * 0.96)),
        railMat
      );
      curb.position.set(sx, 0.18, -0.02);
      curb.receiveShadow = true;
      grp.add(curb);

      const cap = new THREE.Mesh(
        sharedGeo('wslDnCurbTrim', () => new THREE.BoxGeometry(0.15, 0.055, S * 0.98)),
        curbMat
      );
      cap.position.set(sx, rimTopY + 0.05, -0.02);
      grp.add(cap);

      const handrail = new THREE.Mesh(
        sharedGeo('wslDnRail', () => new THREE.BoxGeometry(0.06, 0.05, S * 0.84)),
        curbMat
      );
      handrail.position.set(sx, deckY + 0.40, -0.02);
      grp.add(handrail);

      for (const pz of [S * 0.40, -S * 0.42]) {
        const post = new THREE.Mesh(
          sharedGeo('wslDnPost', () => new THREE.BoxGeometry(0.13, 0.24, 0.13)),
          railMat
        );
        post.position.set(sx, rimTopY + 0.12, pz);
        grp.add(post);

        const glow = new THREE.Mesh(
          sharedGeo('wslDnPostGlow', () => new THREE.BoxGeometry(0.15, 0.09, 0.15)),
          pz > 0 ? goldMat : cyanMat
        );
        glow.position.set(sx, rimTopY + 0.26, pz);
        grp.add(glow);
      }
    }
  }
}

export {
  buildStaircaseMesh, buildPortalArchway, buildWaterWhirlpool, buildWaterStairLanding,
};
