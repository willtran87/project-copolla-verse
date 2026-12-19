/**
 * Overworld: Overworld cutscene entry points (thin wrappers around ../overworldCutscenes.js).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import {
  playPalletOakRescue,
  playOverworldTrainerDeparture,
  playSSAnneDeparture,
  playStoryNpcStepAside,
  playSnorlaxLeave,
  playPewterGuideEscort,
} from '../overworldCutscenes.js';

export const cutscenesMethods = {
  playPalletOakRescueCutscene(opts) {
    return playPalletOakRescue(this, opts);
  },

  async playTrainerDeparture(trainerId) {
    const found = this.trainerEntities.find((ent) => ent.data?.id === trainerId);
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playOverworldTrainerDeparture(this, trainerId);
  },

  playSSAnneDepartureCutscene(opts) {
    return playSSAnneDeparture(this, opts);
  },

  async playStoryNpcStepAside(storyNpcId) {
    const found = this.storyEntities.find((ent) => ent.data?.id === storyNpcId);
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playStoryNpcStepAside(this, storyNpcId);
  },

  async playSnorlaxDeparture(staticId) {
    const found = this.staticEntities.find(
      (ent) => ent.id === staticId || ent.aliasId === staticId
    );
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playSnorlaxLeave(this, staticId);
  },

  async playPewterGuideEscortCutscene(opts) {
    const found = this.storyEntities.find((ent) => ent.data?.id === 'pewter_guide');
    if (found && !found.inst) await this._ensureEntityModel(found);
    return playPewterGuideEscort(this, opts);
  },
};
