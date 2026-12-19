// Pure trainer-party resolution (no three.js / DOM): which species and levels a trainer sends out,
// including the rival's starter-dependent ace.
import { SPECIES } from '../../data/creatures.js';
import * as trainersMod from '../../data/trainers.js';

/**
 * Party definitions ({ speciesId, level }[]) for `trainer`. Rival trainers resolve their starter
 * placeholder from `rivalStarterId`, else the counter of the player's starter (`starterId`, or
 * the first starter-line creature found in `party`).
 */
export function resolveTrainerPartyDefs(trainer, { rivalStarterId = null, starterId = null, party = [] } = {}) {
  let defs = [...(trainer.party || trainer.team || [])];
  if (trainer.partyByRivalStarter || trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) {
    const counterFallback = { pyrojoe: 'aquajoe', bulbajoe: 'pyrojoe', aquajoe: 'bulbajoe' };
    const evolvedFallback = { pyrojoe: 'blazojoe', bulbajoe: 'florajoe', aquajoe: 'hydrojoe' };
    const baseFromEvolved = {
      blazojoe: 'pyrojoe',
      charmeleonjoe: 'pyrojoe',
      florajoe: 'bulbajoe',
      ivysaurjoe: 'bulbajoe',
      hydrojoe: 'aquajoe',
      wartortlejoe: 'aquajoe',
    };
    const resolveCounter = (id) =>
      typeof trainersMod.getCounterStarter === 'function'
        ? trainersMod.getCounterStarter(id)
        : counterFallback[id] || 'aquajoe';
    const resolveEvolved = (id) =>
      typeof trainersMod.getEvolvedStarter === 'function'
        ? trainersMod.getEvolvedStarter(id)
        : evolvedFallback[id] || SPECIES[id]?.evolvesTo?.speciesId || id;

    let resolvedRivalBase = rivalStarterId;
    if (!resolvedRivalBase || !SPECIES[resolvedRivalBase]) {
      let pStarter = starterId;
      if (!pStarter) {
        const foundStarter = party.find((c) =>
          [
            'pyrojoe',
            'bulbajoe',
            'aquajoe',
            'charmeleonjoe',
            'ivysaurjoe',
            'wartortlejoe',
            'blazojoe',
            'florajoe',
            'hydrojoe',
          ].includes(c.speciesId)
        );
        if (foundStarter) {
          pStarter = baseFromEvolved[foundStarter.speciesId] || foundStarter.speciesId;
        }
      }
      resolvedRivalBase = resolveCounter(pStarter || 'pyrojoe');
    } else if (baseFromEvolved[resolvedRivalBase]) {
      resolvedRivalBase = baseFromEvolved[resolvedRivalBase];
    }

    if (trainer.partyByRivalStarter && Array.isArray(trainer.partyByRivalStarter[resolvedRivalBase])) {
      defs = trainer.partyByRivalStarter[resolvedRivalBase].map((d) => ({ ...d }));
    } else if (trainer.usesRivalStarter || trainer.usesRivalEvolvedStarter) {
      const rivalAceId = trainer.usesRivalEvolvedStarter
        ? resolveEvolved(resolvedRivalBase)
        : resolvedRivalBase;

      if (rivalAceId && SPECIES[rivalAceId]) {
        const starterAll = new Set([
          'pyrojoe',
          'bulbajoe',
          'aquajoe',
          'blazojoe',
          'florajoe',
          'hydrojoe',
        ]);
        const placeholderIdx = defs.findIndex((d) => starterAll.has(d.speciesId));
        const aceLevel =
          trainer.rivalStarterLevel ??
          (defs.length > 0
            ? Math.max(...defs.map((d) => d.level || 6))
            : trainer.usesRivalEvolvedStarter
            ? 13
            : 6);
        if (placeholderIdx >= 0) {
          defs[placeholderIdx] = { ...defs[placeholderIdx], speciesId: rivalAceId };
        } else {
          defs.push({ speciesId: rivalAceId, level: aceLevel });
        }
      }
    }
  }
  return defs;
}
