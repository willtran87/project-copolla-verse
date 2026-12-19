/**
 * InteriorManager methods — Furniture and foliage props: forest trees/hedges/grass, computers, bookshelves, TVs, slot machines,
 * gym statues, beds, potted plants, and dining sets.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  buildFacetedForestTree,
  buildFacetedTallGrassPatch,
  createJoeTvScreenTexture,
  createJoeOsScreenTexture,
  buildJoeGuardianBust,
} from '../interiorStyles.js';
import { getBoxGeo, getCylGeo, getSphereGeo } from './shared.js';

export const furnitureMethods = {
  _addForestTree(room, x, z, { scale = 1, collide = true, radius = 0.62 } = {}) {
    buildFacetedForestTree(
      room,
      x,
      z,
      { scale, collide, radius },
      (r, geo, mat, dx, dy, dz, opts) => this._addDecor(r, geo, mat, dx, dy, dz, opts)
    );
  },

  _addForestHedge(room, x, z, w, d) {
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    this._addBoxProp(room, x, z, w, 0.36, d, 0x14532d, { collide: false, roughness: 0.88, flatShading: true });
    this._addBoxProp(room, x, z, Math.max(0.4, w - 0.16), 0.72, Math.max(0.4, d - 0.16), 0x166534, {
      collide: false,
      yOffset: 0.36,
      roughness: 0.84,
      flatShading: true,
    });
    const treeCount = Math.max(2, Math.floor(w / 1.65));
    const span = Math.max(0.4, w - 1.2);
    for (let i = 0; i < treeCount; i++) {
      const frac = treeCount === 1 ? 0.5 : i / (treeCount - 1);
      const tx = x - span * 0.5 + frac * span;
      this._addForestTree(room, tx, z, { scale: 0.92 + (i % 2) * 0.12, collide: false });
    }
  },

  _addTallGrassPatch(room, x, z, w, d) {
    buildFacetedTallGrassPatch(room, x, z, w, d, (r, geo, mat, dx, dy, dz, opts) =>
      this._addDecor(r, geo, mat, dx, dy, dz, opts)
    );
  },

  _addComputerProp(room, x, z, screenColor = 0x38bdf8) {
    // Preserve exact workstation collision footprint
    room.boxes.push({ x, z, hw: 1.35 * 0.5, hd: 0.85 * 0.5 });

    const woodDark = getStdMat(0x78350f, 0.75);
    const woodTop = getStdMat(0x92400e, 0.68);
    const metalMat = getStdMat(0x334155, 0.45, 0.55);

    // Tabletop with beveled rim
    this._addDecor(room, getBoxGeo(1.35, 0.06, 0.85), woodTop, x, 0.69, z);
    this._addDecor(room, getBoxGeo(1.39, 0.035, 0.89), woodDark, x, 0.655, z);
    // 4 legs + side & back modesty panels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.075, 0.65, 0.075), woodDark, x + sx * 0.58, 0.325, z + sz * 0.34);
      }
      this._addDecor(room, getBoxGeo(0.04, 0.46, 0.64), woodDark, x + sx * 0.58, 0.42, z);
    }
    this._addDecor(room, getBoxGeo(1.16, 0.42, 0.04), woodDark, x, 0.44, z - 0.34);

    // Keyboard + mouse pad + mouse on desk
    this._addDecor(room, getBoxGeo(0.48, 0.025, 0.18), getStdMat(0xcbd5e1, 0.7), x - 0.14, 0.732, z + 0.22);
    this._addDecor(room, getBoxGeo(0.42, 0.014, 0.12), getStdMat(0x94a3b8, 0.72), x - 0.14, 0.75, z + 0.22, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.22, 0.01, 0.22), getStdMat(0x1e293b, 0.85), x + 0.22, 0.725, z + 0.22, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.065, 0.028, 0.1), getStdMat(0xe2e8f0, 0.6), x + 0.22, 0.742, z + 0.21);

    // Desktop PC tower beside monitor on right side of desk
    const pcX = x + 0.48;
    const pcZ = z - 0.08;
    this._addDecor(room, getBoxGeo(0.22, 0.44, 0.42), getStdMat(0xdbeafe, 0.62), pcX, 0.94, pcZ);
    this._addDecor(room, getBoxGeo(0.18, 0.05, 0.02), metalMat, pcX, 1.07, pcZ + 0.21);
    this._addDecor(room, getBoxGeo(0.18, 0.08, 0.02), getStdMat(0x94a3b8, 0.7), pcX, 0.83, pcZ + 0.21);
    const towerLed = this._addBoxProp(room, pcX + 0.05, pcZ + 0.215, 0.025, 0.025, 0.015, 0x22c55e, {
      collide: false,
      emissive: 0x16a34a,
      yOffset: 0.96,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: towerLed });

    // Contoured CRT monitor housing with angled neck/stand
    const monX = x - 0.14;
    this._addDecor(room, getBoxGeo(0.38, 0.04, 0.3), getStdMat(0xcbd5e1, 0.65), monX, 0.74, z - 0.12);
    this._addDecor(room, getBoxGeo(0.16, 0.08, 0.16), getStdMat(0x94a3b8, 0.65), monX, 0.79, z - 0.12, { rotX: -0.18 });
    this._addDecor(room, getBoxGeo(0.68, 0.5, 0.18), getStdMat(0xe2e8f0, 0.58), monX, 1.05, z - 0.06);
    this._addDecor(room, getBoxGeo(0.5, 0.38, 0.26), getStdMat(0xcbd5e1, 0.62), monX, 1.05, z - 0.24);
    this._addDecor(room, getBoxGeo(0.58, 0.4, 0.03), getStdMat(0x1e293b, 0.55), monX, 1.05, z + 0.025);

    // Glowing bezel-framed "JOE-OS v1.0" terminal screen
    const osTex = createJoeOsScreenTexture(
      typeof screenColor === 'number'
        ? '#' + (screenColor >>> 0).toString(16).padStart(6, '0')
        : '#22d3ee'
    );
    const scr = new THREE.Mesh(
      getBoxGeo(0.51, 0.33, 0.025),
      getStdMat(0xffffff, {
        map: osTex,
        emissive: screenColor,
        emissiveMap: osTex,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        flatShading: false,
      })
    );
    scr.position.set(monX, 0.885 + 0.33 * 0.5, z + 0.04);
    room.group.add(scr);
    this._glowMeshes.push({ roomId: room.id, mesh: scr });

    // Tiny green power LED on monitor bezel
    const monLed = this._addBoxProp(room, monX + 0.22, z + 0.04, 0.028, 0.028, 0.015, 0x22c55e, {
      collide: false,
      emissive: 0x16a34a,
      yOffset: 0.815,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: monLed });
  },

  _addBookshelf(room, x, z, width = 1.6) {
    // Preserve exact bookcase collision footprint
    room.boxes.push({ x, z, hw: width * 0.5, hd: 0.65 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.74);
    const woodDark = getStdMat(0x5c2d0c, 0.78);
    const woodTrim = getStdMat(0x92400e, 0.68);

    // Plinth base & top crown molding
    this._addDecor(room, getBoxGeo(width + 0.06, 0.14, 0.68), woodDark, x, 0.07, z);
    this._addDecor(room, getBoxGeo(width + 0.1, 0.12, 0.72), woodTrim, x, 1.81, z);
    this._addDecor(room, getBoxGeo(width + 0.14, 0.06, 0.76), woodDark, x, 1.9, z);

    // Recessed back panel & left/right side stiles
    this._addDecor(room, getBoxGeo(width - 0.1, 1.64, 0.06), woodDark, x, 0.96, z - 0.26);
    for (const side of [-1, 1]) {
      const sx = x + side * (width * 0.5 - 0.05);
      this._addDecor(room, getBoxGeo(0.1, 1.64, 0.6), woodMain, sx, 0.96, z);
      this._addDecor(room, getBoxGeo(0.06, 1.64, 0.05), woodTrim, sx, 0.96, z + 0.3);
    }

    // 3 shelves + bottom deck & top deck
    const shelfYs = [0.17, 0.67, 1.17, 1.69];
    for (const sy of shelfYs) {
      this._addDecor(room, getBoxGeo(width - 0.16, 0.055, 0.56), woodMain, x, sy, z + 0.01);
    }

    // Varied heights/widths/colors of upright & tilted books across 3 shelves
    const bookColors = [
      0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xf97316,
      0xa855f7, 0x14b8a6, 0xec4899, 0x0ea5e9, 0xe2e8f0,
    ];
    const shelfSpecs = [
      { yBase: 0.2, tiltIdx: 3, maxFill: 0.78 },
      { yBase: 0.7, tiltIdx: 1, maxFill: 0.72 },
      { yBase: 1.2, tiltIdx: 2, maxFill: 0.58 },
    ];
    const innerW = width - 0.28;
    for (let s = 0; s < shelfSpecs.length; s++) {
      const spec = shelfSpecs[s];
      const count = Math.max(4, Math.floor(innerW / 0.16));
      let curX = x - innerW * 0.5 + 0.06;
      for (let i = 0; i < count; i++) {
        if (curX > x - innerW * 0.5 + innerW * spec.maxFill) break;
        const bw = 0.075 + ((i * 7 + s * 3) % 4) * 0.018;
        const bh = 0.27 + ((i * 5 + s * 11) % 5) * 0.032;
        const bd = 0.24 + ((i + s) % 3) * 0.03;
        const col = bookColors[(i * 3 + s * 5) % bookColors.length];
        const tilted = i === spec.tiltIdx;
        const rotZ = tilted ? -0.22 : 0;
        const bx = curX + bw * 0.5 + (tilted ? 0.04 : 0);
        this._addDecor(
          room,
          getBoxGeo(bw, bh, bd),
          getStdMat(col, 0.68),
          bx,
          spec.yBase + bh * 0.5,
          z + 0.11,
          { rotZ }
        );
        curX += bw + (tilted ? 0.07 : 0.015);
      }
      // Small brass bookend holding the shelf row
      this._addDecor(
        room,
        getBoxGeo(0.04, 0.18, 0.18),
        getStdMat(0xeab308, 0.38, 0.65),
        curX + 0.03,
        spec.yBase + 0.09,
        z + 0.12
      );
    }

    // Small decorative potted plant accent on top-right shelf & top cornice
    const plantX = x + innerW * 0.32;
    this._addDecor(room, getCylGeo(0.09, 0.07, 0.12, 8), getStdMat(0xc2410c, 0.78), plantX, 1.26, z + 0.1);
    this._addDecor(room, getSphereGeo(0.11, 8, 6), getStdMat(0x16a34a, 0.72), plantX, 1.37, z + 0.1);
  },

  _addTvProp(room, x, z) {
    // Preserve exact TV stand collision footprint
    room.boxes.push({ x, z, hw: 1.3 * 0.5, hd: 0.7 * 0.5 });

    const cabMat = getStdMat(0x475569, 0.72);
    const cabDark = getStdMat(0x334155, 0.75);
    // Media cabinet with open lower shelf
    this._addDecor(room, getBoxGeo(1.3, 0.06, 0.7), cabDark, x, 0.03, z);
    this._addDecor(room, getBoxGeo(1.3, 0.06, 0.7), cabMat, x, 0.49, z);
    this._addDecor(room, getBoxGeo(1.16, 0.04, 0.62), cabMat, x, 0.26, z);
    this._addDecor(room, getBoxGeo(1.22, 0.44, 0.06), cabDark, x, 0.26, z - 0.31);
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.08, 0.44, 0.68), cabMat, x + side * 0.61, 0.26, z);
    }
    // Small game cartridges stacked in open lower shelf
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.18), getStdMat(0xef4444, 0.65), x - 0.28, 0.305, z + 0.12);
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.18), getStdMat(0x3b82f6, 0.65), x - 0.04, 0.305, z + 0.14);

    // Contoured retro CRT television housing
    const tvBody = getStdMat(0x1e293b, 0.62);
    const tvRear = getStdMat(0x0f172a, 0.7);
    this._addDecor(room, getBoxGeo(0.98, 0.66, 0.26), tvBody, x, 0.85, z - 0.01);
    this._addDecor(room, getBoxGeo(0.72, 0.5, 0.24), tvRear, x, 0.85, z - 0.23);
    // Dark recessed screen bezel
    this._addDecor(room, getBoxGeo(0.72, 0.5, 0.03), tvRear, x - 0.08, 0.85, z + 0.12);

    // Glowing "JOE NEWS LIVE" CRT screen with portrait & ticker
    const tvTex = createJoeTvScreenTexture('news');
    const scr = new THREE.Mesh(
      getBoxGeo(0.64, 0.42, 0.03),
      getStdMat(0xffffff, {
        map: tvTex,
        emissive: 0xffffff,
        emissiveMap: tvTex,
        emissiveIntensity: 0.62,
        roughness: 0.28,
        flatShading: false,
      })
    );
    scr.position.set(x - 0.08, 0.64 + 0.42 * 0.5, z + 0.14);
    room.group.add(scr);
    this._glowMeshes.push({ roomId: room.id, mesh: scr });

    // Side speaker grille slats + rotary channel knobs
    const slatMat = getStdMat(0x475569, 0.7);
    for (let s = 0; s < 4; s++) {
      this._addDecor(room, getBoxGeo(0.14, 0.02, 0.02), slatMat, x + 0.37, 0.64 + s * 0.055, z + 0.125, {
        castShadow: false,
      });
    }
    const knobMat = getStdMat(0xcbd5e1, 0.35, 0.6);
    for (const ky of [0.95, 1.06]) {
      this._addDecor(room, getCylGeo(0.038, 0.038, 0.04, 10), knobMat, x + 0.37, ky, z + 0.13, {
        rotX: Math.PI * 0.5,
      });
    }

    // Twin angled rabbit-ear antennas on top
    const antMat = getStdMat(0x94a3b8, 0.3, 0.75);
    this._addDecor(room, getBoxGeo(0.18, 0.04, 0.14), tvRear, x, 1.2, z - 0.04);
    for (const side of [-1, 1]) {
      this._addDecor(room, getCylGeo(0.012, 0.012, 0.42, 6), antMat, x + side * 0.14, 1.38, z - 0.04, {
        rotZ: -side * 0.46,
      });
      this._addDecor(room, getSphereGeo(0.026, 8, 6), antMat, x + side * 0.23, 1.56, z - 0.04);
    }

    // Detailed retro SNES game console in front
    const cx = x + 0.15;
    const cz = z + 0.55;
    this._addDecor(room, getBoxGeo(0.48, 0.065, 0.36), getStdMat(0xd1d5db, 0.62), cx, 0.032, cz);
    this._addDecor(room, getBoxGeo(0.42, 0.045, 0.3), getStdMat(0x9ca3af, 0.65), cx, 0.085, cz);
    // Cartridge slot + inserted cartridge
    this._addDecor(room, getBoxGeo(0.24, 0.025, 0.065), getStdMat(0x374151, 0.7), cx, 0.112, cz - 0.04);
    this._addDecor(room, getBoxGeo(0.2, 0.05, 0.04), getStdMat(0x6366f1, 0.55), cx, 0.132, cz - 0.04);
    // Power & reset switches + two front controller ports
    this._addDecor(room, getBoxGeo(0.06, 0.02, 0.045), getStdMat(0x7c3aed, 0.5), cx - 0.1, 0.115, cz + 0.08);
    this._addDecor(room, getBoxGeo(0.06, 0.02, 0.045), getStdMat(0x8b5cf6, 0.5), cx + 0.1, 0.115, cz + 0.08);
    for (const px of [-0.1, 0.1]) {
      this._addDecor(room, getBoxGeo(0.09, 0.03, 0.02), getStdMat(0x1e293b, 0.7), cx + px, 0.035, cz + 0.185, {
        castShadow: false,
      });
    }
  },

  _addSlotMachineProp(room, x, z, bodyColor) {
    // Preserve exact slot machine collision footprint
    room.boxes.push({ x, z, hw: 0.95 * 0.5, hd: 0.85 * 0.5 });

    const bodyMat = getStdMat(bodyColor, 0.55);
    const darkTrim = getStdMat(0x1e293b, 0.65);
    const metalMat = getStdMat(0x94a3b8, 0.32, 0.72);

    // Stepped base + collar
    this._addDecor(room, getBoxGeo(0.95, 0.54, 0.85), bodyMat, x, 0.27, z);
    this._addDecor(room, getBoxGeo(0.98, 0.07, 0.88), darkTrim, x, 0.56, z);
    // Upper cabinet & angled upper bezel
    this._addDecor(room, getBoxGeo(0.88, 0.84, 0.72), bodyMat, x, 1.0, z - 0.04);
    this._addDecor(room, getBoxGeo(0.84, 0.48, 0.14), darkTrim, x, 1.12, z + 0.29, { rotX: -0.14 });

    // Glowing 3-reel display window with vertical dividers
    const screen = this._addBoxProp(room, x, z + 0.35, 0.7, 0.36, 0.04, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.94,
    });
    screen.rotation.x = -0.14;
    this._glowMeshes.push({ roomId: room.id, mesh: screen });

    for (const dx of [-0.12, 0.12]) {
      this._addDecor(room, getBoxGeo(0.03, 0.38, 0.055), darkTrim, x + dx, 1.12, z + 0.365, {
        rotX: -0.14,
        castShadow: false,
      });
    }
    // Reel symbols
    const symColors = [0xef4444, 0x3b82f6, 0x22c55e];
    for (let r = 0; r < 3; r++) {
      this._addDecor(
        room,
        getBoxGeo(0.12, 0.09, 0.025),
        getStdMat(symColors[r], 0.45),
        x + (r - 1) * 0.22,
        1.12,
        z + 0.375,
        { rotX: -0.14, castShadow: false }
      );
    }

    // Metallic coin payout tray
    this._addDecor(room, getBoxGeo(0.58, 0.13, 0.2), metalMat, x, 0.62, z + 0.42);
    this._addDecor(room, getBoxGeo(0.46, 0.06, 0.12), darkTrim, x, 0.67, z + 0.44);

    // Pull-lever arm on right side with red spherical handle
    this._addDecor(room, getCylGeo(0.06, 0.06, 0.1, 10), metalMat, x + 0.48, 0.98, z + 0.02, {
      rotZ: Math.PI * 0.5,
    });
    this._addDecor(room, getCylGeo(0.024, 0.024, 0.46, 8), metalMat, x + 0.55, 1.2, z + 0.07, {
      rotX: 0.24,
    });
    this._addDecor(room, getSphereGeo(0.085, 10, 8), getStdMat(0xef4444, 0.35), x + 0.55, 1.42, z + 0.13);

    // Illuminated top marquee & glowing jackpot dome beacon
    this._addDecor(room, getBoxGeo(0.84, 0.22, 0.54), darkTrim, x, 1.53, z - 0.02);
    const marquee = this._addBoxProp(room, x, z + 0.25, 0.72, 0.15, 0.03, 0xfde047, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 1.455,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: marquee });

    this._addDecor(room, getCylGeo(0.14, 0.16, 0.08, 12), metalMat, x, 1.68, z - 0.02);
    const dome = new THREE.Mesh(
      getSphereGeo(0.13, 12, 8),
      getEmissiveMat(0xfacc15, 0xeab308, 0.65, { roughness: 0.2, metalness: 0.15 })
    );
    dome.position.set(x, 1.76, z - 0.02);
    room.group.add(dome);
    this._glowMeshes.push({ roomId: room.id, mesh: dome });
  },

  _addGymStatue(room, x, z, gymId, pillarColor, { badgeId = null, leaderName, gymTitle, lines } = {}) {
    // Preserve exact statue collision footprint
    room.boxes.push({ x, z, hw: 0.85 * 0.5, hd: 0.85 * 0.5 });

    const stoneDark = getStdMat(0x475569, 0.82);
    const stoneMid = getStdMat(0x64748b, 0.78);
    const stoneLight = getStdMat(0xcbd5e1, 0.68);
    const pillarMat = getStdMat(pillarColor, 0.65);

    // Stepped octagonal stone plinth
    this._addDecor(room, getCylGeo(0.5, 0.55, 0.18, 8), stoneDark, x, 0.09, z);
    this._addDecor(room, getCylGeo(0.42, 0.46, 0.18, 8), stoneMid, x, 0.27, z);
    this._addDecor(room, getCylGeo(0.44, 0.44, 0.07, 8), stoneLight, x, 0.395, z);

    // Fluted column pedestal with trim collar
    this._addDecor(room, getCylGeo(0.28, 0.3, 0.94, 8), pillarMat, x, 0.9, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      this._addDecor(
        room,
        getBoxGeo(0.055, 0.9, 0.055),
        stoneLight,
        x + Math.cos(a) * 0.26,
        0.9,
        z + Math.sin(a) * 0.26
      );
    }
    this._addDecor(room, getCylGeo(0.36, 0.31, 0.11, 8), stoneLight, x, 1.425, z);

    // Sculpted low-poly Gym Leader Joe guardian bust perched on top
    const gymBustPortraitMap = {
      pewter: 'brock_joe',
      cerulean: 'misty_joe',
      vermilion: 'lt_surge_joe',
      celadon: 'erika_joe',
      fuchsia: 'koga_joe',
      saffron: 'sabrina_joe',
      cinnabar: 'blaine_joe',
      viridian: 'giovanni_joe',
    };
    const bustKey = gymBustPortraitMap[String(gymId || '').replace(/_gym$/i, '').toLowerCase()] || 'prof_joe';
    buildJoeGuardianBust(room.group, x, 1.48, z, pillarMat, {
      stoneMat: stoneLight,
      scale: 0.96,
      portraitKey: bustKey,
    });

    // Framed glowing golden Gym plaque on front
    this._addDecor(room, getBoxGeo(0.42, 0.34, 0.06), getStdMat(0x78350f, 0.55), x, 0.92, z + 0.31);
    const crest = this._addBoxProp(room, x, z + 0.335, 0.32, 0.24, 0.03, 0xfacc15, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.8,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: crest });

    room.entities.push({
      id: `statue_${gymId}`,
      kind: 'gym_statue',
      gymId,
      badgeId,
      leaderName,
      gymTitle,
      lines,
      x,
      z,
      interactRadius: 2.0,
      label: leaderName ? `Read Gym Statue (${leaderName})` : 'Read Gym Statue',
    });
  },

  _addBedProp(room, x, z, blanketColor = 0xef4444) {
    // Preserve exact 1.5 x 2.2 bed collision box
    room.boxes.push({ x, z, hw: 1.5 * 0.5, hd: 2.2 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.74);
    const woodTrim = getStdMat(0x92400e, 0.68);
    // Bed frame base
    this._addDecor(room, getBoxGeo(1.48, 0.28, 2.16), woodMain, x, 0.24, z);
    // Tall slatted headboard (north) & lower footboard (south) with corner posts
    this._addDecor(room, getBoxGeo(1.5, 0.86, 0.12), woodMain, x, 0.48, z - 1.02);
    this._addDecor(room, getBoxGeo(1.54, 0.07, 0.16), woodTrim, x, 0.93, z - 1.02);
    this._addDecor(room, getBoxGeo(1.5, 0.52, 0.1), woodMain, x, 0.29, z + 1.03);
    this._addDecor(room, getBoxGeo(1.54, 0.06, 0.14), woodTrim, x, 0.57, z + 1.03);
    for (const sx of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.11, 1.02, 0.12), woodTrim, x + sx * 0.7, 0.51, z - 1.02);
      this._addDecor(room, getBoxGeo(0.11, 0.64, 0.11), woodTrim, x + sx * 0.7, 0.32, z + 1.03);
    }

    // Mattress, comforter, folded white top sheet & twin pillows
    this._addDecor(room, getBoxGeo(1.34, 0.18, 1.94), getStdMat(0xf8fafc, 0.88), x, 0.46, z);
    this._addDecor(room, getBoxGeo(1.38, 0.12, 1.32), getStdMat(blanketColor, 0.84), x, 0.55, z + 0.3);
    this._addDecor(room, getBoxGeo(1.4, 0.08, 0.22), getStdMat(0xf1f5f9, 0.86), x, 0.59, z - 0.28);
    for (const px of [-0.32, 0.32]) {
      this._addDecor(room, getBoxGeo(0.52, 0.14, 0.38), getStdMat(0xffffff, 0.86), x + px, 0.61, z - 0.7, {
        rotX: 0.14,
      });
    }
  },

  _addPottedPlant(room, x, z, boxSize = 0.72) {
    // Preserve exact pot collision box
    room.boxes.push({ x, z, hw: boxSize * 0.5, hd: boxSize * 0.5 });

    const potMat = getStdMat(0xb45309, 0.76);
    const rimMat = getStdMat(0xc2410c, 0.72);
    this._addDecor(room, getCylGeo(0.36, 0.26, 0.44, 10), potMat, x, 0.22, z);
    this._addDecor(room, getCylGeo(0.4, 0.38, 0.09, 10), rimMat, x, 0.46, z);
    this._addDecor(room, getCylGeo(0.33, 0.33, 0.04, 10), getStdMat(0x3f2e21, 0.92), x, 0.48, z);

    // Layered foliage cluster
    const leafDark = getStdMat(0x15803d, 0.74);
    const leafBright = getStdMat(0x22c55e, 0.7);
    this._addDecor(room, getCylGeo(0.05, 0.07, 0.38, 6), getStdMat(0x78350f, 0.85), x, 0.65, z);
    this._addDecor(room, getSphereGeo(0.34, 10, 8), leafDark, x, 0.82, z);
    this._addDecor(room, getSphereGeo(0.24, 8, 6), leafBright, x, 1.06, z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.35;
      this._addDecor(
        room,
        getSphereGeo(0.18, 8, 6),
        i % 2 === 0 ? leafBright : leafDark,
        x + Math.cos(a) * 0.24,
        0.74,
        z + Math.sin(a) * 0.24
      );
    }
  },

  _addDiningSet(room, x, z, { hasRunner = true, tableW = 1.9, chairOffset = 1.25 } = {}) {
    // Preserve exact table & 2 chairs collision boxes
    room.boxes.push({ x, z, hw: tableW * 0.5, hd: 1.25 * 0.5 });

    const woodMain = getStdMat(0x78350f, 0.72);
    const woodTop = getStdMat(0x92400e, 0.66);
    const chairMat = getStdMat(0xb45309, 0.72);
    const cushionMat = getStdMat(0xfef3c7, 0.85);

    // Table top, beveled rim, apron & 4 legs
    this._addDecor(room, getBoxGeo(tableW, 0.07, 1.25), woodTop, x, 0.685, z);
    this._addDecor(room, getBoxGeo(tableW - 0.08, 0.07, 1.17), woodMain, x, 0.625, z);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.09, 0.62, 0.09), woodMain, x + sx * (tableW * 0.5 - 0.15), 0.31, z + sz * 0.48);
      }
    }

    if (hasRunner) {
      // Woven table runner + ceramic teapot & mug
      this._addDecor(room, getBoxGeo(1.5, 0.015, 0.36), getStdMat(0xfef3c7, 0.88), x, 0.725, z, {
        castShadow: false,
      });
      this._addDecor(room, getCylGeo(0.1, 0.12, 0.16, 10), getStdMat(0xf8fafc, 0.45), x - 0.15, 0.81, z);
      this._addDecor(room, getCylGeo(0.055, 0.05, 0.1, 8), getStdMat(0xef4444, 0.5), x + 0.16, 0.78, z + 0.06);
    }

    // Two detailed dining chairs flanking West & East
    for (const side of [-1, 1]) {
      const cx = x + side * chairOffset;
      room.boxes.push({ x: cx, z, hw: 0.5 * 0.5, hd: 0.65 * 0.5 });
      // Seat & cushion
      this._addDecor(room, getBoxGeo(0.5, 0.07, 0.62), chairMat, cx, 0.44, z);
      this._addDecor(room, getBoxGeo(0.42, 0.05, 0.52), cushionMat, cx, 0.49, z);
      // 4 legs
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.24, 0.24]) {
          this._addDecor(room, getBoxGeo(0.06, 0.42, 0.06), woodMain, cx + lx, 0.21, z + lz);
        }
      }
      // Tall slatted backrest on outer edge
      const bx = cx + side * 0.21;
      this._addDecor(room, getBoxGeo(0.07, 0.54, 0.6), chairMat, bx, 0.74, z);
      this._addDecor(room, getBoxGeo(0.09, 0.08, 0.64), woodMain, bx, 1.01, z);
    }
  },
};
