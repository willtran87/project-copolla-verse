import {
  POKERED_MAP_RECTS,
  TILE_CODES,
  canWalkPokeredTile,
  getPokeredTile,
  tileToWorld,
} from './pokeredWorldGrid.js';

const MAP_RECT_BY_KEY = new Map(POKERED_MAP_RECTS.map((m) => [m.key, m]));

function mapPt(mapKey, lx, lz) {
  const m = MAP_RECT_BY_KEY.get(mapKey);
  if (!m) throw new Error(`Unknown pokered mapKey: ${mapKey}`);
  const tx = m.tx + lx;
  const tz = m.tz + lz;
  const code = getPokeredTile(tx, tz);
  if (!canWalkPokeredTile(tx, tz) || code === TILE_CODES.DOOR) {
    throw new Error(`Invalid NPC tile (${mapKey} ${lx},${lz} -> ${tx},${tz} code=${code})`);
  }
  const p = tileToWorld(tx, tz);
  return {
    x: Number(p.x.toFixed(2)),
    z: Number(p.z.toFixed(2)),
  };
}

function mapEntityPos(mapKey, lx, lz) {
  const p = mapPt(mapKey, lx, lz);
  return { pos: { x: p.x, z: p.z }, x: p.x, z: p.z };
}

export const POKERED_TOWN_NPCS = [
  // ---------- Pallet Town ----------
  {
    id: 'pallet_girl',
    name: 'Pallet Girl Joe',
    modelUrl: '/models/npcs/daisy_joe.glb',
    zone: 'Pallet Town',
    ...mapEntityPos('PalletTown', 3, 8),
    yaw: 0,
    label: 'Talk to Pallet Girl Joe',
    dialogue: [
      "I'm raising Copollamons too! When they get strong, they can protect me—even while keeping Joe's calm smile!",
      "Have you visited Mama Joe at home or checked the PC in your room yet?",
    ],
  },
  {
    id: 'pallet_tech_guy',
    name: 'Tech Guy Joe',
    modelUrl: '/models/npcs/super_nerd.glb',
    zone: 'Pallet Town',
    ...mapEntityPos('PalletTown', 11, 14),
    yaw: 0,
    label: 'Talk to Tech Guy Joe',
    dialogue: [
      'Technology is incredible!',
      'You can now store and recall items and Copollamons as data via PC—every Joe-Center in Copolla has one!',
    ],
  },

  // ---------- Viridian City ----------
  {
    id: 'viridian_youngster',
    name: 'Bug Scout Joe',
    modelUrl: '/models/npcs/bug_catcher.glb',
    zone: 'Viridian City',
    ...mapEntityPos('ViridianCity', 13, 20),
    yaw: 0,
    label: 'Talk to Bug Scout Joe',
    dialogue: [
      "Those Joeballs on your waist mean you have Copollamons! It's great that you can carry and use them anytime, anywhere.",
      'Wild Caterpiejoe and Weedlejoe roam Viridian Forest to the north—inflicting Sleep or Paralysis makes catching way easier!',
    ],
  },
  {
    id: 'viridian_girl',
    name: 'Viridian Lass Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Viridian City',
    ...mapEntityPos('ViridianCity', 17, 9),
    yaw: Math.PI * 0.5,
    label: 'Talk to Viridian Lass Joe',
    dialogue: [
      "Oh, Grandpa Joe! Don't be so mean!",
      "Sorry, he gets super grumpy before his morning coffee. Pick up Prof. Joe's Parcel at Viridian Joe-Mart and he'll perk right up!",
    ],
  },
  {
    id: 'viridian_citizen',
    name: 'Viridian Citizen Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
    zone: 'Viridian City',
    ...mapEntityPos('ViridianCity', 30, 25),
    yaw: 0,
    label: 'Talk to Viridian Citizen Joe',
    dialogue: [
      'Trainer Tips! Caterpiejoe has no poison, but watch out for Weedlejoe’s Poison Sting in Viridian Forest—keep Antidotes handy!',
      'Also, Viridian Gym stays locked until a challenger holds all 7 other Copolla Gym Badges.',
    ],
  },

  // ---------- Pewter City ----------
  {
    id: 'pewter_lass',
    name: 'Pewter Lass Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Pewter City',
    ...mapEntityPos('PewterCity', 8, 15),
    yaw: 0,
    label: 'Talk to Pewter Lass Joe',
    dialogue: [
      "It's rumored that Clefairyjoes came from the moon! They appeared right after the Moon Stone fell on Mt. Moon!",
      "Even out in space, every Clefairyjoe wears Joe's calm, serene smile.",
    ],
  },
  {
    id: 'pewter_cooltrainer',
    name: 'Pewter Ace Joe',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    zone: 'Pewter City',
    ...mapEntityPos('PewterCity', 17, 25),
    yaw: 0,
    label: 'Talk to Pewter Ace Joe',
    dialogue: [
      "There aren't many serious Copollamon trainers in Pewter—most are just Bug Catchers, except Gym Leader Brock Joe!",
      'Stop by the Pewter Museum of Science up north too—a researcher inside studies ancient Old Amber!',
    ],
  },
  {
    id: 'pewter_garden_citizen',
    name: 'Pewter Botanist Joe',
    modelUrl: '/models/npcs/super_nerd.glb',
    zone: 'Pewter City',
    ...mapEntityPos('PewterCity', 26, 25),
    yaw: -Math.PI * 0.5,
    label: 'Talk to Pewter Botanist Joe',
    dialogue: [
      'Did you check out the Pewter Museum yet? The fossils and space exhibits are worth every Joedollar!',
      'I love tending these quiet flowerbeds while trainers gear up for Route 3.',
    ],
  },
  {
    id: 'pewter_repel_fan',
    name: 'Repel Fan Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
    zone: 'Pewter City',
    ...mapEntityPos('PewterCity', 27, 17),
    yaw: 0,
    label: 'Talk to Repel Fan Joe',
    dialogue: [
      "Pssst! Do you know what I'm doing? I'm spraying Repel to keep wild Copollamons out of my garden!",
      'If your lead Copollamon is higher level than the wild ones, Repels keep them away while you cross routes!',
    ],
  },

  // ---------- Cerulean City ----------
  {
    id: 'cerulean_slowbro_girl',
    name: 'Slowbrojoe Trainer Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 29, 26),
    yaw: -Math.PI * 0.5,
    label: 'Talk to Slowbrojoe Trainer Joe',
    dialogue: [
      'Okay! Slowbrojoe, use Sonicboom! ...No, Slowbrojoe, pay attention!',
      "My Slowbrojoe just lounges by the east side of town staring blankly with Joe's calmest smile!",
    ],
  },
  {
    id: 'cerulean_super_nerd',
    name: 'Bill Fan Joe',
    modelUrl: '/models/npcs/super_nerd.glb',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 15, 18),
    yaw: 0,
    label: 'Talk to Bill Fan Joe',
    dialogue: [
      "You're making a Joedex? That sounds awesome! Have you met Bill Joe yet?",
      "He's the famous Joemaniac who built the PC Storage System—head north across Nugget Bridge to his Sea Cottage on Route 25!",
    ],
  },
  {
    id: 'cerulean_youngster',
    name: 'Cerulean Scout Joe',
    modelUrl: '/models/npcs/bug_catcher.glb',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 9, 27),
    yaw: Math.PI * 0.5,
    label: 'Talk to Cerulean Scout Joe',
    dialogue: [
      'I wanted a super-fast Bicycle from Miracle Cycle right over there, but they cost ₽1,000,000!',
      'Word is the Copollamon Fan Club Chairman down in Vermilion City gives out Bike Vouchers to true fans!',
    ],
  },
  {
    id: 'cerulean_burgled_guard',
    name: 'Officer Joe',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 28, 12),
    yaw: 0,
    label: 'Talk to Officer Joe',
    dialogue: [
      'The people who live here were robbed! A Team Rocket burglar smashed right through their wall and stole TM28 Dig!',
      'We spotted that shady Rocket Grunt sneaking behind the houses near the northern exit!',
    ],
  },
  {
    id: 'cerulean_cooltrainer',
    name: 'Cerulean Ace Joe',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    zone: 'Cerulean City',
    ...mapEntityPos('CeruleanCity', 31, 20),
    yaw: 0,
    label: 'Talk to Cerulean Ace Joe',
    dialogue: [
      "Gym Leader Misty Joe's Water-type Copollamons in Cerulean Gym hit hard—especially her Starmiejoe!",
      'Try catching a Grass or Electric Copollamon up on Route 24 and Route 25 before challenging her!',
    ],
  },

  // ---------- Vermilion City ----------
  {
    id: 'vermilion_beauty',
    name: 'Vermilion Beauty Joe',
    modelUrl: '/models/npcs/daisy_joe.glb',
    zone: 'Vermilion City',
    ...mapEntityPos('VermilionCity', 19, 7),
    yaw: 0,
    label: 'Talk to Vermilion Beauty Joe',
    dialogue: [
      "We're careful about pollution here in Vermilion Harbor—people say Grimerjoes multiply in toxic sludge!",
      'Have you seen the luxury liner S.S. Anne docked at the pier? You will need an S.S. Ticket from Bill Joe to board!',
    ],
  },
  {
    id: 'vermilion_elder_machop',
    name: 'Elder Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
    zone: 'Vermilion City',
    ...mapEntityPos('VermilionCity', 30, 7),
    yaw: 0,
    label: 'Talk to Elder Joe',
    dialogue: [
      'See this empty lot? My Machopjoe and I are stomping the ground flat to build a brand-new apartment building!',
      "Wait... I still haven't saved up enough money to start construction! Good thing Machopjoe never loses its calm smile!",
    ],
  },
  {
    id: 'vermilion_sailor',
    name: 'Harbor Sailor Joe',
    modelUrl: '/models/npcs/captain_joe.glb',
    zone: 'Vermilion City',
    ...mapEntityPos('VermilionCity', 25, 27),
    yaw: -Math.PI * 0.5,
    label: 'Talk to Harbor Sailor Joe',
    dialogue: [
      'Ahoy, landlubber! The S.S. Anne is a famous luxury cruise ship packed with trainers from all over the world!',
      'Word on the pier is the Captain gets terrible seasickness—someone ought to rub his back and pick up HM01 Cut!',
    ],
  },
  {
    id: 'vermilion_citizen',
    name: 'Harbor Citizen Joe',
    modelUrl: '/models/npcs/hiker_joe.glb',
    zone: 'Vermilion City',
    ...mapEntityPos('VermilionCity', 14, 6),
    yaw: 0,
    label: 'Talk to Harbor Citizen Joe',
    dialogue: [
      "The S.S. Anne only drops anchor in Vermilion Harbor once a year—don't forget to explore every cabin before she sails!",
      'Also check out the Copollamon Fan Club south of the Joe-Center if you want a Bike Voucher!',
    ],
  },

  // ---------- Lavender Town ----------
  {
    id: 'lavender_ghost_girl',
    name: 'Lavender Girl Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Lavender Town',
    ...mapEntityPos('LavenderTown', 15, 9),
    yaw: 0,
    label: 'Talk to Lavender Girl Joe',
    dialogue: [
      'Do you believe in ghosts? ...No? Haha! Then what is that white hand on your shoulder?!',
      'Just kidding! Still, restless spirits inside Copollamon Tower will not show their true forms without a Silph Scope!',
    ],
  },
  {
    id: 'lavender_cooltrainer',
    name: 'Lavender Ace Joe',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    zone: 'Lavender Town',
    ...mapEntityPos('LavenderTown', 9, 10),
    yaw: 0,
    label: 'Talk to Lavender Ace Joe',
    dialogue: [
      'Everyone knows Mr. Fuji Joe lives quietly here in Lavender Town, caring for abandoned and orphaned Copollamons.',
      "He climbed Copollamon Tower alone to calm the spirits—we're worried Team Rocket has him trapped at the top!",
    ],
  },
  {
    id: 'lavender_super_nerd',
    name: 'Tower Scholar Joe',
    modelUrl: '/models/npcs/super_nerd.glb',
    zone: 'Lavender Town',
    ...mapEntityPos('LavenderTown', 8, 7),
    yaw: Math.PI * 0.5,
    label: 'Talk to Tower Scholar Joe',
    dialogue: [
      "Poor Cubonejoe! People say the skull it wears belonged to its mother, and its cries echo through Copollamon Tower.",
      "Once you bring the Silph Scope from Celadon City, that restless Marowakjoe's spirit can finally rest in peace.",
    ],
  },

  // ---------- Celadon City ----------
  {
    id: 'celadon_little_girl',
    name: 'Celadon Girl Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Celadon City',
    ...mapEntityPos('CeladonCity', 8, 17),
    yaw: 0,
    label: 'Talk to Celadon Girl Joe',
    dialogue: [
      'Celadon Dept. Store has everything a trainer could dream of—Evolution Stones, TMs, and Super Potions!',
      'Wait till you visit the rooftop! There are vending machines up there with ice-cold drinks!',
    ],
  },
  {
    id: 'celadon_gramps',
    name: 'Celadon Gramps Joe',
    modelUrl: '/models/npcs/mr_fuji.glb',
    zone: 'Celadon City',
    ...mapEntityPos('CeladonCity', 25, 22),
    yaw: 0,
    label: 'Talk to Celadon Gramps Joe',
    dialogue: [
      "Hehehe! Celadon Gym is full of—wait, Erika Joe's Grass-type Copollamons are seriously tough!",
      'Pack Antidotes and bring Fire, Flying, or Ice moves before stepping inside Celadon Gym!',
    ],
  },
  {
    id: 'celadon_rocket_guard',
    name: 'Rocket Lookout Joe',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    zone: 'Celadon City',
    ...mapEntityPos('CeladonCity', 32, 29),
    yaw: -Math.PI * 0.5,
    label: 'Talk to Rocket Lookout Joe',
    dialogue: [
      "Keep your nose out of Celadon Joe-Corner's back room, kid! There is definitely NO secret Team Rocket Hideout behind any poster!",
      'Wait... why did I just say that out loud?!',
    ],
  },
  {
    id: 'celadon_slot_enthusiast',
    name: 'Poliwrathjoe Fan Joe',
    modelUrl: '/models/npcs/fishing_guru.glb',
    zone: 'Celadon City',
    ...mapEntityPos('CeladonCity', 32, 12),
    yaw: -Math.PI * 0.5,
    label: 'Talk to Poliwrathjoe Fan Joe',
    dialogue: [
      "Admire my trusty Poliwrathjoe! With Joe's calm focus, we win big at the Celadon Joe-Corner Slots every weekend!",
      'Rack up enough Coins at Joe-Corner and you can exchange them for rare TMs—or even a Porygonjoe!',
    ],
  },
  {
    id: 'celadon_tea_citizen',
    name: 'Celadon Citizen Joe',
    modelUrl: '/models/npcs/mama_joe.glb',
    zone: 'Celadon City',
    ...mapEntityPos('CeladonCity', 14, 19),
    yaw: 0,
    label: 'Talk to Celadon Citizen Joe',
    dialogue: [
      'Those poor gate guards outside Saffron City look parched in this heat!',
      'Buy a Fresh Water from the Celadon Dept. Store rooftop vending machine and share it with a guard—they will open all Saffron gates!',
    ],
  },

  // ---------- Saffron City ----------
  {
    id: 'saffron_rocket_north',
    name: 'Team Rocket Grunt',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    zone: 'Saffron City',
    ...mapEntityPos('SaffronCity', 20, 8),
    yaw: 0,
    label: 'Talk to Team Rocket Grunt',
    dialogue: [
      "Team Rocket has Saffron City locked down! What's a kid like you doing wandering the streets?!",
      'Boss Giovanni Joe is taking over Silph Co. right now—stay out of our way!',
    ],
  },
  {
    id: 'saffron_rocket_south',
    name: 'Team Rocket Sentry',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    zone: 'Saffron City',
    ...mapEntityPos('SaffronCity', 11, 25),
    yaw: Math.PI * 0.5,
    label: 'Talk to Team Rocket Sentry',
    dialogue: [
      "Hey! Nobody goes near Silph Co. without Team Rocket's say-so!",
      "All of Copolla's best technology belongs to us soon—including the top-secret Master Joeball!",
    ],
  },
  {
    id: 'saffron_silph_citizen',
    name: 'Silph Worker Joe',
    modelUrl: '/models/npcs/scientist_joe.glb',
    zone: 'Saffron City',
    ...mapEntityPos('SaffronCity', 23, 23),
    yaw: 0,
    label: 'Talk to Silph Worker Joe',
    dialogue: [
      'Please help! Team Rocket seized Silph Co. Headquarters right in the heart of Saffron City!',
      "They're holding our Silph President Joe hostage because we built the Master Joeball—it captures any Copollamon without fail!",
    ],
  },
  {
    id: 'saffron_dojo_citizen',
    name: 'Dojo Disciple Joe',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    zone: 'Saffron City',
    ...mapEntityPos('SaffronCity', 30, 12),
    yaw: 0,
    label: 'Talk to Dojo Disciple Joe',
    dialogue: [
      "See that dojo to the north? That's the Fighting Dojo! We used to be Saffron's official Gym until Sabrina Joe's Psychics beat us!",
      'Test your strength inside against Karate Master Joe—the winner earns a Hitmonleejoe or Hitmonchanjoe!',
    ],
  },
  {
    id: 'saffron_psychic_citizen',
    name: 'Saffron Citizen Joe',
    modelUrl: '/models/npcs/mama_joe.glb',
    zone: 'Saffron City',
    ...mapEntityPos('SaffronCity', 17, 30),
    yaw: 0,
    label: 'Talk to Saffron Citizen Joe',
    dialogue: [
      "Saffron City is Copolla's crossroads—north to Cerulean, south to Vermilion, west to Celadon, and east to Lavender!",
      "If you challenge Sabrina Joe's Saffron Gym, watch out for her Alakajoe's Special power—hit hard with Physical attacks!",
    ],
  },

  // ---------- Fuchsia City ----------
  {
    id: 'fuchsia_youngster',
    name: 'Fuchsia Scout Joe',
    modelUrl: '/models/npcs/bug_catcher.glb',
    zone: 'Fuchsia City',
    ...mapEntityPos('FuchsiaCity', 10, 12),
    yaw: 0,
    label: 'Talk to Fuchsia Scout Joe',
    dialogue: [
      'Have you tried the Safari Game up north yet? Rare Copollamons like Scytherjoe, Taurosjoe, and Chanseyjoe roam inside!',
      'There are even Safari zoo pens around the northern edge of town!',
    ],
  },
  {
    id: 'fuchsia_safari_fan',
    name: 'Safari Fan Joe',
    modelUrl: '/models/npcs/trainer_scout.glb',
    zone: 'Fuchsia City',
    ...mapEntityPos('FuchsiaCity', 28, 17),
    yaw: 0,
    label: 'Talk to Safari Fan Joe',
    dialogue: [
      "Did you see the Kangaskhanjoe and Chanseyjoe in the Safari Zone pens? And did you visit Bill Joe's Grandpa here in Fuchsia?",
      'Everyone is talking about the Safari Warden losing his Gold Teeth inside the Safari Zone—find them for HM04 Strength!',
    ],
  },
  {
    id: 'fuchsia_lass',
    name: 'Fuchsia Lass Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Fuchsia City',
    ...mapEntityPos('FuchsiaCity', 24, 8),
    yaw: Math.PI,
    label: 'Talk to Fuchsia Lass Joe',
    dialogue: [
      'Koga Joe, the Fuchsia Gym Leader, is a ninja master who commands Poison-type Copollamons!',
      'Winning his Soul Badge lets you use HM03 Surf outside battle to cross Copolla’s seas!',
    ],
  },
  {
    id: 'fuchsia_erik',
    name: 'Erik Joe',
    modelUrl: '/models/npcs/fishing_guru.glb',
    zone: 'Fuchsia City',
    ...mapEntityPos('FuchsiaCity', 30, 14),
    yaw: 0,
    label: 'Talk to Erik Joe',
    dialogue: [
      "Where's Sara? I said I'd meet her right here by the Slowpokejoe pen outside the Safari Zone!",
      "While I wait, I'm admiring how peaceful these Safari Copollamons look—every single one wears Joe's calm smile!",
    ],
  },

  // ---------- Cinnabar Island ----------
  {
    id: 'cinnabar_girl',
    name: 'Cinnabar Girl Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Cinnabar Island',
    ...mapEntityPos('CinnabarIsland', 12, 5),
    yaw: 0,
    label: 'Talk to Cinnabar Girl Joe',
    dialogue: [
      'Cinnabar Gym is locked tight! People say Blaine Joe hid the Secret Key inside that burned-out Copollamon Mansion!',
      'It gives me the creeps... Torn diary pages inside tell of a newly discovered jungle Copollamon named Mewjoe!',
    ],
  },
  {
    id: 'cinnabar_scientist',
    name: 'Cinnabar Researcher Joe',
    modelUrl: '/models/npcs/scientist_joe.glb',
    zone: 'Cinnabar Island',
    ...mapEntityPos('CinnabarIsland', 14, 6),
    yaw: 0,
    label: 'Talk to Cinnabar Researcher Joe',
    dialogue: [
      'Welcome to Cinnabar Island—home of Blaine Joe’s Volcano Badge and the Copollamon Research Lab!',
      'Bring your Helix Fossil, Dome Fossil, or Old Amber to the Lab scientist southwest of here to revive ancient Copollamons!',
    ],
  },

  // ---------- Route 1 ----------
  {
    id: 'route1_ledge_youngster',
    name: 'Ledge Scout Joe',
    modelUrl: '/models/npcs/bug_catcher.glb',
    zone: 'Route 1',
    ...mapEntityPos('Route1', 15, 13),
    yaw: 0,
    storyFlag: 'r1_ledge_potion',
    giftItemId: 'potion',
    giftQty: 1,
    label: 'Talk to Ledge Scout Joe',
    dialogue: [
      "See these ledges on Route 1? It's a bit scary, but you can jump right over them heading south back to Pallet Town!",
      'You cannot climb back up them from the south, though! Here—take a spare Potion for the road!',
    ],
    dialogueSuccess: [
      "See these ledges on Route 1? You can hop right down them heading south to Pallet Town, though you can't climb back up!",
      "Take this spare Potion—healing up keeps your partner smiling through Route 1's tall grass!",
    ],
    dialogueDone: [
      "Remember, Route 1's ledges are one-way south! If you hop down by mistake, just walk back north around the grass paths.",
    ],
  },

  // ---------- Route 3 ----------
  {
    id: 'route3_super_nerd',
    name: 'Route 3 Nerd Joe',
    modelUrl: '/models/npcs/super_nerd.glb',
    zone: 'Route 3',
    ...mapEntityPos('Route3', 57, 11),
    yaw: 0,
    label: 'Talk to Route 3 Nerd Joe',
    dialogue: [
      "Whew! I tried to cross Route 3 all the way to Mt. Moon without stopping—and those wild Spearowjoes nearly wore my team out!",
      'Thankfully there is a Joe-Center right outside Mt. Moon on Route 4 where you can heal up for free!',
    ],
  },

  // ---------- Route 4 ----------
  {
    id: 'route4_lass',
    name: 'Route 4 Lass Joe',
    modelUrl: '/models/npcs/lass_joe.glb',
    zone: 'Route 4',
    ...mapEntityPos('Route4', 9, 8),
    yaw: 0,
    label: 'Talk to Route 4 Lass Joe',
    dialogue: [
      'Ouch! I tripped over a Geojoe inside Mt. Moon! That cavern is packed with Zubatjoes, Parasjoes, and Team Rocket Grunts!',
      'Heal up at the Mt. Moon Joe-Center right here before heading inside—and carry an Escape Rope just in case!',
    ],
  },

  // ---------- Route 23 (Victory Road Badge Gauntlet) ----------
  {
    id: 'route23_cascade_guard',
    name: 'Cascade Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Route 23',
    ...mapEntityPos('Route23', 8, 136),
    yaw: 0,
    requiresBadgeId: 'cascade_badge',
    label: 'Talk to Cascade Badge Guard',
    dialogue: [
      "Halt, Challenger! Only trainers bearing Cerulean Gym's CASCADE BADGE are cleared for this Route 23 checkpoint!",
      '(Defeat Gym Leader Misty Joe in Cerulean City—and remember all 8 Badges are required at the main Indigo Gate!)',
    ],
    dialogueDone: [
      "Cascade Badge verified! Misty Joe's Water Copollamons couldn't slow you down—keep climbing Route 23!",
    ],
  },
  {
    id: 'route23_thunder_guard',
    name: 'Thunder Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Route 23',
    ...mapEntityPos('Route23', 8, 119),
    yaw: 0,
    requiresBadgeId: 'thunder_badge',
    label: 'Talk to Thunder Badge Guard',
    dialogue: [
      "Halt! Only trainers holding Vermilion Gym's THUNDER BADGE may pass this Route 23 gate!",
      '(Challenge Lt. Surge Joe in Vermilion City—his Electric Copollamons hit fast!)',
    ],
    dialogueDone: [
      "Thunder Badge verified! Even Lt. Surge Joe's Thunderbolt couldn't stop you—keep pressing north!",
    ],
  },
  {
    id: 'route23_rainbow_guard',
    name: 'Rainbow Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Route 23',
    ...mapEntityPos('Route23', 12, 105),
    yaw: 0,
    requiresBadgeId: 'rainbow_badge',
    label: 'Talk to Rainbow Badge Guard',
    dialogue: [
      "Halt! This Victory Road terrace is reserved for trainers holding Celadon Gym's RAINBOW BADGE!",
      '(Challenge Gym Leader Erika Joe in Celadon City to earn the Rainbow Badge!)',
    ],
    dialogueDone: [
      "Rainbow Badge verified! You're halfway up the Route 23 gauntlet—prepare your Surf team for the waters ahead!",
    ],
  },
  {
    id: 'route23_marsh_guard',
    name: 'Marsh Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Route 23',
    ...mapEntityPos('Route23', 10, 56),
    yaw: 0,
    requiresBadgeId: 'marsh_badge',
    label: 'Talk to Marsh Badge Guard',
    dialogue: [
      "Stop! You may pass this checkpoint only if you hold Saffron Gym's MARSH BADGE!",
      '(Best Gym Leader Sabrina Joe in Saffron City before tackling Victory Road!)',
    ],
    dialogueDone: [
      "Marsh Badge verified! Even Sabrina Joe's Psychic prowess couldn't stop you. Victory Road lies just ahead!",
    ],
  },
  {
    id: 'route23_volcano_guard',
    name: 'Volcano Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    zone: 'Route 23',
    ...mapEntityPos('Route23', 4, 35),
    yaw: 0,
    requiresBadgeId: 'volcano_badge',
    label: 'Talk to Volcano Badge Guard',
    dialogue: [
      "Final Badge Checkpoint! Present Cinnabar Gym's VOLCANO BADGE before stepping into Victory Road!",
      '(Find the Secret Key in Copollamon Mansion and defeat Blaine Joe on Cinnabar Island!)',
    ],
    dialogueDone: [
      "Volcano Badge verified! Victory Road awaits right ahead—may Joe's calmest smile carry you to the Elite Four!",
    ],
  },
];
