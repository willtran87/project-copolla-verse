/**
 * InteriorManager methods — Builders for dungeon-style rooms: Pokemon Tower, Silph Co, Mansion, Mt Moon, Diglett's Cave,
 * Underground paths, SS Anne, Rocket Hideout, Rock Tunnel, Power Plant, Safari secret house, Seafoam,
 * Victory Road, Cerulean Cave, and Viridian Forest.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getGlassMat,
  createCheckeredFloorTexture,
  createWoodFloorTexture,
  createForestFloorTexture,
  createCaveFloorTexture,
  createIndustrialFloorTexture,
  getCavePalette,
  createForestTrail,
  createFramedJoePortrait,
  createJoeFloorCrestMesh,
} from '../interiorStyles.js';
import { createDiaryOfDrJoeProp, JOE_GRAVESTONE_EPITAPHS } from '../dungeonStyles.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { getItemModelUrl } from '../../data/items.js';
import { getBoxGeo, getCylGeo } from './shared.js';

export const dungeonBuilderMethods = {
  _buildPokemonTower(idx) {
    const room = this._createRoomShell('pokemon_tower', idx, 'LAVENDER · COPOLLAMON TOWER', 5.8, 7.4, {
      floorTex: createCheckeredFloorTexture('#4c1d95', '#3b0764', 10),
      wallColor: 0x2e1065,
      trimColor: 0xa855f7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.4, yaw: Math.PI },
    };

    // Haunted violet runner carpet
    this._addRug(room, 0, 0.2, 2.2, 9.8, 0x581c87, 0xc084fc);

    // Haunted memorial gravestones & glowing spirit wisps along side aisles + witty Joe epitaphs
    let epIdx = 0;
    for (const pz of [2.6, -0.4, -4.4]) {
      for (const side of [-1, 1]) {
        const px = side * 4.2;
        this._addBoxProp(room, px, pz, 1.1, 0.36, 1.1, 0x475569);
        this._addBoxProp(room, px, pz, 0.65, 1.25, 0.45, 0x64748b, { collide: false, yOffset: 0.36 });
        const wisp = this._addBoxProp(room, px, pz, 0.32, 0.32, 0.32, 0xc084fc, {
          collide: false,
          emissive: 0xa855f7,
          yOffset: 1.75,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: wisp });
        if (epIdx < JOE_GRAVESTONE_EPITAPHS.length) {
          const ep = JOE_GRAVESTONE_EPITAPHS[epIdx++];
          room.entities.push({
            id: `tower_gravestone_${epIdx}`,
            kind: 'npc',
            x: px - side * 0.9,
            z: pz,
            interactRadius: 1.9,
            label: `Read ${ep.name}`,
            npc: { id: `tower_gravestone_${epIdx}`, name: ep.name, dialogue: ep.dialogue },
          });
        }
      }
    }

    // Purification Healing Pad in SW sanctuary corner
    const healPad = this._addBoxProp(room, -3.4, 4.8, 1.6, 0.05, 1.6, 0x38bdf8, {
      collide: false,
      emissive: 0x0ea5e9,
      yOffset: 0.01,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: healPad });
    room.entities.push({
      id: 'tower_purify_pad',
      kind: 'heal',
      x: -3.4,
      z: 4.8,
      interactRadius: 2.0,
      label: 'Step onto Purification Pad (Heal Party)',
      npc: { id: 'tower_purify_pad', name: 'Purification Pad' },
    });

    // Purification Altar at top north end
    this._addBoxProp(room, 0, -5.2, 3.8, 0.24, 2.2, 0x4c1d95, { collide: false });
    const seal = this._addBoxProp(room, 0, -5.2, 1.9, 0.04, 1.2, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.24,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: seal });

    // Channeler Joe & Channeler Hope Joe guarding the aisle
    this._addTrainerById(
      room,
      'tower_channeler',
      { x: -1.6, z: 1.6, yaw: 0.35, interactRadius: 2.5 },
      {
        name: 'Channeler Joe',
        title: 'Channeler',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/channeler_joe.glb',
      }
    );
    this._addTrainerById(
      room,
      'tower_channeler_2',
      { x: 1.6, z: -0.6, yaw: -0.35, interactRadius: 2.5 },
      {
        name: 'Channeler Hope Joe',
        title: 'Channeler',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/channeler_joe.glb',
      }
    );

    // Marowak Ghost Spirit Barrier requiring Silph Scope
    for (const side of [-1, 1]) {
      this._addBoxProp(room, side * 3.7, -3.0, 4.2, 1.8, 0.4, 0x3b0764);
    }
    this._addLaserBarrier(room, 0, -3.0, 3.2, 0.35, 0xa855f7, () => this.isTowerMarowakCalmed());
    const ghostMesh = this._addBoxProp(room, 0, -2.4, 0.72, 1.15, 0.52, 0xc084fc, {
      collide: false,
      emissive: 0x9333ea,
      yOffset: 0.35,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: ghostMesh });
    ghostMesh.visible = !this.isTowerMarowakCalmed() || Boolean(this._marowakAscending);
    this._dynamicSyncCallbacks.push(() => {
      ghostMesh.visible = !this.isTowerMarowakCalmed() || Boolean(this._marowakAscending);
    });
    room.entities.push({
      id: 'tower_marowak',
      kind: 'tower_marowak',
      mesh: ghostMesh,
      x: 0,
      z: -2.4,
      interactRadius: 2.3,
      checkVisible: () => !this.isTowerMarowakCalmed(),
    });

    this._addTrainerById(
      room,
      'tower_rocket',
      { x: 0, z: -3.9, yaw: 0, interactRadius: 2.4 },
      { sightRange: 4.5, encounterMusic: 'meetEvilTrainer', modelUrl: '/models/npcs/rocket_grunt.glb' }
    );

    // Mr. Fuji Joe rescued at the top altar
    const fujiData = this._getStoryNpcData('mr_fuji_joe', {
      name: 'Mr. Fuji Joe',
      role: 'story',
      modelUrl: '/models/npcs/mr_fuji.glb',
      giftKeyItemId: 'poke_flute',
      storyFlag: 'fuji_saved',
    });
    const fujiEnt = this._addNpcEntity(room, {
      id: 'mr_fuji_joe',
      kind: 'story_npc',
      npc: fujiData,
      x: 0,
      z: -5.2,
      yaw: 0,
      label: fujiData.label || 'Rescue Mr. Fuji Joe',
      interactRadius: 2.8,
      collide: true,
      checkVisible: () => !this.state.storyFlags.has('fuji_saved'),
    });
    fujiEnt.storyNpc = fujiData;

    this._addExitOrStairMat(room, 0, 6.6, {
      exitToOverworld: 'pokemon_tower',
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_escape_rope',
      x: 3.2,
      z: 5.2,
      storyFlag: 'tower_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_awakening',
      x: -2.8,
      z: 0.8,
      storyFlag: 'tower_awakening_taken',
      itemId: 'awakening',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_rare_candy',
      x: 2.8,
      z: -1.6,
      storyFlag: 'tower_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_tower_joe_nugget',
      x: -2.6,
      z: -5.6,
      storyFlag: 'tower_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  },

  _buildSilphCo(idx) {
    const room = this._createRoomShell('silph_co', idx, 'SAFFRON · SILPH CO. HQ', 7.0, 9.0, {
      floorTex: createCheckeredFloorTexture('#f1f5f9', '#cbd5e1', 12),
      wallColor: 0xe2e8f0,
      trimColor: 0x0284c7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 7.2, yaw: Math.PI },
    };

    // Corporate royal-blue runner carpet + inlaid "J" floor crest
    this._addRug(room, 0, 2.5, 2.4, 9.2, 0x1d4ed8, 0x93c5fd);
    const silphCrest = createJoeFloorCrestMesh(1.35, 'silph');
    silphCrest.position.set(0, 0.015, 3.2);
    room.group.add(silphCrest);

    // Wing partition walls: West Wing (x < -2.6), Central ([-2.6, 2.6]), East Wing (x > 2.6)
    this._addBoxProp(room, -2.6, 0.2, 0.3, 2.2, 17.6, 0x334155);
    this._addBoxProp(room, 2.6, 0.2, 0.3, 2.2, 17.6, 0x334155);
    // Boardroom horizontal barrier at z = -2.0 with central Card Key Door
    this._addBoxProp(room, -1.9, -2.0, 1.3, 2.2, 0.32, 0x334155);
    this._addBoxProp(room, 1.9, -2.0, 1.3, 2.2, 0.32, 0x334155);

    const isCardDoorOpen = () =>
      Boolean(
        this._silphCardDoorOpen ||
          this.state.storyFlags.has('silph_card_door_open') ||
          this.state.storyFlags.has('silph_saved')
      );
    this._addLaserBarrier(room, 0, -2.0, 2.5, 0.28, 0x6366f1, isCardDoorOpen);
    room.entities.push({
      id: 'silph_card_door',
      kind: 'card_key_door',
      x: 0,
      z: -1.4,
      interactRadius: 2.2,
      checkVisible: () => !isCardDoorOpen(),
    });

    // Teleporter warp pads forming connected wing circuit:
    // Lobby -> West Wing, West Wing -> Lobby, West Wing -> East Wing, East Wing -> West Wing, East Wing -> Central Ante-chamber
    this._addTeleporterPad(room, -1.6, 5.2, { x: -4.8, z: 5.2, yaw: Math.PI }); // Lobby -> West
    this._addTeleporterPad(room, -4.8, 7.2, { x: 1.5, z: 5.2, yaw: Math.PI }, { color: 0x38bdf8 }); // West -> Lobby
    this._addTeleporterPad(room, -4.8, -6.8, { x: 4.8, z: 5.2, yaw: Math.PI }); // West -> East
    this._addTeleporterPad(room, 4.8, 7.2, { x: -4.8, z: -4.8, yaw: Math.PI }, { color: 0x38bdf8 }); // East -> West
    this._addTeleporterPad(room, 4.8, -6.8, { x: 0, z: 0.4, yaw: Math.PI }, { color: 0xfacc15 }); // East -> Central near Card Door

    // Card Key pickup in West Wing
    this._addBoxProp(room, -4.8, -2.2, 1.4, 0.78, 0.85, 0x475569);
    const keyMesh = this._addBoxProp(room, -4.8, -2.2, 0.42, 0.14, 0.28, 0x6366f1, {
      collide: false,
      emissive: 0x4f46e5,
      yOffset: 0.78,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: keyMesh });
    const isCardKeyVisible = () =>
      !this._hasKeyItem('card_key') && !this._silphCardKeyTaken && !this.state.storyFlags.has('silph_saved');
    keyMesh.visible = isCardKeyVisible();
    this._dynamicSyncCallbacks.push(() => {
      keyMesh.visible = isCardKeyVisible();
    });
    room.entities.push({
      id: 'silph_card_key',
      kind: 'card_key_pickup',
      mesh: keyMesh,
      x: -4.8,
      z: -1.8,
      interactRadius: 2.2,
      label: 'Pick up Card Key',
      checkVisible: isCardKeyVisible,
    });

    // Executive boardroom dais
    this._addBoxProp(room, 0, -6.8, 4.2, 0.24, 2.8, 0x1e293b, { collide: false });

    // Team Rocket Grunt Joe (central lobby)
    this._addTrainerById(
      room,
      'silph_rocket',
      { x: 0, z: 2.8, yaw: 0, interactRadius: 2.5 },
      {
        name: 'Team Rocket Grunt Joe',
        title: 'Team Rocket',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/rocket_grunt.glb',
      }
    );

    // Rival in East Wing
    this._addTrainerById(
      room,
      'silph_rival',
      { x: 4.8, z: -0.6, yaw: 0, interactRadius: 2.6 },
      {
        name: '{RIVAL}',
        title: 'Rival',
        sightRange: 0,
        encounterMusic: 'meetRival',
        modelUrl: '/models/npcs/rival.glb',
      }
    );

    // Boss Giovanni Joe in Boardroom
    this._addTrainerById(
      room,
      'silph_giovanni',
      { x: 0, z: -4.6, yaw: 0, interactRadius: 2.6 },
      {
        name: 'Boss Giovanni Joe',
        title: 'Team Rocket Boss',
        sightRange: 0,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/giovanni_joe.glb',
      }
    );

    // Silph Co. President Joe (Master Ball + Lapras)
    const presData = this._getStoryNpcData('silph_president', {
      name: 'Silph President Joe',
      role: 'story',
      modelUrl: '/models/npcs/scientist_joe.glb',
      giftItemId: 'master_joeball',
      giftQty: 1,
      giftSpeciesId: 'frostajoe',
      giftLevel: 15,
      storyFlag: 'silph_saved',
    });
    const presEnt = this._addNpcEntity(room, {
      id: 'silph_president',
      kind: 'story_npc',
      npc: presData,
      x: 0,
      z: -7.2,
      yaw: 0,
      label: presData.label || 'Talk to Silph Co. President Joe',
      interactRadius: 2.8,
    });
    presEnt.storyNpc = presData;

    this._addExitOrStairMat(room, 0, 8.2, {
      exitToOverworld: 'silph_co',
    });

    // Silph Co. Lapras Employee in East Wing
    this._addStoryNpc(room, {
      id: 'silph_lapras_npc',
      name: 'Silph Researcher Joe',
      modelUrl: '/models/npcs/scientist_joe.glb',
      x: 3.8,
      z: -3.2,
      yaw: -0.3,
      storyFlag: 'silph_lapras_taken',
      giftSpeciesId: 'frostajoe',
      giftLevel: 15,
      label: 'Talk to Silph Researcher (Laprajoe)',
      dialogue: [
        'We kept this gentle Lv.15 LAPRAJOE safe in our Silph Co. lab so Team Rocket wouldn’t steal it!',
        'Please take care of it on your journey, {PLAYER}!',
      ],
      dialogueSuccess: [
        '{PLAYER} received Lv.15 LAPRAJOE from the Silph Co. researcher! It makes a wonderful Surf partner!',
      ],
      dialogueDone: [
        'Take good care of that Laprajoe, {PLAYER}! It loves swimming across Copolla’s sea routes!',
      ],
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'silph_co_hyper_potion',
      x: -3.8,
      z: 2.0,
      storyFlag: 'silph_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_max_repel',
      x: -3.8,
      z: -4.0,
      storyFlag: 'silph_max_repel_taken',
      itemId: 'max_repel',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_rare_candy',
      x: 3.8,
      z: 2.4,
      storyFlag: 'silph_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'silph_co_ultra_joeball',
      x: -1.5,
      z: -6.6,
      storyFlag: 'silph_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
  },

  _buildPokemonMansion(idx) {
    const room = this._createRoomShell('pokemon_mansion', idx, 'CINNABAR · COPOLLAMON MANSION', 6.2, 7.4, {
      floorTex: createCheckeredFloorTexture('#57534e', '#44403c', 10),
      wallColor: 0x3f3f46,
      trimColor: 0x991b1b,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.4, yaw: Math.PI },
    };

    // Weathered crimson carpet + "Diary of Dr. Joe" journal prop
    this._addRug(room, 0, 0.4, 2.2, 9.2, 0x7f1d1d, 0x78716c);
    const mansionDiary = createDiaryOfDrJoeProp({ withPedestal: true });
    mansionDiary.position.set(2.4, 0, 3.6);
    room.group.add(mansionDiary);
    room.entities.push({
      id: 'mansion_diary_dr_joe',
      kind: 'npc',
      x: 2.4,
      z: 3.6,
      interactRadius: 2.0,
      label: 'Read Diary of Dr. Joe',
      npc: {
        id: 'mansion_diary_dr_joe',
        name: 'Diary of Dr. Joe',
        dialogue: [
          'Diary of Dr. Joe — Feb. 6: We discovered a brand-new Copollamon deep in the jungle.',
          'Feb. 10: We christened it Mewjoe. It already looks suspiciously like Joe.',
        ],
      },
    });

    // Security shutter wall at z = -2.2 with central door controlled by Switch Statues
    this._addBoxProp(room, -3.9, -2.2, 4.6, 1.8, 0.36, 0x44403c);
    this._addBoxProp(room, 3.9, -2.2, 4.6, 1.8, 0.36, 0x44403c);
    this._addLaserBarrier(room, 0, -2.2, 3.2, 0.32, 0xef4444, () => this._mansionSwitchState);
    // Secondary decorative shutter on east side that toggles opposite
    this._addLaserBarrier(room, 4.0, 1.2, 2.4, 0.32, 0xef4444, () => !this._mansionSwitchState);

    // Interactive Mewtwo Statue Switches
    for (const [sid, sx, sz] of [
      ['mansion_switch_1', -3.8, 1.2],
      ['mansion_switch_2', -3.8, -4.8],
    ]) {
      this._addBoxProp(room, sx, sz, 1.0, 1.5, 1.0, 0x78716c);
      const gem = this._addBoxProp(room, sx, sz + 0.52, 0.35, 0.35, 0.08, 0xef4444, {
        collide: false,
        emissive: 0xdc2626,
        yOffset: 0.9,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: gem });
      room.entities.push({
        id: sid,
        kind: 'mansion_switch',
        x: sx,
        z: sz + 0.5,
        interactRadius: 2.2,
        label: 'Press Mewtwojoe Statue Switch',
      });
    }

    // Twin Mewtwo Containment Capsules
    const glassMat = getGlassMat(0x67e8f9, 0x06b6d4, 0.42, {
      transparent: true,
      opacity: 0.65,
    });
    const metalMat = getStdMat(0x334155, 0.65);
    for (const cx of [-2.4, 2.4]) {
      const cz = -4.6;
      this._addDecor(room, getCylGeo(0.8, 0.9, 0.42, 16), metalMat, cx, 0.21, cz);
      const tube = new THREE.Mesh(getCylGeo(0.62, 0.62, 1.8, 16), glassMat);
      tube.position.set(cx, 1.32, cz);
      room.group.add(tube);
      this._addDecor(room, getCylGeo(0.76, 0.8, 0.32, 16), metalMat, cx, 2.38, cz);
      const core = this._addBoxProp(room, cx, cz, 0.4, 0.56, 0.4, 0xa855f7, {
        collide: false,
        emissive: 0x9333ea,
        yOffset: 1.02,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: core });
      room.circles.push({ x: cx, z: cz, radius: 0.9 });
    }

    // Research Pedestal + Mewtwo Diary & Secret Key
    this._addBoxProp(room, 0, -4.8, 1.1, 0.95, 0.95, 0x292524);
    const diaryMesh = this._addBoxProp(room, 0, -4.8, 0.58, 0.14, 0.46, 0xef4444, {
      collide: false,
      emissive: 0xdc2626,
      yOffset: 0.95,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: diaryMesh });

    const journalData = this._getStoryNpcData('mansion_journal', {
      name: 'Copollamon Mansion Diary',
      role: 'story',
      giftKeyItemId: 'secret_key',
      storyFlag: 'has_secret_key',
    });
    room.entities.push({
      id: 'mansion_journal',
      kind: 'story_npc',
      npc: journalData,
      storyNpc: journalData,
      x: 0,
      z: -4.8,
      interactRadius: 2.6,
      label: journalData.label || 'Read Mewtwojoe Diary & Take Secret Key',
    });

    this._addExitOrStairMat(room, 0, 6.6, {
      exitToOverworld: 'pokemon_mansion',
    });

    // Mansion Trainers
    this._addTrainerById(room, 'mansion_burglar_arnie', { x: 3.6, z: 3.4, yaw: -0.5, interactRadius: 2.5 });
    this._addTrainerById(room, 'mansion_scientist_braydon', { x: -1.8, z: -0.4, yaw: 0.25, interactRadius: 2.5 });
    this._addTrainerById(room, 'mansion_burglar_simon', { x: 4.2, z: -3.6, yaw: -0.4, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_escape_rope',
      x: -4.4,
      z: 5.0,
      storyFlag: 'mansion_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_fire_stone',
      x: 4.6,
      z: -0.4,
      storyFlag: 'mansion_fire_stone_taken',
      itemId: 'fire_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_rare_candy',
      x: -4.6,
      z: -0.6,
      storyFlag: 'mansion_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'pokemon_mansion_max_potion',
      x: 0.0,
      z: -6.1,
      storyFlag: 'mansion_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
  },

  // ---------- Remaining Kanto Dungeons & Connectors ----------

  _buildMtMoon(idx) {
    const room = this._createRoomShell('mt_moon', idx, 'MT. MOON CAVERN', 7.4, 7.4, {
      floorTex: createCaveFloorTexture('stone'),
      wallColor: 0x475569,
      trimColor: 0x334155,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: -4.8, z: 4.8, yaw: Math.PI },
      mt_moon: { x: -4.8, z: 4.8, yaw: Math.PI },
      mt_moon_east: { x: 5.2, z: -4.6, yaw: 0 },
    };

    // Winding faceted cave rock outcrops leaving 2.4m+ passages
    const mtStrata = getCavePalette('mt_moon').strata;
    this._addCaveRockOutcrop(room, -1.6, 3.2, 4.4, 1.8, 1.2, mtStrata);
    this._addCaveRockOutcrop(room, 3.4, 1.2, 4.2, 1.8, 1.2, mtStrata);
    this._addCaveRockOutcrop(room, -3.4, -1.6, 4.2, 1.8, 1.2, mtStrata);

    // Ancient Fossil Pedestal
    this._addBoxProp(room, 0.4, -4.8, 1.4, 0.85, 1.0, 0x78716c);
    const createFossilPedestalGroup = (x, z, placeholderColor, itemId) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0.85, z);
      const placeholder = new THREE.Mesh(
        getBoxGeo(0.24, 0.16, 0.24),
        getStdMat(placeholderColor, 0.82, 0.05)
      );
      placeholder.position.y = 0.08;
      placeholder.castShadow = true;
      placeholder.receiveShadow = true;
      grp.add(placeholder);
      room.group.add(grp);

      const url = getItemModelUrl(itemId);
      if (url) {
        instantiateModel(url, { targetHeight: 0.36 })
          .then((inst) => {
            if (!inst) return;
            if (!this.rooms.has(room.id)) {
              inst.dispose?.();
              return;
            }
            if (placeholder.parent === grp) {
              grp.remove(placeholder);
            }
            grp.add(inst.root);
            if (!Array.isArray(room._propInstances)) room._propInstances = [];
            room._propInstances.push(inst);
          })
          .catch(() => {});
      }
      return grp;
    };
    const helixMesh = createFossilPedestalGroup(0.05, -4.8, 0xd6d3d1, 'helix_fossil');
    const domeMesh = createFossilPedestalGroup(0.75, -4.8, 0xa8a29e, 'dome_fossil');
    room.mtMoonHelixMesh = helixMesh;
    room.mtMoonDomeMesh = domeMesh;
    const syncMtMoonFossils = () => {
      const taken = this.state.storyFlags.has('mtmoon_fossil_taken') && !this._mtMoonFossilSceneActive;
      if (helixMesh) helixMesh.visible = !taken;
      if (domeMesh) domeMesh.visible = !taken;
    };
    syncMtMoonFossils();
    this._dynamicSyncCallbacks.push(syncMtMoonFossils);
    const fossilData = this._getStoryNpcData('mtmoon_fossils', {
      name: 'Mt. Moon Fossils',
      kindType: 'fossil_choice',
      storyFlag: 'mtmoon_fossil_taken',
      options: [
        { choice: 'helix', label: 'Helix Fossil (Omanytejoe Lv.15)', speciesId: 'omanytejoe', level: 15 },
        { choice: 'dome', label: 'Dome Fossil (Kabutojoe Lv.15)', speciesId: 'kabutojoe', level: 15 },
      ],
    });
    room.entities.push({
      id: 'mtmoon_fossils',
      kind: 'story_npc',
      npc: fossilData,
      storyNpc: fossilData,
      x: 0.4,
      z: -4.8,
      interactRadius: 2.3,
      label: fossilData.label || 'Inspect Ancient Fossils (Helix / Dome)',
    });

    // Moon Stone orb in NW lunar crater
    const moonOrb = this._addBoxProp(room, -5.4, -4.8, 0.46, 0.46, 0.46, 0x38bdf8, {
      collide: false,
      emissive: 0x0ea5e9,
      yOffset: 0.25,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: moonOrb });
    const moonStoneTaken = () => this.state.storyFlags.has('mtmoon_moon_stone_taken');
    moonOrb.visible = !moonStoneTaken();
    this._dynamicSyncCallbacks.push(() => {
      moonOrb.visible = !moonStoneTaken();
    });
    const moonStoneData = {
      id: 'mtmoon_moon_stone',
      name: 'Moon Stone Deposit',
      storyFlag: 'mtmoon_moon_stone_taken',
      giftItemId: 'moon_stone',
      giftQty: 1,
      dialogue: ['A glowing MOON STONE rested in the Mt. Moon crater! Put it in your Bag!'],
    };
    room.entities.push({
      id: 'mtmoon_moon_stone',
      kind: 'story_npc',
      mesh: moonOrb,
      npc: moonStoneData,
      storyNpc: moonStoneData,
      x: -5.4,
      z: -4.8,
      interactRadius: 2.0,
      label: 'Pick up Moon Stone',
      checkVisible: () => !moonStoneTaken(),
    });

    this._addTrainerById(room, 'mtmoon_rocket', { x: -2.2, z: 0.8, yaw: 0, interactRadius: 2.5 });
    this._addTrainerById(room, 'super_nerd_moon', { x: 0.4, z: -2.4, yaw: 0, interactRadius: 2.5 });

    // West Exit (Route 3) & East Exit (Route 4)
    this._addExitOrStairMat(room, -4.8, 6.5, { exitToOverworld: 'mt_moon' });
    this._addExitOrStairMat(room, 5.2, -6.3, { isStairs: true, stairsUp: true, exitToOverworld: 'mt_moon_east' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_potion',
      x: 4.8,
      z: 5.2,
      storyFlag: 'mtmoon_potion_taken',
      itemId: 'potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_rare_candy',
      x: -5.5,
      z: 0.4,
      storyFlag: 'mtmoon_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_escape_rope',
      x: 5.2,
      z: -1.2,
      storyFlag: 'mtmoon_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'mt_moon_great_joeball',
      x: -2.6,
      z: -5.2,
      storyFlag: 'mtmoon_great_joeball_taken',
      itemId: 'great_joeball',
      qty: 2,
    });
  },

  _buildDiglettsCave(idx) {
    const room = this._createRoomShell('digletts_cave', idx, "DIGLETTJOE'S CAVE", 4.8, 9.0, {
      floorTex: createCaveFloorTexture('earth'),
      wallColor: 0x5c2d0c,
      trimColor: 0x92400e,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: -6.3, yaw: 0 },
      digletts_cave: { x: 0, z: -6.3, yaw: 0 },
      digletts_cave_s: { x: 0, z: 6.3, yaw: Math.PI },
    };

    for (const [rx, rz] of [
      [-2.2, -3.5],
      [2.2, -0.5],
      [-2.2, 2.5],
      [2.2, 4.5],
    ]) {
      this._addCavePillar(room, rx, rz, 0.48, 0.72, 1.48, 0x78350f, { collide: true, radius: 0.72, seed: 31 });
    }

    // North Exit (Route 2) & South Exit (Route 11)
    this._addExitOrStairMat(room, 0, -8.1, { isStairs: true, stairsUp: true, exitToOverworld: 'digletts_cave' });
    this._addExitOrStairMat(room, 0, 8.1, { exitToOverworld: 'digletts_cave_s' });
  },

  _buildUnderground56(idx) {
    const room = this._createRoomShell('underground_5_6', idx, 'UNDERGROUND PATH (R5–R6)', 3.2, 9.0, {
      floorTex: createIndustrialFloorTexture('concrete'),
      wallColor: 0x64748b,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: 0, z: -6.3, yaw: 0 },
      underground_5_6_n: { x: 0, z: -6.3, yaw: 0 },
      underground_5_6_s: { x: 0, z: 6.3, yaw: Math.PI },
    };

    this._addRug(room, 0, 0, 1.6, 13.5, 0x475569, 0xe2e8f0);
    for (const bz of [-4.0, 0, 4.0]) {
      for (const side of [-1, 1]) {
        const lgt = this._addBoxProp(room, side * 3.05, bz, 0.08, 0.25, 1.2, 0xfef08a, {
          collide: false,
          emissive: 0xfacc15,
          yOffset: 2.1,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: lgt });
      }
    }

    this._addExitOrStairMat(room, 0, -8.1, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_5_6_n' });
    this._addExitOrStairMat(room, 0, 8.1, { exitToOverworld: 'underground_5_6_s' });

    this._addInteriorItemOrb(room, {
      id: 'underground_5_6_full_restore',
      x: 1.6,
      z: 0.0,
      storyFlag: 'underground_5_6_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  },

  _buildUnderground78(idx) {
    const room = this._createRoomShell('underground_7_8', idx, 'UNDERGROUND PATH (R7–R8)', 9.0, 3.2, {
      floorTex: createIndustrialFloorTexture('concrete'),
      wallColor: 0x64748b,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: -6.2, z: 0, yaw: Math.PI * 0.5 },
      underground_7_8_w: { x: -6.2, z: 0, yaw: Math.PI * 0.5 },
      underground_7_8_e: { x: 6.2, z: 0, yaw: -Math.PI * 0.5 },
    };

    this._addRug(room, 0, 0, 13.5, 1.6, 0x475569, 0xe2e8f0);
    for (const bx of [-4.0, 0, 4.0]) {
      const lgt = this._addBoxProp(room, bx, -3.05, 1.2, 0.25, 0.08, 0xfef08a, {
        collide: false,
        emissive: 0xfacc15,
        yOffset: 2.1,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: lgt });
    }

    this._addExitOrStairMat(room, -7.8, 0, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_7_8_w' });
    this._addExitOrStairMat(room, 7.8, 0, { isStairs: true, stairsUp: true, exitToOverworld: 'underground_7_8_e' });

    this._addInteriorItemOrb(room, {
      id: 'underground_7_8_joe_nugget',
      x: 0.0,
      z: 1.6,
      storyFlag: 'underground_7_8_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  },

  _buildSSAnne(idx) {
    const room = this._createRoomShell('ss_anne', idx, 'S.S. ANNE · LUXURY LINER', 6.2, 8.4, {
      floorTex: createWoodFloorTexture('#c99660', '#b8824b', '#8c5d30'),
      wallColor: 0xfef9ef,
      trimColor: 0x0284c7,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 6.2, yaw: Math.PI },
    };

    this._addRug(room, 0, 0.2, 2.6, 11.4, 0xb91c1c, 0xfacc15);
    // Captain's Cabin partition walls leaving 2.8m doorway
    this._addBoxProp(room, -3.8, -3.6, 4.8, 2.0, 0.35, 0x78350f);
    this._addBoxProp(room, 3.8, -3.6, 4.8, 2.0, 0.35, 0x78350f);
    // Captain's desk & brass nautical rail props
    this._addBoxProp(room, 0, -5.4, 2.4, 0.85, 0.8, 0x78350f);
    for (const sx of [-4.4, 4.4]) {
      this._addDiningSet(room, sx, 2.4, { hasRunner: true, tableW: 1.4, chairOffset: 1.0 });
    }

    this._addTrainerById(room, 'rival_ss_anne', { x: 0, z: 0.6, yaw: 0, sightRange: 4.5, interactRadius: 2.6 });

    const capData = this._getStoryNpcData('ss_anne_captain', {
      name: 'S.S. Anne Captain Joe',
      role: 'story',
      modelUrl: '/models/npcs/captain_joe.glb',
      giftKeyItemId: 'hm01_cut',
      storyFlag: 'got_hm01_cut',
    });
    const capEnt = this._addNpcEntity(room, {
      id: 'ss_anne_captain',
      kind: 'story_npc',
      npc: capData,
      x: 0,
      z: -6.4,
      yaw: 0,
      label: capData.label || 'Help Seasick Captain (HM01 Cut)',
      interactRadius: 2.8,
    });
    capEnt.storyNpc = capData;

    this._addExitOrStairMat(room, 0, 7.5, { exitToOverworld: 'ss_anne' });

    // S.S. Anne Deck & Cabin Trainers
    this._addTrainerById(room, 'ss_anne_sailor_huey', { x: -2.6, z: 4.6, yaw: Math.PI * 0.25, interactRadius: 2.5 });
    this._addTrainerById(room, 'ss_anne_gentleman_thomas', { x: 2.6, z: -1.2, yaw: -Math.PI * 0.35, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_ether',
      x: 4.6,
      z: 5.8,
      storyFlag: 'ss_anne_ether_taken',
      itemId: 'ether',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_rare_candy',
      x: -4.6,
      z: -1.4,
      storyFlag: 'ss_anne_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'ss_anne_max_potion',
      x: 4.5,
      z: -5.8,
      storyFlag: 'ss_anne_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
  },

  _buildRocketHideout(idx) {
    const room = this._createRoomShell('rocket_hideout', idx, 'CELADON · ROCKET HIDEOUT', 6.4, 8.4, {
      floorTex: createIndustrialFloorTexture('hideout'),
      wallColor: 0x1e293b,
      trimColor: 0xef4444,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 4.8, z: 5.4, yaw: Math.PI },
    };

    // Hideout storage partitions + spin-tile warehouse floor + "R-J" floor decals & Wanted Posters
    const rjLobby = createJoeFloorCrestMesh(1.15, 'rocket_rj');
    rjLobby.position.set(0, 0.015, 5.4);
    room.group.add(rjLobby);
    const rjBoss = createJoeFloorCrestMesh(1.3, 'rocket_rj');
    rjBoss.position.set(0, 0.015, -5.6);
    room.group.add(rjBoss);
    for (const px of [-2.8, 2.8]) {
      const rp = createFramedJoePortrait('wanted_giovanni', { scale: 0.96 });
      rp.position.set(px, 1.55, -8.32);
      room.group.add(rp);
    }
    this._addBoxProp(room, 0, 3.6, 5.2, 1.6, 0.45, 0x475569);
    this._addBoxProp(room, -1.8, -0.4, 2.2, 1.6, 1.2, 0x334155);
    this._addBoxProp(room, 0, -4.0, 4.4, 0.2, 2.2, 0x7f1d1d, { collide: false });

    // Spin tile path: East lobby (2.4, 5.4) West -> (-4.4, 5.4) -> (-4.4, 4.0) North -> (-4.4, -2.5) -> (-3.0, -2.5) East -> (2.4, -2.5)
    this._addSpinTile(room, 2.4, 5.4, -1, 0, -4.4, 5.4, { color: 0xef4444 });
    this._addStopTile(room, -4.4, 5.4);
    this._addSpinTile(room, -4.4, 4.0, 0, -1, -4.4, -2.5, { color: 0xef4444 });
    this._addStopTile(room, -4.4, -2.5);
    this._addSpinTile(room, -3.0, -2.5, 1, 0, 2.4, -2.5, { color: 0xef4444 });
    this._addStopTile(room, 2.4, -2.5);
    // Quick return spin tile from command hall back to stairs
    this._addSpinTile(room, 4.8, -4.2, 0, 1, 4.8, 5.4, { color: 0xfacc15 });
    this._addStopTile(room, 4.8, 5.4);

    this._addTrainerById(room, 'hideout_grunt_1', { x: -4.4, z: 0.6, yaw: 0, interactRadius: 2.4 });
    this._addTrainerById(room, 'hideout_grunt_2', { x: 2.4, z: -0.5, yaw: 0, interactRadius: 2.4 });
    this._addTrainerById(room, 'hideout_giovanni', { x: 0, z: -6.2, yaw: 0, interactRadius: 2.8 });

    // Stairs Up back to Celadon Joe-Corner
    this._addExitOrStairMat(room, 4.8, 7.2, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'joe_corner',
      spawnKey: 'from_hideout',
    });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_escape_rope',
      x: 0.0,
      z: 5.8,
      storyFlag: 'hideout_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_hyper_potion',
      x: -4.8,
      z: 2.2,
      storyFlag: 'hideout_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_rare_candy',
      x: 4.6,
      z: 1.4,
      storyFlag: 'hideout_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_moon_stone',
      x: -4.8,
      z: -5.6,
      storyFlag: 'hideout_moon_stone_taken',
      itemId: 'moon_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rocket_hideout_joe_nugget',
      x: 4.8,
      z: -6.4,
      storyFlag: 'hideout_joe_nugget_taken',
      itemId: 'joe_nugget',
      qty: 1,
    });
  },

  _buildRockTunnel(idx) {
    const room = this._createRoomShell('rock_tunnel', idx, 'ROUTE 10 · ROCK TUNNEL', 7.4, 8.4, {
      floorTex: createCaveFloorTexture('dark_stone'),
      wallColor: 0x334155,
      trimColor: 0x475569,
      isDungeon: true,
      isDarkCave: true,
    });
    room.spawns = {
      default: { x: -4.8, z: -5.6, yaw: 0 },
      rock_tunnel_n: { x: -4.8, z: -5.6, yaw: 0 },
      rock_tunnel_s: { x: 4.8, z: 5.6, yaw: Math.PI },
    };

    // Winding faceted mountain rock outcrops
    const rtStrata = getCavePalette('rock_tunnel').strata;
    this._addCaveRockOutcrop(room, -1.5, -3.5, 4.8, 1.9, 1.1, rtStrata);
    this._addCaveRockOutcrop(room, 2.2, 0.2, 4.8, 1.9, 1.1, rtStrata);
    this._addCaveRockOutcrop(room, -2.2, 3.8, 4.8, 1.9, 1.1, rtStrata);

    this._addExitOrStairMat(room, -4.8, -7.4, { isStairs: true, stairsUp: true, exitToOverworld: 'rock_tunnel_n' });
    this._addExitOrStairMat(room, 4.8, 7.4, { exitToOverworld: 'rock_tunnel_s' });

    // Rock Tunnel Trainers
    this._addTrainerById(room, 'rock_tunnel_hiker_allen', { x: 2.4, z: -5.2, yaw: -0.4, interactRadius: 2.5 });
    this._addTrainerById(room, 'rock_tunnel_super_nerd_ashton', { x: -4.2, z: 0.2, yaw: 0.4, interactRadius: 2.5 });
    this._addTrainerById(room, 'rock_tunnel_jr_martha', { x: 2.2, z: 2.4, yaw: 0, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_escape_rope',
      x: 5.4,
      z: -6.0,
      storyFlag: 'rock_tunnel_escape_rope_taken',
      itemId: 'escape_rope',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_revive',
      x: -5.6,
      z: -1.8,
      storyFlag: 'rock_tunnel_revive_taken',
      itemId: 'revive',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'rock_tunnel_hyper_potion',
      x: -5.4,
      z: 6.2,
      storyFlag: 'rock_tunnel_hyper_potion_taken',
      itemId: 'hyper_potion',
      qty: 1,
    });
  },

  _buildPowerPlant(idx) {
    const room = this._createRoomShell('power_plant', idx, 'COPOLLA POWER PLANT', 6.8, 7.6, {
      floorTex: createIndustrialFloorTexture('plant'),
      wallColor: 0x334155,
      trimColor: 0xfacc15,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 5.6, yaw: Math.PI },
    };

    // Industrial turbine generators
    for (const pz of [2.5, -1.5]) {
      for (const side of [-1, 1]) {
        const px = side * 4.0;
        this._addBoxProp(room, px, pz, 1.6, 1.7, 1.6, 0x475569);
        const coil = this._addBoxProp(room, px, pz, 1.1, 0.35, 1.1, 0xfacc15, {
          collide: false,
          emissive: 0xeab308,
          yOffset: 1.7,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: coil });
      }
    }

    this._populateRoomStatics(room); // Spawns static_zapdos Lv.50
    this._addExitOrStairMat(room, 0, 6.8, { exitToOverworld: 'power_plant' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'power_plant_thunder_stone',
      x: -5.2,
      z: 5.2,
      storyFlag: 'power_plant_thunder_stone_taken',
      itemId: 'thunder_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_rare_candy',
      x: 5.2,
      z: 5.2,
      storyFlag: 'power_plant_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_ultra_joeball',
      x: -4.8,
      z: -5.0,
      storyFlag: 'power_plant_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
    this._addInteriorItemOrb(room, {
      id: 'power_plant_full_restore',
      x: 4.8,
      z: -5.0,
      storyFlag: 'power_plant_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  },

  _buildSafariSecretHouse(idx) {
    const room = this._createRoomShell('safari_secret_house', idx, 'SAFARI ZONE · SECRET HOUSE', 5.4, 5.4, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfefce8,
      trimColor: 0x65a30d,
    });
    room.spawns = {
      default: { x: 0, z: 3.4, yaw: Math.PI },
    };

    this._addRug(room, 0, 0, 3.2, 3.2, 0x4d7c0f, 0xfef08a);
    this._addBookshelf(room, -3.6, -4.4, 1.8);
    this._addPottedPlant(room, 4.0, -4.0);

    // Lost Gold Teeth pickup on lodge side table
    this._addBoxProp(room, -3.4, -1.0, 1.1, 0.72, 0.85, 0x78350f);
    const teethMesh = this._addBoxProp(room, -3.4, -1.0, 0.38, 0.16, 0.28, 0xfacc15, {
      collide: false,
      emissive: 0xeab308,
      yOffset: 0.72,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: teethMesh });
    const hasTeeth = () => this.state.storyFlags.has('got_gold_teeth') || this._hasKeyItem('gold_teeth');
    teethMesh.visible = !hasTeeth();
    this._dynamicSyncCallbacks.push(() => {
      teethMesh.visible = !hasTeeth();
    });
    const teethData = {
      id: 'safari_gold_teeth',
      name: 'Lost Gold Teeth',
      storyFlag: 'got_gold_teeth',
      giftKeyItemId: 'gold_teeth',
      dialogue: [
        'You found the Safari Warden’s GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!',
      ],
    };
    room.entities.push({
      id: 'safari_gold_teeth',
      kind: 'story_npc',
      mesh: teethMesh,
      npc: teethData,
      storyNpc: teethData,
      x: -3.4,
      z: -1.0,
      interactRadius: 2.1,
      label: 'Pick up Gold Teeth',
      checkVisible: () => !hasTeeth(),
    });

    const attData = this._getStoryNpcData('safari_secret_house_attendant', {
      name: 'Secret House Attendant',
      role: 'story',
      modelUrl: '/models/npcs/safari_warden.glb',
      giftKeyItemId: 'hm03_surf',
      storyFlag: 'got_hm03_surf',
    });
    const attEnt = this._addNpcEntity(room, {
      id: 'safari_secret_house_attendant',
      kind: 'story_npc',
      npc: attData,
      x: 0,
      z: -3.5,
      yaw: 0,
      label: attData.label || 'Claim Safari Secret Prize (HM03 Surf)',
      interactRadius: 2.6,
    });
    attEnt.storyNpc = attData;

    this._addExitOrStairMat(room, 0, 4.74, { exitToOverworld: 'safari_secret_house' });
  },

  _buildSeafoamIslands(idx) {
    const room = this._createRoomShell('seafoam_islands', idx, 'SEAFOAM ISLANDS CAVERN', 7.2, 8.0, {
      floorTex: createCaveFloorTexture('ice'),
      wallColor: 0x475569,
      trimColor: 0x94a3b8,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 4.5, z: 5.8, yaw: Math.PI },
      seafoam_islands: { x: 4.5, z: 5.8, yaw: Math.PI },
      seafoam_islands_w: { x: -4.5, z: 5.8, yaw: Math.PI },
    };

    // Frozen faceted glacial pillars & ice rock outcrops leaving 3.2m central bridge gated by twin Strength boulders
    const iceStrata = [0x475569, 0x94a3b8, 0xe0f2fe];
    this._addCaveRockOutcrop(room, -4.4, -1.5, 5.6, 1.8, 0.9, iceStrata);
    this._addCaveRockOutcrop(room, 4.4, -1.5, 5.6, 1.8, 0.9, iceStrata);
    for (const [ix, iz] of [
      [-4.6, 3.0],
      [4.6, 3.0],
      [-4.6, -5.0],
      [4.6, -5.0],
    ]) {
      this._addCavePillar(room, ix, iz, 0.48, 0.8, 1.85, 0x7dd3fc, {
        collide: true,
        radius: 0.8,
        emissive: 0x0284c7,
        seed: 57,
      });
    }

    // Pushable Strength boulders: pushing either sinks it into the ice chasm (-0.35m) clearing the path to Articuno!
    this._addStrengthBoulder(room, 'seafoam_boulder_1', -0.85, -1.5, -0.85, -3.1, -0.45);
    this._addStrengthBoulder(room, 'seafoam_boulder_2', 0.85, -1.5, 0.85, -3.1, -0.45);

    this._populateRoomStatics(room); // Spawns static_articuno Lv.50
    // East Exit (Route 20 East) & West Exit (Route 20 West)
    this._addExitOrStairMat(room, 4.8, 7.2, { exitToOverworld: 'seafoam_islands' });
    this._addExitOrStairMat(room, -4.8, 7.2, { exitToOverworld: 'seafoam_islands_w' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'seafoam_water_stone',
      x: -5.4,
      z: 0.8,
      storyFlag: 'seafoam_water_stone_taken',
      itemId: 'water_stone',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'seafoam_ultra_joeball',
      x: 5.4,
      z: 0.8,
      storyFlag: 'seafoam_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 2,
    });
    this._addInteriorItemOrb(room, {
      id: 'seafoam_full_restore',
      x: 2.8,
      z: -5.8,
      storyFlag: 'seafoam_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  },

  _buildVictoryRoad(idx) {
    const room = this._createRoomShell('victory_road', idx, 'ROUTE 23 · VICTORY ROAD', 7.4, 8.8, {
      floorTex: createCaveFloorTexture('victory'),
      wallColor: 0x475569,
      trimColor: 0xd97706,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: -4.8, z: 6.0, yaw: Math.PI },
      victory_road_s: { x: -4.8, z: 6.0, yaw: Math.PI },
      victory_road_n: { x: 4.8, z: -6.0, yaw: 0 },
    };

    // Faceted cavern rock outcrops
    const vrStrata = getCavePalette('victory_road').strata;
    this._addCaveRockOutcrop(room, 2.0, 3.6, 5.4, 1.8, 1.0, vrStrata);
    this._addCaveRockOutcrop(room, -4.4, -0.8, 5.6, 1.8, 1.0, vrStrata);

    // North Gate barrier at z = -4.2 opened by pushing boulder onto floor pressure switch
    this._addCaveRockOutcrop(room, 1.2, -4.2, 3.8, 1.8, 0.4, vrStrata);
    const isNorthGateOpen = () =>
      Boolean(
        this.state.pushedBoulders.has('victory_boulder_1') ||
          this.state.storyFlags.has('pushed_victory_boulder_1') ||
          this.state.storyFlags.has('victory_road_gate_open')
      );
    this._addLaserBarrier(room, 5.2, -4.2, 4.2, 0.35, 0xf59e0b, isNorthGateOpen);

    // Glowing Floor Pressure Switch at (0, 1.2)
    const switchPad = this._addBoxProp(room, 0, 1.2, 1.2, 0.05, 1.2, 0xfacc15, {
      collide: false,
      emissive: 0xd97706,
      yOffset: 0.01,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: switchPad });
    this._addStrengthBoulder(room, 'victory_boulder_1', -1.8, 1.2, 0, 1.2, 0);

    this._populateRoomStatics(room); // Spawns static_moltres Lv.50 at (0, -6)

    // South Exit (Route 23) & North Exit (Indigo Plateau approach)
    this._addExitOrStairMat(room, -4.8, 7.8, { exitToOverworld: 'victory_road_s' });
    this._addExitOrStairMat(room, 4.8, -7.8, { isStairs: true, stairsUp: true, exitToOverworld: 'victory_road_n' });

    // Victory Road Trainers
    this._addTrainerById(room, 'victory_cooltrainer_naomi', { x: -2.2, z: 4.4, yaw: 0.3, interactRadius: 2.5 });
    this._addTrainerById(room, 'victory_blackbelt_daisuke', { x: 4.6, z: 0.8, yaw: -0.35, interactRadius: 2.5 });
    this._addTrainerById(room, 'victory_cooltrainer_rolando', { x: -3.8, z: -3.2, yaw: 0.4, interactRadius: 2.5 });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'victory_road_rare_candy',
      x: 5.4,
      z: 5.8,
      storyFlag: 'victory_road_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'victory_road_full_restore',
      x: -5.6,
      z: 1.8,
      storyFlag: 'victory_road_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'victory_road_tm05_hyper_beam',
      x: -5.4,
      z: -6.4,
      storyFlag: 'victory_road_tm05_taken',
      itemId: 'tm05_hyper_beam',
      qty: 1,
    });
  },

  _buildCeruleanCave(idx) {
    const room = this._createRoomShell('cerulean_cave', idx, 'CERULEAN CAVE · UNKNOWN DUNGEON', 7.4, 8.4, {
      floorTex: createCaveFloorTexture('crystal'),
      wallColor: 0x3b0764,
      trimColor: 0x6d28d9,
      isDungeon: true,
    });
    room.spawns = {
      default: { x: 0, z: 6.4, yaw: Math.PI },
    };

    // Crystal bridge & glowing faceted violet crystal spires
    this._addRug(room, 0, 0.2, 2.8, 11.5, 0x4338ca, 0xc084fc);
    for (const [cx, cz] of [
      [-4.6, 2.8],
      [4.6, 2.8],
      [-4.6, -2.6],
      [4.6, -2.6],
    ]) {
      this._addCavePillar(room, cx, cz, 0.24, 0.72, 2.15, 0xa855f7, {
        collide: true,
        radius: 0.75,
        emissive: 0x7c3aed,
        seed: 71,
      });
    }

    this._populateRoomStatics(room); // Spawns static_mewtwo Lv.70 (legendary)
    this._addExitOrStairMat(room, 0, 7.6, { exitToOverworld: 'cerulean_cave' });

    // Floor item orbs
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_max_potion',
      x: -5.4,
      z: 5.8,
      storyFlag: 'cerulean_cave_max_potion_taken',
      itemId: 'max_potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_ultra_joeball',
      x: 5.4,
      z: 5.8,
      storyFlag: 'cerulean_cave_ultra_joeball_taken',
      itemId: 'ultra_joeball',
      qty: 3,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_rare_candy',
      x: -5.4,
      z: 0.0,
      storyFlag: 'cerulean_cave_rare_candy_taken',
      itemId: 'rare_candy',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'cerulean_cave_full_restore',
      x: 5.4,
      z: -5.6,
      storyFlag: 'cerulean_cave_full_restore_taken',
      itemId: 'full_restore',
      qty: 1,
    });
  },

  _buildViridianForest(idx) {
    const room = this._createRoomShell('viridian_forest', idx, 'VIRIDIAN FOREST', 9.0, 9.5, {
      floorTex: createForestFloorTexture(),
      wallColor: 0x052e16,
      trimColor: 0x4d7c0f,
      isDungeon: true,
      northOpenRanges: [[-5.7, -3.3]],
    });
    room.spawns = {
      default: { x: -4.5, z: 7.0, yaw: Math.PI },
      viridian_forest_s: { x: -4.5, z: 7.0, yaw: Math.PI },
      viridian_forest_n: { x: -4.5, z: -6.2, yaw: 0 },
    };

    // Clear warm packed-dirt S-curve trail connecting South exit -> East -> Middle West -> North-East -> North exit
    createForestTrail(room, (r, geo, mat, dx, dy, dz, opts) => this._addDecor(r, geo, mat, dx, dy, dz, opts));

    // Dark pine-forest perimeter trees (leaving North exit around x = -4.5 clear)
    for (const pz of [-7.6, -5.8, -4.0, -2.2, -0.4, 1.4, 3.2, 5.0, 6.8]) {
      this._addForestTree(room, -8.3, pz, { scale: 1.05, collide: true, radius: 0.62 });
      this._addForestTree(room, 8.3, pz, { scale: 1.05, collide: true, radius: 0.62 });
    }
    for (const px of [-7.2, -2.0, -0.2, 1.6, 3.4, 5.2, 7.0]) {
      this._addForestTree(room, px, -8.75, { scale: 1.02, collide: true, radius: 0.62 });
    }

    // Iconic winding S-curve tree hedges (x in [-8..8], z in [-8.5..8.5])
    // 1. South-West hedge forces path East toward (5.2, 6.4) then North
    this._addForestHedge(room, -3.0, 4.2, 10.6, 1.3);
    // 2. Middle-East hedge forces path West toward (-5.0, 2.0) then North
    this._addForestHedge(room, 3.0, 0.0, 10.6, 1.3);
    // 3. North-West hedge forces path East toward (5.0, -2.0) then North & West to North exit
    this._addForestHedge(room, -3.0, -4.0, 10.6, 1.3);

    // Tall-grass patches along the walkable S-curve trail (non-colliding)
    this._addTallGrassPatch(room, 0.4, 6.4, 3.6, 1.8);
    this._addTallGrassPatch(room, 5.2, 2.2, 2.2, 2.4);
    this._addTallGrassPatch(room, -1.2, 2.1, 3.2, 1.6);
    this._addTallGrassPatch(room, -5.0, -1.9, 2.4, 2.0);
    this._addTallGrassPatch(room, 5.0, -5.8, 2.4, 1.8);
    this._addTallGrassPatch(room, 0.0, -6.2, 3.2, 1.6);

    // Subtle mossy forest posts flanking entrance & exit clearings
    this._addCylProp(room, -6.8, 7.4, 0.24, 0.28, 0.62, 0x78350f, { collide: true, radius: 0.34 });
    this._addCylProp(room, -6.8, -6.2, 0.24, 0.28, 0.62, 0x78350f, { collide: true, radius: 0.34 });

    // Support any Bug Catcher trainers configured with interiorId: 'viridian_forest'
    this._populateRoomTrainers(room, {
      bug_catcher_vf: { x: 6.1, z: 2.2, yaw: Math.PI },
      vf_bug_2: { x: -1.2, z: 1.35, yaw: Math.PI * 0.5 },
      vf_bug_3: { x: 0.4, z: -5.3, yaw: 0 },
    });

    // Two-way exit mats: South (Route 2 South Gate) & North (Route 2 North Gate)
    this._addExitOrStairMat(room, -4.5, 8.4, { exitToOverworld: 'viridian_forest_s' });
    this._addExitOrStairMat(room, -4.5, -7.8, { exitToOverworld: 'viridian_forest_n' });

    // Floor item orbs matching ViridianForest.asm
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_antidote',
      x: 5.8,
      z: 6.4,
      storyFlag: 'viridian_forest_antidote_taken',
      itemId: 'antidote',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_potion',
      x: -5.6,
      z: 1.9,
      storyFlag: 'viridian_forest_potion_taken',
      itemId: 'potion',
      qty: 1,
    });
    this._addInteriorItemOrb(room, {
      id: 'viridian_forest_joeball',
      x: 6.0,
      z: -2.0,
      storyFlag: 'viridian_forest_joeball_taken',
      itemId: 'joeball',
      qty: 2,
    });
  },
};
