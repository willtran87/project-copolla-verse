import { TYPE_COLORS } from '../data/types.js';
import { SPECIES_LIST } from '../data/creatures.js';

export class OverworldHUD {
  constructor(rootEl, handlers) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'overworld-hud hidden';
    this.rootEl.appendChild(this.el);

    this.zoneName = 'Copolla Village Clearing';
    this.nearbyLabel = null;
    this.nearShrine = false;
    this.muted = false;
    this.toastMsg = '';
    this.toastTimer = null;
  }

  show(state) {
    this.el.classList.remove('hidden');
    this.render(state);
  }

  hide() {
    this.el.classList.add('hidden');
  }

  setToast(msg) {
    this.toastMsg = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMsg = '';
      const t = this.el.querySelector('.hud-toast');
      if (t) t.remove();
    }, 3200);
  }

  render({ party, joedexCaught, joeballs }) {
    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const tc = TYPE_COLORS[c.type] || TYPE_COLORS.Normal;
        return `
          <div class="party-chip ${idx === 0 ? 'lead' : ''}">
            <div class="party-chip-top">
              <span class="dot" style="background:${tc.bg}"></span>
              <strong>${c.name}</strong>
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-mini-track"><div class="hp-mini-fill" style="width:${pct}%"></div></div>
            <div class="party-chip-hp">${c.hp}/${c.maxHp} HP</div>
          </div>
        `;
      })
      .join('');

    this.el.innerHTML = `
      <div class="hud-top-bar">
        <div class="zone-pill">📍 ${this.zoneName}</div>
        <div class="hud-counters">
          <div class="counter-pill">📖 Joedex: <strong>${joedexCaught.size}/${SPECIES_LIST.length}</strong></div>
          <div class="counter-pill">🔴 Joeballs: <strong>${joeballs}</strong></div>
          <button class="hud-btn" id="btn-open-joedex">Joedex &amp; Party (Tab)</button>
          <button class="hud-btn icon" id="btn-toggle-mute" title="Toggle Audio">${this.muted ? '🔇' : '🔊'}</button>
        </div>
      </div>

      <div class="hud-party-list">${partyHtml}</div>

      ${this.toastMsg ? `<div class="hud-toast">${this.toastMsg}</div>` : ''}

      <div class="hud-bottom-bar">
        ${
          this.nearShrine
            ? `<button class="action-btn heal-btn" id="btn-heal-shrine">✨ Press F or Click to Heal Party &amp; Refill Joeballs</button>`
            : this.nearbyLabel
            ? `<div class="nearby-pill">👀 Nearby: <strong>${this.nearbyLabel}</strong> — Walk closer to battle!</div>`
            : `<div class="nearby-pill subtle">Walk into tall grass or approach wandering Joe-creatures to battle &amp; catch!</div>`
        }
        <div class="controls-hint">
          <span><b>WASD / Arrows</b> Move</span>
          <span><b>Shift</b> Sprint</span>
          <span><b>Q / E or Drag</b> Rotate Camera</span>
          <span><b>Tab</b> Joedex</span>
        </div>
      </div>
    `;

    this.el.querySelector('#btn-open-joedex')?.addEventListener('click', () => this.handlers.onOpenJoedex?.());
    this.el.querySelector('#btn-toggle-mute')?.addEventListener('click', () => {
      this.muted = !this.muted;
      this.handlers.onToggleMute?.(this.muted);
      const b = this.el.querySelector('#btn-toggle-mute');
      if (b) b.textContent = this.muted ? '🔇' : '🔊';
    });
    this.el.querySelector('#btn-heal-shrine')?.addEventListener('click', () => this.handlers.onHeal?.());
  }
}
