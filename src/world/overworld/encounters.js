/**
 * Overworld: Wild encounters: zones, grass patches, visible wild creatures and static/legendary encounters.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { instantiateModel } from '../../engine/assetLoader.js';
import { SPECIES } from '../../data/creatures.js';
import * as kantoEncMod from '../../data/kantoEncounters.js';
import {
  POKERED_W,
  POKERED_H,
  TILE_SIZE,
  TILE_CODES,
  tileToWorld,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
} from '../../data/pokeredWorldGrid.js';
import {
  getEncounterZoneById,
  MAP_ALIGNED,
  STATIC_ENCOUNTERS,
  ZONES,
  MAP_KEY_TO_ENCOUNTER_ID,
  FALLBACK_STATICS,
  getEffectiveGroundHeight,
} from './shared.js';

export const encountersMethods = {
  markStaticDefeated(staticId, { deferHide = false } = {}) {
    if (!staticId) return;
    this.defeatedStatics.add(staticId);
    const found = this.staticEntities.find(
      (s) => s.id === staticId || s.aliasId === staticId
    );
    if (found) {
      found.defeated = true;
      if (!deferHide && found.inst?.root) found.inst.root.visible = false;
      this.defeatedStatics.add(found.id);
      if (found.aliasId) this.defeatedStatics.add(found.aliasId);
    }
    this._nearbyDirty = true;
    if (staticId === 'static_mewtwo') {
      if (this.legendaryEntity) this.legendaryEntity.defeated = true;
      if (this.legendaryRing) this.legendaryRing.visible = false;
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  },

  markLegendaryDefeated() {
    this.markStaticDefeated('static_mewtwo');
  },

  markWildDefeated(wildRef) {
    if (!wildRef) return;
    wildRef.alive = false;
    if (wildRef.inst?.root) wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
    if (!this._deadWild.includes(wildRef)) this._deadWild.push(wildRef);
    this._nearbyDirty = true;
  },

  async _spawnWildCreatures() {
    // Collect real TALL_GRASS tiles per encounter zone id from pokeredWorldGrid
    const zoneGrassTiles = new Map();
    for (let tz = 0; tz < POKERED_H; tz++) {
      for (let tx = 0; tx < POKERED_W; tx++) {
        if (getPokeredTile(tx, tz) !== TILE_CODES.TALL_GRASS) continue;
        const mapInfo = getPokeredMapAt(tx, tz);
        const zObj = this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
        if (!zObj) continue;
        let arr = zoneGrassTiles.get(zObj.id);
        if (!arr) {
          arr = [];
          zoneGrassTiles.set(zObj.id, arr);
        }
        arr.push(tileToWorld(tx, tz));
      }
    }

    for (let zi = 0; zi < ZONES.length; zi++) {
      const zone = ZONES[zi];
      if (zone.isWater) continue;
      const spId =
        zone.pool?.find((id) => Boolean(SPECIES[id])) ||
        zone.slots?.find((s) => Boolean(SPECIES[s.speciesId]))?.speciesId;
      if (!spId) continue;

      const grassTiles = zoneGrassTiles.get(zone.id);
      if (grassTiles && grassTiles.length > 0) {
        const pt = grassTiles[Math.floor(grassTiles.length * 0.5)];
        this._createWildInstance(zone, spId, pt.x, pt.z, {
          x: pt.x,
          z: pt.z,
          hw: TILE_SIZE * 0.45,
          hd: TILE_SIZE * 0.45,
        });
      } else if (MAP_ALIGNED) {
        const patches = zone.grassPatches;
        if (Array.isArray(patches) && patches.length > 0) {
          const homePatch = patches[zi % patches.length];
          this._createWildInstance(zone, spId, homePatch.x, homePatch.z, homePatch);
        }
      }
    }
  },

  _createWildInstance(zone, speciesId, x, z, homePatch = null) {
    const spec = SPECIES[speciesId];
    const y = getEffectiveGroundHeight(x, z);

    const minLvl = zone.levelRange?.[0] ?? 3;
    const maxLvl = zone.levelRange?.[1] ?? minLvl;
    const level = minLvl + Math.floor(Math.random() * (maxLvl - minLvl + 1));

    const wild = {
      _entityKind: 'wild',
      zone,
      homePatch,
      speciesId,
      level,
      inst: null,
      _loadingModel: false,
      _spawnModel: () =>
        instantiateModel(spec.modelUrl, {
          targetHeight: spec.targetHeight || 1.0,
        }),
      pos: new THREE.Vector3(x, y, z),
      target: new THREE.Vector3(x, 0, z),
      waitTimer: 1 + Math.random() * 2.5,
      moving: false,
      respawnTimer: 0,
      alive: true,
    };
    this.wildCreatures.push(wild);
    return wild;
  },

  async _spawnStaticEncounters() {
    if (!MAP_ALIGNED) return;
    const staticsList =
      Array.isArray(STATIC_ENCOUNTERS) && STATIC_ENCOUNTERS.length > 0
        ? STATIC_ENCOUNTERS
        : FALLBACK_STATICS;

    for (const stat of staticsList) {
      if (stat.interiorId) continue;
      const spec = SPECIES[stat.speciesId];
      const groundY = getEffectiveGroundHeight(stat.x, stat.z);
      const isFloating =
        stat.isMewtwo ||
        stat.speciesId === 'articunojoe' ||
        stat.speciesId === 'zapdosjoe' ||
        stat.speciesId === 'moltresjoe';
      const baseY = groundY + (stat.isMewtwo ? 0.95 : isFloating ? 0.45 : 0.02);

      const isDefeated =
        this.defeatedStatics.has(stat.id) ||
        Boolean(stat.aliasId && this.defeatedStatics.has(stat.aliasId));

      const entity = {
        _entityKind: 'static',
        data: stat,
        id: stat.id,
        aliasId: stat.aliasId || null,
        speciesId: stat.speciesId,
        level: stat.level,
        isMewtwo: Boolean(stat.isMewtwo),
        isFloating,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(
            spec?.modelUrl || `/models/creatures/${stat.speciesId}.glb`,
            {
              targetHeight:
                spec?.targetHeight ||
                (stat.isMewtwo ? 1.72 : stat.speciesId === 'snorlaxjoe' ? 1.85 : 1.35),
              fallbackColor: stat.isMewtwo ? 0xfef08a : 0x38bdf8,
            }
          ),
        x: stat.x,
        baseY,
        z: stat.z,
        defeated: isDefeated,
      };
      this.staticEntities.push(entity);

      if (stat.isMewtwo) {
        const legGeo = new THREE.RingGeometry(2.1, 2.5, 36);
        legGeo.rotateX(-Math.PI / 2);
        const legMat = new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        this.legendaryRing = new THREE.Mesh(legGeo, legMat);
        this.legendaryRing.position.set(stat.x, groundY + 0.1, stat.z);
        this.legendaryRing.visible = !entity.defeated;
        this.group.add(this.legendaryRing);
        this.legendaryEntity = entity;
      }
    }
  },

  _resolveZoneByMapKey(mapKey, tx, tz) {
    if (!mapKey) return null;
    if (typeof kantoEncMod.getEncounterZoneByMapKey === 'function') {
      const found = kantoEncMod.getEncounterZoneByMapKey(mapKey, { tx, tz, isWater: Boolean(this.surfActive) });
      if (found) return found;
    }
    if (mapKey === 'Route2' && typeof tz === 'number' && tz >= 108 && tz <= 144) {
      const vf = getEncounterZoneById?.('viridian_forest');
      if (vf) return vf;
    }
    const encId = MAP_KEY_TO_ENCOUNTER_ID[mapKey];
    if (encId && typeof getEncounterZoneById === 'function') {
      const z = getEncounterZoneById(encId);
      if (z) return z;
    }
    const normalized = mapKey.toLowerCase();
    return ZONES.find((z) => z.id.replace(/_/g, '') === normalized) || null;
  },

  _computeZoneLabel(_activeZone) {
    const { tx, tz } = worldToTile(this.trainerPos.x, this.trainerPos.z);
    return getPokeredMapAt(tx, tz)?.name || 'Copolla Region';
  },

  _getGrassPatchAt(x, z) {
    const { tx, tz } = worldToTile(x, z);
    if (getPokeredTile(tx, tz) !== TILE_CODES.TALL_GRASS) return null;
    const mapInfo = getPokeredMapAt(tx, tz);
    const zone = this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
    if (!zone) return null;
    return { zone, patch: null };
  },

  _isInGrassPatch(x, z) {
    return Boolean(this._getGrassPatchAt(x, z));
  },

  _getZoneAt(x, z) {
    const grassHit = this._getGrassPatchAt(x, z);
    if (grassHit) return grassHit.zone;
    const { tx, tz } = worldToTile(x, z);
    const mapInfo = getPokeredMapAt(tx, tz);
    return this._resolveZoneByMapKey(mapInfo?.key, tx, tz);
  },
};
