/**
 * pokeredParityBuilder submodule: custom landmarks (pickup truck, S.S. Anne hull/gangway), room detail dressers, staircase and portal meshes.
 * Split verbatim out of pokeredParityBuilder.js (pure refactor); import the public API from ../pokeredParityBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, mergePartGeometries } from '../dungeonStyles.js';
import { interiorTileToLocal } from '../pokeredInteriorBuilder.js';
import { PARITY_TILES } from '../../data/pokeredParityData.js';
import { S, sharedGeo, buildInstancedLayer } from './tileUtils.js';

// ---------------------------------------------------------------------------
// Custom Flat-Shaded Landmarks (Pickup Truck, S.S. Anne Hull, Copycat Props)
// ---------------------------------------------------------------------------

function buildPickupTruckMesh(parentGroup, x, z) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  parentGroup.add(grp);

  const bodyMat = getStdMat(0xdc2626, { roughness: 0.56, metalness: 0.18, flatShading: true });
  const cabRoofMat = getStdMat(0xf8fafc, { roughness: 0.62, metalness: 0.08, flatShading: true });
  const glassMat = getStdMat(0x38bdf8, { roughness: 0.25, metalness: 0.22, flatShading: true });
  const tireMat = getStdMat(0x1e293b, { roughness: 0.86, flatShading: true });
  const hubMat = getStdMat(0xcbd5e1, { roughness: 0.42, metalness: 0.35, flatShading: true });
  const bedMat = getStdMat(0x475569, { roughness: 0.8, flatShading: true });
  const lampMat = getStdMat(0xfef08a, { roughness: 0.3, flatShading: true });

  // Chassis & Pickup Bed (facing -X along pier)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 1.02), tireMat);
  chassis.position.set(0, 0.24, 0);
  chassis.castShadow = true;
  grp.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 1.04), bodyMat);
  hood.position.set(-0.74, 0.50, 0);
  hood.castShadow = true;
  grp.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 1.02), bodyMat);
  cab.position.set(-0.10, 0.72, 0);
  cab.castShadow = true;
  grp.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.10, 1.04), cabRoofMat);
  cabRoof.position.set(-0.10, 1.14, 0);
  grp.add(cabRoof);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.88), glassMat);
  windshield.position.set(-0.46, 0.88, 0);
  grp.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.30, 1.04), glassMat);
  sideWin.position.set(-0.10, 0.88, 0);
  grp.add(sideWin);

  // Rear cargo bed walls
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 1.04), bodyMat);
  bedBase.position.set(0.68, 0.48, 0);
  bedBase.castShadow = true;
  grp.add(bedBase);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.88), bedMat);
  bedFloor.position.set(0.68, 0.64, 0);
  grp.add(bedFloor);

  for (const bx of [-1.11, 1.13]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 1.08), hubMat);
    bumper.position.set(bx, 0.28, 0);
    grp.add(bumper);
  }
  for (const lz of [-0.36, 0.36]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.18), lampMat);
    lamp.position.set(-1.08, 0.50, lz);
    grp.add(lamp);
  }
  for (const wx of [-0.66, 0.66]) {
    for (const wz of [-0.50, 0.50]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), tireMat);
      tire.rotation.x = Math.PI * 0.5;
      tire.position.set(wx, 0.22, wz);
      tire.castShadow = false;
      grp.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), hubMat);
      hub.rotation.x = Math.PI * 0.5;
      hub.position.set(wx, 0.22, wz);
      grp.add(hub);
    }
  }
  return grp;
}

function buildSSAnneDockedHull(parentGroup, spec) {
  // Moored liner hull spanning x: 10..17, y: 3..5 in vermilion_dock
  const center = interiorTileToLocal(spec, 13.5, 4);
  const grp = new THREE.Group();
  grp.position.set(center.x, 0, center.z);
  parentGroup.add(grp);

  const hullMat = getStdMat(0xf8fafc, { roughness: 0.64, metalness: 0.06, flatShading: true });
  const keelMat = getStdMat(0x1e293b, { roughness: 0.78, flatShading: true });
  const stripeMat = getStdMat(0xdc2626, { roughness: 0.58, flatShading: true });
  const deckMat = getStdMat(0xb45309, { roughness: 0.82, flatShading: true });
  const glassMat = getStdMat(0x38bdf8, { roughness: 0.28, metalness: 0.2, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.35, flatShading: true });

  const hullW = 8 * S - 0.12;
  const hullD = 3 * S - 0.12;

  const keel = new THREE.Mesh(new THREE.BoxGeometry(hullW, 0.42, hullD), keelMat);
  keel.position.set(0, 0.12, 0);
  grp.add(keel);

  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.16, 0.78, hullD - 0.16), hullMat);
  mainHull.position.set(0, 0.72, 0);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  grp.add(mainHull);

  const redStripe = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.10, 0.16, hullD - 0.10), stripeMat);
  redStripe.position.set(0, 0.44, 0);
  grp.add(redStripe);

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.74, 0.10, hullD * 0.74), deckMat);
  upperDeck.position.set(0, 1.16, 0);
  grp.add(upperDeck);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.48, 0.56, hullD * 0.56), hullMat);
  bridge.position.set(0, 1.48, 0);
  bridge.castShadow = true;
  grp.add(bridge);

  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.44, 0.18, hullD * 0.58), glassMat);
  bridgeWin.position.set(0, 1.56, 0);
  grp.add(bridgeWin);

  // Twin iconic red/black smokestacks
  for (const fx of [-1.2, 1.2]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8), stripeMat);
    stack.position.set(fx, 2.08, 0);
    stack.castShadow = true;
    grp.add(stack);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.18, 8), keelMat);
    cap.position.set(fx, 2.54, 0);
    grp.add(cap);
  }

  // Porthole row along north pier-facing hull wall
  for (let i = -3; i <= 3; i++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 8), brassMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(i * 1.15, 0.82, -(hullD * 0.5 - 0.04));
    grp.add(ring);
  }
  // Crisp brass railing along north edge of upper deck
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(hullW * 0.72, 0.06, 0.06), brassMat);
  railBar.position.set(0, 1.38, -(hullD * 0.37 - 0.04));
  grp.add(railBar);
}

function buildSSAnneGangway(parentGroup, spec) {
  // Boarding gangway bridging pier (14,0)->(14,1)->(14,2) straight to S.S. Anne hull (14,3)
  const midPt = interiorTileToLocal(spec, 14, 1.8);
  const grp = new THREE.Group();
  grp.position.set(midPt.x, 0, midPt.z);
  parentGroup.add(grp);

  const plankMat = getStdMat(0xb68652, { roughness: 0.86, flatShading: true });
  const beamMat = getStdMat(0x5c3416, { roughness: 0.88, flatShading: true });
  const postMat = getStdMat(0x78350f, { roughness: 0.82, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.32, flatShading: true });
  const ropeMat = getStdMat(0xe5d3b3, { roughness: 0.88, flatShading: true });

  const rampLen = S * 1.78;
  const rampW = S * 1.06;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.12, rampLen), plankMat);
  deck.position.set(0, 0.06, 0.10);
  deck.rotation.x = -0.10;
  deck.receiveShadow = true;
  deck.castShadow = true;
  grp.add(deck);

  for (const sx of [-1, 1]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, rampLen + 0.08), beamMat);
    stringer.position.set(sx * (rampW * 0.5 - 0.04), 0.05, 0.10);
    stringer.rotation.x = -0.10;
    grp.add(stringer);

    for (const pz of [-0.62, 0.12, 0.86]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.11), postMat);
      post.position.set(sx * (rampW * 0.5 - 0.04), 0.38, pz);
      post.castShadow = true;
      grp.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.15), brassMat);
      cap.position.set(sx * (rampW * 0.5 - 0.04), 0.76, pz);
      grp.add(cap);
    }
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, rampLen * 0.86), ropeMat);
    rope.position.set(sx * (rampW * 0.5 - 0.04), 0.60, 0.12);
    rope.rotation.x = -0.10;
    grp.add(rope);
  }
}

function buildTruckParkingPad(parentGroup, spec) {
  // Grounded concrete parking bay directly beneath Vermilion Truck at (20..21, 0)
  const pt = interiorTileToLocal(spec, 20.5, 0);
  const padMat = getStdMat(0x94a3b8, { roughness: 0.9, flatShading: true });
  const stripeMat = getStdMat(0xf59e0b, { roughness: 0.74, flatShading: true });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(S * 2.38, 0.024, S * 1.12), padMat);
  pad.position.set(pt.x, 0.008, pt.z);
  pad.receiveShadow = true;
  parentGroup.add(pad);

  for (const dz of [-0.50, 0.50]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(S * 2.26, 0.028, 0.06), stripeMat);
    stripe.position.set(pt.x, 0.010, pt.z + dz);
    parentGroup.add(stripe);
  }
}

function buildFloorRunnerLayer(parentGroup, spec, pal, roomId) {
  const runnerSpecs = {
    cerulean_badge_house: [[2, 1, 2, 6]],
    fuchsia_good_rod_house: [[2, 1, 2, 6]],
    safari_zone_gate: [[3, 1, 4, 4]],
    route5_gate: [[3, 1, 4, 4]],
    route6_gate: [[3, 1, 4, 4]],
    route7_gate: [[1, 3, 4, 4]],
    route8_gate: [[1, 3, 4, 4]],
    route11_gate_1f: [[1, 4, 6, 5]],
    route12_gate_1f: [[4, 1, 5, 6]],
    route15_gate_1f: [[1, 4, 6, 5]],
    route16_gate_1f: [[1, 8, 6, 9], [1, 2, 6, 3]],
    route18_gate_1f: [[1, 4, 6, 5]],
    viridian_forest_south_gate: [[4, 1, 5, 6]],
    viridian_forest_north_gate: [[4, 1, 5, 6]],
    route2_gate: [[4, 1, 5, 6]],
  };
  const rects = runnerSpecs[roomId];
  if (!rects) return;

  const runnerMat = getStdMat(pal.path ?? pal.accent ?? 0x64748b, {
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const borderMat = getStdMat(pal.baseboard ?? pal.curb ?? 0x334155, {
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });

  for (const [x0, y0, x1, y1] of rects) {
    const cx = ((x0 + x1) * 0.5 + 0.5) * S - spec.w * S * 0.5;
    const cz = ((y0 + y1) * 0.5 + 0.5) * S - spec.h * S * 0.5;
    const rw = (x1 - x0 + 1) * S - 0.14;
    const rd = (y1 - y0 + 1) * S - 0.14;
    const border = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.10, 0.014, rd + 0.10), borderMat);
    border.position.set(cx, 0.007, cz);
    border.receiveShadow = true;
    parentGroup.add(border);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.020, rd), runnerMat);
    strip.position.set(cx, 0.010, cz);
    strip.receiveShadow = true;
    parentGroup.add(strip);
  }
}

function isGuardCounterTile(roomId, tx, ty, t) {
  if (t !== PARITY_TILES.WALL) return false;
  if (roomId === 'route7_gate' || roomId === 'route8_gate') {
    return (ty === 2 || ty === 5) && tx >= 1 && tx <= 4;
  }
  if (roomId === 'route11_gate_1f' || roomId === 'route15_gate_1f' || roomId === 'route18_gate_1f') {
    return ty === 2 && tx >= 1 && tx <= 6;
  }
  if (roomId === 'route16_gate_1f') {
    return ty === 6 && tx >= 1 && tx <= 6;
  }
  return false;
}

function getGuardCounterYaw(roomId, ty) {
  if ((roomId === 'route7_gate' || roomId === 'route8_gate') && ty === 5) {
    return Math.PI;
  }
  return 0;
}

function getGuardDeskBlotterTile(roomId) {
  if (roomId === 'route7_gate') return { x: 3, y: 2 };
  if (roomId === 'route8_gate') return { x: 2, y: 2 };
  if (roomId === 'route11_gate_1f' || roomId === 'route15_gate_1f' || roomId === 'route18_gate_1f') {
    return { x: 4, y: 2 };
  }
  if (roomId === 'route16_gate_1f') return { x: 4, y: 6 };
  return null;
}

function getGuardCounterGeo(pal) {
  const key = `guardCounter_${pal.counterBody}_${pal.counterTop}_${pal.accent}`;
  return sharedGeo(key, () => {
    const kick = new THREE.BoxGeometry(S * 1.004, 0.12, S * 0.80);
    const body = new THREE.BoxGeometry(S * 1.004, 0.72, S * 0.84);
    const woodPanel = new THREE.BoxGeometry(S * 0.88, 0.44, 0.045);
    const trim = new THREE.BoxGeometry(S * 1.008, 0.065, S * 0.89);
    // Top reaches y = 0.895 + 0.055 = 0.95m waist-high reception counter
    const top = new THREE.BoxGeometry(S * 1.016, 0.11, S * 0.96);
    const merged = mergePartGeometries([
      { geo: kick, pos: [0, 0.06, 0], color: 0x1e293b },
      { geo: body, pos: [0, 0.48, 0], color: pal.counterBody },
      { geo: woodPanel, pos: [0, 0.46, S * 0.425], color: 0x7c5333 },
      { geo: woodPanel, pos: [0, 0.46, -S * 0.425], color: 0x7c5333 },
      { geo: trim, pos: [0, 0.81, 0], color: pal.accent },
      { geo: top, pos: [0, 0.895, 0], color: pal.counterTop },
    ]);
    kick.dispose();
    body.dispose();
    woodPanel.dispose();
    trim.dispose();
    top.dispose();
    return merged;
  });
}

function getGuardBlotterGeo() {
  return sharedGeo('guardBlotter_v1', () => {
    const pad = new THREE.BoxGeometry(0.58, 0.016, 0.36);
    const sheet = new THREE.BoxGeometry(0.24, 0.022, 0.18);
    const signBase = new THREE.BoxGeometry(0.36, 0.032, 0.08);
    const signFace = new THREE.BoxGeometry(0.34, 0.09, 0.04);
    const pen = new THREE.BoxGeometry(0.022, 0.022, 0.16);
    const merged = mergePartGeometries([
      { geo: pad, pos: [-0.08, 0.008, 0.08], color: 0x1e3a5f },
      { geo: sheet, pos: [-0.14, 0.019, 0.08], color: 0xf8fafc },
      { geo: pen, pos: [0.04, 0.02, 0.10], color: 0xd97706 },
      { geo: signBase, pos: [0.24, 0.016, 0.24], color: 0xb45309 },
      { geo: signFace, pos: [0.24, 0.068, 0.24], color: 0x0f172a },
    ]);
    pad.dispose();
    sheet.dispose();
    signBase.dispose();
    signFace.dispose();
    pen.dispose();
    return merged;
  });
}

function getDiningChairGeo(woodColor, cushionColor) {
  return sharedGeo(`diningChair_${woodColor}_${cushionColor}`, () => {
    const leg = new THREE.BoxGeometry(0.055, 0.37, 0.055);
    const seatFrame = new THREE.BoxGeometry(0.42, 0.048, 0.40);
    const cushion = new THREE.BoxGeometry(0.36, 0.032, 0.34);
    const stile = new THREE.BoxGeometry(0.048, 0.40, 0.048);
    const slatHi = new THREE.BoxGeometry(0.38, 0.08, 0.036);
    const slatLo = new THREE.BoxGeometry(0.36, 0.055, 0.032);
    const merged = mergePartGeometries([
      { geo: leg, pos: [-0.16, 0.185, -0.15], color: woodColor },
      { geo: leg, pos: [0.16, 0.185, -0.15], color: woodColor },
      { geo: leg, pos: [-0.16, 0.185, 0.15], color: woodColor },
      { geo: leg, pos: [0.16, 0.185, 0.15], color: woodColor },
      { geo: seatFrame, pos: [0, 0.388, 0], color: woodColor },
      { geo: cushion, pos: [0, 0.428, 0.01], color: cushionColor },
      { geo: stile, pos: [-0.17, 0.61, -0.16], color: woodColor },
      { geo: stile, pos: [0.17, 0.61, -0.16], color: woodColor },
      { geo: slatHi, pos: [0, 0.77, -0.16], color: woodColor },
      { geo: slatLo, pos: [0, 0.59, -0.16], color: woodColor },
    ]);
    leg.dispose();
    seatFrame.dispose();
    cushion.dispose();
    stile.dispose();
    slatHi.dispose();
    slatLo.dispose();
    return merged;
  });
}

function getDinerStoolGeo() {
  return sharedGeo('dinerStool_v1', () => {
    const base = new THREE.CylinderGeometry(0.18, 0.21, 0.04, 10);
    const pole = new THREE.CylinderGeometry(0.042, 0.048, 0.54, 8);
    const ring = new THREE.TorusGeometry(0.15, 0.016, 5, 10);
    ring.rotateX(Math.PI * 0.5);
    const chromeRim = new THREE.CylinderGeometry(0.20, 0.195, 0.045, 10);
    const seat = new THREE.CylinderGeometry(0.19, 0.195, 0.08, 10);
    const merged = mergePartGeometries([
      { geo: base, pos: [0, 0.02, 0], color: 0x94a3b8 },
      { geo: pole, pos: [0, 0.31, 0], color: 0xcbd5e1 },
      { geo: ring, pos: [0, 0.22, 0], color: 0xcbd5e1 },
      { geo: chromeRim, pos: [0, 0.58, 0], color: 0xe2e8f0 },
      { geo: seat, pos: [0, 0.635, 0], color: 0xc81e1e },
    ]);
    base.dispose();
    pole.dispose();
    ring.dispose();
    chromeRim.dispose();
    seat.dispose();
    return merged;
  });
}

function getDinerPlateSetGeo() {
  return sharedGeo('dinerPlateSet_v1', () => {
    const plate = new THREE.CylinderGeometry(0.16, 0.13, 0.028, 10);
    const rim = new THREE.CylinderGeometry(0.168, 0.162, 0.012, 10);
    const meal = new THREE.CylinderGeometry(0.09, 0.10, 0.032, 8);
    const mug = new THREE.CylinderGeometry(0.048, 0.042, 0.09, 8);
    const coffee = new THREE.CylinderGeometry(0.04, 0.04, 0.012, 8);
    const merged = mergePartGeometries([
      { geo: plate, pos: [-0.08, 0.014, 0], color: 0xf8fafc },
      { geo: rim, pos: [-0.08, 0.024, 0], color: 0xc81e1e },
      { geo: meal, pos: [-0.08, 0.036, 0], color: 0xf59e0b },
      { geo: mug, pos: [0.16, 0.045, -0.05], color: 0xfef3c7 },
      { geo: coffee, pos: [0.16, 0.088, -0.05], color: 0x451a03 },
    ]);
    plate.dispose();
    rim.dispose();
    meal.dispose();
    mug.dispose();
    coffee.dispose();
    return merged;
  });
}

function buildCopycatBedAndSnes(group, spec) {
  // Faithful wood-framed low-poly Bed at (0, 6..7)
  const bedPt = interiorTileToLocal(spec, 0, 6);
  const frameMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const trimWoodMat = getStdMat(0x5c2d14, { roughness: 0.82, flatShading: true });
  const sheetMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const quiltMat = getStdMat(0xec4899, { roughness: 0.84, flatShading: true });
  const quiltFoldMat = getStdMat(0xf9a8d4, { roughness: 0.84, flatShading: true });
  const bed = new THREE.Group();
  bed.position.set(bedPt.x, 0, bedPt.z + S * 0.5);
  group.add(bed);

  const bedLen = S * 1.86;
  const bedW = 1.02;
  const base = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.20, bedLen), frameMat);
  base.position.y = 0.20;
  base.castShadow = true;
  bed.add(base);

  // Corner posts + headboard/footboard
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.04, 0.68, 0.09), trimWoodMat);
  headboard.position.set(0, 0.44, -bedLen * 0.5 + 0.03);
  headboard.castShadow = true;
  bed.add(headboard);
  const headCap = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.10, 0.07, 0.12), frameMat);
  headCap.position.set(0, 0.80, -bedLen * 0.5 + 0.03);
  bed.add(headCap);

  const footboard = new THREE.Mesh(new THREE.BoxGeometry(bedW + 0.04, 0.36, 0.08), trimWoodMat);
  footboard.position.set(0, 0.26, bedLen * 0.5 - 0.03);
  footboard.castShadow = true;
  bed.add(footboard);

  for (const px of [-bedW * 0.48, bedW * 0.48]) {
    const legN = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.86, 0.10), trimWoodMat);
    legN.position.set(px, 0.43, -bedLen * 0.5 + 0.03);
    bed.add(legN);
    const legS = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.10), trimWoodMat);
    legS.position.set(px, 0.26, bedLen * 0.5 - 0.03);
    bed.add(legS);
  }

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.10, 0.16, bedLen - 0.18), sheetMat);
  mattress.position.y = 0.36;
  bed.add(mattress);
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.06, 0.11, S * 1.14), quiltMat);
  quilt.position.set(0, 0.42, 0.30);
  bed.add(quilt);
  const quiltFold = new THREE.Mesh(new THREE.BoxGeometry(bedW - 0.04, 0.06, 0.22), quiltFoldMat);
  quiltFold.position.set(0, 0.48, -0.34);
  bed.add(quiltFold);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.13, 0.36), sheetMat);
  pillow.position.set(0, 0.46, -0.62);
  bed.add(pillow);

  // TV + SNES fallback assembly at (3, 4..5) (hidden once hero snesTv GLB loads)
  const tvPt = interiorTileToLocal(spec, 3, 4);
  const tv = new THREE.Group();
  tv.position.set(tvPt.x, 0, tvPt.z + S * 0.45);
  group.add(tv);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.48, 0.74), frameMat);
  stand.position.y = 0.24;
  stand.castShadow = true;
  tv.add(stand);
  const tvCasing = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.54, 0.54),
    getStdMat(0x334155, { roughness: 0.65, flatShading: true })
  );
  tvCasing.position.y = 0.75;
  tv.add(tvCasing);
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.38, 0.04),
    getStdMat(0x38bdf8, { roughness: 0.25, flatShading: true })
  );
  screen.position.set(0, 0.77, 0.27);
  tv.add(screen);
  const snes = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.10, 0.34),
    getStdMat(0xcbd5e1, { roughness: 0.55, flatShading: true })
  );
  snes.position.set(0, 0.52, 0.64);
  tv.add(snes);
  const purpleBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.04, 0.12),
    getStdMat(0x7c3aed, { roughness: 0.5, flatShading: true })
  );
  purpleBtn.position.set(0, 0.58, 0.64);
  tv.add(purpleBtn);
  return tv;
}

function buildCopycatDeskAndPlant(group, spec, pal) {
  const woodMat = getStdMat(pal.tableWood ?? 0x7c4a21, { roughness: 0.8, flatShading: true });
  const topMat = getStdMat(pal.tableTop ?? 0xd4a373, { roughness: 0.76, flatShading: true });
  const paperMat = getStdMat(0xf8fafc, { roughness: 0.88, flatShading: true });
  const coverMat = getStdMat(0xec4899, { roughness: 0.78, flatShading: true });
  const blueBookMat = getStdMat(0x2563eb, { roughness: 0.78, flatShading: true });
  const cupMat = getStdMat(0xfbbf24, { roughness: 0.6, flatShading: true });

  // Notebook Table spanning (1..2, 1) flush against the continuous north wall beside pcTerminal at (0, 1)
  const nbPt = interiorTileToLocal(spec, 1.5, 1);
  const nbTable = new THREE.Group();
  nbTable.position.set(nbPt.x, 0, nbPt.z - 0.04);
  group.add(nbTable);
  const nbW = S * 1.94;
  const nbTop = new THREE.Mesh(new THREE.BoxGeometry(nbW, 0.08, S * 0.84), topMat);
  nbTop.position.y = 0.68;
  nbTop.castShadow = true;
  nbTop.receiveShadow = true;
  nbTable.add(nbTop);
  const nbApron = new THREE.Mesh(new THREE.BoxGeometry(nbW - 0.18, 0.10, S * 0.70), woodMat);
  nbApron.position.y = 0.59;
  nbTable.add(nbApron);
  for (const lx of [-nbW * 0.44, nbW * 0.44]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.10), woodMat);
      leg.position.set(lx, 0.31, lz);
      nbTable.add(leg);
    }
  }
  // Open notebook resting flush on table (y = 0.72)
  const nbCover = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.024, 0.38), coverMat);
  nbCover.position.set(-0.35, 0.732, 0.06);
  nbTable.add(nbCover);
  const nbPageL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.34), paperMat);
  nbPageL.position.set(-0.48, 0.746, 0.06);
  nbTable.add(nbPageL);
  const nbPageR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.34), paperMat);
  nbPageR.position.set(-0.22, 0.746, 0.06);
  nbTable.add(nbPageR);
  const pen = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.22), blueBookMat);
  pen.position.set(0.02, 0.734, 0.08);
  pen.rotation.y = 0.35;
  nbTable.add(pen);
  const bookStackA = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.28), blueBookMat);
  bookStackA.position.set(0.62, 0.75, -0.06);
  nbTable.add(bookStackA);
  const bookStackB = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.05, 0.24), coverMat);
  bookStackB.position.set(0.60, 0.805, -0.05);
  bookStackB.rotation.y = -0.18;
  nbTable.add(bookStackB);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.054, 0.12, 8), cupMat);
  mug.position.set(0.28, 0.78, -0.20);
  nbTable.add(mug);

  // Lush corner potted plants seated directly on the floor at (6, 6..7) (no flat brown plinth board)
  const plantPt = interiorTileToLocal(spec, 6, 6.5);
  const cornerPlant = new THREE.Group();
  cornerPlant.position.set(plantPt.x, 0, plantPt.z);
  group.add(cornerPlant);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.30, 0.05, 8), getStdMat(0x7c2d12, { roughness: 0.84, flatShading: true }));
  saucer.position.set(0, 0.025, -0.36);
  saucer.receiveShadow = true;
  cornerPlant.add(saucer);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.24, 0.46, 8), getStdMat(0xb45309, { roughness: 0.8, flatShading: true }));
  pot.position.set(0, 0.28, -0.36);
  pot.castShadow = true;
  cornerPlant.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 8), getStdMat(0x451a03, { roughness: 0.92, flatShading: true }));
  soil.position.set(0, 0.50, -0.36);
  cornerPlant.add(soil);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.42, 6), getStdMat(0x78350f, { roughness: 0.86, flatShading: true }));
  stem.position.set(0, 0.72, -0.36);
  cornerPlant.add(stem);
  const leafDark = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), getStdMat(0x15803d, { roughness: 0.78, flatShading: true }));
  leafDark.position.set(0, 1.06, -0.36);
  leafDark.castShadow = true;
  cornerPlant.add(leafDark);
  const leafLit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.30, 0), getStdMat(0x22c55e, { roughness: 0.78, flatShading: true }));
  leafLit.position.set(0.16, 1.32, -0.28);
  cornerPlant.add(leafLit);
  // Small companion planter seated directly on south half of (6, 6..7)
  const smPot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.24, 7), getStdMat(0xf8fafc, { roughness: 0.72, flatShading: true }));
  smPot.position.set(0.06, 0.12, 0.52);
  smPot.castShadow = true;
  cornerPlant.add(smPot);
  const smLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), getStdMat(0x16a34a, { roughness: 0.78, flatShading: true }));
  smLeaf.position.set(0.06, 0.34, 0.52);
  smLeaf.castShadow = true;
  cornerPlant.add(smLeaf);

  // Cozy ultra-flat woven pink/cream center rug under (3, 6.0)
  const rugPt = interiorTileToLocal(spec, 3, 6.0);
  const rugOuter = new THREE.Mesh(
    new THREE.BoxGeometry(2.28, 0.012, 1.38),
    getStdMat(0xdb2777, { roughness: 0.92, flatShading: true })
  );
  rugOuter.position.set(rugPt.x, 0.006, rugPt.z);
  rugOuter.receiveShadow = true;
  group.add(rugOuter);
  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.014, 1.06),
    getStdMat(0xfdf2f8, { roughness: 0.94, flatShading: true })
  );
  rugInner.position.set(rugPt.x, 0.007, rugPt.z);
  rugInner.receiveShadow = true;
  group.add(rugInner);
}

function buildHouseWallMap(group, spec) {
  // Tasteful framed Kanto map / picture mounted flush on the solid south face of (3, 0)
  const pt = interiorTileToLocal(spec, 3, 0);
  const grp = new THREE.Group();
  grp.position.set(pt.x, 1.48, pt.z + S * 0.5 + 0.03);
  group.add(grp);

  const frameMat = getStdMat(0x5c3416, { roughness: 0.8, flatShading: true });
  const matBoard = getStdMat(0xfef3c7, { roughness: 0.88, flatShading: true });
  const seaMat = getStdMat(0x38bdf8, { roughness: 0.65, flatShading: true });
  const landMat = getStdMat(0x4ade80, { roughness: 0.84, flatShading: true });
  const ridgeMat = getStdMat(0x16a34a, { roughness: 0.86, flatShading: true });
  const pinMat = getStdMat(0xdc2626, { roughness: 0.55, flatShading: true });

  const frame = new THREE.Mesh(sharedGeo('houseMapFrame', () => new THREE.BoxGeometry(0.96, 0.72, 0.055)), frameMat);
  grp.add(frame);
  const backing = new THREE.Mesh(sharedGeo('houseMapBack', () => new THREE.BoxGeometry(0.84, 0.60, 0.03)), matBoard);
  backing.position.z = 0.022;
  grp.add(backing);
  const ocean = new THREE.Mesh(sharedGeo('houseMapSea', () => new THREE.BoxGeometry(0.76, 0.52, 0.02)), seaMat);
  ocean.position.z = 0.034;
  grp.add(ocean);
  const islandA = new THREE.Mesh(sharedGeo('houseMapLandA', () => new THREE.BoxGeometry(0.46, 0.30, 0.024)), landMat);
  islandA.position.set(-0.08, 0.05, 0.038);
  grp.add(islandA);
  const islandB = new THREE.Mesh(sharedGeo('houseMapLandB', () => new THREE.BoxGeometry(0.20, 0.24, 0.024)), ridgeMat);
  islandB.position.set(0.18, -0.02, 0.039);
  grp.add(islandB);
  const pin = new THREE.Mesh(sharedGeo('houseMapPin', () => new THREE.BoxGeometry(0.065, 0.065, 0.03)), pinMat);
  pin.position.set(-0.14, 0.02, 0.044);
  grp.add(pin);
  return grp;
}

function buildFloorTvMesh(group, spec, tx, ty) {
  // Crisp low-poly CRT TV on a warm wood stand matching house_1f
  const pt = interiorTileToLocal(spec, tx, ty);
  const grp = new THREE.Group();
  grp.position.set(pt.x, 0, pt.z);
  group.add(grp);

  const woodMat = getStdMat(0x78350f, { roughness: 0.8, flatShading: true });
  const trimMat = getStdMat(0x5c2d14, { roughness: 0.84, flatShading: true });
  const bodyMat = getStdMat(0x334155, { roughness: 0.62, flatShading: true });
  const bezelMat = getStdMat(0x1e293b, { roughness: 0.72, flatShading: true });
  const screenMat = getStdMat(0x38bdf8, { roughness: 0.28, flatShading: true });
  const metalMat = getStdMat(0x94a3b8, { roughness: 0.48, metalness: 0.28, flatShading: true });

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.46, 0.66), woodMat);
  stand.position.y = 0.23;
  stand.castShadow = true;
  grp.add(stand);
  const shelfLine = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.68), trimMat);
  shelfLine.position.y = 0.22;
  grp.add(shelfLine);
  const casing = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.52), bodyMat);
  casing.position.y = 0.74;
  casing.castShadow = true;
  grp.add(casing);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.04), bezelMat);
  bezel.position.set(-0.02, 0.75, 0.25);
  grp.add(bezel);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.03), screenMat);
  screen.position.set(-0.04, 0.75, 0.268);
  grp.add(screen);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 8), metalMat);
  knob.rotation.x = Math.PI * 0.5;
  knob.position.set(0.28, 0.80, 0.27);
  grp.add(knob);
  for (const [ax, rz] of [
    [-0.10, 0.42],
    [0.10, -0.42],
  ]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5), metalMat);
    ant.position.set(ax, 1.14, -0.04);
    ant.rotation.z = rz;
    grp.add(ant);
  }
  return grp;
}

function buildViridianSchoolDetails(group, spec, pal) {
  // Crisp green classroom blackboard spanning (3..4, 0) mounted flush onto the south face of the north wall
  const boardPt = interiorTileToLocal(spec, 3.5, 0);
  const grp = new THREE.Group();
  grp.position.set(boardPt.x, 0, boardPt.z + S * 0.5 + 0.08);
  group.add(grp);

  const frameMat = getStdMat(0x5c3416, { roughness: 0.8, flatShading: true });
  const trayMat = getStdMat(0x7c4a21, { roughness: 0.78, flatShading: true });
  const slateMat = getStdMat(0x1e4d3b, { roughness: 0.88, flatShading: true });
  const chalkMat = getStdMat(0xf1f5f9, { roughness: 0.9, flatShading: true });
  const chalkYelMat = getStdMat(0xfef08a, { roughness: 0.9, flatShading: true });
  const eraserMat = getStdMat(0x334155, { roughness: 0.85, flatShading: true });

  // Supporting backboard legs / cabinet panel
  const backing = new THREE.Mesh(new THREE.BoxGeometry(S * 1.94, 0.88, 0.20), frameMat);
  backing.position.set(0, 0.44, -0.06);
  backing.castShadow = true;
  grp.add(backing);

  // Outer walnut frame
  const boardW = S * 1.98;
  const boardH = 1.06;
  const boardY = 1.40;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, 0.12), frameMat);
  frame.position.set(0, boardY, 0.02);
  frame.castShadow = true;
  grp.add(frame);

  // Deep green slate face
  const slate = new THREE.Mesh(new THREE.BoxGeometry(boardW - 0.16, boardH - 0.16, 0.04), slateMat);
  slate.position.set(0, boardY, 0.07);
  grp.add(slate);

  // Crisp chalk writing lines (status conditions lesson motif)
  const lineSpecs = [
    [-0.70, 1.66, 0.74, chalkYelMat],
    [-0.64, 1.50, 0.96, chalkMat],
    [-0.58, 1.35, 0.82, chalkMat],
    [-0.62, 1.20, 0.68, chalkMat],
    [0.52, 1.62, 0.54, chalkYelMat],
    [0.56, 1.46, 0.62, chalkMat],
    [0.54, 1.30, 0.48, chalkMat],
  ];
  for (const [lx, ly, lw, lMat] of lineSpecs) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.032, 0.015), lMat);
    line.position.set(lx, ly, 0.094);
    grp.add(line);
  }

  // Full-width wooden chalk tray + chalk sticks + felt eraser
  const tray = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.04, 0.06, 0.20), trayMat);
  tray.position.set(0, 0.86, 0.14);
  tray.castShadow = true;
  grp.add(tray);

  const stickA = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.028), chalkMat);
  stickA.position.set(-0.62, 0.904, 0.16);
  grp.add(stickA);
  const stickB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.028), chalkYelMat);
  stickB.position.set(-0.36, 0.904, 0.15);
  stickB.rotation.y = 0.22;
  grp.add(stickB);
  const eraser = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.09), eraserMat);
  eraser.position.set(0.58, 0.916, 0.15);
  grp.add(eraser);

  // Open textbook/notebook resting flush on the center desk (y = 0.72m)
  const deskPt = interiorTileToLocal(spec, 3.5, 3.5);
  const deskProps = new THREE.Group();
  deskProps.position.set(deskPt.x, 0.72, deskPt.z);
  group.add(deskProps);

  const runnerMat = getStdMat(pal.accent ?? 0x15803d, { roughness: 0.88, flatShading: true });
  const deskRunner = new THREE.Mesh(new THREE.BoxGeometry(S * 1.44, 0.014, 0.62), runnerMat);
  deskRunner.position.set(0, 0.007, 0);
  deskProps.add(deskRunner);

  // Open textbook (south-west side facing student at (3,5))
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.024, 0.40), getStdMat(0x1d4ed8, { roughness: 0.78, flatShading: true }));
  cover.position.set(-0.36, 0.02, 0.42);
  deskProps.add(cover);
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.36), chalkMat);
  pageL.position.set(-0.50, 0.036, 0.42);
  deskProps.add(pageL);
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.36), chalkMat);
  pageR.position.set(-0.22, 0.036, 0.42);
  deskProps.add(pageR);
  const pencil = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.24), getStdMat(0xf59e0b, { roughness: 0.65, flatShading: true }));
  pencil.position.set(0.05, 0.022, 0.42);
  pencil.rotation.y = 0.28;
  deskProps.add(pencil);

  // Closed workbook stack (north-east side)
  const wbA = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.28), getStdMat(0xb91c1c, { roughness: 0.8, flatShading: true }));
  wbA.position.set(0.46, 0.03, -0.34);
  deskProps.add(wbA);
  const wbB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), getStdMat(0x15803d, { roughness: 0.8, flatShading: true }));
  wbB.position.set(0.44, 0.075, -0.32);
  wbB.rotation.y = -0.18;
  deskProps.add(wbB);
}

function buildCeladonDinerDetails(group, spec) {
  const vColMat = getStdMat(0xffffff, { roughness: 0.72, metalness: 0.14, flatShading: true, vertexColors: true });

  // 1. Retro diner bar stools tucked along west edge of lunch counter x=6 (skip y=3 where Fisher stands)
  const stoolXforms = [];
  for (const sy of [1, 2, 4, 5]) {
    const pt = interiorTileToLocal(spec, 6, sy);
    stoolXforms.push({ x: pt.x - S * 0.5 - 0.22, y: 0, z: pt.z });
  }
  buildInstancedLayer(group, getDinerStoolGeo(), vColMat, stoolXforms, null, { castShadow: false });

  // 2. Tabletop plates & mugs on lunch counter (y=0.94) and booth tables (y=0.72)
  const plateXforms = [];
  for (const cy of [1, 2, 4, 5]) {
    const pt = interiorTileToLocal(spec, 6, cy);
    plateXforms.push({ x: pt.x - 0.10, y: 0.94, z: pt.z, ry: Math.PI * 0.5 });
  }
  for (const cx of [7, 8]) {
    const pt = interiorTileToLocal(spec, cx, 6);
    plateXforms.push({ x: pt.x, y: 0.94, z: pt.z, ry: 0 });
  }
  for (const [bx, by, ry] of [
    [1, 2, 0],
    [0, 3, Math.PI],
    [1, 3, Math.PI * 0.5],
    [1, 5, 0],
    [0, 6, Math.PI],
    [1, 6, -Math.PI * 0.5],
  ]) {
    const pt = interiorTileToLocal(spec, bx, by);
    plateXforms.push({ x: pt.x, y: 0.72, z: pt.z, ry });
  }
  buildInstancedLayer(group, getDinerPlateSetGeo(), vColMat, plateXforms, null, { castShadow: false });

  // 3. Upholstered crimson booth divider trim on (0,2) and (0,5) + condiment caddies on booths
  const vinylMat = getStdMat(0xb91c1c, { roughness: 0.68, flatShading: true });
  const brassMat = getStdMat(0xd97706, { roughness: 0.44, metalness: 0.25, flatShading: true });
  const ketchupMat = getStdMat(0xdc2626, { roughness: 0.5, flatShading: true });
  const mustardMat = getStdMat(0xfacc15, { roughness: 0.5, flatShading: true });

  for (const by of [2, 5]) {
    const pt = interiorTileToLocal(spec, 0, by);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(S * 0.96, 0.24, 0.26), vinylMat);
    pad.position.set(pt.x, 1.06, pt.z - 0.14);
    group.add(pad);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(S * 1.00, 0.05, 0.30), brassMat);
    rail.position.set(pt.x, 1.19, pt.z - 0.14);
    group.add(rail);

    // Ketchup + mustard bottles on table edge
    const tPt = interiorTileToLocal(spec, 0.55, by + 0.55);
    const kBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.16, 7), ketchupMat);
    kBot.position.set(tPt.x - 0.08, 0.80, tPt.z);
    group.add(kBot);
    const mBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.15, 7), mustardMat);
    mBot.position.set(tPt.x + 0.04, 0.795, tPt.z + 0.04);
    group.add(mBot);
  }
}

function buildCeladonHotelDetails(group, spec) {
  const brassMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.26, flatShading: true });
  const woodMat = getStdMat(0x78350f, { roughness: 0.78, flatShading: true });
  const sofaMat = getStdMat(0xbe123c, { roughness: 0.82, flatShading: true });
  const sofaTrimMat = getStdMat(0xfda4af, { roughness: 0.82, flatShading: true });
  const paperMat = getStdMat(0xf8fafc, { roughness: 0.86, flatShading: true });
  const glassMat = getStdMat(0xbae6fd, { roughness: 0.3, metalness: 0.12, flatShading: true });

  // 1. Crisp reception desk trim on row y=2 (top surface y = 0.94m)
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(S * 13.8, 0.055, 0.06), brassMat);
  const deskCenter = interiorTileToLocal(spec, 6.5, 2);
  frontTrim.position.set(deskCenter.x, 0.78, deskCenter.z + S * 0.435);
  group.add(frontTrim);

  // Brass service bell + open guest registry right in front of Receptionist Granny at (3,1)
  const recPt = interiorTileToLocal(spec, 3, 2);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.03, 8), woodMat);
  bellBase.position.set(recPt.x + 0.24, 0.955, recPt.z + 0.16);
  group.add(bellBase);
  const bellDome = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, 0.06, 8), brassMat);
  bellDome.position.set(recPt.x + 0.24, 0.995, recPt.z + 0.16);
  group.add(bellDome);
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), woodMat);
  ledger.position.set(recPt.x - 0.18, 0.955, recPt.z + 0.10);
  group.add(ledger);
  const ledgerPage = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.24), paperMat);
  ledgerPage.position.set(recPt.x - 0.18, 0.974, recPt.z + 0.10);
  group.add(ledgerPage);

  // Symmetrical lobby desk lamps along the long counter
  for (const lx of [1, 6, 9, 12]) {
    const lp = interiorTileToLocal(spec, lx, 2);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.04, 8), brassMat);
    lBase.position.set(lp.x, 0.96, lp.z - 0.10);
    group.add(lBase);
    const lStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.24, 6), brassMat);
    lStem.position.set(lp.x, 1.09, lp.z - 0.10);
    group.add(lStem);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.16, 8), getStdMat(0xfef3c7, { roughness: 0.72, flatShading: true }));
    shade.position.set(lp.x, 1.24, lp.z - 0.10);
    group.add(shade);
  }

  // 2. Non-blocking lounge seating in the open south-east alcove (8..11, 6..7)
  const loungePt = interiorTileToLocal(spec, 9.5, 6.68);
  const sofa = new THREE.Group();
  sofa.position.set(loungePt.x, 0, loungePt.z);
  group.add(sofa);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.30, 0.72), sofaMat);
  sBase.position.y = 0.22;
  sBase.castShadow = false;
  sofa.add(sBase);
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.20), sofaMat);
  sBack.position.set(0, 0.52, 0.26);
  sofa.add(sBack);
  for (const ax of [-1.00, 1.00]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.72), woodMat);
    arm.position.set(ax, 0.36, 0);
    sofa.add(arm);
  }
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.50), sofaTrimMat);
  cushion.position.set(0, 0.39, -0.04);
  sofa.add(cushion);

  // Flanking lounge armchairs
  for (const [ax, yaw] of [
    [8.20, 0.42],
    [10.80, -0.42],
  ]) {
    const ap = interiorTileToLocal(spec, ax, 6.42);
    const chair = new THREE.Group();
    chair.position.set(ap.x, 0, ap.z);
    chair.rotation.y = yaw;
    group.add(chair);
    const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.68), sofaMat);
    cBase.position.y = 0.20;
    chair.add(cBase);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.16), sofaMat);
    cBack.position.set(0, 0.48, 0.26);
    chair.add(cBack);
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.48), sofaTrimMat);
    cSeat.position.set(0, 0.36, -0.03);
    chair.add(cSeat);
  }

  // Low glass-topped coffee table in front of the sofa
  const ctPt = interiorTileToLocal(spec, 9.5, 5.76);
  const ct = new THREE.Group();
  ct.position.set(ctPt.x, 0, ctPt.z);
  group.add(ct);
  const ctFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.56), woodMat);
  ctFrame.position.y = 0.32;
  ct.add(ctFrame);
  const ctGlass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.024, 0.44), glassMat);
  ctGlass.position.y = 0.362;
  ct.add(ctGlass);
  for (const lx of [-0.50, 0.50]) {
    for (const lz of [-0.20, 0.20]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.06), woodMat);
      leg.position.set(lx, 0.15, lz);
      ct.add(leg);
    }
  }

  // Small brochure / tea tray accent on the west table (0,4)
  const wtPt = interiorTileToLocal(spec, 0, 4);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.028, 0.38), woodMat);
  tray.position.set(wtPt.x, 0.734, wtPt.z);
  group.add(tray);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.22), paperMat);
  mag.position.set(wtPt.x - 0.10, 0.758, wtPt.z);
  mag.rotation.y = 0.2;
  group.add(mag);
}

function buildHouseDiningDetails(group, spec, pal, roomId) {
  const isSchool = roomId === 'viridian_school_house';
  const chairWood = isSchool ? 0x8b5a2b : pal.tableWood ?? 0x6d4c33;
  const chairCushion = isSchool ? 0x1e4d3b : 0xb91c1c;
  const chairGeo = getDiningChairGeo(chairWood, chairCushion);
  const vColMat = getStdMat(0xffffff, { roughness: 0.78, metalness: 0.04, flatShading: true, vertexColors: true });

  // 4 tucked wooden dining chairs flanking the center 2x2 table (3..4, 3..4)
  // Centered at ±0.52 tile units from the outer table tile center so seats tuck cleanly below the 0.52m apron.
  const chairXforms = [];
  for (const ty of [3, 4]) {
    const wPt = interiorTileToLocal(spec, 3 - 0.52, ty);
    chairXforms.push({ x: wPt.x, y: 0, z: wPt.z, ry: Math.PI * 0.5 });
    const ePt = interiorTileToLocal(spec, 4 + 0.52, ty);
    chairXforms.push({ x: ePt.x, y: 0, z: ePt.z, ry: -Math.PI * 0.5 });
  }
  buildInstancedLayer(group, chairGeo, vColMat, chairXforms, null, { castShadow: false });

  // Warm home table runner + teapot/teacups centerpiece on standard town houses
  if (!isSchool) {
    const cPt = interiorTileToLocal(spec, 3.5, 3.5);
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(0.60, 0.016, S * 1.62),
      getStdMat(0xfef3c7, { roughness: 0.88, flatShading: true })
    );
    runner.position.set(cPt.x, 0.728, cPt.z);
    group.add(runner);
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.010, S * 1.68),
      getStdMat(0xb91c1c, { roughness: 0.86, flatShading: true })
    );
    border.position.set(cPt.x, 0.725, cPt.z);
    group.add(border);

    const potMat = getStdMat(0xf8fafc, { roughness: 0.55, flatShading: true });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8), potMat);
    pot.position.set(cPt.x, 0.816, cPt.z - 0.06);
    group.add(pot);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.05, 8), getStdMat(0x2563eb, { roughness: 0.55, flatShading: true }));
    lid.position.set(cPt.x, 0.916, cPt.z - 0.06);
    group.add(lid);
    for (const dx of [-0.18, 0.18]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.075, 7), potMat);
      cup.position.set(cPt.x + dx, 0.774, cPt.z + 0.14);
      group.add(cup);
    }
  }
}

// ---------------------------------------------------------------------------
// Staircase & Portal Archways
// ---------------------------------------------------------------------------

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
    const amberTrim = getStdMat(0xd97706, { roughness: 0.5, metalness: 0.15, flatShading: true });
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.36 - (i + 0.5) * stepD;
      const h = (i + 1) * 0.16;
      const riser = new THREE.Mesh(sharedGeo(`stUpR_${i}`, () => new THREE.BoxGeometry(S * 0.76, h, stepD * 0.96)), riserMat);
      riser.position.set(0, h * 0.5, sz);
      riser.castShadow = false;
      riser.receiveShadow = true;
      grp.add(riser);

      const nosing = new THREE.Mesh(sharedGeo('stUpNos', () => new THREE.BoxGeometry(S * 0.78, 0.035, stepD * 1.02)), treadMat);
      nosing.position.set(0, h + 0.004, sz);
      nosing.castShadow = false;
      nosing.receiveShadow = true;
      grp.add(nosing);
    }
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(sharedGeo('stUpCurb', () => new THREE.BoxGeometry(0.11, 0.66, S * 0.88)), railMat);
      curb.position.set(side * (S * 0.43), 0.33, -0.02);
      curb.castShadow = false;
      grp.add(curb);
      const post = new THREE.Mesh(sharedGeo('stUpPost', () => new THREE.BoxGeometry(0.14, 0.08, 0.14)), amberTrim);
      post.position.set(side * (S * 0.43), 0.68, -S * 0.36);
      grp.add(post);
    }
    const entryStrip = new THREE.Mesh(sharedGeo('stEntry', () => new THREE.BoxGeometry(S * 0.74, 0.022, 0.08)), amberTrim);
    entryStrip.position.set(0, 0.011, S * 0.42);
    grp.add(entryStrip);
  } else {
    const shaftFloor = new THREE.Mesh(sharedGeo('stDnBot', () => new THREE.BoxGeometry(S * 0.96, 0.06, S * 0.96)), shaftMat);
    shaftFloor.position.set(0, -0.39, 0);
    grp.add(shaftFloor);
    const shaftBack = new THREE.Mesh(sharedGeo('stDnBack', () => new THREE.BoxGeometry(S * 0.96, 0.42, 0.08)), shaftMat);
    shaftBack.position.set(0, -0.19, -S * 0.45);
    grp.add(shaftBack);
    for (const side of [-1, 1]) {
      const shaftSide = new THREE.Mesh(sharedGeo('stDnSide', () => new THREE.BoxGeometry(0.08, 0.42, S * 0.96)), shaftMat);
      shaftSide.position.set(side * (S * 0.45), -0.19, 0);
      grp.add(shaftSide);
    }
    for (let i = 0; i < steps; i++) {
      const sz = S * 0.34 - (i + 0.5) * stepD;
      const yTop = -0.055 - i * 0.075;
      const stepBody = new THREE.Mesh(sharedGeo('stDnStep', () => new THREE.BoxGeometry(S * 0.76, 0.09, stepD * 0.96)), riserMat);
      stepBody.position.set(0, yTop - 0.045, sz);
      stepBody.receiveShadow = true;
      grp.add(stepBody);

      const tread = new THREE.Mesh(sharedGeo('stDnTread', () => new THREE.BoxGeometry(S * 0.76, 0.025, stepD * 0.98)), treadMat);
      tread.position.set(0, yTop + 0.004, sz);
      tread.receiveShadow = true;
      grp.add(tread);
    }
    const trimMat = getStdMat(0x0284c7, { roughness: 0.42, metalness: 0.18, flatShading: true });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(sharedGeo('stDnCurb', () => new THREE.BoxGeometry(0.10, 0.16, S * 0.92)), railMat);
      curb.position.set(side * (S * 0.43), 0.08, -0.02);
      grp.add(curb);
    }
    const bar = new THREE.Mesh(sharedGeo('stDnBar', () => new THREE.BoxGeometry(S * 0.72, 0.026, 0.09)), trimMat);
    bar.position.set(0, 0.013, S * 0.43);
    grp.add(bar);
  }
  return grp;
}

function buildPortalArchway(parentGroup, spec, style, span) {
  const { minX, maxX, minY, maxY, dx, dy } = span;
  const cx = ((minX + maxX) * 0.5 + 0.5) * S - spec.w * S * 0.5;
  const cz = ((minY + maxY) * 0.5 + 0.5) * S - spec.h * S * 0.5;
  const spanCount = dx === 0 ? maxX - minX + 1 : maxY - minY + 1;
  const spanW = spanCount * S;

  let yaw = 0;
  if (dy === -1) yaw = Math.PI;
  else if (dx === 1) yaw = Math.PI * 0.5;
  else if (dx === -1) yaw = -Math.PI * 0.5;

  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);
  grp.rotation.y = yaw;
  parentGroup.add(grp);

  const archZ = -S * 0.43;
  const pillarHalfX = Math.max(0.46, spanW * 0.5 - 0.11);

  if (style.tileset === 'FOREST' && !span.isCabinDoor) {
    const postMat = getStdMat(0x5c2d0c, { roughness: 0.86, metalness: 0.03, flatShading: true });
    const beamMat = getStdMat(0x78350f, { roughness: 0.84, metalness: 0.03, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, metalness: 0.02, flatShading: true });
    const accentMat = getStdMat(0x16803d, { roughness: 0.76, metalness: 0.03, flatShading: true });

    // South-edge cutaway timber bollards so elevated 3/4 camera view stays unobstructed
    if (dy === -1) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(sharedGeo('archSafariBollard', () => new THREE.CylinderGeometry(0.14, 0.17, 0.84, 6)), postMat);
        post.position.set(side * pillarHalfX, 0.42, archZ);
        post.castShadow = false;
        grp.add(post);
        const cap = new THREE.Mesh(sharedGeo('archSafariCap', () => new THREE.BoxGeometry(0.32, 0.10, 0.32)), signMat);
        cap.position.set(side * pillarHalfX, 0.86, archZ);
        grp.add(cap);
      }
      return;
    }

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(sharedGeo('archForestPost', () => new THREE.CylinderGeometry(0.14, 0.18, 2.25, 6)), postMat);
      post.position.set(side * pillarHalfX, 1.125, archZ);
      post.castShadow = true;
      grp.add(post);
      const brace = new THREE.Mesh(sharedGeo('archSafariBrace', () => new THREE.BoxGeometry(0.14, 0.32, 0.28)), accentMat);
      brace.position.set(side * pillarHalfX, 2.04, archZ);
      grp.add(brace);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.48, 0.24, 0.26), beamMat);
    lintel.position.set(0, 2.18, archZ);
    lintel.castShadow = true;
    grp.add(lintel);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(pillarHalfX * 2 + 0.62, 0.10, 0.36), accentMat);
    roofTrim.position.set(0, 2.34, archZ);
    grp.add(roofTrim);
    const plaque = new THREE.Mesh(sharedGeo('archForestSign', () => new THREE.BoxGeometry(0.96, 0.22, 0.06)), signMat);
    plaque.position.set(0, 2.18, archZ + 0.15);
    grp.add(plaque);
    return;
  }

  if (style.isSafariPark && span.isCabinDoor) {
    const postMat = getStdMat(0x5c3416, { roughness: 0.84, flatShading: true });
    const lintelMat = getStdMat(0x16803d, { roughness: 0.78, flatShading: true });
    const signMat = getStdMat(0xfef3c7, { roughness: 0.74, flatShading: true });
    const doorVoid = getStdMat(0x1c140d, { roughness: 0.96, flatShading: true });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.78, 0.22), postMat);
      post.position.set(side * 0.46, 0.89, archZ);
      post.castShadow = true;
      grp.add(post);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.28), postMat);
    header.position.set(0, 1.72, archZ);
    grp.add(header);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.42), lintelMat);
    awning.position.set(0, 1.88, archZ + 0.06);
    grp.add(awning);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.06), signMat);
    sign.position.set(0, 1.72, archZ + 0.15);
    grp.add(sign);
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.62, 0.08), doorVoid);
    recess.position.set(0, 0.81, archZ - 0.04);
    grp.add(recess);
    return;
  }

  const { pal } = style;
  const pillarW = spanCount === 1 ? 0.18 : 0.24;
  const pillarMat = getStdMat(pal.baseboard ?? pal.curb ?? 0x475569, { roughness: 0.78, metalness: 0.08, flatShading: true });
  const lintelMat = getStdMat(pal.cornice ?? pal.wallCap ?? 0x334155, { roughness: 0.74, metalness: 0.1, flatShading: true });
  const trimMat = getStdMat(pal.accent ?? 0xd97706, { roughness: 0.46, metalness: 0.22, flatShading: true });
  const totalW = pillarHalfX * 2 + pillarW + 0.14;

  // South-edge cutaway jamb bollards so elevated camera view is unobstructed
  if (dy === -1) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.05, 0.22), getStdMat(0x94a3b8, { roughness: 0.72, flatShading: true }));
    sill.position.set(0, 0.025, archZ);
    grp.add(sill);
    for (const side of [-1, 1]) {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(pillarW, 0.76, 0.22), pillarMat);
      bollard.position.set(side * pillarHalfX, 0.38, archZ);
      bollard.castShadow = false;
      grp.add(bollard);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(pillarW + 0.06, 0.10, 0.28), trimMat);
      cap.position.set(side * pillarHalfX, 0.80, archZ);
      grp.add(cap);
    }
    return;
  }

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(pillarW, 2.04, 0.24), pillarMat);
    post.position.set(side * pillarHalfX, 1.02, archZ);
    post.castShadow = true;
    grp.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.24, 0.30), lintelMat);
  lintel.position.set(0, 1.98, archZ);
  lintel.castShadow = true;
  grp.add(lintel);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.0, totalW * 0.6), 0.10, 0.06), trimMat);
  plaque.position.set(0, 1.98, archZ + 0.16);
  grp.add(plaque);

  const portalVoid = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.68, pillarHalfX * 2 - 0.16), 1.82, 0.06),
    getStdMat(0x0f172a, { roughness: 0.96, flatShading: true })
  );
  portalVoid.position.set(0, 0.91, archZ - 0.05);
  grp.add(portalVoid);
}

export {
  buildPickupTruckMesh, buildSSAnneDockedHull, buildSSAnneGangway, buildTruckParkingPad,
  buildFloorRunnerLayer, isGuardCounterTile, getGuardCounterYaw, getGuardDeskBlotterTile,
  getGuardCounterGeo, getGuardBlotterGeo, buildCopycatBedAndSnes, buildCopycatDeskAndPlant,
  buildViridianSchoolDetails, buildCeladonDinerDetails, buildCeladonHotelDetails,
  buildHouseDiningDetails, buildHouseWallMap, buildFloorTvMesh, buildStaircaseMesh, buildPortalArchway,
};
