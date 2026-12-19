/**
 * InteriorManager methods — Room shell and structural fixtures: shells, decor helpers, rugs, exit/stair mats, teleporter pads,
 * spin/stop tiles, Cut bushes, Strength boulders, laser barriers, static room population, and item orbs.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  buildWallAndFloorMats,
  buildFacetedRockGeo,
  buildThemeRoomShell,
  createWorldUvBoxGeo,
  buildFacetedStrengthBoulder,
  buildForestGateArchway,
  buildSmashedWallBreach,
} from '../interiorStyles.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { SPECIES } from '../../data/creatures.js';
import { ITEMS } from '../../data/items.js';
import { HERO_URLS, attachRoomGlb } from '../interiorHeroProps.js';
import {
  STATIC_ENCOUNTERS,
  STAGE_Y,
  ROOM_SPACING_X,
  getBoxGeo,
  getFloorBoxGeo,
  getCylGeo,
  getSphereGeo,
} from './shared.js';

export const roomShellMethods = {
  // ---------- Room Shell & Furniture Builders ----------

  _addDecor(room, geo, mat, x, y, z, { rotX = 0, rotY = 0, rotZ = 0, castShadow = true, receiveShadow = true } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rotX || rotY || rotZ) {
      mesh.rotation.set(rotX, rotY, rotZ);
    }
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    room.group.add(mesh);
    return mesh;
  },

  _addCylProp(room, x, z, rt, rb, h, color, { segs = 12, collide = false, radius = null, yOffset = 0, emissive = null, roughness = 0.78, metalness = 0.04, flatShading = null, rotX = 0, rotY = 0, rotZ = 0 } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.6, {
            roughness: 0.2,
            metalness: 0.15,
            flatShading: flatShading ?? false,
          })
        : getStdMat(color, roughness, metalness, flatShading !== null ? { flatShading } : {});
    const mesh = this._addDecor(room, getCylGeo(rt, rb, h, segs), mat, x, yOffset + h * 0.5, z, {
      rotX,
      rotY,
      rotZ,
    });
    if (collide) {
      room.circles.push({ x, z, radius: radius ?? Math.max(rt, rb) });
    }
    return mesh;
  },

  _addCavePillar(room, x, z, rt, rb, h, color, { collide = true, radius = null, emissive = null, seed = 17 } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.45, { roughness: 0.24, metalness: 0.12, flatShading: true })
        : getStdMat(color, { roughness: 0.88, metalness: 0.03, flatShading: true });
    const geo = buildFacetedRockGeo(rt, rb, h, 7, 2, 0.16, 0.08, seed);
    const rotY = ((Math.abs(Math.round(x * 13 + z * 29)) % 12) / 12) * Math.PI * 2;
    const mesh = this._addDecor(room, geo, mat, x, 0, z, { rotY });
    if (collide) {
      room.circles.push({ x, z, radius: radius ?? Math.max(rt, rb) });
    }
    return mesh;
  },

  _addCaveRockOutcrop(room, x, z, w, h, d, strataColors = [0x334155, 0x475569, 0x64748b]) {
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    const mats = strataColors.map((c) => getStdMat(c, { roughness: 0.9, metalness: 0.03, flatShading: true }));
    const majorX = w >= d;
    const span = majorX ? w : d;
    const thick = majorX ? d : w;
    const count = Math.max(2, Math.round(span / 1.15));
    const baseGeo = buildFacetedRockGeo(0.56, 0.72, 1.0, 7, 2, 0.14, 0.06, 23);
    const capGeo = buildFacetedRockGeo(0.34, 0.52, 1.0, 6, 1, 0.14, 0.05, 41);

    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const offset = frac * Math.max(0.2, span - thick * 0.7);
      const px = majorX ? x + offset : x;
      const pz = majorX ? z : z + offset;
      const colH = h * (0.85 + ((i * 7 + Math.round(x + z)) % 4) * 0.08);
      const rotY = ((i * 1.1 + x * 0.3) % 6.28);

      const base = new THREE.Mesh(baseGeo, mats[i % mats.length]);
      base.position.set(px, 0, pz);
      base.rotation.y = rotY;
      base.scale.set(thick * 0.86, colH * 0.65, thick * 0.86);
      base.castShadow = true;
      base.receiveShadow = true;
      room.group.add(base);

      const cap = new THREE.Mesh(capGeo, mats[(i + 1) % mats.length]);
      cap.position.set(px, colH * 0.55, pz);
      cap.rotation.y = rotY + 0.8;
      cap.scale.set(thick * 0.78, colH * 0.45, thick * 0.78);
      cap.castShadow = true;
      room.group.add(cap);
    }
  },

  _createRoomShell(
    id,
    index,
    labelTemplate,
    halfW,
    halfD,
    {
      floorTex,
      floorColor,
      wallColor,
      trimColor,
      wallTex = null,
      wallRoughness = null,
      wallMetalness = null,
      wallFlatShading = null,
      trimRoughness = null,
      trimMetalness = null,
      trimFlatShading = null,
      wainscotFillColor = null,
      bevelCapColor = null,
      isDungeon = false,
      isDarkCave = false,
      northExitX = null,
      skipNorthWindows = false,
      northBreachX = null,
      northOpenRanges = [],
      floorCutout = null,
    }
  ) {
    const offsetX = index * ROOM_SPACING_X;
    const grp = new THREE.Group();
    grp.name = `Room_${id}`;
    grp.position.set(offsetX, STAGE_Y, 0);
    grp.visible = false;
    this.group.add(grp);

    const { floorMat, wallMat, trimMat } = buildWallAndFloorMats(
      floorColor || 0xf8fafc,
      wallColor || 0xf1f5f9,
      trimColor || 0x475569,
      {
        wallTex,
        ...(wallRoughness !== null ? { wallRoughness } : {}),
        ...(wallMetalness !== null ? { wallMetalness } : {}),
        ...(wallFlatShading !== null ? { wallFlatShading } : {}),
        ...(trimRoughness !== null ? { trimRoughness } : {}),
        ...(trimMetalness !== null ? { trimMetalness } : {}),
        ...(trimFlatShading !== null ? { trimFlatShading } : {}),
      }
    );
    let floorGeo;
    let floorUvSpec = null;
    if (floorTex) {
      const repX = Math.max(2, Math.round(halfW));
      const repZ = Math.max(2, Math.round(halfD));
      floorMat.map = floorTex;
      floorMat.color.setHex(0xffffff);
      floorGeo = getFloorBoxGeo(halfW * 2, 0.08, halfD * 2, repX, repZ);
      floorUvSpec = { halfW, halfD, repX, repZ };
    } else {
      floorGeo = getBoxGeo(halfW * 2, 0.08, halfD * 2);
    }

    const theme = buildThemeRoomShell(grp, {
      id,
      halfW,
      halfD,
      floorGeo,
      floorMat,
      wallColor,
      wallMat,
      trimMat,
      northExitX,
      skipNorthWindows,
      northBreachX,
      northOpenRanges,
      floorCutout,
      floorUvSpec,
      wainscotFillColor,
      bevelCapColor,
    });

    const room = {
      id,
      index,
      offsetX,
      labelTemplate,
      halfW,
      halfD,
      theme,
      isDungeon: Boolean(isDungeon),
      isDarkCave: Boolean(isDarkCave),
      group: grp,
      boxes: [],
      circles: [],
      entities: [],
      warps: [],
      spinTiles: [],
      stopTiles: [],
      spawns: { default: { x: 0, z: halfD - 1.3, yaw: Math.PI } },
      _pendingModels: [],
      _dynamicObjects: [],
      _floorMat: floorMat,
      _floorUvSpec: floorUvSpec,
      _floorCutout: floorCutout,
    };
    this.rooms.set(id, room);
    return room;
  },

  _addBoxProp(room, x, z, w, h, d, color, { collide = true, emissive = null, yOffset = 0, roughness = 0.78, metalness = 0.04, flatShading = null } = {}) {
    const mat =
      emissive !== null
        ? getEmissiveMat(color, emissive, 0.6, {
            roughness: 0.2,
            metalness: 0.15,
            flatShading: flatShading ?? false,
          })
        : getStdMat(color, roughness, metalness, flatShading !== null ? { flatShading } : {});
    const mesh = new THREE.Mesh(getBoxGeo(w, h, d), mat);
    mesh.position.set(x, yOffset + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    room.group.add(mesh);
    if (collide) {
      room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    }
    return mesh;
  },

  _addRug(room, x, z, w, d, color, borderColor = 0xfef3c7) {
    // Outer woven border
    this._addDecor(
      room,
      getBoxGeo(w + 0.24, 0.018, d + 0.24),
      getStdMat(borderColor, 0.9),
      x,
      0.009,
      z,
      { castShadow: false }
    );

    // Main rug field
    this._addDecor(
      room,
      getBoxGeo(w, 0.026, d),
      getStdMat(color, 0.92),
      x,
      0.013,
      z,
      { castShadow: false }
    );

    // Double-border inner accent frame + corner medallions
    if (w >= 1.2 && d >= 1.2) {
      const borderMat = getStdMat(borderColor, 0.88);
      const inset = 0.16;
      const fw = Math.max(0.4, w - inset * 2);
      const fd = Math.max(0.4, d - inset * 2);
      const yLine = 0.027;
      for (const side of [-1, 1]) {
        this._addDecor(room, getBoxGeo(fw, 0.006, 0.055), borderMat, x, yLine, z + side * (fd * 0.5), { castShadow: false });
        this._addDecor(room, getBoxGeo(0.055, 0.006, fd), borderMat, x + side * (fw * 0.5), yLine, z, { castShadow: false });
      }
      const centerDotMat = getStdMat(color, 0.9);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const mx = x + sx * (fw * 0.5 - 0.08);
          const mz = z + sz * (fd * 0.5 - 0.08);
          this._addDecor(room, getBoxGeo(0.14, 0.008, 0.14), borderMat, mx, 0.028, mz, {
            rotY: Math.PI * 0.25,
            castShadow: false,
          });
          this._addDecor(room, getBoxGeo(0.06, 0.01, 0.06), centerDotMat, mx, 0.029, mz, {
            rotY: Math.PI * 0.25,
            castShadow: false,
          });
        }
      }
    }

    // Delicate edge fringe strips on left and right sides
    const fringeMat = getStdMat(0xf8fafc, 0.92);
    const fringeGeo = getBoxGeo(0.1, 0.01, 0.045);
    const fringeCount = Math.max(3, Math.floor(d / 0.28));
    for (let i = 0; i < fringeCount; i++) {
      const fz = z - d * 0.5 + 0.14 + (i / Math.max(1, fringeCount - 1)) * Math.max(0.1, d - 0.28);
      for (const side of [-1, 1]) {
        this._addDecor(
          room,
          fringeGeo,
          fringeMat,
          x + side * (w * 0.5 + 0.16),
          0.005,
          fz,
          { castShadow: false }
        );
      }
    }
  },

  _addExitOrStairMat(room, x, z, { isStairs = false, stairsUp = false, facing = null, checkVisible = null, ...warpConfig }) {
    const matColor = isStairs ? 0xf59e0b : 0xdc2626;
    const innerBorderColor = isStairs ? 0xb45309 : 0x991b1b;

    // Auto-detect orientation ('north' | 'south' | 'west' | 'east') from proximity to room bounds
    const distN = room.halfD + z;
    const distS = room.halfD - z;
    const distW = room.halfW + x;
    const distE = room.halfW - x;
    let resolvedFacing = facing;
    if (!resolvedFacing) {
      const minX = Math.min(distW, distE);
      const minZ = Math.min(distN, distS);
      if (isStairs && minX <= minZ) {
        resolvedFacing = distW <= distE ? 'west' : 'east';
      } else if (minX < minZ) {
        resolvedFacing = distW <= distE ? 'west' : 'east';
      } else {
        resolvedFacing = distN < distS ? 'north' : 'south';
      }
    }

    // Nudge stairs slightly inward if needed so 6-step run (0.15 * 6 = 0.90m) + flush landing pad fit cleanly inside wall bounds
    let sx = x;
    let sz = z;
    if (isStairs) {
      if (resolvedFacing === 'north' && room.halfD + sz < 1.2) {
        sz = -room.halfD + 1.2;
      } else if (resolvedFacing === 'south' && room.halfD - sz < 1.2) {
        sz = room.halfD - 1.2;
      } else if (resolvedFacing === 'west' && room.halfW + sx < 1.2) {
        sx = -room.halfW + 1.2;
      } else if (resolvedFacing === 'east' && room.halfW - sx < 1.2) {
        sx = room.halfW - 1.2;
      }
    }

    const rotMap = { north: 0, south: Math.PI, west: Math.PI * 0.5, east: -Math.PI * 0.5 };
    const rotY = rotMap[resolvedFacing] ?? 0;
    const distToWall =
      resolvedFacing === 'north'
        ? room.halfD + sz
        : resolvedFacing === 'south'
        ? room.halfD - sz
        : resolvedFacing === 'west'
        ? room.halfW + sx
        : room.halfW - sx;

    // Local rotated group: local -Z always points OUTWARD toward the exit/stair wall
    const rootGrp = new THREE.Group();
    rootGrp.name = isStairs ? `StairGroup_${resolvedFacing}` : `ExitMatGroup_${resolvedFacing}`;
    rootGrp.position.set(sx, 0, sz);
    rootGrp.rotation.y = rotY;
    if (checkVisible) {
      rootGrp.visible = Boolean(checkVisible());
      room._dynamicObjects?.push(rootGrp);
      this._dynamicSyncCallbacks.push(() => {
        rootGrp.visible = Boolean(checkVisible());
      });
    }
    room.group.add(rootGrp);

    const addLocalDecor = (geo, mat, dx, dy, dz, opts = {}) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(dx, dy, dz);
      if (opts.rotX || opts.rotY || opts.rotZ) {
        mesh.rotation.set(opts.rotX || 0, opts.rotY || 0, opts.rotZ || 0);
      }
      mesh.castShadow = opts.castShadow !== false;
      mesh.receiveShadow = opts.receiveShadow !== false;
      rootGrp.add(mesh);
      return mesh;
    };

    const matLocalZ = isStairs
      ? 0.34
      : distToWall < 0.5
      ? distToWall - 0.5
      : distToWall > 0.66
      ? -(distToWall - 0.56)
      : 0;
    const matDepthOuter = isStairs ? 0.54 : 0.92;
    const matDepthInner = isStairs ? 0.42 : 0.76;
    const matDepthFill = isStairs ? 0.3 : 0.62;
    const stripeOff = isStairs ? 0.1 : 0.21;

    // Outer woven border
    addLocalDecor(getBoxGeo(1.46, 0.024, matDepthOuter), getStdMat(0xf8fafc, 0.85, 0.03), 0, 0.012, matLocalZ, {
      castShadow: false,
    });
    // Contrasting inner woven border
    addLocalDecor(getBoxGeo(1.3, 0.03, matDepthInner), getStdMat(innerBorderColor, 0.85, 0.04), 0, 0.015, matLocalZ, {
      castShadow: false,
    });

    const fill = new THREE.Mesh(
      getBoxGeo(1.14, 0.036, matDepthFill),
      getEmissiveMat(matColor, innerBorderColor, 0.28, {
        roughness: 0.78,
        metalness: 0.04,
        flatShading: true,
      })
    );
    fill.position.set(0, 0.018, matLocalZ);
    fill.receiveShadow = true;
    rootGrp.add(fill);

    const stripeMat = getStdMat(0xfef3c7, 0.82, 0.03);
    for (const szOff of [-stripeOff, stripeOff]) {
      addLocalDecor(getBoxGeo(0.78, 0.008, 0.045), stripeMat, 0, 0.038, matLocalZ + szOff, {
        castShadow: false,
      });
    }

    if (isStairs) {
      // Subtle directional chevron on stair approach mat pointing toward the staircase (-Z)
      addLocalDecor(getBoxGeo(0.16, 0.01, 0.045), stripeMat, -0.055, 0.04, matLocalZ - 0.01, {
        rotY: 0.72,
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.16, 0.01, 0.045), stripeMat, 0.055, 0.04, matLocalZ - 0.01, {
        rotY: -0.72,
        castShadow: false,
      });
    }

    if (!isStairs) {
      // Cream/gold directional exit arrow pointing outward (-Z in local space)
      addLocalDecor(getBoxGeo(0.09, 0.012, 0.2), stripeMat, 0, 0.042, matLocalZ + 0.04, {
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.18, 0.012, 0.065), stripeMat, -0.06, 0.042, matLocalZ - 0.08, {
        rotY: 0.72,
        castShadow: false,
      });
      addLocalDecor(getBoxGeo(0.18, 0.012, 0.065), stripeMat, 0.06, 0.042, matLocalZ - 0.08, {
        rotY: -0.72,
        castShadow: false,
      });

      // Doorway threshold sill placed flush against the perimeter wall/lip (-distToWall)
      const threshZ = -(distToWall - 0.08);
      const stoneSillMat = getStdMat(0x94a3b8, 0.76, 0.06);
      const kickplateMat = getStdMat(0xd97706, 0.45, 0.48);
      addLocalDecor(getBoxGeo(1.78, 0.044, 0.26), stoneSillMat, 0, 0.022, threshZ, { castShadow: false });
      addLocalDecor(getBoxGeo(1.54, 0.016, 0.055), kickplateMat, 0, 0.046, threshZ - 0.04, {
        castShadow: false,
      });

      // Special doorway/breach/gate framing
      if (room.id === 'cerulean_trashed_house' && resolvedFacing === 'north') {
        buildSmashedWallBreach(rootGrp, 0, -distToWall, addLocalDecor);
      } else if (room.id === 'viridian_forest') {
        buildForestGateArchway(rootGrp, 0, 0, 'north', addLocalDecor);
      } else if (resolvedFacing === 'south' && distToWall <= 1.25) {
        // Low-profile cutaway south doorway frame: stepped threshold & flanking jamb bollards
        // so exit doorways read clearly without blocking the camera view into the room.
        const jambMat = getStdMat(0x78350f, 0.78, 0.04);
        const capMat = getStdMat(0xfef3c7, 0.68, 0.08);
        const plinthMat = getStdMat(0x475569, 0.78, 0.08);
        addLocalDecor(getBoxGeo(2.04, 0.055, 0.22), plinthMat, 0, 0.018, threshZ - 0.02, { castShadow: false });
        for (const side of [-1, 1]) {
          const jx = side * 0.92;
          addLocalDecor(getBoxGeo(0.24, 0.14, 0.26), plinthMat, jx, 0.07, threshZ - 0.01);
          addLocalDecor(getBoxGeo(0.18, 0.66, 0.2), jambMat, jx, 0.47, threshZ - 0.01);
          addLocalDecor(getBoxGeo(0.24, 0.08, 0.24), capMat, jx, 0.84, threshZ - 0.01);
        }
      } else if (
        (resolvedFacing === 'north' || resolvedFacing === 'west' || resolvedFacing === 'east') &&
        distToWall <= 1.25
      ) {
        addLocalDecor(getBoxGeo(1.42, 2.08, 0.06), getStdMat(0x0f172a, 0.94, 0.02), 0, 1.04, -distToWall + 0.04, {
          castShadow: false,
        });
        for (const side of [-1, 1]) {
          addLocalDecor(getBoxGeo(0.16, 2.18, 0.14), getStdMat(0x78350f, 0.78, 0.04), side * 0.78, 1.09, -distToWall + 0.07);
        }
        addLocalDecor(getBoxGeo(1.72, 0.18, 0.16), getStdMat(0x78350f, 0.78, 0.04), 0, 2.15, -distToWall + 0.08);
      }
    } else if (stairsUp) {
      // Ascending multi-tread staircase inside local rotated group: 6 steps * 0.15m = 0.90m + flush landing pad
      const isStoneTheme = room.theme === 'cave' || room.theme === 'underground' || room.id === 'indigo_lobby';
      const riserMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.84, 0.04);
      const treadMat = getStdMat(isStoneTheme ? 0x94a3b8 : 0xb45309, 0.74, 0.05);
      const railMat = getStdMat(isStoneTheme ? 0x334155 : 0x5c2d0c, 0.74, 0.06);
      const steps = 6;
      const stepD = 0.15;
      const zStart = -0.02;

      // Flush upper landing pad extending cleanly to wall portal (-distToWall + 0.02)
      const landStart = -0.845;
      const landEnd = !checkVisible && distToWall <= 1.45 && resolvedFacing !== 'south' ? -distToWall + 0.02 : -1.05;
      const landDepth = Math.max(0.2, landStart - landEnd);
      const landZ = (landStart + landEnd) * 0.5;
      addLocalDecor(
        getBoxGeo(1.24, 0.05, landDepth),
        getStdMat(isStoneTheme ? 0x64748b : 0x92400e, 0.82, 0.04),
        0,
        0.955,
        landZ,
        { castShadow: false }
      );
      addLocalDecor(getBoxGeo(1.14, 0.94, landDepth), riserMat, 0, 0.47, landZ);

      for (let s = 0; s < steps; s++) {
        const tH = 0.16 + s * 0.16;
        const stepZ = zStart - s * stepD;
        addLocalDecor(getBoxGeo(1.12, tH, stepD), riserMat, 0, tH * 0.5, stepZ);
        addLocalDecor(getBoxGeo(1.16, 0.045, stepD + 0.025), treadMat, 0, tH + 0.02, stepZ + 0.008);
      }

      const slopeAngle = 0.78;
      const midZ = zStart - ((steps - 1) * stepD) * 0.5;
      const midY = 0.56;
      const spanLen = steps * stepD + 0.14;

      for (const side of [-1, 1]) {
        const rx = side * 0.6;
        addLocalDecor(getBoxGeo(0.08, 0.15, spanLen + 0.1), riserMat, rx, midY - 0.08, midZ, {
          rotX: slopeAngle,
        });
        addLocalDecor(getBoxGeo(0.075, 0.065, spanLen + 0.14), railMat, rx, midY + 0.62, midZ, {
          rotX: slopeAngle,
        });

        const lowY = 0.16;
        const highY = 0.96;
        for (const [nz, ny] of [
          [zStart + 0.08, lowY],
          [zStart - (steps - 1) * stepD - 0.08, highY],
        ]) {
          const postH = 0.68;
          addLocalDecor(getBoxGeo(0.11, postH, 0.11), railMat, rx, ny + postH * 0.5, nz);
          addLocalDecor(getSphereGeo(0.07), treadMat, rx, ny + postH + 0.045, nz);
        }

        for (let b = 1; b <= 4; b++) {
          const frac = b / 5;
          const bz = zStart - frac * ((steps - 1) * stepD);
          const baseTop = 0.16 + frac * 0.8;
          addLocalDecor(getBoxGeo(0.045, 0.6, 0.045), treadMat, rx, baseTop + 0.3, bz);
        }
      }

      // Frame wall-mounted ascending stairwell exits with a recessed dark portal & archway (skip south cutaway edge)
      if (!checkVisible && distToWall <= 1.45 && resolvedFacing !== 'south') {
        const archZ = -distToWall + 0.05;
        const archMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.84, 0.06);
        const capMat = getStdMat(isStoneTheme ? 0x64748b : 0x92400e, 0.78, 0.06);
        addLocalDecor(getBoxGeo(1.26, 2.08, 0.05), getStdMat(0x0f172a, 0.95, 0.02), 0, 1.04, archZ - 0.015, {
          castShadow: false,
        });
        for (const side of [-1, 1]) {
          addLocalDecor(getBoxGeo(0.18, 2.18, 0.12), archMat, side * 0.72, 1.09, archZ + 0.02);
        }
        addLocalDecor(getBoxGeo(1.66, 0.22, 0.15), capMat, 0, 2.18, archZ + 0.03);
      }
    } else {
      // Recessed descending staircase dropping cleanly below floor level (y = 0 -> -1.12)
      const isStoneTheme = room.theme === 'cave' || room.theme === 'underground' || room.id === 'indigo_lobby';
      const riserMat = getStdMat(isStoneTheme ? 0x334155 : 0x6b3210, 0.86, 0.04);
      const treadMat = getStdMat(isStoneTheme ? 0x94a3b8 : 0xc07a38, 0.72, 0.04);
      const nosingMat = getStdMat(isStoneTheme ? 0xcbd5e1 : 0xe9b872, 0.68, 0.04);
      const railMat = getStdMat(isStoneTheme ? 0x475569 : 0x78350f, 0.74, 0.06);
      const shaftMat = getStdMat(isStoneTheme ? 0x0f172a : 0x261409, 0.92, 0.02);

      const steps = 6;
      const stepD = 0.17;
      const stepRise = 0.16;
      const shaftBottom = -1.16;

      // Sealed lower stairwell shaft enclosure so void never peeks through floor cutout
      addLocalDecor(getBoxGeo(1.24, 0.08, 1.2), shaftMat, 0, shaftBottom, -0.57, { castShadow: false });
      for (const side of [-1, 1]) {
        addLocalDecor(getBoxGeo(0.06, 1.16, 1.2), shaftMat, side * 0.59, -0.58, -0.57, { castShadow: false });
      }
      addLocalDecor(getBoxGeo(1.24, 1.16, 0.06), shaftMat, 0, -0.58, -1.15, { castShadow: false });
      // Upper floor-edge riser face at entrance (y = -0.08..0)
      addLocalDecor(getBoxGeo(1.16, 0.12, 0.03), riserMat, 0, -0.06, -0.005, { castShadow: false });
      // Flush timber threshold nosing right at top entrance
      addLocalDecor(getBoxGeo(1.26, 0.03, 0.08), nosingMat, 0, 0.005, 0.02, { castShadow: false });

      // Descending steps s = 0..5 from topY = -0.16 down to -0.96
      for (let s = 0; s < steps; s++) {
        const topY = -(s + 1) * stepRise;
        const stepZ = -(s + 0.5) * stepD;
        const riserTop = topY - 0.032;
        const riserH = Math.max(0.04, riserTop - shaftBottom);
        addLocalDecor(getBoxGeo(1.14, riserH, stepD), riserMat, 0, shaftBottom + riserH * 0.5, stepZ, {
          castShadow: false,
        });
        addLocalDecor(getBoxGeo(1.14, 0.036, stepD + 0.015), treadMat, 0, topY - 0.018, stepZ + 0.004, {
          castShadow: false,
        });
        addLocalDecor(getBoxGeo(1.14, 0.014, 0.026), nosingMat, 0, topY - 0.002, stepZ + stepD * 0.5 + 0.003, {
          castShadow: false,
        });
      }

      // Finished perimeter floor curbs framing the 3 non-entrance edges of the stairwell opening
      addLocalDecor(getBoxGeo(1.3, 0.07, 0.07), railMat, 0, 0.035, -1.155, { castShadow: false });
      for (const side of [-1, 1]) {
        const rx = side * 0.61;
        addLocalDecor(getBoxGeo(0.07, 0.07, 1.22), railMat, rx, 0.035, -0.58, { castShadow: false });

        // Low waist-high safety balustrade keeping south view of the steps unobstructed
        addLocalDecor(getBoxGeo(0.075, 0.055, 1.18), railMat, rx, 0.5, -0.58);
        for (const pz of [-0.04, -1.14]) {
          addLocalDecor(getBoxGeo(0.095, 0.52, 0.095), railMat, rx, 0.26, pz);
          addLocalDecor(getSphereGeo(0.06), treadMat, rx, 0.555, pz);
        }
        for (let b = 1; b <= 3; b++) {
          const bz = -0.04 - (b / 4) * 1.1;
          addLocalDecor(getBoxGeo(0.042, 0.44, 0.042), treadMat, rx, 0.26, bz);
        }
      }

      // Keep hidden Rocket Hideout stairwell flush with floor until switch is pressed
      if (checkVisible && room._floorCutout && room._floorMat) {
        const c = room._floorCutout;
        const cw = c.x1 - c.x0;
        const cd = c.z1 - c.z0;
        const ccx = (c.x0 + c.x1) * 0.5;
        const ccz = (c.z0 + c.z1) * 0.5;
        const uvSpec = room._floorUvSpec;
        const coverGeo = uvSpec
          ? createWorldUvBoxGeo(cw, 0.08, cd, ccx, ccz, uvSpec.halfW, uvSpec.halfD, uvSpec.repX, uvSpec.repZ)
          : getBoxGeo(cw, 0.08, cd);
        const coverMesh = new THREE.Mesh(coverGeo, room._floorMat);
        coverMesh.name = 'HiddenStairFloorCover';
        coverMesh.position.set(ccx, -0.04, ccz);
        coverMesh.receiveShadow = true;
        coverMesh.visible = !checkVisible();
        room.group.add(coverMesh);
        room._dynamicObjects?.push(coverMesh);
        this._dynamicSyncCallbacks.push(() => {
          coverMesh.visible = !checkVisible();
        });
      }
    }

    room.warps.push({
      x: sx,
      z: sz,
      radius: 0.8,
      ...(checkVisible ? { checkActive: checkVisible } : {}),
      ...warpConfig,
    });
  },

  _addTeleporterPad(room, x, z, teleporterTo, { color = 0xd946ef, radius = 0.58 } = {}) {
    this._addDecor(room, getCylGeo(0.68, 0.72, 0.04, 16), getStdMat(0x1e293b, 0.65, 0.15), x, 0.02, z, {
      castShadow: false,
    });
    const pad = new THREE.Mesh(
      getCylGeo(0.54, 0.54, 0.05, 16),
      getEmissiveMat(color, color, 0.65, { roughness: 0.2, metalness: 0.15 })
    );
    pad.position.set(x, 0.035, z);
    room.group.add(pad);
    this._glowMeshes.push({ roomId: room.id, mesh: pad });
    room.warps.push({ x, z, radius, teleporterTo });
    return pad;
  },

  _addSpinTile(room, x, z, dirX, dirZ, destX, destZ, { color = 0x38bdf8 } = {}) {
    const yaw = Math.atan2(dirX, dirZ);
    const tileGroup = new THREE.Group();
    tileGroup.position.set(x, 0.02, z);
    tileGroup.rotation.y = yaw;
    room.group.add(tileGroup);
    room._dynamicObjects?.push(tileGroup);

    const base = new THREE.Mesh(getBoxGeo(1.05, 0.03, 1.05), getStdMat(0x334155, 0.65, 0.15));
    tileGroup.add(base);

    const arrowMat = getEmissiveMat(color, color, 0.55, { roughness: 0.2, metalness: 0.15 });
    // Chevron pointing along +Z in local tile space (rotated by yaw)
    const shaft = new THREE.Mesh(getBoxGeo(0.18, 0.04, 0.5), arrowMat);
    shaft.position.set(0, 0.015, -0.08);
    tileGroup.add(shaft);
    const head = new THREE.Mesh(getCylGeo(0.02, 0.28, 0.34, 3), arrowMat);
    head.rotation.x = Math.PI * 0.5;
    head.position.set(0, 0.025, 0.22);
    tileGroup.add(head);
    this._glowMeshes.push({ roomId: room.id, mesh: shaft });

    room.spinTiles.push({ x, z, dirX, dirZ, destX, destZ, radius: 0.56, speed: (59.73 / 8) * (room.tileGrid?.tileSize || 1.25) });
  },

  _addStopTile(room, x, z) {
    this._addDecor(room, getBoxGeo(1.05, 0.03, 1.05), getStdMat(0x64748b, 0.72), x, 0.015, z, {
      castShadow: false,
    });
    this._addDecor(room, getCylGeo(0.32, 0.32, 0.04, 12), getStdMat(0xfacc15, 0.6), x, 0.025, z, {
      castShadow: false,
    });
    room.stopTiles.push({ x, z });
  },

  _addCutBush(room, id, x, z) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects?.push(grp);

    const trunk = new THREE.Mesh(getCylGeo(0.16, 0.22, 0.5, 8), getStdMat(0x78350f, 0.85));
    trunk.position.y = 0.25;
    grp.add(trunk);

    const foliageMat = getStdMat(0x166534, 0.74);
    const thornMat = getStdMat(0x4ade80, 0.65);
    const crown = new THREE.Mesh(getSphereGeo(0.56, 10, 8), foliageMat);
    crown.position.y = 0.72;
    crown.castShadow = true;
    grp.add(crown);
    const procBush = [trunk, crown];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const lobe = new THREE.Mesh(getSphereGeo(0.28, 8, 6), thornMat);
      lobe.position.set(Math.cos(a) * 0.34, 0.65, Math.sin(a) * 0.34);
      grp.add(lobe);
      procBush.push(lobe);
    }
    // Real cut_bush.glb replaces the procedural spheres once loaded (visibility still follows the group)
    attachRoomGlb(this, room, grp, HERO_URLS.cutBush, { h: 1.0, hide: procBush, fallbackColor: 0x166534 });

    const isVisible = () =>
      !this.state.cutBushesCleared.has(id) && !this.state.storyFlags.has(`cut_${id}`);
    grp.visible = isVisible();
    this._dynamicSyncCallbacks.push(() => {
      grp.visible = isVisible();
    });

    room.circles.push({ x, z, radius: 0.62, checkVisible: isVisible });
    room.entities.push({
      id,
      kind: 'cut_bush',
      mesh: grp,
      x,
      z,
      interactRadius: 2.0,
      checkVisible: isVisible,
    });
    return grp;
  },

  _addStrengthBoulder(room, id, x, z, pushedX, pushedZ, pushedY = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects?.push(grp);

    const isIceCave = room.id === 'seafoam_islands';
    buildFacetedStrengthBoulder(
      grp,
      isIceCave ? 0x94a3b8 : 0x78716c,
      isIceCave ? 0x64748b : 0x57534e
    );

    // Subtle floor recess marker at pushed destination
    this._addDecor(room, getCylGeo(0.58, 0.58, 0.03, 12), getStdMat(0x1e293b, 0.9), pushedX, 0.015, pushedZ, {
      castShadow: false,
    });

    const isPushed = () =>
      this.state.pushedBoulders.has(id) || this.state.storyFlags.has(`pushed_${id}`);

    const obstacleRef = {
      x,
      z,
      radius: 0.68,
      checkVisible: () => !isPushed() || pushedY >= -0.1,
    };
    room.circles.push(obstacleRef);

    const ent = {
      id,
      kind: 'strength_boulder',
      mesh: grp,
      obstacleRef,
      origX: x,
      origZ: z,
      origY: 0,
      pushedX,
      pushedZ,
      pushedY,
      x,
      z,
      interactRadius: 2.1,
      checkVisible: () => !isPushed(),
    };
    room.entities.push(ent);

    this._dynamicSyncCallbacks.push(() => {
      const p = isPushed();
      const tx = p ? pushedX : x;
      const tz = p ? pushedZ : z;
      const ty = p ? pushedY : 0;
      grp.position.set(tx, ty, tz);
      ent.x = tx;
      ent.z = tz;
      obstacleRef.x = tx;
      obstacleRef.z = tz;
    });
    return ent;
  },

  _addLaserBarrier(room, x, z, w, d, color, checkOpenFn) {
    const beam = new THREE.Mesh(
      getBoxGeo(w, 1.55, d),
      getEmissiveMat(color, color, 0.72, {
        roughness: 0.2,
        metalness: 0.15,
        transparent: true,
        opacity: 0.72,
      })
    );
    beam.position.set(x, 0.8, z);
    room.group.add(beam);
    room._dynamicObjects?.push(beam);
    this._glowMeshes.push({ roomId: room.id, mesh: beam });

    const checkActive = () => !checkOpenFn();
    beam.visible = checkActive();
    this._dynamicSyncCallbacks.push(() => {
      beam.visible = checkActive();
    });

    room.boxes.push({
      x,
      z,
      hw: w * 0.5,
      hd: d * 0.5,
      checkActive,
    });
    return beam;
  },

  _populateRoomStatics(room) {
    const statics = (Array.isArray(STATIC_ENCOUNTERS) ? STATIC_ENCOUNTERS : []).filter(
      (s) => s && s.interiorId === room.id
    );
    for (const s of statics) {
      const pos = s.interiorPos || { x: 0, z: -6 };
      const spec = SPECIES[s.speciesId];
      const isMewtwo = Boolean(s.isMewtwo);
      const fallbackColor = isMewtwo
        ? 0xc084fc
        : s.speciesId === 'zapdosjoe'
        ? 0xfacc15
        : s.speciesId === 'moltresjoe'
        ? 0xf97316
        : 0x38bdf8;
      const baseY = isMewtwo ? 0.65 : 0.35;
      const isActive = () => !this.state.defeatedStatics.has(s.id);

      const ringGeo = new THREE.RingGeometry(1.05, 1.35, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        getEmissiveMat(
          isMewtwo ? 0xfacc15 : fallbackColor,
          isMewtwo ? 0xfacc15 : fallbackColor,
          0.85,
          {
            roughness: 0.45,
            metalness: 0.08,
            flatShading: true,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          }
        )
      );
      ring.position.set(pos.x, 0.05, pos.z);
      ring.visible = isActive();
      room.group.add(ring);

      room.circles.push({
        x: pos.x,
        z: pos.z,
        radius: 0.85,
        checkVisible: isActive,
      });

      const ent = {
        id: s.id,
        kind: isMewtwo ? 'legendary' : 'static_encounter',
        staticId: s.id,
        speciesId: s.speciesId,
        level: s.level || 50,
        zone: s.zone || room.labelTemplate,
        isMewtwo,
        name: s.name || spec?.name || s.speciesId,
        inst: null,
        ring,
        x: pos.x,
        z: pos.z,
        interactRadius: 2.6,
        defeated: !isActive(),
        checkVisible: isActive,
        label: `Challenge ${s.name || spec?.name || s.speciesId} (Lv.${s.level || 50})`,
      };
      room.entities.push(ent);

      this._dynamicSyncCallbacks.push(() => {
        const active = isActive();
        if (ent.inst?.root) ent.inst.root.visible = active;
        ring.visible = active;
      });

      const p = instantiateModel(
        spec?.modelUrl || `/models/creatures/${s.speciesId}.glb`,
        {
          targetHeight: spec?.targetHeight || (isMewtwo ? 1.75 : 1.45),
          fallbackColor,
        }
      ).then((inst) => {
        ent.inst = inst;
        inst.root.position.set(ent.x, baseY, ent.z);
        inst.play('Idle');
        inst.root.visible = isActive();
        room.group.add(inst.root);
      });
      room._pendingModels?.push(p);
    }
  },

  _addInteriorItemOrb(
    room,
    { id, x, z, storyFlag, itemId, qty = 1, name, dialogue, color = 0xfacc15 }
  ) {
    const resolvedName = name || ITEMS[itemId]?.name || itemId;
    const itemColorHex = ITEMS[itemId]?.color
      ? Number.parseInt(String(ITEMS[itemId].color).replace('#', ''), 16)
      : null;
    const orbColor = Number.isFinite(itemColorHex) ? itemColorHex : color;
    const isTaken = () => this.state.storyFlags.has(storyFlag);

    const orbGroup = new THREE.Group();
    orbGroup.position.set(x, 0, z);
    orbGroup.visible = !isTaken();
    room.group.add(orbGroup);
    room._dynamicObjects?.push(orbGroup);

    const ring = new THREE.Mesh(
      getCylGeo(0.36, 0.38, 0.04, 16),
      getEmissiveMat(0xffffff, orbColor, 0.45, { roughness: 0.3, metalness: 0.2 })
    );
    ring.position.y = 0.02;
    orbGroup.add(ring);

    const sphere = new THREE.Mesh(
      getSphereGeo(0.24, 12, 10),
      getEmissiveMat(orbColor, orbColor, 0.7, { roughness: 0.18, metalness: 0.25 })
    );
    sphere.position.y = 0.34;
    sphere.castShadow = true;
    orbGroup.add(sphere);
    this._glowMeshes.push({ roomId: room.id, mesh: sphere });
    // Real item_orb.glb on the item-tinted ring (glowing sphere stays as the load-failure fallback)
    orbGroup.userData.itemOrbGlb = true;
    attachRoomGlb(this, room, orbGroup, HERO_URLS.itemOrb, {
      h: 0.46,
      y: 0.08,
      hide: [sphere],
      fallbackColor: orbColor,
    });

    this._dynamicSyncCallbacks.push(() => {
      orbGroup.visible = !isTaken();
    });

    const orbData = {
      id,
      name: resolvedName,
      storyFlag,
      giftItemId: itemId,
      giftQty: qty,
      dialogue: dialogue || [
        `{PLAYER} found ${qty > 1 ? `${qty}× ` : ''}${resolvedName}! Put it in the Bag!`,
      ],
    };
    const ent = {
      id,
      kind: 'story_npc',
      mesh: orbGroup,
      npc: orbData,
      storyNpc: orbData,
      x,
      z,
      interactRadius: 2.0,
      label: `Pick up ${resolvedName}${qty > 1 ? ` ×${qty}` : ''}`,
      checkVisible: () => !isTaken(),
    };
    room.entities.push(ent);
    return ent;
  },
};
