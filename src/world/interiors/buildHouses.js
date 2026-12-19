/**
 * InteriorManager methods — Builders for town buildings and houses: Pewter Museum, Bike Shop, Fan Club, Dojo, Celadon Dept/Mansion,
 * route houses, Daycare, Warden, Cinnabar Lab, Bill's cottage, Fuji house, Cerulean trashed house.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getGlassMat,
  createCheckeredFloorTexture,
  createWoodFloorTexture,
  createFramedJoePortrait,
  createJoePlaqueTexture,
  createAncientJoessilDisplay,
  createJoeLumbiaShuttleDisplay,
} from '../interiorStyles.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { NPCS, getBoxGeo, getCylGeo } from './shared.js';

export const houseBuilderMethods = {
  // ---------- All 13 Town Service Interiors ----------

  _buildPewterMuseum(idx) {
    const room = this._createRoomShell('pewter_museum', idx, 'PEWTER MUSEUM OF SCIENCE', 5.6, 5.2, {
      floorTex: createCheckeredFloorTexture('#f5f5f4', '#e7e5e4', 10),
      wallColor: 0xfafaf9,
      trimColor: 0x78716c,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    // Museum gallery runner rug
    this._addRug(room, 0, 0.2, 2.4, 5.4, 0x991b1b, 0xfef3c7);

    // Exhibit cases: Ancient Joe-ssil (west) & Space Shuttle Joe-lumbia (east) (preserve exact 1.5 x 2.2 collision boxes)
    for (const sx of [-3.4, 3.4]) {
      const isShuttle = sx > 0;
      room.boxes.push({ x: sx, z: -0.4, hw: 1.5 * 0.5, hd: 2.2 * 0.5 });
      this._addDecor(room, getBoxGeo(1.54, 0.14, 2.24), getStdMat(0x57534e, 0.8), sx, 0.07, -0.4);
      this._addDecor(room, getBoxGeo(1.46, 0.72, 2.16), getStdMat(0x78716c, 0.76), sx, 0.5, -0.4);
      this._addDecor(room, getBoxGeo(1.56, 0.09, 2.26), getStdMat(0xa8a29e, 0.68), sx, 0.905, -0.4);
      const model = isShuttle ? createJoeLumbiaShuttleDisplay() : createAncientJoessilDisplay();
      model.position.set(sx, 0.95, -0.4);
      room.group.add(model);
      this._addDecor(
        room,
        getBoxGeo(1.22, 0.66, 1.82),
        getGlassMat(0xbae6fd, 0x38bdf8, 0.16, { transparent: true, opacity: 0.42 }),
        sx,
        1.28,
        -0.4,
        { castShadow: false }
      );
      const title = isShuttle ? 'SPACE SHUTTLE JOE-LUMBIA' : 'ANCIENT JOE-SSIL';
      const lines = isShuttle
        ? [
            'Space Shuttle Joe-lumbia launched the first Joeball into orbit!',
            "Astronauts confirmed Kanto's 151 creatures share Joe's silhouette from space.",
          ]
        : [
            'Ancient Joe-ssil: Unearthed deep within Mt. Moon.',
            "Researchers believe Kanto's 151 creatures evolved Joe's face over 100 million years!",
          ];
      const plaqueTex = createJoePlaqueTexture(
        title,
        isShuttle ? 'AEROSPACE EXHIBIT' : 'PREHISTORIC EXHIBIT',
        lines
      );
      const plaque = new THREE.Mesh(
        getBoxGeo(0.84, 0.4, 0.04),
        getStdMat(0xffffff, { map: plaqueTex, emissive: 0x332200, emissiveMap: plaqueTex, emissiveIntensity: 0.25, flatShading: false })
      );
      plaque.position.set(sx, 0.62, 0.72);
      plaque.rotation.x = -0.22;
      room.group.add(plaque);
      room.entities.push({
        id: isShuttle ? 'museum_joelumbia_plaque' : 'museum_joessil_plaque',
        kind: 'npc',
        x: sx,
        z: 1.0,
        interactRadius: 2.1,
        label: `Read Plaque: ${title}`,
        npc: { id: isShuttle ? 'museum_joelumbia_plaque' : 'museum_joessil_plaque', name: title, dialogue: lines },
      });
    }
    // Curator reception desk (preserve exact 1.6 x 0.9 box)
    room.boxes.push({ x: 0, z: -4.2, hw: 1.6 * 0.5, hd: 0.9 * 0.5 });
    this._addDecor(room, getBoxGeo(1.6, 0.82, 0.9), getStdMat(0x475569, 0.74), 0, 0.41, -4.2);
    this._addDecor(room, getBoxGeo(1.68, 0.08, 0.98), getStdMat(0xe2e8f0, 0.55), 0, 0.86, -4.2);

    const sciData = this._getStoryNpcData('pewter_museum_scientist', {
      name: 'Pewter Museum Scientist',
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      giftKeyItemId: 'old_amber',
      storyFlag: 'got_old_amber',
    });
    const sciEnt = this._addNpcEntity(room, {
      id: 'pewter_museum_scientist',
      kind: 'story_npc',
      npc: sciData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: sciData.label || 'Receive Old Amber from Scientist',
      interactRadius: 2.6,
    });
    sciEnt.storyNpc = sciData;

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'pewter_museum' });

    // Museum Visitors
    this._addStoryNpc(room, {
      id: 'pewter_museum_visitor_1',
      name: 'Bug Catcher Leo Joe',
      modelUrl: '/models/npcs/bug_catcher.glb',
      x: -2.2,
      z: 2.0,
      yaw: 0.45,
      dialogue: [
        'Whoa! That ancient Kabutopsjoe fossil is huge! Someday scientists might even revive Copollamons from Old Amber!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'pewter_museum_visitor_2',
      name: 'Lass Clara Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: 2.2,
      z: 2.0,
      yaw: -0.45,
      dialogue: [
        'Did you see the Space Shuttle display and Moon Stone exhibit? They say Moon Stones fell right onto Mt. Moon!',
      ],
    });
  },

  _buildBikeShop(idx) {
    const room = this._createRoomShell('bike_shop', idx, 'CERULEAN · MIRACLE CYCLE', 5.0, 4.6, {
      floorTex: createCheckeredFloorTexture('#fef2f2', '#fee2e2', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xef4444,
    });
    room.spawns = { default: { x: 0, z: 2.8, yaw: Math.PI } };

    // Showroom floor mat
    this._addRug(room, 0, 0.5, 2.4, 3.4, 0xdc2626, 0xf8fafc);

    // Display bicycles (preserve exact 1.2 x 0.55 collision boxes)
    const wheelMat = getStdMat(0x1e293b, 0.75);
    const chromeMat = getStdMat(0xcbd5e1, 0.3, 0.75);
    const standMat = getStdMat(0x475569, 0.72);
    for (const [bx, bz, col] of [
      [-3.4, -0.6, 0xef4444],
      [-3.4, 1.6, 0x3b82f6],
      [3.4, -0.6, 0x22c55e],
      [3.4, 1.6, 0xfacc15],
    ]) {
      room.boxes.push({ x: bx, z: bz, hw: 1.2 * 0.5, hd: 0.55 * 0.5 });
      const frameMat = getStdMat(col, 0.45, 0.25);
      // Display plinth
      this._addDecor(room, getBoxGeo(1.2, 0.08, 0.55), standMat, bx, 0.04, bz, { castShadow: false });
      // Front & rear wheels
      for (const wx of [-0.38, 0.38]) {
        this._addDecor(room, getCylGeo(0.24, 0.24, 0.06, 12), wheelMat, bx + wx, 0.32, bz, {
          rotX: Math.PI * 0.5,
        });
        this._addDecor(room, getCylGeo(0.14, 0.14, 0.07, 10), chromeMat, bx + wx, 0.32, bz, {
          rotX: Math.PI * 0.5,
          castShadow: false,
        });
      }
      // Diamond bike frame, saddle & handlebars
      this._addDecor(room, getBoxGeo(0.68, 0.07, 0.07), frameMat, bx, 0.54, bz);
      this._addDecor(room, getCylGeo(0.035, 0.035, 0.46, 8), frameMat, bx - 0.16, 0.46, bz, { rotZ: 0.25 });
      this._addDecor(room, getCylGeo(0.035, 0.035, 0.52, 8), frameMat, bx + 0.28, 0.52, bz, { rotZ: -0.22 });
      this._addDecor(room, getBoxGeo(0.18, 0.06, 0.12), wheelMat, bx - 0.22, 0.69, bz);
      this._addDecor(room, getBoxGeo(0.06, 0.05, 0.42), chromeMat, bx + 0.22, 0.78, bz);
    }

    // Bike Shop counter (preserve exact 2.8 x 0.8 box)
    room.boxes.push({ x: 0, z: -2.1, hw: 2.8 * 0.5, hd: 0.8 * 0.5 });
    this._addDecor(room, getBoxGeo(2.8, 0.84, 0.8), getStdMat(0xdc2626, 0.66), 0, 0.42, -2.1);
    this._addDecor(room, getBoxGeo(2.9, 0.08, 0.9), getStdMat(0xf8fafc, 0.48), 0, 0.88, -2.1);
    this._addDecor(room, getBoxGeo(0.42, 0.18, 0.3), getStdMat(0x334155, 0.55), 0.75, 1.01, -2.1);

    const ownerData = this._getStoryNpcData('bike_shop_owner', {
      name: 'Bike Shop Owner Joe',
      role: 'story',
      modelUrl: '/models/npcs/mart_clerk.glb',
      requiresKeyItemId: 'bike_voucher',
      giftKeyItemId: 'bicycle',
      storyFlag: 'got_bicycle',
    });
    const ownerEnt = this._addNpcEntity(room, {
      id: 'bike_shop_owner',
      kind: 'story_npc',
      npc: ownerData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: ownerData.label || 'Redeem Bike Voucher for Bicycle',
      interactRadius: 2.8,
    });
    ownerEnt.storyNpc = ownerData;

    this._addExitOrStairMat(room, 0, 3.94, { exitToOverworld: 'bike_shop' });
  },

  _buildVermilionFanClub(idx) {
    const room = this._createRoomShell('vermilion_fan_club', idx, 'VERMILION · COPOLLAMON FAN CLUB', 5.2, 4.8, {
      floorTex: createWoodFloorTexture('#d8b48a', '#c8a074', '#8f6036'),
      wallColor: 0xfefce8,
      trimColor: 0xeab308,
    });
    room.spawns = { default: { x: 0, z: 3.0, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.4, 3.2, 0xca8a04, 0xfef9c3);
    this._addDiningSet(room, -2.6, 0.4, { hasRunner: true, tableW: 1.4, chairOffset: 1.0 });
    this._addBookshelf(room, 3.2, -4.0, 1.8);
    this._addPottedPlant(room, -3.8, -3.8);

    const chairData = this._getStoryNpcData('vermilion_fan_club_chairman', {
      name: 'Fan Club Chairman Joe',
      role: 'story',
      modelUrl: '/models/npcs/mr_fuji.glb',
      giftKeyItemId: 'bike_voucher',
      storyFlag: 'got_bike_voucher',
    });
    const chairEnt = this._addNpcEntity(room, {
      id: 'vermilion_fan_club_chairman',
      kind: 'story_npc',
      npc: chairData,
      x: 0,
      z: -3.0,
      yaw: 0,
      label: chairData.label || 'Listen to Chairman Joe (Bike Voucher)',
      interactRadius: 2.6,
    });
    chairEnt.storyNpc = chairData;

    this._addExitOrStairMat(room, 0, 4.14, { exitToOverworld: 'vermilion_fan_club' });

    // Fan Club Members
    this._addStoryNpc(room, {
      id: 'vermilion_fan_member_1',
      name: 'Fan Club Member Daisy Joe',
      modelUrl: '/models/npcs/daisy_joe.glb',
      x: 2.8,
      z: 0.4,
      yaw: -Math.PI * 0.4,
      dialogue: [
        'I adore my Clefairyjoe’s calm Joe smile! Even when Chairman Joe goes on for hours about Rapidashjoe, we love listening!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'vermilion_fan_member_2',
      name: 'Super Nerd Oliver Joe',
      modelUrl: '/models/npcs/super_nerd.glb',
      x: -2.6,
      z: -2.2,
      yaw: 0.5,
      dialogue: [
        'Chairman Joe gives out a free Bike Voucher to anyone patient enough to hear his favorite Copollamon story!',
      ],
    });
  },

  _buildFightingDojo(idx) {
    const room = this._createRoomShell('fighting_dojo', idx, 'SAFFRON · FIGHTING DOJO', 5.6, 6.0, {
      floorTex: createWoodFloorTexture('#e7c288', '#d4ad72', '#a1753b'),
      wallColor: 0xfef3c7,
      trimColor: 0x991b1b,
    });
    room.spawns = { default: { x: 0, z: 4.2, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 3.0, 6.8, 0xb91c1c, 0xfde68a);
    this._addBoxProp(room, 0, -4.3, 4.4, 0.2, 2.0, 0x78350f, { collide: false });
    // Framed North Wall Dojo Honor Banner
    this._addDecor(room, getBoxGeo(2.2, 1.05, 0.06), getStdMat(0x78350f, 0.72), 0, 1.85, -5.94, { castShadow: false });
    this._addDecor(room, getBoxGeo(1.9, 0.8, 0.04), getStdMat(0xfef3c7, 0.84), 0, 1.85, -5.91, { castShadow: false });
    this._addDecor(room, getBoxGeo(0.24, 0.58, 0.04), getStdMat(0x991b1b, 0.75), 0, 1.85, -5.89, { castShadow: false });

    this._addTrainerById(room, 'karate_master', { x: 0, z: -1.2, yaw: 0, interactRadius: 2.6 });
    this._addTrainerById(room, 'dojo_blackbelt_1', { x: -2.6, z: 1.4, yaw: 0.4, interactRadius: 2.5 });
    this._addStoryNpc(room, {
      id: 'dojo_disciple_npc',
      name: 'Karate Disciple Kenji Joe',
      modelUrl: '/models/npcs/blackbelt_joe.glb',
      x: 2.6,
      z: 1.4,
      yaw: -0.4,
      dialogue: [
        'This Saffron Fighting Dojo used to be the city’s official Gym until Sabrina Joe’s Psychic Copollamons defeated us!',
        'Beat Master Koichi Joe on the dais and he’ll let you choose either Hitmonleejoe or Hitmonchanjoe!',
      ],
    });

    // Hitmonleejoe & Hitmonchanjoe disciple pedestals
    const disciples = [
      { id: 'dojo_hitmonlee', speciesId: 'hitmonleejoe', speciesLabel: 'Hitmonleejoe', x: -1.6, color: 0xd97706 },
      { id: 'dojo_hitmonchan', speciesId: 'hitmonchanjoe', speciesLabel: 'Hitmonchanjoe', x: 1.6, color: 0xef4444 },
    ];
    for (const d of disciples) {
      this._addBoxProp(room, d.x, -4.2, 0.9, 0.78, 0.9, 0x57534e);
      const taken = () => this.state.storyFlags.has('dojo_disciple_taken');
      const pedestalEnt = {
        id: d.id,
        kind: 'dojo_pedestal',
        speciesId: d.speciesId,
        speciesLabel: d.speciesLabel,
        inst: null,
        x: d.x,
        z: -4.2,
        interactRadius: 2.1,
        storyNpc: {
          id: d.id,
          name: `${d.speciesLabel} Pedestal`,
          storyFlag: 'dojo_disciple_taken',
          giftSpeciesId: d.speciesId,
          giftLevel: 30,
          dialogue: [
            `{PLAYER} chose Lv.30 ${d.speciesLabel} as your Fighting Dojo disciple!`,
          ],
        },
      };
      room.entities.push(pedestalEnt);
      this._dynamicSyncCallbacks.push(() => {
        if (pedestalEnt.inst?.root) pedestalEnt.inst.root.visible = !taken();
      });

      const pBall = instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: d.color,
      }).then((ball) => {
        pedestalEnt.inst = ball;
        ball.root.position.set(d.x, 0.8, -4.2);
        ball.root.visible = !taken();
        room.group.add(ball.root);
      });
      room._pendingModels?.push(pBall);
    }

    this._addExitOrStairMat(room, 0, 5.34, { exitToOverworld: 'fighting_dojo' });
  },

  _buildCeladonDept(idx) {
    const room = this._createRoomShell('celadon_dept', idx, 'CELADON DEPT. STORE & ROOFTOP', 6.0, 5.6, {
      floorTex: createCheckeredFloorTexture('#eff6ff', '#dbeafe', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x0ea5e9,
    });
    room.spawns = { default: { x: 0, z: 3.8, yaw: Math.PI } };

    // Aisle runner rug
    this._addRug(room, 0, 1.2, 2.4, 4.6, 0x0284c7, 0xe0f2fe);

    // Shop counter & Clerk Joe (preserve exact 2.4 x 0.85 box)
    room.boxes.push({ x: -3.2, z: -1.8, hw: 2.4 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(2.4, 0.9, 0.85), getStdMat(0x2563eb, 0.66), -3.2, 0.45, -1.8);
    this._addDecor(room, getBoxGeo(2.5, 0.08, 0.92), getStdMat(0xf8fafc, 0.48), -3.2, 0.94, -1.8);
    this._addDecor(room, getBoxGeo(0.42, 0.18, 0.3), getStdMat(0x334155, 0.55), -2.55, 1.07, -1.8);
    this._addNpcEntity(room, {
      id: 'celadon_dept_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk || { id: 'mart_clerk', name: 'Clerk Joe', modelUrl: '/models/npcs/mart_clerk.glb' },
      x: -3.2,
      z: -2.8,
      yaw: 0,
      label: 'Shop at Celadon Dept. Store',
      interactRadius: 2.8,
    });

    // Display shelves with merchandise (preserve exact 2.2 x 0.85 box)
    room.boxes.push({ x: 2.8, z: 0.6, hw: 2.2 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(2.2, 0.14, 0.85), getStdMat(0x475569, 0.72), 2.8, 0.07, 0.6);
    this._addDecor(room, getBoxGeo(2.14, 1.15, 0.08), getStdMat(0x475569, 0.72), 2.8, 0.7, 0.6);
    for (const sy of [0.42, 0.84, 1.24]) {
      this._addDecor(room, getBoxGeo(2.16, 0.05, 0.8), getStdMat(0xe2e8f0, 0.65), 2.8, sy, 0.6);
    }
    const merchCols = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xa855f7];
    for (let s = 0; s < 5; s++) {
      this._addDecor(room, getBoxGeo(0.24, 0.22, 0.22), getStdMat(merchCols[s], 0.55), 2.0 + s * 0.4, 0.55, 0.8);
      this._addDecor(room, getCylGeo(0.08, 0.08, 0.24, 8), getStdMat(merchCols[(s + 2) % 5], 0.5), 2.0 + s * 0.4, 0.98, 0.8);
    }

    // Rooftop Vending Machine for Fresh Water (preserve exact 1.15 x 0.85 box)
    room.boxes.push({ x: 2.2, z: -4.0, hw: 1.15 * 0.5, hd: 0.85 * 0.5 });
    this._addDecor(room, getBoxGeo(1.15, 1.85, 0.85), getStdMat(0x0284c7, 0.58), 2.2, 0.925, -4.0);
    this._addDecor(room, getBoxGeo(1.22, 0.14, 0.92), getStdMat(0x0369a1, 0.62), 2.2, 1.88, -4.0);
    this._addDecor(room, getBoxGeo(0.76, 0.24, 0.06), getStdMat(0x0f172a, 0.72), 2.2, 0.34, -3.57);
    const vendScr = this._addBoxProp(room, 2.2, -3.56, 0.82, 0.85, 0.04, 0x7dd3fc, {
      collide: false,
      emissive: 0x38bdf8,
      yOffset: 0.72,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: vendScr });
    const vendData = this._getStoryNpcData('celadon_vending_machine', {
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
      x: 2.2,
      z: -3.6,
      interactRadius: 2.2,
      label: 'Use Rooftop Vending Machine',
    });

    this._addExitOrStairMat(room, 0, 4.94, { exitToOverworld: 'celadon_dept' });

    // Department Clerk & Rooftop Thirsty Girl
    this._addStoryNpc(room, {
      id: 'celadon_dept_guide',
      name: 'Dept. Store Clerk Joe',
      modelUrl: '/models/npcs/mart_clerk.glb',
      x: -2.6,
      z: 2.2,
      yaw: 0.4,
      dialogue: [
        'Welcome to Celadon Dept. Store! We carry Evolution Stones, Hyper Potions, Ultra Joeballs, and a chilled Fresh Water vending machine on the rooftop!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'celadon_dept_thirsty_girl',
      name: 'Thirsty Rooftop Girl Joe',
      modelUrl: '/models/npcs/lass_joe.glb',
      x: 4.2,
      z: -3.2,
      yaw: -0.5,
      kindType: 'rooftop_thirsty_girl',
      label: 'Talk to Thirsty Rooftop Girl',
      dialogue: [
        'Whew, it’s sunny up here on the rooftop! I’m so thirsty... If you buy a Fresh Water, Soda Pop, or Lemonade from the vending machine, I’ll trade you a rare TM for it!',
      ],
    });
  },

  _buildCeladonMansion(idx) {
    const room = this._createRoomShell('celadon_mansion', idx, 'CELADON CONDOMINIUMS', 5.4, 5.2, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfdf6e3,
      trimColor: 0x16a34a,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.2, 3.0, 0x15803d, 0xfef3c7);
    this._addPottedPlant(room, -3.8, -3.8);
    this._addPottedPlant(room, 3.8, -3.8);

    // Eeveejoe pedestal
    this._addBoxProp(room, 0, -3.4, 1.0, 0.8, 1.0, 0x78350f);
    const eeveeTaken = () => this.state.storyFlags.has('celadon_eevee_taken');
    const eeveeData = this._getStoryNpcData('celadon_eevee', {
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
      x: 0,
      z: -3.4,
      interactRadius: 2.3,
      label: eeveeData.label || 'Inspect Mysterious Joeball (Eeveejoe Lv.25)',
      checkVisible: () => !eeveeTaken(),
    };
    room.entities.push(eeveeEnt);
    this._dynamicSyncCallbacks.push(() => {
      if (eeveeEnt.mesh) eeveeEnt.mesh.visible = !eeveeTaken();
    });

    const pEevee = instantiateModel('/models/joeball.glb', {
      targetHeight: 0.42,
      fallbackColor: 0xd97706,
    }).then((eeveeBall) => {
      eeveeEnt.inst = eeveeBall;
      eeveeEnt.mesh = eeveeBall.root;
      eeveeBall.root.position.set(0, 0.82, -3.4);
      eeveeBall.root.visible = !eeveeTaken();
      room.group.add(eeveeBall.root);
    });
    room._pendingModels?.push(pEevee);

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'celadon_mansion' });

    // Game Freak Director & Tea Lady
    this._addStoryNpc(room, {
      id: 'celadon_game_freak_director',
      name: 'Copollaverse Director Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -3.0,
      z: 0.8,
      yaw: 0.45,
      dialogue: [
        'I’m the Director here at Celadon Condominiums! When you’ve caught all 151 species in your Joedex, come show me your achievement!',
        'Rumors say an unguarded Joeball holding a rare Lv.25 Eeveejoe rests on our rooftop terrace!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'celadon_tea_lady',
      name: 'Celadon Tea Lady Joe',
      modelUrl: '/models/npcs/mama_joe.glb',
      x: 3.0,
      z: 0.8,
      yaw: -0.45,
      storyFlag: 'celadon_tea_gift',
      giftKeyItemId: 'fresh_water',
      label: 'Talk to Celadon Tea Lady',
      dialogue: [
        'Oh, hello dear! I just brewed fresh Celadon herbal tea—and I have an extra bottle of crisp FRESH WATER for your travels!',
        'Those poor Saffron Gate Guards look awfully parched out in the sun!',
      ],
      dialogueSuccess: [
        'Here you go, {PLAYER}—one bottle of FRESH WATER! Share a sip with the thirsty Saffron Gate Guards!',
      ],
      dialogueDone: [
        'Always stay hydrated while exploring Copolla, dear! Saffron’s gates should welcome a kind trainer like you!',
      ],
    });
  },

  _buildRoute16FlyHouse(idx) {
    const room = this._createRoomShell('route16_fly_house', idx, 'ROUTE 16 · SECRET HOUSE', 4.6, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf0f9ff,
      trimColor: 0x0284c7,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 2.8, 2.2, 0x0284c7, 0xe0f2fe);
    this._addBedProp(room, -3.1, -2.6, 0x38bdf8);
    this._addPottedPlant(room, 3.4, -3.2);

    const girlData = this._getStoryNpcData('route16_fly_girl', {
      name: 'Secret House Girl Joe',
      role: 'story',
      modelUrl: '/models/npcs/lass_joe.glb',
      giftKeyItemId: 'hm02_fly',
      storyFlag: 'got_hm02_fly',
    });
    const girlEnt = this._addNpcEntity(room, {
      id: 'route16_fly_girl',
      kind: 'story_npc',
      npc: girlData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: girlData.label || 'Talk to Secret House Girl (HM02 Fly)',
      interactRadius: 2.5,
    });
    girlEnt.storyNpc = girlData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route16_fly_house' });
  },

  _buildRoute2AideHouse(idx) {
    const room = this._createRoomShell('route2_aide_house', idx, 'ROUTE 2 · RESEARCH GATEHOUSE', 4.6, 4.4, {
      floorTex: createCheckeredFloorTexture('#f1f5f9', '#e2e8f0', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xeab308,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0.2, 2.2, 2.8, 0xca8a04, 0xfef3c7);
    this._addComputerProp(room, -3.0, -3.2, 0xfacc15);
    this._addBookshelf(room, 3.0, -3.4, 1.6);

    const aideData = this._getStoryNpcData('route2_flash_aide', {
      name: "Prof. Joe's Aide",
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      requiresPokedexCaught: 10,
      giftKeyItemId: 'hm05_flash',
      storyFlag: 'got_hm05_flash',
    });
    const aideEnt = this._addNpcEntity(room, {
      id: 'route2_flash_aide',
      kind: 'story_npc',
      npc: aideData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: aideData.label || "Talk to Prof. Joe's Aide (HM05 Flash)",
      interactRadius: 2.5,
    });
    aideEnt.storyNpc = aideData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route2_aide_house' });
  },

  _buildRoute5Daycare(idx) {
    const room = this._createRoomShell('route5_daycare', idx, 'ROUTE 5 · COPOLLAMON DAYCARE', 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfefce8,
      trimColor: 0x22c55e,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.2, 2.6, 0x16a34a, 0xfef3c7);
    this._addPottedPlant(room, -3.4, -3.2);
    this._addPottedPlant(room, 3.4, -3.2);

    this._addNpcEntity(room, {
      id: 'daycare_host',
      kind: 'daycare',
      npc: NPCS.daycare_host || { id: 'daycare_host', name: 'Daycare Joe', modelUrl: '/models/npcs/mama_joe.glb' },
      x: 0,
      z: -2.2,
      yaw: 0,
      label: 'Visit Joe-Daycare (Daycare Joe)',
      interactRadius: 2.6,
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'route5_daycare' });
  },

  _buildWardenHouse(idx) {
    const room = this._createRoomShell('warden_house', idx, "FUCHSIA · WARDEN'S HOUSE", 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfefce8,
      trimColor: 0x92400e,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, -0.2, 3.4, 2.4, 0xb45309, 0xfef3c7);
    this._addDiningSet(room, 0, -0.2, { hasRunner: true, tableW: 1.6, chairOffset: 1.15 });
    this._addBookshelf(room, -3.0, -3.6, 1.6);

    const wardenData = this._getStoryNpcData('safari_warden', {
      name: 'Safari Warden Joe',
      role: 'story',
      modelUrl: '/models/npcs/safari_warden.glb',
      requiresKeyItemId: 'gold_teeth',
      giftKeyItemId: 'hm04_strength',
      storyFlag: 'got_hm04_strength',
    });
    const wardenEnt = this._addNpcEntity(room, {
      id: 'safari_warden',
      kind: 'story_npc',
      npc: wardenData,
      x: 0,
      z: -2.6,
      yaw: 0,
      label: wardenData.label || 'Return Gold Teeth to Safari Warden',
      interactRadius: 2.6,
    });
    wardenEnt.storyNpc = wardenData;

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'warden_house' });
  },

  _buildCinnabarLab(idx) {
    const room = this._createRoomShell('cinnabar_lab', idx, 'CINNABAR RESEARCH LAB', 5.6, 5.2, {
      floorTex: createCheckeredFloorTexture('#e2e8f0', '#cbd5e1', 10),
      wallColor: 0xf8fafc,
      trimColor: 0xef4444,
    });
    room.spawns = { default: { x: 0, z: 3.4, yaw: Math.PI } };

    this._addComputerProp(room, -3.6, -3.8, 0x38bdf8);
    this._addComputerProp(room, 3.6, -3.8, 0xf97316);
    const cinnabarPortrait = createFramedJoePortrait('scientist_joe', { scale: 0.96 });
    cinnabarPortrait.position.set(0, 1.55, -5.12);
    room.group.add(cinnabarPortrait);
    // Detailed Lab Workbench (preserve exact 2.4 x 0.8 box)
    room.boxes.push({ x: 0, z: -2.0, hw: 2.4 * 0.5, hd: 0.8 * 0.5 });
    this._addDecor(room, getBoxGeo(2.4, 0.8, 0.8), getStdMat(0x475569, 0.68), 0, 0.4, -2.0);
    this._addDecor(room, getBoxGeo(2.5, 0.08, 0.88), getStdMat(0xe2e8f0, 0.5), 0, 0.84, -2.0);
    this._addDecor(room, getBoxGeo(0.54, 0.04, 0.36), getStdMat(0xfef3c7, 0.72), -0.55, 0.9, -2.0);
    this._addDecor(room, getCylGeo(0.11, 0.14, 0.16, 8), getStdMat(0xd97706, 0.55), 0.55, 0.96, -2.0);

    const fossilSciData = this._getStoryNpcData('cinnabar_fossil_scientist', {
      name: 'Cinnabar Fossil Scientist',
      role: 'story',
      kindType: 'fossil_revive',
      modelUrl: '/models/npcs/scientist_joe.glb',
    });
    const sciEnt = this._addNpcEntity(room, {
      id: 'cinnabar_fossil_scientist',
      kind: 'fossil_revive',
      npc: fossilSciData,
      x: 0,
      z: -3.2,
      yaw: 0,
      label: fossilSciData.label || 'Revive Ancient Fossils (Cinnabar Lab)',
      interactRadius: 2.8,
    });
    sciEnt.storyNpc = fossilSciData;

    this._addExitOrStairMat(room, 0, 4.54, { exitToOverworld: 'cinnabar_lab' });

    // Cinnabar Lab Scientists
    this._addStoryNpc(room, {
      id: 'cinnabar_lab_scientist_1',
      name: 'Lab Geneticist Dr. Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: -3.4,
      z: 0.8,
      yaw: 0.5,
      dialogue: [
        'Our Cinnabar Research Lab extracts viable Copollamon DNA from Old Amber, Helix Fossils, and Dome Fossils!',
      ],
    });
    this._addStoryNpc(room, {
      id: 'cinnabar_lab_scientist_2',
      name: 'Researcher Maya Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 3.4,
      z: 0.8,
      yaw: -0.5,
      dialogue: [
        'Dr. Fuji once founded this lab before moving to Lavender Town. Check the ruined Copollamon Mansion next door if Blaine Joe’s Gym is locked!',
      ],
    });
  },

  _buildBillsCottage(idx) {
    const room = this._createRoomShell('bills_cottage', idx, "ROUTE 25 · BILL'S SEA COTTAGE", 5.2, 4.8, {
      floorTex: createCheckeredFloorTexture('#ecfeff', '#cffafe', 10),
      wallColor: 0xf0f9ff,
      trimColor: 0x0ea5e9,
    });
    room.spawns = { default: { x: 0, z: 3.0, yaw: Math.PI } };

    this._addRug(room, 0, 0.6, 3.2, 2.8, 0x0284c7, 0xe0f2fe);

    // Bill's Teleportation Capsules with metallic base rings & top caps
    for (const cx of [-3.0, 3.0]) {
      this._addDecor(room, getCylGeo(0.72, 0.75, 0.16, 14), getStdMat(0x475569, 0.55, 0.35), cx, 0.08, -3.4);
      this._addCylProp(room, cx, -3.4, 0.65, 0.72, 1.9, 0x38bdf8, {
        collide: true,
        radius: 0.75,
        emissive: 0x0284c7,
      });
      this._addDecor(room, getCylGeo(0.76, 0.72, 0.18, 14), getStdMat(0x334155, 0.5, 0.4), cx, 1.95, -3.4);
    }
    this._addComputerProp(room, 0, -4.0, 0x22d3ee);

    const billData = this._getStoryNpcData('bill_joe', {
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
      dialogue: [
        "Hey! I'm not a Copollamon—I'm BILL! Push the teleport separation lever on my PC!",
      ],
    };
    const billClefairyEnt = this._addNpcEntity(room, {
      id: 'bill_clefairy',
      kind: 'story_npc',
      npc: billClefairyData,
      x: 0,
      z: -2.4,
      yaw: 0,
      label: billClefairyData.label,
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => !this.state.storyFlags.has('bill_helped') && !this._billTransforming,
    });
    billClefairyEnt.storyNpc = billClefairyData;

    const billEnt = this._addNpcEntity(room, {
      id: 'bill_joe',
      kind: 'story_npc',
      npc: billData,
      x: 0,
      z: -2.2,
      yaw: 0,
      label: billData.label || 'Help Bill Joe at Sea Cottage',
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => this.state.storyFlags.has('bill_helped') || Boolean(this._billHumanRevealed),
    });
    billEnt.storyNpc = billData;

    this._addExitOrStairMat(room, 0, 4.14, { exitToOverworld: 'bills_cottage' });
  },

  _buildFujiHouse(idx) {
    const room = this._createRoomShell('fuji_house', idx, "LAVENDER · MR. FUJI'S HOUSE", 4.8, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf5f3ff,
      trimColor: 0x7c3aed,
    });
    room.spawns = { default: { x: 0, z: 2.6, yaw: Math.PI } };

    this._addRug(room, 0, 0, 3.0, 2.6, 0x6d28d9, 0xfef3c7);
    this._addBedProp(room, -3.2, -2.6, 0xa855f7);
    this._addPottedPlant(room, 3.4, -3.2);

    const volunteerBeforeDialogue = [
      'Mr. Fuji Joe cares for abandoned and orphaned Copollamons here in Lavender Town.',
      'He climbed Copollamon Tower alone to soothe the restless spirits—please rescue him if you have the Silph Scope!',
    ];
    const volunteerAfterDialogue = [
      'Thank you so much for rescuing Mr. Fuji Joe from Copollamon Tower, {PLAYER}!',
      'He is safe and sound right here beside me, caring for all the town’s orphaned Copollamons.',
    ];
    const volunteerEnt = this._addNpcEntity(room, {
      id: 'fuji_house_volunteer',
      kind: 'npc',
      npc: {
        id: 'fuji_house_volunteer',
        name: 'Volunteer Caretaker Joe',
        modelUrl: '/models/npcs/mama_joe.glb',
        dialogue: this.state.storyFlags.has('fuji_saved')
          ? volunteerAfterDialogue
          : volunteerBeforeDialogue,
      },
      x: 0,
      z: -2.2,
      yaw: 0,
      label: 'Talk to Volunteer Caretaker Joe',
      interactRadius: 2.5,
    });
    this._dynamicSyncCallbacks.push(() => {
      volunteerEnt.npc.dialogue = this.state.storyFlags.has('fuji_saved')
        ? volunteerAfterDialogue
        : volunteerBeforeDialogue;
    });

    this._addNpcEntity(room, {
      id: 'mr_fuji_home',
      kind: 'npc',
      npc: {
        id: 'mr_fuji_home',
        name: 'Mr. Fuji Joe',
        modelUrl: '/models/npcs/mr_fuji.glb',
        dialogue: [
          'Thank you again for calming Copollamon Tower’s restless spirits, {PLAYER}!',
          'Please cherish every Copollamon you meet on your journey, and let the Joe-Flute guide your path.',
        ],
      },
      x: -1.6,
      z: -2.2,
      yaw: 0.25,
      label: 'Talk to Mr. Fuji Joe',
      interactRadius: 2.6,
      collide: true,
      checkVisible: () => this.state.storyFlags.has('fuji_saved'),
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'fuji_house' });
  },

  _buildCeruleanTrashedHouse(idx) {
    const room = this._createRoomShell('cerulean_trashed_house', idx, "CERULEAN · BURGLED HOUSE", 4.6, 4.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xf1f5f9,
      trimColor: 0x0284c7,
      northExitX: 0,
      northBreachX: 0,
    });
    room.spawns = {
      default: { x: 0, z: 2.6, yaw: Math.PI },
      cerulean_trashed_house: { x: 0, z: 2.6, yaw: Math.PI },
      cerulean_trashed_back: { x: 0, z: -2.5, yaw: 0 },
    };

    this._addRug(room, 0.35, 0, 2.3, 2.4, 0x0369a1, 0xe0f2fe);
    this._addDiningSet(room, -2.85, 0.2, { hasRunner: false, tableW: 1.4, chairOffset: 0.95 });

    this._addNpcEntity(room, {
      id: 'cerulean_burgled_owner',
      kind: 'npc',
      npc: {
        id: 'cerulean_burgled_owner',
        name: 'Cerulean Homeowner',
        modelUrl: '/models/npcs/prof_copolla.glb',
        dialogue: [
          'A Team Rocket grunt smashed a hole straight through my back wall and stole my Dig TM!',
          'Go right through the backyard exit to reach Route 5 south!',
        ],
      },
      x: 2.4,
      z: -0.6,
      yaw: -Math.PI * 0.5,
      label: 'Talk to Cerulean Homeowner',
      interactRadius: 2.4,
    });

    this._addExitOrStairMat(room, 0, 3.74, { exitToOverworld: 'cerulean_trashed_house' });
    this._addExitOrStairMat(room, 0, -3.74, { exitToOverworld: 'cerulean_trashed_back' });
  },
};
