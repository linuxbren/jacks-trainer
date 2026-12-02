import { describe, expect, it } from "vitest";
import { emptyStats, recordDecision, summarizeStats } from "../src/engine";

describe("trainer stats", () => {
  it("ignores ties and scores a strictly worse hold as a mistake", () => {
    let stats = emptyStats();
    stats = recordDecision(stats, {
      wagered: 5,
      playedEv: 8,
      optimalEv: 8,
      optimal: true,
      evLost: 0,
      playedId: "high-pair",
      playedLabel: "high pair",
      optimalId: "high-pair",
      optimalLabel: "high pair",
      payout: 5,
    });
    stats = recordDecision(stats, {
      wagered: 5,
      playedEv: 3,
      optimalEv: 4.5,
      optimal: false,
      evLost: 1.5,
      playedId: "four-outside-straight",
      playedLabel: "4 to an outside straight",
      optimalId: "low-pair",
      optimalLabel: "low pair",
      payout: 0,
    });
    const summary = summarizeStats(stats);
    expect(summary.hands).toBe(2);
    expect(summary.optimalHands).toBe(1);
    expect(summary.optimalPct).toBe(0.5);
    expect(summary.evLost).toBe(1.5);
    expect(summary.evLostPerHand).toBe(0.75);
    expect(summary.returnGivenUp).toBeCloseTo(1.5 / 10, 10);
    expect(summary.playedReturn).toBeCloseTo(11 / 10, 10);
    expect(summary.optimalReturn).toBeCloseTo(12.5 / 10, 10);
    expect(summary.situations.map((s) => s.id)).toEqual(["low-pair", "high-pair"]);
    expect(summary.mistakes).toHaveLength(1);
    expect(summary.mistakes[0]?.playedLabel).toBe("4 to an outside straight");
    expect(summary.mistakes[0]?.optimalLabel).toBe("low pair");
  });

  it("does not record a zero-gap hand as a mistake even if the caller passes a label pair", () => {
    const stats = recordDecision(emptyStats(), {
      wagered: 1,
      playedEv: 4,
      optimalEv: 4,
      optimal: true,
      evLost: 0.0000001,
      playedId: "four-kind-only",
      playedLabel: "four of a kind",
      optimalId: "four-kind",
      optimalLabel: "dealt four of a kind",
      payout: 25,
    });
    expect(stats.evLost).toBe(0);
    expect(stats.optimalHands).toBe(1);
    expect(Object.keys(stats.mistakes)).toHaveLength(0);
  });
});
