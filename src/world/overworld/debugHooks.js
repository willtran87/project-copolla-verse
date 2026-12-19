/**
 * Overworld: Minimap state and the test-mode inspect hook (window.__COPOLLAMON_INSPECT__, gated by IS_TEST_MODE).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import {
  WORLD_BOUNDS,
  TILE_CODES,
  worldToTile,
  getPokeredTile,
  getPokeredMapAt,
} from '../../data/pokeredWorldGrid.js';
import { IS_TEST_MODE } from '../../engine/testMode.js';
import {
  ACTIVE_BRIDGES,
  ACTIVE_SEA_ROUTES,
  ACTIVE_ROADS,
  ZONES,
  getTerrainHeight,
  getEffectiveGroundHeight,
  canWalkAt,
} from './shared.js';

export const debugHooksMethods = {
  _installInspectHook() {
    // Debug-only: never ship the teleport/inspect hook to normal players.
    if (typeof window === 'undefined' || !IS_TEST_MODE) return;
    const self = this;
    const codeNames = Object.fromEntries(
      Object.entries(TILE_CODES).map(([k, v]) => [v, k])
    );
    window.__COPOLLAMON_INSPECT__ = {
      teleport(x, z, yaw = Math.PI) {
        const y = getEffectiveGroundHeight(x, z, self.surfActive);
        self.trainerPos.set(x, y, z);
        self.trainerYaw = yaw;
        if (self.trainer) {
          self.trainer.root.position.copy(self.trainerPos);
          self.trainer.root.rotation.y = yaw;
        }
        self._snapCamera();
        const zoneLabel = self._computeZoneLabel(null);
        if (zoneLabel !== self.currentZoneName) {
          self.currentZoneName = zoneLabel;
          self.callbacks.onZoneChange?.(zoneLabel);
        }
        self._promptKey = '';
        self._updateInteractionPrompt();
        self._lastCullX = Infinity;
        self._lastCullZ = Infinity;
        self._updateVisibilityCulling(true);
        return this.getState();
      },
      setTopDown(enabled, height = 60) {
        self._inspectTopDown = enabled ? { height: Number(height) || 60 } : null;
        self._updateVisibilityCulling(true);
        self._snapCamera();
        return Boolean(self._inspectTopDown);
      },
      getState() {
        const { tx, tz } = worldToTile(self.trainerPos.x, self.trainerPos.z);
        const code = getPokeredTile(tx, tz);
        const map = getPokeredMapAt(tx, tz);
        return {
          x: self.trainerPos.x,
          y: self.trainerPos.y,
          z: self.trainerPos.z,
          yaw: self.trainerYaw,
          tx,
          tz,
          tileCode: code,
          tileName: codeNames[code] || 'UNKNOWN',
          mapKey: map?.key || null,
          mapName: map?.name || null,
          zone: self.currentZoneName,
          surfActive: self.surfActive,
          bikeActive: self.bikeActive,
          topDown: Boolean(self._inspectTopDown),
          ledgeJump: Boolean(self._ledgeJump),
        };
      },
      getTileAt(x, z) {
        const { tx, tz } = worldToTile(x, z);
        const code = getPokeredTile(tx, tz);
        const map = getPokeredMapAt(tx, tz);
        return {
          tx,
          tz,
          tileCode: code,
          tileName: codeNames[code] || 'UNKNOWN',
          walkable: canWalkAt(x, z, self.surfActive, self.cutBushesCleared),
          mapKey: map?.key || null,
          mapName: map?.name || null,
          terrainHeight: getTerrainHeight(x, z),
        };
      },
    };
  },

  getMinimapState() {
    if (!this._cachedMinimapZones) {
      this._cachedMinimapZones = ZONES.map((z) => ({
        id: z.id,
        name: z.name,
        biome: z.biome,
        x: z.center.x,
        z: z.center.z,
        radius: z.radius,
        isWater: Boolean(z.isWater),
        grassPatches: z.grassPatches || [],
      }));
    }

    const cutBushes = [];
    for (let i = 0; i < this.cutBushEntities.length; i++) {
      const b = this.cutBushEntities[i];
      if (!b.cleared && !this.cutBushesCleared.has(b.id)) {
        cutBushes.push({ id: b.id, x: b.x, z: b.z });
      }
    }

    const worldGates = [];
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (this._isWorldGateBlocked(g.data)) {
        worldGates.push({ id: g.id, x: g.x, z: g.z });
      }
    }

    const trainers = [];
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (!this._isTrainerRemoved(t)) {
        trainers.push({
          id: t.data.id,
          name: t.data.name,
          x: t.x,
          z: t.z,
          isBoss: t.isBoss,
          defeated: t.defeated,
        });
      }
    }

    const orbs = [];
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (!o.collected) {
        orbs.push({ id: o.data.id, x: o.x, z: o.z });
      }
    }

    const statics = [];
    for (let i = 0; i < this.staticEntities.length; i++) {
      const s = this.staticEntities[i];
      if (!s.defeated) {
        statics.push({ id: s.id, x: s.x, z: s.z, isMewtwo: s.isMewtwo });
      }
    }

    const storyNpcs = [];
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (!(st.isPedestal && st.collected)) {
        storyNpcs.push({
          id: st.data?.id,
          x: st.x,
          z: st.z,
          isPedestal: st.isPedestal,
          collected: st.collected,
        });
      }
    }

    return {
      worldBounds: WORLD_BOUNDS,
      player: {
        x: this.trainerPos.x,
        z: this.trainerPos.z,
        yaw: this.trainerYaw,
      },
      surfActive: this.surfActive,
      bikeActive: this.bikeActive,
      zones: this._cachedMinimapZones,
      landmarks: this.landmarks,
      roads: ACTIVE_ROADS,
      bridges: ACTIVE_BRIDGES,
      seaRoutes: ACTIVE_SEA_ROUTES,
      cutBushes,
      worldGates,
      trainers,
      orbs,
      statics,
      storyNpcs,
    };
  },
};
