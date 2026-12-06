import { describe, expect, it } from "vitest";
import { STRATEGY_CHART } from "../src/engine/strategyChart.data";
import { computeStrategyChart } from "../src/engine/strategyChartBuild";

describe("saved strategy chart", () => {
  it("matches a fresh pass over all 2,598,960 deals", () => {
    const fresh = computeStrategyChart();
    // Round-trip through JSON so the comparison sees what the data file stores.
    expect(JSON.parse(JSON.stringify(fresh))).toEqual(JSON.parse(JSON.stringify(STRATEGY_CHART)));
  }, 20 * 60 * 1000);
});
