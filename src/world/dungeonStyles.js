import { buildFacetedRockGeo } from './interiorStyles.js';
import { getStdMat } from './dungeonStyles/core.js';
import { texForestTurf, texForestDirtTrail, texCavernStone, texCavernPath, texShipPlanks, texArchitecturalTile, texPaneledWall, texRippledWater, texExitMat, texRoyalCarpet, texShipCarpetRunner } from './dungeonStyles/textures.js';
export { getStdMat, getEmissiveMat, sharedDungeonGeo, mergePartGeometries } from './dungeonStyles/core.js';
export { getTallGrassTuftGeo, getPineCrownGeo, getOakCrownGeo, getCrystalClusterGeo, getPropGeometries, createDiaryOfDrJoeProp, JOE_GRAVESTONE_EPITAPHS } from './dungeonStyles/propGeometries.js';

export { buildFacetedRockGeo };

// ============================================================================
// Palette & Sub-Palette Definitions (8 Tilesets + 10 Complex Sub-Palettes)
// ============================================================================

const CAVERN_SUB_STYLES = {
  seafoam_islands: {
    floorVariant: 'seafoam_ice',
    floorCfg: {
      base: '#9fd7f5',
      chips: ['#bce6fc', '#dff4ff', '#8bc7ea'],
      stroke: 'rgba(14, 116, 144, 0.34)',
      specks: ['#ffffff', '#38bdf8'],
    },
    pathCfg: {
      grout: '#64a3c7',
      slabs: ['#e0f4ff', '#d0ecfc', '#eef9ff', '#c5e7fa'],
      hi: '#ffffff',
      lo: '#7dd3fc',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xeef9ff,
    wall: 0x4b7494,
    wallCap: 0x2f4d66,
    wallDeep: 0x1e3447,
    curb: 0x1c3547,
    accent: 0x7dd3fc,
    accentEmissive: 0x0284c7,
    water: 0x0284c7,
    waterFoam: 0xbae6fd,
    propA: 0x6497b1,
    propB: 0xbae6fd,
    stair: 0xcbeafe,
    skirt: 0x0b1f2e,
    biomeFeature: 'frost_crystal',
  },
  cerulean_cave: {
    floorVariant: 'cerulean_slate',
    floorCfg: {
      base: '#3b325c',
      chips: ['#4a3f75', '#30274d', '#584b8a'],
      stroke: 'rgba(15, 10, 38, 0.46)',
      specks: ['#c4b5fd', '#1e1b4b'],
    },
    pathCfg: {
      grout: '#241c42',
      slabs: ['#7666b3', '#6a5aa6', '#8170bf', '#605299'],
      hi: '#c4b5fd',
      lo: '#3730a3',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf1ebff,
    wall: 0x46356b,
    wallCap: 0x2c2047,
    wallDeep: 0x181029,
    curb: 0x1f1636,
    accent: 0xc4b5fd,
    accentEmissive: 0x7c3aed,
    water: 0x25579e,
    waterFoam: 0xc4b5fd,
    propA: 0x564485,
    propB: 0xc4b5fd,
    stair: 0xa795d4,
    skirt: 0x0d0919,
    biomeFeature: 'amethyst_crystal',
  },
  mt_moon: {
    floorVariant: 'mt_moon_slate',
    floorCfg: {
      base: '#717b8c',
      chips: ['#838fa3', '#606a7a', '#909cb0'],
      stroke: 'rgba(30, 41, 59, 0.36)',
      specks: ['#cbd5e1', '#334155'],
    },
    pathCfg: {
      grout: '#475569',
      slabs: ['#a5b0c2', '#97a3b6', '#b1bccd', '#8e9bad'],
      hi: '#e2e8f0',
      lo: '#64748b',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf3f5f8,
    wall: 0x525e70,
    wallCap: 0x36404f,
    wallDeep: 0x222936,
    curb: 0x27303d,
    accent: 0xbfdbfe,
    accentEmissive: 0x3b82f6,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x64748b,
    propB: 0x93c5fd,
    stair: 0xb0bac9,
    skirt: 0x121822,
    biomeFeature: 'moonstone_crystal',
  },
  victory_road: {
    floorVariant: 'victory_sandstone',
    floorCfg: {
      base: '#8a7661',
      chips: ['#9c8770', '#786552', '#ab957d'],
      stroke: 'rgba(41, 29, 18, 0.38)',
      specks: ['#d6c3ac', '#452b16'],
    },
    pathCfg: {
      grout: '#594838',
      slabs: ['#b89f82', '#ab9275', '#c4aa8c', '#a3896d'],
      hi: '#e7d5be',
      lo: '#786149',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xfaf2e8,
    wall: 0x695542,
    wallCap: 0x47382b,
    wallDeep: 0x2b2118,
    curb: 0x362a1f,
    accent: 0xf59e0b,
    accentEmissive: 0xd97706,
    water: 0x1d5f94,
    waterFoam: 0x93c5fd,
    propA: 0x806a54,
    propB: 0xf59e0b,
    stair: 0xc2aa8e,
    skirt: 0x1a130e,
    biomeFeature: 'sandstone_brazier',
  },
  rock_tunnel: {
    floorVariant: 'rock_tunnel_slate',
    floorCfg: {
      base: '#3e4654',
      chips: ['#4c5566', '#333a47', '#586275'],
      stroke: 'rgba(15, 23, 42, 0.48)',
      specks: ['#94a3b8', '#1e293b'],
    },
    pathCfg: {
      grout: '#1f2630',
      slabs: ['#667285', '#5a6578', '#707d91', '#515c6e'],
      hi: '#94a3b8',
      lo: '#334155',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf0f4f8,
    wall: 0x2e3540,
    wallCap: 0x1c2129,
    wallDeep: 0x11151c,
    curb: 0x181c24,
    accent: 0x64748b,
    accentEmissive: null,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x475569,
    propB: 0x64748b,
    stair: 0x8995a8,
    skirt: 0x0b0e14,
    biomeFeature: 'slate_spire',
  },
  digletts_cave: {
    floorVariant: 'digletts_earth',
    floorCfg: {
      base: '#7e4e2d',
      chips: ['#8f5a35', '#6b4022', '#9e653d'],
      stroke: 'rgba(46, 20, 4, 0.40)',
      specks: ['#c98f61', '#3b1c07'],
    },
    pathCfg: {
      grout: '#523017',
      slabs: ['#b37c4d', '#a66f42', '#bf8758', '#99653a'],
      hi: '#deb083',
      lo: '#6e4322',
    },
    floorTintA: 0xffffff,
    floorTintB: 0xf8eee4,
    wall: 0x5c361c,
    wallCap: 0x3d2210,
    wallDeep: 0x261409,
    curb: 0x2e190c,
    accent: 0xb45309,
    accentEmissive: null,
    water: 0x1e5c9e,
    waterFoam: 0x93c5fd,
    propA: 0x734424,
    propB: 0x92400e,
    stair: 0xb58156,
    skirt: 0x170d06,
    biomeFeature: 'earth_root',
  },
};

const FACILITY_SUB_STYLES = {
  power_plant: {
    floorCfg: {
      grout: '#4b5360',
      shades: ['#737c8a', '#6a7380', '#7c8594', '#6f7885'],
      hi: '#9da7b5',
      lo: '#505966',
      rivet: '#eab308',
    },
    pathCfg: {
      grout: '#5c6675',
      shades: ['#b0b9c6', '#a5aebc', '#bac2ce', '#a9b2bf'],
      hi: '#dfe6ef',
      lo: '#717b8a',
      rivet: '#facc15',
      borderAccent: '#f59e0b',
    },
    wall: 0x2d3746,
    wallPanel: 0x384457,
    wallDeep: 0x17202e,
    baseboard: 0x18202b,
    wainscot: 0xf59e0b,
    cornice: 0x94a3b8,
    curb: 0x1e293b,
    propA: 0x64748b,
    propB: 0xf59e0b,
    stair: 0xd1d5db,
    skirt: 0x0b101b,
  },
  rocket_hideout: {
    floorCfg: {
      grout: '#454f61',
      shades: ['#6d788c', '#636e82', '#768296', '#687387'],
      hi: '#98a5ba',
      lo: '#4a5568',
      rivet: '#dc2626',
    },
    pathCfg: {
      grout: '#5d687d',
      shades: ['#a5b0c4', '#9aa6ba', '#afbacc', '#9faab8'],
      hi: '#d6deeb',
      lo: '#6f7c91',
      borderAccent: '#dc2626',
    },
    wall: 0x283142,
    wallPanel: 0x323d52,
    wallDeep: 0x141923,
    baseboard: 0x171d29,
    wainscot: 0xdc2626,
    cornice: 0x94a3b8,
    curb: 0x18181b,
    propA: 0x475569,
    propB: 0xef4444,
    stair: 0xcbd5e1,
    skirt: 0x090d16,
  },
  silph_co: {
    floorCfg: {
      grout: '#5c6b7f',
      shades: ['#b0bfd1', '#a6b6c9', '#b8c7d9', '#9fb0c4'],
      hi: '#d8e2ed',
      lo: '#7f90a6',
      rivet: '#38bdf8',
    },
    pathCfg: {
      grout: '#475569',
      shades: ['#e4ecf5', '#d9e3ee', '#edf3f9', '#d2dde9'],
      hi: '#ffffff',
      lo: '#94a3b8',
      borderAccent: '#06b6d4',
    },
    wall: 0x4b5c73,
    wallPanel: 0x5c708a,
    wallDeep: 0x283445,
    baseboard: 0x1e293b,
    wainscot: 0x22d3ee,
    cornice: 0x94a3b8,
    curb: 0x334155,
    propA: 0x475569,
    propB: 0x22d3ee,
    stair: 0xe2e8f0,
    skirt: 0x111827,
  },
  pokemon_mansion: {
    floorCfg: {
      grout: '#44403c',
      shades: ['#a8a29e', '#78716c', '#9c958f', '#6e6762'],
      hi: '#d6d3d1',
      lo: '#57534e',
      cracked: true,
    },
    pathCfg: {
      grout: '#57534e',
      shades: ['#d6d3d1', '#c7c2be', '#dedad6', '#bfb9b4'],
      hi: '#f5f5f4',
      lo: '#78716c',
      cracked: true,
    },
    wall: 0x5c4b4b,
    wallPanel: 0x6b5656,
    wallDeep: 0x302626,
    baseboard: 0x2e1f1b,
    wainscot: 0x78350f,
    cornice: 0x9c958f,
    curb: 0x292524,
    propA: 0x78716c,
    propB: 0x78350f,
    stair: 0xc2b8ae,
    skirt: 0x1c1917,
    crackedWall: true,
  },
};

const _styleCache = new Map();

export function getDungeonStyle(spec, roomId) {
  const tileset = spec?.tileset || 'CAVERN';
  const complex = spec?.complex || roomId;
  const cacheKey = `${tileset}|${complex}`;
  const cached = _styleCache.get(cacheKey);
  if (cached) return cached;

  let style;

  if (tileset === 'FOREST') {
    const floorTex = texForestTurf();
    const pathTex = texForestDirtTrail();
    const waterTex = texRippledWater('forest', 0x1d6fb8, 0x93c5fd);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf1faee,
        wallCap: 0x143318,
        treeTrunk: 0x5c3416,
        treeLeafA: 0x166534,
        treeLeafB: 0x15803d,
        treeLeafC: 0x22c55e,
        treeOakA: 0x14532d,
        treeOakB: 0x166534,
        treeOakC: 0x15803d,
        curb: 0x7c5d32,
        water: 0xffffff,
        propA: 0x6b4423,
        propB: 0x78716c,
        stair: 0xa17d54,
        skirt: 0x0e1f10,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.9, metalness: 0.02, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.92, metalness: 0.02, flatShading: true, map: pathTex }),
        pathCurb: getStdMat(0x826334, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.25, metalness: 0.14, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(0x6b4f2a, { roughness: 0.88, flatShading: true }),
        forestBed: getStdMat(0x133818, { roughness: 0.94, metalness: 0.02, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.88, flatShading: true, map: pathTex }),
      },
    };
  } else if (tileset === 'CAVERN') {
    const sub = CAVERN_SUB_STYLES[complex] || CAVERN_SUB_STYLES.mt_moon;
    const floorTex = texCavernStone(sub.floorVariant, sub.floorCfg);
    const pathTex = texCavernPath(sub.floorVariant, sub.pathCfg);
    const wallTex = texPaneledWall(sub.floorVariant, sub.wall, sub.wallCap, sub.curb, false);
    const waterTex = texRippledWater(sub.floorVariant, sub.water, sub.waterFoam);
    style = {
      key: cacheKey,
      tileset,
      complex,
      biomeFeature: sub.biomeFeature,
      pal: {
        floorTintA: sub.floorTintA,
        floorTintB: sub.floorTintB,
        wall: sub.wall,
        wallCap: sub.wallCap,
        wallDeep: sub.wallDeep,
        curb: sub.curb,
        accent: sub.accent,
        accentEmissive: sub.accentEmissive,
        water: sub.water,
        propA: sub.propA,
        propB: sub.propB,
        stair: sub.stair,
        skirt: sub.skirt,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.03, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.03, flatShading: true, map: pathTex }),
        pathCurb: getStdMat(sub.curb, { roughness: 0.9, metalness: 0.03, flatShading: true }),
        wall: getStdMat(0xffffff, { roughness: 0.9, metalness: 0.03, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(sub.wallDeep, { roughness: 0.95, metalness: 0.02, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.22, metalness: 0.16, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(sub.curb, { roughness: 0.88, metalness: 0.04, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
      },
    };
  } else if (tileset === 'SHIP') {
    const floorTex = texShipPlanks('ship_deck_v2', '#d2a06c', '#c7935e', '#8c5a2b');
    const pathTex = texShipCarpetRunner();
    const wallTex = texPaneledWall('ship_v2', 0x5b321b, 0x6b3c22, 0x3a1e0e, false);
    const waterTex = texRippledWater('ship', 0x0369a1, 0xbae6fd);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xfbf6f0,
        wall: 0x5b321b,
        wallCap: 0xd97706,
        wallDeep: 0x2b170b,
        baseboard: 0xf5ebd6,
        wainscot: 0xeab308,
        cornice: 0xd97706,
        curb: 0x5b321b,
        water: 0x0369a1,
        propA: 0x854d27,
        propB: 0xcbd5e1,
        stair: 0xd9a773,
        skirt: 0x1a100a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.72, metalness: 0.04, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.86, metalness: 0.02, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.04, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x2b170b, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0xf5ebd6, { roughness: 0.76, metalness: 0.04, flatShading: true }),
        wainscot: getStdMat(0xeab308, { roughness: 0.36, metalness: 0.44, flatShading: true }),
        cornice: getStdMat(0xd97706, { roughness: 0.34, metalness: 0.48, flatShading: true }),
        water: getStdMat(0xffffff, { roughness: 0.22, metalness: 0.16, flatShading: false, map: waterTex }),
        waterCurb: getStdMat(0x523018, { roughness: 0.82, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'UNDERGROUND') {
    const floorTex = texArchitecturalTile('ug_floor', {
      grout: '#475569',
      shades: ['#94a3b8', '#8996a8', '#9aa8ba', '#818fa1'],
      hi: '#cbd5e1',
      lo: '#64748b',
      rivet: '#334155',
    });
    const pathTex = texArchitecturalTile('ug_path', {
      grout: '#334155',
      shades: ['#cbd5e1', '#bfcadd', '#d4dde8', '#b7c3d4'],
      hi: '#f1f5f9',
      lo: '#64748b',
      borderAccent: '#64748b',
    });
    const wallTex = texPaneledWall('ug', 0x3b495e, 0x47566e, 0x1e293b, false);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f6f9,
        wall: 0x3b495e,
        wallCap: 0x64748b,
        wallDeep: 0x111827,
        baseboard: 0x1e293b,
        wainscot: 0x94a3b8,
        cornice: 0x64748b,
        curb: 0x1e293b,
        propA: 0x475569,
        propB: 0x64748b,
        stair: 0xcbd5e1,
        skirt: 0x0f172a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.12, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.14, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.1, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x111827, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0x1e293b, { roughness: 0.65, metalness: 0.25, flatShading: true }),
        wainscot: getStdMat(0x94a3b8, { roughness: 0.55, metalness: 0.22, flatShading: true }),
        cornice: getStdMat(0x64748b, { roughness: 0.65, metalness: 0.22, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'CEMETERY') {
    const floorTex = texArchitecturalTile('cem_floor_v2', {
      grout: '#504666',
      shades: ['#7e7396', '#746a8c', '#867b9e', '#6f6587'],
      hi: '#a79cbe',
      lo: '#53496b',
      cracked: true,
    });
    const pathTex = texArchitecturalTile('cem_path_v2', {
      grout: '#6f6487',
      shades: ['#b8aed0', '#ada3c4', '#c2b8da', '#a69cbd'],
      hi: '#e6dff5',
      lo: '#7e7396',
      borderAccent: '#a78bfa',
    });
    const wallTex = texPaneledWall('cem_v2', 0x362a4d, 0x43355e, 0x201733, true);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf7f4fc,
        wall: 0x362a4d,
        wallCap: 0xb0a6c6,
        wallDeep: 0x161021,
        baseboard: 0x221936,
        wainscot: 0x8b7da3,
        cornice: 0xb0a6c6,
        curb: 0x241c33,
        propA: 0x8d82a3,
        propB: 0x4c4063,
        stair: 0xc2b6db,
        skirt: 0x120d1c,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.86, metalness: 0.03, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.82, metalness: 0.04, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.03, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x161021, { roughness: 0.94, flatShading: true }),
        baseboard: getStdMat(0x221936, { roughness: 0.88, flatShading: true }),
        wainscot: getStdMat(0x8b7da3, { roughness: 0.72, flatShading: true }),
        cornice: getStdMat(0xb0a6c6, { roughness: 0.78, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'LOBBY') {
    const isRocket = complex === 'rocket_hideout';
    const floorTex = texArchitecturalTile(`lobby_v2_${complex}`, {
      grout: isRocket ? '#454f61' : '#64748b',
      shades: isRocket ? ['#6d788c', '#636e82', '#768296', '#687387'] : ['#b6c4d6', '#acbbcf', '#c0cde0', '#a3b3c7'],
      hi: isRocket ? '#98a5ba' : '#e2e8f0',
      lo: isRocket ? '#4a5568' : '#7f90a6',
      borderAccent: isRocket ? '#dc2626' : '#06b6d4',
    });
    const pathTex = isRocket
      ? texArchitecturalTile('lobby_rkt_path_v2', {
          grout: '#5d687d',
          shades: ['#a5b0c4', '#9aa6ba', '#afbacc', '#9faab8'],
          hi: '#d6deeb',
          lo: '#6f7c91',
          borderAccent: '#dc2626',
        })
      : texArchitecturalTile('lobby_silph_path_v2', {
          grout: '#475569',
          shades: ['#e4ecf5', '#d9e3ee', '#edf3f9', '#d2dde9'],
          hi: '#ffffff',
          lo: '#94a3b8',
          borderAccent: '#06b6d4',
        });
    const wallTex = texPaneledWall(
      `lobby_v2_${complex}`,
      isRocket ? 0x283142 : 0x4b5c73,
      isRocket ? 0x323d52 : 0x5f7491,
      0x171d29,
      false
    );
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f7fa,
        wall: isRocket ? 0x283142 : 0x4b5c73,
        wallCap: 0x94a3b8,
        wallDeep: 0x161d29,
        baseboard: 0x171d29,
        wainscot: isRocket ? 0xdc2626 : 0x22d3ee,
        cornice: 0x94a3b8,
        curb: 0x1e293b,
        propA: 0x64748b,
        propB: isRocket ? 0xef4444 : 0x22d3ee,
        stair: 0xe2e8f0,
        skirt: 0x0f172a,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.65, metalness: 0.14, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.62, metalness: 0.16, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.78, metalness: 0.12, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x161d29, { roughness: 0.9, flatShading: true }),
        baseboard: getStdMat(0x171d29, { roughness: 0.55, metalness: 0.25, flatShading: true }),
        wainscot: getStdMat(isRocket ? 0xdc2626 : 0x22d3ee, { roughness: 0.4, metalness: 0.2, flatShading: true }),
        cornice: getStdMat(0x94a3b8, { roughness: 0.52, metalness: 0.28, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else if (tileset === 'INTERIOR') {
    const floorTex = texArchitecturalTile('interior_exec', {
      grout: '#9c8c78',
      shades: ['#e8e3d9', '#ded8cc', '#eeeae1', '#d6cfc2'],
      hi: '#faf7f2',
      lo: '#b8ae9c',
    });
    const pathTex = texArchitecturalTile('interior_runner', {
      grout: '#7f1d1d',
      shades: ['#b91c1c', '#a81919', '#c42121', '#9e1717'],
      hi: '#ef4444',
      lo: '#7f1d1d',
      borderAccent: '#facc15',
    });
    const wallTex = texPaneledWall('interior', 0x5d6470, 0x6f7785, 0x3f454f, false);
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf7f5f0,
        wall: 0x5d6470,
        wallCap: 0x94a3b8,
        wallDeep: 0x272b33,
        baseboard: 0x78350f,
        wainscot: 0xb45309,
        cornice: 0x94a3b8,
        curb: 0x3f454f,
        propA: 0x92400e,
        propB: 0x475569,
        stair: 0xc27834,
        skirt: 0x1c1d24,
      },
      mats: {
        floor: getStdMat(0xffffff, { roughness: 0.76, metalness: 0.04, flatShading: true, map: floorTex }),
        path: getStdMat(0xffffff, { roughness: 0.84, metalness: 0.02, flatShading: true, map: pathTex }),
        wall: getStdMat(0xffffff, { roughness: 0.8, metalness: 0.04, flatShading: true, map: wallTex }),
        wallDeep: getStdMat(0x272b33, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(0x78350f, { roughness: 0.78, flatShading: true }),
        wainscot: getStdMat(0xb45309, { roughness: 0.72, flatShading: true }),
        cornice: getStdMat(0x94a3b8, { roughness: 0.62, metalness: 0.16, flatShading: true }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  } else {
    // FACILITY (power_plant, rocket_hideout, silph_co, pokemon_mansion)
    const sub = FACILITY_SUB_STYLES[complex] || FACILITY_SUB_STYLES.silph_co;
    const floorTex = texArchitecturalTile(`fac_fl_v2_${complex}`, sub.floorCfg);
    const pathTex = texArchitecturalTile(`fac_pt_v2_${complex}`, sub.pathCfg);
    const wallTex = texPaneledWall(`fac_v2_${complex}`, sub.wall, sub.wallPanel, sub.baseboard, Boolean(sub.crackedWall));
    style = {
      key: cacheKey,
      tileset,
      complex,
      pal: {
        floorTintA: 0xffffff,
        floorTintB: 0xf4f6f8,
        wall: sub.wall,
        wallCap: sub.cornice,
        wallDeep: sub.wallDeep,
        baseboard: sub.baseboard,
        wainscot: sub.wainscot,
        cornice: sub.cornice,
        curb: sub.curb,
        propA: sub.propA,
        propB: sub.propB,
        stair: sub.stair,
        skirt: sub.skirt,
      },
      mats: {
        floor: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.88 : 0.72,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.16,
          flatShading: true,
          map: floorTex,
        }),
        path: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.85 : 0.68,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.18,
          flatShading: true,
          map: pathTex,
        }),
        wall: getStdMat(0xffffff, {
          roughness: complex === 'pokemon_mansion' ? 0.88 : 0.76,
          metalness: complex === 'pokemon_mansion' ? 0.04 : 0.14,
          flatShading: true,
          map: wallTex,
        }),
        wallDeep: getStdMat(sub.wallDeep, { roughness: 0.92, flatShading: true }),
        baseboard: getStdMat(sub.baseboard, { roughness: 0.65, metalness: 0.2, flatShading: true }),
        wainscot: getStdMat(sub.wainscot, { roughness: 0.48, metalness: 0.22, flatShading: true }),
        cornice: getStdMat(sub.cornice, {
          roughness: complex === 'pokemon_mansion' ? 0.76 : 0.52,
          metalness: complex === 'pokemon_mansion' ? 0.06 : 0.28,
          flatShading: true,
        }),
        exitMat: getStdMat(0xffffff, { roughness: 0.72, flatShading: true, map: texExitMat() }),
        carpet: getStdMat(0xffffff, { roughness: 0.88, metalness: 0.02, flatShading: true, map: texRoyalCarpet() }),
        carpetTrim: getStdMat(0xeab308, { roughness: 0.42, metalness: 0.35, flatShading: true }),
      },
    };
  }

  _styleCache.set(cacheKey, style);
  return style;
}
