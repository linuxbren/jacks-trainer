/**
 * Last-hand recap and first-try streaks for the idle trainer panel.
 * Pure data and text only (no DOM), so it is covered by the fast test suite.
 *
 * A streak counts consecutive first-try optimal holds (equal-EV holds count),
 * the same rule the stats use for "first try". A Pause correction or Apply
 * best hold is not a first-try hit, so it resets the streak even when the
 * drawn hold is optimal.
 */

export interface LastHand {
  /** The hold that was actually drawn was optimal (equal EV counts). */
  optimal: boolean;
  /**
   * The initial pick was optimal. False when the first DRAW was a miss, or
   * when Apply best hold / a Pause hint chose the hold before any DRAW.
   * Older saves may omit this; normalizeRecap fills it in from `optimal`.
   */
  firstTry: boolean;
  /** Expected credits given up by the drawn hold (0 when optimal), on `bet` coins. */
  evGap: number;
  /**
   * Coins bet on that hand, so the miss line can show the gap per coin. Older saves omit it;
   * `normalizeRecap` leaves it out and `gapPerCoin` assumes a max bet (5), the usual play.
   */
  bet?: number;
  playedLabel: string;
  optimalLabel: string;
  /** e.g. "Two Pair pays 10", or null for no win. */
  win: string | null;
}

export interface Recap {
  /** Consecutive first-try optimal holds up to and including the last hand. */
  streak: number;
  /** Longest run of first-try optimal holds recorded. */
  best: number;
  last: LastHand | null;
}

export function emptyRecap(): Recap {
  return { streak: 0, best: 0, last: null };
}

export function recordRecap(recap: Recap, last: LastHand): Recap {
  const streak = last.firstTry ? recap.streak + 1 : 0;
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
      // Old saves have no firstTry; treat the drawn hold as the first try.
      const firstTry = typeof l.firstTry === "boolean" ? l.firstTry : l.optimal;
      const bet = Number.isInteger(l.bet) && (l.bet as number) >= 1 && (l.bet as number) <= 5 ? (l.bet as number) : undefined;
      last = { optimal: l.optimal, firstTry, evGap: Math.max(0, l.evGap), ...(bet ? { bet } : {}), playedLabel, optimalLabel, win };
    }
  }
  return { streak, best, last };
}

export interface RecapText {
  mark: "✓" | "✗" | "↺";
  kind: "ok" | "miss" | "fixed";
  /** Short headline, e.g. "Optimal hold". */
  title: string;
  /** Detail line, e.g. "Two Pair pays 10" or "Best hold set: 4 to a flush · No win". */
  detail: string;
}

/** Credits given up, per coin bet. A save from before `bet` was kept is read as a max-bet hand. */
export function gapPerCoin(last: LastHand): number {
  return last.evGap / (last.bet ?? 5);
}

export function recapText(last: LastHand): RecapText {
  const outcome = last.win ?? "No win";
  if (last.firstTry) return { mark: "✓", kind: "ok", title: "Optimal hold", detail: outcome };
  if (last.optimal) {
    return {
      mark: "↺",
      kind: "fixed",
      title: "Trainer fixed it",
      detail: `Best hold set: ${last.optimalLabel} · ${outcome}`,
    };
  }
  return {
    mark: "✗",
    kind: "miss",
    title: "Missed",
    detail: `Held ${last.playedLabel}, best was ${last.optimalLabel} (−${gapPerCoin(last).toFixed(2)} / coin) · ${outcome}`,
  };
}
