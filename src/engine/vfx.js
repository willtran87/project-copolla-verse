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

const GLOW_CAPACITY = 640;
const SPARK_CAPACITY = 520;
const SMOKE_CAPACITY = 220;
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

function createCrescentSlashGeometry(radius = 1.0, arcSpan = Math.PI * 1.18, segments = 7) {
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
    curveSegments: 3,
  });
  geo.center();
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function makeSparkMaterial() {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_point_sprite',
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
        float outerMask = (1.0 - smoothstep(0.88, 0.96, dx))
                        * (1.0 - smoothstep(0.90, 0.98, dy));
        if (outerMask <= 0.02) discard;
        float coreBand = (1.0 - smoothstep(0.32, 0.38, dx))
                       * (1.0 - smoothstep(0.60, 0.68, dy));
        float lum = clamp(max(vColor.r, max(vColor.g, vColor.b)), 0.0, 1.0);
        vec3 outerCol = vColor * 1.08;
        vec3 coreCol = vColor * 1.45 + vec3(0.42) * lum;
        vec3 col = mix(outerCol, coreCol, coreBand);
        gl_FragColor = vec4(col, outerMask);
      }
    `,
  });
}

function makeShockwaveMaterial({
  c1 = new THREE.Color(0xffffff),
  c2 = new THREE.Color(0xcbd5e1),
  opacity = 0.92,
  thickness = 0.32,
  hdrBoost = 1.65,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_shockwave',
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
      varying float vBand;
      void main() {
        float r = length(position.xy);
        vBand = clamp((r - 0.62) / 0.38, 0.0, 1.0);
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
      varying float vBand;
      void main() {
        float rimStart = clamp(0.68 - (uThickness - 0.32) * 0.3, 0.48, 0.78);
        float innerCut = smoothstep(0.0, 0.04, vBand);
        float outerCut = 1.0 - smoothstep(0.96, 1.0, vBand);
        float rimMask = smoothstep(rimStart - 0.02, rimStart + 0.02, vBand);

        float fade = pow(max(0.0, 1.0 - uProgress), 1.05);
        float alpha = clamp(innerCut * outerCut * mix(0.84, 0.96, rimMask) * uOpacity * fade, 0.0, 0.96);
        if (alpha <= 0.02) discard;

        vec3 innerCol = mix(uColorB, uColorA, 0.65);
        vec3 rimCol = mix(uColorA, vec3(1.0), 0.55);
        vec3 finalCol = mix(innerCol, rimCol, rimMask) * uHdrBoost;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

function makeBeamCoreMaterial({ cCore = new THREE.Color(0xffffff), hdrBoost = 1.85, pulseSpeed = 14 } = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_beam_core',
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
        float faceDot = abs(dot(normalize(vNormalV), normalize(vViewDir)));
        float facetStep = mix(0.84, 1.0, step(0.45, faceDot));
        float endCap = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
        float chev = fract(vUv.y * 5.0 - uTime * uPulseSpeed * 0.35);
        float pulseBand = mix(0.88, 1.0, step(0.35, chev));
        float a = clamp(endCap * pulseBand * uFade, 0.0, 1.0);
        if (a <= 0.02) discard;
        gl_FragColor = vec4(uColor * facetStep * uHdrBoost, a);
      }
    `,
  });
}

function makeBeamOuterMaterial({
  cMain = new THREE.Color(0xff551a),
  cSec = new THREE.Color(0xffb703),
  hdrBoost = 1.85,
  pulseSpeed = 14,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_beam_outer',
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
        float endCap = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
        float hexU = abs(fract(vUv.x * 6.0) - 0.5) * 2.0;
        float chev = fract(vUv.y * 6.0 - uTime * uPulseSpeed * 0.42 - hexU * 0.52);
        float bandA = smoothstep(0.42, 0.46, chev);
        float bandB = smoothstep(0.76, 0.80, chev);
        float fres = 1.0 - abs(dot(normalize(vNormalV), normalize(vViewDir)));
        float rimStep = smoothstep(0.50, 0.56, fres);
        float a = clamp((0.46 + bandA * 0.34 + rimStep * 0.16) * endCap * uFade, 0.0, 0.9);
        if (a <= 0.02) discard;
        vec3 col = mix(uColorA, uColorB, clamp(bandA * 0.6 + bandB * 0.35 + rimStep * 0.25, 0.0, 1.0)) * uHdrBoost;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

function makeBeamOrbMaterial({
  cCore = new THREE.Color(0xffffff),
  cMain = new THREE.Color(0xff551a),
  hdrBoost = 1.85,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_beam_orb',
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
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uFade;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uHdrBoost;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 dpdx = dFdx(vViewPos);
        vec3 dpdy = dFdy(vViewPos);
        vec3 flatCross = cross(dpdx, dpdy);
        vec3 N = dot(flatCross, flatCross) > 1e-10 ? normalize(flatCross) : normalize(vNormalV);
        vec3 V = normalize(-vViewPos);
        float rim = smoothstep(0.42, 0.50, 1.0 - max(0.0, dot(N, V)));
        float celLit = mix(0.76, 1.0, step(0.25, dot(N, normalize(vec3(0.4, 0.8, 0.5)))));
        float a = clamp((0.86 + rim * 0.14) * uFade, 0.0, 0.96);
        if (a <= 0.02) discard;
        vec3 col = mix(uColorB, uColorA, rim * 0.7 + celLit * 0.25) * celLit * uHdrBoost;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

function makeLightningMaterial({
  cOuter = new THREE.Color(0xfef08a),
  cCore = new THREE.Color(0xffffff),
  hdrBoost = 2.1,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_lightning',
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
        float outerCut = 1.0 - smoothstep(0.84, 0.96, dist);
        float innerBolt = 1.0 - smoothstep(0.32, 0.42, dist);
        float a = clamp(outerCut * uFade, 0.0, 1.0);
        if (a <= 0.02) discard;
        vec3 col = mix(uColorOuter, uColorCore, innerBolt) * uHdrBoost;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

function makeSlashMaterial({
  cMain = new THREE.Color(0xf8fafc),
  cCore = new THREE.Color(0xffffff),
  hdrBoost = 1.8,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_slash',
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
        float head = clamp(uProgress * 1.85, 0.0, 1.15);
        float tail = clamp((uProgress - 0.28) * 1.65, 0.0, 1.1);
        float wipeIn = 1.0 - smoothstep(head - 0.04, head, vUv.x);
        float wipeOut = smoothstep(tail - 0.05, tail, vUv.x);
        float arcMask = wipeIn * wipeOut;
        if (arcMask <= 0.05) discard;

        float innerCut = smoothstep(0.06, 0.12, vUv.y);
        float razorBand = smoothstep(0.66, 0.72, vUv.y);
        float alpha = clamp(step(0.45, arcMask) * innerCut * mix(0.86, 0.98, razorBand), 0.0, 0.98);
        if (alpha <= 0.02) discard;
        vec3 col = mix(uColorMain, uColorCore, razorBand * 0.85) * uHdrBoost;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function makeProjectileOrbMaterial({
  cMain = new THREE.Color(0x0ea5e9),
  cCore = new THREE.Color(0xffffff),
  hdrBoost = 1.75,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_projectile_orb',
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uColorA: { value: cMain },
      uColorB: { value: cCore },
      uHdrBoost: { value: Math.min(1.42, hdrBoost * 0.78) },
    },
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uHdrBoost;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 dpdx = dFdx(vViewPos);
        vec3 dpdy = dFdy(vViewPos);
        vec3 flatCross = cross(dpdx, dpdy);
        vec3 N = dot(flatCross, flatCross) > 1e-10 ? normalize(flatCross) : normalize(vNormalV);
        vec3 V = normalize(-vViewPos);
        float fres = smoothstep(0.45, 0.55, 1.0 - max(0.0, dot(N, V)));
        float spec = smoothstep(0.74, 0.80, dot(N, normalize(vec3(0.4, 0.75, 0.55))));
        float a = clamp(0.30 + fres * 0.48 + spec * 0.65, 0.0, 0.94);
        vec3 col = mix(uColorA, uColorB, clamp(fres * 0.45 + spec * 0.85, 0.0, 1.0)) * uHdrBoost;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

function makeDomeMaterial({
  cMain = new THREE.Color(0xec4899),
  cSec = new THREE.Color(0xf472b6),
  opacity = 0.85,
  hexPattern = false,
  hdrBoost = 1.65,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_dome',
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
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewPos = mvPos.xyz;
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
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 dpdx = dFdx(vViewPos);
        vec3 dpdy = dFdy(vViewPos);
        vec3 flatCross = cross(dpdx, dpdy);
        vec3 N = dot(flatCross, flatCross) > 1e-10 ? normalize(flatCross) : normalize(vNormalV);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(-vViewPos);

        float fres = 1.0 - abs(dot(N, V));
        float rimBand = smoothstep(0.46, 0.54, fres);
        float facetLight = mix(0.74, 1.0, step(0.22, dot(N, normalize(vec3(0.4, 0.85, 0.5)))));
        float scanStep = step(0.55, fract(vLocalPos.y * 3.5 - uProgress * 5.0));
        float pattern = uHex > 0.5 ? scanStep * 0.34 : scanStep * 0.16;

        float env = pow(sin(clamp(uProgress, 0.0, 1.0) * 3.14159265), 0.72);
        float a = clamp((0.18 + rimBand * 0.44 + pattern) * uOpacity * env, 0.0, 0.78);
        if (a <= 0.02) discard;
        vec3 col = mix(uColorA, uColorB, clamp(rimBand * 0.65 + pattern, 0.0, 1.0)) * facetLight * uHdrBoost;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

function makeGroundCrackMaterial({
  cGlow = new THREE.Color(0xfbbf24),
  spikeCount = 8,
  hdrBoost = 1.4,
} = {}) {
  return new THREE.ShaderMaterial({
    customProgramCacheKey: () => 'vfx_ground_crack',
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
        float sector = 6.2831853 / max(3.0, uSpikes);
        float localAng = mod(ang + 3.14159265, sector) - sector * 0.5;
        float zig = abs(fract(r * 3.0) - 0.5) * 0.24;
        float crackDist = abs(localAng) * (0.35 + r * 0.9) - zig * 0.3;
        float polyR = r * cos(localAng);
        float fissure = (1.0 - smoothstep(0.10, 0.14, crackDist))
                      * (1.0 - smoothstep(0.78, 0.86, polyR));
        float corePool = 1.0 - smoothstep(0.24, 0.29, polyR);
        float env = smoothstep(0.0, 0.12, uProgress) * (1.0 - smoothstep(0.68, 1.0, uProgress));
        float mask = clamp(max(fissure, corePool), 0.0, 1.0);
        float a = clamp(mask * env, 0.0, 0.96);
        if (a <= 0.02) discard;
        vec3 col = mix(uColor, vec3(1.0, 0.95, 0.82), corePool * 0.72) * uHdrBoost;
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
    this._poolActiveCount = { glow: 0, smoke: 0, spark: 0, shard: 0 };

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

    const geo = this._geoCache.ring;
    const mat = makeShockwaveMaterial({ c1, c2, opacity, thickness, hdrBoost });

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

    // 1. Inner white-hot hexagonal prism core
    const coreMat = makeBeamCoreMaterial({ cCore, hdrBoost, pulseSpeed });
    const coreMesh = new THREE.Mesh(this._geoCache.beamCoreCyl, coreMat);
    coreMesh.scale.set(radius, len, radius);
    group.add(coreMesh);
    materials.push(coreMat);

    // 2. Outer 6-sided hexagonal faceted prism sheath with quantized cel chevrons
    const outerMat = makeBeamOuterMaterial({ cMain, cSec, hdrBoost, pulseSpeed });
    const outerMesh = new THREE.Mesh(this._geoCache.beamOuterCyl, outerMat);
    outerMesh.scale.set(radius, len, radius);
    group.add(outerMesh);
    materials.push(outerMat);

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
    const orbMat = makeBeamOrbMaterial({ cCore, cMain, hdrBoost });
    const edgeMat = new THREE.LineBasicMaterial({
      color: cCore.clone().multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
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
    materials.push(orbMat, edgeMat);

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

    const mat = makeLightningMaterial({ cOuter, cCore, hdrBoost });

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
      const mat = makeSlashMaterial({ cMain, cCore, hdrBoost });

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
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cSec = toColor(secondaryColor ?? pal[1], pal[1], new THREE.Color());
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

      let counterShell = null;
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
        const mat = makeProjectileOrbMaterial({ cMain, cCore, hdrBoost });
        const edgeMat = new THREE.LineBasicMaterial({
          color: cCore.clone().multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          toneMapped: false,
        });
        const mesh = new THREE.Mesh(this._geoCache.icosa0, mat);
        mesh.scale.setScalar(size);
        mesh.add(new THREE.LineSegments(this._geoCache.icosa0Edges, edgeMat));
        group.add(mesh);
        materials.push(mat, edgeMat);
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
          color: cCore.clone().multiplyScalar(Math.min(1.42, hdrBoost * 0.78)),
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
    const cMain = toColor(color ?? pal[0], pal[0], new THREE.Color());
    const cSec = toColor(pal[1], pal[1], new THREE.Color());
    const dur = Math.max(0.08, duration);

    const geo = this._geoCache.icosa1;
    const mat = makeDomeMaterial({ cMain, cSec, opacity, hexPattern, hdrBoost });

    const edgeGeo = this._geoCache.icosa1Edges;
    const edgeMat = new THREE.LineBasicMaterial({
      color: cSec.clone().multiplyScalar(Math.min(1.42, hdrBoost * 0.82)),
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
      materials: [mat, edgeMat],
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
    const crackMat = makeGroundCrackMaterial({ cGlow, spikeCount, hdrBoost });
    const crackMesh = new THREE.Mesh(this._geoCache.unitPlane, crackMat);
    crackMesh.scale.set(radius, 1, radius);
    crackMesh.position.y = 0.03;
    group.add(crackMesh);
    materials.push(crackMat);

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
