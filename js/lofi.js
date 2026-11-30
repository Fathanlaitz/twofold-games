// Procedural Lo-Fi Chillhop Instrumental Engine (Web Audio API)
// Warm Rhodes chords, mellow sub-bass, jazzy melody, and relaxed 76 BPM boom-bap groove.

const PROGRESSION = [
  { bass: 87.31,  chord: [174.61, 220.00, 261.63, 329.63] }, // Fmaj7
  { bass: 82.41,  chord: [164.81, 196.00, 246.94, 293.66] }, // Em7
  { bass: 73.42,  chord: [146.83, 174.61, 220.00, 261.63] }, // Dm7
  { bass: 65.41,  chord: [130.81, 164.81, 196.00, 246.94] }, // Cmaj7
];

const MELODY_PATTERN = [
  523.25, null, 659.25, 587.33, null, 523.25, 440.00, null,
  392.00, null, 440.00, 523.25, null, 493.88, 392.00, null,
  440.00, null, 523.25, 587.33, null, 523.25, 440.00, null,
  392.00, 440.00, 523.25, null, 659.25, null, 523.25, null,
];

class LofiPlayer {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.playing = false;
    this.userMuted = false;
    this.step = 0;
    this.timerId = null;
    this.noiseNode = null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.52;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 2200;
    this.filter.Q.value = 0.6;

    this.master.connect(this.filter);
    this.filter.connect(this.ctx.destination);
  }

  async toggle() {
    if (this.playing) {
      this.userMuted = true;
      this.stop();
      return false;
    }
    this.userMuted = false;
    await this.start();
    return this.playing;
  }

  async start() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (_) {
        return;
      }
    }
    if (this.playing) return;

    this.playing = true;
    this.startVinylWarmth();

    // 76 BPM -> 8th note ~ 395ms
    this.tick();
    this.timerId = setInterval(() => this.tick(), 395);
  }

  stop() {
    this.playing = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.noiseNode) {
      try { this.noiseNode.stop(); } catch (_) {}
      this.noiseNode = null;
    }
  }

  startVinylWarmth() {
    if (!this.ctx || this.noiseNode) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const crackle = Math.random() < 0.00045 ? (Math.random() * 0.35 - 0.175) : 0;
      data[i] = (Math.random() * 2 - 1) * 0.015 + crackle;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.16;

    noise.connect(band);
    band.connect(gain);
    gain.connect(this.master);
    noise.start();
    this.noiseNode = noise;
  }

  tick() {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.02;
    const beatInBar = this.step % 8;
    const barIndex = Math.floor(this.step / 8) % PROGRESSION.length;
    const current = PROGRESSION[barIndex];

    // Electric piano chord + warm bass on beat 1 of each bar
    if (beatInBar === 0) {
      this.playChord(current.chord, now, 3.05);
      this.playBass(current.bass, now, 1.5);
    }
    if (beatInBar === 4) {
      this.playBass(current.bass * 1.5, now, 1.2); // fifth bounce
    }

    // Mellow Rhodes melody
    const melNote = MELODY_PATTERN[this.step % MELODY_PATTERN.length];
    if (melNote) {
      this.playMelody(melNote, now + (beatInBar % 2 === 1 ? 0.03 : 0), 0.72);
    }

    // Lo-fi boom-bap drums
    if (beatInBar === 0 || beatInBar === 5) this.playKick(now);
    if (beatInBar === 2 || beatInBar === 6) this.playSnare(now);
    if (beatInBar % 2 === 1) this.playHat(now + 0.028);

    this.step++;
  }

  playChord(freqs, time, duration) {
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f + (idx % 2 === 0 ? 0.4 : -0.4), time);

      const start = time + idx * 0.03;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.06);
    });
  }

  playBass(freq, time, duration) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.28, time + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  playMelody(freq, time, duration) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.14, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  playKick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    gain.gain.setValueAtTime(0.42, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  playSnare(time) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.1);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1600;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(time);
  }

  playHat(time) {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4500;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(time);
  }
}

export const lofi = new LofiPlayer();
