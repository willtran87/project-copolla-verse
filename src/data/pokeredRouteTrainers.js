import { POKERED_MAP_RECTS, tileToWorld } from './pokeredWorldGrid.js';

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

export const POKERED_ROUTE_TRAINERS = {
  // ---------- Route 3 (Pewter City -> Mt. Moon) ----------
  bug_catcher_r3_rick: {
    id: 'bug_catcher_r3_rick',
    name: 'Bug Catcher Rick Joe',
    title: 'Bug Catcher',
    zone: 'Route 3',
    ...mapEntityPos('Route3', 10, 6),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 90,
    party: [
      { speciesId: 'weedlejoe', level: 9 },
      { speciesId: 'caterpiejoe', level: 9 },
      { speciesId: 'kakunajoe', level: 9 },
    ],
    dialogueBefore: [
      'Hey! We just met on Route 3—and my Bug Copollamons are itching for a battle!',
    ],
    dialogueAfter: [
      'Whoa, you squashed my bug squad! Keep your Antidotes ready on Route 3!',
    ],
  },
  youngster_r3_ben: {
    id: 'youngster_r3_ben',
    name: 'Youngster Ben Joe',
    title: 'Youngster',
    zone: 'Route 3',
    ...mapEntityPos('Route3', 22, 9),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 165,
    party: [
      { speciesId: 'rattatajoe', level: 11 },
      { speciesId: 'ekansjoe', level: 11 },
    ],
    dialogueBefore: [
      'Hi! I like shorts! They’re comfy and easy to wear—and my Rattatajoe’s top percentage!',
    ],
    dialogueAfter: [
      'Gah! Even my best shorts couldn’t save me from that loss!',
    ],
  },
  lass_r3_sally: {
    id: 'lass_r3_sally',
    name: 'Lass Sally Joe',
    title: 'Lass',
    zone: 'Route 3',
    ...mapEntityPos('Route3', 33, 10),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 180,
    party: [
      { speciesId: 'nidoranfjoe', level: 10 },
      { speciesId: 'jigglypuffjoe', level: 12 },
    ],
    dialogueBefore: [
      'Are you heading up toward Mt. Moon? Let’s see if your team can handle my cute squad first!',
    ],
    dialogueAfter: [
      'Oof! Mt. Moon’s Joe-Center is just past the northern bend—heal up before going inside!',
    ],
  },

  // ---------- Route 4 (Mt. Moon East Plateau -> Cerulean City) ----------
  lass_r4_crissy: {
    id: 'lass_r4_crissy',
    name: 'Lass Crissy Joe',
    title: 'Lass',
    zone: 'Route 4',
    ...mapEntityPos('Route4', 63, 3),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 420,
    party: [
      { speciesId: 'parasjoe', level: 28 },
      { speciesId: 'parasectjoe', level: 28 },
    ],
    dialogueBefore: [
      'I came looking for rare mushrooms on Route 4’s east plateau! Care for a battle before Cerulean City?',
    ],
    dialogueAfter: [
      'My Parajoe and Parasectjoe got wilted! Cerulean City lies right down the road to the east.',
    ],
  },

  // ---------- Route 6 (Saffron South Gate -> Vermilion City) ----------
  bug_catcher_r6_elijah: {
    id: 'bug_catcher_r6_elijah',
    name: 'Bug Catcher Elijah Joe',
    title: 'Bug Catcher',
    zone: 'Route 6',
    ...mapEntityPos('Route6', 0, 15),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 200,
    party: [
      { speciesId: 'butterfreejoe', level: 20 },
    ],
    dialogueBefore: [
      'Just came out of the Underground Path? My evolved Butterfreejoe will blow you away!',
    ],
    dialogueAfter: [
      'Fluttered down in defeat! Watch out for Jr. Trainers further south on Route 6!',
    ],
  },
  jr_trainer_r6_nancy: {
    id: 'jr_trainer_r6_nancy',
    name: 'Jr. Trainer Nancy Joe',
    title: 'Jr. Trainer',
    zone: 'Route 6',
    ...mapEntityPos('Route6', 11, 21),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 340,
    party: [
      { speciesId: 'rattatajoe', level: 16 },
      { speciesId: 'voltajoe', level: 17 },
    ],
    dialogueBefore: [
      'Who’s there?! Route 6 is my favorite training spot—show me what you’ve got!',
    ],
    dialogueAfter: [
      'Oh my! You’ve definitely got enough spark to take on Vermilion Gym!',
    ],
  },
  jr_trainer_r6_jeff: {
    id: 'jr_trainer_r6_jeff',
    name: 'Jr. Trainer Jeff Joe',
    title: 'Jr. Trainer',
    zone: 'Route 6',
    ...mapEntityPos('Route6', 11, 31),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'spearowjoe', level: 17 },
      { speciesId: 'raticatejoe', level: 18 },
    ],
    dialogueBefore: [
      'Wait up! No trainer reaches Vermilion Harbor without testing their mettle against me!',
    ],
    dialogueAfter: [
      'Whew, solid battle! Vermilion City and the S.S. Anne dock lie straight south!',
    ],
  },

  // ---------- Route 8 (Saffron East Gate -> Lavender Town) ----------
  lass_r8_andrea: {
    id: 'lass_r8_andrea',
    name: 'Lass Andrea Joe',
    title: 'Lass',
    zone: 'Route 8',
    ...mapEntityPos('Route8', 26, 3),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'meowthjoe', level: 22 },
      { speciesId: 'clefairyjoe', level: 24 },
    ],
    dialogueBefore: [
      'Heading east from Saffron toward Lavender Town? Let’s have a quick match on Route 8!',
    ],
    dialogueAfter: [
      'Meowthjoe and Clefairyjoe gave it their all! Lavender’s spooky Copollamon Tower isn’t far now.',
    ],
  },
  super_nerd_r8_aidan: {
    id: 'super_nerd_r8_aidan',
    name: 'Super Nerd Aidan Joe',
    title: 'Super Nerd',
    zone: 'Route 8',
    ...mapEntityPos('Route8', 26, 4),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 625,
    party: [
      { speciesId: 'voltorbjoe', level: 23 },
      { speciesId: 'koffingjoe', level: 23 },
      { speciesId: 'magnemitejoe', level: 25 },
    ],
    dialogueBefore: [
      'Heh heh! My Poison and Electric chemistry set is unbeatable on Route 8!',
    ],
    dialogueAfter: [
      'Critical reaction failure! My formulas didn’t account for a trainer like you!',
    ],
  },
  gambler_r8_stan: {
    id: 'gambler_r8_stan',
    name: 'Gambler Stan Joe',
    title: 'Gambler',
    zone: 'Route 8',
    ...mapEntityPos('Route8', 46, 13),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1680,
    party: [
      { speciesId: 'poliwagjoe', level: 24 },
      { speciesId: 'growlithejoe', level: 24 },
    ],
    dialogueBefore: [
      'All in on Route 8! Double or nothing—let’s see if your luck beats mine!',
    ],
    dialogueAfter: [
      'Busted! Well played—take your winnings and keep rolling east!',
    ],
  },
  biker_r8_jaren: {
    id: 'biker_r8_jaren',
    name: 'Biker Jaren Joe',
    title: 'Biker',
    zone: 'Route 8',
    ...mapEntityPos('Route8', 51, 12),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 520,
    party: [
      { speciesId: 'grimerjoe', level: 25 },
      { speciesId: 'koffingjoe', level: 26 },
    ],
    dialogueBefore: [
      'Revving our engines right outside Lavender Town! Nobody rides past without a rumble!',
    ],
    dialogueAfter: [
      'Flat tire! All right, kid—the road to Lavender Town is yours.',
    ],
  },

  // ---------- Route 9 (Cerulean East -> Rock Tunnel Approach) ----------
  jr_trainer_r9_alicia: {
    id: 'jr_trainer_r9_alicia',
    name: 'Jr. Trainer Alicia Joe',
    title: 'Jr. Trainer',
    zone: 'Route 9',
    ...mapEntityPos('Route9', 13, 10),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 420,
    party: [
      { speciesId: 'oddishjoe', level: 19 },
      { speciesId: 'bellsproutjoe', level: 19 },
      { speciesId: 'gloomjoe', level: 21 },
    ],
    dialogueBefore: [
      'You cut through the thorny bush onto Route 9! Let’s see if you’re ready for Rock Tunnel!',
    ],
    dialogueAfter: [
      'Nicely done! Teach Flash to a Copollamon before entering dark Rock Tunnel!',
    ],
  },
  bug_catcher_r9_brent: {
    id: 'bug_catcher_r9_brent',
    name: 'Bug Catcher Brent Joe',
    title: 'Bug Catcher',
    zone: 'Route 9',
    ...mapEntityPos('Route9', 40, 8),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/bug_catcher.glb',
    rewardMoney: 240,
    party: [
      { speciesId: 'beedrilljoe', level: 20 },
      { speciesId: 'venonatjoe', level: 20 },
    ],
    dialogueBefore: [
      'I caught these fierce Bug Copollamons on Route 9! Ready to feel the sting?',
    ],
    dialogueAfter: [
      'Ack, snapped my net! Keep heading east along the ledges to Route 10!',
    ],
  },
  hiker_r9_alan: {
    id: 'hiker_r9_alan',
    name: 'Hiker Alan Joe',
    title: 'Hiker',
    zone: 'Route 9',
    ...mapEntityPos('Route9', 43, 3),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/hiker_joe.glb',
    rewardMoney: 805,
    party: [
      { speciesId: 'bouldajoe', level: 22 },
      { speciesId: 'machopjoe', level: 23 },
    ],
    dialogueBefore: [
      'Bwahaha! Climbing the rocky ridge at the east end of Route 9? Face my mountain team!',
    ],
    dialogueAfter: [
      'Solid as granite, you are! Rock Tunnel’s north Joe-Center is just south on Route 10!',
    ],
  },

  // ---------- Route 10 (Rock Tunnel & Power Plant Corridor) ----------
  jr_trainer_r10_heidi: {
    id: 'jr_trainer_r10_heidi',
    name: 'Jr. Trainer Heidi Joe',
    title: 'Jr. Trainer',
    zone: 'Route 10',
    ...mapEntityPos('Route10', 7, 25),
    yaw: -Math.PI / 2,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 440,
    party: [
      { speciesId: 'voltajoe', level: 21 },
      { speciesId: 'clefairyjoe', level: 22 },
    ],
    dialogueBefore: [
      'Braving Rock Tunnel on Route 10? Wait till you feel our sparkling teamwork!',
    ],
    dialogueAfter: [
      'Whoa, you’re tough! Remember to heal at the Route 10 Joe-Center whenever you need!',
    ],
  },
  pokemaniac_r10_mark: {
    id: 'pokemaniac_r10_mark',
    name: 'Pokémaniac Mark Joe',
    title: 'Pokémaniac',
    zone: 'Route 10',
    ...mapEntityPos('Route10', 10, 44),
    yaw: -Math.PI / 2,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 1150,
    party: [
      { speciesId: 'rhyhornjoe', level: 22 },
      { speciesId: 'lickitungjoe', level: 23 },
    ],
    dialogueBefore: [
      'Whoa! Did you come surfing down the river to the Power Plant? Check out my rare collection!',
    ],
    dialogueAfter: [
      'Whoa, my rare Copollamons fainted! Rumor says Zapdosjoe nests inside that Power Plant!',
    ],
  },
  hiker_r10_clark: {
    id: 'hiker_r10_clark',
    name: 'Hiker Clark Joe',
    title: 'Hiker',
    zone: 'Route 10',
    ...mapEntityPos('Route10', 3, 61),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/hiker_joe.glb',
    rewardMoney: 840,
    party: [
      { speciesId: 'bouldajoe', level: 23 },
      { speciesId: 'onixjoe', level: 24 },
    ],
    dialogueBefore: [
      'Made it out of Rock Tunnel’s south exit? Prove your grit before stepping into Lavender Town!',
    ],
    dialogueAfter: [
      'You rocked me! Lavender Town’s quiet streets lie just steps to the south!',
    ],
  },

  // ---------- Route 11 (Vermilion East -> Silence Bridge Gate) ----------
  youngster_r11_eddie: {
    id: 'youngster_r11_eddie',
    name: 'Youngster Eddie Joe',
    title: 'Youngster',
    zone: 'Route 11',
    ...mapEntityPos('Route11', 13, 5),
    yaw: -Math.PI / 2,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 285,
    party: [
      { speciesId: 'ekansjoe', level: 19 },
      { speciesId: 'sandshrewjoe', level: 19 },
    ],
    dialogueBefore: [
      'Just came out of Diglett’s Cave? Let’s warm up with a quick Route 11 battle!',
    ],
    dialogueAfter: [
      'Aw man! Diglett’s Cave connects all the way back near Pewter City!',
    ],
  },
  gambler_r11_hugo: {
    id: 'gambler_r11_hugo',
    name: 'Gambler Hugo Joe',
    title: 'Gambler',
    zone: 'Route 11',
    ...mapEntityPos('Route11', 26, 9),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1400,
    party: [
      { speciesId: 'poliwagjoe', level: 20 },
      { speciesId: 'horseajoe', level: 20 },
    ],
    dialogueBefore: [
      'Heads or tails? Either way, you’re battling me right here in the center of Route 11!',
    ],
    dialogueAfter: [
      'Snake eyes! You cleaned me out fair and square!',
    ],
  },
  engineer_r11_braxton: {
    id: 'engineer_r11_braxton',
    name: 'Engineer Braxton Joe',
    title: 'Engineer',
    zone: 'Route 11',
    ...mapEntityPos('Route11', 36, 11),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/scientist_joe.glb',
    rewardMoney: 1050,
    party: [
      { speciesId: 'magnemitejoe', level: 21 },
      { speciesId: 'voltorbjoe', level: 21 },
    ],
    dialogueBefore: [
      'My electric sensors are off the charts! Let’s test my power grid against your team!',
    ],
    dialogueAfter: [
      'Power outage! Keep heading east to the Route 11 Gate—a sleeping Snorlajoe blocks Silence Bridge!',
    ],
  },
  youngster_r11_dillon: {
    id: 'youngster_r11_dillon',
    name: 'Scout Dillon Joe',
    title: 'Scout',
    zone: 'Route 11',
    ...mapEntityPos('Route11', 43, 5),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 330,
    party: [
      { speciesId: 'sandshrewjoe', level: 21 },
      { speciesId: 'drowzeejoe', level: 22 },
    ],
    dialogueBefore: [
      'Wait! Wild Drowzeejoe lurk in Route 11’s tall grass—can you handle mine?!',
    ],
    dialogueAfter: [
      'Whoa, you stayed wide awake! Head through the east gate when you have the Joe Flute!',
    ],
  },

  // ---------- Route 12 (Silence Bridge) ----------
  fisher_r12_chip: {
    id: 'fisher_r12_chip',
    name: 'Fisher Chip Joe',
    title: 'Fisher',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 12, 40),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/fishing_guru.glb',
    rewardMoney: 910,
    party: [
      { speciesId: 'goldeenjoe', level: 25 },
      { speciesId: 'poliwagjoe', level: 25 },
      { speciesId: 'tentacooljoe', level: 26 },
    ],
    dialogueBefore: [
      'Step softly on Silence Bridge! I just reeled in a fresh catch—let’s test ’em!',
    ],
    dialogueAfter: [
      'Hook, line, and sinker! Watch out for the snoozing Snorlajoe down south on the boardwalk!',
    ],
  },
  fisher_r12_hank: {
    id: 'fisher_r12_hank',
    name: 'Fisher Hank Joe',
    title: 'Fisher',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 5, 39),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/fishing_guru.glb',
    rewardMoney: 945,
    party: [
      { speciesId: 'magikarpjoe', level: 24 },
      { speciesId: 'gyaradosjoe', level: 27 },
    ],
    dialogueBefore: [
      'You won’t believe what I hooked off Silence Bridge’s west pier! Prepare to battle!',
    ],
    dialogueAfter: [
      'Even my Gyaradosjoe couldn’t capsize your squad! Keep casting south!',
    ],
  },
  rocker_r12_luca: {
    id: 'rocker_r12_luca',
    name: 'Rocker Luca Joe',
    title: 'Rocker',
    zone: 'Route 12 · Silence Bridge',
    ...mapEntityPos('Route12', 14, 76),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 725,
    party: [
      { speciesId: 'voltorbjoe', level: 28 },
      { speciesId: 'electrodejoe', level: 29 },
    ],
    dialogueBefore: [
      'Silence Bridge is way too quiet! Let’s crank up the voltage with my Electric rockers!',
    ],
    dialogueAfter: [
      'Amp blown! Turn the corner west onto Route 13 toward Fuchsia City!',
    ],
  },

  // ---------- Route 13 (Coastal Maze) ----------
  bird_keeper_r13_perry: {
    id: 'bird_keeper_r13_perry',
    name: 'Bird Keeper Perry Joe',
    title: 'Bird Keeper',
    zone: 'Route 13',
    ...mapEntityPos('Route13', 49, 10),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 700,
    party: [
      { speciesId: 'pidgeottojoe', level: 27 },
      { speciesId: 'fearowjoe', level: 28 },
    ],
    dialogueBefore: [
      'Sea breezes off Route 13 give my Flying Copollamons maximum lift! Ready for takeoff?',
    ],
    dialogueAfter: [
      'Crash landing! Navigate the coastal fences ahead to reach Route 14!',
    ],
  },
  beauty_r13_lola: {
    id: 'beauty_r13_lola',
    name: 'Beauty Lola Joe',
    title: 'Beauty',
    zone: 'Route 13',
    ...mapEntityPos('Route13', 33, 6),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 1960,
    party: [
      { speciesId: 'clefairyjoe', level: 27 },
      { speciesId: 'vulpixjoe', level: 28 },
    ],
    dialogueBefore: [
      'Isn’t the ocean view along Route 13 gorgeous? Let’s make this battle sparkle!',
    ],
    dialogueAfter: [
      'Oh my, you outshone us completely! Enjoy the rest of the coastal trail!',
    ],
  },
  picnicker_r13_susie: {
    id: 'picnicker_r13_susie',
    name: 'Picnicker Susie Joe',
    title: 'Picnicker',
    zone: 'Route 13',
    ...mapEntityPos('Route13', 27, 9),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 580,
    party: [
      { speciesId: 'pidgeottojoe', level: 28 },
      { speciesId: 'meowthjoe', level: 29 },
    ],
    dialogueBefore: [
      'Careful weaving through Route 13’s fence maze! Stopping for a picnic battle?',
    ],
    dialogueAfter: [
      'What a refreshing match! Route 14 turns south right after this maze!',
    ],
  },
  biker_r13_jared: {
    id: 'biker_r13_jared',
    name: 'Biker Jared Joe',
    title: 'Biker',
    zone: 'Route 13',
    ...mapEntityPos('Route13', 10, 7),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 600,
    party: [
      { speciesId: 'koffingjoe', level: 29 },
      { speciesId: 'weezingjoe', level: 30 },
    ],
    dialogueBefore: [
      'Hey! My gang owns the west exit of Route 13! Cough up a battle!',
    ],
    dialogueAfter: [
      'Choked on my own smog! Go on south down Route 14!',
    ],
  },

  // ---------- Route 14 (Coastline -> Route 15) ----------
  bird_keeper_r14_carter: {
    id: 'bird_keeper_r14_carter',
    name: 'Bird Keeper Carter Joe',
    title: 'Bird Keeper',
    zone: 'Route 14',
    ...mapEntityPos('Route14', 12, 11),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 725,
    party: [
      { speciesId: 'doduojoe', level: 28 },
      { speciesId: 'pidgeottojoe', level: 29 },
    ],
    dialogueBefore: [
      'Welcome to Route 14’s windswept cliffs! Let’s see how you handle high-speed flyers!',
    ],
    dialogueAfter: [
      'Grounded! Keep heading south along the cliff road!',
    ],
  },
  biker_r14_malik: {
    id: 'biker_r14_malik',
    name: 'Biker Malik Joe',
    title: 'Biker',
    zone: 'Route 14',
    ...mapEntityPos('Route14', 4, 30),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 600,
    party: [
      { speciesId: 'grimerjoe', level: 29 },
      { speciesId: 'mukjoe', level: 30 },
    ],
    dialogueBefore: [
      'We rode all the way out from Cycling Road to Route 14! Ready to eat our dust?',
    ],
    dialogueAfter: [
      'Spin-out! Man, your team hits like a freight train!',
    ],
  },
  bird_keeper_r14_mitch: {
    id: 'bird_keeper_r14_mitch',
    name: 'Bird Keeper Mitch Joe',
    title: 'Bird Keeper',
    zone: 'Route 14',
    ...mapEntityPos('Route14', 15, 31),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 775,
    party: [
      { speciesId: 'farfetchdjoe', level: 30 },
      { speciesId: 'dodriojoe', level: 31 },
    ],
    dialogueBefore: [
      'My Dodriojoe has three heads—all wearing Joe’s calmest grin! Think you can keep up?',
    ],
    dialogueAfter: [
      'Three heads weren’t enough! Fuchsia City is getting close now!',
    ],
  },
  beauty_r14_grace: {
    id: 'beauty_r14_grace',
    name: 'Beauty Grace Joe',
    title: 'Beauty',
    zone: 'Route 14',
    ...mapEntityPos('Route14', 6, 49),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 2240,
    party: [
      { speciesId: 'gloomjoe', level: 30 },
      { speciesId: 'wigglytuffjoe', level: 32 },
    ],
    dialogueBefore: [
      'A graceful battle at the southern bend of Route 14—care to dance?',
    ],
    dialogueAfter: [
      'Bravo! Turn west onto Route 15 to reach Fuchsia City and the Safari Zone!',
    ],
  },

  // ---------- Route 15 (Route 14 -> Fuchsia City East Gate) ----------
  beauty_r15_olivia: {
    id: 'beauty_r15_olivia',
    name: 'Beauty Olivia Joe',
    title: 'Beauty',
    zone: 'Route 15',
    ...mapEntityPos('Route15', 53, 11),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 2100,
    party: [
      { speciesId: 'staryujoe', level: 29 },
      { speciesId: 'persianjoe', level: 30 },
    ],
    dialogueBefore: [
      'Route 15’s flower beds are in full bloom! Let’s have a stylish battle!',
    ],
    dialogueAfter: [
      'Purr-fectly defeated! Keep heading west down Route 15!',
    ],
  },
  biker_r15_ernest: {
    id: 'biker_r15_ernest',
    name: 'Biker Ernest Joe',
    title: 'Biker',
    zone: 'Route 15',
    ...mapEntityPos('Route15', 46, 10),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 620,
    party: [
      { speciesId: 'koffingjoe', level: 30 },
      { speciesId: 'weezingjoe', level: 31 },
    ],
    dialogueBefore: [
      'Taking the upper ledge road on Route 15? Nobody passes without paying tribute!',
    ],
    dialogueAfter: [
      'Ugh, wiped out on the upper lane! Keep cruising west!',
    ],
  },
  jr_trainer_r15_celia: {
    id: 'jr_trainer_r15_celia',
    name: 'Jr. Trainer Celia Joe',
    title: 'Jr. Trainer',
    zone: 'Route 15',
    ...mapEntityPos('Route15', 37, 5),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 640,
    party: [
      { speciesId: 'nidorinajoe', level: 31 },
      { speciesId: 'clefablejoe', level: 32 },
    ],
    dialogueBefore: [
      'Fuchsia City’s Gym Leader Koga Joe uses tricky Poison tactics—test your defense on me!',
    ],
    dialogueAfter: [
      'Impressive! Stock up on Antidotes before challenging Fuchsia Gym!',
    ],
  },
  bird_keeper_r15_chester: {
    id: 'bird_keeper_r15_chester',
    name: 'Bird Keeper Chester Joe',
    title: 'Bird Keeper',
    zone: 'Route 15',
    ...mapEntityPos('Route15', 31, 13),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 825,
    party: [
      { speciesId: 'doduojoe', level: 31 },
      { speciesId: 'dodriojoe', level: 33 },
    ],
    dialogueBefore: [
      'Right outside Fuchsia City’s east gate! Let’s see if you’re Safari Zone ready!',
    ],
    dialogueAfter: [
      'Outsped! Step through the gate into Fuchsia City!',
    ],
  },

  // ---------- Route 16 (Celadon West -> Cycling Road Gate) ----------
  biker_r16_lao: {
    id: 'biker_r16_lao',
    name: 'Biker Lao Joe',
    title: 'Biker',
    zone: 'Route 16',
    ...mapEntityPos('Route16', 9, 11),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 580,
    party: [
      { speciesId: 'grimerjoe', level: 28 },
      { speciesId: 'koffingjoe', level: 29 },
    ],
    dialogueBefore: [
      'Hey! Only tough riders get onto Cycling Road from Route 16! Show us your nerve!',
    ],
    dialogueAfter: [
      'All right, you’ve got grit! Grab a Bicycle in Cerulean if you haven’t already!',
    ],
  },
  cue_ball_r16_koji: {
    id: 'cue_ball_r16_koji',
    name: 'Cue Ball Koji Joe',
    title: 'Cue Ball',
    zone: 'Route 16',
    ...mapEntityPos('Route16', 14, 13),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 750,
    party: [
      { speciesId: 'machopjoe', level: 29 },
      { speciesId: 'mankeyjoe', level: 30 },
    ],
    dialogueBefore: [
      'Hoo hah! Fighting Copollamons and bikes are all I need on Route 16!',
    ],
    dialogueAfter: [
      'Knocked flat! You pack one mean punch!',
    ],
  },
  biker_r16_hideo: {
    id: 'biker_r16_hideo',
    name: 'Biker Hideo Joe',
    title: 'Biker',
    zone: 'Route 16',
    ...mapEntityPos('Route16', 3, 12),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 620,
    party: [
      { speciesId: 'weezingjoe', level: 31 },
    ],
    dialogueBefore: [
      'Turning south onto Cycling Road? Let’s warm up our tires with a duel!',
    ],
    dialogueAfter: [
      'Smoke screen cleared! Enjoy the downhill coast down Route 17!',
    ],
  },

  // ---------- Route 17 (Cycling Road) ----------
  cue_ball_r17_raul: {
    id: 'cue_ball_r17_raul',
    name: 'Cue Ball Raul Joe',
    title: 'Cue Ball',
    zone: 'Route 17 · Cycling Road',
    ...mapEntityPos('Route17', 12, 19),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 725,
    party: [
      { speciesId: 'mankeyjoe', level: 29 },
      { speciesId: 'primeapejoe', level: 29 },
    ],
    dialogueBefore: [
      'Riding the east lane on Cycling Road? Nobody overtakes my Primeapejoe!',
    ],
    dialogueAfter: [
      'Whoa, you zoomed right past me! Keep rolling south!',
    ],
  },
  biker_r17_zeek: {
    id: 'biker_r17_zeek',
    name: 'Biker Zeek Joe',
    title: 'Biker',
    zone: 'Route 17 · Cycling Road',
    ...mapEntityPos('Route17', 5, 98),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 620,
    party: [
      { speciesId: 'weezingjoe', level: 31 },
      { speciesId: 'mukjoe', level: 31 },
    ],
    dialogueBefore: [
      'West lane speed trap! Pull over for a Cycling Road battle!',
    ],
    dialogueAfter: [
      'You blew past the speed limit! Watch for more Cue Balls ahead!',
    ],
  },
  cue_ball_r17_isaiah: {
    id: 'cue_ball_r17_isaiah',
    name: 'Cue Ball Isaiah Joe',
    title: 'Cue Ball',
    zone: 'Route 17 · Cycling Road',
    ...mapEntityPos('Route17', 17, 58),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 800,
    party: [
      { speciesId: 'machokejoe', level: 32 },
    ],
    dialogueBefore: [
      'Pedaling full throttle down Route 17 builds muscles like my Machokejoe!',
    ],
    dialogueAfter: [
      'Out-muscled! Almost at the bottom of Cycling Road now!',
    ],
  },
  biker_r17_virgil: {
    id: 'biker_r17_virgil',
    name: 'Biker Virgil Joe',
    title: 'Biker',
    zone: 'Route 17 · Cycling Road',
    ...mapEntityPos('Route17', 10, 118),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/biker_joe.glb',
    rewardMoney: 660,
    party: [
      { speciesId: 'koffingjoe', level: 31 },
      { speciesId: 'voltorbjoe', level: 31 },
      { speciesId: 'weezingjoe', level: 33 },
    ],
    dialogueBefore: [
      'Final checkpoint at the bottom of Cycling Road! Let’s settle this before Route 18!',
    ],
    dialogueAfter: [
      'Checkered flag goes to you! Roll east onto Route 18 toward Fuchsia City!',
    ],
  },

  // ---------- Route 18 (Cycling Road End -> Fuchsia City West Gate) ----------
  bird_keeper_r18_wilton: {
    id: 'bird_keeper_r18_wilton',
    name: 'Bird Keeper Wilton Joe',
    title: 'Bird Keeper',
    zone: 'Route 18',
    ...mapEntityPos('Route18', 36, 11),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 750,
    party: [
      { speciesId: 'spearowjoe', level: 29 },
      { speciesId: 'fearowjoe', level: 30 },
    ],
    dialogueBefore: [
      'Just off Cycling Road? My Fearowjoe dives faster than any bicycle!',
    ],
    dialogueAfter: [
      'Whoa, you clipped our wings! Step through the gate ahead to reach Fuchsia City!',
    ],
  },
  bird_keeper_r18_ramiro: {
    id: 'bird_keeper_r18_ramiro',
    name: 'Bird Keeper Ramiro Joe',
    title: 'Bird Keeper',
    zone: 'Route 18',
    ...mapEntityPos('Route18', 40, 15),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 850,
    party: [
      { speciesId: 'dodriojoe', level: 34 },
    ],
    dialogueBefore: [
      'I train rare Bird Copollamons in Route 18’s tall grass! Ready to test your team?',
    ],
    dialogueAfter: [
      'That Dodriojoe sprint wasn’t enough! Check out Fuchsia’s Safari Zone!',
    ],
  },
  bird_keeper_r18_jacob: {
    id: 'bird_keeper_r18_jacob',
    name: 'Bird Keeper Jacob Joe',
    title: 'Bird Keeper',
    zone: 'Route 18',
    ...mapEntityPos('Route18', 42, 13),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 825,
    party: [
      { speciesId: 'pidgeottojoe', level: 31 },
      { speciesId: 'galejoe', level: 33 },
    ],
    dialogueBefore: [
      'Right on Fuchsia City’s doorstep! Can you weather my Galejoe’s Wing Attack?',
    ],
    dialogueAfter: [
      'Clean sweep! Fuchsia City lies immediately to the east!',
    ],
  },

  // ---------- Route 19 (Fuchsia South Sea Route) ----------
  beauty_r19_cora: {
    id: 'beauty_r19_cora',
    name: 'Beauty Cora Joe',
    title: 'Beauty',
    zone: 'Route 19',
    ...mapEntityPos('Route19', 8, 7),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 2240,
    party: [
      { speciesId: 'poliwagjoe', level: 31 },
      { speciesId: 'seakingjoe', level: 32 },
    ],
    dialogueBefore: [
      'Enjoying the sunshine on Route 19’s beach before hitting the surf? Let’s battle!',
    ],
    dialogueAfter: [
      'Splashy finish! Use Surf on the shoreline to head out toward Seafoam Islands!',
    ],
  },
  swimmer_r19_richard: {
    id: 'swimmer_r19_richard',
    name: 'Swimmer Richard Joe',
    title: 'Swimmer',
    zone: 'Route 19',
    ...mapEntityPos('Route19', 13, 25),
    yaw: -Math.PI * 0.5,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 330,
    party: [
      { speciesId: 'tentacooljoe', level: 32 },
      { speciesId: 'shellderjoe', level: 33 },
    ],
    dialogueBefore: [
      'The water on Route 19 is crystal clear! Want a refreshing ocean battle?',
    ],
    dialogueAfter: [
      'Glub... washed out! Keep surfing south toward Route 20!',
    ],
  },
  swimmer_r19_tony: {
    id: 'swimmer_r19_tony',
    name: 'Swimmer Tony Joe',
    title: 'Swimmer',
    zone: 'Route 19',
    ...mapEntityPos('Route19', 16, 31),
    yaw: Math.PI,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 350,
    party: [
      { speciesId: 'horseajoe', level: 33 },
      { speciesId: 'seadrajoe', level: 35 },
    ],
    dialogueBefore: [
      'Out here in deep water, Water-type Copollamons rule the waves! Ready?',
    ],
    dialogueAfter: [
      'You rode right over my wake! Seafoam Islands lie straight west on Route 20!',
    ],
  },

  // ---------- Route 20 (Seafoam Islands Sea Route) ----------
  swimmer_r20_barry: {
    id: 'swimmer_r20_barry',
    name: 'Swimmer Barry Joe',
    title: 'Swimmer',
    zone: 'Route 20',
    ...mapEntityPos('Route20', 87, 8),
    yaw: Math.PI,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 340,
    party: [
      { speciesId: 'shellderjoe', level: 33 },
      { speciesId: 'cloysterjoe', level: 34 },
    ],
    dialogueBefore: [
      'Careful of the icy currents near Seafoam Islands! Think your team can crack my Cloysterjoe?',
    ],
    dialogueAfter: [
      'Cracked right open! Seafoam Islands’ east cavern entrance is just ahead!',
    ],
  },
  bird_keeper_r20_roger: {
    id: 'bird_keeper_r20_roger',
    name: 'Bird Keeper Roger Joe',
    title: 'Bird Keeper',
    zone: 'Route 20 · Seafoam Islands',
    ...mapEntityPos('Route20', 34, 9),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 875,
    party: [
      { speciesId: 'fearowjoe', level: 34 },
      { speciesId: 'galejoe', level: 35 },
    ],
    dialogueBefore: [
      'I spotted a legendary ice bird soaring over Seafoam Islands! Let’s test our wings first!',
    ],
    dialogueAfter: [
      'Whoa! If you explore Seafoam Islands’ caves, bring Strength—Articunojoe waits inside!',
    ],
  },
  beauty_r20_shirley: {
    id: 'beauty_r20_shirley',
    name: 'Beauty Shirley Joe',
    title: 'Beauty',
    zone: 'Route 20',
    ...mapEntityPos('Route20', 25, 7),
    yaw: Math.PI,
    sightRange: 0,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 2520,
    party: [
      { speciesId: 'seeljoe', level: 34 },
      { speciesId: 'dewgongjoe', level: 36 },
    ],
    dialogueBefore: [
      'Resting on this little reef west of Seafoam Islands? Let’s warm up with a battle!',
    ],
    dialogueAfter: [
      'Brr, melted! Cinnabar Island is just across the western waves!',
    ],
  },
  swimmer_r20_dean: {
    id: 'swimmer_r20_dean',
    name: 'Swimmer Dean Joe',
    title: 'Swimmer',
    zone: 'Route 20',
    ...mapEntityPos('Route20', 38, 13),
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 370,
    party: [
      { speciesId: 'staryujoe', level: 35 },
      { speciesId: 'starmiejoe', level: 37 },
    ],
    dialogueBefore: [
      'Almost to Cinnabar Island! Can you weather one more ocean showdown on Route 20?',
    ],
    dialogueAfter: [
      'You’re ready for Cinnabar Island and Blaine Joe’s Volcano Gym!',
    ],
  },

  // ---------- Route 21 (Cinnabar Island -> Pallet Town Sea Route) ----------
  fisher_r21_wade: {
    id: 'fisher_r21_wade',
    name: 'Fisher Wade Joe',
    title: 'Fisher',
    zone: 'Route 21',
    ...mapEntityPos('Route21', 4, 24),
    yaw: -Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/fishing_guru.glb',
    rewardMoney: 1225,
    party: [
      { speciesId: 'poliwagjoe', level: 33 },
      { speciesId: 'poliwhirljoe', level: 35 },
    ],
    dialogueBefore: [
      'Fishing right off the coast south of Pallet Town! Bite on this Route 21 battle!',
    ],
    dialogueAfter: [
      'What a whopper of a battle! Pallet Town is just north up the shoreline!',
    ],
  },
  swimmer_r21_jack: {
    id: 'swimmer_r21_jack',
    name: 'Swimmer Jack Joe',
    title: 'Swimmer',
    zone: 'Route 21',
    ...mapEntityPos('Route21', 16, 63),
    yaw: 0,
    sightRange: 0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'tentacrueljoe', level: 36 },
      { speciesId: 'seadrajoe', level: 36 },
    ],
    dialogueBefore: [
      'Surfing between Cinnabar Island and Pallet Town? Let’s race our Water Copollamons!',
    ],
    dialogueAfter: [
      'Left me in your wake! Watch for wild Tangelajoe in the tall grass north of here!',
    ],
  },
  cue_ball_r21_ian: {
    id: 'cue_ball_r21_ian',
    name: 'Cue Ball Ian Joe',
    title: 'Cue Ball',
    zone: 'Route 21',
    ...mapEntityPos('Route21', 12, 30),
    yaw: Math.PI * 0.5,
    sightRange: 0,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 950,
    party: [
      { speciesId: 'primeapejoe', level: 37 },
      { speciesId: 'machampjoe', level: 38 },
    ],
    dialogueBefore: [
      'I swam out to this Route 21 sandbar just to train! Think you can take my heavyweights?',
    ],
    dialogueAfter: [
      'Tapped out! You’re definitely strong enough to challenge Blaine Joe or Giovanni Joe!',
    ],
  },

  // ---------- Route 24 (Nugget Bridge Gauntlet Trainers #2–#5) ----------
  nugget_bridge_2: {
    id: 'nugget_bridge_2',
    name: 'Lass Ali Joe',
    title: 'Lass',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 10, 28),
    yaw: Math.PI * 0.5,
    sightRange: 3.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 225,
    party: [
      { speciesId: 'aerojoe', level: 14 },
      { speciesId: 'oddishjoe', level: 14 },
      { speciesId: 'bellsproutjoe', level: 15 },
    ],
    dialogueBefore: [
      'I’m the 2nd challenger on Nugget Bridge! Think you can make it all the way across?',
    ],
    dialogueAfter: [
      'Oh my! Three more trainers still stand between you and the Joe Nugget prize!',
    ],
  },
  nugget_bridge_3: {
    id: 'nugget_bridge_3',
    name: 'Youngster Timmy Joe',
    title: 'Youngster',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 11, 25),
    yaw: -Math.PI * 0.5,
    sightRange: 3.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 225,
    party: [
      { speciesId: 'sandshrewjoe', level: 15 },
      { speciesId: 'ekansjoe', level: 15 },
    ],
    dialogueBefore: [
      'I’m the 3rd challenger on Nugget Bridge! Nobody gets past my Ground and Poison combo!',
    ],
    dialogueAfter: [
      'Whoa, halfway across! Good luck with the final two trainers ahead!',
    ],
  },
  nugget_bridge_4: {
    id: 'nugget_bridge_4',
    name: 'Lass Reli Joe',
    title: 'Lass',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 10, 22),
    yaw: Math.PI * 0.5,
    sightRange: 3.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 240,
    party: [
      { speciesId: 'nidoranjoe', level: 16 },
      { speciesId: 'nidoranfjoe', level: 16 },
    ],
    dialogueBefore: [
      'I’m the 4th challenger on Nugget Bridge! My Nidoran pair won’t let you pass easily!',
    ],
    dialogueAfter: [
      'Eek, you’re strong! Only the 5th Nugget Bridge trainer remains!',
    ],
  },
  nugget_bridge_5: {
    id: 'nugget_bridge_5',
    name: 'Jr. Trainer Ethan Joe',
    title: 'Jr. Trainer',
    zone: 'Route 24 · Nugget Bridge',
    ...mapEntityPos('Route24', 11, 19),
    yaw: -Math.PI * 0.5,
    sightRange: 3.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'mankeyjoe', level: 18 },
    ],
    dialogueBefore: [
      'I’m the 5th and final trainer on Nugget Bridge! Defeat me to claim your prize ahead!',
    ],
    dialogueAfter: [
      'Incredible! You swept all five Nugget Bridge challengers—talk to the scout just north!',
    ],
  },
  jr_trainer_r24_shane: {
    id: 'jr_trainer_r24_shane',
    name: 'Jr. Trainer Shane Joe',
    title: 'Jr. Trainer',
    zone: 'Route 24',
    ...mapEntityPos('Route24', 5, 20),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 280,
    party: [
      { speciesId: 'rattatajoe', level: 14 },
      { speciesId: 'ekansjoe', level: 14 },
    ],
    dialogueBefore: [
      'I’m camping on the west bank of Route 24! Let’s see how your team handles a real ambush!',
    ],
    dialogueAfter: [
      'Whoa, you broke right through my camp! Good luck crossing Nugget Bridge or heading to Bill’s Cottage!',
    ],
  },

  // ---------- Route 25 (Bill's Cape -> Sea Cottage) ----------
  hiker_r25_nob: {
    id: 'hiker_r25_nob',
    name: 'Hiker Nob Joe',
    title: 'Hiker',
    zone: 'Route 25 · Sea Cottage',
    ...mapEntityPos('Route25', 8, 4),
    yaw: Math.PI * 0.5,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/hiker_joe.glb',
    rewardMoney: 595,
    party: [
      { speciesId: 'bouldajoe', level: 15 },
      { speciesId: 'machopjoe', level: 16 },
      { speciesId: 'onixjoe', level: 17 },
    ],
    dialogueBefore: [
      'Heading east down Route 25 toward Bill’s Sea Cottage? Face my rocky crew first!',
    ],
    dialogueAfter: [
      'Crumbled! Bill’s Sea Cottage sits right at the end of this cape!',
    ],
  },
  youngster_r25_dan: {
    id: 'youngster_r25_dan',
    name: 'Youngster Dan Joe',
    title: 'Youngster',
    zone: 'Route 25 · Sea Cottage',
    ...mapEntityPos('Route25', 18, 5),
    yaw: Math.PI,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 255,
    party: [
      { speciesId: 'slowpokejoe', level: 17 },
    ],
    dialogueBefore: [
      'Hey! My Slowpokejoe may look sleepy, but it packs a serious Water Gun!',
    ],
    dialogueAfter: [
      'Yawn... knocked out! Keep heading east along the northern ridge!',
    ],
  },
  lass_r25_haley: {
    id: 'lass_r25_haley',
    name: 'Lass Haley Joe',
    title: 'Lass',
    zone: 'Route 25 · Sea Cottage',
    ...mapEntityPos('Route25', 37, 4),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/lass_joe.glb',
    rewardMoney: 255,
    party: [
      { speciesId: 'oddishjoe', level: 16 },
      { speciesId: 'aerojoe', level: 16 },
      { speciesId: 'clefairyjoe', level: 17 },
    ],
    dialogueBefore: [
      'I’m picking flowers along Bill’s Cape! Care for a friendly Route 25 battle?',
    ],
    dialogueAfter: [
      'Aww, you beat my Clefairyjoe! Bill’s Sea Cottage is just ahead!',
    ],
  },
  jr_trainer_r25_kelsey: {
    id: 'jr_trainer_r25_kelsey',
    name: 'Jr. Trainer Kelsey Joe',
    title: 'Jr. Trainer',
    zone: 'Route 25 · Sea Cottage',
    ...mapEntityPos('Route25', 24, 4),
    yaw: 0,
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/trainer_scout.glb',
    rewardMoney: 360,
    party: [
      { speciesId: 'nidoranjoe', level: 16 },
      { speciesId: 'nidojoe', level: 18 },
    ],
    dialogueBefore: [
      'Bill’s Sea Cottage is right behind me! Heard he’s having trouble with a teleport experiment!',
    ],
    dialogueAfter: [
      'Whoa, you’re strong! Step inside Bill’s Cottage and help him out for an S.S. Ticket!',
    ],
  },
};
