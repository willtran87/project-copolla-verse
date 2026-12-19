export const POKERED_INTERIOR_TRAINERS = {
  // ---------- Rock Tunnel (Lv. 20-23) ----------
  rock_tunnel_hiker_allen: {
    id: 'rock_tunnel_hiker_allen',
    name: 'Hiker Allen Joe',
    title: 'Hiker',
    zone: 'Route 10 · Rock Tunnel',
    interiorId: 'rock_tunnel',
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/hiker_joe.glb',
    rewardMoney: 735,
    party: [
      { speciesId: 'bouldajoe', level: 21 },
      { speciesId: 'onixjoe', level: 21 },
    ],
    dialogueBefore: [
      'Halt! Rock Tunnel is pitch-black without HM05 Flash—let’s see if your Copollamons can crack solid stone!',
    ],
    dialogueAfter: [
      'Whew! Rock-solid battling! Keep winding south toward Lavender Town!',
    ],
  },
  rock_tunnel_super_nerd_ashton: {
    id: 'rock_tunnel_super_nerd_ashton',
    name: 'Super Nerd Ashton Joe',
    title: 'Super Nerd',
    zone: 'Route 10 · Rock Tunnel',
    interiorId: 'rock_tunnel',
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/super_nerd.glb',
    rewardMoney: 575,
    party: [
      { speciesId: 'cubonejoe', level: 23 },
      { speciesId: 'slowpokejoe', level: 23 },
    ],
    dialogueBefore: [
      'Whoa, another trainer down here! Check out the rare cavern Copollamons I found in Rock Tunnel!',
    ],
    dialogueAfter: [
      'Gah! Guess it’s back to studying cavern minerals in the dark!',
    ],
  },
  rock_tunnel_jr_martha: {
    id: 'rock_tunnel_jr_martha',
    name: 'Jr. Trainer Martha Joe',
    title: 'Jr. Trainer',
    zone: 'Route 10 · Rock Tunnel',
    interiorId: 'rock_tunnel',
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/picnicker_joe.glb',
    rewardMoney: 440,
    party: [
      { speciesId: 'oddishjoe', level: 22 },
      { speciesId: 'bulbajoe', level: 22 },
    ],
    dialogueBefore: [
      'I brought my Grass Copollamons to sweep past Rock Tunnel’s Hikers! Ready for a match?',
    ],
    dialogueAfter: [
      'Oh my! You’re more than ready for Lavender Town just south of here!',
    ],
  },

  // ---------- Copollamon Mansion (Lv. 33-36) ----------
  mansion_burglar_arnie: {
    id: 'mansion_burglar_arnie',
    name: 'Burglar Arnie Joe',
    title: 'Burglar',
    zone: 'Cinnabar Island · Copollamon Mansion',
    interiorId: 'pokemon_mansion',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/burglar_joe.glb',
    rewardMoney: 3060,
    party: [
      { speciesId: 'charmeleonjoe', level: 34 },
      { speciesId: 'growlithejoe', level: 34 },
    ],
    dialogueBefore: [
      'Whoa, you startled me! I’m scavenging Cinnabar Mansion for rare treasure—stay back!',
    ],
    dialogueAfter: [
      'Ouch! Try pressing the Mewtwojoe Statue switches if the security shutters block your path!',
    ],
  },
  mansion_scientist_braydon: {
    id: 'mansion_scientist_braydon',
    name: 'Scientist Braydon Joe',
    title: 'Scientist',
    zone: 'Cinnabar Island · Copollamon Mansion',
    interiorId: 'pokemon_mansion',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/scientist_joe.glb',
    rewardMoney: 1750,
    party: [
      { speciesId: 'magnemitejoe', level: 33 },
      { speciesId: 'voltorbjoe', level: 33 },
      { speciesId: 'magnetonjoe', level: 35 },
    ],
    dialogueBefore: [
      'I stayed behind in these ruins to study the Mewtwojoe research logs! Let’s test your team!',
    ],
    dialogueAfter: [
      'Incredible power! Blaine Joe’s Secret Key must be tucked inside the central research diary!',
    ],
  },
  mansion_burglar_simon: {
    id: 'mansion_burglar_simon',
    name: 'Burglar Simon Joe',
    title: 'Burglar',
    zone: 'Cinnabar Island · Copollamon Mansion',
    interiorId: 'pokemon_mansion',
    sightRange: 4.5,
    encounterMusic: 'meetEvilTrainer',
    modelUrl: '/models/npcs/burglar_joe.glb',
    rewardMoney: 3240,
    party: [
      { speciesId: 'vulpixjoe', level: 34 },
      { speciesId: 'magmajoe', level: 36 },
    ],
    dialogueBefore: [
      'Heh! Finders keepers—that Secret Key belongs to me unless you can beat my Fire squad!',
    ],
    dialogueAfter: [
      'Too hot to handle! Take the Secret Key and go challenge Blaine Joe at Cinnabar Gym!',
    ],
  },

  // ---------- Victory Road (Lv. 42-45) ----------
  victory_cooltrainer_naomi: {
    id: 'victory_cooltrainer_naomi',
    name: 'Cooltrainer Naomi Joe',
    title: 'Cooltrainer',
    zone: 'Route 23 · Victory Road',
    interiorId: 'victory_road',
    sightRange: 4.5,
    encounterMusic: 'meetFemaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1540,
    party: [
      { speciesId: 'persianjoe', level: 42 },
      { speciesId: 'rapidashjoe', level: 43 },
      { speciesId: 'ninetalesjoe', level: 44 },
    ],
    dialogueBefore: [
      'Only trainers holding all 8 Copolla Badges reach Victory Road! Let’s see if you’re Elite Four material!',
    ],
    dialogueAfter: [
      'Impressive poise! Push the boulder onto the golden switch to open the north gate!',
    ],
  },
  victory_blackbelt_daisuke: {
    id: 'victory_blackbelt_daisuke',
    name: 'Blackbelt Daisuke Joe',
    title: 'Blackbelt',
    zone: 'Route 23 · Victory Road',
    interiorId: 'victory_road',
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 1125,
    party: [
      { speciesId: 'machopjoe', level: 43 },
      { speciesId: 'machokejoe', level: 43 },
      { speciesId: 'machampjoe', level: 45 },
    ],
    dialogueBefore: [
      'Hoo-hah! My muscles and my Fighting Copollamons were forged right here on Victory Road!',
    ],
    dialogueAfter: [
      'What crushing strength! You carry the spirit of a true Indigo Champion!',
    ],
  },
  victory_cooltrainer_rolando: {
    id: 'victory_cooltrainer_rolando',
    name: 'Cooltrainer Rolando Joe',
    title: 'Cooltrainer',
    zone: 'Route 23 · Victory Road',
    interiorId: 'victory_road',
    sightRange: 4.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    rewardMoney: 1575,
    party: [
      { speciesId: 'rhyhornjoe', level: 42 },
      { speciesId: 'dewgongjoe', level: 43 },
      { speciesId: 'arcaninejoe', level: 45 },
    ],
    dialogueBefore: [
      'One step from Indigo Plateau! Nobody passes Victory Road without getting past me first!',
    ],
    dialogueAfter: [
      'Unbelievable! Go claim your glory at the Copollamon League!',
    ],
  },

  // ---------- S.S. Anne (Lv. 18-21) ----------
  ss_anne_sailor_huey: {
    id: 'ss_anne_sailor_huey',
    name: 'Sailor Huey Joe',
    title: 'Sailor',
    zone: 'Vermilion City · S.S. Anne',
    interiorId: 'ss_anne',
    sightRange: 4.0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/sailor_joe.glb',
    rewardMoney: 600,
    party: [
      { speciesId: 'tentacooljoe', level: 18 },
      { speciesId: 'shellderjoe', level: 18 },
      { speciesId: 'staryujoe', level: 20 },
    ],
    dialogueBefore: [
      'Ahoy, matey! All hands on deck—let’s see if your sea legs hold up in a Copollamon battle!',
    ],
    dialogueAfter: [
      'Blimey! You sunk my deck crew! The Captain’s cabin is straight ahead!',
    ],
  },
  ss_anne_gentleman_thomas: {
    id: 'ss_anne_gentleman_thomas',
    name: 'Gentleman Thomas Joe',
    title: 'Gentleman',
    zone: 'Vermilion City · S.S. Anne',
    interiorId: 'ss_anne',
    sightRange: 4.0,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/gentleman_joe.glb',
    rewardMoney: 1470,
    party: [
      { speciesId: 'growlithejoe', level: 19 },
      { speciesId: 'ponytajoe', level: 21 },
    ],
    dialogueBefore: [
      'Good day, young trainer! Aboard the S.S. Anne, refined gentlemen duel with rare Copollamons!',
    ],
    dialogueAfter: [
      'Splendid form! Do look in on the seasick Captain—he may reward your kindness.',
    ],
  },

  // ---------- Fighting Dojo (Lv. 32-34) ----------
  dojo_blackbelt_1: {
    id: 'dojo_blackbelt_1',
    name: 'Blackbelt Hitoshi Joe',
    title: 'Blackbelt',
    zone: 'Saffron City · Fighting Dojo',
    interiorId: 'fighting_dojo',
    sightRange: 3.5,
    encounterMusic: 'meetMaleTrainer',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    rewardMoney: 850,
    party: [
      { speciesId: 'machopjoe', level: 32 },
      { speciesId: 'mankeyjoe', level: 32 },
      { speciesId: 'primeapejoe', level: 34 },
    ],
    dialogueBefore: [
      'Hiyah! Before you challenge Karate Master Koichi Joe, test your stance against his senior disciple!',
    ],
    dialogueAfter: [
      'Fierce spirit! You have earned the right to face Karate Master Koichi Joe!',
    ],
  },
};
