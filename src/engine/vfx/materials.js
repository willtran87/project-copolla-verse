/**
 * VFX: shader material factories. Split out of ../vfx.js; behaviour unchanged.
 */
import * as THREE from 'three';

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

export {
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
};
