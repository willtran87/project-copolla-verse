/**
 * BattleUI: HTML fragment builders (type/status pills, party balls, move detail, hit popups) and small battle lookups.
 * Methods are installed on BattleUI.prototype by ../battleUI.js (`this` is the BattleUI).
 */
import { TYPE_COLORS, STATUS_INFO, getTypeEffectiveness } from '../../data/types.js';
import { isSpecialMove } from '../../battle/battleMath.js';
import { escapeHtml } from '../escapeHtml.js';

export const renderHelpersMethods = {
  _normalizeBag(bagOrBalls) {
    if (typeof bagOrBalls === 'number') {
      return { joeball: bagOrBalls };
    }
    return bagOrBalls || {};
  },

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  },

  _renderTypePills(entity) {
    const types = Array.isArray(entity.types) && entity.types.length ? entity.types : [entity.type];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join('');
  },

  _renderStatusPill(entity) {
    if (!entity?.status) return '';
    // Badly poisoned (Toxic) shows as PSN like Gen 1, with the longer name for screen readers.
    const si =
      entity.status === 'toxic'
        ? { ...(STATUS_INFO?.poison || { shortCode: 'PSN', color: '#a855f7' }), label: 'Badly poisoned' }
        : STATUS_INFO?.[entity.status];
    if (!si) {
      const code = escapeHtml(String(entity.status).toUpperCase());
      return `<span class="status-pill" role="img" title="${code}" aria-label="${code}">${code}</span>`;
    }
    return `<span class="status-pill status-${escapeHtml(entity.status)}" role="img" title="${escapeHtml(si.label)}" aria-label="${escapeHtml(si.label)}" style="background:${si.color}">${escapeHtml(si.shortCode)}</span>`;
  },

  /**
   * HUD chips for non-zero stat stages, e.g. ATK+2 / SPD−1, from a {atk, def, spAtk, spDef, spd,
   * acc, eva} snapshot (BattleScene emits playerStages / enemyStages). The two special stages
   * collapse into one SPC chip while they are equal (Gen 1 has a single Special stat).
   */
  _renderStageBadges(stages) {
    if (!stages) return '';
    const chips = [];
    const push = (short, long, v) => {
      const n = Math.trunc(Number(v) || 0);
      if (!n) return;
      const up = n > 0;
      const sign = up ? '+' : '\u2212';
      const text = `${short}${sign}${Math.abs(n)}`;
      const aria = `${long} ${up ? 'raised' : 'lowered'} ${Math.abs(n)} stage${Math.abs(n) === 1 ? '' : 's'}`;
      chips.push(
        `<span class="stage-pill ${up ? 'stage-up' : 'stage-down'}" role="listitem" title="${aria}" aria-label="${aria}">${text}</span>`
      );
    };
    push('ATK', 'Attack', stages.atk);
    push('DEF', 'Defense', stages.def);
    if ((stages.spAtk || 0) === (stages.spDef || 0)) {
      push('SPC', 'Special', stages.spAtk);
    } else {
      push('S.ATK', 'Special Attack', stages.spAtk);
      push('S.DEF', 'Special Defense', stages.spDef);
    }
    push('SPD', 'Speed', stages.spd);
    push('ACC', 'Accuracy', stages.acc);
    push('EVA', 'Evasion', stages.eva);
    return chips.join('');
  },

  /** Stage snapshot for one side: the emitted one, else read from the creature (older states). */
  _stagesFor(state, side) {
    const emitted = side === 'player' ? state?.playerStages : state?.enemyStages;
    if (emitted) return emitted;
    const c = side === 'player' ? state?.player : state?.opponent || state?.wild;
    if (!c) return null;
    return {
      atk: c.atkStage,
      def: c.defStage,
      spAtk: c.spAtkStage,
      spDef: c.spDefStage,
      spd: c.spdStage,
      acc: c.accStage,
      eva: c.evaStage,
    };
  },

  /** Enemy-card stage row (wrapper included so the host can collapse when it is empty). */
  _renderEnemyStageRow(stages) {
    const chips = this._renderStageBadges(stages);
    return chips ? `<div class="stage-row enemy-stage-row" role="list" aria-label="Foe stat changes">${chips}</div>` : '';
  },

  _renderVolatileBadges(vol) {
    if (!vol) return '';
    const pills = [];
    if (vol.confused > 0) {
      pills.push('<span class="volatile-pill vol-conf" title="Confused">CONF</span>');
    }
    if (vol.leechSeed) {
      pills.push('<span class="volatile-pill vol-seed" title="Leech Seed">SEED</span>');
    }
    if (vol.reflect > 0) {
      pills.push(`<span class="volatile-pill vol-refl" title="Reflect (${escapeHtml(vol.reflect)} turns)">REFL</span>`);
    }
    if (vol.lightScreen > 0) {
      pills.push(`<span class="volatile-pill vol-lscr" title="Light Screen (${escapeHtml(vol.lightScreen)} turns)">LSCR</span>`);
    }
    if (vol.focusEnergy) {
      pills.push('<span class="volatile-pill vol-crit" title="Focus Energy (4x Crit Rate)">CRIT+</span>');
    }
    if (vol.substituteHp > 0) {
      pills.push(`<span class="volatile-pill vol-sub" title="Substitute (${escapeHtml(vol.substituteHp)} HP)">SUB</span>`);
    }
    if (vol.trappedTurns > 0) {
      pills.push('<span class="volatile-pill vol-trap" title="Trapped">TRAP</span>');
    }
    if (vol.disabledTurns > 0) {
      pills.push('<span class="volatile-pill vol-dis" title="Move Disabled">DIS</span>');
    }
    if (vol.mist > 0) {
      pills.push('<span class="volatile-pill vol-mist" title="Mist">MIST</span>');
    }
    if (vol.semiInvuln === 'fly') {
      pills.push('<span class="volatile-pill vol-invuln" title="Flying High">FLY</span>');
    } else if (vol.semiInvuln === 'dig') {
      pills.push('<span class="volatile-pill vol-invuln" title="Underground">DIG</span>');
    }
    if (pills.length === 0) return '';
    return `<div class="volatile-row">${pills.join('')}</div>`;
  },

  _renderPartyBallsHtml(team, label = '') {
    const list = Array.isArray(team) ? team.slice(0, 6) : [];
    const slots = Array.from({ length: 6 }, (_, i) => {
      const m = list[i];
      if (!m) {
        return '<span class="pkred-ball-slot is-empty" title="Empty"></span>';
      }
      if (m.hp <= 0) {
        return '<span class="pkred-ball-slot is-fainted" title="Fainted"></span>';
      }
      if (m.status) {
        return `<span class="pkred-ball-slot is-status" title="Status: ${escapeHtml(String(m.status).toUpperCase())}"></span>`;
      }
      return '<span class="pkred-ball-slot is-healthy" title="Healthy"></span>';
    }).join('');
    return `<div class="pkred-party-balls">${label ? `<span class="pkred-balls-label">${escapeHtml(label)}</span>` : ''}<div class="pkred-balls-row">${slots}</div></div>`;
  },

  _renderLevelUpBoxHtml(box) {
    if (!box) return '';
    const s = box.stats || {};
    const d = box.deltas || {};
    const specialDelta = Math.max(d.spAtk || 0, d.spDef || 0);
    const specialTotal = s.spAtk ?? s.spDef ?? 0;
    const rows = [
      ['ATTACK', d.atk || 0, s.atk ?? 0],
      ['DEFENSE', d.def || 0, s.def ?? 0],
      ['SPEED', d.spd || 0, s.spd ?? 0],
      ['SPECIAL', specialDelta, specialTotal],
      ['MAX HP', d.maxHp || 0, s.maxHp ?? 0],
    ];
    return `
      <div class="pkred-levelup-box" aria-live="polite">
        <div class="pkred-levelup-head">
          <span>${escapeHtml(String(box.name || '').toUpperCase())}</span>
          <span>:L${escapeHtml(box.level ?? '')}</span>
        </div>
        <div class="pkred-levelup-rows">
          ${rows
            .map(
              ([label, delta, total]) => `
            <div class="pkred-levelup-row">
              <span>${label}</span>
              <span class="pkred-levelup-delta">+${escapeHtml(delta)}</span>
              <span class="pkred-levelup-total">${escapeHtml(total)}</span>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  },

  _effectivenessHint(move, opponent) {
    if (move.category === 'status' || !move.power) {
      return { text: 'STATUS', cls: 'eff-status' };
    }
    const defTypes = Array.isArray(opponent.types) && opponent.types.length ? opponent.types : [opponent.type];
    const mult = getTypeEffectiveness(move.type, defTypes);
    if (mult === 0) return { text: '0x IMMUNE', cls: 'eff-immune' };
    if (mult >= 2) return { text: `${mult}x SUPER`, cls: 'eff-super' };
    if (mult > 1.05) return { text: `${mult}x SUPER`, cls: 'eff-super' };
    if (mult <= 0.45) return { text: `${mult}x WEAK`, cls: 'eff-weak' };
    if (mult < 0.95) return { text: `${mult}x RESIST`, cls: 'eff-resist' };
    return { text: '1x NORMAL', cls: 'eff-neutral' };
  },

  _categoryBadge(move) {
    if (move?.category === 'status' || !move?.power) {
      return '<span class="move-cat-badge cat-stat" title="Status move">STAT</span>';
    }
    // Same rule as the battle engine: Gen 1 picks physical/special from the move's type.
    if (isSpecialMove(move)) {
      return '<span class="move-cat-badge cat-spec" title="Special: uses Special stats">SPEC</span>';
    }
    return '<span class="move-cat-badge cat-phys" title="Physical: uses Attack / Defense">PHYS</span>';
  },

  _renderMoveDetailHtml(move, opp) {
    if (!move) {
      return '<div class="muted">Select a move</div>';
    }
    const tc = TYPE_COLORS[move.type] || TYPE_COLORS.Normal;
    const ppCur = move.isStruggle ? '--' : move.pp ?? move.maxPp ?? 15;
    const ppMax = move.isStruggle ? '--' : move.maxPp ?? 15;
    const eff = this._effectivenessHint(move, opp);
    const catBadge = this._categoryBadge(move);
    return `
      <div class="pkred-move-detail-top">
        <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(move.type)}</span>
        ${catBadge}
        <span class="eff-tag ${eff.cls}">${eff.text}</span>
      </div>
      <div class="pkred-move-detail-meta">
        <span>PP ${escapeHtml(ppCur)}/${escapeHtml(ppMax)}</span>
        <span>${move.power ? `PWR ${escapeHtml(move.power)}` : 'STATUS'}</span>
        <span>ACC ${move.isStruggle ? '--' : move.accuracy ? `${escapeHtml(move.accuracy)}%` : '--'}</span>
      </div>
    `;
  },

  _canUseMedicineOn(item, creature, { isActive = false, playerVolatiles = null } = {}) {
    if (!item || !creature) return false;
    if (item.revive) return creature.hp <= 0;
    if (creature.hp <= 0) return false;
    const hasConf = Boolean(isActive && (playerVolatiles?.confused ?? 0) > 0);
    if (item.fullRestore || (item.curesStatus && item.heal)) {
      return creature.hp < creature.maxHp || Boolean(creature.status) || hasConf;
    }
    if (item.curesStatus) return Boolean(creature.status) || hasConf;
    if (item.curesStatusType) {
      return (
        creature.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && creature.status === 'toxic')
      );
    }
    if (item.restorePp) {
      return (
        Array.isArray(creature.moves) &&
        creature.moves.some((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15))
      );
    }
    if (item.heal) return creature.hp < creature.maxHp;
    return false;
  },

  _typeTintInfo(moveType) {
    const tc = TYPE_COLORS[moveType] || TYPE_COLORS.Normal;
    const hexNum = typeof tc.glow === 'number' ? tc.glow : 0xf8f8f0;
    const hexStr = `#${hexNum.toString(16).padStart(6, '0')}`;
    const r = (hexNum >> 16) & 255;
    const g = (hexNum >> 8) & 255;
    const b = hexNum & 255;
    return { hexStr, rgb: `${r}, ${g}, ${b}` };
  },

  _renderImpactFlashHtml() {
    const f = this._activeImpactFlash;
    if (!f) return '';
    const durationMs = f.cls === 'is-crit-flash' ? 480 : f.cls === 'is-super-flash' ? 440 : 360;
    const elapsed = Math.max(0, Date.now() - f.ts);
    if (elapsed >= durationMs) return '';
    return `<div class="battle-impact-flash ${f.cls}" style="--impact-rgb:${f.rgb};animation-delay:-${elapsed}ms" aria-hidden="true"></div>`;
  },

  _renderHitPopup(targetKey, targetMon = null) {
    const p = this._activePopups[targetKey];
    if (!p) return '';
    const elapsed = Math.max(0, Date.now() - p.ts);
    if (elapsed >= 1050) return '';
    const isImmune = p.eff === 0;
    const isSuper = !isImmune && p.eff > 1.05;
    const isOhko =
      !isImmune &&
      Boolean(
        p.isOhko ||
        p.ohko ||
        (targetMon &&
          Number(targetMon.maxHp) > 0 &&
          Number(p.dmg) >= Number(targetMon.maxHp) &&
          Number(targetMon.hp) <= 0)
      );
    const tint = this._typeTintInfo(p.moveType);
    const cls = [
      'dmg-popup',
      isOhko ? 'is-ko' : '',
      p.crit ? 'is-crit' : '',
      isImmune ? 'is-immune' : isSuper ? 'is-super' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const joeBadgeHtml = isOhko
      ? '<span class="dmg-ko-tag">JOE-KO!</span>'
      : p.crit
      ? '<span class="dmg-crit-tag">J-CRIT!</span>'
      : '';
    return `
      <div class="${cls}" data-popup-target="${targetKey}" data-hit-ts="${p.ts}" style="--dmg-glow:${tint.hexStr};--dmg-rgb:${tint.rgb};animation-delay:-${elapsed}ms">
        ${joeBadgeHtml}
        ${isSuper ? '<span class="dmg-super-tag">SUPER EFFECTIVE!</span>' : ''}
        <span class="dmg-num">${isImmune ? 'IMMUNE!' : `-${escapeHtml(p.dmg)}`}</span>
      </div>
    `;
  },
};
