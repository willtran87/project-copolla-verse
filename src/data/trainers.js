import { SPECIES_LIST } from './creatures.js';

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
  sprout_badge: {
    id: 'sprout_badge',
    name: 'Sprout Badge',
    gym: 'Verdant Gym',
    leader: 'Gym Leader Sprout Joe',
    color: '#22c55e',
    desc: 'Awarded for defeating Gym Leader Sprout Joe in Route 1’s Verdant Meadow.',
  },
  thunder_badge: {
    id: 'thunder_badge',
    name: 'Thunder Badge',
    gym: 'Ember Volt Gym',
    leader: 'Gym Leader Lt. Joe',
    color: '#eab308',
    desc: 'Awarded for defeating Gym Leader Lt. Joe in Route 2’s Ember Badlands.',
  },
  crown_badge: {
    id: 'crown_badge',
    name: 'Crown Badge',
    gym: 'Apex Summit',
    leader: 'Champion Grand Joe',
    color: '#f59e0b',
    desc: 'Awarded for conquering Champion Grand Joe at the Apex Summit.',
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
    modelUrl: '/models/npcs/gym_leader_flora.glb',
    dialogue: [
      'Mama Joe: Right! All kids leave home someday. It said so on TV, {PLAYER}!',
      'Prof. Joe next door is looking for you. Rest up right here anytime your Joe-creatures get tired!',
    ],
  },
  prof_copolla: {
    id: 'prof_copolla',
    name: 'Prof. Joe',
    title: 'Joe-Creature Prof.',
    role: 'professor',
    interiorId: 'prof_lab',
    pos: { x: 0, z: -16 },
    x: 0,
    z: -16,
    yaw: 0,
    modelUrl: '/models/npcs/prof_copolla.glb',
    dialogue: [
      'Welcome to Copolla Region, {PLAYER}! Every wild creature here carries Joe’s serene, unmistakable smile.',
      'Explore Route 1 to the west for Grass & Water types, Route 2 to the east for Fire & Rock, and Route 3 north toward Frost & Mystic Pass.',
      'Defeat Gym Leaders Sprout Joe and Lt. Joe to earn 2 Badges, then challenge Champion Grand Joe and the Legendary Mewtwojoe at Apex Summit!',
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
      'Welcome to Joe-Mart! Stock up on Great Joeballs, Ultra Joeballs, Potions, and Revives before heading down the routes.',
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
    modelUrl: '/models/trainer.glb',
    dialogue: [
      'Welcome to the Copolla Joe-Center, {PLAYER}! We’ll restore your party to full HP, cure all status effects, and open PC Box storage.',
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
      'Hey {PLAYER}! I’m searching for a Pikajoe. Want to trade your Pikajoe for my Lv.8 Alakajoe nicknamed "SPOONJOE"? Traded Joe-creatures earn 1.5× XP!',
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
    modelUrl: '/models/npcs/gym_leader_flora.glb',
    dialogue: [
      'Welcome to Joe-Daycare, {PLAYER}! Leave a Joe-creature with me and it’ll gain +1 XP for every step you take across Copolla Region!',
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
    modelUrl: '/models/npcs/rival.glb',
    dialogue: [
      'Step right up to Joe-Corner, {PLAYER}! Spin the 3-reel Slots to win Coins and exchange them for rare TMs and Joe-creatures!',
    ],
  },
};

export const NPC_LIST = Object.values(NPCS);

export const TRAINERS = {
  rival_lab: {
    id: 'rival_lab',
    name: '{RIVAL}',
    title: 'Rival',
    zone: "Prof. Joe's Lab",
    interiorId: 'prof_lab',
    isLabBattle: true,
    usesRivalStarter: true,
    sightRange: 0,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 175,
    party: [{ speciesId: 'aquajoe', level: 5 }],
    dialogueBefore: [
      "{RIVAL}: Wait {PLAYER}! Let's check out our Joe-creatures right here in Grandpa's Lab!",
      'Come on, I’ll take you on right now!',
    ],
    dialogueAfter: [
      'WHOA! Your Joe-creature is tough! All right, I’m training across Copolla Region—catch you at the North Gate!',
    ],
  },
  rival_1: {
    id: 'rival_1',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'North Gate',
    pos: { x: 0, z: -28 },
    x: 0,
    z: -28,
    yaw: 0,
    sightRange: 6,
    usesRivalStarter: true,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 350,
    party: [
      { speciesId: 'voltajoe', level: 6 },
      { speciesId: 'aerojoe', level: 6 },
    ],
    dialogueBefore: [
      'Hold it, {PLAYER}! Heading out of Copolla Village already?',
      'I’m {RIVAL}, and I’m not letting you reach the Gyms first! Let’s test how well your new Joe-creature handles a real trainer battle!',
    ],
    dialogueAfter: [
      'Tch, not bad, {PLAYER}! Go challenge Sprout Joe in Route 1 West and Lt. Joe in Route 2 East before you try the Summit.',
    ],
  },
  scout_1: {
    id: 'scout_1',
    name: 'Scout Joey',
    title: 'Route 1 Scout',
    zone: 'Route 1: Verdant Meadow',
    pos: { x: -24, z: -18 },
    x: -24,
    z: -18,
    yaw: Math.PI / 2,
    sightRange: 5,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 220,
    party: [
      { speciesId: 'bulbajoe', level: 6 },
      { speciesId: 'aerojoe', level: 6 },
    ],
    dialogueBefore: [
      'Our eyes met! That means a Route 1 Meadow battle!',
    ],
    dialogueAfter: [
      'Whoa, your team is tough! Keep heading west across the pond to find Gym Leader Sprout Joe.',
    ],
  },
  scout_2: {
    id: 'scout_2',
    name: 'Scout Joe-Bob',
    title: 'Route 1 Scout',
    zone: 'Route 1: Verdant Meadow',
    pos: { x: -44, z: -8 },
    x: -44,
    z: -8,
    yaw: 0.4,
    sightRange: 5,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 280,
    party: [
      { speciesId: 'aquajoe', level: 7 },
      { speciesId: 'bulbajoe', level: 7 },
    ],
    dialogueBefore: [
      'I caught these Pond Joe-creatures right by the bridge. Let’s see what yours can do!',
    ],
    dialogueAfter: [
      'Your strategy flowed like pond water. Sprout Joe’s Verdant Gym Gate is just northwest of here!',
    ],
  },
  gym_flora_jr: {
    id: 'gym_flora_jr',
    name: 'Jr. Trainer Lil Joe',
    title: 'Jr. Trainer',
    zone: 'Verdant Meadow Gym',
    interiorId: 'verdant_gym',
    sightRange: 0,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 320,
    party: [
      { speciesId: 'bulbajoe', level: 7 },
      { speciesId: 'aerojoe', level: 8 },
    ],
    dialogueBefore: [
      'Stop right there! Only trainers who respect Grass & Flying Joe-creatures may face Leader Sprout Joe!',
    ],
    dialogueAfter: [
      'Whoa, you sliced right through our defense! Leader Sprout Joe awaits up on the podium.',
    ],
  },
  gym_flora: {
    id: 'gym_flora',
    name: 'Gym Leader Sprout Joe',
    title: 'Verdant Gym Leader',
    zone: 'Route 1: Verdant Gym',
    interiorId: 'verdant_gym',
    pos: { x: -58, z: -22 },
    x: -58,
    z: -22,
    yaw: Math.PI / 2,
    sightRange: 0,
    isGymLeader: true,
    badgeId: 'sprout_badge',
    tmReward: 'tm01_lotus_whip',
    modelUrl: '/models/npcs/gym_leader_flora.glb',
    rewardMoney: 800,
    party: [
      { speciesId: 'bulbajoe', level: 8 },
      { speciesId: 'aerojoe', level: 9 },
      { speciesId: 'florajoe', level: 10 },
    ],
    dialogueBefore: [
      'Welcome to the Verdant Meadow Gym! I am Sprout Joe, guardian of the Sprout Badge.',
      'Wait until you see my evolved Venusjoe bloom. Show me how your bond has grown!',
    ],
    dialogueAfter: [
      'Magnificent! Your team shines as brightly as sunlit lotus petals. Treasure that Sprout Badge!',
    ],
  },
  scout_3: {
    id: 'scout_3',
    name: 'Hiker Joe',
    title: 'Route 2 Hiker',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 28, z: -16 },
    x: 28,
    z: -16,
    yaw: -Math.PI / 2,
    sightRange: 5,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 320,
    party: [
      { speciesId: 'pyrojoe', level: 8 },
      { speciesId: 'bouldajoe', level: 8 },
    ],
    dialogueBefore: [
      'Welcome to the Ember Badlands! Can you stand the heat?',
    ],
    dialogueAfter: [
      'Whew, you cooled me right down! Stock up on Potions if you’re heading to Lt. Joe’s Gym.',
    ],
  },
  scout_4: {
    id: 'scout_4',
    name: 'Biker Joe',
    title: 'Route 2 Biker',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 48, z: -6 },
    x: 48,
    z: -6,
    yaw: -0.4,
    sightRange: 5,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 380,
    party: [
      { speciesId: 'magmajoe', level: 9 },
      { speciesId: 'voltajoe', level: 10 },
    ],
    dialogueBefore: [
      'Magmarjoe and Pikajoe are an explosive combo! Ready to clash?',
    ],
    dialogueAfter: [
      'Solid win! Gym Leader Lt. Joe is waiting just northeast at the Ember Volt Gym.',
    ],
  },
  gym_sparks_jr: {
    id: 'gym_sparks_jr',
    name: 'Jr. Trainer Spark Joe',
    title: 'Jr. Trainer',
    zone: 'Ember Volt Gym',
    interiorId: 'ember_gym',
    sightRange: 0,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 480,
    party: [
      { speciesId: 'pyrojoe', level: 9 },
      { speciesId: 'voltajoe', level: 10 },
    ],
    dialogueBefore: [
      'You think you can handle Gym Leader Lt. Joe? First, test your speed against my Fire and Electric team!',
    ],
    dialogueAfter: [
      'Short-circuited! Go ahead and challenge Gym Leader Lt. Joe on the podium!',
    ],
  },
  gym_sparks: {
    id: 'gym_sparks',
    name: 'Gym Leader Lt. Joe',
    title: 'Ember Volt Gym Leader',
    zone: 'Route 2: Ember Volt Gym',
    interiorId: 'ember_gym',
    pos: { x: 60, z: -20 },
    x: 60,
    z: -20,
    yaw: -Math.PI / 2,
    sightRange: 0,
    isGymLeader: true,
    badgeId: 'thunder_badge',
    tmReward: 'tm02_volt_surge',
    modelUrl: '/models/npcs/gym_leader_volt.glb',
    rewardMoney: 1400,
    party: [
      { speciesId: 'voltajoe', level: 10 },
      { speciesId: 'magmajoe', level: 11 },
      { speciesId: 'thundajoe', level: 12 },
    ],
    dialogueBefore: [
      'Haha! Made it across the Badlands, did you? I’m Lt. Joe, and my Raijoe charges every match to the max!',
      'Show me if you’ve got the speed to earn my Thunder Badge!',
    ],
    dialogueAfter: [
      'Electrifying! Take the Thunder Badge—with two Badges, Route 3’s Frost & Mystic Pass awaits!',
    ],
  },
  ace_1: {
    id: 'ace_1',
    name: 'Ace Trainer Joette',
    title: 'Ace Trainer',
    zone: 'Route 3: Frost & Mystic Pass',
    pos: { x: -12, z: -52 },
    x: -12,
    z: -52,
    yaw: 0.7,
    sightRange: 5,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 650,
    party: [
      { speciesId: 'frostajoe', level: 12 },
      { speciesId: 'psyjoe', level: 13 },
    ],
    dialogueBefore: [
      'Few trainers climb this high into Frost & Mystic Pass. Let’s see if you’re ready for the Summit!',
    ],
    dialogueAfter: [
      'Impressive composure! My Laprajoe and Alakajoe gave it their all—keep an eye out for wild Dragonjoe near the crystal pillars.',
    ],
  },
  ace_2: {
    id: 'ace_2',
    name: 'Ace Trainer Joseph',
    title: 'Ace Trainer',
    zone: 'Route 3: Frost & Mystic Pass',
    pos: { x: 14, z: -56 },
    x: 14,
    z: -56,
    yaw: -0.7,
    sightRange: 5,
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 720,
    party: [
      { speciesId: 'spectrajoe', level: 13 },
      { speciesId: 'titanojoe', level: 14 },
    ],
    dialogueBefore: [
      'My Gengarjoe and Golemjoe have guarded this pass all season. Step up!',
    ],
    dialogueAfter: [
      'You broke right through our defense! Champion Grand Joe awaits at Apex Summit.',
    ],
  },
  rival_2: {
    id: 'rival_2',
    name: '{RIVAL}',
    title: 'Rival',
    zone: 'Route 3: Frost & Mystic Pass',
    pos: { x: 0, z: -64 },
    x: 0,
    z: -64,
    yaw: 0,
    sightRange: 6,
    usesRivalEvolvedStarter: true,
    modelUrl: '/models/npcs/rival.glb',
    rewardMoney: 950,
    party: [
      { speciesId: 'thundajoe', level: 13 },
      { speciesId: 'galejoe', level: 13 },
    ],
    dialogueBefore: [
      'Hold up, {PLAYER}! Look how far we’ve both come since Copolla Village!',
      'Before you climb up to challenge Champion Grand Joe, {RIVAL} demands one more full-strength rival clash!',
    ],
    dialogueAfter: [
      'Whoa... you and your team really are Champion material, {PLAYER}! Go claim the Crown Badge at Apex Summit!',
    ],
  },
  champion_draco: {
    id: 'champion_draco',
    name: 'Champion Grand Joe',
    title: 'Copolla Champion',
    zone: 'Champion Apex Summit',
    pos: { x: 0, z: -78 },
    x: 0,
    z: -78,
    yaw: 0,
    sightRange: 0,
    isGymLeader: true,
    isChampion: true,
    badgeId: 'crown_badge',
    tmReward: 'tm03_draco_pulse',
    requiresBadges: 2,
    modelUrl: '/models/npcs/gym_leader_draco.glb',
    rewardMoney: 3000,
    party: [
      { speciesId: 'galejoe', level: 14 },
      { speciesId: 'titanojoe', level: 15 },
      { speciesId: 'dracojoe', level: 16 },
    ],
    dialogueLocked: [
      'Halt, challenger! Only trainers bearing both the Sprout Badge and Thunder Badge may challenge the Apex Summit.',
      'Seek Gym Leader Sprout Joe in Route 1 (West) and Gym Leader Lt. Joe in Route 2 (East), then return to face me!',
    ],
    dialogueBefore: [
      'So you bear both Gym Badges, {PLAYER}! Welcome to Champion Apex Summit.',
      'My Dragonjoe and team await! Beyond me rests the altar of the Legendary Mewtwojoe. Prove your mastery in one final clash!',
    ],
    dialogueAfter: [
      'Extraordinary, {PLAYER}! You have earned the Crown Badge and the title of Copolla-verse Champion! The Summit Altar is open to you.',
    ],
  },
};

export const TRAINER_LIST = Object.values(TRAINERS);

export const ITEM_ORBS = [
  {
    id: 'orb_r1_potion',
    zone: 'Route 1: Verdant Meadow',
    pos: { x: -26, z: -6 },
    x: -26,
    z: -6,
    itemId: 'potion',
    qty: 2,
  },
  {
    id: 'orb_r1_greatball',
    zone: 'Route 1: Verdant Meadow',
    pos: { x: -38, z: -22 },
    x: -38,
    z: -22,
    itemId: 'great_joeball',
    qty: 3,
  },
  {
    id: 'orb_r1_fullheal',
    zone: 'Route 1: Verdant Meadow',
    pos: { x: -50, z: -14 },
    x: -50,
    z: -14,
    itemId: 'full_heal',
    qty: 2,
  },
  {
    id: 'orb_r1_rarecandy',
    zone: 'Route 1: Sprout Grove',
    pos: { x: -62, z: -6 },
    x: -62,
    z: -6,
    itemId: 'rare_candy',
    qty: 1,
  },
  {
    id: 'orb_r2_superpotion',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 30, z: -4 },
    x: 30,
    z: -4,
    itemId: 'super_potion',
    qty: 2,
  },
  {
    id: 'orb_r2_repel',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 36, z: 12 },
    x: 36,
    z: 12,
    itemId: 'repel',
    qty: 2,
  },
  {
    id: 'orb_r2_greatball',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 42, z: -20 },
    x: 42,
    z: -20,
    itemId: 'great_joeball',
    qty: 3,
  },
  {
    id: 'orb_r2_ether',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 56, z: 10 },
    x: 56,
    z: 10,
    itemId: 'ether',
    qty: 1,
  },
  {
    id: 'orb_r2_revive',
    zone: 'Route 2: Ember Badlands',
    pos: { x: 54, z: -12 },
    x: 54,
    z: -12,
    itemId: 'revive',
    qty: 1,
  },
  {
    id: 'orb_r3_ultraball',
    zone: 'Route 3: Frost & Mystic Pass',
    pos: { x: -10, z: -44 },
    x: -10,
    z: -44,
    itemId: 'ultra_joeball',
    qty: 3,
  },
  {
    id: 'orb_r3_masterball',
    zone: 'Route 3: Frost & Mystic Pass',
    pos: { x: 10, z: -66 },
    x: 10,
    z: -66,
    itemId: 'master_joeball',
    qty: 1,
  },
];

export const HIDDEN_ITEMS = [
  {
    id: 'hidden_village_nugget',
    zone: 'Copolla Village',
    x: -15,
    z: 5,
    itemId: 'joe_nugget',
    qty: 1,
    hint: 'Glinting beneath a mossy cobblestone southwest of Joe-Center.',
  },
  {
    id: 'hidden_r1_escape_rope',
    zone: 'Route 1: Verdant Meadow',
    x: -24,
    z: 16,
    itemId: 'escape_rope',
    qty: 1,
    hint: 'Tucked beside a wildflower patch south of Sunlit Glade.',
  },
  {
    id: 'hidden_r1_ether',
    zone: 'Route 1: Sprout Grove',
    x: -54,
    z: 8,
    itemId: 'ether',
    qty: 1,
    hint: 'Half-buried near gnarled tree roots west of Pondside Reeds.',
  },
  {
    id: 'hidden_r2_hyper_potion',
    zone: 'Route 2: Ember Badlands',
    x: 34,
    z: -12,
    itemId: 'hyper_potion',
    qty: 1,
    hint: 'Stashed behind a warm basalt outcrop in Ember Badlands.',
  },
  {
    id: 'hidden_r2_rare_candy',
    zone: 'Route 2: Volcanic Basin',
    x: 58,
    z: 14,
    itemId: 'rare_candy',
    qty: 1,
    hint: 'Sparkling inside a volcanic crevice southeast of Volt Ridge.',
  },
  {
    id: 'hidden_r3_ultra_joeball',
    zone: 'Route 3: Frost & Mystic Pass',
    x: -16,
    z: -62,
    itemId: 'ultra_joeball',
    qty: 2,
    hint: 'Buried in powder snow along the western ridge of Frost & Mystic Pass.',
  },
];

export const ROUTE_SIGNS = [
  {
    id: 'sign_village_tips',
    title: 'Copolla Village · Trainer Tips!',
    x: -4.2,
    z: -14.5,
    rotY: 0.2,
    lines: [
      'TRAINER TIPS! Check a Joe-creature’s Summary to see its Nature (+10% / -10% stats) and whether moves are Physical or Special!',
      'West: Route 1 & Verdant Gym | East: Route 2 & Ember Gym | North: Route 3 & Apex Summit.',
    ],
  },
  {
    id: 'sign_route1_west',
    title: 'Route 1 · Verdant Meadow',
    x: -17.5,
    z: -2.6,
    rotY: Math.PI * 0.25,
    lines: [
      'ROUTE 1 WEST: Verdant Meadow — Home to Bulbajoe, Squirtjoe, Pikajoe, and Pidgejoe.',
      'TRAINER TIPS! Inflicting Sleep or Paralysis makes wild Joe-creatures much easier to catch!',
    ],
  },
  {
    id: 'sign_route1_gym',
    title: 'Verdant Gym Ahead',
    x: -42.5,
    z: -3.2,
    rotY: Math.PI * 0.2,
    lines: [
      'VERDANT GYM (Northwest): Gym Leader Sprout Joe specializes in Grass-type Joe-creatures!',
      'TRAINER TIPS! Press M to open your Town Map and Fly back to visited landmarks anytime.',
    ],
  },
  {
    id: 'sign_route2_east',
    title: 'Route 2 · Ember Badlands',
    x: 17.5,
    z: -2.6,
    rotY: -Math.PI * 0.25,
    lines: [
      'ROUTE 2 EAST: Ember Badlands — Watch out for wild Charjoe, Magmarjoe, and Geojoe!',
      'Gym Leader Lt. Joe awaits at the Ember Volt Gym to award the Thunder Badge.',
    ],
  },
  {
    id: 'sign_north_gate',
    title: 'North Gate · Route 3 Ahead',
    x: 3.2,
    z: -23.5,
    rotY: 0,
    lines: [
      'NORTH GATE: Leads to Route 3 (Frost & Mystic Pass) and Champion Apex Summit.',
      'TRAINER TIPS! Use Repel from Joe-Mart to skip encounters with lower-level wild creatures!',
    ],
  },
  {
    id: 'sign_route3_pass',
    title: 'Route 3 · Frost & Mystic Pass',
    x: -3.5,
    z: -42.0,
    rotY: 0.15,
    lines: [
      'ROUTE 3 NORTH: Laprajoe, Gengarjoe, Alakajoe, and Dragonjoe roam the high pass (Lv. 10–15).',
      'APEX SUMMIT NOTICE: Both the Sprout Badge and Thunder Badge are required to challenge Champion Grand Joe!',
    ],
  },
];

const KNOWN_SPEAKER_PREFIXES = [
  'Rival',
  'Scout',
  'Hiker',
  'Biker',
  'Jr. Trainer',
  'Gym Leader',
  'Ace Trainer',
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
];

function dedupeLeadingPrefix(text) {
  return text
    .replace(/^(Route \d+ (?:Scout|Hiker|Biker))\s+(?:Scout|Hiker|Biker)\b/i, '$1')
    .replace(
      /^(Rival|Scout|Hiker|Biker|Jr\. Trainer|Gym Leader|Ace Trainer|Champion|Mama|Daycare|Dealer|Clerk|Trader|Nurse|Prof\.|Professor)\s+\1\b/i,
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
  const isRival =
    trainer.id === 'rival_lab' ||
    trainer.id === 'rival_1' ||
    trainer.id === 'rival_2' ||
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
 * Prof. Joe's tiered Joedex evaluation (mirrors engine/events/pokedex_rating.asm).
 */
export function getJoedexRating(seenCount = 0, caughtCount = 0) {
  const seen = Math.max(0, Math.floor(Number(seenCount) || 0));
  const caught = Math.max(0, Math.floor(Number(caughtCount) || 0));
  const total = SPECIES_LIST.length;

  if (caught >= total) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — UNBELIEVABLE! Your Joedex is completely filled! Every Joe-creature in Copolla-verse is registered—accept this official Diploma!`;
  }
  if (caught >= total - 1) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — So close! Just ONE Joe-creature remains! Seek Legendary Mewtwojoe atop Apex Summit, Mewjoe in Mystic Hollow, or finish your last evolution!`;
  }
  if (caught >= Math.ceil(total * 0.85)) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Remarkable! Only a handful of rare species remain. Check your evolutions, Mystic Pass, and Trader Joe!`;
  }
  if (caught >= Math.ceil(total * 0.67)) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Impressive! Over two-thirds of the Joedex is cataloged. Climb Route 3 for Laprajoe, Gengarjoe, Dragonjoe, and the Legendary Birds!`;
  }
  if (caught >= Math.ceil(total * 0.5)) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Halfway to a complete Joedex! Raise your partners to Lv.7–12 so they evolve into stronger forms!`;
  }
  if (caught >= Math.ceil(total * 0.33)) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Looking good! You've passed a third of the Joedex. Visit Route 2's Ember Badlands for Fire and Rock species!`;
  }
  if (caught >= Math.ceil(total * 0.15)) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Great momentum! Keep exploring every route biome and evolving your party to fill the 151-species Joedex!`;
  }
  if (caught >= 5) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — You're on the right track! Try inflicting Sleep or Paralysis to boost your capture odds.`;
  }
  if (caught >= 1) {
    return `Seen ${seen}/${total} · Caught ${caught}/${total} — Still a long way to go! Keep exploring Route 1's tall grass and throwing Joeballs.`;
  }
  return seen > 0
    ? `Seen ${seen}/${total} · Caught 0/${total} — You've spotted wild Joe-creatures, now catch one! Weaken them in battle and throw a Joeball!`
    : `Seen 0/${total} · Caught 0/${total} — Your Joedex is still empty! Step into Route 1's tall grass west of the village to encounter wild Joe-creatures!`;
}
