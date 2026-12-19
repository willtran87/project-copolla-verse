/**
 * InteriorManager methods — Cutscene glue: thin wrappers that run the scripted room scenes from ../interiorCutscenes.js.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import {
  playLabOakArrival,
  playLabStarterRivalPick,
  playLabRivalApproach,
  playLabRivalExit,
  playLabParcelRivalScene,
  playViridianMartParcelScene,
  playMtMoonFossilTakeScene,
  playIndoorTrainerDeparture,
  playBillTransformation,
  playTowerMarowakAscend,
} from '../interiorCutscenes.js';

export const cutsceneMethods = {
  playLabOakArrival(opts) {
    return playLabOakArrival(this, opts);
  },

  playLabStarterRivalPick(rivalStarterId, opts) {
    return playLabStarterRivalPick(this, rivalStarterId, opts);
  },

  playLabRivalApproach(opts) {
    return playLabRivalApproach(this, opts);
  },

  playLabRivalExit() {
    return playLabRivalExit(this);
  },

  playLabParcelRivalScene(opts) {
    return playLabParcelRivalScene(this, opts);
  },

  playViridianMartParcelScene(opts) {
    return playViridianMartParcelScene(this, opts);
  },

  playMtMoonFossilTakeScene(chosenChoice, opts) {
    return playMtMoonFossilTakeScene(this, chosenChoice, opts);
  },

  playIndoorTrainerDeparture(trainerId) {
    return playIndoorTrainerDeparture(this, trainerId);
  },

  playBillTransformation(opts) {
    return playBillTransformation(this, opts);
  },

  playTowerMarowakAscend() {
    return playTowerMarowakAscend(this);
  },
};
