import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';
import {
  makeMat,
  makeFlatMat,
  createContactShadowTexture,
  buildGroundCanvasTexture,
} from './battleArenaEnv/helpers.js';
import { installMethods } from './battleArenaEnv/installMethods.js';
import { propMethods } from './battleArenaEnv/props.js';
import { biomeMethods } from './battleArenaEnv/biomes.js';

export class BattleArenaEnvironment {
  constructor(group, origin, playerPos, wildPos) {
    this.group = group;
    this.origin = origin.clone();
    this.playerPos = playerPos.clone();
    this.wildPos = wildPos.clone();

    this.root = new THREE.Group();
    this.root.name = 'BattleArenaEnvironment';
    this.group.add(this.root);

    this._groundTexCache = new Map();
    this._bannerTexCache = new Map();
    this._bannerMatCache = new Map();
    this._matCache = new Map();
    this._geoCache = new Map();
    this._geometries = [];
    this._materials = [];
    this._textures = [];

    this.contactShadows = [];
    this.biomeGroups = new Map();
    this._builtBiomes = new Set();
    this._dynamicObjects = new Set();
    this._dynamicObjects.add(this.root);
    this.activeBiome = 'meadow';

    // Animated prop references
    this._clouds = [];
    this._swayItems = [];
    this._pulseEmissives = [];
    this._brazierFlames = [];
    this._waterRings = [];

    this._buildContactShadows();
    this.setBiome('meadow');
  }

  _trackGeo(geo) {
    this._geometries.push(geo);
    return geo;
  }

  _getGeo(key, factory) {
    let geo = this._geoCache.get(key);
    if (!geo) {
      geo = this._trackGeo(factory());
      this._geoCache.set(key, geo);
    }
    return geo;
  }

  _trackMat(mat) {
    this._materials.push(mat);
    return mat;
  }

  _getCachedMat(flat, opts = {}) {
    const key = [
      flat ? 'F' : 'S',
      opts.color ?? '',
      opts.emissive ?? '',
      opts.emissiveIntensity ?? '',
      opts.transparent ? 1 : 0,
      opts.opacity ?? '',
      opts.side ?? '',
      opts.depthWrite === false ? 0 : 1,
      opts.vertexColors ? 1 : 0,
      opts.map?.uuid || '',
    ].join('|');
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = this._trackMat(flat ? makeFlatMat(opts) : makeMat(opts));
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _getMat(opts) {
    return this._getCachedMat(false, opts);
  }

  _getFlatMat(opts) {
    return this._getCachedMat(true, opts);
  }

  _trackTex(tex) {
    this._textures.push(tex);
    return tex;
  }

  getGroundTexture(biome) {
    const key = String(biome || 'meadow').toLowerCase();
    const mapped = this._normalizeBiomeKey(key);
    if (!this._groundTexCache.has(mapped)) {
      const tex = this._trackTex(buildGroundCanvasTexture(mapped));
      this._groundTexCache.set(mapped, tex);
    }
    return this._groundTexCache.get(mapped);
  }

  _normalizeBiomeKey(biome) {
    const k = String(biome || 'meadow').toLowerCase();
    if (
      k === 'meadow' ||
      k === 'forest' ||
      k === 'lab' ||
      k === 'gym' ||
      k === 'cave' ||
      k === 'rock' ||
      k === 'ember' ||
      k === 'water' ||
      k === 'frost' ||
      k === 'summit'
    ) {
      return k;
    }
    return 'meadow';
  }

  _buildContactShadows() {
    const shadowTex = this._trackTex(createContactShadowTexture());
    const shadowGeo = this._trackGeo(new THREE.PlaneGeometry(2.1, 1.55));
    shadowGeo.rotateX(-Math.PI / 2);

    for (const pos of [this.playerPos, this.wildPos]) {
      const mat = this._trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      const disc = new THREE.Mesh(shadowGeo, mat);
      disc.position.set(pos.x, this.origin.y + 0.038, pos.z);
      disc.rotation.y = -Math.PI / 4;
      disc.updateMatrix();
      disc.matrixAutoUpdate = false;
      this._dynamicObjects.add(disc);
      this.contactShadows.push(disc);
      this.root.add(disc);
    }
  }

  _newBiomeGroup(name) {
    const g = new THREE.Group();
    g.name = `ArenaBiome_${name}`;
    g.visible = false;
    this.biomeGroups.set(name, g);
    this._dynamicObjects.add(g);
    this.root.add(g);
    return g;
  }

  _ensureBiomeBuilt(key) {
    if (this._builtBiomes.has(key)) return this.biomeGroups.get(key);
    const builders = {
      meadow: () => this._buildMeadowBiome(),
      forest: () => this._buildForestBiome(),
      lab: () => this._buildLabBiome(),
      gym: () => this._buildGymBiome(),
      cave: () => this._buildCaveBiome(),
      rock: () => this._buildRockBiome(),
      ember: () => this._buildEmberBiome(),
      water: () => this._buildWaterBiome(),
      frost: () => this._buildFrostBiome(),
      summit: () => this._buildSummitBiome(),
    };
    const build = builders[key] || builders.meadow;
    build();
    this._builtBiomes.add(key);
    const g = this.biomeGroups.get(key);
    if (g) this._freezeStaticArenaMeshesForBiome(g);
    return g;
  }

  _buildAllBiomes() {
    for (const key of ['meadow', 'forest', 'lab', 'gym', 'cave', 'rock', 'ember', 'water', 'frost', 'summit']) {
      this._ensureBiomeBuilt(key);
    }
  }

  _markDynamicForBiome(biomeGroup) {
    const markWithAncestors = (obj) => {
      let cur = obj;
      while (cur) {
        if (this._dynamicObjects.has(cur)) break;
        this._dynamicObjects.add(cur);
        if (cur === biomeGroup || cur === this.root) break;
        cur = cur.parent;
      }
    };
    const markSubtreeAndAncestors = (obj) => {
      if (!obj) return;
      markWithAncestors(obj);
      obj.traverse((child) => {
        this._dynamicObjects.add(child);
      });
    };

    for (const c of this._clouds) {
      if (c.biomeParent === biomeGroup) markSubtreeAndAncestors(c.group);
    }
    for (const item of this._swayItems) {
      if (item.parent === biomeGroup) markSubtreeAndAncestors(item.obj);
    }
    for (const f of this._brazierFlames) {
      if (f.parent === biomeGroup) markSubtreeAndAncestors(f.mesh);
    }
    for (const wr of this._waterRings) {
      if (wr.parent === biomeGroup) markSubtreeAndAncestors(wr.ring);
    }
  }

  _freezeStaticArenaMeshesForBiome(g) {
    this._markDynamicForBiome(g);
    mergeStaticGroupMeshes(g, { exclude: this._dynamicObjects });
    g.traverse((obj) => {
      if (this._dynamicObjects.has(obj)) return;
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
  }

  setBiome(biome) {
    const key = this._normalizeBiomeKey(biome);
    this.activeBiome = key;
    this._ensureBiomeBuilt(key);
    for (const [name, g] of this.biomeGroups.entries()) {
      g.visible = name === key;
    }
    return this.getGroundTexture(key);
  }

  update(dt, elapsed) {
    const safeDt = Math.min(0.05, Number(dt) || 0);
    const t = Number(elapsed) || 0;

    for (const c of this._clouds) {
      if (!c.biomeParent.visible) continue;
      c.angle += c.speed * safeDt;
      c.group.position.set(
        this.origin.x + Math.cos(c.angle) * c.radius,
        c.y + Math.sin(t * 0.7 + c.angle) * 0.14,
        this.origin.z + Math.sin(c.angle) * c.radius
      );
      c.group.rotation.y = -c.angle;
    }

    for (const item of this._swayItems) {
      if (!item.parent.visible) continue;
      const sway = Math.sin(t * item.speed + item.phase) * item.amp;
      if (item.axis === 'x') {
        item.obj.rotation.x = (item.baseRotX || 0) + sway;
      } else {
        item.obj.rotation.z = (item.baseRotZ || 0) + sway;
      }
    }

    for (const em of this._pulseEmissives) {
      if (!em.parent.visible) continue;
      em.mat.emissiveIntensity = em.base + Math.sin(t * em.speed) * em.amp;
    }

    for (const f of this._brazierFlames) {
      if (f.parent && !f.parent.visible) continue;
      const flicker = 0.92 + 0.16 * Math.sin(t * 11.5 + f.phase) + 0.08 * Math.cos(t * 17.3);
      f.mesh.scale.set(1.0 + (1 - flicker) * 0.3, flicker, 1.0 + (1 - flicker) * 0.3);
      f.mesh.position.y = f.baseY + (flicker - 1) * 0.15;
    }

    for (const wr of this._waterRings) {
      if (wr.parent && !wr.parent.visible) continue;
      const pulse = (Math.sin(t * 2.2 + wr.phase) + 1) * 0.5;
      const sc = 1 + pulse * 0.12;
      wr.ring.scale.set(1.22 * sc, 1, 0.86 * sc);
      wr.mat.opacity = 0.55 - pulse * 0.32;
    }
  }

  dispose() {
    this.group?.traverse((obj) => {
      if (obj.isMesh && obj.userData?._mergedOwnedGeo === true) {
        obj.geometry?.dispose?.();
      }
    });
    for (const geo of this._geometries) geo.dispose?.();
    for (const mat of this._materials) mat.dispose?.();
    for (const tex of this._textures) tex.dispose?.();
    this._geometries.length = 0;
    this._materials.length = 0;
    this._textures.length = 0;
    this._groundTexCache.clear();
    this._bannerTexCache.clear();
    this._bannerMatCache.clear();
    this._matCache.clear();
    this._geoCache.clear();
    this._builtBiomes.clear();
    this._dynamicObjects.clear();
  }
}

installMethods(BattleArenaEnvironment, [propMethods, biomeMethods]);
