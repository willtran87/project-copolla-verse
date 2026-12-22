/**
 * Multi-step NPC events used by interactions: fossil revive, Old Man tutorial, Link Colosseum/trade, Name Rater, Saffron guard drink.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as THREE from 'three';
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { formatDialogueLines, STORY_NPCS } from '../data/trainers.js';
import { preloadModel } from '../engine/assetLoader.js';
import { warmupSceneGpu } from '../engine/gpuWarmup.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { G } from '../game/context.js';
import { camera, renderer, scene, setCameraFov, setSunShadowBounds, vfx } from '../game/scene.js';
import { ensureStateSet, hasKeyItem, removeKeyItem, state } from '../game/state.js';
import { clearBattleTransition, playBattleTransition } from '../game/transitions.js';
import { showBattleUIWhenReady } from '../game/overlays.js';
import { gameState, GS } from '../game/gameState.js';
import { saveGame } from './saveFlow.js';
import { syncInteriorsState, syncOverworldState } from '../game/worldSync.js';
import { recoverFromFailedBattleStart, startTrainerBattle } from './battleFlow.js';
const {
  SPECIES,
  createCreatureInstance,
  evolveCreature,
  getDisplayName,
  getEvolutionLearnedMoves,
} = creaturesMod;

export function handleFossilRevive(npc) {
  const FOSSIL_MAP = [
    { keyItemId: 'old_amber', choice: 'amber', label: 'Revive Old Amber -> Aerodactyljoe (Lv.30)', speciesId: 'aerodactyljoe', level: 30 },
    { keyItemId: 'helix_fossil', choice: 'helix', label: 'Revive Helix Fossil -> Omanytejoe (Lv.30)', speciesId: 'omanytejoe', level: 30 },
    { keyItemId: 'dome_fossil', choice: 'dome', label: 'Revive Dome Fossil -> Kabutojoe (Lv.30)', speciesId: 'kabutojoe', level: 30 },
  ];
  const flags = ensureStateSet('storyFlags');
  const readyFossil = FOSSIL_MAP.find((f) => flags.has(`fossil_ready_${f.choice}`));
  if (readyFossil) {
    flags.delete(`fossil_ready_${readyFossil.choice}`);
    const mon = createCreatureInstance(readyFossil.speciesId, readyFossil.level || 30);
    const placement = addCreatureToCollection(state, mon);
    const monName = SPECIES[readyFossil.speciesId]?.name || readyFossil.speciesId;
    const whereMsg =
      placement?.location === 'pcBox'
        ? 'Party full — sent to Joe-Center PC Box!'
        : `${monName} joined your party!`;
    audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
    syncOverworldState();
    syncInteriorsState();
    saveGame(false);
    G.hud.setToast(`Revived ${monName} (Lv.${mon.level})! ${whereMsg}`);
    G.hud.render(state);
    G.dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: [
        `Where were you? Your ${ITEMS[readyFossil.keyItemId]?.name || readyFossil.keyItemId} is back to life! It was ${monName} just like I thought!`,
        whereMsg,
      ],
    });
    return;
  }
  const pendingFossil = FOSSIL_MAP.find((f) => flags.has(`fossil_pending_${f.choice}`));
  if (pendingFossil) {
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: [
        `I'm still extracting ancient DNA from your ${ITEMS[pendingFossil.keyItemId]?.name || pendingFossil.keyItemId}!`,
        'Go for a little walk outside the lab and come right back to claim it!',
      ],
    });
    return;
  }
  const owned = FOSSIL_MAP.filter((f) => hasKeyItem(f.keyItemId));
  if (owned.length === 0) {
    audio.playDialog?.() ?? audio.playSelect();
    G.dialogueUI.show({
      speaker: npc?.name || 'Cinnabar Fossil Scientist',
      lines: formatDialogueLines(
        npc?.dialogue || [
          "I'm an expert in ancient DNA! Bring me Old Amber, a Helix Fossil, or a Dome Fossil and I'll revive it into a living Copollamon!",
        ],
        { playerName: state.playerName, rivalName: state.rivalName }
      ),
    });
    return;
  }
  audio.playSelect();
  G.fossilChoiceModal.open({
    npc: {
      ...(npc || {}),
      name: npc?.name || 'Cinnabar Fossil Scientist',
      dialogue: ['Which ancient fossil would you like me to revive into a Lv.30 Copollamon?'],
    },
    options: owned,
    onChoose: (picked) => {
      removeKeyItem(picked.keyItemId);
      flags.add(`fossil_pending_${picked.choice}`);
      const itemLabel = ITEMS[picked.keyItemId]?.name || picked.keyItemId;
      audio.playSelect?.();
      syncOverworldState();
      syncInteriorsState();
      saveGame(false);
      G.hud.setToast(`Left ${itemLabel} at the lab! Step outside and come back to claim it.`);
      G.hud.render(state);
      G.dialogueUI.show({
        speaker: npc?.name || 'Cinnabar Fossil Scientist',
        lines: [
          `Okay! I'll take good care of your ${itemLabel}!`,
          "Go for a little walk outside the lab and come back—it'll be revived in no time!",
        ],
      });
    },
  });
}

export function showNpcDialogue(speaker, lines, onComplete) {
  audio.playDialog?.() ?? audio.playSelect?.();
  G.dialogueUI.show({
    speaker,
    lines: formatDialogueLines(lines, { playerName: state.playerName, rivalName: state.rivalName }),
    onComplete,
  });
}

async function startOldManDemoBattle(speaker) {
  if (state.mode !== 'OVERWORLD' || !gameState.canEncounter()) return;
  const release = gameState.hold(GS.TRANSITION, 'battleStart');
  if (!release) return;
  try {
    await runOldManDemoBattleStart(speaker);
  } catch (err) {
    recoverFromFailedBattleStart(err);
  } finally {
    clearBattleTransition();
    release();
  }
}

async function runOldManDemoBattleStart(speaker) {
  state.returnLocationId = 'overworld';
  state.returnInteriorPos = null;
  state.returnDoorId = null;
  state.mode = 'BATTLE';
  state.activeWildRef = null;
  state.activeBattleMeta = { mode: 'demo', trainer: null, demoSpeaker: speaker };

  input.releaseAll();
  G.hud?.setDarkCaveMode?.(false);
  setCameraFov(38);
  audio.playEncounter();
  audio.playMusic('battle');

  const preloads = [SPECIES.weedlejoe?.modelUrl && preloadModel(SPECIES.weedlejoe.modelUrl)].filter(Boolean);
  await Promise.all([playBattleTransition(), ...preloads]);

  G.overworld.setActive(false);
  G.interiors?.setActive(false);
  G.hud.hide();
  setSunShadowBounds(22);

  await G.battle.startBattle({
    mode: 'demo',
    party: [createCreatureInstance('pidgeyjoe', 5)],
    wildSpeciesId: 'weedlejoe',
    wildLevel: 5,
    biome: 'meadow',
    options: state.options,
    playerName: state.playerName,
    rivalName: state.rivalName,
    onStateUpdate: (bState) => {
      // A late update after the battle ended must not re-show the battle UI (its input layer
      // would then swallow every field key).
      if (state.mode !== 'BATTLE') return;
      if (G.battleUI) G.battleUI.show(bState, state.party, state.bag);
      else showBattleUIWhenReady(bState);
    },
  });
  await warmupSceneGpu(renderer, scene, camera, G.battle?.group || scene);
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(r));
}

export function runOldManTutorial(prompt) {
  const speaker = prompt.npc?.name || 'Old Man';
  const done = state.storyFlags?.has?.('old_man_tutorial_seen');
  const demoLines = [
    'Ahh, I h-had my coffee nice and early this morning!',
    done
      ? 'Want to see how to catch a Copollamon again? Watch closely, kid!'
      : "You want to know how to catch Copollamon? Fine, I'll show you!",
    'First, weaken the wild Copollamon. Then toss a Joeball at it!',
  ];
  showNpcDialogue(speaker, demoLines, () => {
    startOldManDemoBattle(speaker);
  });
}

const LINK_COLOSSEUM_ROSTER = [
  'galejoe',
  'spectrajoe',
  'gyaradosjoe',
  'psyjoe',
  'blazojoe',
  'snorlaxjoe',
];

export function runLinkColosseumBattle(prompt) {
  const speaker = prompt.npc?.name || 'Link Opponent';
  const alive = (state.party || []).some((c) => c && c.hp > 0);
  if (!alive) {
    showNpcDialogue(speaker, ['Your Copollamons are all fainted! Heal up before the Link Battle!']);
    return;
  }
  const size = Math.max(3, Math.min(6, (state.party || []).length || 3));
  const party = LINK_COLOSSEUM_ROSTER.filter((id) => SPECIES[id])
    .slice(0, size)
    .map((speciesId) => ({ speciesId, level: prompt.npc?.linkLevel || 50 }));
  const trainer = {
    id: 'link_colosseum_rival',
    name: speaker,
    title: 'Link Battle Opponent',
    zone: 'Cable Club · Colosseum',
    interiorId: 'colosseum',
    sightRange: 0,
    repeatable: true,
    battleMusic: 'champion',
    modelUrl: prompt.npc?.modelUrl || '/models/npcs/rival.glb',
    rewardMoney: 0,
    dialogueBefore: ['Link established! This is a Lv.50 Colosseum match - no holding back, {PLAYER}!'],
    dialogueAfter: ['Great battle! Come back to the Colosseum anytime for a rematch!'],
    party,
  };
  state.defeatedTrainers?.delete?.(trainer.id);
  startTrainerBattle(trainer);
}

const LINK_TRADE_PAIRS = [
  ['ekansjoe', 'sandshrewjoe'],
  ['oddishjoe', 'bellsproutjoe'],
  ['growlithejoe', 'vulpixjoe'],
  ['mankeyjoe', 'meowthjoe'],
  ['electabuzzjoe', 'magmajoe'],
  ['scytherjoe', 'pinsirjoe'],
];

export function runLinkTradeTerminal(prompt) {
  const speaker = prompt.label || 'Link Trade Terminal';
  const choices = [];
  for (const mon of state.party || []) {
    if (!mon) continue;
    const tradeEvo = SPECIES[mon.speciesId]?.evolutions?.find((e) => e.method === 'trade');
    if (tradeEvo && SPECIES[tradeEvo.speciesId]) {
      choices.push({
        label: `Link Evolve: ${getDisplayName(mon)} Lv.${mon.level} → ${SPECIES[tradeEvo.speciesId].name}`,
        onSelect: () => performLinkTradeEvolution(mon, tradeEvo.speciesId),
      });
    }
    for (const [a, b] of LINK_TRADE_PAIRS) {
      const give = mon.speciesId === a ? b : mon.speciesId === b ? a : null;
      if (!give || !SPECIES[give]) continue;
      choices.push({
        label: `${getDisplayName(mon)} Lv.${mon.level} → ${SPECIES[give].name}`,
        onSelect: () => performLinkTrade(mon, give),
      });
    }
  }
  if (!choices.length) {
    const names = LINK_TRADE_PAIRS.map(([a, b]) => `${SPECIES[a]?.name || a}↔${SPECIES[b]?.name || b}`).join(', ');
    showNpcDialogue(speaker, [
      'Offline Link Trade ready. Bring a trade-evolving Copollamon (Kadabrajoe, Machokejoe, Gravelerjoe, Haunterjoe) to Link Evolve, or a version-exclusive Copollamon to swap with the visiting partner trainer.',
      `Version-exclusive swaps: ${names}.`,
    ]);
    return;
  }
  choices.push({ label: 'Cancel', onSelect: () => {} });
  audio.playSelect?.();
  G.choiceModal.open({
    title: speaker,
    message: 'Choose a Copollamon to link-evolve or trade with the visiting partner trainer:',
    choices,
  });
}

function performLinkTradeEvolution(mon, targetSpeciesId) {
  if (!mon || !SPECIES[targetSpeciesId]) return;
  const oldLabel = getDisplayName(mon);
  const evolved = evolveCreature(mon, targetSpeciesId);
  if (!evolved) return;
  const learned = getEvolutionLearnedMoves(mon, { levelsGained: 1 });
  for (const entry of learned) {
    if (mon.moves.length < 4) {
      mon.moves.push(entry.move);
    }
  }
  state.joedexCaught.add(mon.speciesId);
  state.joedexSeen.add(mon.speciesId);
  audio.playEvolve?.() ?? audio.playCatchSuccess?.();
  audio.playCry?.(mon.speciesId);
  const activePos = state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
  if (activePos) {
    vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 32, 4.4, 0.9);
  }
  syncOverworldState();
  syncInteriorsState();
  saveGame(false);
  G.hud.setToast(
    `Link Trade Evolution! ${oldLabel} evolved into ${SPECIES[mon.speciesId].name}!`
  );
  G.hud.render(state);
}

function performLinkTrade(offered, giveSpeciesId) {
  const idx = state.party.indexOf(offered);
  if (idx === -1 || !SPECIES[giveSpeciesId]) return;
  // The partner's creature is a different individual: it must not inherit the nickname of
  // the one we sent away.
  const tradedMon = createCreatureInstance(giveSpeciesId, offered.level);
  tradedMon.isTraded = true;
  state.party[idx] = tradedMon;
  state.joedexCaught.add(tradedMon.speciesId);
  state.joedexSeen.add(tradedMon.speciesId);
  audio.playCry?.(tradedMon.speciesId);
  audio.playCatchSuccess?.() ?? audio.playEvolve?.();
  const activePos = state.mode === 'INTERIOR' ? G.interiors?.trainerPos : G.overworld?.trainerPos;
  if (activePos) {
    vfx.spawnBurst(activePos.clone().add(new THREE.Vector3(0, 1.1, 0)), 'Psychic', 28, 4.0, 0.8);
  }
  syncOverworldState();
  syncInteriorsState();
  saveGame(false);
  G.hud.setToast(
    `Link Trade complete! ${getDisplayName(offered)} → ${SPECIES[tradedMon.speciesId].name} (Lv.${tradedMon.level})`
  );
  G.hud.render(state);
}

export function handleNameRaterRename(idx, newName) {
  const mon = state.party?.[idx];
  if (!mon) return false;
  const speciesName = SPECIES[mon.speciesId]?.name || mon.name;
  const clean = String(newName ?? '').trim().slice(0, 12);
  mon.nickname = !clean || clean === speciesName ? null : clean;
  syncOverworldState();
  saveGame(false);
  G.hud.setToast(
    mon.nickname
      ? `${speciesName} is now named "${mon.nickname}"!`
      : `${speciesName} went back to its original name!`
  );
  G.hud.render(state);
  return true;
}

/**
 * Consumes Fresh Water, Soda Pop, or Lemonade (in that preference order) to
 * unlock the Saffron City gates and step the thirsty guard aside.
 */
export function tryGiveDrinkToSaffronGuard(gate = null, npcOverride = null) {
  let drinkLabel = null;
  if (hasKeyItem('fresh_water')) {
    removeKeyItem('fresh_water');
    drinkLabel = 'Fresh Water';
  } else if ((state.bag?.soda_pop ?? 0) > 0) {
    state.bag.soda_pop -= 1;
    drinkLabel = 'Soda Pop';
  } else if ((state.bag?.lemonade ?? 0) > 0) {
    state.bag.lemonade -= 1;
    drinkLabel = 'Lemonade';
  }
  if (!drinkLabel) return false;

  ensureStateSet('storyFlags').add('saffron_unlocked');
  audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect();
  syncOverworldState();
  syncInteriorsState();
  saveGame(false);
  G.hud.setToast(`Shared ${drinkLabel} with the Saffron Gate Guard! Saffron City gates are open!`);
  G.hud.render(state);
  const guardNpc = npcOverride || STORY_NPCS.find((s) => s.id === 'saffron_thirsty_guard');
  G.dialogueUI.show({
    speaker: gate?.blockedSpeaker || guardNpc?.name || 'Saffron Gate Guard',
    lines: formatDialogueLines(
      guardNpc?.dialogueSuccess || [
        `Oh! ${drinkLabel}?! Glug, glug... Phew, thanks a ton! You can pass into Saffron City anytime!`,
      ],
      { playerName: state.playerName, rivalName: state.rivalName }
    ),
    onComplete: () => {
      if (state.mode === 'OVERWORLD') {
        G.overworld?.playStoryNpcStepAside?.('saffron_thirsty_guard');
      }
    },
  });
  return true;
}
