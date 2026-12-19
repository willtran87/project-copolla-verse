/**
 * pokeredInteriorBuilder submodule: canonical room population (items, boulders, trainers, NPCs, puzzles, gates).
 * Split verbatim out of pokeredInteriorBuilder.js (pure refactor); import the public API from ../pokeredInteriorBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat } from '../dungeonStyles.js';
import { TRAINERS, NPCS, GYM_GUIDES } from '../../data/trainers.js';
import { POKERED_ALL_INTERIOR_TRAINERS } from '../../data/pokeredAllTrainers.js';
import { POKERED_IN_GAME_TRADES } from '../../data/pokeredTrades.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { HERO_URLS, GYM_STATUE_PAIRS, attachRoomGlb } from '../interiorHeroProps.js';
import {
  S,
  createAlertSprite,
  interiorTileToLocal,
  tileAt,
  isWalkableBase,
  dirStrToYaw,
  pickOpenAdjacentYaw,
  findNearestWalkable,
  findPushDestination,
} from './tileUtils.js';
import { addGymStatueMesh } from './decorProps.js';
import {
  GYM_META,
  CINNABAR_QUIZZES,
  BG_EVENT_DIALOGUES,
  mapRoomTrainersToObjectEvents,
} from './entityData.js';

function populateExactInteriorEntities(interiors, room, spec, tiles, style, specialCoords) {
  const { w, h } = room.tileGrid;
  const placeAt = (tx, ty, fallbackYaw = 0) => {
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 3);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    return { ...l, tx: pt.x, ty: pt.y, yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, fallbackYaw) };
  };

  // 1. Canonical spec.items
  for (const item of spec.items || []) {
    const p = interiorTileToLocal(spec, item.x, item.y);
    interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
  }

  // 2. Canonical spec.boulders
  for (const b of spec.boulders || []) {
    const start = interiorTileToLocal(spec, b.x, b.y);
    const destTile = findPushDestination(tiles, w, h, b.x, b.y);
    const dest = interiorTileToLocal(spec, destTile.x, destTile.y);
    interiors._addStrengthBoulder(room, b.id, start.x, start.z, dest.x, dest.z, 0);
  }

  // 3. Trainers from TRAINERS matching interiorId (except rival_lab which uses rival_lab_npc)
  const { roomTrainers, assignments, usedObjIdx } = mapRoomTrainersToObjectEvents(room.id, spec);
  for (const tr of roomTrainers) {
    if (tr.id === 'rival_lab') continue;
    const obj = assignments.get(tr.id);
    const tx = obj ? obj.x : Math.floor(w * 0.5);
    const ty = obj ? obj.y : Math.floor(h * 0.4);
    const pt = findNearestWalkable(tiles, w, h, tx, ty, 2);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    const yaw = obj?.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : 0;
    interiors._addTrainerById(room, tr.id, {
      x: l.x,
      z: l.z,
      yaw,
      interactRadius: tr.isGymLeader || tr.isEliteFour || tr.isChampion ? 2.7 : 2.4,
    });
  }

  // 3b. Compiled Gen 1 gym / dojo trainers (deduplicated against existing room.entities)
  const existingTrainerIds = new Set(room.entities.map((e) => e.id));
  for (const tr of POKERED_ALL_INTERIOR_TRAINERS[room.id] || []) {
    if (!tr || existingTrainerIds.has(tr.id)) continue;
    existingTrainerIds.add(tr.id);
    const l = interiorTileToLocal(spec, tr.tx, tr.ty);
    interiors._addTrainerEntity(room, tr, {
      x: l.x,
      z: l.z,
      yaw: typeof tr.yaw === 'number' ? tr.yaw : 0,
      interactRadius: 2.4,
    });
  }

  // 3c. In-game NPC trades belonging to interior rooms (Route 2 Aide House, Cinnabar Lab)
  const roomTrades = POKERED_IN_GAME_TRADES.filter((t) => t.roomId === room.id);
  const tradeCoordSet = new Set(roomTrades.map((t) => `${t.tx},${t.ty}`));
  for (const trade of roomTrades) {
    const pt = findNearestWalkable(tiles, w, h, trade.tx, trade.ty, 2);
    const l = interiorTileToLocal(spec, pt.x, pt.y);
    interiors._addNpcEntity(room, {
      id: trade.id,
      kind: 'npc_trade',
      trade,
      x: l.x,
      z: l.z,
      yaw: pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0),
      interactRadius: 2.5,
      label: `Trade ${trade.wantName} for ${trade.giveName} (${trade.nickname})`,
      npc: {
        id: trade.id,
        name: trade.npcName,
        modelUrl: trade.modelUrl || '/models/npcs/trainer_scout.glb',
        dialogue: [trade.dialogue?.prompt || `Want to trade ${trade.wantName} for ${trade.giveName}?`],
      },
    });
  }

  // 4. Room-specific canonical interactive entities, NPCs, puzzles & gates
  switch (room.id) {
    case 'bedroom_2f': {
      const pc = interiorTileToLocal(spec, 0, 1);
      room.entities.push({
        id: 'bedroom_pc',
        kind: 'bedroom_pc',
        x: pc.x,
        z: pc.z + S * 0.4,
        interactRadius: 2.3,
        label: "Check {PLAYER}'s PC",
      });
      const tv = interiorTileToLocal(spec, 3, 4);
      room.entities.push({
        id: 'bedroom_tv',
        kind: 'bedroom_tv',
        x: tv.x,
        z: tv.z + S * 0.45,
        interactRadius: 2.2,
        label: 'Check Retro Console & TV',
      });
      break;
    }

    case 'house_1f': {
      const mp = placeAt(5, 4);
      interiors._addNpcEntity(room, {
        id: 'mom',
        kind: 'mom',
        npc: NPCS.mom,
        x: mp.x,
        z: mp.z,
        yaw: -Math.PI * 0.5,
        label: 'Talk to Mama Joe (Heal Party)',
        interactRadius: 2.5,
      });
      break;
    }

    case 'prof_lab': {
      const oakPos = placeAt(5, 2);
      interiors._addNpcEntity(room, {
        id: 'prof_copolla',
        kind: 'professor',
        npc: NPCS.prof_copolla,
        x: oakPos.x,
        z: oakPos.z,
        yaw: 0,
        label: 'Talk to Prof. Joe',
        interactRadius: 2.8,
        checkVisible: () =>
          Boolean(
            interiors.state.hasStarter ||
              interiors.state.storyFlags.has('oak_lab_escort_done') ||
              interiors._labOakArriving
          ),
      });

      const starters = [
        { tx: 6, ty: 3, speciesId: 'pyrojoe', speciesLabel: 'Charjoe', fallback: 0xef4444 },
        { tx: 7, ty: 3, speciesId: 'aquajoe', speciesLabel: 'Squirtjoe', fallback: 0x3b82f6 },
        { tx: 8, ty: 3, speciesId: 'bulbajoe', speciesLabel: 'Bulbajoe', fallback: 0x22c55e },
      ];
      for (const s of starters) {
        const sp = interiorTileToLocal(spec, s.tx, s.ty);
        // Colored Fire/Water/Grass cradle ring beneath each starter Joeball for clear type identity
        const ringMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.17, 0.26, 20),
          new THREE.MeshBasicMaterial({ color: s.fallback, side: THREE.DoubleSide })
        );
        ringMesh.rotation.x = -Math.PI * 0.5;
        ringMesh.position.set(sp.x, 0.825, sp.z);
        room.group.add(ringMesh);
        const ballEnt = {
          id: `ball_${s.speciesId}`,
          kind: 'starter_ball',
          speciesId: s.speciesId,
          speciesLabel: s.speciesLabel,
          inst: null,
          x: sp.x,
          z: sp.z,
          interactRadius: 2.1,
        };
        room.entities.push(ballEnt);
        interiors._starterBalls.push(ballEnt);

        const pBall = instantiateModel('/models/joeball.glb', {
          targetHeight: 0.42,
          fallbackColor: s.fallback,
        }).then((ballInst) => {
          ballEnt.inst = ballInst;
          ballInst.root.position.set(sp.x, 0.84, sp.z);
          if (!interiors.state.hasStarter) ballInst.root.visible = true;
          else if (s.speciesId === interiors.state.starterId) ballInst.root.visible = false;
          else if (s.speciesId === interiors.state.rivalStarterId) {
            ballInst.root.visible = !interiors.state.labRivalDone && !interiors._rivalBallPicked;
          } else {
            ballInst.root.visible = true;
          }
          room.group.add(ballInst.root);
        });
        room._pendingModels.push(pBall);
      }

      const rvPos = placeAt(4, 3);
      const rivalAlertSprite = createAlertSprite();
      if (rivalAlertSprite) rivalAlertSprite.position.set(0, 2.15, 0);
      const rivalObstacleRef = {
        x: rvPos.x,
        z: rvPos.z,
        radius: 0.52,
        checkVisible: () => !interiors.state.labRivalDone,
      };
      room.circles.push(rivalObstacleRef);
      interiors._rivalLabEntity = {
        id: 'rival_lab',
        kind: 'rival_lab_npc',
        inst: null,
        alertSprite: rivalAlertSprite,
        obstacleRef: rivalObstacleRef,
        x: rvPos.x,
        z: rvPos.z,
        yaw: 0,
        interactRadius: 2.5,
        checkVisible: () => !interiors.state.labRivalDone || Boolean(interiors._rivalLabDeparting),
      };
      room.entities.push(interiors._rivalLabEntity);
      const pRival = instantiateModel(TRAINERS.rival_lab?.modelUrl || '/models/npcs/rival.glb', {
        targetHeight: 1.62,
        fallbackColor: 0xf43f5e,
      }).then((rivalInst) => {
        const rival = interiors._rivalLabEntity;
        rival.inst = rivalInst;
        rivalInst.root.position.set(rival.x, 0, rival.z);
        rivalInst.root.rotation.y = rival.yaw;
        rivalInst.play('Idle');
        rivalInst.root.visible = !interiors.state.labRivalDone || Boolean(interiors._rivalLabDeparting);
        if (rivalAlertSprite) rivalInst.root.add(rivalAlertSprite);
        room.group.add(rivalInst.root);
      });
      room._pendingModels.push(pRival);

      const pcPos = interiorTileToLocal(spec, 4, 0);
      room.entities.push({
        id: 'lab_pc',
        kind: 'npc',
        x: pcPos.x,
        z: pcPos.z + S * 0.45,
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

      const a1 = placeAt(2, 10);
      interiors._addStoryNpc(room, {
        id: 'lab_aide_1',
        name: "Prof. Joe's Aide",
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: a1.x,
        z: a1.z,
        yaw: 0,
        dialogue: ["I'm one of Prof. Joe's Lab Aides! Catch 10 species in your Joedex and visit Route 2 Gatehouse for HM05 Flash!"],
      });
      const a2 = placeAt(8, 10);
      interiors._addStoryNpc(room, {
        id: 'lab_aide_2',
        name: 'Lab Researcher Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: a2.x,
        z: a2.z,
        yaw: 0,
        dialogue: ['Every Copollamon in Copolla wears Prof. Joe’s serene smile!'],
      });
      break;
    }

    case 'rival_house': {
      const dp = placeAt(2, 3);
      const daisyData = interiors._getStoryNpcData('daisy_joe', {
        name: 'Daisy Joe',
        role: 'story',
        modelUrl: '/models/npcs/daisy_joe.glb',
        giftKeyItemId: 'town_map',
        storyFlag: 'got_town_map',
      });
      interiors._addStoryNpc(room, {
        ...daisyData,
        modelUrl: daisyData.modelUrl || '/models/npcs/daisy_joe.glb',
        x: dp.x,
        z: dp.z,
        yaw: Math.PI * 0.5,
        label: daisyData.label || 'Talk to Daisy Joe (Town Map)',
      });
      break;
    }

    case 'joe_center': {
      const np = interiorTileToLocal(spec, 3, 1);
      interiors._addNpcEntity(room, {
        id: 'nurse_joe',
        kind: 'heal',
        npc: NPCS.nurse_joe,
        x: np.x,
        z: np.z,
        yaw: 0,
        label: 'Heal Party (Nurse Joe)',
        interactRadius: 3.1,
      });
      const pc = interiorTileToLocal(spec, 13, 3);
      room.entities.push({
        id: 'pc_terminal',
        kind: 'pc_terminal',
        x: pc.x - S * 0.35,
        z: pc.z,
        interactRadius: 2.3,
        label: 'Open Copolla PC Terminal',
      });
      const tp = placeAt(11, 2);
      interiors._addNpcEntity(room, {
        id: 'trader_joe',
        kind: 'trade',
        npc: NPCS.trader_joe,
        x: tp.x,
        z: tp.z,
        yaw: 0,
        label: 'Trade with Trader Joe',
        interactRadius: 2.5,
      });
      const dc = placeAt(10, 5);
      interiors._addNpcEntity(room, {
        id: 'daycare_host',
        kind: 'daycare',
        npc: NPCS.daycare_host,
        x: dc.x,
        z: dc.z,
        yaw: -Math.PI * 0.5,
        label: 'Visit Joe-Daycare (Daycare Joe)',
        interactRadius: 2.4,
      });
      const cc = placeAt(9, 1);
      interiors._addNpcEntity(room, {
        id: 'cable_club_attendant',
        kind: 'cable_club',
        x: cc.x,
        z: cc.z,
        yaw: 0,
        label: 'Visit Cable Club (Trade Center / Colosseum)',
        interactRadius: 3.0,
        npc: {
          id: 'cable_club_attendant',
          name: 'Cable Club Attendant Joe',
          modelUrl: '/models/npcs/nurse_joe.glb',
          dialogue: ['Welcome to the Cable Club! Choose Trade Center or Colosseum to link up!'],
        },
      });
      const mk = placeAt(5, 4);
      interiors._addNpcEntity(room, {
        id: 'mtmoon_magikarp_salesman',
        kind: 'magikarp_salesman',
        x: mk.x,
        z: mk.z,
        yaw: 0,
        label: 'Talk to Shady Salesman (₽500)',
        interactRadius: 2.5,
        checkVisible: () => interiors.currentReturnDoorId === 'joe_center_mtmoon',
        npc: {
          id: 'mtmoon_magikarp_salesman',
          name: 'Shady Salesman Joe',
          modelUrl: '/models/npcs/hiker_joe.glb',
          dialogue: ["Psst! Just for you, kid—a genuine Magikarpjoe for only ₽500! No refunds!"],
        },
      });
      const jp = placeAt(2, 4);
      interiors._addNpcEntity(room, {
        id: 'pewter_jigglypuff',
        kind: 'jigglypuff',
        x: jp.x,
        z: jp.z,
        yaw: Math.PI * 0.5,
        targetHeight: 0.72,
        label: 'Listen to Jigglypuffjoe',
        interactRadius: 2.4,
        checkVisible: () => interiors.currentReturnDoorId === 'joe_center_pewter',
        npc: {
          id: 'pewter_jigglypuff',
          name: 'Jigglypuffjoe',
          modelUrl: '/models/creatures/jigglypuffjoe.glb',
          dialogue: ['Puu-pupuuu... ♪ (Jigglypuffjoe sings a soothing lullaby!)'],
        },
      });
      break;
    }

    case 'joe_mart': {
      const cp = interiorTileToLocal(spec, 0, 5);
      interiors._addNpcEntity(room, {
        id: 'mart_clerk',
        kind: 'shop',
        npc: NPCS.mart_clerk,
        x: cp.x,
        z: cp.z,
        yaw: Math.PI * 0.5,
        label: 'Shop with Clerk Joe',
        interactRadius: 3.0,
      });
      const y1 = placeAt(5, 5);
      interiors._addStoryNpc(room, {
        id: 'joe_mart_patron',
        name: 'Shopper Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: y1.x,
        z: y1.z,
        yaw: 0,
        dialogue: ['Stock up on Antidotes and Escape Ropes before heading into caves!'],
      });
      break;
    }

    case 'joe_corner': {
      const posterPos = interiorTileToLocal(spec, 9, 4);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.12, 0.06), getStdMat(0x1e293b, { roughness: 0.6, flatShading: true }));
      frame.position.set(posterPos.x, 1.25, posterPos.z + S * 0.51);
      room.group.add(frame);
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.03), getStdMat(0xb91c1c, { roughness: 0.55, flatShading: true }));
      face.position.set(posterPos.x, 1.25, posterPos.z + S * 0.53);
      room.group.add(face);
      room.entities.push({
        id: 'rocket_poster',
        kind: 'rocket_poster',
        x: posterPos.x,
        z: posterPos.z + S * 0.65,
        interactRadius: 2.3,
      });

      const ap = placeAt(5, 6);
      interiors._addNpcEntity(room, {
        id: 'arcade_host',
        kind: 'slots',
        npc: NPCS.arcade_host,
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: 'Play Joe-Corner Slots (Dealer Joe)',
        interactRadius: 2.5,
      });

      const cashPos = interiorTileToLocal(spec, 3, 6);
      interiors._addNpcEntity(room, {
        id: 'joe_corner_cashier',
        kind: 'prize_corner',
        tab: 'cashier',
        x: cashPos.x,
        z: cashPos.z,
        yaw: 0,
        label: 'Buy Game Coins (Cashier)',
        interactRadius: 3.0,
        npc: {
          id: 'joe_corner_cashier',
          name: 'Game Corner Cashier Joe',
          modelUrl: '/models/npcs/mart_clerk.glb',
          dialogue: ['Need Game Coins for the slot machines? Exchange ₽1,000 for 50 Coins right here!'],
        },
      });

      // Wire interactive slot cabinets along the slot aisles
      for (const [sx, sz] of [[1, 10], [7, 10], [13, 10], [19, 10]]) {
        const sp = interiorTileToLocal(spec, sx, sz);
        room.entities.push({
          id: `slot_machine_${sx}_${sz}`,
          kind: 'slots',
          x: sp.x,
          z: sp.z,
          interactRadius: 1.9,
          label: 'Play Joe-Corner Slots',
        });
      }

      // Free-coin patron story NPCs
      const coinPatrons = [
        {
          id: 'game_corner_coin_patron_1',
          name: 'Lucky Gambler Joe',
          modelUrl: '/models/npcs/gambler_joe.glb',
          tx: 3,
          ty: 12,
          storyFlag: 'gc_free_coins_1',
          coinAmount: 10,
          dialogue: ['Here, take 10 coins for the slots!'],
        },
        {
          id: 'game_corner_coin_patron_2',
          name: 'High-Roller Beauty Joe',
          modelUrl: '/models/npcs/beauty_joe.glb',
          tx: 9,
          ty: 11,
          storyFlag: 'gc_free_coins_2',
          coinAmount: 20,
          dialogue: ["Today's my lucky day! Take 20 coins!"],
        },
        {
          id: 'game_corner_coin_patron_3',
          name: 'Jackpot Gentleman Joe',
          modelUrl: '/models/npcs/gentleman_joe.glb',
          tx: 15,
          ty: 13,
          storyFlag: 'gc_free_coins_3',
          coinAmount: 20,
          dialogue: ['I won big! Have 20 spare coins!'],
        },
      ];
      for (const patron of coinPatrons) {
        const pos = placeAt(patron.tx, patron.ty);
        const ent = interiors._addStoryNpc(room, {
          id: patron.id,
          name: patron.name,
          modelUrl: patron.modelUrl,
          x: pos.x,
          z: pos.z,
          yaw: pos.yaw,
          storyFlag: patron.storyFlag,
          dialogue: patron.dialogue,
        });
        Object.assign(ent.storyNpc, {
          kindType: 'coin_patron',
          coinAmount: patron.coinAmount,
        });
      }
      break;
    }

    case 'joe_corner_prize_room': {
      for (let i = 0; i < 3; i++) {
        const vx = 2 + i * 2;
        const vp = interiorTileToLocal(spec, vx, 1);
        interiors._addNpcEntity(room, {
          id: `prize_vendor_${i + 1}`,
          kind: 'prize_corner',
          tab: 'prizes',
          collide: false,
          x: vp.x,
          z: vp.z,
          yaw: 0,
          interactRadius: 3.0,
          label: 'Exchange Coins for Prizes',
          npc: {
            id: `prize_vendor_${i + 1}`,
            name: `Prize Exchange Clerk #${i + 1}`,
            modelUrl: '/models/npcs/mart_clerk.glb',
            dialogue: [
              'Welcome to the Celadon Game Corner Prize Exchange!',
              i === 0
                ? 'Exchange Coins for rare Copollamons like Porygonjoe and Dratinijoe!'
                : i === 1
                ? 'We stock powerful TM moves for your Coin winnings!'
                : 'Keep spinning those 3-reel slots next door!',
            ],
          },
        });
      }
      break;
    }

    case 'fighting_dojo': {
      const dNpc = placeAt(6, 4);
      interiors._addStoryNpc(room, {
        id: 'dojo_disciple_npc',
        name: 'Karate Disciple Kenji Joe',
        modelUrl: '/models/npcs/blackbelt_joe.glb',
        x: dNpc.x,
        z: dNpc.z,
        yaw: 0,
        dialogue: [
          'Defeat Master Koichi Joe on the dais and he’ll let you choose Hitmonleejoe or Hitmonchanjoe!',
        ],
      });
      const disciples = [
        { id: 'dojo_hitmonlee', speciesId: 'hitmonleejoe', speciesLabel: 'Hitmonleejoe', tx: 4, ty: 1, color: 0xd97706 },
        { id: 'dojo_hitmonchan', speciesId: 'hitmonchanjoe', speciesLabel: 'Hitmonchanjoe', tx: 5, ty: 1, color: 0xef4444 },
      ];
      for (const d of disciples) {
        const dp = interiorTileToLocal(spec, d.tx, d.ty);
        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), getStdMat(0x57534e, { roughness: 0.8, flatShading: true }));
        ped.position.set(dp.x, 0.36, dp.z);
        ped.castShadow = true;
        room.group.add(ped);
        room.circles.push({ x: dp.x, z: dp.z, radius: 0.44 });

        const taken = () => interiors.state.storyFlags.has('dojo_disciple_taken');
        const pedestalEnt = {
          id: d.id,
          kind: 'dojo_pedestal',
          speciesId: d.speciesId,
          speciesLabel: d.speciesLabel,
          inst: null,
          x: dp.x,
          z: dp.z,
          interactRadius: 2.1,
          storyNpc: {
            id: d.id,
            name: `${d.speciesLabel} Pedestal`,
            storyFlag: 'dojo_disciple_taken',
            giftSpeciesId: d.speciesId,
            giftLevel: 30,
            dialogue: [`{PLAYER} chose Lv.30 ${d.speciesLabel} as your Fighting Dojo disciple!`],
          },
        };
        room.entities.push(pedestalEnt);
        interiors._dynamicSyncCallbacks.push(() => {
          if (pedestalEnt.inst?.root) pedestalEnt.inst.root.visible = !taken();
        });
        const pBall = instantiateModel('/models/joeball.glb', {
          targetHeight: 0.40,
          fallbackColor: d.color,
        }).then((ball) => {
          pedestalEnt.inst = ball;
          ball.root.position.set(dp.x, 0.74, dp.z);
          ball.root.visible = !taken();
          room.group.add(ball.root);
        });
        room._pendingModels.push(pBall);
      }
      break;
    }

    case 'indigo_lobby': {
      const np = interiorTileToLocal(spec, 7, 5);
      interiors._addNpcEntity(room, {
        id: 'indigo_nurse',
        kind: 'heal',
        npc: NPCS.nurse_joe || { id: 'nurse_joe', name: 'Nurse Joe', modelUrl: '/models/npcs/nurse_joe.glb' },
        x: np.x,
        z: np.z,
        yaw: 0,
        label: 'Heal Party (Nurse Joe)',
        interactRadius: 3.1,
      });
      const cp = interiorTileToLocal(spec, 0, 5);
      interiors._addNpcEntity(room, {
        id: 'indigo_clerk',
        kind: 'shop',
        shopId: 'indigo_lobby',
        npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
        x: cp.x,
        z: cp.z,
        yaw: Math.PI * 0.5,
        label: 'Shop with Clerk Joe',
        interactRadius: 3.0,
      });
      const pc = interiorTileToLocal(spec, 15, 7);
      room.entities.push({
        id: 'indigo_pc',
        kind: 'pc_terminal',
        x: pc.x - S * 0.35,
        z: pc.z,
        interactRadius: 2.3,
        label: 'Open Copolla PC Terminal',
      });
      const gp = placeAt(4, 9);
      interiors._addStoryNpc(room, {
        id: 'indigo_reception_guard',
        name: 'League Reception Guard',
        modelUrl: '/models/npcs/gate_guard.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        dialogue: [
          'Welcome to Indigo Plateau, {PLAYER}! Collect all 8 Copolla Gym Badges to enter the Elite Four chambers.',
        ],
      });
      break;
    }

    case 'hall_of_fame': {
      const oak = placeAt(5, 2);
      interiors._addStoryNpc(room, {
        id: 'hall_of_fame_oak',
        name: 'Prof. Joe',
        modelUrl: '/models/npcs/prof_copolla.glb',
        x: oak.x,
        z: oak.z,
        yaw: 0,
        dialogue: [
          'Congratulations, Champion {PLAYER}! Your victorious Copollamons are recorded forever in the Hall of Fame!',
        ],
      });
      const rec = interiorTileToLocal(spec, 4.5, 1);
      room.entities.push({
        id: 'hall_of_fame_machine',
        kind: 'npc',
        x: rec.x,
        z: rec.z + S * 0.4,
        interactRadius: 2.3,
        label: 'Inspect Hall of Fame Terminal',
        npc: {
          id: 'hall_of_fame_machine',
          name: 'Hall of Fame Terminal',
          dialogue: ['Indigo League Champions & their partners are enshrined in this golden ledger!'],
        },
      });
      break;
    }

    case 'celadon_dept_elevator': {
      const ep = interiorTileToLocal(spec, 3, 0);
      room.entities.push({
        id: 'celadon_dept_elevator_panel',
        kind: 'elevator_panel',
        complex: 'celadon_dept',
        x: ep.x,
        z: ep.z + S * 0.4,
        interactRadius: 2.3,
        label: 'Operate Dept. Store Elevator Panel',
      });
      break;
    }

    case 'celadon_dept_roof': {
      const vp = interiorTileToLocal(spec, 10.5, 1);
      const vendData = interiors._getStoryNpcData('celadon_vending_machine', {
        name: 'Rooftop Vending Machine',
        role: 'story',
        kindType: 'vending_machine',
        storyFlag: 'bought_fresh_water',
        giftKeyItemId: 'fresh_water',
        cost: 200,
      });
      room.entities.push({
        id: 'celadon_vending_machine',
        kind: 'story_npc',
        npc: vendData,
        storyNpc: vendData,
        x: vp.x,
        z: vp.z + S * 0.6,
        interactRadius: 2.3,
        label: 'Use Rooftop Vending Machine',
      });
      const gp = placeAt(5, 5);
      interiors._addStoryNpc(room, {
        id: 'celadon_dept_thirsty_girl',
        name: 'Thirsty Rooftop Girl Joe',
        modelUrl: '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        kindType: 'rooftop_thirsty_girl',
        label: 'Talk to Thirsty Rooftop Girl',
        dialogue: ['I’m so thirsty... If you buy a Fresh Water, Soda Pop, or Lemonade from the vending machine, I’ll trade you a rare TM for it!'],
      });
      break;
    }

    case 'celadon_mansion': {
      const tp = placeAt(1, 5);
      interiors._addStoryNpc(room, {
        id: 'celadon_tea_lady',
        name: 'Celadon Tea Lady Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: tp.x,
        z: tp.z,
        yaw: 0,
        storyFlag: 'celadon_tea_gift',
        giftKeyItemId: 'fresh_water',
        label: 'Talk to Celadon Tea Lady',
        dialogue: ['Here is a bottle of crisp FRESH WATER for your travels—those Saffron Gate Guards look parched!'],
        dialogueSuccess: ['Here you go, {PLAYER}—one bottle of FRESH WATER!'],
        dialogueDone: ['Always stay hydrated while exploring Copolla, dear!'],
      });
      break;
    }

    case 'celadon_mansion_3f': {
      const dp = placeAt(0, 4);
      interiors._addStoryNpc(room, {
        id: 'celadon_game_freak_director',
        name: 'Copollaverse Director Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: dp.x,
        z: dp.z,
        yaw: 0,
        dialogue: [
          'I’m the Director here at Celadon Condominiums! Catch all 151 species in your Joedex and come show me!',
        ],
      });
      break;
    }

    case 'celadon_mansion_roof_house': {
      const ep = interiorTileToLocal(spec, 4, 3);
      const eeveeTaken = () => interiors.state.storyFlags.has('celadon_eevee_taken');
      const eeveeData = interiors._getStoryNpcData('celadon_eevee', {
        name: 'Celadon Rooftop Gift',
        storyFlag: 'celadon_eevee_taken',
        giftSpeciesId: 'eeveejoe',
        giftLevel: 25,
      });
      const eeveeEnt = {
        id: 'celadon_eevee',
        kind: 'story_npc',
        mesh: null,
        inst: null,
        npc: eeveeData,
        storyNpc: eeveeData,
        x: ep.x,
        z: ep.z,
        interactRadius: 2.3,
        label: eeveeData.label || 'Inspect Mysterious Joeball (Eeveejoe Lv.25)',
        checkVisible: () => !eeveeTaken(),
      };
      room.entities.push(eeveeEnt);
      interiors._dynamicSyncCallbacks.push(() => {
        if (eeveeEnt.mesh) eeveeEnt.mesh.visible = !eeveeTaken();
      });
      const pEevee = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: 0xd97706,
      }).then((eeveeBall) => {
        eeveeEnt.inst = eeveeBall;
        eeveeEnt.mesh = eeveeBall.root;
        eeveeBall.root.position.set(ep.x, 0.74, ep.z);
        eeveeBall.root.visible = !eeveeTaken();
        room.group.add(eeveeBall.root);
      });
      room._pendingModels.push(pEevee);
      break;
    }

    case 'pewter_museum': {
      const sp = placeAt(15, 2);
      const sciData = interiors._getStoryNpcData('pewter_museum_scientist', {
        name: 'Pewter Museum Scientist',
        role: 'story',
        modelUrl: '/models/npcs/scientist_joe.glb',
        giftKeyItemId: 'old_amber',
        storyFlag: 'got_old_amber',
      });
      interiors._addStoryNpc(room, {
        ...sciData,
        modelUrl: sciData.modelUrl || '/models/npcs/scientist_joe.glb',
        x: sp.x,
        z: sp.z,
        yaw: 0,
        label: sciData.label || 'Receive Old Amber from Scientist',
      });
      break;
    }

    case 'cinnabar_lab_fossil_room': {
      const fp = placeAt(5, 2);
      const fossilSciData = interiors._getStoryNpcData('cinnabar_fossil_scientist', {
        name: 'Cinnabar Fossil Scientist',
        role: 'story',
        kindType: 'fossil_revive',
        modelUrl: '/models/npcs/scientist_joe.glb',
      });
      const ent = interiors._addNpcEntity(room, {
        id: 'cinnabar_fossil_scientist',
        kind: 'fossil_revive',
        npc: fossilSciData,
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: fossilSciData.label || 'Revive Ancient Fossils (Cinnabar Lab)',
        interactRadius: 2.6,
      });
      ent.storyNpc = fossilSciData;
      break;
    }

    case 'cinnabar_lab_metronome_room': {
      const mp = placeAt(7, 2);
      interiors._addStoryNpc(room, {
        id: 'cinnabar_metronome_scientist',
        name: 'Lab Scientist Joe',
        modelUrl: '/models/npcs/scientist_joe.glb',
        x: mp.x,
        z: mp.z,
        yaw: 0,
        storyFlag: 'got_tm35_metronome',
        giftItemId: 'tm35_metronome',
        giftQty: 1,
        label: 'Talk to Lab Scientist (TM35 Metronome)',
        dialogue: [
          'Tch-tch-tch! We are researching random move-triggering waves here!',
          'Take this TM35 METRONOME prototype—it can unleash almost any move in Copolla!',
        ],
        dialogueSuccess: [
          '{PLAYER} received TM35 METRONOME from the Cinnabar Lab Scientist!',
        ],
        dialogueDone: [
          'With TM35 METRONOME, even a Clefairyjoe can surprise a Dragonitejoe!',
        ],
      });
      break;
    }

    case 'bike_shop': {
      const bp = placeAt(6, 2);
      const ownerData = interiors._getStoryNpcData('bike_shop_owner', {
        name: 'Bike Shop Owner Joe',
        role: 'story',
        modelUrl: '/models/npcs/mart_clerk.glb',
        requiresKeyItemId: 'bike_voucher',
        giftKeyItemId: 'bicycle',
        storyFlag: 'got_bicycle',
      });
      interiors._addStoryNpc(room, {
        ...ownerData,
        modelUrl: ownerData.modelUrl || '/models/npcs/mart_clerk.glb',
        x: bp.x,
        z: bp.z,
        yaw: -Math.PI * 0.5,
        interactRadius: 2.8,
        label: ownerData.label || 'Redeem Bike Voucher for Bicycle',
      });
      break;
    }

    case 'vermilion_fan_club': {
      const cp = placeAt(3, 1);
      const chairData = interiors._getStoryNpcData('vermilion_fan_club_chairman', {
        name: 'Fan Club Chairman Joe',
        role: 'story',
        modelUrl: '/models/npcs/mr_fuji.glb',
        giftKeyItemId: 'bike_voucher',
        storyFlag: 'got_bike_voucher',
      });
      interiors._addStoryNpc(room, {
        ...chairData,
        modelUrl: chairData.modelUrl || '/models/npcs/mr_fuji.glb',
        x: cp.x,
        z: cp.z,
        yaw: 0,
        label: chairData.label || 'Listen to Chairman Joe (Bike Voucher)',
      });
      break;
    }

    case 'route16_fly_house': {
      const gp = placeAt(2, 3);
      const girlData = interiors._getStoryNpcData('route16_fly_girl', {
        name: 'Secret House Girl Joe',
        role: 'story',
        modelUrl: '/models/npcs/lass_joe.glb',
        giftKeyItemId: 'hm02_fly',
        storyFlag: 'got_hm02_fly',
      });
      interiors._addStoryNpc(room, {
        ...girlData,
        modelUrl: girlData.modelUrl || '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        label: girlData.label || 'Talk to Secret House Girl (HM02 Fly)',
      });
      break;
    }

    case 'route2_aide_house': {
      const ap = placeAt(2, 4);
      const aideData = interiors._getStoryNpcData('route2_flash_aide', {
        name: "Prof. Joe's Aide",
        role: 'story',
        modelUrl: '/models/npcs/scientist_joe.glb',
        requiresPokedexCaught: 10,
        giftKeyItemId: 'hm05_flash',
        storyFlag: 'got_hm05_flash',
      });
      interiors._addStoryNpc(room, {
        ...aideData,
        modelUrl: aideData.modelUrl || '/models/npcs/scientist_joe.glb',
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: aideData.label || "Talk to Prof. Joe's Aide (HM05 Flash)",
      });
      break;
    }

    case 'route5_daycare': {
      const dp = placeAt(2, 3);
      interiors._addNpcEntity(room, {
        id: 'daycare_host',
        kind: 'daycare',
        npc: NPCS.daycare_host || { id: 'daycare_host', name: 'Daycare Joe', modelUrl: '/models/npcs/mama_joe.glb' },
        x: dp.x,
        z: dp.z,
        yaw: 0,
        label: 'Visit Joe-Daycare (Daycare Joe)',
        interactRadius: 2.6,
      });
      break;
    }

    case 'warden_house': {
      const wp = placeAt(2, 3);
      const wardenData = interiors._getStoryNpcData('safari_warden', {
        name: 'Safari Warden Joe',
        role: 'story',
        modelUrl: '/models/npcs/safari_warden.glb',
        requiresKeyItemId: 'gold_teeth',
        giftKeyItemId: 'hm04_strength',
        storyFlag: 'got_hm04_strength',
      });
      interiors._addStoryNpc(room, {
        ...wardenData,
        modelUrl: wardenData.modelUrl || '/models/npcs/safari_warden.glb',
        x: wp.x,
        z: wp.z,
        yaw: 0,
        label: wardenData.label || 'Return Gold Teeth to Safari Warden',
      });
      break;
    }

    case 'safari_secret_house': {
      const tp = placeAt(5, 4);
      const teethMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.16, 0.26),
        getStdMat(0xeab308, { roughness: 0.35, metalness: 0.35, flatShading: true })
      );
      teethMesh.position.set(tp.x, 0.22, tp.z);
      room.group.add(teethMesh);
      const hasTeeth = () => interiors.state.storyFlags.has('got_gold_teeth') || interiors._hasKeyItem('gold_teeth');
      teethMesh.visible = !hasTeeth();
      interiors._dynamicSyncCallbacks.push(() => {
        teethMesh.visible = !hasTeeth();
      });
      const teethData = {
        id: 'safari_gold_teeth',
        name: 'Lost Gold Teeth',
        storyFlag: 'got_gold_teeth',
        giftKeyItemId: 'gold_teeth',
        dialogue: ['You found the Safari Warden’s GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!'],
      };
      room.entities.push({
        id: 'safari_gold_teeth',
        kind: 'story_npc',
        mesh: teethMesh,
        npc: teethData,
        storyNpc: teethData,
        x: tp.x,
        z: tp.z,
        interactRadius: 2.1,
        label: 'Pick up Gold Teeth',
        checkVisible: () => !hasTeeth(),
      });

      const ap = placeAt(3, 3);
      const attData = interiors._getStoryNpcData('safari_secret_house_attendant', {
        name: 'Secret House Attendant',
        role: 'story',
        modelUrl: '/models/npcs/safari_warden.glb',
        giftKeyItemId: 'hm03_surf',
        storyFlag: 'got_hm03_surf',
      });
      interiors._addStoryNpc(room, {
        ...attData,
        modelUrl: attData.modelUrl || '/models/npcs/safari_warden.glb',
        x: ap.x,
        z: ap.z,
        yaw: 0,
        label: attData.label || 'Claim Safari Secret Prize (HM03 Surf)',
      });
      break;
    }

    case 'bills_cottage': {
      const bcPos = placeAt(6, 5);
      const bjPos = placeAt(4, 4);
      const billData = interiors._getStoryNpcData('bill_joe', {
        name: 'Bill Joe (Joemaniac)',
        role: 'story',
        modelUrl: '/models/npcs/bill_joe.glb',
        giftKeyItemId: 'ss_ticket',
        storyFlag: 'bill_helped',
      });
      const billClefairyData = {
        id: 'bill_clefairy',
        name: 'Bill (Clefairyjoe)',
        role: 'story',
        modelUrl: '/models/creatures/clefairyjoe.glb',
        giftKeyItemId: 'ss_ticket',
        storyFlag: 'bill_helped',
        label: 'Help Bill Joe at Sea Cottage',
        dialogue: ["Hey! I'm not a Copollamon—I'm BILL! Help run my Teleporter Separation Unit!"],
      };
      const clefEnt = interiors._addNpcEntity(room, {
        id: 'bill_clefairy',
        kind: 'story_npc',
        npc: billClefairyData,
        x: bcPos.x,
        z: bcPos.z,
        yaw: 0,
        label: billClefairyData.label,
        interactRadius: 2.6,
        checkVisible: () => !interiors.state.storyFlags.has('bill_helped') && !interiors._billTransforming,
      });
      clefEnt.storyNpc = billClefairyData;

      const billEnt = interiors._addNpcEntity(room, {
        id: 'bill_joe',
        kind: 'story_npc',
        npc: billData,
        x: bjPos.x,
        z: bjPos.z,
        yaw: 0,
        label: billData.label || 'Help Bill Joe at Sea Cottage',
        interactRadius: 2.6,
        checkVisible: () => interiors.state.storyFlags.has('bill_helped') || Boolean(interiors._billHumanRevealed),
      });
      billEnt.storyNpc = billData;
      break;
    }

    case 'fuji_house': {
      const fp = placeAt(3, 1);
      interiors._addNpcEntity(room, {
        id: 'mr_fuji_home',
        kind: 'npc',
        x: fp.x,
        z: fp.z,
        yaw: 0,
        label: 'Talk to Mr. Fuji Joe',
        interactRadius: 2.5,
        npc: {
          id: 'mr_fuji_home',
          name: 'Mr. Fuji Joe',
          modelUrl: '/models/npcs/mr_fuji.glb',
          dialogue: ['Thank you for calming Copollamon Tower’s restless spirits, {PLAYER}!'],
        },
      });
      const vp = placeAt(3, 5);
      interiors._addStoryNpc(room, {
        id: 'fuji_house_volunteer',
        name: 'Volunteer Caretaker Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        x: vp.x,
        z: vp.z,
        yaw: 0,
        dialogue: ['Mr. Fuji Joe cares for orphaned and abandoned Copollamons here in Lavender Town.'],
      });
      break;
    }

    case 'cerulean_trashed_house': {
      const hp = placeAt(2, 1);
      interiors._addStoryNpc(room, {
        id: 'cerulean_trashed_owner',
        name: 'Homeowner Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        x: hp.x,
        z: hp.z,
        yaw: 0,
        dialogue: [
          'Those Team Rocket thugs ransacked my house for TM28 Dig and blew a hole straight through the back wall!',
        ],
      });
      const gp = placeAt(5, 6);
      interiors._addStoryNpc(room, {
        id: 'cerulean_trashed_girl',
        name: 'House Resident Joe',
        modelUrl: '/models/npcs/lass_joe.glb',
        x: gp.x,
        z: gp.z,
        yaw: 0,
        dialogue: ['You can slip right out through that wall breach in the north corner!'],
      });
      break;
    }

    default:
      break;
  }

  // 5. Gym Guides & Statues for all 8 Gyms
  const gymMeta = GYM_META[room.id];
  if (gymMeta) {
    const leaderName = TRAINERS[gymMeta.leaderId]?.name || gymMeta.fallbackLeader;
    const guideSource = GYM_GUIDES?.[room.id] || null;
    const guideData = guideSource || {
      gymId: room.id,
      name: 'Gym Guide Joe',
      lines: ['Yo! Champ in the making!', `${leaderName} awaits ahead!`],
    };

    const guideObj = (spec.objectEvents || []).find((o) => o.sprite === 'SPRITE_GYM_GUIDE');
    const gCoord = guideObj
      ? placeAt(guideObj.x, guideObj.y)
      : placeAt(Math.min(w - 2, Math.floor(w * 0.5) + 2), h - 3);
    interiors._addNpcEntity(room, {
      id: `guide_${room.id}`,
      kind: 'gym_guide',
      gymId: room.id,
      guide: guideData,
      npc: {
        id: `guide_${room.id}`,
        name: guideData.name || 'Gym Guide Joe',
        modelUrl: guideData.modelUrl || '/models/npcs/trainer_scout.glb',
        dialogue: guideData.lines || [],
      },
      x: gCoord.x,
      z: gCoord.z,
      yaw: 0,
      label: 'Talk to Gym Guide Joe',
      interactRadius: 2.4,
    });

    const heroHasGymStatues = Boolean(GYM_STATUE_PAIRS[room.id]?.length);
    specialCoords.gymStatues.forEach(([sx, sy], i) => {
      const p = interiorTileToLocal(spec, sx, sy);
      if (!heroHasGymStatues) {
        const procStatue = addGymStatueMesh(room.group, p.x, p.z, gymMeta.accent);
        const statueHolder = new THREE.Group();
        statueHolder.position.set(p.x, 0, p.z);
        room.group.add(statueHolder);
        attachRoomGlb(interiors, room, statueHolder, HERO_URLS.gymStatue, {
          h: 1.85,
          hide: [procStatue],
          fallbackColor: gymMeta.accent,
        });
      }
      room.entities.push({
        id: `statue_${room.id}_${i}`,
        kind: 'gym_statue',
        gymId: room.id,
        badgeId: gymMeta.badgeId,
        leaderName,
        gymTitle: gymMeta.title,
        lines: [`${gymMeta.title} · Leader: ${leaderName}`, `Certified Trainers: ${leaderName}`],
        x: p.x,
        z: p.z,
        interactRadius: 2.3,
        label: `Read Gym Statue (${leaderName})`,
      });
    });
  }

  // 6. Vermilion Gym Trash Cans + Electric Lock Barrier
  if (room.id === 'vermilion_gym') {
    const puzzleCans = specialCoords.trashCans
      .filter(([, ty]) => ty >= 7)
      .sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
    puzzleCans.forEach(([tx, ty], canIndex) => {
      const p = interiorTileToLocal(spec, tx, ty);
      room.entities.push({
        id: `vermilion_can_${canIndex}`,
        kind: 'trash_can',
        canIndex,
        x: p.x,
        z: p.z,
        interactRadius: 1.75,
      });
    });
    if (specialCoords.gateATiles.length) {
      let sx = 0;
      let sz = 0;
      for (const [gx, gy] of specialCoords.gateATiles) {
        const p = interiorTileToLocal(spec, gx, gy);
        sx += p.x;
        sz += p.z;
      }
      const n = specialCoords.gateATiles.length;
      interiors._addLaserBarrier(room, sx / n, sz / n, n * S, 0.32, 0xfacc15, () => interiors._vermilionSolved);
    }
  }

  // 7. Celadon Gym Cut Bushes
  if (room.id === 'celadon_gym') {
    specialCoords.cutBushes.forEach(([bx, by], i) => {
      const p = interiorTileToLocal(spec, bx, by);
      interiors._addCutBush(room, `celadon_gym_bush_${i + 1}`, p.x, p.z);
    });
  }

  // 8. Cinnabar Gym Quiz Gates & Quiz Machines
  if (room.id === 'cinnabar_gym') {
    // Group the 6 quiz gates in Cinnabar Gym (5 horizontal 2-tile gates + 1 vertical 2-tile gate at x=7,y=16..17)
    const gateDefs = [
      { tiles: [[18, 6], [19, 6]], machine: [15, 7], quizIdx: 0 },
      { tiles: [[12, 6], [13, 6]], machine: [10.5, 1], quizIdx: 1 },
      { tiles: [[12, 12], [13, 12]], machine: [9, 7], quizIdx: 2 },
      { tiles: [[7, 16], [7, 17]], machine: [9, 13], quizIdx: 3, vertical: true },
      { tiles: [[4, 12], [5, 12]], machine: [1, 13], quizIdx: 4 },
      { tiles: [[4, 6], [5, 6]], machine: [1, 7], quizIdx: 5 },
    ];
    for (const gd of gateDefs) {
      let cx = 0;
      let cz = 0;
      for (const [gx, gy] of gd.tiles) {
        const p = interiorTileToLocal(spec, gx, gy);
        cx += p.x;
        cz += p.z;
      }
      cx /= gd.tiles.length;
      cz /= gd.tiles.length;
      const wBar = gd.vertical ? 0.32 : gd.tiles.length * S;
      const dBar = gd.vertical ? gd.tiles.length * S : 0.32;
      interiors._addLaserBarrier(room, cx, cz, wBar, dBar, 0xf97316, () => interiors.isCinnabarChamberOpen(gd.quizIdx));

      const mp = interiorTileToLocal(spec, gd.machine[0], gd.machine[1]);
      const q = CINNABAR_QUIZZES[gd.quizIdx];
      room.entities.push({
        id: `cinnabar_quiz_machine_${gd.quizIdx}`,
        kind: 'quiz_machine',
        quizIndex: gd.quizIdx,
        question: q.question,
        choices: q.choices,
        correctIndex: q.correctIndex,
        trainerId: q.trainerId,
        x: mp.x,
        z: mp.z,
        interactRadius: 2.2,
      });
    }
  }

  // 9. E4 Sequential North Gate Laser Barriers
  const e4GateBoss = {
    indigo_league: 'e4_lorelei',
    brunos_room: 'e4_bruno',
    agathas_room: 'e4_agatha',
    lances_room: 'e4_lance',
    champions_room: 'champion_rival',
  }[room.id];
  if (e4GateBoss) {
    const northWarps = room.warps.filter((wr) => wr.ty === 0);
    if (northWarps.length) {
      const avgX = northWarps.reduce((a, wr) => a + wr.x, 0) / northWarps.length;
      const avgZ = northWarps.reduce((a, wr) => a + wr.z, 0) / northWarps.length + S * 0.45;
      interiors._addLaserBarrier(
        room,
        avgX,
        avgZ,
        northWarps.length * S,
        0.28,
        0xf59e0b,
        () => interiors.state.defeatedTrainers.has(e4GateBoss)
      );
    }
  }

  // 10. Celadon Dept clerks (2F-5F)
  if (/^celadon_dept(_[2-5]f)?$/.test(room.id)) {
    const isMartFloor =
      room.id === 'celadon_dept_2f' ||
      room.id === 'celadon_dept_4f' ||
      room.id === 'celadon_dept_5f';
    const clerks = (spec.objectEvents || []).filter((o) => o.sprite === 'SPRITE_CLERK');
    const clerksToSpawn = isMartFloor ? clerks : clerks.slice(0, 1);
    clerksToSpawn.forEach((clerkObj, idx) => {
      const cp = interiorTileToLocal(spec, clerkObj.x, clerkObj.y);
      interiors._addNpcEntity(room, {
        id: idx === 0 ? `${room.id}_clerk` : `${room.id}_clerk_${idx + 1}`,
        kind: 'shop',
        ...(isMartFloor ? { shopId: room.id } : {}),
        npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
        x: cp.x,
        z: cp.z,
        yaw: dirStrToYaw(clerkObj.dir),
        label: 'Shop at Celadon Dept. Store',
        interactRadius: 3.0,
      });
    });
  }

  // 11. Generic non-trainer objectEvents & bgEvents for lively rooms
  const skipGenericRooms = new Set(['prof_lab', 'joe_center', 'joe_mart', 'bills_cottage', 'fighting_dojo']);
  if (!skipGenericRooms.has(room.id)) {
    (spec.objectEvents || []).forEach((obj, i) => {
      if (usedObjIdx.has(i) || obj.trainerClass) return;
      if (tradeCoordSet.has(`${obj.x},${obj.y}`)) return;
      if (
        obj.sprite === 'SPRITE_GYM_GUIDE' ||
        obj.sprite === 'SPRITE_NURSE' ||
        obj.sprite === 'SPRITE_CLERK' ||
        obj.sprite === 'SPRITE_POKE_BALL' ||
        obj.sprite === 'SPRITE_BOULDER' ||
        obj.sprite === 'SPRITE_MOM' ||
        obj.sprite === 'SPRITE_DAISY' ||
        obj.sprite === 'SPRITE_WARDEN' ||
        obj.sprite === 'SPRITE_MR_FUJI' ||
        obj.sprite === 'SPRITE_OAK'
      ) {
        return;
      }
      if (room.id === 'celadon_dept_roof' || room.id === 'celadon_mansion' || room.id === 'celadon_mansion_3f') return;
      if (room.id === 'bike_shop' && obj.sprite === 'SPRITE_BIKE_SHOP_CLERK') return;
      if (room.id === 'route16_fly_house' && obj.sprite === 'SPRITE_BRUNETTE_GIRL') return;
      if (room.id === 'route2_aide_house' && obj.sprite === 'SPRITE_SCIENTIST') return;
      if (room.id === 'route5_daycare' && obj.sprite === 'SPRITE_GENTLEMAN') return;
      if (room.id === 'pewter_museum' && obj.x === 15 && obj.y === 2) return;
      if (room.id === 'cinnabar_lab_fossil_room' && obj.x === 5 && obj.y === 2) return;
      if (room.id === 'cinnabar_lab_metronome_room' && obj.x === 7 && obj.y === 2) return;
      if (room.id === 'safari_secret_house' && obj.sprite === 'SPRITE_FISHING_GURU') return;
      if (room.id === 'vermilion_fan_club' && obj.sprite === 'SPRITE_GENTLEMAN') return;
      if (room.id === 'cerulean_trashed_house') return;
      if (room.id === 'indigo_lobby' && obj.sprite === 'SPRITE_LINK_RECEPTIONIST') return;
      if (!isWalkableBase(tileAt(tiles, w, h, obj.x, obj.y))) return;

      const pt = interiorTileToLocal(spec, obj.x, obj.y);
      const modelUrl =
        obj.sprite === 'SPRITE_SCIENTIST'
          ? '/models/npcs/scientist_joe.glb'
          : obj.sprite === 'SPRITE_BEAUTY' || obj.sprite === 'SPRITE_GIRL' || obj.sprite === 'SPRITE_LITTLE_GIRL'
          ? '/models/npcs/lass_joe.glb'
          : '/models/npcs/trainer_scout.glb';
      interiors._addNpcEntity(room, {
        id: `${room.id}_npc_${i}`,
        kind: 'npc',
        x: pt.x,
        z: pt.z,
        yaw: dirStrToYaw(obj.dir),
        interactRadius: 2.2,
        npc: {
          id: `${room.id}_npc_${i}`,
          name: 'Copolla Resident Joe',
          modelUrl,
          dialogue: [`Welcome to ${spec.title || room.id}, {PLAYER}!`],
        },
      });
    });
  }

  for (const bg of spec.bgEvents || []) {
    const info = BG_EVENT_DIALOGUES[bg.textId];
    if (!info) continue;
    const p = interiorTileToLocal(spec, bg.x, bg.y);
    room.entities.push({
      id: `${room.id}_bg_${bg.x}_${bg.y}`,
      kind: 'npc',
      x: p.x,
      z: p.z,
      interactRadius: 2.0,
      label: `Read ${info[0]}`,
      npc: { id: bg.textId, name: info[0], dialogue: info[1] },
    });
  }
}

export {
  populateExactInteriorEntities,
};
