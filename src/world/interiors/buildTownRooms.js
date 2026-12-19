/**
 * InteriorManager methods — Builders for the starting-town rooms and shared town services: bedroom, house, Prof lab,
 * Joe Center, Joe Mart, Joe Corner, and the rival house.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getEmissiveMat,
  createCheckeredFloorTexture,
  createWoodFloorTexture,
  createFramedJoePortrait,
  createJoeOsScreenTexture,
  createJoeFloorCrestMesh,
} from '../interiorStyles.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { NPCS, TRAINERS, getBoxGeo, getCylGeo, getSphereGeo, createAlertSprite } from './shared.js';

export const townRoomBuilderMethods = {
  _buildBedroom2F(idx) {
    const room = this._createRoomShell('bedroom_2f', idx, "{PLAYER}'S ROOM 2F", 4.6, 4.0, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfef9ef,
      trimColor: 0xb45309,
      floorCutout: { x0: 3.4, x1: 4.54, z0: -3.18, z1: -2.02 },
    });
    room.spawns = {
      default: { x: 0, z: 0.4, yaw: 0 },
      stairs: { x: 2.2, z: -2.6, yaw: -Math.PI * 0.5 },
    };

    // Center rug
    this._addRug(room, 0, 0.4, 3.2, 2.4, 0xdc2626, 0xfde68a);

    // Detailed Bed in NW corner
    this._addBedProp(room, -3.3, -2.5, 0xef4444);

    // Desk + PC
    this._addComputerProp(room, -1.2, -3.2, 0x38bdf8);
    room.entities.push({
      id: 'bedroom_pc',
      kind: 'bedroom_pc',
      x: -1.2,
      z: -2.75,
      interactRadius: 2.1,
      label: "Check {PLAYER}'s PC",
    });

    // TV + SNES
    this._addTvProp(room, 1.1, -3.2);
    room.entities.push({
      id: 'bedroom_tv',
      kind: 'bedroom_tv',
      x: 1.1,
      z: -2.85,
      interactRadius: 2.1,
      label: 'Check Retro Console & TV',
    });

    // Detailed Potted plant in SW corner
    this._addPottedPlant(room, -3.6, 2.8);

    // Bedside starter Potion orb
    this._addInteriorItemOrb(room, {
      id: 'bedroom_pc_potion',
      x: -2.0,
      z: -1.6,
      storyFlag: 'bedroom_pc_potion',
      itemId: 'potion',
      qty: 1,
      name: 'Potion',
      dialogue: [
        'You found a spare POTION tucked beside your bed! Put it in your Bag!',
      ],
    });

    // Stairs Down to 1F
    this._addExitOrStairMat(room, 3.4, -2.6, {
      isStairs: true,
      stairsUp: false,
      warpTo: 'house_1f',
      spawnKey: 'stairs',
    });
  },

  _buildHouse1F(idx) {
    const room = this._createRoomShell('house_1f', idx, "{PLAYER}'S HOUSE 1F", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfdf6e3,
      trimColor: 0x92400e,
    });
    room.spawns = {
      default: { x: 0, z: 2.4, yaw: Math.PI },
      stairs: { x: 2.4, z: -3.0, yaw: -Math.PI * 0.5 },
    };

    // Living rug + Detailed Dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.8, 0x2563eb, 0xfef3c7);
    this._addDiningSet(room, 0, -0.3, { hasRunner: true });

    // Kitchenette / TV north wall
    this._addBookshelf(room, -3.6, -3.7, 1.7);
    this._addTvProp(room, 0, -3.7);

    // Mama Joe NPC
    this._addNpcEntity(room, {
      id: 'mom',
      kind: 'mom',
      npc: NPCS.mom,
      x: -2.5,
      z: -1.1,
      yaw: 0.45,
      label: 'Talk to Mama Joe (Heal Party)',
      interactRadius: 2.5,
    });

    // Stairs Up to 2F
    this._addExitOrStairMat(room, 3.8, -3.0, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'bedroom_2f',
      spawnKey: 'stairs',
    });

    // South Exit Mat to Copolla Town
    this._addExitOrStairMat(room, 0, 3.74, {
      exitToOverworld: 'house_1f',
    });
  },

  _buildProfLab(idx) {
    const room = this._createRoomShell('prof_lab', idx, "PROF. JOE'S LAB", 6.2, 5.8, {
      floorTex: createCheckeredFloorTexture('#e2e8f0', '#cbd5e1', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: 0, z: 3.6, yaw: Math.PI },
    };

    // Bookshelves & Lab Research PC
    this._addBookshelf(room, -4.4, -5.0, 2.0);
    this._addBookshelf(room, 4.4, -5.0, 2.0);
    this._addComputerProp(room, -4.3, -2.5, 0x22d3ee);
    room.entities.push({
      id: 'lab_pc',
      kind: 'npc',
      x: -4.3,
      z: -1.95,
      interactRadius: 2.2,
      label: 'Inspect Lab Research PC',
      npc: {
        id: 'lab_pc',
        name: 'Lab Research PC',
        dialogue: [
          "There's an e-mail message on Prof. Joe's screen!",
          '"Calling all Copollamon Trainers! The elite Trainers of the Copollamon League await at Indigo Plateau!"',
        ],
      },
    });

    // Flush North-wall diagnostic specimen monitor behind Prof. Joe (non-colliding)
    this._addDecor(room, getBoxGeo(2.1, 1.05, 0.08), getStdMat(0x334155, 0.65), 0, 1.75, -5.72);
    const labOsTex = createJoeOsScreenTexture('#0ea5e9');
    const labDiag = new THREE.Mesh(
      getBoxGeo(1.85, 0.82, 0.03),
      getStdMat(0xffffff, {
        map: labOsTex,
        emissive: 0x0ea5e9,
        emissiveMap: labOsTex,
        emissiveIntensity: 0.68,
        flatShading: false,
      })
    );
    labDiag.position.set(0, 1.34 + 0.82 * 0.5, -5.67);
    room.group.add(labDiag);
    this._glowMeshes.push({ roomId: room.id, mesh: labDiag });

    // Framed "FOUNDER: PROF. JOE" portrait on north wall
    const profPortrait = createFramedJoePortrait('prof_joe', { scale: 0.96 });
    profPortrait.position.set(-2.5, 1.55, -5.72);
    room.group.add(profPortrait);

    // Center lab runner rug
    this._addRug(room, 0, 1.4, 2.6, 5.2, 0x0ea5e9, 0xe0f2fe);

    // Prof. Joe
    this._addNpcEntity(room, {
      id: 'prof_copolla',
      kind: 'professor',
      npc: NPCS.prof_copolla,
      x: 0,
      z: -3.8,
      yaw: 0,
      label: 'Talk to Prof. Joe',
      interactRadius: 2.8,
      checkVisible: () =>
        Boolean(
          this.state.hasStarter ||
            this.state.storyFlags.has('oak_lab_escort_done') ||
            this._labOakArriving
        ),
    });

    // Detailed Starter Table with 3 interactive 3D Joeballs (preserve exact 2.8 x 1.15 collision box)
    room.boxes.push({ x: 2.4, z: -2.0, hw: 2.8 * 0.5, hd: 1.15 * 0.5 });
    const tableBody = getStdMat(0xe2e8f0, 0.62);
    const tableTop = getStdMat(0x475569, 0.58);
    const legMat = getStdMat(0x64748b, 0.45, 0.55);
    this._addDecor(room, getBoxGeo(2.9, 0.08, 1.24), tableTop, 2.4, 0.8, -2.0);
    this._addDecor(room, getBoxGeo(2.74, 0.14, 1.08), tableBody, 2.4, 0.69, -2.0);
    this._addDecor(room, getBoxGeo(2.6, 0.05, 0.62), legMat, 2.4, 0.22, -2.0);
    for (const sx of [-1.24, 1.24]) {
      for (const sz of [-0.46, 0.46]) {
        this._addDecor(room, getBoxGeo(0.1, 0.68, 0.1), legMat, 2.4 + sx, 0.34, -2.0 + sz);
      }
    }
    // Small research clipboard on front corner of starter table
    this._addDecor(room, getBoxGeo(0.24, 0.025, 0.32), getStdMat(0x92400e, 0.72), 1.15, 0.85, -1.62, {
      rotY: 0.22,
    });
    this._addDecor(room, getBoxGeo(0.19, 0.012, 0.24), getStdMat(0xf8fafc, 0.85), 1.15, 0.865, -1.62, {
      rotY: 0.22,
      castShadow: false,
    });

    const starters = [
      { speciesId: 'bulbajoe', speciesLabel: 'Bulbajoe', x: 1.55, z: -2.0, fallback: 0x22c55e },
      { speciesId: 'pyrojoe', speciesLabel: 'Charjoe', x: 2.4, z: -2.0, fallback: 0xef4444 },
      { speciesId: 'aquajoe', speciesLabel: 'Squirtjoe', x: 3.25, z: -2.0, fallback: 0x3b82f6 },
    ];
    for (const s of starters) {
      // Colored specimen cradle ring beneath each starter Joeball
      this._addDecor(room, getCylGeo(0.24, 0.28, 0.04, 14), getStdMat(s.fallback, 0.5), s.x, 0.855, s.z);
      this._addDecor(room, getCylGeo(0.19, 0.19, 0.045, 14), getStdMat(0x1e293b, 0.7), s.x, 0.86, s.z);

      const ballEnt = {
        id: `ball_${s.speciesId}`,
        kind: 'starter_ball',
        speciesId: s.speciesId,
        speciesLabel: s.speciesLabel,
        inst: null,
        x: s.x,
        z: s.z,
        interactRadius: 2.0,
      };
      room.entities.push(ballEnt);
      this._starterBalls.push(ballEnt);

      const pBall = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: s.fallback,
      }).then((ballInst) => {
        ballEnt.inst = ballInst;
        ballInst.root.position.set(s.x, 0.84, s.z);
        if (!this.state.hasStarter) {
          ballInst.root.visible = true;
        } else if (s.speciesId === this.state.starterId) {
          ballInst.root.visible = false;
        } else if (s.speciesId === this.state.rivalStarterId) {
          ballInst.root.visible = !this.state.labRivalDone && !this._rivalBallPicked;
        } else {
          ballInst.root.visible = true;
        }
        room.group.add(ballInst.root);
      });
      room._pendingModels?.push(pBall);
    }

    // Rival in Lab (visible only before labRivalDone)
    const rivalAlertSprite = createAlertSprite();
    rivalAlertSprite.position.set(0, 2.15, 0);

    const rivalObstacleRef = {
      x: -2.2,
      z: 1.4,
      radius: 0.54,
      checkVisible: () => !this.state.labRivalDone,
    };
    room.circles.push(rivalObstacleRef);

    this._rivalLabEntity = {
      id: 'rival_lab',
      kind: 'rival_lab_npc',
      inst: null,
      alertSprite: rivalAlertSprite,
      obstacleRef: rivalObstacleRef,
      x: -2.2,
      z: 1.4,
      yaw: 0.45,
      interactRadius: 2.5,
      checkVisible: () => !this.state.labRivalDone || Boolean(this._rivalLabDeparting),
    };
    room.entities.push(this._rivalLabEntity);

    const pRival = instantiateModel(TRAINERS.rival_lab?.modelUrl || '/models/npcs/rival.glb', {
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    }).then((rivalInst) => {
      const rival = this._rivalLabEntity;
      rival.inst = rivalInst;
      rivalInst.root.position.set(rival.x, 0, rival.z);
      rivalInst.root.rotation.y = rival.yaw;
      rivalInst.play('Idle');
      rivalInst.root.visible = !this.state.labRivalDone || Boolean(this._rivalLabDeparting);
      rivalInst.root.add(rivalAlertSprite);
      room.group.add(rivalInst.root);
    });
    room._pendingModels?.push(pRival);

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 5.14, {
      exitToOverworld: 'prof_lab',
    });

    // Lab Aides studying Joedex & Copollamon evolution
    this._addStoryNpc(room, {
      id: 'lab_aide_1',
      name: "Prof. Joe's Aide",
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -4.2,
      z: 1.2,
      yaw: Math.PI * 0.4,
      dialogue: [
        "I'm one of Prof. Joe's Lab Aides! Once you catch 10 species in your Joedex, visit my colleague in the Route 2 Gatehouse for HM05 Flash!",
      ],
    });
    this._addStoryNpc(room, {
      id: 'lab_aide_2',
      name: 'Lab Researcher Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 4.2,
      z: 1.4,
      yaw: -Math.PI * 0.4,
      dialogue: [
        'Every Copollamon in Copolla wears Prof. Joe’s serene smile! Some species evolve with Evolution Stones or a Joe-Link Cable!',
      ],
    });
  },

  _buildJoeCenter(idx) {
    const room = this._createRoomShell('joe_center', idx, 'COPOLLA JOE-CENTER', 6.2, 5.2, {
      floorTex: createCheckeredFloorTexture('#fff1f2', '#ffe4e6', 10),
      wallColor: 0xfef2f2,
      trimColor: 0xe11d48,
    });
    room.spawns = {
      default: { x: 0, z: 3.1, yaw: Math.PI },
    };

    // Joeball floor emblem rug + inlaid "J" center crest
    this._addRug(room, 0, 0.3, 2.8, 2.8, 0xf43f5e, 0xffffff);
    const centerCrest = createJoeFloorCrestMesh(1.15, 'joeball');
    centerCrest.position.set(0, 0.015, 0.3);
    room.group.add(centerCrest);

    // "EMPLOYEE OF THE MONTH: NURSE JOE" framed portrait
    const nursePortrait = createFramedJoePortrait('nurse_joe', { scale: 0.96 });
    nursePortrait.position.set(2.4, 1.52, -5.12);
    room.group.add(nursePortrait);

    // Detailed Healing Counter (preserve exact 3.6 x 0.95 collision box)
    room.boxes.push({ x: 0, z: -2.7, hw: 3.6 * 0.5, hd: 0.95 * 0.5 });
    const roseMat = getStdMat(0xf43f5e, 0.65);
    const roseTrim = getStdMat(0xe11d48, 0.68);
    const marbleTop = getStdMat(0xffffff, 0.45);
    this._addDecor(room, getBoxGeo(3.6, 0.92, 0.95), roseMat, 0, 0.46, -2.7);
    this._addDecor(room, getBoxGeo(3.72, 0.1, 1.04), marbleTop, 0, 0.95, -2.7);
    // Front paneling & Joeball emblem medallion
    for (const px of [-1.1, 1.1]) {
      this._addDecor(room, getBoxGeo(0.9, 0.56, 0.04), roseTrim, px, 0.46, -2.21);
    }
    this._addDecor(room, getCylGeo(0.24, 0.24, 0.05, 16), marbleTop, 0, 0.48, -2.21, { rotX: Math.PI * 0.5 });
    this._addDecor(room, getCylGeo(0.18, 0.18, 0.06, 16), roseTrim, 0, 0.54, -2.2, { rotX: Math.PI * 0.5 });
    this._addDecor(room, getBoxGeo(0.46, 0.04, 0.07), getStdMat(0x1e293b, 0.7), 0, 0.48, -2.19);
    // Counter intake tray
    this._addDecor(room, getBoxGeo(0.54, 0.03, 0.36), getStdMat(0xe2e8f0, 0.55), 1.05, 1.01, -2.62);

    // Detailed 6-ball Healing Machine (preserve exact 1.3 x 0.75 collision box)
    room.boxes.push({ x: -1.6, z: -4.4, hw: 1.3 * 0.5, hd: 0.75 * 0.5 });
    this._addDecor(room, getBoxGeo(1.36, 0.16, 0.82), getStdMat(0x94a3b8, 0.55), -1.6, 0.08, -4.4);
    this._addDecor(room, getBoxGeo(1.3, 0.98, 0.75), getStdMat(0xe2e8f0, 0.52), -1.6, 0.65, -4.4);
    this._addDecor(room, getBoxGeo(1.34, 0.12, 0.78), roseMat, -1.6, 1.12, -4.4);
    // Front diagnostic display on healing machine
    const healPanel = this._addBoxProp(room, -1.6, -4.01, 0.76, 0.24, 0.03, 0x38bdf8, {
      collide: false,
      emissive: 0x0284c7,
      yOffset: 0.66,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: healPanel });

    // 6 glowing Joeball healing slots & metallic trim collars
    const socketMat = getStdMat(0x475569, 0.42, 0.6);
    for (let i = 0; i < 6; i++) {
      const bx = -1.94 + (i % 3) * 0.34;
      const bz = -4.24 - Math.floor(i / 3) * 0.3;
      this._addDecor(room, getCylGeo(0.11, 0.125, 0.05, 12), socketMat, bx, 1.2, bz);
      const orb = new THREE.Mesh(
        getSphereGeo(0.085, 10, 8),
        getEmissiveMat(0xfef08a, 0xfacc15, 0.65, { roughness: 0.2, metalness: 0.15 })
      );
      orb.position.set(bx, 1.24, bz);
      room.group.add(orb);
      this._glowMeshes.push({ roomId: room.id, mesh: orb });
    }

    // Nurse Joe behind counter
    this._addNpcEntity(room, {
      id: 'nurse_joe',
      kind: 'heal',
      npc: NPCS.nurse_joe,
      x: 0,
      z: -3.7,
      yaw: 0,
      label: 'Heal Party (Nurse Joe)',
      interactRadius: 3.0,
    });

    // PC Terminal beside counter
    this._addComputerProp(room, 3.9, -3.7, 0x38bdf8);
    room.entities.push({
      id: 'pc_terminal',
      kind: 'pc_terminal',
      x: 3.9,
      z: -3.4,
      interactRadius: 2.3,
      label: 'Open Copolla PC Terminal',
    });

    // Trader Joe & Daycare Joe
    this._addNpcEntity(room, {
      id: 'trader_joe',
      kind: 'trade',
      npc: NPCS.trader_joe,
      x: -3.8,
      z: -0.2,
      yaw: Math.PI * 0.5,
      label: 'Trade with Trader Joe',
      interactRadius: 2.4,
    });
    this._addNpcEntity(room, {
      id: 'daycare_host',
      kind: 'daycare',
      npc: NPCS.daycare_host,
      x: 3.8,
      z: 0.4,
      yaw: -Math.PI * 0.5,
      label: 'Visit Joe-Daycare (Daycare Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.54, {
      exitToOverworld: 'joe_center',
    });

    // Joe-Center Visitors
    this._addStoryNpc(room, {
      id: 'joe_center_visitor_1',
      name: 'Lass Mia Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: -3.6,
      z: 2.4,
      yaw: 0.45,
      dialogue: [
        'Joe-Centers heal your entire party completely free of charge—and you can swap extra Copollamons in the PC Box anytime!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'joe_center_visitor_2',
      name: 'Traveler Arthur Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      x: 3.6,
      z: 2.6,
      yaw: -0.45,
      dialogue: [
        'Always heal up before entering dark caverns like Mt. Moon or Rock Tunnel, {PLAYER}!',
      ],
    });
  },

  _buildJoeMart(idx) {
    const room = this._createRoomShell('joe_mart', idx, 'COPOLLA JOE-MART', 5.2, 4.6, {
      floorTex: createCheckeredFloorTexture('#eff6ff', '#dbeafe', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.6, yaw: Math.PI },
    };

    // Detailed L-shaped Mart Counter (preserve exact collision boxes)
    room.boxes.push({ x: -2.2, z: -1.6, hw: 0.85 * 0.5, hd: 2.8 * 0.5 });
    room.boxes.push({ x: -3.5, z: -2.8, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });

    const martBlue = getStdMat(0x2563eb, 0.65);
    const martTrim = getStdMat(0x1d4ed8, 0.68);
    const counterTop = getStdMat(0xf8fafc, 0.48);

    this._addDecor(room, getBoxGeo(0.85, 0.9, 2.8), martBlue, -2.2, 0.45, -1.6);
    this._addDecor(room, getBoxGeo(0.95, 0.08, 2.88), counterTop, -2.2, 0.94, -1.6);
    this._addDecor(room, getBoxGeo(0.04, 0.56, 2.3), martTrim, -1.76, 0.45, -1.6);

    this._addDecor(room, getBoxGeo(2.4, 0.9, 0.85), martBlue, -3.5, 0.45, -2.8);
    this._addDecor(room, getBoxGeo(2.48, 0.08, 0.95), counterTop, -3.5, 0.94, -2.8);
    this._addDecor(room, getBoxGeo(1.6, 0.56, 0.04), martTrim, -3.3, 0.45, -2.36);

    // Cash register & scanner display on counter
    this._addDecor(room, getBoxGeo(0.42, 0.14, 0.36), getStdMat(0x334155, 0.55), -2.2, 1.05, -2.2);
    this._addDecor(room, getBoxGeo(0.32, 0.18, 0.24), getStdMat(0x475569, 0.55), -2.2, 1.18, -2.24);
    const regScreen = this._addBoxProp(room, -2.06, -2.24, 0.03, 0.1, 0.18, 0x4ade80, {
      collide: false,
      emissive: 0x22c55e,
      yOffset: 1.14,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: regScreen });

    // Clerk Joe
    this._addNpcEntity(room, {
      id: 'mart_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk,
      x: -3.4,
      z: -1.5,
      yaw: Math.PI * 0.5,
      label: 'Shop with Clerk Joe',
      interactRadius: 3.0,
    });

    // Detailed Multi-tier Product Shelves (preserve exact 2.4 x 0.85 collision boxes)
    const shelfFrame = getStdMat(0x475569, 0.68);
    const shelfDeck = getStdMat(0xe2e8f0, 0.65);
    const itemColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316];
    for (const [sx, sz] of [
      [1.8, -2.4],
      [2.6, 0.4],
    ]) {
      room.boxes.push({ x: sx, z: sz, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });
      // Kickplate base, vertical center divider & end stiles
      this._addDecor(room, getBoxGeo(2.4, 0.14, 0.85), shelfFrame, sx, 0.07, sz);
      this._addDecor(room, getBoxGeo(2.36, 1.24, 0.08), shelfFrame, sx, 0.76, sz);
      for (const side of [-1, 1]) {
        this._addDecor(room, getBoxGeo(0.1, 1.38, 0.82), shelfFrame, sx + side * 1.15, 0.76, sz);
      }
      // 3 shelf levels + top mart header sign
      for (const sy of [0.38, 0.78, 1.18]) {
        this._addDecor(room, getBoxGeo(2.26, 0.05, 0.8), shelfDeck, sx, sy, sz);
      }
      this._addDecor(room, getBoxGeo(2.44, 0.18, 0.2), martBlue, sx, 1.48, sz);

      // Merchandise bottles & boxes along both front & back faces of the shelves
      for (let tier = 0; tier < 2; tier++) {
        const ty = tier === 0 ? 0.5 : 0.9;
        for (let slot = 0; slot < 5; slot++) {
          const ix = sx - 0.82 + slot * 0.41;
          const col = itemColors[(slot + tier * 2) % itemColors.length];
          this._addDecor(room, getBoxGeo(0.24, 0.22, 0.22), getStdMat(col, 0.55), ix, ty, sz + 0.22);
          this._addDecor(room, getCylGeo(0.08, 0.08, 0.22, 8), getStdMat(itemColors[(slot + 3) % itemColors.length], 0.5), ix, ty, sz - 0.22);
        }
      }
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 3.94, {
      exitToOverworld: 'joe_mart',
    });

    // Joe-Mart Patron
    this._addStoryNpc(room, {
      id: 'joe_mart_patron',
      name: 'Shopper Elena Joe',
      modelUrl: '/models/npcs/mama_joe.glb',
      x: -2.6,
      z: 2.2,
      yaw: 0.5,
      dialogue: [
        'Don’t forget to stock up on Antidotes and Escape Ropes before exploring Viridian Forest or Mt. Moon!',
      ],
    });
  },

  _buildJoeCorner(idx) {
    const room = this._createRoomShell('joe_corner', idx, 'CELADON · JOE-CORNER ARCADE', 5.8, 4.8, {
      floorTex: createCheckeredFloorTexture('#991b1b', '#7f1d1d', 10),
      wallColor: 0x3b0764,
      trimColor: 0xfacc15,
      floorCutout: { x0: 4.3, x1: 5.44, z0: -3.18, z1: -2.02 },
    });
    room.spawns = {
      default: { x: 0, z: 2.8, yaw: Math.PI },
      from_hideout: { x: 4.3, z: -0.7, yaw: 0 },
    };

    // Gold runner carpet
    this._addRug(room, 0, 0.3, 4.6, 1.6, 0xb91c1c, 0xfacc15);

    // 4 Colorful 3D Slot Machine cabinets
    const machines = [
      { x: -2.7, z: -2.1, color: 0xef4444 },
      { x: -0.9, z: -2.1, color: 0x3b82f6 },
      { x: 0.9, z: -2.1, color: 0x22c55e },
      { x: 2.7, z: -2.1, color: 0xa855f7 },
    ];
    for (let i = 0; i < machines.length; i++) {
      const m = machines[i];
      this._addSlotMachineProp(room, m.x, m.z, m.color);
      room.entities.push({
        id: `slot_machine_${i}`,
        kind: 'slots',
        x: m.x,
        z: m.z + 0.45,
        interactRadius: 1.9,
        label: 'Play Joe-Corner Slots',
      });
    }

    // Team Joe-Rocket "WANTED: GIOVANNI JOE" Poster on NE North wall concealing secret Hideout stairs
    const secretPoster = createFramedJoePortrait('wanted_giovanni', { scale: 1.02 });
    secretPoster.position.set(4.3, 1.55, -4.74);
    room.group.add(secretPoster);
    const decoyPoster = createFramedJoePortrait('wanted_giovanni', { scale: 0.92 });
    decoyPoster.position.set(-4.3, 1.55, -4.74);
    room.group.add(decoyPoster);
    room.entities.push({
      id: 'rocket_poster',
      kind: 'rocket_poster',
      x: 4.3,
      z: -4.1,
      interactRadius: 2.2,
    });
    this._addTrainerById(room, 'corner_poster_grunt', { x: 4.3, z: -3.95, yaw: 0, interactRadius: 2.3 });

    // Hidden Secret Staircase to Rocket Hideout (revealed once poster switch pressed)
    this._addExitOrStairMat(room, 4.3, -2.6, {
      isStairs: true,
      stairsUp: false,
      warpTo: 'rocket_hideout',
      spawnKey: 'default',
      checkVisible: () => this.isRocketPosterOpened(),
    });

    // Dealer Joe
    this._addNpcEntity(room, {
      id: 'arcade_host',
      kind: 'slots',
      npc: NPCS.arcade_host,
      x: -3.8,
      z: 1.2,
      yaw: Math.PI * 0.5,
      label: 'Play Joe-Corner Slots (Dealer Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.14, {
      exitToOverworld: 'joe_corner',
    });

    // Game Corner Patrons
    this._addStoryNpc(room, {
      id: 'joe_corner_patron_1',
      name: 'Ace Gamer Devon Joe',
      modelUrl: '/models/npcs/cooltrainer_joe.glb',
      x: -1.8,
      z: 1.8,
      yaw: Math.PI,
      dialogue: [
        'Whoa, these 3-reel Slots pay out big! Rumor has it Team Rocket uses a secret poster on the back wall!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'joe_corner_patron_2',
      name: 'Biker Gus Joe',
      modelUrl: '/models/npcs/biker_joe.glb',
      x: 2.4,
      z: 2.0,
      yaw: -Math.PI * 0.75,
      dialogue: [
        'Hey kid, keep an eye on that shady Rocket Grunt by the wall—nobody guards a poster for no reason!',
      ],
    });

    // Free-coin patron story NPCs
    const coinPatrons = [
      {
        id: 'game_corner_coin_patron_1',
        name: 'Lucky Gambler Joe',
        modelUrl: '/models/npcs/gambler_joe.glb',
        x: -3.4,
        z: -0.4,
        yaw: Math.PI * 0.25,
        storyFlag: 'gc_free_coins_1',
        coinAmount: 10,
        dialogue: ['Here, take 10 coins for the slots!'],
      },
      {
        id: 'game_corner_coin_patron_2',
        name: 'High-Roller Beauty Joe',
        modelUrl: '/models/npcs/beauty_joe.glb',
        x: 1.5,
        z: -0.2,
        yaw: -Math.PI * 0.5,
        storyFlag: 'gc_free_coins_2',
        coinAmount: 20,
        dialogue: ["Today's my lucky day! Take 20 coins!"],
      },
      {
        id: 'game_corner_coin_patron_3',
        name: 'Jackpot Gentleman Joe',
        modelUrl: '/models/npcs/gentleman_joe.glb',
        x: 3.8,
        z: 2.8,
        yaw: -Math.PI * 0.75,
        storyFlag: 'gc_free_coins_3',
        coinAmount: 20,
        dialogue: ['I won big! Have 20 spare coins!'],
      },
    ];
    for (const patron of coinPatrons) {
      const ent = this._addStoryNpc(room, {
        id: patron.id,
        name: patron.name,
        modelUrl: patron.modelUrl,
        x: patron.x,
        z: patron.z,
        yaw: patron.yaw,
        storyFlag: patron.storyFlag,
        dialogue: patron.dialogue,
      });
      Object.assign(ent.storyNpc, {
        kindType: 'coin_patron',
        coinAmount: patron.coinAmount,
      });
    }
  },

  _buildRivalHouse(idx) {
    const room = this._createRoomShell('rival_house', idx, "{RIVAL}'S HOUSE", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#d8b48a', '#c8a074', '#8f6036'),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.5, yaw: Math.PI },
    };

    // Parlor rug + wooden dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.6, 0x1d4ed8, 0xfef08a);
    this._addDiningSet(room, 0, -0.3, { hasRunner: false, tableW: 1.95, chairOffset: 1.3 });

    // Kanto Town Map spread on the table + framed wall map on North wall
    this._addBoxProp(room, 0, -0.3, 1.05, 0.04, 0.74, 0xfef3c7, { collide: false, yOffset: 0.72 });
    this._addBoxProp(room, -0.1, -0.34, 0.58, 0.05, 0.42, 0x22c55e, { collide: false, yOffset: 0.73 });
    this._addBoxProp(room, 0.28, -0.18, 0.34, 0.05, 0.28, 0x38bdf8, { collide: false, yOffset: 0.73 });

    this._addBoxProp(room, 0, -4.25, 1.9, 1.15, 0.08, 0x78350f, { collide: false, yOffset: 1.05 });
    this._addBoxProp(room, 0, -4.2, 1.65, 0.92, 0.08, 0x38bdf8, { collide: false, yOffset: 1.16 });
    this._addBoxProp(room, -0.15, -4.17, 0.95, 0.62, 0.08, 0x4ade80, { collide: false, yOffset: 1.32 });

    // Bookshelves & detailed potted plants
    this._addBookshelf(room, -3.3, -3.7, 1.7);
    this._addBookshelf(room, 3.3, -3.7, 1.7);
    for (const px of [-4.0, 4.0]) {
      this._addPottedPlant(room, px, 3.2, 0.7);
    }

    const daisyData = this._getStoryNpcData('daisy_joe', {
      name: 'Daisy Joe',
      role: 'story',
      modelUrl: '/models/npcs/daisy_joe.glb',
      giftKeyItemId: 'town_map',
      storyFlag: 'got_town_map',
    });
    const daisyEnt = this._addNpcEntity(room, {
      id: 'daisy_joe',
      kind: 'story_npc',
      npc: daisyData,
      x: -1.6,
      z: -1.7,
      yaw: 0.3,
      label: daisyData.label || 'Talk to Daisy Joe (Town Map)',
      interactRadius: 2.6,
    });
    daisyEnt.storyNpc = daisyData;

    this._addExitOrStairMat(room, 0, 3.74, {
      exitToOverworld: 'rival_house',
    });
  },
};
