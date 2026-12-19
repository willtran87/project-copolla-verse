import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { NPC_LIST, STORY_NPCS, TRAINER_LIST } from '../data/trainers.js';
import { instantiateModel, preloadModel } from '../engine/assetLoader.js';
import './modelViewer.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

function resolveModelUrl(modelUrl) {
  if (!modelUrl) return '';
  return new URL(appUrl(modelUrl), window.location.origin).href;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCharacterName(str) {
  return String(str ?? '')
    .replace(/\{PLAYER\}/gi, 'Joe')
    .replace(/\{RIVAL\}/gi, 'Evil Joe');
}

function formatDims(vec) {
  if (!vec) return '—';
  return `${vec.x.toFixed(2)} × ${vec.y.toFixed(2)} × ${vec.z.toFixed(2)}`;
}

const LIGHTING_PRESETS = {
  studio: {
    label: 'Studio',
    hemiSky: 0xe0f2fe,
    hemiGround: 0x26324d,
    hemiIntensity: 1.15,
    keyColor: 0xfff5e0,
    keyIntensity: 1.85,
    keyPos: [3.2, 5.2, 4.0],
    fillColor: 0xbfd9ff,
    fillIntensity: 0.7,
    fillPos: [-3.5, 2.2, 2.6],
    rimColor: 0x7dd3fc,
    rimIntensity: 1.15,
    rimPos: [-2.0, 3.4, -4.0],
    exposure: 1.05,
  },
  overworld: {
    label: 'Overworld',
    hemiSky: 0xf0f9ff,
    hemiGround: 0x3b6e38,
    hemiIntensity: 1.08,
    keyColor: 0xfff5db,
    keyIntensity: 1.65,
    keyPos: [4.5, 7.0, 3.6],
    fillColor: 0xdbeafe,
    fillIntensity: 0.4,
    fillPos: [-3.0, 2.0, 2.0],
    rimColor: 0xfef3c7,
    rimIntensity: 0.55,
    rimPos: [-2.4, 3.0, -3.6],
    exposure: 1.08,
  },
  dramatic: {
    label: 'Dramatic',
    hemiSky: 0x475569,
    hemiGround: 0x090d16,
    hemiIntensity: 0.55,
    keyColor: 0xffedd5,
    keyIntensity: 2.35,
    keyPos: [2.8, 4.4, 2.6],
    fillColor: 0x38bdf8,
    fillIntensity: 0.45,
    fillPos: [-3.6, 1.4, 1.8],
    rimColor: 0xf97316,
    rimIntensity: 1.75,
    rimPos: [-1.8, 3.2, -3.8],
    exposure: 1.1,
  },
};

const BG_SWATCHES = [
  { id: 'slate', label: 'Slate Studio', hex: '#141c2f' },
  { id: 'charcoal', label: 'Dark Charcoal', hex: '#0d1117' },
  { id: 'sky', label: 'Sky Blue', hex: '#7fc8f8' },
  { id: 'light', label: 'Soft Light', hex: '#e2e8f0' },
];

const CATEGORY_COLORS = {
  Player: { bg: '#0284c7', text: '#e0f2fe' },
  Story: { bg: '#7c3aed', text: '#ede9fe' },
  Leader: { bg: '#d97706', text: '#fef3c7' },
  'Elite Four': { bg: '#9333ea', text: '#f3e8ff' },
  Service: { bg: '#059669', text: '#d1fae5' },
  Trainer: { bg: '#dc2626', text: '#fee2e2' },
};

const CATEGORIES = ['ALL', 'Player', 'Story', 'Leader', 'Elite Four', 'Service', 'Trainer'];

const NPC_MODELS = [
  {
    id: 'trainer',
    num: '01',
    name: 'Player Trainer (Joe)',
    category: 'Player',
    role: 'Playable Protagonist',
    modelUrl: '/models/trainer.glb',
    targetHeight: 1.58,
    desc: 'Playable hero character mesh used across the overworld, interiors, battle sidelines, and opening scenes.',
  },
  {
    id: 'prof_copolla',
    num: '02',
    name: 'Prof. Joe',
    category: 'Story',
    role: 'Copollamon Professor',
    modelUrl: '/models/npcs/prof_copolla.glb',
    targetHeight: 1.65,
    desc: 'Pallet Town Copollamon researcher in his signature lab coat. Also appears for the Cerulean homeowner.',
  },
  {
    id: 'rival',
    num: '03',
    name: 'Evil Joe (Rival)',
    category: 'Story',
    role: 'Rival & Champion',
    modelUrl: '/models/npcs/rival.glb',
    targetHeight: 1.6,
    desc: 'Recurring rival encountered from Prof. Joe’s Lab, Nugget Bridge, S.S. Anne, Silph Co., and Indigo League.',
  },
  {
    id: 'mart_clerk',
    num: '04',
    name: 'Clerk Joe',
    category: 'Service',
    role: 'Shop & Service NPC',
    modelUrl: '/models/npcs/mart_clerk.glb',
    targetHeight: 1.58,
    desc: 'Counter attendant rig used for Joe-Mart clerks, Mart Sample Joe, Bike Shop Owner Joe, and Dept. Store clerks.',
  },
  {
    id: 'trainer_scout',
    num: '05',
    name: 'Trainer Scout',
    category: 'Trainer',
    role: 'Jr. Trainers & Gym Guides',
    modelUrl: '/models/npcs/trainer_scout.glb',
    targetHeight: 1.58,
    desc: 'Classic scout rig used for male Jr. Trainers across Copolla Gyms and Route 6, Trader Joe, and Gym Guide Joe.',
  },
  {
    id: 'gym_leader_draco',
    num: '06',
    name: 'Gym Leader Draco',
    category: 'Leader',
    role: 'Legacy Heavy Rig',
    modelUrl: '/models/npcs/gym_leader_draco.glb',
    targetHeight: 1.66,
    desc: 'Commanding legacy leader rig preserved for model viewer reference and fallback support.',
  },
  {
    id: 'gym_leader_flora',
    num: '07',
    name: 'Gym Leader Flora',
    category: 'Leader',
    role: 'Legacy Agile Rig',
    modelUrl: '/models/npcs/gym_leader_flora.glb',
    targetHeight: 1.6,
    desc: 'Graceful legacy leader rig preserved for model viewer reference and fallback support.',
  },
  {
    id: 'gym_leader_volt',
    num: '08',
    name: 'Gym Leader Volt',
    category: 'Leader',
    role: 'Legacy Striker Rig',
    modelUrl: '/models/npcs/gym_leader_volt.glb',
    targetHeight: 1.65,
    desc: 'Veteran legacy battle leader rig preserved for model viewer reference and fallback support.',
  },
  {
    id: 'nurse_joe',
    num: '09',
    name: 'Nurse Joe',
    category: 'Service',
    role: 'Joe-Center Healer',
    modelUrl: '/models/npcs/nurse_joe.glb',
    targetHeight: 1.58,
    desc: 'Pink-smocked Joe-Center clinic healer with red Joeball nurse cap, stationed at every Copolla Joe-Center and Indigo Lobby.',
  },
  {
    id: 'mama_joe',
    num: '10',
    name: 'Mama Joe',
    category: 'Story',
    role: 'Pallet Mom & Daycare Host',
    modelUrl: '/models/npcs/mama_joe.glb',
    targetHeight: 1.58,
    desc: 'Warm cardigan-and-apron caretaker rig used for Mama Joe in Pallet Town, Daycare Joe, and the Lavender volunteer.',
  },
  {
    id: 'daisy_joe',
    num: '11',
    name: 'Daisy Joe',
    category: 'Story',
    role: 'Town Map Giver',
    modelUrl: '/models/npcs/daisy_joe.glb',
    targetHeight: 1.58,
    desc: 'Stylish pastel sweater-vest neighbor in the Rival’s house who gifts the Copolla Town Map.',
  },
  {
    id: 'bill_joe',
    num: '12',
    name: 'Bill Joe',
    category: 'Story',
    role: 'Joemaniac Inventor',
    modelUrl: '/models/npcs/bill_joe.glb',
    targetHeight: 1.6,
    desc: 'Outdoorsy green-vested PC Storage System creator at Route 25’s Sea Cottage who awards the S.S. Ticket.',
  },
  {
    id: 'mr_fuji',
    num: '13',
    name: 'Mr. Fuji Joe',
    category: 'Story',
    role: 'Tower Elder & Chairman',
    modelUrl: '/models/npcs/mr_fuji.glb',
    targetHeight: 1.62,
    desc: 'Silver-haired elder in a warm cardigan vest and tunic; used for Mr. Fuji Joe, Viridian Old Man, and Fan Club Chairman.',
  },
  {
    id: 'captain_joe',
    num: '14',
    name: 'S.S. Anne Captain Joe',
    category: 'Story',
    role: 'Luxury Liner Captain',
    modelUrl: '/models/npcs/captain_joe.glb',
    targetHeight: 1.64,
    desc: 'Double-breasted navy coat and gold-braided peaked captain’s cap aboard the S.S. Anne in Vermilion Harbor.',
  },
  {
    id: 'gate_guard',
    num: '15',
    name: 'Gate Guard Joe',
    category: 'Service',
    role: 'Copolla Gate & Badge Guard',
    modelUrl: '/models/npcs/gate_guard.glb',
    targetHeight: 1.63,
    desc: 'Crisp navy security uniform and peaked badge cap for Saffron Gate, Pewter Guide, Cerulean Cave, and Route 23 guards.',
  },
  {
    id: 'fishing_guru',
    num: '16',
    name: 'Fishing Guru Joe',
    category: 'Story',
    role: 'Fishing Guru & Fisher',
    modelUrl: '/models/npcs/fishing_guru.glb',
    targetHeight: 1.62,
    desc: 'Wide-brim lure hat, multi-pocket olive tackle vest, and waders for Copolla’s Rod Gurus and Fisher Ned Joe.',
  },
  {
    id: 'brock_joe',
    num: '17',
    name: 'Brock Joe',
    category: 'Leader',
    role: 'Pewter Gym Leader',
    modelUrl: '/models/npcs/brock_joe.glb',
    targetHeight: 1.65,
    desc: 'Rock-solid Pewter Gym Leader in an olive trail jacket over an orange tee; awards the Boulder Badge.',
  },
  {
    id: 'misty_joe',
    num: '18',
    name: 'Misty Joe',
    category: 'Leader',
    role: 'Cerulean Gym Leader',
    modelUrl: '/models/npcs/misty_joe.glb',
    targetHeight: 1.58,
    desc: 'Cerulean Gym’s Water-type specialist with bright ginger hair, yellow crop top, red suspenders, and denim shorts.',
  },
  {
    id: 'lt_surge_joe',
    num: '19',
    name: 'Lt. Surge Joe',
    category: 'Leader',
    role: 'Vermilion Gym Leader',
    modelUrl: '/models/npcs/lt_surge_joe.glb',
    targetHeight: 1.68,
    desc: 'Towering Vermilion Gym Electric Leader in military olive fatigues, dog-tags, and combat boots.',
  },
  {
    id: 'erika_joe',
    num: '20',
    name: 'Erika Joe',
    category: 'Leader',
    role: 'Celadon Gym Leader',
    modelUrl: '/models/npcs/erika_joe.glb',
    targetHeight: 1.58,
    desc: 'Serene Celadon Gym Grass Leader in an emerald-and-cream furisode kimono with a red-and-gold obi sash.',
  },
  {
    id: 'koga_joe',
    num: '21',
    name: 'Koga Joe',
    category: 'Leader',
    role: 'Fuchsia Gym Leader',
    modelUrl: '/models/npcs/koga_joe.glb',
    targetHeight: 1.64,
    desc: 'Fuchsia Gym’s Poison ninja master in a dark purple shinobi gi, lavender scarf wrap, and crimson sash.',
  },
  {
    id: 'sabrina_joe',
    num: '22',
    name: 'Sabrina Joe',
    category: 'Leader',
    role: 'Saffron Gym Leader',
    modelUrl: '/models/npcs/sabrina_joe.glb',
    targetHeight: 1.6,
    desc: 'Saffron Gym’s Psychic master with sleek dark indigo hair, twin hair ornaments, and crimson-and-black attire.',
  },
  {
    id: 'blaine_joe',
    num: '23',
    name: 'Blaine Joe',
    category: 'Leader',
    role: 'Cinnabar Gym Leader',
    modelUrl: '/models/npcs/blaine_joe.glb',
    targetHeight: 1.62,
    desc: 'Cinnabar Gym’s eccentric Fire-type quizmaster in an explorer hat, white lab coat, and burgundy vest.',
  },
  {
    id: 'giovanni_joe',
    num: '24',
    name: 'Giovanni Joe',
    category: 'Leader',
    role: 'Rocket Boss & Viridian Leader',
    modelUrl: '/models/npcs/giovanni_joe.glb',
    targetHeight: 1.66,
    desc: 'Tailored charcoal-and-crimson Team Rocket Boss suit for Rocket Hideout, Silph Co., and Viridian Gym.',
  },
  {
    id: 'lorelei_joe',
    num: '25',
    name: 'Lorelei Joe',
    category: 'Elite Four',
    role: 'Elite Four · Ice Master',
    modelUrl: '/models/npcs/lorelei_joe.glb',
    targetHeight: 1.62,
    desc: 'First member of Indigo League’s Elite Four with long wine-red hair, white blouse, ice-violet blazer, and tall boots.',
  },
  {
    id: 'bruno_joe',
    num: '26',
    name: 'Bruno Joe',
    category: 'Elite Four',
    role: 'Elite Four · Fighting Master',
    modelUrl: '/models/npcs/bruno_joe.glb',
    targetHeight: 1.68,
    desc: 'Towering Fighting-type Elite Four powerhouse in a sleeveless charcoal martial gi and black belt sash.',
  },
  {
    id: 'agatha_joe',
    num: '27',
    name: 'Agatha Joe',
    category: 'Elite Four',
    role: 'Elite Four · Ghost Master',
    modelUrl: '/models/npcs/agatha_joe.glb',
    targetHeight: 1.58,
    desc: 'Veteran Ghost-type Elite Four elder in a regal violet high-collar cloak dress and gold brooch.',
  },
  {
    id: 'lance_joe',
    num: '28',
    name: 'Lance Joe',
    category: 'Elite Four',
    role: 'Elite Four · Dragon Master',
    modelUrl: '/models/npcs/lance_joe.glb',
    targetHeight: 1.67,
    desc: 'Dragon-taming head of the Elite Four with spiky crimson hair, midnight-navy armor trim, and crimson-lined cape.',
  },
  {
    id: 'scientist_joe',
    num: '29',
    name: 'Scientist Joe',
    category: 'Service',
    role: 'Silph President & Researchers',
    modelUrl: '/models/npcs/scientist_joe.glb',
    targetHeight: 1.62,
    desc: 'Lab coat and clipboard ID rig shared by Silph President Joe, Prof. Joe’s Aide, Cinnabar Lab, and Pewter Museum.',
  },
  {
    id: 'safari_warden',
    num: '30',
    name: 'Safari Warden Joe',
    category: 'Story',
    role: 'Safari Warden & Attendant',
    modelUrl: '/models/npcs/safari_warden.glb',
    targetHeight: 1.63,
    desc: 'Tan pith helmet and khaki safari tunic for Fuchsia’s Safari Warden and the Safari Secret House Attendant.',
  },
  {
    id: 'rocket_grunt',
    num: '31',
    name: 'Team Rocket Grunt Joe',
    category: 'Trainer',
    role: 'Team Rocket',
    modelUrl: '/models/npcs/rocket_grunt.glb',
    targetHeight: 1.6,
    desc: 'Black peaked cap and tactical uniform emblazoned with Team Rocket’s crimson “R” crest across Mt. Moon, Hideout, Tower, and Silph Co.',
  },
  {
    id: 'bug_catcher',
    num: '32',
    name: 'Bug Catcher Joe',
    category: 'Trainer',
    role: 'Bug Catcher',
    modelUrl: '/models/npcs/bug_catcher.glb',
    targetHeight: 1.52,
    desc: 'Youthful Viridian Forest and Nugget Bridge trainer in a wide-brim straw sun hat, camp shirt, shorts, and backpack.',
  },
  {
    id: 'lass_joe',
    num: '33',
    name: 'Lass Joe',
    category: 'Trainer',
    role: 'Lass, Beauty & Female Jr.',
    modelUrl: '/models/npcs/lass_joe.glb',
    targetHeight: 1.55,
    desc: 'Sailor-collar blouse with red neckerchief and pleated navy skirt for Lass Janice, Fly Girl, and female Gym challengers.',
  },
  {
    id: 'hiker_joe',
    num: '34',
    name: 'Hiker Joe',
    category: 'Trainer',
    role: 'Mountain Hiker',
    modelUrl: '/models/npcs/hiker_joe.glb',
    targetHeight: 1.65,
    desc: 'Rugged Route 9 mountaineer in a knit cap, red flannel shirt, brown suspenders, utility pack, and heavy hiking boots.',
  },
  {
    id: 'biker_joe',
    num: '35',
    name: 'Biker Joe',
    category: 'Trainer',
    role: 'Cycling Road Biker',
    modelUrl: '/models/npcs/biker_joe.glb',
    targetHeight: 1.64,
    desc: 'Route 17 Cycling Road tough guy with a dark pompadour, forehead shades, studded leather vest, and motorcycle boots.',
  },
  {
    id: 'swimmer_joe',
    num: '36',
    name: 'Swimmer Joe',
    category: 'Trainer',
    role: 'Gym Swimmer',
    modelUrl: '/models/npcs/swimmer_joe.glb',
    targetHeight: 1.6,
    desc: 'Cerulean Gym aquatic challenger wearing forehead swim goggles, cyan swim vest, and blue trunks.',
  },
  {
    id: 'channeler_joe',
    num: '37',
    name: 'Channeler Joe',
    category: 'Trainer',
    role: 'Copollamon Tower Channeler',
    modelUrl: '/models/npcs/channeler_joe.glb',
    targetHeight: 1.58,
    desc: 'Lavender Tower mystic in flowing dark hair, white shrine headband, prayer beads, and purple-and-white kimono robe.',
  },
  {
    id: 'blackbelt_joe',
    num: '38',
    name: 'Blackbelt Joe',
    category: 'Trainer',
    role: 'Fighting Dojo Karate Master',
    modelUrl: '/models/npcs/blackbelt_joe.glb',
    targetHeight: 1.64,
    desc: 'Saffron Fighting Dojo master in a crimson martial headband, sleeveless white karate gi, and black belt sash.',
  },
  {
    id: 'burglar_joe',
    num: '39',
    name: 'Burglar Joe',
    category: 'Trainer',
    role: 'Cinnabar Gym Burglar',
    modelUrl: '/models/npcs/burglar_joe.glb',
    targetHeight: 1.59,
    desc: 'Sneaky Cinnabar Gym quiz challenger in a dark knit hood, striped sweater, utility vest, and loot pack.',
  },
  {
    id: 'super_nerd',
    num: '40',
    name: 'Super Nerd Joe',
    category: 'Trainer',
    role: 'Fossil & Quiz Super Nerd',
    modelUrl: '/models/npcs/super_nerd.glb',
    targetHeight: 1.58,
    desc: 'Glasses, pocket-protector vest, and high-waisted slacks for Mt. Moon’s Miguel Joe and Cinnabar Quiz nerds.',
  },
  {
    id: 'cooltrainer_joe',
    num: '41',
    name: 'Cooltrainer Joe',
    category: 'Trainer',
    role: 'Ace Cooltrainer & Dealer',
    modelUrl: '/models/npcs/cooltrainer_joe.glb',
    targetHeight: 1.62,
    desc: 'Sleek crimson-and-black track jacket ace rig used for Route 23 & Victory Road Cooltrainers and Dealer Joe.',
  },
  {
    id: 'sailor_joe',
    num: '42',
    name: 'Sailor Joe',
    category: 'Trainer',
    role: 'S.S. Anne & Dock Sailor',
    modelUrl: '/models/npcs/sailor_joe.glb',
    targetHeight: 1.62,
    desc: 'Navy-striped sailor uniform and cap for S.S. Anne deck hands and sea-route Sailors.',
  },
  {
    id: 'gentleman_joe',
    num: '43',
    name: 'Gentleman Joe',
    category: 'Trainer',
    role: 'S.S. Anne Gentleman',
    modelUrl: '/models/npcs/gentleman_joe.glb',
    targetHeight: 1.68,
    desc: 'Tailored suit, cravat, and cane for refined S.S. Anne and Copolla Gentlemen.',
  },
  {
    id: 'beauty_joe',
    num: '44',
    name: 'Beauty Joe',
    category: 'Trainer',
    role: 'Seaside Beauty',
    modelUrl: '/models/npcs/beauty_joe.glb',
    targetHeight: 1.62,
    desc: 'Elegant sundress-and-hat Beauty rig for Cerulean, Route 19/20/25 and Seafoam shore trainers.',
  },
  {
    id: 'juggler_joe',
    num: '45',
    name: 'Juggler Joe',
    category: 'Trainer',
    role: 'Circus Juggler',
    modelUrl: '/models/npcs/juggler_joe.glb',
    targetHeight: 1.6,
    desc: 'Colorful jester-style performer outfit used by Silph and Fuchsia Gym Jugglers.',
  },
  {
    id: 'psychic_joe',
    num: '46',
    name: 'Psychic Joe',
    category: 'Trainer',
    role: 'Saffron Psychic',
    modelUrl: '/models/npcs/psychic_joe.glb',
    targetHeight: 1.58,
    desc: 'Mystic robe and headband Psychic rig for Saffron Gym and Fuchsia Psychic trainers.',
  },
  {
    id: 'rocker_joe',
    num: '47',
    name: 'Rocker Joe',
    category: 'Trainer',
    role: 'Power Plant Rocker',
    modelUrl: '/models/npcs/rocker_joe.glb',
    targetHeight: 1.62,
    desc: 'Leather-jacket, spiked-hair Rocker rig for Vermilion Gym and Power Plant.',
  },
  {
    id: 'gambler_joe',
    num: '48',
    name: 'Gambler Joe',
    category: 'Trainer',
    role: 'Route Gambler',
    modelUrl: '/models/npcs/gambler_joe.glb',
    targetHeight: 1.62,
    desc: 'Card-sharp vest and visor Gambler rig for Route 11 and Game Corner-area trainers.',
  },
  {
    id: 'cue_ball_joe',
    num: '49',
    name: 'Cue Ball Joe',
    category: 'Trainer',
    role: 'Cycling Road Cue Ball',
    modelUrl: '/models/npcs/cue_ball_joe.glb',
    targetHeight: 1.7,
    desc: 'Bald, muscle-tank bruiser Cue Ball rig for Routes 16-17 and Celadon.',
  },
  {
    id: 'tamer_joe',
    num: '50',
    name: 'Tamer Joe',
    category: 'Trainer',
    role: 'Fuchsia Tamer',
    modelUrl: '/models/npcs/tamer_joe.glb',
    targetHeight: 1.64,
    desc: 'Safari-style beast Tamer rig for Fuchsia Gym and Safari Zone challengers.',
  },
  {
    id: 'bird_keeper_joe',
    num: '51',
    name: 'Bird Keeper Joe',
    category: 'Trainer',
    role: 'Aviary Bird Keeper',
    modelUrl: '/models/npcs/bird_keeper_joe.glb',
    targetHeight: 1.6,
    desc: 'Feathered-cap Bird Keeper rig for Routes 13-15, 18 and Fuchsia Gym.',
  },
  {
    id: 'camper_joe',
    num: '52',
    name: 'Camper Joe',
    category: 'Trainer',
    role: 'Boy Camper (Jr. Trainer M)',
    modelUrl: '/models/npcs/camper_joe.glb',
    targetHeight: 1.45,
    desc: 'Scout-hat, shorts, and backpack Camper rig for Jr. Trainer M trainers.',
  },
  {
    id: 'picnicker_joe',
    num: '53',
    name: 'Picnicker Joe',
    category: 'Trainer',
    role: 'Girl Picnicker (Jr. Trainer F)',
    modelUrl: '/models/npcs/picnicker_joe.glb',
    targetHeight: 1.45,
    desc: 'Ponytail and picnic-dress Picnicker rig for Jr. Trainer F trainers.',
  },
  {
    id: 'pokemaniac_joe',
    num: '54',
    name: 'Joemaniac Joe',
    category: 'Trainer',
    role: 'Cerulean Cave Joemaniac',
    modelUrl: '/models/npcs/pokemaniac_joe.glb',
    targetHeight: 1.6,
    desc: 'Round-glasses, collector-backpack Joemaniac rig for Cerulean Cave and routes.',
  },
  {
    id: 'youngster_joe',
    num: '55',
    name: 'Youngster Joe',
    category: 'Trainer',
    role: 'Shorts-Wearing Youngster',
    modelUrl: '/models/npcs/youngster_joe.glb',
    targetHeight: 1.42,
    desc: 'Classic cap-and-shorts Youngster rig for Mt. Moon and early routes.',
  },
  {
    id: 'silph_president',
    num: '56',
    name: 'Silph President Joe',
    category: 'Story',
    role: 'Silph Co. President',
    modelUrl: '/models/npcs/silph_president.glb',
    targetHeight: 1.66,
    desc: 'Executive suit Silph Co. President, rescued from Team Rocket in Saffron.',
  },
  {
    id: 'copycat_joe',
    num: '57',
    name: 'Copycat Joe',
    category: 'Story',
    role: 'Saffron Copycat',
    modelUrl: '/models/npcs/copycat_joe.glb',
    targetHeight: 1.6,
    desc: 'Mimic-costume Copycat girl rig from Saffron City, owner of the Joe Doll.',
  },
];

const NPC_BY_ID = Object.fromEntries(NPC_MODELS.map((m) => [m.id, m]));

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap',
];

function computeModelDiagnostics(inst, rawEntry) {
  let meshCount = 0;
  let triangleCount = 0;
  let vertexCount = 0;
  const materialSet = new Set();
  const textureSet = new Set();
  const boneSet = new Set();

  inst.model.traverse((obj) => {
    if (obj.isBone) boneSet.add(obj);
    if (!obj.isMesh) return;
    meshCount += 1;
    const geo = obj.geometry;
    if (geo) {
      const posAttr = geo.getAttribute('position');
      if (posAttr) vertexCount += posAttr.count;
      if (geo.index) triangleCount += Math.floor(geo.index.count / 3);
      else if (posAttr) triangleCount += Math.floor(posAttr.count / 3);
    }
    if (obj.isSkinnedMesh && obj.skeleton?.bones) {
      for (const bone of obj.skeleton.bones) {
        if (bone) boneSet.add(bone);
      }
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      materialSet.add(mat);
      for (const key of TEXTURE_KEYS) {
        if (mat[key]) textureSet.add(mat[key]);
      }
    }
  });

  inst.root.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(inst.root);
  const scaledSize = new THREE.Vector3();
  if (!scaledBox.isEmpty()) scaledBox.getSize(scaledSize);

  return {
    meshCount,
    triangleCount,
    vertexCount,
    materialCount: materialSet.size,
    textureCount: textureSet.size,
    boneCount: boneSet.size,
    rawSize: rawEntry?.rawSize ? rawEntry.rawSize.clone() : null,
    scaledSize,
    scaledBox,
  };
}

function collectModelUsages(modelUrl) {
  const npcs = [];
  const stories = [];
  const trainers = [];

  for (const n of NPC_LIST || []) {
    if (n?.modelUrl === modelUrl) {
      npcs.push({
        id: n.id,
        name: formatCharacterName(n.name || n.id),
        role: n.title || n.role || 'NPC',
        interiorId: n.interiorId || null,
      });
    }
  }

  for (const s of STORY_NPCS || []) {
    if (s?.modelUrl === modelUrl) {
      stories.push({
        id: s.id,
        name: formatCharacterName(s.name || s.id),
        role: s.title || s.zone || 'Story NPC',
        interiorId: s.interiorId || null,
      });
    }
  }

  for (const t of TRAINER_LIST || []) {
    const resolved = t?.modelUrl || (t?.isGymLeader ? '/models/npcs/gym_leader_draco.glb' : '/models/npcs/trainer_scout.glb');
    if (resolved === modelUrl) {
      trainers.push({
        id: t.id,
        name: formatCharacterName(t.name || t.id),
        role: t.zone || t.title || (t.isGymLeader ? 'Gym Leader' : 'Trainer'),
        interiorId: t.interiorId || null,
      });
    }
  }

  return { npcs, stories, trainers };
}

class NpcDevViewer {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.searchQuery = '';
    this.categoryFilter = 'ALL';
    this.selectedId = NPC_MODELS[0].id;
    this.scaleMode = 'game';
    this.lightingPreset = 'studio';
    this.bgId = 'slate';
    this.showGrid = true;
    this.showAxes = false;
    this.showBounds = false;
    this.wireframe = false;
    this.autoRotate = false;
    this.paused = false;
    this.inspectorOpen = true;

    this.activeClipName = 'Idle';
    this.currentModel = null;
    this.currentDiagnostics = null;
    this.currentBox = new THREE.Box3(new THREE.Vector3(-0.4, 0, -0.4), new THREE.Vector3(0.4, 1.6, 0.4));
    this.wireframeOriginals = new Map();
    this._loadToken = 0;

    this._buildShell();
    this._initThree();
    this._bindEvents();

    const reqNpc = new URLSearchParams(window.location.search).get('npc');
    const initialId = reqNpc && NPC_BY_ID[reqNpc] ? reqNpc : NPC_MODELS[0].id;
    this.selectModel(initialId);
    this._animate();
  }

  _buildShell() {
    this.rootEl.innerHTML = `
      <aside class="mv-sidebar">
        <div class="mv-sidebar-header">
          <div class="mv-title-row">
            <div class="mv-title-group">
              <h1 class="mv-title">NPCs &amp; Characters</h1>
              <span class="mv-dev-badge">DEV</span>
            </div>
            <a class="mv-back-link" href="${escapeHtml(appUrl(''))}">← Game</a>
          </div>
          <div class="mv-sub-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/'))}">Dev Hub</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/items/'))}">Items ↗</a>
              <a class="mv-back-link" href="${escapeHtml(appUrl('dev/badges/'))}">Badges ↗</a>
            </div>
            <span id="nv-count">${NPC_MODELS.length} / ${NPC_MODELS.length}</span>
          </div>
        </div>

        <div class="mv-filters">
          <input
            id="nv-search"
            class="mv-input"
            type="search"
            placeholder="Search character or role..."
            autocomplete="off"
          />
          <select id="nv-cat-filter" class="mv-select" aria-label="Filter by category">
            ${CATEGORIES.map(
              (c) =>
                `<option value="${escapeHtml(c)}">${c === 'ALL' ? `All Categories (${NPC_MODELS.length})` : escapeHtml(c)}</option>`
            ).join('')}
          </select>
        </div>

        <div id="nv-list" class="mv-list" role="listbox" aria-label="NPC 3D models"></div>
      </aside>

      <main id="nv-stage" class="mv-stage">
        <canvas id="nv-canvas" class="mv-canvas"></canvas>

        <div class="mv-hud-top">
          <div class="mv-hud-card">
            <div class="mv-hud-title">
              <span id="nv-hud-num" class="mv-hud-num">#01</span>
              <span id="nv-hud-name" class="mv-hud-name">Player Trainer</span>
              <span id="nv-hud-id" class="mv-hud-id">trainer</span>
            </div>
            <div id="nv-hud-cat" class="mv-hud-types"></div>
          </div>

          <div class="mv-hud-actions">
            <span id="nv-status" class="mv-status-badge is-loading">Loading…</span>
            <select id="nv-select" class="mv-select mv-species-select" aria-label="Select NPC model">
              ${NPC_MODELS.map(
                (m) => `<option value="${escapeHtml(m.id)}">#${escapeHtml(m.num)} ${escapeHtml(m.name)}</option>`
              ).join('')}
            </select>
            <button id="nv-prev-btn" class="mv-btn" type="button" title="Previous (ArrowLeft / [)">◀ Prev</button>
            <button id="nv-next-btn" class="mv-btn" type="button" title="Next (ArrowRight / ])">Next ▶</button>
            <button id="nv-inspector-toggle" class="mv-btn active" type="button">Inspector</button>
          </div>
        </div>

        <div class="mv-hud-bottom">
          <div class="mv-hint" style="position:static;flex:1 0 100%;order:-1;margin-bottom:2px;">Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · Space: Auto-Rotate · R: Reset Camera · W: Wireframe · 1–4: Clips</div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">Anim</span>
            <div id="nv-clip-buttons" class="mv-btn-row"></div>
            <button id="nv-pause-btn" class="mv-btn" type="button">Pause</button>
          </div>
          <div class="mv-bar-group">
            <span class="mv-bar-label">View</span>
            <button class="mv-btn" type="button" data-cam-preset="reset">Reset</button>
            <button class="mv-btn" type="button" data-cam-preset="front">Front</button>
            <button class="mv-btn" type="button" data-cam-preset="side">Side</button>
            <button class="mv-btn" type="button" data-cam-preset="back">Back</button>
            <button class="mv-btn" type="button" data-cam-preset="top">Top</button>
            <button id="nv-autorotate-btn" class="mv-btn" type="button">Auto-Rotate</button>
          </div>
        </div>
      </main>

      <aside id="nv-inspector" class="mv-inspector"></aside>
    `;

    this.els = {
      count: this.rootEl.querySelector('#nv-count'),
      search: this.rootEl.querySelector('#nv-search'),
      catFilter: this.rootEl.querySelector('#nv-cat-filter'),
      list: this.rootEl.querySelector('#nv-list'),
      stage: this.rootEl.querySelector('#nv-stage'),
      canvas: this.rootEl.querySelector('#nv-canvas'),
      hudNum: this.rootEl.querySelector('#nv-hud-num'),
      hudName: this.rootEl.querySelector('#nv-hud-name'),
      hudId: this.rootEl.querySelector('#nv-hud-id'),
      hudCat: this.rootEl.querySelector('#nv-hud-cat'),
      status: this.rootEl.querySelector('#nv-status'),
      modelSelect: this.rootEl.querySelector('#nv-select'),
      prevBtn: this.rootEl.querySelector('#nv-prev-btn'),
      nextBtn: this.rootEl.querySelector('#nv-next-btn'),
      inspectorToggle: this.rootEl.querySelector('#nv-inspector-toggle'),
      clipButtons: this.rootEl.querySelector('#nv-clip-buttons'),
      pauseBtn: this.rootEl.querySelector('#nv-pause-btn'),
      autoRotateBtn: this.rootEl.querySelector('#nv-autorotate-btn'),
      inspector: this.rootEl.querySelector('#nv-inspector'),
    };
  }

  _initThree() {
    const { stage, canvas } = this.els;
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#141c2f');

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    this.camera.position.set(1.6, 1.4, 2.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 16;
    this.controls.autoRotateSpeed = 2.2;
    this.controls.target.set(0, 0.8, 0);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x26324d, 1.15);
    this.keyLight = new THREE.DirectionalLight(0xfff5e0, 1.85);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 25;
    const sb = 3.2;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0xbfd9ff, 0.7);
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);

    this.scene.add(this.hemiLight, this.keyLight, this.fillLight, this.rimLight);
    this._applyLightingPreset(this.lightingPreset);

    this.gridHelper = new THREE.GridHelper(6, 12, 0x475569, 0x1e293b);
    this.scene.add(this.gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 48),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    this.axesHelper = new THREE.AxesHelper(1.2);
    this.axesHelper.visible = this.showAxes;
    this.scene.add(this.axesHelper);

    this.boundsHelper = new THREE.Box3Helper(this.currentBox, 0x38bdf8);
    this.boundsHelper.visible = this.showBounds;
    this.scene.add(this.boundsHelper);

    this.resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(stage);

    this.clock = new THREE.Clock();
  }

  _bindEvents() {
    this.els.search.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this._renderSidebar();
    });

    this.els.catFilter.addEventListener('change', (e) => {
      this.categoryFilter = e.target.value;
      this._renderSidebar();
    });

    this.els.list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-npc-id]');
      if (!btn) return;
      this.selectModel(btn.dataset.npcId);
    });

    this.els.modelSelect.addEventListener('change', (e) => {
      this.selectModel(e.target.value);
    });

    this.els.prevBtn.addEventListener('click', () => this._stepModel(-1));
    this.els.nextBtn.addEventListener('click', () => this._stepModel(1));

    this.els.inspectorToggle.addEventListener('click', () => {
      this.inspectorOpen = !this.inspectorOpen;
      this.rootEl.classList.toggle('inspector-collapsed', !this.inspectorOpen);
      this.els.inspectorToggle.classList.toggle('active', this.inspectorOpen);
    });

    this.els.pauseBtn.addEventListener('click', () => {
      this.paused = !this.paused;
      this.els.pauseBtn.classList.toggle('active', this.paused);
      this.els.pauseBtn.textContent = this.paused ? 'Resume' : 'Pause';
    });

    this.els.autoRotateBtn.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      this.els.autoRotateBtn.classList.toggle('active', this.autoRotate);
    });

    this.rootEl.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyCameraPreset(btn.dataset.camPreset);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'BracketLeft') {
        e.preventDefault();
        this._stepModel(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'BracketRight') {
        e.preventDefault();
        this._stepModel(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.els.autoRotateBtn.click();
      } else if (e.code === 'KeyR') {
        this._applyCameraPreset('reset');
      } else if (e.code === 'KeyW') {
        this.wireframe = !this.wireframe;
        this._applyWireframeState(this.currentModel);
        this._renderInspector();
      } else if (/^Digit[1-9]$/.test(e.code)) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        const clips = this.currentModel?.clips || [];
        if (clips[idx]) this._playClip(clips[idx]);
      }
    });
  }

  _getFilteredModels() {
    const q = this.searchQuery.trim().toLowerCase();
    return NPC_MODELS.filter((m) => {
      if (this.categoryFilter !== 'ALL' && m.category !== this.categoryFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }

  _renderSidebar() {
    const filtered = this._getFilteredModels();
    this.els.count.textContent = `${filtered.length} / ${NPC_MODELS.length}`;
    if (filtered.length === 0) {
      this.els.list.innerHTML = `<div class="mv-empty">No character models match "${escapeHtml(this.searchQuery)}".</div>`;
      return;
    }

    this.els.list.innerHTML = filtered
      .map((m) => {
        const cc = CATEGORY_COLORS[m.category] || { bg: '#334155', text: '#e2e8f0' };
        return `
          <button
            type="button"
            class="mv-item${m.id === this.selectedId ? ' active' : ''}"
            data-npc-id="${escapeHtml(m.id)}"
          >
            <span class="mv-item-num">#${escapeHtml(m.num)}</span>
            <span class="mv-item-main">
              <span class="mv-item-name">${escapeHtml(m.name)}</span>
              <span class="mv-item-id">${escapeHtml(m.role)}</span>
            </span>
            <span class="mv-item-types">
              <span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(m.category)}</span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  _stepModel(delta) {
    const list = this._getFilteredModels();
    const pool = list.length > 0 ? list : NPC_MODELS;
    const idx = pool.findIndex((m) => m.id === this.selectedId);
    const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
    this.selectModel(pool[nextIdx].id);
  }

  selectModel(id) {
    const m = NPC_BY_ID[id] || NPC_MODELS[0];
    this.selectedId = m.id;

    const cc = CATEGORY_COLORS[m.category] || { bg: '#334155', text: '#e2e8f0' };
    document.title = `#${m.num} ${m.name} — Copollamon NPC Viewer`;
    this.els.hudNum.textContent = `#${m.num}`;
    this.els.hudName.textContent = m.name;
    this.els.hudId.textContent = m.id;
    this.els.hudCat.innerHTML = `<span class="mv-type-pill" style="background:${cc.bg};color:${cc.text}">${escapeHtml(m.category)}</span>`;
    this.els.modelSelect.value = m.id;

    this._renderSidebar();
    this._loadActiveModel();

    const url = new URL(window.location.href);
    url.searchParams.set('npc', m.id);
    window.history.replaceState(null, '', url);
  }

  _setStatus(text, tone) {
    this.els.status.textContent = text;
    this.els.status.className = `mv-status-badge ${tone}`;
  }

  _restoreWireframeOriginals() {
    for (const [mat, orig] of this.wireframeOriginals.entries()) {
      if (mat && 'wireframe' in mat) mat.wireframe = orig;
    }
    this.wireframeOriginals.clear();
  }

  _applyWireframeState(modelObj) {
    this._restoreWireframeOriginals();
    if (!modelObj || !this.wireframe) return;
    modelObj.model.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || !('wireframe' in mat)) continue;
        if (!this.wireframeOriginals.has(mat)) {
          this.wireframeOriginals.set(mat, Boolean(mat.wireframe));
        }
        mat.wireframe = true;
      }
    });
  }

  async _loadActiveModel() {
    const m = NPC_BY_ID[this.selectedId];
    if (!m) return;

    const token = ++this._loadToken;
    if (this.currentModel) {
      this._restoreWireframeOriginals();
      this.scene.remove(this.currentModel.root);
      this.currentModel.dispose?.();
      this.currentModel = null;
    }

    this.currentDiagnostics = null;
    this._renderClipButtons([]);
    this._setStatus(`Loading ${m.id}.glb…`, 'is-loading');
    this._renderInspector();

    const resolvedUrl = resolveModelUrl(m.modelUrl);
    const targetHeight = this.scaleMode === 'game' ? m.targetHeight || 1.6 : null;

    const [rawEntry, inst] = await Promise.all([
      preloadModel(resolvedUrl),
      instantiateModel(resolvedUrl, {
        targetHeight,
        castShadow: true,
        receiveShadow: true,
      }),
    ]);

    if (token !== this._loadToken) {
      inst.dispose?.();
      return;
    }

    inst.root.position.set(0, 0, 0);
    this.scene.add(inst.root);
    this.currentModel = inst;

    const diag = computeModelDiagnostics(inst, rawEntry);
    this.currentDiagnostics = diag;

    if (!diag.scaledBox.isEmpty()) {
      this.currentBox.copy(diag.scaledBox);
    }
    this.boundsHelper.box.copy(this.currentBox);
    this.boundsHelper.visible = this.showBounds;

    this._applyWireframeState(inst);
    this._applyCameraPreset('reset');
    this._renderClipButtons(inst.clips || []);

    const defaultClip = inst.clips?.includes('Idle') ? 'Idle' : inst.clips?.[0] || null;
    if (defaultClip) {
      this._playClip(defaultClip);
    } else {
      this.activeClipName = null;
    }

    this._setStatus(inst.isFallback ? 'Fallback Mesh (GLB missing)' : 'GLB Loaded', inst.isFallback ? 'is-warn' : 'is-ready');
    this._renderInspector();
  }

  _applyCameraPreset(preset) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.currentBox.getCenter(center);
    this.currentBox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = Math.max(1.8, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.55);

    const dirs = {
      reset: new THREE.Vector3(0.45, 0.24, 1.0),
      front: new THREE.Vector3(0, 0.14, 1.0),
      side: new THREE.Vector3(1.0, 0.14, 0),
      back: new THREE.Vector3(0, 0.14, -1.0),
      top: new THREE.Vector3(0, 1.0, 0.12),
    };
    const dir = (dirs[preset] || dirs.reset).clone().normalize();
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(dir, dist);
    this.controls.update();
  }

  _applyLightingPreset(presetId) {
    const preset = LIGHTING_PRESETS[presetId] || LIGHTING_PRESETS.studio;
    this.lightingPreset = presetId;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.keyLight.color.setHex(preset.keyColor);
    this.keyLight.intensity = preset.keyIntensity;
    this.keyLight.position.set(...preset.keyPos);

    this.fillLight.color.setHex(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;
    this.fillLight.position.set(...preset.fillPos);

    this.rimLight.color.setHex(preset.rimColor);
    this.rimLight.intensity = preset.rimIntensity;
    this.rimLight.position.set(...preset.rimPos);

    this.renderer.toneMappingExposure = preset.exposure;
  }

  _renderClipButtons(clips) {
    if (!clips || clips.length === 0) {
      this.els.clipButtons.innerHTML = `<span class="mv-k">No clips</span>`;
      return;
    }
    this.els.clipButtons.innerHTML = clips
      .map(
        (clipName, idx) => `
          <button
            type="button"
            class="mv-btn${clipName === this.activeClipName ? ' active' : ''}"
            data-clip-name="${escapeHtml(clipName)}"
            title="Shortcut: ${idx + 1}"
          >${escapeHtml(clipName)}</button>
        `
      )
      .join('');

    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._playClip(btn.dataset.clipName);
      });
    });
  }

  _playClip(clipName) {
    const model = this.currentModel;
    if (!model) return;
    this.activeClipName = clipName;
    this.els.clipButtons.querySelectorAll('[data-clip-name]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.clipName === clipName);
    });
    model.play(clipName, { loop: THREE.LoopRepeat, clampWhenFinished: false });
  }

  _renderInspector() {
    const m = NPC_BY_ID[this.selectedId];
    if (!m) return;

    const d = this.currentDiagnostics;
    const usages = collectModelUsages(m.modelUrl);
    const totalUsages = usages.npcs.length + usages.stories.length + usages.trainers.length;
    const combinedNamed = [...usages.npcs, ...usages.stories];
    const trainerSample = usages.trainers.slice(0, 12);
    const remainingTrainers = usages.trainers.length - trainerSample.length;

    this.els.inspector.innerHTML = `
      <section class="mv-section">
        <h2 class="mv-section-title">Character Diagnostics</h2>
        <div class="mv-kv-grid">
          <span class="mv-k">GLB</span><span class="mv-v">${escapeHtml(m.modelUrl)}</span>
          <span class="mv-k">Role</span><span class="mv-v">${escapeHtml(m.role)}</span>
          <span class="mv-k">Meshes</span><span class="mv-v">${d ? d.meshCount : '—'}</span>
          <span class="mv-k">Triangles</span><span class="mv-v">${d ? d.triangleCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Vertices</span><span class="mv-v">${d ? d.vertexCount.toLocaleString() : '—'}</span>
          <span class="mv-k">Materials</span><span class="mv-v">${d ? d.materialCount : '—'}</span>
          <span class="mv-k">Textures</span><span class="mv-v">${d ? d.textureCount : '—'}</span>
          <span class="mv-k">Bones</span><span class="mv-v">${d ? d.boneCount : '—'}</span>
          <span class="mv-k">Clips</span><span class="mv-v">${this.currentModel?.clips?.length ? escapeHtml(this.currentModel.clips.join(', ')) : '—'}</span>
          <span class="mv-k">Raw (m)</span><span class="mv-v">${d ? formatDims(d.rawSize) : '—'}</span>
          <span class="mv-k">Scaled (m)</span><span class="mv-v">${d ? formatDims(d.scaledSize) : '—'}</span>
          <span class="mv-k">targetHeight</span><span class="mv-v">${m.targetHeight} m</span>
        </div>
        <p class="mv-lore">${escapeHtml(m.desc)}</p>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">Scale &amp; Scene</h2>
        <div class="mv-btn-row">
          <button type="button" class="mv-btn${this.scaleMode === 'game' ? ' active' : ''}" data-scale-mode="game">Game Scale</button>
          <button type="button" class="mv-btn${this.scaleMode === 'raw' ? ' active' : ''}" data-scale-mode="raw">Raw GLB</button>
        </div>
        <div class="mv-btn-row">
          ${Object.entries(LIGHTING_PRESETS)
            .map(
              ([id, preset]) => `
                <button type="button" class="mv-btn${this.lightingPreset === id ? ' active' : ''}" data-light-preset="${escapeHtml(id)}">${escapeHtml(preset.label)}</button>
              `
            )
            .join('')}
        </div>
        <div class="mv-swatches" role="group" aria-label="Background color">
          <span class="mv-k">BG</span>
          ${BG_SWATCHES.map(
            (sw) => `
              <button
                type="button"
                class="mv-swatch${this.bgId === sw.id ? ' active' : ''}"
                data-bg-id="${escapeHtml(sw.id)}"
                title="${escapeHtml(sw.label)}"
                style="background:${sw.hex}"
              ></button>
            `
          ).join('')}
        </div>
        <div class="mv-toggle-grid">
          <button type="button" class="mv-btn${this.showGrid ? ' active' : ''}" data-scene-toggle="grid">Grid</button>
          <button type="button" class="mv-btn${this.showAxes ? ' active' : ''}" data-scene-toggle="axes">Axes</button>
          <button type="button" class="mv-btn${this.showBounds ? ' active' : ''}" data-scene-toggle="bounds">Bounds</button>
          <button type="button" class="mv-btn${this.wireframe ? ' active' : ''}" data-scene-toggle="wireframe">Wireframe</button>
        </div>
      </section>

      <section class="mv-section">
        <h2 class="mv-section-title">In-Game Uses (${m.id === 'trainer' ? 'Player Hero' : totalUsages})</h2>
        <div class="mv-evo-list">
          ${
            m.id === 'trainer'
              ? `<span class="mv-k">Controlled directly by the player across Overworld &amp; all 47 Interiors.</span>`
              : totalUsages === 0
              ? `<span class="mv-k">No matching entries in trainers.js</span>`
              : `
                ${combinedNamed
                  .map(
                    (c) => `
                      <div class="mv-stat-box" style="align-items:center;gap:8px;padding:6px 8px;">
                        <span style="font-weight:600;">${escapeHtml(c.name)}</span>
                        <span class="mv-k" style="font-size:11px;">${
                          c.interiorId
                            ? `<a style="color:var(--mv-accent);text-decoration:none;" href="${escapeHtml(appUrl(`dev/interior/?room=${encodeURIComponent(c.interiorId)}`))}">${escapeHtml(c.role)} ↗</a>`
                            : escapeHtml(c.role)
                        }</span>
                      </div>
                    `
                  )
                  .join('')}
                ${trainerSample
                  .map(
                    (t) => `
                      <div class="mv-stat-box" style="align-items:center;gap:8px;padding:6px 8px;">
                        <span>${escapeHtml(t.name)}</span>
                        <span class="mv-k" style="font-size:11px;">${escapeHtml(t.role)}</span>
                      </div>
                    `
                  )
                  .join('')}
                ${remainingTrainers > 0 ? `<span class="mv-k">+ ${remainingTrainers} more route &amp; interior trainers</span>` : ''}
              `
          }
        </div>
      </section>
    `;

    this.els.inspector.querySelectorAll('[data-scale-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.scaleMode === this.scaleMode) return;
        this.scaleMode = btn.dataset.scaleMode;
        this._loadActiveModel();
      });
    });

    this.els.inspector.querySelectorAll('[data-light-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._applyLightingPreset(btn.dataset.lightPreset);
        this._renderInspector();
      });
    });

    this.els.inspector.querySelectorAll('[data-bg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sw = BG_SWATCHES.find((s) => s.id === btn.dataset.bgId);
        if (!sw) return;
        this.bgId = sw.id;
        this.scene.background = new THREE.Color(sw.hex);
        this.els.stage.style.background = sw.hex;
        this._renderInspector();
      });
    });

    this.els.inspector.querySelectorAll('[data-scene-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.sceneToggle;
        if (kind === 'grid') {
          this.showGrid = !this.showGrid;
          this.gridHelper.visible = this.showGrid;
          this._renderInspector();
        } else if (kind === 'axes') {
          this.showAxes = !this.showAxes;
          this.axesHelper.visible = this.showAxes;
          this._renderInspector();
        } else if (kind === 'bounds') {
          this.showBounds = !this.showBounds;
          this.boundsHelper.visible = this.showBounds;
          this._renderInspector();
        } else if (kind === 'wireframe') {
          this.wireframe = !this.wireframe;
          this._applyWireframeState(this.currentModel);
          this._renderInspector();
        }
      });
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.paused && this.currentModel) {
      this.currentModel.update(dt);
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

const appRoot = document.getElementById('viewer-app');
if (appRoot) {
  new NpcDevViewer(appRoot);
}
