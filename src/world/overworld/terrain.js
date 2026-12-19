/**
 * Overworld: Terrain/water/ledge/gate scene building, chunked static batching, cut bushes and world gates.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../../engine/mergeStaticMeshes.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import * as kantoMapMod from '../../data/kantoMapData.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  POKERED_LEDGES,
  POKERED_GATE_ARCHES,
  tileToWorld,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
} from '../../data/pokeredWorldGrid.js';
import * as trainersMod from '../../data/trainers.js';
import { buildPokeredTerrainMesh, buildPokeredWaterMesh } from '../terrainRenderer.js';
import { buildDetailedGateArches, buildPalletWelcomeArch } from '../townArchitecture.js';
import { buildDetailedBridges, buildDetailedLedges, buildGroundAccents } from '../envStructures.js';
import {
  ACTIVE_CUT_BUSHES,
  ACTIVE_WORLD_GATES,
  STORY_NPCS,
  SEA_Y,
  CHUNK_COLS,
  CHUNK_ROWS,
  CHUNK_TILE_W,
  CHUNK_TILE_H,
  TOWN_MAP_KEYS,
  HIGHLAND_MAP_KEYS,
  mergeGeoParts,
  hash2D,
  getTerrainHeight,
  getEffectiveGroundHeight,
  canWalkAt,
} from './shared.js';

export const terrainMethods = {
  _buildTerrain() {
    const mesh = buildPokeredTerrainMesh({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      getTerrainHeight,
      TOWN_MAP_KEYS,
      HIGHLAND_MAP_KEYS,
      roads: kantoMapMod.KANTO_ROADS || [],
      worldToTile,
      hash2D,
      functionalDoorSet: this.functionalDoorSet,
    });
    this.group.add(mesh);
  },

  _buildWater() {
    this.pondMesh = buildPokeredWaterMesh({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      SEA_Y,
      getPokeredTile,
      worldToTile,
      hash2D,
      receiveShadow: this.graphicsQuality === 'high',
    });
    this.group.add(this.pondMesh);
  },

  _buildPathsAndPlazas() {
    // Unified into _buildTerrain() 1360x1440 CanvasTexture.
  },

  _buildTallGrassBeds() {
    // Unified into _buildTerrain() 1360x1440 CanvasTexture & chunked tall_grass.glb.
  },

  _getChunkIndex(tx, tz) {
    const cx = Math.min(CHUNK_COLS - 1, Math.max(0, Math.floor(tx / CHUNK_TILE_W)));
    const cz = Math.min(CHUNK_ROWS - 1, Math.max(0, Math.floor(tz / CHUNK_TILE_H)));
    return cz * CHUNK_COLS + cx;
  },

  _emitChunkedBatches(buckets, geo, mat, { castShadow = true, receiveShadow = true, isGrass = false, bakedLocal = null } = {}) {
    const dummy = this._scratchDummy;
    const mat4 = this._scratchMat4;
    for (let ci = 0; ci < buckets.length; ci++) {
      const placements = buckets[ci];
      if (!placements || placements.length === 0) continue;
      const inst = new THREE.InstancedMesh(geo, mat, placements.length);
      inst.userData.defaultCastShadow = castShadow;
      inst.castShadow = castShadow && this.graphicsQuality === 'high';
      inst.receiveShadow = receiveShadow;

      const hasColor = typeof placements[0].color === 'number';
      const tmpCol = hasColor ? new THREE.Color() : null;

      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        if (typeof p.sx === 'number') {
          dummy.scale.set(p.sx, p.sy, p.sz);
        } else {
          dummy.scale.setScalar(p.scale || 1);
        }
        dummy.updateMatrix();
        if (bakedLocal) {
          mat4.multiplyMatrices(dummy.matrix, bakedLocal);
          inst.setMatrixAt(i, mat4);
        } else {
          inst.setMatrixAt(i, dummy.matrix);
        }
        if (tmpCol && typeof p.color === 'number') {
          inst.setColorAt(i, tmpCol.setHex(p.color));
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const radius = Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) + 4;
      inst.userData.chunkBounds = { cx, cz, r: radius };
      inst.computeBoundingSphere?.();
      inst.computeBoundingBox?.();
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
      this.group.add(inst);
      this.instancedBatches.push(inst);
      if (isGrass) {
        this.grassBatches.push({
          instMesh: inst,
          placements,
          bakedLocal,
          cx,
          cz,
          radius: radius + 24,
        });
      }
    }
  },

  _buildSeaBridges() {
    buildDetailedBridges({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      tileToWorld,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });
  },

  _freezeStaticTree(root) {
    if (!root) return;
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
  },

  _registerStaticGroup(grp, cx, cz, r = 8, { freezeRoot = true, isVisible = null } = {}) {
    if (!grp) return;
    mergeStaticGroupMeshes(grp);
    this._freezeStaticTree(grp);
    if (!freezeRoot) {
      grp.matrixAutoUpdate = true;
    }
    this.group.add(grp);
    this.staticChunkObjects.push({ obj: grp, cx, cz, r, isVisible });
  },

  _buildLedges() {
    buildDetailedLedges({
      POKERED_LEDGES,
      HIGHLAND_MAP_KEYS,
      getPokeredMapAt,
      getEffectiveGroundHeight,
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
      graphicsQuality: this.graphicsQuality,
      registerStaticChunk: (grp, cx, cz, r) => this._registerStaticGroup(grp, cx, cz, r),
    });
  },

  _buildBoundaryWalls() {
    // World bounds & solid borders are enforced by pokeredWorldGrid + chunked 3D trees/cliffs.
  },

  _buildGateArches() {
    buildDetailedGateArches({
      POKERED_GATE_ARCHES,
      TILE_SIZE,
      tileToWorld,
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
      cachedGeo: this._cachedGeo.bind(this),
    });
    // Iconic "WELCOME TO PALLET JOE" arch spanning Pallet Town's north exit (tx=60..61, tz=235)
    const p0 = tileToWorld(60, 235);
    const p1 = tileToWorld(61, 235);
    const archX = (p0.x + p1.x) * 0.5;
    const archZ = p0.z;
    buildPalletWelcomeArch({
      x: archX,
      z: archZ,
      baseY: getEffectiveGroundHeight(archX, archZ) - 0.03,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      group: this.group,
    });
  },

  _buildCutBushes() {
    const soilCollarMat = this._stdMat(0x291a14, { flatShading: true, roughness: 0.96 });
    const soilMat = this._stdMat(0x4a2c1d, { flatShading: true, roughness: 0.94 });
    const trunkMat = this._stdMat(0x451a03, { flatShading: true });
    const bushDarkMat = this._stdMat(0x14532d, { flatShading: true });
    const bushMidMat = this._stdMat(0x16a34a, { flatShading: true });
    const thornMat = this._stdMat(0xa3e635, {
      emissive: 0x65a30d,
      emissiveIntensity: 0.52,
      flatShading: true,
    });

    const soilCollarGeo = this._cachedGeo('cutbush:collar', () => new THREE.CylinderGeometry(0.58, 0.64, 0.04, 10));
    const soilRingGeo = this._cachedGeo('cutbush:soil', () => new THREE.CylinderGeometry(0.46, 0.55, 0.075, 10));
    const crownGeo = this._cachedGeo('cutbush:crown', () => new THREE.DodecahedronGeometry(0.54, 0));
    const thornGeo = this._cachedGeo('cutbush:thorn', () => new THREE.ConeGeometry(0.115, 0.38, 4));
    const trunkGeo = this._cachedGeo('cutbush:trunk', () => new THREE.CylinderGeometry(0.15, 0.2, 0.48, 6));

    for (const b of ACTIVE_CUT_BUSHES) {
      const grp = new THREE.Group();
      const baseY = getEffectiveGroundHeight(b.x, b.z);
      grp.position.set(b.x, baseY, b.z);

      const collar = new THREE.Mesh(soilCollarGeo, soilCollarMat);
      collar.position.y = 0.015;
      collar.receiveShadow = true;
      grp.add(collar);

      const soilRing = new THREE.Mesh(soilRingGeo, soilMat);
      soilRing.position.y = 0.04;
      soilRing.receiveShadow = true;
      grp.add(soilRing);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.24;
      trunk.castShadow = true;
      grp.add(trunk);

      const mainCrown = new THREE.Mesh(crownGeo, bushDarkMat);
      mainCrown.position.y = 0.76;
      mainCrown.scale.set(1.1, 0.94, 1.1);
      mainCrown.castShadow = true;
      mainCrown.receiveShadow = true;
      grp.add(mainCrown);

      const upperCrown = new THREE.Mesh(crownGeo, bushMidMat);
      upperCrown.position.set(0.08, 1.05, -0.04);
      upperCrown.scale.set(0.7, 0.68, 0.7);
      upperCrown.castShadow = true;
      grp.add(upperCrown);

      for (let ti = 0; ti < 6; ti++) {
        const ang = (ti / 6) * Math.PI * 2;
        const thorn = new THREE.Mesh(thornGeo, thornMat);
        thorn.position.set(Math.cos(ang) * 0.54, 0.76, Math.sin(ang) * 0.54);
        thorn.rotation.z = -Math.cos(ang) * 0.98;
        thorn.rotation.x = Math.sin(ang) * 0.98;
        grp.add(thorn);
      }

      for (let ti = 0; ti < 4; ti++) {
        const ang = (ti / 4) * Math.PI * 2 + Math.PI * 0.25;
        const thorn = new THREE.Mesh(thornGeo, thornMat);
        thorn.scale.setScalar(0.8);
        thorn.position.set(Math.cos(ang) * 0.38, 1.08, Math.sin(ang) * 0.38);
        thorn.rotation.z = -Math.cos(ang) * 0.7;
        thorn.rotation.x = Math.sin(ang) * 0.7;
        grp.add(thorn);
      }

      const cleared = this.cutBushesCleared.has(b.id);
      grp.visible = !cleared;
      this.group.add(grp);

      this.cutBushEntities.push({
        id: b.id,
        data: b,
        x: b.x,
        z: b.z,
        mesh: grp,
        cleared,
      });
    }
  },

  async _buildWorldGates() {
    const postMat = this._stdMat(0xdc2626, { flatShading: true });
    const barMat = this._stdMat(0xfef2f2, { flatShading: true });
    const capMat = this._stdMat(0xfacc15, {
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
    });

    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (const gate of ACTIVE_WORLD_GATES) {
      if (gate.id === 'gate_pallet_north') {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 2.2,
          hd: 0.8,
          isActive: () => !this.hasStarter,
        });
        continue;
      }

      const grp = new THREE.Group();
      const gy = getEffectiveGroundHeight(gate.x, gate.z);
      grp.position.set(gate.x, gy, gate.z);

      const isCeruleanGate = gate.id === 'gate_cerulean_cave';
      const isEastWestRoad = gate.orientation
        ? gate.orientation === 'ew'
        : gate.id === 'gate_pewter_east' ||
          gate.id === 'gate_saffron_w' ||
          gate.id === 'gate_saffron_e' ||
          isCeruleanGate;
      const rotY = isEastWestRoad ? Math.PI * 0.5 : 0;

      const barrierGrp = new THREE.Group();
      barrierGrp.rotation.y = rotY;
      const postSpan = isCeruleanGate ? 1.05 : 1.25;
      const barWidth = isCeruleanGate ? 2.2 : 2.6;
      for (const sx of [-postSpan, postSpan]) {
        const post = new THREE.Mesh(this._boxGeo(0.22, 1.15, 0.22), postMat);
        post.position.set(sx, 0.575, 0);
        barrierGrp.add(post);

        const cap = new THREE.Mesh(this._boxGeo(0.28, 0.14, 0.28), capMat);
        cap.position.set(sx, 1.2, 0);
        barrierGrp.add(cap);
      }
      const crossBar = new THREE.Mesh(this._boxGeo(barWidth, 0.16, 0.12), barMat);
      crossBar.position.set(0, 0.85, 0);
      barrierGrp.add(crossBar);
      for (const bx of [-0.66, 0, 0.66]) {
        const stripe = new THREE.Mesh(this._boxGeo(0.28, 0.17, 0.13), postMat);
        stripe.position.set(bx, 0.85, 0);
        barrierGrp.add(stripe);
      }
      grp.add(barrierGrp);

      const hasNearbyStoryGuard = storyList.some(
        (sn) =>
          !sn.interiorId &&
          ((isCeruleanGate && sn.id === 'cerulean_cave_guard') ||
            Math.hypot((sn.x ?? 0) - gate.x, (sn.z ?? 0) - gate.z) < 1.8)
      );
      let guardInst = null;
      if (!hasNearbyStoryGuard) {
        guardInst = await instantiateModel('/models/npcs/trainer_scout.glb', {
          targetHeight: 1.58,
          fallbackColor: 0x3b82f6,
        });
        guardInst.root.position.set(0, 0, 0.45);
        guardInst.root.rotation.y = rotY;
        guardInst.play('Idle');
        grp.add(guardInst.root);
      }

      const blocked = this._isWorldGateBlocked(gate);
      grp.visible = blocked;
      this.group.add(grp);

      this.worldGateEntities.push({
        id: gate.id,
        data: gate,
        x: gate.x,
        z: gate.z,
        group: grp,
        guardInst,
        blocked,
      });

      if (isCeruleanGate) {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 1.35,
          hd: 0.65,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      } else if (isEastWestRoad) {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: 0.75,
          hd: gate.radius || 2.1,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      } else {
        this.obstacles.push({
          x: gate.x,
          z: gate.z,
          hw: gate.radius || 2.1,
          hd: 0.75,
          isActive: () => this._isWorldGateBlocked(gate),
        });
      }
    }
  },

  _isClearForProp(x, z) {
    return canWalkAt(x, z, false, this.cutBushesCleared);
  },

  _buildPalletTownDetails() {
    // Pallet Town's exact PalletTown.blk FENCE & FLOWER tiles are rendered from pokeredWorldGrid
    // inside _populateInstancedProps() so no hardcoded perimeter fence blocks exits.
  },

  _buildGroundClutter() {
    buildGroundAccents({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      TOWN_MAP_KEYS,
      HIGHLAND_MAP_KEYS,
      hash2D,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });
  },
};
