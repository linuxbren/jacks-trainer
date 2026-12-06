// Pure helpers for the cabinet sounds. No browser APIs here, so they are unit tested.
// Everything is original: short synthesized phrases in the *style* of casino video poker,
// not transcriptions of any manufacturer's tunes.

import { Cat } from "../engine";

export type Voice = "lead" | "bell" | "bass" | "chord";

export interface Note {
  /** Seconds after the phrase starts. */
  at: number;
  midi: number;
  dur: number;
  voice: Voice;
  gain?: number;
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** How the WIN / CREDIT meters count up: `ticks` steps `intervalMs` apart, each adding `step` credits. */
export interface PayoutPlan {
  ticks: number;
  step: number;
  intervalMs: number;
}

const MAX_TICKS = 48;
const MAX_TICKS_BIG = 64;

export function payoutPlan(win: number): PayoutPlan {
  if (!Number.isFinite(win) || win <= 0) return { ticks: 0, step: 0, intervalMs: 0 };
  const win0 = Math.floor(win);
  const cap = win0 >= 1000 ? MAX_TICKS_BIG : MAX_TICKS;
  const ticks = Math.min(win0, cap);
  const step = Math.ceil(win0 / ticks);
  // Small wins count a touch slower so each credit is audible; big wins roll fast.
  const intervalMs = win0 <= 10 ? 85 : 52;
  return { ticks: Math.ceil(win0 / step), step, intervalMs };
}

/** Meter value after `n` ticks (never past the win). */
export function meterAfter(win: number, plan: PayoutPlan, n: number): number {
  return Math.min(Math.floor(win), n * plan.step);
}

/** If a payout lock has not cleared by this time, jump the meters and unlock the buttons. */
export const PAYOUT_FAILSAFE_MS = 12_000;

/** Ignore a payout skip for this long after the count-up starts, so a double-tap on DRAW cannot skip the win unseen. */
export const PAYOUT_SKIP_GUARD_MS = 350;

/** True once a win count-up has been on screen long enough that DEAL/DRAW or a bet may finish it. */
export function canSkipPayout(elapsedMs: number, guardMs: number = PAYOUT_SKIP_GUARD_MS): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs >= guardMs;
}

export interface PayoutLock {
  /** Time from the start of startPayout until the last meter tick. */
  countMs: number;
  /** Time from the start of startPayout until the jingle last note ends; 0 if no jingle will play. */
  jingleMs: number;
  /** Buttons stay locked until the longer of the count-up and the audible jingle finishes. */
  lockMs: number;
}

/**
 * How long a win count-up, jingle, and cabinet lock last.
 * SPEED halves the meter interval, not the jingle. When sound is muted or
 * the audio context is not running, the lock lasts only for the count-up.
 */
export function payoutLock(opts: {
  win: number;
  delayMs: number;
  fast: boolean;
  playJingle: boolean;
  category: number;
}): PayoutLock {
  const plan = payoutPlan(opts.win);
  if (plan.ticks === 0) return { countMs: 0, jingleMs: 0, lockMs: 0 };
  const interval = opts.fast ? Math.max(1, Math.round(plan.intervalMs * 0.5)) : plan.intervalMs;
  const countMs = opts.delayMs + plan.ticks * interval;
  const jingleMs = opts.playJingle
    ? opts.delayMs + Math.round(jingleLength(jingleFor(opts.category)) * 1000)
    : 0;
  return { countMs, jingleMs, lockMs: Math.max(countMs, jingleMs) };
}

function run(start: number, notes: number[], gap: number, dur: number, voice: Voice = "lead", gain = 1): Note[] {
  return notes.map((midi, i) => ({ at: start + i * gap, midi, dur, voice, gain }));
}

function chord(at: number, midis: number[], dur: number, gain = 0.6): Note[] {
  return midis.map((midi) => ({ at, midi, dur, voice: "chord" as Voice, gain }));
}

/** The jingle for a paying hand; empty for a loser. Better hands get a longer, fuller phrase. */
export function jingleFor(category: number): Note[] {
  switch (category) {
    case Cat.JacksOrBetter:
      return [...run(0, [72, 79], 0.09, 0.12)];
    case Cat.TwoPair:
      return [...run(0, [72, 76, 79, 84], 0.08, 0.1), ...chord(0.32, [72, 76, 79], 0.22, 0.4)];
    case Cat.ThreeKind:
      return [...run(0, [67, 72, 76, 79, 84], 0.08, 0.1), ...chord(0.4, [72, 76, 79, 84], 0.3, 0.4)];
    case Cat.Straight:
      return [...run(0, [60, 62, 64, 65, 67, 69, 71, 72], 0.07, 0.09), ...chord(0.56, [72, 76, 79], 0.35, 0.45)];
    case Cat.Flush:
      return [
        ...run(0, [72, 76, 79, 84, 79, 76, 79, 84, 88], 0.075, 0.1),
        ...chord(0.68, [72, 76, 79, 84], 0.4, 0.45),
      ];
    case Cat.FullHouse:
      return [
        ...run(0, [67, 72, 76, 79, 76, 79, 84, 79, 84, 88], 0.07, 0.09),
        ...run(0, [48, 48, 55, 55, 48], 0.14, 0.12, "bass", 0.7),
        ...chord(0.72, [72, 76, 79, 84], 0.5, 0.5),
      ];
    case Cat.FourKind:
      return [
        ...run(0, [67, 67, 67, 72], 0.11, 0.1),
        { at: 0.44, midi: 76, dur: 0.18, voice: "lead" },
        ...run(0.64, [79, 84, 88, 91], 0.07, 0.09),
        ...run(0, [48, 48, 48, 55, 60], 0.17, 0.14, "bass", 0.7),
        ...chord(0.95, [72, 76, 79, 84], 0.7, 0.55),
      ];
    case Cat.StraightFlush:
      return [
        ...run(0, [60, 64, 67, 72, 76, 79, 84], 0.08, 0.1),
        ...run(0.64, [79, 84, 79, 84, 88, 91], 0.075, 0.1),
        ...run(0, [48, 52, 55, 60, 55, 60], 0.18, 0.15, "bass", 0.7),
        ...chord(1.1, [72, 76, 79, 84, 88], 0.9, 0.55),
        ...run(1.1, [96], 0, 0.9, "bell", 0.5),
      ];
    case Cat.RoyalFlush:
      return [
        // Rising stabs, a held fanfare chord with a bell on top, a trilled run, and a final hit.
        ...run(0, [67, 72, 76, 79], 0.15, 0.13),
        ...chord(0.64, [60, 64, 67, 72], 0.42, 0.6),
        ...run(1.1, [72, 76, 79, 84, 79, 84, 88, 91, 88, 91, 96], 0.075, 0.1),
        ...run(1.1, [96], 0, 0.3, "bell", 0.5),
        ...run(0, [48, 48, 55, 55, 60, 60, 64], 0.16, 0.14, "bass", 0.75),
        ...chord(2.05, [60, 64, 67, 72, 76], 1.1, 0.65),
        ...run(2.05, [96], 0, 1.1, "bell", 0.6),
        ...run(2.05, [36], 0, 1.1, "bass", 0.9),
        ...run(3.2, [72, 76, 79, 84], 0.08, 0.14),
        ...chord(3.55, [60, 64, 67, 72, 79], 1.0, 0.7),
        ...run(3.55, [84, 96], 0, 1.0, "bell", 0.55),
      ];
    default:
      return [];
  }
}

/** Seconds a jingle lasts (end of its last note). */
export function jingleLength(notes: Note[]): number {
  return notes.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
}

/** Bet pings: one rising "coin in" ding per credit added. */
export function betPingMidis(from: number, to: number): number[] {
  const out: number[] = [];
  for (let c = from + 1; c <= to; c++) out.push(84 + (c - 1) * 2);
  return out;
}

export interface SoundPref {
  on: boolean;
  volume: number;
}

export const DEFAULT_SOUND: SoundPref = { on: true, volume: 0.7 };

export function normalizeSoundPref(value: unknown): SoundPref {
  if (!value || typeof value !== "object") return { ...DEFAULT_SOUND };
  const v = value as Partial<SoundPref>;
  const volume = typeof v.volume === "number" && Number.isFinite(v.volume) ? Math.min(1, Math.max(0, v.volume)) : DEFAULT_SOUND.volume;
  return { on: typeof v.on === "boolean" ? v.on : DEFAULT_SOUND.on, volume };
}


/**
 * AudioContext-like states, including iOS Safari's "interrupted"
 * (used after a call, another app's audio, or switching away).
 * The unlock helpers stay free of browser APIs so they can be unit tested.
 */
export type AudioUnlockState = "suspended" | "running" | "closed" | "interrupted";

/** Resume whenever the context exists and is not already running or closed. */
export function shouldResume(state: string): boolean {
  return state !== "running" && state !== "closed";
}

/** A closed context cannot be resumed; unlock should drop it and create a new one. */
export function shouldRecreate(state: string): boolean {
  return state === "closed";
}

/** Re-run resume on pageshow only when the page was restored from the back/forward cache. */
export function shouldUnlockOnPageshow(persisted: boolean): boolean {
  return persisted;
}

/** Re-run resume on visibilitychange only when the page has become visible. */
export function shouldUnlockOnVisible(visibilityState: string): boolean {
  return visibilityState === "visible";
}

/**
 * Whether a sound can play now, or should be queued to play once a pending resume() settles.
 * Hidden tabs and a closed context drop the sound. We never override the silent switch
 * (no navigator.audioSession on the web).
 */
export function canPlayOrQueue(state: string, resumePending: boolean, visible: boolean, on: boolean): boolean {
  if (!on || !visible || state === "closed") return false;
  if (state === "running") return true;
  return resumePending && shouldResume(state);
}

/**
 * Track overlapping AudioContext.resume() calls (pointerdown, then the
 * touchend/click iOS actually treats as a user gesture).
 *
 * Always start a new resume() when shouldResume is true, even if one is
 * already in flight. `inflight` is the number of unsettled resumes.
 * Flush the sound queue on the first fulfillment; if the last remaining
 * resume rejects, drop the queue so those sounds cannot all fire later.
 */
export type ResumeFlightAction = "flush" | "drop" | "wait";

export function resumeFlightAfter(
  inflight: number,
  outcome: "fulfilled" | "rejected",
): { inflight: number; action: ResumeFlightAction } {
  const next = Math.max(0, inflight - 1);
  if (outcome === "fulfilled") return { inflight: next, action: "flush" };
  if (next === 0) return { inflight: 0, action: "drop" };
  return { inflight: next, action: "wait" };
}
