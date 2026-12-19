/**
 * Overworld: Town buildings and landmarks placement, Vermilion construction lot, door mats.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import { instantiateModel, preloadModel } from '../../engine/assetLoader.js';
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
import { buildUnclaimedTownBuildings, getJoeBuildingSignMaterial } from '../townArchitecture.js';
import {
  buildJoeStatues,
  buildMtRushJoeAndTotems,
  buildJoeVendingMachines,
  buildJoeSkyCloud,
} from '../envStructures.js';
import {
  MAP_ALIGNED,
  ROUTE_SIGNS,
  mergeGeoParts,
  getEffectiveGroundHeight,
  parseFacingYaw,
} from './shared.js';

export const landmarksMethods = {
  async _populateBuildingsAndLandmarks() {
    const gymColors = {
      pewter_gym: { roof: 0x78716c, trim: 0xd6d3d1 },
      cerulean_gym: { roof: 0x0284c7, trim: 0xbae6fd },
      vermilion_gym: { roof: 0xeab308, trim: 0x1e293b },
      celadon_gym: { roof: 0x16a34a, trim: 0xbbf7d0 },
      fuchsia_gym: { roof: 0x7e22ce, trim: 0xe9d5ff },
      saffron_gym: { roof: 0xdb2777, trim: 0xfbcfe8 },
      cinnabar_gym: { roof: 0xdc2626, trim: 0xfde047 },
      viridian_gym: { roof: 0xb45309, trim: 0xfef08a },
    };

    const houseColors = {
      pallet_house: { wall: 0xf8fafc, roof: 0xdc2626 },
      pallet_rival: { wall: 0xfef3c7, roof: 0x2563eb },
      viridian_forest_s: { wall: 0xf1f5ec, roof: 0x15803d },
      viridian_forest_n: { wall: 0xf1f5ec, roof: 0x15803d },
      route2_aide_house: { wall: 0xf1f5f9, roof: 0x0284c7 },
      bills_cottage: { wall: 0xfefce8, roof: 0x0d9488 },
      route5_daycare: { wall: 0xfff1f2, roof: 0xe11d48 },
      vermilion_fan_club: { wall: 0xfaf3e6, roof: 0xb8651f, trim: 0x5c3419, door: 0x7c3f1d },
      cerulean_badge_house: { wall: 0xf1f5f9, roof: 0x0284c7 },
      cerulean_trashed_house: { wall: 0xf1f5f9, roof: 0x2563eb },
      celadon_mansion: { wall: 0xf1f5f9, roof: 0x0f766e, wallHeight: 3.2 },
      route16_fly_house: { wall: 0xf8fafc, roof: 0x7c3aed },
      fuji_house: { wall: 0xf5f3ff, roof: 0x6d28d9 },
      warden_house: { wall: 0xfef9c3, roof: 0x65a30d },
      fuchsia_good_rod_house: { wall: 0xfdf2f8, roof: 0xbe185d },
      safari_secret_house: { wall: 0xecfdf5, roof: 0x15803d },
    };

    const coveredBuilding = new Uint8Array(POKERED_W * POKERED_H);
    const isUnclaimedBuildingRange = (tx0, tx1, tz) => {
      if (tx0 < 0 || tx1 >= POKERED_W || tz < 0 || tz >= POKERED_H) return false;
      for (let tx = tx0; tx <= tx1; tx++) {
        if (
          getPokeredTile(tx, tz) !== TILE_CODES.BUILDING ||
          coveredBuilding[tz * POKERED_W + tx]
        ) {
          return false;
        }
      }
      return true;
    };

    const claimBuildingFootprint = (lm, maxTilesW = 4, maxTilesD = 4) => {
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      const backDoor = lm.backDoorId ? this.doors.find((d) => d.doorId === lm.backDoorId) : null;
      const refX = door ? door.x : lm.x;
      const refZ = door ? door.z : lm.z;
      const { tx: rtx, tz: rtz } = worldToTile(refX, refZ);

      let atx = -1;
      let atz = -1;
      const candidates =
        lm.kind === 'tower'
          ? [[rtx, rtz - 1], [rtx, rtz - 2], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]]
          : door
          ? [[rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]]
          : [[rtx, rtz], [rtx, rtz - 1], [rtx, rtz + 1], [rtx - 1, rtz], [rtx + 1, rtz]];
      for (const [cx, cz] of candidates) {
        if (
          cx >= 0 &&
          cx < POKERED_W &&
          cz >= 0 &&
          cz < POKERED_H &&
          getPokeredTile(cx, cz) === TILE_CODES.BUILDING &&
          !coveredBuilding[cz * POKERED_W + cx]
        ) {
          atx = cx;
          atz = cz;
          break;
        }
      }
      if (atx < 0) return null;

      let minTx = atx;
      let maxTx = atx;
      let presetMatched = false;
      if (door && maxTilesW === 4 && isUnclaimedBuildingRange(rtx - 1, rtx + 2, atz)) {
        minTx = rtx - 1;
        maxTx = rtx + 2;
        presetMatched = true;
      } else if (
        door &&
        (lm.id === 'prof_lab' || lm.id === 'cinnabar_lab') &&
        maxTilesW === 6 &&
        isUnclaimedBuildingRange(rtx - 2, rtx + 3, atz)
      ) {
        minTx = rtx - 2;
        maxTx = rtx + 3;
        presetMatched = true;
      } else if (door && lm.kind === 'gym' && maxTilesW === 6) {
        if (isUnclaimedBuildingRange(rtx - 4, rtx + 1, atz)) {
          minTx = rtx - 4;
          maxTx = rtx + 1;
          presetMatched = true;
        } else if (isUnclaimedBuildingRange(rtx - 1, rtx + 4, atz)) {
          minTx = rtx - 1;
          maxTx = rtx + 4;
          presetMatched = true;
        } else if (isUnclaimedBuildingRange(rtx - 2, rtx + 3, atz)) {
          minTx = rtx - 2;
          maxTx = rtx + 3;
          presetMatched = true;
        }
      }

      if (!presetMatched) {
        while (maxTx - minTx + 1 < maxTilesW) {
          let expanded = false;
          if (
            minTx - 1 >= 0 &&
            getPokeredTile(minTx - 1, atz) === TILE_CODES.BUILDING &&
            !coveredBuilding[atz * POKERED_W + (minTx - 1)]
          ) {
            minTx--;
            expanded = true;
          }
          if (
            maxTx - minTx + 1 < maxTilesW &&
            maxTx + 1 < POKERED_W &&
            getPokeredTile(maxTx + 1, atz) === TILE_CODES.BUILDING &&
            !coveredBuilding[atz * POKERED_W + (maxTx + 1)]
          ) {
            maxTx++;
            expanded = true;
          }
          if (!expanded) break;
        }
      }

      const rowAllBuildingOrDoor = (tz) => {
        if (tz < 0 || tz >= POKERED_H) return false;
        let hasUnclaimedBuilding = false;
        for (let tx = minTx; tx <= maxTx; tx++) {
          const code = getPokeredTile(tx, tz);
          if (code === TILE_CODES.BUILDING && !coveredBuilding[tz * POKERED_W + tx]) {
            hasUnclaimedBuilding = true;
          } else if (code !== TILE_CODES.DOOR) {
            return false;
          }
        }
        return hasUnclaimedBuilding;
      };

      let minTz = atz;
      let maxTz = atz;
      if (door && Math.abs(rtz - atz) === 1 && rowAllBuildingOrDoor(rtz)) {
        minTz = Math.min(minTz, rtz);
        maxTz = Math.max(maxTz, rtz);
      }
      const expandNorthFirst = !door || atz <= rtz;
      while (maxTz - minTz + 1 < maxTilesD) {
        let expanded = false;
        if (expandNorthFirst && rowAllBuildingOrDoor(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (!expandNorthFirst && rowAllBuildingOrDoor(maxTz + 1)) {
          maxTz++;
          expanded = true;
        } else if (rowAllBuildingOrDoor(minTz - 1)) {
          minTz--;
          expanded = true;
        } else if (rowAllBuildingOrDoor(maxTz + 1)) {
          maxTz++;
          expanded = true;
        }
        if (!expanded) break;
      }

      let southHasDoor = false;
      for (let tz = minTz; tz <= maxTz; tz++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (
            tz === maxTz &&
            getPokeredTile(tx, tz) === TILE_CODES.DOOR &&
            (!this.functionalDoorSet || this.functionalDoorSet.has(`${tx},${tz}`))
          ) {
            southHasDoor = true;
          }
          coveredBuilding[tz * POKERED_W + tx] = 1;
        }
      }

      const doorFacing =
        door &&
        ((door.exitZ ?? door.z) < door.z ||
          (getPokeredTile(rtx, rtz + 1) === TILE_CODES.BUILDING &&
            getPokeredTile(rtx, rtz - 1) !== TILE_CODES.BUILDING))
          ? 'north'
          : 'south';
      const northHasDoor = Boolean(door && doorFacing === 'north' && rtz === minTz);

      const c0 = tileToWorld(minTx, minTz);
      const c1 = tileToWorld(maxTx, maxTz);
      const cx = (c0.x + c1.x) * 0.5;
      let northEdge;
      let southEdge;
      if (northHasDoor) {
        northEdge = door.z + 0.46;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.08;
      } else if (doorFacing === 'north') {
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.08;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.08;
      } else if (southHasDoor) {
        southEdge = tileToWorld(minTx, maxTz).z - 0.46;
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.08;
      } else {
        northEdge = tileToWorld(minTx, minTz).z - TILE_SIZE * 0.5 + 0.07;
        southEdge = tileToWorld(minTx, maxTz).z + TILE_SIZE * 0.5 - 0.07;
      }
      const cz = (northEdge + southEdge) * 0.5;
      const w = (maxTx - minTx + 1) * TILE_SIZE - 0.14;
      const d = Math.max(1.6, southEdge - northEdge);

      const clampOffset = (off) => {
        const limit = Math.max(0, w * 0.5 - 0.85);
        return Math.max(-limit, Math.min(limit, off));
      };
      const doorOffsetX = door ? clampOffset(door.x - cx) : 0;
      const extraDoorOffsetsX = [];
      if (door) {
        const frontTz = doorFacing === 'north' ? minTz : maxTz;
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (
            getPokeredTile(tx, frontTz) === TILE_CODES.DOOR &&
            (!this.functionalDoorSet || this.functionalDoorSet.has(`${tx},${frontTz}`))
          ) {
            const dw = tileToWorld(tx, frontTz);
            if (Math.abs(dw.x - door.x) > TILE_SIZE * 0.6) {
              extraDoorOffsetsX.push(clampOffset(dw.x - cx));
            }
          }
        }
      }
      const backDoorOffsetX = backDoor ? clampOffset(backDoor.x - cx) : null;

      return {
        minTx,
        maxTx,
        minTz,
        maxTz,
        cx,
        cz,
        w,
        d,
        doorFacing,
        doorOffsetX,
        extraDoorOffsetsX,
        backDoorOffsetX,
      };
    };

    const placeFittedGlb = async (url, lm, foot, targetHeight, fallbackColor) => {
      const entry = await preloadModel(url);
      const inst = await instantiateModel(url, { targetHeight, fallbackColor });
      const door = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
      let px = foot ? foot.cx : lm.x;
      const pz = foot ? foot.cz : lm.z;
      if (foot && entry && !entry.isFallback && entry.rawSize) {
        const s = entry.rawSize.y > 1e-4 ? targetHeight / entry.rawSize.y : 1;
        const curW = entry.rawSize.x * s;
        const curD = entry.rawSize.z * s;
        const sx = curW > foot.w ? foot.w / curW : 1;
        const sz = curD > foot.d ? foot.d / curD : 1;
        inst.root.scale.set(sx, 1, sz);
        // Align doorway center to exact functional warp tile within footprint margin (no neighbor clipping)
        if (door && lm.id === 'prof_lab') {
          const finalW = curW * sx;
          const maxShift = Math.max(0, (foot.w - finalW) * 0.5);
          const desiredShift = door.x - foot.cx;
          px = foot.cx + Math.max(-maxShift, Math.min(maxShift, desiredShift));
        }
      } else if (lm.id === 'prof_lab') {
        px = door ? door.x : px - 0.16;
      }
      inst.root.position.set(px, getEffectiveGroundHeight(px, pz) - 0.04, pz);
      this.group.add(inst.root);
      this.props.push(inst);
    };

    const doorwayOpts = (foot) =>
      foot
        ? {
            doorOffsetX: foot.doorOffsetX ?? 0,
            doorFacing: foot.doorFacing || 'south',
            extraDoorOffsetsX: foot.extraDoorOffsetsX || [],
            backDoorOffsetX: foot.backDoorOffsetX ?? null,
          }
        : {};

    const addGlbEntranceApron = (lm, foot, runnerColor) => {
      if (!foot || !lm.doorId) return;
      const door = this.doors.find((d) => d.doorId === lm.doorId);
      if (!door) return;
      const gapX = foot.cx - door.x;
      if (Math.abs(gapX) <= 0.21) return;
      const minX = Math.min(door.x, foot.cx) - 0.68;
      const maxX = Math.max(door.x, foot.cx) + 0.68;
      const ax = (minX + maxX) * 0.5;
      const az = door.z;
      const ay = getEffectiveGroundHeight(ax, az);
      const apronGrp = new THREE.Group();
      apronGrp.position.set(ax, ay, az);
      const pad = new THREE.Mesh(
        this._boxGeo(maxX - minX, 0.06, 0.92),
        this._stdMat(0x94a3b8, { flatShading: true, roughness: 0.9 })
      );
      pad.position.y = -0.002;
      pad.receiveShadow = true;
      apronGrp.add(pad);
      const runner = new THREE.Mesh(
        this._boxGeo(maxX - minX - 0.24, 0.02, 0.56),
        this._stdMat(runnerColor, { flatShading: true, roughness: 0.82 })
      );
      runner.position.y = 0.036;
      runner.receiveShadow = true;
      apronGrp.add(runner);
      this._registerStaticGroup(apronGrp, ax, az, 6);
    };

    for (const lm of this.landmarks) {
      if (lm.kind === 'center') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        await placeFittedGlb('/models/props/joecenter.glb', lm, foot, 4.2, 0xf43f5e);
        addGlbEntranceApron(lm, foot, 0xb91c1c);
        if (typeof document !== 'undefined') {
          const sx = foot ? foot.cx : lm.x;
          const sz = (foot ? foot.cz : lm.z) + (foot ? foot.d * 0.5 : 1.75) + 0.08;
          const sy = getEffectiveGroundHeight(sx, sz) + 2.55;
          const signGrp = new THREE.Group();
          signGrp.position.set(sx, sy, sz);
          const backing = new THREE.Mesh(this._boxGeo(2.58, 0.68, 0.12), this._stdMat(0x7f1d1d, { flatShading: true }));
          signGrp.add(backing);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 0.6), getJoeBuildingSignMaterial('center'));
          face.position.z = 0.07;
          signGrp.add(face);
          this._registerStaticGroup(signGrp, sx, sz, 6);
        }
      } else if (lm.kind === 'mart') {
        if (lm.id === 'celadon_dept') {
          const foot = claimBuildingFootprint(lm, 8, 8);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 10.8,
            depth: foot ? foot.d : 7.2,
            wallHeight: 5.4,
            roofHeight: 1.3,
            wallColor: 0xf1f5f9,
            roofColor: 0x1d4ed8,
            trimColor: 0x0f172a,
            doorColor: 0x1e3a8a,
            hasNeonBand: true,
            style: 'dept',
            skipObstacle: true,
            ...doorwayOpts(foot),
          });
          const claimPlazaWing = (tx0, tz0, tx1, tz1) => {
            for (let wz = tz0; wz <= tz1; wz++) {
              for (let wx = tx0; wx <= tx1; wx++) {
                if (
                  getPokeredTile(wx, wz) !== TILE_CODES.BUILDING ||
                  coveredBuilding[wz * POKERED_W + wx]
                ) {
                  return null;
                }
              }
            }
            for (let wz = tz0; wz <= tz1; wz++) {
              for (let wx = tx0; wx <= tx1; wx++) {
                coveredBuilding[wz * POKERED_W + wx] = 1;
              }
            }
            const wc0 = tileToWorld(tx0, tz0);
            const wc1 = tileToWorld(tx1, tz1);
            return {
              cx: (wc0.x + wc1.x) * 0.5,
              cz: (wc0.z + wc1.z) * 0.5,
              w: (tx1 - tx0 + 1) * TILE_SIZE - 0.14,
              d: (tz1 - tz0 + 1) * TILE_SIZE - 0.14,
            };
          };
          for (const [wx0, wz0, wx1, wz1] of [
            [152, 112, 155, 117],
            [164, 114, 169, 117],
          ]) {
            const wing = claimPlazaWing(wx0, wz0, wx1, wz1);
            if (wing) {
              this._buildStylizedBuilding({
                x: wing.cx,
                z: wing.cz,
                width: wing.w,
                depth: wing.d,
                wallHeight: 3.1,
                roofHeight: 0.9,
                wallColor: 0xf1f5f9,
                roofColor: 0x1d4ed8,
                trimColor: 0x0f172a,
                doorColor: 0x1e3a8a,
                hasNeonBand: true,
                hasDoor: false,
                style: 'dept_wing',
                skipObstacle: true,
              });
            }
          }
        } else {
          const foot = claimBuildingFootprint(lm, 4, 4);
          await placeFittedGlb('/models/props/joemart.glb', lm, foot, 4.0, 0x3b82f6);
          addGlbEntranceApron(lm, foot, 0x1d4ed8);
          if (typeof document !== 'undefined') {
            const sx = foot ? foot.cx : lm.x;
            const sz = (foot ? foot.cz : lm.z) + (foot ? foot.d * 0.5 : 1.7) + 0.08;
            const sy = getEffectiveGroundHeight(sx, sz) + 2.48;
            const signGrp = new THREE.Group();
            signGrp.position.set(sx, sy, sz);
            const backing = new THREE.Mesh(this._boxGeo(2.38, 0.64, 0.12), this._stdMat(0x1e3a8a, { flatShading: true }));
            signGrp.add(backing);
            const face = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.56), getJoeBuildingSignMaterial('mart'));
            face.position.z = 0.07;
            signGrp.add(face);
            this._registerStaticGroup(signGrp, sx, sz, 6);
          }
        }
      } else if (lm.kind === 'gym') {
        const foot = claimBuildingFootprint(lm, 6, 4);
        const g = gymColors[lm.id] || { roof: 0x0284c7, trim: 0xbae6fd };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.2,
          depth: foot ? foot.d : 3.2,
          wallHeight: 2.65,
          roofHeight: 1.45,
          wallColor: 0xf1f5f9,
          roofColor: g.roof,
          trimColor: 0x1e293b,
          accentColor: g.trim,
          doorColor: 0x1e293b,
          style: 'gym',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'house') {
        const isTrashed = lm.id === 'cerulean_trashed_house';
        const isForestGate = lm.id === 'viridian_forest_s' || lm.id === 'viridian_forest_n';
        const isCeladonMansion = lm.id === 'celadon_mansion';
        const isSafariGate = lm.id === 'safari_secret_house';
        const maxW = isTrashed || isCeladonMansion || isSafariGate ? 6 : 4;
        const maxD = isTrashed ? 2 : isCeladonMansion ? 6 : 4;
        const foot = claimBuildingFootprint(lm, maxW, maxD);
        const hc = houseColors[lm.id] || { wall: 0xf8fafc, roof: 0xdc2626 };
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 2.8,
          wallHeight: isForestGate ? 2.35 : hc.wallHeight || 2.25,
          roofHeight: 1.35,
          wallColor: isForestGate ? 0xe7ede4 : hc.wall,
          roofColor: isForestGate ? 0x166534 : hc.roof,
          trimColor: isForestGate ? 0x452719 : hc.trim ?? 0x1e293b,
          doorColor: isForestGate ? 0x5c3721 : hc.door ?? 0x7c2d12,
          style: isForestGate ? 'forest_gate' : 'house',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'lab') {
        if (lm.id === 'prof_lab') {
          const foot = claimBuildingFootprint(lm, 6, 4);
          await placeFittedGlb('/models/props/lab_building.glb', lm, foot, 4.6, 0xe2e8f0);
        } else if (lm.id === 'silph_co') {
          const foot = claimBuildingFootprint(lm, 10, 6);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 5.0,
            depth: foot ? foot.d : 3.6,
            wallHeight: 5.2,
            roofHeight: 1.4,
            wallColor: 0xe2e8f0,
            roofColor: 0x0284c7,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'hq',
            skipObstacle: true,
            signKind: 'silph',
            ...doorwayOpts(foot),
          });
        } else if (lm.id === 'pokemon_mansion') {
          const foot = claimBuildingFootprint(lm, 6, 4);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.6,
            depth: foot ? foot.d : 3.6,
            wallHeight: 2.9,
            roofHeight: 1.4,
            wallColor: 0x9ca3af,
            roofColor: 0x7f1d1d,
            trimColor: 0x451a03,
            doorColor: 0x292524,
            style: 'mansion',
            skipObstacle: true,
            ...doorwayOpts(foot),
          });
        } else if (lm.id === 'power_plant') {
          const foot = claimBuildingFootprint(lm, 8, 6);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.5,
            depth: foot ? foot.d : 3.4,
            wallHeight: 3.0,
            roofHeight: 1.2,
            wallColor: 0x94a3b8,
            roofColor: 0xeab308,
            trimColor: 0x1e293b,
            doorColor: 0x0f172a,
            hasNeonBand: true,
            style: 'hq',
            skipObstacle: true,
            ...doorwayOpts(foot),
          });
        } else {
          const foot = claimBuildingFootprint(lm, 6, 4);
          this._buildStylizedBuilding({
            x: foot ? foot.cx : lm.x,
            z: foot ? foot.cz : lm.z,
            width: foot ? foot.w : 4.0,
            depth: foot ? foot.d : 3.2,
            wallHeight: 2.5,
            roofHeight: 1.2,
            wallColor: 0xe0f2fe,
            roofColor: 0x0369a1,
            trimColor: 0x0f172a,
            doorColor: 0x1e293b,
            hasNeonBand: true,
            style: 'house',
            skipObstacle: true,
            ...doorwayOpts(foot),
          });
        }
      } else if (lm.kind === 'museum') {
        const foot = claimBuildingFootprint(lm, 12, 6);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 5.4,
          depth: foot ? foot.d : 3.6,
          wallHeight: 2.8,
          roofHeight: 1.4,
          wallColor: 0xe7e5e4,
          roofColor: 0x57534e,
          trimColor: 0x292524,
          doorColor: 0x44403c,
          style: 'mansion',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
        if (lm.id === 'pewter_museum') {
          let wingOk = true;
          for (let wz = 56; wz <= 59 && wingOk; wz++) {
            for (let wx = 58; wx <= 63; wx++) {
              const c = getPokeredTile(wx, wz);
              if (
                (c !== TILE_CODES.BUILDING && c !== TILE_CODES.DOOR) ||
                coveredBuilding[wz * POKERED_W + wx]
              ) {
                wingOk = false;
                break;
              }
            }
          }
          if (wingOk) {
            for (let wz = 56; wz <= 59; wz++) {
              for (let wx = 58; wx <= 63; wx++) {
                coveredBuilding[wz * POKERED_W + wx] = 1;
              }
            }
            const wc0 = tileToWorld(58, 56);
            const wc1 = tileToWorld(63, 59);
            const wingCx = (wc0.x + wc1.x) * 0.5;
            const northEdge = wc0.z - TILE_SIZE * 0.5 + 0.08;
            const southEdge = wc1.z - 0.46;
            const wingCz = (northEdge + southEdge) * 0.5;
            this._buildStylizedBuilding({
              x: wingCx,
              z: wingCz,
              width: 6 * TILE_SIZE - 0.14,
              depth: Math.max(1.6, southEdge - northEdge),
              wallHeight: 2.45,
              roofHeight: 1.15,
              wallColor: 0xe7e5e4,
              roofColor: 0x57534e,
              trimColor: 0x292524,
              accentColor: 0xfacc15,
              doorColor: 0x78350f,
              hasNeonBand: true,
              style: 'mansion',
              skipObstacle: true,
              doorOffsetX: tileToWorld(59, 59).x - wingCx,
              doorFacing: 'south',
            });
            // Distinct East Wing entrance cornice & museum gold lanterns
            const eDoorPos = tileToWorld(59, 59);
            const wingDoorZ = southEdge + 0.04;
            const wingBaseY = getEffectiveGroundHeight(eDoorPos.x, wingDoorZ) - 0.04;
            const wingSign = new THREE.Group();
            wingSign.position.set(eDoorPos.x, wingBaseY, wingDoorZ);
            const signMat = this._stdMat(0x1e293b, { flatShading: true, roughness: 0.72 });
            const goldAccent = this._stdMat(0xfacc15, {
              emissive: 0xd97706,
              emissiveIntensity: 0.35,
              roughness: 0.3,
              metalness: 0.6,
            });
            const plaque = new THREE.Mesh(this._boxGeo(1.75, 0.24, 0.12), signMat);
            plaque.position.set(0, 1.98, 0.14);
            wingSign.add(plaque);
            const goldBar = new THREE.Mesh(this._boxGeo(1.55, 0.1, 0.05), goldAccent);
            goldBar.position.set(0, 1.98, 0.2);
            wingSign.add(goldBar);
            for (const sx of [-0.72, 0.72]) {
              const post = new THREE.Mesh(this._boxGeo(0.14, 1.72, 0.14), signMat);
              post.position.set(sx, 0.98, 0.16);
              wingSign.add(post);
              const lamp = new THREE.Mesh(this._boxGeo(0.14, 0.18, 0.14), goldAccent);
              lamp.position.set(sx, 1.56, 0.22);
              wingSign.add(lamp);
            }
            this._registerStaticGroup(wingSign, eDoorPos.x, wingDoorZ, 4);
          }
        }
      } else if (lm.kind === 'shop') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 3.8,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.32,
          wallColor: 0xf8fafc,
          roofColor: 0x0284c7,
          trimColor: 0x0f172a,
          accentColor: 0xdc2626,
          doorColor: 0x1e3a5f,
          hasNeonBand: false,
          style: 'bike_shop',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'corner') {
        const foot = claimBuildingFootprint(lm, 5, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 6.2,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.55,
          roofHeight: 1.35,
          wallColor: 0xfff1f2,
          roofColor: 0xb91c1c,
          trimColor: 0xfacc15,
          doorColor: 0x312e81,
          hasNeonBand: true,
          style: 'arcade',
          skipObstacle: true,
          signKind: 'corner',
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'prize_exchange') {
        const foot = claimBuildingFootprint(lm, 5, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 6.2,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.25,
          wallColor: 0xfefce8,
          roofColor: 0x7e22ce,
          trimColor: 0xfacc15,
          accentColor: 0x10b981,
          doorColor: 0x4c1d95,
          hasNeonBand: true,
          style: 'arcade',
          skipObstacle: true,
          signKind: 'prize',
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'dojo') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.0,
          depth: foot ? foot.d : 3.0,
          wallHeight: 2.45,
          roofHeight: 1.4,
          wallColor: 0xfef3c7,
          roofColor: 0x991b1b,
          trimColor: 0x451a03,
          doorColor: 0x7c2d12,
          style: 'house',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'tower') {
        const foot = claimBuildingFootprint(lm, 6, 5);
        const towerDoor = lm.doorId ? this.doors.find((d) => d.doorId === lm.doorId) : null;
        const frontStairsDepth =
          lm.id === 'lavender_tower' && foot && towerDoor
            ? Math.max(0, towerDoor.z - 0.48 - (foot.cz + foot.d * 0.5))
            : 0;
        const frontStairsEndY =
          lm.id === 'lavender_tower' && foot && towerDoor
            ? getEffectiveGroundHeight(towerDoor.x, towerDoor.z)
            : null;
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 4.2,
          depth: foot ? foot.d : 4.0,
          wallHeight: 4.8,
          roofHeight: 2.0,
          wallColor: 0xede9fe,
          roofColor: 0x6d28d9,
          trimColor: 0x3b0764,
          doorColor: 0x4c1d95,
          style: 'tower',
          skipObstacle: true,
          frontStairsDepth,
          frontStairsEndY,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'summit') {
        const foot = claimBuildingFootprint(lm, 8, 4);
        this._buildStylizedBuilding({
          x: foot ? foot.cx : lm.x,
          z: foot ? foot.cz : lm.z,
          width: foot ? foot.w : 5.8,
          depth: foot ? foot.d : 4.2,
          wallHeight: 3.5,
          roofHeight: 2.1,
          wallColor: 0xe2e8f0,
          roofColor: 0x4f46e5,
          trimColor: 0xfacc15,
          doorColor: 0x1e1b4b,
          hasNeonBand: true,
          style: 'league',
          skipObstacle: true,
          ...doorwayOpts(foot),
        });
      } else if (lm.kind === 'cave') {
        let foot = null;
        if (lm.id === 'victory_road_s') {
          foot = claimBuildingFootprint(lm, 9, 2);
        } else if (lm.id === 'victory_road_n') {
          foot = claimBuildingFootprint(lm, 5, 2);
        }
        this._buildCaveEntrance(lm, foot);
      } else if (lm.kind === 'underground') {
        const foot = claimBuildingFootprint(lm, 4, 4);
        this._buildUndergroundPortal(lm, foot);
      } else if (lm.kind === 'ship') {
        this._buildSSAnneShip(lm.x, lm.z);
      }
    }

    // Remaining uncovered TILE_BUILDING footprints rendered cleanly per 4x4 chunk
    buildUnclaimedTownBuildings({
      POKERED_W,
      POKERED_H,
      TILE_SIZE,
      TILE_CODES,
      getPokeredTile,
      getPokeredMapAt,
      tileToWorld,
      getEffectiveGroundHeight,
      coveredBuilding,
      functionalDoorSet: this.functionalDoorSet,
      getChunkIndex: this._getChunkIndex.bind(this),
      emitChunkedBatches: this._emitChunkedBatches.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      mergeGeoParts,
    });

    // Vermilion City Machop Construction Lot (non-blocking timber framing, stakes & lumber stacks)
    this._buildVermilionConstructionLot();

    // Red Welcome Door Mats
    this._buildDoorMats();

    // Joe Monument Statues (non-blocking plaza/courtyard accents at Pewter Museum, Celadon Plaza, Indigo Plateau steps)
    const pewterStatuePos = tileToWorld(56, 62);
    const celadonStatuePos = tileToWorld(165, 122);
    const indigoStatuePos = tileToWorld(6, 14);
    buildJoeStatues({
      placements: [
        { x: pewterStatuePos.x, z: pewterStatuePos.z, label: 'PEWTER JOE STATUE', portraitKey: 'brock_joe', rotY: 0, scale: 1.0 },
        { x: celadonStatuePos.x, z: celadonStatuePos.z, label: 'CELADON JOE PLAZA', portraitKey: 'erika_joe', rotY: 0, scale: 1.05 },
        { x: indigoStatuePos.x, z: indigoStatuePos.z, label: 'CHAMPION JOE', portraitKey: 'lance_joe', rotY: 0.25, scale: 1.15 },
      ],
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
      obstacles: this.obstacles,
    });

    // Cliffside "Mt. Rush-Joe" carved reliefs (Mt. Moon & Indigo Plateau) + carved stone "J" totems
    const rushMoonPos = tileToWorld(149.5, 46.2);
    const rushIndigoPos = tileToWorld(9.5, 9.5);
    const totemPlacements = [];
    const vicDoor = this.doors.find((d) => d.doorId === 'victory_road_s');
    if (vicDoor) {
      totemPlacements.push(
        { x: vicDoor.x - 1.75, z: vicDoor.z + 0.85, rotY: 0 },
        { x: vicDoor.x + 1.75, z: vicDoor.z + 0.85, rotY: 0 }
      );
    }
    const indDoor = this.doors.find((d) => d.doorId === 'indigo_lobby');
    if (indDoor) {
      const i0 = tileToWorld(9, 13);
      const i1 = tileToWorld(10, 13);
      const ix = (i0.x + i1.x) * 0.5;
      const iz = i0.z + 0.65;
      totemPlacements.push(
        { x: ix - 2.35, z: iz, rotY: 0 },
        { x: ix + 2.35, z: iz, rotY: 0 }
      );
    }
    buildMtRushJoeAndTotems({
      rushPlacements: [
        { x: rushMoonPos.x, z: rushMoonPos.z, y: getEffectiveGroundHeight(rushMoonPos.x, rushMoonPos.z) + 1.45, scale: 1.0, label: 'MT. RUSH-JOE', portraitKey: 'brock_joe' },
        { x: rushIndigoPos.x, z: rushIndigoPos.z, y: getEffectiveGroundHeight(rushIndigoPos.x, rushIndigoPos.z) + 2.65, scale: 1.15, label: 'INDIGO RUSH-JOE', portraitKey: 'prof_joe' },
      ],
      totemPlacements,
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      cachedGeo: this._cachedGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
    });

    // Branded "JOE-COLA" vending machines near Celadon Dept, Cinnabar, and Viridian plazas (off walkable paths)
    const vendCeladon = tileToWorld(164.0, 121.6);
    const vendCinnabar = tileToWorld(67.6, 353.8);
    const vendViridian = tileToWorld(66.4, 187.4);
    buildJoeVendingMachines({
      placements: [
        { x: vendCeladon.x, z: vendCeladon.z, rotY: 0 },
        { x: vendCinnabar.x, z: vendCinnabar.z, rotY: 0 },
        { x: vendViridian.x, z: vendViridian.z, rotY: 0 },
      ],
      getEffectiveGroundHeight,
      boxGeo: this._boxGeo.bind(this),
      stdMat: this._stdMat.bind(this),
      registerStaticGroup: this._registerStaticGroup.bind(this),
      obstacles: this.obstacles,
    });

    // Subtle Joe-shaped cloud drifting slowly high across the Kanto sky
    this._joeSkyCloud = buildJoeSkyCloud({
      x: -45,
      y: 42,
      z: -60,
      scale: 1.15,
      stdMat: this._stdMat.bind(this),
      group: this.group,
    });

    // Route Signs with charming Joe flair
    const JOE_SIGN_OVERRIDES = {
      sign_pallet_town: {
        title: "Pallet Town · Shades of Joe's Journey Await!",
        lines: [
          "PALLET TOWN: Shades of Joe's Journey Await! North leads to Route 1 and Viridian City.",
          "TRAINER TIPS: Press M for the Kanto Joe-Map! Visit Prof. Joe's Lab for your first Copollamon.",
        ],
      },
      sign_route1: {
        title: 'Route 1 · Pallet Town to Viridian City',
        lines: [
          'ROUTE 1: Wild Aerojoe and Rattatajoe roam the tall grass. Hop south ledges for a quick shortcut!',
          'TRAINER TIPS: Press M for the Kanto Joe-Map! Sleep or Paralysis makes wild Copollamons easier to catch.',
        ],
      },
      sign_pewter_gym: {
        title: 'Pewter City · Home of the Joe Monument',
        lines: [
          'PEWTER CITY: A Stone Gray City! Challenge Brock Joe at Pewter Gym for the Boulder Badge.',
          'Viridian Forest: Watch Out for Wild Bug-Joes! East leads past Mt. Rush-Joe to Cerulean City.',
        ],
      },
      sign_cerulean_city: {
        title: 'Cerulean City · Floral Joe Lagoon',
        lines: [
          'CERULEAN CITY: A Mysterious, Blue Joe Aura Surrounds It! Challenge Misty Joe for the Cascade Badge.',
          'TRAINER TIPS: Press M for the Kanto Joe-Map! Strong champions may dare enter Cerulean Cave.',
        ],
      },
      sign_saffron_city: {
        title: 'Saffron City · Silph Joe Co. Crossroads',
        lines: [
          'SAFFRON CITY: Shining, Golden Land of Joe Commerce! Look up to spot SILPH JOE CO. Tower.',
          'West: Celadon Joe Corner & Plaza | East: Lavender Town | South: Vermilion S.S. Joe-Anne Pier.',
        ],
      },
      sign_lavender_town: {
        title: 'Lavender Town · Silence Joe Bridge',
        lines: [
          'LAVENDER TOWN: The Noble Purple Town! Copollamon Tower rises just to the south.',
          "Route 12's Silence Joe Bridge continues south toward Fuchsia City and the Safari Zone.",
        ],
      },
      sign_cinnabar_island: {
        title: 'Cinnabar Island · Volcanic Joe Resort',
        lines: [
          'CINNABAR ISLAND: The Fiery Town of Burning Joe Desire! Challenge Blaine Joe for the Volcano Badge.',
          'Grab a refreshing JOE-COLA at the plaza before surfing toward Seafoam Islands or Pallet Town!',
        ],
      },
      sign_route22: {
        title: 'Route 22 · Joe League Ahead',
        lines: [
          'ROUTE 22: West of Viridian City, climbing past Victory Road to the Indigo Joe League!',
          'LEAGUE NOTICE: All 8 Kanto Joe Gym Badges are required to pass the Route 22 Badge Gate.',
        ],
      },
      sign_indigo_plateau: {
        title: 'Indigo Plateau · Kanto Joe League',
        lines: [
          'INDIGO PLATEAU: The Ultimate Goal of Joe Trainers! Stand beneath Mt. Rush-Joe and claim glory.',
          'TRAINER TIPS: Heal at the Joe-Center inside and press M for the Kanto Joe-Map anytime!',
        ],
      },
    };
    const signList =
      MAP_ALIGNED && Array.isArray(ROUTE_SIGNS) && ROUTE_SIGNS.length > 0
        ? ROUTE_SIGNS
        : [
            { id: 'sign_pallet_town', title: "Pallet Town · Shades of Joe's Journey Await!", x: -153.3, z: 87.5, rotY: 0, lines: ["PALLET TOWN: Shades of Joe's Journey Await!"] },
            { id: 'sign_viridian', title: 'Viridian City · Bug-Joe Forest North', x: -153.3, z: 10.5, rotY: 0, lines: ['VIRIDIAN CITY: The Eternally Green Joe Paradise.', 'Viridian Forest: Watch Out for Wild Bug-Joes!'] },
            { id: 'sign_pewter_gym', title: 'Pewter City', x: -154.7, z: -151.9, rotY: 0, lines: ['PEWTER CITY: A Stone Gray City! Pewter Gym ahead.'] },
            { id: 'sign_cerulean_city', title: 'Cerulean City', x: 95.9, z: -175.7, rotY: 0, lines: ['CERULEAN CITY: A Mysterious, Blue Joe Aura Surrounds It!'] },
            { id: 'sign_indigo_plateau', title: 'Indigo Plateau', x: -224.7, z: -227.5, rotY: 0, lines: ['INDIGO PLATEAU: The Ultimate Goal of Joe Trainers!'] },
          ];
    for (const rawSign of signList) {
      const ov = JOE_SIGN_OVERRIDES[rawSign.id];
      const s = ov ? { ...rawSign, ...ov } : rawSign;
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const { tx, tz } = worldToTile(x, z);
      if (!getPokeredMapAt(tx, tz)) continue;
      const rotY =
        typeof s.rotY === 'number'
          ? s.rotY
          : s.yaw !== undefined
          ? parseFacingYaw(s.yaw)
          : 0;
      const sign = await instantiateModel('/models/props/route_sign.glb', {
        targetHeight: 1.45,
        fallbackColor: 0xa16207,
      });
      sign.root.position.set(x, getEffectiveGroundHeight(x, z) - 0.03, z);
      sign.root.rotation.y = rotY;
      this.group.add(sign.root);
      this.props.push(sign);
      this.obstacles.push({ x, z, radius: 0.4 });
      this.signEntities.push({ data: s, inst: sign, x, z });
    }
  },

  // Non-blocking low-poly wooden framing, corner stakes & stacked timber planks
  // decorating the bare grey foundation tiles of Vermilion City's Machop construction lot.
  _buildVermilionConstructionLot() {
    const c0 = tileToWorld(248, 186);
    const c1 = tileToWorld(251, 189);
    const cx = (c0.x + c1.x) * 0.5;
    const cz = (c0.z + c1.z) * 0.5;
    const baseY = getEffectiveGroundHeight(cx, cz);

    const lotW = 3 * TILE_SIZE + 0.8;
    const lotD = 3 * TILE_SIZE + 0.8;
    const hw = lotW * 0.5;
    const hd = lotD * 0.5;

    const timberDark = this._stdMat(0x7c4d27, { flatShading: true, roughness: 0.88 });
    const timberWarm = this._stdMat(0xb57d47, { flatShading: true, roughness: 0.82 });
    const plankLight = this._stdMat(0xd4a36a, { flatShading: true, roughness: 0.8 });
    const stakePaint = this._stdMat(0xdc2626, { flatShading: true, roughness: 0.72 });
    const stringMat = this._stdMat(0xfef08a, { roughness: 0.65 });
    const concreteMat = this._stdMat(0x94a3b8, { flatShading: true, roughness: 0.92 });

    const grp = new THREE.Group();
    grp.position.set(cx, baseY, cz);

    // Subtle foundation perimeter curb stones
    for (const sz of [-1, 1]) {
      const curbZ = new THREE.Mesh(this._boxGeo(lotW + 0.25, 0.08, 0.22), concreteMat);
      curbZ.position.set(0, 0.02, sz * hd);
      curbZ.receiveShadow = true;
      grp.add(curbZ);
    }
    for (const sx of [-1, 1]) {
      const curbX = new THREE.Mesh(this._boxGeo(0.22, 0.08, lotD + 0.25), concreteMat);
      curbX.position.set(sx * hw, 0.02, 0);
      curbX.receiveShadow = true;
      grp.add(curbX);
    }

    // Corner wooden stakes with red safety caps + low string lines along N/E/S sides
    const corners = [
      [-hw, -hd],
      [hw, -hd],
      [hw, hd],
      [-hw, hd],
    ];
    for (const [px, pz] of corners) {
      const stake = new THREE.Mesh(this._boxGeo(0.14, 0.86, 0.14), timberDark);
      stake.position.set(px, 0.43, pz);
      stake.castShadow = true;
      grp.add(stake);
      const cap = new THREE.Mesh(this._boxGeo(0.18, 0.12, 0.18), stakePaint);
      cap.position.set(px, 0.88, pz);
      grp.add(cap);
    }
    // Safety string lines around north & east edges (leaving front open for clear walking)
    const northLine = new THREE.Mesh(this._boxGeo(lotW, 0.04, 0.04), stringMat);
    northLine.position.set(0, 0.68, -hd);
    grp.add(northLine);
    const eastLine = new THREE.Mesh(this._boxGeo(0.04, 0.04, lotD), stringMat);
    eastLine.position.set(hw, 0.68, 0);
    grp.add(eastLine);

    // Partially raised wooden post-and-beam structural frame at the north edge
    const postXs = [-hw + 0.35, -0.55, 0.85, hw - 0.35];
    for (const px of postXs) {
      const post = new THREE.Mesh(this._boxGeo(0.18, 2.05, 0.18), timberWarm);
      post.position.set(px, 1.02, -hd + 0.32);
      post.castShadow = true;
      grp.add(post);
      const foot = new THREE.Mesh(this._boxGeo(0.32, 0.14, 0.32), concreteMat);
      foot.position.set(px, 0.07, -hd + 0.32);
      grp.add(foot);
    }
    const topBeam = new THREE.Mesh(this._boxGeo(lotW - 0.5, 0.18, 0.2), timberDark);
    topBeam.position.set(0, 2.02, -hd + 0.32);
    topBeam.castShadow = true;
    grp.add(topBeam);
    // Diagonal timber braces on outer bays
    for (const side of [-1, 1]) {
      const brace = new THREE.Mesh(this._boxGeo(0.1, 0.95, 0.1), timberWarm);
      brace.position.set(side * (hw - 0.72), 1.62, -hd + 0.32);
      brace.rotation.z = side * 0.72;
      grp.add(brace);
    }
    // Partial side rafters projecting forward over the north edge
    for (const rx of [-hw + 0.35, hw - 0.35]) {
      const rPost = new THREE.Mesh(this._boxGeo(0.18, 1.68, 0.18), timberWarm);
      rPost.position.set(rx, 0.84, -hd + 1.55);
      rPost.castShadow = true;
      grp.add(rPost);
      const rafter = new THREE.Mesh(this._boxGeo(0.16, 0.16, 1.65), timberDark);
      rafter.position.set(rx, 1.85, -hd + 0.96);
      rafter.rotation.x = 0.22;
      grp.add(rafter);
    }

    // Stacked timber planks neatly off the southwest corner of the foundation
    const stackGrp = new THREE.Group();
    stackGrp.position.set(-hw + 0.95, 0, hd - 0.55);
    stackGrp.rotation.y = 0.18;
    for (const bx of [-0.55, 0.55]) {
      const sleeper = new THREE.Mesh(this._boxGeo(0.14, 0.1, 0.68), timberDark);
      sleeper.position.set(bx, 0.05, 0);
      stackGrp.add(sleeper);
    }
    for (let layer = 0; layer < 4; layer++) {
      for (let row = 0; row < 3; row++) {
        const len = 1.65 + ((layer + row) % 2) * 0.22;
        const plank = new THREE.Mesh(
          this._boxGeo(len, 0.08, 0.18),
          (layer + row) % 2 === 0 ? plankLight : timberWarm
        );
        plank.position.set(0, 0.14 + layer * 0.09, (row - 1) * 0.21);
        plank.castShadow = true;
        plank.receiveShadow = true;
        stackGrp.add(plank);
      }
    }
    grp.add(stackGrp);

    // Second low pile of short lumber blocks & a small sawhorse near the east side
    const blockGrp = new THREE.Group();
    blockGrp.position.set(hw - 0.72, 0, 0.45);
    blockGrp.rotation.y = -0.35;
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(this._boxGeo(0.22, 0.2, 1.25), i === 2 ? plankLight : timberWarm);
      beam.position.set((i % 2 - 0.5) * 0.28, 0.1 + Math.floor(i / 2) * 0.2, 0);
      beam.castShadow = true;
      blockGrp.add(beam);
    }
    grp.add(blockGrp);

    this._registerStaticGroup(grp, cx, cz, 5);
  },

  _buildDoorMats() {
    const stonePadMat = this._stdMat(0x94a3b8, { roughness: 0.92, flatShading: true });
    const borderMat = this._stdMat(0xfef2f2, { roughness: 0.85 });
    const trimMat = this._stdMat(0x991b1b, { roughness: 0.82 });
    const matFill = this._stdMat(0xdc2626, {
      roughness: 0.78,
      emissive: 0x991b1b,
      emissiveIntensity: 0.24,
    });
    const accentMat = this._stdMat(0xfef3c7, { roughness: 0.7 });

    const padGeo = this._boxGeo(1.56, 0.30, 0.86);
    const outerGeo = this._boxGeo(1.40, 0.036, 0.72);
    const trimGeo = this._boxGeo(1.26, 0.042, 0.58);
    const innerGeo = this._boxGeo(1.14, 0.046, 0.46);
    const cornerGeo = this._boxGeo(0.11, 0.05, 0.11);
    const stripeGeo = this._boxGeo(0.84, 0.05, 0.045);
    const arrowBarGeo = this._boxGeo(0.16, 0.052, 0.055);
    const arrowTipGeo = this._boxGeo(0.11, 0.052, 0.11);

    for (const d of this.doors) {
      const dir = d.preferDir || ((d.exitZ ?? d.z) < d.z ? 'n' : 's');
      const isNorth = dir === 'n';
      const isEast = dir === 'e';
      const isWest = dir === 'w';
      const isEWFace = isEast || isWest;
      const matCx = typeof d._cx === 'number' ? d._cx : d.x;
      const matCz = typeof d._cz === 'number' ? d._cz : d.z;
      const spanX = d._spanX || 1;
      const spanZ = d._spanZ || 1;
      const isDouble =
        spanX >= 2 ||
        spanZ >= 2 ||
        d.doorId === 'ss_anne' ||
        d.doorId === 'indigo_lobby' ||
        d.doorId === 'celadon_mansion_back';
      const isBridgeAdj =
        d.doorId === 'ss_anne' ||
        d.doorId === 'seafoam_islands' ||
        d.doorId === 'seafoam_islands_w';
      const shift =
        d.kind !== 'cave' && d.kind !== 'ship' && d.doorId !== 'pokemon_tower'
          ? 0.06
          : 0;
      const mx = matCx + (isWest ? -shift : isEast ? shift : 0);
      const mz = matCz + (isNorth ? -shift : !isEWFace ? shift : 0);

      let groundY = Math.max(
        getEffectiveGroundHeight(mx, mz),
        getEffectiveGroundHeight(mx - 0.65, mz - 0.42),
        getEffectiveGroundHeight(mx + 0.65, mz - 0.42),
        getEffectiveGroundHeight(mx - 0.65, mz + 0.42),
        getEffectiveGroundHeight(mx + 0.65, mz + 0.42)
      );
      if (isBridgeAdj) {
        groundY = Math.max(
          groundY,
          getEffectiveGroundHeight(mx, matCz + (isNorth ? -TILE_SIZE : TILE_SIZE))
        );
      }

      const matGrp = new THREE.Group();
      matGrp.position.set(mx, groundY + 0.055, mz);
      if (isNorth) {
        matGrp.rotation.y = Math.PI;
      } else if (isWest) {
        matGrp.rotation.y = -Math.PI * 0.5;
      } else if (isEast) {
        matGrp.rotation.y = Math.PI * 0.5;
      }
      if (isDouble) {
        const stretch = isEWFace ? Math.max(1.55, spanZ * 0.85) : Math.max(1.55, spanX * 0.85);
        matGrp.scale.set(stretch, 1, 1);
      }

      const stonePad = new THREE.Mesh(padGeo, stonePadMat);
      stonePad.position.y = -0.15;
      stonePad.receiveShadow = true;
      matGrp.add(stonePad);

      const outer = new THREE.Mesh(outerGeo, borderMat);
      outer.position.y = 0.003;
      outer.receiveShadow = true;
      matGrp.add(outer);

      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = 0.008;
      trim.receiveShadow = true;
      matGrp.add(trim);

      const inner = new THREE.Mesh(innerGeo, matFill);
      inner.position.y = 0.013;
      inner.receiveShadow = true;
      matGrp.add(inner);

      for (const cx of [-0.51, 0.51]) {
        for (const cz of [-0.17, 0.17]) {
          const corner = new THREE.Mesh(cornerGeo, accentMat);
          corner.position.set(cx, 0.015, cz);
          matGrp.add(corner);
        }
      }

      for (const sz of [-0.16, 0.16]) {
        const stripe = new THREE.Mesh(stripeGeo, borderMat);
        stripe.position.set(0, 0.015, sz);
        matGrp.add(stripe);
      }

      const arrowShaft = new THREE.Mesh(arrowBarGeo, accentMat);
      arrowShaft.position.set(0, 0.016, 0.04);
      arrowShaft.rotation.y = Math.PI * 0.5;
      matGrp.add(arrowShaft);

      const arrowHead = new THREE.Mesh(arrowTipGeo, accentMat);
      arrowHead.position.set(0, 0.016, -0.05);
      arrowHead.rotation.y = Math.PI * 0.25;
      matGrp.add(arrowHead);

      this.group.add(matGrp);
    }
  },
};
