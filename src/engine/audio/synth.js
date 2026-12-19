/**
 * SoundEngine: low-level voice / drum / tone / noise synthesis primitives. Method text moved
 * verbatim out of ../audio.js; installed on SoundEngine.prototype by ../audio.js via
 * installMethods (`this` is the SoundEngine). This holder class is never instantiated.
 */


class SoundEngineSynthMethods {
  _applyWave(osc, waveName) {
    if (this._waves && this._waves[waveName]) {
      osc.setPeriodicWave(this._waves[waveName]);
    } else if (waveName === 'pulse12' || waveName === 'pulse25' || waveName === 'pulse50') {
      osc.type = 'square';
    } else {
      osc.type = waveName;
    }
  }

  _attachVibrato(targets, startTime, dur, rate = 5.4, cents = 5, delay = 0.08) {
    if (!this.ctx || dur < delay + 0.06) return;
    const t0 = Math.max(this.ctx.currentTime, startTime);
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(rate, t0);
    lfoGain.gain.setValueAtTime(0, t0);
    lfoGain.gain.setValueAtTime(0, t0 + delay);
    lfoGain.gain.linearRampToValueAtTime(cents, t0 + delay + 0.06);
    lfo.connect(lfoGain);
    for (let i = 0; i < targets.length; i++) {
      lfoGain.connect(targets[i]);
    }
    this._bindVoiceCleanup([lfo], [lfoGain]);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.03);
  }

  _scheduleVoice(inst, freq, startTime, dur, gainVal) {
    if (!this.ctx) return;
    const dest = this._activeTrackBus || this.musicBus || this.musicGain;
    if (!dest) return;

    const t0 = Math.max(this.ctx.currentTime, startTime);
    const d = Math.max(0.025, dur);
    const peak = Math.max(0.0005, gainVal);

    if (inst === 'brass') {
      // Signature GBA FireRed/Emerald Trumpet: detuned sawtooth + pulse25 through sweeping lowpass
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, t0);
      this._applyWave(osc2, 'pulse25');
      osc2.frequency.setValueAtTime(freq, t0);
      osc2.detune.setValueAtTime(6, t0);

      const atk = Math.min(0.035, d * 0.25);
      const dec = Math.max(atk + 0.015, d * 0.85);
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.4, t0);
      filter.frequency.setValueAtTime(900, t0);
      filter.frequency.exponentialRampToValueAtTime(3400, t0 + atk);
      filter.frequency.exponentialRampToValueAtTime(1800, t0 + dec);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.018, d * 0.2));
      gain.gain.linearRampToValueAtTime(peak * 0.78, t0 + Math.min(0.06, d * 0.5));
      gain.gain.setValueAtTime(peak * 0.76, t0 + Math.max(0.061, d * 0.82));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      if (d >= 0.24) {
        this._attachVibrato([osc1.detune, osc2.detune], t0, d, 5.2, 4.5, 0.09);
      }

      this._bindVoiceCleanup([osc1, osc2], [filter, gain]);
      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + d + 0.02);
      osc2.stop(t0 + d + 0.02);
      return;
    }

    if (inst === 'flute' || inst === 'bell' || inst === 'harp') {
      const fund = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const fundGain = this.ctx.createGain();
      const harmGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      fund.type = 'triangle';
      fund.frequency.setValueAtTime(freq, t0);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, t0);

      fundGain.gain.value = 0.82;
      harmGain.gain.value = inst === 'bell' ? 0.28 : 0.18;

      const tailDur = inst === 'bell' ? Math.max(d, 0.26) : inst === 'harp' ? Math.max(d, 0.16) : d;

      master.gain.setValueAtTime(0.0001, t0);
      if (inst === 'flute') {
        const atk = Math.min(0.028, tailDur * 0.25);
        master.gain.linearRampToValueAtTime(peak, t0 + atk);
        master.gain.setValueAtTime(peak * 0.88, t0 + Math.max(atk + 0.005, tailDur * 0.78));
        master.gain.exponentialRampToValueAtTime(0.0001, t0 + tailDur);
        if (tailDur >= 0.25) {
          this._attachVibrato([fund.detune, harm.detune], t0, tailDur, 5.0, 5.0, 0.1);
        }
      } else {
        const atk = 0.005;
        master.gain.linearRampToValueAtTime(peak, t0 + atk);
        master.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.22), t0 + tailDur * 0.55);
        master.gain.exponentialRampToValueAtTime(0.0001, t0 + tailDur);
      }

      fund.connect(fundGain);
      harm.connect(harmGain);
      fundGain.connect(master);
      harmGain.connect(master);
      master.connect(dest);

      this._bindVoiceCleanup([fund, harm], [fundGain, harmGain, master]);
      fund.start(t0);
      harm.start(t0);
      fund.stop(t0 + tailDur + 0.02);
      harm.stop(t0 + tailDur + 0.02);
      return;
    }

    if (inst === 'gbaBass') {
      const main = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const mainGain = this.ctx.createGain();
      const subGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      main.type = 'triangle';
      main.frequency.setValueAtTime(freq, t0);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(Math.max(28, freq * 0.5), t0);

      mainGain.gain.value = 0.82;
      subGain.gain.value = 0.52;

      master.gain.setValueAtTime(0.0001, t0);
      master.gain.linearRampToValueAtTime(peak, t0 + 0.006);
      master.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.55), t0 + Math.max(0.015, d * 0.6));
      master.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

      main.connect(mainGain);
      sub.connect(subGain);
      mainGain.connect(master);
      subGain.connect(master);
      master.connect(dest);

      this._bindVoiceCleanup([main, sub], [mainGain, subGain, master]);
      main.start(t0);
      sub.start(t0);
      main.stop(t0 + d + 0.02);
      sub.stop(t0 + d + 0.02);
      return;
    }

    // GBA PSG pulse channels: 'pulse25', 'pulse12', 'pulse50' (or fallback)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    this._applyWave(osc, inst);
    osc.frequency.setValueAtTime(freq, t0);

    const atk = 0.005;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + atk);
    if (inst === 'pulse12') {
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak * 0.42), t0 + Math.max(0.015, d * 0.55));
    } else {
      gain.gain.linearRampToValueAtTime(peak * 0.72, t0 + Math.min(0.045, d * 0.4));
      gain.gain.setValueAtTime(peak * 0.68, t0 + Math.max(0.046, d * 0.8));
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    osc.connect(gain);
    gain.connect(dest);

    if (inst === 'pulse25' && d >= 0.23) {
      this._attachVibrato([osc.detune], t0, d, 5.5, 5.0, 0.085);
    }

    this._bindVoiceCleanup([osc], [gain]);
    osc.start(t0);
    osc.stop(t0 + d + 0.02);
  }

  _scheduleDrum(code, startTime, gainScale = 1.0) {
    if (!this.ctx) return;
    const dest = this._activeTrackBus || this.musicBus || this.musicGain;
    if (!dest) return;

    const t0 = Math.max(this.ctx.currentTime, startTime);

    if (code === 'K') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.11);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.24 * gainScale, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);

      osc.connect(gain);
      gain.connect(dest);
      this._bindVoiceCleanup([osc], [gain]);
      osc.start(t0);
      osc.stop(t0 + 0.15);
      return;
    }

    if (code === 'S' || code === 'M' || code === 'L') {
      const snareScale = gainScale * (code === 'M' ? 0.72 : code === 'L' ? 0.46 : 1.0);
      if (this._noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2100, t0);
        filter.Q.setValueAtTime(0.8, t0);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t0);
        nGain.gain.linearRampToValueAtTime(0.135 * snareScale, t0 + 0.003);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);

        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(dest);
        this._bindVoiceCleanup([src], [filter, nGain]);
        src.start(t0, Math.random() * 0.4, 0.12);
        src.stop(t0 + 0.12);
      }

      const body = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(195, t0);
      body.frequency.exponentialRampToValueAtTime(95, t0 + 0.065);
      bGain.gain.setValueAtTime(0.0001, t0);
      bGain.gain.linearRampToValueAtTime(0.11 * snareScale, t0 + 0.003);
      bGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

      body.connect(bGain);
      bGain.connect(dest);
      this._bindVoiceCleanup([body], [bGain]);
      body.start(t0);
      body.stop(t0 + 0.09);
      return;
    }

    if (code === 'H' && this._noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6800, t0);
      filter.Q.setValueAtTime(0.7, t0);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.065 * gainScale, t0 + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.042);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      this._bindVoiceCleanup([src], [filter, gain]);
      src.start(t0, Math.random() * 0.5, 0.05);
      src.stop(t0 + 0.055);
      return;
    }

    if (code === 'O' && this._noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, t0);
      filter.Q.setValueAtTime(1.1, t0);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.105 * gainScale, t0 + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      this._bindVoiceCleanup([src], [filter, gain]);
      src.start(t0, Math.random() * 0.3, 0.23);
      src.stop(t0 + 0.24);
    }
  }

  _tone(freq, dur, type = 'triangle', gainVal = 0.12, delay = 0, slideTo = null) {
    if (this.muted || this._isHidden() || !this.ctx) return;
    const t0 = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const d = Math.max(0.015, dur);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    this._applyWave(osc, type);
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + d);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainVal), t0 + Math.min(0.01, d * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    this._bindVoiceCleanup([osc], [gain]);
    osc.start(t0);
    osc.stop(t0 + d + 0.02);
  }

  _bellTone(freq, dur, gainVal = 0.12, delay = 0) {
    this._tone(freq, dur, 'triangle', gainVal, delay);
    this._tone(freq * 2, dur * 0.85, 'sine', gainVal * 0.32, delay);
  }

  _noiseSfx(dur, filterType = 'bandpass', freq = 1800, q = 0.9, gainVal = 0.12, delay = 0) {
    if (this.muted || this._isHidden() || !this.ctx || !this._noiseBuffer) return;
    const t0 = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const d = Math.max(0.02, dur);
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainVal), t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    this._bindVoiceCleanup([src], [filter, gain]);
    src.start(t0, Math.random() * 0.4, d + 0.01);
    src.stop(t0 + d + 0.02);
  }

  _noiseSweep(dur, filterType = 'bandpass', startFreq = 1800, endFreq = 600, q = 1.0, gainVal = 0.12, delay = 0) {
    if (this.muted || this._isHidden() || !this.ctx || !this._noiseBuffer) return;
    const t0 = Math.max(this.ctx.currentTime, this.ctx.currentTime + delay);
    const d = Math.max(0.03, dur);
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, t0);
    filter.frequency.setValueAtTime(Math.max(40, startFreq), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + d);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, gainVal), t0 + Math.min(0.016, d * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    this._bindVoiceCleanup([src], [filter, gain]);
    src.start(t0, Math.random() * 0.4, d + 0.01);
    src.stop(t0 + d + 0.02);
  }
}

export { SoundEngineSynthMethods };
