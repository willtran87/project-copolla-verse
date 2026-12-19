/**
 * InteriorManager methods — Builders for the Kanto gyms (configs, stages, banners, themed props) and the Indigo Plateau.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  createCheckeredFloorTexture,
  createObsidianSlateWallTexture,
  buildFacetedRockGeo,
  createFramedJoePortrait,
  createJoeFloorCrestMesh,
  buildJoeGuardianBust,
} from '../interiorStyles.js';
import * as trainersMod from '../../data/trainers.js';
import { NPCS, GYM_GUIDES, TRAINERS, getBoxGeo, getCylGeo, getSphereGeo } from './shared.js';

export const gymBuilderMethods = {
  _getKantoGymConfigs() {
    return [
      {
        id: 'pewter_gym',
        title: 'PEWTER GYM',
        badgeId: 'boulder_badge',
        jrId: 'pewter_jr',
        leaderId: 'gym_pewter',
        fallbackLeader: 'Brock Joe',
        floorA: '#a8a29e',
        floorB: '#78716c',
        wallColor: 0xf5f5f4,
        trimColor: 0x57534e,
        carpetColor: 0x78716c,
        carpetBorder: 0xd6d3d1,
        podiumColor: 0x44403c,
        statueColor: 0x78716c,
        stageAccent: 0xd97706,
        halfW: 5.8,
        halfD: 7.2,
        propStyle: 'pewter',
      },
      {
        id: 'cerulean_gym',
        title: 'CERULEAN GYM',
        badgeId: 'cascade_badge',
        jrId: 'cerulean_jr',
        leaderId: 'gym_cerulean',
        fallbackLeader: 'Misty Joe',
        floorA: '#bae6fd',
        floorB: '#7dd3fc',
        wallColor: 0xf0f9ff,
        trimColor: 0x0284c7,
        carpetColor: 0x0284c7,
        carpetBorder: 0xe0f2fe,
        podiumColor: 0x0369a1,
        statueColor: 0x0ea5e9,
        stageAccent: 0x38bdf8,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'cerulean',
      },
      {
        id: 'vermilion_gym',
        title: 'VERMILION GYM',
        badgeId: 'thunder_badge',
        jrId: 'vermilion_jr',
        leaderId: 'gym_vermilion',
        fallbackLeader: 'Lt. Surge Joe',
        floorA: '#334155',
        floorB: '#1e293b',
        wallColor: 0x422006,
        trimColor: 0xf59e0b,
        carpetColor: 0xb45309,
        carpetBorder: 0xfacc15,
        podiumColor: 0x78350f,
        statueColor: 0xf59e0b,
        stageAccent: 0xfacc15,
        halfW: 6.2,
        halfD: 7.6,
        propStyle: 'vermilion',
      },
      {
        id: 'celadon_gym',
        title: 'CELADON GYM',
        badgeId: 'rainbow_badge',
        jrId: 'celadon_jr',
        leaderId: 'gym_celadon',
        fallbackLeader: 'Erika Joe',
        floorA: '#86efac',
        floorB: '#4ade80',
        wallColor: 0xf0fdf4,
        trimColor: 0x15803d,
        carpetColor: 0x166534,
        carpetBorder: 0xfef08a,
        podiumColor: 0x14532d,
        statueColor: 0x22c55e,
        stageAccent: 0x4ade80,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'celadon',
      },
      {
        id: 'fuchsia_gym',
        title: 'FUCHSIA GYM',
        badgeId: 'soul_badge',
        jrId: 'fuchsia_jr',
        leaderId: 'gym_fuchsia',
        fallbackLeader: 'Koga Joe',
        floorA: '#e9d5ff',
        floorB: '#d8b4fe',
        wallColor: 0x3b0764,
        trimColor: 0x9333ea,
        carpetColor: 0x6b21a8,
        carpetBorder: 0xf3e8ff,
        podiumColor: 0x581c87,
        statueColor: 0xa855f7,
        stageAccent: 0xc084fc,
        halfW: 6.2,
        halfD: 7.4,
        propStyle: 'fuchsia',
      },
      {
        id: 'saffron_gym',
        title: 'SAFFRON GYM',
        badgeId: 'marsh_badge',
        jrId: 'saffron_jr',
        leaderId: 'gym_saffron',
        fallbackLeader: 'Sabrina Joe',
        floorA: '#f5d0fe',
        floorB: '#c084fc',
        wallColor: 0x2e1065,
        trimColor: 0xe879f9,
        carpetColor: 0xa21caf,
        carpetBorder: 0xfdf4ff,
        podiumColor: 0x701a75,
        statueColor: 0xd946ef,
        stageAccent: 0xf0abfc,
        halfW: 7.2,
        halfD: 7.2,
        propStyle: 'saffron',
      },
      {
        id: 'cinnabar_gym',
        title: 'CINNABAR GYM',
        badgeId: 'volcano_badge',
        jrId: 'cinnabar_jr',
        leaderId: 'gym_cinnabar',
        fallbackLeader: 'Blaine Joe',
        floorA: '#7f1d1d',
        floorB: '#450a0a',
        wallColor: 0x450a0a,
        trimColor: 0xf97316,
        carpetColor: 0xc2410c,
        carpetBorder: 0xfed7aa,
        podiumColor: 0x9a3412,
        statueColor: 0xef4444,
        stageAccent: 0xf97316,
        halfW: 5.6,
        halfD: 8.4,
        propStyle: 'cinnabar',
      },
      {
        id: 'viridian_gym',
        title: 'VIRIDIAN GYM',
        badgeId: 'earth_badge',
        jrId: 'viridian_jr',
        leaderId: 'gym_viridian',
        fallbackLeader: 'Giovanni Joe',
        floorA: '#d6d3d1',
        floorB: '#a8a29e',
        wallColor: 0x263042,
        trimColor: 0xeab308,
        carpetColor: 0x991b1b,
        carpetBorder: 0xfacc15,
        podiumColor: 0x263042,
        statueColor: 0xeab308,
        stageAccent: 0xeab308,
        halfW: 6.2,
        halfD: 7.8,
        propStyle: 'viridian',
      },
    ];
  },

  _buildKantoGyms(startIdx = 6) {
    const gymConfigs = this._getKantoGymConfigs();
    for (let i = 0; i < gymConfigs.length; i++) {
      this._buildKantoGym(startIdx + i, gymConfigs[i]);
    }
  },

  _populateGymSideProps(room, style) {
    // Legacy helper preserved for compatibility
    const corners = [
      [-4.2, -2.0],
      [4.2, -2.0],
      [-4.2, 2.0],
      [4.2, 2.0],
    ];
    for (const [px, pz] of corners) {
      this._addBoxProp(room, px, pz, 1.1, 1.0, 1.1, 0x64748b);
    }
  },

  _addGymBattleStage(room, x, z, w, d, cfg) {
    const accent = cfg.stageAccent ?? cfg.trimColor ?? 0xfacc15;
    const baseMat = getStdMat(cfg.podiumColor, { roughness: 0.72, metalness: 0.08, flatShading: true });
    const upperColor = new THREE.Color(cfg.podiumColor).lerp(new THREE.Color(0xffffff), 0.14).getHex();
    const upperMat = getStdMat(upperColor, { roughness: 0.68, metalness: 0.08, flatShading: true });
    const trimMat = getStdMat(accent, { roughness: 0.42, metalness: 0.35, flatShading: true });
    const stanchionPostMat = getStdMat(0xd4a017, { roughness: 0.36, metalness: 0.52, flatShading: true });
    const plinthMat = getStdMat(0x1e293b, { roughness: 0.75, metalness: 0.15, flatShading: true });

    // Tier 1 lower battle platform + type-colored perimeter trim strip
    this._addDecor(room, getBoxGeo(w, 0.11, d), baseMat, x, 0.055, z);
    this._addDecor(room, getBoxGeo(w + 0.08, 0.045, d + 0.08), trimMat, x, 0.09, z, { castShadow: false });

    // Tier 2 upper leader dais + type-colored step trim & recessed center emblem pad
    const w2 = Math.max(1.8, w - 0.68);
    const d2 = Math.max(1.3, d - 0.56);
    this._addDecor(room, getBoxGeo(w2, 0.11, d2), upperMat, x, 0.165, z);
    this._addDecor(room, getBoxGeo(w2 + 0.06, 0.032, d2 + 0.06), trimMat, x, 0.198, z, { castShadow: false });
    this._addDecor(room, getBoxGeo(w2 - 0.38, 0.012, d2 - 0.34), trimMat, x, 0.222, z, { castShadow: false });
    this._addDecor(room, getBoxGeo(w2 - 0.52, 0.014, d2 - 0.48), baseMat, x, 0.224, z, { castShadow: false });

    // Four corner stanchions seated on Tier 1 outer corners
    const offX = w * 0.5 - 0.16;
    const offZ = d * 0.5 - 0.16;
    const orbGeo = getSphereGeo(0.066, 8, 6);
    const orbMat = getEmissiveMat(accent, accent, 0.48, { roughness: 0.22, metalness: 0.2 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = x + sx * offX;
        const cz = z + sz * offZ;
        this._addDecor(room, getBoxGeo(0.18, 0.06, 0.18), plinthMat, cx, 0.14, cz);
        this._addDecor(room, getCylGeo(0.038, 0.048, 0.42, 8), stanchionPostMat, cx, 0.38, cz);
        this._addDecor(room, getCylGeo(0.062, 0.052, 0.04, 8), trimMat, cx, 0.59, cz, { castShadow: false });
        const orb = this._addDecor(room, orbGeo, orbMat, cx, 0.65, cz, { castShadow: false });
        this._glowMeshes.push({ roomId: room.id, mesh: orb });
      }
    }
  },

  _addGymCrestBanner(room, x, wallZ, y, cfg, { scale = 1 } = {}) {
    const accent = cfg.stageAccent ?? cfg.statueColor ?? 0xfacc15;
    const frameMat = getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.22, flatShading: true });
    const goldMat = getStdMat(0xeab308, { roughness: 0.38, metalness: 0.48, flatShading: true });
    const clothMat = getStdMat(cfg.carpetColor ?? 0x334155, { roughness: 0.86, metalness: 0.04, flatShading: true });
    const borderMat = getStdMat(cfg.carpetBorder ?? 0xfef3c7, { roughness: 0.78, metalness: 0.08, flatShading: true });
    const crestMat = getEmissiveMat(accent, accent, 0.38, { roughness: 0.25, metalness: 0.28, flatShading: true });

    const s = scale;
    const zBase = wallZ + 0.045;
    // Outer frame + brushed-gold inner molding + banner field
    this._addDecor(room, getBoxGeo(1.54 * s, 1.04 * s, 0.055), frameMat, x, y, zBase, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.42 * s, 0.92 * s, 0.04), goldMat, x, y, zBase + 0.014, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.28 * s, 0.78 * s, 0.03), clothMat, x, y, zBase + 0.025, { castShadow: false });
    // Twin vertical accent trim bands
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.08 * s, 0.74 * s, 0.024), borderMat, x + side * 0.48 * s, y, zBase + 0.034, {
        castShadow: false,
      });
    }
    // Framed geometric Gym Crest medallion
    this._addDecor(room, getCylGeo(0.24 * s, 0.24 * s, 0.028, 8), goldMat, x, y, zBase + 0.038, {
      rotX: Math.PI * 0.5,
      castShadow: false,
    });
    const emblem = this._addDecor(room, getCylGeo(0.16 * s, 0.16 * s, 0.034, 6), crestMat, x, y, zBase + 0.044, {
      rotX: Math.PI * 0.5,
      castShadow: false,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: emblem });
  },

  _addPewterRockMonolith(room, x, z, w, d, seed, { twin = false } = {}) {
    // Preserve exact collision box bounds
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });

    const plinthDark = getStdMat(0x292524, { roughness: 0.88, metalness: 0.04, flatShading: true });
    const plinthMid = getStdMat(0x44403c, { roughness: 0.84, metalness: 0.04, flatShading: true });
    const rockMain = getStdMat(0x78716c, { roughness: 0.9, metalness: 0.03, flatShading: true });
    const rockLight = getStdMat(0xa8a29e, { roughness: 0.86, metalness: 0.04, flatShading: true });
    const amberFossilMat = getEmissiveMat(0xf59e0b, 0xb45309, 0.34, {
      roughness: 0.32,
      metalness: 0.22,
      flatShading: true,
    });

    // Two-step beveled dark-stone plinth
    this._addDecor(room, getBoxGeo(w - 0.04, 0.14, d - 0.04), plinthDark, x, 0.07, z);
    this._addDecor(room, getBoxGeo(w - 0.22, 0.1, d - 0.22), plinthMid, x, 0.19, z);

    const placeMonolithPeak = (mx, mz, radScale, hScale, pkSeed) => {
      const rotY = ((pkSeed % 11) / 11) * Math.PI * 2;
      const bodyGeo = buildFacetedRockGeo(0.4 * radScale, 0.62 * radScale, 1.02 * hScale, 7, 2, 0.16, 0.07, pkSeed);
      const capGeo = buildFacetedRockGeo(0.2 * radScale, 0.41 * radScale, 0.44 * hScale, 6, 1, 0.15, 0.05, pkSeed + 19);
      this._addDecor(room, bodyGeo, rockMain, mx, 0.22, mz, { rotY });
      this._addDecor(room, capGeo, rockLight, mx, 0.22 + 0.92 * hScale, mz, { rotY: rotY + 0.85 });

      // Embedded amber/gold fossil mineral shards
      const crystalGeo = buildFacetedRockGeo(0.04, 0.11 * radScale, 0.32 * hScale, 5, 1, 0.12, 0.04, pkSeed + 37);
      for (let c = 0; c < 3; c++) {
        const ang = rotY + c * 2.1 + 0.35;
        const dist = 0.36 * radScale;
        const cx = mx + Math.cos(ang) * dist;
        const cz = mz + Math.sin(ang) * dist;
        const shard = this._addDecor(room, crystalGeo, amberFossilMat, cx, 0.32 + (c % 2) * 0.28, cz, {
          rotX: Math.sin(ang) * 0.38,
          rotY: ang,
          rotZ: -Math.cos(ang) * 0.38,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: shard });
      }
    };

    if (twin) {
      placeMonolithPeak(x - 0.3, z - 0.06, 0.82, 1.0, seed);
      placeMonolithPeak(x + 0.32, z + 0.08, 0.72, 0.84, seed + 23);
    } else {
      placeMonolithPeak(x, z, 1.0, 1.08, seed);
    }
  },

  _addViridianPaneledDivider(room, x, z, w, h, d, wallTex) {
    // Preserve exact collision box bounds
    room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });

    const wallMat = getStdMat(wallTex ? 0xffffff : 0x263042, {
      roughness: 0.72,
      metalness: 0.12,
      flatShading: true,
      ...(wallTex ? { map: wallTex } : {}),
    });
    const plinthMat = getStdMat(0x1b2333, { roughness: 0.78, metalness: 0.14, flatShading: true });
    const bevelSlateMat = getStdMat(0x334155, { roughness: 0.54, metalness: 0.24, flatShading: true });
    const goldMat = getStdMat(0xeab308, { roughness: 0.38, metalness: 0.48, flatShading: true });

    // Dark obsidian-slate core wall
    this._addDecor(room, getBoxGeo(w, h, d), wallMat, x, h * 0.5, z);
    // Recessed dark-slate plinth & wainscot fill band
    this._addDecor(room, getBoxGeo(w + 0.08, 0.18, d + 0.08), plinthMat, x, 0.09, z);
    this._addDecor(room, getBoxGeo(w + 0.02, 0.54, d + 0.02), plinthMat, x, 0.45, z, { castShadow: false });
    // Brushed-gold wainscoting chair rail & corner pilasters
    this._addDecor(room, getBoxGeo(w + 0.07, 0.07, d + 0.07), goldMat, x, 0.74, z);
    const stileCount = Math.max(1, Math.floor(w / 1.5));
    for (let i = 0; i <= stileCount; i++) {
      const sx = w > 1.6 ? x - w * 0.5 + (i / stileCount) * w : x + (i === 0 ? -w * 0.46 : w * 0.46);
      this._addDecor(room, getBoxGeo(0.08, h, d + 0.04), goldMat, sx, h * 0.5, z, { castShadow: false });
    }
    // Bevel slate soffit + brushed-gold crown cornice cap
    this._addDecor(room, getBoxGeo(w + 0.1, 0.1, d + 0.1), bevelSlateMat, x, h - 0.04, z);
    this._addDecor(room, getBoxGeo(w + 0.14, 0.06, d + 0.14), goldMat, x, h + 0.04, z);
  },

  _buildKantoGym(idx, cfg) {
    const halfW = cfg.halfW || 6.0;
    const halfD = cfg.halfD || 7.4;
    const isViridian = cfg.propStyle === 'viridian';
    const viridianWallTex = isViridian ? createObsidianSlateWallTexture() : null;
    const room = this._createRoomShell(cfg.id, idx, cfg.title, halfW, halfD, {
      floorTex: createCheckeredFloorTexture(cfg.floorA, cfg.floorB, 10),
      wallColor: cfg.wallColor,
      trimColor: cfg.trimColor,
      ...(isViridian
        ? {
            wallTex: viridianWallTex,
            wallRoughness: 0.72,
            wallMetalness: 0.12,
            wallFlatShading: true,
            trimRoughness: 0.38,
            trimMetalness: 0.48,
            trimFlatShading: true,
            wainscotFillColor: 0x1b2333,
            bevelCapColor: 0x334155,
          }
        : {}),
    });
    room.spawns = {
      default: { x: 0, z: halfD - 1.9, yaw: Math.PI },
    };

    // Subtle inlaid "J" Joeball center floor crest (flush, non-colliding)
    const gymCrest = createJoeFloorCrestMesh(1.45, 'joeball');
    gymCrest.position.set(0, 0.015, 0.2);
    room.group.add(gymCrest);

    const leaderName = TRAINERS[cfg.leaderId]?.name || cfg.fallbackLeader;
    const guideSource = GYM_GUIDES?.[cfg.id] || trainersMod.GYM_GUIDES?.[cfg.id] || null;
    const guideData = guideSource || {
      gymId: cfg.id,
      name: 'Gym Guide Joe',
      lines: [
        'Yo! Champ in the making!',
        `${leaderName} awaits ahead—check your type advantages before challenging ${cfg.title}!`,
      ],
    };

    const addGymEntranceNpcAndStatue = (statueX, statueZ, guideX, guideZ) => {
      this._addGymStatue(room, statueX, statueZ, cfg.id, cfg.statueColor, {
        badgeId: cfg.badgeId,
        leaderName,
        gymTitle: cfg.title,
        lines: [
          `${cfg.title} · Leader: ${leaderName}`,
          `Certified Trainers: ${leaderName}`,
        ],
      });
      this._addNpcEntity(room, {
        id: `guide_${cfg.id}`,
        kind: 'gym_guide',
        gymId: cfg.id,
        guide: guideData,
        npc: {
          id: `guide_${cfg.id}`,
          name: guideData.name || 'Gym Guide Joe',
          modelUrl: guideData.modelUrl || '/models/npcs/trainer_scout.glb',
          dialogue: guideData.lines || [],
        },
        x: guideX,
        z: guideZ,
        yaw: -0.35,
        label: 'Talk to Gym Guide Joe',
        interactRadius: 2.4,
      });
    };

    if (cfg.propStyle === 'pewter') {
      // Pewter Gym: Faceted rock monoliths + East bypass lane around Jr. Trainer Liam Joe
      this._addRug(room, 0, 0.2, 2.2, 8.6, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -4.8, 3.8, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      const rockSpots = [
        [-4.2, -1.8, 17],
        [4.2, -1.8, 31],
        [-4.2, 1.8, 47],
        [4.2, 1.8, 61],
      ];
      for (const [rx, rz, seed] of rockSpots) {
        this._addPewterRockMonolith(room, rx, rz, 1.4, 1.4, seed);
      }
      // Central west rock divider forcing east bypass lane (x in [0.8, 3.4])
      this._addPewterRockMonolith(room, -2.05, -0.3, 1.5, 1.3, 79, { twin: true });

      addGymEntranceNpcAndStatue(-2.2, 4.7, 2.2, 4.7);
      this._addTrainerById(room, cfg.jrId, { x: -1.6, z: 1.6, yaw: 0.2, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Liam Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -4.8, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Pewter Gym Leader',
        modelUrl: '/models/npcs/brock_joe.glb',
      });
    } else if (cfg.propStyle === 'cerulean') {
      // Cerulean Gym: Solid indoor swimming pool basins + 3.2m central tile bridge
      this._addGymBattleStage(room, 0, -5.0, 3.2, 2.3, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      this._addBoxProp(room, 0, -0.2, 3.0, 0.08, 8.0, 0xe0f2fe, { collide: false });

      for (const sx of [-3.85, 3.85]) {
        this._addBoxProp(room, sx, -0.4, 4.5, 0.22, 7.6, 0x0369a1);
        const water = this._addBoxProp(room, sx, -0.4, 4.15, 0.08, 7.25, 0x38bdf8, {
          collide: false,
          emissive: 0x0284c7,
          yOffset: 0.2,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: water });
        // Crisp pool coping edge & chrome ladder rungs on inner pool rim
        const innerX = sx > 0 ? sx - 2.18 : sx + 2.18;
        this._addDecor(room, getBoxGeo(0.16, 0.08, 7.64), getStdMat(0xe0f2fe, 0.65), innerX, 0.26, -0.4, {
          castShadow: false,
        });
        const ladderZ = -2.2;
        for (const dz of [-0.22, 0.22]) {
          this._addDecor(room, getCylGeo(0.035, 0.035, 0.56, 8), getStdMat(0xe2e8f0, 0.3, 0.72), innerX, 0.42, ladderZ + dz);
        }
        this._addDecor(room, getBoxGeo(0.06, 0.05, 0.48), getStdMat(0xe2e8f0, 0.3, 0.72), innerX, 0.66, ladderZ);
      }

      addGymEntranceNpcAndStatue(-2.6, 5.2, 2.6, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: -0.95, z: 1.8, yaw: 0.35, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Diana Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/lass_joe.glb',
      });
      this._addTrainerById(room, 'cerulean_swimmer_1', { x: 0.95, z: -1.3, yaw: -0.35, interactRadius: 2.4 }, {
        name: 'Swimmer Luis Joe',
        title: 'Swimmer',
        modelUrl: '/models/npcs/swimmer_joe.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Cerulean Gym Leader',
        modelUrl: '/models/npcs/misty_joe.glb',
      });
    } else if (cfg.propStyle === 'vermilion') {
      // Vermilion Gym: 15 Interactive Trash Cans (3x5 grid) + twin-switch electric barrier
      this._addGymBattleStage(room, 0, -5.2, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);
      for (const sx of [-4.8, 4.8]) {
        this._addBoxProp(room, sx, -5.0, 1.0, 1.7, 1.0, 0x475569);
        const coil = this._addBoxProp(room, sx, -5.0, 1.16, 0.28, 1.16, 0xfacc15, {
          collide: false,
          emissive: 0xf59e0b,
          yOffset: 1.32,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: coil });
      }

      const colsX = [-4.2, -2.1, 0, 2.1, 4.2];
      const rowsZ = [2.8, 0.7, -1.4];
      for (let r = 0; r < rowsZ.length; r++) {
        for (let c = 0; c < colsX.length; c++) {
          const canIdx = r * 5 + c;
          const cx = colsX[c];
          const cz = rowsZ[r];
          this._addCylProp(room, cx, cz, 0.34, 0.3, 0.72, 0x64748b, {
            segs: 12,
            collide: true,
            radius: 0.36,
            metalness: 0.4,
          });
          this._addCylProp(room, cx, cz, 0.38, 0.38, 0.1, 0x94a3b8, {
            segs: 12,
            yOffset: 0.72,
          });
          room.entities.push({
            id: `vermilion_can_${canIdx}`,
            kind: 'trash_can',
            canIndex: canIdx,
            x: cx,
            z: cz,
            interactRadius: 1.75,
          });
        }
      }

      // Electric barrier blocking Lt. Surge Joe until twin switches solved
      this._addLaserBarrier(room, 0, -3.0, 12.4, 0.32, 0xfacc15, () => this._vermilionSolved);

      addGymEntranceNpcAndStatue(-2.4, 5.2, 2.4, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: -4.4, z: 5.0, yaw: 0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Rocker Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.2, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Vermilion Gym Leader',
        modelUrl: '/models/npcs/lt_surge_joe.glb',
      });
    } else if (cfg.propStyle === 'celadon') {
      // Celadon Gym: Greenhouse garden + interior Cuttable bushes blocking inner path
      this._addRug(room, 0, 0.2, 1.8, 9.2, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -5.0, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      // Decorative flower planters in corners
      const bloomColors = [0xf472b6, 0xfacc15, 0xc084fc, 0xfb7185];
      const flowerSpots = [
        [-4.5, 3.2],
        [4.5, 3.2],
        [-4.5, -4.6],
        [4.5, -4.6],
      ];
      flowerSpots.forEach(([fx, fz], i) => {
        this._addBoxProp(room, fx, fz, 1.3, 0.55, 1.3, 0x78350f);
        this._addBoxProp(room, fx, fz, 1.1, 0.72, 1.1, 0x15803d, { collide: false, yOffset: 0.55 });
        this._addBoxProp(room, fx, fz, 0.62, 0.22, 0.62, bloomColors[i % bloomColors.length], {
          collide: false,
          yOffset: 1.27,
        });
      });

      // Two greenhouse hedge walls with Cut bushes gating the central archways
      for (const bz of [1.4, -2.2]) {
        for (const side of [-1, 1]) {
          this._addBoxProp(room, side * 3.65, bz, 5.1, 1.25, 0.85, 0x166534);
          this._addBoxProp(room, side * 3.65, bz, 4.9, 0.28, 0.72, 0x4ade80, {
            collide: false,
            yOffset: 1.25,
          });
        }
      }
      this._addCutBush(room, 'celadon_gym_bush_1', 0, 1.4);
      this._addCutBush(room, 'celadon_gym_bush_2', 0, -2.2);

      addGymEntranceNpcAndStatue(-2.4, 5.0, 2.4, 5.0);
      this._addTrainerById(room, cfg.jrId, { x: -2.0, z: -0.4, yaw: 0.45, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Beauty Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/lass_joe.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Celadon Gym Leader',
        modelUrl: '/models/npcs/erika_joe.glb',
      });
    } else if (cfg.propStyle === 'fuchsia') {
      // Fuchsia Gym: Ninja Invisible Walls Maze with subtle floor-dot markers & 2.0m+ corridors
      this._addGymBattleStage(room, 0, -1.5, 2.6, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      const invisWalls = [
        // South barrier: x in [-6.2, 2.8] at z = 3.2 (east gap [2.8, 6.2] is 3.4m wide)
        { x: -1.7, z: 3.2, w: 9.0, d: 0.28 },
        // East inner wall: z in [-3.8, 3.2] at x = 2.8
        { x: 2.8, z: -0.3, w: 0.28, d: 7.0 },
        // North barrier: x in [-3.0, 2.8] at z = -3.8 (north corridor z in [-7.4, -3.8] is 3.6m)
        { x: -0.1, z: -3.8, w: 5.8, d: 0.28 },
        // West inner wall: z in [-3.8, 1.0] at x = -3.0 (south-west entry gap z in [1.0, 3.2] is 2.2m)
        { x: -3.0, z: -1.4, w: 0.28, d: 4.8 },
      ];
      const dotMat = getStdMat(0xf8fafc, 0.45);
      for (const iw of invisWalls) {
        room.boxes.push({ x: iw.x, z: iw.z, hw: iw.w * 0.5, hd: iw.d * 0.5 });
        const steps = Math.max(3, Math.round(Math.max(iw.w, iw.d) / 1.4));
        for (let i = 0; i <= steps; i++) {
          const frac = i / steps - 0.5;
          const dx = iw.w > iw.d ? iw.x + frac * iw.w : iw.x;
          const dz = iw.d >= iw.w ? iw.z + frac * iw.d : iw.z;
          this._addDecor(room, getCylGeo(0.08, 0.08, 0.02, 8), dotMat, dx, 0.012, dz, {
            castShadow: false,
          });
        }
      }

      addGymEntranceNpcAndStatue(-2.4, 5.2, 2.4, 5.2);
      this._addTrainerById(room, cfg.jrId, { x: 4.5, z: -0.4, yaw: -0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Juggler Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -1.5, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Fuchsia Gym Leader',
        modelUrl: '/models/npcs/koga_joe.glb',
      });
    } else if (cfg.propStyle === 'saffron') {
      // Saffron Gym: 9-chamber teleporter warp pad network
      room.spawns.default = { x: 0, z: 5.2, yaw: Math.PI };

      // 3x3 chamber partition walls at x = ±2.4 and z = ±2.4
      for (const wx of [-2.4, 2.4]) {
        this._addBoxProp(room, wx, 0, 0.24, 2.2, 14.4, 0x4c1d95);
      }
      for (const wz of [-2.4, 2.4]) {
        this._addBoxProp(room, 0, wz, 14.4, 2.2, 0.24, 0x4c1d95);
      }
      this._addGymBattleStage(room, 0, -0.8, 2.6, 1.8, cfg);
      this._addGymCrestBanner(room, 0, -2.28, 1.48, cfg, { scale: 0.85 });

      // Deterministic solvable graph: S -> NW -> SE -> W -> NE -> E -> C (Sabrina), plus return pad C -> S
      // Chamber S (0, 4.8)
      this._addTeleporterPad(room, 0, 3.4, { x: -4.8, z: -3.7, yaw: Math.PI }); // S -> NW
      // Chamber NW (-4.8, -4.8)
      this._addTeleporterPad(room, -5.95, -5.9, { x: 4.8, z: 5.9, yaw: Math.PI }); // NW -> SE
      this._addTeleporterPad(room, -3.65, -5.9, { x: 0, z: 5.0, yaw: Math.PI }, { color: 0x38bdf8 }); // NW -> S
      // Chamber SE (4.8, 4.8)
      this._addTeleporterPad(room, 5.95, 3.7, { x: -4.8, z: 1.1, yaw: Math.PI }); // SE -> W
      this._addTeleporterPad(room, 3.65, 3.7, { x: -4.8, z: -3.7, yaw: Math.PI }); // SE -> NW
      // Chamber W (-4.8, 0)
      this._addTeleporterPad(room, -5.95, -1.1, { x: 4.8, z: -3.7, yaw: Math.PI }); // W -> NE
      this._addTeleporterPad(room, -3.65, -1.1, { x: -4.8, z: 5.9, yaw: Math.PI }); // W -> SW
      // Chamber SW (-4.8, 4.8)
      this._addTeleporterPad(room, -5.95, 3.7, { x: 0, z: -3.7, yaw: Math.PI }); // SW -> N
      this._addTeleporterPad(room, -3.65, 3.7, { x: -4.8, z: 1.1, yaw: Math.PI }); // SW -> W
      // Chamber NE (4.8, -4.8)
      this._addTeleporterPad(room, 5.95, -5.9, { x: 4.8, z: 1.1, yaw: Math.PI }); // NE -> E
      this._addTeleporterPad(room, 3.65, -5.9, { x: 0, z: -3.7, yaw: Math.PI }); // NE -> N
      // Chamber N (0, -4.8)
      this._addTeleporterPad(room, -1.15, -5.9, { x: 4.8, z: 1.1, yaw: Math.PI }); // N -> E
      this._addTeleporterPad(room, 1.15, -5.9, { x: -4.8, z: 5.9, yaw: Math.PI }); // N -> SW
      // Chamber E (4.8, 0)
      this._addTeleporterPad(room, 5.95, -1.1, { x: 0, z: 0.9, yaw: Math.PI }, { color: 0xfacc15 }); // E -> C (Sabrina!)
      this._addTeleporterPad(room, 3.65, -1.1, { x: 4.8, z: -3.7, yaw: Math.PI }); // E -> NE
      // Chamber C (0, 0) - Sabrina's Sanctum + Return pad back to entrance
      this._addTeleporterPad(room, 1.35, 1.4, { x: 0, z: 5.0, yaw: Math.PI }, { color: 0x38bdf8 }); // C -> S

      addGymEntranceNpcAndStatue(-1.55, 5.85, 1.55, 5.85);
      this._addTrainerById(room, cfg.jrId, { x: -4.8, z: -0.1, yaw: 0, interactRadius: 2.3 }, {
        name: 'Jr. Trainer Psychic Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -1.0, y: 0.22, yaw: 0, interactRadius: 2.6 }, {
        name: cfg.fallbackLeader,
        title: 'Saffron Gym Leader',
        modelUrl: '/models/npcs/sabrina_joe.glb',
      });
    } else if (cfg.propStyle === 'cinnabar') {
      // Cinnabar Gym: 4 sequential locked barrier chambers + 3 Quiz Machines
      this._addRug(room, 0, 0.2, 2.2, 13.6, cfg.carpetColor, cfg.carpetBorder);
      this._addGymBattleStage(room, 0, -6.0, 4.0, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      const barrierZs = [4.0, 0.4, -3.2];
      const quizDefs = [
        {
          z: 5.2,
          trainerId: 'cinnabar_quiz_1',
          question: 'Quiz #1: How many Copolla Gym Badges are needed to challenge the Indigo League?',
          choices: ['8 Badges', '5 Badges', '10 Badges'],
          correctIndex: 0,
        },
        {
          z: 2.2,
          trainerId: 'cinnabar_quiz_2',
          question: 'Quiz #2: Which three types hit Fire-type Copollamons super-effectively?',
          choices: ['Water, Ground, Rock', 'Grass, Bug, Ice', 'Electric, Normal, Poison'],
          correctIndex: 0,
        },
        {
          z: -1.4,
          trainerId: 'cinnabar_quiz_3',
          question: 'Quiz #3: What status ailment can Blaine Joe’s TM38 Fire Blast inflict?',
          choices: ['Burn', 'Freeze', 'Sleep'],
          correctIndex: 0,
        },
      ];

      for (let i = 0; i < 3; i++) {
        const bz = barrierZs[i];
        // Side partition walls leaving central 2.6m doorway
        this._addBoxProp(room, -3.45, bz, 4.3, 1.8, 0.36, 0x7c2d12);
        this._addBoxProp(room, 3.45, bz, 4.3, 1.8, 0.36, 0x7c2d12);
        this._addLaserBarrier(room, 0, bz, 2.6, 0.28, 0xf97316, () => this.isCinnabarChamberOpen(i));

        // Interactive Quiz Machine pedestal on West side of chamber
        const q = quizDefs[i];
        this._addComputerProp(room, -2.8, q.z, 0xf97316);
        room.entities.push({
          id: `cinnabar_quiz_machine_${i}`,
          kind: 'quiz_machine',
          quizIndex: i,
          question: q.question,
          choices: q.choices,
          correctIndex: q.correctIndex,
          trainerId: q.trainerId,
          x: -2.8,
          z: q.z + 0.35,
          interactRadius: 2.3,
        });
      }

      addGymEntranceNpcAndStatue(-3.2, 6.8, 3.2, 6.8);
      this._addTrainerById(room, 'cinnabar_quiz_1', { x: 2.4, z: 5.2, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, 'cinnabar_quiz_2', { x: 2.4, z: 2.2, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, 'cinnabar_quiz_3', { x: 2.2, z: -1.4, yaw: -0.4, interactRadius: 2.4 });
      this._addTrainerById(room, cfg.jrId, { x: 4.1, z: -1.4, yaw: -0.5, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Burglar Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -6.0, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Cinnabar Gym Leader',
        modelUrl: '/models/npcs/blaine_joe.glb',
      });
    } else if (cfg.propStyle === 'viridian') {
      // Viridian Gym: Obsidian-slate & brushed-gold arena + Spin Tile Arrow Floor Maze leading to Giovanni Joe
      this._addGymBattleStage(room, 0, -5.8, 3.8, 2.4, cfg);
      this._addGymCrestBanner(room, 0, -halfD, 1.72, cfg);

      // Subtle arena floor trim borders framing the spin corridors (non-colliding, below spin tiles)
      const arenaGoldMat = getStdMat(0xd4a017, { roughness: 0.42, metalness: 0.4, flatShading: true });
      const arenaCrimsonMat = getStdMat(0x7f1d1d, { roughness: 0.86, metalness: 0.05, flatShading: true });
      for (const sx of [-5.88, 5.88]) {
        this._addDecor(room, getBoxGeo(0.14, 0.01, 14.2), arenaGoldMat, sx, 0.005, 0, { castShadow: false });
      }
      for (const sz of [-7.1, 7.1]) {
        this._addDecor(room, getBoxGeo(11.9, 0.01, 0.14), arenaGoldMat, 0, 0.005, sz, { castShadow: false });
      }
      this._addDecor(room, getBoxGeo(2.2, 0.01, 2.6), arenaCrimsonMat, 0, 0.005, 5.4, { castShadow: false });
      this._addDecor(room, getBoxGeo(2.38, 0.008, 2.78), arenaGoldMat, 0, 0.004, 5.4, { castShadow: false });

      // Partition walls guiding into spin lanes (all spin corridors have clear >= 0.44m player radius margin)
      this._addViridianPaneledDivider(room, 0, 3.6, 5.6, 1.4, 0.6, viridianWallTex);
      this._addViridianPaneledDivider(room, 0, 0.2, 1.4, 1.5, 1.2, viridianWallTex);
      this._addViridianPaneledDivider(room, 0, -3.4, 4.8, 1.4, 0.6, viridianWallTex);

      // Solvable Spin Tile Arrow Maze:
      // West lane: (-4.2, 2.6) North -> (-4.2, -1.4) -> (-2.8, -1.4) East -> (3.4, -1.4) -> (3.4, -2.5) North -> (3.4, -4.6) podium!
      this._addSpinTile(room, -4.2, 2.6, 0, -1, -4.2, -1.4);
      this._addStopTile(room, -4.2, -1.4);
      this._addSpinTile(room, -2.8, -1.4, 1, 0, 3.4, -1.4);
      this._addStopTile(room, 3.4, -1.4);
      this._addSpinTile(room, 3.4, -2.5, 0, -1, 3.4, -4.6);
      this._addStopTile(room, 3.4, -4.6);

      // East decoy loop: (4.4, 2.6) North -> (4.4, 1.4) -> (3.0, 1.4) West -> (-3.4, 1.4) -> (-3.4, 2.3) South -> (-3.4, 4.8)
      this._addSpinTile(room, 4.4, 2.6, 0, -1, 4.4, 1.4);
      this._addStopTile(room, 4.4, 1.4);
      this._addSpinTile(room, 3.0, 1.4, -1, 0, -3.4, 1.4);
      this._addStopTile(room, -3.4, 1.4);
      this._addSpinTile(room, -3.4, 2.3, 0, 1, -3.4, 4.8);
      this._addStopTile(room, -3.4, 4.8);

      // Return lane from North Podium back to South Entrance
      this._addSpinTile(room, -5.0, -4.5, 0, 1, -5.0, 4.8, { color: 0xfacc15 });
      this._addStopTile(room, -5.0, 4.8);

      addGymEntranceNpcAndStatue(-2.1, 6.0, 2.1, 6.0);
      this._addTrainerById(room, cfg.jrId, { x: -2.2, z: -4.8, yaw: 0.4, interactRadius: 2.4 }, {
        name: 'Jr. Trainer Ace Joe',
        title: 'Jr. Trainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      });
      this._addTrainerById(room, cfg.leaderId, { x: 0, z: -5.8, y: 0.22, yaw: 0, interactRadius: 2.8 }, {
        name: cfg.fallbackLeader,
        title: 'Viridian Gym Leader',
        modelUrl: '/models/npcs/giovanni_joe.glb',
      });
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, halfD - 0.66, {
      exitToOverworld: cfg.id,
    });
  },

  _buildIndigoLobby(idx) {
    const room = this._createRoomShell('indigo_lobby', idx, 'INDIGO PLATEAU · LEAGUE LOBBY', 6.0, 5.4, {
      floorTex: createCheckeredFloorTexture('#f8fafc', '#e2e8f0', 10),
      wallColor: 0xf1f5f9,
      trimColor: 0xeab308,
      northExitX: 0,
    });
    room.spawns = {
      default: { x: 0, z: 3.4, yaw: Math.PI },
      from_league: { x: 0, z: -2.7, yaw: 0 },
    };

    // Royal crimson & gold carpet runner
    this._addRug(room, 0, 0.0, 2.4, 7.6, 0x991b1b, 0xfacc15);

    // Healing counter (West) + Nurse Joe
    this._addBoxProp(room, -2.8, -1.8, 2.2, 0.92, 0.85, 0xf43f5e);
    this._addBoxProp(room, -2.8, -1.8, 2.3, 0.08, 0.92, 0xffffff, { collide: false, yOffset: 0.92 });
    this._addNpcEntity(room, {
      id: 'indigo_nurse',
      kind: 'heal',
      npc: NPCS.nurse_joe || { id: 'nurse_joe', name: 'Nurse Joe', modelUrl: '/models/npcs/nurse_joe.glb' },
      x: -2.8,
      z: -2.7,
      yaw: 0,
      label: 'Heal Party (Nurse Joe)',
      interactRadius: 2.8,
    });

    // Mart counter (East) + Clerk Joe
    this._addBoxProp(room, 2.8, -1.8, 2.2, 0.92, 0.85, 0x2563eb);
    this._addBoxProp(room, 2.8, -1.8, 2.3, 0.08, 0.92, 0xf8fafc, { collide: false, yOffset: 0.92 });
    this._addNpcEntity(room, {
      id: 'indigo_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
      x: 2.8,
      z: -2.7,
      yaw: 0,
      label: 'Shop with Clerk Joe',
      interactRadius: 2.8,
    });

    // PC Terminal in NE corner
    this._addComputerProp(room, 4.6, -4.0, 0x38bdf8);
    room.entities.push({
      id: 'indigo_pc',
      kind: 'pc_terminal',
      x: 4.6,
      z: -3.6,
      interactRadius: 2.3,
      label: 'Open Copolla PC Terminal',
    });

    // Decorative League Pillars flanking North League Hall archway + Champion Joe Tapestries
    for (const side of [-1, 1]) {
      this._addCylProp(room, side * 1.4, -4.3, 0.34, 0.38, 2.2, 0xeab308, {
        collide: true,
        radius: 0.42,
        metalness: 0.45,
      });
      buildJoeGuardianBust(room.group, side * 1.4, 2.2, -4.3, getStdMat(0xeab308, 0.4, 0.5), { scale: 0.8, portraitKey: 'lance_joe' });
      const tap = createFramedJoePortrait(side < 0 ? 'indigo_league' : 'hall_of_fame', { scale: 0.92 });
      tap.position.set(side * 3.2, 1.65, -5.32);
      room.group.add(tap);
    }

    // North Warp into Indigo League (gated by badgeCount >= 8)
    this._addExitOrStairMat(room, 0, -4.4, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'indigo_league',
      spawnKey: 'default',
      requiresBadges: 8,
    });

    // South Exit Mat back to Indigo Plateau overworld
    this._addExitOrStairMat(room, 0, 4.74, {
      exitToOverworld: 'indigo_lobby',
    });

    // League Reception Guard
    this._addStoryNpc(room, {
      id: 'indigo_reception_guard',
      name: 'League Reception Guard',
      modelUrl: '/models/npcs/gate_guard.glb',
      x: -2.4,
      z: 1.6,
      yaw: 0.45,
      dialogue: [
        'Welcome to Indigo Plateau, Challenger {PLAYER}! Beyond those golden pillars await the Elite Four and the Indigo Champion.',
        'Heal your team with Nurse Joe and stock up on Full Restores and Revives before stepping through!',
      ],
    });
  },

  _buildIndigoLeague(idx) {
    const room = this._createRoomShell('indigo_league', idx, 'INDIGO PLATEAU · COPOLLAMON LEAGUE', 6.2, 11.5, {
      floorTex: createCheckeredFloorTexture('#f8fafc', '#e2e8f0', 12),
      wallColor: 0xf1f5f9,
      trimColor: 0xeab308,
    });
    room.spawns = {
      default: { x: 0, z: 9.5, yaw: Math.PI },
    };

    // Grand marble & gold royal runner from entrance to Champion podium
    this._addRug(room, 0, 0.2, 3.6, 19.6, 0x991b1b, 0xfacc15);

    // Golden Champion podium & royal throne backdrop at north end
    this._addBoxProp(room, 0, -9.2, 4.4, 0.24, 2.8, 0xd97706, { collide: false });
    this._addBoxProp(room, 0, -9.2, 3.4, 0.12, 2.0, 0xfacc15, { collide: false, yOffset: 0.24 });
    this._addBoxProp(room, 0, -10.8, 2.2, 2.4, 0.65, 0x78350f);
    this._addBoxProp(room, 0, -10.55, 1.6, 1.7, 0.25, 0xfacc15, { collide: false, yOffset: 0.35 });
    this._addDecor(room, getBoxGeo(2.36, 0.18, 0.76), getStdMat(0xeab308, 0.42, 0.55), 0, 2.45, -10.8);
    for (const side of [-1, 1]) {
      this._addDecor(room, getBoxGeo(0.28, 0.72, 0.72), getStdMat(0x92400e, 0.68), side * 0.96, 0.66, -10.45);
    }

    // Side marble pillars with glowing golden League braziers & Joe-head guardian busts
    for (const pz of [7.0, 3.5, 0.0, -3.5, -7.0]) {
      for (const side of [-1, 1]) {
        const px = side * 4.6;
        room.boxes.push({ x: px, z: pz, hw: 1.05 * 0.5, hd: 1.05 * 0.5 });
        this._addDecor(room, getBoxGeo(1.16, 0.24, 1.16), getStdMat(0x94a3b8, 0.7), px, 0.12, pz);
        this._addDecor(room, getCylGeo(0.46, 0.52, 2.0, 8), getStdMat(0xcbd5e1, 0.62), px, 1.16, pz);
        this._addDecor(room, getCylGeo(0.62, 0.48, 0.26, 8), getStdMat(0xeab308, 0.38, 0.6), px, 2.24, pz);
        if (pz === 7.0 || pz === -7.0) {
          buildJoeGuardianBust(room.group, px, 2.36, pz, getStdMat(0xeab308, 0.38, 0.55), { scale: 0.92, portraitKey: pz === 7.0 ? 'lorelei_joe' : 'lance_joe' });
        } else {
          const flame = new THREE.Mesh(
            getSphereGeo(0.28, 10, 8),
            getEmissiveMat(0xfef08a, 0xf59e0b, 0.65, { roughness: 0.2, metalness: 0.15 })
          );
          flame.position.set(px, 2.54, pz);
          room.group.add(flame);
          this._glowMeshes.push({ roomId: room.id, mesh: flame });
        }
      }
    }
    for (const side of [-1, 1]) {
      const tap = createFramedJoePortrait(side < 0 ? 'indigo_league' : 'rival_joe', { scale: 1.0 });
      tap.position.set(side * 2.8, 1.85, -11.42);
      room.group.add(tap);
    }

    // Sequential Elite Four chamber partitions & barriers (Lorelei -> Bruno -> Agatha -> Lance -> Champion)
    const chamberGates = [
      { trainerId: 'e4_lorelei', z: 3.75, color: 0x38bdf8 },
      { trainerId: 'e4_bruno', z: 0.25, color: 0xf97316 },
      { trainerId: 'e4_agatha', z: -3.25, color: 0xa855f7 },
      { trainerId: 'e4_lance', z: -6.75, color: 0xef4444 },
    ];
    for (const g of chamberGates) {
      for (const side of [-1, 1]) {
        this._addBoxProp(room, side * 3.9, g.z, 4.6, 1.8, 0.3, 0x94a3b8);
      }
      this._addLaserBarrier(room, 0, g.z, 3.2, 0.28, g.color, () =>
        this.state.defeatedTrainers.has(g.trainerId)
      );
    }

    // 4 Elite Four + Champion Rival arranged south -> north
    const leagueTrainers = [
      { id: 'e4_lorelei', x: 0, z: 5.5, yaw: 0, name: 'Lorelei Joe', modelUrl: '/models/npcs/lorelei_joe.glb' },
      { id: 'e4_bruno', x: 0, z: 2.0, yaw: 0, name: 'Bruno Joe', modelUrl: '/models/npcs/bruno_joe.glb' },
      { id: 'e4_agatha', x: 0, z: -1.5, yaw: 0, name: 'Agatha Joe', modelUrl: '/models/npcs/agatha_joe.glb' },
      { id: 'e4_lance', x: 0, z: -5.0, yaw: 0, name: 'Lance Joe', modelUrl: '/models/npcs/lance_joe.glb' },
      { id: 'champion_rival', x: 0, z: -9.2, yaw: 0, name: 'Champion {RIVAL}', modelUrl: '/models/npcs/rival.glb' },
    ];
    for (const lt of leagueTrainers) {
      this._addTrainerById(
        room,
        lt.id,
        { x: lt.x, z: lt.z, yaw: lt.yaw, interactRadius: 2.6 },
        {
          name: lt.name,
          title: lt.id === 'champion_rival' ? 'Indigo Champion' : 'Elite Four',
          modelUrl: lt.modelUrl,
        }
      );
    }

    // South Exit Mat back to Indigo Lobby
    this._addExitOrStairMat(room, 0, 10.84, {
      warpTo: 'indigo_lobby',
      spawnKey: 'from_league',
    });
  },
};
