import { ALL_SOUNDS_ON, type SoundId, type SoundSettings } from './sounds';
/** Every effect is synthesised here, so there are no audio files. */
export class Sound {
  private context: AudioContext | null = null;
  private hiss: AudioBuffer | null = null;

  constructor(
    private readonly enabled: boolean,
    readonly options: SoundSettings = ALL_SOUNDS_ON,
  ) {}

  private off(id: SoundId) {
    return !this.options[id];
  }

  private tone(from: number, to: number, ms: number, volume: number, delayMs = 0, type: OscillatorType = 'sine') {
    if (!this.enabled) return;
    const audio = (this.context ??= new AudioContext());
    void audio.resume();
    const start = audio.currentTime + delayMs / 1000;
    const end = start + ms / 1000;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(end);
  }

  move() { if (!this.off('move')) this.tone(520, 380, 35, 0.04); }
  rotate() { if (!this.off('rotate')) this.tone(420, 700, 60, 0.06); }
  pocket() { if (!this.off('pocket')) this.tone(300, 620, 120, 0.08, 0, 'triangle'); }
  lock() { if (!this.off('lock')) this.tone(170, 70, 100, 0.18); }

  /** Rising bubble blips: more rows give more, and chains pitch them up. */
  clear(rows: number, chain: number) {
    if (this.off('clear')) return;
    const base = 420 * 1.12 ** Math.min(chain, 8);
    for (let i = 0; i < rows + 2; i++) {
      const pitch = base * 1.25 ** i;
      this.tone(pitch, pitch * 1.6, 90, 0.11, i * 55);
    }
  }

  /** A burst of filtered noise: the body of an explosion. */
  private noise(from: number, to: number, ms: number, volume: number, delayMs = 0) {
    if (!this.enabled) return;
    const audio = (this.context ??= new AudioContext());
    void audio.resume();
    if (!this.hiss) {
      this.hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const samples = this.hiss.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const start = audio.currentTime + delayMs / 1000;
    const end = start + ms / 1000;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = this.hiss;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(start);
    source.stop(end);
  }

  /** Bomb theme row clears: each level is longer, deeper and louder, with more booms. */
  explode(rows: number, chain: number) {
    if (this.off('clear')) return;
    const level = Math.min(Math.max(rows, 1), 4);
    this.noise(1400 + level * 500, 90, 160 + level * 150, 0.14 + level * 0.06);
    this.tone(170 - level * 20, 34, 150 + level * 110, 0.16 + level * 0.05);
    for (let i = 1; i < level; i++) this.noise(2200, 120, 140 + level * 40, 0.1 + level * 0.02, i * 75);
    // Four rows end in a long low rumble.
    if (level === 4) {
      this.noise(320, 50, 900, 0.3, 220);
      this.tone(60, 28, 800, 0.22, 220);
    }
    if (chain > 0) {
      const pitch = 420 * 1.12 ** Math.min(chain, 8);
      this.tone(pitch, pitch * 1.6, 90, 0.07, 60, 'triangle');
    }
  }

  /** Mountain theme row clears: a crack, then stones clattering down over a rumble. */
  crumble(rows: number, chain: number) {
    if (this.off('clear')) return;
    const level = Math.min(Math.max(rows, 1), 4);
    this.noise(3200, 500, 70, 0.16);
    this.noise(600 + level * 80, 70, 240 + level * 140, 0.16 + level * 0.04, 30);
    for (let i = 0; i < 3 + level * 2; i++) {
      this.noise(1800 - (i % 3) * 400, 250, 45, 0.09, 70 + i * 48 + (i % 2) * 19);
    }
    if (chain > 0) {
      const pitch = 420 * 1.12 ** Math.min(chain, 8);
      this.tone(pitch, pitch * 1.6, 90, 0.07, 60, 'triangle');
    }
  }

  /** Bomb theme T-spins: a rising electric whine, then a ringing blast that grows with rows. */
  tspin(rows: number) {
    if (this.off('tspin')) return;
    this.tone(180, 1100 + rows * 200, 170, 0.08, 0, 'sawtooth');
    if (!rows) return;
    this.noise(5000, 200, 220 + rows * 160, 0.12 + rows * 0.07, 150);
    this.tone(130, 36, 250 + rows * 140, 0.18 + rows * 0.05, 150);
    for (let i = 0; i <= rows; i++) this.tone(660 * 1.33 ** i, 330 * 1.33 ** i, 260, 0.06, 170 + i * 70, 'square');
  }

  surge() {
    if (this.off('surge')) return;
    this.tone(90, 700, 500, 0.16, 0, 'sawtooth');
    this.tone(200, 1400, 450, 0.08, 60);
  }

  /** Perfect clear: a fanfare that climbs, holds a bright chord, then sparkles. Starts after the clear's own sound. */
  perfect() {
    if (this.off('perfect')) return;
    [523, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, f, 150, 0.09, 180 + i * 75, 'triangle'));
    [1047, 1319, 1568, 2093].forEach((f) => this.tone(f, f, 800, 0.05, 580));
    [3136, 2637, 3520, 4186].forEach((f, i) => this.tone(f, f * 1.02, 120, 0.035, 700 + i * 140));
    this.tone(131, 131, 700, 0.1, 580, 'triangle');
  }

  junk() { if (!this.off('junk')) this.tone(110, 45, 260, 0.2, 0, 'triangle'); }
  count() { if (!this.off('countdown')) this.tone(660, 660, 90, 0.08); }
  go() { if (!this.off('countdown')) this.tone(990, 990, 200, 0.1); }
  win() { if (!this.off('result')) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 220, 0.1, i * 110, 'triangle')); }
  lose() { if (!this.off('result')) [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.94, 240, 0.1, i * 140, 'triangle')); }

  close() {
    void this.context?.close();
    this.context = null;
    this.hiss = null;
  }
}
