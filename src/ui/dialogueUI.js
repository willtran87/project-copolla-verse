import { audio } from '../engine/audio.js';

const SPEED_MS = {
  slow: 83,
  mid: 50,
  fast: 17,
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
    this.onCancel = null;
    this.choices = [];
    this.choiceIdx = 0;
    this._choicesVisible = false;

    this.speed = 'mid';
    this.charIdx = 0;
    this.isRevealing = false;
    this._typeTimer = null;
    this._lastBlipAt = 0;

    this._boxEl = null;
    this._speakerEl = null;
    this._choicesEl = null;
    this._textEl = null;
    this._progressEl = null;
    this._continueEl = null;
    this._caretEl = null;

    this._buildShell();

    // Registered in the capture phase and consumed with stopImmediatePropagation so the
    // key that closes/advances the dialogue never reaches the overworld/interior/main
    // keydown listeners on window (otherwise the final F/Enter re-triggers interact()).
    const consume = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    this._onKeyDown = (e) => {
      if (!this.isOpen) return;
      const isConfirm = e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF' || e.code === 'KeyZ';
      if (this._choicesVisible && this.choices.length > 0) {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          consume(e);
          this.choiceIdx = (this.choiceIdx - 1 + this.choices.length) % this.choices.length;
          audio.playSelect?.();
          this._syncChoiceCursor();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          consume(e);
          this.choiceIdx = (this.choiceIdx + 1) % this.choices.length;
          audio.playSelect?.();
          this._syncChoiceCursor();
        } else if (e.code === 'Escape' || e.code === 'KeyX') {
          consume(e);
          if (e.repeat) return;
          this._selectChoice(this.choices.length - 1);
        } else if (isConfirm) {
          consume(e);
          if (e.repeat) return;
          this._selectChoice(this.choiceIdx);
        }
        return;
      }
      if (isConfirm) {
        consume(e);
        if (e.repeat) return;
        this.advance();
      } else if (e.code === 'Escape') {
        // Esc while text is showing must not fall through and open the Start Menu.
        consume(e);
      }
    };
    window.addEventListener('keydown', this._onKeyDown, true);
  }

  _buildShell() {
    this.el.innerHTML = `
      <div class="dialogue-frame">
        <div class="dialogue-top-row">
          <div class="dialogue-speaker hidden"></div>
          <div class="dialogue-choices hidden" role="menu"></div>
        </div>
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
    this._choicesEl = this.el.querySelector('.dialogue-choices');
    this._textEl = this.el.querySelector('.dialogue-text');
    this._progressEl = this.el.querySelector('.dialogue-progress');
    this._continueEl = this.el.querySelector('.dialogue-continue');
    this._caretEl = this.el.querySelector('.dialogue-caret');

    this._boxEl?.addEventListener('click', () => {
      if (!this._choicesVisible) this.advance();
    });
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
    if (this.isOpen && this.onCancel) {
      const prevCancel = this.onCancel;
      this.onCancel = null;
      prevCancel();
    }
    let speaker = '';
    let lines = [];
    let onComplete = null;
    let onCancel = null;
    let choices = [];
    if (typeof arg1 === 'object' && arg1 !== null && !Array.isArray(arg1)) {
      speaker = arg1.speaker || '';
      lines = Array.isArray(arg1.lines) ? arg1.lines : [String(arg1.lines || '')];
      onComplete = arg1.onComplete || null;
      onCancel = typeof arg1.onCancel === 'function' ? arg1.onCancel : null;
      choices = Array.isArray(arg1.choices) ? arg1.choices : [];
    } else {
      speaker = arg1 || '';
      lines = Array.isArray(arg2) ? arg2 : [String(arg2 || '')];
      onComplete = arg3 || null;
    }

    this.speaker = speaker;
    this.lines = lines.length > 0 ? lines : ['...'];
    this.lineIdx = 0;
    this.onComplete = onComplete;
    this.onCancel = onCancel;
    this.choices = choices;
    this.choiceIdx = 0;
    this._choicesVisible = false;
    if (this._choicesEl) {
      this._choicesEl.classList.add('hidden');
      this._choicesEl.innerHTML = '';
    }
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
    const stepChars = 1;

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
    if (this.choices.length > 0 && this.lineIdx >= this.lines.length - 1) {
      this._choicesVisible = true;
      this._renderChoices();
    }
    this._updateFooter();
  }

  _renderChoices() {
    if (!this._choicesEl) return;
    this._choicesEl.innerHTML = '';
    this.choices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dialogue-choice-btn${idx === this.choiceIdx ? ' is-active' : ''}`;
      btn.dataset.choiceIdx = String(idx);
      const caret = document.createElement('span');
      caret.className = 'dialogue-choice-caret';
      caret.textContent = idx === this.choiceIdx ? '▶' : ' ';
      const label = document.createElement('span');
      label.textContent = String(choice?.label ?? '');
      btn.appendChild(caret);
      btn.appendChild(label);
      btn.addEventListener('mouseenter', () => {
        this.choiceIdx = idx;
        this._syncChoiceCursor();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._selectChoice(idx);
      });
      this._choicesEl.appendChild(btn);
    });
    this._choicesEl.classList.remove('hidden');
  }

  _syncChoiceCursor() {
    if (!this._choicesEl) return;
    this._choicesEl.querySelectorAll('.dialogue-choice-btn').forEach((btn) => {
      const idx = Number(btn.dataset.choiceIdx);
      const active = idx === this.choiceIdx;
      btn.classList.toggle('is-active', active);
      const caret = btn.querySelector('.dialogue-choice-caret');
      if (caret) caret.textContent = active ? '▶' : ' ';
    });
  }

  _selectChoice(idx) {
    if (!this.isOpen || idx < 0 || idx >= this.choices.length) return;
    const chosen = this.choices[idx];
    audio.playSelect?.();
    this.onCancel = null;
    this.close();
    chosen?.onSelect?.();
  }

  _updateFooter() {
    if (!this._continueEl) return;
    if (this._choicesVisible) {
      this._continueEl.textContent = 'SELECT';
      if (this._caretEl) {
        this._caretEl.textContent = '▾';
        this._caretEl.classList.remove('blinking');
      }
      return;
    }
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
      this.onCancel = null;
      this.close();
      cb?.();
    }
  }

  close() {
    this._stopTyping();
    const cancelCb = this.onCancel;
    this.isOpen = false;
    this.isRevealing = false;
    this.el.classList.add('hidden');
    this.lines = [];
    this.lineIdx = 0;
    this.charIdx = 0;
    this.onComplete = null;
    this.onCancel = null;
    this.choices = [];
    this.choiceIdx = 0;
    this._choicesVisible = false;
    if (this._choicesEl) {
      this._choicesEl.classList.add('hidden');
      this._choicesEl.innerHTML = '';
    }
    cancelCb?.();
  }

  render() {
    if (!this.isOpen) return;
    this._updateFooter();
  }
}
