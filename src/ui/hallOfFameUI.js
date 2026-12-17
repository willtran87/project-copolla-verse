import { TYPE_COLORS } from '../data/types.js';
import { BADGE_LIST } from '../data/trainers.js';
import { SPECIES_LIST } from '../data/creatures.js';
import { audio } from '../engine/audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ensureHofStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-hof-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-hof-styles';
  style.textContent = `
    :where(.hof-card) {
      width: min(820px, 95vw);
      background: linear-gradient(160deg, #1e1b4b 0%, #0f172a 55%, #271a06 100%);
      border: 2px solid rgba(250, 204, 21, 0.72);
      box-shadow: 0 26px 80px rgba(245, 158, 11, 0.28);
    }
    :where(.hof-hero) {
      text-align: center; padding: 14px 16px 18px;
      border-bottom: 1px solid rgba(250, 204, 21, 0.25);
      margin-bottom: 16px;
    }
    :where(.hof-hero h2) {
      margin: 8px 0 4px; font-size: 28px; color: #fef08a;
      text-shadow: 0 2px 18px rgba(250, 204, 21, 0.45);
    }
    :where(.hof-oak-speech) {
      background: rgba(15, 23, 42, 0.85);
      border: 2px solid rgba(250, 204, 21, 0.55);
      border-radius: 12px;
      padding: 12px 16px;
      margin-bottom: 14px;
      text-align: left;
    }
    :where(.hof-oak-speaker) {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #facc15;
      margin-bottom: 4px;
    }
    :where(.hof-oak-quote) {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
      color: #f8fafc;
    }
    :where(.hof-trainer-meta) {
      display: flex; justify-content: center; flex-wrap: wrap; gap: 10px;
      margin-top: 12px;
    }
    :where(.hof-team-grid) {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 12px; margin-bottom: 18px;
    }
    :where(.hof-member-card) {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(250, 204, 21, 0.35);
      border-radius: 14px; padding: 12px 14px;
      display: flex; flex-direction: column; gap: 6px;
    }
    :where(.hof-member-top) { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    :where(.hof-badges-row) {
      display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px;
    }
    :where(.hof-badge-pill) {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 999px;
      background: rgba(250, 204, 21, 0.16); border: 1px solid rgba(250, 204, 21, 0.45);
      font-size: 12.5px; font-weight: 700; color: #fef08a;
    }
    :where(.hof-actions-row) {
      display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;
    }
    :where(.hof-credits-stage) {
      position: relative;
      height: min(440px, 56vh);
      overflow: hidden;
      border-radius: 16px;
      border: 1px solid rgba(250, 204, 21, 0.35);
      background: radial-gradient(circle at 50% 25%, rgba(79, 70, 229, 0.28), rgba(2, 6, 23, 0.96) 75%);
      margin-bottom: 16px;
    }
    :where(.hof-credits-roll) {
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      padding: 24px 28px 180px;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 22px;
      animation: copollaCreditsScroll 28s linear forwards;
    }
    :where(.hof-credit-block h4) {
      margin: 0 0 6px;
      font-size: 12px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #facc15;
    }
    :where(.hof-credit-block p) {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #f8fafc;
      line-height: 1.5;
    }
    @keyframes copollaCreditsScroll {
      0% { transform: translateY(0%); }
      100% { transform: translateY(calc(-100% + 220px)); }
    }
  `;
  document.head.appendChild(style);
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

    ensureHofStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden hof-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this.phase = 'hof'; // 'hof' | 'credits'
  }

  open(state) {
    this.state = state || {};
    this.phase = 'hof';
    this.isOpen = true;
    this.el.classList.remove('hidden');
    audio.playHallOfFame?.() ?? audio.playBadge?.();
    this.render();
  }

  close(skipOnClose = false) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.phase = 'hof';
    this.el.classList.add('hidden');
    if (!skipOnClose) {
      this.handlers.onClose?.();
    }
  }

  rollCredits() {
    if (!this.isOpen || !this.state) return;
    this.phase = 'credits';
    audio.stopMusic?.();
    audio.playMusic?.('credits');
    this.render();
  }

  advance() {
    if (!this.isOpen) return;
    audio.playSelect?.();
    if (this.phase === 'hof') {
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
      <div class="modal-card hof-card" role="dialog" aria-label="Champion Ending Credits">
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
              <p>Prof. Joe Oak · Pallet Town Lab</p>
            </div>
            <div class="hof-credit-block">
              <h4>RIVAL &amp; ELITE FOUR</h4>
              <p>Rival ${escapeHtml(rivalName)} • Lorelei Joe • Bruno Joe • Agatha Joe • Lance Joe</p>
            </div>
            <div class="hof-credit-block">
              <h4>KANTO GYM LEADERS</h4>
              <p>Brock Joe • Misty Joe • Lt. Joe • Erika Joe • Koga Joe • Sabrina Joe • Blaine Joe • Giovanni Joe</p>
            </div>
            <div class="hof-credit-block">
              <h4>KANTO ALLIES &amp; HOSTS</h4>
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
    if (!this.isOpen || !this.state) return;
    const s = this.state;

    if (this.phase === 'credits') {
      this._renderCreditsPhase(s);
      return;
    }

    const playerName = s.playerName || 'Joe';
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
        return `<span class="hof-badge-pill">${earned ? '🏅' : '○'} ${escapeHtml(b.name)}</span>`;
      })
      .join('');

    const teamHtml = winningTeam
      .map((c, idx) => {
        const moveNames = (c.moves || []).map((m) => m.name).slice(0, 4).join(' • ');
        return `
          <div class="hof-member-card">
            <div class="hof-member-top">
              <strong>${idx === 0 ? '👑 ' : ''}${escapeHtml(c.name)}</strong>
              <span class="lvl" style="color:#facc15;font-weight:800">Lv.${c.level}</span>
            </div>
            <div class="type-row">${this._renderTypePills(c)}</div>
            <div class="muted">HP ${c.maxHp} • ATK ${c.atk} • DEF ${c.def} • SPD ${c.spd}</div>
            ${moveNames ? `<div class="muted" style="font-size:11px">${escapeHtml(moveNames)}</div>` : ''}
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="modal-card hof-card" role="dialog" aria-label="Hall of Fame">
        <div class="hof-hero">
          <div class="brand-badge">🏆 KANTO POKEMON LEAGUE CHAMPIONSHIP</div>
          <h2>WELCOME TO THE HALL OF FAME!</h2>
          <p class="muted" style="margin:4px 0 0">
            Champion ${escapeHtml(rivalName)} has been defeated! Your bond with your Copollamons is now immortalized in Kanto history.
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
          <div class="hof-oak-speaker">Prof. Joe Oak</div>
          <p class="hof-oak-quote">
            "Congratulations, ${escapeHtml(playerName)}! Welcome to the Hall of Fame! You and your Copollamons fought with heart, strategy, and trust—this victory will be remembered forever!"
          </p>
        </div>

        <div class="hof-badges-row">${badgesHtml}</div>

        <h3 style="margin:0 0 10px;text-align:center;color:#fef08a">🌟 Winning Champion Party</h3>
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
