function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Note sequences use MIDI note numbers (0 = rest)
const TRACKS = {
  title: {
    stepSec: 0.22,
    leadWave: 'triangle',
    bassWave: 'sine',
    lead: [
      72, 0, 76, 79, 84, 0, 79, 76,
      74, 0, 77, 81, 79, 0, 74, 0,
      72, 0, 76, 79, 81, 0, 84, 79,
      77, 76, 74, 72, 74, 0, 0, 0,
    ],
    bass: [
      48, 55, 60, 55, 48, 55, 60, 55,
      50, 57, 62, 57, 43, 50, 55, 50,
      45, 52, 57, 52, 41, 48, 53, 48,
      43, 50, 55, 50, 43, 47, 50, 0,
    ],
  },
  overworld: {
    stepSec: 0.19,
    leadWave: 'triangle',
    bassWave: 'triangle',
    lead: [
      67, 71, 74, 0, 79, 0, 78, 74,
      76, 74, 71, 0, 74, 0, 0, 0,
      69, 72, 76, 0, 79, 76, 74, 72,
      71, 74, 72, 69, 67, 0, 0, 0,
    ],
    bass: [
      43, 0, 55, 0, 43, 0, 55, 0,
      48, 0, 55, 0, 50, 0, 57, 0,
      45, 0, 52, 0, 48, 0, 55, 0,
      50, 0, 54, 0, 43, 50, 55, 0,
    ],
  },
  battle: {
    stepSec: 0.135,
    leadWave: 'square',
    bassWave: 'sawtooth',
    lead: [
      62, 65, 69, 74, 72, 69, 67, 65,
      62, 65, 69, 77, 76, 74, 72, 69,
      70, 69, 67, 65, 67, 69, 72, 70,
      69, 67, 65, 64, 62, 0, 69, 0,
    ],
    bass: [
      38, 50, 38, 50, 38, 50, 38, 50,
      38, 50, 38, 50, 41, 53, 41, 53,
      46, 58, 46, 58, 48, 60, 48, 60,
      45, 57, 45, 57, 38, 45, 50, 0,
    ],
  },
  gym: {
    stepSec: 0.125,
    leadWave: 'square',
    bassWave: 'sawtooth',
    lead: [
      64, 67, 71, 76, 74, 71, 72, 71,
      64, 67, 71, 79, 78, 76, 74, 71,
      72, 74, 76, 79, 76, 74, 72, 71,
      69, 71, 72, 74, 76, 0, 79, 0,
    ],
    bass: [
      40, 40, 52, 40, 40, 52, 40, 52,
      40, 40, 52, 40, 43, 55, 47, 59,
      48, 48, 60, 48, 50, 50, 62, 50,
      45, 57, 47, 59, 40, 47, 52, 0,
    ],
  },
  victory: {
    stepSec: 0.17,
    leadWave: 'triangle',
    bassWave: 'sine',
    lead: [
      72, 76, 79, 84, 0, 79, 84, 0,
      81, 83, 84, 86, 84, 0, 79, 0,
      77, 76, 74, 72, 74, 76, 79, 0,
      84, 0, 88, 0, 84, 0, 0, 0,
    ],
    bass: [
      48, 55, 60, 55, 48, 55, 60, 55,
      41, 48, 53, 48, 43, 50, 55, 50,
      45, 52, 57, 52, 41, 48, 53, 48,
      43, 55, 48, 60, 48, 0, 0, 0,
    ],
  },
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicMuted = false;
    this.sfxGain = null;
    this.musicGain = null;

    this.currentTrack = 'none';
    this._stepIndex = 0;
    this._nextNoteTime = 0;
    this._schedulerId = null;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.muted ? 0 : 1;
        this.sfxGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted ? 0 : 0.45;
        this.musicGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.currentTrack !== 'none' && !this.musicMuted && !this._schedulerId) {
      this._startScheduler();
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
    if (this.musicMuted) {
      this._stopScheduler();
    } else if (this.currentTrack !== 'none') {
      this._startScheduler();
    }
  }

  playMusic(trackName = 'none') {
    const next = TRACKS[trackName] ? trackName : 'none';
    if (next === this.currentTrack && (next === 'none' || this._schedulerId)) {
      return;
    }
    this.currentTrack = next;
    this._stepIndex = 0;
    this._stopScheduler();
    if (next === 'none') return;
    this.unlock();
    if (!this.musicMuted) {
      this._startScheduler();
    }
  }

  _stopScheduler() {
    if (this._schedulerId !== null) {
      clearInterval(this._schedulerId);
      this._schedulerId = null;
    }
  }

  _startScheduler() {
    if (typeof window === 'undefined' || !this.ctx || this._schedulerId !== null) return;
    if (!TRACKS[this.currentTrack]) return;
    this._nextNoteTime = this.ctx.currentTime + 0.05;
    this._schedulerId = setInterval(() => this._tickMusic(), 70);
  }

  _tickMusic() {
    if (!this.ctx || this.musicMuted || !TRACKS[this.currentTrack]) return;
    if (this.ctx.state === 'suspended') return;
    const track = TRACKS[this.currentTrack];
    const lookAhead = 0.2;

    while (this._nextNoteTime < this.ctx.currentTime + lookAhead) {
      const idx = this._stepIndex % track.lead.length;
      const leadMidi = track.lead[idx];
      const bassMidi = track.bass[idx];
      const dur = track.stepSec * 0.88;

      if (leadMidi > 0) {
        this._musicNote(midiToFreq(leadMidi), this._nextNoteTime, dur, track.leadWave, 0.09);
      }
      if (bassMidi > 0) {
        this._musicNote(midiToFreq(bassMidi), this._nextNoteTime, dur, track.bassWave, 0.065);
      }

      this._nextNoteTime += track.stepSec;
      this._stepIndex = (this._stepIndex + 1) % track.lead.length;
    }
  }

  _musicNote(freq, startTime, dur, type, gainVal) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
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
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playSelect() {
    this.unlock();
    this._tone(540, 0.07, 'sine', 0.1, 0, 720);
  }

  playDialog() {
    this.unlock();
    this._tone(660, 0.045, 'triangle', 0.07, 0, 780);
  }

  playAlert() {
    this.unlock();
    this._tone(880, 0.08, 'square', 0.11, 0);
    this._tone(1174, 0.16, 'square', 0.12, 0.08);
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

  playStatus() {
    this.unlock();
    this._tone(420, 0.12, 'sine', 0.1, 0, 300);
    this._tone(360, 0.14, 'triangle', 0.09, 0.08, 480);
  }

  playFaint() {
    this.unlock();
    this._tone(440, 0.14, 'triangle', 0.12, 0, 260);
    this._tone(260, 0.24, 'sawtooth', 0.1, 0.12, 110);
  }

  playRun() {
    this.unlock();
    this._tone(480, 0.1, 'triangle', 0.09, 0, 320);
    this._tone(360, 0.12, 'triangle', 0.08, 0.08, 220);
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

  playBuy() {
    this.unlock();
    this._tone(987.77, 0.08, 'square', 0.09, 0);
    this._tone(1318.5, 0.18, 'triangle', 0.12, 0.075);
  }

  playLevelUp() {
    this.unlock();
    [440, 554, 659, 880, 1108].forEach((f, i) => {
      this._tone(f, 0.16, 'triangle', 0.13, i * 0.075);
    });
  }

  playEvolve() {
    this.unlock();
    [392, 440, 493.88, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.18, 'triangle', 0.13, i * 0.095);
    });
    this._tone(1318.5, 0.42, 'sine', 0.12, 0.68);
  }

  playBadge() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, i === 6 ? 0.42 : 0.14, 'square', 0.1, i * 0.11);
    });
  }
}

export const audio = new SoundEngine();
