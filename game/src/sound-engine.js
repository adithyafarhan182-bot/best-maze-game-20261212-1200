// Procedural WebAudio: soft chimes, owl hoots, gate creaks and a
// quiet night pad. No audio files; everything is synthesized and
// only starts after the player's first interaction.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startNightPad();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Browsers park the audio clock in a hidden tab; wake it when
  // the keeper comes back so chimes never pile up.
  resumeIfParked() {
    if (this.ctx && this.ctx.state === "suspended" && !document.hidden) {
      this.ctx.resume();
    }
  }

  startNightPad() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.028;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    gain.connect(filter);
    filter.connect(this.master);
    const notes = [196.0, 246.94, 293.66];
    const oscillators = notes.map((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.045;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      osc.start();
      lfo.start();
      return osc;
    });
    this.padNodes = { gain, oscillators };
  }

  tone(freq, duration, type, volume, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume || 0.16, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  step(sprinting) {
    this.tone(sprinting ? 150 : 118, 0.07, "triangle", 0.045, 84);
  }

  bump() {
    this.tone(88, 0.1, "triangle", 0.09, 60);
  }

  firefly(combo) {
    const base = 880 * Math.pow(1.0595, Math.min(combo || 0, 10));
    this.tone(base, 0.32, "sine", 0.17);
    this.tone(base * 1.5, 0.4, "sine", 0.09, null, 0.05);
  }

  keyPickup() {
    this.tone(1318.5, 0.18, "triangle", 0.16);
    this.tone(1760, 0.3, "triangle", 0.16, null, 0.09);
  }

  gateOpen() {
    this.tone(164.8, 0.55, "sawtooth", 0.05, 110);
    this.tone(659.3, 0.4, "triangle", 0.13, null, 0.18);
    this.tone(987.8, 0.5, "triangle", 0.11, null, 0.3);
  }

  gateLocked() {
    this.tone(220, 0.14, "square", 0.05, 196);
    this.tone(196, 0.16, "square", 0.05, 174, 0.13);
  }

  threadDrop() {
    this.tone(1046.5, 0.22, "sine", 0.11, 1568);
  }

  compassPing() {
    this.tone(1568, 0.7, "sine", 0.13, 2093);
    this.tone(783.99, 0.7, "sine", 0.07);
  }

  flare() {
    this.tone(392, 0.5, "triangle", 0.14, 784);
    this.tone(1174.7, 0.45, "sine", 0.09, null, 0.08);
  }

  thorn() {
    this.tone(311, 0.16, "sawtooth", 0.07, 207);
  }

  owlHoot() {
    this.tone(392, 0.22, "sine", 0.14, 349.2);
    this.tone(392, 0.34, "sine", 0.14, 311.1, 0.3);
  }

  caught() {
    this.tone(587.3, 0.2, "triangle", 0.16, 440);
    this.tone(440, 0.24, "triangle", 0.16, 329.6, 0.16);
    this.tone(329.6, 0.4, "triangle", 0.16, 220, 0.34);
  }

  refill() {
    this.tone(739.99, 0.2, "triangle", 0.13);
    this.tone(1108.7, 0.3, "triangle", 0.12, null, 0.08);
  }

  levelClear(stars) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.55, "triangle", 0.16, null, i * 0.13);
    });
    if (stars >= 3) this.tone(1568, 0.8, "sine", 0.13, null, 0.72);
  }
}
