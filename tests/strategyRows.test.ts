import { describe, expect, it } from "vitest";
import { chartShapeOf, heldFromMask, mulberry32, shuffledDeck, type CardId } from "../src/engine";
import { STRATEGY_CHART } from "../src/engine/strategyChart.data";
import { NEVER_LINE, STRATEGY_ROWS, type ChartView } from "../src/ui/strategyRows";

const VIEWS: readonly ChartView[] = ["five", "low"];

/**
 * Pairs of shapes the readable page lists the other way round from the data's EV order. Each pair
 * can never be on offer in the same deal, so no hand ever has to pick between them:
 *   - four-inside-sf vs two-pair (both views): a gutshot straight-flush draw is 4 suited cards of 4
 *     different ranks, two pair is 4 cards of 2 ranks. Any two 4-card sets inside 5 cards share at
 *     least 3 cards, and 3 shared cards cannot be both 3 different ranks and only 2 ranks.
 *   - full-house vs four-royal (1–4 coins only): a full house is 5 cards of 2 ranks; 4 to a royal
 *     is 4 cards of 4 different ranks.
 * The data puts them in the other order only because their average EVs are close; the page groups
 * them so the list reads top to bottom. (The data's own order is kept for everything else.)
 */
const SWAPPED: Record<ChartView, ReadonlyArray<readonly [string, string]>> = {
  five: [["two-pair", "four-inside-sf"]],
  low: [
    ["full-house", "four-royal"],
    ["two-pair", "four-inside-sf"],
  ],
};

const dataIds = (view: ChartView): string[] => STRATEGY_CHART[view].entries.map((e) => e.id);
const flatIds = (view: ChartView): string[] => STRATEGY_ROWS[view].flatMap((row) => [...row.ids]);

describe("strategy page rows match strategyChart.data.ts", () => {
  it("puts every shape of each view in exactly one row, and nothing else", () => {
    for (const view of VIEWS) {
      const flat = flatIds(view);
      expect(new Set(flat).size, `${view}: a shape appears in two rows`).toBe(flat.length);
      expect([...flat].sort(), `${view}: rows and data cover different shapes`).toEqual([...dataIds(view)].sort());
    }
  });

  it("keeps the data's order, apart from the listed swaps", () => {
    for (const view of VIEWS) {
      const expected = dataIds(view);
      for (const [a, b] of SWAPPED[view]) {
        const i = expected.indexOf(a);
        const j = expected.indexOf(b);
        expect(i, `${view}: ${a} is in the data`).toBeGreaterThanOrEqual(0);
        expect(j, `${view}: ${b} is in the data`).toBeGreaterThanOrEqual(0);
        [expected[i], expected[j]] = [b, a];
      }
      expect(flatIds(view), `${view}: the page order differs from the data beyond the listed swaps`).toEqual(expected);
    }
  });

  it("only swaps shapes that cannot be on offer in the same deal", () => {
    const rng = mulberry32(20261206);
    const swapped = new Set(VIEWS.flatMap((v) => SWAPPED[v].map(([a, b]) => `${a}|${b}`)));
    const pairs = [...swapped].map((p) => p.split("|") as [string, string]);
    for (let n = 0; n < 4000; n++) {
      const dealt = shuffledDeck(rng).slice(0, 5) as CardId[];
      const ids = new Set<string>();
      for (let mask = 1; mask < 32; mask++) ids.add(chartShapeOf(heldFromMask(dealt, mask)).id);
      for (const [a, b] of pairs) expect(ids.has(a) && ids.has(b), `${a} and ${b} dealt together`).toBe(false);
    }
  });

  it("names, for the never-hold line, exactly the shapes the data says are never best", () => {
    for (const view of VIEWS) {
      const never = STRATEGY_CHART[view].neverBest.filter((n) => n.available >= 0.01).map((n) => n.id);
      expect([...NEVER_LINE[view].ids].sort(), `${view}: never line vs neverBest`).toEqual([...never].sort());
      // A shape cannot be both a row and in the never line.
      const rows = new Set(flatIds(view));
      for (const id of NEVER_LINE[view].ids) expect(rows.has(id), `${view}: ${id} is a row and never best`).toBe(false);
    }
  });

  it("numbers the lines 1–19 at 5 coins and 1–20 at 1–4 coins", () => {
    expect(STRATEGY_ROWS.five.length).toBe(19);
    expect(STRATEGY_ROWS.low.length).toBe(20);
    expect(STRATEGY_ROWS.five[STRATEGY_ROWS.five.length - 1]?.ids).toEqual(["nothing"]);
    expect(STRATEGY_ROWS.low[STRATEGY_ROWS.low.length - 1]?.ids).toEqual(["nothing"]);
  });
});
