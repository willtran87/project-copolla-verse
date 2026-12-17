import { audio } from '../engine/audio.js';

const SPEED_MS = {
  slow: 40,
  mid: 20,
  fast: 7,
};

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

    this.speed = 'mid';
    this.charIdx = 0;
    this.isRevealing = false;
    this._typeTimer = null;
    this._lastBlipAt = 0;

    this._boxEl = null;
    this._speakerEl = null;
    this._textEl = null;
    this._progressEl = null;
    this._continueEl = null;
    this._caretEl = null;

    this._buildShell();

    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
        if (e.repeat) return;
        e.preventDefault();
        e.stopPropagation();
        this.advance();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  _buildShell() {
    this.el.innerHTML = `
      <div class="dialogue-frame">
        <div class="dialogue-speaker hidden"></div>
        <div class="dialogue-box" role="button" tabindex="0">
          <div class="dialogue-text"></div>
          <div class="dialogue-footer">
            <span class="dialogue-progress"></span>
            <span class="dialogue-continue-wrap">
              <span class="dialogue-continue"></span>
              <span class="dialogue-caret" aria-hidden="true">▼</span>
            </span>
          </div>
        </div>
      </div>
    `;
    this._boxEl = this.el.querySelector('.dialogue-box');
    this._speakerEl = this.el.querySelector('.dialogue-speaker');
    this._textEl = this.el.querySelector('.dialogue-text');
    this._progressEl = this.el.querySelector('.dialogue-progress');
    this._continueEl = this.el.querySelector('.dialogue-continue');
    this._caretEl = this.el.querySelector('.dialogue-caret');

    this._boxEl?.addEventListener('click', () => this.advance());
  }

  setSpeed(speed = 'mid') {
    if (SPEED_MS[speed]) {
      this.speed = speed;
    } else {
      this.speed = 'mid';
    }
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
    this._startLine();
  }

  _stopTyping() {
    if (this._typeTimer !== null) {
      clearInterval(this._typeTimer);
      this._typeTimer = null;
    }
  }

  _startLine() {
    this._stopTyping();
    if (!this.isOpen) return;

    const fullText = String(this.lines[this.lineIdx] ?? '');
    this.charIdx = 0;
    this.isRevealing = fullText.length > 0;

    if (this._speakerEl) {
      if (this.speaker) {
        this._speakerEl.textContent = String(this.speaker).toUpperCase();
        this._speakerEl.classList.remove('hidden');
      } else {
        this._speakerEl.textContent = '';
        this._speakerEl.classList.add('hidden');
      }
    }

    if (this._progressEl) {
      this._progressEl.textContent = `${this.lineIdx + 1}/${this.lines.length}`;
    }

    if (!this.isRevealing) {
      this._finishCurrentLine(false);
      return;
    }

    if (this._textEl) this._textEl.textContent = '';
    this._updateFooter();

    const intervalMs = SPEED_MS[this.speed] ?? SPEED_MS.mid;
    const stepChars = this.speed === 'fast' ? 2 : 1;

    this._typeTimer = setInterval(() => {
      if (!this.isOpen) {
        this._stopTyping();
        return;
      }
      this.charIdx = Math.min(fullText.length, this.charIdx + stepChars);
      if (this._textEl) {
        this._textEl.textContent = fullText.slice(0, this.charIdx);
      }

      const lastChar = fullText[this.charIdx - 1];
      const now = performance.now();
      if (lastChar && lastChar !== ' ' && now - this._lastBlipAt >= 68) {
        this._lastBlipAt = now;
        audio.playDialog?.();
      }

      if (this.charIdx >= fullText.length) {
        this._finishCurrentLine(false);
      }
    }, intervalMs);
  }

  _finishCurrentLine(playBlip = false) {
    this._stopTyping();
    const fullText = String(this.lines[this.lineIdx] ?? '');
    this.charIdx = fullText.length;
    this.isRevealing = false;
    if (this._textEl) {
      this._textEl.textContent = fullText;
    }
    if (playBlip) {
      audio.playDialog?.() ?? audio.playSelect?.();
    }
    this._updateFooter();
  }

  _updateFooter() {
    if (!this._continueEl) return;
    const isLast = this.lineIdx >= this.lines.length - 1;
    if (this.isRevealing) {
      this._continueEl.textContent = 'A / F / CLICK';
      if (this._caretEl) {
        this._caretEl.textContent = '▸';
        this._caretEl.classList.remove('blinking');
      }
    } else {
      this._continueEl.textContent = isLast ? 'END' : 'NEXT';
      if (this._caretEl) {
        this._caretEl.textContent = '▼';
        this._caretEl.classList.add('blinking');
      }
    }
  }

  advance() {
    if (!this.isOpen) return;
    if (this.isRevealing) {
      this._finishCurrentLine(true);
      return;
    }

    audio.playDialog?.() ?? audio.playSelect?.();
    if (this.lineIdx < this.lines.length - 1) {
      this.lineIdx += 1;
      this._startLine();
    } else {
      const cb = this.onComplete;
      this.close();
      cb?.();
    }
  }

  close() {
    this._stopTyping();
    this.isOpen = false;
    this.isRevealing = false;
    this.el.classList.add('hidden');
    this.lines = [];
    this.lineIdx = 0;
    this.charIdx = 0;
    this.onComplete = null;
  }

  render() {
    if (!this.isOpen) return;
    this._updateFooter();
  }
}
