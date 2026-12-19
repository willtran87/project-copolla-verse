// Battle RULES (no three.js / DOM): Move execution, stage 1: Metronome, Mirror Move, Bide,
// charge/semi-invulnerable moves, Thrash/Rage locks, announce + windup, misses.
// Installed on BattleScene.prototype; presentation is reached only through the presenter seam
// (this._say/_wait*/_emitUI, this.sfx, this.battleVfx, model handles, presentation/fxSeam.js).
import { rollAccuracy } from '../battleMath.js';
import { getDisplayName, getMetronomePool } from './battleState.js';

export const attackMethods = {
  async _performAttack(
    attacker,
    defender,
    atkModel,
    defModel,
    move,
    isPlayerAttack,
    isContinuation = false,
    metaDepth = 0
  ) {
    const atkPrefix = isPlayerAttack ? '' : this._enemyLabelPrefix();
    const defPrefix = isPlayerAttack ? this._enemyLabelPrefix() : '';
    const atkName = getDisplayName(attacker);
    const defName = getDisplayName(defender);
    const atkVol = isPlayerAttack ? this.playerVolatiles : this.enemyVolatiles;
    const defVol = isPlayerAttack ? this.enemyVolatiles : this.playerVolatiles;

    const mid = String(move.id || '').toLowerCase();
    const mname = String(move.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const animOff = this.options?.battleAnims === false;
    const atkBasePos = this._sideBasePos(isPlayerAttack);
    const defBasePos = this._sideBasePos(!isPlayerAttack);
    const choreo = this._choreoFor(move);
    const vfxInfo = this._classifyMoveVfx(move);
    const toPos = this._attackTargetPos(defModel);
    let fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);

    // Record the move actually executed, including one called by Metronome / Mirror Move,
    // so a later Mirror Move or Mimic copies it (Gen 1 behaviour).
    if (mid !== 'metronome' && mid !== 'mirror_move' && mname !== 'metronome' && mname !== 'mirrormove') {
      atkVol.lastMoveUsed = move;
    }

    this._focusAttackCamera(isPlayerAttack);

    const moveAnnounce = `${atkPrefix}${atkName} used ${move.name}!`;

    // Metronome
    if (mid === 'metronome' || mname === 'metronome') {
      this._emitUI(moveAnnounce);
      this._playCastClip(atkModel, choreo);
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('metronome', fromPos, fromPos, {
        style: move.vfx || move.type || 'Normal',
        move,
        animOff,
      });
      await this._waitAnnounce(moveAnnounce, 240);
      if (!this.active) return 'ended';
      if (metaDepth >= 2) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      const pool = getMetronomePool();
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (!picked) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      await this._say(`${atkPrefix}${atkName} waggled a finger!`, 800);
      if (!this.active) return 'ended';
      return await this._performAttack(
        attacker,
        defender,
        atkModel,
        defModel,
        picked,
        isPlayerAttack,
        false,
        metaDepth + 1
      );
    }

    // Mirror Move
    if (mid === 'mirror_move' || mname === 'mirrormove') {
      this._emitUI(moveAnnounce);
      this._playCastClip(atkModel, choreo);
      atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
      this.battleVfx?.playStatusMove('mirrormove', fromPos, toPos, {
        style: move.vfx || move.type || 'Flying',
        move,
        animOff,
      });
      await this._waitAnnounce(moveAnnounce, 300);
      if (!this.active) return 'ended';
      const foeLast = defVol.lastMoveUsed;
      if (
        metaDepth >= 2 ||
        !foeLast ||
        String(foeLast.id || '').toLowerCase() === 'mirror_move' ||
        String(foeLast.id || '').toLowerCase() === 'metronome'
      ) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      return await this._performAttack(
        attacker,
        defender,
        atkModel,
        defModel,
        foeLast,
        isPlayerAttack,
        false,
        metaDepth + 1
      );
    }

    // Bide (2-turn store, then 2x stored damage)
    const isBide = Boolean(move.bide || mid === 'bide' || mid === 'tm_bide' || mname === 'bide');
    if (isBide) {
      this._playCastClip(atkModel, choreo);
      // Also reached via Metronome (metaDepth 1): Bide then locks in like a normal use.
      if (!isContinuation) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        atkVol.bideTurns = 2;
        atkVol.bideDamage = 0;
        atkVol.bideMove = move;
        this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
        await this._say(`${atkPrefix}${atkName} is storing energy!`, 900);
        atkModel?.play('Idle');
        return 'ok';
      }
      if (isContinuation && atkVol.bideTurns > 1) {
        atkModel?.triggerJuice?.(choreo.statusJuice, choreo.statusOpts);
        atkVol.bideTurns -= 1;
        this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
        await this._say(`${atkPrefix}${atkName} is storing energy!`, 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      atkModel?.triggerJuice?.(choreo.castJuice || 'heavy_slam', { intensity: 1.25, ...choreo.castOpts });
      const stored = Math.max(0, atkVol.bideDamage || 0);
      atkVol.bideTurns = 0;
      atkVol.bideDamage = 0;
      atkVol.bideMove = null;
      const unleashMsg = `${atkPrefix}${atkName} unleashed energy!`;
      await this._say(unleashMsg, 450);
      if (!this.active) return 'ended';
      if (stored <= 0) {
        await this._say('But it failed!', 850);
        atkModel?.play('Idle');
        return 'ok';
      }
      const bideDmg = stored * 2;
      const hpBefore = defender.hp;
      const hitRes = this._applyDamageToTarget(defender, defVol, bideDmg, 'Normal');
      const hpLost = Math.max(0, hpBefore - defender.hp);
      this._playDefHitReaction(defModel, choreo.hitJuice);
      defModel?.flash(0xffffff, animOff ? 70 : 150);
      this.battleVfx?.playMoveImpact(move, toPos, {
        eff: 1,
        crit: false,
        hitIndex: 0,
        totalHits: 1,
        isOhko: false,
        isExplode: false,
        animOff,
      });
      this.sfx.playHit();
      this._emitUI(unleashMsg, {
        hitEvent: {
          target: isPlayerAttack ? 'enemy' : 'player',
          dmg: bideDmg,
          crit: false,
          eff: 1,
          moveType: move.type || 'Normal',
          ts: Date.now(),
        },
      });
      await this._waitHpDrain(hpLost, defender.maxHp, 200);
      if (hitRes.hitSubstitute) {
        await this._say(
          hitRes.subBroke
            ? 'The substitute faded!'
            : `The substitute took damage for ${defName}!`,
          800
        );
      }
      atkModel?.play('Idle');
      defModel?.play('Idle');
      return 'ok';
    }

    // 2-Turn Charge / Semi-Invulnerable moves
    const isChargeMove = Boolean(
      move.charge ||
        mid === 'fly' ||
        mid === 'dig' ||
        mid === 'solarbeam' ||
        mid === 'solar_beam' ||
        mid === 'skull_bash' ||
        mid === 'razor_wind' ||
        mid === 'sky_attack' ||
        mname === 'fly' ||
        mname === 'dig' ||
        mname === 'solarbeam' ||
        mname === 'skullbash' ||
        mname === 'razorwind' ||
        mname === 'skyattack'
    );
    if (isChargeMove && !isContinuation && metaDepth === 0) {
      atkVol.chargingMove = move;
      this._playCastClip(atkModel, choreo);
      let chargeMsg = `${atkPrefix}${atkName} is glowing!`;
      if (mid === 'fly' || mname === 'fly') {
        atkVol.semiInvuln = 'fly';
        this._setModelElevation(atkModel, 'fly');
        atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} flew up high!`;
      } else if (mid === 'dig' || mname === 'dig') {
        atkVol.semiInvuln = 'dig';
        this._setModelElevation(atkModel, 'dig');
        atkModel?.triggerJuice?.('dig_drill', { drill: true, charge: true });
        chargeMsg = `${atkPrefix}${atkName} dug a hole!`;
      } else if (mid === 'solarbeam' || mid === 'solar_beam' || mname === 'solarbeam') {
        atkModel?.triggerJuice?.('psychic_levitate', choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} took in sunlight!`;
      } else if (mid === 'skull_bash' || mname === 'skullbash') {
        atkModel?.triggerJuice?.('fortify_tuck', { tuck: true });
        chargeMsg = `${atkPrefix}${atkName} lowered its head!`;
      } else if (mid === 'razor_wind' || mname === 'razorwind') {
        atkModel?.triggerJuice?.('spin_vortex', choreo.windupOpts);
        chargeMsg = `${atkPrefix}${atkName} made a whirlwind!`;
      } else {
        atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
      }
      fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);
      this.sfx.playMoveCharge?.(vfxInfo.archetype, vfxInfo.style);
      this.battleVfx?.playChargeEffect(move, fromPos, toPos, { animOff });
      await this._say(chargeMsg, 950);
      atkModel?.play('Idle');
      return 'ok';
    }
    if (isChargeMove && isContinuation) {
      atkVol.chargingMove = null;
      atkVol.semiInvuln = null;
      if (this._setModelElevation(atkModel, 'ground')) {
        fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);
      }
    }

    // Thrash / Petal Dance rampage tracking
    const isRampage =
      mid === 'thrash' || mid === 'petal_dance' || mname === 'thrash' || mname === 'petaldance';
    if (isRampage) {
      if (!isContinuation && metaDepth === 0) {
        atkVol.rampageTurns = 1 + Math.floor(Math.random() * 2);
        atkVol.rampageMove = move;
      } else if (isContinuation) {
        atkVol.rampageTurns = Math.max(0, (atkVol.rampageTurns || 1) - 1);
      }
    }
    // Gen-1 Rage lock-in (attacking move only; exclude Dragon Rage & status Rage)
    const isRageMove =
      (mid === 'rage' || mid === 'tm20_rage' || mname === 'rage') &&
      String(move.category || '').toLowerCase() !== 'status';
    if (isRageMove && metaDepth === 0) {
      atkVol.rageActive = true;
      atkVol.rageMove = move;
    }

    this._emitUI(moveAnnounce);
    await this._waitAnnounce(moveAnnounce, 140);
    if (!this.active) return 'ended';
    this._playCastClip(atkModel, choreo);
    atkModel?.triggerJuice?.(choreo.windupJuice, choreo.windupOpts);
    this._triggerSkillCameraAccent(move, 'windup', animOff);
    this.sfx.playMoveWindup?.(vfxInfo.archetype, vfxInfo.style);
    this.battleVfx?.playMoveWindup(move, fromPos, toPos, { animOff });
    await this._wait(300, true);
    if (!this.active) return 'ended';
    fromPos = this._resolveMoveFromPos(atkModel, choreo.anchor, atkBasePos, toPos);

    const isExplode = Boolean(
      move.explode ||
        mid === 'selfdestruct' ||
        mid === 'explosion' ||
        mname === 'selfdestruct' ||
        mname === 'explosion'
    );
    const isJumpCrash =
      mid === 'hi_jump_kick' ||
      mid === 'jump_kick' ||
      mname === 'highjumpkick' ||
      mname === 'jumpkick';
    const isOhko = Boolean(
      move.ohko ||
        mid === 'fissure' ||
        mid === 'tm_fissure' ||
        mid === 'guillotine' ||
        mid === 'horn_drill' ||
        mname === 'fissure' ||
        mname === 'guillotine' ||
        mname === 'horndrill'
    );
    const isSelfMove = Boolean(
      move.selfHeal ||
        move.screen ||
        move.focusEnergy ||
        move.statBoost ||
        mid === 'rest' ||
        mname === 'rest' ||
        mid === 'recover' ||
        mname === 'recover' ||
        mid === 'softboiled' ||
        mid === 'soft_boiled' ||
        mname === 'softboiled' ||
        mid === 'haze' ||
        mname === 'haze' ||
        mid === 'splash' ||
        mname === 'splash' ||
        mid === 'substitute' ||
        mname === 'substitute' ||
        mid === 'teleport' ||
        mname === 'teleport' ||
        mid === 'mist' ||
        mname === 'mist' ||
        mid === 'conversion' ||
        mname === 'conversion' ||
        mid === 'counter' ||
        mname === 'counter'
    );
    const alwaysHits = Boolean(
      move.alwaysHits ||
        mid === 'swift' ||
        mname === 'swift' ||
        isSelfMove ||
        mid === 'transform'
    );

    // Semi-invulnerable miss check (Fly / Dig)
    if (defVol.semiInvuln && !isSelfMove) {
      const hpBefore = attacker.hp;
      if (isExplode) attacker.hp = 0;
      if (isJumpCrash) attacker.hp = Math.max(0, attacker.hp - 1);
      atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
      this.sfx.playMiss?.();
      await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
      if (isJumpCrash && attacker.hp < hpBefore) {
        this.sfx.playHit?.();
        atkModel?.flash?.(0xffffff, 120);
        atkModel?.triggerJuice?.('hit');
        await Promise.all([
          this._say(`${atkPrefix}${atkName} kept going and crashed!`, 750),
          this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150),
        ]);
      } else if (isExplode && hpBefore > 0) {
        await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
      }
      if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
      atkModel?.play('Idle');
      return 'ok';
    }

    // Accuracy check (non-OHKO, non-alwaysHits)
    if (!alwaysHits && !isOhko) {
      if (!rollAccuracy(move.accuracy ?? 100, attacker.accStage, defender.evaStage)) {
        const hpBefore = attacker.hp;
        if (isExplode) attacker.hp = 0;
        if (isJumpCrash) {
          attacker.hp = Math.max(0, attacker.hp - 1);
        }
        atkModel?.triggerJuice?.('lunge', { intensity: 0.45, duration: 0.16 });
        this.sfx.playMiss?.();
        await this._say(`${atkPrefix}${atkName}'s attack missed!`, 850);
        if (isJumpCrash && attacker.hp < hpBefore) {
          this.sfx.playHit?.();
          atkModel?.flash?.(0xffffff, 120);
          atkModel?.triggerJuice?.('hit');
          await Promise.all([
            this._say(`${atkPrefix}${atkName} kept going and crashed!`, 750, {
              hitEvent: {
                target: isPlayerAttack ? 'player' : 'enemy',
                dmg: hpBefore - attacker.hp,
                crit: false,
                eff: 1,
                moveType: move.type || 'Fighting',
                ts: Date.now(),
              },
            }),
            this._waitHpDrain(hpBefore - attacker.hp, attacker.maxHp, 150),
          ]);
        } else if (isExplode && hpBefore > 0) {
          await this._waitHpDrain(hpBefore, attacker.maxHp, 150);
        }
        if (isRampage) await this._applyRampageFatigue(attacker, atkVol, atkPrefix, atkName);
        atkModel?.play('Idle');
        return 'ok';
      }
    }

    const ctx = {
      attacker,
      defender,
      atkModel,
      defModel,
      move,
      isPlayerAttack,
      atkPrefix,
      defPrefix,
      atkName,
      defName,
      atkVol,
      defVol,
      mid,
      mname,
      animOff,
      atkBasePos,
      defBasePos,
      choreo,
      vfxInfo,
      toPos,
      fromPos,
      moveAnnounce,
      isRampage,
      isExplode,
      isJumpCrash,
      isOhko,
    };
    const supportRes = await this._resolveSupportMove(ctx);
    if (supportRes !== undefined) return supportRes;
    return await this._resolveDamagingMove(ctx);
  },
};
