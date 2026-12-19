import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';
import { createUnitHippedRoofGeo, createUnitChamferPillarGeo } from './townArchitecture/unitGeometry.js';
export { buildUnclaimedTownBuildings } from './townArchitecture/townBuildings.js';

/**
 * Creates a MeshLambertMaterial factory matching the existing `stdMat(color, opts)`
 * signature and caching behavior so shared overworld architecture materials
 * deduplicate across chunks with crisp flat-shaded low-poly consistency.
 */
export function createCoherentMaterialFactory(cachedMat) {
  return (color, opts = {}) => {
    const {
      flatShading = false,
      emissive = 0x000000,
      emissiveIntensity = 0.0,
      transparent = false,
      opacity = 1.0,
    } = opts;
    const ei = Number(emissiveIntensity).toFixed(3);
    const op = Number(opacity).toFixed(3);
    const key = `lambert:${color}:${flatShading ? 1 : 0}:${emissive}:${ei}:${transparent ? 1 : 0}:${op}`;
    return cachedMat(
      key,
      () =>
        new THREE.MeshLambertMaterial({
          color,
          flatShading,
          emissive,
          emissiveIntensity,
          transparent,
          opacity,
        })
    );
  };
}

/**
 * Upgrades `POKERED_GATE_ARCHES` into detailed Kanto route gatehouses with
 * stepped stone plinths, chamfered pillars, tiled hipped roofs, recessed gold
 * signage fascia, and glowing pillar lanterns while keeping >= 2.6m headroom.
 */
export function buildDetailedGateArches({
  POKERED_GATE_ARCHES,
  TILE_SIZE,
  tileToWorld,
  getEffectiveGroundHeight,
  boxGeo,
  stdMat,
  group,
  cachedGeo,
}) {
  const footStoneMat = stdMat(0x475569, { flatShading: true, roughness: 0.9 });
  const stoneMat = stdMat(0x64748b, { flatShading: true, roughness: 0.86 });
  const capStoneMat = stdMat(0x94a3b8, { flatShading: true, roughness: 0.82 });
  const wallMat = stdMat(0xc8372d, { flatShading: true, roughness: 0.78 });
  const trimMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
  const roofMat = stdMat(0x1e293b, { flatShading: true, roughness: 0.70 });
  const roofTileMat = stdMat(0x334155, { flatShading: true, roughness: 0.72 });
  const goldMat = stdMat(0xfacc15, {
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.55,
  });
  const lanternMat = stdMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });
  const ironMat = stdMat(0x1e293b, { roughness: 0.45, metalness: 0.55 });
  const portalVoidMat = stdMat(0x0b101b, { flatShading: true, roughness: 0.98 });
  const portalCheekMat = stdMat(0x151c2c, { flatShading: true, roughness: 0.94 });
  const thresholdGlowMat = stdMat(0xfde68a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.48,
    roughness: 0.4,
  });
  const soffitGlowMat = stdMat(0xfef08a, {
    emissive: 0xd97706,
    emissiveIntensity: 0.36,
    roughness: 0.35,
  });
  const thresholdWashMat = stdMat(0xfbbf24, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.26,
    roughness: 0.55,
  });
  thresholdWashMat.depthWrite = false;

  const getGeo = (key, factory) => (cachedGeo ? cachedGeo(key, factory) : factory());
  const chamferPillarGeo = getGeo('gateArch:chamferPillar', () => createUnitChamferPillarGeo(0.16));
  const hippedRoofGeo = getGeo('gateArch:hippedRoof', () => createUnitHippedRoofGeo(0.28, 0.04));
  // Segmental arch spandrel geometry (normalized 1m wide; single non-self-intersecting shape, no holes)
  // With position.y = 0.04: shoulders sit at y = 2.62m (>= 2.6m headroom), apex at 2.78m, outer top at 2.82m.
  const archSpandrelGeo = getGeo('gateArch:spandrel', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 2.58);
    s.quadraticCurveTo(0, 2.90, 0.5, 2.58);
    s.lineTo(0.5, 2.78);
    s.lineTo(-0.5, 2.78);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.26,
      bevelEnabled: false,
      curveSegments: 10,
    });
    geo.translate(0, 0, -0.13);
    return geo;
  });

  for (const arch of POKERED_GATE_ARCHES) {
    if (!Array.isArray(arch.tiles) || arch.tiles.length === 0) continue;
    let minTx = Infinity;
    let maxTx = -Infinity;
    let minTz = Infinity;
    let maxTz = -Infinity;
    for (let i = 0; i < arch.tiles.length; i++) {
      const [tx, tz] = arch.tiles[i];
      if (tx < minTx) minTx = tx;
      if (tx > maxTx) maxTx = tx;
      if (tz < minTz) minTz = tz;
      if (tz > maxTz) maxTz = tz;
    }

    const spanX = maxTx - minTx + 1;
    const spanZ = maxTz - minTz + 1;
    const c0 = tileToWorld(minTx, minTz);
    const c1 = tileToWorld(maxTx, maxTz);
    const cx = (c0.x + c1.x) * 0.5;
    const cz = (c0.z + c1.z) * 0.5;
    const baseY = getEffectiveGroundHeight(cx, cz);

    const isNS = spanX <= spanZ;
    const passW = (isNS ? spanX : spanZ) * TILE_SIZE;
    // Span full corridor length right to BOTH entrance mouths above the double-wide red doormats
    const passLen = (isNS ? spanZ : spanX) * TILE_SIZE + 0.16;
    const pillarOffset = passW * 0.5 + 0.46;

    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);
    if (!isNS) grp.rotation.y = Math.PI * 0.5;

    // 1. Flush pale-stone threshold strips & framed stone archway portals at BOTH entrance mouths
    for (const sz of [-1, 1]) {
      const mouthZ = sz * (passLen * 0.5);
      const threshold = new THREE.Mesh(boxGeo(passW + 0.24, 0.06, 0.26), capStoneMat);
      threshold.position.set(0, 0.01, mouthZ + sz * 0.06);
      threshold.receiveShadow = true;
      grp.add(threshold);

      // Framing stone archway jamb pilasters at each mouth
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(boxGeo(0.28, 2.74, 0.34), capStoneMat);
        jamb.position.set(side * (passW * 0.5 + 0.14), 1.44, mouthZ + sz * 0.08);
        jamb.castShadow = true;
        jamb.receiveShadow = true;
        grp.add(jamb);

        const jambBase = new THREE.Mesh(boxGeo(0.36, 0.22, 0.42), footStoneMat);
        jambBase.position.set(side * (passW * 0.5 + 0.14), 0.11, mouthZ + sz * 0.08);
        grp.add(jambBase);
      }

      // Stone arch keystone & molded portal header spanning the mouth
      const portalHeader = new THREE.Mesh(boxGeo(passW + 0.68, 0.2, 0.38), capStoneMat);
      portalHeader.position.set(0, 2.86, mouthZ + sz * 0.08);
      grp.add(portalHeader);

      const keystone = new THREE.Mesh(boxGeo(0.42, 0.28, 0.44), stoneMat);
      keystone.position.set(0, 2.88, mouthZ + sz * 0.1);
      grp.add(keystone);

      // Dark recessed entrance arch cutout (backing + inner jamb cheeks + upper soffit & segmental arch spandrel)
      // Keeps >= 2.60m headroom across the entire doorway opening while reading unmistakably from the elevated camera.
      const recessZ = mouthZ - sz * 0.14;
      const portalBack = new THREE.Mesh(boxGeo(passW + 0.04, 2.74, 0.16), portalVoidMat);
      portalBack.position.set(0, 1.40, recessZ - sz * 0.08);
      grp.add(portalBack);

      const portalSoffit = new THREE.Mesh(boxGeo(passW + 0.04, 0.14, 0.36), portalCheekMat);
      portalSoffit.position.set(0, 2.71, recessZ + sz * 0.06);
      grp.add(portalSoffit);

      const archSpandrel = new THREE.Mesh(archSpandrelGeo, trimMat);
      archSpandrel.scale.set(passW + 0.06, 1, 1);
      archSpandrel.position.set(0, 0.04, mouthZ + sz * 0.02);
      grp.add(archSpandrel);

      for (const side of [-1, 1]) {
        const innerCheek = new THREE.Mesh(boxGeo(0.10, 2.72, 0.36), portalCheekMat);
        innerCheek.position.set(side * (passW * 0.5 - 0.03), 1.40, recessZ + sz * 0.06);
        grp.add(innerCheek);
      }

      // Subtle warm archway threshold glow bar tucked inside the doorway sill + faint warm upper soffit rim light
      const thresholdGlowBar = new THREE.Mesh(boxGeo(passW - 0.18, 0.022, 0.12), thresholdGlowMat);
      thresholdGlowBar.position.set(0, 0.052, mouthZ - sz * 0.02);
      grp.add(thresholdGlowBar);

      const soffitGlowBar = new THREE.Mesh(boxGeo(passW - 0.42, 0.04, 0.09), soffitGlowMat);
      soffitGlowBar.position.set(0, 2.63, recessZ + sz * 0.04);
      grp.add(soffitGlowBar);
    }

    // 2. Stepped stone plinths + chamfered brick pillars + pillar capitals + mouth lanterns
    for (const side of [-1, 1]) {
      const px = side * pillarOffset;

      const footPlinth = new THREE.Mesh(boxGeo(0.86, 0.14, passLen + 0.48), footStoneMat);
      footPlinth.position.set(px, 0.07, 0);
      footPlinth.receiveShadow = true;
      grp.add(footPlinth);

      const upperPlinth = new THREE.Mesh(boxGeo(0.74, 0.2, passLen + 0.34), stoneMat);
      upperPlinth.position.set(px, 0.24, 0);
      upperPlinth.receiveShadow = true;
      grp.add(upperPlinth);

      const plinthCap = new THREE.Mesh(boxGeo(0.78, 0.06, passLen + 0.38), capStoneMat);
      plinthCap.position.set(px, 0.37, 0);
      grp.add(plinthCap);

      const pillar = new THREE.Mesh(chamferPillarGeo, wallMat);
      pillar.scale.set(0.62, 2.38, passLen);
      pillar.position.set(px, 0.4, 0);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      grp.add(pillar);

      const pillarCap = new THREE.Mesh(boxGeo(0.74, 0.14, passLen + 0.22), capStoneMat);
      pillarCap.position.set(px, 2.81, 0);
      grp.add(pillarCap);

      // Subtle mid-corridor stone pilaster buttresses on long gatehouses (>= 5 tiles)
      if (passLen >= 6.5) {
        const midZ = passLen * 0.22;
        for (const mz of [-midZ, midZ]) {
          const ribPil = new THREE.Mesh(boxGeo(0.72, 2.38, 0.26), capStoneMat);
          ribPil.position.set(px, 1.59, mz);
          grp.add(ribPil);
        }
      }

      // Glowing lantern accents flanking BOTH entrance mouths
      for (const sz of [-1, 1]) {
        const lz = sz * (passLen * 0.5 + 0.26);

        const bracket = new THREE.Mesh(boxGeo(0.08, 0.07, 0.26), ironMat);
        bracket.position.set(px, 2.08, sz * (passLen * 0.5 + 0.14));
        grp.add(bracket);

        const lanternCap = new THREE.Mesh(boxGeo(0.2, 0.05, 0.2), ironMat);
        lanternCap.position.set(px, 2.13, lz);
        grp.add(lanternCap);

        const lanternGlow = new THREE.Mesh(boxGeo(0.14, 0.22, 0.14), lanternMat);
        lanternGlow.position.set(px, 1.99, lz);
        grp.add(lanternGlow);

        const lanternBase = new THREE.Mesh(boxGeo(0.18, 0.04, 0.18), ironMat);
        lanternBase.position.set(px, 1.86, lz);
        grp.add(lanternBase);
      }
    }

    // 3. Full-span overhead lintel (bottom at 2.81m >= 2.6m passageway height) & recessed gold signage fascia
    const lintelW = passW + 1.66;
    const lintel = new THREE.Mesh(boxGeo(lintelW, 0.46, passLen + 0.34), stoneMat);
    lintel.position.set(0, 3.04, 0);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    grp.add(lintel);

    for (const sz of [-1, 1]) {
      const faceZ = sz * (passLen * 0.5 + 0.18);
      const signFrame = new THREE.Mesh(boxGeo(passW + 0.48, 0.32, 0.08), trimMat);
      signFrame.position.set(0, 3.04, faceZ);
      grp.add(signFrame);

      const signBack = new THREE.Mesh(boxGeo(passW + 0.28, 0.2, 0.05), goldMat);
      signBack.position.set(0, 3.04, faceZ + sz * 0.018);
      grp.add(signBack);

      const crestDiamond = new THREE.Mesh(boxGeo(0.22, 0.22, 0.06), lanternMat);
      crestDiamond.position.set(0, 3.04, faceZ + sz * 0.032);
      crestDiamond.rotation.z = Math.PI * 0.25;
      grp.add(crestDiamond);
    }

    // 4. Full-span cornice trim & overhanging tiled hipped gatehouse roof (ridge aligned to corridor!)
    const cornice = new THREE.Mesh(boxGeo(passW + 1.92, 0.12, passLen + 0.58), trimMat);
    cornice.position.set(0, 3.31, 0);
    cornice.castShadow = true;
    grp.add(cornice);

    const roofW = passW + 2.18;
    const roofD = passLen + 0.94;
    const roofH = Math.min(1.05, Math.max(0.76, passW * 0.32));
    const roofY = 3.37;
    const rotateRoof = roofD > roofW;

    const roof = new THREE.Mesh(hippedRoofGeo, roofMat);
    if (rotateRoof) {
      roof.rotation.y = Math.PI * 0.5;
      roof.scale.set(roofD, roofH, roofW);
    } else {
      roof.scale.set(roofW, roofH, roofD);
    }
    roof.position.set(0, roofY, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Tiled roof ribs along the long roof slopes
    if (rotateRoof) {
      const slopeRunX = roofW * 0.5 - roofW * 0.04;
      const slopeAngle = Math.atan2(roofH, slopeRunX);
      const ribLen = Math.hypot(slopeRunX, roofH) * 0.94;
      const ribCount = Math.max(4, Math.min(10, Math.round(roofD / 1.45)));
      for (const sx of [-1, 1]) {
        for (let ri = 0; ri < ribCount; ri++) {
          const rz = (-0.5 + (ri + 0.5) / ribCount) * (roofD * 0.72);
          const rib = new THREE.Mesh(boxGeo(ribLen, 0.05, 0.08), roofTileMat);
          rib.position.set(sx * (roofW * 0.27), roofY + roofH * 0.5 + 0.015, rz);
          rib.rotation.z = -sx * slopeAngle;
          grp.add(rib);
        }
      }
      const ridgeLen = roofD * 0.58;
      const ridgeBeam = new THREE.Mesh(boxGeo(Math.max(0.18, roofW * 0.11), 0.1, ridgeLen), trimMat);
      ridgeBeam.position.set(0, roofY + roofH + 0.02, 0);
      grp.add(ridgeBeam);
      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(boxGeo(0.14, 0.16, 0.14), goldMat);
        finial.position.set(0, roofY + roofH + 0.06, side * (ridgeLen * 0.5));
        grp.add(finial);
      }
    } else {
      const slopeRunZ = roofD * 0.5 - roofD * 0.04;
      const slopeAngle = Math.atan2(roofH, slopeRunZ);
      const ribLen = Math.hypot(slopeRunZ, roofH) * 0.94;
      const ribCount = 4;
      for (const sz of [-1, 1]) {
        for (let ri = 0; ri < ribCount; ri++) {
          const rx = (-0.5 + (ri + 0.5) / ribCount) * (roofW * 0.52);
          const rib = new THREE.Mesh(boxGeo(0.08, 0.05, ribLen), roofTileMat);
          rib.position.set(rx, roofY + roofH * 0.5 + 0.015, sz * (roofD * 0.27));
          rib.rotation.x = sz * slopeAngle;
          grp.add(rib);
        }
      }
      const ridgeLen = roofW * 0.58;
      const ridgeBeam = new THREE.Mesh(boxGeo(ridgeLen, 0.1, Math.max(0.18, roofD * 0.11)), trimMat);
      ridgeBeam.position.set(0, roofY + roofH + 0.02, 0);
      grp.add(ridgeBeam);
      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(boxGeo(0.14, 0.16, 0.14), goldMat);
        finial.position.set(side * (ridgeLen * 0.5), roofY + roofH + 0.06, 0);
        grp.add(finial);
      }
    }

    mergeStaticGroupMeshes(grp);
    // Soft transparent warm threshold floor spill added after static opaque merge (prevents z-fighting/batch breaks)
    const washGeo = getGeo(`gateArch:wash:${passW.toFixed(2)}`, () => boxGeo(passW - 0.06, 0.012, 0.44));
    for (const sz of [-1, 1]) {
      const mouthZ = sz * (passLen * 0.5);
      const wash = new THREE.Mesh(washGeo, thresholdWashMat);
      wash.position.set(0, 0.048, mouthZ + sz * 0.10);
      grp.add(wash);
    }
    if (typeof document !== 'undefined') {
      const bannerInfo = getGateBannerSpec(arch);
      const bannerMat = getGateBannerMaterial(bannerInfo.text, bannerInfo.theme);
      const signW = Math.min(passW + 0.36, 3.6);
      const signH = 0.24;
      const signGeo = getGeo(`gateArch:banner:${signW.toFixed(2)}`, () => new THREE.PlaneGeometry(signW, signH));
      for (const sz of [-1, 1]) {
        const faceZ = sz * (passLen * 0.5 + 0.255);
        const plaque = new THREE.Mesh(signGeo, bannerMat);
        plaque.position.set(0, 3.04, faceZ);
        if (sz < 0) plaque.rotation.y = Math.PI;
        grp.add(plaque);
      }
    }
    grp.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
    group.add(grp);
  }
}

// ---------------------------------------------------------------------------
// Joe-verse shared portrait loader, gate banners, welcome arch & building signs
// ---------------------------------------------------------------------------

let _joePortraitImg = null;
let _joePortraitLoaded = false;
let _joePortraitLoading = false;
const _joePortraitCallbacks = [];
const _joeSignMatCache = new Map();

function drawProceduralJoeFace(ctx, cx, cy, r) {
  ctx.save();
  // Warm subtle halo
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Hair/cap top
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.66, Math.PI, 0);
  ctx.fill();
  // Face oval
  ctx.fillStyle = '#f5cfa0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.12, r * 0.5, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cap brim
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - r * 0.62, cy - r * 0.24, r * 1.24, r * 0.18);
  // Crisp brows & eyes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - r * 0.3, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.fillRect(cx + r * 0.12, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // Nose & friendly smirk
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.12);
  ctx.lineTo(cx + r * 0.05, cy + r * 0.3);
  ctx.lineTo(cx - r * 0.05, cy + r * 0.31);
  ctx.stroke();
  ctx.strokeStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.32, r * 0.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Lazily loads `${import.meta.env.BASE_URL}models/portraits/prof_joe.webp` once per module
 * and notifies subscribers once ready so canvas textures can redraw & set `needsUpdate = true`.
 */
export function ensureJoePortraitLoaded(onReady) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  if (_joePortraitLoaded && _joePortraitImg) {
    if (typeof onReady === 'function') onReady(_joePortraitImg);
    return _joePortraitImg;
  }
  if (typeof onReady === 'function') _joePortraitCallbacks.push(onReady);
  if (!_joePortraitLoading) {
    _joePortraitLoading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      _joePortraitImg = img;
      _joePortraitLoaded = true;
      while (_joePortraitCallbacks.length > 0) {
        const cb = _joePortraitCallbacks.shift();
        try { cb(img); } catch { /* ignore listener errors */ }
      }
    };
    img.onerror = () => {
      _joePortraitCallbacks.length = 0;
    };
    img.src = `${import.meta.env.BASE_URL}models/portraits/prof_joe.webp`;
  }
  return null;
}

export function drawJoeFaceOnCanvas(ctx, cx, cy, r) {
  if (_joePortraitLoaded && _joePortraitImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(_joePortraitImg, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    drawProceduralJoeFace(ctx, cx, cy, r);
  }
}

const GATE_BANNER_BY_ID = {
  route_2_gate: { text: 'VIRIDIAN JOE GATE', theme: 'forest' },
  route_5_gate: { text: 'SAFFRON NORTH · JOE GATE', theme: 'royal' },
  route_6_gate: { text: 'VERMILION JOE GATE', theme: 'harbor' },
  route_7_gate: { text: 'CELADON · JOE GATE', theme: 'emerald' },
  route_8_gate: { text: 'LAVENDER · JOE GATE', theme: 'violet' },
  route_11_gate: { text: 'ROUTE 11 · JOE GATE', theme: 'harbor' },
  route_12_gate: { text: 'SILENCE JOE BRIDGE', theme: 'violet' },
  route_15_gate: { text: 'FUCHSIA · JOE GATE', theme: 'emerald' },
  route_16_gate_n: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_16_gate_s: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_18_gate: { text: 'CYCLING JOE ROAD', theme: 'gold' },
  route_22_gate: { text: 'JOE LEAGUE AHEAD', theme: 'league' },
};

const GATE_BANNER_THEMES = {
  forest: { bg: '#14532d', border: '#86efac', fg: '#fef9c3' },
  royal: { bg: '#1e3a8a', border: '#facc15', fg: '#f8fafc' },
  harbor: { bg: '#0f172a', border: '#fbbf24', fg: '#fef08a' },
  emerald: { bg: '#065f46', border: '#6ee7b7', fg: '#fefce8' },
  violet: { bg: '#4c1d95', border: '#e9d5ff', fg: '#faf5ff' },
  gold: { bg: '#78350f', border: '#facc15', fg: '#fef9c3' },
  league: { bg: '#312e81', border: '#facc15', fg: '#fef08a' },
};

function getGateBannerSpec(arch) {
  if (arch?.id && GATE_BANNER_BY_ID[arch.id]) return GATE_BANNER_BY_ID[arch.id];
  return { text: 'COPOLLA JOE GATE', theme: 'royal' };
}

function getGateBannerMaterial(text, theme = 'royal') {
  const key = `gateBanner:${theme}:${text}`;
  if (_joeSignMatCache.has(key)) return _joeSignMatCache.get(key);
  const pal = GATE_BANNER_THEMES[theme] || GATE_BANNER_THEMES.royal;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 512, 64);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 56);

  // Small gold diamond accents flanking text
  ctx.fillStyle = pal.border;
  for (const dx of [32, 480]) {
    ctx.beginPath();
    ctx.moveTo(dx, 18);
    ctx.lineTo(dx + 12, 32);
    ctx.lineTo(dx, 46);
    ctx.lineTo(dx - 12, 32);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = pal.fg;
  ctx.font = '900 28px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _joeSignMatCache.set(key, mat);
  return mat;
}

/**
 * Shared cached canvas-textured signage for Kanto's iconic Joe buildings and S.S. Joe-Anne.
 */
export function getJoeBuildingSignMaterial(kind) {
  const key = `joeBldgSign:${kind}`;
  if (_joeSignMatCache.has(key)) return _joeSignMatCache.get(key);
  if (typeof document === 'undefined') {
    return new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  }

  const canvas = document.createElement('canvas');
  let texOpts = { transparent: false, emissive: false };

  if (kind === 'center') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 100);

    // Red/white Joeball crest
    const bx = 76;
    const by = 64;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(bx, by, 34, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(bx, by, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 34, by);
    ctx.lineTo(bx + 34, by);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(bx, by, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE CENTER', 302, 67);
  } else if (kind === 'mart') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(16, 98, 480, 12);

    ctx.fillStyle = '#eff6ff';
    ctx.font = '900 62px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE MART', 256, 56);
  } else if (kind === 'dept') {
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 7;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CELADON JOE DEPT.', 256, 50);
  } else if (kind === 'corner' || kind === 'prize') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const isPrize = kind === 'prize';
    ctx.fillStyle = isPrize ? '#3b0764' : '#1e1b4b';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = isPrize ? '#34d399' : '#f472b6';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 100);

    // Corner marquee bulbs
    ctx.fillStyle = '#fef08a';
    for (let bx = 30; bx <= 482; bx += 56) {
      ctx.beginPath();
      ctx.arc(bx, 22, 4.5, 0, Math.PI * 2);
      ctx.arc(bx, 106, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isPrize ? '#6ee7b7' : '#f9a8d4';
    ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isPrize ? 'JOE PRIZE' : 'JOE CORNER', 256, 65);
    texOpts.emissive = true;
  } else if (kind === 'silph') {
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(14, 14, 10, 100);
    ctx.fillRect(488, 14, 10, 100);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 48px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SILPH JOE CO.', 256, 66);
    texOpts.emissive = true;
  } else if (kind === 'ss_anne') {
    canvas.width = 768;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 768, 112);
    ctx.fillStyle = 'rgba(30, 58, 138, 0.0)';
    ctx.fillRect(0, 0, 768, 112);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.font = '900 66px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('S.S. JOE-ANNE', 384, 58);
    ctx.fillStyle = '#fde047';
    ctx.fillText('S.S. JOE-ANNE', 384, 58);
    texOpts.transparent = true;
  } else if (kind === 'ss_anne_arch') {
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 88);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S.S. JOE-ANNE', 256, 50);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  let mat;
  if (texOpts.emissive) {
    mat = new THREE.MeshLambertMaterial({
      map: tex,
      emissive: new THREE.Color(kind === 'silph' ? 0x38bdf8 : kind === 'prize' ? 0x34d399 : 0xf472b6),
      emissiveMap: tex,
      emissiveIntensity: 0.9,
    });
  } else {
    mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: texOpts.transparent,
      alphaTest: texOpts.transparent ? 0.12 : 0,
    });
  }
  _joeSignMatCache.set(key, mat);
  return mat;
}

/**
 * Builds the iconic wooden-and-gold welcome arch banner spanning Pallet Town's north exit
 * (`tx=60..61, tz=235`). Pillars sit outside the walkable gap so player path stays 100% clear.
 */
export function buildPalletWelcomeArch({
  x,
  z,
  baseY,
  boxGeo,
  stdMat,
  group,
}) {
  if (typeof document === 'undefined') return null;
  const grp = new THREE.Group();
  grp.position.set(x, baseY, z);

  const woodMat = stdMat(0x6b3e24, { flatShading: true, roughness: 0.86 });
  const darkWoodMat = stdMat(0x3f200d, { flatShading: true, roughness: 0.88 });
  const goldMat = stdMat(0xfacc15, {
    emissive: 0xd97706,
    emissiveIntensity: 0.3,
    roughness: 0.32,
    metalness: 0.55,
  });
  const roofMat = stdMat(0x2d7a53, { flatShading: true, roughness: 0.72 });
  const lanternMat = stdMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const halfSpan = 2.02;
  for (const side of [-1, 1]) {
    const px = side * halfSpan;
    const base = new THREE.Mesh(boxGeo(0.42, 0.22, 0.42), darkWoodMat);
    base.position.set(px, 0.11, 0);
    grp.add(base);

    const post = new THREE.Mesh(boxGeo(0.26, 2.95, 0.26), woodMat);
    post.position.set(px, 1.62, 0);
    post.castShadow = true;
    grp.add(post);

    const cap = new THREE.Mesh(boxGeo(0.36, 0.12, 0.36), goldMat);
    cap.position.set(px, 3.12, 0);
    grp.add(cap);

    const lamp = new THREE.Mesh(boxGeo(0.18, 0.22, 0.18), lanternMat);
    lamp.position.set(px - side * 0.26, 2.35, 0);
    grp.add(lamp);
  }

  // Overhead lintel at y=2.98 (headroom >= 2.75m)
  const beam = new THREE.Mesh(boxGeo(halfSpan * 2 + 0.7, 0.44, 0.32), darkWoodMat);
  beam.position.set(0, 2.98, 0);
  beam.castShadow = true;
  grp.add(beam);

  const roof = new THREE.Mesh(boxGeo(halfSpan * 2 + 1.15, 0.2, 0.72), roofMat);
  roof.position.set(0, 3.3, 0);
  roof.castShadow = true;
  grp.add(roof);

  const ridge = new THREE.Mesh(boxGeo(halfSpan * 2 + 1.22, 0.08, 0.16), goldMat);
  ridge.position.set(0, 3.43, 0);
  grp.add(ridge);

  const bannerMat = getGateBannerMaterial('WELCOME TO PALLET JOE', 'forest');
  const signGeo = new THREE.PlaneGeometry(3.45, 0.32);
  for (const sz of [-1, 1]) {
    const face = new THREE.Mesh(signGeo, bannerMat);
    face.position.set(0, 2.98, sz * 0.175);
    if (sz < 0) face.rotation.y = Math.PI;
    grp.add(face);
  }

  grp.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });
  group.add(grp);
  return grp;
}
