/**
 * Overworld: Streaming/visibility: graphics quality, grass sway shader, nearby-entity lists, distance culling, model preloading.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */


export const visibilityMethods = {
  applyGraphicsQuality(quality = 'high') {
    const q = quality === 'balanced' ? 'balanced' : 'high';
    this.graphicsQuality = q;
    this.animCullRadius = q === 'balanced' ? 26 : 42;
    this.grassSwayEnabled = q === 'high';
    this._grassSwayUniforms.uGrassSwayAmp.value = this.grassSwayEnabled ? 1.0 : 0.0;

    for (const instMesh of this.instancedBatches) {
      if (instMesh.userData?.defaultCastShadow) {
        instMesh.castShadow = q === 'high';
      }
    }
    if (this.pondMesh) {
      const receiveWaterShadow = q === 'high';
      this.pondMesh.traverse((o) => {
        if (o.isMesh) o.receiveShadow = receiveWaterShadow;
      });
    }
    if (!this.grassSwayEnabled) {
      this._resetGrassSway();
    }
  },

  _resetGrassSway() {
    this._grassSwayUniforms.uGrassSwayAmp.value = 0.0;
  },

  _attachGrassSwayShader(material) {
    if (!material) return material;
    const patchSingle = (srcMat) => {
      const mat = srcMat.clone();
      const prevKey =
        typeof srcMat.customProgramCacheKey === 'function' ? srcMat.customProgramCacheKey() : '';
      const prevCompile = srcMat.onBeforeCompile;
      mat.customProgramCacheKey = () => `${prevKey}|pokered-grass-sway-v1`;
      mat.onBeforeCompile = (shader, renderer) => {
        if (typeof prevCompile === 'function') {
          prevCompile.call(mat, shader, renderer);
        }
        shader.uniforms.uGrassTime = this._grassSwayUniforms.uGrassTime;
        shader.uniforms.uGrassSwayAmp = this._grassSwayUniforms.uGrassSwayAmp;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
uniform float uGrassTime;
uniform float uGrassSwayAmp;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  float grassH = max(0.0, transformed.y);
  float grassPhase = instanceMatrix[3].x * 0.65 + instanceMatrix[3].z * 0.5;
  float grassSway = sin(uGrassTime * 2.5 + grassPhase) * 0.09 * uGrassSwayAmp;
  transformed.x += grassSway * grassH;
  transformed.z += grassSway * 0.5 * grassH;
}
#endif`
          );
      };
      mat.needsUpdate = true;
      return mat;
    };
    return Array.isArray(material) ? material.map(patchSingle) : patchSingle(material);
  },

  _computeNearbyLenSig() {
    // numeric fingerprint (no per-frame string allocation)
    let h = this.doors.length;
    h = h * 8191 + this.npcEntities.length;
    h = h * 8191 + this.storyEntities.length;
    h = h * 8191 + this.worldGateEntities.length;
    h = h * 8191 + this.orbEntities.length;
    h = h * 8191 + this.staticEntities.length;
    h = h * 8191 + this.wildCreatures.length;
    h = h * 8191 + this.trainerEntities.length;
    return h % 2147483647;
  },

  /**
   * Build pre-filtered arrays of entities within a padded radius (entCullRadius 68 + 10 = 78u,
   * or everything when top-down inspect is on) so update() never scans the full Kanto arrays.
   * Dead wild creatures are tracked separately so they always respawn.
   */
  _rebuildNearbyLists(px, pz) {
    this._nearbyDirty = false;
    this._nearbyLenSig = this._computeNearbyLenSig();
    const showAll = Boolean(this._inspectTopDown);
    const rad = showAll ? Infinity : 78;
    const rSq = showAll ? Infinity : rad * rad;

    const doors = this._nearbyDoors;
    doors.length = 0;
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dcx = typeof d._cx === 'number' ? d._cx : d.x;
      const dcz = typeof d._cz === 'number' ? d._cz : d.z;
      const nx = Math.max(dcx - (d._hw || 0), Math.min(dcx + (d._hw || 0), px));
      const nz = Math.max(dcz - (d._hd || 0), Math.min(dcz + (d._hd || 0), pz));
      const ddx = px - nx;
      const ddz = pz - nz;
      if (ddx * ddx + ddz * ddz <= rSq) doors.push(d);
    }

    const fill = (out, src) => {
      out.length = 0;
      for (let i = 0; i < src.length; i++) {
        const e = src[i];
        const dx = e.x - px;
        const dz = e.z - pz;
        if (showAll || dx * dx + dz * dz <= rSq) out.push(e);
      }
    };
    fill(this._nearbyNpcs, this.npcEntities);
    fill(this._nearbyStory, this.storyEntities);
    fill(this._nearbyGates, this.worldGateEntities);
    fill(this._nearbyOrbs, this.orbEntities);
    for (let i = 0; i < this.staticEntities.length; i++) this.staticEntities[i]._animIdx = i;
    fill(this._nearbyStatic, this.staticEntities);
    fill(this._nearbyTrainers, this.trainerEntities);

    const nearWild = this._nearbyWild;
    const dead = this._deadWild;
    nearWild.length = 0;
    dead.length = 0;
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        dead.push(w);
        continue;
      }
      const dx = w.pos.x - px;
      const dz = w.pos.z - pz;
      if (showAll || dx * dx + dz * dz <= rSq) nearWild.push(w);
    }
  },

  _updateVisibilityCulling(force = false) {
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    if (!force && !this._inspectTopDown) {
      const mdx = px - this._lastCullX;
      const mdz = pz - this._lastCullZ;
      if (mdx * mdx + mdz * mdz < 25) return;
    }
    this._lastCullX = px;
    this._lastCullZ = pz;
    this._rebuildNearbyLists(px, pz);

    const showAll = Boolean(this._inspectTopDown);
    const cullDist = 75;
    for (let i = 0; i < this.instancedBatches.length; i++) {
      const inst = this.instancedBatches[i];
      const b = inst.userData?.chunkBounds;
      if (!b) continue;
      if (showAll) {
        inst.visible = true;
      } else {
        const dx = b.cx - px;
        const dz = b.cz - pz;
        const lim = b.r + cullDist;
        inst.visible = dx * dx + dz * dz <= lim * lim;
      }
    }
    for (let i = 0; i < this.staticChunkObjects.length; i++) {
      const entry = this.staticChunkObjects[i];
      if (!entry.obj) continue;
      if (entry.isVisible && !entry.isVisible()) {
        entry.obj.visible = false;
        continue;
      }
      if (showAll) {
        entry.obj.visible = true;
      } else {
        const dx = entry.cx - px;
        const dz = entry.cz - pz;
        const lim = entry.r + cullDist;
        entry.obj.visible = dx * dx + dz * dz <= lim * lim;
      }
    }

    const entCullSq = 68 * 68;
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = n.x - px;
      const dz = n.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !n.inst) this._ensureEntityModel(n);
      if (n.inst?.root) n.inst.root.visible = vis;
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if ((st.isPedestal && st.collected) || st.departed) {
        if (st.inst?.root) st.inst.root.visible = false;
        continue;
      }
      const dx = st.x - px;
      const dz = st.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !st.inst) this._ensureEntityModel(st);
      if (st.inst?.root) st.inst.root.visible = vis;
    }
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!g.guardInst?.root) continue;
      if (!g.blocked) {
        g.guardInst.root.visible = false;
        continue;
      }
      const dx = g.x - px;
      const dz = g.z - pz;
      g.guardInst.root.visible = showAll || dx * dx + dz * dz <= entCullSq;
    }
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (this._isTrainerRemoved(t)) {
        if (t.inst?.root) t.inst.root.visible = false;
        continue;
      }
      const dx = t.x - px;
      const dz = t.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq || t.alertTimer > 0;
      if (vis && !t.inst) this._ensureEntityModel(t);
      if (t.inst?.root) t.inst.root.visible = vis;
    }
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (s.defeated) {
        if (s.inst?.root) s.inst.root.visible = false;
        continue;
      }
      const dx = s.x - px;
      const dz = s.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !s.inst) this._ensureEntityModel(s);
      if (s.inst?.root) s.inst.root.visible = vis;
    }
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      if (!w.alive) {
        if (w.inst?.root) w.inst.root.visible = false;
        continue;
      }
      const dx = w.pos.x - px;
      const dz = w.pos.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !w.inst) this._ensureEntityModel(w);
      if (w.inst?.root) w.inst.root.visible = vis;
    }
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (o.collected) {
        if (o.inst?.root) o.inst.root.visible = false;
        continue;
      }
      const dx = o.x - px;
      const dz = o.z - pz;
      const vis = showAll || dx * dx + dz * dz <= entCullSq;
      if (vis && !o.inst) this._ensureEntityModel(o);
      if (o.inst?.root) o.inst.root.visible = vis;
    }
  },

  async _preloadNearbyEntityModels(radius = 85) {
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    const rSq = radius * radius;
    const promises = [];
    const queueIfNear = (ent, isActive) => {
      if (!ent || ent.inst || ent._loadingModel || !ent._spawnModel || !isActive) return;
      const ex = ent.pos ? ent.pos.x : ent.x;
      const ez = ent.pos ? ent.pos.z : ent.z;
      const dx = ex - px;
      const dz = ez - pz;
      if (dx * dx + dz * dz <= rSq) {
        promises.push(this._ensureEntityModel(ent));
      }
    };
    for (let i = 0; i < this.npcEntities.length; i++) {
      queueIfNear(this.npcEntities[i], true);
    }
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      queueIfNear(t, !this._isTrainerRemoved(t));
    }
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      queueIfNear(st, !((st.isPedestal && st.collected) || st.departed));
    }
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      queueIfNear(o, !o.collected);
    }
    for (let i = 0; i < this.wildCreatures.length; i++) {
      const w = this.wildCreatures[i];
      queueIfNear(w, w.alive);
    }
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      queueIfNear(s, !s.defeated);
    }
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  },
};
