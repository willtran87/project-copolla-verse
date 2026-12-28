/**
 * Cinnabar Gym quiz modal.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../../engine/audio.js';
import { escapeHtml } from '../escapeHtml.js';
import { attachModalKeyNav } from './modalKeyNav.js';

export function createQuizModal(rootEl) {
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
      const { quizIndex = 0, question = '', choices = [] } = opts;
      const btnsHtml = choices
        .map((label, idx) => `<button type="button" class="action-btn primary-cta" data-quiz-choice="${idx}">${escapeHtml(label)}</button>`)
        .join('');
      el.innerHTML = `
        <div class="modal-card trade-card" role="dialog" aria-modal="true" aria-label="Cinnabar Gym Quiz">
          <div class="modal-header">
            <div>
              <h2>Cinnabar Quiz Machine #${escapeHtml(quizIndex + 1)}</h2>
              <div class="muted">${escapeHtml(question)}</div>
            </div>
            <button type="button" class="hud-btn close" id="btn-close-quiz">Cancel (Esc)</button>
          </div>
          <div class="trade-actions" style="flex-direction:column;align-items:stretch;gap:10px">
            ${btnsHtml}
          </div>
        </div>
      `;
      el.classList.remove('hidden');
      el.querySelector('#btn-close-quiz')?.addEventListener('click', () => {
        audio.playSelect();
        api.close();
      });
      el.querySelectorAll('[data-quiz-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.quizChoice);
          const onAnswer = currentOpts?.onAnswer;
          api.close();
          onAnswer?.(idx);
        });
      });
      popLayer?.();
      popLayer = attachModalKeyNav(el, {
        name: 'quiz',
        selector: '[data-quiz-choice], #btn-close-quiz',
        initial: '[data-quiz-choice]',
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
