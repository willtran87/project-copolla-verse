/**
 * Overworld: The stylized building generator (_buildStylizedBuilding).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { getJoeBuildingSignMaterial } from '../townArchitecture.js';
import { createJoePennant } from '../envStructures.js';
import { getEffectiveGroundHeight } from './shared.js';

export const stylizedBuildingMethods = {
  _buildStylizedBuilding({
    x,
    z,
    width = 4.0,
    depth = 3.5,
    wallHeight = 2.3,
    roofHeight = 1.5,
    wallColor = 0xf8fafc,
    roofColor = 0xdc2626,
    trimColor = 0x1e293b,
    accentColor = null,
    doorColor = 0x7c2d12,
    hasNeonBand = false,
    hasDoor = true,
    style = 'house',
    obstacleRadius = 2.15,
    boxCollider = null,
    skipObstacle = false,
    doorOffsetX = 0,
    doorFacing = 'south',
    extraDoorOffsetsX = [],
    backDoorOffsetX = null,
    frontStairsDepth = 0,
    frontStairsEndY = null,
    signKind = null,
  }) {
    const grp = new THREE.Group();
    const baseY = getEffectiveGroundHeight(x, z) - 0.04;
    grp.position.set(x, baseY, z);

    const isNorthFront = doorFacing === 'north';
    const frontFaceSign = isNorthFront ? -1 : 1;
    const frontFaceRotY = isNorthFront ? Math.PI : 0;
    const rearFaceSign = -frontFaceSign;
    const rearFaceRotY = isNorthFront ? 0 : Math.PI;
    const frontDoorXs = hasDoor
      ? [doorOffsetX, ...(Array.isArray(extraDoorOffsetsX) ? extraDoorOffsetsX : [])]
      : [];
    const rearDoorXs = hasDoor && typeof backDoorOffsetX === 'number' ? [backDoorOffsetX] : [];
    const backFaceName = isNorthFront ? 'south' : 'north';

    const plinthHeight = style === 'league' ? 0.34 : 0.26;
    const footMat = this._stdMat(style === 'mansion' ? 0x334155 : 0x64748b, { roughness: 0.94, flatShading: true });
    const plinthColor = style === 'league' ? 0xe2e8f0 : style === 'mansion' ? 0x475569 : 0x94a3b8;
    const plinthMat = this._stdMat(plinthColor, { roughness: 0.88, flatShading: true });
    const wallMat = this._stdMat(wallColor, { roughness: 0.84, flatShading: true });
    const roofMat = this._stdMat(roofColor, { roughness: 0.7, flatShading: true });
    const trimMat = this._stdMat(trimColor, { roughness: 0.72, flatShading: true });
    const accentMat = this._stdMat(accentColor ?? roofColor, { roughness: 0.65, flatShading: true });
    const doorMat = this._stdMat(doorColor, { roughness: 0.65 });
    const brassMat = this._stdMat(0xfbbf24, { roughness: 0.28, metalness: 0.72 });
    const sillMat = this._stdMat(style === 'league' ? 0xf8fafc : 0xcbd5e1, { roughness: 0.85, flatShading: true });
    const glassMat = this._stdMat(
      style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
      {
        color: style === 'tower' ? 0xfde68a : style === 'arcade' ? 0xfef08a : 0x7dd3fc,
        emissive: style === 'tower' ? 0xd97706 : style === 'arcade' ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: style === 'tower' || style === 'arcade' ? 0.55 : 0.26,
        roughness: 0.22,
        metalness: style === 'hq' || style === 'dept' ? 0.35 : 0.05,
      }
    );

    // 1. Stepped stone foundation plinth & front threshold steps (kept short of door.z)
    const footing = new THREE.Mesh(this._boxGeo(width + 0.24, 0.11, depth + 0.24), footMat);
    footing.position.y = 0.055;
    footing.receiveShadow = true;
    grp.add(footing);

    const plinthBody = new THREE.Mesh(
      this._boxGeo(width + 0.16, plinthHeight - 0.11, depth + 0.16),
      plinthMat
    );
    plinthBody.position.y = 0.11 + (plinthHeight - 0.11) * 0.5;
    plinthBody.receiveShadow = true;
    grp.add(plinthBody);

    const baseMolding = new THREE.Mesh(this._boxGeo(width + 0.2, 0.05, depth + 0.2), footMat);
    baseMolding.position.y = plinthHeight;
    grp.add(baseMolding);

    const stepW = style === 'league' ? Math.min(width * 0.72, 3.2) : 1.4;
    if (hasDoor && frontStairsDepth <= 0.15) {
      for (const dx of frontDoorXs) {
        this._addThresholdSteps(grp, {
          offsetX: dx,
          face: doorFacing,
          depth,
          plinthHeight,
          stepW,
          footMat,
          plinthMat,
        });
      }
    }
    for (const bx of rearDoorXs) {
      this._addThresholdSteps(grp, {
        offsetX: bx,
        face: backFaceName,
        depth,
        plinthHeight,
        stepW: 1.36,
        footMat,
        plinthMat,
      });
    }

    const frontZ = depth * 0.5;
    if (frontStairsDepth > 0.15) {
      const steps = 5;
      const runStep = frontStairsDepth / steps;
      const startY = plinthHeight;
      const endY =
        typeof frontStairsEndY === 'number'
          ? Math.max(0.02, frontStairsEndY - baseY - 0.01)
          : 0.04;
      for (let si = 0; si < steps; si++) {
        const frac = (si + 1) / steps;
        const treadTop = startY + (endY - startY) * frac;
        const treadH = Math.max(0.08, treadTop + 0.06);
        const tread = new THREE.Mesh(
          this._boxGeo(1.68, treadH, runStep + 0.06),
          si % 2 === 0 ? plinthMat : footMat
        );
        tread.position.set(
          doorOffsetX,
          treadH * 0.5 - 0.04,
          frontFaceSign * (frontZ + (si + 0.5) * runStep)
        );
        tread.receiveShadow = true;
        tread.castShadow = true;
        grp.add(tread);
      }
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(
          this._boxGeo(0.18, 0.34, frontStairsDepth),
          trimMat
        );
        cheek.position.set(
          doorOffsetX + side * 0.92,
          0.17,
          frontFaceSign * (frontZ + frontStairsDepth * 0.5)
        );
        cheek.castShadow = true;
        cheek.receiveShadow = true;
        grp.add(cheek);
      }
    }

    // 2. Pagoda Tower has a dedicated 3-tier narrowing silhouette
    if (style === 'tower') {
      const tiers = [
        { scale: 1.0, h: wallHeight * 0.39, y0: plinthHeight },
        { scale: 0.78, h: wallHeight * 0.33, y0: plinthHeight + wallHeight * 0.39 + 0.24 },
        { scale: 0.56, h: wallHeight * 0.28, y0: plinthHeight + wallHeight * 0.72 + 0.46 },
      ];
      const darkVioletMat = this._stdMat(0x3b0764, { roughness: 0.76, flatShading: true });
      const lanternGlow = this._stdMat(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });

      tiers.forEach((t, ti) => {
        const tw = width * t.scale;
        const td = depth * t.scale;
        const body = new THREE.Mesh(this._boxGeo(tw, t.h, td), wallMat);
        body.position.y = t.y0 + t.h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        grp.add(body);

        // Dark-violet corner pillars on all 4 corners of each tier
        const pilGeo = this._boxGeo(0.2, t.h + 0.04, 0.2);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const pil = new THREE.Mesh(pilGeo, darkVioletMat);
            pil.position.set(sx * (tw * 0.5 - 0.02), t.y0 + t.h * 0.5, sz * (td * 0.5 - 0.02));
            grp.add(pil);
          }
        }

        // Upturned pagoda eave tier
        const eaveY = t.y0 + t.h;
        const eaveLower = new THREE.Mesh(this._boxGeo(tw + 0.72, 0.1, td + 0.72), darkVioletMat);
        eaveLower.position.y = eaveY + 0.03;
        eaveLower.castShadow = true;
        grp.add(eaveLower);

        const skirtH = ti === 2 ? roofHeight * 0.68 : 0.36;
        const skirtGeo = this._cachedGeo(`tower:skirt:${ti}`, () => {
          const g = new THREE.ConeGeometry((Math.max(tw, td) + 0.78) * 0.68, skirtH, 4);
          g.rotateY(Math.PI * 0.25);
          return g;
        });
        const skirt = new THREE.Mesh(skirtGeo, roofMat);
        skirt.position.y = eaveY + 0.08 + skirtH * 0.5;
        skirt.castShadow = true;
        grp.add(skirt);

        // Upturned corner eave tips
        const tipGeo = this._boxGeo(0.26, 0.08, 0.26);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const tip = new THREE.Mesh(tipGeo, darkVioletMat);
            tip.position.set(sx * (tw * 0.5 + 0.38), eaveY + 0.1, sz * (td * 0.5 + 0.38));
            tip.rotation.z = -sx * 0.32;
            tip.rotation.x = sz * 0.32;
            grp.add(tip);
          }
        }

        // Spirit-lantern windows on front & sides
        if (ti > 0) {
          this._addDetailedWindow(grp, {
            x: 0,
            y: t.y0 + t.h * 0.52,
            z: frontFaceSign * (td * 0.5 + 0.01),
            rotY: frontFaceRotY,
            w: 0.68 * t.scale + 0.18,
            h: 0.66,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        } else {
          const tier1WinXs = this._computeFacadeWindowPositions(tw, frontDoorXs, 0.64, 0.48, 1.0);
          for (const wx of tier1WinXs) {
            this._addDetailedWindow(grp, {
              x: wx,
              y: t.y0 + t.h * 0.56,
              z: frontFaceSign * (td * 0.5 + 0.01),
              rotY: frontFaceRotY,
              w: 0.64,
              h: 0.66,
              frameMat: darkVioletMat,
              glassMat,
              sillMat: darkVioletMat,
            });
          }
          for (const sx of [-1, 1]) {
            // Hanging corner spirit lanterns under tier 1 eaves
            const lnt = new THREE.Mesh(this._boxGeo(0.16, 0.22, 0.16), lanternGlow);
            lnt.position.set(sx * (tw * 0.5 + 0.24), eaveY - 0.14, frontFaceSign * (td * 0.5 + 0.24));
            grp.add(lnt);
          }
        }
        for (const sx of [-1, 1]) {
          this._addDetailedWindow(grp, {
            x: sx * (tw * 0.5 + 0.01),
            y: t.y0 + t.h * 0.52,
            z: 0,
            rotY: sx * Math.PI * 0.5,
            w: 0.68 * t.scale + 0.16,
            h: 0.64,
            frameMat: darkVioletMat,
            glassMat,
            sillMat: darkVioletMat,
          });
        }
      });

      // Golden spire finial crowning the top tier
      const topTier = tiers[2];
      const topRoofPeakY = topTier.y0 + topTier.h + 0.08 + roofHeight * 0.68;
      const spireBase = new THREE.Mesh(this._boxGeo(0.42, 0.16, 0.42), brassMat);
      spireBase.position.y = topRoofPeakY + 0.04;
      grp.add(spireBase);

      const spireGeo = this._cachedGeo('tower:spire', () => new THREE.CylinderGeometry(0.035, 0.11, 1.05, 8));
      const spire = new THREE.Mesh(spireGeo, brassMat);
      spire.position.y = topRoofPeakY + 0.56;
      grp.add(spire);

      const orbGeo = this._cachedGeo('tower:orb', () => new THREE.SphereGeometry(0.13, 10, 8));
      const orb = new THREE.Mesh(orbGeo, brassMat);
      orb.position.y = topRoofPeakY + 1.1;
      grp.add(orb);

      for (const dx of frontDoorXs) {
        this._addBuildingDoorway(grp, {
          depth,
          plinthHeight,
          trimMat: darkVioletMat,
          doorMat,
          stoneMat: plinthMat,
          glassMat,
          brassMat,
          style,
          offsetX: dx,
          face: doorFacing,
        });
      }

      this._registerStaticGroup(grp, x, z, Math.hypot(width, depth) * 0.5 + 4);
      if (!skipObstacle) {
        if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
          this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
        } else {
          this.obstacles.push({ x, z, radius: obstacleRadius });
        }
      }
      return;
    }

    // 3. Standard & Monument Main Walls + Corner Pilasters / Quoins + Mid-Wall Trim
    const walls = new THREE.Mesh(this._boxGeo(width, wallHeight, depth), wallMat);
    walls.position.y = plinthHeight + wallHeight * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    grp.add(walls);

    const pilasterMat =
      style === 'mansion'
        ? footMat
        : style === 'hq' || style === 'dept'
        ? trimMat
        : style === 'league'
        ? sillMat
        : trimMat;
    if (style === 'mansion') {
      const quoinGeo = this._boxGeo(0.24, 0.22, 0.24);
      const qCount = Math.max(4, Math.floor(wallHeight / 0.44));
      for (let qi = 0; qi < qCount; qi++) {
        const qy = plinthHeight + 0.16 + qi * (wallHeight / qCount);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const quoin = new THREE.Mesh(quoinGeo, qi % 2 === 0 ? footMat : plinthMat);
            quoin.position.set(sx * (width * 0.5 - 0.02), qy, sz * (depth * 0.5 - 0.02));
            grp.add(quoin);
          }
        }
      }
    } else {
      const pilGeo = this._boxGeo(0.2, wallHeight, 0.2);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pil = new THREE.Mesh(pilGeo, pilasterMat);
          pil.position.set(sx * (width * 0.5 - 0.02), plinthHeight + wallHeight * 0.5, sz * (depth * 0.5 - 0.02));
          grp.add(pil);
        }
      }
    }

    if (wallHeight >= 2.8) {
      const midBand = new THREE.Mesh(this._boxGeo(width + 0.12, 0.09, depth + 0.12), pilasterMat);
      midBand.position.y = plinthHeight + wallHeight * 0.52;
      grp.add(midBand);
    }

    // 4. Recessed Doorway(s) aligned to doorOffsetX / extraDoorOffsetsX / backDoorOffsetX
    for (const dx of frontDoorXs) {
      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
        offsetX: dx,
        face: doorFacing,
      });
    }
    for (const bx of rearDoorXs) {
      this._addBuildingDoorway(grp, {
        depth,
        plinthHeight,
        trimMat,
        doorMat,
        stoneMat: plinthMat,
        glassMat,
        brassMat,
        style,
        offsetX: bx,
        face: backFaceName,
      });
    }

    // 5. Dynamic Mullioned Windows on Front, Rear (if back door exists), & Side Walls
    const shutterMat =
      style === 'house'
        ? roofMat
        : style === 'forest_gate'
        ? trimMat
        : style === 'mansion'
        ? this._stdMat(0x292524, { roughness: 0.85, flatShading: true })
        : null;
    const awningMat = style === 'arcade' || style === 'dept' || style === 'dept_wing' ? roofMat : null;

    if (style === 'hq' || style === 'dept' || style === 'dept_wing') {
      // Horizontal curtain-wall glass bands on upper stories + vertical mullions
      const floorBands =
        style === 'dept_wing'
          ? [0.68]
          : style === 'dept'
          ? [0.46, 0.65, 0.84]
          : [0.42, 0.62, 0.8];
      for (const frac of floorBands) {
        const by = plinthHeight + wallHeight * frac;
        const band = new THREE.Mesh(this._boxGeo(width + 0.04, 0.62, depth + 0.04), glassMat);
        band.position.y = by;
        grp.add(band);
        const ledge = new THREE.Mesh(this._boxGeo(width + 0.14, 0.07, depth + 0.14), trimMat);
        ledge.position.y = by - 0.34;
        grp.add(ledge);
      }
      for (const mx of [-width * 0.25, 0, width * 0.25]) {
        const mullion = new THREE.Mesh(
          this._boxGeo(0.11, wallHeight * (style === 'dept_wing' ? 0.35 : 0.62), depth + 0.08),
          trimMat
        );
        mullion.position.set(mx, plinthHeight + wallHeight * (style === 'dept_wing' ? 0.68 : 0.64), 0);
        grp.add(mullion);
      }
      const groundWinW = style === 'dept' || style === 'dept_wing' ? 1.04 : 0.92;
      const groundWinH = style === 'dept' || style === 'dept_wing' ? 1.18 : 1.05;
      const groundWinXs = this._computeFacadeWindowPositions(
        width,
        frontDoorXs,
        groundWinW,
        0.34,
        1.08
      );
      for (const wx of groundWinXs) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + 1.05,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
          w: groundWinW,
          h: groundWinH,
          frameMat: trimMat,
          glassMat,
          sillMat: trimMat,
          awningMat,
        });
      }
      if (style === 'dept_wing') {
        for (const sx of [-1, 1]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + 1.05,
            z: 0,
            rotY: sx * Math.PI * 0.5,
            w: Math.min(1.2, depth * 0.38),
            h: 1.15,
            frameMat: trimMat,
            glassMat,
            sillMat: trimMat,
            awningMat,
          });
        }
      }
    } else if (style === 'gym') {
      // Type-colored lower dado belt & upper frieze accent bands wrapping all 4 walls
      const dadoBand = new THREE.Mesh(this._boxGeo(width + 0.12, 0.1, depth + 0.12), roofMat);
      dadoBand.position.y = plinthHeight + 0.72;
      grp.add(dadoBand);

      const accentBand = new THREE.Mesh(this._boxGeo(width + 0.14, 0.16, depth + 0.14), accentMat);
      accentBand.position.y = plinthHeight + wallHeight - 0.22;
      grp.add(accentBand);

      // Dynamic upper front windows avoiding colonnade/doorway + clerestory side windows
      const gymWinXs = this._computeFacadeWindowPositions(width, frontDoorXs, 0.72, 0.4, 1.18);
      for (const wx of gymWinXs) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: plinthHeight + wallHeight * 0.54,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
          w: 0.72,
          h: 0.64,
          frameMat: trimMat,
          glassMat,
          sillMat,
        });
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-depth * 0.22, depth * 0.22]) {
          this._addDetailedWindow(grp, {
            x: sx * (width * 0.5 + 0.01),
            y: plinthHeight + wallHeight * 0.62,
            z: sz,
            rotY: sx * Math.PI * 0.5,
            w: 0.92,
            h: 0.48,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }
    } else {
      const frontWinY =
        style === 'mansion'
          ? plinthHeight + wallHeight * 0.46
          : style === 'league'
          ? plinthHeight + wallHeight * 0.48
          : plinthHeight + wallHeight * 0.56;
      const winH = style === 'mansion' || style === 'league' ? 1.02 : style === 'arcade' ? 0.94 : 0.68;
      const winW = style === 'arcade' ? 0.82 : shutterMat ? 0.54 : 0.68;
      const cornerClr = shutterMat ? 0.42 : 0.34;
      const doorClr = shutterMat ? 0.92 : style === 'league' ? 1.85 : 0.92;
      const frontWinX =
        style === 'bike_shop'
          ? []
          : this._computeFacadeWindowPositions(width, frontDoorXs, winW, cornerClr, doorClr);

      for (const wx of frontWinX) {
        this._addDetailedWindow(grp, {
          x: wx,
          y: frontWinY,
          z: frontFaceSign * (frontZ + 0.01),
          rotY: frontFaceRotY,
          w: winW,
          h: winH,
          frameMat: trimMat,
          glassMat,
          sillMat,
          shutterMat,
          awningMat,
          hasFlowerBox: style === 'house',
          isArched: style === 'mansion',
        });
      }

      if (rearDoorXs.length > 0) {
        const rearWinX = this._computeFacadeWindowPositions(width, rearDoorXs, winW, cornerClr, doorClr);
        for (const wx of rearWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: frontWinY,
            z: rearFaceSign * (frontZ + 0.01),
            rotY: rearFaceRotY,
            w: winW,
            h: winH,
            frameMat: trimMat,
            glassMat,
            sillMat,
            shutterMat,
            awningMat,
            hasFlowerBox: style === 'house',
            isArched: style === 'mansion',
          });
        }
      }

      if (style === 'mansion' || style === 'league') {
        for (const wx of frontWinX) {
          this._addDetailedWindow(grp, {
            x: wx,
            y: plinthHeight + wallHeight * 0.78,
            z: frontFaceSign * (frontZ + 0.01),
            rotY: frontFaceRotY,
            w: 0.64,
            h: 0.54,
            frameMat: trimMat,
            glassMat,
            sillMat,
          });
        }
      }

      // Side windows on left & right walls (skip when depth is shallow 2-tile house)
      if (depth >= 2.2) {
        const sideZs = width >= 4.4 && depth >= 3.2 ? [-depth * 0.23, depth * 0.23] : [0];
        for (const sx of [-1, 1]) {
          for (const sz of sideZs) {
            this._addDetailedWindow(grp, {
              x: sx * (width * 0.5 + 0.01),
              y: frontWinY,
              z: sz,
              rotY: sx * Math.PI * 0.5,
              w: Math.min(0.74, depth * 0.36),
              h: winH * 0.9,
              frameMat: trimMat,
              glassMat,
              sillMat,
              shutterMat,
              awningMat,
              isArched: style === 'mansion',
            });
          }
        }
      }
    }

    // 6. Roof & Style-Specific Architectural Silhouettes
    const roofY = plinthHeight + wallHeight;

    if (style === 'house') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: true,
      });
    } else if (style === 'forest_gate') {
      // Wide hipped emerald-slate overhanging roof + heavy cedar timber eaves + ridge cupola (NO chimney!)
      const eaveFacia = new THREE.Mesh(this._boxGeo(width + 0.56, 0.14, depth + 0.56), trimMat);
      eaveFacia.position.y = roofY + 0.01;
      eaveFacia.castShadow = true;
      grp.add(eaveFacia);

      const hipRoof = new THREE.Mesh(this._getHippedRoofGeo(0.28, 0.05), roofMat);
      hipRoof.scale.set(width + 0.68, roofHeight, depth + 0.68);
      hipRoof.position.y = roofY + 0.06;
      hipRoof.castShadow = true;
      hipRoof.receiveShadow = true;
      grp.add(hipRoof);

      const ridgeBeam = new THREE.Mesh(this._boxGeo((width + 0.68) * 0.58, 0.12, 0.24), trimMat);
      ridgeBeam.position.y = roofY + 0.06 + roofHeight;
      grp.add(ridgeBeam);

      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(this._boxGeo(0.16, 0.18, 0.16), brassMat);
        finial.position.set(side * ((width + 0.68) * 0.28), roofY + 0.14 + roofHeight, 0);
        grp.add(finial);
      }

      // Clerestory timber lantern cupola
      const cupolaBase = new THREE.Mesh(this._boxGeo(1.05, 0.26, 0.85), trimMat);
      cupolaBase.position.y = roofY + roofHeight - 0.02;
      grp.add(cupolaBase);
      const cupolaGlow = new THREE.Mesh(this._boxGeo(0.76, 0.12, 0.88), glassMat);
      cupolaGlow.position.y = roofY + roofHeight;
      grp.add(cupolaGlow);
      const cupolaRoof = new THREE.Mesh(this._getHippedRoofGeo(0.2, 0.05), roofMat);
      cupolaRoof.scale.set(1.24, 0.34, 1.04);
      cupolaRoof.position.y = roofY + roofHeight + 0.11;
      grp.add(cupolaRoof);
    } else if (style === 'mansion') {
      this._addGableRoof(grp, {
        width,
        depth,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: false,
        hasCresting: true,
      });
      // Twin stone chimneys
      for (const sx of [-1, 1]) {
        const ch = new THREE.Mesh(this._boxGeo(0.42, roofHeight * 0.85, 0.42), footMat);
        ch.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56, -depth * 0.16);
        ch.castShadow = true;
        grp.add(ch);
        const cap = new THREE.Mesh(this._boxGeo(0.54, 0.11, 0.54), plinthMat);
        cap.position.set(sx * (width * 0.32), roofY + roofHeight * 0.56 + roofHeight * 0.43, -depth * 0.16);
        grp.add(cap);
      }
    } else if (style === 'gym') {
      // Twin front portico columns flanking doorway + layered entablature + bold framed "GYM" emblem signboard
      const gymEnt = new THREE.Group();
      gymEnt.position.set(doorOffsetX, 0, 0);
      gymEnt.rotation.y = frontFaceRotY;

      const colGeo = this._cachedGeo('gym:col', () => new THREE.CylinderGeometry(0.115, 0.145, 1.56, 8));
      for (const side of [-1, 1]) {
        const colBase = new THREE.Mesh(this._boxGeo(0.36, 0.14, 0.36), footMat);
        colBase.position.set(side * 0.8, plinthHeight + 0.07, frontZ + 0.22);
        gymEnt.add(colBase);

        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(side * 0.8, plinthHeight + 0.92, frontZ + 0.22);
        col.castShadow = true;
        gymEnt.add(col);

        const ring = new THREE.Mesh(this._boxGeo(0.28, 0.05, 0.28), brassMat);
        ring.position.set(side * 0.8, plinthHeight + 1.66, frontZ + 0.22);
        gymEnt.add(ring);

        const cap = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.36), trimMat);
        cap.position.set(side * 0.8, plinthHeight + 1.74, frontZ + 0.22);
        gymEnt.add(cap);
      }
      const entab = new THREE.Mesh(this._boxGeo(2.08, 0.16, 0.38), trimMat);
      entab.position.set(0, plinthHeight + 1.87, frontZ + 0.17);
      entab.castShadow = true;
      gymEnt.add(entab);

      const entabAccent = new THREE.Mesh(this._boxGeo(2.14, 0.08, 0.42), roofMat);
      entabAccent.position.set(0, plinthHeight + 1.98, frontZ + 0.17);
      gymEnt.add(entabAccent);

      const gymPedGeo = this._cachedGeo('gym:pediment', () => {
        const s = new THREE.Shape();
        s.moveTo(-1.04, 0);
        s.lineTo(0, 0.42);
        s.lineTo(1.04, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false });
        g.translate(0, 0, -0.17);
        return g;
      });
      const porticoPed = new THREE.Mesh(gymPedGeo, roofMat);
      porticoPed.position.set(0, plinthHeight + 2.02, frontZ + 0.17);
      porticoPed.castShadow = true;
      gymEnt.add(porticoPed);

      // Bold framed "GYM" crest emblem signboard mounted above the portico
      const signY = roofY + 0.18;
      const signFrame = new THREE.Mesh(this._boxGeo(1.88, 0.68, 0.14), trimMat);
      signFrame.position.set(0, signY, frontZ + 0.22);
      gymEnt.add(signFrame);

      const signTrim = new THREE.Mesh(this._boxGeo(1.94, 0.74, 0.08), brassMat);
      signTrim.position.set(0, signY, frontZ + 0.19);
      gymEnt.add(signTrim);

      const signFace = new THREE.Mesh(
        this._boxGeo(1.72, 0.56, 0.03),
        this._getGymSignMaterial(roofColor, accentColor ?? roofColor)
      );
      signFace.position.set(0, signY, frontZ + 0.285);
      gymEnt.add(signFace);
      grp.add(gymEnt);

      // Animated fluttering "J" pennants crowning the Gym parapet corners
      for (const side of [-1, 1]) {
        const pen = createJoePennant({
          x: x + side * (width * 0.44),
          y: baseY + roofY + 0.55,
          z: z + frontFaceSign * (frontZ * 0.72),
          color: roofColor,
          accentColor: 0xfacc15,
          height: 1.55,
          phase: (x + side) * 0.21,
          boxGeo: this._boxGeo.bind(this),
          cachedGeo: this._cachedGeo.bind(this),
          stdMat: this._stdMat.bind(this),
        });
        if (pen) {
          this.group.add(pen.grp);
          this._animatedPennants.push(pen);
        }
      }

      // Layered parapet roof + corner parapet piers + tapered clerestory + skylight dome
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.46, 0.14, depth + 0.46), trimMat);
      cornice.position.y = roofY + 0.04;
      cornice.castShadow = true;
      grp.add(cornice);

      const copingBand = new THREE.Mesh(this._boxGeo(width + 0.38, 0.12, depth + 0.38), roofMat);
      copingBand.position.y = roofY + 0.16;
      grp.add(copingBand);

      const parapet = new THREE.Mesh(this._boxGeo(width + 0.18, 0.28, depth + 0.18), wallMat);
      parapet.position.y = roofY + 0.34;
      grp.add(parapet);

      const parapetCap = new THREE.Mesh(this._boxGeo(width + 0.24, 0.07, depth + 0.24), accentMat);
      parapetCap.position.y = roofY + 0.5;
      grp.add(parapetCap);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pier = new THREE.Mesh(this._boxGeo(0.4, 0.46, 0.4), trimMat);
          pier.position.set(sx * (width * 0.5 + 0.02), roofY + 0.36, sz * (depth * 0.5 + 0.02));
          grp.add(pier);
          const finial = new THREE.Mesh(this._boxGeo(0.28, 0.1, 0.28), brassMat);
          finial.position.set(sx * (width * 0.5 + 0.02), roofY + 0.63, sz * (depth * 0.5 + 0.02));
          grp.add(finial);
        }
      }

      // Tapered arena clerestory tier
      const arenaTier = new THREE.Mesh(this._getHippedRoofGeo(0.62, 0.52), roofMat);
      arenaTier.scale.set(width * 0.82, 0.48, depth * 0.78);
      arenaTier.position.y = roofY + 0.48;
      arenaTier.castShadow = true;
      arenaTier.receiveShadow = true;
      grp.add(arenaTier);

      // Stepped drum collar & luminous skylight dome
      const skyDrumGeo = this._cachedGeo('gym:skyDrum', () => new THREE.CylinderGeometry(0.95, 1.08, 0.22, 12));
      const skyDrum = new THREE.Mesh(skyDrumGeo, trimMat);
      skyDrum.position.y = roofY + 1.04;
      skyDrum.scale.set(Math.min(1.2, width / 5.5), 1, Math.min(1.0, depth / 4.2));
      grp.add(skyDrum);

      const skyDomeGeo = this._cachedGeo(
        'gym:skyDome',
        () => new THREE.SphereGeometry(0.92, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const skyGlassMat = this._stdMat(0x7dd3fc, {
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        roughness: 0.18,
        metalness: 0.25,
      });
      const skyDome = new THREE.Mesh(skyDomeGeo, skyGlassMat);
      skyDome.position.y = roofY + 1.14;
      skyDome.scale.set(Math.min(1.2, width / 5.5), 0.78, Math.min(1.0, depth / 4.2));
      grp.add(skyDome);

      const skyFinial = new THREE.Mesh(
        this._cachedGeo('gym:skyFinial', () => new THREE.CylinderGeometry(0.04, 0.1, 0.24, 8)),
        brassMat
      );
      skyFinial.position.y = roofY + 1.9;
      grp.add(skyFinial);

      // Hanging type-colored banners flanking the colonnade inside wall bounds
      for (const side of [-1, 1]) {
        const bx = doorOffsetX + side * 1.32;
        if (Math.abs(bx) > width * 0.5 - 0.38) continue;
        const rod = new THREE.Mesh(this._boxGeo(0.44, 0.05, 0.06), trimMat);
        rod.position.set(bx, plinthHeight + 1.48, frontFaceSign * (frontZ + 0.06));
        grp.add(rod);
        const banner = new THREE.Mesh(this._boxGeo(0.32, 0.86, 0.04), roofMat);
        banner.position.set(bx, plinthHeight + 1.02, frontFaceSign * (frontZ + 0.06));
        grp.add(banner);
        const tip = new THREE.Mesh(this._boxGeo(0.22, 0.22, 0.045), brassMat);
        tip.position.set(bx, plinthHeight + 0.59, frontFaceSign * (frontZ + 0.06));
        tip.rotation.z = Math.PI * 0.25;
        grp.add(tip);
      }
    } else if (style === 'bike_shop') {
      // Miracle Cycle Bike Shop: pitched overhanging storefront roof, red/white striped awning,
      // display bay window with silhouette bike wheels, and rooftop bicycle crest sign.
      const whiteMat = this._stdMat(0xf8fafc, { roughness: 0.78, flatShading: true });
      const stripeRedMat = this._stdMat(accentColor ?? 0xdc2626, { roughness: 0.72, flatShading: true });
      const warmBayMat = this._stdMat(0x0c4a6e, {
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.34,
        roughness: 0.25,
        metalness: 0.2,
      });
      const wheelMat = this._stdMat(0x1e293b, { roughness: 0.45, metalness: 0.4 });
      const bikeFrameMat = this._stdMat(0xfacc15, {
        emissive: 0xd97706,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.55,
      });

      // Overhanging pitched storefront gable roof
      this._addGableRoof(grp, {
        width: width + 0.2,
        depth: depth + 0.24,
        roofY,
        roofHeight,
        roofMat,
        trimMat,
        roofColor,
        hasChimney: false,
      });

      // Full-width red-and-white striped storefront awning projecting over door & bay window
      const awningW = width - 0.16;
      const awningY = plinthHeight + 1.54;
      const awningZ = frontFaceSign * (frontZ + 0.38);
      const awningTilt = frontFaceSign * 0.28;
      const stripeCount = Math.max(6, Math.round(awningW / 0.48));
      const stripeW = awningW / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        const sx = (-0.5 + (i + 0.5) / stripeCount) * awningW;
        const sm = i % 2 === 0 ? stripeRedMat : whiteMat;
        const slat = new THREE.Mesh(this._boxGeo(stripeW - 0.01, 0.07, 0.72), sm);
        slat.position.set(sx, awningY, awningZ);
        slat.rotation.x = awningTilt;
        slat.castShadow = true;
        grp.add(slat);
        const valance = new THREE.Mesh(this._boxGeo(stripeW - 0.01, 0.15, 0.05), sm);
        valance.position.set(sx, awningY - 0.14, frontFaceSign * (frontZ + 0.7));
        grp.add(valance);
      }
      const awningBar = new THREE.Mesh(this._boxGeo(awningW + 0.1, 0.08, 0.08), trimMat);
      awningBar.position.set(0, awningY + 0.08, frontFaceSign * (frontZ + 0.04));
      grp.add(awningBar);

      // Display bay window on the non-door side of the storefront facade
      const baySide = doorOffsetX >= 0 ? -1 : 1;
      const bayX = baySide * Math.min(width * 0.26, Math.max(0.85, width * 0.5 - 1.15));
      if (Math.abs(bayX - doorOffsetX) >= 1.1) {
        const bayW = Math.min(1.65, width * 0.38);
        const bayBase = new THREE.Mesh(this._boxGeo(bayW + 0.2, 0.12, 0.36), sillMat);
        bayBase.position.set(bayX, plinthHeight + 0.34, frontFaceSign * (frontZ + 0.14));
        grp.add(bayBase);
        const bayFrame = new THREE.Mesh(this._boxGeo(bayW + 0.16, 1.02, 0.28), trimMat);
        bayFrame.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.12));
        grp.add(bayFrame);
        const bayGlass = new THREE.Mesh(this._boxGeo(bayW - 0.06, 0.86, 0.06), warmBayMat);
        bayGlass.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.24));
        grp.add(bayGlass);
        const bayMullion = new THREE.Mesh(this._boxGeo(0.06, 0.88, 0.09), trimMat);
        bayMullion.position.set(bayX, plinthHeight + 0.9, frontFaceSign * (frontZ + 0.245));
        grp.add(bayMullion);
        const bayCap = new THREE.Mesh(this._boxGeo(bayW + 0.24, 0.1, 0.38), roofMat);
        bayCap.position.set(bayX, plinthHeight + 1.44, frontFaceSign * (frontZ + 0.15));
        grp.add(bayCap);
      }

      // Bicycle crest sign mounted above the awning on the storefront fascia
      const signGrp = new THREE.Group();
      signGrp.position.set(0, roofY - 0.02, frontFaceSign * (frontZ + 0.24));
      signGrp.rotation.y = frontFaceRotY;
      const signBacking = new THREE.Mesh(this._boxGeo(1.76, 0.68, 0.12), trimMat);
      signGrp.add(signBacking);
      const signTrim = new THREE.Mesh(this._boxGeo(1.84, 0.76, 0.08), roofMat);
      signTrim.position.z = -0.02;
      signGrp.add(signTrim);
      const signField = new THREE.Mesh(this._boxGeo(1.58, 0.52, 0.05), whiteMat);
      signField.position.z = 0.05;
      signGrp.add(signField);
      const torusGeo = this._cachedGeo('bikeShop:wheel', () => new THREE.TorusGeometry(0.16, 0.032, 6, 12));
      for (const wx of [-0.34, 0.34]) {
        const wh = new THREE.Mesh(torusGeo, wheelMat);
        wh.position.set(wx, -0.04, 0.095);
        signGrp.add(wh);
        const hub = new THREE.Mesh(this._boxGeo(0.06, 0.06, 0.05), bikeFrameMat);
        hub.position.set(wx, -0.04, 0.095);
        signGrp.add(hub);
      }
      const topTube = new THREE.Mesh(this._boxGeo(0.46, 0.05, 0.04), stripeRedMat);
      topTube.position.set(0.0, 0.08, 0.1);
      signGrp.add(topTube);
      const seatPost = new THREE.Mesh(this._boxGeo(0.05, 0.24, 0.04), stripeRedMat);
      seatPost.position.set(-0.14, 0.07, 0.1);
      seatPost.rotation.z = 0.25;
      signGrp.add(seatPost);
      const downTube = new THREE.Mesh(this._boxGeo(0.05, 0.3, 0.04), stripeRedMat);
      downTube.position.set(0.16, 0.06, 0.1);
      downTube.rotation.z = 0.45;
      signGrp.add(downTube);
      const saddle = new THREE.Mesh(this._boxGeo(0.16, 0.045, 0.05), wheelMat);
      saddle.position.set(-0.18, 0.2, 0.1);
      signGrp.add(saddle);
      const handlebar = new THREE.Mesh(this._boxGeo(0.16, 0.04, 0.05), bikeFrameMat);
      handlebar.position.set(0.24, 0.2, 0.1);
      signGrp.add(handlebar);
      grp.add(signGrp);
    } else if (style === 'arcade') {
      // Retro neon entertainment hall: marquee canopy aligned to doorOffsetX + neon bands + rooftop crown sign
      const neonGold = this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonCyan = this._stdMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.25 });
      const neonPink = this._stdMat(0xf472b6, { emissive: 0xec4899, emissiveIntensity: 0.9, roughness: 0.25 });

      const marquee = new THREE.Mesh(this._boxGeo(1.92, 0.26, 0.32), roofMat);
      marquee.position.set(doorOffsetX, plinthHeight + 1.76, frontFaceSign * (frontZ + 0.16));
      marquee.castShadow = true;
      grp.add(marquee);
      const marqueeRim = new THREE.Mesh(this._boxGeo(1.98, 0.07, 0.36), neonGold);
      marqueeRim.position.set(doorOffsetX, plinthHeight + 1.88, frontFaceSign * (frontZ + 0.16));
      grp.add(marqueeRim);

      // Multi-color neon trim bands around upper frieze
      const band1 = new THREE.Mesh(this._boxGeo(width + 0.16, 0.14, depth + 0.16), neonPink);
      band1.position.y = roofY - 0.18;
      grp.add(band1);
      const band2 = new THREE.Mesh(this._boxGeo(width + 0.2, 0.1, depth + 0.2), neonCyan);
      band2.position.y = roofY - 0.02;
      grp.add(band2);

      // Stepped parapet + illuminated rooftop crown sign
      const parapet = new THREE.Mesh(this._boxGeo(width + 0.3, 0.26, depth + 0.3), roofMat);
      parapet.position.y = roofY + 0.13;
      grp.add(parapet);

      const crownSign = new THREE.Mesh(this._boxGeo(3.2, 0.88, 0.24), trimMat);
      crownSign.position.set(0, roofY + 0.68, frontFaceSign * frontZ * 0.62);
      grp.add(crownSign);
      if (typeof document !== 'undefined') {
        const marqueeMat = getJoeBuildingSignMaterial(signKind === 'prize' ? 'prize' : 'corner');
        if (!this._joeNeonMarqueeMats.includes(marqueeMat)) {
          this._joeNeonMarqueeMats.push(marqueeMat);
        }
        const marqueeFace = new THREE.Mesh(new THREE.PlaneGeometry(3.04, 0.76), marqueeMat);
        marqueeFace.position.set(0, roofY + 0.68, frontFaceSign * (frontZ * 0.62 + 0.13));
        if (frontFaceSign < 0) marqueeFace.rotation.y = Math.PI;
        grp.add(marqueeFace);
      } else {
        const crownFace = new THREE.Mesh(this._boxGeo(2.9, 0.6, 0.25), neonPink);
        crownFace.position.set(0, roofY + 0.68, frontFaceSign * frontZ * 0.62);
        grp.add(crownFace);
      }
    } else if (style === 'hq' || style === 'dept' || style === 'dept_wing') {
      // Corporate skyscraper / Celadon Dept Store crown, blue/cyan neon trim & rooftop features
      const isDept = style === 'dept' || style === 'dept_wing';
      const isWing = style === 'dept_wing';
      const accentGlow = this._stdMat(isDept ? 0xfacc15 : 0x38bdf8, {
        emissive: isDept ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.22,
      });
      const padMat = this._stdMat(0x334155, { roughness: 0.85, flatShading: true });
      const steelMat = this._stdMat(0x475569, { roughness: 0.4, metalness: 0.65 });

      const neonBand = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), accentGlow);
      neonBand.position.y = roofY - 0.18;
      grp.add(neonBand);

      const crown = new THREE.Mesh(
        this._boxGeo(width + 0.28, 0.28, depth + 0.28),
        isDept ? roofMat : trimMat
      );
      crown.position.y = roofY + 0.14;
      grp.add(crown);

      const roofDeck = new THREE.Mesh(this._boxGeo(width * 0.94, 0.18, depth * 0.94), roofMat);
      roofDeck.position.y = roofY + 0.32;
      roofDeck.castShadow = true;
      grp.add(roofDeck);

      if (isWing) {
        const wingSkylight = new THREE.Mesh(this._boxGeo(width * 0.54, 0.22, depth * 0.48), glassMat);
        wingSkylight.position.y = roofY + 0.46;
        grp.add(wingSkylight);
      } else if (isDept) {
        // Storefront fascia sign spanning above the dual Celadon Dept doors
        const fasciaSign = new THREE.Mesh(this._boxGeo(width * 0.72, 0.36, 0.16), roofMat);
        fasciaSign.position.set(0, plinthHeight + 2.12, frontFaceSign * (frontZ + 0.08));
        grp.add(fasciaSign);
        const signGlow = new THREE.Mesh(this._boxGeo(width * 0.66, 0.2, 0.18), accentGlow);
        signGlow.position.set(0, plinthHeight + 2.12, frontFaceSign * (frontZ + 0.09));
        grp.add(signGlow);

        // Rooftop vending-deck penthouse & skybridge awning
        const penthouse = new THREE.Mesh(this._boxGeo(width * 0.56, 0.92, depth * 0.48), wallMat);
        penthouse.position.set(0, roofY + 0.86, -depth * 0.12);
        penthouse.castShadow = true;
        grp.add(penthouse);
        const pentRoof = new THREE.Mesh(this._boxGeo(width * 0.62, 0.24, depth * 0.54), roofMat);
        pentRoof.position.set(0, roofY + 1.42, -depth * 0.12);
        pentRoof.castShadow = true;
        grp.add(pentRoof);
        const deptBanner = new THREE.Mesh(this._boxGeo(3.6, 0.72, 0.22), roofMat);
        deptBanner.position.set(0, roofY + 0.88, frontFaceSign * (frontZ * 0.62));
        grp.add(deptBanner);
        if (typeof document !== 'undefined') {
          const deptFace = new THREE.Mesh(new THREE.PlaneGeometry(3.42, 0.62), getJoeBuildingSignMaterial('dept'));
          deptFace.position.set(0, roofY + 0.88, frontFaceSign * (frontZ * 0.62 + 0.12));
          if (frontFaceSign < 0) deptFace.rotation.y = Math.PI;
          grp.add(deptFace);
        } else {
          const deptBannerFace = new THREE.Mesh(this._boxGeo(3.1, 0.4, 0.22), accentGlow);
          deptBannerFace.position.set(0, roofY + 0.85, frontFaceSign * (frontZ * 0.62));
          grp.add(deptBannerFace);
        }
      } else {
        // Silph Joe Co. rooftop skyscraper sign
        if (signKind === 'silph' && typeof document !== 'undefined') {
          const silphBack = new THREE.Mesh(this._boxGeo(4.1, 1.06, 0.26), trimMat);
          silphBack.position.set(0, roofY + 0.96, frontFaceSign * (frontZ * 0.74));
          grp.add(silphBack);
          const silphMat = getJoeBuildingSignMaterial('silph');
          const silphFace = new THREE.Mesh(new THREE.PlaneGeometry(3.88, 0.94), silphMat);
          silphFace.position.set(0, roofY + 0.96, frontFaceSign * (frontZ * 0.74 + 0.145));
          if (frontFaceSign < 0) silphFace.rotation.y = Math.PI;
          grp.add(silphFace);
        }
        // Helipad
        const heliGeo = this._cachedGeo('hq:helipad', () => new THREE.CylinderGeometry(1.05, 1.05, 0.08, 16));
        const heli = new THREE.Mesh(heliGeo, padMat);
        heli.position.set(-0.55, roofY + 0.42, 0);
        grp.add(heli);
        const hMarkMat = this._stdMat(0xfef08a, { roughness: 0.6 });
        for (const hx of [-0.82, -0.28]) {
          const bar = new THREE.Mesh(this._boxGeo(0.11, 0.09, 0.72), hMarkMat);
          bar.position.set(hx, roofY + 0.43, 0);
          grp.add(bar);
        }
        const hCross = new THREE.Mesh(this._boxGeo(0.54, 0.09, 0.12), hMarkMat);
        hCross.position.set(-0.55, roofY + 0.43, 0);
        grp.add(hCross);

        // Twin communication spires
        const spireGeo = this._cachedGeo('hq:spire', () => new THREE.CylinderGeometry(0.035, 0.09, 1.35, 6));
        const tipMat = this._stdMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.95, roughness: 0.2 });
        const tipGeo = this._cachedGeo('hq:spireTip', () => new THREE.SphereGeometry(0.08, 8, 6));
        for (const sz of [-0.65, 0.65]) {
          const spire = new THREE.Mesh(spireGeo, steelMat);
          spire.position.set(width * 0.3, roofY + 0.4 + 0.675, sz);
          grp.add(spire);
          const tip = new THREE.Mesh(tipGeo, tipMat);
          tip.position.set(width * 0.3, roofY + 0.4 + 1.38, sz);
          grp.add(tip);
        }
      }
    } else if (style === 'league') {
      // Grand Copollamon League palace: portico aligned to doorOffsetX, domed pavilion & royal banners
      for (const side of [-1, 1]) {
        const pen = createJoePennant({
          x: x + side * (width * 0.44),
          y: baseY + roofY + 0.22,
          z: z + frontFaceSign * (frontZ * 0.76),
          color: 0x4f46e5,
          accentColor: 0xfacc15,
          height: 2.0,
          phase: side * 0.7,
          boxGeo: this._boxGeo.bind(this),
          cachedGeo: this._cachedGeo.bind(this),
          stdMat: this._stdMat.bind(this),
        });
        if (pen) {
          this.group.add(pen.grp);
          this._animatedPennants.push(pen);
        }
      }
      const leaguePortico = new THREE.Group();
      leaguePortico.position.set(doorOffsetX, 0, 0);
      leaguePortico.rotation.y = frontFaceRotY;

      const colGeo = this._cachedGeo('league:col', () => new THREE.CylinderGeometry(0.12, 0.145, 2.35, 8));
      for (const cx of [-1.68, -0.78, 0.78, 1.68]) {
        const col = new THREE.Mesh(colGeo, sillMat);
        col.position.set(cx, plinthHeight + 1.18, frontZ + 0.22);
        col.castShadow = true;
        leaguePortico.add(col);
        const cap = new THREE.Mesh(this._boxGeo(0.34, 0.1, 0.34), brassMat);
        cap.position.set(cx, plinthHeight + 2.36, frontZ + 0.22);
        leaguePortico.add(cap);
      }

      const porticoW = Math.min(width * 0.78, 4.4);
      const porticoBeam = new THREE.Mesh(this._boxGeo(porticoW, 0.2, 0.42), sillMat);
      porticoBeam.position.set(0, plinthHeight + 2.48, frontZ + 0.2);
      leaguePortico.add(porticoBeam);

      const pedW = porticoW * 0.52;
      const pedGeo = this._cachedGeo(`league:pediment:${pedW.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.moveTo(-pedW, 0);
        s.lineTo(0, 0.88);
        s.lineTo(pedW, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false });
        g.translate(0, 0, -0.18);
        return g;
      });
      const pediment = new THREE.Mesh(pedGeo, roofMat);
      pediment.position.set(0, plinthHeight + 2.58, frontZ + 0.2);
      pediment.castShadow = true;
      leaguePortico.add(pediment);

      const goldRim = new THREE.Mesh(this._boxGeo(porticoW * 1.04, 0.08, 0.44), brassMat);
      goldRim.position.set(0, plinthHeight + 2.58, frontZ + 0.2);
      leaguePortico.add(goldRim);

      // Glowing champion crest in the pediment
      const crest = new THREE.Mesh(
        this._boxGeo(0.42, 0.42, 0.14),
        this._stdMat(0xfacc15, { emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.2 })
      );
      crest.position.set(0, plinthHeight + 2.95, frontZ + 0.38);
      crest.rotation.z = Math.PI * 0.25;
      leaguePortico.add(crest);
      grp.add(leaguePortico);

      // Royal banners flanking facade
      const bannerMat = this._stdMat(0xb91c1c, { roughness: 0.72 });
      for (const side of [-1, 1]) {
        const bx = doorOffsetX + side * 1.24;
        if (Math.abs(bx) > width * 0.5 - 0.35) continue;
        const banner = new THREE.Mesh(this._boxGeo(0.34, 1.35, 0.05), bannerMat);
        banner.position.set(bx, plinthHeight + 1.5, frontFaceSign * (frontZ + 0.05));
        grp.add(banner);
        const trim = new THREE.Mesh(this._boxGeo(0.36, 0.1, 0.06), brassMat);
        trim.position.set(bx, plinthHeight + 0.82, frontFaceSign * (frontZ + 0.055));
        grp.add(trim);
      }

      // Vaulted/domed central roof pavilion with golden finial
      const cornice = new THREE.Mesh(this._boxGeo(width + 0.44, 0.2, depth + 0.44), brassMat);
      cornice.position.y = roofY + 0.06;
      grp.add(cornice);

      const drumGeo = this._cachedGeo('league:drum', () => new THREE.CylinderGeometry(1.4, 1.55, 0.58, 12));
      const drum = new THREE.Mesh(drumGeo, sillMat);
      drum.position.y = roofY + 0.42;
      drum.scale.set(1, 1, Math.min(1, depth / 3.4));
      drum.castShadow = true;
      grp.add(drum);

      const domeGeo = this._cachedGeo(
        'league:dome',
        () => new THREE.SphereGeometry(1.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const dome = new THREE.Mesh(domeGeo, roofMat);
      dome.position.y = roofY + 0.7;
      dome.scale.set(1, 1, Math.min(1, depth / 3.4));
      dome.castShadow = true;
      grp.add(dome);

      const finialPole = new THREE.Mesh(
        this._cachedGeo('league:finialPole', () => new THREE.CylinderGeometry(0.05, 0.09, 0.58, 8)),
        brassMat
      );
      finialPole.position.y = roofY + 2.38;
      grp.add(finialPole);
      const finialOrb = new THREE.Mesh(
        this._cachedGeo('league:finialOrb', () => new THREE.SphereGeometry(0.16, 10, 8)),
        brassMat
      );
      finialOrb.position.y = roofY + 2.7;
      grp.add(finialOrb);
    }

    if (hasNeonBand && style !== 'arcade' && style !== 'hq' && style !== 'dept' && style !== 'dept_wing' && style !== 'league') {
      const neonMat = this._stdMat(0xfacc15, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const band = new THREE.Mesh(this._boxGeo(width + 0.18, 0.22, depth + 0.18), neonMat);
      band.position.y = roofY - 0.28;
      grp.add(band);
    }

    this._registerStaticGroup(grp, x, z, Math.hypot(width, depth) * 0.5 + 4);
    if (!skipObstacle) {
      if (boxCollider && typeof boxCollider.hw === 'number' && typeof boxCollider.hd === 'number') {
        this.obstacles.push({ x, z, hw: boxCollider.hw, hd: boxCollider.hd });
      } else {
        this.obstacles.push({ x, z, radius: obstacleRadius });
      }
    }
  },
};
