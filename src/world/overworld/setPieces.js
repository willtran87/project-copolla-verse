/**
 * Overworld: Hand-built set pieces: cave entrances, Underground Path portals, the S.S. Anne.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { getJoeBuildingSignMaterial } from '../townArchitecture.js';
import { createJoePennant } from '../envStructures.js';
import { SEA_Y, hash2D, getEffectiveGroundHeight } from './shared.js';

export const setPiecesMethods = {
  _facetedRockGeo(key, rTop, rBot, height, radialSegs = 7, heightSegs = 2, jitterR = 0.1, jitterY = 0.05, seed = 17) {
    return this._cachedGeo(key, () => {
      const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, heightSegs);
      geo.translate(0, height * 0.5, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        if (Math.hypot(vx, vz) < 1e-4) continue;
        const qx = Math.round(vx * 100);
        const qy = Math.round(vy * 100);
        const qz = Math.round(vz * 100);
        const hRad = hash2D(qx + qy * 7, qz - qy * 5, seed);
        const hVer = hash2D(qz + qy * 3, qx + qy * 11, seed + 17);
        const scaleR = 1 + (hRad - 0.5) * 2 * jitterR;
        const dy = vy > 0.05 && vy < height - 0.05 ? (hVer - 0.5) * 2 * jitterY : 0;
        pos.setXYZ(i, vx * scaleR, vy + dy, vz * scaleR);
      }
      pos.needsUpdate = true;
      const nonIdx = geo.toNonIndexed();
      geo.dispose();
      nonIdx.computeVertexNormals();
      return nonIdx;
    });
  },

  _buildCaveEntrance(lm, foot = null) {
    const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
    const px = door ? door.x : lm.x;
    const doorZ = door ? door.z : lm.z + 2.2;
    const pz = doorZ - 1.48; // Front arch at pz + 1.12 = doorZ - 0.36 (clear of doormat)

    const isSeafoam = lm.id.includes('seafoam');
    const isCerulean = lm.id.includes('cerulean_cave');
    const isMtMoon = lm.id.includes('mt_moon');
    const isVictory = lm.id.includes('victory_road');
    const isDiglett = lm.id.includes('diglett');

    const grp = new THREE.Group();
    const doorGroundY = Math.max(getEffectiveGroundHeight(px, doorZ), isSeafoam ? 0.40 : 0);
    const baseY = doorGroundY - 0.04;
    grp.position.set(px, baseY, pz);

    const biome = isSeafoam
      ? {
          rockDark: 0x1e3a5f,
          rockMid: 0x64748b,
          rockCap: 0xe0f2fe,
          lintel: 0x334155,
          torch: 0x7dd3fc,
          torchEmissive: 0x38bdf8,
          crystal: 0x38bdf8,
          crystalEmissive: 0x0284c7,
          crystalGlow: 0.55,
          style: 'crystal',
        }
      : isCerulean
      ? {
          rockDark: 0x1e293b,
          rockMid: 0x334155,
          rockCap: 0x4c1d95,
          lintel: 0x1e1b4b,
          torch: 0xe9d5ff,
          torchEmissive: 0xa855f7,
          crystal: 0xc084fc,
          crystalEmissive: 0x9333ea,
          crystalGlow: 0.72,
          style: 'crystal',
        }
      : isMtMoon
      ? {
          rockDark: 0x475569,
          rockMid: 0x94a3b8,
          rockCap: 0xe2e8f0,
          lintel: 0x64748b,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          cluster: 0xcbd5e1,
          style: 'moonstone',
        }
      : isVictory
      ? {
          rockDark: 0x78350f,
          rockMid: 0xb45309,
          rockCap: 0xfbbf24,
          lintel: 0x92400e,
          torch: 0xfef08a,
          torchEmissive: 0xf97316,
          style: 'victory',
        }
      : isDiglett
      ? {
          rockDark: 0x5c3721,
          rockMid: 0x854d0e,
          rockCap: 0xb45309,
          lintel: 0x451a03,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          style: 'earth',
        }
      : {
          // Rock Tunnel dark slate
          rockDark: 0x1e293b,
          rockMid: 0x334155,
          rockCap: 0x64748b,
          lintel: 0x451a03,
          torch: 0xfef08a,
          torchEmissive: 0xf59e0b,
          style: 'tunnel',
        };

    const rockDarkMat = this._stdMat(biome.rockDark, { flatShading: true, roughness: 0.9 });
    const rockMidMat = this._stdMat(biome.rockMid, { flatShading: true, roughness: 0.86 });
    const rockCapMat = this._stdMat(biome.rockCap, { flatShading: true, roughness: 0.82 });
    const voidMat = this._stdMat(0x060911, { roughness: 0.95 });
    const torchMat = this._stdMat(biome.torch, {
      emissive: biome.torchEmissive,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const timberMat = this._stdMat(biome.lintel, { flatShading: true, roughness: 0.86 });
    const ironMat = this._stdMat(0x1e293b, { roughness: 0.55, metalness: 0.45 });

    const pierGeo = this._facetedRockGeo('cave:pier', 0.62, 0.84, 1.88, 7, 2, 0.11, 0.06, 23);
    const rearGeo = this._facetedRockGeo('cave:rear', 1.25, 1.62, 1.75, 8, 2, 0.09, 0.05, 31);
    const archCrownGeo = this._facetedRockGeo('cave:crown', 0.92, 1.32, 0.96, 7, 2, 0.12, 0.05, 43);
    const peakGeo = this._cachedGeo('cave:peak', () => new THREE.DodecahedronGeometry(0.76, 0));

    // Rear cliff mound backing the tunnel mouth
    const rearMound = new THREE.Mesh(rearGeo, rockDarkMat);
    rearMound.position.set(0, 0, -0.18);
    rearMound.scale.set(1.22, 1.05, 0.84);
    rearMound.castShadow = true;
    rearMound.receiveShadow = true;
    grp.add(rearMound);

    const rearMid = new THREE.Mesh(archCrownGeo, rockMidMat);
    rearMid.position.set(0, 1.48, -0.22);
    rearMid.scale.set(1.38, 1.0, 0.88);
    rearMid.castShadow = true;
    grp.add(rearMid);

    // Left & right faceted rock piers flanking the cave mouth
    for (const sx of [-1, 1]) {
      const pier = new THREE.Mesh(pierGeo, rockDarkMat);
      pier.position.set(sx * 1.12, 0, 0.24);
      pier.rotation.y = sx * 0.45;
      pier.scale.set(1.0, 1.0, 0.95);
      pier.castShadow = true;
      pier.receiveShadow = true;
      grp.add(pier);

      const shoulder = new THREE.Mesh(peakGeo, rockMidMat);
      shoulder.position.set(sx * 1.02, 1.72, 0.12);
      shoulder.scale.set(0.95, 0.72, 0.88);
      shoulder.rotation.set(0.2 * sx, 0.5 * sx, 0.15);
      shoulder.castShadow = true;
      grp.add(shoulder);

      const sideBoulder = new THREE.Mesh(peakGeo, rockCapMat);
      sideBoulder.position.set(sx * 1.48, 0.55, 0.34);
      sideBoulder.scale.set(0.62, 0.52, 0.62);
      sideBoulder.castShadow = true;
      grp.add(sideBoulder);
    }

    // Layered faceted arch strata & summit peak
    const archUpper = new THREE.Mesh(archCrownGeo, rockMidMat);
    archUpper.position.set(0, 1.66, 0.22);
    archUpper.scale.set(1.18, 0.76, 0.74);
    archUpper.castShadow = true;
    grp.add(archUpper);

    const summitCap = new THREE.Mesh(peakGeo, rockCapMat);
    summitCap.position.set(0.05, 2.38, -0.05);
    summitCap.scale.set(1.22, 0.68, 0.92);
    summitCap.rotation.y = 0.4;
    summitCap.castShadow = true;
    grp.add(summitCap);

    // Biome-specific crystal shards, moonstone clusters, or carved sandstone wings + braziers
    if (biome.style === 'crystal') {
      const crystalMat = this._stdMat(biome.crystal, {
        emissive: biome.crystalEmissive,
        emissiveIntensity: biome.crystalGlow,
        flatShading: true,
        roughness: 0.25,
      });
      const shardGeo = this._cachedGeo('cave:crystalShard', () => {
        const g = new THREE.CylinderGeometry(0.02, 0.15, 0.85, 5);
        g.translate(0, 0.425, 0);
        return g;
      });
      for (const sx of [-1, 1]) {
        const mainShard = new THREE.Mesh(shardGeo, crystalMat);
        mainShard.position.set(sx * 1.24, 0.85, 0.56);
        mainShard.rotation.set(0.18, sx * 0.4, -sx * 0.34);
        mainShard.scale.set(1.05, 1.05, 1.05);
        grp.add(mainShard);

        const subShard = new THREE.Mesh(shardGeo, crystalMat);
        subShard.position.set(sx * 1.44, 0.42, 0.68);
        subShard.rotation.set(0.24, sx * 0.2, -sx * 0.52);
        subShard.scale.set(0.72, 0.72, 0.72);
        grp.add(subShard);
      }
      const crownShard = new THREE.Mesh(shardGeo, crystalMat);
      crownShard.position.set(-0.22, 2.25, 0.24);
      crownShard.rotation.set(0.16, 0.2, 0.24);
      crownShard.scale.set(0.92, 0.88, 0.92);
      grp.add(crownShard);
    } else if (biome.style === 'moonstone') {
      const moonMat = this._stdMat(biome.cluster, { flatShading: true, roughness: 0.76 });
      for (const sx of [-1, 1]) {
        const moonNode = new THREE.Mesh(peakGeo, moonMat);
        moonNode.position.set(sx * 1.28, 1.18, 0.46);
        moonNode.scale.set(0.42, 0.38, 0.42);
        moonNode.rotation.set(0.3, sx * 0.6, 0.2);
        moonNode.castShadow = true;
        grp.add(moonNode);
      }
    } else if (biome.style === 'victory') {
      // Carved sandstone bastion wings covering claimed Route 23 gatehouse tiles + twin lit braziers
      if (foot && foot.w > 2.8) {
        const wallW = foot.w;
        const wallOffX = foot.cx - px;
        const bastion = new THREE.Mesh(this._boxGeo(wallW, 2.15, 1.56), rockDarkMat);
        bastion.position.set(wallOffX, 1.075, -0.14);
        bastion.castShadow = true;
        bastion.receiveShadow = true;
        grp.add(bastion);

        const coping = new THREE.Mesh(this._boxGeo(wallW + 0.16, 0.22, 1.72), rockCapMat);
        coping.position.set(wallOffX, 2.22, -0.14);
        coping.castShadow = true;
        grp.add(coping);

        const band = new THREE.Mesh(this._boxGeo(wallW + 0.1, 0.16, 1.66), rockMidMat);
        band.position.set(wallOffX, 1.25, -0.14);
        grp.add(band);
      }
      const brazierPedGeo = this._cachedGeo('cave:brazierPed', () => new THREE.CylinderGeometry(0.16, 0.22, 0.68, 6));
      const brazierBowlGeo = this._cachedGeo('cave:brazierBowl', () => new THREE.CylinderGeometry(0.24, 0.14, 0.2, 6));
      const flameGeo = this._cachedGeo('cave:brazierFlame', () => new THREE.OctahedronGeometry(0.16, 0));
      for (const sx of [-1, 1]) {
        const bx = sx * 1.16;
        const bz = 0.98;
        const ped = new THREE.Mesh(brazierPedGeo, rockMidMat);
        ped.position.set(bx, 0.34, bz);
        ped.castShadow = true;
        grp.add(ped);
        const bowl = new THREE.Mesh(brazierBowlGeo, ironMat);
        bowl.position.set(bx, 0.74, bz);
        grp.add(bowl);
        const flame = new THREE.Mesh(flameGeo, torchMat);
        flame.position.set(bx, 0.92, bz);
        flame.scale.set(0.85, 1.35, 0.85);
        grp.add(flame);
      }
    }

    // Tightly framed, deep dark recessed tunnel mouth (flush behind doormat at doorZ - 0.48)
    const caveBack = new THREE.Mesh(this._boxGeo(1.42, 1.56, 0.48), voidMat);
    caveBack.position.set(0, 0.78, 0.44);
    grp.add(caveBack);

    const caveCeiling = new THREE.Mesh(this._boxGeo(1.48, 0.12, 0.56), voidMat);
    caveCeiling.position.set(0, 1.52, 0.68);
    grp.add(caveCeiling);

    for (const sx of [-1, 1]) {
      const innerCheek = new THREE.Mesh(this._boxGeo(0.14, 1.56, 0.56), voidMat);
      innerCheek.position.set(sx * 0.72, 0.78, 0.68);
      grp.add(innerCheek);
    }

    const floorSill = new THREE.Mesh(this._boxGeo(1.72, 0.1, 0.58), rockDarkMat);
    floorSill.position.set(0, 0.05, 0.71);
    floorSill.receiveShadow = true;
    grp.add(floorSill);

    // Timber / carved stone lintel beam, posts & hanging glowing lanterns
    const lintel = new THREE.Mesh(this._boxGeo(1.88, 0.24, 0.34), timberMat);
    lintel.position.set(0, 1.6, 0.88);
    lintel.castShadow = true;
    grp.add(lintel);

    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(this._boxGeo(0.18, 1.58, 0.18), timberMat);
      post.position.set(sx * 0.79, 0.79, 0.92);
      post.castShadow = true;
      grp.add(post);

      if (biome.style !== 'victory') {
        const bracket = new THREE.Mesh(this._boxGeo(0.12, 0.08, 0.24), timberMat);
        bracket.position.set(sx * 0.86, 1.38, 1.02);
        grp.add(bracket);

        const cap = new THREE.Mesh(this._boxGeo(0.24, 0.07, 0.24), ironMat);
        cap.position.set(sx * 0.86, 1.24, 1.08);
        grp.add(cap);

        const lantern = new THREE.Mesh(this._boxGeo(0.18, 0.22, 0.18), torchMat);
        lantern.position.set(sx * 0.86, 1.11, 1.08);
        grp.add(lantern);

        const baseCap = new THREE.Mesh(this._boxGeo(0.22, 0.05, 0.22), ironMat);
        baseCap.position.set(sx * 0.86, 0.99, 1.08);
        grp.add(baseCap);
      }
    }

    const cullR = foot ? Math.max(8, foot.w * 0.65) : 8;
    this._registerStaticGroup(grp, px, pz, cullR);
  },

  _buildUndergroundPortal(lm, foot = null) {
    const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
    const px = door ? door.x : foot ? foot.cx : lm.x;
    const depth = foot ? Math.min(foot.d, 2.7) : 2.5;
    const width = foot
      ? Math.max(2.6, Math.min(3.8, foot.w - 2 * Math.abs(foot.doorOffsetX ?? 0)))
      : 3.4;
    const doorZ = door ? door.z : lm.z + 2.2;
    const pz = foot ? foot.cz + (foot.d - depth) * 0.5 : doorZ - 0.30 - depth * 0.5;

    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(px, pz) - 0.04;
    grp.position.set(px, baseY, pz);

    const plinthDarkMat = this._stdMat(0x64748b, { flatShading: true, roughness: 0.92 });
    const plinthMidMat = this._stdMat(0x788496, { flatShading: true, roughness: 0.88 });
    const stuccoMat = this._stdMat(0xf3efe4, { flatShading: true, roughness: 0.84 });
    const brickMat = this._stdMat(0x9a3412, { flatShading: true, roughness: 0.88 });
    const trimMat = this._stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
    const roofMat = this._stdMat(0x334155, { flatShading: true, roughness: 0.72 });
    const stepMat = this._stdMat(0x94a3b8, { flatShading: true, roughness: 0.85 });
    const darkMat = this._stdMat(0x090d16, { roughness: 0.95 });
    const signGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    // 1. Stepped stone plinth (matching townArchitecture.js)
    const plinthLow = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), plinthDarkMat);
    plinthLow.position.y = 0.055;
    plinthLow.receiveShadow = true;
    grp.add(plinthLow);

    const plinthHi = new THREE.Mesh(this._boxGeo(width + 0.12, 0.13, depth + 0.12), plinthMidMat);
    plinthHi.position.y = 0.175;
    plinthHi.receiveShadow = true;
    grp.add(plinthHi);

    const plinthH = 0.24;
    const wallH = 1.92;
    const frontZ = depth * 0.5;

    // 2. Warm brick lower wainscot + stucco upper walls + corner pilasters
    const wainscot = new THREE.Mesh(this._boxGeo(width + 0.04, 0.54, depth + 0.04), brickMat);
    wainscot.position.y = plinthH + 0.27;
    wainscot.castShadow = true;
    wainscot.receiveShadow = true;
    grp.add(wainscot);

    const walls = new THREE.Mesh(this._boxGeo(width, wallH - 0.5, depth), stuccoMat);
    walls.position.y = plinthH + 0.5 + (wallH - 0.5) * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pil = new THREE.Mesh(this._boxGeo(0.2, wallH, 0.2), trimMat);
        pil.position.set(sx * (width * 0.5 - 0.02), plinthH + wallH * 0.5, sz * (frontZ - 0.02));
        grp.add(pil);
      }
    }

    // Eave fascia trim
    const fascia = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), trimMat);
    fascia.position.y = plinthH + wallH - 0.04;
    grp.add(fascia);

    // 3. Dark slate hipped roof + ridge trim (matching townArchitecture.js)
    const hippedGeo = this._cachedGeo('ug:hippedRoof', () => {
      const bx = 0.5, bz = 0.5, rx = 0.28, rz = 0.04;
      const b0 = [-bx, 0, bz], b1 = [bx, 0, bz], b2 = [bx, 0, -bz], b3 = [-bx, 0, -bz];
      const t0 = [-rx, 1, rz], t1 = [rx, 1, rz], t2 = [rx, 1, -rz], t3 = [-rx, 1, -rz];
      const pos = [];
      const pushTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const pushQuad = (a, b, c, d) => { pushTri(a, b, c); pushTri(a, c, d); };
      pushQuad(b0, b1, t1, t0);
      pushQuad(b1, b2, t2, t1);
      pushQuad(b2, b3, t3, t2);
      pushQuad(b3, b0, t0, t3);
      pushQuad(t0, t1, t2, t3);
      pushQuad(b0, b3, b2, b1);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    });
    const roofH = Math.min(1.05, depth * 0.34);
    const roof = new THREE.Mesh(hippedGeo, roofMat);
    roof.position.y = plinthH + wallH + 0.01;
    roof.scale.set(width + 0.34, roofH, depth + 0.34);
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    const ridge = new THREE.Mesh(this._boxGeo((width + 0.34) * 0.58, 0.08, 0.18), trimMat);
    ridge.position.y = plinthH + wallH + roofH;
    grp.add(ridge);

    // 4. Glowing gold header sign inside framed signbox
    const signFrame = new THREE.Mesh(this._boxGeo(1.74, 0.34, 0.1), trimMat);
    signFrame.position.set(0, plinthH + wallH - 0.28, frontZ + 0.04);
    grp.add(signFrame);

    const headerSign = new THREE.Mesh(this._boxGeo(1.56, 0.22, 0.11), signGlow);
    headerSign.position.set(0, plinthH + wallH - 0.28, frontZ + 0.048);
    grp.add(headerSign);

    // 5. Recessed dark descending stairwell with concrete treads & portal jambs
    const portalW = 1.24;
    const portalH = 1.44;
    const lintel = new THREE.Mesh(this._boxGeo(portalW + 0.28, 0.14, 0.18), trimMat);
    lintel.position.set(0, plinthH + portalH + 0.05, frontZ + 0.04);
    grp.add(lintel);

    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.14, portalH + 0.06, 0.18), trimMat);
      jamb.position.set(sx * (portalW * 0.5 + 0.07), plinthH + portalH * 0.5, frontZ + 0.04);
      grp.add(jamb);
    }

    const recess = new THREE.Mesh(this._boxGeo(portalW, portalH, 0.24), darkMat);
    recess.position.set(0, plinthH + portalH * 0.5 - 0.04, frontZ - 0.05);
    grp.add(recess);

    // 4 concrete stair treads descending cleanly inward without overhanging door.z
    for (let si = 0; si < 4; si++) {
      const st = new THREE.Mesh(this._boxGeo(portalW - 0.06, 0.09, 0.22), stepMat);
      st.position.set(0, plinthH - 0.04 - si * 0.065, frontZ + 0.12 - si * 0.14);
      st.receiveShadow = true;
      grp.add(st);
    }

    this._registerStaticGroup(grp, px, pz, Math.hypot(width, depth) * 0.5 + 4);
  },

  _buildSSAnneShip(x, z) {
    // Vermilion Pier Boarding Arch at the dock entrance (door.x, door.z = z - 3.2)
    const doorZ = z - 3.2;
    const archGrp = new THREE.Group();
    archGrp.position.set(x, 0.42, doorZ);
    const navyTrim = this._stdMat(0x1e3a8a, { flatShading: true });
    const whiteBeam = this._stdMat(0xf8fafc, { flatShading: true });
    const brassCap = this._stdMat(0xfacc15, { roughness: 0.3, metalness: 0.65 });
    const dockLantern = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(this._boxGeo(0.26, 2.2, 0.26), whiteBeam);
      post.position.set(sx * 1.38, 1.1, 0);
      post.castShadow = true;
      archGrp.add(post);
      const collar = new THREE.Mesh(this._boxGeo(0.32, 0.24, 0.32), navyTrim);
      collar.position.set(sx * 1.38, 0.12, 0);
      archGrp.add(collar);
      const cap = new THREE.Mesh(this._boxGeo(0.32, 0.12, 0.32), brassCap);
      cap.position.set(sx * 1.38, 2.22, 0);
      archGrp.add(cap);
      const lnt = new THREE.Mesh(this._boxGeo(0.18, 0.24, 0.18), dockLantern);
      lnt.position.set(sx * 1.38, 1.84, -0.22);
      archGrp.add(lnt);
    }
    const lintel = new THREE.Mesh(this._boxGeo(3.16, 0.36, 0.32), navyTrim);
    lintel.position.set(0, 2.38, 0);
    lintel.castShadow = true;
    archGrp.add(lintel);
    const signBoard = new THREE.Mesh(this._boxGeo(2.04, 0.24, 0.36), brassCap);
    signBoard.position.set(0, 2.38, 0);
    archGrp.add(signBoard);
    if (typeof document !== 'undefined') {
      const archSignMat = getJoeBuildingSignMaterial('ss_anne_arch');
      const archSignGeo = new THREE.PlaneGeometry(1.94, 0.34);
      for (const side of [1, -1]) {
        const face = new THREE.Mesh(archSignGeo, archSignMat);
        face.position.set(0, 2.4, side * 0.19);
        if (side < 0) face.rotation.y = Math.PI;
        archGrp.add(face);
      }
    }
    this._registerStaticGroup(archGrp, x, doorZ, 6);

    // Animated fluttering "J" pennants flanking the Vermilion Pier boarding arch
    for (const [idx, sx] of [[-1, -1], [1, 1]]) {
      const pen = createJoePennant({
        x: x + sx * 1.38,
        y: 2.6,
        z: doorZ,
        color: 0x1e3a8a,
        accentColor: 0xfacc15,
        height: 1.5,
        phase: idx * 0.9,
        boxGeo: this._boxGeo.bind(this),
        cachedGeo: this._cachedGeo.bind(this),
        stdMat: this._stdMat.bind(this),
      });
      if (pen) {
        this.group.add(pen.grp);
        this._animatedPennants.push(pen);
      }
    }

    // Stylized 3D S.S. Joe-Anne Cruise Ship moored cleanly south of the Vermilion Dock pier end
    const shipZ = z + 5.1;
    const shipGrp = new THREE.Group();
    shipGrp.position.set(x, SEA_Y + 0.15, shipZ);

    const hullNavy = this._stdMat(0x1e3a8a, { flatShading: true });
    const hullRed = this._stdMat(0xb91c1c, { flatShading: true });
    const cabinWhite = this._stdMat(0xf8fafc, { flatShading: true });
    const deckWood = this._stdMat(0xd97706, { flatShading: true });
    const stackYellow = this._stdMat(0xfacc15);
    const darkTrim = this._stdMat(0x0f172a);
    const portholeGlow = this._stdMat(0xfef08a, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    });

    const lowerHull = new THREE.Mesh(this._boxGeo(12.2, 0.85, 3.8), hullRed);
    lowerHull.position.y = 0.25;
    lowerHull.castShadow = true;
    shipGrp.add(lowerHull);

    const upperHull = new THREE.Mesh(this._boxGeo(12.6, 1.25, 4.1), hullNavy);
    upperHull.position.y = 1.28;
    upperHull.castShadow = true;
    upperHull.receiveShadow = true;
    shipGrp.add(upperHull);

    for (const sx of [-1, 1]) {
      const prow = new THREE.Mesh(this._boxGeo(1.7, 1.85, 2.7), hullNavy);
      prow.position.set(sx * 6.8, 1.05, 0);
      prow.castShadow = true;
      shipGrp.add(prow);
    }

    const promDeck = new THREE.Mesh(this._boxGeo(12.2, 0.14, 4.0), deckWood);
    promDeck.position.y = 1.96;
    promDeck.receiveShadow = true;
    shipGrp.add(promDeck);

    const cabin1 = new THREE.Mesh(this._boxGeo(8.8, 1.35, 3.1), cabinWhite);
    cabin1.position.y = 2.68;
    cabin1.castShadow = true;
    shipGrp.add(cabin1);

    const cabin2 = new THREE.Mesh(this._boxGeo(5.8, 1.05, 2.4), cabinWhite);
    cabin2.position.y = 3.88;
    cabin2.castShadow = true;
    shipGrp.add(cabin2);

    const bridge = new THREE.Mesh(this._boxGeo(2.4, 0.85, 2.7), hullNavy);
    bridge.position.set(-1.6, 4.75, 0);
    bridge.castShadow = true;
    shipGrp.add(bridge);

    const stackGeo = this._cachedGeo('ssanne:stack', () => new THREE.CylinderGeometry(0.42, 0.48, 1.65, 10));
    const bandGeo = this._cachedGeo('ssanne:stackBand', () => new THREE.CylinderGeometry(0.45, 0.46, 0.36, 10));
    for (const fx of [0.8, 2.4]) {
      const stack = new THREE.Mesh(stackGeo, hullRed);
      stack.position.set(fx, 5.1, 0);
      stack.castShadow = true;
      shipGrp.add(stack);

      const band = new THREE.Mesh(bandGeo, stackYellow);
      band.position.set(fx, 5.3, 0);
      shipGrp.add(band);

      const rim = new THREE.Mesh(bandGeo, darkTrim);
      rim.position.set(fx, 5.76, 0);
      shipGrp.add(rim);
    }

    for (const sz of [-2.06, 2.06]) {
      for (let pi = -4; pi <= 4; pi++) {
        const port = new THREE.Mesh(this._boxGeo(0.36, 0.32, 0.08), portholeGlow);
        port.position.set(pi * 1.15, 1.38, sz);
        shipGrp.add(port);
      }
    }

    // Bold golden "S.S. JOE-ANNE" lettering along both hull sides
    if (typeof document !== 'undefined') {
      const hullNameMat = getJoeBuildingSignMaterial('ss_anne');
      const hullNameGeo = new THREE.PlaneGeometry(5.6, 0.78);
      for (const side of [1, -1]) {
        const label = new THREE.Mesh(hullNameGeo, hullNameMat);
        label.position.set(0, 0.86, side * 2.09);
        if (side < 0) label.rotation.y = Math.PI;
        shipGrp.add(label);
      }
    }

    // Angled wooden gangplank connecting promenade deck cleanly down onto pier end (tz=215)
    const gangplank = new THREE.Mesh(this._boxGeo(1.4, 0.12, 2.45), deckWood);
    gangplank.position.set(0, 1.36, -2.55);
    gangplank.rotation.x = 0.44;
    shipGrp.add(gangplank);

    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(this._boxGeo(0.08, 0.34, 2.45), cabinWhite);
      rail.position.set(sx * 0.68, 1.54, -2.55);
      rail.rotation.x = 0.44;
      shipGrp.add(rail);
    }

    this.ssAnneGroup = shipGrp;
    this.ssAnneObstacle = {
      x,
      z: shipZ,
      hw: 6.2,
      hd: 2.0,
      isActive: () => !this.storyFlags.has('ss_anne_departed'),
    };
    shipGrp.visible = !this.storyFlags.has('ss_anne_departed');
    this._registerStaticGroup(shipGrp, x, shipZ, 12, {
      freezeRoot: false,
      isVisible: () => !this.storyFlags.has('ss_anne_departed'),
    });
    this.obstacles.push(this.ssAnneObstacle);
  },
};
