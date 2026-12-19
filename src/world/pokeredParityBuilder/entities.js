/**
 * pokeredParityBuilder submodule: key-item pickups, sprite/model maps, canonical dialogue, BG inspectables and entity population.
 * Split verbatim out of pokeredParityBuilder.js (pure refactor); import the public API from ../pokeredParityBuilder.js.
 */
import * as THREE from 'three';
import { getStdMat, getEmissiveMat } from '../dungeonStyles.js';
import { interiorTileToLocal } from '../pokeredInteriorBuilder.js';
import { POKERED_IN_GAME_TRADES } from '../../data/pokeredTrades.js';
import { ITEMS } from '../../data/items.js';
import { instantiateModel } from '../../engine/assetLoader.js';
import { dirStrToYaw, pickOpenAdjacentYaw, findNearestWalkable } from './tileUtils.js';

// ---------------------------------------------------------------------------
// Canonical Parity Key Items, Story Gifts, NPCs & Background Inspectables
// ---------------------------------------------------------------------------

const PARITY_KEY_ITEM_PICKUPS = new Set([
  'gold_teeth',
  'old_rod',
  'good_rod',
  'super_rod',
  'coin_case',
  'hm05_flash',
  'joe_finder',
  'exp_all',
]);

const SPRITE_MODEL_MAP = {
  SPRITE_SAFARI_ZONE_WORKER: '/models/npcs/safari_warden.glb',
  SPRITE_FISHING_GURU: '/models/npcs/fishing_guru.glb',
  SPRITE_SCIENTIST: '/models/npcs/scientist_joe.glb',
  SPRITE_GUARD: '/models/npcs/gate_guard.glb',
  SPRITE_GIRL: '/models/npcs/lass_joe.glb',
  SPRITE_BRUNETTE_GIRL: '/models/npcs/lass_joe.glb',
  SPRITE_LITTLE_GIRL: '/models/npcs/daisy_joe.glb',
  SPRITE_BEAUTY: '/models/npcs/erika_joe.glb',
  SPRITE_COOLTRAINER_F: '/models/npcs/cooltrainer_joe.glb',
  SPRITE_COOLTRAINER_M: '/models/npcs/cooltrainer_joe.glb',
  SPRITE_MIDDLE_AGED_WOMAN: '/models/npcs/mama_joe.glb',
  SPRITE_GRANNY: '/models/npcs/agatha_joe.glb',
  SPRITE_SILPH_WORKER_F: '/models/npcs/daisy_joe.glb',
  SPRITE_SILPH_WORKER_M: '/models/npcs/scientist_joe.glb',
  SPRITE_SILPH_PRESIDENT: '/models/npcs/mr_fuji.glb',
  SPRITE_GRAMPS: '/models/npcs/mr_fuji.glb',
  SPRITE_MIDDLE_AGED_MAN: '/models/npcs/hiker_joe.glb',
  SPRITE_BALDING_GUY: '/models/npcs/hiker_joe.glb',
  SPRITE_GAMBLER: '/models/npcs/mr_fuji.glb',
  SPRITE_FISHER: '/models/npcs/fishing_guru.glb',
  SPRITE_COOK: '/models/npcs/mart_clerk.glb',
  SPRITE_GYM_GUIDE: '/models/npcs/trainer_scout.glb',
  SPRITE_ROCKER: '/models/npcs/lt_surge_joe.glb',
  SPRITE_SAILOR: '/models/npcs/captain_joe.glb',
  SPRITE_ROCKET: '/models/npcs/rocket_grunt.glb',
  SPRITE_SUPER_NERD: '/models/npcs/super_nerd.glb',
  SPRITE_YOUNGSTER: '/models/npcs/bug_catcher.glb',
  SPRITE_LITTLE_BOY: '/models/npcs/bug_catcher.glb',
  SPRITE_GENTLEMAN: '/models/npcs/blaine_joe.glb',
  SPRITE_RED: '/models/npcs/rival.glb',
};

const SPRITE_NAME_MAP = {
  SPRITE_SAFARI_ZONE_WORKER: 'Safari Ranger Joe',
  SPRITE_FISHING_GURU: 'Fishing Guru Joe',
  SPRITE_SCIENTIST: 'Lab Aide Joe',
  SPRITE_GUARD: 'Gate Guard Joe',
  SPRITE_GIRL: 'Lass Joe',
  SPRITE_BRUNETTE_GIRL: 'Trainer Joe',
  SPRITE_LITTLE_GIRL: 'Little Girl Joe',
  SPRITE_BEAUTY: 'Beauty Joe',
  SPRITE_COOLTRAINER_F: 'Ace Trainer Joe',
  SPRITE_COOLTRAINER_M: 'Ace Trainer Joe',
  SPRITE_MIDDLE_AGED_WOMAN: 'Kind Neighbor Joe',
  SPRITE_GRANNY: 'Elder Auntie Joe',
  SPRITE_SILPH_WORKER_F: 'Researcher Joe',
  SPRITE_SILPH_WORKER_M: 'Engineer Joe',
  SPRITE_SILPH_PRESIDENT: 'Elder Joe',
  SPRITE_GRAMPS: 'Grandpa Joe',
  SPRITE_MIDDLE_AGED_MAN: 'Gentleman Joe',
  SPRITE_BALDING_GUY: 'Townsman Joe',
  SPRITE_GAMBLER: 'Veteran Joe',
  SPRITE_FISHER: 'Angler Joe',
  SPRITE_COOK: 'Chef Joe',
  SPRITE_GYM_GUIDE: 'Diner Patron Joe',
  SPRITE_ROCKER: 'Rocker Joe',
  SPRITE_SAILOR: 'Sailor Joe',
  SPRITE_ROCKET: 'Team Rocket Grunt Joe',
  SPRITE_SUPER_NERD: 'Super Nerd Joe',
  SPRITE_YOUNGSTER: 'Youngster Joe',
  SPRITE_LITTLE_BOY: 'Junior Trainer Joe',
  SPRITE_GENTLEMAN: 'Gentleman Joe',
  SPRITE_RED: 'Link Trainer Joe',
};

function getCreatureModelForObject(roomId, obj) {
  if (obj.sprite === 'SPRITE_MONSTER') {
    if (roomId === 'lavender_cubone_house') return { url: '/models/creatures/cubonejoe.glb', name: 'Cubonejoe' };
    if (roomId === 'pewter_nidoran_house') return { url: '/models/creatures/nidoranjoe.glb', name: 'Nidoranjoe' };
    return { url: '/models/creatures/nidoranjoe.glb', name: 'Monster Doll' };
  }
  if (obj.sprite === 'SPRITE_BIRD') {
    if (roomId === 'viridian_nickname_house') return { url: '/models/creatures/spearowjoe.glb', name: 'Speary (Spearowjoe)' };
    if (roomId === 'copycats_house_2f' && obj.textId.includes('DODUO')) return { url: '/models/creatures/doduojoe.glb', name: 'Doduojoe' };
    return { url: '/models/creatures/pidgeottojoe.glb', name: 'Pidgeyjoe' };
  }
  if (obj.sprite === 'SPRITE_FAIRY') {
    if (roomId === 'copycats_house_1f') return { url: '/models/creatures/chanseyjoe.glb', name: 'Chanseyjoe' };
    return { url: '/models/creatures/clefairyjoe.glb', name: 'Clefairyjoe Doll' };
  }
  return null;
}

const CANONICAL_STORY_BY_TEXT_ID = {
  TEXT_VERMILIONOLDRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_old_rod',
    name: 'Fishing Guru (Vermilion)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_old_rod',
    giftKeyItemId: 'old_rod',
    label: 'Talk to Fishing Guru (Old Rod)',
    dialogue: ["I'm the Fishing Guru! I simply looove fishing! Take this OLD ROD and reel in Magikarpjoe from any Copolla water!"],
    dialogueSuccess: ["Take this OLD ROD, {PLAYER}! Cast it beside any pond or harbor to hook water Copollamons!"],
    dialogueDone: ["How's that OLD ROD treating you, {PLAYER}? Keep casting!"],
  },
  TEXT_FUCHSIAGOODRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_good_rod',
    name: 'Fishing Guru (Fuchsia)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_good_rod',
    giftKeyItemId: 'good_rod',
    label: 'Talk to Fishing Guru (Good Rod)',
    dialogue: ["I'm the Fishing Guru's older brother! Take this GOOD ROD to hook Poliwagjoe, Goldeenjoe, and Krabbyjoe!"],
    dialogueSuccess: ["Here you go, {PLAYER}! This GOOD ROD pulls in much stronger aquatic Copollamons!"],
    dialogueDone: ["With the GOOD ROD, Copolla's lakes are yours to explore, {PLAYER}!"],
  },
  TEXT_ROUTE12SUPERRODHOUSE_FISHING_GURU: {
    id: 'parity_fishing_guru_super_rod',
    name: 'Fishing Guru (Silence Bridge)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    storyFlag: 'got_super_rod',
    giftKeyItemId: 'super_rod',
    label: 'Talk to Fishing Guru (Super Rod)',
    dialogue: ["I'm the Fishing Guru on Route 12! Take my finest SUPER ROD—it reels in rare Staryujoe and Dratinijoe!"],
    dialogueSuccess: ["This SUPER ROD is yours, {PLAYER}! Try casting it in deep pools across Copolla!"],
    dialogueDone: ["Nothing beats fishing off Silence Bridge with a SUPER ROD, eh {PLAYER}?"],
  },
  TEXT_CELADONDINER_GYM_GUIDE: {
    id: 'parity_celadon_diner_coin_case',
    name: 'Diner Man Joe',
    modelUrl: '/models/npcs/hiker_joe.glb',
    storyFlag: 'got_coin_case',
    giftKeyItemId: 'coin_case',
    label: 'Talk to Diner Man (Coin Case)',
    dialogue: ["I lost my shirt at the Game Corner slots... You take my COIN CASE—maybe you'll have better luck!"],
    dialogueSuccess: ["Here's the COIN CASE, {PLAYER}! Put it in your Key Items pocket and hit the Celadon Game Corner!"],
    dialogueDone: ["Don't spend all your coins in one slot machine, {PLAYER}!"],
  },
  TEXT_MRPSYCHICSHOUSE_MR_PSYCHIC: {
    id: 'parity_mr_psychic_tm29',
    name: 'Mr. Psychic Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
    storyFlag: 'got_tm29_psychic',
    giftItemId: 'tm29_psychic',
    giftQty: 1,
    label: 'Talk to Mr. Psychic (TM29 Psychic)',
    dialogue: ["...Wait! Don't say a word! I already foresaw what you came for—here is TM29 PSYCHIC!"],
    dialogueSuccess: ["You wanted TM29 PSYCHIC, didn't you, {PLAYER}? Its telekinetic shockwaves lower the foe's Special!"],
    dialogueDone: ["...I already know you're putting TM29 PSYCHIC to great use, {PLAYER}!"],
  },
  TEXT_COPYCATSHOUSE2F_COPYCAT: {
    id: 'parity_copycat_tm31',
    name: 'Copycat Joe',
    modelUrl: '/models/npcs/copycat_joe.glb',
    requiresItemId: 'poke_doll',
    storyFlag: 'got_tm31_mimic',
    giftItemId: 'tm31_mimic',
    giftQty: 1,
    label: 'Talk to Copycat (TM31 Mimic)',
    dialogue: ["Hi! Do you like Copollamon? Oh no, I'm imitating you! Bring me a JOE DOLL from Celadon Dept. Store 4F and I'll trade you my favorite TM31 MIMIC!"],
    dialogueSuccess: ["Ooh, a JOE DOLL! Thank you, {PLAYER}! Here—take my favorite TM31 MIMIC!"],
    dialogueDone: ["\"Thanks, Copycat!\" ...Haha, I'm still mimicking you, {PLAYER}!"],
  },
  TEXT_ROUTE2GATE_OAKS_AIDE: {
    id: 'parity_route2_aide_flash',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 10,
    storyFlag: 'got_hm05_flash',
    giftKeyItemId: 'hm05_flash',
    label: "Talk to Prof. Joe's Aide (HM05 Flash)",
    dialogue: ["I'm Prof. Joe's Aide! Catch at least 10 different Copollamon species in your Joedex, and I'll entrust you with HM05 FLASH!"],
    dialogueSuccess: ["You've caught 10 or more species, {PLAYER}! Here is HM05 FLASH to illuminate dark caves like Rock Tunnel!"],
    dialogueDone: ["HM05 FLASH lights up even the pitch-black caverns of Rock Tunnel, {PLAYER}!"],
  },
  TEXT_ROUTE11GATE2F_OAKS_AIDE: {
    id: 'parity_route11_aide_itemfinder',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 30,
    storyFlag: 'got_itemfinder',
    giftKeyItemId: 'joe_finder',
    label: "Talk to Prof. Joe's Aide (Itemfinder)",
    dialogue: ["I'm Prof. Joe's Aide! If you've caught 30 species in your Joedex, I have an ITEMFINDER (JOE-FINDER) for you!"],
    dialogueSuccess: ["Whoa, 30+ species registered, {PLAYER}! Take this JOE-FINDER to sweep for hidden treasures!"],
    dialogueDone: ["Use that JOE-FINDER wherever you suspect buried items are hiding, {PLAYER}!"],
  },
  TEXT_ROUTE15GATE2F_OAKS_AIDE: {
    id: 'parity_route15_aide_exp_all',
    name: "Prof. Joe's Aide",
    modelUrl: '/models/npcs/scientist_joe.glb',
    requiresPokedexCaught: 50,
    storyFlag: 'got_exp_all',
    giftKeyItemId: 'exp_all',
    label: "Talk to Prof. Joe's Aide (Exp. All)",
    dialogue: ["I'm Prof. Joe's Aide! Record 50 species in your Joedex and I'll reward you with the EXP. ALL device!"],
    dialogueSuccess: ["Remarkable—50+ species caught, {PLAYER}! Here is the EXP. ALL so your entire party shares battle EXP!"],
    dialogueDone: ["Keep that EXP. ALL in your bag to train your whole squad effortlessly, {PLAYER}!"],
  },
};

function getObjectDialogue(roomId, obj, spec) {
  const tid = obj.textId || '';
  if (tid === 'TEXT_NAMERATERSHOUSE_NAME_RATER') {
    return {
      kind: 'name_rater',
      name: 'Name Rater Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      label: 'Rate / Rename Copollamon',
      interactRadius: 2.6,
      dialogue: [
        'I am the official NAME RATER of Lavender Town!',
        'Every Copollamon you train carries a proud Joe-inspired name—want me to rate or rename one?',
      ],
    };
  }
  if (tid === 'TEXT_CERULEANBADGEHOUSE_MIDDLE_AGED_MAN') {
    return {
      name: 'Badge House Elder Joe',
      modelUrl: '/models/npcs/mr_fuji.glb',
      label: 'Talk to Badge House Elder',
      dialogue: [
        'Welcome to the Cerulean Badge House! Only trainers who respect the 8 Copolla Gym Badges truly understand Copollamon mastery.',
        'BOULDER, CASCADE, THUNDER, RAINBOW, SOUL, MARSH, VOLCANO, and EARTH—each badge unlocks greater HM prowess and obedience!',
      ],
    };
  }
  if (tid === 'TEXT_SAFARIZONEGATE_SAFARI_ZONE_WORKER1' || tid === 'TEXT_SAFARIZONEGATE_SAFARI_ZONE_WORKER2') {
    return {
      kind: 'safari_entry',
      name: 'Safari Zone Receptionist',
      modelUrl: '/models/npcs/safari_warden.glb',
      label: 'Enter Safari Zone (₽500 · 30 Balls)',
      interactRadius: 3.0,
      dialogue: [
        'Welcome to the Fuchsia SAFARI ZONE! For ₽500 you get 30 Safari Joeballs and 500 steps inside the park!',
        'Rare species like Scytherjoe, Pinsirjoe, Chanseyjoe, and Dratinijoe roam the tall grass—and watch out for the Warden’s lost Gold Teeth!',
      ],
    };
  }
  if (tid === 'TEXT_TRADECENTER_OPPONENT' || tid === 'TEXT_COLOSSEUM_OPPONENT') {
    const isTrade = roomId === 'trade_center';
    if (!isTrade) {
      // Offline Cable Club Colosseum: friendly Link opponent (Lv.50 battle, handled by main.js)
      return {
        kind: 'link_colosseum_battle',
        name: 'Colosseum Link Opponent Joe',
        modelUrl: '/models/npcs/rival.glb',
        label: 'Challenge Link Opponent (Lv.50)',
        interactRadius: 2.8,
        npcExtra: { linkLevel: 50, linkBattle: true },
        dialogue: [
          'Welcome to the Cable Club Colosseum! Every Link Battle here is fought at Lv.50 — no Copollamon is left behind!',
          'Ready to link up, {PLAYER}? Show me what your team can do!',
        ],
      };
    }
    return {
      name: 'Cable Link Partner Joe',
      modelUrl: '/models/npcs/rival.glb',
      label: 'Talk to Cable Link Partner',
      dialogue: ['The Cable Club Trade Center links trainers across Copolla! Check the link terminal on the counter to sync trades!'],
    };
  }
  if (tid.includes('VIRIDIANSCHOOLHOUSE')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_COOLTRAINER_F'
          ? ['Welcome to the Viridian Trainer School! Read the blackboard for status conditions: Paralysis, Sleep, Burn, Freeze, and Poison!']
          : ['I’m studying type matchups before taking on Brock Joe in Pewter City!'],
    };
  }
  if (tid.includes('SAFFRONGATE') || tid.match(/ROUTE[5678]GATE_GUARD/)) {
    return {
      name: 'Saffron Gate Guard',
      npcExtra: {
        id: 'saffron_thirsty_guard',
        dialogueDone: ['Thanks again for the drink! You can pass into Saffron City anytime!'],
      },
      dialogue: [
        "I'm on guard duty and awfully thirsty... If only I had Fresh Water, Soda Pop, or Lemonade!",
      ],
    };
  }
  if (tid.includes('ROUTE22GATE_GUARD')) {
    return {
      dialogue: ['Beyond this gate lies Victory Road and the Indigo Plateau! Only trainers with all 8 Copolla Gym Badges may pass!'],
    };
  }
  if (tid.includes('GUARD')) {
    return {
      dialogue: [`Keeping watch at ${spec.title}! Safe travels on the routes ahead, {PLAYER}!`],
    };
  }
  if (tid.includes('CLIPBOARD') || tid.includes('SIGN') || tid.includes('LETTER') || tid.includes('PAPER')) {
    return {
      isPropNote: true,
      name: tid.includes('LETTER') || tid.includes('PAPER') ? 'Handwritten Note' : 'Wall Clipboard',
      label: tid.includes('LETTER') || tid.includes('PAPER') ? 'Read Handwritten Note' : 'Read Clipboard',
      dialogue: [
        tid.includes('SPEARY')
          ? '"SPEARY the Spearowjoe: fast on the wing, and always hungry for berries!"'
          : tid.includes('VERMILIONPIDGEY')
          ? '"Dear Copollamon Trainer—our Pidgeyjoe is delivering airmail across Copolla!"'
          : '"All Copollamons in this house are registered and cared for with Prof. Joe’s love!"',
      ],
    };
  }
  if (tid.includes('CUBONE')) {
    return { dialogue: ['Cubonejoe: "Cu-bone! ...I miss my mother at Lavender Tower, but kind trainers keep me safe here!"'] };
  }
  if (tid.includes('NIDORAN')) {
    return { dialogue: ['Nidoranjoe: "Nido-nido!" (It perks its ears cheerfully!)'] };
  }
  if (tid.includes('SPEAROW')) {
    return { dialogue: ['Speary: "Spearow-joe!" (It flutters happily around the room!)'] };
  }
  if (tid.includes('PIDGEY')) {
    return { dialogue: ['Pidgeyjoe: "Pidgey-joe!" (It hops near the letter!)'] };
  }
  if (tid.includes('DODUO')) {
    return { dialogue: ['Doduojoe: "Giiih! Two heads are better than one at mimicking Copycat!"'] };
  }
  if (tid.includes('CHANSEY')) {
    return { dialogue: ['Chanseyjoe: "Chan-seyyy!" (It holds out a lucky egg warmly!)'] };
  }
  if (tid.includes('COPYCATSHOUSE2F_MONSTER') || tid.includes('COPYCATSHOUSE2F_BIRD') || tid.includes('COPYCATSHOUSE2F_FAIRY')) {
    return { dialogue: ['One of Copycat’s prized plush Copollamon dolls! It stares back with Prof. Joe’s serene smile.'] };
  }
  if (tid.includes('CELADONCHIEFHOUSE')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_ROCKET'
          ? ['Hey, don’t tell anyone we’re relaxing off-duty from the Celadon Game Corner!']
          : ['Celadon Mansion and the Game Corner keep this whole district buzzing!'],
    };
  }
  if (tid.includes('CELADONDINER')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_COOK'
          ? ['Order up! Fresh Magikarpjoe-free specials sizzling on the Celadon Diner grill!']
          : ['Everyone in Celadon grabs a booth here after visiting the Dept. Store!'],
    };
  }
  if (tid.includes('CELADONHOTEL')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_GRANNY'
          ? ['Welcome to Celadon Hotel! Our rooms are booked solid—even by visiting Copollaverse Studio staff!']
          : ['Nothing beats resting up at Celadon Hotel after exploring Route 7!'],
    };
  }
  if (tid.includes('FUCHSIAMEETINGROOM')) {
    return {
      dialogue: ['Safari Zone Operations Meeting: We’re reviewing rare species habitats and Warden Joe’s misplaced Gold Teeth!'],
    };
  }
  if (tid.includes('BILLSGRANDPA')) {
    return {
      dialogue:
        obj.sprite === 'SPRITE_GAMBLER'
          ? ['My grandson BILL is that famous Joemaniac up by Cerulean Cape! He even invented the PC Storage System!']
          : ['Have you visited Bill’s Sea Cottage north of Cerulean City?'],
    };
  }
  if (tid.includes('RESTHOUSE')) {
    return { dialogue: ['Take a breather at the Safari Zone Rest House! Catching rare Copollamons takes patience and Safari Joeballs!'] };
  }
  if (tid.includes('DIGLETTSCAVE')) {
    return { dialogue: ['Diglettjoe’s Cave connects Route 2 near Pewter straight to Route 11 east of Vermilion—watch out for high-level Dugtriojoe!'] };
  }
  if (tid.includes('UNDERGROUNDPATH')) {
    return { dialogue: ['These stairs lead down into the Underground Path tunnel bypassing Saffron City!'] };
  }
  if (tid.includes('TRADE_HOUSE') || tid.includes('TRADEHOUSE')) {
    return { dialogue: ['Trainers come here hoping to trade Copollamons—traded partners even grow faster in battle!'] };
  }
  return {
    dialogue: [`Welcome to ${spec.title || roomId}, {PLAYER}! Enjoy your adventure across Copolla!`],
  };
}

function getBgEventInfo(roomId, bg) {
  const tid = bg.textId || '';
  if (tid.includes('BINOCULARS')) {
    const isLeft = tid.includes('LEFT');
    const vista =
      roomId === 'route11_gate_2f'
        ? isLeft
          ? 'Looking through the binoculars... You spot Snorlaxjoe snoozing out on Route 12!'
          : 'Looking through the binoculars... You see ships gliding out of Vermilion Harbor!'
        : roomId === 'route12_gate_2f'
        ? 'Looking through the binoculars... You see Silence Bridge stretching southward over the waves!'
        : roomId === 'route15_gate_2f'
        ? 'Looking through the binoculars... You spot a distant island shimmering on the southern horizon!'
        : roomId === 'route16_gate_2f'
        ? 'Looking through the binoculars... You see Cycling Road sloping steeply down toward Fuchsia City!'
        : 'Looking through the binoculars... You see Fuchsia City and the Safari Zone canopy to the north!';
    return { name: 'Observation Binoculars', label: 'Look through Binoculars', dialogue: [vista] };
  }
  if (tid.includes('SNES')) {
    return {
      name: 'Super NES',
      label: 'Inspect Retro Console',
      dialogue: ['Copycat is playing a Super NES game! A Mario-style racer zooms across the CRT screen!'],
    };
  }
  if (tid.includes('PC')) {
    return {
      name: "Copycat's PC",
      label: "Inspect Copycat's PC",
      dialogue: ['Copycat’s PC is logged into a Joedex fan forum full of Copollamon doll collector notes!'],
    };
  }
  if (tid.includes('REST_HOUSE_SIGN')) {
    return {
      name: 'Rest House Sign',
      label: 'Read Rest House Sign',
      dialogue: ['SAFARI ZONE REST HOUSE — Step inside to catch your breath between expeditions!'],
    };
  }
  if (tid.includes('FIND_WARDENS_TEETH_SIGN')) {
    return {
      name: 'Safari Notice',
      label: 'Read Safari Notice',
      dialogue: ['LOST & FOUND: Safari Warden Joe dropped his GOLD TEETH somewhere in Area 3 (West)!'],
    };
  }
  if (tid.includes('TRAINER_TIPS')) {
    return {
      name: 'Trainer Tips Sign',
      label: 'Read Trainer Tips',
      dialogue: ['TRAINER TIPS! Rare Copolla Copollamons lurk deep in the tall grass—stock up on Ultra Joeballs!'],
    };
  }
  return {
    name: 'Safari Zone Sign',
    label: 'Read Signpost',
    dialogue: [`${bg.textId.replace(/^TEXT_/, '').replace(/_/g, ' ')} — Check your map to navigate the Safari Zone sectors!`],
  };
}

// ---------------------------------------------------------------------------
// Entity & Item Population
// ---------------------------------------------------------------------------

function populateParityEntities(interiors, room, spec, tiles) {
  const { w, h } = room.tileGrid;

  // 1. Canonical spec.items (including Safari Zone gold_teeth as giftKeyItemId)
  for (const item of spec.items || []) {
    const pt = findNearestWalkable(tiles, w, h, item.x, item.y, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);

    if (PARITY_KEY_ITEM_PICKUPS.has(item.itemId)) {
      const itemMeta = ITEMS[item.itemId];
      const resolvedName = itemMeta?.name || item.itemId.replace(/_/g, ' ').toUpperCase();
      const storyFlag = item.itemId === 'gold_teeth' ? 'got_gold_teeth' : `${item.id}_taken`;
      const isTaken = () =>
        Boolean(interiors.state.storyFlags.has(storyFlag) || interiors._hasKeyItem?.(item.itemId));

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

      interiors._dynamicSyncCallbacks.push(() => {
        orbGrp.visible = !isTaken();
      });

      const npcData = {
        id: item.id,
        name: resolvedName,
        storyFlag,
        giftKeyItemId: item.itemId,
        dialogueSuccess: [
          item.itemId === 'gold_teeth'
            ? `{PLAYER} found the Safari Warden's GOLD TEETH! Return them to his house in Fuchsia City for HM04 Strength!`
            : `{PLAYER} found the ${resolvedName}! Put it in the Key Items pocket!`,
        ],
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

    interiors._addInteriorItemOrb(room, {
      id: item.id,
      storyFlag: item.id,
      itemId: item.itemId,
      qty: 1,
      x: p.x,
      z: p.z,
    });
  }

  // 1b. In-game NPC trades belonging to parity rooms
  const roomTrades = POKERED_IN_GAME_TRADES.filter((t) => t.roomId === room.id);
  const tradeCoordSet = new Set(roomTrades.map((t) => `${t.tx},${t.ty}`));
  for (const trade of roomTrades) {
    const pt = findNearestWalkable(tiles, w, h, trade.tx, trade.ty, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);
    interiors._addNpcEntity(room, {
      id: trade.id,
      kind: 'npc_trade',
      trade,
      x: p.x,
      z: p.z,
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

  // 2. Canonical objectEvents (story gift NPCs, creatures/dolls, clipboard notes, grounded citizens)
  (spec.objectEvents || []).forEach((obj, i) => {
    if (obj.sprite === 'SPRITE_POKE_BALL' || obj.itemId) return;
    if (tradeCoordSet.has(`${obj.x},${obj.y}`)) return;

    const canonicalGift = CANONICAL_STORY_BY_TEXT_ID[obj.textId];
    if (canonicalGift) {
      const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
      const p = interiorTileToLocal(spec, pt.x, pt.y);
      const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0);
      interiors._addStoryNpc(room, {
        ...canonicalGift,
        x: p.x,
        z: p.z,
        yaw,
        interactRadius: 2.5,
      });
      return;
    }

    const info = getObjectDialogue(room.id, obj, spec);
    if (info.isPropNote) {
      const p = interiorTileToLocal(spec, obj.x, obj.y);
      room.entities.push({
        id: `${room.id}_note_${i}`,
        kind: 'npc',
        x: p.x,
        z: p.z,
        interactRadius: 2.0,
        label: info.label,
        npc: { id: obj.textId || `${room.id}_note_${i}`, name: info.name, dialogue: info.dialogue },
      });
      return;
    }

    const creature = getCreatureModelForObject(room.id, obj);
    if (creature) {
      const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
      const p = interiorTileToLocal(spec, pt.x, pt.y);
      const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : 0;
      const ent = {
        id: `${room.id}_mon_${i}`,
        kind: 'npc',
        x: p.x,
        z: p.z,
        yaw,
        interactRadius: 2.2,
        label: `Talk to ${creature.name}`,
        npc: {
          id: obj.textId || `${room.id}_mon_${i}`,
          name: creature.name,
          modelUrl: creature.url,
          dialogue: info.dialogue,
        },
      };
      room.circles.push({ x: p.x, z: p.z, radius: 0.42 });
      room.entities.push(ent);
      const prom = instantiateModel(creature.url, {
        targetHeight: 0.78,
        fallbackColor: 0xf59e0b,
      }).then((inst) => {
        ent.inst = inst;
        inst.root.position.set(p.x, 0, p.z);
        inst.root.rotation.y = yaw;
        inst.play('Idle');
        room.group.add(inst.root);
      });
      room._pendingModels.push(prom);
      return;
    }

    const pt = findNearestWalkable(tiles, w, h, obj.x, obj.y, 2);
    const p = interiorTileToLocal(spec, pt.x, pt.y);
    const yaw = obj.dir && obj.dir !== 'NONE' ? dirStrToYaw(obj.dir) : pickOpenAdjacentYaw(tiles, w, h, pt.x, pt.y, 0);
    const modelUrl = info.modelUrl || SPRITE_MODEL_MAP[obj.sprite] || '/models/npcs/trainer_scout.glb';
    const npcName = info.name || SPRITE_NAME_MAP[obj.sprite] || 'Copolla Resident Joe';

    interiors._addNpcEntity(room, {
      id: `${room.id}_npc_${i}`,
      kind: info.kind || 'npc',
      x: p.x,
      z: p.z,
      yaw,
      interactRadius: info.interactRadius || 2.4,
      label: info.label || `Talk to ${npcName}`,
      npc: {
        id: obj.textId || `${room.id}_npc_${i}`,
        name: npcName,
        modelUrl,
        dialogue: info.dialogue,
        ...(info.npcExtra || {}),
      },
    });
  });

  // 2b. Offline Cable Club: Blue Version Link Trade Terminal on the Trade Center counter
  if (room.id === 'trade_center') {
    const tp = interiorTileToLocal(spec, 4.5, 4);
    const term = new THREE.Group();
    term.position.set(tp.x, 0.94, tp.z);
    const blueMat = getStdMat(0x1d4ed8, { roughness: 0.45, metalness: 0.25, flatShading: true });
    const slateMat = getStdMat(0x1e293b, { roughness: 0.6, metalness: 0.2, flatShading: true });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.5), slateMat);
    base.position.y = 0.04;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.38), blueMat);
    body.position.y = 0.26;
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.05), slateMat);
    screenFrame.position.set(0, 0.52, 0.02);
    screenFrame.rotation.x = -0.45;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.26, 0.03),
      getEmissiveMat(0x38bdf8, 0x38bdf8, 0.85, { roughness: 0.25, flatShading: true })
    );
    screen.position.set(0, 0.525, 0.048);
    screen.rotation.x = -0.45;
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.04),
      getEmissiveMat(0x2563eb, 0x60a5fa, 0.9, { roughness: 0.3, flatShading: true })
    );
    badge.position.set(0, 0.3, 0.2);
    const parts = [base, body, screenFrame, screen, badge];
    for (const sx of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), slateMat);
      port.rotation.z = Math.PI / 2;
      port.position.set(sx * 0.45, 0.2, 0);
      parts.push(port);
    }
    const cable = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.025, 5, 10, Math.PI),
      getStdMat(0x94a3b8, { roughness: 0.5, flatShading: true })
    );
    cable.position.set(0, 0.14, -0.02);
    cable.rotation.set(Math.PI, 0, 0);
    parts.push(cable);
    for (const m of parts) {
      m.castShadow = false;
      m.receiveShadow = true;
      term.add(m);
    }
    room.group.add(term);
    room._dynamicObjects?.push(term);
    room._heroSwaps = { ...(room._heroSwaps || {}), link_terminal: term };
    room.entities.push({
      id: 'trade_center_link_terminal',
      kind: 'link_trade_terminal',
      x: tp.x,
      z: tp.z,
      interactRadius: 2.8,
      label: 'Link Trade Terminal',
      npc: {
        id: 'trade_center_link_terminal',
        name: 'Link Trade Terminal',
        dialogue: [
          'LINK TERMINAL — ALL-JOE CABLE CLUB. Offline Cable Club trade ready: pick a Copollamon to swap with a visiting partner trainer.',
        ],
      },
    });
  }

  // 3. Vermilion Dock: Sailor NPC + Iconic East Pier Pickup Truck
  if (room.id === 'vermilion_dock') {
    const sailorPt = interiorTileToLocal(spec, 16, 1);
    interiors._addNpcEntity(room, {
      id: 'vermilion_dock_sailor',
      kind: 'npc',
      x: sailorPt.x,
      z: sailorPt.z,
      yaw: -Math.PI * 0.5,
      interactRadius: 2.4,
      label: 'Talk to Dock Sailor Joe',
      npc: {
        id: 'vermilion_dock_sailor',
        name: 'Harbor Sailor Joe',
        modelUrl: '/models/npcs/sailor_joe.glb',
        dialogue: [
          'Ahoy, {PLAYER}! The S.S. ANNE is moored right at the central gangplank—show your S.S. TICKET to board!',
          'Wait... see that red pickup truck parked over on the east pier? Sailors have been arguing about what’s under it for 30 years!',
        ],
      },
    });

    const truckPt = interiorTileToLocal(spec, 20.5, 0);
    room.entities.push({
      id: 'vermilion_dock_truck',
      kind: 'npc',
      x: truckPt.x,
      z: truckPt.z,
      interactRadius: 2.4,
      label: 'Inspect Mysterious Pickup Truck',
      npc: {
        id: 'vermilion_dock_truck',
        name: 'Mysterious Pickup Truck',
        dialogue: [
          'A rugged red pickup truck parked quietly on the east pier of Vermilion Harbor...',
          'You peer underneath with all your might... No Mewjoe hiding under the chassis—just a shiny bumper sticker that says "I ♥ PROF. JOE"!',
        ],
      },
    });
  }

  // 4. Canonical bgEvents (Binoculars, Copycat's SNES/PC, Safari Signposts)
  for (const bg of spec.bgEvents || []) {
    const info = getBgEventInfo(room.id, bg);
    const p = interiorTileToLocal(spec, bg.x, bg.y);
    room.entities.push({
      id: `${room.id}_bg_${bg.x}_${bg.y}`,
      kind: 'npc',
      x: p.x,
      z: p.z,
      interactRadius: 2.1,
      label: info.label,
      npc: { id: bg.textId, name: info.name, dialogue: info.dialogue },
    });
  }
}

export {
  populateParityEntities,
};
