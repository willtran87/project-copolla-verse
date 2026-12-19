import { SPECIES, computeStats, ensureCreatureFields } from '../data/creatures.js';

export const SAVE_KEY = 'copolla_verse_save_v2';

const DEFAULT_BAG = {
  joeball: 10,
  great_joeball: 0,
  ultra_joeball: 0,
  master_joeball: 0,
  potion: 3,
  super_potion: 0,
  hyper_potion: 0,
  max_potion: 0,
  full_restore: 0,
  antidote: 0,
  paralyze_heal: 0,
  burn_heal: 0,
  awakening: 0,
  full_heal: 1,
  ether: 0,
  revive: 0,
  repel: 0,
  super_repel: 0,
  max_repel: 0,
  rare_candy: 0,
  escape_rope: 0,
  soda_pop: 0,
  lemonade: 0,
  poke_doll: 0,
  joe_nugget: 0,
  fire_stone: 0,
  water_stone: 0,
  thunder_stone: 0,
  leaf_stone: 0,
  moon_stone: 0,
  joe_link_cable: 0,
  tm01_lotus_whip: 0,
  tm02_volt_surge: 0,
  tm03_draco_pulse: 0,
  tm04_pay_day: 0,
  tm05_hyper_beam: 0,
  tm06_toxic: 0,
  tm11_bubble_beam: 0,
  tm13_ice_beam: 0,
  tm21_mega_drain: 0,
  tm24_thunderbolt: 0,
  tm27_fissure: 0,
  tm28_dig: 0,
  tm34_bide: 0,
  tm38_fire_blast: 0,
  tm46_psywave: 0,
  tm48_rock_slide: 0,
  tm49_tri_attack: 0,
};

const DEFAULT_OPTIONS = {
  textSpeed: 'mid',
  battleAnims: true,
  battleStyle: 'shift',
  graphics: 'high',
  musicVol: 0.7,
  sfxVol: 0.85,
};

const DEFAULT_KEY_ITEMS = ['running_shoes', 'joe_finder'];

const LEGACY_LANDMARK_MAP = {
  village: 'pallet_town',
  verdant_gym: 'pewter_gym',
  ember_gym: 'vermilion_gym',
  apex_summit: 'indigo_plateau',
};

const LEGACY_LOCATION_MAP = {
  verdant_gym: 'pewter_gym',
  ember_gym: 'vermilion_gym',
};

function normalizeKeyItems(val) {
  const arr = toArray(val)
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => v.trim());
  return Array.from(new Set([...DEFAULT_KEY_ITEMS, ...arr]));
}

function normalizeStringFlagArray(val) {
  return Array.from(
    new Set(
      toArray(val)
        .filter((v) => typeof v === 'string' && v.trim())
        .map((v) => v.trim())
    )
  );
}

function normalizePcItems(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return {};
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    const qty = Math.max(0, Math.floor(Number(v) || 0));
    if (qty > 0) out[k] = qty;
  }
  return out;
}

function hydrateDaycare(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.creature) {
    const creature = hydrateCreature(raw.creature);
    return creature ? { ...raw, creature } : null;
  }
  if (raw.speciesId) {
    return hydrateCreature(raw);
  }
  return { ...raw };
}

function hydrateHallOfFameHistory(val) {
  if (!Array.isArray(val)) return [];
  return val
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const team = Array.isArray(entry.team)
        ? entry.team.map(hydrateCreature).filter(Boolean)
        : [];
      return { ...entry, team };
    })
    .filter(Boolean);
}

function toArray(val) {
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  return [];
}

function toSet(val) {
  if (val instanceof Set) return new Set(val);
  if (Array.isArray(val)) return new Set(val);
  return new Set();
}

function normalizeVisitedLandmarks(val) {
  const arr = toArray(val)
    .filter((v) => typeof v === 'string' && v.trim())
    .map((v) => LEGACY_LANDMARK_MAP[v] || v);
  if (!arr.includes('pallet_town')) {
    arr.unshift('pallet_town');
  }
  return Array.from(new Set(arr));
}

function collectDirectPreEvolutions(targetSpeciesId) {
  const pres = [];
  for (const pre of Object.values(SPECIES)) {
    if (!pre || !pre.id) continue;
    const links = [];
    if (pre.evolvesTo?.speciesId === targetSpeciesId) {
      links.push({ method: 'level', level: Number(pre.evolvesTo.level) || 0 });
    }
    if (Array.isArray(pre.evolutions)) {
      for (const ev of pre.evolutions) {
        if (ev?.speciesId === targetSpeciesId) {
          links.push({
            method: ev.method || (ev.level ? 'level' : 'other'),
            level: Number(ev.level) || 0,
          });
        }
      }
    }
    if (links.length > 0) {
      pres.push({ pre, links });
    }
  }
  return pres;
}

function getEvolutionLevelMovesForSpecies(speciesId) {
  const sp = SPECIES[speciesId];
  if (!sp || !Array.isArray(sp.learnset)) return [];
  const evoLevels = new Set();
  const visited = new Set([speciesId]);
  const queue = [speciesId];
  while (queue.length > 0) {
    const curId = queue.shift();
    for (const { pre, links } of collectDirectPreEvolutions(curId)) {
      let followChain = false;
      for (const link of links) {
        if (link.level > 0) {
          evoLevels.add(link.level);
        } else if (link.method === 'trade' || link.method === 'stone') {
          followChain = true;
        }
      }
      if (followChain && !visited.has(pre.id)) {
        visited.add(pre.id);
        queue.push(pre.id);
      }
    }
  }
  if (evoLevels.size === 0) return [];
  const seenMoveIds = new Set();
  const results = [];
  for (const entry of sp.learnset) {
    if (!entry?.move || !evoLevels.has(entry.level)) continue;
    if (seenMoveIds.has(entry.move.id)) continue;
    seenMoveIds.add(entry.move.id);
    results.push({ level: entry.level, move: entry.move });
  }
  return results;
}

function reconcileVitaminStats(creature) {
  if (!creature || !SPECIES[creature.speciesId]) return false;
  const vu = creature.vitaminUses;
  if (!vu || typeof vu !== 'object') return false;
  const hasAny = ['hp', 'atk', 'def', 'sp', 'spd'].some((k) => (Number(vu[k]) || 0) > 0);
  if (!hasAny) return false;
  const expected = computeStats(creature.speciesId, creature.level, creature.nature, vu);
  const oldMaxHp = Number(creature.maxHp) || 0;
  let updated = false;
  for (const key of ['maxHp', 'atk', 'def', 'spAtk', 'spDef', 'spd']) {
    if ((Number(creature[key]) || 0) < expected[key]) {
      creature[key] = expected[key];
      updated = true;
    }
  }
  if (creature.maxHp > oldMaxHp && creature.hp > 0) {
    creature.hp = Math.min(creature.maxHp, creature.hp + (creature.maxHp - oldMaxHp));
  }
  return updated;
}

function backfillMissedEvolutionMoves(creature) {
  if (!creature || !Array.isArray(creature.moves)) return false;
  const evoMoves = getEvolutionLevelMovesForSpecies(creature.speciesId);
  if (evoMoves.length === 0) return false;
  let updated = false;
  for (const { level: evoLevel, move } of evoMoves) {
    if ((creature.level ?? 1) < evoLevel) continue;
    if (creature.moves.some((m) => m.id === move.id)) continue;
    if (creature.moves.length >= 4) break;
    const maxPp = Number(move.maxPp) || 15;
    creature.moves.push({ ...move, maxPp, pp: maxPp });
    updated = true;
  }
  return updated;
}

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Safari Game session ({ active, steps, maxSteps, balls }) or null. */
function normalizeSafari(raw) {
  if (!raw || typeof raw !== 'object' || !raw.active) return null;
  const maxSteps = Math.max(1, Math.floor(finiteOr(raw.maxSteps, 500)));
  return {
    active: true,
    steps: Math.max(0, Math.min(maxSteps, Math.floor(finiteOr(raw.steps, 0)))),
    maxSteps,
    balls: Math.max(0, Math.floor(finiteOr(raw.balls, 0))),
  };
}

function hydrateCreature(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!SPECIES[raw.speciesId]) return null;
  return ensureCreatureFields({ ...raw });
}

export function createDefaultSave() {
  return {
    version: 5,
    playerName: 'JOE',
    rivalName: 'EVIL JOE',
    trainerId: Math.floor(10000 + Math.random() * 89999),
    starterId: null,
    rivalStarterId: null,
    locationId: 'bedroom_2f',
    interiorPos: null,
    lastHealCenterDoorId: 'house_1f',
    returnDoorId: null,
    bikeActive: false,
    surfActive: false,
    hasStarter: false,
    labRivalDone: false,
    bedroomPotionTaken: false,
    repelSteps: 0,
    visitedLandmarks: ['pallet_town'],
    party: [],
    pcBox: [],
    joedexCaught: new Set(),
    joedexSeen: new Set(),
    badges: [],
    keyItems: [...DEFAULT_KEY_ITEMS],
    hallOfFame: false,
    hallOfFameTeam: [],
    hallOfFameHistory: [],
    diplomaEarned: false,
    playTimeSec: 0,
    stepCount: 0,
    money: 500,
    coins: 50,
    bag: { ...DEFAULT_BAG },
    pcItems: {},
    daycare: null,
    options: { ...DEFAULT_OPTIONS },
    defeatedTrainers: new Set(),
    defeatedStatics: new Set(),
    collectedOrbs: new Set(),
    hiddenItemsFound: new Set(),
    storyFlags: new Set(),
    cutBushesCleared: new Set(),
    pushedBoulders: new Set(),
    tradeCompleted: false,
    safari: null,
    legendaryCaught: false,
    playerPos: { x: 0, z: -2 },
    playerYaw: Math.PI,
    savedAt: Date.now(),
  };
}

export function writeSave(state) {
  if (typeof localStorage === 'undefined' || !state) return false;
  try {
    const hallOfFameTeam = Array.isArray(state.hallOfFameTeam) ? state.hallOfFameTeam : [];
    const defeatedStaticsSet = toSet(state.defeatedStatics);
    if (state.legendaryCaught) {
      defeatedStaticsSet.add('static_mewtwo');
    }
    const payload = {
      version: 5,
      playerName: typeof state.playerName === 'string' && state.playerName.trim() ? state.playerName.trim() : 'JOE',
      rivalName: typeof state.rivalName === 'string' && state.rivalName.trim() ? state.rivalName.trim() : 'EVIL JOE',
      trainerId: Number.isFinite(Number(state.trainerId))
        ? Number(state.trainerId)
        : Math.floor(10000 + Math.random() * 89999),
      starterId: typeof state.starterId === 'string' && state.starterId.trim() ? state.starterId.trim() : null,
      rivalStarterId:
        typeof state.rivalStarterId === 'string' && state.rivalStarterId.trim()
          ? state.rivalStarterId.trim()
          : null,
      locationId:
        typeof state.locationId === 'string' && state.locationId.trim()
          ? state.locationId.trim()
          : 'bedroom_2f',
      interiorPos:
        state.interiorPos && typeof state.interiorPos === 'object'
          ? {
              x: finiteOr(state.interiorPos.x, 0),
              z: finiteOr(state.interiorPos.z, 0),
              yaw: Number.isFinite(Number(state.interiorPos.yaw)) ? Number(state.interiorPos.yaw) : 0,
            }
          : null,
      lastHealCenterDoorId:
        typeof state.lastHealCenterDoorId === 'string' && state.lastHealCenterDoorId.trim()
          ? state.lastHealCenterDoorId.trim()
          : 'house_1f',
      returnDoorId:
        typeof state.returnDoorId === 'string' && state.returnDoorId.trim()
          ? state.returnDoorId.trim()
          : null,
      bikeActive: Boolean(state.bikeActive),
      surfActive: Boolean(state.surfActive),
      hasStarter: Boolean(state.hasStarter),
      labRivalDone: Boolean(state.labRivalDone),
      bedroomPotionTaken: Boolean(state.bedroomPotionTaken),
      repelSteps: Math.max(0, Math.floor(Number(state.repelSteps) || 0)),
      visitedLandmarks: normalizeVisitedLandmarks(state.visitedLandmarks),
      party: Array.isArray(state.party) ? state.party : [],
      pcBox: Array.isArray(state.pcBox) ? state.pcBox : [],
      joedexCaught: toArray(state.joedexCaught),
      joedexSeen: toArray(state.joedexSeen),
      badges: toArray(state.badges),
      keyItems: normalizeKeyItems(state.keyItems),
      hallOfFame: Boolean(state.hallOfFame || hallOfFameTeam.length > 0),
      hallOfFameTeam,
      hallOfFameHistory: Array.isArray(state.hallOfFameHistory) ? state.hallOfFameHistory : [],
      diplomaEarned: Boolean(state.diplomaEarned),
      playTimeSec: Math.max(0, Number(state.playTimeSec) || 0),
      stepCount: Math.max(0, Math.floor(Number(state.stepCount) || 0)),
      money: Math.max(0, Number(state.money ?? 500)),
      coins: Math.max(0, Math.floor(Number(state.coins ?? 50))),
      bag: { ...DEFAULT_BAG, ...(state.bag || {}) },
      pcItems: normalizePcItems(state.pcItems),
      daycare: state.daycare && typeof state.daycare === 'object' ? { ...state.daycare } : null,
      options: { ...DEFAULT_OPTIONS, ...(state.options && typeof state.options === 'object' ? state.options : {}) },
      defeatedTrainers: toArray(state.defeatedTrainers),
      defeatedStatics: Array.from(defeatedStaticsSet),
      collectedOrbs: toArray(state.collectedOrbs),
      hiddenItemsFound: toArray(state.hiddenItemsFound),
      storyFlags: normalizeStringFlagArray(state.storyFlags),
      cutBushesCleared: normalizeStringFlagArray(state.cutBushesCleared),
      pushedBoulders: normalizeStringFlagArray(state.pushedBoulders),
      tradeCompleted: Boolean(state.tradeCompleted),
      legendaryCaught: Boolean(state.legendaryCaught || defeatedStaticsSet.has('static_mewtwo')),
      playerPos: state.playerPos
        ? { x: finiteOr(state.playerPos.x, 0), z: finiteOr(state.playerPos.z, -2) }
        : { x: 0, z: -2 },
      safari: normalizeSafari(state.safari),
      playerYaw: Number(state.playerYaw ?? Math.PI),
      savedAt: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.warn('Failed to write save:', err);
    return false;
  }
}

export function loadSave() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const defaults = createDefaultSave();
    const savedVersion = Number(parsed.version) || 2;
    const party = (Array.isArray(parsed.party) ? parsed.party : [])
      .map(hydrateCreature)
      .filter(Boolean);
    const pcBox = (Array.isArray(parsed.pcBox) ? parsed.pcBox : [])
      .map(hydrateCreature)
      .filter(Boolean);
    const hallOfFameTeam = Array.isArray(parsed.hallOfFameTeam)
      ? parsed.hallOfFameTeam.map(hydrateCreature).filter(Boolean)
      : defaults.hallOfFameTeam;

    const isLegacyOverworldSave = party.length > 0 && !parsed.locationId;
    const rawLocationId = isLegacyOverworldSave
      ? 'overworld'
      : typeof parsed.locationId === 'string' && parsed.locationId.trim()
      ? parsed.locationId.trim()
      : defaults.locationId;
    const locationId = LEGACY_LOCATION_MAP[rawLocationId] || rawLocationId;

    const interiorPos =
      parsed.interiorPos && typeof parsed.interiorPos === 'object'
        ? {
            x: finiteOr(parsed.interiorPos.x, 0),
            z: finiteOr(parsed.interiorPos.z, 0),
            yaw: Number.isFinite(Number(parsed.interiorPos.yaw)) ? Number(parsed.interiorPos.yaw) : 0,
          }
        : defaults.interiorPos;
    const hasStarter = isLegacyOverworldSave
      ? true
      : typeof parsed.hasStarter === 'boolean'
      ? parsed.hasStarter
      : party.length > 0;
    const labRivalDone = isLegacyOverworldSave
      ? true
      : typeof parsed.labRivalDone === 'boolean'
      ? parsed.labRivalDone
      : defaults.labRivalDone;

    let hadCrownBadge = false;
    const migratedBadges = [];
    for (const badgeId of toArray(parsed.badges)) {
      if (typeof badgeId !== 'string' || !badgeId.trim()) continue;
      if (badgeId === 'crown_badge') {
        hadCrownBadge = true;
        continue;
      }
      const mapped = badgeId === 'sprout_badge' ? 'boulder_badge' : badgeId;
      if (!migratedBadges.includes(mapped)) {
        migratedBadges.push(mapped);
      }
    }

    const defeatedStatics = toSet(parsed.defeatedStatics);
    const legendaryCaught = Boolean(parsed.legendaryCaught || defeatedStatics.has('static_mewtwo'));
    if (legendaryCaught) {
      defeatedStatics.add('static_mewtwo');
    }

    const shouldRelocateOverworld = savedVersion < 3 && locationId === 'overworld';
    const playerPos = shouldRelocateOverworld
      ? { x: -77, z: 50, yaw: Math.PI }
      : parsed.playerPos
      ? { x: finiteOr(parsed.playerPos.x, 0), z: finiteOr(parsed.playerPos.z, -2) }
      : defaults.playerPos;
    const playerYaw = shouldRelocateOverworld
      ? Math.PI
      : Number.isFinite(parsed.playerYaw)
      ? parsed.playerYaw
      : defaults.playerYaw;

    const keyItems = normalizeKeyItems(parsed.keyItems);
    if (party.length > 0 && !keyItems.includes('town_map')) {
      keyItems.push('town_map');
    }

    const daycare = hydrateDaycare(parsed.daycare);
    const daycareMon = daycare?.creature || (daycare?.speciesId ? daycare : null);
    const allCreatures = [...party, ...pcBox, ...(daycareMon ? [daycareMon] : [])];
    let didMigrate = false;
    if (savedVersion < 5) {
      for (const mon of allCreatures) {
        if (backfillMissedEvolutionMoves(mon)) didMigrate = true;
      }
    }
    for (const mon of allCreatures) {
      if (reconcileVitaminStats(mon)) didMigrate = true;
    }

    const defeatedTrainers = toSet(parsed.defeatedTrainers);
    const storyFlags = new Set(normalizeStringFlagArray(parsed.storyFlags));
    if (defeatedTrainers.has('silph_giovanni') && !storyFlags.has('silph_saved')) {
      storyFlags.add('silph_saved');
      didMigrate = true;
    }
    if (defeatedStatics.has('tower_marowak') && !storyFlags.has('tower_marowak_calmed')) {
      storyFlags.add('tower_marowak_calmed');
      didMigrate = true;
    }
    if ((storyFlags.has('has_poke_flute') || storyFlags.has('fuji_saved')) && !keyItems.includes('poke_flute')) {
      keyItems.push('poke_flute');
      didMigrate = true;
    }

    const loadedState = {
      ...defaults,
      version: 5,
      playerName: typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim()
        : defaults.playerName,
      rivalName: typeof parsed.rivalName === 'string' && parsed.rivalName.trim()
        ? parsed.rivalName.trim()
        : defaults.rivalName,
      trainerId: Number.isFinite(Number(parsed.trainerId))
        ? Number(parsed.trainerId)
        : defaults.trainerId,
      starterId: typeof parsed.starterId === 'string' && parsed.starterId.trim()
        ? parsed.starterId.trim()
        : defaults.starterId,
      rivalStarterId: typeof parsed.rivalStarterId === 'string' && parsed.rivalStarterId.trim()
        ? parsed.rivalStarterId.trim()
        : defaults.rivalStarterId,
      locationId,
      interiorPos,
      lastHealCenterDoorId:
        typeof parsed.lastHealCenterDoorId === 'string' && parsed.lastHealCenterDoorId.trim()
          ? parsed.lastHealCenterDoorId.trim()
          : defaults.lastHealCenterDoorId,
      returnDoorId:
        typeof parsed.returnDoorId === 'string' && parsed.returnDoorId.trim()
          ? parsed.returnDoorId.trim()
          : defaults.returnDoorId,
      bikeActive: Boolean(parsed.bikeActive),
      surfActive: Boolean(parsed.surfActive),
      hasStarter,
      labRivalDone,
      bedroomPotionTaken: Boolean(parsed.bedroomPotionTaken),
      repelSteps: Math.max(0, Math.floor(Number(parsed.repelSteps ?? defaults.repelSteps) || 0)),
      visitedLandmarks: normalizeVisitedLandmarks(parsed.visitedLandmarks),
      party,
      pcBox,
      joedexCaught: toSet(parsed.joedexCaught),
      joedexSeen: toSet(parsed.joedexSeen),
      badges: migratedBadges,
      keyItems,
      hallOfFame: Boolean(parsed.hallOfFame || hadCrownBadge || hallOfFameTeam.length > 0),
      hallOfFameTeam,
      hallOfFameHistory: hydrateHallOfFameHistory(parsed.hallOfFameHistory),
      diplomaEarned: Boolean(parsed.diplomaEarned),
      playTimeSec: Math.max(0, Number(parsed.playTimeSec ?? defaults.playTimeSec) || 0),
      stepCount: Math.max(0, Math.floor(Number(parsed.stepCount ?? defaults.stepCount) || 0)),
      money: Math.max(0, Number(parsed.money ?? defaults.money)),
      coins: Number.isFinite(Number(parsed.coins))
        ? Math.max(0, Math.floor(Number(parsed.coins)))
        : defaults.coins,
      bag: { ...DEFAULT_BAG, ...(parsed.bag && typeof parsed.bag === 'object' ? parsed.bag : {}) },
      pcItems: normalizePcItems(parsed.pcItems),
      daycare,
      options: { ...defaults.options, ...(parsed.options && typeof parsed.options === 'object' ? parsed.options : {}) },
      defeatedTrainers,
      defeatedStatics,
      collectedOrbs: toSet(parsed.collectedOrbs),
      hiddenItemsFound: toSet(parsed.hiddenItemsFound),
      storyFlags,
      cutBushesCleared: new Set(normalizeStringFlagArray(parsed.cutBushesCleared)),
      pushedBoulders: new Set(normalizeStringFlagArray(parsed.pushedBoulders)),
      tradeCompleted: Boolean(parsed.tradeCompleted),
      legendaryCaught,
      safari: normalizeSafari(parsed.safari),
      playerPos,
      playerYaw,
      savedAt: Number(parsed.savedAt) || Date.now(),
    };
    if (didMigrate) {
      writeSave(loadedState);
    }
    return loadedState;
  } catch (err) {
    console.warn('Failed to load save:', err);
    return null;
  }
}

export function hasSave() {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(
      parsed &&
        ((Array.isArray(parsed.party) && parsed.party.length > 0) ||
          (typeof parsed.locationId === 'string' && parsed.locationId.trim().length > 0))
    );
  } catch {
    return false;
  }
}

export function clearSave() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function addCreatureToCollection(state, creature) {
  if (!state || !creature) return null;
  if (!(state.joedexCaught instanceof Set)) {
    state.joedexCaught = toSet(state.joedexCaught);
  }
  if (!(state.joedexSeen instanceof Set)) {
    state.joedexSeen = toSet(state.joedexSeen);
  }
  state.joedexCaught.add(creature.speciesId);
  state.joedexSeen.add(creature.speciesId);

  if (!Array.isArray(state.party)) state.party = [];
  if (!Array.isArray(state.pcBox)) state.pcBox = [];

  if (state.party.length < 6) {
    state.party.push(creature);
    return { location: 'party', index: state.party.length - 1 };
  }
  state.pcBox.push(creature);
  return { location: 'pcBox', index: state.pcBox.length - 1 };
}
