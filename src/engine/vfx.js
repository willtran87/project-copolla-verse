import * as THREE from 'three';
import { warmupSceneGpu } from './gpuWarmup.js';
import {
  createCrescentSlashGeometry,
  createCrossedSparkGeometry,
  createLeafProjectileGeometry,
  createStarProjectileGeometry,
} from './vfx/geometry.js';
import { installMethods } from './vfx/installMethods.js';
import {
  makeBeamCoreMaterial,
  makeBeamOrbMaterial,
  makeBeamOuterMaterial,
  makeDomeMaterial,
  makeGroundCrackMaterial,
  makeLightningMaterial,
  makeProjectileOrbMaterial,
  makeShockwaveMaterial,
  makeSlashMaterial,
  makeSparkMaterial,
} from './vfx/materials.js';
import {
  _tmpColor,
  _tmpColorB,
  _tmpDummy,
  _tmpQuat,
  _tmpVecA,
  _tmpVecB,
  _tmpVecC,
  _tmpVecD,
  defaultGravityForStyle,
  GLOW_CAPACITY,
  resolvePalette,
  SHARD_CAPACITY,
  SMOKE_CAPACITY,
  SPARK_CAPACITY,
  toColor,
  toVec3,
  Z_AXIS,
} from './vfx/shared.js';
import { VfxSpawnEffectsMethods } from './vfx/spawnEffects.js';

export { VFX_COLORS } from './vfx/shared.js';

export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.elapsed = 0;
    this.activeEffects = [];
    this._poolActiveCount = { glow: 0, smoke: 0, spark: 0, shard: 0 };
    this._shaderMatPools = new Map();

    this._initSharedAssets();
    this._initGlowPool();
    this._initSmokePool();
    this._initSparkPool();
    this._initShardPool();
    this._initLightPool();
  }

  _initSharedAssets() {
    const beamCoreCyl = new THREE.CylinderGeometry(0.28, 0.28, 1.0, 6, 1, true).toNonIndexed();
    beamCoreCyl.translate(0, 0.5, 0);
    beamCoreCyl.computeVertexNormals();

    const beamOuterCyl = new THREE.CylinderGeometry(0.85, 1.08, 1.0, 6, 1, true).toNonIndexed();
    beamOuterCyl.translate(0, 0.5, 0);
    beamOuterCyl.computeVertexNormals();

    const helixPts = [];
    const helixSteps = 10;
    const helixR = 1.38;
    const turns = 2.4;
    for (let s = 0; s <= helixSteps; s++) {
      const frac = s / helixSteps;
      const ang = frac * Math.PI * 2 * turns;
      const taper = Math.sin(frac * Math.PI) * 0.45 + 0.55;
      helixPts.push(new THREE.Vector3(Math.cos(ang) * helixR * taper, frac, Math.sin(ang) * helixR * taper));
    }
    const beamHelixTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 10, 0.14, 4, false);

    const icosa0 = new THREE.IcosahedronGeometry(1, 0);
    icosa0.computeVertexNormals();
    const icosa0Edges = new THREE.EdgesGeometry(icosa0, 1);

    const icosa1 = new THREE.IcosahedronGeometry(1, 1);
    icosa1.computeVertexNormals();
    const icosa1Edges = new THREE.EdgesGeometry(icosa1, 1);

    const octa0 = new THREE.OctahedronGeometry(1, 0);
    const octa0Edges = new THREE.EdgesGeometry(octa0, 1);

    const torusRing = new THREE.TorusGeometry(1.0, 0.042, 4, 6);
    torusRing.rotateX(Math.PI * 0.5);

    const unitPlane = new THREE.PlaneGeometry(2.2, 2.2, 1, 1);
    unitPlane.rotateX(-Math.PI * 0.5);

    const unitSpikeCone = new THREE.ConeGeometry(0.14, 0.62, 5);
    unitSpikeCone.translate(0, 0.31, 0);

    this._geoCache = {
      ring: new THREE.RingGeometry(0.62, 1.0, 10),
      beamCoreCyl,
      beamOuterCyl,
      beamHelixTube,
      icosa0,
      icosa0Edges,
      icosa1,
      icosa1Edges,
      octa0,
      octa0Edges,
      dodeca0: new THREE.DodecahedronGeometry(1, 0),
      star: createStarProjectileGeometry(1.0),
      leaf: createLeafProjectileGeometry(1.0),
      slashArc: createCrescentSlashGeometry(1.0, Math.PI * 1.15, 7),
      torusRing,
      unitPlane,
      unitSpikeCone,
    };

    this._shaderAnchorGroup = new THREE.Group();
    this._shaderAnchorGroup.name = 'VfxShaderAnchors';
    this._shaderAnchorGroup.position.set(0, -9999, 0);
    this._shaderAnchorGroup.scale.setScalar(0.0001);
    this._shaderAnchorGroup.visible = false;

    const anchorMats = [
      makeShockwaveMaterial(),
      makeBeamCoreMaterial(),
      makeBeamOuterMaterial(),
      makeBeamOrbMaterial(),
      makeLightningMaterial(),
      makeSlashMaterial(),
      makeProjectileOrbMaterial(),
      makeDomeMaterial(),
      makeGroundCrackMaterial(),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }),
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, flatShading: true }),
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, flatShading: true, side: THREE.DoubleSide }),
    ];

    const anchorGeos = [
      this._geoCache.ring,
      this._geoCache.beamCoreCyl,
      this._geoCache.beamOuterCyl,
      this._geoCache.icosa0,
      this._geoCache.unitPlane,
      this._geoCache.slashArc,
      this._geoCache.icosa0,
      this._geoCache.icosa1,
      this._geoCache.unitPlane,
      this._geoCache.octa0Edges,
      this._geoCache.octa0,
      this._geoCache.unitSpikeCone,
      this._geoCache.leaf,
    ];

    for (let i = 0; i < anchorMats.length; i++) {
      const m = anchorMats[i];
      const g = anchorGeos[i];
      const obj = i === 9 ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m);
      obj.frustumCulled = false;
      this._shaderAnchorGroup.add(obj);
    }

    this._anchorMaterials = anchorMats;
    this.scene?.add(this._shaderAnchorGroup);
  }

  _createInstancedPool(geo, mat, capacity, renderOrder) {
    const slots = new Array(capacity);
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _tmpDummy.position.set(0, 0, 0);
    _tmpDummy.rotation.set(0, 0, 0);
    _tmpDummy.scale.setScalar(0);
    _tmpDummy.updateMatrix();
    _tmpColor.setHex(0xffffff);

    for (let i = 0; i < capacity; i++) {
      slots[i] = this._createPointSlot();
      mesh.setMatrixAt(i, _tmpDummy.matrix);
      mesh.setColorAt(i, _tmpColor);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.visible = false;
    this.scene?.add(mesh);
    return { slots, mesh };
  }

  _initGlowPool() {
    this.glowCapacity = GLOW_CAPACITY;
    this.glowCursor = 0;
    this.glowGeo = new THREE.OctahedronGeometry(0.15, 0);
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    const pool = this._createInstancedPool(this.glowGeo, this.glowMat, this.glowCapacity, 12);
    this.glowSlots = pool.slots;
    this.glowMesh = pool.mesh;
  }

  _initSmokePool() {
    this.smokeCapacity = SMOKE_CAPACITY;
    this.smokeCursor = 0;
    this.smokeGeo = new THREE.DodecahedronGeometry(0.22, 0);
    this.smokeMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      flatShading: true,
      transparent: true,
      opacity: 0.9,
    });
    const pool = this._createInstancedPool(this.smokeGeo, this.smokeMat, this.smokeCapacity, 10);
    this.smokeSlots = pool.slots;
    this.smokeMesh = pool.mesh;
  }

  _initSparkPool() {
    this.sparkCapacity = SPARK_CAPACITY;
    this.sparkCursor = 0;
    this.sparkGeo = createCrossedSparkGeometry();
    this.sparkMat = makeSparkMaterial();
    const pool = this._createInstancedPool(this.sparkGeo, this.sparkMat, this.sparkCapacity, 13);
    this.sparkSlots = pool.slots;
    this.sparkMesh = pool.mesh;
  }

  _initShardPool() {
    this.shardCapacity = SHARD_CAPACITY;
    this.shardCursor = 0;
    this.shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.shardMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      flatShading: true,
    });
    const pool = this._createInstancedPool(this.shardGeo, this.shardMat, this.shardCapacity, 11);
    this.shardSlots = pool.slots;
    this.shardMesh = pool.mesh;
  }

  _initLightPool() {
    this.lightPool = [];
  }

  _createPointSlot() {
    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      cx: 0,
      cz: 0,
      gravity: 0,
      drag: 0,
      swirl: 0,
      life: 0,
      maxLife: 1,
      size: 0.3,
      sizeEnd: 0.02,
      r0: 1,
      g0: 1,
      b0: 1,
      r1: 1,
      g1: 1,
      b1: 1,
      boost: 1.5,
      seed: 0,
      alphaPeak: 1.0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      sx: 1,
      sy: 1,
      sz: 1,
    };
  }

  _allocFromPool(slots, cursorName) {
    const cap = slots.length;
    const start = this[cursorName];
    for (let offset = 0; offset < cap; offset++) {
      const idx = (start + offset) % cap;
      if (!slots[idx].active) {
        this[cursorName] = (idx + 1) % cap;
        return idx;
      }
    }
    const idx = start;
    this[cursorName] = (idx + 1) % cap;
    return idx;
  }

  // ---------------------------------------------------------------------------
  // 1. Backward-compatible high-level methods
  // ---------------------------------------------------------------------------

  spawnBurst(origin, style = 'Normal', count = 24, speed = 4.2, life = 0.65) {
    if (!origin) return;
    const pos = toVec3(origin, _tmpVecA);
    const grav = defaultGravityForStyle(style);
    const safeLife = Math.max(0.08, life);
    const safeCount = Math.max(1, Math.round(count));

    this.spawnParticles({
      origin: pos,
      style,
      count: safeCount,
      speed,
      spread: 1.0,
      life: safeLife,
      size: style === 'Evolve' ? 0.38 : 0.32,
      sizeEnd: 0.03,
      gravity: grav,
      drag: 1.7,
      layer: 'glow',
      upward: grav < 0 ? 1.5 : 1.05,
      radius: 0.16,
      hdrBoost: 1.65,
    });

    this.spawnParticles({
      origin: pos,
      style,
      count: Math.max(4, Math.ceil(safeCount * 0.55)),
      speed: speed * 1.35,
      spread: 1.05,
      life: safeLife * 0.72,
      size: 0.24,
      sizeEnd: 0.04,
      gravity: grav * 0.85,
      drag: 2.2,
      layer: 'spark',
      upward: 0.9,
      radius: 0.1,
      hdrBoost: 1.8,
    });

    if (style === 'Rock' || style === 'Ground' || style === 'Ice') {
      this.spawnParticles({
        origin: pos,
        style,
        count: Math.max(4, Math.ceil(safeCount * 0.38)),
        speed: speed * 0.95,
        spread: 0.95,
        life: safeLife * 0.95,
        size: 0.85,
        sizeEnd: 0.25,
        gravity: Math.max(4.5, grav),
        drag: 0.8,
        layer: 'shard',
        upward: 1.9,
        radius: 0.14,
        hdrBoost: 1.2,
      });
    }

    if (safeCount >= 18) {
      this.spawnShockwave(pos, {
        style,
        startRadius: 0.15,
        endRadius: 1.45 + Math.min(1.1, safeCount * 0.025),
        duration: Math.min(0.45, safeLife * 0.65),
        opacity: 0.72,
        thickness: 0.28,
        hdrBoost: 1.5,
      });
      const pal = resolvePalette(style);
      this.spawnLightFlash(pos, pal[0], {
        intensity: 4.5,
        distance: 7.5,
        duration: Math.min(0.32, safeLife * 0.55),
      });
    }
  }

  spawnStream(fromPos, toPos, style = 'Fire', duration = 0.38) {
    if (!fromPos || !toPos) return;
    const from = toVec3(fromPos, _tmpVecA);
    const to = toVec3(toPos, _tmpVecB);
    const dur = Math.max(0.08, duration);
    const vel = _tmpVecC.subVectors(to, from).divideScalar(dur);

    this.spawnParticles({
      origin: from,
      style,
      count: 20,
      speed: 1.45,
      spread: 0.55,
      life: dur + 0.16,
      size: 0.36,
      sizeEnd: 0.06,
      gravity: 0.2,
      drag: 0.45,
      layer: 'glow',
      velocity: vel,
      upward: 0,
      radius: 0.12,
      hdrBoost: 1.75,
    });

    this.spawnParticles({
      origin: from,
      style,
      count: 14,
      speed: 1.3,
      spread: 0.5,
      life: dur + 0.1,
      size: 0.28,
      sizeEnd: 0.05,
      gravity: 0,
      drag: 0.35,
      layer: 'spark',
      velocity: vel,
      upward: 0,
      radius: 0.1,
      hdrBoost: 1.9,
    });

    const pal = resolvePalette(style);
    this.spawnLightFlash(from, pal[0], {
      intensity: 3.8,
      distance: 6.5,
      duration: Math.min(0.28, dur),
    });
  }

  spawnClash(centerPos, styleA = 'Fire', styleB = 'Water') {
    if (!centerPos) return;
    const center = toVec3(centerPos, _tmpVecA);
    const palA = resolvePalette(styleA);
    const palB = resolvePalette(styleB);

    this.spawnParticles({
      origin: _tmpVecB.set(center.x - 0.15, center.y, center.z),
      style: styleA,
      count: 22,
      speed: 4.5,
      spread: 0.95,
      life: 0.62,
      size: 0.34,
      sizeEnd: 0.04,
      gravity: 1.4,
      drag: 1.6,
      layer: 'glow',
      velocity: _tmpVecC.set(-1.3, 0.8, 0),
      upward: 0.4,
      hdrBoost: 1.75,
    });

    this.spawnParticles({
      origin: _tmpVecB.set(center.x + 0.15, center.y, center.z),
      style: styleB,
      count: 22,
      speed: 4.5,
      spread: 0.95,
      life: 0.62,
      size: 0.34,
      sizeEnd: 0.04,
      gravity: 1.4,
      drag: 1.6,
      layer: 'glow',
      velocity: _tmpVecC.set(1.3, 0.8, 0),
      upward: 0.4,
      hdrBoost: 1.75,
    });

    this.spawnParticles({
      origin: center,
      style: 'Evolve',
      count: 20,
      speed: 5.4,
      spread: 1.1,
      life: 0.48,
      size: 0.28,
      sizeEnd: 0.04,
      gravity: 0.4,
      drag: 1.9,
      layer: 'spark',
      upward: 1.1,
      hdrBoost: 2.0,
    });

    this.spawnShockwave(center, {
      color: palA[0],
      secondaryColor: palB[0],
      startRadius: 0.2,
      endRadius: 2.3,
      duration: 0.42,
      normal: _tmpVecB.set(0.55, 0.75, 0.35).normalize(),
      hdrBoost: 1.8,
    });
    this.spawnShockwave(center, {
      color: palB[0],
      secondaryColor: palA[0],
      startRadius: 0.2,
      endRadius: 2.1,
      duration: 0.38,
      normal: _tmpVecB.set(-0.55, 0.75, -0.35).normalize(),
      hdrBoost: 1.75,
    });

    this.spawnLightFlash(center, 0xffffff, {
      intensity: 7.5,
      distance: 10.0,
      duration: 0.36,
    });
  }

  spawnEvolutionSwirl(origin, style = 'Evolve', count = 28) {
    if (!origin) return;
    const pos = toVec3(origin, _tmpVecA);
    const safeCount = Math.max(8, Math.round(count));

    this.spawnParticles({
      origin: pos,
      style,
      count: safeCount,
      speed: 1.1,
      spread: 0.85,
      life: 1.05,
      size: 0.36,
      sizeEnd: 0.04,
      gravity: -0.9,
      drag: 0.6,
      layer: 'glow',
      upward: 1.5,
      swirl: 6.4,
      radius: 0.78,
      hdrBoost: 1.8,
    });

    this.spawnParticles({
      origin: pos,
      style,
      count: Math.ceil(safeCount * 0.6),
      speed: 1.3,
      spread: 0.8,
      life: 0.9,
      size: 0.22,
      sizeEnd: 0.04,
      gravity: -0.7,
      drag: 0.7,
      layer: 'spark',
      upward: 1.7,
      swirl: 7.2,
      radius: 0.65,
      hdrBoost: 1.9,
    });

    this.spawnAuraPillar(pos, {
      style,
      radius: 0.85,
      height: 2.2,
      duration: 0.85,
      direction: 'up',
      rings: 3,
      hdrBoost: 1.6,
    });

    const pal = resolvePalette(style);
    this.spawnLightFlash(pos, pal[0], {
      intensity: 6.0,
      distance: 8.5,
      duration: 0.45,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Pooled GPU particle emitter
  // ---------------------------------------------------------------------------

  spawnParticles(opts = {}) {
    const {
      origin,
      style = 'Normal',
      colors,
      count = 20,
      speed = 4.0,
      spread = 1.0,
      life = 0.6,
      size = 0.32,
      sizeEnd = 0.02,
      gravity = 2.0,
      drag = 1.5,
      layer = 'glow',
      velocity = null,
      upward = 0.8,
      swirl = 0,
      radius = 0.15,
      hdrBoost = 1.5,
    } = opts;

    if (!origin) return;
    const ox = origin.x || 0;
    const oy = origin.y || 0;
    const oz = origin.z || 0;
    const pal = resolvePalette(style, colors);
    const safeCount = Math.max(1, Math.round(count));
    const safeLife = Math.max(0.05, life);

    const hasBaseVel = velocity !== null && velocity !== undefined;
    const bvx = hasBaseVel ? (velocity.x || 0) : 0;
    const bvy = hasBaseVel ? (velocity.y || 0) : 0;
    const bvz = hasBaseVel ? (velocity.z || 0) : 0;

    let slots;
    let cursorKey;
    if (layer === 'spark') {
      slots = this.sparkSlots;
      cursorKey = 'sparkCursor';
    } else if (layer === 'smoke') {
      slots = this.smokeSlots;
      cursorKey = 'smokeCursor';
    } else if (layer === 'shard') {
      slots = this.shardSlots;
      cursorKey = 'shardCursor';
    } else {
      slots = this.glowSlots;
      cursorKey = 'glowCursor';
    }

    for (let i = 0; i < safeCount; i++) {
      const idx = this._allocFromPool(slots, cursorKey);
      const slot = slots[idx];

      // Random spherical offset inside radius
      const rOffset = radius > 0 ? Math.cbrt(Math.random()) * radius : 0;
      const rTheta = Math.random() * Math.PI * 2;
      const rPhi = Math.acos(2 * Math.random() - 1);
      const px = ox + rOffset * Math.sin(rPhi) * Math.cos(rTheta);
      const py = oy + rOffset * Math.cos(rPhi);
      const pz = oz + rOffset * Math.sin(rPhi) * Math.sin(rTheta);

      // Random velocity direction
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const cosPhi = Math.cos(phi);
      const dirX = Math.cos(theta) * cosPhi;
      const dirY = Math.sin(phi);
      const dirZ = Math.sin(theta) * cosPhi;
      const spd = speed * (0.45 + Math.random() * 0.75);

      const wasActive = slot.active;
      slot.active = true;
      if (!wasActive) {
        this._poolActiveCount[layer] += 1;
      }
      slot.x = px;
      slot.y = py;
      slot.z = pz;
      slot.cx = ox;
      slot.cz = oz;

      if (hasBaseVel) {
        slot.vx = bvx + dirX * spd * spread * 0.5;
        slot.vy = bvy + dirY * spd * spread * 0.5 + upward * 0.35;
        slot.vz = bvz + dirZ * spd * spread * 0.5;
      } else {
        slot.vx = dirX * spd * spread;
        slot.vy = dirY * spd * spread + upward;
        slot.vz = dirZ * spd * spread;
      }

      const l = safeLife * (0.82 + Math.random() * 0.36);
      slot.life = l;
      slot.maxLife = l;
      slot.gravity = gravity;
      slot.drag = Math.max(0, drag);
      slot.swirl = swirl;
      slot.size = size * (0.8 + Math.random() * 0.45);
      slot.sizeEnd = sizeEnd * (0.8 + Math.random() * 0.4);
      slot.boost = hdrBoost;
      slot.seed = Math.random();
      slot.alphaPeak = layer === 'smoke' ? 0.52 : 0.96;

      const cStartHex = layer === 'glow'
        ? (i % 3 === 0 ? pal[2] : pal[0])
        : pal[i % pal.length];
      const cEndHex = layer === 'glow' ? pal[1] : pal[(i + 1) % pal.length];
      toColor(cStartHex, 0xffffff, _tmpColor);
      toColor(cEndHex, 0xffffff, _tmpColorB);
      slot.r0 = _tmpColor.r;
      slot.g0 = _tmpColor.g;
      slot.b0 = _tmpColor.b;
      slot.r1 = _tmpColorB.r;
      slot.g1 = _tmpColorB.g;
      slot.b1 = _tmpColorB.b;

      if (layer === 'shard') {
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 14;
        slot.vry = (Math.random() - 0.5) * 14;
        slot.vrz = (Math.random() - 0.5) * 14;
        slot.sx = 0.45 + Math.random() * 0.55;
        slot.sy = 1.4 + Math.random() * 1.3;
        slot.sz = 0.4 + Math.random() * 0.5;
      } else if (layer === 'smoke') {
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 3.0;
        slot.vry = (Math.random() - 0.5) * 3.4;
        slot.vrz = (Math.random() - 0.5) * 2.8;
        slot.sx = 0.9 + Math.random() * 0.25;
        slot.sy = 0.85 + Math.random() * 0.25;
        slot.sz = 0.9 + Math.random() * 0.25;
      } else if (layer !== 'spark') {
        slot.rx = Math.random() * Math.PI * 2;
        slot.ry = Math.random() * Math.PI * 2;
        slot.rz = Math.random() * Math.PI * 2;
        slot.vrx = (Math.random() - 0.5) * 10;
        slot.vry = (Math.random() - 0.5) * 11;
        slot.vrz = (Math.random() - 0.5) * 9;
        slot.sx = 0.95;
        slot.sy = 1.18;
        slot.sz = 0.95;
      }

      // Write initial frame immediately so zero-dt renders show it
      this._writeParticleVisual(layer, idx, slot);
    }

    this._markLayerDirty(layer);
  }

  _meshForLayer(layer) {
    if (layer === 'spark') return this.sparkMesh;
    if (layer === 'smoke') return this.smokeMesh;
    if (layer === 'shard') return this.shardMesh;
    return this.glowMesh;
  }

  _writeParticleVisual(layer, idx, slot) {
    const t = 1 - Math.max(0, slot.life) / Math.max(0.001, slot.maxLife);
    const fadeIn = Math.min(1, t / 0.1);
    const fadeOut = Math.pow(Math.max(0, 1 - t), layer === 'smoke' ? 1.15 : 1.45);
    const alpha = slot.alphaPeak * fadeIn * fadeOut;
    const currSize = slot.size + (slot.sizeEnd - slot.size) * t;

    const r = slot.r0 + (slot.r1 - slot.r0) * t;
    const g = slot.g0 + (slot.g1 - slot.g0) * t;
    const b = slot.b0 + (slot.b1 - slot.b0) * t;

    if (layer === 'spark') {
      _tmpVecD.set(slot.vx, slot.vy, slot.vz);
      const speedLen = _tmpVecD.length();
      if (speedLen > 0.001) {
        _tmpVecD.divideScalar(speedLen);
        _tmpQuat.setFromUnitVectors(Z_AXIS, _tmpVecD);
      } else {
        _tmpQuat.identity();
      }
      const widthScale = Math.max(0.02, currSize * 0.9);
      const lengthScale = Math.max(0.14, currSize * (1.25 + Math.min(2.6, speedLen * 0.22)));
      _tmpDummy.position.set(slot.x, slot.y, slot.z);
      _tmpDummy.quaternion.copy(_tmpQuat);
      _tmpDummy.scale.set(widthScale, widthScale, lengthScale);
      _tmpDummy.updateMatrix();
      this.sparkMesh.setMatrixAt(idx, _tmpDummy.matrix);

      const mul = slot.boost * alpha;
      _tmpColor.setRGB(r * mul, g * mul, b * mul);
      this.sparkMesh.setColorAt(idx, _tmpColor);
    } else if (layer === 'smoke') {
      const popIn = t < 0.15 ? t / 0.15 : 1.0;
      const popOut = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1.0;
      const s = Math.max(0.0001, currSize * popIn * popOut * 1.15);
      _tmpDummy.position.set(slot.x, slot.y, slot.z);
      _tmpDummy.rotation.set(slot.rx, slot.ry, slot.rz);
      _tmpDummy.scale.set(slot.sx * s, slot.sy * s, slot.sz * s);
      _tmpDummy.updateMatrix();
      this.smokeMesh.setMatrixAt(idx, _tmpDummy.matrix);

      const mul = Math.min(1.05, Math.max(0.7, slot.boost * 0.85));
      _tmpColor.setRGB(r * mul, g * mul, b * mul);
      this.smokeMesh.setColorAt(idx, _tmpColor);
    } else if (layer === 'shard') {
      const s = Math.max(0.01, currSize * (0.35 + 0.65 * fadeOut));
      _tmpDummy.position.set(slot.x, slot.y, slot.z);
      _tmpDummy.rotation.set(slot.rx, slot.ry, slot.rz);
      _tmpDummy.scale.set(slot.sx * s, slot.sy * s, slot.sz * s);
      _tmpDummy.updateMatrix();
      this.shardMesh.setMatrixAt(idx, _tmpDummy.matrix);

      const mul = Math.min(1.45, Math.max(0.85, slot.boost * 0.85));
      _tmpColor.setRGB(r * mul, g * mul, b * mul);
      this.shardMesh.setColorAt(idx, _tmpColor);
    } else {
      // 'glow' layer: tumbling faceted 3D low-poly energy gems
      const popIn = Math.min(1, t / 0.08);
      const s = Math.max(0.001, currSize * popIn * 1.35);
      _tmpDummy.position.set(slot.x, slot.y, slot.z);
      _tmpDummy.rotation.set(slot.rx, slot.ry, slot.rz);
      _tmpDummy.scale.set(slot.sx * s, slot.sy * s, slot.sz * s);
      _tmpDummy.updateMatrix();
      this.glowMesh.setMatrixAt(idx, _tmpDummy.matrix);

      const mul = Math.min(1.45, Math.max(0.8, slot.boost * 0.72));
      _tmpColor.setRGB(r * mul, g * mul, b * mul);
      this.glowMesh.setColorAt(idx, _tmpColor);
    }
  }

  _markLayerDirty(layer) {
    const mesh = this._meshForLayer(layer);
    if (!mesh) return;
    if (this._poolActiveCount[layer] > 0) {
      mesh.visible = true;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  _updatePointPool(dt, slots, layer) {
    if (this._poolActiveCount[layer] <= 0) return;
    const mesh = this._meshForLayer(layer);
    let dirty = false;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        this._poolActiveCount[layer] = Math.max(0, this._poolActiveCount[layer] - 1);
        _tmpDummy.position.set(0, 0, 0);
        _tmpDummy.scale.setScalar(0);
        _tmpDummy.updateMatrix();
        mesh.setMatrixAt(i, _tmpDummy.matrix);
        dirty = true;
        continue;
      }

      if (slot.drag > 0) {
        const damp = Math.exp(-slot.drag * dt);
        slot.vx *= damp;
        slot.vy *= damp;
        slot.vz *= damp;
      }
      slot.vy -= slot.gravity * dt;

      if (slot.swirl !== 0) {
        const dAng = slot.swirl * dt;
        const cs = Math.cos(dAng);
        const sn = Math.sin(dAng);
        const dx = slot.x - slot.cx;
        const dz = slot.z - slot.cz;
        slot.x = slot.cx + dx * cs - dz * sn;
        slot.z = slot.cz + dx * sn + dz * cs;
        const nvx = slot.vx * cs - slot.vz * sn;
        const nvz = slot.vx * sn + slot.vz * cs;
        slot.vx = nvx;
        slot.vz = nvz;
      }

      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;

      if (layer !== 'spark') {
        slot.rx += slot.vrx * dt;
        slot.ry += slot.vry * dt;
        slot.rz += slot.vrz * dt;
      }

      this._writeParticleVisual(layer, i, slot);
      dirty = true;
    }

    if (dirty) {
      this._markLayerDirty(layer);
    }
    if (this._poolActiveCount[layer] <= 0) {
      mesh.visible = false;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Frame update, cleanup, disposal
  // ---------------------------------------------------------------------------

  _destroyEffect(effect) {
    if (effect.root) {
      this.scene?.remove(effect.root);
    }
    effect.onDestroy?.();
    for (const geo of effect.geometries || []) {
      geo?.dispose?.();
    }
    for (const mat of effect.materials || []) {
      mat?.dispose?.();
    }
  }

  _acquireShaderMaterial(key, factory, resetFn) {
    const pool = this._shaderMatPools.get(key);
    let mat = pool?.pop();
    if (!mat) {
      mat = factory();
    }
    resetFn?.(mat);
    return mat;
  }

  _releaseShaderMaterial(key, mat, maxPool = 12) {
    if (!mat) return;
    let pool = this._shaderMatPools.get(key);
    if (!pool) {
      pool = [];
      this._shaderMatPools.set(key, pool);
    }
    if (pool.length < maxPool && !pool.includes(mat)) {
      pool.push(mat);
    } else {
      mat.dispose();
    }
  }

  _acquireShockwaveMaterial({ c1, c2, opacity = 0.92, thickness = 0.32, hdrBoost = 1.65 } = {}) {
    return this._acquireShaderMaterial('shockwave', makeShockwaveMaterial, (mat) => {
      const u = mat.uniforms;
      if (c1) u.uColorA.value.copy(c1);
      else u.uColorA.value.setHex(0xffffff);
      if (c2) u.uColorB.value.copy(c2);
      else u.uColorB.value.setHex(0xcbd5e1);
      u.uOpacity.value = opacity;
      u.uThickness.value = Math.max(0.06, Math.min(0.85, thickness));
      u.uHdrBoost.value = Math.min(1.45, hdrBoost * 0.78);
      u.uProgress.value = 0;
    });
  }

  _releaseShockwaveMaterial(mat) {
    this._releaseShaderMaterial('shockwave', mat);
  }

  _acquireBeamCoreMaterial({ cCore, hdrBoost = 1.85, pulseSpeed = 14 } = {}) {
    return this._acquireShaderMaterial('beamCore', makeBeamCoreMaterial, (mat) => {
      const u = mat.uniforms;
      u.uTime.value = 0;
      u.uFade.value = 1;
      if (cCore) u.uColor.value.copy(cCore);
      else u.uColor.value.setHex(0xffffff);
      u.uHdrBoost.value = Math.min(1.42, hdrBoost * 0.72);
      u.uPulseSpeed.value = pulseSpeed;
    });
  }

  _releaseBeamCoreMaterial(mat) {
    this._releaseShaderMaterial('beamCore', mat);
  }

  _acquireBeamOuterMaterial({ cMain, cSec, hdrBoost = 1.85, pulseSpeed = 14 } = {}) {
    return this._acquireShaderMaterial('beamOuter', makeBeamOuterMaterial, (mat) => {
      const u = mat.uniforms;
      u.uTime.value = 0;
      u.uFade.value = 1;
      if (cMain) u.uColorA.value.copy(cMain);
      else u.uColorA.value.setHex(0xff551a);
      if (cSec) u.uColorB.value.copy(cSec);
      else u.uColorB.value.setHex(0xffb703);
      u.uHdrBoost.value = Math.min(1.38, hdrBoost * 0.72);
      u.uPulseSpeed.value = pulseSpeed;
    });
  }

  _releaseBeamOuterMaterial(mat) {
    this._releaseShaderMaterial('beamOuter', mat);
  }

  _acquireBeamOrbMaterial({ cCore, cMain, hdrBoost = 1.85 } = {}) {
    return this._acquireShaderMaterial('beamOrb', makeBeamOrbMaterial, (mat) => {
      const u = mat.uniforms;
      u.uFade.value = 1;
      if (cCore) u.uColorA.value.copy(cCore);
      else u.uColorA.value.setHex(0xffffff);
      if (cMain) u.uColorB.value.copy(cMain);
      else u.uColorB.value.setHex(0xff551a);
      u.uHdrBoost.value = Math.min(1.36, hdrBoost * 0.72);
    });
  }

  _releaseBeamOrbMaterial(mat) {
    this._releaseShaderMaterial('beamOrb', mat);
  }

  _acquireLightningMaterial({ cOuter, cCore, hdrBoost = 2.1 } = {}) {
    return this._acquireShaderMaterial('lightning', makeLightningMaterial, (mat) => {
      const u = mat.uniforms;
      if (cOuter) u.uColorOuter.value.copy(cOuter);
      else u.uColorOuter.value.setHex(0xfef08a);
      if (cCore) u.uColorCore.value.copy(cCore);
      else u.uColorCore.value.setHex(0xffffff);
      u.uFade.value = 1;
      u.uHdrBoost.value = Math.min(1.52, hdrBoost * 0.72);
    });
  }

  _releaseLightningMaterial(mat) {
    this._releaseShaderMaterial('lightning', mat);
  }

  _acquireSlashMaterial({ cMain, cCore, hdrBoost = 1.8 } = {}) {
    return this._acquireShaderMaterial('slash', makeSlashMaterial, (mat) => {
      const u = mat.uniforms;
      u.uProgress.value = 0;
      if (cMain) u.uColorMain.value.copy(cMain);
      else u.uColorMain.value.setHex(0xf8fafc);
      if (cCore) u.uColorCore.value.copy(cCore);
      else u.uColorCore.value.setHex(0xffffff);
      u.uHdrBoost.value = Math.min(1.42, hdrBoost * 0.75);
    });
  }

  _releaseSlashMaterial(mat) {
    this._releaseShaderMaterial('slash', mat);
  }

  _acquireProjectileOrbMaterial({ cMain, cCore, hdrBoost = 1.75 } = {}) {
    return this._acquireShaderMaterial('projectileOrb', makeProjectileOrbMaterial, (mat) => {
      const u = mat.uniforms;
      if (cMain) u.uColorA.value.copy(cMain);
      else u.uColorA.value.setHex(0x0ea5e9);
      if (cCore) u.uColorB.value.copy(cCore);
      else u.uColorB.value.setHex(0xffffff);
      u.uHdrBoost.value = Math.min(1.42, hdrBoost * 0.78);
    });
  }

  _releaseProjectileOrbMaterial(mat) {
    this._releaseShaderMaterial('projectileOrb', mat);
  }

  _acquireDomeMaterial({ cMain, cSec, opacity = 0.85, hexPattern = false, hdrBoost = 1.65 } = {}) {
    return this._acquireShaderMaterial('dome', makeDomeMaterial, (mat) => {
      const u = mat.uniforms;
      u.uProgress.value = 0;
      if (cMain) u.uColorA.value.copy(cMain);
      else u.uColorA.value.setHex(0xec4899);
      if (cSec) u.uColorB.value.copy(cSec);
      else u.uColorB.value.setHex(0xf472b6);
      u.uOpacity.value = opacity;
      u.uHex.value = hexPattern ? 1.0 : 0.0;
      u.uHdrBoost.value = Math.min(1.35, hdrBoost * 0.72);
    });
  }

  _releaseDomeMaterial(mat) {
    this._releaseShaderMaterial('dome', mat);
  }

  _acquireGroundCrackMaterial({ cGlow, spikeCount = 8, hdrBoost = 1.4 } = {}) {
    return this._acquireShaderMaterial('groundCrack', makeGroundCrackMaterial, (mat) => {
      const u = mat.uniforms;
      u.uProgress.value = 0;
      if (cGlow) u.uColor.value.copy(cGlow);
      else u.uColor.value.setHex(0xfbbf24);
      u.uSpikes.value = spikeCount;
      u.uHdrBoost.value = Math.min(1.38, hdrBoost * 0.88);
    });
  }

  _releaseGroundCrackMaterial(mat) {
    this._releaseShaderMaterial('groundCrack', mat);
  }

  async prewarmAsync(renderer, camera) {
    if (!renderer || !camera || !this.scene || !this._shaderAnchorGroup) return;
    const prevVis = this._shaderAnchorGroup.visible;
    this._shaderAnchorGroup.visible = true;
    const poolPairs = [
      ['glow', this.glowMesh],
      ['smoke', this.smokeMesh],
      ['spark', this.sparkMesh],
      ['shard', this.shardMesh],
    ];
    for (const [, m] of poolPairs) {
      if (m) m.visible = true;
    }
    try {
      await warmupSceneGpu(renderer, this.scene, camera, this._shaderAnchorGroup);
      for (const [, m] of poolPairs) {
        if (m) await warmupSceneGpu(renderer, this.scene, camera, m);
      }
    } finally {
      for (const [layer, m] of poolPairs) {
        if (m) m.visible = this._poolActiveCount[layer] > 0;
      }
      this._shaderAnchorGroup.visible = prevVis;
    }
  }

  prewarm(renderer, camera) {
    if (!renderer || !camera || !this.scene || !this._shaderAnchorGroup) return;
    const prevVis = this._shaderAnchorGroup.visible;
    this._shaderAnchorGroup.visible = true;
    const poolPairs = [
      ['glow', this.glowMesh],
      ['smoke', this.smokeMesh],
      ['spark', this.sparkMesh],
      ['shard', this.shardMesh],
    ];
    for (const [, m] of poolPairs) {
      if (m) m.visible = true;
    }
    renderer.compile(this.scene, camera);
    for (const [layer, m] of poolPairs) {
      if (m) m.visible = this._poolActiveCount[layer] > 0;
    }
    this._shaderAnchorGroup.visible = prevVis;
  }

  update(dt) {
    if (!dt || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.1);
    this.elapsed += clampedDt;

    this._updatePointPool(clampedDt, this.glowSlots, 'glow');
    this._updatePointPool(clampedDt, this.smokeSlots, 'smoke');
    this._updatePointPool(clampedDt, this.sparkSlots, 'spark');
    this._updatePointPool(clampedDt, this.shardSlots, 'shard');

    // Update dynamic effects
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      const fx = this.activeEffects[i];
      fx.life -= clampedDt;
      if (fx.life <= 0) {
        if (typeof fx.onExpire === 'function') fx.onExpire();
        this._destroyEffect(fx);
        this.activeEffects.splice(i, 1);
        continue;
      }
      const t = 1 - fx.life / fx.maxLife;
      fx.update?.(t, clampedDt, this.elapsed);
    }

    // Update pooled point lights
    for (const slot of this.lightPool) {
      if (!slot.active) continue;
      slot.life -= clampedDt;
      if (slot.life <= 0) {
        slot.active = false;
        slot.light.intensity = 0;
        continue;
      }
      const ratio = slot.life / slot.maxLife;
      slot.light.intensity = slot.baseIntensity * Math.pow(ratio, 1.55);
    }
  }

  _clearInstancedPool(slots, mesh, layer) {
    this._poolActiveCount[layer] = 0;
    if (mesh) mesh.visible = false;
    for (let i = 0; i < slots.length; i++) {
      slots[i].active = false;
      mesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this._markLayerDirty(layer);
  }

  clear() {
    _tmpDummy.position.set(0, -999, 0);
    _tmpDummy.rotation.set(0, 0, 0);
    _tmpDummy.scale.setScalar(0);
    _tmpDummy.updateMatrix();

    this._clearInstancedPool(this.glowSlots, this.glowMesh, 'glow');
    this._clearInstancedPool(this.smokeSlots, this.smokeMesh, 'smoke');
    this._clearInstancedPool(this.sparkSlots, this.sparkMesh, 'spark');
    this._clearInstancedPool(this.shardSlots, this.shardMesh, 'shard');

    for (const fx of this.activeEffects) {
      this._destroyEffect(fx);
    }
    this.activeEffects.length = 0;

    for (const slot of this.lightPool) {
      slot.active = false;
      slot.life = 0;
      slot.light.intensity = 0;
    }
  }

  dispose() {
    this.clear();

    if (this._shaderAnchorGroup) {
      this.scene?.remove(this._shaderAnchorGroup);
      this._shaderAnchorGroup = null;
    }
    for (const m of this._anchorMaterials || []) {
      m?.dispose?.();
    }
    this._anchorMaterials = [];
    for (const pool of this._shaderMatPools.values()) {
      for (const m of pool) m?.dispose?.();
    }
    this._shaderMatPools.clear();
    for (const geo of Object.values(this._geoCache || {})) {
      geo?.dispose?.();
    }
    this._geoCache = null;

    this.scene?.remove(this.glowMesh);
    this.glowGeo.dispose();
    this.glowMat.dispose();

    this.scene?.remove(this.smokeMesh);
    this.smokeGeo.dispose();
    this.smokeMat.dispose();

    this.scene?.remove(this.sparkMesh);
    this.sparkGeo.dispose();
    this.sparkMat.dispose();

    this.scene?.remove(this.shardMesh);
    this.shardGeo.dispose();
    this.shardMat.dispose();

    for (const slot of this.lightPool) {
      this.scene?.remove(slot.light);
      slot.light.dispose?.();
    }
    this.lightPool.length = 0;
  }
}

installMethods(VfxManager, [VfxSpawnEffectsMethods]);
