class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.12, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playSelect() {
    this.unlock();
    this._tone(540, 0.07, 'sine', 0.1, 0, 720);
  }

  playEncounter() {
    this.unlock();
    [330, 440, 554, 659, 880].forEach((f, i) => {
      this._tone(f, 0.09, 'square', 0.08, i * 0.055);
    });
  }

  playHit() {
    this.unlock();
    this._tone(210, 0.16, 'sawtooth', 0.14, 0, 72);
  }

  playSuperEffective() {
    this.unlock();
    this._tone(520, 0.1, 'square', 0.12, 0, 860);
    this._tone(780, 0.18, 'triangle', 0.14, 0.08, 1080);
  }

  playThrow() {
    this.unlock();
    this._tone(340, 0.16, 'sine', 0.11, 0, 760);
  }

  playWobble() {
    this.unlock();
    this._tone(260, 0.09, 'triangle', 0.1, 0, 340);
    this._tone(310, 0.09, 'triangle', 0.08, 0.09, 220);
  }

  playCatchSuccess() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.18, 'triangle', 0.14, i * 0.1);
    });
  }

  playCatchFail() {
    this.unlock();
    this._tone(320, 0.14, 'sawtooth', 0.1, 0, 150);
  }

  playHeal() {
    this.unlock();
    [523, 659, 784, 659, 1046].forEach((f, i) => {
      this._tone(f, 0.15, 'sine', 0.12, i * 0.085);
    });
  }

  playLevelUp() {
    this.unlock();
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      this._tone(f, 0.16, 'triangle', 0.13, i * 0.075);
    });
  }
}

export const audio = new SoundEngine();
