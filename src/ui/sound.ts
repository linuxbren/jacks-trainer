// Cabinet sound effects, synthesized live with the Web Audio API. No audio files are loaded or shipped.
// The context is created on the first user gesture (browsers refuse sound before that).

import { betPingMidis, jingleFor, jingleLength, midiToHz, type Note, type SoundPref, DEFAULT_SOUND } from "./soundPlan";

type Ctx = AudioContext;

export class Sound {
  private ctx: Ctx | null = null;
  private out: GainNode | null = null;
  /** Bus every voice connects to; swapped by cut() so a running jingle can be silenced at once. */
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private pref: SoundPref;

  constructor(pref: SoundPref = DEFAULT_SOUND) {
    this.pref = { ...pref };
  }

  get on(): boolean {
    return this.pref.on;
  }

  get volume(): number {
    return this.pref.volume;
  }

  setPref(pref: SoundPref): void {
    this.pref = { ...pref };
    if (this.out) this.out.gain.value = this.level();
  }

  private level(): number {
    return this.pref.on ? this.pref.volume * 0.55 : 0;
  }

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.out = this.ctx.createGain();
        this.out.gain.value = this.level();
        const comp = this.ctx.createDynamicsCompressor();
        this.out.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = this.ctx.createGain();
        this.master.connect(this.out);
        this.noise = this.makeNoise(this.ctx);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** Stop sounding when the tab is hidden so nothing piles up; resume when it returns. */
  setHidden(hidden: boolean): void {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else if (this.pref.on) void this.ctx.resume();
  }

  /** Silence anything still playing (a jingle when the next hand is dealt). */
  cut(): void {
    if (!this.ctx || !this.out || !this.master) return;
    const old = this.master;
    const t = this.ctx.currentTime;
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(old.gain.value, t);
    old.gain.linearRampToValueAtTime(0, t + 0.03);
    window.setTimeout(() => old.disconnect(), 120);
    this.master = this.ctx.createGain();
    this.master.connect(this.out);
  }

  private ready(): Ctx | null {
    if (!this.pref.on || !this.ctx || !this.master) return null;
    if (this.ctx.state !== "running") return null;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return null;
    return this.ctx;
  }

  /** True when a jingle would actually be heard (sound on, context running, tab visible). */
  isAudible(): boolean {
    return this.ready() !== null && this.pref.volume > 0;
  }

  private makeNoise(ctx: Ctx): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private tone(
    ctx: Ctx,
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    opts: { attack?: number; slideTo?: number; lowpass?: number } = {},
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    const attack = opts.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
    let node: AudioNode = osc;
    if (opts.lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = opts.lowpass;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(this.master as GainNode);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private burst(ctx: Ctx, t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = "bandpass"): void {
    if (!this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master as GainNode);
    src.start(t, Math.random() * 0.1);
    src.stop(t + dur + 0.02);
  }

  /** A card slapping onto the felt: a short papery "chik". */
  deal(delaySec = 0): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01 + delaySec;
    this.burst(ctx, t, 0.045, 3200 + Math.random() * 500, 0.9, 0.7);
    this.burst(ctx, t, 0.03, 900, 1.2, 0.35);
    this.tone(ctx, t, 180, 0.04, "sine", 0.25, { slideTo: 90 });
  }

  /** The cabinet's electronic HOLD beep; CANCEL is a lower, shorter one. */
  hold(on: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    if (on) {
      this.tone(ctx, t, 1175, 0.07, "square", 0.16, { lowpass: 4000 });
      this.tone(ctx, t + 0.045, 1568, 0.08, "square", 0.14, { lowpass: 4000 });
    } else {
      this.tone(ctx, t, 784, 0.07, "square", 0.15, { lowpass: 3000 });
      this.tone(ctx, t + 0.04, 587, 0.07, "square", 0.13, { lowpass: 3000 });
    }
  }

  /** A light mechanical button click. */
  click(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    this.burst(ctx, t, 0.02, 2400, 2, 0.5);
    this.tone(ctx, t, 520, 0.03, "square", 0.08, { lowpass: 1800 });
  }

  /** Coin-in dings, one per credit added to the bet, rising like coins dropping in. */
  bet(from: number, to: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.005;
    betPingMidis(from, to).forEach((midi, i) => {
      const t = t0 + i * 0.075;
      this.tone(ctx, t, midiToHz(midi), 0.28, "sine", 0.22, { attack: 0.002 });
      this.tone(ctx, t, midiToHz(midi) * 2.76, 0.12, "sine", 0.07, { attack: 0.002 });
      this.burst(ctx, t, 0.02, 6000, 1.5, 0.15);
    });
  }

  /** One credit-meter tick while WIN counts up. */
  tick(progress: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + 0.003;
    const f = 1560 + progress * 520;
    this.tone(ctx, t, f, 0.028, "triangle", 0.15, { attack: 0.002 });
    this.burst(ctx, t, 0.012, 7000, 2, 0.08);
  }

  /** The win jingle for a hand category, starting after `delaySec`. Returns its length in seconds. */
  jingle(category: number, delaySec = 0): number {
    const notes = jingleFor(category);
    const ctx = this.ready();
    if (!ctx || notes.length === 0) return 0;
    const base = ctx.currentTime + 0.02 + delaySec;
    for (const n of notes) this.note(ctx, base, n);
    return jingleLength(notes);
  }

  private note(ctx: Ctx, base: number, n: Note): void {
    const t = base + n.at;
    const f = midiToHz(n.midi);
    const g = n.gain ?? 1;
    switch (n.voice) {
      case "lead":
        this.tone(ctx, t, f, n.dur + 0.05, "square", 0.13 * g, { lowpass: 5000 });
        this.tone(ctx, t, f * 2, n.dur, "triangle", 0.05 * g);
        break;
      case "bell":
        this.tone(ctx, t, f, n.dur + 0.3, "sine", 0.1 * g, { attack: 0.002 });
        this.tone(ctx, t, f * 2.76, n.dur * 0.5, "sine", 0.04 * g, { attack: 0.002 });
        break;
      case "bass":
        this.tone(ctx, t, f, n.dur + 0.04, "triangle", 0.22 * g);
        break;
      case "chord":
        this.tone(ctx, t, f, n.dur, "sawtooth", 0.05 * g, { attack: 0.015, lowpass: 2600 });
        break;
    }
  }
}
