// Battle PRESENTATION: Arena scene graph: construction of every three.js object the battle owns,
// biome theming, shader prewarm and teardown.
// Installed on BattleScene.prototype.
import * as THREE from 'three';
import { audio } from '../../engine/audio.js';
import { warmupSceneGpu, yieldFrame } from '../../engine/gpuWarmup.js';
import { BattleVfxController } from '../battleVfx.js';
import { BattleArenaEnvironment } from '../battleArenaEnv.js';
import { ARENA_ORIGIN, PLAYER_POS, WILD_POS, BIOME_ARENA_COLORS } from './arenaConstants.js';

export const arenaMethods = {
  /** Constructor half that owns everything visual: arena group, models, camera state, VFX, audio. */
  _initPresentation(scene, camera, vfx) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;

    this.group = new THREE.Group();
    this.group.name = 'BattleArenaGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    /** Audio facade: the rules play sounds only through `this.sfx` (presenter seam). */
    this.sfx = audio;
    this._activeMsgWait = null;
    this._shiftResolve = null;

    this.playerModel = null;
    this.wildModel = null;
    this.trainerNpcModel = null;
    this.joeballModel = null;
    this.activeItemProp = null;
    this._itemPropAnim = null;
    this._itemPropToken = 0;

    this.skyMesh = null;
    this.groundMesh = null;
    this.playerPadMesh = null;
    this.wildPadMesh = null;
    this.playerTrimMesh = null;
    this.wildTrimMesh = null;
    this.playerRimRing = null;
    this.wildRimRing = null;
    this.arenaMotes = null;
    this._moteSeeds = null;
    this._moteDummy = new THREE.Object3D();

    this.camTargetPos = new THREE.Vector3(-2.45, 82.35, 6.65);
    this.camCurrentPos = new THREE.Vector3(-2.45, 82.35, 6.65);
    this.camTargetLook = new THREE.Vector3(0.15, 80.58, -0.45);
    this.camCurrentLook = new THREE.Vector3(0.15, 80.58, -0.45);
    this._baseFov = 38;
    this._elapsed = 0;
    this._camShake = null;
    this._camPulse = null;
    this._skillCamAccent = 0;
    this._lightPulse = null;
    this._shakeOffset = new THREE.Vector3();
    this._sceneHemi = null;
    this._sceneSun = null;
    this._savedLights = null;
    this._baseFillColor = new THREE.Color(0xdbeafe);
    this._baseFillIntensity = 0.82;
    this._baseKeyIntensity = 1.18;
    this._savedFog = null;
    this.arenaEnv = null;

    this._moveFromPos = new THREE.Vector3();
    this._moveToPos = new THREE.Vector3();
    this._lungeStartPos = new THREE.Vector3();
    this._lungeEndPos = new THREE.Vector3();
    this._ballStartPos = new THREE.Vector3();
    this._ballApexPos = new THREE.Vector3();
    this._ballGroundPos = new THREE.Vector3();
    this._pulseColor = new THREE.Color(0xffffff);
    this._lightPulseState = {
      color: this._pulseColor,
      dipAmount: 0.45,
      duration: 0.35,
      elapsed: 0,
    };

    this._buildArena();

    this.battleVfx = new BattleVfxController(this.scene, this.group, this.vfx, {
      addCameraShake: (intensity, duration) => this.addCameraShake(intensity, duration),
      pulseArenaLight: (colorHex, dipAmount, duration) => this.pulseArenaLight(colorHex, dipAmount, duration),
      triggerCameraPulse: (zoomDelta, duration) => this.triggerCameraPulse(zoomDelta, duration),
    });
  },

  _buildArena() {
    const skyGeo = new THREE.SphereGeometry(48, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      customProgramCacheKey: () => 'battle_sky_dome',
      uniforms: {
        uZenith: { value: new THREE.Color(0x2d6cdf) },
        uMid: { value: new THREE.Color(0x67b3ef) },
        uHorizon: { value: new THREE.Color(0xaad6f5) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vLocalPos;
        void main() {
          vec3 dir = normalize(vLocalPos);
          float h = clamp(dir.y, -0.15, 1.0);
          float lowMix = smoothstep(-0.08, 0.24, h);
          float highMix = smoothstep(0.18, 0.85, h);
          vec3 col = mix(uHorizon, uMid, lowMix);
          col = mix(col, uZenith, highMix);

          float horizonBand = exp(-abs(dir.y) * 9.0) * 0.16;
          col = mix(col, uHorizon * 1.06, horizonBand);

          col = min(col, vec3(0.82));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.copy(ARENA_ORIGIN);
    this.group.add(this.skyMesh);

    const groundGeo = new THREE.CylinderGeometry(28, 28, 0.4, 40);
    const groundMat = new THREE.MeshLambertMaterial({
      color: 0xa7d996,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.position.set(ARENA_ORIGIN.x, ARENA_ORIGIN.y - 0.2, ARENA_ORIGIN.z);
    this.groundMesh.receiveShadow = true;
    this.group.add(this.groundMesh);

    for (const [pos, col, padKey, trimKey, rimKey] of [
      [PLAYER_POS, 0x76c473, 'playerPadMesh', 'playerTrimMesh', 'playerRimRing'],
      [WILD_POS, 0x76c473, 'wildPadMesh', 'wildTrimMesh', 'wildRimRing'],
    ]) {
      const trimGeo = new THREE.CylinderGeometry(1.52, 1.56, 0.03, 32);
      const trimMat = new THREE.MeshLambertMaterial({
        color: 0xfef9c3,
      });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(pos.x, ARENA_ORIGIN.y + 0.005, pos.z);
      trim.scale.set(1.22, 1, 0.86);
      trim.rotation.y = -Math.PI / 4;
      trim.receiveShadow = true;
      this[trimKey] = trim;
      this.group.add(trim);

      const padGeo = new THREE.CylinderGeometry(1.34, 1.38, 0.04, 32);
      const padMat = new THREE.MeshLambertMaterial({
        color: col,
      });
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(pos.x, ARENA_ORIGIN.y + 0.015, pos.z);
      pad.scale.set(1.22, 1, 0.86);
      pad.rotation.y = -Math.PI / 4;
      pad.receiveShadow = true;
      this[padKey] = pad;
      this.group.add(pad);

      const rimGeo = new THREE.TorusGeometry(1.56, 0.028, 4, 16);
      rimGeo.rotateX(Math.PI / 2);
      const rimMat = new THREE.MeshLambertMaterial({
        color: 0xa3e635,
        emissive: 0xa3e635,
        emissiveIntensity: 0.35,
        flatShading: true,
        transparent: true,
        opacity: 0.65,
      });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(pos.x, ARENA_ORIGIN.y + 0.026, pos.z);
      rim.scale.set(1.22, 1, 0.86);
      rim.rotation.y = -Math.PI / 4;
      this[rimKey] = rim;
      this.group.add(rim);
    }

    // Crisp low-poly faceted diamond atmospheric motes (24 instanced octahedra)
    const moteCount = 24;
    this._moteSeeds = new Array(moteCount);
    const moteGeo = new THREE.OctahedronGeometry(0.048, 0);
    const moteMat = new THREE.MeshLambertMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.4,
      flatShading: true,
      transparent: true,
      opacity: 0.78,
    });
    this.arenaMotes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.arenaMotes.frustumCulled = false;
    this.arenaMotes.castShadow = false;
    this.arenaMotes.receiveShadow = false;
    for (let i = 0; i < moteCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.6 + Math.random() * 8.2;
      const x = ARENA_ORIGIN.x + Math.cos(angle) * radius;
      const y = ARENA_ORIGIN.y + 0.35 + Math.random() * 4.6;
      const z = ARENA_ORIGIN.z + Math.sin(angle) * radius;
      const scale = 0.75 + Math.random() * 0.55;
      const rotSpeedX = (Math.random() - 0.5) * 1.4;
      const rotSpeedY = (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 1.1);
      this._moteSeeds[i] = {
        baseX: x,
        baseZ: z,
        yOffset: y - ARENA_ORIGIN.y,
        speed: 0.14 + Math.random() * 0.24,
        drift: 0.12 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
        scale,
        rotSpeedX,
        rotSpeedY,
      };
      this._moteDummy.position.set(x, y, z);
      this._moteDummy.rotation.set(i * 0.4, i * 0.7, 0);
      this._moteDummy.scale.setScalar(scale);
      this._moteDummy.updateMatrix();
      this.arenaMotes.setMatrixAt(i, this._moteDummy.matrix);
    }
    this.arenaMotes.instanceMatrix.needsUpdate = true;
    this.group.add(this.arenaMotes);

    this._resolveSceneLights();
    this.arenaEnv = new BattleArenaEnvironment(this.group, ARENA_ORIGIN, PLAYER_POS, WILD_POS);
  },

  _resolveSceneLights() {
    if ((!this._sceneHemi || !this._sceneSun) && this.scene) {
      this.scene.traverse((obj) => {
        if (!this._sceneHemi && obj.isHemisphereLight) this._sceneHemi = obj;
        if (!this._sceneSun && obj.isDirectionalLight) this._sceneSun = obj;
      });
    }
  },

  async prewarmAsync(renderer, camera) {
    if (!renderer || !camera || !this.scene) return;
    const biomes = ['lab', 'meadow', 'forest', 'cave', 'gym', 'water', 'ember', 'frost', 'summit'];
    let sliceStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (let i = 0; i < biomes.length; i++) {
      this.arenaEnv?.getGroundTexture?.(biomes[i]);
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (i + 1 < biomes.length && now - sliceStart >= 6) {
        await yieldFrame();
        sliceStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
      }
    }
    this.battleVfx?.prewarm?.();
    const prevVis = this.group.visible;
    const prevTheme = this.arenaEnv?.activeBiome || 'meadow';
    this._applyBiomeTheme('meadow');
    this.group.visible = true;
    this.battleVfx?.setPrewarmVisible?.(true);
    try {
      await warmupSceneGpu(renderer, this.scene, camera, this.group);
    } finally {
      this.battleVfx?.setPrewarmVisible?.(false);
      this.group.visible = prevVis;
      this._applyBiomeTheme(prevTheme);
      if (!this.active) {
        if (this._savedLights) {
          if (this._sceneHemi) {
            this._sceneHemi.color.setHex(this._savedLights.hemiSky);
            this._sceneHemi.groundColor.setHex(this._savedLights.hemiGround);
            this._sceneHemi.intensity = this._savedLights.hemiInt;
          }
          if (this._sceneSun) {
            this._sceneSun.color.setHex(this._savedLights.sunColor);
            this._sceneSun.intensity = this._savedLights.sunInt;
          }
          this._savedLights = null;
        }
        if (this.scene?.fog && this._savedFog) {
          this.scene.fog.color.setHex(this._savedFog.color);
          if ('density' in this.scene.fog) this.scene.fog.density = this._savedFog.density;
          this._savedFog = null;
        }
      }
    }
  },

  prewarm(renderer, camera) {
    if (!renderer || !camera || !this.scene) return;
    for (const biome of ['lab', 'meadow', 'forest', 'cave', 'gym', 'water', 'ember', 'frost', 'summit']) {
      this.arenaEnv?.getGroundTexture?.(biome);
    }
    this.battleVfx?.prewarm?.();
    const prevVis = this.group.visible;
    const prevTheme = this.arenaEnv?.activeBiome || 'meadow';
    this._applyBiomeTheme('meadow');
    this.group.visible = true;
    this.battleVfx?.setPrewarmVisible?.(true);
    renderer.compile(this.scene, camera);
    this.battleVfx?.setPrewarmVisible?.(false);
    this.group.visible = prevVis;
    this._applyBiomeTheme(prevTheme);
    if (!this.active) {
      if (this._savedLights) {
        if (this._sceneHemi) {
          this._sceneHemi.color.setHex(this._savedLights.hemiSky);
          this._sceneHemi.groundColor.setHex(this._savedLights.hemiGround);
          this._sceneHemi.intensity = this._savedLights.hemiInt;
        }
        if (this._sceneSun) {
          this._sceneSun.color.setHex(this._savedLights.sunColor);
          this._sceneSun.intensity = this._savedLights.sunInt;
        }
        this._savedLights = null;
      }
      if (this.scene?.fog && this._savedFog) {
        this.scene.fog.color.setHex(this._savedFog.color);
        if ('density' in this.scene.fog) this.scene.fog.density = this._savedFog.density;
        this._savedFog = null;
      }
    }
  },

  _applyBiomeTheme(biome) {
    const pal = BIOME_ARENA_COLORS[biome] || BIOME_ARENA_COLORS.meadow;
    const groundTex = this.arenaEnv?.setBiome(biome) || null;
    if (this.skyMesh?.material?.uniforms) {
      const u = this.skyMesh.material.uniforms;
      u.uZenith.value.setHex(pal.zenith ?? 0x2d6cdf);
      u.uMid.value.setHex(pal.mid ?? 0x67b3ef);
      u.uHorizon.value.setHex(pal.horizon ?? 0xaad6f5);
    }
    if (this.groundMesh?.material) {
      const hadMap = Boolean(this.groundMesh.material.map);
      this.groundMesh.material.map = groundTex;
      this.groundMesh.material.color.setHex(groundTex ? 0xffffff : pal.ground);
      if (hadMap !== Boolean(groundTex)) {
        this.groundMesh.material.needsUpdate = true;
      }
    }
    if (this.playerPadMesh?.material) {
      this.playerPadMesh.material.color.setHex(pal.playerPad);
    }
    if (this.wildPadMesh?.material) {
      this.wildPadMesh.material.color.setHex(pal.wildPad);
    }
    if (this.playerTrimMesh?.material) {
      this.playerTrimMesh.material.color.setHex(pal.padTrim ?? 0xfef9c3);
    }
    if (this.wildTrimMesh?.material) {
      this.wildTrimMesh.material.color.setHex(pal.padTrim ?? 0xfef9c3);
    }
    if (this.playerRimRing?.material) {
      const rimHex = pal.rim ?? pal.padTrim ?? 0xa3e635;
      this.playerRimRing.material.color.setHex(rimHex);
      this.playerRimRing.material.emissive.setHex(rimHex);
    }
    if (this.wildRimRing?.material) {
      const rimHex = pal.rim ?? pal.padTrim ?? 0xa3e635;
      this.wildRimRing.material.color.setHex(rimHex);
      this.wildRimRing.material.emissive.setHex(rimHex);
    }
    if (this.arenaMotes?.material) {
      const moteHex = pal.mote ?? 0xfef08a;
      this.arenaMotes.material.color.setHex(moteHex);
      this.arenaMotes.material.emissive.setHex(moteHex);
    }

    this._resolveSceneLights();
    if (!this._savedLights) {
      this._savedLights = {
        hemiSky: this._sceneHemi?.color?.getHex?.() ?? 0xf0f9ff,
        hemiGround: this._sceneHemi?.groundColor?.getHex?.() ?? 0x3b6e38,
        hemiInt: this._sceneHemi?.intensity ?? 1.08,
        sunColor: this._sceneSun?.color?.getHex?.() ?? 0xfff5db,
        sunInt: this._sceneSun?.intensity ?? 1.55,
      };
    }

    this._baseFillColor.setHex(pal.fillSky ?? 0xdbeafe);
    this._baseFillIntensity = pal.fillInt ?? 0.82;
    this._baseKeyIntensity = pal.keyInt ?? 1.18;
    if (this._sceneHemi) {
      this._sceneHemi.color.copy(this._baseFillColor);
      this._sceneHemi.groundColor.setHex(pal.fillGround ?? 0x3b4d70);
      this._sceneHemi.intensity = this._baseFillIntensity;
    }
    if (this._sceneSun) {
      this._sceneSun.color.setHex(pal.keyColor ?? 0xfff1d6);
      this._sceneSun.intensity = this._baseKeyIntensity;
    }

    if (this.scene?.fog) {
      if (!this._savedFog) {
        this._savedFog = {
          color: this.scene.fog.color.getHex(),
          density: this.scene.fog.density ?? 0.0085,
        };
      }
      if (pal.fogColor !== undefined) this.scene.fog.color.setHex(pal.fogColor);
      if (pal.fogDensity !== undefined && 'density' in this.scene.fog) {
        this.scene.fog.density = pal.fogDensity;
      }
    }
  },

  _applyArenaBiome(biome) {
    this._applyBiomeTheme(biome);
  },

  /** Show the arena group, drop the previous battle's models and theme the arena for `biome`. */
  _showArena(biome) {
    this.group.visible = true;
    this._clearModels();
    this._applyBiomeTheme(biome);
  },

  /** Undo every arena-side change of the battle: VFX, camera effects, scene lights/fog, models. */
  _teardownPresentation() {
    this.battleVfx?.clear?.();
    this._camShake = null;
    this._camPulse = null;
    this._skillCamAccent = 0;
    this._lightPulse = null;
    if (this._savedLights) {
      if (this._sceneHemi) {
        this._sceneHemi.color.setHex(this._savedLights.hemiSky);
        this._sceneHemi.groundColor.setHex(this._savedLights.hemiGround);
        this._sceneHemi.intensity = this._savedLights.hemiInt;
      }
      if (this._sceneSun) {
        this._sceneSun.color.setHex(this._savedLights.sunColor);
        this._sceneSun.intensity = this._savedLights.sunInt;
      }
      this._savedLights = null;
    }
    if (this.scene?.fog && this._savedFog) {
      this.scene.fog.color.setHex(this._savedFog.color);
      if ('density' in this.scene.fog) this.scene.fog.density = this._savedFog.density;
      this._savedFog = null;
    }
    if (this.camera && this.camera.fov !== this._baseFov) {
      this.camera.fov = this._baseFov;
      this.camera.updateProjectionMatrix();
    }
    this._clearModels();
  },
};
