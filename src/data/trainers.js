import { SPECIES_LIST } from './creatures.js';
import { POKERED_MAP_RECTS, tileToWorld } from './pokeredWorldGrid.js';
import { POKERED_TOWN_NPCS } from './pokeredTownNpcs.js';
import { POKERED_ROUTE_TRAINERS } from './pokeredRouteTrainers.js';
import { POKERED_INTERIOR_TRAINERS } from './pokeredInteriorExtras.js';
import {
  POKERED_EXTRA_ITEM_ORBS,
  POKERED_EXTRA_HIDDEN_ITEMS,
} from './pokeredExtraItems.js';

const MAP_RECT_BY_KEY = new Map(POKERED_MAP_RECTS.map((m) => [m.key, m]));

function mapPt(mapKey, lx, lz) {
  const m = MAP_RECT_BY_KEY.get(mapKey);
  if (!m) throw new Error(`Unknown pokered mapKey: ${mapKey}`);
  const p = tileToWorld(m.tx + lx, m.tz + lz);
  return {
    x: Number(p.x.toFixed(2)),
    z: Number(p.z.toFixed(2)),
  };
}

function mapEntityPos(mapKey, lx, lz) {
  const p = mapPt(mapKey, lx, lz);
  return { pos: { x: p.x, z: p.z }, x: p.x, z: p.z };
}

function gridPt(tx, tz) {
  const p = tileToWorld(tx, tz);
  return {
    x: Number(p.x.toFixed(2)),
    z: Number(p.z.toFixed(2)),
  };
}

const COUNTER_STARTERS = {
  pyrojoe: 'aquajoe',
  bulbajoe: 'pyrojoe',
  aquajoe: 'bulbajoe',
};

const EVOLVED_STARTERS = {
  pyrojoe: 'blazojoe',
  bulbajoe: 'florajoe',
  aquajoe: 'hydrojoe',
};

export function getCounterStarter(starterId) {
  return COUNTER_STARTERS[starterId] || 'aquajoe';
}

export function getEvolvedStarter(starterId) {
  return EVOLVED_STARTERS[starterId] || 'blazojoe';
}

export const BADGES = {
  boulder_badge: {
    id: 'boulder_badge',
    name: 'Boulder Badge',
    gym: 'Pewter Gym',
    gymId: 'pewter_gym',
    leader: 'Gym Leader Brock Joe',
    color: '#a8a29e',
    desc: 'Awarded for defeating Gym Leader Brock Joe at Pewter Gym. Boosts Attack.',
    tmReward: 'tm34_bide',
    modelUrl: '/models/badges/boulder_badge.glb',
    iconUrl: '/models/badges/icons/boulder_badge.webp',
  },
  cascade_badge: {
    id: 'cascade_badge',
    name: 'Cascade Badge',
    gym: 'Cerulean Gym',
    gymId: 'cerulean_gym',
    leader: 'Gym Leader Misty Joe',
    color: '#38bdf8',
    desc: 'Awarded for defeating Gym Leader Misty Joe at Cerulean Gym. Commands Copollamons up to Lv. 30.',
    tmReward: 'tm11_bubble_beam',
    modelUrl: '/models/badges/cascade_badge.glb',
    iconUrl: '/models/badges/icons/cascade_badge.webp',
  },
  thunder_badge: {
    id: 'thunder_badge',
    name: 'Thunder Badge',
    gym: 'Vermilion Gym',
    gymId: 'vermilion_gym',
    leader: 'Gym Leader Lt. Surge Joe',
    color: '#eab308',
    desc: 'Awarded for defeating Gym Leader Lt. Surge Joe at Vermilion Gym. Boosts Speed and unlocks Fly.',
    tmReward: 'tm24_thunderbolt',
    modelUrl: '/models/badges/thunder_badge.glb',
    iconUrl: '/models/badges/icons/thunder_badge.webp',
  },
  rainbow_badge: {
    id: 'rainbow_badge',
    name: 'Rainbow Badge',
    gym: 'Celadon Gym',
    gymId: 'celadon_gym',
    leader: 'Gym Leader Erika Joe',
    color: '#22c55e',
    desc: 'Awarded for defeating Gym Leader Erika Joe at Celadon Gym. Commands Copollamons up to Lv. 50.',
    tmReward: 'tm21_mega_drain',
    modelUrl: '/models/badges/rainbow_badge.glb',
    iconUrl: '/models/badges/icons/rainbow_badge.webp',
  },
  soul_badge: {
    id: 'soul_badge',
    name: 'Soul Badge',
    gym: 'Fuchsia Gym',
    gymId: 'fuchsia_gym',
    leader: 'Gym Leader Koga Joe',
    color: '#ec4899',
    desc: 'Awarded for defeating Gym Leader Koga Joe at Fuchsia Gym. Boosts Defense and unlocks Surf.',
    tmReward: 'tm06_toxic',
    modelUrl: '/models/badges/soul_badge.glb',
    iconUrl: '/models/badges/icons/soul_badge.webp',
  },
  marsh_badge: {
    id: 'marsh_badge',
    name: 'Marsh Badge',
    gym: 'Saffron Gym',
    gymId: 'saffron_gym',
    leader: 'Gym Leader Sabrina Joe',
    color: '#f59e0b',
    desc: 'Awarded for defeating Gym Leader Sabrina Joe at Saffron Gym. Commands Copollamons up to Lv. 70.',
    tmReward: 'tm46_psywave',
    modelUrl: '/models/badges/marsh_badge.glb',
    iconUrl: '/models/badges/icons/marsh_badge.webp',
  },
  volcano_badge: {
    id: 'volcano_badge',
    name: 'Volcano Badge',
    gym: 'Cinnabar Gym',
    gymId: 'cinnabar_gym',
    leader: 'Gym Leader Blaine Joe',
    color: '#ef4444',
    desc: 'Awarded for defeating Gym Leader Blaine Joe at Cinnabar Gym. Boosts Special power.',
    tmReward: 'tm38_fire_blast',
    modelUrl: '/models/badges/volcano_badge.glb',
    iconUrl: '/models/badges/icons/volcano_badge.webp',
  },
  earth_badge: {
    id: 'earth_badge',
    name: 'Earth Badge',
    gym: 'Viridian Gym',
    gymId: 'viridian_gym',
    leader: 'Gym Leader Giovanni Joe',
    color: '#10b981',
    desc: 'Awarded for defeating Gym Leader Giovanni Joe at Viridian Gym. Unlocks the Indigo League!',
    tmReward: 'tm27_fissure',
    modelUrl: '/models/badges/earth_badge.glb',
    iconUrl: '/models/badges/icons/earth_badge.webp',
  },
};

export const BADGE_LIST = Object.values(BADGES);

export const NPCS = {
  mom: {
    id: 'mom',
    name: 'Mama Joe',
    title: 'Mama Joe',
    role: 'mom',
    kind: 'mom',
    interiorId: 'house_1f',
    pos: { x: -2.2, z: -0.5 },
    x: -2.2,
    z: -0.5,
    yaw: 0.4,
    modelUrl: '/models/npcs/mama_joe.glb',
    dialogue: [
      'Mama Joe: Right! All kids leave home someday. It said so on TV, {PLAYER}!',
      'Prof. Joe next door in Pallet Town is looking for you. Rest up right here anytime your Copollamons get tired!',
    ],
  },
  prof_copolla: {
    id: 'prof_copolla',
    name: 'Prof. Joe',
    title: 'Copollamon Prof.',
    role: 'professor',
    interiorId: 'prof_lab',
    pos: { x: 0, z: -16 },
    x: 0,
    z: -16,
    yaw: 0,
    modelUrl: '/models/npcs/prof_copolla.glb',
    dialogue: [
      'Hello there! Welcome to Pallet Town in the world of Copollamons—I’m Prof. Joe!',
      'Every wild Copollamon in Copolla wears Joe’s calm, serene smile. Collect data on all 151 species in your Joedex!',
      'Challenge all 8 Copolla Gyms from Brock Joe to Giovanni Joe, then prove your heart at Indigo Plateau!',
    ],
  },
  mart_clerk: {
    id: 'mart_clerk',
    name: 'Clerk Joe',
    title: 'Mart Joe',
    role: 'shop',
    interiorId: 'joe_mart',
    pos: { x: 11, z: -11 },
    x: 11,
    z: -11,
    yaw: -0.55,
    modelUrl: '/models/npcs/mart_clerk.glb',
    dialogue: [
      'Welcome to Joe-Mart! How may I serve you? Stock up on Joeballs, Potions, Antidotes, and Repels before hitting Copolla’s routes!',
    ],
  },
  nurse_joe: {
    id: 'nurse_joe',
    name: 'Nurse Joe',
    title: 'Joe-Center Joe',
    role: 'heal',
    interiorId: 'joe_center',
    pos: { x: -11, z: -11 },
    x: -11,
    z: -11,
    yaw: 0.55,
    modelUrl: '/models/npcs/nurse_joe.glb',
    dialogue: [
      'Welcome to our Copolla Joe-Center, {PLAYER}! We heal your Copollamons back to perfect health—and open PC Box storage!',
    ],
  },
  trader_joe: {
    id: 'trader_joe',
    name: 'Trader Joe',
    title: 'Link-Trade Joe',
    role: 'trade',
    interiorId: 'joe_center',
    pos: { x: -7, z: -7 },
    x: -7,
    z: -7,
    yaw: 0.35,
    modelUrl: '/models/npcs/trainer_scout.glb',
    tradeOffer: {
      wantSpeciesId: 'voltajoe',
      giveSpeciesId: 'psyjoe',
      giveNickname: 'SPOONJOE',
      giveLevel: 8,
      isTraded: true,
    },
    dialogue: [
      'Hey {PLAYER}! I’m searching for a Pikajoe. Want to trade your Pikajoe for my Lv.8 Alakajoe nicknamed "SPOONJOE"? Traded Copollamons earn 1.5× XP!',
    ],
  },
  daycare_host: {
    id: 'daycare_host',
    name: 'Daycare Joe',
    title: 'Joe-Daycare Host',
    role: 'daycare',
    interiorId: 'joe_center',
    pos: { x: 7, z: -7 },
    x: 7,
    z: -7,
    yaw: -0.35,
    modelUrl: '/models/npcs/mama_joe.glb',
    dialogue: [
      'Welcome to Joe-Daycare, {PLAYER}! Leave a Copollamon with me and it’ll gain +1 XP for every step you take across Copolla!',
    ],
  },
  arcade_host: {
    id: 'arcade_host',
    name: 'Dealer Joe',
    title: 'Joe-Corner Host',
    role: 'slots',
    interiorId: 'joe_corner',
    pos: { x: 15, z: -7 },
    x: 15,
    z: -7,
    yaw: -0.65,
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    dialogue: [
      'Step right up to Celadon Joe-Corner, {PLAYER}! Spin the 3-reel Slots to win Coins and exchange them for rare TMs and Copollamons!',
    ],
  },
  daisy_joe: {
    id: 'daisy_joe',
    name: 'Daisy Joe',
    title: 'Town Map Giver',
    role: 'story',
    kind: 'story_npc',
    interiorId: 'rival_house',
    storyFlag: 'got_town_map',
    giftKeyItemId: 'town_map',
    pos: { x: -1.6, z: -1.7 },
    x: -1.6,
    z: -1.7,
    yaw: 0.3,
    modelUrl: '/models/npcs/daisy_joe.glb',
    label: 'Talk to Daisy Joe (Town Map)',
    dialogue: [
      'Hi {PLAYER}! {RIVAL} is out at Gramps’s lab! Here—take this COPOLLA TOWN MAP so you’ll never lose your way across the region!',
    ],
  },
  mr_fuji_joe: {
    id: 'mr_fuji_joe',
    name: 'Mr. Fuji Joe',
    title: 'Tower Elder',
    role: 'story',
    kind: 'story_npc',
    interiorId: 'pokemon_tower',
    storyFlag: 'fuji_saved',
    giftKeyItemId: 'poke_flute',
    pos: { x: 0, z: -5.2 },
    x: 0,
    z: -5.2,
    yaw: 0,
    modelUrl: '/models/npcs/mr_fuji.glb',
    label: 'Rescue Mr. Fuji Joe (Copollamon Tower)',
    dialogue: [
      "Thank you for calming Copollamon Tower's restless spirits! Take this JOE FLUTE—its melody wakes sleeping Snorlajoe!",
    ],
  },
  silph_president: {
    id: 'silph_president',
    name: 'Silph President Joe',
    title: 'Silph President',
    role: 'story',
    kind: 'story_npc',
    interiorId: 'silph_co',
    storyFlag: 'silph_saved',
    giftItemId: 'master_joeball',
    giftQty: 1,
    giftSpeciesId: 'frostajoe',
    giftLevel: 15,
    pos: { x: 0, z: -6.4 },
    x: 0,
    z: -6.4,
    yaw: 0,
    modelUrl: '/models/npcs/silph_president.glb',
    label: 'Talk to Silph Co. President Joe',
    dialogue: [
      'Thank you for driving Team Rocket away from Saffron! Please accept our secret Master Joeball and this loyal Lv.15 Laprajoe!',
    ],
  },
  mansion_journal: {
    id: 'mansion_journal',
    name: 'Copollamon Mansion Diary',
    title: 'Lab Journal',
    role: 'story',
    kind: 'story_npc',
    interiorId: 'pokemon_mansion',
    storyFlag: 'has_secret_key',
    giftKeyItemId: 'secret_key',
    pos: { x: 0, z: -4.6 },
    x: 0,
    z: -4.6,
    yaw: 0,
    label: 'Read Mewtwojoe Diary & Take Secret Key',
    dialogue: [
      'Diary: July 5, Guyana, South America. A new Copollamon was discovered deep in the jungle...',
      'Diary: Feb. 6. MEWJOE gave birth. We named the newborn MEWTWOJOE. Its power is far too vicious to contain!',
      'Tucked inside the ruined journal, you found the SECRET KEY for Cinnabar Island’s Gym!',
    ],
  },
};

export const NPC_LIST = Object.values(NPCS);

export const TRAINERS = {
  // ---------- Lab Rival ----------
  rival_lab: {
    id: 'rival_lab',
    name: '{RIVAL}',
    title: 'Rival',
    zone: "Prof. Joe's Lab",
    interiorId: 'prof_lab',
    isLabBattle: true,
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'lab_exit',
    sightRange: 0,
    encounterMusic: 'meetRival',
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 175,
    party: [{ speciesId: 'aquajoe', level: 5 }],
    dialogueBefore: [
      "{RIVAL}: Wait {PLAYER}! Let's check out our Copollamons right here in Gramps's Lab!",
      'Come on, I’ll take you on right now!',
    ],
    dialogueAfter: [
      'WHAT?! Unbelievable! I picked the wrong Copollamon! ...Okay, I’ll make mine fight to toughen it up! {PLAYER}! Gramps! Smell ya later!',
    ],
  },

  // ---------- 8 Kanto Gyms (Jr. Trainers + Leaders from pret/pokered) ----------
  pewter_jr: {
    id: 'pewter_jr',
    name: 'Jr. Trainer Liam Joe',
    title: 'Jr. Trainer',
    zone: 'Pewter City · Pewter Gym',
    interiorId: 'pewter_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 220,
    party: [
      { speciesId: 'diglettjoe', level: 11 },
      { speciesId: 'sandshrewjoe', level: 11 },
    ],
    dialogueBefore: [
      'Stop right there, kid! You’re light-years from facing Brock Joe!',
    ],
    dialogueAfter: [
      'Darn! Light-years isn’t time—it measures distance! Brock Joe is right up ahead.',
    ],
  },
  gym_pewter: {
    id: 'gym_pewter',
    name: 'Gym Leader Brock Joe',
    title: 'Pewter Gym Leader',
    zone: 'Pewter City · Pewter Gym',
    interiorId: 'pewter_gym',
    pos: { x: -77, z: -68 },
    x: -77,
    z: -68,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    isGymLeader: true,
    badgeId: 'boulder_badge',
    tmReward: 'tm34_bide',
    modelUrl: '/models/npcs/brock_joe.glb',
    rewardMoney: 1386,
    party: [
      { speciesId: 'bouldajoe', level: 12 },
      { speciesId: 'onixjoe', level: 14 },
    ],
    dialogueBefore: [
      'I’m Brock Joe! I’m Pewter’s Gym Leader! I believe in rock-hard defense and determination!',
      'That’s why my Copollamons are all the Rock type! Do you still want to challenge me? Fine then! Show me your best!',
    ],
    dialogueAfter: [
      'I took you for granted! As proof of your victory, here’s the Boulder Badge and TM34 Bide! Even in defeat, I keep Joe’s calm smile!',
    ],
  },

  cerulean_jr: {
    id: 'cerulean_jr',
    name: 'Jr. Trainer Diana Joe',
    title: 'Jr. Trainer',
    zone: 'Cerulean City · Cerulean Gym',
    interiorId: 'cerulean_gym',
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/picnicker_joe.glb',
    rewardMoney: 380,
    party: [{ speciesId: 'goldeenjoe', level: 19 }],
    dialogueBefore: [
      'I’m more than good enough for you! Misty Joe can wait!',
    ],
    dialogueAfter: [
      'You overwhelmed me! Go right ahead and challenge Misty Joe!',
    ],
  },
  gym_cerulean: {
    id: 'gym_cerulean',
    name: 'Gym Leader Misty Joe',
    title: 'Cerulean Gym Leader',
    zone: 'Cerulean City · Cerulean Gym',
    interiorId: 'cerulean_gym',
    pos: { x: 41, z: -78 },
    x: 41,
    z: -78,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    isGymLeader: true,
    badgeId: 'cascade_badge',
    tmReward: 'tm11_bubble_beam',
    modelUrl: '/models/npcs/misty_joe.glb',
    rewardMoney: 2079,
    party: [
      { speciesId: 'staryujoe', level: 18 },
      { speciesId: 'starmiejoe', level: 21 },
    ],
    dialogueBefore: [
      'Hi, you’re a new face! Trainers who want to turn pro have to have a policy about Copollamons!',
      'My policy is an all-out offensive with Water-type Copollamons—and Joe’s calmest focus!',
    ],
    dialogueAfter: [
      'Wow, you’re too much! All right, you can have the Cascade Badge to show you beat me—plus TM11 Bubble Beam!',
    ],
  },

  vermilion_jr: {
    id: 'vermilion_jr',
    name: 'Jr. Trainer Rocker Joe',
    title: 'Jr. Trainer',
    zone: 'Vermilion City · Vermilion Gym',
    interiorId: 'vermilion_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 500,
    party: [
      { speciesId: 'voltorbjoe', level: 20 },
      { speciesId: 'magnemitejoe', level: 20 },
      { speciesId: 'voltorbjoe', level: 20 },
    ],
    dialogueBefore: [
      'When I’m in the Gym, I get totally charged up! Watch out for Lt. Surge Joe’s Electric squad!',
    ],
    dialogueAfter: [
      'Fried my circuits! Lt. Surge Joe is waiting up on the podium!',
    ],
  },
  gym_vermilion: {
    id: 'gym_vermilion',
    name: 'Gym Leader Lt. Surge Joe',
    title: 'Vermilion Gym Leader',
    zone: 'Vermilion City · Vermilion Gym',
    interiorId: 'vermilion_gym',
    pos: { x: 41, z: 21 },
    x: 41,
    z: 21,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    isGymLeader: true,
    badgeId: 'thunder_badge',
    tmReward: 'tm24_thunderbolt',
    modelUrl: '/models/npcs/lt_surge_joe.glb',
    rewardMoney: 2376,
    party: [
      { speciesId: 'voltorbjoe', level: 21 },
      { speciesId: 'voltajoe', level: 18 },
      { speciesId: 'thundajoe', level: 24 },
    ],
    dialogueBefore: [
      'Hey, kid! What do you think you’re doing here? You won’t live long in combat! Electric Copollamons saved me during the war!',
      'They’ll zap you into paralysis just like they did my enemies—with Joe’s steady grin!',
    ],
    dialogueAfter: [
      'Whoa! You’re the real deal, kid! Fine, then—take the Thunder Badge and TM24 Thunderbolt!',
    ],
  },

  celadon_jr: {
    id: 'celadon_jr',
    name: 'Jr. Trainer Beauty Joe',
    title: 'Jr. Trainer',
    zone: 'Celadon City · Celadon Gym',
    interiorId: 'celadon_gym',
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/picnicker_joe.glb',
    rewardMoney: 480,
    party: [
      { speciesId: 'bulbajoe', level: 24 },
      { speciesId: 'ivysaurjoe', level: 24 },
    ],
    dialogueBefore: [
      'Welcome to Celadon Gym! You’d better not underestimate Grass power!',
    ],
    dialogueAfter: [
      'Oh my! You clipped our petals clean off. Erika Joe awaits!',
    ],
  },
  gym_celadon: {
    id: 'gym_celadon',
    name: 'Gym Leader Erika Joe',
    title: 'Celadon Gym Leader',
    zone: 'Celadon City · Celadon Gym',
    interiorId: 'celadon_gym',
    pos: { x: -13, z: -31 },
    x: -13,
    z: -31,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    isGymLeader: true,
    badgeId: 'rainbow_badge',
    tmReward: 'tm21_mega_drain',
    modelUrl: '/models/npcs/erika_joe.glb',
    rewardMoney: 2871,
    party: [
      { speciesId: 'victreebeljoe', level: 29 },
      { speciesId: 'tangelajoe', level: 24 },
      { speciesId: 'vileplumejoe', level: 29 },
    ],
    dialogueBefore: [
      'Hello... Lovely weather, isn’t it? It’s so pleasant... Oh dear, I must have dozed off.',
      'My name is Erika Joe. I am the Leader of Celadon Gym. I shall not lose!',
    ],
    dialogueAfter: [
      'Oh! I concede defeat. You are remarkably strong. Please take the Rainbow Badge and TM21 Mega Drain!',
    ],
  },

  fuchsia_jr: {
    id: 'fuchsia_jr',
    name: 'Jr. Trainer Juggler Joe',
    title: 'Jr. Trainer',
    zone: 'Fuchsia City · Fuchsia Gym',
    interiorId: 'fuchsia_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 1190,
    party: [
      { speciesId: 'drowzeejoe', level: 34 },
      { speciesId: 'hypnojoe', level: 34 },
    ],
    dialogueBefore: [
      'Koga Joe’s invisible walls and ninja arts will leave your head spinning!',
    ],
    dialogueAfter: [
      'Whoa, you saw right through my illusions! Master Koga Joe is ahead.',
    ],
  },
  gym_fuchsia: {
    id: 'gym_fuchsia',
    name: 'Gym Leader Koga Joe',
    title: 'Fuchsia Gym Leader',
    zone: 'Fuchsia City · Fuchsia Gym',
    interiorId: 'fuchsia_gym',
    pos: { x: 13, z: 77 },
    x: 13,
    z: 77,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    isGymLeader: true,
    badgeId: 'soul_badge',
    tmReward: 'tm06_toxic',
    modelUrl: '/models/npcs/koga_joe.glb',
    rewardMoney: 4257,
    party: [
      { speciesId: 'koffingjoe', level: 37 },
      { speciesId: 'mukjoe', level: 39 },
      { speciesId: 'koffingjoe', level: 37 },
      { speciesId: 'weezingjoe', level: 43 },
    ],
    dialogueBefore: [
      'Fwahahaha! A mere child like you dares to challenge me, Koga Joe?!',
      'Very well, I shall show you true terror as a ninja master with Poison Copollamons!',
    ],
    dialogueAfter: [
      'Humph! You have proven your worth! Here! Take the Soul Badge and TM06 Toxic!',
    ],
  },

  saffron_jr: {
    id: 'saffron_jr',
    name: 'Jr. Trainer Psychic Joe',
    title: 'Jr. Trainer',
    zone: 'Saffron City · Saffron Gym',
    interiorId: 'saffron_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 680,
    party: [
      { speciesId: 'mrmimejoe', level: 34 },
      { speciesId: 'kadabrajoe', level: 34 },
    ],
    dialogueBefore: [
      'I’m floating in air—every psychic in Saffron wears Joe’s calm stare! Can you bend spoons like Sabrina Joe?',
    ],
    dialogueAfter: [
      'I foresaw this defeat... Step forward to Sabrina Joe!',
    ],
  },
  gym_saffron: {
    id: 'gym_saffron',
    name: 'Gym Leader Sabrina Joe',
    title: 'Saffron Gym Leader',
    zone: 'Saffron City · Saffron Gym',
    interiorId: 'saffron_gym',
    pos: { x: 42, z: -37 },
    x: 42,
    z: -37,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    isGymLeader: true,
    badgeId: 'marsh_badge',
    tmReward: 'tm46_psywave',
    modelUrl: '/models/npcs/sabrina_joe.glb',
    rewardMoney: 4257,
    party: [
      { speciesId: 'kadabrajoe', level: 38 },
      { speciesId: 'mrmimejoe', level: 37 },
      { speciesId: 'venomothjoe', level: 38 },
      { speciesId: 'psyjoe', level: 43 },
    ],
    dialogueBefore: [
      'I had a vision of your arrival! I have had psychic powers since I was a child—I started by bending a spoon!',
      'I dislike battling, but if you wish, I will show you my Psychic powers and Joe’s unblinking calm!',
    ],
    dialogueAfter: [
      'I’m shocked! But a loss is a loss. I admit I didn’t work hard enough to win! You’ve earned the Marsh Badge and TM46 Psywave!',
    ],
  },

  cinnabar_jr: {
    id: 'cinnabar_jr',
    name: 'Jr. Trainer Burglar Joe',
    title: 'Jr. Trainer',
    zone: 'Cinnabar Island · Cinnabar Gym',
    interiorId: 'cinnabar_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 3240,
    party: [
      { speciesId: 'growlithejoe', level: 36 },
      { speciesId: 'vulpixjoe', level: 36 },
      { speciesId: 'ninetalesjoe', level: 36 },
    ],
    dialogueBefore: [
      'Answer the quiz or feel the burn! My Fire Copollamons are red-hot!',
    ],
    dialogueAfter: [
      'Yowch, extinguished! Blaine Joe is right behind me!',
    ],
  },
  gym_cinnabar: {
    id: 'gym_cinnabar',
    name: 'Gym Leader Blaine Joe',
    title: 'Cinnabar Gym Leader',
    zone: 'Cinnabar Island · Cinnabar Gym',
    interiorId: 'cinnabar_gym',
    pos: { x: -71, z: 104 },
    x: -71,
    z: 104,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    isGymLeader: true,
    badgeId: 'volcano_badge',
    tmReward: 'tm38_fire_blast',
    modelUrl: '/models/npcs/blaine_joe.glb',
    rewardMoney: 4653,
    party: [
      { speciesId: 'growlithejoe', level: 42 },
      { speciesId: 'ponytajoe', level: 40 },
      { speciesId: 'rapidashjoe', level: 42 },
      { speciesId: 'arcaninejoe', level: 47 },
    ],
    dialogueBefore: [
      'Hah! I am Blaine Joe, Leader of Cinnabar Gym! My fiery Copollamons will incinerate all challengers!',
      'Hah! You’d better have Burn Heal!',
    ],
    dialogueAfter: [
      'I have burnt out! You have earned the Volcano Badge and TM38 Fire Blast!',
    ],
  },

  viridian_jr: {
    id: 'viridian_jr',
    name: 'Jr. Trainer Ace Joe',
    title: 'Jr. Trainer',
    zone: 'Viridian City · Viridian Gym',
    interiorId: 'viridian_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 1365,
    party: [
      { speciesId: 'nidojoe', level: 39 },
      { speciesId: 'nidokingjoe', level: 39 },
    ],
    dialogueBefore: [
      'Wait! Only trainers tough enough to beat me belong in the Boss’s Viridian Gym!',
    ],
    dialogueAfter: [
      'You’re unstoppable! Step up to Giovanni Joe’s podium!',
    ],
  },
  gym_viridian: {
    id: 'gym_viridian',
    name: 'Gym Leader Giovanni Joe',
    title: 'Viridian Gym Leader',
    zone: 'Viridian City · Viridian Gym',
    interiorId: 'viridian_gym',
    pos: { x: -70, z: -1 },
    x: -70,
    z: -1,
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetEvilTrainer',
    isGymLeader: true,
    despawnsOnDefeat: true,
    departMode: 'vanish',
    badgeId: 'earth_badge',
    tmReward: 'tm27_fissure',
    requiresBadges: 7,
    modelUrl: '/models/npcs/giovanni_joe.glb',
    rewardMoney: 4950,
    party: [
      { speciesId: 'rhyhornjoe', level: 45 },
      { speciesId: 'dugtriojoe', level: 42 },
      { speciesId: 'nidoqueenjoe', level: 44 },
      { speciesId: 'nidokingjoe', level: 45 },
      { speciesId: 'rhydonjoe', level: 50 },
    ],
    dialogueLocked: [
      'The Viridian Gym Leader only accepts challengers bearing all 7 other Copolla Gym Badges!',
      'Earn the Boulder, Cascade, Thunder, Rainbow, Soul, Marsh, and Volcano Badges first, then return!',
    ],
    dialogueBefore: [
      'Fwahahaha! This is my hideout—Viridian Gym! I am Giovanni Joe, the final Gym Leader of Copolla.',
      'Once again, you shall face my Ground-type juggernauts! For the Earth Badge, let us battle!',
    ],
    dialogueAfter: [
      'Ha! That was a truly intense fight! You have won! As proof, here is the EARTHBADGE!',
      'Having lost in this fashion, I cannot face my underlings! Team Rocket is finished forever! I will dedicate my life to the study of Copollamons! Let us meet again someday! Farewell!',
    ],
  },

  // ---------- Elite Four & Champion (Indigo Plateau · League Hall) ----------
  e4_lorelei: {
    id: 'e4_lorelei',
    name: 'Lorelei Joe',
    title: 'Elite Four',
    zone: 'Indigo Plateau · League Hall',
    interiorId: 'indigo_league',
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    requiresBadges: 8,
    modelUrl: '/models/npcs/lorelei_joe.glb',
    rewardMoney: 5544,
    party: [
      { speciesId: 'dewgongjoe', level: 54 },
      { speciesId: 'cloysterjoe', level: 53 },
      { speciesId: 'slowbrojoe', level: 54 },
      { speciesId: 'jynxjoe', level: 56 },
      { speciesId: 'frostajoe', level: 56 },
    ],
    dialogueLocked: [
      'Halt, challenger! Only trainers bearing all 8 Copolla Gym Badges may challenge the Indigo League!',
    ],
    dialogueBefore: [
      'Welcome to the Indigo League, {PLAYER}! I am Lorelei Joe of the Elite Four.',
      'No one can best me when it comes to icy Copollamons! Are you ready to be frozen solid?',
    ],
    dialogueAfter: [
      '...Things shouldn’t be this way! You’re better than I thought—go on ahead to Bruno Joe!',
    ],
  },
  e4_bruno: {
    id: 'e4_bruno',
    name: 'Bruno Joe',
    title: 'Elite Four',
    zone: 'Indigo Plateau · League Hall',
    interiorId: 'indigo_league',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    requiresBadges: 8,
    modelUrl: '/models/npcs/bruno_joe.glb',
    rewardMoney: 5742,
    party: [
      { speciesId: 'onixjoe', level: 53 },
      { speciesId: 'hitmonchanjoe', level: 55 },
      { speciesId: 'hitmonleejoe', level: 55 },
      { speciesId: 'onixjoe', level: 56 },
      { speciesId: 'machampjoe', level: 58 },
    ],
    dialogueLocked: [
      'Hoo hah! Earn all 8 Copolla Gym Badges before facing the Elite Four!',
    ],
    dialogueBefore: [
      'I am Bruno Joe of the Elite Four! Through rigorous training, people and Copollamons can become stronger without limit!',
      'We will grind you down with our superior power! Hoo hah!',
    ],
    dialogueAfter: [
      'Why? How could I lose?! My job is done—go face your next challenge, Agatha Joe!',
    ],
  },
  e4_agatha: {
    id: 'e4_agatha',
    name: 'Agatha Joe',
    title: 'Elite Four',
    zone: 'Indigo Plateau · League Hall',
    interiorId: 'indigo_league',
    sightRange: 0,
    encounterMusic: 'meetEvilTrainer',
    requiresBadges: 8,
    modelUrl: '/models/npcs/agatha_joe.glb',
    rewardMoney: 5940,
    party: [
      { speciesId: 'spectrajoe', level: 56 },
      { speciesId: 'golbatjoe', level: 56 },
      { speciesId: 'haunterjoe', level: 55 },
      { speciesId: 'arbokjoe', level: 58 },
      { speciesId: 'spectrajoe', level: 60 },
    ],
    dialogueLocked: [
      'Run along, child! Come back when you hold all 8 Copolla Gym Badges!',
    ],
    dialogueBefore: [
      'I am Agatha Joe of the Elite Four! Prof. Joe’s taken a lot of interest in you, child.',
      'That old duff was once tough and handsome—now he just fiddles with his Joedex! Copollamons are for fighting—I’ll show you how a real trainer battles!',
    ],
    dialogueAfter: [
      'Oh ho! You’re something special, child! Run along now—Lance Joe is waiting!',
    ],
  },
  e4_lance: {
    id: 'e4_lance',
    name: 'Lance Joe',
    title: 'Elite Four',
    zone: 'Indigo Plateau · League Hall',
    interiorId: 'indigo_league',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    requiresBadges: 8,
    modelUrl: '/models/npcs/lance_joe.glb',
    rewardMoney: 6138,
    party: [
      { speciesId: 'gyaradosjoe', level: 58 },
      { speciesId: 'dragonairjoe', level: 56 },
      { speciesId: 'dragonairjoe', level: 56 },
      { speciesId: 'aerodactyljoe', level: 60 },
      { speciesId: 'dracojoe', level: 62 },
    ],
    dialogueLocked: [
      'You need all 8 Copolla Gym Badges before facing the Dragon-taming Elite Four!',
    ],
    dialogueBefore: [
      'Ah! I’ve heard about you, {PLAYER}! I lead the Elite Four—you can call me Lance Joe, the dragon trainer.',
      'Dragons are mythical Copollamons! Hard to catch and raise, yet virtually indestructible! Are you ready to lose?',
    ],
    dialogueAfter: [
      'That’s it! I hate to admit it, but you are a Copollamon master! Yet one final trainer already beat you here—step up to the Champion Throne!',
    ],
  },
  champion_rival: {
    id: 'champion_rival',
    name: 'Champion {RIVAL}',
    title: 'Indigo Champion',
    zone: 'Indigo Plateau · League Hall',
    interiorId: 'indigo_league',
    sightRange: 0,
    encounterMusic: 'meetRival',
    isChampion: true,
    isGymLeader: true,
    requiresBadges: 8,
    usesRivalEvolvedStarter: true,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 6435,
    party: [
      { speciesId: 'galejoe', level: 61 },
      { speciesId: 'psyjoe', level: 59 },
      { speciesId: 'rhydonjoe', level: 61 },
      { speciesId: 'arcaninejoe', level: 61 },
      { speciesId: 'exeggutorjoe', level: 63 },
      { speciesId: 'hydrojoe', level: 65 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'galejoe', level: 61 },
        { speciesId: 'psyjoe', level: 59 },
        { speciesId: 'rhydonjoe', level: 61 },
        { speciesId: 'arcaninejoe', level: 61 },
        { speciesId: 'exeggutorjoe', level: 63 },
        { speciesId: 'hydrojoe', level: 65 },
      ],
      bulbajoe: [
        { speciesId: 'galejoe', level: 61 },
        { speciesId: 'psyjoe', level: 59 },
        { speciesId: 'rhydonjoe', level: 61 },
        { speciesId: 'gyaradosjoe', level: 61 },
        { speciesId: 'arcaninejoe', level: 63 },
        { speciesId: 'florajoe', level: 65 },
      ],
      pyrojoe: [
        { speciesId: 'galejoe', level: 61 },
        { speciesId: 'psyjoe', level: 59 },
        { speciesId: 'rhydonjoe', level: 61 },
        { speciesId: 'exeggutorjoe', level: 61 },
        { speciesId: 'gyaradosjoe', level: 63 },
        { speciesId: 'blazojoe', level: 65 },
      ],
    },
    dialogueLocked: [
      'Halt, {PLAYER}! Collect all 8 Copolla Gym Badges and defeat the Elite Four before challenging the Indigo Champion!',
    ],
    dialogueBefore: [
      '{RIVAL}: Hey {PLAYER}! I was looking forward to seeing you! My rival should be strong to keep me sharp!',
      'While working on the Joedex, I looked all over for powerful Copollamons and beat the Elite Four! Do you know what that means? I am the most powerful trainer in the world!',
    ],
    dialogueAfter: [
      'NO! That can’t be! You beat my best?! After all that work to become League Champ... My reign is over already?! Okay, {PLAYER}, you’re the new Copolla Champion!',
    ],
  },

  // ---------- Overworld Rival Encounters ----------
  rival_r22: {
    id: 'rival_r22',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Route 22',
    ...mapEntityPos('Route22', 26, 14),
    yaw: Math.PI / 2,
    sightRange: 6,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: -1, z: 0 },
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 315,
    party: [
      { speciesId: 'aerojoe', level: 9 },
      { speciesId: 'aquajoe', level: 8 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'aerojoe', level: 9 },
        { speciesId: 'aquajoe', level: 8 },
      ],
      bulbajoe: [
        { speciesId: 'aerojoe', level: 9 },
        { speciesId: 'bulbajoe', level: 8 },
      ],
      pyrojoe: [
        { speciesId: 'aerojoe', level: 9 },
        { speciesId: 'pyrojoe', level: 8 },
      ],
    },
    dialogueBefore: [
      'Hey {PLAYER}! You’re going to the Indigo Plateau? Forget it! You probably don’t have any Badges!',
      'Before we head toward Pewter Gym, let’s warm up our Copollamons right here on Route 22!',
    ],
    dialogueAfter: [
      'Whoa, you actually beat me! All right, I’ll meet you north in Cerulean City—smell ya later!',
    ],
  },
  rival_r22_late: {
    id: 'rival_r22_late',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Route 22 · Pre-League',
    ...mapEntityPos('Route22', 8, 7),
    yaw: 0,
    sightRange: 5,
    requiresBadges: 8,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: -1, z: 0 },
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 3445,
    party: [
      { speciesId: 'galejoe', level: 47 },
      { speciesId: 'rhyhornjoe', level: 45 },
      { speciesId: 'growlithejoe', level: 45 },
      { speciesId: 'exeggcutejoe', level: 47 },
      { speciesId: 'psyjoe', level: 50 },
      { speciesId: 'hydrojoe', level: 53 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'galejoe', level: 47 },
        { speciesId: 'rhyhornjoe', level: 45 },
        { speciesId: 'growlithejoe', level: 45 },
        { speciesId: 'exeggcutejoe', level: 47 },
        { speciesId: 'psyjoe', level: 50 },
        { speciesId: 'hydrojoe', level: 53 },
      ],
      bulbajoe: [
        { speciesId: 'galejoe', level: 47 },
        { speciesId: 'rhyhornjoe', level: 45 },
        { speciesId: 'gyaradosjoe', level: 45 },
        { speciesId: 'growlithejoe', level: 47 },
        { speciesId: 'psyjoe', level: 50 },
        { speciesId: 'florajoe', level: 53 },
      ],
      pyrojoe: [
        { speciesId: 'galejoe', level: 47 },
        { speciesId: 'rhyhornjoe', level: 45 },
        { speciesId: 'exeggcutejoe', level: 45 },
        { speciesId: 'gyaradosjoe', level: 47 },
        { speciesId: 'psyjoe', level: 50 },
        { speciesId: 'blazojoe', level: 53 },
      ],
    },
    dialogueBefore: [
      'Hey {PLAYER}! Going to the Copollamon League? So you finally got all 8 Badges, huh?',
      'Well, I’ve been training nonstop too! Let’s test our full teams right here on Route 22 before Victory Road!',
    ],
    dialogueAfter: [
      'What?! Even with my full squad, you still beat me?! Fine—head into Victory Road! I’ll see you at Indigo Plateau!',
    ],
  },
  rival_cerulean: {
    id: 'rival_cerulean',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Cerulean City · Nugget Bridge Approach',
    ...mapEntityPos('CeruleanCity', 20, 7),
    yaw: 0,
    sightRange: 6,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: 0, z: -1 },
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 595,
    party: [
      { speciesId: 'pidgeottojoe', level: 18 },
      { speciesId: 'abrajoe', level: 15 },
      { speciesId: 'rattatajoe', level: 15 },
      { speciesId: 'aquajoe', level: 17 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'pidgeottojoe', level: 18 },
        { speciesId: 'abrajoe', level: 15 },
        { speciesId: 'rattatajoe', level: 15 },
        { speciesId: 'aquajoe', level: 17 },
      ],
      bulbajoe: [
        { speciesId: 'pidgeottojoe', level: 18 },
        { speciesId: 'abrajoe', level: 15 },
        { speciesId: 'rattatajoe', level: 15 },
        { speciesId: 'bulbajoe', level: 17 },
      ],
      pyrojoe: [
        { speciesId: 'pidgeottojoe', level: 18 },
        { speciesId: 'abrajoe', level: 15 },
        { speciesId: 'rattatajoe', level: 15 },
        { speciesId: 'pyrojoe', level: 17 },
      ],
    },
    dialogueBefore: [
      'Yo, {PLAYER}! You’re still struggling along behind me? I’ve already caught a bunch of Copollamons!',
      'Wait till you see what I caught near Bill’s Sea Cottage on Route 25!',
    ],
    dialogueAfter: [
      'Humph! You got lucky this time. Take on Misty Joe at Cerulean Gym or head south to Vermilion!',
    ],
  },
  rival_vermilion: {
    id: 'rival_vermilion',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Vermilion City · S.S. Anne Pier',
    interiorId: 'ss_anne_legacy',
    ...mapEntityPos('VermilionCity', 18, 28),
    yaw: Math.PI,
    sightRange: 6,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: 0, z: -1 },
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 1300,
    party: [
      { speciesId: 'pidgeottojoe', level: 19 },
      { speciesId: 'raticatejoe', level: 16 },
      { speciesId: 'kadabrajoe', level: 18 },
      { speciesId: 'wartortlejoe', level: 20 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'wartortlejoe', level: 20 },
      ],
      bulbajoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'ivysaurjoe', level: 20 },
      ],
      pyrojoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'charmeleonjoe', level: 20 },
      ],
    },
    dialogueBefore: [
      'Bonjour, {PLAYER}! Imagine meeting you by the S.S. Anne in Vermilion Harbor!',
      'My starter’s already evolved! Let’s see how well you’ve been raising yours!',
    ],
    dialogueAfter: [
      'Whoa! Even after evolving, you still edged me out! Next time, Lavender Town won’t be so easy!',
    ],
  },
  rival_lavender: {
    id: 'rival_lavender',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Lavender Town · Copollamon Tower 2F',
    interiorId: 'pokemon_tower',
    sightRange: 4.5,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_exit',
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 1625,
    party: [
      { speciesId: 'pidgeottojoe', level: 25 },
      { speciesId: 'growlithejoe', level: 23 },
      { speciesId: 'exeggcutejoe', level: 22 },
      { speciesId: 'kadabrajoe', level: 20 },
      { speciesId: 'wartortlejoe', level: 25 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'pidgeottojoe', level: 25 },
        { speciesId: 'growlithejoe', level: 23 },
        { speciesId: 'exeggcutejoe', level: 22 },
        { speciesId: 'kadabrajoe', level: 20 },
        { speciesId: 'wartortlejoe', level: 25 },
      ],
      bulbajoe: [
        { speciesId: 'pidgeottojoe', level: 25 },
        { speciesId: 'gyaradosjoe', level: 23 },
        { speciesId: 'growlithejoe', level: 22 },
        { speciesId: 'kadabrajoe', level: 20 },
        { speciesId: 'ivysaurjoe', level: 25 },
      ],
      pyrojoe: [
        { speciesId: 'pidgeottojoe', level: 25 },
        { speciesId: 'exeggcutejoe', level: 23 },
        { speciesId: 'gyaradosjoe', level: 22 },
        { speciesId: 'kadabrajoe', level: 20 },
        { speciesId: 'charmeleonjoe', level: 25 },
      ],
    },
    dialogueBefore: [
      'Hey {PLAYER}! What brings you to Lavender Town? Your Copollamons don’t look fainted!',
      'At least I can make them faint right here inside Copollamon Tower!',
    ],
    dialogueAfter: [
      'What?! How’d you pull that off again? Fine—I’ll see you in Saffron City!',
    ],
  },
  rival_saffron: {
    id: 'rival_saffron',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Saffron City · Silph Co.',
    interiorId: 'silph_co_legacy',
    ...mapEntityPos('SaffronCity', 18, 23),
    yaw: 0,
    sightRange: 5,
    encounterMusic: 'meetRival',
    usesRivalEvolvedStarter: true,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: 0, z: 1 },
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 2600,
    party: [
      { speciesId: 'galejoe', level: 37 },
      { speciesId: 'growlithejoe', level: 38 },
      { speciesId: 'exeggcutejoe', level: 35 },
      { speciesId: 'psyjoe', level: 35 },
      { speciesId: 'hydrojoe', level: 40 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'growlithejoe', level: 38 },
        { speciesId: 'exeggcutejoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'hydrojoe', level: 40 },
      ],
      bulbajoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'gyaradosjoe', level: 38 },
        { speciesId: 'growlithejoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'florajoe', level: 40 },
      ],
      pyrojoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'exeggcutejoe', level: 38 },
        { speciesId: 'gyaradosjoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'blazojoe', level: 40 },
      ],
    },
    dialogueBefore: [
      'What kept you, {PLAYER}?! I knew you’d show up in Saffron City sooner or later!',
      'My team has reached final evolution—let’s see if you’re really Indigo League material!',
    ],
    dialogueAfter: [
      'Well, {PLAYER}... You really ARE ready for the Copolla League! Keep earning Badges—I’ll see you at Indigo Plateau!',
    ],
  },

  // ---------- Kanto Route Trainers ----------
  bug_catcher_vf: {
    id: 'bug_catcher_vf',
    name: 'Bug Catcher Sammy Joe',
    title: 'Bug Catcher',
    zone: 'Viridian Forest',
    interiorId: 'viridian_forest',
    pos: { x: 6.1, z: 2.2 },
    x: 6.1,
    z: 2.2,
    yaw: Math.PI,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 84,
    party: [
      { speciesId: 'weedlejoe', level: 7 },
      { speciesId: 'kakunajoe', level: 7 },
      { speciesId: 'caterpiejoe', level: 6 },
    ],
    dialogueBefore: [
      'Hey! You have Copollamons! Hi! I like shorts! They’re comfy and easy to wear! Let’s battle right here in Viridian Forest!',
    ],
    dialogueAfter: [
      'No! My Caterpiejoe and Weedlejoe couldn’t cut it! Watch out for wild Pikajoe in the woods!',
    ],
  },
  lass_r3: {
    id: 'lass_r3',
    name: 'Lass Janice Joe',
    title: 'Lass',
    zone: 'Route 3',
    ...mapEntityPos('Route3', 16, 9),
    yaw: -Math.PI * 0.5,
    sightRange: 5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 150,
    party: [
      { speciesId: 'rattatajoe', level: 10 },
      { speciesId: 'nidoranjoe', level: 10 },
    ],
    dialogueBefore: [
      'Eek! Did you just glance at me on Route 3? That means a trainer battle!',
    ],
    dialogueAfter: [
      'You’re tough! Mt. Moon is right up ahead—pack plenty of Potions and Escape Ropes!',
    ],
  },
  super_nerd_moon: {
    id: 'super_nerd_moon',
    name: 'Super Nerd Miguel Joe',
    title: 'Super Nerd',
    zone: 'Mt. Moon',
    interiorId: 'mt_moon',
    clearedByFlag: 'mtmoon_fossil_taken',
    ...mapEntityPos('Route4', 17, 6),
    yaw: 0,
    sightRange: 5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 300,
    party: [
      { speciesId: 'grimerjoe', level: 12 },
      { speciesId: 'voltorbjoe', level: 12 },
      { speciesId: 'koffingjoe', level: 12 },
    ],
    dialogueBefore: [
      'Hey, stop! I found these fossils in Mt. Moon—they’re both mine!',
    ],
    dialogueAfter: [
      'All right, I’ll share! We’ll each take one fossil—no being greedy! Route 4 leads straight down to Cerulean City!',
    ],
  },
  hiker_r9: {
    id: 'hiker_r9',
    name: 'Hiker Jeremy Joe',
    title: 'Hiker',
    zone: 'Route 9',
    ...mapEntityPos('Route9', 16, 15),
    yaw: -Math.PI * 0.5,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/hiker_joe.glb',
    rewardMoney: 735,
    party: [
      { speciesId: 'bouldajoe', level: 21 },
      { speciesId: 'onixjoe', level: 21 },
    ],
    dialogueBefore: [
      'Haha! Heading east from Cerulean down Route 9? Wait till you face my Rock Copollamons!',
    ],
    dialogueAfter: [
      'Crumbled like gravel! Follow Route 10 south past Rock Tunnel to reach Lavender Town!',
    ],
  },
  fisher_r12: {
    id: 'fisher_r12',
    name: 'Fisher Ned Joe',
    title: 'Fisher',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 14, 31),
    yaw: -Math.PI * 0.5,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/fishing_guru.glb',
    rewardMoney: 840,
    party: [
      { speciesId: 'tentacooljoe', level: 24 },
      { speciesId: 'goldeenjoe', level: 24 },
    ],
    dialogueBefore: [
      'Hey, quiet! You’ll scare away the catch on Silence Bridge! Let’s settle this in battle!',
    ],
    dialogueAfter: [
      'Whoa, you hooked a clean win! Follow the coast southwest to Fuchsia City!',
    ],
  },
  cooltrainer_r23: {
    id: 'cooltrainer_r23',
    name: 'Cooltrainer Colby Joe',
    title: 'Cooltrainer',
    zone: 'Route 23 · Victory Road Gate',
    ...mapEntityPos('Route23', 10, 125),
    yaw: 0,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1505,
    party: [
      { speciesId: 'exeggutorjoe', level: 43 },
      { speciesId: 'cloysterjoe', level: 43 },
      { speciesId: 'arcaninejoe', level: 43 },
    ],
    dialogueBefore: [
      'Only Copolla’s finest trainers make it up Route 23 toward Victory Road! Let’s test your grit!',
    ],
    dialogueAfter: [
      'Impressive! You really might have what it takes to conquer the Indigo League!',
    ],
  },

  // ---------- New Interior & Classic Kanto Route Trainers ----------
  tower_channeler: {
    id: 'tower_channeler',
    name: 'Channeler Joe',
    title: 'Channeler',
    zone: 'Lavender Town · Copollamon Tower',
    interiorId: 'pokemon_tower',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/channeler_joe.glb',
    rewardMoney: 720,
    party: [
      { speciesId: 'gastlyjoe', level: 22 },
      { speciesId: 'haunterjoe', level: 24 },
    ],
    dialogueBefore: [
      'Give... me... your... soul... Heeheehee! Even the spirits in Copollamon Tower wear Joe’s calm smile!',
    ],
    dialogueAfter: [
      'Whoo... The evil spirit has left me! Mr. Fuji Joe is waiting up at the top altar!',
    ],
  },
  silph_rocket: {
    id: 'silph_rocket',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Saffron City · Silph Co.',
    interiorId: 'silph_co',
    clearedByTrainer: 'silph_giovanni',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 990,
    party: [
      { speciesId: 'golbatjoe', level: 32 },
      { speciesId: 'arbokjoe', level: 33 },
      { speciesId: 'weezingjoe', level: 34 },
    ],
    dialogueBefore: [
      'Halt, kid! Team Rocket has taken over Silph Co.! Nobody gets past us to Boss Giovanni Joe!',
    ],
    dialogueAfter: [
      'Gah! You crushed our squad! Boss Giovanni Joe is right up in the boardroom...',
    ],
  },
  silph_giovanni: {
    id: 'silph_giovanni',
    name: 'Boss Giovanni Joe',
    title: 'Team Rocket Boss',
    zone: 'Saffron City · Silph Co.',
    interiorId: 'silph_co',
    despawnsOnDefeat: true,
    departMode: 'vanish',
    sightRange: 0,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/giovanni_joe.glb',
    rewardMoney: 4059,
    party: [
      { speciesId: 'nidojoe', level: 37 },
      { speciesId: 'kangaskhanjoe', level: 35 },
      { speciesId: 'rhyhornjoe', level: 37 },
      { speciesId: 'nidoqueenjoe', level: 41 },
    ],
    dialogueBefore: [
      'Ah, {PLAYER}! So we meet again! Silph Co. and its Master Joeball prototype will soon belong to Team Rocket!',
      'Do not meddle in grown-up affairs—prepare to witness my true power!',
    ],
    dialogueAfter: [
      'Blast it all! Team Rocket’s Silph Co. operation is ruined! Remember this, {PLAYER}—we will meet again!',
    ],
  },
  nugget_bridge_1: {
    id: 'nugget_bridge_1',
    name: 'Bug Catcher Cale Joe',
    title: 'Bug Catcher',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 11, 31),
    yaw: -Math.PI * 0.5,
    sightRange: 3.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 160,
    party: [
      { speciesId: 'caterpiejoe', level: 14 },
      { speciesId: 'weedlejoe', level: 14 },
      { speciesId: 'rattatajoe', level: 14 },
    ],
    dialogueBefore: [
      'Hey! You’re the 1st challenger on Nugget Bridge! Beat all trainers here to claim the golden Joe Nugget!',
    ],
    dialogueAfter: [
      'Whoa, nice win! Keep heading north across Route 24 toward Bill’s Sea Cottage!',
    ],
  },
  route6_jr: {
    id: 'route6_jr',
    name: 'Jr. Trainer Ricky Joe',
    title: 'Jr. Trainer',
    zone: 'Route 6',
    ...mapEntityPos('Route6', 10, 21),
    yaw: Math.PI * 0.5,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/camper_joe.glb',
    rewardMoney: 320,
    party: [
      { speciesId: 'aquajoe', level: 16 },
      { speciesId: 'aerojoe', level: 16 },
    ],
    dialogueBefore: [
      'Hey! Who’s there? Quit eavesdropping on Route 6—let’s battle!',
    ],
    dialogueAfter: [
      'Whoa, you’re strong! Vermilion City’s harbor is just south of here!',
    ],
  },
  cycling_biker: {
    id: 'cycling_biker',
    name: 'Biker Lukas Joe',
    title: 'Biker',
    zone: 'Route 17 · Cycling Road',
    ...mapEntityPos('Route17', 7, 32),
    yaw: -Math.PI * 0.5,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 580,
    party: [
      { speciesId: 'koffingjoe', level: 28 },
      { speciesId: 'mukjoe', level: 29 },
      { speciesId: 'grimerjoe', level: 28 },
    ],
    dialogueBefore: [
      'Vroom vroom! Nobody cruises down Cycling Road without paying the battle toll!',
    ],
    dialogueAfter: [
      'Gah! You smoked my tires! Keep rolling south toward Fuchsia City!',
    ],
  },
  victory_cooltrainer: {
    id: 'victory_cooltrainer',
    name: 'Cooltrainer Dawson Joe',
    title: 'Cooltrainer',
    zone: 'Route 23 · Victory Road',
    ...mapEntityPos('Route23', 10, 21),
    yaw: 0,
    sightRange: 5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1575,
    party: [
      { speciesId: 'persianjoe', level: 44 },
      { speciesId: 'golduckjoe', level: 44 },
      { speciesId: 'nidokingjoe', level: 45 },
    ],
    dialogueBefore: [
      'You’ve made it deep into Victory Road! Only elite trainers pass this checkpoint to Indigo Plateau!',
    ],
    dialogueAfter: [
      'Unbelievable strength! The Indigo Plateau League Hall is just ahead!',
    ],
  },

  // ---------- Additional Interior, Dungeon & Classic Kanto Trainers ----------
  vf_bug_2: {
    id: 'vf_bug_2',
    name: 'Bug Catcher Colton Joe',
    title: 'Bug Catcher',
    zone: 'Viridian Forest',
    interiorId: 'viridian_forest',
    pos: { x: -1.2, z: 1.35 },
    x: -1.2,
    z: 1.35,
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 84,
    party: [
      { speciesId: 'weedlejoe', level: 7 },
      { speciesId: 'kakunajoe', level: 7 },
      { speciesId: 'caterpiejoe', level: 8 },
    ],
    dialogueBefore: [
      'Hey! Wait up! Let’s test our Bug Copollamons deep inside Viridian Forest!',
    ],
    dialogueAfter: [
      'Aww! My bugs got squashed! Keep heading north toward Pewter City!',
    ],
  },
  vf_bug_3: {
    id: 'vf_bug_3',
    name: 'Bug Catcher Doug Joe',
    title: 'Bug Catcher',
    zone: 'Viridian Forest',
    interiorId: 'viridian_forest',
    pos: { x: 0.4, z: -5.3 },
    x: 0.4,
    z: -5.3,
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 108,
    party: [
      { speciesId: 'caterpiejoe', level: 9 },
      { speciesId: 'metapodjoe', level: 9 },
    ],
    dialogueBefore: [
      'You can’t escape the north exit of Viridian Forest without battling my Caterpiejoe!',
    ],
    dialogueAfter: [
      'Whoa, you’re strong enough to challenge Brock Joe in Pewter City!',
    ],
  },
  mtmoon_rocket: {
    id: 'mtmoon_rocket',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Mt. Moon',
    interiorId: 'mt_moon',
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'rattatajoe', level: 11 },
      { speciesId: 'zubatjoe', level: 11 },
      { speciesId: 'sandshrewjoe', level: 12 },
    ],
    dialogueBefore: [
      'Team Rocket is excavating all the rare Moon Stones and Fossils in Mt. Moon! Back off, kid!',
    ],
    dialogueAfter: [
      'Tch! Wait until the Boss hears some kid foiled our Mt. Moon dig!',
    ],
  },
  cerulean_swimmer_1: {
    id: 'cerulean_swimmer_1',
    name: 'Swimmer Luis Joe',
    title: 'Swimmer',
    zone: 'Cerulean City · Cerulean Gym',
    interiorId: 'cerulean_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 320,
    party: [
      { speciesId: 'horseajoe', level: 16 },
      { speciesId: 'shellderjoe', level: 16 },
    ],
    dialogueBefore: [
      'Splash! You’ll have to swim past me before Misty Joe gives you the time of day!',
    ],
    dialogueAfter: [
      'Glub... You blew me right out of the pool!',
    ],
  },
  rival_ss_anne: {
    id: 'rival_ss_anne',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Vermilion City · S.S. Anne',
    interiorId: 'ss_anne',
    despawnsOnDefeat: true,
    departMode: 'walk_exit',
    sightRange: 4.5,
    encounterMusic: 'meetRival',
    usesRivalStarter: true,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 1300,
    party: [
      { speciesId: 'pidgeottojoe', level: 19 },
      { speciesId: 'raticatejoe', level: 16 },
      { speciesId: 'kadabrajoe', level: 18 },
      { speciesId: 'wartortlejoe', level: 20 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'wartortlejoe', level: 20 },
      ],
      bulbajoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'ivysaurjoe', level: 20 },
      ],
      pyrojoe: [
        { speciesId: 'pidgeottojoe', level: 19 },
        { speciesId: 'raticatejoe', level: 16 },
        { speciesId: 'kadabrajoe', level: 18 },
        { speciesId: 'charmeleonjoe', level: 20 },
      ],
    },
    dialogueBefore: [
      '{RIVAL}: Bonjour, {PLAYER}! Fancy meeting you aboard the S.S. Anne!',
      'I heard the Captain knows the secret of HM01 Cut—but first, let’s settle things on deck!',
    ],
    dialogueAfter: [
      'Hmph! Go see the seasick Captain in his cabin, then! Smell ya later!',
    ],
  },
  hideout_grunt_1: {
    id: 'hideout_grunt_1',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Celadon City · Rocket Hideout',
    interiorId: 'rocket_hideout',
    clearedByTrainer: 'hideout_giovanni',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 660,
    party: [
      { speciesId: 'rattatajoe', level: 20 },
      { speciesId: 'zubatjoe', level: 21 },
      { speciesId: 'rattatajoe', level: 22 },
    ],
    dialogueBefore: [
      'Hey! How did you find the secret switch behind the Game Corner poster?!',
    ],
    dialogueAfter: [
      'Urgh! You’ll never make it past our inner guard to Boss Giovanni Joe!',
    ],
  },
  hideout_grunt_2: {
    id: 'hideout_grunt_2',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Celadon City · Rocket Hideout',
    interiorId: 'rocket_hideout',
    clearedByTrainer: 'hideout_giovanni',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 720,
    party: [
      { speciesId: 'koffingjoe', level: 21 },
      { speciesId: 'ekansjoe', level: 22 },
      { speciesId: 'grimerjoe', level: 23 },
    ],
    dialogueBefore: [
      'Stop right there, snooper! Nobody gets near our Silph Scope stash!',
    ],
    dialogueAfter: [
      'No way! Boss Giovanni Joe is right ahead in the command room!',
    ],
  },
  hideout_giovanni: {
    id: 'hideout_giovanni',
    name: 'Boss Giovanni Joe',
    title: 'Team Rocket Boss',
    zone: 'Celadon City · Rocket Hideout',
    interiorId: 'rocket_hideout',
    despawnsOnDefeat: true,
    departMode: 'vanish',
    sightRange: 0,
    isBoss: true,
    giftKeyItemId: 'silph_scope',
    storyFlag: 'got_silph_scope',
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/giovanni_joe.glb',
    rewardMoney: 2871,
    party: [
      { speciesId: 'onixjoe', level: 25 },
      { speciesId: 'rhyhornjoe', level: 24 },
      { speciesId: 'kangaskhanjoe', level: 29 },
    ],
    dialogueBefore: [
      'So! I must say, I am impressed you got here! Team Rocket captures Copollamons from around the world!',
      'This hideout is my base of operations—let me show you the true power of Boss Giovanni Joe!',
    ],
    dialogueAfter: [
      'WHAT?! I cannot believe I lost to a child! Take this SILPH SCOPE and leave me—our paths will cross again!',
    ],
  },
  tower_channeler_2: {
    id: 'tower_channeler_2',
    name: 'Channeler Hope Joe',
    title: 'Channeler',
    zone: 'Lavender Town · Copollamon Tower',
    interiorId: 'pokemon_tower',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/channeler_joe.glb',
    rewardMoney: 720,
    party: [
      { speciesId: 'gastlyjoe', level: 23 },
      { speciesId: 'gastlyjoe', level: 24 },
    ],
    dialogueBefore: [
      'Flee... flee from the restless spirits of Copollamon Tower... Heehee!',
    ],
    dialogueAfter: [
      'Ah... My head is clear again! Thank you for soothing the spirits!',
    ],
  },
  silph_rival: {
    id: 'silph_rival',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Saffron City · Silph Co. 7F',
    interiorId: 'silph_co',
    despawnsOnDefeat: true,
    departMode: 'warp_out',
    sightRange: 4.5,
    encounterMusic: 'meetRival',
    usesRivalEvolvedStarter: true,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 2600,
    party: [
      { speciesId: 'galejoe', level: 37 },
      { speciesId: 'growlithejoe', level: 38 },
      { speciesId: 'exeggcutejoe', level: 35 },
      { speciesId: 'psyjoe', level: 35 },
      { speciesId: 'hydrojoe', level: 40 },
    ],
    partyByRivalStarter: {
      aquajoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'growlithejoe', level: 38 },
        { speciesId: 'exeggcutejoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'hydrojoe', level: 40 },
      ],
      bulbajoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'gyaradosjoe', level: 38 },
        { speciesId: 'growlithejoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'florajoe', level: 40 },
      ],
      pyrojoe: [
        { speciesId: 'galejoe', level: 37 },
        { speciesId: 'exeggcutejoe', level: 38 },
        { speciesId: 'gyaradosjoe', level: 35 },
        { speciesId: 'psyjoe', level: 35 },
        { speciesId: 'blazojoe', level: 40 },
      ],
    },
    dialogueBefore: [
      '{RIVAL}: What kept you, {PLAYER}?! I knew you’d show up inside Silph Co.!',
      'Before you face Boss Giovanni Joe, let’s test how strong your team has grown!',
    ],
    dialogueAfter: [
      'Okay, {PLAYER}! You really ARE ready! Go stop Boss Giovanni Joe in the President’s office!',
    ],
  },
  karate_master: {
    id: 'karate_master',
    name: 'Blackbelt Koichi Joe',
    title: 'Karate Master',
    zone: 'Saffron City · Fighting Dojo',
    interiorId: 'fighting_dojo',
    sightRange: 0,
    isBoss: true,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 1850,
    party: [
      { speciesId: 'hitmonleejoe', level: 37 },
      { speciesId: 'hitmonchanjoe', level: 37 },
    ],
    dialogueBefore: [
      'Hoo hah! I am the Karate Master of Saffron’s Fighting Dojo!',
      'Defeat my martial arts Copollamons and you may choose Hitmonleejoe or Hitmonchanjoe as your disciple!',
    ],
    dialogueAfter: [
      'Indeed, I have lost! Choose either Hitmonleejoe or Hitmonchanjoe with pride!',
    ],
  },
  cinnabar_quiz_1: {
    id: 'cinnabar_quiz_1',
    name: 'Super Nerd Erik Joe',
    title: 'Super Nerd',
    zone: 'Cinnabar Island · Cinnabar Gym',
    interiorId: 'cinnabar_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 900,
    party: [
      { speciesId: 'growlithejoe', level: 36 },
      { speciesId: 'vulpixjoe', level: 36 },
    ],
    dialogueBefore: [
      'Quiz Question #1! Do you know how many Copolla Gym Badges exist? Battle to prove it!',
    ],
    dialogueAfter: [
      'Correct! There are 8 Badges—and Blaine Joe’s Volcano Badge is #7!',
    ],
  },
  cinnabar_quiz_2: {
    id: 'cinnabar_quiz_2',
    name: 'Burglar Quinn Joe',
    title: 'Burglar',
    zone: 'Cinnabar Island · Cinnabar Gym',
    interiorId: 'cinnabar_gym',
    sightRange: 0,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/burglar_joe.glb',
    rewardMoney: 3420,
    party: [
      { speciesId: 'ponytajoe', level: 38 },
      { speciesId: 'magmajoe', level: 38 },
    ],
    dialogueBefore: [
      'Quiz Question #2! Is Fire weak to Water, Ground, and Rock? Let’s turn up the heat!',
    ],
    dialogueAfter: [
      'Doused! Yes, Water, Ground, and Rock all hit Fire super-effectively!',
    ],
  },
  cinnabar_quiz_3: {
    id: 'cinnabar_quiz_3',
    name: 'Super Nerd Avery Joe',
    title: 'Super Nerd',
    zone: 'Cinnabar Island · Cinnabar Gym',
    interiorId: 'cinnabar_gym',
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 1000,
    party: [
      { speciesId: 'rapidashjoe', level: 40 },
      { speciesId: 'ninetalesjoe', level: 40 },
    ],
    dialogueBefore: [
      'Final Quiz Question! Can Blaine Joe’s Fire Blast inflict a Burn? Find out right now!',
    ],
    dialogueAfter: [
      'Ding ding ding! You passed every quiz—Blaine Joe awaits!',
    ],
  },
  corner_poster_grunt: {
    id: 'corner_poster_grunt',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Celadon City · Joe-Corner',
    interiorId: 'joe_corner',
    yaw: 0,
    sightRange: 0,
    despawnsOnDefeat: true,
    departMode: 'corner_exit',
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 420,
    party: [
      { speciesId: 'raticatejoe', level: 20 },
      { speciesId: 'zubatjoe', level: 20 },
    ],
    dialogueBefore: [
      "Hey! What're you looking at that poster for?! There's NO secret switch behind it—clear out!",
    ],
    dialogueAfter: [
      "Oh no! I dropped my guard and revealed our Hideout switch! Better warn Boss Giovanni!",
    ],
  },
  tower_rocket: {
    id: 'tower_rocket',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Lavender Town · Copollamon Tower',
    interiorId: 'pokemon_tower',
    yaw: 0,
    sightRange: 4.5,
    despawnsOnDefeat: true,
    departMode: 'vanish',
    clearedByFlag: 'fuji_saved',
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 525,
    party: [
      { speciesId: 'zubatjoe', level: 25 },
      { speciesId: 'golbatjoe', level: 25 },
    ],
    dialogueBefore: [
      'Hold it, brat! Mr. Fuji Joe came up here preaching about Copollamons—nobody reaches him past Team Rocket!',
    ],
    dialogueAfter: [
      'Gah! Team Rocket is blasting off out of Copollamon Tower!',
    ],
  },
  cerulean_burglar_rocket: {
    id: 'cerulean_burglar_rocket',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 30, 8),
    yaw: 0,
    sightRange: 4.5,
    requiresStoryFlag: 'bill_helped',
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: 1, z: 0 },
    departWaypoints: [
      mapPt('CeruleanCity', 32.8, 8),
      mapPt('CeruleanCity', 32.8, 11.2),
      mapPt('CeruleanCity', 33.6, 16.5),
      mapPt('CeruleanCity', 42, 16.5),
    ],
    tmReward: 'tm28_dig',
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 595,
    party: [
      { speciesId: 'machopjoe', level: 17 },
      { speciesId: 'drowzeejoe', level: 17 },
    ],
    dialogueBefore: [
      "What? You're no Cerulean cop! Team Rocket burrowed right through that wall and swiped TM28 DIG—prepare to battle!",
    ],
    dialogueAfter: [
      "Okay, okay! Take back the stolen TM28 DIG—I'm bailing out of Cerulean!",
    ],
  },
  nugget_bridge_rocket: {
    id: 'nugget_bridge_rocket',
    name: 'Team Rocket Grunt Joe',
    title: 'Team Rocket',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 11, 15),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    despawnsOnDefeat: true,
    departMode: 'walk_off',
    departDir: { x: 0, z: -1 },
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    rewardMoney: 525,
    party: [
      { speciesId: 'ekansjoe', level: 15 },
      { speciesId: 'zubatjoe', level: 15 },
    ],
    dialogueBefore: [
      "Congratulations on beating our 5 Nugget Bridge trainers! Here's a shiny Joe Nugget!",
      "Now join Team Rocket! No? Then taste Team Rocket's fury!",
    ],
    dialogueAfter: [
      "With your skills you'd become a top Rocket executive! Remember Team Rocket!",
    ],
  },
  ...POKERED_ROUTE_TRAINERS,
  ...POKERED_INTERIOR_TRAINERS,
};

export const TRAINER_LIST = Object.values(TRAINERS);

export const STATIC_ENCOUNTER_ALIASES = {
  static_snorlax: 'static_snorlax_r16',
};

export const STATIC_ENCOUNTERS = [
  {
    id: 'static_snorlax_r16',
    aliasId: 'static_snorlax',
    speciesId: 'snorlaxjoe',
    name: 'Snorlajoe',
    level: 30,
    ...gridPt(136, 126),
    zone: 'Route 16 · Cycling Road Gate',
  },
  {
    id: 'static_snorlax_r12',
    speciesId: 'snorlaxjoe',
    name: 'Snorlajoe',
    level: 30,
    ...gridPt(330.5, 196),
    zone: 'Route 12 · Silence Bridge',
  },
  {
    id: 'static_articuno',
    speciesId: 'articunojoe',
    name: 'Articunojoe',
    level: 50,
    interiorId: 'seafoam_islands_b4f',
    interiorPos: { x: -10.625, z: -9.375 },
    ...gridPt(124, 351),
    zone: 'Seafoam Islands',
  },
  {
    id: 'static_zapdos',
    speciesId: 'zapdosjoe',
    name: 'Zapdosjoe',
    level: 50,
    interiorId: 'power_plant',
    interiorPos: { x: -19.375, z: -10.625 },
    ...gridPt(327, 84),
    zone: 'Power Plant',
  },
  {
    id: 'static_moltres',
    speciesId: 'moltresjoe',
    name: 'Moltresjoe',
    level: 50,
    interiorId: 'victory_road_2f',
    interiorPos: { x: -4.375, z: -4.375 },
    ...gridPt(15, 48),
    zone: 'Victory Road',
  },
  {
    id: 'static_mewtwo',
    speciesId: 'omnijoe',
    name: 'Mewtwojoe',
    level: 70,
    interiorId: 'cerulean_cave_b1f',
    interiorPos: { x: 15.625, z: 5.625 },
    ...gridPt(225, 48),
    zone: 'Cerulean Cave',
    isMewtwo: true,
  },
];

export function getStaticEncounterById(staticId) {
  if (!staticId) return null;
  const resolved = STATIC_ENCOUNTER_ALIASES[staticId] || staticId;
  return (
    STATIC_ENCOUNTERS.find((s) => s.id === resolved || s.aliasId === staticId) || null
  );
}

export const ITEM_ORBS = [...POKERED_EXTRA_ITEM_ORBS];

export const HIDDEN_ITEMS = [
  {
    id: 'hidden_vf_antidote',
    zone: 'Viridian Forest',
    ...mapPt('Route2', 8, 5),
    itemId: 'antidote',
    qty: 2,
    hint: 'Half-buried beneath a mossy oak root near Viridian Forest.',
  },
  {
    id: 'hidden_moon_ether',
    zone: 'Mt. Moon',
    ...mapPt('Route4', 19, 6),
    itemId: 'ether',
    qty: 1,
    hint: 'Glinting inside a lunar rock crevice along Mt. Moon.',
  },
  {
    id: 'hidden_safari_maxpotion',
    zone: 'Safari Zone',
    ...mapPt('FuchsiaCity', 34, 17),
    itemId: 'max_potion',
    qty: 1,
    hint: 'Concealed among the tall reeds on the eastern edge of Safari Zone.',
  },
  {
    id: 'hidden_seafoam_rarecandy',
    zone: 'Seafoam Islands',
    ...mapPt('Route20', 47, 7),
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Sparkling inside a frozen crystal drift near Seafoam Islands.',
  },
  ...POKERED_EXTRA_HIDDEN_ITEMS,
];

export const STORY_NPCS = [
  {
    id: 'route1_aide',
    name: 'Mart Sample Joe',
    modelUrl: '/models/npcs/mart_clerk.glb',
    ...mapPt('Route1', 5, 24),
    yaw: 0,
    storyFlag: 'r1_potion_sample',
    giftItemId: 'potion',
    giftQty: 1,
    label: 'Talk to Mart Sample Joe',
    dialogue: [
      "Hi! I work at a Joe-Mart! It's a convenient shop, so please visit us in Viridian City. I know, I'll give you a sample! Here you go!",
    ],
  },
  {
    id: 'mtmoon_fossils',
    name: 'Mt. Moon Fossils',
    interiorId: 'mt_moon',
    kindType: 'fossil_choice',
    ...mapPt('Route4', 26, 6),
    storyFlag: 'mtmoon_fossil_taken',
    options: [
      { choice: 'helix', label: 'Helix Fossil (Omanytejoe Lv.15)', speciesId: 'omanytejoe', level: 15 },
      { choice: 'dome', label: 'Dome Fossil (Kabutojoe Lv.15)', speciesId: 'kabutojoe', level: 15 },
    ],
    label: 'Inspect Ancient Fossils (Helix / Dome)',
    dialogue: [
      'Two ancient fossils rest in Mt. Moon: the spiraling Helix Fossil and the armored Dome Fossil!',
    ],
  },
  {
    id: 'bill_joe',
    name: 'Bill Joe (Joemaniac)',
    interiorId: 'bills_cottage',
    modelUrl: '/models/npcs/bill_joe.glb',
    ...mapPt('Route25', 47, 4),
    yaw: 0,
    storyFlag: 'bill_helped',
    giftKeyItemId: 'ss_ticket',
    label: 'Help Bill Joe at Sea Cottage',
    dialogue: [
      "Yeehaw! That Clefairyjoe teleport experiment nearly swapped my Joe-face! Thanks, pal! Take this S.S. TICKET to the S.S. Anne!",
    ],
  },
  {
    id: 'celadon_eevee',
    name: 'Celadon Rooftop Gift',
    interiorId: 'celadon_mansion',
    ...mapPt('CeladonCity', 24, 2),
    storyFlag: 'celadon_eevee_taken',
    giftSpeciesId: 'eeveejoe',
    giftLevel: 25,
    label: 'Inspect Mysterious Joeball (Eeveejoe Lv.25)',
    dialogue: [
      'A mysterious Joeball rests on the Celadon rooftop! Inside is a Lv.25 Eeveejoe waiting for a caring trainer!',
    ],
  },
  {
    id: 'daisy_joe',
    name: 'Daisy Joe',
    role: 'story',
    interiorId: 'rival_house',
    modelUrl: '/models/npcs/daisy_joe.glb',
    x: -1.6,
    z: -1.7,
    yaw: 0.3,
    storyFlag: 'got_town_map',
    giftKeyItemId: 'town_map',
    label: 'Talk to Daisy Joe (Town Map)',
    dialogue: [
      'Hi {PLAYER}! {RIVAL} is out at Gramps’s lab! Here—take this COPOLLA TOWN MAP so you’ll never lose your way across the region!',
    ],
  },
  {
    id: 'mr_fuji_joe',
    name: 'Mr. Fuji Joe',
    role: 'story',
    interiorId: 'pokemon_tower',
    modelUrl: '/models/npcs/mr_fuji.glb',
    x: 0,
    z: -5.2,
    yaw: 0,
    storyFlag: 'fuji_saved',
    giftKeyItemId: 'poke_flute',
    label: 'Rescue Mr. Fuji Joe (Copollamon Tower)',
    dialogue: [
      "Thank you for calming Copollamon Tower's restless spirits! Take this JOE FLUTE—its melody wakes sleeping Snorlajoe!",
    ],
  },
  {
    id: 'silph_president',
    name: 'Silph President Joe',
    role: 'story',
    interiorId: 'silph_co',
    modelUrl: '/models/npcs/silph_president.glb',
    x: 0,
    z: -6.4,
    yaw: 0,
    storyFlag: 'silph_saved',
    giftItemId: 'master_joeball',
    giftQty: 1,
    giftSpeciesId: 'frostajoe',
    giftLevel: 15,
    label: 'Talk to Silph Co. President Joe',
    dialogue: [
      'Thank you for driving Team Rocket away from Saffron! Please accept our secret Master Joeball and this loyal Lv.15 Laprajoe!',
    ],
  },
  {
    id: 'mansion_journal',
    name: 'Copollamon Mansion Diary',
    role: 'story',
    interiorId: 'pokemon_mansion',
    x: 0,
    z: -4.6,
    storyFlag: 'has_secret_key',
    giftKeyItemId: 'secret_key',
    label: 'Read Mewtwojoe Diary & Take Secret Key',
    dialogue: [
      'Diary: July 5, Guyana, South America. A new Copollamon was discovered deep in the jungle...',
      'Diary: Feb. 6. MEWJOE gave birth. We named the newborn MEWTWOJOE. Its power is far too vicious to contain!',
      'Tucked inside the ruined journal, you found the SECRET KEY for Cinnabar Island’s Gym!',
    ],
  },
  {
    id: 'viridian_old_man',
    name: 'Grumpy Old Man Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
    ...mapPt('ViridianCity', 18, 4),
    yaw: 0,
    storyFlag: 'delivered_oaks_parcel',
    unlockedOffset: { dx: -2.4, dz: 0.4, yaw: Math.PI * 0.5 },
    label: 'Talk to Old Man Joe',
    dialogue: [
      "You can't go through here until I've had my coffee! Pick up Prof. Joe's Parcel at Viridian Joe-Mart and bring it to Prof. Joe first!",
    ],
    dialogueDone: [
      "Ah, that coffee hit the spot! Watch out for wild Weedlejoe in Viridian Forest—and press F to throw Joeballs when wild Copollamons are weakened!",
    ],
  },
  {
    id: 'pewter_guide',
    name: 'Pewter Guide Joe',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('PewterCity', 38, 17),
    yaw: -Math.PI * 0.5,
    requiresBadgeId: 'boulder_badge',
    unlockedOffset: { dx: 0, dz: -2.4, yaw: 0 },
    label: 'Talk to Pewter Guide Joe',
    dialogue: [
      "Hey, rookie! Think you're ready for Route 3? Beat Gym Leader Brock Joe at Pewter Gym for the Boulder Badge first!",
    ],
    dialogueDone: [
      "Nice Boulder Badge! Route 3 and Mt. Moon lie straight ahead to the east!",
    ],
  },
  {
    id: 'saffron_thirsty_guard',
    name: 'Saffron Gate Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route7', 10, 9),
    yaw: -Math.PI * 0.5,
    storyFlag: 'saffron_unlocked',
    requiresKeyItemId: 'fresh_water',
    unlockedOffset: { dx: 0, dz: -2.2, yaw: 0 },
    label: 'Give Fresh Water to Saffron Guard',
    dialogue: [
      "I'm on guard duty. Gee, I'm thirsty, though! Oh wait there, the road to Saffron City is closed.",
      '(Buy a Fresh Water from the Celadon Dept. Store rooftop vending machine!)',
    ],
    dialogueSuccess: [
      'Oh! Fresh Water?! Glug, glug... Phew, thanks a ton! I’ll share this with the other gate guards—you can pass into Saffron City anytime!',
    ],
  },
  {
    id: 'cerulean_cave_guard',
    name: 'Cerulean Cave Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('CeruleanCity', 3, 12),
    yaw: Math.PI * 0.25,
    requiresHallOfFame: true,
    unlockedOffset: { dx: 2.2, dz: 0.4, yaw: -Math.PI * 0.5 },
    label: 'Talk to Cerulean Cave Guard',
    dialogue: [
      'Halt! Cerulean Cave houses terrifyingly strong Copollamons. Only a Copolla League Champion may enter!',
    ],
    dialogueDone: [
      'Congratulations, Champion! Be careful inside Cerulean Cave—Lv.70 Mewtwojoe awaits at the deepest floor!',
    ],
  },
  {
    id: 'route23_guard_boulder',
    name: 'Boulder Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 7, 136),
    yaw: 0,
    requiresBadgeId: 'boulder_badge',
    unlockedOffset: { dx: -1.4, dz: 0, yaw: Math.PI * 0.5 },
    label: 'Talk to Boulder Badge Guard',
    dialogue: [
      'Halt! You may pass only if you have the BOULDER BADGE from Pewter Gym!',
    ],
    dialogueDone: [
      'Boulder Badge verified! You may proceed north along Route 23!',
    ],
  },
  {
    id: 'route23_guard_cascade',
    name: 'Cascade Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 14, 129),
    yaw: 0,
    requiresBadgeId: 'cascade_badge',
    unlockedOffset: { dx: 1.4, dz: 0, yaw: -Math.PI * 0.5 },
    label: 'Talk to Cascade Badge Guard',
    dialogue: [
      'Halt! Only trainers bearing Cerulean Gym’s CASCADE BADGE may pass this checkpoint!',
    ],
    dialogueDone: [
      'Cascade Badge verified! Keep climbing Route 23!',
    ],
  },
  {
    id: 'route23_guard_thunder',
    name: 'Thunder Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 8, 121),
    yaw: 0,
    requiresBadgeId: 'thunder_badge',
    unlockedOffset: { dx: 1.4, dz: 0, yaw: -Math.PI * 0.5 },
    label: 'Talk to Thunder Badge Guard',
    dialogue: [
      'Halt! Only trainers holding Vermilion Gym’s THUNDER BADGE may pass this gate!',
    ],
    dialogueDone: [
      'Thunder Badge verified! Press onward north!',
    ],
  },
  {
    id: 'route23_guard_rainbow',
    name: 'Rainbow Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 12, 105),
    yaw: 0,
    requiresBadgeId: 'rainbow_badge',
    unlockedOffset: { dx: -2.8, dz: 0, yaw: Math.PI * 0.5 },
    label: 'Talk to Rainbow Badge Guard',
    dialogue: [
      'Halt! This Route 23 checkpoint requires Celadon Gym’s RAINBOW BADGE!',
    ],
    dialogueDone: [
      'Rainbow Badge verified! You are halfway through the Route 23 badge gauntlet!',
    ],
  },
  {
    id: 'route23_guard_soul',
    name: 'Soul Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 13, 69),
    yaw: 0,
    requiresBadgeId: 'soul_badge',
    unlockedOffset: { dx: -2.8, dz: 0, yaw: Math.PI * 0.5 },
    label: 'Talk to Soul Badge Guard',
    dialogue: [
      'Halt! Only trainers bearing Fuchsia Gym’s SOUL BADGE may pass!',
    ],
    dialogueDone: [
      'Soul Badge verified! Only a few checkpoints remain!',
    ],
  },
  {
    id: 'route23_guard_marsh',
    name: 'Marsh Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 12, 53),
    yaw: 0,
    requiresBadgeId: 'marsh_badge',
    unlockedOffset: { dx: 1.4, dz: 0, yaw: -Math.PI * 0.5 },
    label: 'Talk to Marsh Badge Guard',
    dialogue: [
      'Stop! You may pass this checkpoint only if you hold Saffron Gym’s MARSH BADGE!',
    ],
    dialogueDone: [
      'Marsh Badge verified! Victory Road is drawing near!',
    ],
  },
  {
    id: 'route23_guard_volcano',
    name: 'Volcano Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 4, 39),
    yaw: 0,
    requiresBadgeId: 'volcano_badge',
    unlockedOffset: { dx: -2.8, dz: 0, yaw: Math.PI * 0.5 },
    label: 'Talk to Volcano Badge Guard',
    dialogue: [
      'Halt! Present Cinnabar Gym’s VOLCANO BADGE to advance toward Victory Road!',
    ],
    dialogueDone: [
      'Volcano Badge verified! One final badge check lies just ahead!',
    ],
  },
  {
    id: 'route23_guard_earth',
    name: 'Earth Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    ...mapPt('Route23', 4, 33),
    yaw: 0,
    requiresBadgeId: 'earth_badge',
    unlockedOffset: { dx: -2.8, dz: 0, yaw: Math.PI * 0.5 },
    label: 'Talk to Earth Badge Guard',
    dialogue: [
      'Final Checkpoint! Only trainers bearing Viridian Gym’s EARTH BADGE may enter Victory Road!',
    ],
    dialogueDone: [
      'All 8 Copolla Gym Badges verified! Victory Road and Indigo Plateau lie ahead—good luck, Challenger!',
    ],
  },
  {
    id: 'ss_anne_captain',
    name: 'S.S. Anne Captain Joe',
    role: 'story',
    interiorId: 'ss_anne',
    modelUrl: '/models/npcs/captain_joe.glb',
    x: 0,
    z: -6.2,
    yaw: 0,
    storyFlag: 'got_hm01_cut',
    giftKeyItemId: 'hm01_cut',
    label: 'Help Seasick Captain (HM01 Cut)',
    dialogue: [
      'Urp... Seasick... Thanks for rubbing my back, {PLAYER}! Here, take HM01 CUT! With the Cascade Badge you can slice thorny bushes across Copolla!',
    ],
  },
  {
    id: 'bike_shop_owner',
    name: 'Bike Shop Owner Joe',
    role: 'story',
    interiorId: 'bike_shop',
    modelUrl: '/models/npcs/mart_clerk.glb',
    x: 0,
    z: -3.8,
    yaw: 0,
    storyFlag: 'got_bicycle',
    requiresKeyItemId: 'bike_voucher',
    giftKeyItemId: 'bicycle',
    label: 'Redeem Bike Voucher for Bicycle',
    dialogue: [
      'Welcome to Miracle Cycle! A shiny Bicycle costs ₽1,000,000... unless you have a BIKE VOUCHER from the Vermilion Fan Club Chairman!',
    ],
    dialogueSuccess: [
      'Oh! You brought a genuine BIKE VOUCHER! Here is your brand-new Miracle Cycle BICYCLE—press C to ride fast and enter Cycling Road!',
    ],
  },
  {
    id: 'vermilion_fan_club_chairman',
    name: 'Fan Club Chairman Joe',
    role: 'story',
    interiorId: 'vermilion_fan_club',
    modelUrl: '/models/npcs/mr_fuji.glb',
    x: 0,
    z: -4.2,
    yaw: 0,
    storyFlag: 'got_bike_voucher',
    giftKeyItemId: 'bike_voucher',
    label: 'Listen to Chairman Joe (Bike Voucher)',
    dialogue: [
      'I’m the Chairman of the Copollamon Fan Club! My Rapidashjoe is lovely, smart, and wears Joe’s calmest smile!',
      'Thank you for listening to my tale! Take this BIKE VOUCHER and exchange it at Cerulean’s Bike Shop!',
    ],
  },
  {
    id: 'route2_flash_aide',
    name: "Prof. Joe's Aide",
    role: 'story',
    interiorId: 'route2_aide_house',
    modelUrl: '/models/npcs/scientist_joe.glb',
    x: 0,
    z: -3.5,
    yaw: 0,
    storyFlag: 'got_hm05_flash',
    requiresPokedexCaught: 10,
    giftKeyItemId: 'hm05_flash',
    label: "Talk to Prof. Joe's Aide (HM05 Flash)",
    dialogue: [
      'Hi {PLAYER}! Prof. Joe asked me to deliver HM05 FLASH once you have caught at least 10 different Copollamon species!',
    ],
    dialogueSuccess: [
      'Awesome—10+ species recorded! Take HM05 FLASH! With the Boulder Badge it lights up Rock Tunnel!',
    ],
  },
  {
    id: 'route16_fly_girl',
    name: 'Secret House Girl Joe',
    role: 'story',
    interiorId: 'route16_fly_house',
    modelUrl: '/models/npcs/lass_joe.glb',
    x: 0,
    z: -3.5,
    yaw: 0,
    storyFlag: 'got_hm02_fly',
    giftKeyItemId: 'hm02_fly',
    label: 'Talk to Secret House Girl (HM02 Fly)',
    dialogue: [
      'Oh! You found my secret hideaway behind Route 16’s Cut tree! Please keep it quiet and take HM02 FLY!',
    ],
  },
  {
    id: 'safari_warden',
    name: 'Safari Warden Joe',
    role: 'story',
    interiorId: 'warden_house',
    modelUrl: '/models/npcs/safari_warden.glb',
    x: 0,
    z: -3.8,
    yaw: 0,
    storyFlag: 'got_hm04_strength',
    requiresKeyItemId: 'gold_teeth',
    giftKeyItemId: 'hm04_strength',
    label: 'Return Gold Teeth to Safari Warden',
    dialogue: [
      'Hif faffef! My Gold Teeth! I dropped them inside the Safari Zone and now nobody can understand me!',
    ],
    dialogueSuccess: [
      'Ah, my Gold Teeth! Thank you kindly, {PLAYER}! Please accept HM04 STRENGTH—it moves heavy boulders once you hold the Rainbow Badge!',
    ],
  },
  {
    id: 'safari_secret_house_attendant',
    name: 'Secret House Attendant',
    role: 'story',
    interiorId: 'safari_secret_house',
    modelUrl: '/models/npcs/safari_warden.glb',
    x: 0,
    z: -3.5,
    yaw: 0,
    storyFlag: 'got_hm03_surf',
    giftKeyItemId: 'hm03_surf',
    label: 'Claim Safari Secret Prize (HM03 Surf)',
    dialogue: [
      'Congratulations on reaching the Safari Zone Secret House! You’re our grand prize winner—here is HM03 SURF!',
    ],
  },
  {
    id: 'cinnabar_fossil_scientist',
    name: 'Cinnabar Fossil Scientist',
    role: 'story',
    kindType: 'fossil_revive',
    interiorId: 'cinnabar_lab',
    modelUrl: '/models/npcs/scientist_joe.glb',
    x: 0,
    z: -4.2,
    yaw: 0,
    label: 'Revive Ancient Fossils (Cinnabar Lab)',
    dialogue: [
      'I’m an expert in ancient DNA! Bring me Old Amber, a Helix Fossil, or a Dome Fossil and I’ll revive it into a living Copollamon!',
    ],
  },
  {
    id: 'pewter_museum_scientist',
    name: 'Pewter Museum Scientist',
    role: 'story',
    interiorId: 'pewter_museum',
    modelUrl: '/models/npcs/scientist_joe.glb',
    x: 0,
    z: -4.2,
    yaw: 0,
    storyFlag: 'got_old_amber',
    giftKeyItemId: 'old_amber',
    label: 'Receive Old Amber from Scientist',
    dialogue: [
      'Psst! We have a spare piece of OLD AMBER containing ancient Aerodactyljoe DNA. Take it to Cinnabar Lab someday!',
    ],
  },
  {
    id: 'fishing_guru_vermilion',
    name: 'Fishing Guru (Vermilion)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    ...mapPt('VermilionCity', 8, 4),
    yaw: Math.PI * 0.5,
    storyFlag: 'got_old_rod',
    giftKeyItemId: 'old_rod',
    label: 'Talk to Fishing Guru (Old Rod)',
    dialogue: [
      'I’m the Fishing Guru! I simply looove fishing! Take this OLD ROD and cast a line into any Copolla water!',
    ],
  },
  {
    id: 'fishing_guru_fuchsia',
    name: 'Fishing Guru (Fuchsia)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    ...mapPt('FuchsiaCity', 30, 28),
    yaw: 0,
    storyFlag: 'got_good_rod',
    giftKeyItemId: 'good_rod',
    label: 'Talk to Fishing Guru (Good Rod)',
    dialogue: [
      'I’m the Fishing Guru’s brother! Take this GOOD ROD—it reels in Poliwagjoe, Goldeenjoe, and Krabbyjoe!',
    ],
  },
  {
    id: 'fishing_guru_r12',
    name: 'Fishing Guru (Silence Bridge)',
    modelUrl: '/models/npcs/fishing_guru.glb',
    ...mapPt('Route12', 10, 78),
    yaw: -Math.PI * 0.5,
    storyFlag: 'got_super_rod',
    giftKeyItemId: 'super_rod',
    label: 'Talk to Fishing Guru (Super Rod)',
    dialogue: [
      'I’m the top Fishing Guru on Silence Bridge! Take this SUPER ROD and catch rare Staryujoe and Dratinijoe!',
    ],
  },
  {
    id: 'celadon_vending_machine',
    name: 'Rooftop Vending Machine',
    role: 'story',
    kindType: 'vending_machine',
    interiorId: 'celadon_dept',
    x: 2.2,
    z: -4.2,
    yaw: 0,
    storyFlag: 'bought_fresh_water',
    giftKeyItemId: 'fresh_water',
    cost: 200,
    label: 'Buy Fresh Water (₽200)',
    dialogue: [
      'A chilled Celadon Dept. Store rooftop vending machine! Clank! Bought a crisp FRESH WATER for ₽200!',
    ],
  },
  ...POKERED_TOWN_NPCS.filter((n) => !n.id?.startsWith('route23_')),
];

export const GYM_GUIDES = {
  pewter_gym: {
    gymId: 'pewter_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Brock Joe uses Rock-type Copollamons with sky-high Defense. Water and Grass moves hit them super-effectively!',
    ],
  },
  cerulean_gym: {
    gymId: 'cerulean_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Misty Joe relies on fast Water-type Copollamons! Electric and Grass moves make quick work of her Starmiejoe.',
    ],
  },
  vermilion_gym: {
    gymId: 'vermilion_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Lt. Surge Joe’s Electric Copollamons pack serious voltage! Ground-type Copollamons are completely immune to Electric moves, and Grass resists them.',
    ],
  },
  celadon_gym: {
    gymId: 'celadon_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Erika Joe’s Grass Copollamons love status spores! Fire, Ice, Flying, and Poison moves scorch or slice right through them.',
    ],
  },
  fuchsia_gym: {
    gymId: 'fuchsia_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Koga Joe’s ninja Poison Copollamons will try to Toxic-stall you! Bring Antidotes and strike hard with Ground or Psychic attacks.',
    ],
  },
  saffron_gym: {
    gymId: 'saffron_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Sabrina Joe’s Psychic Copollamons have huge Special power! Overwhelm them with heavy Physical attackers or high-Special walls.',
    ],
  },
  cinnabar_gym: {
    gymId: 'cinnabar_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Blaine Joe’s Fire Copollamons burn hot! Douse them with Water, Ground, or Rock moves—and keep Burn Heals handy!',
    ],
  },
  viridian_gym: {
    gymId: 'viridian_gym',
    name: 'Gym Guide Joe',
    lines: [
      'Yo! Champ in the making!',
      'Giovanni Joe commands ferocious Ground-type Copollamons! Sweep his squad with Water, Grass, or Ice attacks!',
    ],
  },
};

export const ROUTE_SIGNS = [
  {
    id: 'sign_pallet_town',
    title: 'Pallet Town · Shades of Your Journey Await!',
    ...mapPt('PalletTown', 9, 7),
    rotY: 0.15,
    lines: [
      'PALLET TOWN: Shades of your journey await! North leads to Route 1 and Viridian City.',
      'TRAINER TIPS! Visit Prof. Joe’s Lab to choose your first partner, and press M to open the Copolla Town Map.',
    ],
  },
  {
    id: 'sign_route1',
    title: 'Route 1 · Pallet Town to Viridian City',
    ...mapPt('Route1', 8, 26),
    rotY: 0.1,
    lines: [
      'ROUTE 1: Wild Aerojoe and Rattatajoe roam the tall grass. Beware one-way south ledges!',
      'TRAINER TIPS! Inflicting Sleep or Paralysis makes wild Copollamons much easier to catch.',
    ],
  },
  {
    id: 'sign_pewter_gym',
    title: 'Pewter City · Pewter Gym Ahead',
    ...mapPt('PewterCity', 16, 19),
    rotY: 0.2,
    lines: [
      'PEWTER CITY: A Stone Gray City! Challenge Gym Leader Brock Joe at Pewter Gym for the Boulder Badge.',
      'East leads via Route 3 and Mt. Moon toward Cerulean City.',
    ],
  },
  {
    id: 'sign_cerulean_city',
    title: 'Cerulean City · Cerulean Gym & Cape',
    ...mapPt('CeruleanCity', 19, 19),
    rotY: -0.2,
    lines: [
      'CERULEAN CITY: The Floral Lagoon! Challenge Misty Joe for the Cascade Badge, or head north across Nugget Bridge.',
      'Watch out for Cerulean Cave to the northwest—only strong trainers dare enter!',
    ],
  },
  {
    id: 'sign_saffron_city',
    title: 'Saffron City · Crossroads of Copolla',
    ...mapPt('SaffronCity', 15, 22),
    rotY: 0.15,
    lines: [
      'SAFFRON CITY: Shining, Golden Land of Commerce! Home to Sabrina Joe’s Saffron Gym.',
      'West: Celadon City & Joe-Corner | East: Lavender Town | South: Vermilion City | North: Cerulean City.',
    ],
  },
  {
    id: 'sign_lavender_town',
    title: 'Lavender Town · Silence Bridge South',
    ...mapPt('LavenderTown', 6, 7),
    rotY: -0.15,
    lines: [
      'LAVENDER TOWN: The Noble Purple Town! Copollamon Tower rises just to the south.',
      'Route 12’s Silence Bridge continues south toward Fuchsia City and the Safari Zone.',
    ],
  },
  {
    id: 'sign_cinnabar_island',
    title: 'Cinnabar Island · Cinnabar Gym',
    ...mapPt('CinnabarIsland', 10, 5),
    rotY: 0.2,
    lines: [
      'CINNABAR ISLAND: The Fiery Town of Burning Desire! Challenge Blaine Joe for the Volcano Badge.',
      'East sea boardwalk leads to Seafoam Islands; north sea route leads back to Pallet Town.',
    ],
  },
  {
    id: 'sign_route22',
    title: 'Route 22 · Victory Road Approach',
    ...mapPt('Route22', 30, 14),
    rotY: -0.2,
    lines: [
      'ROUTE 22: West of Viridian City, leading north up Route 23 and Victory Road to Indigo Plateau.',
      'INDIGO LEAGUE NOTICE: All 8 Copolla Gym Badges are required to challenge the Elite Four!',
    ],
  },
  {
    id: 'sign_indigo_plateau',
    title: 'Indigo Plateau · Copollamon League',
    ...mapPt('IndigoPlateau', 9, 10),
    rotY: 0.15,
    lines: [
      'INDIGO PLATEAU: The Ultimate Goal of Trainers! Inside the League Hall await the Elite Four and Champion!',
      'Make sure your party is healed and stocked with Full Restores and Revives before entering.',
    ],
  },
];

const KNOWN_SPEAKER_PREFIXES = [
  'Rival',
  'Scout',
  'Hiker',
  'Biker',
  'Bug Catcher',
  'Lass',
  'Super Nerd',
  'Fisher',
  'Cooltrainer',
  'Jr. Trainer',
  'Gym Leader',
  'Ace Trainer',
  'Elite Four',
  'Champion',
  'Prof.',
  'Professor',
  'Nurse',
  'Mama',
  'Daycare',
  'Dealer',
  'Clerk',
  'Trader',
  'Joe-Mart',
  'Mart Sample',
  'Bill',
  'Mr.',
  'Silph',
  'Gym Guide',
  'Channeler',
  'Team Rocket',
  'Boss',
  'Daisy',
  'Blackbelt',
  'Karate Master',
  'Swimmer',
  'Burglar',
  'Fishing Guru',
  'Scientist',
];

function dedupeLeadingPrefix(text) {
  return text
    .replace(/^(Route \d+ (?:Scout|Hiker|Biker))\s+(?:Scout|Hiker|Biker)\b/i, '$1')
    .replace(
      /^(Rival|Scout|Hiker|Biker|Bug Catcher|Lass|Super Nerd|Fisher|Cooltrainer|Jr\. Trainer|Gym Leader|Ace Trainer|Elite Four|Champion|Mama|Daycare|Dealer|Clerk|Trader|Nurse|Prof\.|Professor|Channeler|Team Rocket|Boss|Blackbelt|Karate Master|Swimmer|Burglar)\s+\1\b/i,
      '$1'
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTrainerName(trainer, rivalName = 'EVIL JOE') {
  if (!trainer) return '';
  const safeRival = typeof rivalName === 'string' && rivalName.trim() ? rivalName.trim() : 'EVIL JOE';

  if (typeof trainer === 'string') {
    const replaced = trainer
      .replace(/\{RIVAL\}/gi, safeRival)
      .replace(/\bVance\b/g, safeRival);
    return dedupeLeadingPrefix(replaced);
  }

  let name = String(trainer.name || '').trim();
  const title = String(trainer.title || '').trim();
  const id = String(trainer.id || '');
  const isRival =
    id === 'rival_lab' ||
    id === 'champion_rival' ||
    id.startsWith('rival_') ||
    /^rival$/i.test(title) ||
    /\brival\b/i.test(name);

  name = name.replace(/\{RIVAL\}/gi, safeRival);
  if (isRival) {
    name = name.replace(/\bVance\b/g, safeRival);
  }
  name = dedupeLeadingPrefix(name);

  if (!name) return title;
  if (!title) return name;

  const lowerName = name.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const titleTail = lowerTitle.split(/\s+/).pop();
  const nameHead = lowerName.split(/\s+/)[0];

  const hasKnownPrefix = KNOWN_SPEAKER_PREFIXES.some((p) => lowerName.startsWith(p.toLowerCase()));
  const titleAlreadyCovered =
    lowerName.startsWith(lowerTitle) ||
    hasKnownPrefix ||
    (Boolean(titleTail) && nameHead === titleTail);

  if (titleAlreadyCovered) {
    return name;
  }
  return dedupeLeadingPrefix(`${title} ${name}`);
}

export function formatDialogueLines(lines, { playerName = 'JOE', rivalName = 'EVIL JOE' } = {}) {
  const safePlayer = typeof playerName === 'string' && playerName.trim() ? playerName.trim() : 'JOE';
  const safeRival = typeof rivalName === 'string' && rivalName.trim() ? rivalName.trim() : 'EVIL JOE';
  const replaceTokens = (line) =>
    String(line ?? '')
      .replace(/\{PLAYER\}/gi, safePlayer)
      .replace(/\{RIVAL\}/gi, safeRival)
      .replace(/\bVance\b/g, safeRival);

  if (Array.isArray(lines)) {
    return lines.map(replaceTokens);
  }
  if (typeof lines === 'string') {
    return [replaceTokens(lines)];
  }
  return [];
}

/**
 * Prof. Joe Oak's tiered Joedex evaluation (mirrors engine/events/pokedex_rating.asm).
 */
export function getJoedexRating(seenCount = 0, caughtCount = 0) {
  const seen = Math.max(0, Math.floor(Number(seenCount) || 0));
  const caught = Math.max(0, Math.floor(Number(caughtCount) || 0));
  const total = SPECIES_LIST.length;

  if (caught >= total) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Your Joedex is entirely complete! Congratulations—accept this official Diploma!`;
  }
  if (caught >= total - 1) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Your Joedex is almost complete! Only ONE Copollamon remains—check Cerulean Cave or finish your final evolution!`;
  }
  if (caught >= 140) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — I have nothing left to say! Seek out the Legendary Birds and Cerulean Cave!`;
  }
  if (caught >= 130) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Outstanding! You've become a real pro at cataloging Copolla's Copollamons!`;
  }
  if (caught >= 120) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Excellent! Trade with Trader Joe or use a Joe Link Cable to unlock rare evolutions!`;
  }
  if (caught >= 110) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You even found the evolved forms! Good for you!`;
  }
  if (caught >= 100) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — I'm impressed! Over 100 species—it must have been tough to do!`;
  }
  if (caught >= 90) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Wonderful! Are you a collector? Try Evolution Stones across Copolla!`;
  }
  if (caught >= 80) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Very good! Explore Seafoam Islands and Cinnabar's waters for marine Copollamons!`;
  }
  if (caught >= 70) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Ho! This is getting even better! Check Silence Bridge and Fuchsia's Safari Zone!`;
  }
  if (caught >= 60) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You finally got at least 60 species! Saffron's Silph Co. adventure awaits!`;
  }
  if (caught >= 50) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You've already got 50 species! Explore Celadon City and Lavender's Copollamon Tower!`;
  }
  if (caught >= 40) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Looking good! Head east from Cerulean through Rock Tunnel!`;
  }
  if (caught >= 30) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Good, you're trying hard! Check Cerulean's routes and Vermilion Harbor!`;
  }
  if (caught >= 20) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You need more Copollamons! Try to catch other species across Mt. Moon and Route 24!`;
  }
  if (caught >= 10) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You're on the right track! Keep exploring Route 3, Mt. Moon, and Copolla's tall grass!`;
  }
  if (caught >= 1) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You still have lots to do. Look for Copollamons in Route 1 and Viridian Forest's grassy areas!`;
  }
  return seen > 0
    ? `Seen ${seen}/${total} · Caught 0/${total} — You've spotted wild Copollamons, now catch one! Weaken them in battle and throw a Joeball!`
    : `Seen 0/${total} · Caught 0/${total} — Your Joedex is still empty! Step into Route 1's tall grass north of Pallet Town to encounter wild Copollamons!`;
}
