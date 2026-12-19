/**
 * Generic multiple-choice modal.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../../engine/audio.js';
import { attachModalKeyNav } from './modalKeyNav.js';

// Small generic multi-choice modal (used by the Cable Club attendant).
export function createChoiceModal(rootEl) {
  const el = document.createElement('div');
  el.className = 'modal-backdrop hidden';
  rootEl.appendChild(el);
  let popLayer = null;
  const api = {
    isOpen: false,
    open({ title = 'Choose', message = '', choices = [] } = {}) {
      api.isOpen = true;
      const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <div class="modal-header">
            <div><h2>${esc(title)}</h2><div class="muted">${esc(message)}</div></div>
            <button type="button" class="hud-btn close" data-choice-cancel>Close (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-wrap:wrap;gap:8px;">
            ${choices
              .map(
                (c, i) =>
                  `<button type="button" class="action-btn ${i === 0 ? 'primary-cta' : 'secondary'}" data-choice-idx="${i}">${esc(c.label)}</button>`
              )
              .join('')}
          </div>
        </div>`;
      el.classList.remove('hidden');
      el.querySelector('[data-choice-cancel]')?.addEventListener('click', () => {
        audio.playSelect?.();
        api.close();
      });
      el.querySelectorAll('[data-choice-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const choice = choices[Number(btn.dataset.choiceIdx)];
          audio.playSelect?.();
          api.close();
          choice?.onSelect?.();
        });
      });
      // Keyboard: arrows/WASD move the cursor, confirm picks, cancel closes (input router layer).
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'choiceModal',
        selector: '[data-choice-idx]',
        onCancel: () => {
          audio.playSelect?.();
          api.close();
        },
        isOpen: () => api.isOpen,
      });
    },
    close() {
      if (!api.isOpen) return;
      api.isOpen = false;
      el.classList.add('hidden');
      popLayer?.();
      popLayer = null;
    },
  };
  el.addEventListener('click', (e) => {
    if (e.target === el) api.close();
  });
  return api;
}
