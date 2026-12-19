/**
 * Overworld: Reusable building parts: windows, doorways, threshold steps, roofs, gym signs.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';

export const buildingPartsMethods = {
  _addDetailedWindow(
    grp,
    {
      x,
      y,
      z,
      rotY = 0,
      w = 0.76,
      h = 0.72,
      frameMat,
      glassMat,
      sillMat,
      shutterMat = null,
      awningMat = null,
      hasFlowerBox = false,
      isArched = false,
    }
  ) {
    const winGrp = new THREE.Group();
    winGrp.position.set(x, y, z);
    winGrp.rotation.y = rotY;

    const frame = new THREE.Mesh(this._boxGeo(w + 0.14, h + 0.14, 0.07), frameMat);
    winGrp.add(frame);

    const sill = new THREE.Mesh(this._boxGeo(w + 0.24, 0.065, 0.14), sillMat);
    sill.position.set(0, -(h * 0.5 + 0.055), 0.03);
    winGrp.add(sill);

    const glass = new THREE.Mesh(this._boxGeo(w, h, 0.04), glassMat);
    glass.position.set(0, 0, 0.02);
    winGrp.add(glass);

    // Muntins (crossbars)
    const vBar = new THREE.Mesh(this._boxGeo(0.042, h + 0.02, 0.06), frameMat);
    vBar.position.set(0, 0, 0.025);
    winGrp.add(vBar);

    const hBar = new THREE.Mesh(this._boxGeo(w + 0.02, 0.042, 0.06), frameMat);
    hBar.position.set(0, h * 0.06, 0.025);
    winGrp.add(hBar);

    if (isArched) {
      const r = w * 0.5;
      const archFrameGeo = this._cachedGeo(`archFrame:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r + 0.07, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.065, bevelEnabled: false });
      });
      const archGlassGeo = this._cachedGeo(`archGlass:${r.toFixed(2)}`, () => {
        const s = new THREE.Shape();
        s.absarc(0, 0, r - 0.01, 0, Math.PI, false);
        s.closePath();
        return new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: false });
      });
      const archFrame = new THREE.Mesh(archFrameGeo, frameMat);
      archFrame.position.set(0, h * 0.5, -0.025);
      winGrp.add(archFrame);

      const archGlass = new THREE.Mesh(archGlassGeo, glassMat);
      archGlass.position.set(0, h * 0.5, 0.005);
      winGrp.add(archGlass);
    }

    if (shutterMat) {
      const shutterGeo = this._boxGeo(0.22, h + 0.06, 0.05);
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(shutterGeo, shutterMat);
        sh.position.set(side * (w * 0.5 + 0.19), 0, 0.02);
        winGrp.add(sh);
      }
    }

    if (awningMat) {
      const awning = new THREE.Mesh(this._boxGeo(w + 0.22, 0.1, 0.24), awningMat);
      awning.position.set(0, h * 0.5 + 0.1, 0.1);
      awning.rotation.x = 0.28;
      winGrp.add(awning);
    }

    if (hasFlowerBox) {
      const boxWood = this._stdMat(0x78350f, { roughness: 0.85, flatShading: true });
      const boxFoliage = this._stdMat(0x16a34a, { roughness: 0.85, flatShading: true });
      const planter = new THREE.Mesh(this._boxGeo(w + 0.12, 0.13, 0.18), boxWood);
      planter.position.set(0, -(h * 0.5 + 0.14), 0.08);
      winGrp.add(planter);

      const leafBed = new THREE.Mesh(this._boxGeo(w + 0.04, 0.07, 0.13), boxFoliage);
      leafBed.position.set(0, -(h * 0.5 + 0.07), 0.085);
      winGrp.add(leafBed);

      const bloomCols = [0xf43f5e, 0xfacc15, 0x38bdf8];
      const bloomGeo = this._boxGeo(0.09, 0.08, 0.09);
      for (let bi = 0; bi < 3; bi++) {
        const bloom = new THREE.Mesh(
          bloomGeo,
          this._stdMat(bloomCols[bi], { roughness: 0.65, flatShading: true })
        );
        bloom.position.set((bi - 1) * (w * 0.28), -(h * 0.5 + 0.02), 0.09);
        winGrp.add(bloom);
      }
    }

    grp.add(winGrp);
  },

  _computeFacadeWindowPositions(width, doorXs = [], winW = 0.72, cornerClear = 0.34, doorHalfClear = 0.86) {
    const minX = -width * 0.5 + cornerClear;
    const maxX = width * 0.5 - cornerClear;
    if (maxX - minX < winW) return [];

    const blocked = doorXs
      .filter((dx) => typeof dx === 'number' && Number.isFinite(dx))
      .map((dx) => [dx - doorHalfClear, dx + doorHalfClear])
      .sort((a, b) => a[0] - b[0]);

    const segments = [];
    let cursor = minX;
    for (const [bStart, bEnd] of blocked) {
      if (bStart > cursor) {
        segments.push([cursor, Math.min(maxX, bStart)]);
      }
      cursor = Math.max(cursor, bEnd);
    }
    if (cursor < maxX) {
      segments.push([cursor, maxX]);
    }

    const positions = [];
    for (const [s0, s1] of segments) {
      const span = s1 - s0;
      if (span < winW + 0.08) continue;
      const step = winW + 0.58;
      const count = Math.min(4, Math.max(1, Math.floor((span + 0.38) / step)));
      if (count === 1) {
        positions.push((s0 + s1) * 0.5);
      } else {
        const usable = span - winW;
        for (let i = 0; i < count; i++) {
          positions.push(s0 + winW * 0.5 + (usable * i) / (count - 1));
        }
      }
    }
    return positions;
  },

  _addThresholdSteps(
    grp,
    { offsetX = 0, face = 'south', depth, plinthHeight, stepW = 1.4, footMat, plinthMat }
  ) {
    const stepGrp = new THREE.Group();
    stepGrp.position.set(offsetX, 0, 0);
    if (face === 'north') stepGrp.rotation.y = Math.PI;

    const frontZ = depth * 0.5;
    const stepLow = new THREE.Mesh(this._boxGeo(stepW, 0.1, 0.16), footMat);
    stepLow.position.set(0, 0.05, frontZ + 0.14);
    stepLow.receiveShadow = true;
    stepGrp.add(stepLow);

    const stepTop = new THREE.Mesh(this._boxGeo(Math.max(0.9, stepW - 0.18), 0.08, 0.12), plinthMat);
    stepTop.position.set(0, plinthHeight - 0.04, frontZ + 0.06);
    stepTop.receiveShadow = true;
    stepGrp.add(stepTop);

    grp.add(stepGrp);
  },

  _addBuildingDoorway(
    grp,
    { depth, plinthHeight, trimMat, doorMat, stoneMat, glassMat, brassMat, style, offsetX = 0, face = 'south' }
  ) {
    const doorGrp = new THREE.Group();
    doorGrp.position.set(offsetX, 0, 0);
    if (face === 'north') doorGrp.rotation.y = Math.PI;

    const frontZ = depth * 0.5;
    const isDouble =
      style === 'gym' ||
      style === 'league' ||
      style === 'hq' ||
      style === 'dept' ||
      style === 'mansion';
    const doorW = isDouble ? 1.04 : 0.9;
    const frameW = doorW + 0.28;

    // Outer recessed doorway surround
    const lintel = new THREE.Mesh(this._boxGeo(frameW + 0.08, 0.13, 0.14), trimMat);
    lintel.position.set(0, plinthHeight + 1.56, frontZ + 0.03);
    doorGrp.add(lintel);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(this._boxGeo(0.12, 1.56, 0.13), trimMat);
      jamb.position.set(side * (doorW * 0.5 + 0.07), plinthHeight + 0.78, frontZ + 0.03);
      doorGrp.add(jamb);
    }

    // Recessed backing
    const recess = new THREE.Mesh(this._boxGeo(doorW + 0.04, 1.48, 0.05), trimMat);
    recess.position.set(0, plinthHeight + 0.74, frontZ + 0.005);
    doorGrp.add(recess);

    // Door panel
    const doorPanel = new THREE.Mesh(this._boxGeo(doorW, 1.24, 0.07), doorMat);
    doorPanel.position.set(0, plinthHeight + 0.63, frontZ + 0.02);
    doorGrp.add(doorPanel);

    // Kickplate
    const kick = new THREE.Mesh(this._boxGeo(doorW - 0.04, 0.1, 0.08), brassMat);
    kick.position.set(0, plinthHeight + 0.06, frontZ + 0.022);
    doorGrp.add(kick);

    // Transom bar & softly lit transom glass above door
    const tBar = new THREE.Mesh(this._boxGeo(doorW + 0.02, 0.05, 0.09), trimMat);
    tBar.position.set(0, plinthHeight + 1.27, frontZ + 0.025);
    doorGrp.add(tBar);

    const transom = new THREE.Mesh(this._boxGeo(doorW - 0.06, 0.18, 0.06), glassMat);
    transom.position.set(0, plinthHeight + 1.39, frontZ + 0.02);
    doorGrp.add(transom);

    if (isDouble) {
      const seam = new THREE.Mesh(this._boxGeo(0.04, 1.2, 0.085), trimMat);
      seam.position.set(0, plinthHeight + 0.63, frontZ + 0.025);
      doorGrp.add(seam);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(this._boxGeo(0.045, 0.16, 0.05), brassMat);
        handle.position.set(side * 0.09, plinthHeight + 0.64, frontZ + 0.06);
        doorGrp.add(handle);
      }
    } else {
      const insetPanel = new THREE.Mesh(this._boxGeo(doorW - 0.24, 0.42, 0.08), trimMat);
      insetPanel.position.set(0, plinthHeight + 0.36, frontZ + 0.022);
      doorGrp.add(insetPanel);
      const upperWindow = new THREE.Mesh(this._boxGeo(doorW - 0.28, 0.34, 0.08), glassMat);
      upperWindow.position.set(0, plinthHeight + 0.92, frontZ + 0.022);
      doorGrp.add(upperWindow);
      const handle = new THREE.Mesh(this._boxGeo(0.05, 0.13, 0.05), brassMat);
      handle.position.set(0.32, plinthHeight + 0.62, frontZ + 0.06);
      doorGrp.add(handle);
    }

    // Protective entrance porch/canopy (kept <= frontZ + 0.28 so red doormats stay 100% unobstructed)
    if (style === 'house') {
      const porchRoof = new THREE.Mesh(this._boxGeo(1.48, 0.1, 0.32), trimMat);
      porchRoof.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      porchRoof.rotation.x = 0.22;
      porchRoof.castShadow = true;
      doorGrp.add(porchRoof);

      const postGeo = this._cachedGeo('bldg:porchPost', () => new THREE.CylinderGeometry(0.042, 0.048, 1.66, 6));
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(side * 0.62, plinthHeight + 0.83, frontZ + 0.24);
        post.castShadow = true;
        doorGrp.add(post);
      }
    } else if (style === 'mansion') {
      const pedGeo = this._cachedGeo('bldg:mansionPed', () => {
        const s = new THREE.Shape();
        s.moveTo(-0.92, 0);
        s.lineTo(0, 0.42);
        s.lineTo(0.92, 0);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
        g.translate(0, 0, -0.16);
        return g;
      });
      const entablature = new THREE.Mesh(this._boxGeo(1.8, 0.14, 0.32), stoneMat);
      entablature.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      doorGrp.add(entablature);

      const pediment = new THREE.Mesh(pedGeo, trimMat);
      pediment.position.set(0, plinthHeight + 1.79, frontZ + 0.16);
      doorGrp.add(pediment);

      const colGeo = this._cachedGeo('bldg:mansionCol', () => new THREE.CylinderGeometry(0.075, 0.088, 1.66, 8));
      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(side * 0.72, plinthHeight + 0.83, frontZ + 0.24);
        col.castShadow = true;
        doorGrp.add(col);
      }
    } else if (style === 'hq' || style === 'dept') {
      const canopy = new THREE.Mesh(this._boxGeo(1.98, 0.1, 0.3), trimMat);
      canopy.position.set(0, plinthHeight + 1.78, frontZ + 0.15);
      canopy.castShadow = true;
      doorGrp.add(canopy);
      const trimGlow = new THREE.Mesh(
        this._boxGeo(2.0, 0.045, 0.04),
        this._stdMat(style === 'dept' ? 0xfacc15 : 0x38bdf8, {
          emissive: style === 'dept' ? 0xf59e0b : 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.25,
        })
      );
      trimGlow.position.set(0, plinthHeight + 1.78, frontZ + 0.3);
      doorGrp.add(trimGlow);
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(this._boxGeo(0.07, 1.74, 0.07), trimMat);
        strut.position.set(side * 0.84, plinthHeight + 0.87, frontZ + 0.23);
        doorGrp.add(strut);
      }
    } else if (style === 'forest_gate') {
      // Timber-and-stone arched portico with crisp header beam & twin hanging lanterns
      const cedarMat = trimMat;
      const ironMat = this._stdMat(0x1e293b, { roughness: 0.45, metalness: 0.5 });
      const lanternGlowMat = this._stdMat(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.92,
        roughness: 0.22,
      });
      for (const side of [-1, 1]) {
        const px = side * 0.72;
        const stoneBase = new THREE.Mesh(this._boxGeo(0.24, 0.34, 0.24), stoneMat);
        stoneBase.position.set(px, plinthHeight + 0.17, frontZ + 0.2);
        doorGrp.add(stoneBase);

        const post = new THREE.Mesh(this._boxGeo(0.14, 1.38, 0.14), cedarMat);
        post.position.set(px, plinthHeight + 1.03, frontZ + 0.2);
        post.castShadow = true;
        doorGrp.add(post);

        const brace = new THREE.Mesh(this._boxGeo(0.28, 0.08, 0.12), cedarMat);
        brace.position.set(side * 0.56, plinthHeight + 1.56, frontZ + 0.2);
        brace.rotation.z = side * 0.65;
        doorGrp.add(brace);

        // Twin hanging lanterns on wrought-iron brackets
        const bracket = new THREE.Mesh(this._boxGeo(0.18, 0.045, 0.05), ironMat);
        bracket.position.set(side * 0.85, plinthHeight + 1.48, frontZ + 0.22);
        doorGrp.add(bracket);

        const cap = new THREE.Mesh(this._boxGeo(0.16, 0.05, 0.16), ironMat);
        cap.position.set(side * 0.92, plinthHeight + 1.42, frontZ + 0.22);
        doorGrp.add(cap);

        const lantern = new THREE.Mesh(this._boxGeo(0.12, 0.18, 0.12), lanternGlowMat);
        lantern.position.set(side * 0.92, plinthHeight + 1.31, frontZ + 0.22);
        doorGrp.add(lantern);
      }

      // Crisp header beam & arched forest-slate crest plaque
      const headerBeam = new THREE.Mesh(this._boxGeo(1.86, 0.18, 0.32), cedarMat);
      headerBeam.position.set(0, plinthHeight + 1.76, frontZ + 0.18);
      headerBeam.castShadow = true;
      doorGrp.add(headerBeam);

      const archCrest = new THREE.Mesh(
        this._boxGeo(0.46, 0.22, 0.08),
        this._stdMat(0x166534, { roughness: 0.72, flatShading: true })
      );
      archCrest.position.set(0, plinthHeight + 1.76, frontZ + 0.33);
      doorGrp.add(archCrest);

      const crestGem = new THREE.Mesh(this._boxGeo(0.12, 0.12, 0.09), brassMat);
      crestGem.position.set(0, plinthHeight + 1.76, frontZ + 0.34);
      crestGem.rotation.z = Math.PI * 0.25;
      doorGrp.add(crestGem);
    } else if (style === 'tower') {
      const eaveMat = this._stdMat(0x4c1d95, { roughness: 0.78, flatShading: true });
      const canopy = new THREE.Mesh(this._boxGeo(1.66, 0.11, 0.32), eaveMat);
      canopy.position.set(0, plinthHeight + 1.72, frontZ + 0.16);
      canopy.rotation.x = 0.18;
      doorGrp.add(canopy);
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(this._boxGeo(0.1, 1.68, 0.1), trimMat);
        pillar.position.set(side * 0.68, plinthHeight + 0.84, frontZ + 0.22);
        doorGrp.add(pillar);
      }
    }

    grp.add(doorGrp);
  },

  _addGableRoof(
    grp,
    { width, depth, roofY, roofHeight, roofMat, trimMat, roofColor, hasChimney = false, hasCresting = false }
  ) {
    const halfW = width * 0.5 + 0.3;
    const roofDepth = depth + 0.52;
    const roofKey = `bldg:gable:${halfW.toFixed(2)}:${roofHeight.toFixed(2)}:${roofDepth.toFixed(2)}`;
    const roofGeo = this._cachedGeo(roofKey, () => {
      const s = new THREE.Shape();
      s.moveTo(-halfW, 0);
      s.lineTo(0, roofHeight);
      s.lineTo(halfW, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: roofDepth, bevelEnabled: false });
      g.translate(0, 0, -roofDepth * 0.5);
      return g;
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = roofY;
    roof.castShadow = true;
    roof.receiveShadow = true;
    grp.add(roof);

    // Eave soffit & ridge beam
    const eave = new THREE.Mesh(this._boxGeo(width + 0.46, 0.12, depth + 0.42), trimMat);
    eave.position.y = roofY - 0.04;
    grp.add(eave);

    const ridge = new THREE.Mesh(this._boxGeo(0.18, 0.13, roofDepth + 0.08), trimMat);
    ridge.position.y = roofY + roofHeight + 0.02;
    grp.add(ridge);

    // Front & back bargeboards + roof shingle ribs
    const slopeLen = Math.hypot(halfW, roofHeight);
    const slopeAngle = Math.atan2(roofHeight, halfW);
    const bargeGeo = this._boxGeo(slopeLen + 0.08, 0.1, 0.08);
    const ribGeo = this._boxGeo(0.06, 0.05, roofDepth - 0.04);
    const ribMat = this._stdMat(roofColor, { roughness: 0.85, flatShading: true });

    for (const side of [-1, 1]) {
      for (const ez of [-roofDepth * 0.5, roofDepth * 0.5]) {
        const barge = new THREE.Mesh(bargeGeo, trimMat);
        barge.position.set(side * halfW * 0.5, roofY + roofHeight * 0.5 + 0.02, ez);
        barge.rotation.z = -side * slopeAngle;
        grp.add(barge);
      }
      for (const frac of [0.28, 0.56, 0.82]) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(side * halfW * (1 - frac), roofY + roofHeight * frac + 0.02, 0);
        rib.rotation.z = -side * slopeAngle;
        grp.add(rib);
      }
    }

    if (hasChimney) {
      const brickMat = this._stdMat(0x991b1b, { roughness: 0.9, flatShading: true });
      const capStoneMat = this._stdMat(0xcbd5e1, { roughness: 0.82, flatShading: true });
      const chH = Math.max(0.95, roofHeight * 0.72);
      const cx = width * 0.28;
      const cz = -depth * 0.18;
      const chY = roofY + roofHeight * 0.45 + chH * 0.5;
      const chimney = new THREE.Mesh(this._boxGeo(0.42, chH, 0.42), brickMat);
      chimney.position.set(cx, chY, cz);
      chimney.castShadow = true;
      grp.add(chimney);

      const cap = new THREE.Mesh(this._boxGeo(0.54, 0.1, 0.54), capStoneMat);
      cap.position.set(cx, chY + chH * 0.5 + 0.04, cz);
      grp.add(cap);
    }

    if (hasCresting) {
      const ironMat = this._stdMat(0x1e293b, { roughness: 0.55, metalness: 0.45 });
      const rail = new THREE.Mesh(this._boxGeo(0.05, 0.04, roofDepth - 0.3), ironMat);
      rail.position.y = roofY + roofHeight + 0.18;
      grp.add(rail);
      const spikeGeo = this._boxGeo(0.045, 0.18, 0.045);
      const count = 6;
      for (let i = 0; i < count; i++) {
        const sz = -(roofDepth * 0.38) + (i / (count - 1)) * (roofDepth * 0.76);
        const spike = new THREE.Mesh(spikeGeo, ironMat);
        spike.position.set(0, roofY + roofHeight + 0.16, sz);
        grp.add(spike);
      }
    }
  },

  _getGymSignMaterial(roofColor, accentColor) {
    const key = `gymSign:${roofColor}:${accentColor}`;
    if (this._matCache?.has(key)) return this._matCache.get(key);
    let mat;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      const roofHex = '#' + new THREE.Color(roofColor).getHexString();
      const accentHex = '#' + new THREE.Color(accentColor).getHexString();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 96);

      ctx.strokeStyle = roofHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 248, 88);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.strokeRect(11, 11, 234, 74);

      // Stylized Gym Joeball/Badge crest emblem on the left
      ctx.fillStyle = roofHex;
      ctx.beginPath();
      ctx.arc(54, 48, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(54, 48, 20, 0, Math.PI);
      ctx.fill();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(33, 48);
      ctx.lineTo(75, 48);
      ctx.stroke();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(54, 48, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('J', 54, 49);

      // Bold "GYM" typography
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GYM', 162, 50);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      mat = new THREE.MeshBasicMaterial({ map: tex });
    } else {
      mat = this._stdMat(roofColor, { emissive: roofColor, emissiveIntensity: 0.65 });
    }
    this._matCache?.set(key, mat);
    return mat;
  },

  _getHippedRoofGeo(ridgeRatioX = 0.28, ridgeRatioZ = 0.04) {
    return this._cachedGeo(`bldg:hipped:${ridgeRatioX}:${ridgeRatioZ}`, () => {
      const bx = 0.5;
      const bz = 0.5;
      const rx = ridgeRatioX;
      const rz = ridgeRatioZ;
      const b0 = [-bx, 0, bz];
      const b1 = [bx, 0, bz];
      const b2 = [bx, 0, -bz];
      const b3 = [-bx, 0, -bz];
      const t0 = [-rx, 1, rz];
      const t1 = [rx, 1, rz];
      const t2 = [rx, 1, -rz];
      const t3 = [-rx, 1, -rz];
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
  },
};
