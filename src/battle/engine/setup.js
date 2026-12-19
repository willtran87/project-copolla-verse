// Battle RULES (no three.js / DOM): startBattle: battle state reset, party / foe creation, then
// hands over to the presenter for models and the intro.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { createCreatureInstance } from '../../data/creatures.js';
import * as trainersMod from '../../data/trainers.js';
import { resolveTrainerPartyDefs } from './trainerParty.js';
import {
  GEN1_BADGE_ORDER,
  TURN_PHASE,
  createEmptyVolatiles,
  getDisplayName,
  resetStages,
} from './battleState.js';

export const setupMethods = {
  async startBattle({
    mode = 'wild',
    party,
    wildSpeciesId,
    wildLevel,
    trainer = null,
    biome = 'meadow',
    options = null,
    playerName = null,
    rivalName = null,
    rivalStarterId = null,
    starterId = null,
    joedexCaught = null,
    badgeCount = 0,
    badges = [],
    skipIntro = false,
    unidentifiedGhost = false,
    staticId = null,
    onStateUpdate,
  }) {
    if (options) this.setOptions(options);
    if (typeof playerName === 'string' && playerName.trim()) this.playerName = playerName.trim();
    if (typeof rivalName === 'string' && rivalName.trim()) this.rivalName = rivalName.trim();
    this.rivalStarterId = rivalStarterId || null;
    this.unidentifiedGhost = Boolean(unidentifiedGhost);
    if (this._shiftResolve) this.respondShiftPrompt(null);

    this.onStateUpdate = onStateUpdate;
    this.party = party || [];
    this.mode = trainer ? 'trainer' : mode;
    this.trainer = trainer;
    this.trainerDisplayName = trainer ? this._formatTrainerDisplay(trainer) : null;
    this.enemyTeam = [];
    this.enemyIndex = 0;
    this.evolutionsPending = [];
    this.pendingMoveLearns = [];
    this.escapeAttempts = 0;
    this.joedexCaught = joedexCaught;

    const badgeArr = Array.isArray(badges)
      ? badges
      : badges instanceof Set
      ? [...badges]
      : [];
    this.badgeCount = Math.max(0, Number(badgeCount) || badgeArr.length || 0);
    // Obedience caps only apply when the caller actually supplied a badge collection.
    this.playerBadges =
      Array.isArray(badges) || badges instanceof Set ? new Set(badgeArr) : null;
    if (badgeArr.length > 0) {
      this.badges = new Set(badgeArr);
    } else {
      this.badges = new Set(GEN1_BADGE_ORDER.slice(0, Math.min(8, this.badgeCount)));
    }

    this.payDayCoins = 0;
    this.participants = new Set();
    this.enemyUsedItemCount = 0;
    this.turnCount = 0;
    this.battleMeta = { staticId: staticId || null };
    this._plannedEnemyMove = null;
    this.playerVolatiles = createEmptyVolatiles();
    this.enemyVolatiles = createEmptyVolatiles();
    this.active = true;
    this._battleEpoch += 1;
    this._animDepth = 0;
    this.turnPhase = TURN_PHASE.CHOOSING;

    const arenaBiome =
      biome === 'lab' || trainer?.isLabBattle
        ? 'lab'
        : biome === 'gym' || (trainer?.isGymLeader && !trainer?.isChampion)
        ? 'gym'
        : trainer?.isChampion
        ? 'summit'
        : biome || (this.mode === 'legendary' ? 'summit' : 'meadow');
    this._showArena(arenaBiome);

    for (const c of this.party) resetStages(c);

    let activeIdx = this.party.findIndex((c) => c.hp > 0);
    if (activeIdx < 0) activeIdx = 0;
    this.playerCreature = this.party[activeIdx];
    if (this.playerCreature) {
      this.participants.add(this.playerCreature.uid || this.playerCreature.speciesId);
    }

    if (this.mode === 'trainer' && trainer) {
      const defs = resolveTrainerPartyDefs(trainer, { rivalStarterId, starterId, party: this.party });

      this.enemyTeam = defs.map((d) => createCreatureInstance(d.speciesId, d.level));
      this.wildCreature = this.enemyTeam[0];

      await this._spawnTrainerNpcModel(trainer);
    } else {
      this.wildCreature = createCreatureInstance(wildSpeciesId, wildLevel);
      if (this.unidentifiedGhost) {
        this.wildCreature.nickname = 'GHOST';
      }
    }

    await this._spawnBattleModels();
    if (this.unidentifiedGhost) this._applyUnidentifiedGhostLook();
    this._preloadBenchModels();
    this._resetBattleCamera();

    const wildLabel = getDisplayName(this.wildCreature);
    if (this.mode === 'trainer') {
      this._setModelVisible(this.playerModel, false);
      this._setModelVisible(this.wildModel, false);
      this.busy = true;
      this._playTrainerIntroSequence(wildLabel);
    } else if (this.mode === 'demo') {
      this._setModelVisible(this.playerModel, false);
      this.busy = true;
      this._playOldManDemoSequence();
    } else if (!skipIntro) {
      this._setModelVisible(this.playerModel, false);
      this.busy = true;
      this._playWildIntroSequence(wildLabel);
    } else {
      this._playInstantWildSendOut();
      const openMsg =
        this.mode === 'legendary'
          ? `A wild ${wildLabel} appeared!`
          : this.mode === 'static'
          ? `${wildLabel} attacked!`
          : `A wild ${wildLabel} appeared!`;
      this._emitUI(openMsg);
    }
  },

  _formatDialogueText(text) {
    const safePlayer = this.playerName || 'Joe';
    const safeRival = this.rivalName || 'EVIL JOE';
    return String(text ?? '')
      .replace(/\{PLAYER\}/gi, safePlayer)
      .replace(/\{RIVAL\}/gi, safeRival)
      .replace(/\bVance\b/g, safeRival);
  },

  _formatTrainerDisplay(trainer) {
    if (!trainer) return null;
    if (typeof trainersMod.formatTrainerName === 'function') {
      return trainersMod.formatTrainerName(trainer, this.rivalName);
    }
    let name = trainer.name || 'Trainer';
    if (
      (trainer.id === 'rival_1' ||
        trainer.id === 'rival_2' ||
        String(trainer.id || '').startsWith('rival') ||
        trainer.id === 'champion_rival' ||
        trainer.partyByRivalStarter ||
        trainer.usesRivalStarter ||
        trainer.usesRivalEvolvedStarter) &&
      this.rivalName
    ) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    return name;
  },
};
