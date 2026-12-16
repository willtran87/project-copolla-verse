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

const CRY_PROFILES = {
  pyrojoe: { wave: 'square', accent: 'triangle', steps: [[440, 0.09, 680], [660, 0.12, 520]] },
  blazojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.13, 460], [440, 0.19, 210]] },
  bulbajoe: { wave: 'triangle', accent: 'sine', steps: [[350, 0.08, 440], [430, 0.13, 380]] },
  florajoe: { wave: 'triangle', accent: 'sine', steps: [[410, 0.09, 620], [560, 0.14, 490], [660, 0.12, 540]] },
  aquajoe: { wave: 'sine', accent: 'triangle', steps: [[380, 0.08, 580], [520, 0.13, 420]] },
  hydrojoe: { wave: 'sawtooth', accent: 'sine', steps: [[210, 0.12, 340], [320, 0.2, 175]] },
  voltajoe: { wave: 'square', accent: 'triangle', steps: [[720, 0.06, 1140], [980, 0.09, 840]] },
  thundajoe: { wave: 'square', accent: 'sawtooth', steps: [[560, 0.06, 1260], [880, 0.06, 1380], [1080, 0.12, 740]] },
  bouldajoe: { wave: 'sawtooth', accent: 'triangle', steps: [[155, 0.12, 115], [130, 0.16, 105]] },
  titanojoe: { wave: 'sawtooth', accent: 'square', steps: [[112, 0.14, 78], [96, 0.22, 68]] },
  aerojoe: { wave: 'triangle', accent: 'sine', steps: [[580, 0.08, 920], [860, 0.13, 620]] },
  galejoe: { wave: 'square', accent: 'triangle', steps: [[490, 0.09, 980], [840, 0.16, 680]] },
  spectrajoe: { wave: 'sine', accent: 'triangle', steps: [[460, 0.1, 300], [540, 0.14, 260]] },
  frostajoe: { wave: 'sine', accent: 'triangle', steps: [[760, 0.07, 1020], [960, 0.12, 860]] },
  psyjoe: { wave: 'sine', accent: 'triangle', steps: [[520, 0.09, 860], [660, 0.14, 990]] },
  magmajoe: { wave: 'sawtooth', accent: 'square', steps: [[180, 0.11, 270], [240, 0.18, 135]] },
  dracojoe: { wave: 'sawtooth', accent: 'square', steps: [[260, 0.1, 520], [480, 0.18, 360]] },
  omnijoe: { wave: 'triangle', accent: 'sine', steps: [[440, 0.1, 880], [660, 0.12, 1320], [880, 0.22, 1046]] },
};

function hashSpeciesId(id) {
  let h = 2166136261;
  const s = String(id || 'joe');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicMuted = false;
    this.musicVolume = 0.7;
    this.sfxVolume = 0.85;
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
        this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume * 0.65;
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
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.musicMuted) {
      this._stopScheduler();
    } else if (this.currentTrack !== 'none') {
      this._startScheduler();
    }
  }

  setMusicVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.musicVolume = Math.max(0, Math.min(1, n));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicMuted ? 0 : this.musicVolume * 0.65,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  setSfxVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    this.sfxVolume = Math.max(0, Math.min(1, n));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.muted ? 0 : this.sfxVolume,
        this.ctx.currentTime,
        0.02
      );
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

  playIntroChime() {
    this.unlock();
    this._tone(1046.5, 0.12, 'square', 0.09, 0);
    this._tone(1318.5, 0.12, 'square', 0.09, 0.085);
    this._tone(2093.0, 0.42, 'triangle', 0.14, 0.17);
    this._tone(1567.98, 0.34, 'sine', 0.08, 0.21);
  }

  playCrit() {
    this.unlock();
    this._tone(180, 0.13, 'sawtooth', 0.15, 0, 62);
    this._tone(620, 0.09, 'square', 0.13, 0.02, 980);
    this._tone(980, 0.17, 'triangle', 0.14, 0.09, 1340);
  }

  playMenuOpen() {
    this.unlock();
    this._tone(587.33, 0.05, 'square', 0.08, 0);
    this._tone(880.0, 0.08, 'square', 0.09, 0.045);
  }

  playHallOfFame() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, i) => {
      this._tone(f, i === notes.length - 1 ? 0.55 : 0.15, 'triangle', 0.13, i * 0.11);
    });
    this._tone(261.63, 0.35, 'sine', 0.1, 0);
    this._tone(392.0, 0.35, 'sine', 0.1, 0.33);
    this._tone(523.25, 0.65, 'sine', 0.12, 0.77);
  }

  playPoisonTick() {
    this.unlock();
    this._tone(195, 0.085, 'sawtooth', 0.1, 0, 140);
    this._tone(155, 0.11, 'square', 0.075, 0.08, 105);
  }

  playItemfinderPing() {
    this.unlock();
    this._tone(1174.66, 0.07, 'sine', 0.11, 0, 1567.98);
    this._tone(1567.98, 0.12, 'triangle', 0.11, 0.085, 1975.53);
  }

  playSlotSpin() {
    this.unlock();
    this._tone(640, 0.04, 'square', 0.07, 0, 820);
  }

  playSlotWin() {
    this.unlock();
    const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this._tone(f, i === notes.length - 1 ? 0.36 : 0.1, 'square', 0.095, i * 0.075);
    });
  }

  playLedgeHop() {
    this.unlock();
    this._tone(260, 0.11, 'triangle', 0.11, 0, 560);
    this._tone(190, 0.07, 'sine', 0.08, 0.12, 115);
  }

  playBlackout() {
    this.unlock();
    const notes = [392.0, 349.23, 311.13, 261.63, 196.0];
    notes.forEach((f, i) => {
      this._tone(f, i === notes.length - 1 ? 0.42 : 0.15, 'triangle', 0.12, i * 0.13, f * 0.92);
    });
  }

  playCreatureCry(speciesId) {
    this.unlock();
    if (this.muted || !this.ctx) return;

    const key = String(speciesId || '').toLowerCase();
    let profile = CRY_PROFILES[key];

    if (!profile) {
      const h = hashSpeciesId(key);
      const waves = ['square', 'triangle', 'sawtooth', 'sine'];
      const base = 180 + (h % 480);
      const mid = base * (0.75 + ((h >> 8) % 80) / 100);
      const end = base * (0.65 + ((h >> 16) % 95) / 100);
      profile = {
        wave: waves[h % waves.length],
        accent: waves[(h >> 2) % waves.length],
        steps: [
          [base, 0.09, mid],
          [mid * 1.08, 0.14, end],
        ],
      };
    }

    let offset = 0;
    profile.steps.forEach(([startFreq, dur, slideFreq], i) => {
      const wave = i % 2 === 0 ? profile.wave : profile.accent;
      this._tone(startFreq, dur, wave, 0.11, offset, slideFreq);
      if (key === 'omnijoe') {
        this._tone(startFreq * 1.5, dur, 'sine', 0.06, offset, slideFreq * 1.5);
      }
      offset += dur * 0.78;
    });
  }
}

export const audio = new SoundEngine();
