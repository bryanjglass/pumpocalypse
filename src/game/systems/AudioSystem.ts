/**
 * All sound is synthesised with the Web Audio API, so there are no audio
 * files to download and the game works offline from the first load.
 */
type Wave = OscillatorType;

interface Tone {
  wave?: Wave;
  from: number;
  to?: number;
  dur: number;
  gain?: number;
  delay?: number;
}
interface Noise {
  dur: number;
  gain?: number;
  freq?: number;
  q?: number;
  type?: BiquadFilterType;
  delay?: number;
}

const BASS = [55, 55, 65.4, 55, 49, 49, 73.4, 61.7];

class AudioSystem {
  private ctx: AudioContext | null = null;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private last: Record<string, number> = {};
  private sfxVol = 0.8;
  private musicVol = 0.5;
  private musicTimer = 0;
  private step = 0;
  private nextNote = 0;
  intense = false;

  /** Must be called from a user gesture (browsers block audio before one). */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      this.sfxGain.connect(comp);
      this.musicGain.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.setVolumes(this.sfxVol, this.musicVol);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(sfx: number, music: number) {
    this.sfxVol = sfx;
    this.musicVol = music;
    if (!this.ctx) return;
    this.sfxGain.gain.value = sfx * 0.7;
    this.musicGain.gain.value = music * 0.35;
  }

  suspend() {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }
  resume() {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  private tone(t: Tone, out = this.sfxGain) {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + (t.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = t.wave ?? 'square';
    osc.frequency.setValueAtTime(t.from, t0);
    if (t.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), t0 + t.dur);
    g.gain.setValueAtTime(t.gain ?? 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + t.dur);
    osc.connect(g).connect(out);
    osc.start(t0);
    osc.stop(t0 + t.dur + 0.02);
  }

  private noise(n: Noise, out = this.sfxGain) {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + (n.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = n.type ?? 'lowpass';
    f.frequency.value = n.freq ?? 2000;
    f.Q.value = n.q ?? 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(n.gain ?? 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
    src.connect(f).connect(g).connect(out);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + n.dur + 0.02);
  }

  /** Plays a named effect; identical sounds are rate limited so hordes don't clip. */
  play(name: string) {
    if (!this.ctx || this.ctx.state !== 'running' || this.sfxVol <= 0) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < 0.045) return;
    this.last[name] = now;
    switch (name) {
      case 'pistol':
        this.noise({ dur: 0.09, gain: 0.35, freq: 2600 });
        this.tone({ from: 520, to: 120, dur: 0.08, gain: 0.18 });
        break;
      case 'smg':
        this.noise({ dur: 0.05, gain: 0.25, freq: 3200 });
        this.tone({ from: 640, to: 200, dur: 0.04, gain: 0.1 });
        break;
      case 'rifle':
        this.noise({ dur: 0.08, gain: 0.32, freq: 2000 });
        this.tone({ from: 380, to: 90, dur: 0.07, gain: 0.16 });
        break;
      case 'minigun':
        this.noise({ dur: 0.045, gain: 0.26, freq: 1800 });
        this.tone({ wave: 'sawtooth', from: 220, to: 110, dur: 0.04, gain: 0.1 });
        break;
      case 'shotgun':
        this.noise({ dur: 0.22, gain: 0.5, freq: 1400 });
        this.tone({ from: 200, to: 50, dur: 0.18, gain: 0.25 });
        break;
      case 'flame':
        this.noise({ dur: 0.14, gain: 0.14, freq: 900, type: 'bandpass', q: 0.5 });
        break;
      case 'freeze':
        this.tone({ wave: 'sine', from: 1800, to: 2600, dur: 0.07, gain: 0.07 });
        this.noise({ dur: 0.06, gain: 0.08, freq: 6000, type: 'highpass' });
        break;
      case 'rocket':
        this.noise({ dur: 0.35, gain: 0.3, freq: 700 });
        this.tone({ wave: 'sawtooth', from: 300, to: 70, dur: 0.3, gain: 0.15 });
        break;
      case 'tesla':
        this.tone({ wave: 'sawtooth', from: 1400, to: 200, dur: 0.16, gain: 0.14 });
        this.noise({ dur: 0.14, gain: 0.16, freq: 5000, type: 'highpass' });
        break;
      case 'gas':
        this.tone({ wave: 'sine', from: 160, to: 420, dur: 0.14, gain: 0.25 });
        this.noise({ dur: 0.12, gain: 0.18, freq: 800 });
        break;
      case 'turret':
        this.noise({ dur: 0.04, gain: 0.12, freq: 3000 });
        break;
      case 'hit':
        this.tone({ wave: 'triangle', from: 220, to: 110, dur: 0.05, gain: 0.12 });
        break;
      case 'death':
        this.tone({ wave: 'sawtooth', from: 260, to: 60, dur: 0.16, gain: 0.14 });
        this.noise({ dur: 0.12, gain: 0.16, freq: 900 });
        break;
      case 'explode':
        this.noise({ dur: 0.6, gain: 0.7, freq: 500 });
        this.tone({ wave: 'sine', from: 120, to: 30, dur: 0.5, gain: 0.5 });
        break;
      case 'hurt':
        this.tone({ wave: 'sawtooth', from: 300, to: 140, dur: 0.18, gain: 0.22 });
        break;
      case 'station':
        this.tone({ wave: 'square', from: 90, to: 60, dur: 0.12, gain: 0.2 });
        this.noise({ dur: 0.1, gain: 0.2, freq: 400 });
        break;
      case 'spit':
        this.tone({ wave: 'sine', from: 500, to: 200, dur: 0.12, gain: 0.1 });
        break;
      case 'reload':
        this.tone({ from: 900, to: 700, dur: 0.04, gain: 0.08 });
        this.tone({ from: 1200, to: 1000, dur: 0.05, gain: 0.1, delay: 0.1 });
        break;
      case 'empty':
        this.tone({ from: 1500, to: 1300, dur: 0.03, gain: 0.07 });
        break;
      case 'dodge':
        this.noise({ dur: 0.16, gain: 0.14, freq: 1800, type: 'bandpass', q: 1.2 });
        break;
      case 'buy':
        this.tone({ wave: 'triangle', from: 880, dur: 0.08, gain: 0.18 });
        this.tone({ wave: 'triangle', from: 1320, dur: 0.14, gain: 0.18, delay: 0.08 });
        break;
      case 'deny':
        this.tone({ from: 160, to: 120, dur: 0.14, gain: 0.14 });
        break;
      case 'heal':
        [523, 659, 784].forEach((f, i) => this.tone({ wave: 'sine', from: f, dur: 0.14, gain: 0.16, delay: i * 0.07 }));
        break;
      case 'wave':
        [196, 233, 294].forEach((f, i) => this.tone({ wave: 'sawtooth', from: f, dur: 0.3, gain: 0.13, delay: i * 0.14 }));
        break;
      case 'clear':
        [392, 523, 659, 784].forEach((f, i) => this.tone({ wave: 'triangle', from: f, dur: 0.2, gain: 0.16, delay: i * 0.09 }));
        break;
      case 'boss':
        this.tone({ wave: 'sawtooth', from: 70, to: 45, dur: 1.1, gain: 0.35 });
        this.noise({ dur: 0.9, gain: 0.25, freq: 300 });
        break;
      case 'gameover':
        [392, 330, 262, 196].forEach((f, i) => this.tone({ wave: 'sawtooth', from: f, dur: 0.4, gain: 0.16, delay: i * 0.22 }));
        break;
      case 'click':
        this.tone({ wave: 'triangle', from: 700, dur: 0.04, gain: 0.1 });
        break;
    }
  }

  /** A looping ominous bass line; tighter and busier while a wave is on. */
  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    this.nextNote = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 60);
  }
  stopMusic() {
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextNote < ctx.currentTime - 0.5) this.nextNote = ctx.currentTime;
    const beat = this.intense ? 0.19 : 0.27;
    while (this.nextNote < ctx.currentTime + 0.2) {
      const delay = Math.max(0, this.nextNote - ctx.currentTime);
      const s = this.step++;
      const root = BASS[Math.floor(s / 8) % BASS.length];
      if (this.musicVol > 0) {
        if (s % 2 === 0 || this.intense) {
          this.tone({ wave: 'triangle', from: s % 8 === 6 ? root * 1.5 : root, dur: beat * 0.9, gain: 0.5, delay }, this.musicGain);
        }
        if (s % 4 === 2) this.noise({ dur: 0.05, gain: 0.25, freq: 7000, type: 'highpass', delay }, this.musicGain);
        if (this.intense && s % 8 === 4) this.noise({ dur: 0.12, gain: 0.4, freq: 1500, type: 'bandpass', delay }, this.musicGain);
        if (s % 16 === 0) this.tone({ wave: 'sine', from: root * 4, dur: beat * 3, gain: 0.12, delay }, this.musicGain);
      }
      this.nextNote += beat;
    }
  }
}

export const audio = new AudioSystem();
