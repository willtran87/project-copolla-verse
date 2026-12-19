/**
 * pokeredInteriorBuilder submodule: gym metadata, Cinnabar quizzes, BG event dialogues and room trainer -> object-event mapping.
 * Split verbatim out of pokeredInteriorBuilder.js (pure refactor); import the public API from ../pokeredInteriorBuilder.js.
 */
import { TRAINERS } from '../../data/trainers.js';

// ---------------------------------------------------------------------------
// Canonical Room Population (Items, Boulders, Trainers, NPCs, Puzzles, Gates)
// ---------------------------------------------------------------------------

const GYM_META = {
  pewter_gym: { title: 'PEWTER GYM', badgeId: 'boulder_badge', leaderId: 'gym_pewter', fallbackLeader: 'Brock Joe', accent: 0x78716c },
  cerulean_gym: { title: 'CERULEAN GYM', badgeId: 'cascade_badge', leaderId: 'gym_cerulean', fallbackLeader: 'Misty Joe', accent: 0x0ea5e9 },
  vermilion_gym: { title: 'VERMILION GYM', badgeId: 'thunder_badge', leaderId: 'gym_vermilion', fallbackLeader: 'Lt. Surge Joe', accent: 0xeab308 },
  celadon_gym: { title: 'CELADON GYM', badgeId: 'rainbow_badge', leaderId: 'gym_celadon', fallbackLeader: 'Erika Joe', accent: 0x22c55e },
  fuchsia_gym: { title: 'FUCHSIA GYM', badgeId: 'soul_badge', leaderId: 'gym_fuchsia', fallbackLeader: 'Koga Joe', accent: 0xa855f7 },
  saffron_gym: { title: 'SAFFRON GYM', badgeId: 'marsh_badge', leaderId: 'gym_saffron', fallbackLeader: 'Sabrina Joe', accent: 0xc084fc },
  cinnabar_gym: { title: 'CINNABAR GYM', badgeId: 'volcano_badge', leaderId: 'gym_cinnabar', fallbackLeader: 'Blaine Joe', accent: 0xf97316 },
  viridian_gym: { title: 'VIRIDIAN GYM', badgeId: 'earth_badge', leaderId: 'gym_viridian', fallbackLeader: 'Giovanni Joe', accent: 0xd97706 },
};

const CINNABAR_QUIZZES = [
  {
    question: 'Quiz #1: How many Copolla Gym Badges are needed to challenge the Indigo League?',
    choices: ['8 Badges', '5 Badges', '10 Badges'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_1',
  },
  {
    question: 'Quiz #2: Which three types hit Fire-type Copollamons super-effectively?',
    choices: ['Water, Ground, Rock', 'Grass, Bug, Ice', 'Electric, Normal, Poison'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_2',
  },
  {
    question: 'Quiz #3: What status ailment can Blaine Joe’s Fire Blast inflict?',
    choices: ['Burn', 'Freeze', 'Sleep'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_3',
  },
  {
    question: 'Quiz #4: Caterpiejoe evolves into Metapodjoe! True or false?',
    choices: ['True', 'False', 'Only with a Thunder Stone'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_1',
  },
  {
    question: 'Quiz #5: Electric-type moves have no effect on which Copollamon type?',
    choices: ['Ground', 'Water', 'Flying'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_2',
  },
  {
    question: 'Quiz #6: Which Gym Badge boosts Speed and is won right here on Cinnabar Island?',
    choices: ['Volcano Badge', 'Boulder Badge', 'Marsh Badge'],
    correctIndex: 0,
    trainerId: 'cinnabar_quiz_3',
  },
];

const BG_EVENT_DIALOGUES = {
  TEXT_REDSHOUSE1F_TV: ['TV', ['There is a movie on TV. Four boys are walking on railroad tracks. Better get going too!']],
  TEXT_MUSEUM2F_SPACE_SHUTTLE_SIGN: ['Space Shuttle Columbia', ['A sleek scale model of the Space Shuttle launched from Copolla!']],
  TEXT_MUSEUM2F_MOON_STONE_SIGN: ['Moon Stone Exhibit', ['Meteorite fragments found on Mt. Moon! Certain Copollamons evolve when exposed to one.']],
  TEXT_CELADONMART1F_DIRECTORY_SIGN: ['Dept. Store Directory', ['1F: Service Counter | 2F: Trainer Goods | 3F: TV Game Shop | 4F: Wiseman Gifts | 5F: Drugstore | Roof: Vending Machines!']],
  TEXT_CELADONMART1F_CURRENT_FLOOR_SIGN: ['1F: Service Counter', ['Welcome to Celadon Dept. Store! Take the stairs or elevator to browse every floor.']],
  TEXT_CELADONMART2F_CURRENT_FLOOR_SIGN: ['2F: Trainer’s Market', ['Top-tier Potions, Status Healers, and TMs for seasoned Copolla Trainers!']],
  TEXT_CELADONMART3F_CURRENT_FLOOR_SIGN: ['3F: TV Game Shop', ['Featuring the latest Copollaverse 16-bit cartridges and RPG classics!']],
  TEXT_CELADONMART4F_CURRENT_FLOOR_SIGN: ['4F: Wiseman Gifts', ['Evolution Stones and Copolla Dolls for your favorite partners!']],
  TEXT_CELADONMART5F_CURRENT_FLOOR_SIGN: ['5F: Drugstore', ['Vitamins and stat-boosting supplements for serious League challengers!']],
  TEXT_CELADONMARTROOF_CURRENT_FLOOR_SIGN: ['Rooftop Square', ['Enjoy the Celadon breeze and grab a chilled drink from the vending machines!']],
  TEXT_CELADONMARTELEVATOR: ['Dept. Store Elevator', ['Step over to the wall panel to select a floor.']],
  TEXT_CELADONMANSION1F_MANAGERS_SUITE_SIGN: ['Celadon Condominiums 1F', ['Manager’s Suite — Visitors welcome!']],
  TEXT_CELADONMANSION2F_MEETING_ROOM_SIGN: ['2F Meeting Room', ['Copollaverse Development Studio — Meeting in progress.']],
  TEXT_CELADONMANSION3F_DEV_ROOM_SIGN: ['3F Development Room', ['Copollamon All-Joe Version — Programming Team Headquarters!']],
  TEXT_CELADONMANSION3F_GAME_PROGRAM_PC: ['Programmer’s PC', ['It is the game program! Messing with it could bug out the whole Copolla region!']],
  TEXT_CELADONMANSION3F_PLAYING_GAME_PC: ['Designer’s PC', ['Someone is playtesting Copollamon right now!']],
  TEXT_CELADONMANSION3F_GAME_SCRIPT_PC: ['Writer’s PC', ['It’s the dialogue script! Better not spoil the ending!']],
  TEXT_CELADONMANSIONROOF_HOUSE_SIGN: ['I KNOW EVERYTHING!', ['An old notebook rests by the rooftop terrace door.']],
  TEXT_CINNABARLAB_PHOTO: ['Lab Founder Photo', ['A framed photo of Dr. Fuji, the original founder of Cinnabar Research Lab!']],
  TEXT_CINNABARLAB_MEETING_ROOM_SIGN: ['Meeting Room', ['West Wing: Copollamon Trade & Research Lounge.']],
  TEXT_CINNABARLAB_R_AND_D_SIGN: ['R-and-D Room', ['Center Wing: Move Testing & Metronome Research.']],
  TEXT_CINNABARLAB_TESTING_ROOM_SIGN: ['Testing Room', ['East Wing: Ancient Fossil Resurrection Chamber.']],
  TEXT_CINNABARLABMETRONOMEROOM_PC_KEYBOARD: ['Research Keyboard', ['Research logs on TM35 Metronome flicker across the terminal.']],
  TEXT_CINNABARLABMETRONOMEROOM_PC_MONITOR: ['Lab Monitor', ['Telemetry reads: "Fossil DNA extraction nominal."']],
  TEXT_CINNABARLABMETRONOMEROOM_AMBER_PIPE: ['Amber Conduit', ['Warm golden light pulses inside the specimen pipe.']],
  TEXT_POKEMONFANCLUB_SIGN_1: ['Fan Club Rules', ['Rule 1: Listen politely when someone brags about their favorite Copollamon!']],
  TEXT_POKEMONFANCLUB_SIGN_2: ['Fan Club Notice', ['Please refrain from shouting while Chairman Joe speaks about Rapidashjoe!']],
  TEXT_WARDENSHOUSE_DISPLAY_LEFT: ['Safari Specimen Case', ['Memorabilia from Safari Zone expeditions across Copolla!']],
  TEXT_WARDENSHOUSE_DISPLAY_RIGHT: ['Safari Photos', ['Snapshots of rare Kangaskhanjoe and Taurosjoe herds in the Safari Zone!']],
  TEXT_CERULEANTRASHEDHOUSE_WALL_HOLE: ['Wall Breach', ['Team Rocket blasted a hole straight through the back wall to escape!']],
};

function mapRoomTrainersToObjectEvents(roomId, spec) {
  const roomTrainers = Object.values(TRAINERS).filter((t) => t && t.interiorId === roomId);
  const objs = spec.objectEvents || [];
  const usedObjIdx = new Set();
  const assignments = new Map();

  const pickObj = (pred) => {
    for (let i = 0; i < objs.length; i++) {
      if (usedObjIdx.has(i)) continue;
      if (pred(objs[i])) {
        usedObjIdx.add(i);
        return objs[i];
      }
    }
    return null;
  };

  // Pass 1: exact trainerClass match for Gym Leaders, E4, Rocket grunts, Rival
  const classRules = [
    ['gym_pewter', (o) => o.trainerClass === 'OPP_BROCK'],
    ['gym_cerulean', (o) => o.trainerClass === 'OPP_MISTY'],
    ['gym_vermilion', (o) => o.trainerClass === 'OPP_LT_SURGE'],
    ['gym_celadon', (o) => o.trainerClass === 'OPP_ERIKA'],
    ['gym_fuchsia', (o) => o.trainerClass === 'OPP_KOGA'],
    ['gym_saffron', (o) => o.trainerClass === 'OPP_SABRINA'],
    ['gym_cinnabar', (o) => o.trainerClass === 'OPP_BLAINE'],
    ['gym_viridian', (o) => o.trainerClass === 'OPP_GIOVANNI'],
    ['e4_lorelei', (o) => o.trainerClass === 'OPP_LORELEI'],
    ['e4_bruno', (o) => o.trainerClass === 'OPP_BRUNO'],
    ['e4_agatha', (o) => o.trainerClass === 'OPP_AGATHA'],
    ['e4_lance', (o) => o.trainerClass === 'OPP_LANCE'],
    ['champion_rival', (o) => o.sprite === 'SPRITE_BLUE'],
    ['rival_lab', (o) => o.trainerClass === 'OPP_RIVAL1'],
    ['corner_poster_grunt', (o) => o.trainerClass === 'OPP_ROCKET'],
    ['cerulean_swimmer_1', (o) => o.trainerClass === 'OPP_SWIMMER'],
    ['karate_master', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId === 1],
    ['dojo_blackbelt_1', (o) => o.trainerClass === 'OPP_BLACKBELT' && o.trainerId !== 1],
    ['cinnabar_quiz_1', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 17],
    ['cinnabar_quiz_2', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 4 && o.x === 11],
    ['cinnabar_quiz_3', (o) => o.trainerClass === 'OPP_BURGLAR' && o.y === 8 && o.x === 11],
    ['cinnabar_jr', (o) => o.trainerClass === 'OPP_SUPER_NERD' && o.y === 8 && o.x === 3],
  ];

  for (const [tid, pred] of classRules) {
    const tr = roomTrainers.find((t) => t.id === tid);
    if (!tr) continue;
    const obj = pickObj(pred);
    if (obj) assignments.set(tid, obj);
  }

  // Pass 2: match remaining trainers (like *_jr) to remaining trainer objectEvents
  for (const tr of roomTrainers) {
    if (assignments.has(tr.id)) continue;
    const obj = pickObj((o) => Boolean(o.trainerClass)) || pickObj(() => false);
    if (obj) assignments.set(tr.id, obj);
  }

  return { roomTrainers, assignments, usedObjIdx };
}

export {
  GYM_META, CINNABAR_QUIZZES, BG_EVENT_DIALOGUES, mapRoomTrainersToObjectEvents,
};
