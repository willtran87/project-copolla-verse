/**
 * InteriorManager methods — Room registry and camera framing: room registry creation, parity-hub tracking, static mesh freezing,
 * and framed camera target / snap.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../../engine/mergeStaticMeshes.js';
import { POKERED_DUNGEON_ORDER, POKERED_DUNGEONS } from '../../data/pokeredDungeonData.js';
import { POKERED_INTERIOR_ORDER, POKERED_INTERIORS } from '../../data/pokeredInteriorData.js';
import { POKERED_PARITY_ORDER, POKERED_PARITY_MAPS } from '../../data/pokeredParityData.js';
import { buildExactPokeredDungeon } from '../dungeonBuilder.js';
import { buildExactPokeredInterior } from '../pokeredInteriorBuilder.js';
import { buildExactPokeredParityRoom } from '../pokeredParityBuilder.js';

export const roomRegistryMethods = {
  _getFramedCameraTarget(room, worldPos) {
    const px = worldPos.x;
    const py = worldPos.y;
    const pz = worldPos.z;
    if (!room) return { x: px, y: py, z: pz };

    const fovRad = THREE.MathUtils.degToRad(Number.isFinite(this.camera?.fov) ? this.camera.fov : 34);
    const aspect = Number.isFinite(this.camera?.aspect) && this.camera.aspect > 0 ? this.camera.aspect : 16 / 9;
    const camDist = 17.28;
    const viewHalfH = camDist * Math.tan(fovRad * 0.5);
    const viewHalfW = viewHalfH * aspect;

    const lx = px - room.offsetX;
    const maxOffX = Math.max(0, room.halfW + 1.2 - viewHalfW);
    let framedLx;
    if (maxOffX <= 0.05) {
      const maxBiasX = Math.min(0.85, room.halfW * 0.22);
      framedLx = THREE.MathUtils.clamp(lx * 0.22, -maxBiasX, maxBiasX);
    } else {
      framedLx = THREE.MathUtils.clamp(lx, -maxOffX, maxOffX);
    }

    const minCamZ = -room.halfD + 5.6;
    const maxCamZ = room.halfD - 4.1;
    let framedLz;
    if (minCamZ >= maxCamZ) {
      const midZ = (minCamZ + maxCamZ) * 0.5;
      const maxBiasZ = Math.min(0.95, room.halfD * 0.25);
      framedLz = THREE.MathUtils.clamp(midZ + (pz - midZ) * 0.25, midZ - maxBiasZ, midZ + maxBiasZ);
    } else {
      framedLz = THREE.MathUtils.clamp(pz, minCamZ, maxCamZ);
    }

    return { x: room.offsetX + framedLx, y: py, z: framedLz };
  },

  _snapCamera() {
    const room = this.rooms.get(this.activeRoomId);
    const target = this._getFramedCameraTarget(room, this.trainerPos);
    this.camera.position.set(target.x, target.y + 15.0, target.z + 9.2);
    this.camera.lookAt(target.x, target.y + 0.5, target.z - 0.2);
  },

  _createRoomRegistry() {
    const registry = new Map();
    const register = (id, idx, build) => {
      registry.set(id, { idx, build });
    };

    let nextIdx = 0;
    for (const roomId of POKERED_INTERIOR_ORDER) {
      const spec = POKERED_INTERIORS[roomId];
      if (!spec) continue;
      register(roomId, nextIdx++, (idx) => {
        const room = buildExactPokeredInterior(this, roomId, idx, spec);
        this._fixEliteFourRoomEntities(room, roomId, spec);
        this._applyJoeRoomDecor(room, roomId, spec);
        return room;
      });
    }

    for (const dungeonId of POKERED_DUNGEON_ORDER) {
      const spec = POKERED_DUNGEONS[dungeonId];
      if (!spec) continue;
      register(dungeonId, nextIdx++, (idx) => buildExactPokeredDungeon(this, dungeonId, idx, spec));
    }

    for (const parityId of POKERED_PARITY_ORDER) {
      const spec = POKERED_PARITY_MAPS[parityId];
      if (!spec) continue;
      register(parityId, nextIdx++, (idx) => buildExactPokeredParityRoom(this, parityId, idx, spec));
    }

    return registry;
  },

  _updateParityHubTracking(roomId, prevRoomId, returnDoorId, spawnKeyOrPos) {
    if (roomId === 'vermilion_dock') {
      this._hubEntered.add('ss_anne');
    } else if (roomId === 'ss_anne') {
      const fromDockOrShip =
        prevRoomId === 'vermilion_dock' ||
        returnDoorId === 'vermilion_dock' ||
        (prevRoomId && prevRoomId.startsWith('ss_anne_')) ||
        (prevRoomId === 'ss_anne' && spawnKeyOrPos === 'keep');
      if (!fromDockOrShip) this._hubEntered.delete('ss_anne');
    } else if (roomId === 'viridian_forest_south_gate' || roomId === 'viridian_forest_north_gate') {
      this._hubEntered.add('viridian_forest');
    } else if (roomId === 'viridian_forest') {
      const fromGate =
        prevRoomId === 'viridian_forest_south_gate' ||
        prevRoomId === 'viridian_forest_north_gate' ||
        returnDoorId === 'viridian_forest_south_gate' ||
        returnDoorId === 'viridian_forest_north_gate';
      if (!fromGate && prevRoomId !== 'viridian_forest') this._hubEntered.delete('viridian_forest');
    } else if (roomId === 'digletts_cave_route2' || roomId === 'digletts_cave_route11') {
      this._hubEntered.add('digletts_cave');
    } else if (roomId === 'digletts_cave') {
      const fromHut =
        prevRoomId === 'digletts_cave_route2' ||
        prevRoomId === 'digletts_cave_route11' ||
        returnDoorId === 'digletts_cave_route2' ||
        returnDoorId === 'digletts_cave_route11';
      if (!fromHut && prevRoomId !== 'digletts_cave') this._hubEntered.delete('digletts_cave');
    } else if (roomId === 'underground_path_route5' || roomId === 'underground_path_route6') {
      this._hubEntered.add('underground_5_6');
    } else if (roomId === 'underground_5_6') {
      const fromHut =
        prevRoomId === 'underground_path_route5' ||
        prevRoomId === 'underground_path_route6' ||
        returnDoorId === 'underground_path_route5' ||
        returnDoorId === 'underground_path_route6';
      if (!fromHut && prevRoomId !== 'underground_5_6') this._hubEntered.delete('underground_5_6');
    } else if (roomId === 'underground_path_route7' || roomId === 'underground_path_route8') {
      this._hubEntered.add('underground_7_8');
    } else if (roomId === 'underground_7_8') {
      const fromHut =
        prevRoomId === 'underground_path_route7' ||
        prevRoomId === 'underground_path_route8' ||
        returnDoorId === 'underground_path_route7' ||
        returnDoorId === 'underground_path_route8';
      if (!fromHut && prevRoomId !== 'underground_7_8') this._hubEntered.delete('underground_7_8');
    } else if (roomId && roomId.startsWith('safari_zone_')) {
      this._hubEntered.add('safari_secret_house');
    } else if (roomId === 'safari_secret_house') {
      if (prevRoomId !== 'safari_zone_west' && prevRoomId !== 'safari_secret_house') {
        this._hubEntered.delete('safari_secret_house');
      }
    }
  },

  _freezeStaticRoomMeshes(room) {
    if (!room?.group) return;
    const dynamicOrAncestor = new Set();
    const markWithAncestors = (obj) => {
      let cur = obj;
      while (cur) {
        if (dynamicOrAncestor.has(cur)) break;
        dynamicOrAncestor.add(cur);
        if (cur === room.group) break;
        cur = cur.parent;
      }
    };
    const markSubtreeAndAncestors = (obj) => {
      if (!obj) return;
      markWithAncestors(obj);
      obj.traverse((child) => {
        dynamicOrAncestor.add(child);
      });
    };

    dynamicOrAncestor.add(room.group);

    if (Array.isArray(room.entities)) {
      for (const ent of room.entities) {
        if (ent.inst?.root) markSubtreeAndAncestors(ent.inst.root);
        if (ent.mesh) markSubtreeAndAncestors(ent.mesh);
        if (ent.ring) markSubtreeAndAncestors(ent.ring);
        if (ent.alertSprite) markSubtreeAndAncestors(ent.alertSprite);
      }
    }

    for (let i = 0; i < this._glowMeshes.length; i++) {
      const g = this._glowMeshes[i];
      if (g.roomId === room.id && g.mesh) {
        markSubtreeAndAncestors(g.mesh);
      }
    }

    if (room.mtMoonHelixMesh) markSubtreeAndAncestors(room.mtMoonHelixMesh);
    if (room.mtMoonDomeMesh) markSubtreeAndAncestors(room.mtMoonDomeMesh);

    if (Array.isArray(room._dynamicObjects)) {
      for (const obj of room._dynamicObjects) {
        markSubtreeAndAncestors(obj);
      }
    }

    mergeStaticGroupMeshes(room.group, { exclude: dynamicOrAncestor });

    room.group.traverse((obj) => {
      if (dynamicOrAncestor.has(obj)) return;
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });
  },
};
