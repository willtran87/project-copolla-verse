import { SPECIES_LIST } from '../data/creatures.js';
import { BADGE_LIST } from '../data/trainers.js';
import { audio } from '../engine/audio.js';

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
      font-size: 38px;
      line-height: 1;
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
    this.el.classList.remove('hidden');
    audio.playHallOfFame?.() ?? audio.playBadge?.();
    this.render(this.state);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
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
      <div class="modal-card diploma-card" role="dialog" aria-label="Master Joedex Diploma">
        <div class="diploma-inner-frame">
          <div class="diploma-kicker">★ COPOLLA REGION RESEARCH INSTITUTE ★</div>
          <h2 class="diploma-title">🏆 DIPLOMA 🏆</h2>

          <div class="diploma-player">
            Player: ${escapeHtml(playerName)} &nbsp;•&nbsp; ID No. ${escapeHtml(trainerId)}
          </div>

          <p class="diploma-body">
            This document officially certifies that Trainer <strong>${escapeHtml(playerName)}</strong> has
            completed the <strong>Master Joedex</strong> by discovering and catching all
            <strong>${caughtCount}/${totalSpecies}</strong> Joe-creatures across the Copolla Region!
          </p>

          <div class="diploma-meta-row">
            <span class="diploma-pill">📖 Joedex: ${caughtCount}/${totalSpecies}</span>
            <span class="diploma-pill">🏅 Badges: ${badgeCount}/${BADGE_LIST.length}</span>
            <span class="diploma-pill">⏱️ Playtime: ${escapeHtml(playTime)}</span>
          </div>

          <div class="diploma-seal-row">
            <div>
              <div style="font-weight:900;font-size:15px;color:#78350f">Prof. Copolla</div>
              <div style="font-size:12px;color:#64748b">Director, Copolla Joe-Research Lab</div>
            </div>
            <div class="diploma-seal" title="Official Golden Seal">🎖️</div>
            <div style="text-align:right">
              <div style="font-weight:800;font-size:13px;color:#92400e">COPOLLA-VERSE RED</div>
              <div style="font-size:11.5px;color:#64748b">Master Collector Honor</div>
            </div>
          </div>

          <div style="display:flex;justify-content:center;margin-top:6px">
            <button type="button" class="action-btn primary-cta" id="btn-close-diploma" style="max-width:240px">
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
