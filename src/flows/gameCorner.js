/**
 * Game Corner coins and Prize Corner purchases.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../data/creatures.js';
import { ITEMS } from '../data/items.js';
import { audio } from '../engine/audio.js';
import { addCreatureToCollection } from '../engine/saveSystem.js';
import { G } from '../game/context.js';
import { hasKeyItem, state } from '../game/state.js';
const {
  SPECIES,
  createCreatureInstance,
} = creaturesMod;

export const MAX_GAME_COINS = 9999;

export function hasCoinCase() {
  return hasKeyItem('coin_case') || (state.bag?.coin_case ?? 0) > 0;
}

export function ensureCoinBalance() {
  if (!Number.isFinite(Number(state.coins))) state.coins = 0;
  state.coins = Math.max(0, Math.floor(Number(state.coins)));
  return state.coins;
}

export function handlePrizeCornerBuyCoins(amount, cost) {
  if (!hasCoinCase()) {
    G.hud.setToast('You need a Coin Case first! Ask around the Celadon Diner.');
    return false;
  }
  ensureCoinBalance();
  if ((state.money ?? 0) < cost) return false;
  if (state.coins + amount > MAX_GAME_COINS) {
    G.hud.setToast(`Your Coin Case only holds ${MAX_GAME_COINS.toLocaleString()} Coins!`);
    return false;
  }
  state.money -= cost;
  state.coins += amount;
  return true;
}

export function handlePrizeCornerRedeem(prize) {
  if (!prize) return false;
  if (!hasCoinCase()) {
    G.hud.setToast('You need a Coin Case first! Ask around the Celadon Diner.');
    return false;
  }
  ensureCoinBalance();
  const cost = Number(prize.coins ?? prize.cost ?? prize.price ?? 0);
  if (state.coins < cost) return false;
  const isItem = Boolean(prize.itemId) && prize.kind !== 'species';
  if (isItem) {
    if (!ITEMS[prize.itemId]) return false;
    state.coins -= cost;
    state.bag[prize.itemId] = (state.bag[prize.itemId] ?? 0) + 1;
    G.hud.setToast(`Exchanged ${cost.toLocaleString()} Coins for ${ITEMS[prize.itemId].name}!`);
  } else if (prize.speciesId && SPECIES[prize.speciesId]) {
    state.coins -= cost;
    const mon = createCreatureInstance(prize.speciesId, prize.level || 12);
    const placement = addCreatureToCollection(state, mon);
    audio.playCry?.(prize.speciesId);
    G.hud.setToast(
      `Lv.${mon.level} ${SPECIES[prize.speciesId].name} ${
        placement?.location === 'pcBox' ? 'was sent to the PC Box!' : 'joined your party!'
      }`
    );
  } else {
    return false;
  }
  return true;
}
