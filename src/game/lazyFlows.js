import { loadLazy } from './lazyLoad.js';

let cachedFlows = null;
let pendingFlows = null;

/**
 * Lazily load all gameplay flow modules in a single shared chunk (`gameplay-flows`).
 * Concurrent callers share one in-flight promise; a failed load clears `pendingFlows`
 * so subsequent calls can retry.
 */
export function ensureGameplayFlows() {
  if (cachedFlows) return Promise.resolve(cachedFlows);
  if (!pendingFlows) {
    pendingFlows = loadLazy('Gameplay flows', () =>
      Promise.all([
        import('../flows/battleFlow.js'),
        import('../flows/fieldMoves.js'),
        import('../flows/overworldItems.js'),
        import('../flows/npcEvents.js'),
        import('../flows/gameCorner.js'),
        import('../flows/safari.js'),
        import('../flows/interactions/index.js'),
      ])
    )
      .then(([battleFlow, fieldMoves, overworldItems, npcEvents, gameCorner, safari, interactions]) => {
        cachedFlows = {
          startWildEncounter: battleFlow.startWildEncounter,
          startTrainerBattle: battleFlow.startTrainerBattle,
          handleBattleEnd: battleFlow.handleBattleEnd,
          handleUseFieldMove: fieldMoves.handleUseFieldMove,
          startFishingWithRod: fieldMoves.startFishingWithRod,
          toggleBicycle: fieldMoves.toggleBicycle,
          handlePoisonStep: fieldMoves.handlePoisonStep,
          teachTmInOverworld: overworldItems.teachTmInOverworld,
          useItemInOverworld: overworldItems.useItemInOverworld,
          handleNameRaterRename: npcEvents.handleNameRaterRename,
          handlePrizeCornerBuyCoins: gameCorner.handlePrizeCornerBuyCoins,
          handlePrizeCornerRedeem: gameCorner.handlePrizeCornerRedeem,
          hasCoinCase: gameCorner.hasCoinCase,
          MAX_GAME_COINS: gameCorner.MAX_GAME_COINS,
          syncSafariSession: safari.syncSafariSession,
          handleSafariStep: safari.handleSafariStep,
          handleInteract: interactions.handleInteract,
          testInteractionCounts: interactions.testInteractionCounts,
        };
        return cachedFlows;
      })
      .catch((err) => {
        pendingFlows = null;
        throw err;
      });
  }
  return pendingFlows;
}

/** Synchronous getter returning the cached gameplay flows object, or `null` before loaded. */
export function getGameplayFlows() {
  return cachedFlows;
}
