import { TYPE_COLORS } from '../data/types.js';
import { BADGE_LIST } from '../data/trainers.js';
import { SPECIES_LIST } from '../data/creatures.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { KbCursor } from './kbCursor.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPlaytime(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export class HallOfFameUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden hof-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.phase = 'hof'; // 'inducting' | 'hof' | 'credits'
    this._inductIdx = 0;
    this._inductTimer = null;
    this._popLayer = null;
    // Keyboard cursor over the action buttons (hof / credits phases). Default = the button that
    // advance() would trigger, so plain confirm behaves exactly as before.
    this._kb = new KbCursor(() => this.el, '.hof-actions-row button', {
      preferred: () =>
        this.el.querySelector('#btn-hof-next, #btn-hof-credits, #btn-credits-finish'),
    }).trackPointer();
    this._onKey = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.is('cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        if (this.phase === 'inducting' || !this._kb.current()) this.advance();
        else this._kb.activate();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        if (this.phase !== 'inducting') this._kb.move(ctx);
      } else if (ctx.code === 'Tab') {
        e.preventDefault();
      }
    };
  }

  _clearInductTimer() {
    if (this._inductTimer !== null) {
      clearTimeout(this._inductTimer);
      this._inductTimer = null;
    }
  }

  _getWinningTeam() {
    const s = this.state || {};
    return Array.isArray(s.hallOfFameTeam) && s.hallOfFameTeam.length > 0
      ? s.hallOfFameTeam
      : Array.isArray(s.party)
        ? s.party
        : [];
  }

  _showInductee(idx) {
    this._clearInductTimer();
    const team = this._getWinningTeam();
    if (!this.isOpen || idx >= team.length) {
      this.phase = 'hof';
      this.render();
      return;
    }
    this.phase = 'inducting';
    this._inductIdx = idx;
    const member = team[idx];
    if (member?.speciesId) {
      audio.playCreatureCry?.(member.speciesId);
    }
    this.render();
    this._inductTimer = setTimeout(() => {
      if (!this.isOpen || this.phase !== 'inducting') return;
      this._showInductee(idx + 1);
    }, 3400);
  }

  open(state) {
    this.state = state || {};
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('hallOfFame', this._onKey, { isActive: () => this.isOpen });
    this._kb.reset();
    this._kbPhase = null;
    this.el.classList.remove('hidden');
    audio.playHallOfFame?.() ?? audio.playBadge?.();
    const team = this._getWinningTeam();
    if (team.length > 0) {
      this._showInductee(0);
    } else {
      this.phase = 'hof';
      this.render();
    }
  }

  close(skipOnClose = false) {
    if (!this.isOpen) return;
    this._clearInductTimer();
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.phase = 'hof';
    this.el.classList.add('hidden');
    if (!skipOnClose) {
      this.handlers.onClose?.();
    }
  }

  rollCredits() {
    if (!this.isOpen || !this.state) return;
    this._clearInductTimer();
    this.phase = 'credits';
    audio.playMusic?.('credits', { fadeOut: 0.45, fadeIn: 0.55, restart: true });
    this.render();
  }

  advance() {
    if (!this.isOpen) return;
    audio.playSelect?.();
    if (this.phase === 'inducting') {
      this._showInductee(this._inductIdx + 1);
    } else if (this.phase === 'hof') {
      this.rollCredits();
    } else {
      this.close(true);
      this.handlers.onContinue?.();
    }
  }

  _hasBadge(badges, id) {
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _renderTypePills(c) {
    const types = Array.isArray(c.types) && c.types.length ? c.types : [c.type || 'Normal'];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${escapeHtml(t)}</span>`;
      })
      .join(' ');
  }

  _renderCreditsPhase(s) {
    const playerName = s.playerName || 'Joe';
    const rivalName = s.rivalName || 'Rival Joe';
    const caughtCount = s.joedexCaught?.size ?? s.joedexCaught?.length ?? 0;
    const playTime = formatPlaytime(s.playTimeSec ?? 0);
    const winningTeam =
      Array.isArray(s.hallOfFameTeam) && s.hallOfFameTeam.length > 0
        ? s.hallOfFameTeam
        : Array.isArray(s.party)
          ? s.party
          : [];
    const teamLine = winningTeam.map((c) => `${c.name} (Lv.${c.level})`).join(' • ') || 'Champion Party';

    this.el.innerHTML = `
      <div class="modal-card hof-card" role="dialog" aria-modal="true" aria-label="Champion Ending Credits">
        <div class="hof-hero" style="margin-bottom:12px;padding-bottom:12px">
          <div class="brand-badge">🎬 COPOLLAMON RED • ENDING CREDITS</div>
          <h2 style="font-size:24px">CONGRATULATIONS, CHAMPION ${escapeHtml(playerName.toUpperCase())}!</h2>
        </div>

        <div class="hof-credits-stage">
          <div class="hof-credits-roll">
            <div class="hof-credit-block">
              <h4>COPOLLAMON RED</h4>
              <p>A 3D Copollamon Taming Adventure</p>
            </div>
            <div class="hof-credit-block">
              <h4>NEW REGIONAL CHAMPION</h4>
              <p>${escapeHtml(playerName)} (ID No. ${String(s.trainerId ?? 42069).padStart(5, '0')})</p>
            </div>
            <div class="hof-credit-block">
              <h4>WINNING HALL OF FAME TEAM</h4>
              <p>${escapeHtml(teamLine)}</p>
            </div>
            <div class="hof-credit-block">
              <h4>RESEARCH DIRECTOR</h4>
              <p>Prof. Joe · Pallet Town Lab</p>
            </div>
            <div class="hof-credit-block">
              <h4>RIVAL &amp; ELITE FOUR</h4>
              <p>Rival ${escapeHtml(rivalName)} • Lorelei Joe • Bruno Joe • Agatha Joe • Lance Joe</p>
            </div>
            <div class="hof-credit-block">
              <h4>COPOLLA GYM LEADERS</h4>
              <p>Brock Joe • Misty Joe • Lt. Joe • Erika Joe • Koga Joe • Sabrina Joe • Blaine Joe • Giovanni Joe</p>
            </div>
            <div class="hof-credit-block">
              <h4>COPOLLA ALLIES &amp; HOSTS</h4>
              <p>Mama Joe • Daisy Joe • Bill Joe • Mr. Fuji Joe • Silph President Joe • Nurse Joe • Clerk Joe • Trader Joe</p>
            </div>
            <div class="hof-credit-block">
              <h4>3D COPOLLAMON ENGINE</h4>
              <p>151 Gen 1 Copollamons Sculpted in Blender 5.1</p>
            </div>
            <div class="hof-credit-block">
              <h4>CLASSIC ENGINE PARITY</h4>
              <p>Aligned with pret/pokered • 40 Verbatim Chiptune Tracks, Gen 1 Combat &amp; Indigo League</p>
            </div>
            <div class="hof-credit-block">
              <h4>ADVENTURE RECORD</h4>
              <p>Playtime: ${escapeHtml(playTime)} • Joedex Caught: ${caughtCount}/${SPECIES_LIST.length}</p>
            </div>
            <div class="hof-credit-block">
              <h4>THANK YOU FOR PLAYING!</h4>
              <p style="color:#fef08a;font-size:22px;margin-top:8px">★ THE END ★</p>
            </div>
          </div>
        </div>

        <div class="hof-actions-row">
          <button type="button" class="action-btn secondary" id="btn-credits-back" style="max-width:220px">
            ◀ View Champion Team
          </button>
          <button type="button" class="action-btn" id="btn-credits-replay" style="max-width:190px">
            🔁 Replay Credits
          </button>
          <button type="button" class="action-btn primary-cta" id="btn-credits-finish" style="max-width:260px">
            🏠 Return to Pallet Town
          </button>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-credits-back')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.phase = 'hof';
      audio.playMusic?.('hallOfFame');
      this.render();
    });
    this.el.querySelector('#btn-credits-replay')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.rollCredits();
    });
    this.el.querySelector('#btn-credits-finish')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close(true);
      this.handlers.onContinue?.();
    });
  }

  render() {
    this._renderInner();
    if (!this.isOpen) return;
    if (this._kbPhase !== this.phase) {
      this._kb.reset();
      this._kbPhase = this.phase;
    }
    if (this.phase !== 'inducting') this._kb.restore();
  }

  _renderInner() {
    if (!this.isOpen || !this.state) return;
    const s = this.state;

    if (this.phase === 'inducting') {
      const team = this._getWinningTeam();
      const member = team[this._inductIdx];
      if (member) {
        const playerName = s.playerName || 'Joe';
        const moveNames = (member.moves || []).map((m) => m.name).slice(0, 4).join(' • ');
        this.el.innerHTML = `
          <div class="modal-card hof-card" role="dialog" aria-modal="true" aria-label="Hall of Fame Induction" style="text-align:center">
            <div class="hof-hero">
              <div class="brand-badge">HALL OF FAME INDUCTION • #${this._inductIdx + 1} OF ${team.length}</div>
              <h2 style="font-size:28px;margin:12px 0 6px">${this._inductIdx === 0 ? '👑 ' : ''}${escapeHtml(member.name)}</h2>
              <div class="lvl lvl-accent" style="display:inline-block;margin-bottom:10px">Lv.${member.level}</div>
              <div class="type-row" style="justify-content:center;margin-bottom:12px">${this._renderTypePills(member)}</div>
              <div class="muted" style="font-size:14px;margin-bottom:6px">HP ${member.maxHp} • ATK ${member.atk} • DEF ${member.def} • SPD ${member.spd}</div>
              ${moveNames ? `<div class="muted" style="font-size:12px;margin-bottom:12px">${escapeHtml(moveNames)}</div>` : ''}
              <p class="accent-note" style="font-size:15px;margin:8px 0 0">WELCOME TO THE HALL OF FAME, ${escapeHtml(playerName.toUpperCase())}'S ${escapeHtml(member.name.toUpperCase())}!</p>
            </div>
            <div class="hof-actions-row" style="justify-content:center;margin-top:16px">
              <button type="button" class="action-btn primary-cta" id="btn-hof-next" style="max-width:240px">
                ${this._inductIdx + 1 < team.length ? 'Next Inductee ▶' : 'View Full Hall of Fame ▶'}
              </button>
            </div>
          </div>
        `;
        this.el.querySelector('#btn-hof-next')?.addEventListener('click', () => {
          this.advance();
        });
        return;
      }
      this.phase = 'hof';
    }

    if (this.phase === 'credits') {
      this._renderCreditsPhase(s);
      return;
    }

    const playerName = s.playerName || 'Joe';
    const rivalName = s.rivalName || 'Rival Joe';
    const trainerId = String(s.trainerId ?? 42069).padStart(5, '0');
    const playTime = formatPlaytime(s.playTimeSec ?? 0);
    const caughtCount = s.joedexCaught?.size ?? s.joedexCaught?.length ?? 0;

    const winningTeam =
      Array.isArray(s.hallOfFameTeam) && s.hallOfFameTeam.length > 0
        ? s.hallOfFameTeam
        : Array.isArray(s.party)
          ? s.party
          : [];

    const earnedBadges = BADGE_LIST.filter((b) => this._hasBadge(s.badges, b.id));
    const badgesHtml = (earnedBadges.length > 0 ? earnedBadges : BADGE_LIST)
      .map((b) => {
        const earned = this._hasBadge(s.badges, b.id);
        const badgeIconUrl = b.iconUrl ? `./${String(b.iconUrl).replace(/^\/+/, '')}` : '';
        const iconHtml = badgeIconUrl
          ? `<img src="${escapeHtml(badgeIconUrl)}" alt="${escapeHtml(b.name)}" style="width:20px;height:20px;object-fit:contain;${earned ? '' : 'filter:grayscale(1) opacity(0.4)'}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'" /><span style="display:none">${earned ? '🏅' : '○'}</span>`
          : earned ? '🏅' : '○';
        return `<span class="hof-badge-pill">${iconHtml} ${escapeHtml(b.name)}</span>`;
      })
      .join('');

    const teamHtml = winningTeam
      .map((c, idx) => {
        const moveNames = (c.moves || []).map((m) => m.name).slice(0, 4).join(' • ');
        return `
          <div class="hof-member-card">
            <div class="hof-member-top">
              <strong>${idx === 0 ? '👑 ' : ''}${escapeHtml(c.name)}</strong>
              <span class="lvl lvl-accent">Lv.${c.level}</span>
            </div>
            <div class="type-row">${this._renderTypePills(c)}</div>
            <div class="muted">HP ${c.maxHp} • ATK ${c.atk} • DEF ${c.def} • SPD ${c.spd}</div>
            ${moveNames ? `<div class="muted" style="font-size:11px">${escapeHtml(moveNames)}</div>` : ''}
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card hof-card" role="dialog" aria-modal="true" aria-label="Hall of Fame">
        <div class="hof-hero">
          <div class="brand-badge">🏆 COPOLLA COPOLLAMON LEAGUE CHAMPIONSHIP</div>
          <h2>WELCOME TO THE HALL OF FAME!</h2>
          <p class="muted" style="margin:4px 0 0">
            Champion ${escapeHtml(rivalName)} has been defeated! Your bond with your Copollamons is now immortalized in Copolla history.
          </p>
          <div class="hof-trainer-meta">
            <div class="counter-pill">🧢 Trainer: <strong>${escapeHtml(playerName)}</strong></div>
            <div class="counter-pill">🪪 ID No. <strong>${escapeHtml(trainerId)}</strong></div>
            <div class="counter-pill">🏅 Badges: <strong>${earnedBadges.length}/${BADGE_LIST.length}</strong></div>
            <div class="counter-pill">⏱️ Playtime: <strong>${escapeHtml(playTime)}</strong></div>
            <div class="counter-pill">📖 Joedex: <strong>${caughtCount}/${SPECIES_LIST.length}</strong></div>
          </div>
        </div>

        <div class="hof-oak-speech">
          <div class="hof-oak-speaker">Prof. Joe</div>
          <p class="hof-oak-quote">
            "Congratulations, ${escapeHtml(playerName)}! Welcome to the Hall of Fame! You and your Copollamons fought with heart, strategy, and trust—this victory will be remembered forever!"
          </p>
        </div>

        <div class="hof-badges-row">${badgesHtml}</div>

        <h3 class="accent-note" style="margin:0 0 10px;text-align:center">🌟 Winning Champion Party</h3>
        <div class="hof-team-grid">
          ${teamHtml || '<div class="muted">No party members recorded.</div>'}
        </div>

        <div class="hof-actions-row">
          <button type="button" class="action-btn primary-cta" id="btn-hof-credits" style="max-width:240px">
            🎬 Roll Credits
          </button>
          <button type="button" class="action-btn secondary" id="btn-hof-continue" style="max-width:280px">
            🏠 Return to Pallet Town
          </button>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-hof-credits')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.rollCredits();
    });
    this.el.querySelector('#btn-hof-continue')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close(true);
      this.handlers.onContinue?.();
    });
  }
}
