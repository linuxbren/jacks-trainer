import { describe, expect, it } from "vitest";
import {
  ALL_SHAPES,
  analyzeHand,
  buildChart,
  chartMoves,
  mulberry32,
  newTally,
  shapeById,
  shuffledDeck,
  tallyDeal,
  type CardId,
  type StrategyChartData,
} from "../src/engine";
import { STRATEGY_CHART } from "../src/engine/strategyChart.data";
import { moveNotes, strategyHtml, VARIES_FLAG } from "../src/ui/strategyView";

function sampleDeals(count: number, seed: number): CardId[][] {
  const rng = mulberry32(seed);
  const out: CardId[][] = [];
  for (let i = 0; i < count; i++) out.push(shuffledDeck(rng).slice(0, 5));
  return out;
}

describe("generated strategy chart data", () => {
  it("covers every C(52,5) deal and names only shapes the coach knows", () => {
    expect(STRATEGY_CHART.deals).toBe(2_598_960);
    const known = new Set(ALL_SHAPES.map((s) => s.id));
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      const ids = order.entries.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) {
        // "-extra" shapes are derived by the coach for messy holds; shapeById resolves them.
        expect(known.has(id) || shapeById(id)?.baseId !== undefined).toBe(true);
        expect(shapeById(id)).toBeDefined();
      }
      const total = order.entries.reduce((sum, e) => sum + e.share, 0);
      expect(total).toBeCloseTo(1, 9);
    }
  });

  it("lists royal first and keeps the dealt winners above the draws", () => {
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      const ids = order.entries.map((e) => e.id);
      expect(ids[0]).toBe("royal-flush");
      expect(ids.indexOf("straight-flush")).toBeLessThan(ids.indexOf("four-kind") + 1);
      expect(ids.indexOf("four-kind")).toBeLessThan(ids.indexOf("high-pair"));
      expect(ids.indexOf("high-pair")).toBeLessThan(ids.indexOf("low-pair"));
      expect(ids.indexOf("low-pair")).toBeLessThan(ids.indexOf("nothing"));
    }
  });

  it("reflects the 4,000 royal: 4 to a royal and 3 to a royal rise at 5 coins", () => {
    const low = STRATEGY_CHART.low.entries.map((e) => e.id);
    const five = STRATEGY_CHART.five.entries.map((e) => e.id);
    expect(five.indexOf("four-royal")).toBeLessThan(low.indexOf("four-royal"));
    expect(five.indexOf("three-royal")).toBeLessThan(low.indexOf("three-royal"));
    const moves = chartMoves(STRATEGY_CHART);
    expect(moves.some((m) => m.id === "four-royal")).toBe(true);
    expect(moves.some((m) => m.id === "three-royal")).toBe(true);
  });

  it("agrees with the coach: its best hold is always on the chart, and rarely contradicts the order", () => {
    const deals = sampleDeals(150, 2026);
    for (const [view, bet] of [["low", 1], ["five", 5]] as const) {
      const order = STRATEGY_CHART[view].entries.map((e) => e.id);
      let pairs = 0;
      let against = 0;
      for (const dealt of deals) {
        const analysis = analyzeHand(dealt, bet);
        const bestShape = analysis.best.shape.id;
        expect(order).toContain(bestShape);
        for (const hold of analysis.holds) {
          const id = hold.shape.id;
          if (id === bestShape || !order.includes(id)) continue;
          if (analysis.best.expectedCredits <= hold.expectedCredits) continue;
          pairs++;
          if (order.indexOf(id) < order.indexOf(bestShape)) against++;
        }
      }
      expect(pairs).toBeGreaterThan(100);
      expect(against / pairs).toBeLessThan(0.1);
    }
  });

  it("reports how firm the order is", () => {
    expect(STRATEGY_CHART.low.disagreement).toBeLessThan(0.05);
    expect(STRATEGY_CHART.five.disagreement).toBeLessThan(0.05);
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      for (const entry of order.entries) {
        expect(entry.varies).toBeGreaterThanOrEqual(0);
        expect(entry.varies).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("building a chart from deals", () => {
  it("is deterministic and orders a tiny sample sensibly", () => {
    const deals = sampleDeals(40, 11);
    const build = (): StrategyChartData => {
      const tally = newTally();
      for (const dealt of deals) tallyDeal(tally, dealt, 1);
      return buildChart(tally);
    };
    const a = build();
    const b = build();
    expect(a).toEqual(b);
    expect(a.deals).toBe(40);
    expect(a.unique).toBe(40);
    expect(a.low.entries.length).toBeGreaterThan(3);
    // A weighted deal counts as that many deals.
    const tally = newTally();
    tallyDeal(tally, deals[0] as CardId[], 5);
    expect(buildChart(tally).deals).toBe(5);
  });
});

describe("shape lookup", () => {
  it("resolves the coach's extra-card variants to a readable label", () => {
    expect(shapeById("two-unsuited-high-extra")?.label).toBe("two unsuited high cards with an extra card");
    expect(shapeById("high-pair")?.label).toBe("high pair");
    expect(shapeById("no-such-shape")).toBeUndefined();
  });
});

describe("chart view", () => {
  it("renders one row per entry with the coach's own labels, and notes the 5-coin moves", () => {
    for (const view of ["low", "five"] as const) {
      const html = strategyHtml(STRATEGY_CHART, view);
      const rows = html.match(/class="sc-row/g) ?? [];
      expect(rows.length).toBe(STRATEGY_CHART[view].entries.length);
      expect(html).toContain('aria-pressed="true"');
      for (const entry of STRATEGY_CHART[view].entries) {
        const label = shapeById(entry.id)?.label ?? entry.id;
        expect(html).toContain(label.charAt(0).toUpperCase() + label.slice(1));
      }
      expect(html).toContain("5 coins changes the order");
    }
    const notes = moveNotes([{ id: "four-royal", low: 5, five: 4 }]);
    expect(notes).toEqual(["4 to a royal: #5 at 1–4 coins, #4 at 5 coins."]);
    expect(VARIES_FLAG).toBeGreaterThan(0);
  });
});
