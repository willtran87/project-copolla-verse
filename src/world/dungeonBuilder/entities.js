/**
 * dungeonBuilder submodule: GLB attach helpers, mansion/fossil/Voltorb props, dungeon puzzles and canonical entity population.
 * Split verbatim out of dungeonBuilder.js (pure refactor); import the public API from ../dungeonBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, getEmissiveMat, createDiaryOfDrJoeProp } from '../dungeonStyles.js';
import { DUNGEON_TILES, decodeDungeonTiles } from '../../data/pokeredDungeonData.js';
import { ITEMS } from '../../data/items.js';
import {
  POKERED_ALL_INTERIOR_TRAINERS,
  POWER_PLANT_VOLTORB_TRAPS,
} from '../../data/pokeredAllTrainers.js';
import { buildFacetedStrengthBoulder } from '../interiorStyles.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import {
  S,
  KEY_ITEM_PICKUPS,
  MANSION_SWITCH_TILES,
  tileToLocal,
  tileAt,
  sharedGeo,
  pickOpenAdjacentYaw,
  findNearestWalkable,
  findPushDestination,
  getPropFacingYaw,
} from './tileUtils.js';

/**
 * Loads a real .glb into `parent` (safe fallback: if the model fails to load, the procedural
 * placeholder stays). `hide` meshes are hidden once the model is attached. The promise is
 * registered in room._pendingModels so room warm-up waits on it, like interiors.js does.
 */
function attachGlb(interiors, room, parent, url, { targetHeight = 0.4, y = 0, hide = [], fallbackColor = 0x94a3b8, onLoad = null } = {}) {
  if (!url || typeof instantiateModel !== 'function') return null;
  let p;
  try {
    p = instantiateModel(url, { targetHeight, fallbackColor })
      .then((inst) => {
        if (!inst?.root) return null;
        if (interiors.rooms && !interiors.rooms.has(room.id)) {
          inst.dispose?.();
          return null;
        }
        inst.root.position.y = y;
        parent.add(inst.root);
        for (const m of hide) if (m) m.visible = false;
        if (!Array.isArray(room._propInstances)) room._propInstances = [];
        room._propInstances.push(inst);
        if (onLoad) onLoad(inst);
        return inst;
      })
      .catch(() => null);
  } catch {
    return null;
  }
  room._pendingModels?.push(p);
  return p;
}

// Every statue switch listed for this floor in MANSION_SWITCH_TILES (all toggle the same global state).
// The first switch keeps its historic entity id `${room.id}_switch_${floorIdx}`.
function addMansionSwitches(interiors, room, spec, floorIdx) {
  const mTiles = decodeDungeonTiles(room.id);
  (MANSION_SWITCH_TILES[room.id] || []).forEach(([tx, ty], k) => {
    const sw = tileToLocal(spec, tx, ty);
    const yaw = getPropFacingYaw(mTiles, spec.w, spec.h, tx, ty, 0);
    addMansionSwitchStatue(interiors, room, sw.x, sw.z, k === 0 ? floorIdx : `${floorIdx}_${k + 1}`, yaw);
  });
}

function addMansionSwitchStatue(interiors, room, x, z, idx, yaw = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = yaw;
  room.group.add(grp);

  const plinthMat = getStdMat(0x475569, { roughness: 0.82, flatShading: true });
  const statueMat = getStdMat(0xc084fc, { roughness: 0.62, metalness: 0.08, flatShading: true });
  const btnMat = getStdMat(0xef4444, { roughness: 0.5, metalness: 0.12, flatShading: true });

  // Stepped octagonal plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.22, 8), plinthMat);
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;
  grp.add(base);
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.22, 8), plinthMat);
  base2.position.y = 0.33;
  base2.castShadow = false;
  base2.receiveShadow = true;
  grp.add(base2);

  // Procedural placeholder (hidden once the real Mewtwo statue model loads)
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), statueMat);
  torso.position.y = 0.88;
  torso.scale.set(0.95, 1.35, 0.9);
  torso.castShadow = true;
  grp.add(torso);
  attachGlb(interiors, room, grp, '/models/props/mewtwo_statue.glb', {
    targetHeight: 1.45,
    y: 0.44,
    hide: [torso],
    fallbackColor: 0xc084fc,
  });

  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), btnMat);
  btn.rotation.x = Math.PI * 0.5;
  btn.position.set(0, 0.32, 0.39);
  grp.add(btn);

  room.circles.push({ x, z, radius: 0.48 });
  room.entities.push({
    id: `${room.id}_switch_${idx}`,
    kind: 'mansion_switch',
    mesh: grp,
    x,
    z,
    interactRadius: 2.1,
    label: 'Press Secret Switch inside Statue',
  });
}

function addFossilDisplayPair(interiors, room, hx, hz, dx, dz) {
  const pedMat = getStdMat(0x57534e, { roughness: 0.86, flatShading: true });
  const pedTopMat = getStdMat(0x78716c, { roughness: 0.82, flatShading: true });
  const helixMat = getStdMat(0xd6d3d1, { roughness: 0.72, flatShading: true });
  const domeMat = getStdMat(0xa8a29e, { roughness: 0.76, flatShading: true });

  const makePedestal = (x, z, isHelix) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    room.group.add(grp);
    room._dynamicObjects.push(grp);

    // Sculpted stepped stone pedestal (3-tier octagonal drum + carved cap)
    const tiers = [
      [0.40, 0.46, 0.16, 0.08, pedMat],
      [0.30, 0.36, 0.24, 0.28, pedMat],
      [0.36, 0.30, 0.07, 0.435, pedTopMat],
    ];
    for (const [rt, rb, h, y, mat] of tiers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 8), mat);
      m.position.y = y;
      m.castShadow = false;
      m.receiveShadow = true;
      grp.add(m);
    }

    // Fossil group (kept as the cutscene-facing mesh: .visible toggles hide the whole display piece)
    const fosGrp = new THREE.Group();
    fosGrp.position.y = 0.47;
    grp.add(fosGrp);
    const fos = new THREE.Mesh(
      isHelix ? new THREE.DodecahedronGeometry(0.2, 0) : new THREE.OctahedronGeometry(0.2, 0),
      isHelix ? helixMat : domeMat
    );
    fos.position.y = 0.2;
    fos.scale.set(1.1, 0.75, 1.1);
    fos.castShadow = false;
    fosGrp.add(fos);
    attachGlb(interiors, room, fosGrp, isHelix ? '/models/items/helix_fossil.glb' : '/models/items/dome_fossil.glb', {
      targetHeight: 0.4,
      y: 0.02,
      hide: [fos],
      fallbackColor: isHelix ? 0xd6d3d1 : 0xa8a29e,
    });
    return fosGrp;
  };

  room.mtMoonHelixMesh = makePedestal(hx, hz, true);
  room.mtMoonDomeMesh = makePedestal(dx, dz, false);
}

function addPowerPlantVoltorbTraps(interiors, room, spec) {
  for (const trap of POWER_PLANT_VOLTORB_TRAPS) {
    const p = tileToLocal(spec, trap.tx, trap.ty);
    const isActive = () => !interiors.state.defeatedStatics.has(trap.id);

    const orbGrp = new THREE.Group();
    orbGrp.position.set(p.x, 0, p.z);
    orbGrp.visible = isActive();
    room.group.add(orbGrp);
    room._dynamicObjects.push(orbGrp);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.04, 14),
      getStdMat(0xe2e8f0, { roughness: 0.45, flatShading: true })
    );
    ring.position.y = 0.02;
    orbGrp.add(ring);

    const topShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      getStdMat(0xef4444, { roughness: 0.32, metalness: 0.15, flatShading: true })
    );
    topShell.position.y = 0.32;
    topShell.castShadow = false;
    orbGrp.add(topShell);

    const botShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      getStdMat(0xf8fafc, { roughness: 0.35, metalness: 0.1, flatShading: true })
    );
    botShell.position.y = 0.32;
    botShell.castShadow = false;
    orbGrp.add(botShell);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.246, 0.246, 0.045, 14),
      getStdMat(0x1e293b, { roughness: 0.45, flatShading: true })
    );
    band.position.y = 0.32;
    orbGrp.add(band);

    const button = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10),
      getEmissiveMat(0xf8fafc, 0xfacc15, 0.35, { roughness: 0.25, flatShading: true })
    );
    button.rotation.x = Math.PI * 0.5;
    button.position.set(0, 0.32, 0.23);
    orbGrp.add(button);

    // Real Joeball model (disguised Voltorb/Electrode trap); procedural shells remain as safe fallback
    attachGlb(interiors, room, orbGrp, '/models/items/joeball.glb', {
      targetHeight: 0.5,
      y: 0.07,
      hide: [topShell, botShell, band, button],
      fallbackColor: 0xef4444,
    });

    room.circles.push({
      x: p.x,
      z: p.z,
      radius: 0.36,
      checkVisible: isActive,
    });

    interiors._dynamicSyncCallbacks.push(() => {
      orbGrp.visible = isActive();
    });

    room.entities.push({
      id: trap.id,
      kind: 'static_encounter',
      staticId: trap.id,
      speciesId: trap.speciesId,
      level: trap.level,
      zone: spec.title || 'Power Plant',
      name: trap.name,
      mesh: orbGrp,
      x: p.x,
      z: p.z,
      interactRadius: 2.1,
      defeated: !isActive(),
      checkVisible: isActive,
      label: 'Inspect suspicious Joeball',
    });
  }
}

// ---------------------------------------------------------------------------
// Dungeon puzzles: Seafoam boulder drops + B4F current, Victory Road switches
// ---------------------------------------------------------------------------

/**
 * Seafoam Islands boulders that fall down holes / into the current.
 * `hole` = exact HOLE tile (pokered Seafoam*HolesCoords); `sinkInPlace` = boulder sinks into the B3F current.
 * Flags set on push (see interiors.markBoulderPushed): `seafoam_boulder_dropped_<id>`,
 * and `seafoam_b4f_current_stopped` once both B3F boulders fell.
 */
const SEAFOAM_BOULDER_DROPS = {
  seafoam_islands_boulder_1: { hole: { x: 17, y: 6 } },
  seafoam_islands_boulder_2: { hole: { x: 24, y: 6 } },
  seafoam_islands_b1f_boulder_1: { hole: { x: 18, y: 6 } },
  seafoam_islands_b1f_boulder_2: { hole: { x: 23, y: 6 } },
  seafoam_islands_b3f_boulder_5: { sinkInPlace: true },
  seafoam_islands_b3f_boulder_6: { sinkInPlace: true },
};

const SEAFOAM_B4F_CURRENT = {
  // pokered SeafoamIslandsB4F .Coords strong-current tiles
  tiles: [
    { x: 4, y: 14 },
    { x: 5, y: 14 },
  ],
  // Resting spots (water pocket just south of the B4F blockers) for the two dropped B3F boulders
  rest: [
    { id: 'seafoam_islands_b3f_boulder_5', x: 4, y: 16 },
    { id: 'seafoam_islands_b3f_boulder_6', x: 5, y: 16 },
  ],
};

/**
 * Victory Road floor switches (pokered `.SwitchCoords`) and the rock gates (ReplaceTileBlock 2x2 steps)
 * they open. Flag: `victory_road_<1f|2f|3f>_switch` (set when any boulder on that floor is pushed).
 * Gates were verified (BFS) never to cut off a warp or all boulders, so the puzzle cannot softlock.
 */
const VICTORY_ROAD_PUZZLES = {
  victory_road: { key: '1f', switches: [{ x: 17, y: 13 }], gates: [{ x: 8, y: 12 }] },
  victory_road_2f: {
    key: '2f',
    switches: [
      { x: 1, y: 16 },
      { x: 9, y: 16 },
    ],
    gates: [
      { x: 6, y: 8 },
      { x: 22, y: 14 },
    ],
  },
  victory_road_3f: { key: '3f', switches: [{ x: 3, y: 5 }], gates: [{ x: 6, y: 10 }] },
};

function buildVictoryRoadPuzzle(interiors, room, spec, cfg) {
  const flagName = `victory_road_${cfg.key}_switch`;
  const isOpen = () => interiors.state.storyFlags.has(flagName);

  for (const sw of cfg.switches) {
    const p = tileToLocal(spec, sw.x, sw.y);
    const pad = new THREE.Group();
    pad.position.set(p.x, 0, p.z);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.44, S * 0.5, 0.07, 8),
      getStdMat(0x334155, { roughness: 0.82, metalness: 0.12, flatShading: true })
    );
    base.position.y = 0.035;
    base.receiveShadow = true;
    pad.add(base);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.34, S * 0.37, 0.05, 8),
      getStdMat(0x1e293b, { roughness: 0.7, metalness: 0.2, flatShading: true })
    );
    rim.position.y = 0.085;
    pad.add(rim);
    const red = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.24, S * 0.26, 0.04, 8),
      getEmissiveMat(0xef4444, 0xef4444, 0.7, { roughness: 0.35, flatShading: true })
    );
    red.position.y = 0.12;
    const green = new THREE.Mesh(
      new THREE.CylinderGeometry(S * 0.24, S * 0.26, 0.04, 8),
      getEmissiveMat(0x22c55e, 0x22c55e, 0.8, { roughness: 0.35, flatShading: true })
    );
    green.position.y = 0.1;
    pad.add(red);
    pad.add(green);
    room.group.add(pad);
    room._dynamicObjects?.push(pad);
    const sync = () => {
      const open = isOpen();
      red.visible = !open;
      green.visible = open;
      rim.position.y = open ? 0.06 : 0.085;
    };
    sync();
    interiors._dynamicSyncCallbacks.push(sync);
  }

  const rockMat = getStdMat(0x6b6460, { roughness: 0.9, metalness: 0.03, flatShading: true });
  const rockMat2 = getStdMat(0x4b4540, { roughness: 0.92, metalness: 0.03, flatShading: true });
  const rubbleGeo = sharedGeo('vrGateRock', () => new THREE.DodecahedronGeometry(0.62, 0));
  for (const g of cfg.gates) {
    const c = tileToLocal(spec, g.x + 0.5, g.y + 0.5);
    const gate = new THREE.Group();
    gate.position.set(c.x, 0, c.z);
    const offs = [
      [-0.5, -0.5, 1.0, 1.3],
      [0.5, -0.5, 0.95, 1.15],
      [-0.5, 0.5, 0.92, 1.2],
      [0.5, 0.5, 1.02, 1.35],
      [0, 0, 0.8, 1.6],
    ];
    offs.forEach(([ox, oz, sc, ht], i) => {
      const rock = new THREE.Mesh(rubbleGeo, i % 2 ? rockMat2 : rockMat);
      rock.scale.set(sc * (S / 1.25), ht * 0.62, sc * (S / 1.25));
      rock.position.set(ox * S, ht * 0.4, oz * S);
      rock.rotation.y = i * 0.9;
      rock.castShadow = false;
      rock.receiveShadow = true;
      gate.add(rock);
    });
    room.group.add(gate);
    room._dynamicObjects?.push(gate);
    const sync = () => {
      gate.visible = !isOpen();
    };
    sync();
    interiors._dynamicSyncCallbacks.push(sync);
    room.boxes.push({ x: c.x, z: c.z, hw: S, hd: S, checkActive: () => !isOpen() });
  }
}

function buildSeafoamB4FCurrent(interiors, room, spec) {
  // Read the flag Set at call time (interiors.state.storyFlags is a live view of the store).
  const stopped = () => interiors.state.storyFlags.has('seafoam_b4f_current_stopped');

  // Rushing-water current barrier (translucent aqua column + north-pointing chevrons)
  const pts = SEAFOAM_B4F_CURRENT.tiles.map((t) => tileToLocal(spec, t.x, t.y));
  const cx = (pts[0].x + pts[pts.length - 1].x) * 0.5;
  const cz = (pts[0].z + pts[pts.length - 1].z) * 0.5;
  const cur = new THREE.Group();
  cur.position.set(cx, 0, cz);
  const waterMat = getEmissiveMat(0x7dd3fc, 0x38bdf8, 0.45, {
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
    flatShading: true,
  });
  const column = new THREE.Mesh(new THREE.BoxGeometry(S * pts.length, 0.9, S), waterMat);
  column.position.y = 0.46;
  cur.add(column);
  const chevMat = getEmissiveMat(0xe0f2fe, 0xbae6fd, 0.6, { roughness: 0.3, flatShading: true });
  const chevGeo = sharedGeo('seafoamCurrentChevron', () => {
    const g = new THREE.ConeGeometry(0.13, 0.42, 4);
    g.rotateX(-Math.PI / 2); // tip points north (-z)
    return g;
  });
  for (let i = 0; i < pts.length; i++) {
    for (let k = 0; k < 2; k++) {
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.position.set((i - (pts.length - 1) * 0.5) * S, 0.12 + k * 0.5, (k - 0.5) * 0.5);
      cur.add(ch);
    }
  }
  room.group.add(cur);
  room._dynamicObjects?.push(cur);
  interiors._glowMeshes?.push({ roomId: room.id, mesh: column });
  cur.visible = !stopped();
  interiors._dynamicSyncCallbacks.push(() => {
    cur.visible = !stopped();
  });
  room.boxes.push({
    x: cx,
    z: cz,
    hw: (S * pts.length) * 0.5,
    hd: S * 0.55,
    checkActive: () => !stopped(),
  });

  // Dropped B3F boulders resting safely beside the blockers (decor only, no collider)
  for (const r of SEAFOAM_B4F_CURRENT.rest) {
    const p = tileToLocal(spec, r.x, r.y);
    const rg = new THREE.Group();
    rg.position.set(p.x, -0.1, p.z);
    buildFacetedStrengthBoulder(rg, 0x94a3b8, 0x64748b);
    room.group.add(rg);
    room._dynamicObjects?.push(rg);
    const flag = `seafoam_boulder_dropped_${r.id}`;
    // Read the flag Set at call time (a live view of the store).
    rg.visible = Boolean(interiors.state?.storyFlags?.has?.(flag));
    interiors._dynamicSyncCallbacks.push(() => {
      rg.visible = Boolean(interiors.state?.storyFlags?.has?.(flag));
    });
  }
}

function buildDungeonPuzzles(interiors, room, spec) {
  const vr = VICTORY_ROAD_PUZZLES[room.id];
  if (vr) buildVictoryRoadPuzzle(interiors, room, spec, vr);
  if (room.id === 'seafoam_islands_b4f') buildSeafoamB4FCurrent(interiors, room, spec);
}

function populateCanonicalDungeonEntities(interiors, room, spec) {
  const { tiles, w, h } = room.tileGrid;
  const placeAt = (tx, ty) => {
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 3);
    const l = tileToLocal(spec, pt.x, pt.y);
    return { ...l, tx: pt.x, ty: pt.y, yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0) };
  };

  // Canonical items from pokered objects
  for (const item of spec.items || []) {
    const p = tileToLocal(spec, item.x, item.y);
    if (item.itemId === 'card_key') {
      // Silph Co. 5F Card Key interacts via card_key_pickup
      const grp = new THREE.Group();
      grp.position.set(p.x, 0, p.z);
      room.group.add(grp);
      room._dynamicObjects.push(grp);

      const taken = () => Boolean(interiors._silphCardKeyTaken || interiors._hasKeyItem('card_key'));
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.08, 0.34),
        getStdMat(0xf59e0b, { roughness: 0.45, metalness: 0.25, flatShading: true })
      );
      badge.position.y = 0.32;
      grp.add(badge);
      const cardRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.37, 0.05, 10),
        getStdMat(0xe2e8f0, { roughness: 0.5, metalness: 0.2, flatShading: true })
      );
      cardRing.position.y = 0.025;
      grp.add(cardRing);
      attachGlb(interiors, room, grp, '/models/items/card_key.glb', {
        targetHeight: 0.38,
        y: 0.3,
        hide: [badge],
        fallbackColor: 0xf59e0b,
      });
      grp.visible = !taken();
      interiors._dynamicSyncCallbacks.push(() => {
        grp.visible = !taken();
      });
      room.entities.push({
        id: 'silph_card_key',
        kind: 'card_key_pickup',
        mesh: grp,
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        checkVisible: () => !taken(),
        label: 'Pick up Silph Card Key',
      });
      continue;
    }

    if (KEY_ITEM_PICKUPS.has(item.itemId)) {
      const itemMeta = ITEMS[item.itemId];
      const resolvedName = itemMeta?.name || item.itemId.replace(/_/g, ' ').toUpperCase();
      const storyFlag =
        item.itemId === 'secret_key'
          ? 'has_secret_key'
          : `${item.id}_taken`;
      const isTaken = () =>
        Boolean(interiors.state.storyFlags.has(storyFlag) || interiors._hasKeyItem(item.itemId));

      const orbGrp = new THREE.Group();
      orbGrp.position.set(p.x, 0, p.z);
      orbGrp.visible = !isTaken();
      room.group.add(orbGrp);
      room._dynamicObjects.push(orbGrp);

      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.38, 0.05, 10),
        getStdMat(0xe2e8f0, { roughness: 0.5, flatShading: true })
      );
      ring.position.y = 0.025;
      orbGrp.add(ring);
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.24, 0),
        getStdMat(0xf59e0b, { roughness: 0.38, metalness: 0.25, flatShading: true })
      );
      orb.position.y = 0.36;
      orb.castShadow = false;
      orbGrp.add(orb);
      // Real key-item model hovering above the slim ring plinth (procedural gem is the fallback)
      attachGlb(interiors, room, orbGrp, `/models/items/${item.itemId}.glb`, {
        targetHeight: 0.4,
        y: 0.32,
        hide: [orb],
        fallbackColor: 0xf59e0b,
      });

      interiors._dynamicSyncCallbacks.push(() => {
        orbGrp.visible = !isTaken();
      });

      const npcData = {
        id: item.id,
        name: resolvedName,
        storyFlag,
        giftKeyItemId: item.itemId,
        dialogueSuccess: [`{PLAYER} found the ${resolvedName}! Put it in the Key Items pocket!`],
      };
      room.entities.push({
        id: item.id,
        kind: 'story_npc',
        mesh: orbGrp,
        npc: npcData,
        storyNpc: npcData,
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        label: `Pick up ${resolvedName}`,
        checkVisible: () => !isTaken(),
      });
      continue;
    }

    const ballEnt = interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
    // Swap the generic glowing sphere for the real item_orb.glb prop (visibility still follows story flags
    // because the ball group itself is toggled by the interiors sync callbacks).
    if (ballEnt?.mesh && !ballEnt.mesh.userData?.itemOrbGlb) {
      const sphere = ballEnt.mesh.children?.[1];
      attachGlb(interiors, room, ballEnt.mesh, '/models/props/item_orb.glb', {
        targetHeight: 0.46,
        y: 0.08,
        hide: sphere ? [sphere] : [],
        fallbackColor: 0xfacc15,
      });
    }
  }

  // Canonical Strength boulders (Seafoam holes / B3F current plugs and Victory Road hole drops fall away)
  const boulderClaims = new Set(
    (spec.boulders || []).flatMap((o) => [`${o.x},${o.y}`, ...(o.pushTo ? [`${o.pushTo.x},${o.pushTo.y}`] : [])])
  );
  for (const b of spec.boulders || []) {
    const start = tileToLocal(spec, b.x, b.y);
    const sf = SEAFOAM_BOULDER_DROPS[b.id];
    // `pushTo` (data) pins a hand-checked push target; otherwise pick the first free adjacent tile.
    const destTile = sf
      ? sf.hole || { x: b.x, y: b.y }
      : b.pushTo || findPushDestination(tiles, w, h, b.x, b.y, boulderClaims);
    const dest = tileToLocal(spec, destTile.x, destTile.y);
    const drops = Boolean(sf) || tileAt(tiles, w, h, destTile.x, destTile.y) === DUNGEON_TILES.HOLE;
    if (!drops) boulderClaims.add(`${destTile.x},${destTile.y}`); // a resting boulder keeps its tile
    const bEnt = interiors._addStrengthBoulder(room, b.id, start.x, start.z, dest.x, dest.z, drops ? -1.2 : 0);
    if (drops && bEnt) {
      bEnt.dropsToHole = true;
      const isGone = () =>
        interiors.state.pushedBoulders.has(b.id) || interiors.state.storyFlags.has(`pushed_${b.id}`);
      if (bEnt.mesh) {
        interiors._dynamicSyncCallbacks.push(() => {
          bEnt.mesh.visible = !isGone();
        });
      }
    }
  }

  // Room-specific canonical story entities, bosses & trainers
  switch (room.id) {
    case 'viridian_forest': {
      const p1 = placeAt(30, 33);
      const p2 = placeAt(30, 19);
      const p3 = placeAt(2, 18);
      interiors._addTrainerById(room, 'bug_catcher_vf', { x: p1.x, z: p1.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'vf_bug_2', { x: p2.x, z: p2.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'vf_bug_3', { x: p3.x, z: p3.z, yaw: Math.PI * 0.5 });
      break;
    }
    case 'mt_moon_b2f': {
      const nerd = placeAt(12, 8);
      const rocket = placeAt(11, 16);
      const hPos = tileToLocal(spec, 13, 6);
      const dPos = tileToLocal(spec, 12, 6);
      interiors._addTrainerById(room, 'super_nerd_moon', { x: nerd.x, z: nerd.z, yaw: 0 });
      interiors._addTrainerById(room, 'mtmoon_rocket', { x: rocket.x, z: rocket.z, yaw: 0 });
      addFossilDisplayPair(interiors, room, hPos.x, hPos.z, dPos.x, dPos.z);
      const fossData = interiors._getStoryNpcData('mtmoon_fossils', {
        id: 'mtmoon_fossils',
        name: 'Mt. Moon Fossils',
        kindType: 'fossil_choice',
        storyFlag: 'mtmoon_fossil_taken',
        options: [
          { choice: 'helix', label: 'Helix Fossil' },
          { choice: 'dome', label: 'Dome Fossil' },
        ],
        dialogue: ['Two ancient fossils rest atop Mt. Moon B2F. Choose one to take!'],
      });
      room.entities.push({
        id: 'mtmoon_fossils',
        kind: 'story_npc',
        npc: fossData,
        storyNpc: fossData,
        x: (hPos.x + dPos.x) * 0.5,
        z: hPos.z,
        interactRadius: 2.2,
        label: 'Inspect Ancient Fossils (Helix / Dome)',
        checkVisible: () => !interiors.state.storyFlags.has('mtmoon_fossil_taken'),
      });
      break;
    }
    case 'ss_anne_2f': {
      const rp = placeAt(36, 5);
      interiors._addTrainerById(room, 'rival_ss_anne', { x: rp.x, z: rp.z, yaw: -Math.PI * 0.5, sightRange: 4.5 });
      break;
    }
    case 'ss_anne_captains_room': {
      const cp = placeAt(4, 2);
      const capData = interiors._getStoryNpcData('ss_anne_captain', {
        id: 'ss_anne_captain',
        name: "S.S. Anne Captain Joe",
        modelUrl: '/models/npcs/sailor_joe.glb',
        storyFlag: 'got_hm01_cut',
        giftKeyItemId: 'hm01_cut',
        dialogue: [
          'Urgh... Seasick again! Thanks for rubbing my back, {PLAYER}!',
          'Please take HM01 CUT so you can slice down thorny trees across Copolla!',
        ],
      });
      interiors._addStoryNpc(room, {
        ...capData,
        modelUrl: capData.modelUrl || '/models/npcs/sailor_joe.glb',
        x: cp.x,
        z: cp.z,
        yaw: 0,
        label: "Talk to S.S. Anne Captain Joe",
      });
      break;
    }
    case 'rocket_hideout_b4f': {
      const gp = placeAt(25, 3);
      const g1 = placeAt(23, 12);
      const g2 = placeAt(26, 12);
      interiors._addTrainerById(room, 'hideout_giovanni', { x: gp.x, z: gp.z, yaw: 0 });
      interiors._addTrainerById(room, 'hideout_grunt_1', { x: g1.x, z: g1.z, yaw: 0 });
      interiors._addTrainerById(room, 'hideout_grunt_2', { x: g2.x, z: g2.z, yaw: 0 });
      break;
    }
    case 'rocket_hideout_elevator': {
      const ep = tileToLocal(spec, 1, 1);
      room.entities.push({
        id: 'rocket_hideout_elevator_panel',
        kind: 'elevator_panel',
        complex: 'rocket_hideout',
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: 'Operate Hideout Elevator Panel',
      });
      break;
    }
    case 'pokemon_tower_2f': {
      const rv = placeAt(14, 5);
      interiors._addTrainerById(room, 'rival_lavender', { x: rv.x, z: rv.z, yaw: Math.PI * 0.5, sightRange: 4.5 });
      break;
    }
    case 'pokemon_tower_5f': {
      const healer = placeAt(12, 8);
      const c1 = placeAt(17, 7);
      const c2 = placeAt(14, 3);
      interiors._addNpcEntity(room, {
        id: 'tower_healer_npc',
        modelUrl: '/models/npcs/channeler_joe.glb',
        x: healer.x,
        z: healer.z,
        yaw: -Math.PI * 0.5,
        npc: {
          id: 'tower_healer_npc',
          name: 'Channeler',
          dialogue: [
            'Step inside the purified protective zone beside me whenever your Copollamons need rest!',
          ],
        },
      });
      interiors._addTrainerById(room, 'tower_channeler', { x: c1.x, z: c1.z, yaw: -Math.PI * 0.5 });
      interiors._addTrainerById(room, 'tower_channeler_2', { x: c2.x, z: c2.z, yaw: -Math.PI * 0.5 });
      break;
    }
    case 'pokemon_tower_6f': {
      const stair7f = room.warps.find((w) => w.warpTo === 'pokemon_tower_7f');
      if (stair7f) {
        stair7f.checkActive = () => interiors.isTowerMarowakCalmed();
        const ghostTile = findNearestWalkable(tiles, w, h, stair7f.tx - 1, stair7f.ty, 2);
        const gp = tileToLocal(spec, ghostTile.x, ghostTile.y);
        const ghostMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.45, 0),
          getStdMat(0xa855f7, { roughness: 0.45, transparent: true, opacity: 0.85, flatShading: true })
        );
        ghostMesh.position.set(gp.x, 0.85, gp.z);
        ghostMesh.visible = !interiors.isTowerMarowakCalmed();
        room.group.add(ghostMesh);
        room._dynamicObjects.push(ghostMesh);
        const colRef = { x: gp.x, z: gp.z, radius: 0.58, checkVisible: () => !interiors.isTowerMarowakCalmed() };
        room.circles.push(colRef);
        interiors._dynamicSyncCallbacks.push(() => {
          ghostMesh.visible = !interiors.isTowerMarowakCalmed();
        });
        room.entities.push({
          id: 'tower_marowak',
          kind: 'tower_marowak',
          mesh: ghostMesh,
          x: gp.x,
          z: gp.z,
          interactRadius: 2.3,
          checkVisible: () => !interiors.isTowerMarowakCalmed(),
          label: 'Approach Restless Spirit',
        });
      }
      break;
    }
    case 'pokemon_tower_7f': {
      const rp = placeAt(9, 11);
      const fp = placeAt(10, 3);
      interiors._addTrainerById(room, 'tower_rocket', { x: rp.x, z: rp.z, yaw: Math.PI * 0.5 });
      const fuji = interiors._getStoryNpcData('mr_fuji_joe', {
        id: 'mr_fuji_joe',
        name: 'Mr. Fuji Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        storyFlag: 'fuji_saved',
        giftKeyItemId: 'poke_flute',
      });
      interiors._addStoryNpc(room, {
        ...fuji,
        modelUrl: fuji.modelUrl || '/models/npcs/mr_fuji.glb',
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: 'Rescue Mr. Fuji Joe',
      });
      break;
    }
    case 'silph_co_5f': {
      const sp = placeAt(8, 16);
      interiors._addTrainerById(room, 'silph_rocket', { x: sp.x, z: sp.z, yaw: Math.PI * 0.5 });
      break;
    }
    case 'silph_co_7f': {
      const lp = placeAt(1, 5);
      const rv = placeAt(3, 7);
      const laprasNpc = interiors._getStoryNpcData('silph_lapras_npc', {
        id: 'silph_lapras_npc',
        name: 'Silph Researcher Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        storyFlag: 'silph_lapras_gifted',
        giftSpeciesId: 'frostajoe',
        giftLevel: 15,
        dialogueSuccess: [
          'Take good care of this Frostajoe we kept safe from Team Rocket!',
        ],
      });
      interiors._addStoryNpc(room, {
        ...laprasNpc,
        modelUrl: laprasNpc.modelUrl || '/models/npcs/scientist_joe.glb',
        x: lp.x,
        z: lp.z,
        yaw: 0,
        label: 'Talk to Silph Researcher Joe',
      });
      interiors._addTrainerById(room, 'silph_rival', { x: rv.x, z: rv.z, yaw: Math.PI });
      break;
    }
    case 'silph_co_9f': {
      // Canonical 9F heal spot: friendly Silph nurse (pokered object_event 3,14) beside the rest bed
      const np = placeAt(3, 14);
      interiors._addNpcEntity(room, {
        id: 'silph_nurse',
        kind: 'silph_heal',
        x: np.x,
        z: np.z,
        yaw: 0,
        interactRadius: 2.6,
        label: 'Rest & Heal Party (Silph 9F)',
        npc: {
          id: 'silph_nurse',
          name: 'Silph Nurse Joe',
          role: 'heal',
          modelUrl: '/models/npcs/nurse_joe.glb',
          dialogue: [
            'You look tired! You should take a quick rest in this bed.',
            "Don't give up, {PLAYER}! Your Copollamon are good as new!",
          ],
        },
      });
      const bp = tileToLocal(spec, 5, 14);
      const bed = new THREE.Group();
      bed.position.set(bp.x, 0, bp.z);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.2, 1.08),
        getStdMat(0xe2e8f0, { roughness: 0.55, metalness: 0.2, flatShading: true })
      );
      frame.position.y = 0.2;
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.12, 0.98),
        getStdMat(0x5eead4, { roughness: 0.8, flatShading: true })
      );
      mattress.position.y = 0.36;
      const pillow = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.1, 0.22),
        getStdMat(0xf8fafc, { roughness: 0.85, flatShading: true })
      );
      pillow.position.set(0, 0.46, 0.34);
      for (const m of [frame, mattress, pillow]) {
        m.castShadow = true;
        m.receiveShadow = true;
        bed.add(m);
      }
      room.group.add(bed);
      room._dynamicObjects?.push(bed);
      break;
    }
    case 'silph_co_11f': {
      const gp = placeAt(6, 9);
      const pp = placeAt(7, 5);
      interiors._addTrainerById(room, 'silph_giovanni', { x: gp.x, z: gp.z, yaw: 0 });
      const pres = interiors._getStoryNpcData('silph_president', {
        id: 'silph_president',
        name: 'Silph President Joe',
        modelUrl: '/models/npcs/silph_president.glb',
        storyFlag: 'silph_masterball',
      });
      interiors._addStoryNpc(room, {
        ...pres,
        modelUrl: pres.modelUrl || '/models/npcs/silph_president.glb',
        x: pp.x,
        z: pp.z,
        yaw: 0,
        label: 'Talk to Silph President Joe',
      });
      break;
    }
    case 'silph_co_elevator': {
      const ep = tileToLocal(spec, 3, 0);
      room.entities.push({
        id: 'silph_co_elevator_panel',
        kind: 'elevator_panel',
        complex: 'silph_co',
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: 'Operate Silph Co. Elevator Panel',
      });
      break;
    }
    case 'pokemon_mansion': {
      const mTiles = decodeDungeonTiles(room.id);
      addMansionSwitches(interiors, room, spec, 1);
      // Readable "Diary of Dr. Joe" desk journal prop on an open nearby tile
      const diaryTile = findNearestWalkable(
        mTiles,
        spec.w,
        spec.h,
        15,
        18,
        3
      );
      const dp = tileToLocal(spec, diaryTile.x, diaryTile.y);
      const diaryGrp = createDiaryOfDrJoeProp({ withPedestal: true });
      diaryGrp.position.set(dp.x, 0, dp.z);
      room.group.add(diaryGrp);
      room.entities.push({
        id: 'mansion_diary_dr_joe_1f',
        kind: 'npc',
        x: dp.x,
        z: dp.z,
        interactRadius: 2.1,
        label: 'Read Diary of Dr. Joe',
        npc: {
          id: 'mansion_diary_dr_joe_1f',
          name: 'Diary of Dr. Joe',
          dialogue: [
            'Diary of Dr. Joe — Feb. 6: We discovered a brand-new Copollamon deep in the jungle.',
            'Feb. 10: We christened the newborn specimen Mewjoe. Surprisingly, it already has my cheekbones.',
          ],
        },
      });
      break;
    }
    case 'pokemon_mansion_2f': {
      addMansionSwitches(interiors, room, spec, 2);
      break;
    }
    case 'pokemon_mansion_3f': {
      addMansionSwitches(interiors, room, spec, 3);
      break;
    }
    case 'pokemon_mansion_b1f': {
      addMansionSwitches(interiors, room, spec, 4);
      const j = tileToLocal(spec, 16, 20);
      const journalData = interiors._getStoryNpcData('mansion_journal', {
        id: 'mansion_journal',
        name: 'Diary of Dr. Joe',
        storyFlag: 'has_secret_key',
        giftKeyItemId: 'secret_key',
      });
      const book = createDiaryOfDrJoeProp({ withPedestal: false });
      book.position.set(j.x, 0.02, j.z);
      room.group.add(book);
      room.entities.push({
        id: 'mansion_journal',
        kind: 'story_npc',
        mesh: book,
        npc: journalData,
        storyNpc: journalData,
        x: j.x,
        z: j.z,
        interactRadius: 2.0,
        label: 'Read Diary of Dr. Joe',
      });
      break;
    }
    case 'power_plant': {
      addPowerPlantVoltorbTraps(interiors, room, spec);
      break;
    }
    default:
      break;
  }

  // Spawn compiled Gen 1 dungeon trainers (deduplicated against existing room.entities)
  const existingTrainerIds = new Set(room.entities.map((e) => e.id));
  for (const tr of POKERED_ALL_INTERIOR_TRAINERS[room.id] || []) {
    if (!tr || existingTrainerIds.has(tr.id)) continue;
    existingTrainerIds.add(tr.id);
    const p = tileToLocal(spec, tr.tx, tr.ty);
    interiors._addTrainerEntity(room, tr, {
      x: p.x,
      z: p.z,
      yaw: typeof tr.yaw === 'number' ? tr.yaw : 0,
      interactRadius: 2.4,
    });
  }

  interiors._populateRoomStatics(room);
  buildDungeonPuzzles(interiors, room, spec);
}

export {
  populateCanonicalDungeonEntities,
};
