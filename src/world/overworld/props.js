/**
 * Overworld: Instanced/chunked prop placement (trees, flowers, fences, signs, ...).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { preloadModel } from '../../engine/assetLoader.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  tileToWorld,
  getPokeredTile,
  getPokeredMapAt,
  isWalkableTileCode,
} from '../../data/pokeredWorldGrid.js';
import { buildDetailedCliffs, buildDetailedFences } from '../envStructures.js';
import {
  TOWN_MAP_KEYS,
  HIGHLAND_MAP_KEYS,
  mergeGeoParts,
  hash2D,
  getTerrainHeight,
  getEffectiveGroundHeight,
  toFastLambertIfMatte,
} from './shared.js';

export const propsMethods = {
  async _addInstancedProp(
    url,
    placements,
    { targetHeight = 1.0, castShadow = true, receiveShadow = true, fallbackColor = 0x64748b, obstacleRadius = 0, isGrass = false } = {}
  ) {
    if (!placements || placements.length === 0) return;

    const entry = await preloadModel(url);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    if (entry.isFallback || !entry.gltf) {
      const geo = new THREE.ConeGeometry(targetHeight * 0.3, targetHeight, 6);
      geo.translate(0, targetHeight * 0.5, 0);
      const baseMat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
        flatShading: true,
      });
      const mat = isGrass ? this._attachGrassSwayShader(baseMat) : baseMat;
      const instMesh = new THREE.InstancedMesh(geo, mat, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);
        if (obstacleRadius > 0) {
          this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
        }
      });
      instMesh.instanceMatrix.needsUpdate = true;
      instMesh.updateMatrix();
      instMesh.matrixAutoUpdate = false;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: null });
      }
      return;
    }

    const { gltf, rawBox, rawSize, rawCenter } = entry;
    const rootScene = gltf.scene || gltf.scenes[0];
    rootScene.updateMatrixWorld(true);
    const baseScale = rawSize.y > 1e-4 ? targetHeight / rawSize.y : 1.0;

    const rootInv = new THREE.Matrix4().copy(rootScene.matrixWorld).invert();
    const normMat = new THREE.Matrix4().makeTranslation(
      -rawCenter.x * baseScale,
      -rawBox.min.y * baseScale,
      -rawCenter.z * baseScale
    );
    normMat.multiply(new THREE.Matrix4().makeScale(baseScale, baseScale, baseScale));

    const childMeshes = [];
    rootScene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
        const bakedLocal = new THREE.Matrix4().multiplyMatrices(normMat, localMat);
        childMeshes.push({
          geometry: obj.geometry,
          material: obj.material,
          bakedLocal,
        });
      }
    });

    for (const cm of childMeshes) {
      const fastMat = toFastLambertIfMatte(cm.material);
      const mat = isGrass ? this._attachGrassSwayShader(fastMat) : fastMat;
      const instMesh = new THREE.InstancedMesh(cm.geometry, mat, placements.length);
      instMesh.userData.defaultCastShadow = castShadow;
      instMesh.castShadow = castShadow && this.graphicsQuality === 'high';
      instMesh.receiveShadow = receiveShadow;
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rotY || 0, 0);
        dummy.scale.setScalar(p.scale || 1);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, cm.bakedLocal);
        instMesh.setMatrixAt(i, mat4);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      instMesh.updateMatrix();
      instMesh.matrixAutoUpdate = false;
      this.group.add(instMesh);
      this.instancedBatches.push(instMesh);
      if (isGrass) {
        this.grassBatches.push({ instMesh, placements, bakedLocal: cm.bakedLocal });
      }
    }

    if (obstacleRadius > 0) {
      for (const p of placements) {
        this.obstacles.push({ x: p.x, z: p.z, radius: obstacleRadius * (p.scale || 1) });
      }
    }
  },

  async _addChunkedInstancedProp(
    url,
    buckets,
    { targetHeight = 1.0, castShadow = true, receiveShadow = true, fallbackColor = 0x64748b, isGrass = false } = {}
  ) {
    const totalCount = buckets.reduce((acc, b) => acc + (b ? b.length : 0), 0);
    if (totalCount === 0) return;

    const entry = await preloadModel(url);
    if (entry.isFallback || !entry.gltf) {
      const geo = new THREE.ConeGeometry(targetHeight * 0.3, targetHeight, 6);
      geo.translate(0, targetHeight * 0.5, 0);
      const baseMat = new THREE.MeshLambertMaterial({
        color: fallbackColor,
        flatShading: true,
      });
      const mat = isGrass ? this._attachGrassSwayShader(baseMat) : baseMat;
      this._emitChunkedBatches(buckets, geo, mat, {
        castShadow,
        receiveShadow,
        isGrass,
      });
      return;
    }

    const { gltf, rawBox, rawSize, rawCenter } = entry;
    const rootScene = gltf.scene || gltf.scenes[0];
    rootScene.updateMatrixWorld(true);
    const baseScale = rawSize.y > 1e-4 ? targetHeight / rawSize.y : 1.0;

    const rootInv = new THREE.Matrix4().copy(rootScene.matrixWorld).invert();
    const normMat = new THREE.Matrix4().makeTranslation(
      -rawCenter.x * baseScale,
      -rawBox.min.y * baseScale,
      -rawCenter.z * baseScale
    );
    normMat.multiply(new THREE.Matrix4().makeScale(baseScale, baseScale, baseScale));

    const childMeshes = [];
    rootScene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        const localMat = new THREE.Matrix4().multiplyMatrices(rootInv, obj.matrixWorld);
        const bakedLocal = new THREE.Matrix4().multiplyMatrices(normMat, localMat);
        childMeshes.push({
          geometry: obj.geometry,
          material: obj.material,
          bakedLocal,
        });
      }
    });

    for (const cm of childMeshes) {
      const fastMat = toFastLambertIfMatte(cm.material);
      const mat = isGrass ? this._attachGrassSwayShader(fastMat) : fastMat;
      this._emitChunkedBatches(buckets, cm.geometry, mat, {
        castShadow,
        receiveShadow,
        isGrass,
        bakedLocal: cm.bakedLocal,
      });
    }
  },

  async _populateInstancedProps() {
    // BFS Manhattan distance <= 4 from walkable land or water tiles
    const dist = new Int8Array(POKERED_W * POKERED_H).fill(99);
    const bfsQ = new Int32Array(POKERED_W * POKERED_H * 2);
    let qHead = 0;
    let qTail = 0;

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const c = getPokeredTile(tx, tz);
        if (isWalkableTileCode(c) || c === TILE_CODES.WATER) {
          dist[tz * POKERED_W + tx] = 0;
          bfsQ[qTail++] = tx;
          bfsQ[qTail++] = tz;
        }
      }
    }

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (qHead < qTail) {
      const tx = bfsQ[qHead++];
      const tz = bfsQ[qHead++];
      const d = dist[tz * POKERED_W + tx];
      if (d >= 4) continue;
      for (let di = 0; di < 4; di++) {
        const nx = tx + dirs[di][0];
        const nz = tz + dirs[di][1];
        if (nx < 0 || nx >= POKERED_W || nz < 0 || nz >= POKERED_H) continue;
        const idx = nz * POKERED_W + nx;
        if (dist[idx] > d + 1) {
          dist[idx] = d + 1;
          bfsQ[qTail++] = nx;
          bfsQ[qTail++] = nz;
        }
      }
    }

    const makeBuckets = () => Array.from({ length: 16 }, () => []);
    const grassBuckets = makeBuckets();
    const oakBuckets = makeBuckets();
    const pineBuckets = makeBuckets();
    const cliffTiles = [];
    const rockBuckets = makeBuckets();
    const flowerBuckets = makeBuckets();

    const flowerPalette = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];

    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        const code = getPokeredTile(tx, tz);
        if (
          code !== TILE_CODES.TALL_GRASS &&
          code !== TILE_CODES.TREE &&
          code !== TILE_CODES.CLIFF &&
          code !== TILE_CODES.FLOWER
        ) {
          continue;
        }

        const idx = tz * POKERED_W + tx;
        const dWalk = dist[idx];
        const { x, z } = tileToWorld(tx, tz);
        const ci = this._getChunkIndex(tx, tz);
        const mapInfo = getPokeredMapAt(tx, tz);
        const mapKey = mapInfo?.key || '';
        const h = hash2D(tx, tz, 71);

        if (code === TILE_CODES.TALL_GRASS) {
          const tuftOffsets = [
            [-0.31, -0.27, 0.0, 0.90],
            [0.29, -0.25, 0.28, 1.02],
            [-0.25, 0.29, 0.54, 0.98],
            [0.30, 0.25, 0.81, 0.88],
            [0.01, 0.02, 0.14, 1.08],
          ];
          for (let ti = 0; ti < tuftOffsets.length; ti++) {
            const [ox, oz, rotOff, sBase] = tuftOffsets[ti];
            const gx = x + ox;
            const gz = z + oz;
            grassBuckets[ci].push({
              x: gx,
              y: getEffectiveGroundHeight(gx, gz) - 0.04,
              z: gz,
              rotY: (h + rotOff) * Math.PI * 2,
              scale: sBase + ((tx + tz + ti) % 3) * 0.05,
            });
          }
        } else if (code === TILE_CODES.TREE) {
          if (dWalk > 4) continue;
          const isPine =
            mapKey === 'Route2' ||
            mapKey === 'Route23' ||
            mapKey === 'IndigoPlateau' ||
            mapKey === 'PewterCity' ||
            ((tx + tz) % 3 === 0);
          const item = {
            x,
            y: getTerrainHeight(x, z) - 0.06,
            z,
            rotY: h * Math.PI * 2,
            scale: 0.88 + ((tx * 3 + tz) % 4) * 0.07,
          };
          if (isPine) pineBuckets[ci].push(item);
          else oakBuckets[ci].push(item);
        } else if (code === TILE_CODES.CLIFF) {
          if (dWalk > 4) continue;
          if (this.excludeCliffSet?.has(`${tx},${tz}`)) continue;
          const baseY = getTerrainHeight(x, z) - 0.14;
          const h1 = 1.05 + h * 0.45;
          const h2 = 0.65 + hash2D(tx, tz, 73) * 0.35;
          cliffTiles.push({
            tx,
            tz,
            x,
            z,
            baseY,
            h1,
            h2,
            h,
            dWalk,
            mapKey,
          });
          if (dWalk === 1 && ((tx + tz) % 2 === 0)) {
            rockBuckets[ci].push({
              x,
              y: baseY + h1 + h2 * 0.68,
              z,
              rotY: h * Math.PI * 2,
              scale: 0.65 + h * 0.3,
            });
          }
        } else if (code === TILE_CODES.FLOWER) {
          flowerBuckets[ci].push({
            x,
            y: getEffectiveGroundHeight(x, z) - 0.01,
            z,
            rotY: h * Math.PI * 2,
            scale: 0.95 + ((tx + tz) % 3) * 0.1,
            color: flowerPalette[(tx + tz * 3) % flowerPalette.length],
          });
        }
      }
    }

    await this._addChunkedInstancedProp('/models/props/tall_grass.glb', grassBuckets, {
      targetHeight: 0.86,
      castShadow: false,
      fallbackColor: 0x16a34a,
      isGrass: true,
    });
    await this._addChunkedInstancedProp('/models/props/tree_oak.glb', oakBuckets, {
      targetHeight: 3.0,
      fallbackColor: 0x22c55e,
    });
    await this._addChunkedInstancedProp('/models/props/tree_pine.glb', pineBuckets, {
      targetHeight: 3.4,
      fallbackColor: 0x15803d,
    });
    await this._addChunkedInstancedProp('/models/props/rock_prop.glb', rockBuckets, {
      targetHeight: 1.05,
      fallbackColor: 0x78716c,
    });

    buildDetailedCliffs({
      cliffTiles,
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      HIGHLAND_MAP_KEYS,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getTerrainHeight,
      hash2D,
      excludeCliffSet: this.excludeCliffSet,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
    });

    buildDetailedFences({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      TOWN_MAP_KEYS,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });

    // Flowers (bright 3-blossom clusters across every FLOWER tile)
    const leafGeo = this._cachedGeo('pokered:flowerLeaf', () => {
      const parts = [];
      for (let li = 0; li < 6; li++) {
        const ang = (li / 6) * Math.PI * 2;
        const blade = new THREE.ConeGeometry(0.095, 0.3, 4);
        blade.rotateX(Math.PI * 0.42);
        blade.scale(1.0, 0.45, 1.0);
        blade.translate(0, 0.045, 0.15);
        blade.rotateY(ang);
        parts.push(blade);
      }
      return mergeGeoParts(parts);
    });
    const blossomCenters = [
      { x: 0, y: 0.19, z: 0, s: 1.08 },
      { x: -0.14, y: 0.135, z: 0.1, s: 0.82 },
      { x: 0.14, y: 0.145, z: -0.09, s: 0.86 },
    ];
    const petalGeo = this._cachedGeo('pokered:flowerPetals', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        for (let pi = 0; pi < 5; pi++) {
          const ang = (pi / 5) * Math.PI * 2;
          const petal = new THREE.SphereGeometry(0.056 * bc.s, 6, 5);
          petal.scale(1.05, 0.55, 1.38);
          petal.translate(0, 0, 0.075 * bc.s);
          petal.rotateX(-0.18);
          petal.rotateY(ang);
          petal.translate(bc.x, bc.y, bc.z);
          parts.push(petal);
        }
      }
      return mergeGeoParts(parts);
    });
    const stamenGeo = this._cachedGeo('pokered:flowerStamen', () => {
      const parts = [];
      for (const bc of blossomCenters) {
        const dome = new THREE.SphereGeometry(0.044 * bc.s, 6, 5);
        dome.scale(1.0, 0.75, 1.0);
        dome.translate(bc.x, bc.y + 0.015, bc.z);
        parts.push(dome);
      }
      return mergeGeoParts(parts);
    });

    const flowerBaseBuckets = flowerBuckets.map((list) =>
      list.map(({ x, y, z, rotY, scale }) => ({ x, y, z, rotY, scale }))
    );
    this._emitChunkedBatches(flowerBaseBuckets, leafGeo, this._stdMat(0x22c55e, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(flowerBuckets, petalGeo, this._stdMat(0xffffff, { flatShading: true }), {
      castShadow: false,
      receiveShadow: true,
    });
    this._emitChunkedBatches(
      flowerBaseBuckets,
      stamenGeo,
      this._stdMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.25 }),
      { castShadow: false, receiveShadow: false }
    );

    this._buildGroundClutter();
  },
};
