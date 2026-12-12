// Synthesised sound: WebAudio only, no files. A soft night-garden score
// (slow plucked notes) under small, readable effects. M mutes.

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.nextNote = 0;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur = 0.18, type = 'sine', gain = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  // A slow music-box loop in D major pentatonic; called every frame.
  music(now) {
    if (!this.ctx || this.muted || now < this.nextNote) return;
    const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
    const note = scale[pattern[this.step % pattern.length]];
    this.tone(note, 0.9, 'triangle', 0.045);
    if (this.step % 8 === 0) this.tone(146.83, 2.4, 'sine', 0.05);
    this.step++;
    this.nextNote = now + 0.42;
  }

  effect(type) {
    if (!this.ctx) return;
    switch (type) {
      case 'jar': this.tone(1318, 0.25, 'sine', 0.14); this.tone(1975, 0.35, 'sine', 0.08); break;
      case 'key': [880, 1108, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.15), i * 90)); break;
      case 'lantern': this.tone(659, 0.5, 'sine', 0.12); this.tone(988, 0.6, 'sine', 0.07); break;
      case 'thorn': this.tone(220, 0.15, 'sawtooth', 0.06, -120); break;
      case 'sting': this.tone(392, 0.4, 'sawtooth', 0.1, -260); break;
      case 'locked': this.tone(196, 0.2, 'square', 0.06); this.tone(185, 0.25, 'square', 0.06); break;
      case 'chalk': this.tone(1567, 0.08, 'sine', 0.05); break;
      case 'route': this.tone(1046, 0.1, 'sine', 0.05); break;
      case 'gate': [587, 740, 880, 1174, 1479].forEach((f, i) => setTimeout(() => this.tone(f, 0.7, 'triangle', 0.14), i * 120)); break;
    }
  }
}
