/**
 * In-game NPC trade offer modal.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import * as creaturesMod from '../../data/creatures.js';
import { audio } from '../../engine/audio.js';
import { escapeHtml } from '../escapeHtml.js';
import { attachModalKeyNav } from './modalKeyNav.js';
const {
  SPECIES,
  getDisplayName,
} = creaturesMod;

export function createTradeOfferModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);

  let currentOpts = null;
  let popLayer = null;
  const api = {
    isOpen: false,
    open(opts) {
      currentOpts = opts;
      api.isOpen = true;
      const { npc, offeredCreature, offer } = opts;
      const giveSp = SPECIES[offer.giveSpeciesId];
      const speaker = npc?.name || 'Trader Joe';
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-modal="true" aria-label="Link Trade Offer">
          <div class="modal-header">
            <div>
              <h2>${escapeHtml(speaker)} - Link Trade</h2>
              <div class="muted">Traded Copollamons earn <strong>1.5x XP</strong> in battle!</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-trade">Cancel (Esc)</button>
          </div>
          <div class="trade-swap-row">
            <div class="trade-mon-box">
              <div class="muted">You Send</div>
              <strong>${escapeHtml(getDisplayName(offeredCreature))}</strong>
              <div>Lv.${escapeHtml(offeredCreature.level)} - ${escapeHtml(SPECIES[offeredCreature.speciesId]?.name || offeredCreature.speciesId)}</div>
            </div>
            <div class="trade-arrow">-&gt;</div>
            <div class="trade-mon-box highlight">
              <div class="muted">You Receive (1.5x XP!)</div>
              <strong>"${escapeHtml(offer.giveNickname || 'SPOONJOE')}"</strong>
              <div>Lv.${escapeHtml(offer.giveLevel || 8)} - ${escapeHtml(giveSp?.name || offer.giveSpeciesId)}</div>
            </div>
          </div>
          <div class="trade-actions">
            <button type="button" class="action-btn secondary" id="btn-trade-decline">Maybe Later</button>
            <button type="button" class="action-btn primary-cta" id="btn-trade-confirm">Confirm Trade</button>
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-trade')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-trade-decline')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-trade-confirm')?.addEventListener('click', () => {
        const confirmFn = currentOpts?.onConfirm;
        api.close();
        confirmFn?.();
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'tradeOffer',
        selector: '.trade-actions button, #btn-close-trade',
        initial: '#btn-trade-confirm',
        onCancel: () => {
          audio.playSelect();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      popLayer?.();
      popLayer = null;
      currentOpts = null;
      el.classList.add('hidden');
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      audio.playSelect();
      api.close();
    }
  });
  return api;
}
