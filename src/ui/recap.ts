/**
 * Last-hand recap and optimal-hold streaks for the idle trainer panel.
 * Pure data and text only (no DOM), so it is covered by the fast test suite.
 * "Optimal" is the hold that was actually drawn, with equal-EV holds counting as perfect,
 * the same rule the stats use for "optimal".
 */

export interface LastHand {
  optimal: boolean;
  /** Expected credits given up by the drawn hold (0 when optimal). */
  evGap: number;
  playedLabel: string;
  optimalLabel: string;
  /** e.g. "Two Pair pays 10", or null for no win. */
  win: string | null;
}

export interface Recap {
  /** Consecutive optimal holds up to and including the last hand. */
  streak: number;
  /** Longest run of optimal holds recorded. */
  best: number;
  last: LastHand | null;
}

export function emptyRecap(): Recap {
  return { streak: 0, best: 0, last: null };
}

export function recordRecap(recap: Recap, last: LastHand): Recap {
  const streak = last.optimal ? recap.streak + 1 : 0;
  return { streak, best: Math.max(recap.best, streak), last };
}

const MAX_LABEL = 80;

function cleanLabel(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_LABEL ? value : null;
}

/** Defensive load: bad or missing data gives an empty recap. */
export function normalizeRecap(value: unknown): Recap {
  if (!value || typeof value !== "object") return emptyRecap();
  const v = value as Record<string, unknown>;
  const count = (n: unknown): number => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < 1e9 ? (n as number) : 0);
  const streak = count(v.streak);
  const best = Math.max(count(v.best), streak);
  const l = v.last as Record<string, unknown> | null | undefined;
  let last: LastHand | null = null;
  if (l && typeof l === "object") {
    const playedLabel = cleanLabel(l.playedLabel);
    const optimalLabel = cleanLabel(l.optimalLabel);
    const win = l.win === null ? null : cleanLabel(l.win);
    if (
      typeof l.optimal === "boolean" &&
      typeof l.evGap === "number" &&
      Number.isFinite(l.evGap) &&
      playedLabel !== null &&
      optimalLabel !== null &&
      (l.win === null || win !== null)
    ) {
      last = { optimal: l.optimal, evGap: Math.max(0, l.evGap), playedLabel, optimalLabel, win };
    }
  }
  return { streak, best, last };
}

export interface RecapText {
  mark: "✓" | "✗";
  /** Short headline, e.g. "Optimal hold". */
  title: string;
  /** Detail line, e.g. "Two Pair pays 10" or "Played KQ; best was 4 to a flush (−0.42 cr) · No win". */
  detail: string;
}

export function recapText(last: LastHand): RecapText {
  const outcome = last.win ?? "No win";
  if (last.optimal) return { mark: "✓", title: "Optimal hold", detail: outcome };
  return {
    mark: "✗",
    title: "Missed",
    detail: `${capitalize(last.playedLabel)} instead of ${last.optimalLabel}, −${last.evGap.toFixed(2)} cr · ${outcome}`,
  };
}

function capitalize(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}
