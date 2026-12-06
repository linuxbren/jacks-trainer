import { describe, expect, it } from "vitest";
import {
  ALL_SHAPES,
  NOTHING,
  analyzeHand,
  buildChart,
  chartMoves,
  chartShapeOf,
  mulberry32,
  parseHand,
  newTally,
  shapeById,
  shuffledDeck,
  tallyDeal,
  type CardId,
  type StrategyChartData,
} from "../src/engine";
import { STRATEGY_CHART } from "../src/engine/strategyChart.data";
import { DECIDES, DECIDES_FLAG, moveNotes, strategyHtml, VARIES_FLAG } from "../src/ui/strategyView";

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
        // Chart-only splits (by high cards) and "-extra" shapes are derived by the coach for messy holds; shapeById resolves them.
        const chartOnly = /^(four-inside-straight|three-flush)-\d/.test(id);
        expect(known.has(id) || chartOnly || shapeById(id)?.baseId !== undefined).toBe(true);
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
        const bestShape = chartShapeOf(analysis.best.heldIds).id;
        expect(order).toContain(bestShape);
        for (const hold of analysis.holds) {
          const id = chartShapeOf(hold.heldIds).id;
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

describe("Nothing is the fallback", () => {
  it("is always the last row, at every bet size", () => {
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      expect(order.entries[order.entries.length - 1]?.id).toBe(NOTHING);
      expect(order.entries.filter((e) => e.id === NOTHING)).toHaveLength(1);
    }
  });

  it("is last even when the evidence says another shape lost to it", () => {
    const tally = newTally();
    for (const dealt of sampleDeals(60, 3)) tallyDeal(tally, dealt, 1);
    const chart = buildChart(tally);
    for (const order of [chart.low, chart.five]) {
      const ids = order.entries.map((e) => e.id);
      if (ids.includes(NOTHING)) expect(ids[ids.length - 1]).toBe(NOTHING);
    }
  });

  it("is beaten, on average, by every row above it, and by most deals head to head", () => {
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      const nothing = order.entries.find((e) => e.id === NOTHING);
      expect(nothing).toBeDefined();
      for (const entry of order.entries) {
        if (entry.id === NOTHING) continue;
        expect(entry.meanEv, `${entry.id} mean EV vs Nothing at ${order.bet} coin(s)`).toBeGreaterThan(nothing?.meanEv ?? 0);
        expect(entry.vsNothing, `${entry.id} head to head vs discarding all`).toBeGreaterThan(0.5);
      }
    }
  });

  it("keeps shapes that lose to discarding all off the list and says so", () => {
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      const never = order.neverBest.find((n) => n.id === "four-inside-straight-0");
      expect(never).toBeDefined();
      expect(never?.vsNothing).toBeLessThan(0.5);
      expect(order.entries.some((e) => e.id === "four-inside-straight-0")).toBe(false);
    }
    expect(strategyHtml(STRATEGY_CHART, "low")).toContain("Never the best hold:");
  });
});

describe("chart-only splits by high cards", () => {
  it("separates inside straights and 3-card flushes by how many high cards they hold", () => {
    expect(chartShapeOf(parseHand("5c 6d 8h 9s")).id).toBe("four-inside-straight-0");
    expect(chartShapeOf(parseHand("Ac 2d 3h 4s")).id).toBe("four-inside-straight-1-2");
    expect(chartShapeOf(parseHand("Jc Qd Kh 9s")).id).toBe("four-inside-straight-3");
    expect(chartShapeOf(parseHand("Ac Kd Qh Js")).id).toBe("four-inside-straight-4");
    expect(chartShapeOf(parseHand("4h 7h 9h")).id).toBe("three-flush-0-1");
    expect(chartShapeOf(parseHand("Kh 4h 9h")).id).toBe("three-flush-0-1");
    expect(chartShapeOf(parseHand("Kh Jh 4h")).id).toBe("three-flush-2");
    // Everything else keeps the coach's name.
    expect(chartShapeOf(parseHand("Kh Qd Jc")).id).toBe("three-unsuited-high");
    expect(chartShapeOf(parseHand("5c 5d")).id).toBe("low-pair");
  });
});

describe("rows whose place depends on the other cards", () => {
  it("explain what decides them once the disagreement is large", () => {
    for (const order of [STRATEGY_CHART.low, STRATEGY_CHART.five]) {
      for (const entry of order.entries) {
        if (entry.varies >= DECIDES_FLAG) {
          expect(DECIDES[entry.id], `${entry.id} (${Math.round(entry.varies * 100)}%) needs a "what decides it" line`).toBeTruthy();
        }
      }
    }
  });

  it("shows that line in the rendered row", () => {
    for (const view of ["low", "five"] as const) {
      const html = strategyHtml(STRATEGY_CHART, view);
      for (const entry of STRATEGY_CHART[view].entries) {
        if (entry.varies >= DECIDES_FLAG) expect(html).toContain(DECIDES[entry.id] as string);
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
      expect(html).toContain("The fallback: when none of the holds above is in your hand, discard all five.");
    }
    const notes = moveNotes([{ id: "four-royal", low: 5, five: 4 }]);
    expect(notes).toEqual(["4 to a royal: #5 at 1–4 coins, #4 at 5 coins."]);
    expect(VARIES_FLAG).toBeGreaterThan(0);
  });
});
