/**
 * Shared pure-Three.js builders for Trainer Joe's mounted/handheld rigs:
 *   - Surfboard + water ripple ring
 *   - Crimson Miracle Cycle bicycle (with spinning front/rear wheels & crank)
 *   - Rod-specific fishing rod (Old / Good / Super Rod palettes)
 *   - World-space fishing water rig (bobber, ripple ring, 11-point cast line)
 *
 * Depends only on `three` so both the overworld (`world-engine`) and
 * `/dev/animations` viewer share identical geometry with zero boot JS overhead.
 */
import * as THREE from 'three';

export const ROD_VISUAL_PALETTES = {
  old_rod: { pole: 0xc28e50, accent: 0x78350f, label: 'Old Rod' },
  good_rod: { pole: 0x2563eb, accent: 0xe2e8f0, label: 'Good Rod' },
  super_rod: { pole: 0xdc2626, accent: 0xfacc15, label: 'Super Rod' },
};

function defaultMakeMat(color, opts = {}) {
  const { roughness, metalness, bumpMap, bumpScale, ...lambertOpts } = opts;
  return new THREE.MeshLambertMaterial({ color, ...lambertOpts });
}

export function buildSurfboardRig(makeMat = defaultMakeMat) {
  const boardGrp = new THREE.Group();
  boardGrp.name = 'SurfboardRig';

  const boardMat = makeMat(0x06b6d4, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
  });
  const stripeMat = makeMat(0xf8fafc, {
    emissive: 0xbae6fd,
    emissiveIntensity: 0.35,
  });

  const boardGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.09, 14);
  boardGeo.scale(0.95, 1.0, 2.25);
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.position.y = 0.05;
  boardGrp.add(boardMesh);

  const stripeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 1.5), stripeMat);
  stripeMesh.position.y = 0.06;
  boardGrp.add(stripeMesh);

  const rippleGeo = new THREE.RingGeometry(0.66, 0.94, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.68,
  });
  const ripple = new THREE.Mesh(rippleGeo, rippleMat);
  ripple.position.y = 0.03;

  return { surfboard: boardGrp, ripple };
}

export function buildMountedBicycle(makeMat = defaultMakeMat) {
  const bike = new THREE.Group();
  bike.name = 'MountedMiracleCycle';

  const frameMat = makeMat(0xdc2626);
  const chromeMat = makeMat(0xe2e8f0);
  const darkMat = makeMat(0x1e293b);
  const lampMat = makeMat(0xfef08a, {
    emissive: 0xfacc15,
    emissiveIntensity: 0.65,
  });
  const tailMat = makeMat(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.5,
  });

  const addTube = (p1, p2, radius, mat) => {
    const a = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const b = new THREE.Vector3(p2[0], p2[1], p2[2]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 7), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    bike.add(mesh);
    return mesh;
  };

  const makeWheel = (zPos) => {
    const w = new THREE.Group();
    w.position.set(0, 0.25, zPos);

    const tireGeo = new THREE.TorusGeometry(0.214, 0.036, 8, 18);
    tireGeo.rotateY(Math.PI / 2);
    w.add(new THREE.Mesh(tireGeo, darkMat));

    const rimGeo = new THREE.TorusGeometry(0.184, 0.014, 6, 18);
    rimGeo.rotateY(Math.PI / 2);
    w.add(new THREE.Mesh(rimGeo, chromeMat));

    const hubGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.09, 8);
    hubGeo.rotateZ(Math.PI / 2);
    w.add(new THREE.Mesh(hubGeo, chromeMat));

    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.37, 5), chromeMat);
      spoke.rotation.x = (i * Math.PI) / 3;
      w.add(spoke);
    }
    bike.add(w);
    return w;
  };

  const rearWheel = makeWheel(-0.44);
  const frontWheel = makeWheel(0.44);

  // Key frame joints aligned with BikeIdle/Bike bone coordinates in world scale
  const bb = [0, 0.24, 0.03];
  const seatTop = [0, 0.50, -0.07];
  const headBot = [0, 0.50, 0.33];
  const headTop = [0, 0.61, 0.30];
  const rearHubL = [0.055, 0.25, -0.44];
  const rearHubR = [-0.055, 0.25, -0.44];
  const frontHubL = [0.052, 0.25, 0.44];
  const frontHubR = [-0.052, 0.25, 0.44];

  // Diamond frame
  addTube(bb, seatTop, 0.022, frameMat);
  addTube(bb, headBot, 0.024, frameMat);
  addTube(seatTop, headTop, 0.021, frameMat);
  addTube(headBot, headTop, 0.025, frameMat);
  addTube([0.04, 0.24, 0.03], rearHubL, 0.015, frameMat);
  addTube([-0.04, 0.24, 0.03], rearHubR, 0.015, frameMat);
  addTube([0.03, 0.48, -0.06], rearHubL, 0.014, frameMat);
  addTube([-0.03, 0.48, -0.06], rearHubR, 0.014, frameMat);

  // Front fork
  addTube([0.032, 0.51, 0.325], frontHubL, 0.015, chromeMat);
  addTube([-0.032, 0.51, 0.325], frontHubR, 0.015, chromeMat);

  // Seat post + saddle (directly under Joe's seated BikeIdle/Bike hips)
  addTube(seatTop, [0, 0.545, -0.085], 0.016, chromeMat);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.22), darkMat);
  saddle.position.set(0, 0.56, -0.08);
  bike.add(saddle);

  // Stem + handlebars + grips positioned to meet Joe's BikeIdle hands
  addTube(headTop, [0, 0.70, 0.26], 0.017, chromeMat);
  addTube([-0.29, 0.70, 0.25], [0.29, 0.70, 0.25], 0.016, chromeMat);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.11, 7), darkMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(s * 0.265, 0.70, 0.25);
    bike.add(grip);
  }

  // Headlight & tail reflector
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.055, 8), lampMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.65, 0.34);
  bike.add(lamp);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.025), tailMat);
  tail.position.set(0, 0.48, -0.14);
  bike.add(tail);

  // Spinning crank, sprocket, arms & pedals
  const crank = new THREE.Group();
  crank.position.set(bb[0], bb[1], bb[2]);
  const sprocketGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 10);
  sprocketGeo.rotateZ(Math.PI / 2);
  const sprocket = new THREE.Mesh(sprocketGeo, chromeMat);
  sprocket.position.x = -0.055;
  crank.add(sprocket);

  for (const side of [-1, 1]) {
    const dirY = side > 0 ? 1 : -1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.125, 0.024), chromeMat);
    arm.position.set(side * 0.095, dirY * 0.055, 0);
    crank.add(arm);

    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.095), darkMat);
    pedal.position.set(side * 0.135, dirY * 0.11, 0);
    crank.add(pedal);
  }
  bike.add(crank);

  return { bike, frontWheel, rearWheel, crank };
}

export function buildFishingRod(makeMat = defaultMakeMat, attachedToBone = true) {
  const group = new THREE.Group();
  group.name = 'FishingRodRig';

  const rodInner = new THREE.Group();
  if (attachedToBone) {
    // Forearm.R hand end is at local (0, 0.20, 0); rotation.x = -0.86 aligns rod forward & ~29° up in FishHold.
    group.position.set(0, 0.20, 0);
    rodInner.rotation.x = -0.86;
  } else {
    group.position.set(-0.26, 0.80, 0.29);
    rodInner.rotation.x = 1.08;
  }
  group.add(rodInner);

  const poleMat = makeMat(0xc28e50);
  const accentMat = makeMat(0x78350f);
  const gripMat = makeMat(0x3f2e21);
  const metalMat = makeMat(0xe2e8f0);

  // Cork/rubber handle grip
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.34, 8), gripMat);
  handle.position.y = 0.06;
  rodInner.add(handle);

  const buttCap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.028, 0.04, 8), accentMat);
  buttCap.position.y = -0.12;
  rodInner.add(buttCap);

  // Spinning reel & spool
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.055, 10), accentMat);
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0.028, 0.18, 0.055);
  rodInner.add(reel);

  const reelSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.068, 8), metalMat);
  reelSpool.rotation.z = Math.PI / 2;
  reelSpool.position.set(0.028, 0.18, 0.055);
  rodInner.add(reelSpool);

  // Two-stage tapered rod shaft extending along +Y
  const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.023, 0.82, 7), poleMat);
  lowerShaft.position.y = 0.62;
  rodInner.add(lowerShaft);

  const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.86, 7), poleMat);
  upperShaft.position.y = 1.44;
  rodInner.add(upperShaft);

  // Line guide rings
  for (const [gy, gr] of [
    [0.62, 0.022],
    [1.06, 0.018],
    [1.52, 0.014],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(gr, 0.004, 5, 10), accentMat);
    ring.position.set(0, gy, 0.016);
    rodInner.add(ring);
  }

  const tip = new THREE.Object3D();
  tip.position.set(0, 1.87, 0);
  rodInner.add(tip);

  return { group, tip, poleMat, accentMat };
}

export function buildFishingWaterRig(makeMat = defaultMakeMat) {
  const group = new THREE.Group();
  group.name = 'FishingWaterRig';

  const bobber = new THREE.Group();
  const topGeo = new THREE.SphereGeometry(0.105, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const botGeo = new THREE.SphereGeometry(0.105, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const redMat = makeMat(0xef4444);
  const whiteMat = makeMat(0xf8fafc);
  bobber.add(new THREE.Mesh(topGeo, redMat));
  bobber.add(new THREE.Mesh(botGeo, whiteMat));
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), whiteMat);
  antenna.position.y = 0.14;
  bobber.add(antenna);
  group.add(bobber);

  const rippleGeo = new THREE.RingGeometry(0.14, 0.24, 20);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const ripple = new THREE.Mesh(rippleGeo, rippleMat);
  group.add(ripple);

  const linePts = new Float32Array(11 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePts, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.86,
  });
  const line = new THREE.Line(lineGeo, lineMat);
  line.frustumCulled = false;
  group.add(line);

  return { group, bobber, ripple, line };
}

export function updateFishingLineGeometry(line, tipPos, bobberPos, sag = 0.18) {
  if (!line?.geometry) return;
  const posAttr = line.geometry.getAttribute('position');
  if (!posAttr) return;
  const segs = posAttr.count - 1;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const lx = tipPos.x + (bobberPos.x - tipPos.x) * u;
    const lz = tipPos.z + (bobberPos.z - tipPos.z) * u;
    const drop = Math.sin(Math.PI * u) * sag;
    const ly = tipPos.y + (bobberPos.y - tipPos.y) * u - drop;
    posAttr.setXYZ(i, lx, ly, lz);
  }
  posAttr.needsUpdate = true;
}
