/**
 * Mt. Moon fossil choice modal.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../../engine/audio.js';
import { escapeHtml } from '../escapeHtml.js';
import { attachModalKeyNav } from './modalKeyNav.js';

export function createFossilChoiceModal(rootEl) {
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
      const { npc, options = [] } = opts;
      const desc =
        npc?.dialogue?.[0] ||
        'Two ancient fossils rest in Mt. Moon. Choose one to revive into a Copollamon!';
      const btnsHtml = options
        .map((opt, idx) => {
          const icon = opt.choice === 'helix' ? '🐚' : opt.choice === 'amber' ? '🟠' : '🦀';
          return `<button type="button" class="action-btn primary-cta" data-fossil-idx="${idx}">${icon} ${escapeHtml(opt.label)}</button>`;
        })
        .join('');
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(npc?.name || 'Fossils')}">
          <div class="modal-header">
            <div>
              <h2>${escapeHtml(npc?.name || 'Mt. Moon Fossils')}</h2>
              <div class="muted">${escapeHtml(desc)}</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-fossil">Cancel (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-direction:column;align-items:stretch;gap:10px">
            ${btnsHtml}
            <button type="button" class="action-btn secondary" id="btn-fossil-later">Leave Fossils for Now</button>
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-fossil')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelector('#btn-fossil-later')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelectorAll('[data-fossil-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = options[Number(btn.dataset.fossilIdx)];
          const onChoose = currentOpts?.onChoose;
          api.close();
          if (picked) onChoose?.(picked);
        });
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'fossilChoice',
        selector: '.trade-actions button, #btn-close-fossil',
        initial: '[data-fossil-idx]',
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
