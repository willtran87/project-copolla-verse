import { SPECIES_LIST } from '../data/creatures.js';
import { BADGE_LIST } from '../data/trainers.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';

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

function ensureDiplomaStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-diploma-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-diploma-styles';
  style.textContent = `
    :where(.diploma-card) {
      width: min(680px, 95vw);
      background: linear-gradient(155deg, #fef9c3 0%, #fde68a 38%, #fef3c7 100%);
      color: #1e1b4b;
      border: 6px double #b45309;
      border-radius: 20px;
      padding: 26px 30px;
      box-shadow: 0 28px 80px rgba(245, 158, 11, 0.38);
      text-align: center;
      position: relative;
    }
    :where(.diploma-inner-frame) {
      border: 2px solid rgba(180, 83, 9, 0.45);
      border-radius: 14px;
      padding: 22px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      background: rgba(255, 255, 255, 0.48);
    }
    :where(.diploma-kicker) {
      font-size: 12px;
      font-weight: 900;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #92400e;
    }
    :where(.diploma-title) {
      margin: 0;
      font-size: 30px;
      font-weight: 900;
      letter-spacing: 0.06em;
      color: #78350f;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.8);
    }
    :where(.diploma-player) {
      font-size: 20px;
      font-weight: 800;
      color: #1e293b;
      border-bottom: 2px dashed rgba(180, 83, 9, 0.45);
      padding-bottom: 8px;
      margin: 0 auto;
      min-width: 240px;
    }
    :where(.diploma-body) {
      font-size: 15.5px;
      line-height: 1.6;
      color: #334155;
      margin: 0;
    }
    :where(.diploma-meta-row) {
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    :where(.diploma-pill) {
      background: rgba(180, 83, 9, 0.12);
      border: 1px solid rgba(180, 83, 9, 0.35);
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 12.5px;
      font-weight: 700;
      color: #78350f;
    }
    :where(.diploma-seal-row) {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-top: 8px;
      padding-top: 12px;
      border-top: 1px solid rgba(180, 83, 9, 0.3);
      text-align: left;
    }
    :where(.diploma-seal) {
      display: flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
      filter: drop-shadow(0 4px 8px rgba(120, 53, 15, 0.38));
    }
    :where(.diploma-wax-seal) {
      width: 72px;
      height: 76px;
      display: block;
    }
  `;
  document.head.appendChild(style);
}

export class DiplomaUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureDiplomaStyles();

    this.el = document.createElement('div');
    this.el.className = 'modal-backdrop hidden diploma-modal';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.state = null;
    this._popLayer = null;
    this._onKey = (e, ctx) => {
      if (!this.isOpen) return;
      if (ctx.isAny('confirm', 'cancel')) {
        e.preventDefault();
        audio.playSelect?.();
        this.close();
      } else if (ctx.isDirection() || ctx.code === 'Tab') {
        e.preventDefault();
      }
    };

    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) {
        audio.playSelect?.();
        this.close();
      }
    });
  }

  open(state) {
    this.state = state || {};
    this.isOpen = true;
    this._popLayer?.();
    this._popLayer = input.pushLayer('diploma', this._onKey, { isActive: () => this.isOpen });
    this.el.classList.remove('hidden');
    audio.playHallOfFame?.() ?? audio.playBadge?.();
    this.render(this.state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  render(state = this.state) {
    if (!this.isOpen || !state) return;
    this.state = state;

    const playerName = state.playerName || 'Joe';
    const trainerId = String(state.trainerId ?? 42069).padStart(5, '0');
    const totalSpecies = SPECIES_LIST.length || 18;
    const caughtCount =
      state.joedexCaught instanceof Set
        ? state.joedexCaught.size
        : Array.isArray(state.joedexCaught)
          ? state.joedexCaught.length
          : totalSpecies;
    const badgeCount =
      state.badges instanceof Set
        ? state.badges.size
        : Array.isArray(state.badges)
          ? state.badges.length
          : 0;
    const playTime = formatPlaytime(state.playTimeSec ?? 0);

    this.el.innerHTML = `
      <div class="modal-card diploma-card" role="dialog" aria-modal="true" aria-label="Master Joedex Diploma">
        <div class="diploma-inner-frame">
          <div class="diploma-kicker">★ COPOLLA REGION RESEARCH INSTITUTE ★</div>
          <h2 class="diploma-title">🏆 DIPLOMA 🏆</h2>

          <div class="diploma-player">
            Player: ${escapeHtml(playerName)} &nbsp;•&nbsp; ID No. ${escapeHtml(trainerId)}
          </div>

          <p class="diploma-body">
            This document officially certifies that Trainer <strong>${escapeHtml(playerName)}</strong> has
            completed the <strong>Master Joedex</strong> by discovering and catching all
            <strong>${caughtCount}/${totalSpecies}</strong> Copollamons across the Copolla Region!
          </p>

          <div class="diploma-meta-row">
            <span class="diploma-pill">📖 Joedex: ${caughtCount}/${totalSpecies}</span>
            <span class="diploma-pill">🏅 Badges: ${badgeCount}/${BADGE_LIST.length}</span>
            <span class="diploma-pill">⏱️ Playtime: ${escapeHtml(playTime)}</span>
          </div>

          <div class="diploma-seal-row">
            <div>
              <div style="font-weight:900;font-size:14.5px;color:#78350f">Prof. Joe &amp; The Copolla-Verse Committee</div>
              <div style="font-size:12px;color:#64748b">Director, Prof. Joe's Lab &amp; Official Honors Board</div>
            </div>
            <div class="diploma-seal" title="Official Gold Wax Seal — Stamped J Crest" aria-label="Gold wax seal stamped with a J crest">
              <svg class="diploma-wax-seal" viewBox="0 0 80 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                  <radialGradient id="joeWaxGold" cx="38%" cy="32%" r="68%">
                    <stop offset="0%" stop-color="#fef9c3" />
                    <stop offset="35%" stop-color="#facc15" />
                    <stop offset="72%" stop-color="#d97706" />
                    <stop offset="100%" stop-color="#92400e" />
                  </radialGradient>
                  <linearGradient id="joeWaxRibbon" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#b45309" />
                    <stop offset="100%" stop-color="#78350f" />
                  </linearGradient>
                </defs>
                <!-- Ribbon tails -->
                <polygon points="28,54 20,82 32,75 40,83 37,54" fill="url(#joeWaxRibbon)" />
                <polygon points="52,54 60,82 48,75 40,83 43,54" fill="#92400e" />
                <!-- Scalloped gold wax outer edge -->
                <path d="M40,6 C45,6 48,10 53,10 C58,10 61,15 65,18 C69,21 72,26 71,31 C70,36 74,40 72,45 C70,50 67,54 63,58 C59,62 55,66 49,66 C44,66 42,69 37,68 C32,67 28,64 23,61 C18,58 14,54 12,49 C10,44 8,39 10,34 C12,29 11,24 15,20 C19,16 23,11 28,10 C33,9 35,6 40,6 Z"
                  fill="url(#joeWaxGold)" stroke="#78350f" stroke-width="1.6" />
                <!-- Embossed inner stamp rings -->
                <circle cx="40" cy="37" r="21" fill="none" stroke="#92400e" stroke-width="1.8" opacity="0.7" />
                <circle cx="40" cy="37" r="18" fill="rgba(180,83,9,0.18)" stroke="#fef08a" stroke-width="1.2" opacity="0.85" />
                <!-- Stamped J crest -->
                <text x="40" y="45" text-anchor="middle" font-size="25" font-weight="900" fill="#78350f" font-family="Georgia, serif" letter-spacing="-0.5">J</text>
                <text x="39.2" y="44.2" text-anchor="middle" font-size="25" font-weight="900" fill="#fef08a" font-family="Georgia, serif" opacity="0.32" letter-spacing="-0.5">J</text>
              </svg>
            </div>
            <div style="text-align:right">
              <div style="font-weight:800;font-size:13px;color:#92400e">JOE-VERSE COPOLLAMON LEAGUE</div>
              <div style="font-size:11.5px;color:#64748b">Master Collector Honor</div>
            </div>
          </div>

          <div style="display:flex;justify-content:center;margin-top:6px">
            <button type="button" class="action-btn primary-cta kb-focus" id="btn-close-diploma" style="max-width:240px">
              ✕ Close Diploma (Esc)
            </button>
          </div>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-close-diploma')?.addEventListener('click', () => {
      audio.playSelect?.();
      this.close();
    });
  }
}
