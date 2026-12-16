import { audio } from '../engine/audio.js';

export class DialogueUI {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.el = document.createElement('div');
    this.el.className = 'dialogue-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.speaker = '';
    this.lines = [];
    this.lineIdx = 0;
    this.onComplete = null;

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this.advance();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  /**
   * Show dialogue lines.
   * Accepts either show({ speaker, lines, onComplete }) or show(speaker, lines, onComplete).
   */
  show(arg1, arg2, arg3) {
    let speaker = '';
    let lines = [];
    let onComplete = null;
    if (typeof arg1 === 'object' && arg1 !== null && !Array.isArray(arg1)) {
      speaker = arg1.speaker || '';
      lines = Array.isArray(arg1.lines) ? arg1.lines : [String(arg1.lines || '')];
      onComplete = arg1.onComplete || null;
    } else {
      speaker = arg1 || '';
      lines = Array.isArray(arg2) ? arg2 : [String(arg2 || '')];
      onComplete = arg3 || null;
    }

    this.speaker = speaker;
    this.lines = lines.length > 0 ? lines : ['...'];
    this.lineIdx = 0;
    this.onComplete = onComplete;
    this.isOpen = true;
    this.el.classList.remove('hidden');
    this.render();
  }

  advance() {
    if (!this.isOpen) return;
    audio.playDialog?.() ?? audio.playSelect();
    if (this.lineIdx < this.lines.length - 1) {
      this.lineIdx += 1;
      this.render();
    } else {
      const cb = this.onComplete;
      this.close();
      cb?.();
    }
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.lines = [];
    this.lineIdx = 0;
    this.onComplete = null;
  }

  render() {
    if (!this.isOpen) return;
    const text = this.lines[this.lineIdx] ?? '';
    const isLast = this.lineIdx >= this.lines.length - 1;

    this.el.innerHTML = `
      <div class="dialogue-box" role="button" tabindex="0">
        ${this.speaker ? `<div class="dialogue-speaker">${this.speaker}</div>` : ''}
        <div class="dialogue-text">${text}</div>
        <div class="dialogue-footer">
          <span class="dialogue-progress">${this.lineIdx + 1} / ${this.lines.length}</span>
          <span class="dialogue-continue">${isLast ? 'Click or Space/Enter to finish ▼' : 'Click or Space/Enter ▼'}</span>
        </div>
      </div>
    `;

    this.el.querySelector('.dialogue-box')?.addEventListener('click', () => this.advance());
  }
}
