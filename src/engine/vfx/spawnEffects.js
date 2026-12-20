/**
 * VfxManager: procedural GPU mesh effects (shockwave, beam, lightning, slash, aura, projectile,
 * dome, ground crack). Method text moved verbatim out of ../vfx.js; installed on
 * VfxManager.prototype by ../vfx.js via installMethods (`this` is the VfxManager).
 * This holder class is never instantiated.
 */
import * as THREE from 'three';
import {
  _tmpColor,
  _tmpVecA,
  _tmpVecB,
  resolvePalette,
  toColor,
  toVec3,
  X_AXIS,
  Y_AXIS,
  Z_AXIS,
} from './shared.js';

const _scratchColorA = new THREE.Color();
const _scratchColorB = new THREE.Color();
const _scratchColorC = new THREE.Color();

class VfxSpawnEffectsMethods {
  // ---------------------------------------------------------------------------
  // 3. New procedural GPU mesh primitives
  // ---------------------------------------------------------------------------

  spawnShockwave(origin, opts = {}) {
    if (!origin) return;
    const {
      style = 'Normal',
      color,
      secondaryColor,
      startRadius = 0.18,
      endRadius = 2.4,
      duration = 0.42,
      normal = null,
      opacity = 0.92,
      thickness = 0.32,
      hdrBoost = 1.65,
    } = opts;

    const pal = resolvePalette(style);
    const c1 = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const c2 = toColor(secondaryColor ?? pal[1], pal[1], _scratchColorB);
    const dur = Math.max(0.06, duration);

    const geo = this._geoCache.ring;
    // Reuse pooled shockwave materials: disposing one releases its GL program and the next
    // shockwave recompiled the shader (a 180-330 ms hitch on every Blizzard).
    const mat = this._acquireShockwaveMaterial({ c1, c2, opacity, thickness, hdrBoost });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x || 0, (origin.y || 0) + 0.02, origin.z || 0);
    if (normal) {
      _tmpVecB.set(normal.x || 0, normal.y || 0, normal.z || 0);
      if (_tmpVecB.lengthSq() > 1e-6) {
        _tmpVecB.normalize();
        mesh.quaternion.setFromUnitVectors(Z_AXIS, _tmpVecB);
      } else {
        mesh.rotation.x = -Math.PI * 0.5;
      }
    } else {
      mesh.rotation.x = -Math.PI * 0.5;
    }
    mesh.scale.setScalar(startRadius);
    mesh.renderOrder = 14;
    this.scene?.add(mesh);

    this.activeEffects.push({
      type: 'shockwave',
      life: dur,
      maxLife: dur,
      root: mesh,
      geometries: [],
      materials: [],
      onDestroy: () => this._releaseShockwaveMaterial(mat),
      update: (t) => {
        const ease = 1 - Math.pow(1 - t, 3);
        const rad = startRadius + (endRadius - startRadius) * ease;
        mesh.scale.setScalar(rad);
        mat.uniforms.uProgress.value = t;
      },
    });
  }

  spawnBeam(fromPos, toPos, opts = {}) {
    if (!fromPos || !toPos) return;
    const {
      style = 'Fire',
      color,
      coreColor = 0xffffff,
      radius = 0.22,
      duration = 0.48,
      helixCount = 2,
      pulseSpeed = 14,
      hdrBoost = 1.85,
    } = opts;

    const from = toVec3(fromPos, new THREE.Vector3());
    const to = toVec3(toPos, _tmpVecA);
    const dir = new THREE.Vector3().subVectors(to, from);
    const rawLen = dir.length();
    const len = Math.max(0.25, rawLen);
    if (rawLen < 1e-6) dir.set(0, 0, -1);
    else dir.divideScalar(rawLen);

    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const cSec = toColor(pal[1], pal[1], _scratchColorB);
    const cCore = toColor(coreColor, 0xffffff, _scratchColorC);
    const dur = Math.max(0.08, duration);

    const group = new THREE.Group();
    group.position.copy(from);
    group.quaternion.setFromUnitVectors(Y_AXIS, dir);
    group.renderOrder = 15;

    const geometries = [];
    const materials = [];

    // 1. Inner white-hot hexagonal prism core
    const coreMat = this._acquireBeamCoreMaterial({ cCore, hdrBoost, pulseSpeed });
    const coreMesh = new THREE.Mesh(this._geoCache.beamCoreCyl, coreMat);
    coreMesh.scale.set(radius, len, radius);
    group.add(coreMesh);

    // 2. Outer 6-sided hexagonal faceted prism sheath with quantized cel chevrons
    const outerMat = this._acquireBeamOuterMaterial({ cMain, cSec, hdrBoost, pulseSpeed });
    const outerMesh = new THREE.Mesh(this._geoCache.beamOuterCyl, outerMat);
    outerMesh.scale.set(radius, len, radius);
    group.add(outerMesh);

    // 3. Angular 4-sided diamond-section helix tubes
    const helixGroup = new THREE.Group();
    const hCount = Math.max(0, Math.min(4, Math.round(helixCount)));
    const helixMat = new THREE.MeshBasicMaterial({
      color: cSec,
      transparent: true,
      opacity: 0.95,
    });
    materials.push(helixMat);

    for (let h = 0; h < hCount; h++) {
      const tubeMesh = new THREE.Mesh(this._geoCache.beamHelixTube, helixMat);
      tubeMesh.rotation.y = (h / Math.max(1, hCount)) * Math.PI * 2;
      helixGroup.add(tubeMesh);
    }
    helixGroup.scale.set(radius, len, radius);
    group.add(helixGroup);

    // 4. Faceted Icosahedron muzzle & impact poly-spheres + rotating wireframe accents
    const orbRad = radius * 1.35;
    const orbMat = this._acquireBeamOrbMaterial({ cCore, cMain, hdrBoost });
    const edgeMat = new THREE.LineBasicMaterial({
      color: _tmpColor.copy(cCore).multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });

    const muzzleOrb = new THREE.Mesh(this._geoCache.icosa0, orbMat);
    muzzleOrb.scale.setScalar(orbRad);
    const impactOrb = new THREE.Mesh(this._geoCache.icosa0, orbMat);
    impactOrb.position.set(0, len, 0);
    impactOrb.scale.setScalar(orbRad * 1.3);

    const muzzleEdges = new THREE.LineSegments(this._geoCache.icosa0Edges, edgeMat);
    muzzleEdges.scale.setScalar(orbRad * 1.18);
    const impactEdges = new THREE.LineSegments(this._geoCache.icosa0Edges, edgeMat);
    impactEdges.position.set(0, len, 0);
    impactEdges.scale.setScalar(orbRad * 1.52);

    group.add(muzzleOrb);
    group.add(impactOrb);
    group.add(muzzleEdges);
    group.add(impactEdges);
    materials.push(edgeMat);

    this.scene?.add(group);
    this.spawnLightFlash(to, pal[0], { intensity: 6.5, distance: 9.0, duration: dur });

    let sparkAccum = 0;
    this.activeEffects.push({
      type: 'beam',
      life: dur,
      maxLife: dur,
      root: group,
      geometries,
      materials,
      onDestroy: () => {
        this._releaseBeamCoreMaterial(coreMat);
        this._releaseBeamOuterMaterial(outerMat);
        this._releaseBeamOrbMaterial(orbMat);
      },
      update: (t, dt, elapsed) => {
        const rampIn = Math.min(1, t / 0.14);
        const rampOut = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;
        const env = rampIn * rampOut;
        const pulse = 1 + 0.12 * Math.sin(elapsed * pulseSpeed * 1.8);

        coreMesh.scale.set(env * pulse * radius, len, env * pulse * radius);
        outerMesh.scale.set(env * pulse * radius, len, env * pulse * radius);
        helixGroup.scale.set(env * radius, len, env * radius);
        helixGroup.rotation.y += dt * pulseSpeed * 0.75;

        muzzleOrb.scale.setScalar(env * pulse * orbRad);
        muzzleOrb.rotation.y += dt * 4.2;
        impactOrb.scale.setScalar(env * pulse * orbRad * 1.32);
        impactOrb.rotation.y -= dt * 4.6;

        muzzleEdges.scale.setScalar(env * pulse * orbRad * 1.18);
        muzzleEdges.rotation.y -= dt * 6.5;
        muzzleEdges.rotation.x += dt * 3.2;
        impactEdges.scale.setScalar(env * pulse * orbRad * 1.54);
        impactEdges.rotation.y += dt * 7.2;
        impactEdges.rotation.z -= dt * 3.6;

        coreMat.uniforms.uTime.value = elapsed;
        coreMat.uniforms.uFade.value = env;
        outerMat.uniforms.uTime.value = elapsed;
        outerMat.uniforms.uFade.value = env;
        helixMat.opacity = env * 0.95;
        orbMat.uniforms.uFade.value = env;
        edgeMat.opacity = env * 0.95;

        sparkAccum += dt * 42;
        if (sparkAccum >= 1) {
          const n = Math.min(4, Math.floor(sparkAccum));
          sparkAccum -= n;
          const frac = Math.random();
          _tmpVecB.copy(from).addScaledVector(dir, frac * len);
          this.spawnParticles({
            origin: _tmpVecB,
            style,
            count: n,
            speed: 2.8,
            spread: 1.0,
            life: 0.24,
            size: 0.22,
            sizeEnd: 0.03,
            gravity: 1.2,
            drag: 2.5,
            layer: 'spark',
            upward: 0.4,
            radius: radius * 0.8,
            hdrBoost: hdrBoost,
          });
        }
      },
    });
  }

  spawnLightning(fromPos, toPos, opts = {}) {
    if (!fromPos || !toPos) return;
    const {
      style = 'Electric',
      color = 0xfef08a,
      coreColor = 0xffffff,
      branches = 3,
      segments = 12,
      jitter = 0.38,
      width = 0.09,
      duration = 0.38,
      hdrBoost = 2.1,
    } = opts;

    const from = toVec3(fromPos, new THREE.Vector3());
    const to = toVec3(toPos, new THREE.Vector3());
    const pal = resolvePalette(style);
    const cOuter = toColor(color ?? pal[0], 0xfef08a, _scratchColorA);
    const cCore = toColor(coreColor, 0xffffff, _scratchColorB);
    const segCount = Math.max(3, Math.round(segments));
    const branchCount = Math.max(0, Math.min(8, Math.round(branches)));
    const branchSegs = Math.max(2, Math.floor(segCount * 0.5));
    const dur = Math.max(0.08, duration);

    // Pre-allocate crossed-quad ribbon geometry for main bolt + branch forks
    const totalSubSegs = segCount + branchCount * branchSegs;
    const vertCount = totalSubSegs * 8; // 2 crossed quads * 4 verts per sub-segment
    const indexCount = totalSubSegs * 12; // 2 quads * 2 tris * 3 indices
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = new Uint16Array(indexCount);

    for (let s = 0; s < totalSubSegs; s++) {
      const vBase = s * 8;
      const iBase = s * 12;
      // Quad A
      uvs[(vBase + 0) * 2 + 0] = 0; uvs[(vBase + 0) * 2 + 1] = 0;
      uvs[(vBase + 1) * 2 + 0] = 1; uvs[(vBase + 1) * 2 + 1] = 0;
      uvs[(vBase + 2) * 2 + 0] = 1; uvs[(vBase + 2) * 2 + 1] = 1;
      uvs[(vBase + 3) * 2 + 0] = 0; uvs[(vBase + 3) * 2 + 1] = 1;
      indices[iBase + 0] = vBase + 0; indices[iBase + 1] = vBase + 1; indices[iBase + 2] = vBase + 2;
      indices[iBase + 3] = vBase + 0; indices[iBase + 4] = vBase + 2; indices[iBase + 5] = vBase + 3;
      // Quad B (orthogonal)
      uvs[(vBase + 4) * 2 + 0] = 0; uvs[(vBase + 4) * 2 + 1] = 0;
      uvs[(vBase + 5) * 2 + 0] = 1; uvs[(vBase + 5) * 2 + 1] = 0;
      uvs[(vBase + 6) * 2 + 0] = 1; uvs[(vBase + 6) * 2 + 1] = 1;
      uvs[(vBase + 7) * 2 + 0] = 0; uvs[(vBase + 7) * 2 + 1] = 1;
      indices[iBase + 6] = vBase + 4; indices[iBase + 7] = vBase + 5; indices[iBase + 8] = vBase + 6;
      indices[iBase + 9] = vBase + 4; indices[iBase + 10] = vBase + 6; indices[iBase + 11] = vBase + 7;
    }

    const dir = _tmpVecA.subVectors(to, from);
    const rawLen = dir.length();
    const totalLen = Math.max(0.2, rawLen);
    const dirNorm = new THREE.Vector3(0, 1, 0);
    if (rawLen >= 1e-6) dirNorm.copy(dir).divideScalar(rawLen);
    const refUp = Math.abs(dirNorm.y) > 0.9 ? X_AXIS : Y_AXIS;
    const basisU = new THREE.Vector3().crossVectors(dirNorm, refUp).normalize();
    const basisV = new THREE.Vector3().crossVectors(dirNorm, basisU).normalize();

    const mainPts = Array.from({ length: segCount + 1 }, () => new THREE.Vector3());
    const branchPts = Array.from({ length: branchSegs + 1 }, () => new THREE.Vector3());
    const segDir = new THREE.Vector3();
    const sideA = new THREE.Vector3();
    const sideB = new THREE.Vector3();

    const writeSegRibbon = (segCursor, p0, p1, halfW0, halfW1) => {
      segDir.subVectors(p1, p0);
      if (segDir.lengthSq() < 1e-8) segDir.copy(dirNorm);
      else segDir.normalize();
      const perpRef = Math.abs(segDir.y) > 0.9 ? X_AXIS : Y_AXIS;
      sideA.crossVectors(segDir, perpRef).normalize();
      sideB.crossVectors(segDir, sideA).normalize();

      const base = segCursor * 8 * 3;
      // Quad A (along sideA)
      positions[base + 0] = p0.x - sideA.x * halfW0; positions[base + 1] = p0.y - sideA.y * halfW0; positions[base + 2] = p0.z - sideA.z * halfW0;
      positions[base + 3] = p0.x + sideA.x * halfW0; positions[base + 4] = p0.y + sideA.y * halfW0; positions[base + 5] = p0.z + sideA.z * halfW0;
      positions[base + 6] = p1.x + sideA.x * halfW1; positions[base + 7] = p1.y + sideA.y * halfW1; positions[base + 8] = p1.z + sideA.z * halfW1;
      positions[base + 9] = p1.x - sideA.x * halfW1; positions[base + 10] = p1.y - sideA.y * halfW1; positions[base + 11] = p1.z - sideA.z * halfW1;
      // Quad B (along sideB)
      positions[base + 12] = p0.x - sideB.x * halfW0; positions[base + 13] = p0.y - sideB.y * halfW0; positions[base + 14] = p0.z - sideB.z * halfW0;
      positions[base + 15] = p0.x + sideB.x * halfW0; positions[base + 16] = p0.y + sideB.y * halfW0; positions[base + 17] = p0.z + sideB.z * halfW0;
      positions[base + 18] = p1.x + sideB.x * halfW1; positions[base + 19] = p1.y + sideB.y * halfW1; positions[base + 20] = p1.z + sideB.z * halfW1;
      positions[base + 21] = p1.x - sideB.x * halfW1; positions[base + 22] = p1.y - sideB.y * halfW1; positions[base + 23] = p1.z - sideB.z * halfW1;
    };

    const regenerateBolts = () => {
      for (let i = 0; i <= segCount; i++) {
        const frac = i / segCount;
        mainPts[i].lerpVectors(from, to, frac);
        if (i > 0 && i < segCount) {
          const env = Math.sin(frac * Math.PI);
          const ju = (Math.random() - 0.5) * 2 * jitter * env;
          const jv = (Math.random() - 0.5) * 2 * jitter * env;
          mainPts[i].addScaledVector(basisU, ju).addScaledVector(basisV, jv);
        }
      }

      let cursor = 0;
      for (let i = 0; i < segCount; i++) {
        const t0 = i / segCount;
        const t1 = (i + 1) / segCount;
        const w0 = width * (0.75 + 0.35 * Math.sin(t0 * Math.PI));
        const w1 = width * (0.75 + 0.35 * Math.sin(t1 * Math.PI));
        writeSegRibbon(cursor++, mainPts[i], mainPts[i + 1], w0, w1);
      }

      for (let b = 0; b < branchCount; b++) {
        const startIdx = 1 + Math.floor(Math.random() * Math.max(1, segCount - 2));
        const startPt = mainPts[startIdx];
        const branchDir = _tmpVecA
          .copy(dirNorm)
          .addScaledVector(basisU, (Math.random() - 0.5) * 1.9)
          .addScaledVector(basisV, (Math.random() - 0.5) * 1.9)
          .normalize();
        const branchLen = totalLen * (0.24 + Math.random() * 0.28);
        const endPt = _tmpVecB.copy(startPt).addScaledVector(branchDir, branchLen);

        for (let k = 0; k <= branchSegs; k++) {
          const bf = k / branchSegs;
          branchPts[k].lerpVectors(startPt, endPt, bf);
          if (k > 0) {
            const j = jitter * 0.55 * bf;
            branchPts[k]
              .addScaledVector(basisU, (Math.random() - 0.5) * j)
              .addScaledVector(basisV, (Math.random() - 0.5) * j);
          }
        }

        for (let k = 0; k < branchSegs; k++) {
          const w0 = width * 0.6 * (1 - k / branchSegs);
          const w1 = width * 0.6 * (1 - (k + 1) / branchSegs);
          writeSegRibbon(cursor++, branchPts[k], branchPts[k + 1], Math.max(0.01, w0), Math.max(0.005, w1));
        }
      }
    };

    regenerateBolts();

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));

    const mat = this._acquireLightningMaterial({ cOuter, cCore, hdrBoost });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 16;
    this.scene?.add(mesh);

    this.spawnLightFlash(to, pal[0], { intensity: 7.0, distance: 9.5, duration: Math.min(0.3, dur) });

    let flickerTimer = 0;
    this.activeEffects.push({
      type: 'lightning',
      life: dur,
      maxLife: dur,
      root: mesh,
      geometries: [geo],
      materials: [],
      onDestroy: () => this._releaseLightningMaterial(mat),
      update: (t, dt) => {
        flickerTimer += dt;
        if (flickerTimer >= 0.045) {
          flickerTimer %= 0.045;
          regenerateBolts();
          posAttr.needsUpdate = true;
        }
        const flicker = 0.72 + 0.28 * Math.sin(t * 58.0);
        const fade = Math.pow(Math.max(0, 1 - t), 0.75) * flicker;
        mat.uniforms.uFade.value = fade;
      },
    });
  }

  spawnSlash(centerPos, opts = {}) {
    if (!centerPos) return;
    const {
      style = 'Normal',
      color,
      coreColor = 0xffffff,
      count = 2,
      radius = 0.95,
      duration = 0.34,
      spreadAngle = 0.65,
      hdrBoost = 1.8,
    } = opts;

    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const cCore = toColor(coreColor, 0xffffff, _scratchColorB);
    const dur = Math.max(0.08, duration);
    const slashCount = Math.max(1, Math.min(5, Math.round(count)));

    const group = new THREE.Group();
    group.position.set(centerPos.x || 0, centerPos.y || 0, centerPos.z || 0);
    group.renderOrder = 15;

    const geometries = [];
    const materials = [];
    const arcs = [];

    for (let i = 0; i < slashCount; i++) {
      const mat = this._acquireSlashMaterial({ cMain, cCore, hdrBoost });

      const mesh = new THREE.Mesh(this._geoCache.slashArc, mat);
      const sign = i % 2 === 0 ? 1 : -1;
      const offsetFrac = slashCount > 1 ? (i / (slashCount - 1) - 0.5) : 0;
      mesh.rotation.set(
        sign * spreadAngle + (Math.random() - 0.5) * 0.22,
        offsetFrac * 0.95 + Math.random() * 0.4,
        sign * (0.35 + offsetFrac * 0.45)
      );
      mesh.scale.setScalar(radius * 0.88);
      group.add(mesh);
      arcs.push({ mesh, mat, delay: i * 0.12 });
    }

    this.scene?.add(group);

    this.spawnParticles({
      origin: centerPos,
      style,
      count: 10 + slashCount * 4,
      speed: 4.5,
      spread: 1.05,
      life: dur * 0.95,
      size: 0.22,
      sizeEnd: 0.03,
      gravity: 1.4,
      drag: 2.2,
      layer: 'spark',
      upward: 0.5,
      radius: radius * 0.35,
      hdrBoost,
    });

    this.activeEffects.push({
      type: 'slash',
      life: dur,
      maxLife: dur,
      root: group,
      geometries,
      materials,
      onDestroy: () => {
        for (const arc of arcs) {
          this._releaseSlashMaterial(arc.mat);
        }
      },
      update: (t) => {
        for (const arc of arcs) {
          const localT = Math.max(0, Math.min(1, (t - arc.delay) / Math.max(0.25, 1 - arc.delay)));
          arc.mat.uniforms.uProgress.value = localT;
          arc.mesh.scale.setScalar(radius * (0.88 + 0.22 * localT));
        }
      },
    });
  }

  spawnAuraPillar(origin, opts = {}) {
    if (!origin) return;
    const {
      style = 'Heal',
      color,
      secondaryColor,
      radius = 0.95,
      height = 2.1,
      duration = 0.72,
      direction = 'up',
      rings = 3,
      hdrBoost = 1.55,
    } = opts;

    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const cSec = toColor(secondaryColor ?? pal[1], pal[1], _scratchColorB);
    const dur = Math.max(0.1, duration);
    const dirSign = direction === 'down' ? -1 : 1;

    const group = new THREE.Group();
    group.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    group.renderOrder = 13;

    const geometries = [];
    const materials = [];

    const ringCount = Math.max(0, Math.min(6, Math.round(rings)));
    const ringGeo = this._geoCache.torusRing;

    const ringItems = [];
    for (let i = 0; i < ringCount; i++) {
      const baseCol = i % 2 === 0 ? cSec : cMain;
      const rMat = new THREE.MeshBasicMaterial({
        color: baseCol,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      rMesh.scale.setScalar(radius * 0.98);
      group.add(rMesh);
      materials.push(rMat);
      ringItems.push({ mesh: rMesh, mat: rMat, offset: i / Math.max(1, ringCount), dir: i % 2 === 0 ? 1 : -1 });
    }

    this.scene?.add(group);

    this.activeEffects.push({
      type: 'auraPillar',
      life: dur,
      maxLife: dur,
      root: group,
      geometries,
      materials,
      update: (t, dt) => {
        const fade = Math.sin(t * Math.PI);
        for (const ring of ringItems) {
          const rt = (t * 1.15 + ring.offset) % 1;
          const yFrac = direction === 'down' ? 1 - rt : rt;
          ring.mesh.position.y = yFrac * height * 0.55;
          ring.mesh.rotation.y += dt * 1.8 * ring.dir;
          const s = 0.88 + 0.3 * rt;
          ring.mesh.scale.setScalar(radius * 0.98 * s);
          ring.mat.opacity = Math.sin(rt * Math.PI) * fade * 0.85;
        }
      },
    });
  }

  spawnProjectile(fromPos, toPos, opts = {}) {
    if (!fromPos || !toPos) return;
    const {
      style = 'Fire',
      color,
      size = 0.22,
      arcHeight = 0.55,
      duration = 0.34,
      trailRate = 45,
      shape = 'orb',
      spin = 8,
      count = 1,
      stagger = 0.05,
      spread = 0.28,
      hdrBoost = 1.75,
      onImpact = null,
    } = opts;

    const from = toVec3(fromPos, _tmpVecA);
    const to = toVec3(toPos, _tmpVecB);
    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const cCore = toColor(pal[2], 0xffffff, _scratchColorB);
    const projCount = Math.max(1, Math.round(count));
    const dur = Math.max(0.06, duration);

    for (let idx = 0; idx < projCount; idx++) {
      const delay = idx * Math.max(0, stagger);
      const startPos = from.clone();
      const endPos = to.clone();
      if (projCount > 1 && spread > 0) {
        startPos.x += (Math.random() - 0.5) * spread;
        startPos.y += (Math.random() - 0.5) * spread * 0.6;
        startPos.z += (Math.random() - 0.5) * spread;
        endPos.x += (Math.random() - 0.5) * spread;
        endPos.y += (Math.random() - 0.5) * spread * 0.6;
        endPos.z += (Math.random() - 0.5) * spread;
      }

      const geometries = [];
      const materials = [];
      const group = new THREE.Group();
      group.position.copy(startPos);
      group.visible = delay === 0;
      group.renderOrder = 14;

      let counterShell = null;
      let pooledMat = null;
      if (shape === 'boulder') {
        const mat = new THREE.MeshLambertMaterial({
          color: cMain,
          flatShading: true,
        });
        const mesh = new THREE.Mesh(this._geoCache.dodeca0, mat);
        mesh.scale.setScalar(size * 1.15);
        group.add(mesh);
        materials.push(mat);
      } else if (shape === 'shard') {
        const mat = new THREE.MeshBasicMaterial({
          color: cMain,
          transparent: true,
          opacity: 0.95,
        });
        const mesh = new THREE.Mesh(this._geoCache.octa0, mat);
        mesh.scale.set(size * 0.55, size * 0.55, size * 1.75);
        group.add(mesh);
        materials.push(mat);
      } else if (shape === 'star') {
        const mat = new THREE.MeshBasicMaterial({
          color: cMain,
        });
        const mesh = new THREE.Mesh(this._geoCache.star, mat);
        mesh.scale.setScalar(size);
        group.add(mesh);
        materials.push(mat);
      } else if (shape === 'leaf') {
        const mat = new THREE.MeshLambertMaterial({
          color: cMain,
          emissive: cMain,
          emissiveIntensity: 0.35,
          flatShading: true,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(this._geoCache.leaf, mat);
        mesh.scale.setScalar(size);
        group.add(mesh);
        materials.push(mat);
      } else if (shape === 'bubble') {
        const mat = this._acquireProjectileOrbMaterial({ cMain, cCore, hdrBoost });
        pooledMat = mat;
        const edgeMat = new THREE.LineBasicMaterial({
          color: _tmpColor.copy(cCore).multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          toneMapped: false,
        });
        const mesh = new THREE.Mesh(this._geoCache.icosa0, mat);
        mesh.scale.setScalar(size);
        mesh.add(new THREE.LineSegments(this._geoCache.icosa0Edges, edgeMat));
        group.add(mesh);
        materials.push(edgeMat);
      } else {
        // 'orb' default: faceted Icosahedron core + counter-rotating Octahedron shell + crisp edges
        const coreMat = new THREE.MeshBasicMaterial({
          color: cCore,
        });
        const shellMat = new THREE.MeshBasicMaterial({
          color: cMain,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        });
        const edgeMat = new THREE.LineBasicMaterial({
          color: _tmpColor.copy(cCore).multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          toneMapped: false,
        });
        const coreMesh = new THREE.Mesh(this._geoCache.icosa0, coreMat);
        coreMesh.scale.setScalar(size * 0.85);
        counterShell = new THREE.Mesh(this._geoCache.octa0, shellMat);
        counterShell.scale.setScalar(size * 1.2);
        counterShell.add(new THREE.LineSegments(this._geoCache.octa0Edges, edgeMat));
        group.add(coreMesh);
        group.add(counterShell);
        materials.push(coreMat, shellMat, edgeMat);
      }

      this.scene?.add(group);

      const totalLife = delay + dur;
      let elapsedFlight = 0;
      let trailAccum = 0;
      let impacted = false;
      const prevPos = startPos.clone();

      this.activeEffects.push({
        type: 'projectile',
        life: totalLife,
        maxLife: totalLife,
        root: group,
        geometries,
        materials,
        onDestroy: pooledMat ? () => this._releaseProjectileOrbMaterial(pooledMat) : undefined,
        update: (_t, dt) => {
          elapsedFlight += dt;
          if (elapsedFlight < delay) {
            group.visible = false;
            return;
          }
          group.visible = true;
          const ft = Math.min(1, (elapsedFlight - delay) / dur);

          prevPos.copy(group.position);
          group.position.lerpVectors(startPos, endPos, ft);
          group.position.y += 4 * arcHeight * ft * (1 - ft);

          if (shape === 'shard' || shape === 'leaf') {
            _tmpVecA.subVectors(group.position, prevPos);
            if (_tmpVecA.lengthSq() > 1e-6) {
              group.lookAt(group.position.x + _tmpVecA.x, group.position.y + _tmpVecA.y, group.position.z + _tmpVecA.z);
            }
            if (shape === 'leaf') {
              group.rotateZ(elapsedFlight * spin);
            }
          } else {
            group.rotation.x += spin * dt;
            group.rotation.y += spin * 1.25 * dt;
            if (counterShell) {
              counterShell.rotation.x -= spin * 1.7 * dt;
              counterShell.rotation.y -= spin * 2.2 * dt;
            }
          }

          if (trailRate > 0) {
            trailAccum += dt * trailRate;
            if (trailAccum >= 1) {
              const n = Math.min(4, Math.floor(trailAccum));
              trailAccum -= n;
              this.spawnParticles({
                origin: group.position,
                style,
                count: n,
                speed: 0.9,
                spread: 0.7,
                life: 0.28,
                size: size * 1.15,
                sizeEnd: 0.02,
                gravity: shape === 'boulder' ? 1.5 : -0.3,
                drag: 2.0,
                layer: shape === 'boulder' ? 'smoke' : 'glow',
                upward: 0.15,
                radius: size * 0.35,
                hdrBoost: hdrBoost * 0.9,
              });
            }
          }

          if (ft >= 1 && !impacted) {
            impacted = true;
            if (typeof onImpact === 'function') {
              onImpact(endPos.clone());
            }
          }
        },
        onExpire: () => {
          if (!impacted && typeof onImpact === 'function') {
            impacted = true;
            onImpact(endPos.clone());
          }
        },
      });
    }
  }

  spawnDome(origin, opts = {}) {
    if (!origin) return;
    const {
      style = 'Psychic',
      color,
      startRadius = 0.25,
      endRadius = 1.8,
      duration = 0.5,
      hexPattern = false,
      opacity = 0.85,
      hdrBoost = 1.65,
    } = opts;

    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], _scratchColorA);
    const cSec = toColor(pal[1], pal[1], _scratchColorB);
    const dur = Math.max(0.08, duration);

    const geo = this._geoCache.icosa1;
    const mat = this._acquireDomeMaterial({ cMain, cSec, opacity, hexPattern, hdrBoost });

    const edgeGeo = this._geoCache.icosa1Edges;
    const edgeMat = new THREE.LineBasicMaterial({
      color: _tmpColor.copy(cSec).multiplyScalar(Math.min(1.42, hdrBoost * 0.82)),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });

    const group = new THREE.Group();
    group.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    group.scale.setScalar(startRadius);
    group.renderOrder = 14;

    const facetMesh = new THREE.Mesh(geo, mat);
    const wireMesh = new THREE.LineSegments(edgeGeo, edgeMat);
    wireMesh.scale.setScalar(1.004);
    group.add(facetMesh);
    group.add(wireMesh);
    this.scene?.add(group);

    this.activeEffects.push({
      type: 'dome',
      life: dur,
      maxLife: dur,
      root: group,
      geometries: [],
      materials: [edgeMat],
      onDestroy: () => this._releaseDomeMaterial(mat),
      update: (t) => {
        const ease = endRadius < startRadius ? t * t : 1 - Math.pow(1 - t, 2.5);
        const rad = startRadius + (endRadius - startRadius) * ease;
        group.scale.setScalar(rad);
        group.rotation.y += 0.015;
        mat.uniforms.uProgress.value = t;
        edgeMat.opacity = Math.min(1, opacity * Math.pow(Math.sin(Math.min(1, Math.max(0, t)) * Math.PI), 0.65));
      },
    });
  }

  spawnGroundCrack(origin, opts = {}) {
    if (!origin) return;
    const {
      style = 'Ground',
      color,
      radius = 1.6,
      duration = 0.68,
      spikes = 8,
      hdrBoost = 1.4,
    } = opts;

    const pal = resolvePalette(style);
    const cGlow = toColor(color ?? pal[1], pal[1], _scratchColorA);
    const cRock = toColor(pal[0], 0x78716c, _scratchColorB);
    const dur = Math.max(0.14, duration);
    const spikeCount = Math.max(3, Math.min(16, Math.round(spikes)));

    const group = new THREE.Group();
    group.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    group.renderOrder = 11;

    const geometries = [];
    const materials = [];

    // Glowing fissure star on ground
    const crackMat = this._acquireGroundCrackMaterial({ cGlow, spikeCount, hdrBoost });
    const crackMesh = new THREE.Mesh(this._geoCache.unitPlane, crackMat);
    crackMesh.scale.set(radius, 1, radius);
    crackMesh.position.y = 0.03;
    group.add(crackMesh);

    // Erupting 3D jagged earth/rock spikes
    const spikeMat = new THREE.MeshLambertMaterial({
      color: cRock,
      emissive: cGlow,
      emissiveIntensity: 0.25,
      flatShading: true,
    });
    materials.push(spikeMat);

    const spikeObjs = [];
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const dist = radius * (0.28 + Math.random() * 0.52);
      const spike = new THREE.Mesh(this._geoCache.unitSpikeCone, spikeMat);
      spike.position.set(Math.cos(a) * dist, -0.05, Math.sin(a) * dist);
      spike.rotation.set(
        (Math.random() - 0.5) * 0.35,
        a,
        -0.28 - Math.random() * 0.22
      );
      const scaleXZ = 0.7 + Math.random() * 0.65;
      const targetScaleY = 0.75 + Math.random() * 0.85;
      spike.scale.set(scaleXZ * radius, 0.01, scaleXZ * radius);
      group.add(spike);
      spikeObjs.push({ mesh: spike, scaleXZ, targetScaleY, delay: Math.random() * 0.1 });
    }

    this.scene?.add(group);

    this.spawnParticles({
      origin,
      style,
      count: 10,
      speed: 2.2,
      spread: 1.0,
      life: dur * 0.85,
      size: 0.45,
      sizeEnd: 1.15,
      gravity: -0.35,
      drag: 1.8,
      layer: 'smoke',
      upward: 0.65,
      radius: radius * 0.55,
      hdrBoost: 1.0,
    });
    this.spawnParticles({
      origin,
      style,
      count: 12,
      speed: 4.0,
      spread: 1.0,
      life: dur * 0.85,
      size: 0.9,
      sizeEnd: 0.25,
      gravity: 9.0,
      drag: 0.7,
      layer: 'shard',
      upward: 2.6,
      radius: radius * 0.45,
      hdrBoost: 1.15,
    });

    this.activeEffects.push({
      type: 'groundCrack',
      life: dur,
      maxLife: dur,
      root: group,
      geometries,
      materials,
      onDestroy: () => this._releaseGroundCrackMaterial(crackMat),
      update: (t) => {
        crackMat.uniforms.uProgress.value = t;
        spikeMat.emissiveIntensity = 0.35 * Math.max(0, 1 - t);
        for (const s of spikeObjs) {
          const lt = Math.max(0, Math.min(1, (t - s.delay) / Math.max(0.2, 1 - s.delay)));
          let sy;
          if (lt < 0.22) {
            sy = (lt / 0.22);
          } else if (lt < 0.62) {
            sy = 1.0;
          } else {
            sy = Math.max(0.01, 1 - (lt - 0.62) / 0.38);
          }
          s.mesh.scale.set(
            s.scaleXZ * radius,
            Math.max(0.01, sy * s.targetScaleY * radius),
            s.scaleXZ * radius
          );
        }
      },
    });
  }

  spawnLightFlash(origin, colorHex = 0xffffff, opts = {}) {
    return;
  }
}

export { VfxSpawnEffectsMethods };
