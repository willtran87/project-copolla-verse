/** Joe floor crest, guardian bust, plaque texture, Joessil and Joe-Lumbia shuttle display props (split from ../interiorStyles.js) */
import * as THREE from 'three';
import { getCachedGeo, getBoxGeo, getCylGeo, getMemoizedProceduralTexture, getStdMat } from './materials.js';
import { drawJoePortraitInto, getJoeReactiveCanvasTexture } from './joePortraits.js';

/**
 * Flush non-colliding inlaid floor crest decal ("joeball", "silph", or "rocket_rj") at y = 0.015.
 */
export function createJoeFloorCrestMesh(radius = 1.25, variant = 'joeball') {
  const tex = getMemoizedProceduralTexture(`joe_floor_crest:${variant}`, () => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size * 0.5;
    const r = size * 0.46;

    ctx.clearRect(0, 0, size, size);

    if (variant === 'rocket_rj') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c, c, r - 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 92px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('R-J', c, c + 4);
      return canvas;
    }

    const isSilph = variant === 'silph';
    // Outer ring
    ctx.fillStyle = isSilph ? 'rgba(15, 23, 42, 0.85)' : 'rgba(30, 41, 59, 0.82)';
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fill();

    // Top half
    ctx.fillStyle = isSilph ? 'rgba(2, 132, 199, 0.9)' : 'rgba(220, 38, 38, 0.86)';
    ctx.beginPath();
    ctx.arc(c, c, r - 12, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    // Bottom half
    ctx.fillStyle = isSilph ? 'rgba(224, 242, 254, 0.88)' : 'rgba(248, 250, 252, 0.88)';
    ctx.beginPath();
    ctx.arc(c, c, r - 12, 0, Math.PI);
    ctx.closePath();
    ctx.fill();

    // Center divider stripe
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(c - r + 8, c - 10, (r - 8) * 2, 20);

    // Center gold button with "J"
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(c, c, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = isSilph ? '#0c4a6e' : '#7f1d1d';
    ctx.font = '900 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', c, c + 3);
    return canvas;
  });

  const geo = getCachedGeo(`joeCrestDisc:${radius.toFixed(2)}`, () => {
    const g = new THREE.CircleGeometry(radius, 24);
    g.rotateX(-Math.PI * 0.5);
    return g;
  });
  const mat = getStdMat(0xffffff, {
    map: tex,
    transparent: true,
    opacity: variant === 'rocket_rj' ? 0.92 : 0.72,
    roughness: 0.72,
    flatShading: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.015;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Sculpted low-poly Joe-head guardian bust (stone/gold faceted head + portrait crest medallion).
 */
export function buildJoeGuardianBust(parent, x, baseY, z, pillarMat, opts = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, baseY, z);
  if (opts.scale) grp.scale.setScalar(opts.scale);
  if (opts.yaw) grp.rotation.y = opts.yaw;

  const goldMat = getStdMat(0xfacc15, { roughness: 0.36, metalness: 0.52, flatShading: true });
  const stoneMat = opts.stoneMat || getStdMat(0xcbd5e1, { roughness: 0.68, flatShading: true });
  const accentMat = pillarMat || stoneMat;
  const darkMat = getStdMat(0x1e293b, { roughness: 0.65, flatShading: true });

  // Bust plinth + broad faceted shoulders
  const plinth = new THREE.Mesh(getBoxGeo(0.42, 0.09, 0.42), stoneMat);
  plinth.position.y = 0.045;
  grp.add(plinth);

  const torso = new THREE.Mesh(getCylGeo(0.22, 0.27, 0.28, 6), accentMat);
  torso.position.y = 0.23;
  torso.scale.set(1.22, 1, 0.78);
  grp.add(torso);

  // Swept wing/cape shoulder ridges
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(getBoxGeo(0.18, 0.30, 0.07), stoneMat);
    wing.position.set(side * 0.27, 0.28, -0.05);
    wing.rotation.z = -side * 0.35;
    grp.add(wing);
  }

  // Sculpted faceted Joe head (octahedral jaw + brow + hair crest)
  const neck = new THREE.Mesh(getCylGeo(0.09, 0.11, 0.11, 6), stoneMat);
  neck.position.y = 0.42;
  grp.add(neck);

  const head = new THREE.Mesh(
    getCachedGeo('joeBustHead', () => new THREE.IcosahedronGeometry(0.19, 0)),
    stoneMat
  );
  head.position.set(0, 0.60, 0.02);
  head.scale.set(0.95, 1.12, 0.96);
  grp.add(head);

  // Iconic sculpted hair wave + sunglasses visor
  const hair = new THREE.Mesh(getBoxGeo(0.32, 0.11, 0.28), goldMat);
  hair.position.set(0, 0.74, -0.01);
  hair.rotation.x = -0.14;
  grp.add(hair);

  const visor = new THREE.Mesh(getBoxGeo(0.28, 0.075, 0.08), darkMat);
  visor.position.set(0, 0.62, 0.16);
  grp.add(visor);

  // Gold crown spikes framing guardian bust
  for (const side of [-1, 1]) {
    const spike = new THREE.Mesh(getCylGeo(0.015, 0.045, 0.16, 5), goldMat);
    spike.position.set(side * 0.11, 0.84, 0.01);
    spike.rotation.z = -side * 0.3;
    grp.add(spike);
  }

  // Chest portrait medallion facing +Z
  const medallionRing = new THREE.Mesh(getCylGeo(0.11, 0.11, 0.04, 10), goldMat);
  medallionRing.rotation.x = Math.PI * 0.5;
  medallionRing.position.set(0, 0.25, 0.19);
  grp.add(medallionRing);

  const bustPortraitKey = opts.portraitKey || 'prof_joe';
  const faceTex = getJoeReactiveCanvasTexture(`joe_bust_medallion:${bustPortraitKey}`, 96, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    drawJoePortraitInto(ctx, 6, 6, w - 12, h - 12, '#334155', bustPortraitKey);
  }, bustPortraitKey);
  const faceMesh = new THREE.Mesh(
    getCachedGeo('joeBustMedallion', () => new THREE.CircleGeometry(0.088, 12)),
    getStdMat(0xffffff, { map: faceTex, emissive: 0x222222, emissiveMap: faceTex, emissiveIntensity: 0.25, flatShading: false })
  );
  faceMesh.position.set(0, 0.25, 0.214);
  grp.add(faceMesh);

  parent.add(grp);
  return grp;
}

/**
 * Crisp brass/slate museum plaque canvas texture.
 */
export function createJoePlaqueTexture(title, subtitle, lines = [], accentHex = '#facc15') {
  const key = `joe_plaque:${title}|${subtitle}|${lines.join('/')}|${accentHex}`;
  return getMemoizedProceduralTexture(key, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 118);

    ctx.fillStyle = accentHex;
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 28);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(subtitle, 128, 50);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 11px system-ui, sans-serif';
    lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 128, 74 + i * 16));
    return canvas;
  });
}

/**
 * Low-poly "Ancient Joe-ssil" amber/stone spiral specimen display model.
 */
export function createAncientJoessilDisplay() {
  const grp = new THREE.Group();
  const amberMat = getStdMat(0xd97706, { roughness: 0.42, metalness: 0.15, flatShading: true });
  const boneMat = getStdMat(0xfef3c7, { roughness: 0.72, flatShading: true });
  const baseMat = getStdMat(0x57534e, { roughness: 0.8, flatShading: true });

  const rock = new THREE.Mesh(getCylGeo(0.32, 0.4, 0.22, 7), baseMat);
  rock.position.y = 0.11;
  grp.add(rock);

  // Sculpted rib/fossil crest with glowing amber core
  const shell = new THREE.Mesh(getCachedGeo('joessilShell', () => new THREE.TorusGeometry(0.18, 0.065, 5, 8)), boneMat);
  shell.position.set(0, 0.38, 0);
  shell.rotation.y = 0.35;
  grp.add(shell);

  const core = new THREE.Mesh(getCachedGeo('joessilCore', () => new THREE.IcosahedronGeometry(0.13, 0)), amberMat);
  core.position.set(0, 0.38, 0);
  grp.add(core);

  for (const side of [-1, 1]) {
    const tusk = new THREE.Mesh(getCylGeo(0.015, 0.045, 0.24, 5), boneMat);
    tusk.position.set(side * 0.22, 0.34, 0.08);
    tusk.rotation.z = -side * 0.55;
    grp.add(tusk);
  }
  return grp;
}

/**
 * Low-poly "Space Shuttle Joe-lumbia" orbiter model for Pewter Museum.
 */
export function createJoeLumbiaShuttleDisplay() {
  const grp = new THREE.Group();
  const whiteMat = getStdMat(0xf8fafc, { roughness: 0.52, metalness: 0.08, flatShading: true });
  const blackMat = getStdMat(0x0f172a, { roughness: 0.7, flatShading: true });
  const goldMat = getStdMat(0xfacc15, { roughness: 0.38, metalness: 0.48, flatShading: true });
  const standMat = getStdMat(0x475569, { roughness: 0.65, metalness: 0.35, flatShading: true });

  // Angled pedestal strut
  const strut = new THREE.Mesh(getCylGeo(0.04, 0.06, 0.34, 6), standMat);
  strut.position.set(0, 0.17, 0);
  grp.add(strut);

  const ship = new THREE.Group();
  ship.position.set(0, 0.42, 0);
  ship.rotation.set(-0.22, 0.3, 0);

  // Fuselage + nose cone
  const body = new THREE.Mesh(getCylGeo(0.11, 0.12, 0.68, 6), whiteMat);
  body.rotation.x = Math.PI * 0.5;
  ship.add(body);

  const nose = new THREE.Mesh(getCylGeo(0.02, 0.11, 0.24, 6), blackMat);
  nose.rotation.x = Math.PI * 0.5;
  nose.position.z = 0.46;
  ship.add(nose);

  // Delta wings + gold "JOE" trim
  const wings = new THREE.Mesh(getBoxGeo(0.84, 0.04, 0.38), whiteMat);
  wings.position.set(0, -0.05, -0.08);
  ship.add(wings);

  const wingTip = new THREE.Mesh(getBoxGeo(0.88, 0.045, 0.08), goldMat);
  wingTip.position.set(0, -0.048, -0.22);
  ship.add(wingTip);

  // Tail fin
  const tail = new THREE.Mesh(getBoxGeo(0.05, 0.28, 0.22), whiteMat);
  tail.position.set(0, 0.16, -0.22);
  tail.rotation.x = -0.35;
  ship.add(tail);

  // Twin rear thruster nozzles
  for (const sx of [-0.055, 0.055]) {
    const eng = new THREE.Mesh(getCylGeo(0.035, 0.05, 0.1, 6), blackMat);
    eng.rotation.x = Math.PI * 0.5;
    eng.position.set(sx, 0, -0.38);
    ship.add(eng);
  }

  grp.add(ship);
  return grp;
}
