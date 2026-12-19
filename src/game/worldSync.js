/**
 * Landmarks, party heal, world story flags, and syncing state into the overworld/interior layers.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { getPokeredMapAt, worldToTile } from '../data/pokeredWorldGrid.js';
import { audio } from '../engine/audio.js';
import { G } from './context.js';
import { vfx } from './scene.js';
import { badgeCount, ensureStateSet, getLeadLevel, PALLET_FLY_X, PALLET_FLY_Z, state } from './state.js';
import { saveGame } from '../flows/saveFlow.js';
const {
  healCreature,
} = creaturesMod;

export function recordVisitedLandmark(zoneLabel = '', x = G.overworld?.trainerPos?.x ?? PALLET_FLY_X, z = G.overworld?.trainerPos?.z ?? PALLET_FLY_Z) {
  if (!Array.isArray(state.visitedLandmarks)) {
    state.visitedLandmarks = ['pallet_town'];
  }
  const add = (id) => {
    if (id && !state.visitedLandmarks.includes(id)) {
      state.visitedLandmarks.push(id);
    }
  };
  add('pallet_town');
  if (zoneLabel) add(zoneLabel);
  const zl = String(zoneLabel || '').toLowerCase();
  const { tx, tz } = worldToTile(x, z);
  const mapId = getPokeredMapAt(tx, tz)?.id || '';

  if (zl.includes('pallet') || mapId === 'pallet_town') add('pallet_town');
  if ((zl.includes('route 1') && !zl.includes('route 10') && !zl.includes('route 11') && !zl.includes('route 12')) || mapId === 'route_1') {
    add('route_1');
  }
  if (zl.includes('viridian city') || zl.includes('viridian gym') || mapId === 'viridian_city') {
    add('viridian_city');
  }
  if (zl.includes('viridian forest')) add('viridian_forest');
  if (zl.includes('pewter') || mapId === 'pewter_city') {
    add('pewter_city');
  }
  if (zl.includes('mt. moon') || zl.includes('mt moon')) add('mt_moon');
  if (zl.includes('cerulean city') || zl.includes('cerulean gym') || mapId === 'cerulean_city') {
    add('cerulean_city');
  }
  if (zl.includes('cerulean cave')) add('cerulean_cave');
  if (zl.includes('route 24') || zl.includes('route 25') || mapId === 'route_24' || mapId === 'route_25') {
    add('route_24');
  }
  if (zl.includes('power plant')) add('power_plant');
  if (zl.includes('lavender') || mapId === 'lavender_town') {
    add('lavender_town');
  }
  if (zl.includes('vermilion') || mapId === 'vermilion_city') {
    add('vermilion_city');
  }
  if (zl.includes('saffron') || mapId === 'saffron_city') {
    add('saffron_city');
  }
  if (zl.includes('celadon') || mapId === 'celadon_city') {
    add('celadon_city');
  }
  if (zl.includes('cycling road') || zl.includes('route 16') || mapId === 'route_16' || mapId === 'route_17' || mapId === 'route_18') {
    add('cycling_road');
  }
  if (zl.includes('fuchsia') || mapId === 'fuchsia_city') {
    add('fuchsia_city');
  }
  if (zl.includes('safari zone')) add('safari_zone');
  if (zl.includes('seafoam') || zl.includes('route 19') || zl.includes('route 20') || zl.includes('route 21') || mapId === 'route_19' || mapId === 'route_20' || mapId === 'route_21') {
    add('seafoam_islands');
  }
  if (zl.includes('cinnabar') || mapId === 'cinnabar_island') {
    add('cinnabar_island');
  }
  if (zl.includes('victory road') || zl.includes('route 22') || zl.includes('route 23') || mapId === 'route_22' || mapId === 'route_23') {
    add('victory_road');
  }
  if (zl.includes('indigo') || mapId === 'indigo_plateau') {
    add('indigo_plateau');
  }
}

export function healParty({ silent = false } = {}) {
  for (const c of state.party) {
    healCreature(c);
  }
  // Anti-softlock only: a trainer with no Joeballs and no money for one gets a small refill.
  // (Topping up to 5 on every heal made balls free.)
  const ballPrice = Number(ITEMS.joeball?.price) || 200;
  if (state.hasStarter && state.bag && (state.bag.joeball ?? 0) <= 0 && (state.money ?? 0) < ballPrice) {
    state.bag.joeball = 5;
  }
  if (!silent) {
    if (!audio.playJingle?.('pkmnHealed')) {
      audio.playHeal();
    }
    const activePos = state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
    if (activePos) {
      vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.0, 0)), 'Heal', 28, 3.8, 0.8);
    }
    G.hud?.setToast('Party healed to full HP & PP!');
  }
  // Outside the field (e.g. the blackout path in BATTLE mode) the location isn't current yet;
  // the caller saves once the player is back at the Joe-Center.
  if (state.mode === 'OVERWORLD' || state.mode === 'INTERIOR') {
    saveGame(false);
    G.hud?.render(state);
  }
}

/**
 * Persist a story flag raised (or cleared) by the world/interior layer — boulder switches,
 * Seafoam currents, the Mansion switch, Silph doors — into the canonical main state so a
 * later syncInteriorsState()/syncOverworldState() doesn't discard it and it reaches the save.
 */
export function handleWorldStoryFlag(flag, value = true) {
  if (!flag) return;
  // The world layer already updated its own copy; just mirror it into main state (the next
  // sync/save picks it up). Re-syncing here would swap the interiors' Set mid-puzzle-step.
  const flags = ensureStateSet('storyFlags');
  if (value) flags.add(flag);
  else flags.delete(flag);
}

export function syncInteriorsState() {
  G.interiors?.syncState({
    hasStarter: Boolean(state.hasStarter),
    starterId: state.starterId || null,
    rivalStarterId: state.rivalStarterId || null,
    labRivalDone: Boolean(state.labRivalDone),
    defeatedTrainers: state.defeatedTrainers,
    badges: state.badges,
    badgeCount: badgeCount(),
    storyFlags: state.storyFlags,
    keyItems: state.keyItems,
    defeatedStatics: state.defeatedStatics,
    cutBushesCleared: state.cutBushesCleared,
    pushedBoulders: state.pushedBoulders,
    hallOfFame: Boolean(state.hallOfFame),
    repelSteps: state.repelSteps ?? 0,
    leadLevel: getLeadLevel(),
    playerName: state.playerName,
    rivalName: state.rivalName,
  });
}

export function syncOverworldState() {
  const leadLevel = getLeadLevel();
  G.overworld?.syncWorldState({
    defeatedTrainers: state.defeatedTrainers,
    defeatedStatics: state.defeatedStatics,
    storyFlags: state.storyFlags,
    collectedOrbs: state.collectedOrbs,
    hiddenItemsFound: state.hiddenItemsFound,
    omnijoeDefeated: Boolean(state.legendaryCaught || state.defeatedStatics?.has?.('static_mewtwo')),
    playerName: state.playerName,
    rivalName: state.rivalName,
    repelSteps: state.repelSteps ?? 0,
    leadLevel,
    party: state.party,
    hasStarter: Boolean(state.hasStarter),
    badges: state.badges,
    keyItems: state.keyItems,
    cutBushesCleared: state.cutBushesCleared,
    bikeActive: Boolean(state.bikeActive),
    surfActive: Boolean(state.surfActive),
    hallOfFame: Boolean(state.hallOfFame),
  });
}
