/**
 * SoundEngine: UI / battle / overworld sound effects (play* one-shots). Method text moved
 * verbatim out of ../audio.js; installed on SoundEngine.prototype by ../audio.js via
 * installMethods (`this` is the SoundEngine). This holder class is never instantiated.
 */


class SoundEngineSfxMethods {
  playSelect() {
    this.unlock();
    this._tone(880, 0.045, 'pulse25', 0.095, 0, 1320);
  }

  playDialog() {
    this.unlock();
    this._tone(740, 0.032, 'pulse12', 0.065, 0, 920);
  }

  playAlert() {
    this.unlock();
    this._tone(987.77, 0.065, 'pulse25', 0.105, 0);
    this._tone(1479.98, 0.15, 'pulse25', 0.115, 0.065);
  }

  playEncounter() {
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this._tone(f, 0.075, 'pulse25', 0.085, i * 0.048);
      this._tone(f * 0.5, 0.075, 'pulse12', 0.05, i * 0.048);
    });
    this._noiseSfx(0.22, 'bandpass', 2400, 0.8, 0.09, 0.02);
  }

  playHit() {
    this.unlock();
    // Gen 1 SFX_DAMAGE: crisp mid-low noise crunch + pulse50 impact thump
    this._noiseSfx(0.055, 'bandpass', 1950, 0.85, 0.14, 0);
    this._noiseSfx(0.13, 'lowpass', 1250, 0.75, 0.16, 0.03);
    this._tone(210, 0.14, 'pulse50', 0.12, 0, 68);
  }

  playNotVeryEffective() {
    this.unlock();
    // Gen 1 SFX_NOT_VERY_EFFECTIVE: dull low-pitched pulse50 drop + muted lowpass noise
    this._noiseSfx(0.16, 'lowpass', 640, 0.9, 0.12, 0);
    this._tone(170, 0.16, 'pulse50', 0.11, 0, 85);
  }

  playSuperEffective() {
    this.unlock();
    // Gen 1 SFX_SUPER_EFFECTIVE: crunchy double-burst pulse25 + noise
    this._noiseSfx(0.09, 'bandpass', 2350, 0.75, 0.16, 0);
    this._tone(480, 0.075, 'pulse25', 0.115, 0, 820);
    this._noiseSfx(0.15, 'bandpass', 2700, 0.85, 0.18, 0.08);
    this._tone(720, 0.16, 'pulse25', 0.125, 0.08, 1180);
  }

  playMoveCharge(archetype = 'heavy_strike', style = 'Normal') {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    const arch = String(archetype || 'heavy_strike').toLowerCase();
    const elem = String(style || 'Normal').toLowerCase();

    if (arch === 'dig' || arch === 'earth' || elem === 'ground') {
      // Underground burrow rumble
      this._noiseSweep(0.42, 'lowpass', 320, 120, 1.4, 0.15, 0);
      this._tone(110, 0.22, 'sawtooth', 0.08, 0, 62);
      this._tone(92, 0.24, 'triangle', 0.095, 0.16, 48);
      return;
    }
    if (arch === 'fly' || arch === 'sky_strike' || elem === 'flying') {
      // Rising wind launch
      this._noiseSweep(0.4, 'bandpass', 520, 2600, 1.3, 0.13, 0);
      this._tone(240, 0.34, 'pulse12', 0.06, 0.02, 820);
      this._tone(360, 0.28, 'sine', 0.065, 0.06, 1080);
      return;
    }
    if (arch === 'beam' || elem === 'grass') {
      // Harmonic solar/beam gather
      [330, 440, 554.37, 659.25].forEach((f, i) => {
        this._tone(f, 0.18, 'sine', 0.065, i * 0.07, f * 1.15);
        this._bellTone(f * 2, 0.16, 0.035, i * 0.07 + 0.02);
      });
      this._noiseSweep(0.36, 'highpass', 900, 3200, 0.9, 0.06, 0.04);
      return;
    }
    // Default power-up swell
    this._tone(190, 0.32, 'pulse25', 0.07, 0, 560);
    this._tone(285, 0.32, 'triangle', 0.075, 0.04, 740);
    this._noiseSweep(0.34, 'bandpass', 700, 2200, 1.1, 0.08, 0);
  }

  playMoveWindup(archetype = 'heavy_strike', style = 'Normal') {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    const arch = String(archetype || 'heavy_strike').toLowerCase();
    const elem = String(style || 'Normal').toLowerCase();

    if (arch === 'beam') {
      this._tone(420, 0.17, 'pulse12', 0.065, 0, 960);
      this._tone(630, 0.15, 'sine', 0.055, 0.02, 1280);
      this._noiseSweep(0.16, 'bandpass', 1100, 3000, 1.4, 0.06, 0);
      return;
    }
    if (arch === 'sky_strike' || elem === 'electric') {
      this._noiseSfx(0.06, 'highpass', 3600, 1.1, 0.09, 0);
      this._tone(880, 0.055, 'pulse12', 0.07, 0, 1480);
      this._tone(1046.5, 0.07, 'pulse25', 0.075, 0.065, 740);
      this._noiseSfx(0.08, 'highpass', 4200, 1.2, 0.085, 0.085);
      return;
    }
    if (arch === 'slash') {
      this._noiseSweep(0.14, 'highpass', 1800, 5200, 1.0, 0.095, 0);
      this._tone(1100, 0.11, 'pulse12', 0.065, 0.02, 1860);
      return;
    }
    if (arch === 'explosion') {
      this._noiseSweep(0.2, 'lowpass', 380, 1100, 1.8, 0.13, 0);
      this._tone(105, 0.19, 'sawtooth', 0.085, 0, 210);
      return;
    }
    if (arch === 'earth') {
      this._tone(96, 0.18, 'triangle', 0.115, 0, 52);
      this._noiseSfx(0.18, 'lowpass', 420, 1.0, 0.11, 0);
      return;
    }
    if (arch === 'storm' || elem === 'psychic' || elem === 'ghost') {
      this._tone(340, 0.11, 'sine', 0.07, 0, 620);
      this._tone(480, 0.11, 'triangle', 0.065, 0.075, 290);
      this._noiseSweep(0.19, 'bandpass', 650, 2100, 2.0, 0.075, 0);
      return;
    }
    if (arch === 'drain') {
      this._tone(680, 0.095, 'sine', 0.065, 0, 320);
      this._tone(360, 0.1, 'pulse12', 0.06, 0.075, 760);
      return;
    }
    // Projectile / heavy_strike / default
    this._tone(310, 0.14, 'pulse25', 0.068, 0, 590);
    this._noiseSweep(0.15, 'bandpass', 1200, 2200, 1.0, 0.07, 0);
  }

  playMoveTravel(archetype = 'heavy_strike', style = 'Normal', durationSec = 0.3) {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    const arch = String(archetype || 'heavy_strike').toLowerCase();
    const elem = String(style || 'Normal').toLowerCase();
    const dur = Math.max(0.12, Math.min(1.4, Number(durationSec) || 0.3));

    if (arch === 'beam') {
      const baseHz = elem === 'ice' ? 880 : elem === 'electric' ? 740 : elem === 'fire' ? 420 : elem === 'water' ? 360 : 520;
      this._noiseSweep(dur, 'bandpass', 1000, elem === 'fire' ? 2800 : 2200, 1.2, 0.11, 0);
      this._tone(baseHz, dur, elem === 'water' ? 'triangle' : 'sawtooth', 0.068, 0, baseHz * 1.45);
      this._tone(baseHz * 1.5, dur * 0.92, 'pulse25', 0.055, 0.02, baseHz * 1.9);
      return;
    }
    if (arch === 'sky_strike') {
      const burstCount = Math.max(2, Math.min(6, Math.round(dur / 0.11)));
      const step = dur / burstCount;
      for (let i = 0; i < burstCount; i++) {
        const d = i * step;
        this._noiseSfx(Math.max(0.04, step * 0.7), 'highpass', 3200 + (i % 2) * 900, 1.2, 0.095, d);
        this._tone(1180 - (i % 2) * 320, Math.max(0.035, step * 0.6), 'pulse12', 0.065, d, 480);
      }
      // Terminal sky snap
      this._noiseSfx(0.1, 'bandpass', 2600, 0.8, 0.15, Math.max(0, dur - 0.08));
      this._tone(960, 0.08, 'pulse25', 0.09, Math.max(0, dur - 0.08), 220);
      return;
    }
    if (arch === 'slash') {
      this._noiseSweep(dur, 'highpass', 3800, 1100, 1.1, 0.14, 0);
      this._tone(1320, Math.min(0.18, dur), 'pulse12', 0.085, 0, 340);
      return;
    }
    if (arch === 'storm') {
      this._noiseSweep(dur * 0.55, 'bandpass', 600, 2600, 2.2, 0.12, 0);
      this._noiseSweep(dur * 0.55, 'bandpass', 2600, 850, 2.0, 0.11, dur * 0.45);
      this._tone(elem === 'psychic' || elem === 'ghost' ? 420 : 280, dur, 'triangle', 0.06, 0, elem === 'psychic' ? 740 : 480);
      this._tone(elem === 'ice' ? 980 : 520, dur * 0.85, 'sine', 0.045, dur * 0.08, 340);
      return;
    }
    if (arch === 'earth') {
      this._noiseSweep(dur, 'lowpass', 520, 240, 1.1, 0.16, 0);
      const pulseCount = Math.max(2, Math.min(7, Math.round(dur / 0.13)));
      const step = dur / pulseCount;
      for (let i = 0; i < pulseCount; i++) {
        this._tone(98 - (i % 2) * 14, Math.max(0.08, step * 0.9), 'sawtooth', 0.085, i * step, 42);
      }
      return;
    }
    if (arch === 'explosion') {
      this._tone(145, dur, 'sawtooth', 0.13, 0, 36);
      this._tone(92, dur * 0.9, 'triangle', 0.12, 0, 28);
      this._noiseSweep(dur, 'lowpass', 1900, 220, 0.9, 0.19, 0);
      return;
    }
    if (arch === 'projectile') {
      this._tone(980, dur, 'pulse12', 0.072, 0, 380);
      this._noiseSweep(dur, 'bandpass', 2800, 900, 1.4, 0.09, 0);
      return;
    }
    if (arch === 'drain') {
      const pulses = Math.max(2, Math.min(6, Math.round(dur / 0.1)));
      const step = dur / pulses;
      for (let i = 0; i < pulses; i++) {
        const f = 320 + i * 75;
        this._tone(f, Math.max(0.05, step * 0.85), 'sine', 0.068, i * step, f * 1.45);
      }
      this._noiseSweep(dur, 'bandpass', 900, 2400, 2.2, 0.065, 0);
      return;
    }
    // heavy_strike / lunge whoosh
    this._noiseSweep(dur, 'bandpass', 1400, 520, 0.9, 0.125, 0);
    this._tone(240, dur, 'triangle', 0.08, 0, 95);
  }

  playMoveImpactAccent(archetype = 'heavy_strike', style = 'Normal', { isExplode = false, isOhko = false } = {}) {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    const arch = String(archetype || 'heavy_strike').toLowerCase();
    const elem = String(style || 'Normal').toLowerCase();

    if (isExplode || arch === 'explosion') {
      // Explosion shock boom
      this._tone(135, 0.42, 'sawtooth', 0.145, 0, 34);
      this._tone(88, 0.48, 'triangle', 0.15, 0, 26);
      this._noiseSweep(0.55, 'lowpass', 2200, 180, 0.8, 0.21, 0);
      this._noiseSfx(0.14, 'highpass', 2600, 0.9, 0.12, 0);
      if (!isOhko) return;
    }

    if (isOhko) {
      // Dramatic OHKO crack & drop
      this._noiseSfx(0.14, 'highpass', 2800, 0.9, 0.18, 0);
      this._tone(1480, 0.08, 'pulse12', 0.11, 0, 320);
      this._tone(160, 0.34, 'sawtooth', 0.135, 0.02, 38);
      this._bellTone(233.08, 0.28, 0.08, 0.05);
      return;
    }

    switch (elem) {
      case 'fire':
        // Hot sizzle
        this._noiseSweep(0.22, 'bandpass', 3200, 1200, 0.9, 0.13, 0);
        this._tone(340, 0.12, 'sawtooth', 0.06, 0, 140);
        break;
      case 'water':
        // Splash + bubble blips
        this._noiseSweep(0.2, 'bandpass', 1500, 620, 0.8, 0.12, 0);
        this._tone(420, 0.065, 'sine', 0.065, 0.02, 740);
        this._tone(580, 0.075, 'triangle', 0.055, 0.07, 920);
        break;
      case 'ice':
        // Crystalline shatter
        this._noiseSfx(0.14, 'highpass', 4200, 1.3, 0.12, 0);
        this._bellTone(1567.98, 0.14, 0.065, 0);
        this._bellTone(2093.0, 0.18, 0.06, 0.04);
        this._bellTone(1760.0, 0.12, 0.05, 0.08);
        break;
      case 'electric':
        // High-voltage zap
        this._noiseSfx(0.09, 'highpass', 3800, 1.1, 0.12, 0);
        this._tone(1420, 0.05, 'pulse12', 0.085, 0, 520);
        this._tone(1180, 0.06, 'pulse12', 0.075, 0.045, 340);
        break;
      case 'grass':
      case 'bug':
        // Crisp organic snap
        this._noiseSfx(0.07, 'bandpass', 2400, 1.5, 0.12, 0);
        this._tone(680, 0.06, 'pulse25', 0.075, 0, 260);
        break;
      case 'rock':
      case 'ground':
      case 'fighting':
        // Heavy low thud
        this._noiseSfx(0.16, 'lowpass', 480, 1.0, 0.16, 0);
        this._tone(128, 0.18, 'triangle', 0.135, 0, 44);
        break;
      case 'psychic':
      case 'ghost':
        // Eerie resonant ring
        this._bellTone(739.99, 0.24, 0.065, 0);
        this._tone(783.99, 0.22, 'sine', 0.055, 0.02, 587.33);
        break;
      case 'poison':
        // Wet squelch
        this._noiseSweep(0.16, 'bandpass', 520, 1450, 2.8, 0.115, 0);
        this._tone(230, 0.12, 'sawtooth', 0.065, 0, 110);
        break;
      case 'flying':
      case 'dragon':
        // Sweeping gust
        this._noiseSweep(0.22, 'bandpass', 1800, 650, 1.0, 0.13, 0);
        this._tone(elem === 'dragon' ? 280 : 520, 0.16, 'pulse12', 0.06, 0, elem === 'dragon' ? 120 : 880);
        break;
      default:
        // Subtle crisp archetype punch accent
        if (arch === 'slash') {
          this._noiseSfx(0.08, 'highpass', 3200, 1.1, 0.1, 0);
        } else {
          this._tone(180, 0.09, 'triangle', 0.065, 0, 72);
        }
        break;
    }
  }

  playMiss() {
    this.unlock();
    // Quick descending soft bandpass whiff/whoosh (~180 ms)
    this._noiseSweep(0.18, 'bandpass', 1900, 480, 1.2, 0.12, 0);
    this._tone(420, 0.14, 'triangle', 0.045, 0, 195);
  }

  playStatus(kind = 'generic') {
    this.unlock();
    if (this.muted || this._isHidden() || !this.ctx) return;
    switch (kind) {
      case 'burn':
        this._noiseSweep(0.22, 'bandpass', 2400, 900, 1.0, 0.12, 0);
        this._tone(360, 0.09, 'sawtooth', 0.065, 0, 220);
        this._tone(280, 0.12, 'pulse12', 0.06, 0.08, 160);
        break;
      case 'poison':
        this._tone(260, 0.085, 'sawtooth', 0.075, 0, 190);
        this._tone(210, 0.095, 'pulse12', 0.07, 0.075, 130);
        this._noiseSweep(0.15, 'bandpass', 620, 1180, 2.5, 0.075, 0.02);
        break;
      case 'toxic':
        this._tone(220, 0.09, 'sawtooth', 0.08, 0, 150);
        this._tone(175, 0.1, 'pulse12', 0.075, 0.075, 110);
        this._tone(140, 0.13, 'sawtooth', 0.075, 0.15, 86);
        this._noiseSweep(0.2, 'bandpass', 520, 1350, 2.8, 0.08, 0);
        break;
      case 'paralyze':
        [1046.5, 880, 1174.66, 783.99].forEach((f, i) => {
          this._tone(f, 0.042, 'pulse12', 0.075, i * 0.042);
        });
        this._noiseSfx(0.14, 'highpass', 3600, 1.2, 0.07, 0);
        break;
      case 'sleep':
        this._tone(523.25, 0.14, 'sine', 0.085, 0, 440);
        this._tone(392.0, 0.18, 'sine', 0.08, 0.12, 311.13);
        this._tone(293.66, 0.24, 'triangle', 0.065, 0.25, 220);
        break;
      case 'freeze':
        this._noiseSfx(0.1, 'highpass', 4600, 1.5, 0.09, 0);
        this._bellTone(1396.91, 0.14, 0.075, 0);
        this._bellTone(1760.0, 0.18, 0.07, 0.06);
        this._bellTone(2093.0, 0.24, 0.065, 0.12);
        break;
      case 'confuse':
        [523.25, 659.25, 493.88, 622.25, 440].forEach((f, i) => {
          this._tone(f, 0.065, 'pulse25', 0.065, i * 0.055, f * (i % 2 === 0 ? 1.12 : 0.88));
        });
        break;
      case 'screen':
        // Barrier shimmer
        this._bellTone(659.25, 0.18, 0.08, 0);
        this._bellTone(987.77, 0.22, 0.085, 0.055);
        this._bellTone(1318.51, 0.28, 0.075, 0.11);
        break;
      case 'mist':
        this._noiseSweep(0.32, 'bandpass', 1800, 900, 1.4, 0.09, 0);
        this._tone(587.33, 0.2, 'sine', 0.05, 0, 783.99);
        break;
      case 'focusEnergy':
        this._tone(330, 0.1, 'pulse25', 0.075, 0, 520);
        this._tone(493.88, 0.12, 'pulse25', 0.08, 0.075, 783.99);
        this._bellTone(987.77, 0.2, 0.07, 0.14);
        break;
      case 'leechSeed':
        this._tone(392, 0.07, 'triangle', 0.075, 0, 620);
        this._tone(523.25, 0.08, 'pulse12', 0.065, 0.07, 340);
        this._noiseSfx(0.06, 'bandpass', 1700, 1.3, 0.065, 0.04);
        break;
      case 'substitute':
        this._tone(310, 0.07, 'pulse25', 0.08, 0, 480);
        this._tone(480, 0.09, 'triangle', 0.085, 0.065, 290);
        this._noiseSfx(0.11, 'bandpass', 1500, 0.9, 0.085, 0.02);
        break;
      case 'disable':
        this._tone(440, 0.09, 'pulse50', 0.08, 0, 293.66);
        this._tone(277.18, 0.16, 'pulse50', 0.08, 0.08, 185);
        break;
      case 'haze':
        this._noiseSweep(0.28, 'highpass', 1200, 3200, 1.0, 0.085, 0);
        this._tone(659.25, 0.22, 'sine', 0.055, 0, 392);
        this._tone(523.25, 0.22, 'sine', 0.05, 0.04, 330);
        break;
      case 'transform':
        [330, 440, 587.33, 493.88, 659.25, 880].forEach((f, i) => {
          this._tone(f, 0.06, 'pulse12', 0.07, i * 0.045, f * 1.15);
        });
        this._bellTone(1046.5, 0.18, 0.07, 0.26);
        break;
      case 'splash':
        this._tone(340, 0.08, 'triangle', 0.085, 0, 560);
        this._tone(460, 0.07, 'triangle', 0.07, 0.09, 240);
        this._noiseSfx(0.12, 'bandpass', 1100, 0.8, 0.1, 0.06);
        break;
      case 'generic':
      default:
        this._tone(440, 0.1, 'pulse12', 0.085, 0, 310);
        this._tone(369.99, 0.14, 'triangle', 0.09, 0.075, 523.25);
        break;
    }
  }

  playFaint() {
    this.unlock();
    // Part 1: SFX_FAINT_FALL (stepped descending pulse25 glide 640Hz -> 125Hz over 0.30s)
    if (!this.muted && !this._isHidden() && this.ctx) {
      const t0 = this.ctx.currentTime;
      const fallDur = 0.30;
      const steps = 10;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      this._applyWave(osc, 'pulse25');
      for (let i = 0; i < steps; i++) {
        const ratio = i / (steps - 1);
        const f = 640 * Math.pow(125 / 640, ratio);
        osc.frequency.setValueAtTime(f, t0 + (i * fallDur) / steps);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.008);
      gain.gain.setValueAtTime(0.1, t0 + fallDur - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + fallDur);
      osc.connect(gain);
      gain.connect(this.sfxGain || this.ctx.destination);
      this._bindVoiceCleanup([osc], [gain]);
      osc.start(t0);
      osc.stop(t0 + fallDur + 0.02);
    }
    // Part 2: SFX_FAINT_THUD at +0.30s (low triangle punch 145Hz -> 44Hz + filtered lowpass noise thump)
    this._tone(145, 0.16, 'triangle', 0.15, 0.30, 44);
    this._noiseSfx(0.18, 'lowpass', 760, 0.85, 0.17, 0.30);
  }

  playBallPoof() {
    this.unlock();
    // Gen 1 SFX_BALL_POOF: crisp upward pulse25 chirp + airy noise poof
    this._tone(260, 0.095, 'pulse25', 0.095, 0, 580);
    this._noiseSfx(0.13, 'bandpass', 1850, 0.85, 0.12, 0.01);
  }

  playBallClick() {
    this.unlock();
    // Crisp Pokeball snap/lock click before caught fanfare
    this._noiseSfx(0.035, 'highpass', 3400, 0.9, 0.11, 0);
    this._tone(1320, 0.045, 'pulse12', 0.095, 0, 880);
    this._bellTone(1760, 0.07, 0.075, 0.02);
  }

  playExpTick() {
    this.unlock();
    this._tone(1046.5, 0.024, 'pulse12', 0.045, 0, 1244.51);
  }

  playExpFill(durationMs = 700) {
    this._stopExpFill();
    this.unlock();
    if (this.muted || this._isHidden()) {
      return () => {};
    }
    const durMs = Math.max(200, Math.min(1800, Number(durationMs) || 700));
    const intervalMs = 55;
    const totalTicks = Math.max(1, Math.floor(durMs / intervalMs));
    let tick = 0;

    const emitTick = () => {
      if (this.muted || this._isHidden() || !this.ctx || this.ctx.state === 'suspended') return;
      const ratio = totalTicks > 1 ? tick / (totalTicks - 1) : 0;
      const freq = 920 + ratio * 520;
      this._tone(freq, 0.024, 'pulse12', 0.042, 0, freq * 1.16);
    };

    emitTick();
    tick += 1;

    const timerId = setInterval(() => {
      if (tick >= totalTicks || this.muted || this._isHidden()) {
        if (this._expFillTimerId === timerId) {
          this._stopExpFill();
        }
        return;
      }
      emitTick();
      tick += 1;
    }, intervalMs);
    this._expFillTimerId = timerId;

    return () => {
      if (this._expFillTimerId === timerId) {
        this._stopExpFill();
      }
    };
  }

  playRun() {
    this.unlock();
    this._tone(523.25, 0.065, 'pulse12', 0.08, 0, 392);
    this._tone(392, 0.075, 'pulse12', 0.075, 0.06, 261.63);
    this._noiseSfx(0.12, 'highpass', 3200, 0.7, 0.06, 0.02);
  }

  playThrow() {
    this.unlock();
    this._tone(360, 0.15, 'pulse12', 0.09, 0, 960);
    this._tone(360, 0.15, 'sine', 0.08, 0, 780);
  }

  playWobble() {
    this.unlock();
    this._tone(280, 0.08, 'pulse12', 0.075, 0, 360);
    this._tone(330, 0.08, 'triangle', 0.085, 0.085, 220);
  }

  playCatchSuccess() {
    this.unlock();
    // Authentic Gen 1 SFX_CAUGHT_MON 10-note caught fanfare cadence (pulse25 lead + pulse50 harmony + bell shimmer)
    const u = 0.082;
    const lead = [
      [415.30, 2, 0],
      [415.30, 1, 2],
      [415.30, 1, 3],
      [329.63, 2, 4],
      [329.63, 1, 6],
      [329.63, 1, 7],
      [493.88, 2, 8],
      [493.88, 1, 10],
      [493.88, 1, 11],
      [440.0, 2, 12],
      [440.0, 1, 14],
      [440.0, 1, 15],
      [415.30, 7, 16],
    ];
    const harmony = [
      [329.63, 2, 0],
      [369.99, 2, 2],
      [415.30, 2, 4],
      [415.30, 1, 6],
      [415.30, 1, 7],
      [493.88, 2, 8],
      [554.37, 2, 10],
      [622.25, 2, 12],
      [622.25, 1, 14],
      [622.25, 1, 15],
      [659.25, 7, 16],
    ];
    const shimmer = [
      [493.88, 2, 0],
      [554.37, 2, 4],
      [622.25, 2, 8],
      [739.99, 2, 12],
      [783.99, 2, 14],
      [830.61, 6, 16],
    ];
    lead.forEach(([f, len, step]) => {
      this._tone(f, len * u * 0.92, 'pulse25', 0.095, step * u);
    });
    harmony.forEach(([f, len, step]) => {
      this._tone(f, len * u * 0.92, 'pulse50', 0.065, step * u);
    });
    shimmer.forEach(([f, len, step]) => {
      this._bellTone(f * 2, len * u * 1.05, 0.065, step * u);
    });
  }

  playCatchFail() {
    this.unlock();
    this._noiseSfx(0.12, 'bandpass', 1500, 0.9, 0.1, 0);
    this._tone(330, 0.14, 'pulse50', 0.095, 0, 145);
  }

  playBuy() {
    this.unlock();
    this._tone(987.77, 0.075, 'pulse25', 0.09, 0);
    this._bellTone(1318.51, 0.2, 0.115, 0.07);
  }

  playLevelUp() {
    this.unlock();
    // Authentic Gen 1 SFX_LEVEL_UP: lead-in + crisp 3-pickup ascending pulse25 + high octave sustained chord
    const pickups = [
      [261.63, 440.0, 698.46, 0.0],
      [349.23, 440.0, 698.46, 0.07],
      [261.63, 440.0, 698.46, 0.14],
    ];
    pickups.forEach(([p5, p6, hi, t]) => {
      this._tone(p5, 0.058, 'pulse25', 0.085, t);
      this._tone(p6, 0.058, 'pulse50', 0.06, t);
      this._bellTone(hi, 0.065, 0.055, t);
    });
    const asc = [
      [311.13, 466.16, 783.99, 0.22],
      [311.13, 466.16, 622.25, 0.31],
      [329.63, 466.16, 783.99, 0.40],
    ];
    asc.forEach(([p5, p6, hi, t]) => {
      this._tone(p5, 0.078, 'pulse25', 0.095, t);
      this._tone(p6, 0.078, 'pulse50', 0.065, t);
      this._bellTone(hi, 0.085, 0.06, t);
    });
    // High octave sustained F major chord (F4 + A4 + F5 + A5)
    this._tone(349.23, 0.48, 'pulse25', 0.095, 0.49);
    this._tone(440.0, 0.48, 'pulse50', 0.075, 0.49);
    this._tone(698.46, 0.50, 'pulse25', 0.065, 0.49);
    this._bellTone(880.0, 0.52, 0.09, 0.49);
  }

  playEvolve() {
    this.unlock();
    [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.16, 'pulse25', 0.1, i * 0.09);
      this._bellTone(f, 0.18, 0.085, i * 0.09);
    });
    this._bellTone(1318.51, 0.45, 0.12, 0.65);
  }

  playBadge() {
    this.unlock();
    // Authentic Gen 1 SFX_GET_KEY_ITEM fanfare (ascending triad + brassy bass accompaniment)
    const u = 0.074;
    const lead = [
      [392.0, 2, 0],
      [392.0, 1, 2],
      [392.0, 1, 3],
      [311.13, 4, 4],
      [415.30, 2, 8],
      [415.30, 1, 10],
      [415.30, 1, 11],
      [466.16, 2, 12],
      [466.16, 1, 14],
      [466.16, 1, 15],
      [622.25, 8, 16],
    ];
    const harmony = [
      [233.08, 4, 0],
      [261.63, 2, 4],
      [261.63, 1, 6],
      [261.63, 1, 7],
      [311.13, 4, 8],
      [349.23, 2, 12],
      [349.23, 1, 14],
      [349.23, 1, 15],
      [466.16, 8, 16],
    ];
    const bass = [
      [155.56, 4, 0],
      [207.65, 4, 4],
      [196.0, 4, 8],
      [174.61, 4, 12],
      [155.56, 8, 16],
    ];
    lead.forEach(([f, len, step]) => {
      const dur = len * u * 0.94;
      this._tone(f, dur, 'pulse25', 0.1, step * u);
      if (len >= 4) this._bellTone(f * 2, dur, 0.06, step * u);
    });
    harmony.forEach(([f, len, step]) => {
      this._tone(f, len * u * 0.94, 'pulse50', 0.065, step * u);
    });
    bass.forEach(([f, len, step]) => {
      const dur = len * u * 0.95;
      this._tone(f, dur, 'sawtooth', 0.055, step * u);
      this._tone(f, dur, 'triangle', 0.08, step * u);
    });
  }

  playIntroChime() {
    this.unlock();
    // Sparkling GBA Game Joe shooting-star stinger chime
    const sparkle = [1567.98, 1318.51, 1046.5, 783.99];
    sparkle.forEach((f, i) => {
      this._tone(f, 0.08, 'pulse12', 0.075, i * 0.045);
    });
    this._bellTone(2093.0, 0.42, 0.125, 0.18);
    this._bellTone(1046.5, 0.38, 0.08, 0.21);
  }

  playIntroHip() {
    this.unlock();
    this._tone(240, 0.065, 'pulse25', 0.085, 0, 420);
  }

  playIntroHop() {
    this.unlock();
    this._tone(310, 0.065, 'pulse25', 0.08, 0, 210);
  }

  playIntroRaise() {
    this.unlock();
    this._tone(220, 0.22, 'pulse25', 0.095, 0, 520);
    this._noiseSfx(0.18, 'bandpass', 1400, 0.9, 0.08, 0.03);
  }

  playIntroCrash() {
    this.unlock();
    this._noiseSfx(0.16, 'bandpass', 1750, 0.75, 0.17, 0);
    this._tone(165, 0.14, 'sawtooth', 0.12, 0, 62);
  }

  playIntroLunge() {
    this.unlock();
    this._noiseSfx(0.24, 'bandpass', 2200, 0.85, 0.14, 0);
    this._tone(260, 0.2, 'pulse25', 0.11, 0, 740);
  }

  playIntroWhoosh() {
    this.unlock();
    this._noiseSfx(0.22, 'highpass', 2600, 0.9, 0.12, 0);
    this._tone(420, 0.16, 'pulse12', 0.075, 0, 980);
  }

  playCrit() {
    this.unlock();
    this._noiseSfx(0.16, 'bandpass', 2600, 0.7, 0.18, 0);
    this._tone(180, 0.12, 'sawtooth', 0.14, 0, 58);
    this._tone(659.25, 0.08, 'pulse25', 0.12, 0.015, 1046.5);
    this._tone(1046.5, 0.18, 'pulse25', 0.12, 0.08, 1479.98);
  }

  playMenuOpen() {
    this.unlock();
    this._tone(587.33, 0.045, 'pulse25', 0.08, 0);
    this._tone(880.0, 0.075, 'pulse25', 0.09, 0.04);
  }

  playHallOfFame() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.55 : 0.14;
      this._tone(f, dur, 'pulse25', 0.095, i * 0.105);
      this._bellTone(f, dur, 0.09, i * 0.105);
    });
    this._tone(261.63, 0.35, 'pulse50', 0.075, 0);
    this._tone(392.0, 0.35, 'pulse50', 0.075, 0.32);
    this._tone(523.25, 0.65, 'pulse50', 0.09, 0.74);
  }

  playPoisonTick() {
    this.unlock();
    this._tone(195, 0.08, 'sawtooth', 0.095, 0, 140);
    this._tone(155, 0.11, 'pulse12', 0.08, 0.075, 105);
  }

  playItemfinderPing() {
    this.unlock();
    this._tone(1174.66, 0.065, 'pulse12', 0.09, 0, 1567.98);
    this._bellTone(1567.98, 0.14, 0.1, 0.08);
  }

  playSlotSpin() {
    this.unlock();
    this._tone(680, 0.035, 'pulse12', 0.07, 0, 920);
  }

  playSlotWin() {
    this.unlock();
    const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.38 : 0.095;
      this._tone(f, dur, 'pulse25', 0.09, i * 0.072);
      this._bellTone(f, dur, 0.085, i * 0.072);
    });
  }

  playLedgeHop() {
    this.unlock();
    this._tone(260, 0.1, 'pulse25', 0.09, 0, 580);
    this._tone(185, 0.065, 'triangle', 0.08, 0.115, 110);
  }

  playBlackout() {
    this.unlock();
    // Somber descending Gen 1 fade cue when all Copollamons faint
    const notes = [392.0, 349.23, 311.13, 261.63, 196.0, 146.83];
    notes.forEach((f, i) => {
      const dur = i === notes.length - 1 ? 0.52 : 0.16;
      const delay = i * 0.14;
      this._tone(f, dur, 'pulse50', 0.075, delay, f * 0.91);
      this._tone(f * 0.5, dur, 'triangle', 0.09, delay, f * 0.45);
    });
  }

  playExclamation() {
    this.unlock();
    // Crisp Gen 1 '!' trainer spot alert
    this._tone(987.77, 0.045, 'pulse25', 0.11, 0, 1479.98);
    this._tone(1567.98, 0.13, 'pulse25', 0.12, 0.045);
    this._tone(783.99, 0.11, 'pulse12', 0.06, 0.045);
  }

  playDoorEnter() {
    this.unlock();
    // Classic Gen 1 SFX_GO_INSIDE door enter/exit swoop
    this._noiseSfx(0.08, 'bandpass', 1650, 0.85, 0.13, 0);
    this._noiseSfx(0.11, 'lowpass', 920, 0.8, 0.12, 0.055);
    this._tone(340, 0.12, 'pulse12', 0.05, 0, 150);
  }

  playStairs() {
    this.unlock();
    // 3-step Gen 1 stair shuffle
    [0, 0.075, 0.15].forEach((delay, i) => {
      const freq = 1400 - i * 180;
      this._noiseSfx(0.05, 'bandpass', freq, 1.0, 0.11 - i * 0.015, delay);
      this._tone(240 - i * 25, 0.045, 'triangle', 0.065, delay, 140 - i * 15);
    });
  }

  playBump() {
    const now = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    if (now - this._lastBumpTime < 400) return;
    this._lastBumpTime = now;
    this.unlock();
    // Soft Gen 1 SFX_COLLISION wall-bump thud
    this._tone(125, 0.085, 'pulse50', 0.085, 0, 58);
    this._noiseSfx(0.065, 'lowpass', 520, 0.9, 0.09, 0);
  }

  playPcBoot() {
    this.unlock();
    // Iconic Gen 1 SFX_TURN_ON_PC startup beep-chime
    this._tone(1975.53, 0.14, 'pulse50', 0.095, 0);
    const seq = [1046.5, 523.25, 698.46, 523.25, 1046.5, 523.25, 1975.53, 523.25];
    seq.forEach((f, i) => {
      this._tone(f, 0.036, 'pulse25', 0.075, 0.18 + i * 0.038);
    });
  }

  playSave() {
    this.unlock();
    // Crisp Gen 1 SFX_SAVE ascending chime & ding-dong
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._tone(f, 0.045, 'pulse25', 0.08, i * 0.035);
    });
    this._bellTone(1567.98, 0.14, 0.11, 0.18);
    this._bellTone(2093.0, 0.28, 0.12, 0.27);
  }

  playStatUp() {
    this.unlock();
    // Ascending 3-step Gen 1 stat rose chime
    [440.0, 587.33, 880.0].forEach((f, i) => {
      this._tone(f, 0.08, 'pulse25', 0.09, i * 0.065, f * 1.12);
      this._bellTone(f * 2, 0.09, 0.055, i * 0.065);
    });
  }

  playStatDown() {
    this.unlock();
    // Descending 3-step Gen 1 stat fell tone
    [523.25, 392.0, 261.63].forEach((f, i) => {
      this._tone(f, 0.09, 'pulse50', 0.085, i * 0.075, f * 0.86);
      this._tone(f * 0.5, 0.09, 'triangle', 0.065, i * 0.075, f * 0.43);
    });
  }

  playCut() {
    this.unlock();
    this._noiseSfx(0.11, 'highpass', 2400, 0.85, 0.14, 0);
    this._tone(920, 0.09, 'pulse12', 0.1, 0, 260);
    this._tone(580, 0.06, 'pulse25', 0.08, 0.03, 210);
  }

  playSplash() {
    this.unlock();
    this._tone(320, 0.11, 'triangle', 0.095, 0, 150);
    this._noiseSfx(0.18, 'bandpass', 1100, 0.75, 0.14, 0.01);
    this._tone(540, 0.09, 'sine', 0.075, 0.05, 780);
  }

  playPush() {
    this.unlock();
    this._tone(110, 0.16, 'sawtooth', 0.1, 0, 62);
    this._noiseSfx(0.18, 'lowpass', 480, 0.9, 0.14, 0);
  }

  playWarp() {
    this.unlock();
    this._tone(330, 0.22, 'pulse12', 0.085, 0, 990);
    this._bellTone(880, 0.18, 0.07, 0.05);
  }

  playSwitch() {
    this.unlock();
    this._noiseSfx(0.035, 'highpass', 2800, 0.9, 0.1, 0);
    this._tone(660, 0.05, 'pulse25', 0.09, 0, 990);
    this._tone(990, 0.07, 'pulse25', 0.085, 0.045);
  }

  playFlute() {
    this.unlock();
    // ~2.2s two-phrase Gen 1 Poké Flute melody
    const melody = [
      [659.25, 0.13, 0.0],  // E5
      [698.46, 0.13, 0.13], // F5
      [783.99, 0.15, 0.26], // G5
      [880.0, 0.18, 0.41],  // A5
      [783.99, 0.13, 0.59], // G5
      [698.46, 0.13, 0.72], // F5
      [659.25, 0.22, 0.85], // E5
      [659.25, 0.13, 1.17], // E5
      [698.46, 0.13, 1.3],  // F5
      [783.99, 0.15, 1.43], // G5
      [987.77, 0.18, 1.58], // B5
      [880.0, 0.13, 1.76],  // A5
      [783.99, 0.13, 1.89], // G5
      [880.0, 0.18, 2.02],  // A5
    ];
    melody.forEach(([f, dur, delay]) => {
      this._tone(f, dur, 'sine', 0.11, delay);
      this._tone(f * 2, dur * 0.85, 'triangle', 0.04, delay);
    });
    return 2200;
  }
}

export { SoundEngineSfxMethods };
