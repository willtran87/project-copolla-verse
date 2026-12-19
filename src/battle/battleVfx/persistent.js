import * as THREE from 'three';
import { toVec3, makeHexBarrierMaterial } from './helpers.js';

// BattleVfxController: persistent per-side status/volatile visuals (sync, build, update, dispose).
// Installed onto BattleVfxController.prototype by ../battleVfx.js (non-enumerable).
export const persistentMethods = {
  /** Sync persistent status & volatile 3D visuals cleanly with battle state. */
  syncPersistentEffects({
    playerPos,
    enemyPos,
    playerCreature,
    enemyCreature,
    playerVolatiles,
    enemyVolatiles,
  } = {}) {
    const pBase = playerPos ? toVec3(playerPos) : new THREE.Vector3(-1.9, 80.02, 2.0);
    const eBase = enemyPos ? toVec3(enemyPos) : new THREE.Vector3(2.0, 80.02, -2.0);

    this._syncSide(this._persistent.player, pBase, eBase, playerCreature, playerVolatiles);
    this._syncSide(this._persistent.enemy, eBase, pBase, enemyCreature, enemyVolatiles);
  },

  _syncSide(sideState, basePos, otherPos, creature, volatiles) {
    sideState.basePos.copy(basePos);
    sideState.otherPos.copy(otherPos);
    sideState.group.position.copy(basePos);

    const alive = Boolean(creature && (creature.hp === undefined || creature.hp > 0));
    sideState.hasCreature = alive;
    sideState.group.visible = alive;

    if (!alive) {
      this._clearSideVisuals(sideState);
      return;
    }

    const status = creature.status || null;
    if (sideState.status !== status) {
      this._disposeSideEntry(sideState, 'statusObj');
      sideState.status = status;
      if (status) {
        sideState.statusObj = this._buildStatusVisual(status);
        if (sideState.statusObj) sideState.group.add(sideState.statusObj.group);
      }
    }

    const vol = volatiles || {};
    const hasReflect = Number(vol.reflect) > 0;
    const hasLightScreen = Number(vol.lightScreen) > 0;
    const hasLeech = Boolean(vol.leechSeed);
    const hasConfused = Number(vol.confused) > 0;
    const hasFocus = Boolean(vol.focusEnergy);
    const hasMist = Number(vol.mist) > 0;

    this._syncToggleVisual(sideState, 'reflectObj', hasReflect, () =>
      this._buildBarrierVisual(0xf59e0b, 0xfde047, basePos, otherPos, 0.85, 0.78)
    );
    this._syncToggleVisual(sideState, 'lightScreenObj', hasLightScreen, () =>
      this._buildBarrierVisual(0x0284c7, 0x67e8f9, basePos, otherPos, hasReflect ? 1.08 : 0.88, hasReflect ? 0.92 : 0.78)
    );
    this._syncToggleVisual(sideState, 'leechSeedObj', hasLeech, () => this._buildLeechSeedVisual());
    this._syncToggleVisual(sideState, 'confusedObj', hasConfused, () => this._buildConfusedVisual());
    this._syncToggleVisual(sideState, 'focusObj', hasFocus, () => this._buildFocusVisual());
    this._syncToggleVisual(sideState, 'mistObj', hasMist, () => this._buildMistVisual());
  },

  _syncToggleVisual(sideState, prop, active, factory) {
    if (active && !sideState[prop]) {
      sideState[prop] = factory();
      if (sideState[prop]) sideState.group.add(sideState[prop].group);
    } else if (!active && sideState[prop]) {
      this._disposeSideEntry(sideState, prop);
    }
  },

  /** Get or create a shared static status/field material; cached materials skip per-toggle disposal. */
  _getStatusMat(key, factory) {
    let mat = this._statusMatCache.get(key);
    if (!mat) {
      mat = factory();
      mat._sharedStatusMat = true;
      mat.userData = mat.userData || {};
      mat.userData.shared = true;
      this._statusMatCache.set(key, mat);
    }
    return mat;
  },

  _buildStatusVisual(status) {
    const shared = this._ensureShared();
    const group = new THREE.Group();

    if (status === 'freeze') {
      // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
      const mat = new THREE.MeshLambertMaterial({
        color: 0x22d3ee,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        flatShading: true,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const edgeMat = this._getStatusMat(
        'freeze-edge',
        () =>
          new THREE.LineBasicMaterial({
            color: 0xecfeff,
            transparent: true,
            opacity: 0.9,
          })
      );
      const prism = new THREE.Mesh(shared.icePrismGeo, mat);
      prism.position.y = 0.62;
      prism.add(new THREE.LineSegments(shared.icePrismEdgeGeo, edgeMat));
      group.add(prism);

      const shards = [];
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.35;
        const s = new THREE.Mesh(shared.iceShardGeo, mat);
        s.position.set(Math.cos(ang) * 0.52, 0.36, Math.sin(ang) * 0.52);
        s.rotation.set((Math.random() - 0.5) * 0.4, ang, 0.28);
        s.add(new THREE.LineSegments(shared.iceShardEdgeGeo, edgeMat));
        group.add(s);
        shards.push(s);
      }
      return {
        kind: 'freeze',
        group,
        mat,
        edgeMat,
        prism,
        shards,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
          if (!edgeMat._sharedStatusMat) edgeMat.dispose();
        },
      };
    }

    if (status === 'burn') {
      const mat = this._getStatusMat(
        'burn',
        () =>
          new THREE.MeshBasicMaterial({
            color: 0xff551a,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          })
      );
      const embers = [];
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(shared.emberGeo, mat);
        group.add(m);
        embers.push({ mesh: m, phase: (i / 6) * Math.PI * 2, radius: 0.38 + (i % 2) * 0.18 });
      }
      return {
        kind: 'burn',
        group,
        mat,
        embers,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'poison' || status === 'toxic') {
      const color = status === 'toxic' ? 0xa3e635 : 0xc084fc;
      const mat = this._getStatusMat(
        status,
        () =>
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.84,
            depthWrite: false,
          })
      );
      const bubbles = [];
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(shared.bubbleGeo, mat);
        group.add(b);
        bubbles.push({ mesh: b, phase: (i / 6) * Math.PI * 2, radius: 0.35 + (i % 3) * 0.12 });
      }
      return {
        kind: status,
        group,
        mat,
        bubbles,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'sleep') {
      const mat = this._getStatusMat(
        'sleep',
        () =>
          new THREE.MeshBasicMaterial({
            color: 0xa5f3fc,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          })
      );
      const motes = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(shared.moteGeo, mat);
        group.add(m);
        motes.push({ mesh: m, phase: (i / 4) * Math.PI * 2 });
      }
      return {
        kind: 'sleep',
        group,
        mat,
        motes,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
        },
      };
    }

    if (status === 'paralyze') {
      // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const edgeMat = this._getStatusMat(
        'paralyze-edge',
        () =>
          new THREE.LineBasicMaterial({
            color: 0xfef9c3,
            transparent: true,
            opacity: 0.92,
          })
      );
      const ring = new THREE.Mesh(shared.ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
      group.add(ring);
      return {
        kind: 'paralyze',
        group,
        mat,
        edgeMat,
        ring,
        dispose: () => {
          if (!mat._sharedStatusMat) mat.dispose();
          if (!edgeMat._sharedStatusMat) edgeMat.dispose();
        },
      };
    }

    return null;
  },

  _buildBarrierVisual(colorHex, accentHex, basePos, otherPos, forwardDist, heightY) {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // uTime uniform is offset per barrier instance, so keep mat uncached.
    const mat = makeHexBarrierMaterial(colorHex, accentHex);
    const rimMat = this._getStatusMat(
      `barrier-rim:${accentHex}`,
      () =>
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
    );
    const edgeMat = this._getStatusMat(
      `barrier-edge:${accentHex}`,
      () =>
        new THREE.LineBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.95,
        })
    );

    const shieldPivot = new THREE.Group();
    const face = new THREE.Mesh(shared.barrierGeo, mat);
    const rim = new THREE.Mesh(shared.barrierRimGeo, rimMat);
    rim.position.z = 0.004;
    const outerEdgeFront = new THREE.LineSegments(shared.barrierRimEdgeGeo, edgeMat);
    outerEdgeFront.position.z = 0.008;
    const innerEdgeFront = new THREE.LineSegments(shared.barrierEdgeGeo, edgeMat);
    innerEdgeFront.position.z = -0.006;
    shieldPivot.add(face, rim, outerEdgeFront, innerEdgeFront);

    const dir = otherPos.clone().sub(basePos);
    dir.y = 0;
    if (dir.lengthSq() < 1e-5) dir.set(0, 0, -1);
    dir.normalize();

    shieldPivot.position.set(dir.x * forwardDist, heightY, dir.z * forwardDist);
    shieldPivot.lookAt(dir.x * (forwardDist + 2), heightY, dir.z * (forwardDist + 2));
    group.add(shieldPivot);

    return {
      group,
      mat,
      rimMat,
      edgeMat,
      disc: shieldPivot,
      baseY: heightY,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!rimMat._sharedStatusMat) rimMat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  },

  _buildLeechSeedVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    const mat = this._getStatusMat(
      'leechseed',
      () =>
        new THREE.MeshLambertMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 0.55,
          flatShading: true,
          transparent: true,
          opacity: 0.94,
        })
    );
    const seeds = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(shared.seedGeo, mat);
      group.add(m);
      seeds.push({ mesh: m, phase: (i / 3) * Math.PI * 2 });
    }
    return {
      group,
      mat,
      seeds,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
      },
    };
  },

  _buildConfusedVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    const mat = this._getStatusMat(
      'confused',
      () =>
        new THREE.MeshLambertMaterial({
          color: 0xfef08a,
          emissive: 0xfacc15,
          emissiveIntensity: 0.75,
          flatShading: true,
          transparent: true,
          opacity: 0.95,
        })
    );
    const stars = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(shared.confusedStarGeo, mat);
      group.add(m);
      stars.push({ mesh: m, phase: (i / 3) * Math.PI * 2 });
    }
    return {
      group,
      mat,
      stars,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
      },
    };
  },

  _buildFocusVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = this._getStatusMat(
      'focus-edge',
      () =>
        new THREE.LineBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.9,
        })
    );
    const ring = new THREE.Mesh(shared.ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
    group.add(ring);
    return {
      group,
      mat,
      edgeMat,
      ring,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  },

  _buildMistVisual() {
    const shared = this._ensureShared();
    const group = new THREE.Group();
    // Opacity is animated per active side in _updateSidePersistent, so keep mat uncached.
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = this._getStatusMat(
      'mist-edge',
      () =>
        new THREE.LineBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.75,
        })
    );
    const ring = new THREE.Mesh(shared.ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.scale.setScalar(1.28);
    ring.add(new THREE.LineSegments(shared.ringEdgeGeo, edgeMat));
    group.add(ring);
    return {
      group,
      mat,
      edgeMat,
      ring,
      dispose: () => {
        if (!mat._sharedStatusMat) mat.dispose();
        if (!edgeMat._sharedStatusMat) edgeMat.dispose();
      },
    };
  },

  _disposeSideEntry(sideState, prop) {
    const entry = sideState[prop];
    if (!entry) return;
    if (entry.group && entry.group.parent === sideState.group) {
      sideState.group.remove(entry.group);
    }
    entry.dispose?.();
    sideState[prop] = null;
  },

  _clearSideVisuals(sideState) {
    sideState.status = null;
    for (const prop of ['statusObj', 'reflectObj', 'lightScreenObj', 'leechSeedObj', 'confusedObj', 'focusObj', 'mistObj']) {
      this._disposeSideEntry(sideState, prop);
    }
  },

  _updateSidePersistent(sideState, dt, t) {
    const st = sideState.statusObj;
    if (st) {
      if (st.kind === 'freeze') {
        st.prism.rotation.y = t * 0.25;
        st.mat.opacity = 0.42 + 0.08 * Math.sin(t * 2.8);
      } else if (st.kind === 'burn') {
        for (const e of st.embers) {
          const cycle = ((t * 0.85 + e.phase / (Math.PI * 2)) % 1);
          const ang = e.phase + t * 1.9;
          e.mesh.position.set(Math.cos(ang) * e.radius, 0.12 + cycle * 1.15, Math.sin(ang) * e.radius);
          e.mesh.scale.setScalar(1.0 - cycle * 0.65);
          e.mesh.rotation.y = t * 4.0;
        }
        if (this.vfx && t >= sideState.nextBurnAt) {
          sideState.nextBurnAt = t + 0.34;
          this.vfx.spawnParticles({
            origin: sideState.basePos.clone().add(new THREE.Vector3(0, 0.22, 0)),
            style: 'Fire',
            count: 2,
            speed: 0.9,
            upward: 1.5,
            gravity: -1.1,
            life: 0.48,
            size: 0.22,
            layer: 'glow',
            hdrBoost: 1.25,
          });
        }
      } else if (st.kind === 'poison' || st.kind === 'toxic') {
        const spd = st.kind === 'toxic' ? 1.1 : 0.75;
        for (const b of st.bubbles) {
          const cycle = ((t * spd + b.phase / (Math.PI * 2)) % 1);
          const ang = b.phase + t * 1.4;
          b.mesh.position.set(Math.cos(ang) * b.radius, 0.14 + cycle * 1.25, Math.sin(ang) * b.radius);
          b.mesh.scale.setScalar(0.6 + 0.55 * Math.sin(cycle * Math.PI));
          b.mesh.rotation.y = t * 2.2;
          b.mesh.rotation.x = t * 1.4;
        }
        if (this.vfx && t >= sideState.nextPoisonAt) {
          sideState.nextPoisonAt = t + 0.48;
          this.vfx.spawnParticles({
            origin: sideState.basePos.clone().add(new THREE.Vector3(0, 0.35, 0)),
            style: 'Poison',
            count: 2,
            speed: 0.8,
            upward: 1.3,
            gravity: -0.9,
            life: 0.55,
            size: 0.24,
            layer: 'glow',
            hdrBoost: 1.22,
          });
        }
      } else if (st.kind === 'sleep') {
        for (const m of st.motes) {
          const cycle = ((t * 0.55 + m.phase / (Math.PI * 2)) % 1);
          const ang = m.phase + t * 1.1;
          m.mesh.position.set(Math.cos(ang) * 0.24, 1.15 + cycle * 0.65, Math.sin(ang) * 0.24);
          m.mesh.scale.setScalar(0.55 + 0.55 * Math.sin(cycle * Math.PI));
          m.mesh.rotation.y = t * 1.8;
          m.mesh.rotation.z = t * 0.9;
        }
      } else if (st.kind === 'paralyze') {
        const pulse = 0.92 + 0.12 * Math.sin(t * 14.0);
        st.ring.scale.setScalar(pulse);
        st.mat.opacity = 0.35 + 0.3 * Math.abs(Math.sin(t * 9.0));
        if (this.vfx && t >= sideState.nextParaAt) {
          sideState.nextParaAt = t + 0.95 + Math.random() * 0.55;
          const a = sideState.basePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.25, (Math.random() - 0.5) * 0.7));
          const b = sideState.basePos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.05, (Math.random() - 0.5) * 0.7));
          this.vfx.spawnLightning(a, b, {
            style: 'Electric',
            color: 0xfef08a,
            coreColor: 0xffffff,
            branches: 1,
            segments: 5,
            jitter: 0.22,
            width: 0.045,
            duration: 0.18,
            hdrBoost: 1.3,
          });
        }
      }
    }

    if (sideState.reflectObj) {
      sideState.reflectObj.mat.uniforms.uTime.value = t;
      sideState.reflectObj.disc.position.y = sideState.reflectObj.baseY + Math.sin(t * 2.4) * 0.05;
    }
    if (sideState.lightScreenObj) {
      sideState.lightScreenObj.mat.uniforms.uTime.value = t + 1.7;
      sideState.lightScreenObj.disc.position.y = sideState.lightScreenObj.baseY + Math.cos(t * 2.4) * 0.05;
    }
    if (sideState.leechSeedObj) {
      for (const s of sideState.leechSeedObj.seeds) {
        const ang = s.phase + t * 2.6;
        s.mesh.position.set(Math.cos(ang) * 0.62, 0.55 + Math.sin(ang * 2.0) * 0.18, Math.sin(ang) * 0.62);
        s.mesh.rotation.y = ang * 1.5;
      }
    }
    if (sideState.confusedObj) {
      for (const s of sideState.confusedObj.stars) {
        const ang = s.phase + t * 4.2;
        s.mesh.position.set(Math.cos(ang) * 0.42, 1.38 + Math.sin(ang * 2.0) * 0.06, Math.sin(ang) * 0.42);
        s.mesh.rotation.y = t * 5.0;
      }
    }
    if (sideState.focusObj) {
      sideState.focusObj.ring.scale.setScalar(0.92 + 0.14 * Math.sin(t * 6.5));
      sideState.focusObj.mat.opacity = 0.5 + 0.25 * Math.sin(t * 6.5);
    }
    if (sideState.mistObj) {
      sideState.mistObj.ring.rotation.z = t * 0.35;
      sideState.mistObj.mat.opacity = 0.32 + 0.12 * Math.sin(t * 2.0);
    }
  },
};
