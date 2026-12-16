import { TYPE_COLORS } from '../data/types.js';

export class BattleUI {
  constructor(rootEl, handlers) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    this.el = document.createElement('div');
    this.el.className = 'battle-ui hidden';
    this.rootEl.appendChild(this.el);
    this.subMenu = 'main'; // 'main' | 'switch'
  }

  show(state, party, joeballs) {
    this.el.classList.remove('hidden');
    this.subMenu = 'main';
    this.render(state, party, joeballs);
  }

  hide() {
    this.el.classList.add('hidden');
  }

  render(state, party, joeballs) {
    if (!state || !state.player || !state.wild) return;
    const { player, wild, busy, log } = state;

    const wildPct = Math.max(0, Math.round((wild.hp / wild.maxHp) * 100));
    const playerPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
    const wildColor = TYPE_COLORS[wild.type]?.bg || '#64748b';
    const playerColor = TYPE_COLORS[player.type]?.bg || '#64748b';

    const movesHtml = player.moves
      .map((m, idx) => {
        const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
        return `
          <button class="move-btn" data-move="${idx}" ${busy ? 'disabled' : ''} style="--type-bg:${tc.bg};--type-fg:${tc.text}">
            <span class="move-name">${m.name}</span>
            <span class="move-meta"><span class="type-pill" style="background:${tc.bg};color:${tc.text}">${m.type}</span> PWR ${m.power}</span>
          </button>
        `;
      })
      .join('');

    const switchHtml = party
      .map((c, idx) => {
        const pct = Math.round((c.hp / c.maxHp) * 100);
        const isCurrent = c === player;
        const disabled = busy || c.hp <= 0 || isCurrent;
        return `
          <button class="switch-btn" data-switch="${idx}" ${disabled ? 'disabled' : ''}>
            <div><strong>${c.name}</strong> <span class="muted">Lv.${c.level}</span></div>
            <div class="hp-mini-track"><div class="hp-mini-fill" style="width:${pct}%"></div></div>
            <div class="muted">${c.hp}/${c.maxHp} HP ${isCurrent ? '• Active' : c.hp <= 0 ? '• Fainted' : ''}</div>
          </button>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="battle-hud-top">
        <div class="status-card wild-card">
          <div class="status-row">
            <strong>Wild ${wild.name}</strong>
            <span class="type-pill" style="background:${wildColor};color:#fff">${wild.type}</span>
            <span class="lvl">Lv.${wild.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(wildPct)}" style="width:${wildPct}%"></div></div>
          <div class="hp-text">${wild.hp} / ${wild.maxHp} HP</div>
        </div>
      </div>

      <div class="battle-hud-bottom">
        <div class="status-card player-card">
          <div class="status-row">
            <strong>${player.name}</strong>
            <span class="type-pill" style="background:${playerColor};color:#fff">${player.type}</span>
            <span class="lvl">Lv.${player.level}</span>
          </div>
          <div class="hp-track"><div class="hp-fill ${this._hpClass(playerPct)}" style="width:${playerPct}%"></div></div>
          <div class="hp-text">${player.hp} / ${player.maxHp} HP • XP ${player.xp}/${player.nextXp}</div>
        </div>

        <div class="battle-command-panel">
          <div class="battle-log">${log}</div>
          ${
            this.subMenu === 'switch'
              ? `
                <div class="switch-grid">${switchHtml}</div>
                <div class="battle-actions-row">
                  <button class="action-btn secondary" id="btn-back-main" ${busy ? 'disabled' : ''}>← Back to Moves</button>
                </div>
              `
              : `
                <div class="moves-grid">${movesHtml}</div>
                <div class="battle-actions-row">
                  <button class="action-btn catch" id="btn-throw-joeball" ${busy || joeballs <= 0 ? 'disabled' : ''}>
                    Throw Joeball (${joeballs})
                  </button>
                  <button class="action-btn secondary" id="btn-open-switch" ${busy || party.length < 2 ? 'disabled' : ''}>
                    Switch (${party.length})
                  </button>
                  <button class="action-btn ghost" id="btn-run-battle" ${busy ? 'disabled' : ''}>
                    Run
                  </button>
                </div>
              `
          }
        </div>
      </div>
    `;

    this.el.querySelectorAll('.move-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.handlers.onMove?.(Number(btn.dataset.move)));
    });
    this.el.querySelector('#btn-throw-joeball')?.addEventListener('click', () => this.handlers.onThrowBall?.());
    this.el.querySelector('#btn-open-switch')?.addEventListener('click', () => {
      this.subMenu = 'switch';
      this.render(state, party, joeballs);
    });
    this.el.querySelector('#btn-back-main')?.addEventListener('click', () => {
      this.subMenu = 'main';
      this.render(state, party, joeballs);
    });
    this.el.querySelectorAll('.switch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.subMenu = 'main';
        this.handlers.onSwitch?.(Number(btn.dataset.switch));
      });
    });
    this.el.querySelector('#btn-run-battle')?.addEventListener('click', () => this.handlers.onRun?.());
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }
}
