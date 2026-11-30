// Web Audio API Sound Effects (tactile UI pops + lively Win/Lose fanfares)

class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq, duration = 0.14, type = 'sine', volume = 0.1, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  pop() {
    this.tone(520, 0.08, 'sine', 0.08);
  }

  chime() {
    this.tone(523.25, 0.14, 'sine', 0.09, 0);
    this.tone(659.25, 0.16, 'sine', 0.09, 0.07);
    this.tone(783.99, 0.22, 'sine', 0.09, 0.14);
  }

  heart() {
    this.tone(440, 0.12, 'triangle', 0.08, 0);
    this.tone(660, 0.18, 'triangle', 0.08, 0.07);
  }

  softAlert() {
    this.tone(392, 0.14, 'sine', 0.08, 0);
    this.tone(330, 0.18, 'sine', 0.07, 0.1);
  }

  // Festive celebratory victory fanfare
  winFanfare() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    // Rapid ascending arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((n, i) => {
      this.tone(n, 0.22, 'triangle', 0.15, i * 0.085);
      this.tone(n * 2, 0.16, 'sine', 0.06, i * 0.085 + 0.02);
    });

    // Big shimmering final chord
    const chordTime = 0.36;
    [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f) => {
      this.tone(f, 0.75, 'triangle', 0.1, chordTime);
    });

    // Sparkle pops
    this.tone(1567.98, 0.18, 'sine', 0.07, 0.52);
    this.tone(2093.00, 0.25, 'sine', 0.07, 0.64);
  }

  // Playful dramatic "wah-wah-waaaah" losing sound
  loseFanfare() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const seq = [
      { f: 392.00, d: 0.22, t: 0 },     // G4
      { f: 369.99, d: 0.22, t: 0.24 },  // F#4
      { f: 349.23, d: 0.22, t: 0.48 },  // F4
    ];

    seq.forEach(({ f, d, t }) => {
      this.tone(f, d, 'sawtooth', 0.06, t);
      this.tone(f * 0.5, d, 'triangle', 0.12, t);
    });

    // Final sliding downward note (E4 -> C4)
    const start = now + 0.72;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(329.63, start);
    osc.frequency.exponentialRampToValueAtTime(246.94, start + 0.65);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.7);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + 0.74);
  }
}

export const sound = new SoundFX();
