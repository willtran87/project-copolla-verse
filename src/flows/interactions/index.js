/**
 * Field interaction entry point: handleInteract dispatches a prompt to the area/NPC-family handlers in order.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { input } from '../../engine/input.js';
import { handleStoryEventInteract } from './storyEvents.js';
import { handleHomeAndHealingInteract } from './homeAndHealing.js';
import { handleFieldObjectInteract } from './fieldObjects.js';
import { handleServiceInteract } from './services.js';
import { handleStoryNpcInteract } from './storyNpcs.js';
import { handleNpcInteract } from './npcs.js';
import { handlePickupAndEncounterInteract } from './pickupsAndEncounters.js';
import { ensureStateSet } from '../../game/state.js';
import { gameState } from '../../game/gameState.js';

/** Field interaction counters (read by the e2e overlay matrix via the test API). */
export const testInteractionCounts = { interact: 0, door: 0 };

export function handleInteract(prompt) {
  testInteractionCounts.interact += 1;
  // Free field only: no menu/dialogue, cutscene, field script (fishing, HM, Nurse) or transition.
  if (!prompt || !gameState.canWalk()) return;
  input.releaseAll();

  ensureStateSet('storyFlags');
  const interactionId =
    prompt.storyNpc?.id || prompt.npc?.id || prompt.storyNpcId || prompt.id || prompt.kind;

  // Area / NPC-family handlers, in the original check order. Each returns true when it handled the prompt.
  if (handleStoryEventInteract(prompt, interactionId)) return;
  if (handleHomeAndHealingInteract(prompt)) return;
  if (handleFieldObjectInteract(prompt)) return;
  if (handleServiceInteract(prompt)) return;
  if (handleStoryNpcInteract(prompt)) return;
  if (handleNpcInteract(prompt)) return;
  if (handlePickupAndEncounterInteract(prompt)) return;
}
