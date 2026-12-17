import * as THREE from 'three';

/**
 * 3-stop elemental & special VFX palettes: [primaryHex, secondaryHex, coreHex]
 */
export const VFX_COLORS = {
  Normal: [0xf8fafc, 0xcbd5e1, 0xffffff],
  Fire: [0xff551a, 0xffb703, 0xfff3c4],
  Water: [0x0ea5e9, 0x38bdf8, 0xe0f2fe],
  Grass: [0x22c55e, 0xa3e635, 0xecfccb],
  Electric: [0xfacc15, 0xfef08a, 0xffffff],
  Rock: [0x78716c, 0xf59e0b, 0xfde68a],
  Ground: [0xb45309, 0xfbbf24, 0xfef3c7],
  Flying: [0x60a5fa, 0xe0e7ff, 0xffffff],
  Ice: [0x22d3ee, 0x67e8f9, 0xecfeff],
  Ghost: [0x9333ea, 0xc084fc, 0xf3e8ff],
  Psychic: [0xec4899, 0xf472b6, 0xfce7f3],
  Poison: [0xa855f7, 0x84cc16, 0xf3e8ff],
  Dragon: [0x4f46e5, 0xf59e0b, 0xe0e7ff],
  Bug: [0x84cc16, 0xd9f99d, 0xf7fee7],
  Fighting: [0xdc2626, 0xf97316, 0xfee2e2],
  Catch: [0xfbbf24, 0xfef08a, 0xffffff],
  Heal: [0x4ade80, 0xf472b6, 0xffffff],
  Status: [0xc084fc, 0xfde047, 0xfaf5ff],
  Evolve: [0x38bdf8, 0xfef08a, 0xffffff],
};

const GLOW_CAPACITY = 720;
const SPARK_CAPACITY = 520;
const SMOKE_CAPACITY = 240;
const SHARD_CAPACITY = 220;
const LIGHT_POOL_SIZE = 3;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpVecD = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpDummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _tmpColorB = new THREE.Color();

function toVec3(v, out = new THREE.Vector3()) {
  if (!v) return out.set(0, 0, 0);
  return out.set(v.x || 0, v.y || 0, v.z || 0);
}

function toColor(val, fallbackHex = 0xffffff, out = new THREE.Color()) {
  if (val instanceof THREE.Color) return out.copy(val);
  if (typeof val === 'number') return out.setHex(val);
  if (typeof val === 'string') return out.set(val);
  return out.setHex(fallbackHex);
}

function resolvePalette(style = 'Normal', colors = null) {
  if (Array.isArray(colors) && colors.length > 0) {
    const c0 = colors[0];
    const c1 = colors[1] ?? c0;
    const c2 = colors[2] ?? 0xffffff;
    return [c0, c1, c2];
  }
  const pal = VFX_COLORS[style] || VFX_COLORS.Normal;
  return [pal[0] ?? 0xffffff, pal[1] ?? pal[0] ?? 0xcbd5e1, pal[2] ?? 0xffffff];
}

function defaultGravityForStyle(style) {
  if (style === 'Rock' || style === 'Ground') return 7.5;
  if (style === 'Heal' || style === 'Evolve' || style === 'Ghost' || style === 'Psychic') return -1.3;
  if (style === 'Ice') return 1.8;
  return 2.6;
}

function createCrossedSparkGeometry() {
  // Crossed twin diamond streak along +Z axis (tail at -0.5, tip at +0.5)
  const w = 0.11;
  const positions = new Float32Array([
    // Plane 1 (XZ)
    0, 0, -0.5,
    w, 0, 0.08,
    0, 0, 0.5,
    -w, 0, 0.08,
    // Plane 2 (YZ)
    0, 0, -0.5,
    0, w, 0.08,
    0, 0, 0.5,
    0, -w, 0.08,
  ]);
  const uvs = new Float32Array([
    0.5, 0.0,
    1.0, 0.58,
    0.5, 1.0,
    0.0, 0.58,

    0.5, 0.0,
    1.0, 0.58,
    0.5, 1.0,
    0.0, 0.58,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCrescentSlashGeometry(radius = 1.0, arcSpan = Math.PI * 1.18, segments = 28) {
  const verts = [];
  const uvs = [];
  const indices = [];
  const halfSpan = arcSpan * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = -halfSpan + t * arcSpan;
    const taper = Math.sin(t * Math.PI);
    const width = 0.34 * Math.pow(taper, 0.72);
    const rOuter = radius * (0.96 + 0.08 * taper);
    const rInner = Math.max(0.08, rOuter - width);

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Outer edge (v = 1)
    verts.push(cosA * rOuter, 0, sinA * rOuter);
    uvs.push(t, 1.0);

    // Inner edge (v = 0)
    verts.push(cosA * rInner, 0, sinA * rInner);
    uvs.push(t, 0.0);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createStarProjectileGeometry(size = 0.22) {
  const shape = new THREE.Shape();
  const points = 5;
  const outerR = size * 1.25;
  const innerR = size * 0.52;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.36,
    bevelEnabled: true,
    bevelThickness: size * 0.14,
    bevelSize: size * 0.1,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

function createLeafProjectileGeometry(size = 0.22) {
  const shape = new THREE.Shape();
  shape.moveTo(0, size * 1.45);
  shape.quadraticCurveTo(size * 0.72, size * 0.2, 0, -size * 1.15);
  shape.quadraticCurveTo(-size * 0.72, size * 0.2, 0, size * 1.45);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.08,
    bevelEnabled: true,
    bevelThickness: size * 0.03,
    bevelSize: size * 0.03,
    bevelSegments: 1,
  });
  geo.center();
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function makeGlowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aBoost;
      attribute float aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vBoost;
      varying float vSeed;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vBoost = aBoost;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha > 0.001
          ? clamp(aSize * (340.0 / max(0.5, -mvPosition.z)), 2.0, 140.0)
          : 0.0;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vBoost;
      varying float vSeed;
      void main() {
        if (vAlpha <= 0.001) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 10.5);
        float halo = pow(max(0.0, 1.0 - d), 2.35);
        float starAxis = exp(-abs(uv.x) * 19.0) * exp(-abs(uv.y) * 5.2)
                       + exp(-abs(uv.y) * 19.0) * exp(-abs(uv.x) * 5.2);
        float starWeight = 0.2 + 0.45 * fract(vSeed * 17.31);
        float star = starAxis * starWeight * max(0.0, 1.0 - d);
        float intensity = halo * 0.55 + core * 0.95 + star * 0.5;
        vec3 col = mix(vColor, vec3(1.0), core * 0.35) * min(vBoost, 1.55);
        float alpha = clamp(intensity * vAlpha, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function makeSmokeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    toneMapped: true,
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha > 0.001
          ? clamp(aSize * (340.0 / max(0.5, -mvPosition.z)), 2.0, 140.0)
          : 0.0;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vSeed;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        if (vAlpha <= 0.001) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;

        float angle = vSeed * 6.2831;
        float ca = cos(angle);
        float sa = sin(angle);
        vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
        float n = vnoise(ruv * 3.8 + vec2(vSeed * 11.7, vSeed * 5.3)) * 0.65
                + vnoise(ruv * 7.6 + vec2(vSeed * 3.1, 2.4)) * 0.35;

        float edge = smoothstep(1.0, 0.18, d + (n - 0.5) * 0.36);
        float body = edge * (0.68 + 0.32 * n);
        float alpha = clamp(body * vAlpha, 0.0, 1.0);
        if (alpha <= 0.002) discard;

        vec3 shade = vColor * (0.82 + 0.24 * n - 0.12 * d);
        gl_FragColor = vec4(shade, alpha);
      }
    `,
  });
}

function makeSparkMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * localPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float dx = abs(vUv.x - 0.5) * 2.0;
        float dy = abs(vUv.y - 0.5) * 2.0;
        float mask = smoothstep(1.0, 0.1, dx) * smoothstep(1.0, 0.04, dy);
        float core = exp(-(dx * dx * 7.5 + dy * dy * 2.2));
        float a = clamp(mask * (0.62 + core * 0.55), 0.0, 1.0);
        if (a <= 0.002) discard;
        vec3 col = mix(vColor, vColor * 1.45 + vec3(0.35), core * 0.58);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.elapsed = 0;
    this.activeEffects = [];

    this._initGlowPool();
    this._initSmokePool();
    this._initSparkPool();
    this._initShardPool();
    this._initLightPool();
  }

  _initGlowPool() {
    this.glowCapacity = GLOW_CAPACITY;
    this.glowCursor = 0;
    this.glowSlots = new Array(this.glowCapacity);
    this.glowPositions = new Float32Array(this.glowCapacity * 3);
    this.glowSizes = new Float32Array(this.glowCapacity);
    this.glowColors = new Float32Array(this.glowCapacity * 3);
    this.glowAlphas = new Float32Array(this.glowCapacity);
    this.glowBoosts = new Float32Array(this.glowCapacity);
    this.glowSeeds = new Float32Array(this.glowCapacity);

    for (let i = 0; i < this.glowCapacity; i++) {
      this.glowSlots[i] = this._createPointSlot();
    }

    this.glowGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.glowPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const sizeAttr = new THREE.BufferAttribute(this.glowSizes, 1);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.glowColors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    const alphaAttr = new THREE.BufferAttribute(this.glowAlphas, 1);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    const boostAttr = new THREE.BufferAttribute(this.glowBoosts, 1);
    boostAttr.setUsage(THREE.DynamicDrawUsage);
    const seedAttr = new THREE.BufferAttribute(this.glowSeeds, 1);
    seedAttr.setUsage(THREE.DynamicDrawUsage);

    this.glowGeo.setAttribute('position', posAttr);
    this.glowGeo.setAttribute('aSize', sizeAttr);
    this.glowGeo.setAttribute('aColor', colAttr);
    this.glowGeo.setAttribute('aAlpha', alphaAttr);
    this.glowGeo.setAttribute('aBoost', boostAttr);
    this.glowGeo.setAttribute('aSeed', seedAttr);

    this.glowMat = makeGlowMaterial();
    this.glowPoints = new THREE.Points(this.glowGeo, this.glowMat);
    this.glowPoints.frustumCulled = false;
    this.glowPoints.renderOrder = 12;
    this.scene?.add(this.glowPoints);
  }

  _initSmokePool() {
    this.smokeCapacity = SMOKE_CAPACITY;
    this.smokeCursor = 0;
    this.smokeSlots = new Array(this.smokeCapacity);
    this.smokePositions = new Float32Array(this.smokeCapacity * 3);
    this.smokeSizes = new Float32Array(this.smokeCapacity);
    this.smokeColors = new Float32Array(this.smokeCapacity * 3);
    this.smokeAlphas = new Float32Array(this.smokeCapacity);
    this.smokeSeeds = new Float32Array(this.smokeCapacity);

    for (let i = 0; i < this.smokeCapacity; i++) {
      this.smokeSlots[i] = this._createPointSlot();
    }

    this.smokeGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.smokePositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const sizeAttr = new THREE.BufferAttribute(this.smokeSizes, 1);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.smokeColors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    const alphaAttr = new THREE.BufferAttribute(this.smokeAlphas, 1);
    alphaAttr.setUsage(THREE.DynamicDrawUsage);
    const seedAttr = new THREE.BufferAttribute(this.smokeSeeds, 1);
    seedAttr.setUsage(THREE.DynamicDrawUsage);

    this.smokeGeo.setAttribute('position', posAttr);
    this.smokeGeo.setAttribute('aSize', sizeAttr);
    this.smokeGeo.setAttribute('aColor', colAttr);
    this.smokeGeo.setAttribute('aAlpha', alphaAttr);
    this.smokeGeo.setAttribute('aSeed', seedAttr);

    this.smokeMat = makeSmokeMaterial();
    this.smokePoints = new THREE.Points(this.smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.renderOrder = 10;
    this.scene?.add(this.smokePoints);
  }

  _initSparkPool() {
    this.sparkCapacity = SPARK_CAPACITY;
    this.sparkCursor = 0;
    this.sparkSlots = new Array(this.sparkCapacity);

    this.sparkGeo = createCrossedSparkGeometry();
    this.sparkMat = makeSparkMaterial();
    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, this.sparkCapacity);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 13;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _tmpDummy.position.set(0, 0, 0);
    _tmpDummy.rotation.set(0, 0, 0);
    _tmpDummy.scale.setScalar(0);
    _tmpDummy.updateMatrix();
    _tmpColor.setHex(0xffffff);

    for (let i = 0; i < this.sparkCapacity; i++) {
      this.sparkSlots[i] = this._createPointSlot();
      this.sparkMesh.setMatrixAt(i, _tmpDummy.matrix);
      this.sparkMesh.setColorAt(i, _tmpColor);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) {
      this.sparkMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.sparkMesh.instanceColor.needsUpdate = true;
    }
    this.scene?.add(this.sparkMesh);
  }

  _initShardPool() {
    this.shardCapacity = SHARD_CAPACITY;
    this.shardCursor = 0;
    this.shardSlots = new Array(this.shardCapacity);

    this.shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.18,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, this.shardCapacity);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.renderOrder = 11;
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _tmpDummy.position.set(0, 0, 0);
    _tmpDummy.rotation.set(0, 0, 0);
    _tmpDummy.scale.setScalar(0);
    _tmpDummy.updateMatrix();
    _tmpColor.setHex(0xffffff);

    for (let i = 0; i < this.shardCapacity; i++) {
      const slot = this._createPointSlot();
      slot.rx = 0;
      slot.ry = 0;
      slot.rz = 0;
      slot.vrx = 6;
      slot.vry = 8;
      slot.vrz = 5;
      slot.sx = 1;
      slot.sy = 1.6;
      slot.sz = 0.9;
      this.shardSlots[i] = slot;
      this.shardMesh.setMatrixAt(i, _tmpDummy.matrix);
      this.shardMesh.setColorAt(i, _tmpColor);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) {
      this.shardMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.shardMesh.instanceColor.needsUpdate = true;
    }
    this.scene?.add(this.shardMesh);
  }

  _initLightPool() {
    this.lightPool = [];
    for (let i = 0; i < LIGHT_POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 9.0, 1.6);
      light.castShadow = false;
      this.scene?.add(light);
      this.lightPool.push({
        light,
        active: false,
        life: 0,
        maxLife: 1,
        baseIntensity: 0,
      });
    }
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

      slot.active = true;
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

      const cStartHex = pal[i % pal.length];
      const cEndHex = pal[(i + 1) % pal.length];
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
        slot.sx = 0.65 + Math.random() * 0.7;
        slot.sy = 1.15 + Math.random() * 1.1;
        slot.sz = 0.65 + Math.random() * 0.7;
      }

      // Write initial frame immediately so zero-dt renders show it
      this._writeParticleVisual(layer, idx, slot);
    }

    this._markLayerDirty(layer);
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

    if (layer === 'glow') {
      const i3 = idx * 3;
      this.glowPositions[i3] = slot.x;
      this.glowPositions[i3 + 1] = slot.y;
      this.glowPositions[i3 + 2] = slot.z;
      this.glowSizes[idx] = currSize;
      this.glowColors[i3] = r;
      this.glowColors[i3 + 1] = g;
      this.glowColors[i3 + 2] = b;
      this.glowAlphas[idx] = alpha;
      this.glowBoosts[idx] = slot.boost;
      this.glowSeeds[idx] = slot.seed;
    } else if (layer === 'smoke') {
      const i3 = idx * 3;
      this.smokePositions[i3] = slot.x;
      this.smokePositions[i3 + 1] = slot.y;
      this.smokePositions[i3 + 2] = slot.z;
      this.smokeSizes[idx] = currSize;
      this.smokeColors[i3] = r;
      this.smokeColors[i3 + 1] = g;
      this.smokeColors[i3 + 2] = b;
      this.smokeAlphas[idx] = alpha;
      this.smokeSeeds[idx] = slot.seed;
    } else if (layer === 'spark') {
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
    } else if (layer === 'shard') {
      const s = Math.max(0.01, currSize * (0.35 + 0.65 * fadeOut));
      _tmpDummy.position.set(slot.x, slot.y, slot.z);
      _tmpDummy.rotation.set(slot.rx, slot.ry, slot.rz);
      _tmpDummy.scale.set(slot.sx * s, slot.sy * s, slot.sz * s);
      _tmpDummy.updateMatrix();
      this.shardMesh.setMatrixAt(idx, _tmpDummy.matrix);

      const mul = Math.min(1.5, Math.max(0.75, slot.boost * 0.85));
      _tmpColor.setRGB(r * mul, g * mul, b * mul);
      this.shardMesh.setColorAt(idx, _tmpColor);
    }
  }

  _markLayerDirty(layer) {
    if (layer === 'glow') {
      this.glowGeo.attributes.position.needsUpdate = true;
      this.glowGeo.attributes.aSize.needsUpdate = true;
      this.glowGeo.attributes.aColor.needsUpdate = true;
      this.glowGeo.attributes.aAlpha.needsUpdate = true;
      this.glowGeo.attributes.aBoost.needsUpdate = true;
      this.glowGeo.attributes.aSeed.needsUpdate = true;
    } else if (layer === 'smoke') {
      this.smokeGeo.attributes.position.needsUpdate = true;
      this.smokeGeo.attributes.aSize.needsUpdate = true;
      this.smokeGeo.attributes.aColor.needsUpdate = true;
      this.smokeGeo.attributes.aAlpha.needsUpdate = true;
      this.smokeGeo.attributes.aSeed.needsUpdate = true;
    } else if (layer === 'spark') {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    } else if (layer === 'shard') {
      this.shardMesh.instanceMatrix.needsUpdate = true;
      if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;
    }
  }

  _updatePointPool(dt, slots, layer) {
    let dirty = false;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active) continue;

      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        if (layer === 'glow') {
          this.glowAlphas[i] = 0;
          this.glowSizes[i] = 0;
        } else if (layer === 'smoke') {
          this.smokeAlphas[i] = 0;
          this.smokeSizes[i] = 0;
        } else if (layer === 'spark') {
          _tmpDummy.position.set(0, 0, 0);
          _tmpDummy.scale.setScalar(0);
          _tmpDummy.updateMatrix();
          this.sparkMesh.setMatrixAt(i, _tmpDummy.matrix);
        } else if (layer === 'shard') {
          _tmpDummy.position.set(0, 0, 0);
          _tmpDummy.scale.setScalar(0);
          _tmpDummy.updateMatrix();
          this.shardMesh.setMatrixAt(i, _tmpDummy.matrix);
        }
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

      if (layer === 'shard') {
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
  }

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
    const c1 = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const c2 = toColor(secondaryColor ?? pal[1], pal[1], new THREE.Color());
    const dur = Math.max(0.06, duration);

    const geo = new THREE.PlaneGeometry(2, 2, 1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uProgress: { value: 0 },
        uColorA: { value: c1 },
        uColorB: { value: c2 },
        uOpacity: { value: opacity },
        uThickness: { value: Math.max(0.06, Math.min(0.85, thickness)) },
        uHdrBoost: { value: Math.min(1.45, hdrBoost * 0.78) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uThickness;
        uniform float uHdrBoost;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          float ang = atan(p.y, p.x);
          float ripple = 0.028 * sin(ang * 10.0 + uProgress * 9.0) * (1.0 - uProgress);
          float edge = 0.88 + ripple;
          float inner = edge - uThickness;

          float band = smoothstep(inner, edge - uThickness * 0.18, r)
                     * smoothstep(1.0, edge + 0.02, r);
          float hotEdge = exp(-pow((r - (edge - uThickness * 0.12)) / max(0.03, uThickness * 0.24), 2.0));

          float fade = pow(max(0.0, 1.0 - uProgress), 1.15);
          float alpha = clamp((band * 0.88 + hotEdge * 0.72) * uOpacity * fade, 0.0, 0.94);
          if (alpha <= 0.002) discard;

          vec3 baseCol = mix(uColorB, uColorA, clamp(r, 0.0, 1.0));
          vec3 finalCol = mix(baseCol, vec3(1.0), hotEdge * 0.26) * uHdrBoost;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    });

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
      geometries: [geo],
      materials: [mat],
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
    const to = toVec3(toPos, new THREE.Vector3());
    const dir = new THREE.Vector3().subVectors(to, from);
    const rawLen = dir.length();
    const len = Math.max(0.25, rawLen);
    if (rawLen < 1e-6) dir.set(0, 0, -1);
    else dir.divideScalar(rawLen);

    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cSec = toColor(pal[1], pal[1], new THREE.Color());
    const cCore = toColor(coreColor, 0xffffff, new THREE.Color());
    const dur = Math.max(0.08, duration);

    const group = new THREE.Group();
    group.position.copy(from);
    group.quaternion.setFromUnitVectors(Y_AXIS, dir);
    group.renderOrder = 15;

    const geometries = [];
    const materials = [];

    // 1. Inner white-hot core cylinder
    const coreGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, len, 14, 1, true);
    coreGeo.translate(0, len * 0.5, 0);
    const coreMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 1 },
        uColor: { value: cCore },
        uHdrBoost: { value: Math.min(1.42, hdrBoost * 0.72) },
        uPulseSpeed: { value: pulseSpeed },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFade;
        uniform vec3 uColor;
        uniform float uHdrBoost;
        uniform float uPulseSpeed;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float fres = abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float endCap = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
          float pulse = 0.85 + 0.15 * sin(vUv.y * 16.0 - uTime * uPulseSpeed);
          float a = clamp(pow(fres, 0.75) * endCap * pulse * uFade, 0.0, 1.0);
          if (a <= 0.002) discard;
          gl_FragColor = vec4(uColor * uHdrBoost, a);
        }
      `,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);
    geometries.push(coreGeo);
    materials.push(coreMat);

    // 2. Outer UV-scrolling plasma sheath cylinder
    const outerGeo = new THREE.CylinderGeometry(radius, radius * 1.15, len, 20, 1, true);
    outerGeo.translate(0, len * 0.5, 0);
    const outerMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 1 },
        uColorA: { value: cMain },
        uColorB: { value: cSec },
        uHdrBoost: { value: Math.min(1.38, hdrBoost * 0.72) },
        uPulseSpeed: { value: pulseSpeed },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFade;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uHdrBoost;
        uniform float uPulseSpeed;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float endCap = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          float s1 = 0.5 + 0.5 * sin(vUv.x * 18.8495 + vUv.y * 8.0 - uTime * uPulseSpeed);
          float s2 = 0.5 + 0.5 * sin(vUv.x * 12.566 - vUv.y * 14.0 - uTime * (uPulseSpeed * 1.35));
          float plasma = pow(s1 * 0.6 + s2 * 0.4, 1.35);
          float fres = 1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir)));
          float rim = pow(fres, 1.4);
          float a = clamp((0.42 + plasma * 0.45 + rim * 0.25) * endCap * uFade, 0.0, 0.88);
          if (a <= 0.002) discard;
          vec3 col = mix(uColorA, uColorB, plasma * 0.55 + rim * 0.25) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    group.add(outerMesh);
    geometries.push(outerGeo);
    materials.push(outerMat);

    // 3. Spiraling helix ribbons
    const helixGroup = new THREE.Group();
    const hCount = Math.max(0, Math.min(4, Math.round(helixCount)));
    const helixMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 1 },
        uColor: { value: cSec },
        uHdrBoost: { value: Math.min(1.45, hdrBoost * 0.76) },
        uPulseSpeed: { value: pulseSpeed },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFade;
        uniform vec3 uColor;
        uniform float uHdrBoost;
        uniform float uPulseSpeed;
        varying vec2 vUv;
        void main() {
          float endCap = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float wave = 0.55 + 0.45 * sin(vUv.x * 22.0 - uTime * uPulseSpeed * 1.2);
          float a = clamp(wave * endCap * uFade, 0.0, 1.0);
          if (a <= 0.002) discard;
          gl_FragColor = vec4(uColor * uHdrBoost, a);
        }
      `,
    });
    materials.push(helixMat);

    for (let h = 0; h < hCount; h++) {
      const pts = [];
      const steps = 22;
      const phaseOffset = (h / Math.max(1, hCount)) * Math.PI * 2;
      const helixR = radius * 1.38;
      const turns = 2.4;
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const ang = phaseOffset + frac * Math.PI * 2 * turns;
        const taper = Math.sin(frac * Math.PI) * 0.45 + 0.55;
        pts.push(new THREE.Vector3(Math.cos(ang) * helixR * taper, frac * len, Math.sin(ang) * helixR * taper));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, Math.max(0.022, radius * 0.14), 6, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, helixMat);
      helixGroup.add(tubeMesh);
      geometries.push(tubeGeo);
    }
    group.add(helixGroup);

    // 4. Muzzle orb & Impact bloom sphere
    const orbGeo = new THREE.SphereGeometry(radius * 1.55, 16, 12);
    const orbMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uFade: { value: 1 },
        uColorA: { value: cCore },
        uColorB: { value: cMain },
        uHdrBoost: { value: Math.min(1.36, hdrBoost * 0.72) },
      },
      vertexShader: `
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uFade;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uHdrBoost;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float center = pow(max(0.0, dot(normalize(vNormalV), normalize(vViewDir))), 1.55);
          float a = clamp(center * uFade, 0.0, 1.0);
          if (a <= 0.002) discard;
          vec3 col = mix(uColorB, uColorA, center) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const muzzleOrb = new THREE.Mesh(orbGeo, orbMat);
    const impactOrb = new THREE.Mesh(orbGeo, orbMat);
    impactOrb.position.set(0, len, 0);
    impactOrb.scale.setScalar(1.3);
    group.add(muzzleOrb);
    group.add(impactOrb);
    geometries.push(orbGeo);
    materials.push(orbMat);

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
      update: (t, dt, elapsed) => {
        const rampIn = Math.min(1, t / 0.14);
        const rampOut = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1;
        const env = rampIn * rampOut;
        const pulse = 1 + 0.12 * Math.sin(elapsed * pulseSpeed * 1.8);

        coreMesh.scale.set(env * pulse, 1, env * pulse);
        outerMesh.scale.set(env * pulse, 1, env * pulse);
        helixGroup.scale.set(env, 1, env);
        helixGroup.rotation.y += dt * pulseSpeed * 0.75;

        muzzleOrb.scale.setScalar(env * pulse);
        impactOrb.scale.setScalar(env * pulse * 1.32);

        coreMat.uniforms.uTime.value = elapsed;
        coreMat.uniforms.uFade.value = env;
        outerMat.uniforms.uTime.value = elapsed;
        outerMat.uniforms.uFade.value = env;
        helixMat.uniforms.uTime.value = elapsed;
        helixMat.uniforms.uFade.value = env;
        orbMat.uniforms.uFade.value = env;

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
    const cOuter = toColor(color ?? pal[0], 0xfef08a, new THREE.Color());
    const cCore = toColor(coreColor, 0xffffff, new THREE.Color());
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

    const dir = new THREE.Vector3().subVectors(to, from);
    const rawLen = dir.length();
    const totalLen = Math.max(0.2, rawLen);
    const dirNorm = rawLen < 1e-6 ? new THREE.Vector3(0, 1, 0) : dir.clone().divideScalar(rawLen);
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
        const branchDir = dirNorm.clone()
          .addScaledVector(basisU, (Math.random() - 0.5) * 1.9)
          .addScaledVector(basisV, (Math.random() - 0.5) * 1.9)
          .normalize();
        const branchLen = totalLen * (0.24 + Math.random() * 0.28);
        const endPt = startPt.clone().addScaledVector(branchDir, branchLen);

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

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColorOuter: { value: cOuter },
        uColorCore: { value: cCore },
        uFade: { value: 1 },
        uHdrBoost: { value: Math.min(1.52, hdrBoost * 0.72) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColorOuter;
        uniform vec3 uColorCore;
        uniform float uFade;
        uniform float uHdrBoost;
        varying vec2 vUv;
        void main() {
          float dist = abs(vUv.x - 0.5) * 2.0;
          float core = exp(-dist * dist * 16.0);
          float halo = pow(max(0.0, 1.0 - dist), 1.45);
          float a = clamp((halo * 0.84 + core * 0.96) * uFade, 0.0, 1.0);
          if (a <= 0.002) discard;
          vec3 col = mix(uColorOuter, uColorCore, core * 0.58) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });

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
      materials: [mat],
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
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cCore = toColor(coreColor, 0xffffff, new THREE.Color());
    const dur = Math.max(0.08, duration);
    const slashCount = Math.max(1, Math.min(5, Math.round(count)));

    const group = new THREE.Group();
    group.position.set(centerPos.x || 0, centerPos.y || 0, centerPos.z || 0);
    group.renderOrder = 15;

    const geometries = [];
    const materials = [];
    const arcs = [];

    for (let i = 0; i < slashCount; i++) {
      const geo = createCrescentSlashGeometry(radius, Math.PI * 1.15, 28);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uColorMain: { value: cMain },
          uColorCore: { value: cCore },
          uHdrBoost: { value: Math.min(1.42, hdrBoost * 0.75) },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uProgress;
          uniform vec3 uColorMain;
          uniform vec3 uColorCore;
          uniform float uHdrBoost;
          varying vec2 vUv;
          void main() {
            float head = clamp(uProgress * 2.1, 0.0, 1.25);
            float tail = clamp((uProgress - 0.32) * 1.75, 0.0, 1.15);
            float wipeIn = 1.0 - smoothstep(head - 0.16, head, vUv.x);
            float wipeOut = smoothstep(tail - 0.22, tail, vUv.x);
            float arcMask = wipeIn * wipeOut;
            if (arcMask <= 0.002) discard;

            float edgeGlow = pow(vUv.y, 1.7);
            float bladeCore = smoothstep(0.66, 0.97, vUv.y);
            float alpha = clamp(arcMask * (0.45 + edgeGlow * 0.65), 0.0, 0.95);
            vec3 col = mix(uColorMain, uColorCore, bladeCore * 0.55) * uHdrBoost;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(geo, mat);
      const sign = i % 2 === 0 ? 1 : -1;
      const offsetFrac = slashCount > 1 ? (i / (slashCount - 1) - 0.5) : 0;
      mesh.rotation.set(
        sign * spreadAngle + (Math.random() - 0.5) * 0.22,
        offsetFrac * 0.95 + Math.random() * 0.4,
        sign * (0.35 + offsetFrac * 0.45)
      );
      group.add(mesh);
      geometries.push(geo);
      materials.push(mat);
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
      update: (t) => {
        for (const arc of arcs) {
          const localT = Math.max(0, Math.min(1, (t - arc.delay) / Math.max(0.25, 1 - arc.delay)));
          arc.mat.uniforms.uProgress.value = localT;
          arc.mesh.scale.setScalar(0.88 + 0.22 * localT);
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
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cSec = toColor(secondaryColor ?? pal[1], pal[1], new THREE.Color());
    const dur = Math.max(0.1, duration);
    const dirSign = direction === 'down' ? -1 : 1;

    const group = new THREE.Group();
    group.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    group.renderOrder = 13;

    const geometries = [];
    const materials = [];

    const cylGeo = new THREE.CylinderGeometry(radius * 0.92, radius, height, 28, 1, true);
    cylGeo.translate(0, height * 0.5, 0);
    const cylMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 1 },
        uDir: { value: dirSign },
        uColorA: { value: cMain },
        uColorB: { value: cSec },
        uHdrBoost: { value: Math.min(1.32, hdrBoost * 0.76) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFade;
        uniform float uDir;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uHdrBoost;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float vertMask = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float streakA = 0.5 + 0.5 * sin(vUv.x * 31.415 + vUv.y * 4.0 - uTime * 7.5 * uDir);
          float streakB = 0.5 + 0.5 * sin(vUv.x * 18.849 - vUv.y * 8.0 - uTime * 11.0 * uDir);
          float ribbons = pow(streakA * 0.55 + streakB * 0.45, 1.55);
          float fres = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.45);
          float a = clamp((ribbons * 0.52 + fres * 0.36) * vertMask * uFade, 0.0, 0.82);
          if (a <= 0.002) discard;
          vec3 col = mix(uColorA, uColorB, ribbons * 0.65) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const cylMesh = new THREE.Mesh(cylGeo, cylMat);
    group.add(cylMesh);
    geometries.push(cylGeo);
    materials.push(cylMat);

    const ringCount = Math.max(0, Math.min(6, Math.round(rings)));
    const ringGeo = new THREE.TorusGeometry(radius * 0.98, 0.032, 8, 36);
    ringGeo.rotateX(Math.PI * 0.5);
    geometries.push(ringGeo);

    const ringItems = [];
    const ringBoost = Math.min(1.38, hdrBoost * 0.76);
    for (let i = 0; i < ringCount; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? cSec.clone().multiplyScalar(ringBoost) : cMain.clone().multiplyScalar(ringBoost),
        transparent: true,
        opacity: 0.9,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      group.add(rMesh);
      materials.push(rMat);
      ringItems.push({ mesh: rMesh, mat: rMat, offset: i / Math.max(1, ringCount) });
    }

    this.scene?.add(group);

    this.activeEffects.push({
      type: 'auraPillar',
      life: dur,
      maxLife: dur,
      root: group,
      geometries,
      materials,
      update: (t, _dt, elapsed) => {
        const fade = Math.sin(t * Math.PI);
        const expand = 0.85 + 0.25 * Math.sin(t * Math.PI * 0.5);
        cylMesh.scale.set(expand, 1, expand);
        cylMat.uniforms.uTime.value = elapsed;
        cylMat.uniforms.uFade.value = fade;

        for (const ring of ringItems) {
          const rt = (t * 1.15 + ring.offset) % 1;
          const yFrac = direction === 'down' ? 1 - rt : rt;
          ring.mesh.position.y = yFrac * height;
          const s = 0.88 + 0.3 * rt;
          ring.mesh.scale.setScalar(s);
          ring.mat.opacity = Math.sin(rt * Math.PI) * fade * 0.92;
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

    const from = toVec3(fromPos, new THREE.Vector3());
    const to = toVec3(toPos, new THREE.Vector3());
    const pal = resolvePalette(style);
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cCore = toColor(pal[2], 0xffffff, new THREE.Color());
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

      if (shape === 'boulder') {
        const geo = new THREE.DodecahedronGeometry(size * 1.15, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: cMain,
          roughness: 0.72,
          metalness: 0.12,
        });
        group.add(new THREE.Mesh(geo, mat));
        geometries.push(geo);
        materials.push(mat);
      } else if (shape === 'shard') {
        const geo = new THREE.OctahedronGeometry(size, 0);
        geo.scale(0.55, 0.55, 1.75);
        const mat = new THREE.MeshBasicMaterial({
          color: cMain.clone().multiplyScalar(hdrBoost),
          transparent: true,
          opacity: 0.94,
          toneMapped: false,
        });
        group.add(new THREE.Mesh(geo, mat));
        geometries.push(geo);
        materials.push(mat);
      } else if (shape === 'star') {
        const geo = createStarProjectileGeometry(size);
        const mat = new THREE.MeshBasicMaterial({
          color: cMain.clone().multiplyScalar(hdrBoost),
          toneMapped: false,
        });
        group.add(new THREE.Mesh(geo, mat));
        geometries.push(geo);
        materials.push(mat);
      } else if (shape === 'leaf') {
        const geo = createLeafProjectileGeometry(size);
        const mat = new THREE.MeshBasicMaterial({
          color: cMain.clone().multiplyScalar(hdrBoost * 0.95),
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        group.add(new THREE.Mesh(geo, mat));
        geometries.push(geo);
        materials.push(mat);
      } else if (shape === 'bubble') {
        const geo = new THREE.SphereGeometry(size * 1.05, 16, 12);
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          uniforms: {
            uColorA: { value: cMain },
            uColorB: { value: cCore },
            uHdrBoost: { value: hdrBoost },
          },
          vertexShader: `
            varying vec3 vNormalV;
            varying vec3 vViewDir;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormalV = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            uniform float uHdrBoost;
            varying vec3 vNormalV;
            varying vec3 vViewDir;
            void main() {
              float fres = pow(1.0 - max(0.0, dot(normalize(vNormalV), normalize(vViewDir))), 1.7);
              float spec = pow(max(0.0, dot(normalize(vNormalV), normalize(vec3(0.4, 0.7, 0.6)))), 14.0);
              float a = clamp(0.18 + fres * 0.78 + spec * 0.85, 0.0, 1.0);
              vec3 col = mix(uColorA, uColorB, clamp(fres * 0.5 + spec, 0.0, 1.0)) * uHdrBoost;
              gl_FragColor = vec4(col, a);
            }
          `,
        });
        group.add(new THREE.Mesh(geo, mat));
        geometries.push(geo);
        materials.push(mat);
      } else {
        // 'orb' default: radiant core + additive halo
        const coreGeo = new THREE.IcosahedronGeometry(size * 0.72, 2);
        const coreMat = new THREE.MeshBasicMaterial({
          color: cCore.clone().multiplyScalar(hdrBoost * 1.1),
          toneMapped: false,
        });
        const haloGeo = new THREE.SphereGeometry(size * 1.35, 16, 12);
        const haloMat = new THREE.ShaderMaterial({
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          uniforms: {
            uColor: { value: cMain },
            uHdrBoost: { value: hdrBoost },
          },
          vertexShader: `
            varying vec3 vNormalV;
            varying vec3 vViewDir;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormalV = normalize(normalMatrix * normal);
              vViewDir = normalize(-mvPos.xyz);
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uHdrBoost;
            varying vec3 vNormalV;
            varying vec3 vViewDir;
            void main() {
              float center = pow(max(0.0, dot(normalize(vNormalV), normalize(vViewDir))), 1.85);
              float a = clamp(center * 0.92, 0.0, 1.0);
              gl_FragColor = vec4(uColor * uHdrBoost, a);
            }
          `,
        });
        group.add(new THREE.Mesh(coreGeo, coreMat));
        group.add(new THREE.Mesh(haloGeo, haloMat));
        geometries.push(coreGeo, haloGeo);
        materials.push(coreMat, haloMat);
      }

      this.scene?.add(group);

      const totalLife = delay + dur;
      let elapsedFlight = 0;
      let trailAccum = 0;
      let impacted = false;
      const prevPos = startPos.clone();
      const tangent = new THREE.Vector3();

      this.activeEffects.push({
        type: 'projectile',
        life: totalLife,
        maxLife: totalLife,
        root: group,
        geometries,
        materials,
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
            tangent.subVectors(group.position, prevPos);
            if (tangent.lengthSq() > 1e-6) {
              group.lookAt(group.position.x + tangent.x, group.position.y + tangent.y, group.position.z + tangent.z);
            }
            if (shape === 'leaf') {
              group.rotateZ(elapsedFlight * spin);
            }
          } else {
            group.rotation.x += spin * dt;
            group.rotation.y += spin * 1.25 * dt;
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
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cSec = toColor(pal[1], pal[1], new THREE.Color());
    const dur = Math.max(0.08, duration);

    const geo = new THREE.SphereGeometry(1, 28, 20);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uProgress: { value: 0 },
        uColorA: { value: cMain },
        uColorB: { value: cSec },
        uOpacity: { value: opacity },
        uHex: { value: hexPattern ? 1.0 : 0.0 },
        uHdrBoost: { value: Math.min(1.35, hdrBoost * 0.72) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;
        void main() {
          vUv = uv;
          vLocalPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        uniform float uHex;
        uniform float uHdrBoost;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        float hexDist(vec2 p) {
          p = abs(p);
          float c = dot(p, normalize(vec2(1.0, 1.7320508)));
          return max(c, p.x);
        }

        float hexGrid(vec2 uv) {
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float d = 0.5 - hexDist(gv);
          return smoothstep(0.08, 0.02, d);
        }

        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir))), 2.1);
          float scan = 0.5 + 0.5 * sin(vLocalPos.y * 12.0 - uProgress * 14.0);
          float pattern = 0.0;
          if (uHex > 0.5) {
            vec2 hexUv = vec2(vUv.x * 16.0, vUv.y * 8.0);
            pattern = hexGrid(hexUv) * (0.55 + 0.45 * scan);
          } else {
            pattern = scan * 0.22;
          }
          float env = pow(sin(clamp(uProgress, 0.0, 1.0) * 3.14159265), 0.72);
          float a = clamp((fres * 0.78 + pattern * 0.55) * uOpacity * env, 0.0, 0.85);
          if (a <= 0.002) discard;
          vec3 col = mix(uColorA, uColorB, clamp(fres * 0.7 + pattern * 0.4, 0.0, 1.0)) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    mesh.scale.setScalar(startRadius);
    mesh.renderOrder = 14;
    this.scene?.add(mesh);

    this.activeEffects.push({
      type: 'dome',
      life: dur,
      maxLife: dur,
      root: mesh,
      geometries: [geo],
      materials: [mat],
      update: (t) => {
        const ease = 1 - Math.pow(1 - t, 2.5);
        const rad = startRadius + (endRadius - startRadius) * ease;
        mesh.scale.setScalar(rad);
        mesh.rotation.y += 0.015;
        mat.uniforms.uProgress.value = t;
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
    const cGlow = toColor(color ?? pal[1], pal[1], new THREE.Color());
    const cRock = toColor(pal[0], 0x78716c, new THREE.Color());
    const dur = Math.max(0.14, duration);
    const spikeCount = Math.max(3, Math.min(16, Math.round(spikes)));

    const group = new THREE.Group();
    group.position.set(origin.x || 0, origin.y || 0, origin.z || 0);
    group.renderOrder = 11;

    const geometries = [];
    const materials = [];

    // Glowing fissure star on ground
    const crackGeo = new THREE.PlaneGeometry(radius * 2.2, radius * 2.2, 1, 1);
    crackGeo.rotateX(-Math.PI * 0.5);
    const crackMat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      uniforms: {
        uProgress: { value: 0 },
        uColor: { value: cGlow },
        uSpikes: { value: spikeCount },
        uHdrBoost: { value: Math.min(1.38, hdrBoost * 0.88) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uProgress;
        uniform vec3 uColor;
        uniform float uSpikes;
        uniform float uHdrBoost;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float jagged = abs(sin(ang * uSpikes * 0.5 + sin(r * 11.0) * 0.55));
          float fissure = smoothstep(0.32, 0.02, jagged * (0.35 + r * 0.85)) * smoothstep(1.0, 0.25, r);
          float corePool = exp(-r * r * 9.0) * 0.85;
          float env = smoothstep(0.0, 0.14, uProgress) * pow(max(0.0, 1.0 - uProgress), 0.9);
          float a = clamp((fissure + corePool) * env, 0.0, 1.0);
          if (a <= 0.002) discard;
          vec3 col = mix(uColor, vec3(1.0, 0.95, 0.8), corePool * 0.6) * uHdrBoost;
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const crackMesh = new THREE.Mesh(crackGeo, crackMat);
    crackMesh.position.y = 0.03;
    group.add(crackMesh);
    geometries.push(crackGeo);
    materials.push(crackMat);

    // Erupting 3D jagged earth/rock spikes
    const spikeGeo = new THREE.ConeGeometry(radius * 0.14, radius * 0.62, 5);
    spikeGeo.translate(0, radius * 0.31, 0);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: cRock,
      roughness: 0.78,
      metalness: 0.08,
      emissive: cGlow,
      emissiveIntensity: 0.25,
    });
    geometries.push(spikeGeo);
    materials.push(spikeMat);

    const spikeObjs = [];
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const dist = radius * (0.28 + Math.random() * 0.52);
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(Math.cos(a) * dist, -0.05, Math.sin(a) * dist);
      spike.rotation.set(
        (Math.random() - 0.5) * 0.35,
        a,
        -0.28 - Math.random() * 0.22
      );
      const scaleXZ = 0.7 + Math.random() * 0.65;
      const targetScaleY = 0.75 + Math.random() * 0.85;
      spike.scale.set(scaleXZ, 0.01, scaleXZ);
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
          s.mesh.scale.set(s.scaleXZ, Math.max(0.01, sy * s.targetScaleY), s.scaleXZ);
        }
      },
    });
  }

  spawnLightFlash(origin, colorHex = 0xffffff, opts = {}) {
    if (!origin) return;
    const { intensity = 6.0, distance = 9.0, duration = 0.36 } = opts;
    const dur = Math.max(0.05, duration);

    let chosen = this.lightPool.find((slot) => !slot.active);
    if (!chosen) {
      chosen = this.lightPool.reduce((best, curr) => (curr.life < best.life ? curr : best), this.lightPool[0]);
    }

    chosen.active = true;
    chosen.life = dur;
    chosen.maxLife = dur;
    chosen.baseIntensity = intensity;
    toColor(colorHex, 0xffffff, chosen.light.color);
    chosen.light.distance = distance;
    chosen.light.intensity = intensity;
    chosen.light.position.set(origin.x || 0, (origin.y || 0) + 0.45, origin.z || 0);
  }

  // ---------------------------------------------------------------------------
  // 4. Frame update, cleanup, disposal
  // ---------------------------------------------------------------------------

  _destroyEffect(effect) {
    if (effect.root) {
      this.scene?.remove(effect.root);
    }
    for (const geo of effect.geometries || []) {
      geo?.dispose?.();
    }
    for (const mat of effect.materials || []) {
      mat?.dispose?.();
    }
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

  clear() {
    for (let i = 0; i < this.glowCapacity; i++) {
      this.glowSlots[i].active = false;
      this.glowAlphas[i] = 0;
      this.glowSizes[i] = 0;
    }
    this._markLayerDirty('glow');

    for (let i = 0; i < this.smokeCapacity; i++) {
      this.smokeSlots[i].active = false;
      this.smokeAlphas[i] = 0;
      this.smokeSizes[i] = 0;
    }
    this._markLayerDirty('smoke');

    _tmpDummy.position.set(0, -999, 0);
    _tmpDummy.rotation.set(0, 0, 0);
    _tmpDummy.scale.setScalar(0);
    _tmpDummy.updateMatrix();

    for (let i = 0; i < this.sparkCapacity; i++) {
      this.sparkSlots[i].active = false;
      this.sparkMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this._markLayerDirty('spark');

    for (let i = 0; i < this.shardCapacity; i++) {
      this.shardSlots[i].active = false;
      this.shardMesh.setMatrixAt(i, _tmpDummy.matrix);
    }
    this._markLayerDirty('shard');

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

    this.scene?.remove(this.glowPoints);
    this.glowGeo.dispose();
    this.glowMat.dispose();

    this.scene?.remove(this.smokePoints);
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
