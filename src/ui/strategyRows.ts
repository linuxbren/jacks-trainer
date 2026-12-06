/**
 * The strategy page, as plain numbered lines. Each line is a short name, an optional grey
 * sub-line, and the generated chart shapes it stands for (`ids`). The grouping is hand-written
 * for readability; tests/strategyRows.test.ts ties it to `strategyChart.data.ts` so it cannot
 * drift from the math: every shape in a view sits in exactly one line, the lines keep the data's
 * order, and the "never hold" line names exactly the shapes the data says are never best.
 */

export type ChartView = "low" | "five";

export interface StrategyRow {
  name: string;
  sub?: string;
  /** Strategy-chart shape ids this line covers. */
  ids: readonly string[];
}

export interface NeverLine {
  /** The sentence shown under the list. */
  text: string;
  /** Every shape the sentence names, so a test can compare them with the data's `neverBest`. */
  ids: readonly string[];
}

// Lines 1–6 are the same at every bet size, apart from 4 to a royal vs a dealt full house (see test).
const MADE_HANDS: StrategyRow = {
  name: "Full house, flush, three of a kind, straight",
  sub: "Hold the made hand. With trips, drop the other two.",
  ids: ["full-house", "flush", "three-kind", "straight"],
};
const TOP_THREE: StrategyRow = {
  name: "Royal flush, straight flush, four of a kind",
  sub: "Hold them.",
  ids: ["royal-flush", "straight-flush", "four-kind"],
};
const FOUR_ROYAL: StrategyRow = {
  name: "4 to a royal",
  sub: "Even break up a flush or straight for it.",
  ids: ["four-royal"],
};
const FOUR_SF: StrategyRow = {
  name: "4 to a straight flush",
  sub: "Open-ended or gutshot.",
  ids: ["four-outside-sf", "four-inside-sf"],
};
const TWO_PAIR: StrategyRow = { name: "Two pair", sub: "Drop the fifth card.", ids: ["two-pair"] };
const HIGH_PAIR: StrategyRow = {
  name: "High pair (jacks or better)",
  sub: "Hold just the pair.",
  ids: ["high-pair"],
};
const START: readonly StrategyRow[] = [TOP_THREE, FOUR_ROYAL, MADE_HANDS, FOUR_SF, TWO_PAIR, HIGH_PAIR];

const THREE_ROYAL: StrategyRow = { name: "3 to a royal", ids: ["three-royal"] };
const FOUR_FLUSH: StrategyRow = { name: "4 to a flush", ids: ["four-flush"] };
const LOW_PAIR: StrategyRow = { name: "Low pair", ids: ["low-pair"] };
const OPEN_ENDED: StrategyRow = { name: "4 to an open-ended straight", ids: ["four-outside-straight"] };
const THREE_SF: StrategyRow = { name: "3 to a straight flush", ids: ["three-sf"] };
const AKQJ: StrategyRow = {
  name: "A-K-Q-J offsuit",
  sub: "Gutshot, but all four can pair.",
  ids: ["four-inside-straight-4"],
};
const TWO_SUITED_HIGH: StrategyRow = { name: "Two suited high cards", ids: ["two-suited-high"] };
const GUTSHOT_3: StrategyRow = {
  name: "Gutshot with 3 high cards",
  sub: "e.g. K-Q-J-9",
  ids: ["four-inside-straight-3"],
};
const KQJ: StrategyRow = { name: "K-Q-J offsuit", ids: ["three-unsuited-high"] };
const TWO_OFFSUIT: StrategyRow = { name: "Two offsuit high cards", ids: ["two-unsuited-high"] };
const TEN_SUITED: StrategyRow = {
  name: "High card and ten, suited",
  sub: "e.g. J♥ 10♥",
  ids: ["suited-high-ten"],
};
const ONE_HIGH: StrategyRow = { name: "One high card", ids: ["one-high"] };
const NOTHING_ABOVE: StrategyRow = { name: "Nothing above", sub: "Draw five new cards.", ids: ["nothing"] };

const THREE_FLUSH_2: StrategyRow = {
  name: "3 to a flush with 2 high cards",
  sub: "e.g. K♠ Q♠ 7♠",
  ids: ["three-flush-2"],
};

export const STRATEGY_ROWS: Record<ChartView, readonly StrategyRow[]> = {
  five: [
    ...START,
    THREE_ROYAL,
    FOUR_FLUSH,
    LOW_PAIR,
    OPEN_ENDED,
    THREE_SF,
    AKQJ,
    TWO_SUITED_HIGH,
    GUTSHOT_3,
    KQJ,
    TWO_OFFSUIT,
    TEN_SUITED,
    ONE_HIGH,
    NOTHING_ABOVE,
  ],
  low: [
    ...START,
    FOUR_FLUSH,
    THREE_ROYAL,
    LOW_PAIR,
    OPEN_ENDED,
    THREE_SF,
    AKQJ,
    THREE_FLUSH_2,
    TWO_SUITED_HIGH,
    GUTSHOT_3,
    KQJ,
    TWO_OFFSUIT,
    ONE_HIGH,
    TEN_SUITED,
    NOTHING_ABOVE,
  ],
};

/** Shapes that are never the best hold. "Low cards on their own" also covers an unrelated mix with no draw. */
const NEVER_ALWAYS = ["one-low", "two-suited-low", "two-low", "low-cards", "unrelated", "four-inside-straight-0", "four-inside-straight-1-2"];

export const NEVER_LINE: Record<ChartView, NeverLine> = {
  five: {
    text: "Never hold: low cards on their own, 3 to a flush, or a gutshot with fewer than 3 high cards.",
    ids: [...NEVER_ALWAYS, "three-flush-0-1", "three-flush-2"],
  },
  low: {
    text: "Never hold: low cards on their own, 3 to a flush with 0 or 1 high card, or a gutshot with fewer than 3 high cards.",
    ids: [...NEVER_ALWAYS, "three-flush-0-1"],
  },
};

export const STRATEGY_TOP_LINE = "Find the highest line that matches your cards and hold those.";

export function strategyLastLine(view: ChartView, returnLabel: string): string {
  return view === "five"
    ? `Max bet pays back the most (${returnLabel}). At 1–4 coins a few close calls swap places, so tap 1–4 COINS to see that list.`
    : `At 1–4 coins a few close calls swap places. Max bet pays back the most (${returnLabel}).`;
}
