import * as THREE from 'three';
import { BespokeSkillVfx, ensureBespokeVfxLoaded } from './bespokeVfx.js';
import { SIGNATURE_SPECS, cleanMoveKey, toVec3, makeHexBarrierMaterial, createBlazingStarShape } from './battleVfx/helpers.js';
import { installMethods } from './battleVfx/installMethods.js';
import { windupMethods } from './battleVfx/windup.js';
import { travelMethods } from './battleVfx/travel.js';
import { impactMethods } from './battleVfx/impact.js';
import { statusMoveMethods } from './battleVfx/statusMoves.js';
import { lifecycleMethods } from './battleVfx/lifecycle.js';
import { persistentMethods } from './battleVfx/persistent.js';

export class BattleVfxController {
  constructor(scene, battleGroup, vfx, callbacks = {}) {
    this.scene = scene || null;
    this.battleGroup = battleGroup || null;
    this.vfx = vfx || null;
    this.callbacks = callbacks || {};

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'BattleVfxRoot';
    this.persistentGroup = new THREE.Group();
    this.persistentGroup.name = 'BattleVfxPersistent';
    this.transientGroup = new THREE.Group();
    this.transientGroup.name = 'BattleVfxTransient';
    this.rootGroup.add(this.persistentGroup, this.transientGroup);

    if (this.battleGroup) {
      this.battleGroup.add(this.rootGroup);
    } else if (this.scene) {
      this.scene.add(this.rootGroup);
    }

    this._timers = [];
    this._transients = [];
    this._persistent = {
      player: this._createSideState('player'),
      enemy: this._createSideState('enemy'),
    };
    this._persistentSides = [this._persistent.player, this._persistent.enemy];
    this._lastMoveFromPos = null;
    this._lastMoveToPos = null;
    this._arenaGroundYCache = undefined;

    this._shared = null;
    this._shaderAnchorGroup = null;
    this._anchorMaterials = [];
    this._statusMatCache = new Map();
    this._joeBurstTex = null;
    this._joeBurstPool = [];
    this.bespoke = new BespokeSkillVfx(this);
  }

  _createSideState(side) {
    const group = new THREE.Group();
    group.name = `BattleVfxSide_${side}`;
    this.persistentGroup.add(group);
    return {
      side,
      group,
      basePos: new THREE.Vector3(),
      otherPos: new THREE.Vector3(),
      hasCreature: false,
      status: null,
      volKey: '',
      statusObj: null,
      reflectObj: null,
      lightScreenObj: null,
      leechSeedObj: null,
      confusedObj: null,
      focusObj: null,
      mistObj: null,
      nextBurnAt: 0,
      nextParaAt: 0,
      nextPoisonAt: 0,
      nextSleepAt: 0,
    };
  }

  _ensureShared() {
    if (this._shared) return this._shared;
    const starGeo = new THREE.ExtrudeGeometry(createBlazingStarShape(0.95, 0.38, 5), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 1,
    });
    starGeo.center();

    const barrierGeo = new THREE.CircleGeometry(0.96, 6);
    const barrierEdgeGeo = new THREE.EdgesGeometry(barrierGeo);
    const barrierRimGeo = new THREE.RingGeometry(0.85, 0.99, 6);
    const barrierRimEdgeGeo = new THREE.EdgesGeometry(barrierRimGeo);
    const icePrismGeo = new THREE.CylinderGeometry(0.56, 0.72, 1.24, 6, 1, false);
    const icePrismEdgeGeo = new THREE.EdgesGeometry(icePrismGeo);
    const iceShardGeo = new THREE.ConeGeometry(0.24, 0.85, 5);
    const iceShardEdgeGeo = new THREE.EdgesGeometry(iceShardGeo);
    const ringGeo = new THREE.RingGeometry(0.62, 0.74, 8);
    const ringEdgeGeo = new THREE.EdgesGeometry(ringGeo);

    this._shared = {
      starGeo,
      barrierGeo,
      barrierEdgeGeo,
      barrierRimGeo,
      barrierRimEdgeGeo,
      icePrismGeo,
      icePrismEdgeGeo,
      iceShardGeo,
      iceShardEdgeGeo,
      seedGeo: new THREE.OctahedronGeometry(0.085, 0),
      bubbleGeo: new THREE.IcosahedronGeometry(0.08, 0),
      emberGeo: new THREE.OctahedronGeometry(0.055, 0),
      moteGeo: new THREE.OctahedronGeometry(0.075, 0),
      confusedStarGeo: new THREE.OctahedronGeometry(0.075, 0),
      ringGeo,
      ringEdgeGeo,
      daimonjiOuterMat: new THREE.MeshLambertMaterial({
        color: 0xff551a,
        emissive: 0xff3d00,
        emissiveIntensity: 0.65,
        flatShading: true,
      }),
      daimonjiCoreMat: new THREE.MeshLambertMaterial({
        color: 0xfef08a,
        emissive: 0xffb703,
        emissiveIntensity: 0.85,
        flatShading: true,
      }),
    };
    for (const res of Object.values(this._shared)) {
      if (res) {
        res.userData = res.userData || {};
        res.userData.shared = true;
      }
    }
    return this._shared;
  }

  ensureReady() {
    return ensureBespokeVfxLoaded();
  }

  prewarm() {
    const shared = this._ensureShared();
    this.bespoke?.prewarm?.();
    if (this._shaderAnchorGroup) return;
    const anchor = new THREE.Group();
    anchor.name = 'BattleVfxShaderAnchors';
    anchor.position.set(0, -9999, 0);
    anchor.scale.setScalar(0.0001);
    anchor.visible = false;

    const hexMat = makeHexBarrierMaterial(0x38bdf8, 0xe0f2fe);
    const opaqueFront = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x111111,
      emissiveIntensity: 0.1,
      flatShading: true,
      side: THREE.FrontSide,
    });
    const opaqueDouble = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x111111,
      emissiveIntensity: 0.1,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const transFront = new THREE.MeshLambertMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      flatShading: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const transDouble = new THREE.MeshLambertMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      flatShading: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });

    const hexMesh = new THREE.Mesh(shared.barrierGeo, hexMat);
    const m1 = new THREE.Mesh(shared.icePrismGeo, opaqueFront);
    const m2 = new THREE.Mesh(shared.icePrismGeo, opaqueDouble);
    const m3 = new THREE.Mesh(shared.icePrismGeo, transFront);
    const m4 = new THREE.Mesh(shared.icePrismGeo, transDouble);
    const edgeLines = new THREE.LineSegments(shared.barrierEdgeGeo, lineMat);
    hexMesh.frustumCulled = false;
    m1.frustumCulled = false;
    m2.frustumCulled = false;
    m3.frustumCulled = false;
    m4.frustumCulled = false;
    edgeLines.frustumCulled = false;

    anchor.add(hexMesh, m1, m2, m3, m4, edgeLines);
    this._shaderAnchorGroup = anchor;
    this._anchorMaterials = [hexMat, opaqueFront, opaqueDouble, transFront, transDouble, lineMat];
    for (const mat of this._anchorMaterials) {
      mat.userData = mat.userData || {};
      mat.userData.shared = true;
    }
    this.rootGroup.add(anchor);
  }

  setPrewarmVisible(visible) {
    if (this._shaderAnchorGroup) {
      this._shaderAnchorGroup.visible = Boolean(visible);
    }
  }

  _resolveGroundY() {
    if (this._arenaGroundYCache !== undefined) return this._arenaGroundYCache;
    if (!this.battleGroup?.children) {
      this._arenaGroundYCache = null;
      return null;
    }
    for (const child of this.battleGroup.children) {
      if (
        child.isMesh &&
        child.geometry?.type === 'CylinderGeometry' &&
        child.geometry?.parameters?.radiusTop >= 20
      ) {
        const h = child.geometry.parameters.height || 0.4;
        this._arenaGroundYCache = child.position.y + h * 0.5;
        return this._arenaGroundYCache;
      }
    }
    this._arenaGroundYCache = null;
    return null;
  }

  /** Split any passed pos into `{ ground, center }` reliably whether caller passed ground pad or +0.75m center. */
  _splitPos(pos, defaultIsCenter = false) {
    const p = toVec3(pos);
    const groundY = this._resolveGroundY();
    let isCenter = defaultIsCenter;
    if (groundY !== null) {
      isCenter = p.y - groundY > 0.36;
    }
    if (isCenter) {
      return {
        center: p.clone(),
        ground: new THREE.Vector3(p.x, groundY !== null ? groundY + 0.02 : p.y - 0.72, p.z),
      };
    }
    return {
      ground: p.clone(),
      center: new THREE.Vector3(p.x, p.y + 0.7, p.z),
    };
  }

  _schedule(delaySec, fn) {
    if (delaySec <= 0) {
      fn();
      return;
    }
    this._timers.push({ remaining: delaySec, fn });
  }

  _addTransient(entry) {
    this.transientGroup.add(entry.mesh);
    this._transients.push(entry);
  }

  _shake(intensity, duration = 0.25) {
    this.callbacks.addCameraShake?.(intensity, duration);
  }

  _pulseLight(colorHex, dipAmount = 0.22, duration = 0.32) {
    this.callbacks.pulseArenaLight?.(colorHex, dipAmount, duration);
  }

  _ensureJoeBurstAssets() {
    if (!this._joeBurstTex) {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Crisp golden starburst behind the "J!" accent
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
      grad.addColorStop(0, 'rgba(254, 249, 195, 0.96)');
      grad.addColorStop(0.45, 'rgba(250, 204, 21, 0.78)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const rays = 8;
      for (let i = 0; i < rays * 2; i++) {
        const r = i % 2 === 0 ? 58 : 26;
        const a = (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();

      // Bold golden "J!" lettering with dark crisp stroke for arena readability
      ctx.font = '900 72px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#3b1d02';
      ctx.strokeText('J!', cx + 2, cy + 3);
      const txtGrad = ctx.createLinearGradient(0, 24, 0, 102);
      txtGrad.addColorStop(0, '#fffbeb');
      txtGrad.addColorStop(0.5, '#facc15');
      txtGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = txtGrad;
      ctx.fillText('J!', cx + 2, cy + 3);
      ctx.restore();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.userData = tex.userData || {};
      tex.userData.shared = true;
      this._joeBurstTex = tex;
    }

    if (this._joeBurstPool.length === 0) {
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this._joeBurstTex,
          transparent: true,
          opacity: 1,
          depthWrite: false,
          toneMapped: false,
        });
        mat.userData = mat.userData || {};
        mat.userData.shared = true;
        const sprite = new THREE.Sprite(mat);
        sprite.visible = false;
        sprite.renderOrder = 20;
        this._joeBurstPool.push({ sprite, mat, inUse: false });
      }
    }
    return this._joeBurstPool;
  }

  _spawnJoeCritBurst(pos, { isOhko = false, animOff = false } = {}) {
    if (animOff || typeof document === 'undefined') return;
    const pool = this._ensureJoeBurstAssets();
    const slot = pool.find((s) => !s.inUse);
    if (!slot) return;
    slot.inUse = true;

    const startX = pos.x + (Math.random() - 0.5) * 0.28;
    const startY = pos.y + (isOhko ? 0.62 : 0.48);
    const startZ = pos.z + 0.12;
    const rise = isOhko ? 1.05 : 0.85;
    const baseScale = isOhko ? 1.38 : 1.06;

    slot.sprite.position.set(startX, startY, startZ);
    slot.sprite.scale.setScalar(baseScale * 0.4);
    slot.sprite.material.opacity = 1;
    slot.sprite.material.rotation = (Math.random() - 0.5) * 0.2;
    slot.sprite.visible = true;

    this._addTransient({
      mesh: slot.sprite,
      age: 0,
      duration: 0.45,
      update: (t) => {
        const easeOut = 1 - (1 - t) * (1 - t);
        slot.sprite.position.set(startX, startY + easeOut * rise, startZ);
        let pop;
        if (t < 0.18) {
          pop = 0.4 + (t / 0.18) * 0.82;
        } else if (t < 0.34) {
          pop = 1.22 - ((t - 0.18) / 0.16) * 0.22;
        } else {
          pop = 1.0 + (t - 0.34) * 0.14;
        }
        slot.sprite.scale.setScalar(baseScale * pop);
        const fade = t < 0.42 ? 1.0 : Math.max(0, 1 - (t - 0.42) / 0.58);
        slot.mat.opacity = fade;
      },
      dispose: () => {
        slot.sprite.visible = false;
        slot.inUse = false;
      },
    });
  }

  _cameraPulse(zoomDelta, duration = 0.24) {
    this.callbacks.triggerCameraPulse?.(zoomDelta, duration);
  }

  _createDaimonjiStarGroup() {
    const shared = this._ensureShared();
    const outerMat = shared.daimonjiOuterMat;
    const coreMat = shared.daimonjiCoreMat;

    const outerMesh = new THREE.Mesh(shared.starGeo, outerMat);
    const coreMesh = new THREE.Mesh(shared.starGeo, coreMat);
    coreMesh.scale.set(0.56, 0.56, 1.24);
    coreMesh.position.z = 0.02;

    const spinGroup = new THREE.Group();
    spinGroup.add(outerMesh, coreMesh);

    const root = new THREE.Group();
    root.add(spinGroup);

    return { root, spinGroup };
  }

  _spawnDaimonjiStar(pos, duration = 0.55, scale = 1.15) {
    const { root, spinGroup } = this._createDaimonjiStarGroup();
    root.position.copy(pos);
    root.scale.setScalar(scale * 0.25);
    if (this.scene?.userData?.camera) {
      root.lookAt(this.scene.userData.camera.position);
    } else {
      root.lookAt(pos.x - 2.2, pos.y + 1.4, pos.z + 5.0);
    }
    this._addTransient({
      mesh: root,
      age: 0,
      duration,
      baseScale: scale,
      update: (t) => {
        let pop;
        if (t < 0.18) {
          const k = t / 0.18;
          pop = 0.2 + 1.02 * Math.sin(k * Math.PI * 0.55);
        } else if (t < 0.72) {
          pop = 1.0 + 0.08 * Math.sin((t - 0.18) * 26.0);
        } else {
          const k = (1 - t) / 0.28;
          pop = Math.max(0.01, k * k);
        }
        root.scale.setScalar(scale * pop);
        spinGroup.rotation.z = t * Math.PI * 1.4;
        spinGroup.rotation.x = Math.sin(t * Math.PI) * 0.22;
        spinGroup.rotation.y = Math.cos(t * Math.PI * 2) * 0.18;
      },
    });
  }

  _spawnFlyingDaimonji(fromPos, toPos, duration = 0.38) {
    const { root, spinGroup } = this._createDaimonjiStarGroup();
    root.position.copy(fromPos);
    root.scale.setScalar(0.45);
    this._addTransient({
      mesh: root,
      age: 0,
      duration,
      update: (t) => {
        root.position.lerpVectors(fromPos, toPos, t);
        root.position.y += Math.sin(t * Math.PI) * 0.38;
        if (this.scene?.userData?.camera) {
          root.lookAt(this.scene.userData.camera.position);
        } else {
          root.lookAt(root.position.x - 2.0, root.position.y + 1.5, root.position.z + 5.2);
        }
        const popIn = t < 0.14 ? 0.35 + (t / 0.14) * 0.65 : 1.0;
        const popOut = t > 0.9 ? Math.max(0.05, (1 - t) / 0.1) : 1.0;
        root.scale.setScalar((0.52 + t * 0.72) * popIn * popOut);
        spinGroup.rotation.z = t * Math.PI * 3.0;
        spinGroup.rotation.x = 0.26;
      },
    });
  }

  /** Classify a Gen-1 or custom move into a rich VFX archetype. */
  classifyMove(move) {
    const style = move?.vfx || move?.type || 'Normal';
    const power = Number(move?.power) || 0;
    const isStatus = move?.category === 'status' || power <= 0;
    const key = cleanMoveKey(move);
    const sig = SIGNATURE_SPECS[key];

    let intensity = 0.75;
    if (move?.explode || sig?.archetype === 'explosion') intensity = 1.55;
    else if (move?.ohko || power >= 120) intensity = 1.4;
    else if (power >= 90) intensity = 1.22;
    else if (power >= 65) intensity = 1.02;
    else if (power > 0) intensity = 0.8;
    else intensity = 0.68;

    if (sig) {
      return {
        archetype: sig.archetype,
        signature: sig.signature,
        style,
        intensity,
        isContact: Boolean(sig.isContact),
      };
    }

    if (isStatus && !move?.specialDamage && !move?.psywave) {
      return {
        archetype: 'status',
        signature: 'status',
        style,
        intensity: 0.7,
        isContact: false,
      };
    }

    if (move?.drain) {
      return { archetype: 'drain', signature: 'drain', style, intensity, isContact: move?.category === 'physical' };
    }
    if (move?.multiHit) {
      return { archetype: 'projectile', signature: 'multihit', style, intensity, isContact: false };
    }

    // Clean type + category fallbacks
    if (style === 'Electric' && move?.category === 'special') {
      return { archetype: 'sky_strike', signature: 'electric_bolt', style, intensity, isContact: false };
    }
    if (style === 'Rock' || style === 'Ground') {
      return {
        archetype: 'earth',
        signature: move?.category === 'physical' ? 'earth_slam' : 'rock_burst',
        style,
        intensity,
        isContact: false,
      };
    }
    if (style === 'Psychic' || style === 'Ghost') {
      return {
        archetype: 'storm',
        signature: style === 'Ghost' ? 'spectral_surge' : 'psychic_wave',
        style,
        intensity,
        isContact: move?.category === 'physical',
      };
    }
    if (move?.category === 'special') {
      const arch = power >= 75 ? 'beam' : 'projectile';
      return { archetype: arch, signature: `${style.toLowerCase()}_${arch}`, style, intensity, isContact: false };
    }
    return {
      archetype: 'heavy_strike',
      signature: 'heavy_strike',
      style,
      intensity,
      isContact: move?.category === 'physical',
    };
  }

  /** Advance scheduled VFX beats, transient meshes, and persistent status/barrier visuals. */
  update(dt, elapsed = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    const t = elapsed || 0;

    // 1. Timers
    for (let i = this._timers.length - 1; i >= 0; i--) {
      const timer = this._timers[i];
      timer.remaining -= safeDt;
      if (timer.remaining <= 0) {
        this._timers.splice(i, 1);
        timer.fn();
      }
    }

    // 2. Transients
    for (let i = this._transients.length - 1; i >= 0; i--) {
      const tr = this._transients[i];
      tr.age += safeDt;
      const progress = Math.min(1, tr.age / Math.max(0.001, tr.duration));
      tr.update?.(progress, safeDt);
      if (tr.age >= tr.duration) {
        this.transientGroup.remove(tr.mesh);
        tr.dispose?.();
        this._transients.splice(i, 1);
      }
    }

    // 3. Persistent status & volatile effects
    for (const sideState of this._persistentSides) {
      if (!sideState.hasCreature) continue;
      this._updateSidePersistent(sideState, safeDt, t);
    }
  }

  /** Clear active transient VFX, timers, and persistent status/barrier visuals between battles. */
  clear() {
    this._timers.length = 0;

    for (const tr of this._transients) {
      this.transientGroup.remove(tr.mesh);
      tr.dispose?.();
    }
    this._transients.length = 0;

    this._clearSideVisuals(this._persistent.player);
    this._clearSideVisuals(this._persistent.enemy);
    this._lastMoveFromPos = null;
    this._lastMoveToPos = null;
  }

  /** Full cleanup & resource disposal. */
  dispose() {
    this.clear();
    this.bespoke?.dispose?.();
    this.bespoke = null;
    if (this._shaderAnchorGroup) {
      this.rootGroup.remove(this._shaderAnchorGroup);
      this._shaderAnchorGroup = null;
    }
    for (const mat of this._anchorMaterials) {
      mat?.dispose?.();
    }
    this._anchorMaterials = [];
    for (const mat of this._statusMatCache.values()) {
      mat?.dispose?.();
    }
    this._statusMatCache.clear();
    for (const slot of this._joeBurstPool) {
      slot.mat?.dispose?.();
    }
    this._joeBurstPool.length = 0;
    if (this._joeBurstTex) {
      this._joeBurstTex.dispose?.();
      this._joeBurstTex = null;
    }
    if (this._shared) {
      for (const geo of Object.values(this._shared)) {
        geo?.dispose?.();
      }
      this._shared = null;
    }
    if (this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
  }
}

installMethods(BattleVfxController, [windupMethods, travelMethods, impactMethods, statusMoveMethods, lifecycleMethods, persistentMethods]);
