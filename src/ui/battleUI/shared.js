/**
 * BattleUI: helpers shared by the battle UI modules.
 */
import * as creaturesMod from '../../data/creatures.js';

export function getDisplayName(creature) {
  if (!creature) return '';
  if (typeof creaturesMod.getDisplayName === 'function') {
    return creaturesMod.getDisplayName(creature);
  }
  return creature.nickname || creature.name || '';
}
